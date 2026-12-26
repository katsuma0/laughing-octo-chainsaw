import { plus } from '../util.js';

const RANK = [1000, 800, 650, 500, 400, 300, 200, 100];
const rand = (a, b) => a + Math.random() * (b - a);
const secs = (ms) => `${(ms / 1000).toFixed(2)}s`;

export default {
  id: 'butterfingers', name: 'Butterfingers', bg: 'gold', min: 2, mins: 4,
  tagline: 'Quick-fire thumb games. Pure reflexes.',
  how: ['A run of tiny games on your phone.', 'Tap, hold or let go at the right moment.', 'The better your timing, the more you score.'],

  async play(g) {
    await signal(g);
    await tiles(g, 3);
    await stopwatch(g);
    await churn(g, 40);
    await g.scores(4500);
    await melt(g);
    await signal(g);
    await tiles(g, 4);
    await churn(g, 60, 2);
  },
};

const brief = (g, title, sub) => g.card(title, sub, 3800);

/** Rank by value (smaller is better unless `high`) and show the table. */
async function results(g, title, got, label, { high = false, mult = 1, missing = 'Nothing' } = {}) {
  const ok = [...got].filter(([, v]) => v !== null).sort((a, b) => (high ? b[1] - a[1] : a[1] - b[1]));
  const rows = [];
  let prev = null;
  ok.forEach(([id, v], i) => {
    const pts = prev && prev.v === v ? prev.pts : RANK[i] * mult;
    prev = { v, pts };
    g.award(id, pts);
    rows.push({ id, label: label(v), pts });
  });
  for (const p of g.players) if (!rows.some((r) => r.id === p.id)) rows.push({ id: p.id, label: got.has(p.id) ? missing : 'No answer', pts: 0 });
  const of = (p) => rows.find((r) => r.id === p.id);
  await g.show({ scene: 'results', title, rows }, 4800, (p) => ({ type: 'wait', mood: of(p).pts ? 'happy' : 'sad', title: of(p).label, text: of(p).pts ? plus(of(p).pts) : 'No points' }));
}

async function signal(g) {
  await brief(g, 'Wait for it', 'Tap the moment your phone says NOW');
  const wait = Math.round(rand(2200, 6500));
  let gone = false;
  const ms = wait + 3000;
  const got = await g.ask({
    tv: { scene: 'signal', go: false }, clock: false, ms,
    // Phones time themselves, so a slow connection never costs you.
    pad: () => ({ type: 'signal', wait }),
    accept: (p, v) => (v?.early ? { value: null } : Number.isFinite(v?.ms) && v.ms > 0 ? { value: Math.round(v.ms) } : null),
    locked: (p, v) => (v === null ? { title: 'Too soon', mood: 'sad' } : { title: `${v} ms` }),
    tick(left) { if (!gone && left <= ms - wait) { gone = true; g.room.patchStage({ go: true }); } },
  });
  await results(g, 'Fastest thumbs', got, (v) => `${v} ms`, { missing: 'Too soon' });
}

async function stopwatch(g) {
  const target = Math.round(rand(5, 9)) * 1000;
  await brief(g, 'Count in your head', `Stop the clock at exactly ${target / 1000} seconds`);
  const got = await g.ask({
    tv: { scene: 'stopwatch', target }, clock: false, ms: target + 5000,
    pad: () => ({ type: 'stopwatch', target }),
    accept: (p, v) => (Number.isFinite(v?.ms) ? { value: Math.round(v.ms) } : null),
    locked: () => ({ title: 'Stopped', text: 'No peeking' }),
  });
  const off = new Map([...got].map(([id, v]) => [id, Math.abs(v - target)]));
  await results(g, `Closest to ${target / 1000} seconds`, off, (v) => `${secs(v)} off`);
}

async function tiles(g, size) {
  await brief(g, 'Spot the odd one', 'Tap the tile that is different, five times');
  const boards = Array.from({ length: 5 }, (_, i) => ({ n: size + (i > 2 ? 1 : 0), kind: i % 5 }))
    .map((b) => ({ ...b, odd: Math.floor(Math.random() * b.n * b.n) }));
  await race(g, { title: 'Sharpest eyes', pad: { type: 'tiles', boards }, goal: boards.length, ms: 40_000, tv: 'Spot the odd one' });
}

async function churn(g, goal, mult = 1) {
  await brief(g, mult === 2 ? 'Final churn' : 'Churn the butter', mult === 2 ? `${goal} taps. Points are doubled` : `First to ${goal} taps. Go fast`);
  await race(g, { title: 'Churn champions', pad: { type: 'churn', goal }, goal, ms: 25_000, tv: `${goal} taps`, mult });
}

async function race(g, { title, pad, goal, ms, tv, mult = 1 }) {
  const at = new Map();
  const run = (id, n) => g.room.toHost({ t: 'fx', k: 'run', id, f: n / goal });
  g.onReplay = () => at.forEach((n, id) => run(id, n));
  const got = await g.ask({
    tv: { scene: 'race', title: tv }, ms,
    pad: () => pad,
    accept(p, v) {
      const n = Math.min(goal, v?.n | 0);
      if (n <= (at.get(p.id) || 0)) return null;
      at.set(p.id, n);
      p.pad.done = n; // a refreshed phone carries on from here
      run(p.id, n);
      return n >= goal ? { value: Number.isFinite(v.ms) ? Math.round(v.ms) : ms } : { again: {} };
    },
    locked: (p, v) => ({ title: 'Finished', text: secs(v) }),
  });
  g.onReplay = null;
  // Anyone who didn't finish ranks behind, by how far they got.
  for (const [id, n] of at) if (!got.has(id)) got.set(id, ms + (goal - n) * 1000);
  await results(g, title, got, (v) => (v < ms ? secs(v) : `${goal - (v - ms) / 1000} of ${goal}`), { mult });
}

async function melt(g) {
  await brief(g, 'Hold the butter', 'Hold your thumb down. Let go before it melts');
  const lasts = Math.round(rand(5000, 15_000));
  const ready = 2500;
  const holding = new Set();
  const safe = new Map();
  const say = (id, state, t) => g.room.toHost({ t: 'fx', k: 'melt', id, state, t });
  g.onReplay = () => holding.forEach((id) => { say(id, 'on'); if (safe.has(id)) say(id, 'safe', safe.get(id)); });
  const got = await g.ask({
    tv: { scene: 'melt', ready }, clock: false, grace: 0, ms: ready + lasts,
    pad: () => ({ type: 'melt', ready }),
    accept(p, v) {
      const now = ready + lasts - g.room.leftOf(g.room.stage.endsAt);
      if (v === 'hold' && now < ready + 600) { holding.add(p.id); say(p.id, 'on'); return { again: {} }; }
      if (v !== 'drop' || !holding.has(p.id)) return null;
      if (now < ready) { holding.delete(p.id); say(p.id, 'off'); return { again: {} }; }
      safe.set(p.id, now - ready);
      say(p.id, 'safe', now - ready);
      return { value: now - ready };
    },
    locked: (p, v) => ({ title: 'Safe', text: `You held for ${secs(v)}` }),
  });
  g.onReplay = null;
  for (const id of holding) if (!got.has(id)) got.set(id, null);
  await g.beat({ melted: true, lasts }, 2600);
  await results(g, `It lasted ${secs(lasts)}`, got, secs, { high: true, missing: 'Splat' });
}
