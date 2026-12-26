import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { Game, Abort } from './game.js';
import { GAMES, gameCards } from './games/index.js';

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;
const AVATARS = 8;
const CODE_LETTERS = 'BCDFGHJKLMNPRSTVWXZ'; // no vowels, so no accidental words
const HEARTBEAT = 2000;
const DEAD_AFTER = 9000;
const AWAY = 3 * 60_000; // a phone that locks itself keeps its seat this long
const NAP = 60_000; // and still counts as here for this long

const token = () => crypto.randomBytes(12).toString('base64url');
const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); };

export class Rooms {
  constructor() {
    this.map = new Map();
    this.sockets = new Set();
    this.lan = async () => [];
    this.publicUrl = null;
    this.beat = setInterval(() => this.heartbeat(), HEARTBEAT);
    this.beat.unref();
  }

  close() {
    clearInterval(this.beat);
    for (const r of this.map.values()) r.destroy();
    this.map.clear();
  }

  heartbeat() {
    const now = Date.now();
    for (const ws of this.sockets) {
      if (now - ws.seen > DEAD_AFTER) { ws.terminate(); continue; }
      send(ws, { t: 'p', n: now });
    }
    for (const r of this.map.values()) {
      r.sendPings();
      r.sweep(now);
      const empty = !r.host && ![...r.players.values()].some((p) => p.connected);
      if (!empty) r.lastSeen = now;
      else if (now - r.lastSeen > 5 * 60_000) { r.destroy(); this.map.delete(r.code); }
    }
  }

  newCode() {
    for (;;) {
      let c = '';
      while (c.length < 4) {
        const l = CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)];
        if (!c.includes(l)) c += l;
      }
      if (!this.map.has(c)) return c;
    }
  }

  connect(ws) {
    ws.seen = Date.now();
    ws.rtt = null;
    this.sockets.add(ws);
    ws.on('error', () => {});
    ws.on('close', () => {
      this.sockets.delete(ws);
      ws.room?.drop(ws);
    });
    ws.on('message', (raw) => {
      ws.seen = Date.now();
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try { this.message(ws, m); } catch (e) { console.error('message failed', e); }
    });
  }

  message(ws, m) {
    if (m.t === 'q') {
      if (typeof m.n === 'number') {
        const rtt = Math.max(0, Date.now() - m.n);
        ws.rtt = ws.rtt === null ? rtt : Math.round(ws.rtt * 0.6 + rtt * 0.4);
      }
      return;
    }
    if (ws.room) { ws.room.message(ws, m); return; }
    if (m.t === 'host') {
      let room = typeof m.code === 'string' ? this.map.get(m.code) : null;
      if (!room || room.hostToken !== m.token) {
        room = new Room(this, this.newCode());
        this.map.set(room.code, room);
      }
      room.attachHost(ws, m).catch((e) => console.error(e));
    } else if (m.t === 'join') {
      const room = this.map.get(String(m.code || '').toUpperCase());
      if (!room) { send(ws, { t: 'nojoin', why: 'code', text: "No room with that code. Check the TV." }); return; }
      room.join(ws, m);
    }
  }
}

class Room {
  constructor(rooms, code) {
    this.rooms = rooms;
    this.code = code;
    this.hostToken = token();
    this.host = null;
    this.players = new Map();
    this.mode = 'lobby';
    this.pick = 0;
    this.lastSeen = Date.now();
    this.stage = null;
    this.keySeq = 0;
    this.game = null;
    this.paused = false;
    this.urls = [];
    this.urlIndex = 0;
    this.beats = 0;
    this.decks = new Map(); // question decks survive between games so nothing repeats tonight
    this.played = new Set();
    this.toLobby();
  }

  // ---------------------------------------------------------------- people
  get list() { return [...this.players.values()]; }
  get connected() { return this.list.filter((p) => p.connected); }
  get vip() { return this.connected[0] || null; }
  /** Everybody in the room, counting phones that have only just dozed off. */
  get around() { return this.list.filter((p) => p.connected || Date.now() - p.leftAt < NAP); }

