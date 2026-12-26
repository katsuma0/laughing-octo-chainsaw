import { clean, same } from '../util.js';
import { bluff } from './baldfaced.js';
import { goodInk } from './wetpaint.js';

export default {
  id: 'artfraud', name: 'Art Fraud', bg: 'gold', min: 3, mins: 12,
  tagline: 'Terrible drawings, fake titles, one real answer.',
  how: ['Everyone draws an odd secret title.', 'Each picture goes on show and gets fake titles.', 'Pick the real title. Fool people with yours.'],

  async play(g) {
    const laps = g.n <= 4 ? 2 : 1;
    for (let lap = 1; lap <= laps; lap++) {
      const titles = g.deal('artTitles', g.n);
      const titleOf = new Map(g.players.map((p, i) => [p.id, titles[i]]));
      const art = await g.ask({
        tv: { scene: 'write', title: laps > 1 ? `Exhibition ${lap}` : 'The exhibition', text: 'Draw the title on your phone. Tell no one.' },
        ms: 100_000,
        pad: (p) => ({ type: 'draw', title: titleOf.get(p.id) }),
        accept(p, v) { const ink = goodInk(v?.ink); return ink.length ? { value: ink } : null; },
        locked: () => ({ title: 'A masterpiece', text: 'Waiting for the others' }),
      });
      const show = g.players.filter((p) => art.has(p.id));
      for (const [i, artist] of show.entries()) await exhibit(g, artist, art.get(artist.id), titleOf.get(artist.id), `art${lap}${i}`);
      if (lap < laps) await g.scores();
    }
  },
};

async function exhibit(g, artist, art, truth, sid) {
  const lies = await g.ask({
    tv: { scene: 'write', title: `By ${artist.name}`, text: 'Give it a fake title that sounds real', art },
    who: g.players.filter((p) => p !== artist),
    ms: 45_000,
    pad: () => ({ type: 'text', title: `Look at ${artist.name}'s picture`, prompts: ['What could it be called?'], max: 36, hint: 'Your fake title' }),
    accept(p, v) {
      const t = clean(v?.text, 36);
      if (!t) return null;
      return same(t, truth) ? { error: "That's the real title! Try another." } : { value: t };
    },
    others: () => ({ type: 'wait', title: 'Your picture is up', text: 'Keep a straight face' }),
  });
  const decoys = g.deal('artTitles', 3);
  await bluff(g, { sid, art, truth, lies, artist, decoys, ask: "What's the real title?", stamp: 'Real title' });
}
