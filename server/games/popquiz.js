import { passItOn } from './passing.js';
import { find } from '../lists.js';
import { shuffle, pickOne } from '../util.js';

const rand = (a, b) => a + Math.random() * (b - a);

export default {
  id: 'popquiz', name: 'Pop Quiz', bg: 'pink', min: 2, mins: 6,
  tagline: 'Name something, anything, before the balloon bursts on you.',
  how: ['Everyone shares one category, like fruit.', 'Give a new answer to pass the balloon on.', 'If it pops on you, you sink. Rare answers lift you back up.'],

  async play(g) {
    const start = g.n > 5 ? 2 : 3;
    const lives = Object.fromEntries(g.players.map((p) => [p.id, start]));
    let alive = [...g.players];
    let first = pickOne(alive);

    for (let round = 1; alive.length > 1 && round <= 16; round++) {
      const [list] = g.deal('lists', 1);
      const used = new Set();
      const lifted = new Set();
      const loser = await passItOn(g, {
        tv: { scene: 'sky', sid: 'sky', title: list.ask, lives: { ...lives }, round, said: null, popped: null, missed: null },
        pad: { title: list.ask },
        alive, first,
        fuse: rand(14_000, 32_000),
        least: 6000,
        check(p, text) {
          const it = find(list, text);
          if (!it) return { no: 'Not on our list' };
          if (used.has(it)) return { no: `${it.name} has been said` };
          used.add(it);
          const pts = g.award(p, 50 + 10 * Math.round(it.rare * 20));
          // A clever answer earns a balloon back, once a round, until the crowd thins out.
          const lift = it.rare > 0.5 && lives[p.id] < start && !lifted.has(p.id) && round <= 10;
          if (lift) { lives[p.id]++; lifted.add(p.id); }
          return { text: it.name, rare: it.rare > 0.5, pts, then: { lives: { ...lives } } };
        },
      });
      if (!loser) { first = pickOne(alive); continue; }

      lives[loser.id]--;
      for (const p of alive) if (p !== loser) g.award(p, 150);
      const missed = shuffle(list.items.filter((it) => !used.has(it) && it.rare > 0.15 && it.rare < 0.75)).slice(0, 4).map((it) => it.name);
      for (const p of g.players) g.tell(p, { popped: loser.id, turn: null, next: null });
      await g.beat({ popped: loser.id, turn: null, lives: { ...lives }, missed }, 4600);
      const i = alive.indexOf(loser);
      if (!lives[loser.id]) alive = alive.filter((p) => p !== loser);
      first = alive[i % alive.length];
    }
    // Still up there when it's over
    for (const p of alive) g.award(p, alive.length === 1 ? 1000 : 500);
  },
};
