import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { lanAddresses } from './net.js';
import { Rooms } from './room.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// ---- static files, held in memory and gzipped so phones load in one quick hop
const cache = new Map();
function load(file) {
  let stat;
  try { stat = fs.statSync(file); } catch { return null; }
  if (!stat.isFile()) return null;
  const hit = cache.get(file);
  if (hit && hit.mtime === stat.mtimeMs) return hit;
  const body = fs.readFileSync(file);
  const ext = path.extname(file);
  const entry = {
    mtime: stat.mtimeMs,
    body,
    gz: ext === '.woff2' ? null : zlib.gzipSync(body, { level: 9 }),
    type: TYPES[ext] || 'application/octet-stream',
    etag: `"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`,
  };
  cache.set(file, entry);
  return entry;
}

function route(pathname) {
  if (pathname === '/' || /^\/[a-z]{4}\/?$/i.test(pathname)) return 'play.html';
  if (/^\/tv\/?$/.test(pathname)) return 'tv.html';
  return pathname.slice(1);
}

function serve(req, res) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { pathname = '/404'; }
  if (pathname === '/healthz') { res.writeHead(200).end('ok'); return; }
  const file = path.normalize(path.join(PUBLIC, route(pathname)));
  const entry = file.startsWith(PUBLIC + path.sep) ? load(file) : null;
  if (!entry || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  const headers = {
    'content-type': entry.type,
    etag: entry.etag,
    'cache-control': file.endsWith('.woff2') ? 'public, max-age=604800' : 'no-cache',
    vary: 'accept-encoding',
  };
  if (req.headers['if-none-match'] === entry.etag) { res.writeHead(304, headers).end(); return; }
  let body = entry.body;
  if (entry.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    headers['content-encoding'] = 'gzip';
    body = entry.gz;
  }
  headers['content-length'] = body.length;
  res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : body);
}

/** Start the server. Returns { port, close, rooms }. */
export async function start({ port = 3000, publicUrl = null, strictPort = false } = {}) {
  const rooms = new Rooms();
  const server = http.createServer({ keepAliveTimeout: 30_000 }, serve);
  // Compression is off on purpose: messages are tiny and it only adds delay.
  const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: false, maxPayload: 512 * 1024 });
  wss.on('error', () => {});
  wss.on('connection', (ws) => rooms.connect(ws));

  const listen = (p) => new Promise((resolve, reject) => {
    const fail = (e) => { server.off('listening', ok); reject(e); };
    const ok = () => { server.off('error', fail); resolve(server.address().port); };
    server.once('error', fail);
    server.once('listening', ok);
    server.listen(p, '0.0.0.0');
  });
  let bound = null;
  for (let p = port, tries = 0; bound === null; p++, tries++) {
    try { bound = await listen(p); } catch (e) {
      if (e.code !== 'EADDRINUSE' || strictPort || tries >= 10) throw e;
    }
  }
  rooms.lan = async () => (publicUrl ? [publicUrl.replace(/\/$/, '')] : (await lanAddresses()).map((a) => `http://${a}:${bound}`));
  rooms.publicUrl = publicUrl;
  return {
    port: bound,
    rooms,
    close: () => new Promise((r) => {
      rooms.close();
      for (const c of wss.clients) c.terminate();
      wss.close();
      server.close(() => r());
      server.closeAllConnections?.();
    }),
  };
}

function openBrowser(url) {
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [url]]
      : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch {}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { port, rooms } = await start({
    port: Number(process.env.PORT) || 3000,
    strictPort: Boolean(process.env.PORT),
    publicUrl: process.env.PUBLIC_URL || null,
  });
  const tv = `http://localhost:${port}/tv`;
  const lan = await rooms.lan();
  console.log(`\n  RUMPUS is running\n\n  TV screen   ${tv}\n  Phones      ${lan[0] || '(no Wi-Fi address found, connect this laptop to a network)'}\n\n  Phones must be on the same Wi-Fi. Press Ctrl+C to stop.\n`);
  if (!process.argv.includes('--no-open') && !process.env.CI && !process.env.PORT) openBrowser(tv);
}
