import { shuffle, clean, same } from '../util.js';

export default {
  id: 'slidingscale', name: 'Sliding Scale', bg: 'green', min: 2, mins: 7,
  tagline: 'Give a clue for a secret spot between two opposites.',
  how: ['You get two opposites and a secret spot between them.', 'Write a clue that belongs exactly there.', 'Everyone slides to where they think it goes.'],

  async play(g) {
    const laps = g.n < 3 ? 3 : g.n < 5 ? 2 : 1;
    for (let lap = 0; lap < laps; lap++) {
      const cards = new Map(g.deal('scales', g.n).map((ends, i) => [g.players[i].id, { ends, at: 6 + Math.round(Math.random() * 88) }]));
      const said = await g.ask({
        tv: { scene: 'write', title: 'Your phone shows a secret spot on a scale', text: 'Write a clue that belongs exactly there' },
        ms: 75_000,
        pad: (p) => { const c = cards.get(p.id); return { type: 'text', title: 'What belongs right here?', scale: c, prompts: ['Your clue'], max: 28, hint: 'A thing, a person, a place' }; },
        accept(p, v) {
          const t = clean(v?.text, 28);
          if (!t) return null;
          return cards.get(p.id).ends.some((e) => same(e, t)) ? { error: 'Don’t use the words on the scale' } : { value: t };
        },
        locked: () => ({ title: 'Clue in', text: 'Waiting for the others' }),
      });
      const order = shuffle(g.players.filter((p) => said.has(p.id)));
      for (const [i, p] of order.entries()) {
        await round(g, p, said.get(p.id), cards.get(p.id), `plank${lap}-${i}`);
        if (order.length > 5 && i === 3) await g.scores(5000);
      }
      if (lap < laps - 1) await g.scores(5000);
    }
  },
};

const worth = (off) => (off <= 4 ? 1000 : off <= 10 ? 600 : off <= 18 ? 300 : 0);

async function round(g, giver, clue, { ends, at }, sid) {
  const got = await g.ask({
    tv: { scene: 'plank', sid, giver: giver.id, clue, ends },
    who: g.players.filter((p) => p !== giver),
    ms: 35_000,
    pad: () => ({ type: 'slider', title: clue, ends, min: 0, max: 100, step: 1 }),
    accept(p, v) { const n = Number(v); return Number.isFinite(n) ? { value: Math.max(0, Math.min(100, Math.round(n))) } : null; },
    others: () => ({ type: 'wait', title: 'Your clue is up', text: 'Don’t give it away' }),
  });
  const pins = [...got].map(([id, v]) => ({ id, v, pts: worth(Math.abs(v - at)) }));
  await g.beat({ pins }, 1600 + pins.length * 200);
  let sum = 0;
  for (const p of pins) sum += g.award(p.id, p.pts);
  const tip = pins.length ? g.award(giver, 10 * Math.round(sum / pins.length / 10)) : 0;
  await g.beat({ at, tip }, 6400);
}