  async attachHost(ws, m) {
    if (this.host && this.host !== ws) { send(this.host, { t: 'replaced' }); this.host.room = null; this.host.close(); }
    this.host = ws;
    ws.room = this;
    ws.isHost = true;
    let origin = null;
    try { origin = new URL(m.origin); } catch {}
    this.local = Boolean(this.rooms.publicUrl) || !origin || ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
    const urls = this.local ? await this.rooms.lan() : [origin.origin];
    if (urls.join() !== this.urls.join()) { this.urls = urls; this.urlIndex = 0; }
    send(ws, { t: 'hosting', code: this.code, token: this.hostToken, games: gameCards });
    this.sendAddress();
    this.sendRoom();
    this.sendStage();
    if (this.game) this.game.replay(ws);
    if (this.hostPaused) { this.hostPaused = false; this.setPaused(false); }
    this.toPhones({ t: 'tv', on: true });
  }

  /** Keep the QR code right if the laptop joins or changes network. */
  async findAddress(next) {
    const urls = this.local ? await this.rooms.lan() : this.urls;
    const changed = urls.join() !== this.urls.join();
    if (changed) { this.urls = urls; this.urlIndex = 0; } else if (next && urls.length) this.urlIndex = (this.urlIndex + 1) % urls.length;
    if (changed || next) this.sendAddress();
  }

