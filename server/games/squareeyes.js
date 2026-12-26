import { shuffle, clean, same, squash, distance, plus } from '../util.js';

const MS = 26_000;
const HOW = ['blocks', 'zoom', 'tiles', 'shadow', 'torch'];
const HINT = { blocks: 'Coming into focus', zoom: 'Far too close', tiles: 'Bit by bit', shadow: 'Only a shadow', torch: 'By torchlight' };

export default {
  id: 'squareeyes', name: 'Square Eyes', bg: 'gold', min: 2, mins: 5,
  tagline: 'Name the picture before it comes into focus.',
  how: ['A hidden picture gives itself away bit by bit.', 'Type what you think it is, as often as you like.', 'The sooner you get it, the more you score.'],

  async play(g) {
    const ways = [...shuffle(HOW), ...shuffle(HOW)];
    const list = g.deal('pictures', ways.length);
    for (const [i, item] of list.entries()) {
      const last = i === list.length - 1;
      await picture(g, item, ways[i], i, last ? 2 : 1, last ? 'Last one, double points' : `${HINT[ways[i]]}`);
      if (i === 4) await g.scores();
    }
  },
};

async function picture(g, item, how, i, mult, kicker) {
  const base = { scene: 'peep', sid: `peep${i}`, pic: item.id, how, kicker };
  const got = await g.ask({
    tv: base,
    ms: MS,
    pad: () => ({ type: 'guess', title: 'What is it?' }),
    accept(p, v) {
      const t = clean(v, 32);
      if (!t) return null;
      if (item.also.some((x) => same(t, x))) {
        g.room.toHost({ t: 'fx', k: 'guess', id: p.id, ok: true });
        return { value: 10 * Math.round((300 + (700 * g.room.leftOf(g.room.stage.endsAt)) / MS) / 10) * mult };
      }
      const near = item.also.some((x) => squash(x).length > 4 && distance(squash(t), squash(x)) <= 2);
      g.room.toHost({ t: 'fx', k: 'guess', id: p.id, text: near ? 'So close' : t });
      return { again: { text: near ? 'So close!' : 'Nope', near } };
    },
    locked: (p, pts) => ({ title: 'You got it', text: plus(pts) }),
  });
  const winners = [...got].map(([id, pts]) => ({ id, pts: g.award(id, pts) }));
  await g.beat({ answer: item.name, winners }, 4000);
}
