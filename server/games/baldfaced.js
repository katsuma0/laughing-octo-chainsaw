import { shuffle, clean, same } from '../util.js';

export default {
  id: 'baldfaced', name: 'Bald-Faced', bg: 'gold', min: 2, mins: 8,
  tagline: 'Invent a lie. Spot the truth.',
  how: ['A strange but true fact has a word missing.', 'Everyone makes up a fake answer.', 'Find the real one, and fool the rest with yours.'],

  async play(g) {
    const facts = g.deal('facts', 5);
    for (const [i, f] of facts.entries()) {
      const mult = i === facts.length - 1 ? 2 : 1;
      await g.card(`Fact ${i + 1} of ${facts.length}`, mult === 2 ? 'Points are doubled' : 'Lie like you mean it', 2200);
      const lies = await g.ask({
        tv: { scene: 'write', title: 'Fill the gap with a lie', text: f.q, big: true },
        ms: 60_000,
        pad: () => ({ type: 'text', title: 'Write a believable lie', prompts: [f.q], max: 32, hint: 'Your lie' }),
        accept(p, v) {
          const t = clean(v?.text, 32);
          if (!t) return null;
          return same(t, f.a) ? { error: "That's the real answer! Write a lie instead." } : { value: t };
        },
      });
      await bluff(g, { sid: `fact${i}`, text: f.q, truth: f.a, decoys: f.d, lies, mult, ask: 'Which one is true?', stamp: 'True' });
      if (i === 2) await g.scores();
    }
  },
};

/**
 * Everyone picks the truth out of a pile of lies, then each lie is unmasked.
 * Shared with Art Fraud, where `artist` sits out and scores for being understood.
 */
export async function bluff(g, { sid, text, art, truth, decoys = [], lies, mult = 1, ask, stamp, artist }) {
  const piles = [{ id: 'truth', text: truth, by: [] }];
  for (const [id, t] of lies) {
    const twin = piles.find((o) => o.id !== 'truth' && same(o.text, t));
    if (twin) twin.by.push(id);
    else piles.push({ id: `o${piles.length}`, text: t, by: [id] });
  }
  for (const d of shuffle(decoys)) {
    if (piles.length >= 4) break;
    if (!piles.some((o) => same(o.text, d))) piles.push({ id: `o${piles.length}`, text: d, by: [] });
  }
  const upper = /^[A-Z]/.test(truth);
  const tidy = (t) => (upper ? t[0].toUpperCase() + t.slice(1) : t.toLowerCase()); // so capitals don't give it away
  const options = shuffle(piles).map(({ id, text: t }) => ({ id, text: tidy(t) }));
  const pickers = g.players.filter((p) => p !== artist);

  const got = await g.ask({
    tv: { scene: 'lineup', sid, kicker: ask, text, art, options },
    who: pickers,
    ms: 40_000,
    pad: (p) => ({ type: 'choice', title: ask, options, off: piles.filter((o) => o.by.includes(p.id)).map((o) => o.id) }),
    accept(p, v) {
      const o = piles.find((q) => q.id === v);
      return o && !o.by.includes(p.id) ? { value: v } : null;
    },
    others: () => ({ type: 'wait', title: 'Say nothing', text: 'They are guessing your title' }),
  });

  const picked = (o) => [...got].filter(([, v]) => v === o.id).map(([id]) => id);
  const real = piles[0];
  const fooled = piles.slice(1).filter((o) => picked(o).length).sort((a, b) => picked(a).length - picked(b).length);
  const shown = {};
  for (const o of fooled) {
    const ids = picked(o);
    shown[o.id] = { pickers: ids };
    await g.beat({ focus: o.id, shown: { ...shown } }, 1900);
    const pts = 500 * mult * ids.length;
    for (const id of o.by) g.award(id, pts);
    shown[o.id] = { pickers: ids, by: o.by, stamp: 'Lie', pts: o.by.length ? pts : 0 };
    await g.beat({ shown: { ...shown } }, 2900);
  }
  const right = picked(real);
  shown.truth = { pickers: right };
  await g.beat({ focus: 'truth', shown: { ...shown } }, 1900);
  for (const id of right) g.award(id, 1000 * mult);
  if (artist) g.award(artist, 500 * mult * right.length);
  for (const o of piles.slice(1)) shown[o.id] ||= { pickers: [], by: o.by, pts: 0, quiet: true };
  shown.truth = { pickers: right, by: artist ? [artist.id] : [], stamp, pts: right.length ? 1000 * mult : 0, truth: true };
  await g.beat({ shown: { ...shown } }, 4200);
}
