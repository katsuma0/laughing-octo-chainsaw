import { shuffle, clean } from '../util.js';

export default {
  id: 'backtalk', name: 'Back Talk', bg: 'pink', min: 3, mins: 10,
  tagline: 'Two answers go head to head. The funniest one wins.',
  how: ['You get two prompts. Write something funny for each.', 'Your answers face off on the TV.', 'Everyone else votes for a favourite.'],

  async play(g) {
    await g.card('Finish the thought', 'Two prompts each');
    await round(g, 'quips', 1);
    await g.scores();
    await g.card('Fill the gap', 'Points are doubled');
    await round(g, 'blanks', 2);
    await g.scores();
    await lastLaugh(g);
  },
};

async function round(g, deck, mult) {
  const seats = shuffle(g.players);
  const duels = g.deal(deck, g.n).map((text, i) => ({ text, pair: [seats[i], seats[(i + 1) % g.n]], said: new Map() }));
  const mine = (p) => duels.filter((d) => d.pair.includes(p));

  await g.ask({
    tv: { scene: 'write', title: 'Look at your phone', text: 'Answer both prompts. Go for the laugh.' },
    ms: 90_000,
    pad: (p) => ({ type: 'text', title: deck === 'blanks' ? 'Fill the gap' : 'Finish the thought', prompts: mine(p).map((d) => d.text), max: 60, hint: 'Something funny' }),
    accept(p, v) {
      const duel = mine(p)[v?.i];
      const text = clean(v?.text);
      if (!duel || !text) return null;
      duel.said.set(p.id, text);
      p.pad.start = v.i + 1;
      return mine(p).every((d) => d.said.has(p.id)) ? { value: true } : { again: {} };
    },
    locked: () => ({ title: 'Nice', text: 'Waiting for the others' }),
  });

  for (const d of shuffle(duels)) {
    const [a, b] = d.pair;
    const ta = d.said.get(a.id);
    const tb = d.said.get(b.id);
    if (!ta && !tb) continue;
    const base = { scene: 'duel', sid: `duel${d.text}`, text: d.text, a: ta || null, b: tb || null };
    await g.show(base, 5200);
    let votes = { a: [], b: [] };
    if (ta && tb) {
      const got = await g.ask({
        tv: { ...base, voting: true },
        who: g.players.filter((p) => !d.pair.includes(p)),
        ms: 20_000,
        pad: () => ({ type: 'choice', title: d.text, options: [{ id: 'a', text: ta }, { id: 'b', text: tb }] }),
        accept: (p, v) => (v === 'a' || v === 'b' ? { value: v } : null),
        locked: () => ({ title: 'Vote counted' }),
        others: () => ({ type: 'wait', title: "They're judging yours", text: 'Act natural' }),
      });
      for (const [id, v] of got) votes[v].push(id);
    }
    const total = votes.a.length + votes.b.length;
    const score = (n, only) => (only ? 500 : total ? Math.round((1000 * n) / total) : 250) * mult;
    const pts = { a: ta ? score(votes.a.length, !tb) : 0, b: tb ? score(votes.b.length, !ta) : 0 };
    let sweep = null;
    if (total > 1 && (!votes.a.length || !votes.b.length)) {
      sweep = votes.a.length ? 'a' : 'b';
      pts[sweep] += 250 * mult;
    }
    g.award(a, pts.a);
    g.award(b, pts.b);
    await g.beat({ voting: false, votes, who: { a: a.id, b: b.id }, pts, sweep }, 6000);
  }
}

/** Everybody answers the same thing: a prompt, or an odd picture that needs a caption. */
async function lastLaugh(g) {
  const [last] = g.deal('lasts', 1);
  const cast = shuffle(g.players);
  const still = last.still && { ...last.still, cast: last.still.cast.map((c, i) => ({ ...c, id: cast[i].id })) };
  const text = still ? 'What on earth is going on here?' : last.text;
  await g.card('Last laugh', still ? 'One picture, and everybody captions it' : 'One prompt, and everybody answers it');
  const said = await g.ask({
    tv: still ? { scene: 'still', title: text, still } : { scene: 'write', title: 'Everyone answers this one', text, big: true },
    ms: 60_000,
    pad: () => ({ type: 'text', title: still ? 'Look at the TV and caption it' : 'Last laugh', prompts: [text], max: 60, hint: 'Make it count' }),
    accept: (p, v) => { const t = clean(v?.text); return t ? { value: t } : null; },
  });
  if (said.size < 2) return;
  const options = shuffle([...said]).map(([id, t]) => ({ id, text: t }));
  const base = { scene: 'lineup', sid: 'final', kicker: 'Pick your favourite', text, options, still };
  const got = await g.ask({
    tv: base,
    ms: 35_000,
    pad: (p) => ({ type: 'choice', title: 'Pick your favourite', options, off: [p.id] }),
    accept: (p, v) => (v !== p.id && said.has(v) ? { value: v } : null),
    locked: () => ({ title: 'Vote counted' }),
  });
  const shown = {};
  for (const o of options) {
    const pickers = [...got].filter(([, v]) => v === o.id).map(([id]) => id);
    shown[o.id] = { pickers, by: [o.id], pts: g.award(o.id, pickers.length * 600) };
  }
  await g.beat({ shown, kicker: 'The votes are in' }, 8000);
}
