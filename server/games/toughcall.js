import { shuffle } from '../util.js';

export default {
  id: 'toughcall', name: 'Tough Call', bg: 'gold', min: 2, mins: 6,
  tagline: 'Would you rather? Guess how your friends would choose.',
  how: ['One player gets a horrible choice.', 'Everyone else predicts what they’ll pick.', 'Read your friends right to score.'],

  async play(g) {
    const laps = g.n < 4 ? (g.n === 2 ? 3 : 2) : 1;
    const seats = Array.from({ length: laps }, () => shuffle(g.players)).flat();
    for (const [i, hot] of seats.entries()) {
      if (!(await g.here(hot))) continue;
      await call(g, hot, i);
      if (i === Math.ceil(seats.length / 2) - 1 && seats.length > 3) await g.scores(5000);
    }
    await g.card('Now everybody', 'Side with the majority to score');
    for (let i = 0; i < 3; i++) await call(g, null, `x${i}`);
  },
};

async function call(g, hot, i) {
  const [[a, b]] = g.deal('dilemmas', 1);
  const base = { scene: 'split', sid: `split${i}`, hot: hot?.id || null, a, b, line: hot ? `What would ${hot.name} pick?` : 'Would you rather' };
  const got = await g.ask({
    tv: base,
    ms: 25_000,
    pad: (p) => ({ type: 'choice', halves: true, title: hot && p !== hot ? `What would ${hot.name} pick?` : 'Would you rather', options: [{ id: 0, text: a }, { id: 1, text: b }] }),
    accept: (p, v) => (v === 0 || v === 1 ? { value: v } : null),
    locked: (p) => ({ title: p === hot ? 'No going back' : 'Locked in', text: p === hot ? 'Keep a straight face' : '' }),
  });
  const said = [...got].filter(([id]) => id !== hot?.id);
  const picks = [0, 1].map((k) => said.filter(([, v]) => v === k).map(([id]) => id));
  await g.beat({ picks }, 1400 + said.length * 160);

  const answer = hot ? got.get(hot.id) ?? null : picks[0].length === picks[1].length ? null : picks[0].length > picks[1].length ? 0 : 1;
  const right = answer === null ? [] : picks[answer];
  const pts = {};
  for (const id of right) pts[id] = g.award(id, 500);
  if (hot && right.length) pts[hot.id] = g.award(hot, right.length * 150);
  const line = hot
    ? answer === null ? `${hot.name} couldn’t decide` : right.length === said.length && said.length ? `They know you, ${hot.name}` : right.length ? 'Some of you know them' : `Nobody knows ${hot.name}`
    : answer === null ? 'Dead heat. No points.' : 'The majority has spoken';
  await g.beat({ answer, pts, line }, 5200);
}
