import { shuffle, clean, squash, pickOne } from '../util.js';

export default {
  id: 'oddduck', name: 'Odd Duck', bg: 'pink', min: 3, mins: 8,
  tagline: 'Everyone knows the secret word. Except one of you.',
  how: ['Everyone sees a secret word, except the odd duck.', 'Give a short clue. Not too obvious.', 'Talk it out, then vote for the duck.'],

  async play(g) {
    const rounds = g.n <= 4 ? 3 : 4;
    let queue = [];
    for (const [i, set] of g.deal('ducks', rounds).entries()) {
      if (!queue.length) queue = shuffle(g.players);
      await round(g, set, queue.find((p) => p.connected) || queue[0], i);
      queue = queue.filter((p) => p !== g.lastDuck);
      if (i === 1) await g.scores();
    }
  },
};

async function round(g, { topic, words }, duck, i) {
  g.lastDuck = duck;
  const word = pickOne(words);
  await g.card(`Round ${i + 1}`, `The topic is ${topic}`);
  const said = await g.ask({
    tv: { scene: 'write', title: `Topic: ${topic}`, text: 'Give a clue that proves you know the word, without giving it away' },
    ms: 50_000,
    pad: (p) => ({
      type: 'text', secret: p === duck ? { duck: true, topic } : { topic, word },
      prompts: [p === duck ? 'Blend in. Make up a clue.' : 'Your clue'], max: 20, hint: 'One or two words',
    }),
    accept(p, v) {
      const t = clean(v?.text, 20);
      if (!t) return null;
      return p !== duck && squash(t).includes(squash(word)) ? { error: "That's too obvious" } : { value: t };
    },
    locked: () => ({ title: 'Act casual', text: 'Waiting for the others' }),
  });
  const clues = shuffle(g.players).map((p) => ({ id: p.id, text: said.get(p.id) || null }));
  const base = { scene: 'clues', sid: `clues${i}`, topic, clues, line: 'Who sounds suspicious?' };
  await g.show(base, 1500 + clues.length * 900);

  const got = await g.ask({
    tv: { ...base, line: 'Talk it over, then vote for the duck' },
    ms: 60_000,
    pad: (p) => ({ type: 'choice', title: 'Who is the odd duck?', people: g.players.filter((q) => q !== p).map((q) => q.id) }),
    accept: (p, v) => (v !== p.id && g.players.some((q) => q.id === v) ? { value: v } : null),
    locked: () => ({ title: 'Vote counted' }),
  });
  const votes = {};
  for (const [voter, target] of got) (votes[target] ||= []).push(voter);
  await g.beat({ votes, line: 'The votes are in' }, 3600);

  const tally = (id) => votes[id]?.length || 0;
  const most = Math.max(0, ...g.players.map((p) => tally(p.id)));
  const caught = most > 0 && tally(duck.id) === most && g.players.filter((p) => tally(p.id) === most).length === 1;
  const pts = {};
  const give = (p, n) => { pts[p.id] = (pts[p.id] || 0) + g.award(p, n); };
  for (const id of votes[duck.id] || []) give(g.players.find((p) => p.id === id), 500);
  if (caught) for (const p of g.players) if (p !== duck) give(p, 300);
  if (!caught) give(duck, 1000);
  await g.beat({ duck: duck.id, caught, line: caught ? `Caught. ${duck.name} was the duck` : `${duck.name} was the duck, and got away` }, 4200);

  let stole = false;
  if (caught) {
    const options = shuffle(words).map((text) => ({ id: text, text }));
    const pick = await g.ask({
      tv: { ...base, votes, duck: duck.id, caught, line: `${duck.name} can steal points by naming the word`, words: options.map((o) => o.text) },
      who: [duck],
      ms: 20_000,
      pad: () => ({ type: 'choice', title: 'Which word was it?', options }),
      accept: (p, v) => (words.includes(v) ? { value: v } : null),
    });
    stole = pick.get(duck.id) === word;
    if (stole) give(duck, 700);
  }
  await g.beat({ word, words: null, pts, line: stole ? `Stolen. The word was ${word}` : `The word was ${word}` }, 4600);
}