  sendAddress() {
    const base = this.urls[this.urlIndex];
    if (!base) { send(this.host, { t: 'address', none: true }); return; }
    const url = `${base}/${this.code}`;
    const qr = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
    let bits = '';
    for (const b of qr.data) bits += b ? 1 : 0;
    send(this.host, { t: 'address', url, short: base.replace(/^https?:\/\//, ''), many: this.urls.length > 1, qr: { size: qr.size, bits } });
  }

  join(ws, m) {
    const name = String(m.name || '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12).trim();
    let p = m.token ? this.list.find((q) => q.token === m.token) : null;
    if (!p) {
      if (m.resume) { send(ws, { t: 'nojoin', why: 'gone' }); return; }
      if (!name) { send(ws, { t: 'nojoin', why: 'name', text: 'Type a name first.' }); return; }
      const same = this.list.find((q) => q.name.toLowerCase() === name.toLowerCase());
      if (same && same.connected) { send(ws, { t: 'nojoin', why: 'name', text: `There's already a ${same.name} here. Try another name.` }); return; }
      if (same) p = same; // lost their browser tab, give them their seat back
    }
    if (!p) {
      if (this.players.size >= MAX_PLAYERS) {
        const idle = !this.game && this.list.find((q) => !q.connected);
        if (!idle) { send(ws, { t: 'nojoin', why: 'full', text: `This room is full (${MAX_PLAYERS} players).` }); return; }
        this.players.delete(idle.id);
      }
      const taken = new Set(this.list.map((q) => q.avatar));
      const free = [...Array(AVATARS).keys()].filter((i) => !taken.has(i));
      p = {
        id: token().slice(0, 6), token: token(), name,
        avatar: free[crypto.randomInt(free.length)],
        score: 0, crowns: 0, connected: false, ws: null, pad: null,
        send(msg) { send(this.ws, msg); },
      };
      this.players.set(p.id, p);
    }
    if (p.ws && p.ws !== ws) { send(p.ws, { t: 'replaced' }); p.ws.room = null; p.ws.close(); }
    p.ws = ws;
    p.connected = true;
    ws.room = this;
    ws.player = p;
    p.send({ t: 'you', code: this.code, id: p.id, token: p.token });
    p.send({ t: 'tv', on: Boolean(this.host) });
    if (this.paused) p.send({ t: 'pause', on: true });
    this.sendRoom();
    if (!this.game) this.refreshPads();
    else this.sendPad(p);
    this.game?.peopleChanged();
  }

  drop(ws) {
    if (ws === this.host) {
      this.host = null;
      this.toPhones({ t: 'tv', on: false });
      if (this.game && !this.paused) { this.hostPaused = true; this.setPaused(true); }
      return;
    }
    const p = ws.player;
    if (!p || p.ws !== ws) return;
    p.ws = null;
    p.connected = false;
    p.leftAt = Date.now();
    this.peopleChanged();
  }

  /** Between games, give up on phones that have been gone a while. */
  sweep(now) {
    if (this.game) return;
    for (const p of this.list) if (!p.connected && now - p.leftAt > AWAY) this.remove(p);
    if (this.around.length !== this.counted) this.peopleChanged();
    if (this.host && this.beats++ % 3 === 0) this.findAddress().catch(() => {});
  }

  remove(p) {
    this.players.delete(p.id);
    p.left = true;
    if (p.ws) { p.send({ t: 'bye' }); p.ws.room = null; p.ws.player = null; p.ws.close(); }
    p.connected = false;
    p.ws = null;
    this.peopleChanged();
  }

  peopleChanged() {
    this.sendRoom();
    if (!this.game) this.refreshPads();
    this.game?.peopleChanged();
  }

  // ---------------------------------------------------------------- outgoing
  toPhones(msg) { const s = JSON.stringify(msg); for (const p of this.players.values()) send(p.ws, s); }
  toHost(msg) { send(this.host, msg); }

  sendRoom() {
    const vip = this.vip;
    const { around } = this;
    this.counted = around.length;
    const msg = {
      t: 'room', code: this.code, min: MIN_PLAYERS, max: MAX_PLAYERS,
      players: this.list.map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, on: p.connected, here: around.includes(p),
        vip: p === vip, score: p.score, crowns: p.crowns,
      })),
    };
    this.toHost(msg);
    this.toPhones(msg);
  }

  sendPings() {
    if (!this.host || this.mode === 'game') return;
    this.toHost({ t: 'pings', v: Object.fromEntries(this.connected.map((p) => [p.id, p.ws.rtt])) });
  }

  /** Put something on the TV. */
  setStage(stage, { ms = 0, timer = false, open = false, who = [] } = {}) {
    this.stage = { ...stage, key: ++this.keySeq, ms, timer, open, who, done: [], endsAt: ms ? Date.now() + ms : 0 };
    this.sendStage();
    return this.stage.key;
  }

  leftOf(endsAt) {
    if (!endsAt) return 0;
    return Math.max(0, this.paused && this.pausedAt ? endsAt - this.pausedAt : endsAt - Date.now());
  }

  sendStage() {
    if (!this.host || !this.stage) return;
    const { endsAt, ...s } = this.stage;
    this.toHost({ t: 'stage', ...s, left: this.leftOf(endsAt), paused: this.paused });
  }

  /** Change part of what's already on the TV without a scene change. */
  patchStage(d) {
    Object.assign(this.stage, d);
    this.toHost({ t: 'patch', key: this.stage.key, d });
  }

  /** Answers are in: stop the clock and let the crowd go. */
  closeStage() {
    Object.assign(this.stage, { timer: false, open: false, endsAt: 0 });
    this.toHost({ t: 'closed' });
  }

  markDone(id) {
    if (!this.stage.done.includes(id)) this.stage.done.push(id);
    this.toHost({ t: 'done', ids: this.stage.done });
  }

  /** Put something on a phone. */
  setPad(p, pad, ms = 0) {
    p.pad = { ...pad, key: ++this.keySeq, ms, endsAt: ms ? Date.now() + ms : 0 };
    this.sendPad(p);
  }

  sendPad(p) {
    if (!p.pad) { this.setPad(p, { type: 'wait', bg: this.stage?.bg, title: 'Game in progress', text: "You're in for the next one." }); return; }
    const { endsAt, ...pad } = p.pad;
    p.send({ t: 'pad', ...pad, left: this.leftOf(endsAt) });
  }

  // ---------------------------------------------------------------- between games
  toLobby() {
    this.mode = 'lobby';
    this.setStage({ scene: 'lobby', bg: 'green' });
    this.refreshPads();
  }

  toMenu() {
    if (this.around.length < MIN_PLAYERS) return;
    this.mode = 'menu';
    this.setStage({ scene: 'menu', bg: 'ink', pick: this.pick });
    this.refreshPads();
  }

  refreshPads() {
    const vip = this.vip;
    const count = this.around.length;
    const enough = count >= MIN_PLAYERS;
    if (this.mode === 'menu' && !enough) { this.toLobby(); return; }
    for (const p of this.players.values()) {
      const boss = p === vip;
      let pad;
      if (this.mode === 'lobby') pad = { type: 'lobby', bg: 'green', boss, enough };
      else if (this.mode === 'menu') {
        pad = boss
          ? { type: 'menu', bg: 'ink', games: gameCards, pick: this.pick, count }
          : { type: 'wait', bg: 'ink', title: `${vip?.name} is picking a game`, text: 'Shout your suggestions.' };
      } else if (this.mode === 'over') {
        pad = { type: 'over', bg: this.stage.bg, boss, vip: vip?.name, place: this.places?.get(p.id) || 0, score: p.score };
      } else continue;
      // Leave the phone alone if nothing changed, so taps in progress aren't lost.
      const sig = JSON.stringify(pad);
      if (p.pad && p.pad.sig === sig) { this.sendPad(p); continue; }
      this.setPad(p, { ...pad, sig });
    }
  }

  // ---------------------------------------------------------------- incoming
  message(ws, m) {
    if (ws === this.host) {
      if (m.t === 'cmd') this.command(m, true);
      else if (m.t === 'addr') this.findAddress(true).catch(() => {});
      else if (m.t === 'kick') { const p = this.players.get(m.id); if (p && !this.game) this.remove(p); }
      return;
    }
    const p = ws.player;
    if (!p) return;
    if (m.t === 'in') this.game?.receive(p, m);
    else if (m.t === 'cmd') { if (p === this.vip) this.command(m, false); }
    else if (m.t === 'avatar') {
      const a = m.a | 0;
      if (this.mode !== 'lobby' || a < 0 || a >= AVATARS || this.list.some((q) => q !== p && q.avatar === a)) return;
      p.avatar = a;
      this.sendRoom();
    } else if (m.t === 'wave') {
      if (this.mode === 'lobby') this.toHost({ t: 'fx', k: 'wave', id: p.id });
    } else if (m.t === 'leave') this.remove(p);
  }

  command(m) {
    switch (m.c) {
      case 'menu': if (!this.game) this.toMenu(); break;
      case 'lobby': if (!this.game) this.toLobby(); break;
      case 'pick': {
        const i = m.i | 0;
        if (this.mode !== 'menu' || !GAMES[i]) return;
        this.pick = i;
        this.patchStage({ pick: i });
        const vip = this.vip;
        if (vip?.pad?.type === 'menu') { vip.pad.pick = i; vip.pad.sig = undefined; vip.send({ t: 'pick', i }); }
        break;
      }
      case 'surprise': {
        // Something that suits this many people, preferably something new tonight.
        const fits = [...GAMES.keys()].filter((i) => GAMES[i].min <= this.around.length && i !== this.pick);
        const fresh = fits.filter((i) => !this.played.has(i));
        const from = fresh.length ? fresh : fits;
        if (from.length) this.command({ c: 'pick', i: from[crypto.randomInt(from.length)] });
        break;
      }
      case 'start':
        if (this.mode === 'menu') this.startGame(Number.isInteger(m.i) && GAMES[m.i] ? m.i : this.pick);
        break;
      case 'again': if (this.mode === 'over') this.startGame(this.pick); break;
      case 'skip': if (!this.paused) this.game?.skip(); break;
      case 'pause': if (this.game) { this.hostPaused = false; this.setPaused(!this.paused); } break;
      case 'quit': this.game?.abort(); break;
    }
  }

  setPaused(on) {
    if (on === this.paused || (on && !this.game)) return;
    if (on) {
      this.pausedAt = Date.now();
      this.paused = true;
      this.game.pause();
    } else {
      const slept = Date.now() - this.pausedAt;
      this.paused = false;
      if (this.stage?.endsAt) this.stage.endsAt += slept;
      for (const p of this.players.values()) if (p.pad?.endsAt) p.pad.endsAt += slept;
      this.game?.resume();
    }
    this.toHost({ t: 'pause', on, left: this.leftOf(this.stage?.endsAt) });
    for (const p of this.players.values()) p.send({ t: 'pause', on, left: this.leftOf(p.pad?.endsAt) });
  }

  // ---------------------------------------------------------------- playing
  async startGame(i) {
    const def = GAMES[i];
    if (this.game || !def) return;
    if (this.around.length < def.min) {
      this.toHost({ t: 'fx', k: 'need', n: def.min });
      this.vip?.send({ t: 'nope', text: `${def.name} needs ${def.min} players.` });
      return;
    }
    for (const p of this.list) if (!p.connected && Date.now() - p.leftAt > AWAY) this.players.delete(p.id);
    this.pick = i;
    this.played.add(i);
    this.mode = 'game';
    for (const p of this.players.values()) { p.score = 0; p.pad = null; }
    const game = new Game(this, def);
    this.game = game;
    this.sendRoom();
    let finished = false;
    try {
      await game.run();
      finished = true;
    } catch (e) {
      if (!(e instanceof Abort)) console.error(`${def.id} crashed`, e);
    }
    if (this.dead) return;
    game.dispose();
    this.game = null;
    this.paused = false;
    this.toHost({ t: 'pause', on: false });
    this.toPhones({ t: 'pause', on: false });
    if (finished) {
      this.mode = 'over';
      this.places = game.places();
      this.refreshPads();
      this.sendRoom();
    } else if (this.around.length >= MIN_PLAYERS) this.toMenu();
    else this.toLobby();
  }

  destroy() {
    this.dead = true;
    this.game?.abort();
    this.game?.dispose();
    this.toPhones({ t: 'bye' });
  }
}
