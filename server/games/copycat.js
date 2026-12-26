import { shuffle, clean, squash, same } from '../util.js';

export default {
  id: 'copycat', name: 'Copycat', bg: 'pink', min: 3, mins: 7,
  tagline: 'Give a one-word clue. If somebody copies you, the cat eats it.',
  how: ['One player guesses a secret word.', 'Everyone else writes a one-word clue.', 'Matching clues get eaten, so don’t be obvious.'],

  async play(g) {
    const laps = g.n < 5 ? 2 : 1;
    const seats = Array.from({ length: laps }, () => shuffle(g.players)).flat();
    for (const [i, p] of seats.entries()) {
      if (!(await g.here(p))) continue;
      await round(g, p, `cat${i}`);
      if (i === Math.ceil(seats.length / 2) - 1) await g.scores(5000);
    }
  },
};

async function round(g, guesser, sid) {
  const [word] = g.deal('secrets', 1);
  const helpers = g.players.filter((p) => p !== guesser);
  const said = await g.ask({
    tv: { scene: 'card', title: `${guesser.name} is guessing`, sub: 'Everyone else, write a one-word clue', face: guesser.id, crowd: true },
    who: helpers,
    ms: 45_000,
    pad: () => ({ type: 'text', secret: { note: `Help ${guesser.name} guess`, word }, prompts: ['One-word clue'], max: 18, hint: 'Avoid the obvious' }),
    accept(p, v) {
      const t = clean(v?.text, 18);
      if (!t) return null;
      if (/\s/.test(t)) return { error: 'One word only' };
      const [a, b] = [squash(t), squash(word)];
      return !a || a.includes(b) || b.includes(a) || same(t, word) ? { error: 'Too close to the word itself' } : { value: t };
    },
    others: () => ({ type: 'wait', title: 'You’re guessing', text: 'Clues are on the way' }),
    locked: () => ({ title: 'Clue in', text: 'Hope nobody copied you' }),
  });
  const clues = shuffle([...said]).map(([id, text]) => ({ id, text, eaten: [...said].some(([o, t]) => o !== id && same(t, text)) }));
  const left = clues.filter((c) => !c.eaten);
  // Eaten clues stay face down until the guess is in.
  const table = clues.map((c) => (c.eaten ? { id: c.id, eaten: true } : c));
  const base = { scene: 'cats', sid, guesser: guesser.id, clues: table };
  const eaten = clues.length - left.length;
  await g.show({ ...base, line: eaten ? `The cat ate ${eaten} matching clues` : 'No copycats' }, 2600 + clues.length * 250 + (eaten ? 1500 : 0), (p) => (p === guesser ? { type: 'wait', title: 'Get ready to guess' } : null));
  let guess = null;
  if (left.length) {
    const got = await g.ask({
      tv: { ...base, line: `One guess, ${guesser.name}` },
      who: [guesser],
      ms: 45_000,
      pad: () => ({ type: 'text', title: 'One guess', prompts: ['What’s the word?'], max: 24, hint: 'Your guess' }),
      accept: (p, v) => { const t = clean(v?.text, 24); return t ? { value: t } : null; },
      locked: () => ({ title: 'Fingers crossed' }),
      others: () => ({ type: 'wait', title: 'No helping', text: `The word is ${word}` }),
    });
    guess = got.get(guesser.id) || null;
  }
  const right = Boolean(guess && same(guess, word));
  const pts = {};
  if (right) {
    pts[guesser.id] = g.award(guesser, 600);
    for (const c of left) pts[c.id] = g.award(c.id, 300);
  }
  await g.beat({ word, guess, right, pts, all: clues, line: right ? 'Got it' : guess ? `Not ${guess}` : left.length ? 'Out of time' : 'Nothing left to go on' }, 5400);
}
