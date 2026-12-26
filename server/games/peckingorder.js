import { shuffle } from '../util.js';

export default {
  id: 'peckingorder', name: 'Pecking Order', bg: 'gold', min: 2, mins: 6,
  tagline: 'Put four things in order the way your friend would.',
  how: ['One player ranks four things, best first.', 'Everyone else predicts the exact order.', 'Points for every spot you get right.'],

  async play(g) {
    const laps = g.n < 4 ? 2 : 1;
    const seats = Array.from({ length: laps }, () => shuffle(g.players)).flat();
    for (const [i, boss] of seats.entries()) {
      if (!(await g.here(boss))) continue;
      const last = i === seats.length - 1;
      if (last) await g.card('Last one', 'Points are doubled', 2600);
      await round(g, boss, `rank${i}`, last ? 2 : 1);
      if (i === Math.ceil(seats.length / 2) - 1 && seats.length > 3) await g.scores(5000);
    }
  },
};

async function round(g, boss, sid, mult) {
  const [{ ask, items }] = g.deal('ranks', 1);
  const options = shuffle(items);
  const base = { scene: 'ranks', sid, boss: boss.id, ask, items: options };
  const got = await g.ask({
    tv: base,
    ms: 45_000,
    pad: (p) => ({ type: 'order', title: ask, sub: p === boss ? 'Your real order, top one first' : `How would ${boss.name} rank them?`, items: options }),
    accept(p, v) {
      return Array.isArray(v) && v.length === 4 && [0, 1, 2, 3].every((n) => v.includes(n)) ? { value: v } : null;
    },
    locked: (p) => ({ title: p === boss ? 'That’s the official order' : 'Prediction in' }),
  });
  const truth = got.get(boss.id);
  if (!truth) { await g.beat({ skipped: true }, 2600); return; }
  const guesses = [...got].filter(([id]) => id !== boss.id);
  const spots = truth.map((item, i) => guesses.filter(([, v]) => v[i] === item).map(([id]) => id));
  const pts = {};
  const perfect = [];
  let hits = 0;
  for (const [id] of guesses) {
    const n = spots.filter((s) => s.includes(id)).length;
    hits += n;
    if (n === 4) perfect.push(id);
    pts[id] = g.award(id, (n * 200 + (n === 4 ? 400 : 0)) * mult);
  }
  if (guesses.length) pts[boss.id] = g.award(boss, 10 * Math.round((hits / guesses.length) * 15) * mult);
  await g.beat({ truth, spots, pts, perfect }, 1800 + 4 * 1500 + 4200);
}
