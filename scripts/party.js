// Shared by the tests: a real server, a pretend TV and a sofa of bots, on a fast clock.
process.env.RUMPUS_SPEED ||= '60';
const { default: WebSocket } = await import('ws');
const { start } = await import('../server/index.js');
const { bot } = await import('./bot.js');

const srv = await start({ port: 0 });
export const url = `http://127.0.0.1:${srv.port}`;
export const stop = () => srv.close();

/** Anything the server complained about. Tests expect this to stay empty. */
export const crashes = [];
const complain = console.error;
console.error = (...a) => { crashes.push(a); complain(...a); };

export { WebSocket, bot };

export const until = async (fn, ms = 20_000, what = fn) => {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`); await new Promise((r) => setTimeout(r, 5)); }
};

/** `table` is where bots keep their secrets. The TV slips them the name of each hidden picture. */
export async function host(table = {}) {
  const ws = new WebSocket(`${url.replace('http', 'ws')}/ws`);
  const tv = { ws, stages: [], players: [], send: (m) => ws.send(JSON.stringify(m)), cmd: (c, x) => ws.send(JSON.stringify({ t: 'cmd', c, ...x })) };
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'p') tv.send({ t: 'q', n: m.n });
    if (m.t === 'hosting') Object.assign(tv, { code: m.code, token: m.token });
    if (m.t === 'address') tv.address = m;
    if (m.t === 'room') tv.players = m.players;
    if (m.t === 'stage') { tv.stage = m; tv.stages.push(m.scene); if (m.pic) table.word = m.pic; }
    if (m.t === 'patch') Object.assign(tv.stage, m.d);
    if (m.t === 'done') tv.stage.done = m.ids;
    if (m.t === 'closed') tv.stage.open = false;
    if (m.t === 'pause') tv.paused = m.on;
  });
  await new Promise((r) => ws.once('open', r));
  tv.send({ t: 'host', origin: 'http://localhost:1' });
  await until(() => tv.code && tv.address, 3000, 'room');
  return tv;
}

export async function party(n, opts = {}) {
  const table = {};
  const tv = await host(table);
  const bots = [];
  for (let i = 0; i < n; i++) { bots.push(bot(url, tv.code, `P${i + 1}`, { pace: 12, table, ...opts })); await until(() => tv.players.length === i + 1, 3000, 'join'); }
  return { tv, bots, end() { bots.forEach((b) => b.close()); tv.ws.close(); } };
}
