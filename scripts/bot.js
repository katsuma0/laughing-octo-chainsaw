import WebSocket from 'ws';
import { LISTS } from '../server/lists.js';
import { fitting, starting } from '../server/words.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LINES = ['a damp sandwich', 'my uncle', 'forty geese', 'a polite ghost', 'soup', 'the moon', 'seven spoons', 'a tiny hat', 'regret', 'cheese', 'pizza', 'dog'];

/**
 * A pretend phone. `pace` scales how long it thinks, in ms. Bots given the same
 * `table` object pass notes under it, so some of them guess right now and then.
 */
export function bot(url, code, name, { pace = 1500, onPad, table = {} } = {}) {
  const ws = new WebSocket(`${url.replace(/^http/, 'ws')}/ws`);
  const b = { ws, name, pads: [], errors: [], close: () => ws.close() };
  const send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  b.send = send;
  let timers = [];
  let key = null;
  let hot = null;
  const answer = (p) => {
    if (p.secret?.note) { table.secret = p.secret.word; return pick(LINES).split(' ').pop(); }
    if (p.title === 'One guess') return Math.random() < 0.5 ? table.secret : pick(LINES);
    if (p.letters) return pick(fitting(p.letters).filter((w) => w.length < 10));
    const list = LISTS.find((l) => l.ask === (p.title && LISTS.some((x) => x.ask === p.title) ? p.title : p.prompts?.[0]));
    return list && Math.random() < 0.85 ? pick(list.items).name : pick(LINES);
  };
  const wait = (ms, fn) => timers.push(setTimeout(fn, ms));
  const think = () => pace * (0.4 + Math.random());
  const put = (v) => send({ t: 'in', key, v });

  const play = {
    text(p) {
      let i = p.start || 0;
      const go = () => wait(think(), () => put({ i, text: p.title === 'Match the room' ? pick(LINES.slice(0, 2)) : answer(p) }));
      b.fb = () => { if (++i < p.prompts.length) go(); };
      b.nope = go;
      go();
    },
    // Holding the balloon or the bomb: mostly right, sometimes wrong, sometimes frozen.
    hot(p) {
      const take = () => {
        if (hot.turn !== b.id || hot.out) return;
        const w = answer(hot);
        wait(think() * 1.2, () => { put({ live: w.slice(0, 3) }); put({ live: w }); put({ say: w }); });
      };
      hot = { ...p };
      b.fb = (m) => { const held = hot.turn; Object.assign(hot, m); if (m.no || (m.turn && (m.turn !== held || m.letters))) take(); };
      take();
    },
    choice(p) {
      const ids = (p.people || p.options.map((o) => o.id)).filter((id) => !(p.off || []).includes(id));
      wait(think(), () => put(pick(ids)));
    },
    map: () => wait(think(), () => put({ lat: Math.random() * 110 - 45, lon: Math.random() * 340 - 170 })),
    sort(p) {
      let i = p.at || 0;
      const next = () => { if (i >= p.items.length) return; put({ i, side: Math.random() < 0.8 ? p.items[i][1] : 1 - p.items[i][1] }); i++; wait(think() * 0.6, next); };
      wait(think(), next);
    },
    stick() { // stroll in circles, shoving now and then
      let a = Math.random() * 6.3;
      const turn = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
      const walk = () => { a += turn; put({ x: Math.cos(a) * 0.9, y: Math.sin(a) * 0.9, shove: Math.random() < 0.18 ? 1 : 0 }); wait(260, walk); };
      wait(200, walk);
    },
    grid: (p) => wait(think(), () => put(Math.floor(Math.random() * p.cells.length))),
    // Asks people things, gets bored and wants to vote, and once in a while takes a guess at the place.
    spy(p) {
      const s = { ...p };
      const ask = () => { if (s.asker === b.id) wait(think() * 2, () => put({ ask: pick(s.people.filter((id) => id !== b.id && (id !== s.from || s.people.length < 3))) })); };
      b.fb = (m) => { const was = s.asker; Object.assign(s, m); if (m.asker && m.asker !== was) ask(); };
      ask();
      wait(pace * (8 + Math.random() * 14), () => put({ ready: true }));
      if (p.spy && Math.random() < 0.3) wait(pace * (6 + Math.random() * 8), () => put({ place: pick(p.places) }));
    },
    order: () => wait(think(), () => put([0, 1, 2, 3].sort(() => Math.random() - 0.5))),
    letters: (p) => wait(think() * 2, () => put({ a: p.cats.map(() => (Math.random() < 0.85 ? starting(p.letter) : '')), done: true })),
    object: (p) => wait(think(), () => put(Math.random() < 0.4 ? [pick(p.answers).id] : [])),
    slider: (p) => wait(think(), () => put(p.min + Math.random() * (p.max - p.min))),
    draw: () => wait(think(), () => put({ ink: doodle() })),
    guess() { const go = () => { put(table.word && Math.random() < 0.3 ? table.word : pick(LINES)); wait(think() * 1.5, go); }; wait(think(), go); },
    easel(p) {
      table.word = p.word;
      let at = 0;
      for (const s of doodle()) {
        wait(at, () => put({ start: { ...s, p: s.p.slice(0, 2) } }));
        for (let i = 2; i < s.p.length; i += 6) wait((at += Math.max(1, pace / 60)), () => put({ more: s.p.slice(i, i + 6) }));
        at += pace / 5;
      }
    },
    signal: (p) => wait(p.wait * Math.min(1, pace / 500) + 180 + Math.random() * 200, () => put(Math.random() < 0.15 ? { early: true } : { ms: 180 + Math.random() * 200 })),
    stopwatch: (p) => wait(think(), () => put({ ms: p.target + (Math.random() - 0.5) * 2000 })),
    tiles: (p) => p.boards.forEach((_, i) => wait((i + 1) * think() * 0.5, () => put({ n: i + 1, ms: (i + 1) * 900 }))),
    churn(p) { const t0 = Date.now(); let n = 0; const go = () => { n += 1 + (Math.random() * 3 | 0); put({ n, ms: Date.now() - t0 }); if (n < p.goal) wait(pace / 12, go); }; go(); },
    melt() { wait(Math.min(pace, 1000), () => put('hold')); wait(pace * 2 + Math.random() * pace * 6, () => put('drop')); },
  };

  ws.on('open', () => send({ t: 'join', code, name }));
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'p') send({ t: 'q', n: m.n });
    else if (m.t === 'you') { b.id = m.id; b.token = m.token; }
    else if (m.t === 'nojoin') b.errors.push(m.text || m.why);
    else if (m.t === 'fb') b.fb?.(m);
    else if (m.t === 'nope') b.nope?.();
    else if (m.t === 'pad' && m.key !== key) {
      key = b.key = m.key;
      timers.forEach(clearTimeout);
      timers = [];
      b.fb = b.nope = null;
      b.pads.push(m.type);
      onPad?.(m, b);
      play[m.type]?.(m);
    }
  });
  ws.on('close', () => timers.forEach(clearTimeout));
  return b;
}

export function doodle() {
  const out = [];
  for (let s = 0; s < 4; s++) {
    const cx = 250 + Math.random() * 500, cy = 250 + Math.random() * 500, r = 60 + Math.random() * 170, k = 1 + (Math.random() * 3 | 0);
    const p = [];
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; p.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a * k))); }
    out.push({ c: s % 4, w: s % 2, p });
  }
  return out;
}
