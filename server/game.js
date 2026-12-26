import { shuffle } from './util.js';
import { DECKS } from './content/index.js';

const SPEED = Number(process.env.RUMPUS_SPEED) || 1; // tests run the clock faster
const GRACE = 900; // phones auto-send at zero; allow for the trip
const HOLD = 10_000; // how long everyone waits for a phone that has just dropped off
const DOZE = 60_000; // gone longer than this and the game carries on without them
const CARD = { pink: 'ink', gold: 'pink', green: 'gold' }; // title cards flash up on another colour

export class Abort extends Error {}

/**
 * Runs one game. Each game is a plain async script (see games/*.js) that calls:
 *   show()  put a scene on the TV for a moment
 *   beat()  change that scene and wait
 *   ask()   put controls on phones and collect answers until everyone's in or time's up
 *   open()  put controls on phones and let the game make up its own rules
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
    this.since = 0; // when the game last came back from a pause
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
    this.since = Date.now();
    if (c && !c.timer) {
      c.at = this.since;
      c.timer = setTimeout(c.end, Math.max(0, c.left));
    }
    this.onPeople?.();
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

  /** Phones lock themselves and Wi-Fi hiccups, so somebody who dropped off a moment ago still counts as here. */
  about(p, ms = DOZE) {
    return p.connected || (!p.left && Date.now() - Math.max(p.leftAt, this.since) < ms / SPEED);
  }

  /** How much longer to hold things up for this person, given when we started needing them. */
  patience(p, from = 0) {
    if (p.connected || !this.about(p)) return 0;
    return Math.max(0, HOLD / SPEED - (Date.now() - Math.max(p.leftAt, this.since, from)));
  }

  /** It's this person's turn. If their phone has dozed off, nudge them and give them a moment. Says if they made it. */
  async here(p) {
    const hold = this.patience(p, Date.now());
    if (!hold) return p.connected;
    this.room.setStage({ bg: CARD[this.bg], game: this.def.id, scene: 'card', title: `Wake up, ${p.name}`, sub: 'Unlock your phone, it’s your turn', face: p.id, doze: true });
    this.pads((q) => ({ type: 'wait', title: q === p ? 'You’re up' : `Waiting for ${p.name}` }));
    const wait = this.sleep(hold * SPEED);
    const { end } = this.current;
    this.onPeople = () => { if (p.connected || p.left) end(); };
    try { await wait; } finally { this.onPeople = null; }
    return p.connected;
  }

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
    this.room.setStage({ bg: this.bg, game: this.def.id, ...stage });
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
    if (tv) this.room.setStage({ bg: this.bg, game: this.def.id, ...tv }, { ms, timer: clock, open: true, who: [...ids] });
    this.pads((p) => (ids.has(p.id) ? pad(p) : others?.(p)), ms);
    const from = Date.now();
    let resolveEarly = null;
    let later = null;
    // Everyone's in? Phones that have only just dropped off get a little while to come back first.
    const check = () => {
      clearTimeout(later);
      if (!early || !answers.size || this.room.paused) return;
      const out = who.filter((p) => !answers.has(p.id));
      if (out.some((p) => p.connected)) return;
      const hold = Math.max(0, ...out.map((p) => this.patience(p, from)));
      if (hold) later = setTimeout(check, hold + 5); else resolveEarly?.();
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
    try { await wait; } finally { clearInterval(ticker); clearTimeout(later); this.input = null; this.onPeople = null; }
    this.room.closeStage();
    await this.sleep(650);
    return answers;
  }

  /**
   * Controls that stay put while the game runs its own rules: passing things round, driving about.
   * onInput(p, v, stop) sees every tap, tick(dt, stop) runs every `every` ms with game time gone by.
   * Ends when either calls stop(), when time's up, or when somebody skips.
   */
  async open({ tv, pad, ms, clock = false, who = this.players, onInput, tick, every = 100, onPeople }) {
    this.room.setStage({ bg: this.bg, game: this.def.id, ...tv }, { ms, timer: clock, open: false, who: who.map((p) => p.id) });
    if (pad !== null) this.pads(pad, clock ? ms : 0);
    const wait = this.sleep(ms);
    const { end } = this.current;
    let over = false;
    const stop = () => { if (!over) { over = true; end(); } };
    this.input = (p, v) => { if (!over) onInput?.(p, v, stop); };
    this.onPeople = () => { if (!over) onPeople?.(stop); };
    let last = Date.now();
    const ticker = tick && setInterval(() => {
      const now = Date.now();
      const dt = Math.min(250, now - last) * SPEED;
      last = now;
      if (!over && !this.room.paused) tick(dt, stop);
    }, every);
    try { await wait; } finally { over = true; clearInterval(ticker); this.input = null; this.onPeople = null; }
  }

  /** Change the pad that's already on a phone without replacing it. */
  tell(p, patch) {
    if (!p.pad) return;
    Object.assign(p.pad, patch);
    p.send({ t: 'fb', ...patch });
  }

  // ---------------------------------------------------------------- shared moments
  card(title, sub, ms = 2900, more) {
    const bg = CARD[this.bg];
    return this.show({ scene: 'card', bg, title, sub, ...more }, ms, () => ({ type: 'wait', bg, title, text: sub }));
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
