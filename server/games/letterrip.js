import { shuffle, clean, same, squash } from '../util.js';
import { capitals } from '../content/starters.js';

export default {
  id: 'letterrip', name: 'Letter Rip', bg: 'pink', min: 2, mins: 9,
  tagline: 'One letter, five categories, not much time.',
  how: ['Fill five categories with words that start with one letter.', 'Unique answers score the most.', 'Dodgy answer? Vote to rip it up.'],

  async play(g) {
    const letters = shuffle(capitals);
    for (let r = 0; r < 3; r++) {
      const letter = letters[r];
      const cats = g.deal('starters', 5);
      const mult = r === 2 ? 2 : 1;
      await g.card(`Round ${r + 1}`, mult === 2 ? 'Points are doubled' : 'Think fast');
      const drafts = new Map(g.players.map((p) => [p.id, []]));
      await g.ask({
        tv: { scene: 'letter', letter, cats },
        ms: 75_000,
        pad: () => ({ type: 'letters', letter, cats }),
        accept(p, v) {
          if (!Array.isArray(v?.a)) return null;
          drafts.set(p.id, cats.map((_, i) => fits(clean(v.a[i], 26), letter)));
          return v.done ? { value: true } : null;
        },
        locked: () => ({ title: 'Pencil down', text: 'Waiting for the others' }),
      });
      for (const [i, cat] of cats.entries()) await judge(g, { cat, letter, mult, sid: `sheet${r}-${i}`, said: g.players.map((p) => ({ id: p.id, text: drafts.get(p.id)[i] || null })) });
      if (r < 2) await g.scores();
    }
  },
};

/** "The Beatles" counts for B. Anything that starts with the wrong letter is dropped. */
function fits(text, letter) {
  if (!text) return null;
  const bare = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(the|an?)\s+(?=\S)/i, '');
  return [bare, text].some((t) => t.replace(/^[^\p{L}]+/u, '')[0]?.toUpperCase() === letter) && squash(text).length > 1 ? text : null;
}

async function judge(g, { cat, letter, mult, sid, said }) {
  const real = said.filter((s) => s.text);
  const base = { scene: 'sheet', sid, cat, letter, said };
  if (!real.length) { await g.show({ ...base, line: 'Nobody? Nothing?' }, 2800); return; }
  const got = await g.ask({
    tv: { ...base, line: 'Anything dodgy? Vote to rip it up' },
    ms: 14_000,
    pad: (p) => ({ type: 'object', title: cat, letter, answers: real.map((s) => ({ ...s, mine: s.id === p.id })) }),
    accept: (p, v) => (Array.isArray(v) ? { value: v.filter((id) => id !== p.id && real.some((s) => s.id === id)) } : null),
    locked: (p, v) => ({ title: v.length ? 'Objection noted' : 'All fine by you' }),
  });
  const against = Object.fromEntries(real.map((s) => [s.id, [...got].filter(([, v]) => v.includes(s.id)).map(([id]) => id)]));
  // More than half of the other players have to agree.
  const judges = (id) => g.players.filter((p) => p.id !== id && p.connected).length;
  const ripped = real.filter((s) => against[s.id].length > judges(s.id) / 2).map((s) => s.id);
  const good = real.filter((s) => !ripped.includes(s.id));
  const pts = {};
  const twins = [];
  for (const s of good) {
    const twin = good.some((o) => o !== s && same(o.text, s.text));
    if (twin) twins.push(s.id);
    pts[s.id] = g.award(s.id, (twin ? 100 : 300) * mult);
  }
  await g.beat({ against, ripped, twins, pts, line: ripped.length ? 'Ripped up' : 'No complaints' }, 3600 + (ripped.length ? 900 : 0));
}
