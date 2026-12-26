import { shuffle, clean, squash, same } from '../util.js';
import { goodInk } from './wetpaint.js';

export default {
  id: 'crossedwires', name: 'Crossed Wires', bg: 'pink', min: 3, mins: 10,
  tagline: 'Write it, draw it, describe it. Watch it go wrong.',
  how: ['Write something odd for the next player to draw.', 'They draw it. The next one says what they see.', 'Then watch every message fall to pieces.'],

  async play(g) {
    const laps = g.n <= 4 ? 2 : 1;
    for (let lap = 1; lap <= laps; lap++) {
      const chains = await write(g, laps > 1 ? `Call ${lap}, ` : '');
      await g.card('Line’s open', 'Let’s hear what everyone got');
      for (const [i, chain] of chains.entries()) await reveal(g, chain, `chain${lap}${i}`);
      if (lap < laps) await g.scores();
    }
  },
};

/** Everybody works at once, each on a different chain, and they shift along one seat a step. */
async function write(g, prefix) {
  const seats = shuffle(g.players);
  const steps = Math.min(5, g.n % 2 ? g.n : g.n - 1); // always ends in words, so there's something to compare
  const chains = seats.map(() => []);
  const spare = g.deal('wires', g.n);
  for (let s = 0; s < steps; s++) {
    const drawing = s % 2 === 1;
    const mine = new Map(seats.map((p, i) => [p.id, chains[(i - s + g.n) % g.n]]));
    const words = (p) => mine.get(p.id).findLast((x) => x.text)?.text;
    const got = await g.ask({
      tv: {
        scene: 'write', title: `${prefix}step ${s + 1} of ${steps}`.replace(/^./, (c) => c.toUpperCase()),
        text: s === 0 ? 'Write something odd for somebody else to draw' : drawing ? 'Draw what you’ve been sent' : 'What on earth is that? Describe it',
      },
      ms: s === 0 ? 50_000 : drawing ? 80_000 : 45_000,
      pad(p) {
        if (s === 0) return { type: 'text', title: 'Start a chain', prompts: ['Write something for somebody to draw'], max: 50, hint: 'The stranger the better', ideas: shuffle(spare).slice(0, 2).map((x) => x.toLowerCase()) };
        if (drawing) return { type: 'draw', title: words(p) };
        const art = mine.get(p.id).at(-1).ink;
        return { type: 'text', title: art ? 'What’s this?' : 'The drawing got lost on the way', art: art || undefined, prompts: [art ? 'Say what you see' : 'Make something up'], max: 50, hint: 'Be specific' };
      },
      accept(p, v) {
        if (drawing) { const ink = goodInk(v?.ink); return ink.length ? { value: { ink } } : null; }
        const text = clean(v?.text, 50);
        return text ? { value: { text } } : null;
      },
      locked: () => ({ title: 'Sent', text: 'Waiting for the others' }),
    });
    seats.forEach((p, i) => {
      const chain = mine.get(p.id);
      chain.push({ by: p.id, ...(got.get(p.id) || (s === 0 ? { text: spare[i], house: true } : { lost: true })) });
    });
  }
  return shuffle(chains);
}

const list = (t) => t.toLowerCase().split(/\s+/).map(squash).filter((w) => w.length > 2);
/** Did the message make it? Half the words that matter is good enough. */
export function survived(a, b) {
  if (same(a, b)) return true;
  const x = list(a);
  const y = list(b);
  if (!x.length || !y.length) return false;
  const hits = x.filter((w) => y.some((z) => same(w, z))).length;
  return hits * 2 >= Math.max(x.length, Math.min(y.length, x.length + 2)) && hits > 0;
}

async function reveal(g, parts, sid) {
  const name = (id) => g.players.find((p) => p.id === id).name;
  const base = { scene: 'chain', sid };
  g.pads(() => g.idle());
  for (let i = 1; i <= parts.length; i++) {
    const shown = parts.slice(0, i);
    if (i === 1) await g.show({ ...base, parts: shown, total: parts.length }, 3000, null);
    else await g.beat({ parts: shown }, parts[i - 1].ink ? 3900 : 2900);
  }
  const first = parts[0].text;
  const last = parts.findLast((x) => x.text);
  const pts = {};
  const give = (id, n) => { pts[id] = (pts[id] || 0) + g.award(id, n); };
  const ok = last !== parts[0] && survived(first, last.text);
  if (ok) for (const id of new Set(parts.filter((x) => !x.lost && !x.house).map((x) => x.by))) give(id, 200);
  const good = parts.map((x, i) => ({ id: i, by: x.by, text: `${name(x.by)}’s ${x.ink ? 'drawing' : 'words'}` })).filter((o) => !parts[o.id].lost && !parts[o.id].house);
  const line = ok ? 'The message survived' : 'Nothing like it';
  await g.beat({ ended: true, line, ok }, 2600);
  if (good.length < 2) return;
  const got = await g.ask({
    tv: { ...base, parts, total: parts.length, ended: true, ok, line: 'Which was the best bit?' },
    ms: 14_000,
    pad: (p) => ({ type: 'choice', title: 'Which was the best bit?', options: good.map(({ id, text }) => ({ id, text })), off: good.filter((o) => o.by === p.id).map((o) => o.id) }),
    accept: (p, v) => (good.some((o) => o.id === v && o.by !== p.id) ? { value: v } : null),
    locked: () => ({ title: 'Vote counted' }),
  });
  const votes = {};
  for (const [id, v] of got) (votes[v] ||= []).push(id);
  for (const [i, ids] of Object.entries(votes)) give(parts[i].by, ids.length * 300);
  await g.beat({ votes, pts, line: got.size ? 'The votes are in' : line }, 3600);
}
