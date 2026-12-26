import { shuffle } from './util.js';
import { DECKS } from './content/index.js';

const SPEED = Number(process.env.RUMPUS_SPEED) || 1; // tests run the clock faster
const GRACE = 900; // phones auto-send at zero; allow for the trip

export class Abort extends Error {}

/**
 * Runs one game. Each game is a plain async script (see games/*.js) that calls:
 *   show()  put a scene on the TV for a moment
 *   beat()  change that scene and wait
 *   ask()   put controls on phones and collect answers until everyone's in or time's up
 */
export class Game {
  constructor(room, def) {
    this.room = room;
    this.def = def;
    this.players = room.list; // including phones that have dozed off; they pick up where the game is
    this.bg = def.bg;
    this.n = this.players.length;
    this.input = null;
    this.current = null;
    this.dead = false;
  }

  // ---------------------------------------------------------------- lifecycle
  async run() {
    await this.show({ scene: 'intro', game: this.def.id, name: this.def.name, how: this.def.how }, 11_000, () => ({
      type: 'wait', title: this.def.name, text: this.def.tagline,
    }));
    await this.def.play(this);
    await this.podium();
  }

  pause() {
    const c = this.current;
    if (!c || !c.timer) return;
    clearTimeout(c.timer);
    c.timer = null;
    c.left -= Date.now() - c.at;
  }

  resume() {
    const c = this.current;
    if (!c || c.timer) return;
    c.at = Date.now();
    c.timer = setTimeout(c.end, Math.max(0, c.left));
  }

  skip() { this.current?.end(); }

  abort() {
    this.dead = true;
    this.current?.fail(new Abort());
  }

  dispose() {
    this.input = null;
    this.onPeople = null;
    if (this.current?.timer) clearTimeout(this.current.timer);
  }

  peopleChanged() { this.onPeople?.(); }
  replay(ws) { this.onReplay?.(ws); }

  receive(p, m) {
    if (!this.input || !this.players.includes(p)) return;
    if (m.key !== undefined && p.pad && m.key !== p.pad.key) return; // late tap from the last screen
    this.input(p, m.v, m);
  }

  /** Wait, in a way that can be paused, skipped or aborted. */
  sleep(ms) {
    if (this.dead) return Promise.reject(new Abort());
    return new Promise((resolve, reject) => {
      const c = { left: ms / SPEED, at: Date.now(), timer: null };
      const clear = () => { clearTimeout(c.timer); if (this.current === c) this.current = null; };
      c.end = () => { clear(); resolve(); };
      c.fail = (e) => { clear(); reject(e); };
      this.current = c;
      if (!this.room.paused) c.timer = setTimeout(c.end, c.left);
    });
  }

  // ---------------------------------------------------------------- putting things on screens
  idle(text = 'Eyes on the TV') { return { type: 'wait', title: text }; }

  pads(fn, ms = 0) {
    for (const p of this.players) this.room.setPad(p, { bg: this.bg, ...(fn?.(p) || this.idle()) }, ms);
  }

  async show(stage, ms, pad) {
    this.room.setStage({ bg: this.bg, ...stage });
    if (pad !== null) this.pads(pad);
    if (ms) await this.sleep(ms);
  }

  async beat(patch, ms) {
    this.room.patchStage(patch);
    if (ms) await this.sleep(ms);
  }

  /**
   * Collect one answer from each player in `who`.
   * accept(p, v) returns { value }, { error }, { again: feedback } or null to ignore.
   * onInput(p, v) sees everything first (live drawing); tick(left) runs a few times a second.
   */
  async ask({ tv, pad, who = this.players, ms, accept, early = true, locked, others, onInput, tick, grace = GRACE, clock = true }) {
    const answers = new Map();
    const ids = new Set(who.map((p) => p.id));
    if (tv) this.room.setStage({ bg: this.bg, ...tv }, { ms, timer: clock, open: true, who: [...ids] });
    this.pads((p) => (ids.has(p.id) ? pad(p) : others?.(p)), ms);
    let resolveEarly = null;
    const check = () => {
      if (!early || !answers.size) return;
      if (who.every((p) => answers.has(p.id) || !p.connected)) resolveEarly?.();
    };
    const lock = (p, value) => {
      answers.set(p.id, value);
      this.room.markDone(p.id);
      if (locked !== false) this.room.setPad(p, { bg: this.bg, type: 'wait', mood: 'happy', ...(locked?.(p, value) || { title: 'Locked in' }) });
      check();
    };
    this.input = (p, v, m) => {
      if (onInput?.(p, v)) return;
      if (!ids.has(p.id) || answers.has(p.id)) return;
      const r = accept ? accept(p, v, m) : { value: v };
      if (!r) return;
      if (r.error) p.send({ t: 'nope', text: r.error });
      else if (r.again) p.send({ t: 'fb', ...r.again });
      else lock(p, r.value);
    };
    this.onPeople = check;
    const wait = this.sleep(ms + grace * SPEED);
    resolveEarly = this.current?.end;
    const endsAt = Date.now() + ms;
    const ticker = tick && setInterval(() => {
      if (!this.room.paused) tick(this.room.leftOf(this.room.stage.endsAt || endsAt));
    }, 100);
    try { await wait; } finally { clearInterval(ticker); this.input = null; this.onPeople = null; }
    this.room.closeStage();
    await this.sleep(650);
    return answers;
  }

  // ---------------------------------------------------------------- shared moments
  card(title, sub, ms = 2600) {
    return this.show({ scene: 'card', title, sub }, ms, () => ({ type: 'wait', title, text: sub }));
  }

  award(p, pts) {
    const player = typeof p === 'string' ? this.players.find((q) => q.id === p) : p;
    if (!player || !pts) return 0;
    player.score += Math.round(pts);
    return Math.round(pts);
  }

  standings() {
    return [...this.players].sort((a, b) => b.score - a.score);
  }

  places() {
    const out = new Map();
    let place = 0;
    let last = null;
    this.standings().forEach((p, i) => {
      if (p.score !== last) { place = i + 1; last = p.score; }
      out.set(p.id, place);
    });
    return out;
  }

  rows() {
    const places = this.places();
    return this.standings().map((p) => ({ id: p.id, score: p.score, was: this.before?.get(p.id) || 0, place: places.get(p.id) }));
  }

  async scores(ms = 6000) {
    const rows = this.rows();
    const places = this.places();
    this.before = new Map(this.players.map((p) => [p.id, p.score]));
    this.room.sendRoom();
    await this.show({ scene: 'scores', rows }, ms, (p) => ({
      type: 'wait', title: `${ordinal(places.get(p.id))} place`, text: `${p.score.toLocaleString('en-US')} points`, mood: places.get(p.id) === 1 ? 'happy' : 'idle',
    }));
  }

  async podium() {
    const rows = this.rows();
    for (const r of rows) if (r.place === 1 && r.score > 0) this.players.find((p) => p.id === r.id).crowns++;
    this.before = null;
    this.room.sendRoom();
    await this.show({ scene: 'podium', rows, name: this.def.name }, 5500, () => ({ type: 'wait', title: 'Drum roll' }));
  }

  // ---------------------------------------------------------------- content
  /** Deal n items from a named deck, reshuffling only once it runs out. */
  deal(name, n) {
    const out = [];
    while (out.length < n) {
      let pile = this.room.decks.get(name);
      if (!pile?.length) {
        pile = shuffle(DECKS[name]);
        this.room.decks.set(name, pile);
      }
      out.push(pile.pop());
    }
    return out;
  }
}

export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
