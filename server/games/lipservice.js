import { shuffle, clean } from '../util.js';

const VOTE = 600;
const long = (text) => Math.max(1700, 950 + text.length * 56); // how long a line needs, in ms

export default {
  id: 'lipservice', name: 'Lip Service', bg: 'green', min: 3, mins: 7,
  tagline: 'You star in a film with one line missing. Write it.',
  how: ['Your characters act out a scene with one line missing.', 'Everybody writes what should have been said.', 'Every version gets played. Vote for the best.'],

  async play(g) {
    const turns = new Map(g.players.map((p) => [p, 0]));
    const films = g.n > 5 ? 2 : 3;
    for (let i = 1; i <= films; i++) {
      const [script] = g.deal('scripts', 1);
      const stars = shuffle(g.players).sort((a, b) => turns.get(a) - turns.get(b)).slice(0, script.cast.length);
      stars.forEach((p) => turns.set(p, turns.get(p) + 1));
      if (i === films) await g.card('Tonight’s big film', 'Points are doubled');
      await film(g, i, script, stars, i === films ? 2 : 1);
      if (i < films) await g.scores();
    }
  },
};

async function film(g, n, { set, title, cast, lines }, stars, mult) {
  const parts = cast.map(([role, hat, hold], i) => ({ id: stars[i].id, role, hat, hold }));
  const gap = lines.findIndex(([, text]) => text === null);
  const [actor] = lines[gap];
  let beat = 0;
  const line = ([who, text], more) => { const ms = text === null ? 2100 : long(text); return [{ line: { n: ++beat, who, text, ms, ...more } }, ms]; };
  const part = (p) => parts.find((x) => x.id === p.id);

  const base = { scene: 'film', sid: `film${n}`, set, title, cast: parts };
  await g.show(base, 4600, (p) => (part(p) ? { type: 'wait', mood: 'happy', title: 'You’re in this one', text: `You play ${part(p).role}` } : g.idle()));
  for (const l of lines) await g.beat(...line(l));

  const role = cast[actor][0];
  const nearby = lines.slice(Math.max(0, gap - 1), gap + 2).map(([who, text]) => [cast[who][0], text]);
  const [blank] = line(lines[gap]);
  const said = await g.ask({
    tv: { ...base, ...blank, tag: `What does ${role} say?` },
    ms: 60_000,
    pad: () => ({ type: 'text', title, script: nearby, prompts: [`What does ${role} say?`], max: 70, hint: 'Write the missing line' }),
    accept: (p, v) => { const t = clean(v?.text); return t ? { value: t } : null; },
    locked: () => ({ title: 'Lovely', text: 'Quiet on set, please' }),
  });
  if (!said.size) { await g.card('A silent film', 'Nobody wrote a word'); return; }

  const takes = shuffle([...said]);
  await g.show({ ...base, ...blank, line: { ...blank.line, text: '…', ms: 1 }, tag: 'Places, everyone' }, 1500, () => g.idle());
  for (const [i, [, text]] of takes.entries()) {
    await g.beat({ tag: `Take ${i + 1} of ${takes.length}`, clap: i + 1, ...line(lines[gap - 1])[0] }, long(lines[gap - 1][1]) * 0.9);
    await g.beat(...line([actor, text], { take: true }));
    if (lines[gap + 1]) await g.beat(...line(lines[gap + 1]));
  }
  if (takes.length === 1) { g.award(takes[0][0], VOTE * mult); await g.card('That’s a wrap', 'Only one take, so it wins'); return; }

  const options = takes.map(([id, text]) => ({ id, text }));
  const got = await g.ask({
    tv: { scene: 'lineup', sid: `takes${n}`, kicker: title, text: 'Which line belongs in the film?', options },
    ms: 30_000,
    pad: (p) => ({ type: 'choice', title: 'Pick the best line', options, off: [p.id] }),
    accept: (p, v) => (v !== p.id && said.has(v) ? { value: v } : null),
    locked: () => ({ title: 'Vote counted' }),
  });
  const shown = {};
  for (const o of options) {
    const pickers = [...got].filter(([, v]) => v === o.id).map(([id]) => id);
    shown[o.id] = { pickers, by: [o.id], pts: g.award(o.id, pickers.length * VOTE * mult) };
  }
  await g.beat({ shown, kicker: 'The votes are in' }, 7500);
}
