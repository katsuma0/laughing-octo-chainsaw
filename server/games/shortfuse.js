import { passItOn } from './passing.js';
import { isWord } from '../words.js';
import { letters } from '../content/letters.js';
import { pickOne } from '../util.js';

const rand = (a, b) => a + Math.random() * (b - a);

export default {
  id: 'shortfuse', name: 'Short Fuse', bg: 'gold', min: 2, mins: 5,
  tagline: 'Type a word with these letters in it. Quickly, please.',
  how: ['The bomb shows a few letters.', 'Type any word that contains them to pass it on.', 'If it goes off in your hands, you lose a life.'],

  async play(g) {
    const start = g.n > 5 ? 2 : 3;
    const lives = Object.fromEntries(g.players.map((p) => [p.id, start]));
    const used = new Set();
    let alive = [...g.players];
    let first = pickOne(alive);
    let passes = 0;
    let bit = '';
    const fresh = () => {
      const lap = passes / g.n;
      const from = lap < 1 ? letters.easy : lap < 4 ? (Math.random() < 0.3 ? letters.easy : letters.fair) : Math.random() < 0.4 ? letters.fair : letters.hard;
      let next;
      do next = pickOne(from); while (next === bit);
      bit = next;
      return bit;
    };

    for (let round = 1; alive.length > 1 && round <= 24; round++) {
      fresh();
      const loser = await passItOn(g, {
        tv: { scene: 'fuse', sid: 'fuse', letters: bit, lives: { ...lives }, order: g.players.map((p) => p.id), said: null, popped: null, round },
        pad: { title: 'Type a word with', letters: bit },
        alive, first,
        fuse: rand(11_000, 26_000),
        least: 5000,
        check(p, text) {
          const w = text.toLowerCase().replace(/[^a-z]/g, '');
          if (!w.includes(bit)) return { no: `Needs ${bit.toUpperCase()} in it` };
          if (w.length < 3) return { no: 'Three letters or more' };
          if (used.has(w)) return { no: 'Already used' };
          if (!isWord(w)) return { no: 'Not a word we know' };
          used.add(w);
          passes++;
          const pts = g.award(p, 100 + 20 * Math.min(10, w.length - 3));
          const was = bit;
          return { text: w, bit: was, pts, then: { letters: fresh() } };
        },
      });
      if (!loser) { first = pickOne(alive); continue; }

      lives[loser.id]--;
      for (const p of alive) if (p !== loser) g.award(p, 150);
      for (const p of g.players) g.tell(p, { popped: loser.id, turn: null, next: null });
      await g.beat({ popped: loser.id, turn: null, lives: { ...lives } }, 3200);
      const i = alive.indexOf(loser);
      if (!lives[loser.id]) alive = alive.filter((p) => p !== loser);
      first = alive[i % alive.length];
    }
    for (const p of alive) g.award(p, alive.length === 1 ? 1000 : 500);
  },
};
