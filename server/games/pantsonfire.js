import { shuffle, clean, same } from '../util.js';

const IDEAS = ['a job you once had', 'the worst thing you’ve eaten', 'somebody famous you met', 'a record you hold', 'a strange injury', 'your first pet', 'a place you got lost', 'something you broke', 'a talent nobody knows about', 'a nickname', 'a thing you’ve never done', 'something you won'];

export default {
  id: 'pantsonfire', name: 'Pants on Fire', bg: 'pink', min: 2, mins: 8,
  tagline: 'Two truths, one lie. Whose trousers are smoking?',
  how: ['Write two true things about you and one lie.', 'Your three lines go up on the TV.', 'Spot the lies. Fool people with yours.'],

  async play(g) {
    const laps = g.n < 4 ? 2 : 1;
    for (let lap = 0; lap < laps; lap++) {
      const sets = await write(g, lap);
      const order = shuffle(g.players.filter((p) => sets.get(p.id)?.length === 3));
      for (const [i, p] of order.entries()) {
        await round(g, p, sets.get(p.id), `fib${lap}-${i}`);
        if (order.length > 5 && i === 3) await g.scores();
      }
      if (lap < laps - 1) await g.scores();
    }
  },
};

async function write(g, lap) {
  const sets = new Map(g.players.map((p) => [p.id, []]));
  await g.ask({
    tv: { scene: 'write', title: lap ? 'One more time, with new ones' : 'On your phone', text: 'Two truths and a lie. All about you.' },
    ms: 150_000,
    pad: () => ({
      type: 'text', title: 'Two truths and a lie', prompts: ['Something true about you', 'Something else that’s true', 'Now lie to us'],
      max: 60, ideas: shuffle(IDEAS).slice(0, 4),
    }),
    accept(p, v) {
      const mine = sets.get(p.id);
      const t = clean(v?.text);
      if (!t || v.i !== mine.length) return null;
      if (mine.some((x) => same(x, t))) return { error: 'You already said that' };
      mine.push(t);
      p.pad.start = mine.length;
      return mine.length === 3 ? { value: true } : { again: {} };
    },
    locked: () => ({ title: 'Practise your poker face', text: 'Waiting for the others' }),
  });
  return sets;
}

async function round(g, liar, lines, sid) {
  const options = shuffle(lines.map((text, i) => ({ id: `s${i}`, text })));
  const lie = 's2';
  const got = await g.ask({
    tv: { scene: 'fibs', sid, liar: liar.id, options },
    who: g.players.filter((p) => p !== liar),
    ms: 35_000,
    pad: () => ({ type: 'choice', title: `Which one is ${liar.name}’s lie?`, options }),
    accept: (p, v) => (options.some((o) => o.id === v) ? { value: v } : null),
    locked: () => ({ title: 'Accusation made', text: 'Stare at them' }),
    others: () => ({ type: 'wait', title: 'Say nothing', text: 'They’re working you out' }),
  });
  const votes = Object.fromEntries(options.map((o) => [o.id, [...got].filter(([, v]) => v === o.id).map(([id]) => id)]));
  await g.beat({ votes }, 1500 + got.size * 160);
  const pts = {};
  for (const id of votes[lie]) pts[id] = g.award(id, 500);
  const fooled = got.size - votes[lie].length;
  if (fooled) pts[liar.id] = g.award(liar, fooled * 350);
  await g.beat({ lie, pts, fooled }, 6200);
}
