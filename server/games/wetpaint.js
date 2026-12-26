import { shuffle, clean, same, squash, distance, plus } from '../util.js';

export default {
  id: 'wetpaint', name: 'Wet Paint', bg: 'green', min: 2, mins: 8,
  tagline: 'Draw live on the TV while everyone shouts guesses.',
  how: ['One player gets a secret word and draws it live.', 'Everyone else types guesses as fast as they can.', 'Quick guesses score more, for you and the artist.'],

  async play(g) {
    const laps = g.n <= 3 ? 2 : 1;
    for (let lap = 0; lap < laps; lap++) {
      const order = shuffle(g.players);
      for (const [i, artist] of order.entries()) {
        await turn(g, artist);
        const last = lap === laps - 1 && i === order.length - 1;
        if (!last && (i + 1) % Math.max(3, g.n > 5 ? 4 : g.n) === 0) await g.scores(4500);
      }
    }
  },
};

const MS = 75_000;
const NUMS = 30_000; // about a minute and a half of non-stop scribbling
const STROKES = 1000;

/** Keep only well-formed ink. */
export function goodInk(list, room = NUMS) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const s of list.slice(0, STROKES)) {
    if (!s || !Array.isArray(s.p)) continue;
    const p = s.p.slice(0, Math.max(0, room)).map((n) => Math.max(0, Math.min(1000, Math.round(Number(n)) || 0)));
    room -= p.length;
    if (p.length >= 2) out.push({ c: Math.max(0, Math.min(4, s.c | 0)), w: Math.max(0, Math.min(2, s.w | 0)), p: p.length % 2 ? p.slice(0, -1) : p });
  }
  return out;
}

async function turn(g, artist) {
  if (!(await g.here(artist))) return;
  const words = g.deal('drawWords', 3);
  const pick = await g.ask({
    tv: { scene: 'card', title: `${artist.name} is up`, sub: 'Picking a word', face: artist.id },
    who: [artist],
    ms: 15_000,
    clock: false,
    pad: () => ({ type: 'choice', title: 'Pick something to draw', options: words.map((text, id) => ({ id, text })) }),
    accept: (p, v) => (words[v] ? { value: words[v] } : null),
    locked: false,
    others: () => ({ type: 'wait', title: `${artist.name} is up`, text: 'Get ready to guess' }),
  });
  const word = pick.get(artist.id) || words[0];
  const letters = [...word];
  const blanks = letters.map((c) => (c === ' ' ? ' ' : '_'));
  const hidden = shuffle(letters.map((c, i) => (c === ' ' ? -1 : i)).filter((i) => i >= 0));
  const giveAway = hidden.slice(0, Math.max(1, Math.floor(hidden.length / 3)));
  const guessers = g.players.filter((p) => p !== artist);
  let ink = [];
  let hints = 0;
  g.onReplay = () => g.room.toHost({ t: 'ink', all: ink });

  const got = await g.ask({
    tv: { scene: 'easel', sid: `easel${word}`, artist: artist.id, hint: blanks.join('') },
    who: guessers,
    ms: MS,
    pad: () => ({ type: 'guess', title: `What is ${artist.name} drawing?`, hint: blanks.join('') }),
    others: () => ({ type: 'easel', word, ink }),
    onInput(p, v) {
      if (p !== artist || !v || typeof v !== 'object') return false;
      // Live ink goes straight to the TV: no re-rendering, no queue.
      if (v.start) {
        const [s] = goodInk([v.start]);
        if (s && ink.length < STROKES) { ink.push(s); g.room.toHost({ t: 'ink', start: s }); }
      } else if (Array.isArray(v.more)) {
        const s = ink[ink.length - 1];
        const [m] = goodInk([{ p: v.more }], 400);
        if (s && m && s.p.length < NUMS) { s.p.push(...m.p); g.room.toHost({ t: 'ink', more: m.p }); }
      } else if (v.undo || v.clear || v.all) {
        ink = v.all ? goodInk(v.all) : v.clear ? [] : ink.slice(0, -1); // `all` arrives after a dropped connection
        g.room.toHost({ t: 'ink', all: ink });
      }
      p.pad.ink = ink; // so a refresh brings the picture back
      return true;
    },
    accept(p, v) {
      const t = clean(v, 32);
      if (!t) return null;
      if (same(t, word)) {
        const left = g.room.leftOf(g.room.stage.endsAt);
        const pts = 10 * Math.round((300 + (700 * left) / MS) / 10);
        g.room.toHost({ t: 'fx', k: 'guess', id: p.id, ok: true });
        return { value: pts };
      }
      const a = squash(t);
      const b = squash(word);
      const near = a.length > 2 && (distance(a, b) <= 2 || (a.length > 3 && b.includes(a)));
      g.room.toHost({ t: 'fx', k: 'guess', id: p.id, text: near ? 'So close' : t });
      return { again: { text: near ? 'So close!' : 'Nope', near } };
    },
    locked: (p, pts) => ({ title: 'You got it', text: plus(pts) }),
    tick(left) {
      const due = left < MS * 0.2 ? giveAway.length : left < MS * 0.5 ? Math.ceil(giveAway.length / 2) : 0;
      if (due <= hints) return;
      while (hints < due) { const i = giveAway[hints++]; blanks[i] = letters[i]; }
      const hint = blanks.join('');
      g.room.patchStage({ hint });
      for (const p of guessers) if (p.pad?.type === 'guess') { p.pad.hint = hint; p.send({ t: 'fb', hint }); }
    },
  });
  g.onReplay = null;

  const winners = [...got].map(([id, pts]) => ({ id, pts: g.award(id, pts) }));
  const tip = g.award(artist, 10 * Math.round((1000 * winners.length) / guessers.length / 10));
  await g.beat({ answer: word, winners, tip, ink }, 5200);
}
