import { shuffle, plus } from '../util.js';

const MS = 15_000;

export default {
  id: 'knowitall', name: 'Know-It-All', bg: 'green', min: 2, mins: 6,
  tagline: 'Fast trivia, a sorting dash, and one big gamble.',
  how: ['Tap the right answer. Quicker is worth more.', 'Three in a row pays extra.', 'On the last question, you choose the stakes.'],

  async play(g) {
    const streak = new Map();
    const list = g.deal('quiz', 7);
    for (const [i, item] of list.entries()) {
      if (i === 4) { await dash(g); await g.scores(); }
      await question(g, item, { sid: `q${i}`, kicker: `Question ${i + 1} of ${list.length}`, streak });
    }
    await gamble(g);
  },
};

/** One question. `stake` turns the points into all or nothing. */
async function question(g, item, { sid, kicker, streak, stake }) {
  const right = item.o[0];
  const options = shuffle(item.o).map((text, id) => ({ id, text }));
  const base = { scene: 'quiz', sid, text: item.q, kicker };
  await g.show(base, 3200, () => ({ type: 'wait', title: 'Read the question', text: 'Answers in a second' }));
  const got = await g.ask({
    tv: { ...base, options },
    ms: MS,
    pad: () => ({ type: 'choice', title: item.q, options, quad: true }),
    accept: (p, v) => (options[v] ? { value: { v, left: g.room.leftOf(g.room.stage.endsAt) } } : null),
  });
  const picks = {};
  const pts = {};
  const hot = [];
  for (const p of g.players) {
    const a = got.get(p.id);
    const ok = Boolean(a && options[a.v].text === right);
    if (a) (picks[a.v] ||= []).push(p.id);
    if (stake) {
      const n = stake.get(p.id);
      pts[p.id] = g.award(p, ok ? n : -Math.min(n, p.score));
    } else if (ok) {
      const run = (streak.get(p.id) || 0) + 1;
      streak.set(p.id, run);
      if (run >= 3) hot.push(p.id);
      pts[p.id] = g.award(p, 10 * Math.round((500 + (500 * a.left) / MS + (run >= 3 ? 200 : 0)) / 10));
    } else streak.set(p.id, 0);
  }
  const won = (p) => pts[p.id] > 0;
  g.pads((p) => ({
    type: 'wait', mood: won(p) ? 'happy' : 'sad',
    title: won(p) ? 'Correct' : got.has(p.id) ? 'Not this time' : 'Too slow',
    text: won(p) ? `${plus(pts[p.id])}${hot.includes(p.id) ? ', on a streak' : ''}` : pts[p.id] ? `${Math.abs(pts[p.id]).toLocaleString('en-US')} points gone` : `It was ${right}`,
  }));
  await g.beat({ right: options.find((o) => o.text === right).id, picks, pts, hot }, 5000);
}

/** Two pigeonholes, a pile of things, and everybody sorting as fast as they can. */
async function dash(g) {
  const [s] = g.deal('sorts', 1);
  const LONG = 26_000;
  await g.card(`${s.a} or ${s.b.toLowerCase()}?`, 'Sort them as fast as you can. A mistake knocks you down one', 4200);
  const items = shuffle([...s.as.map((text) => [text, 0]), ...s.bs.map((text) => [text, 1])]);
  const at = new Map(g.players.map((p) => [p.id, { i: 0, up: 0 }]));
  const PRIZE = [300, 200, 100];
  const first = [];
  const up = (id, ok) => g.room.toHost({ t: 'fx', k: 'up', id, n: at.get(id).up, ok });
  g.onReplay = () => at.forEach((_, id) => up(id, true));
  await g.ask({
    tv: { scene: 'towers', title: `${s.a} or ${s.b.toLowerCase()}?`, ids: g.players.map((p) => p.id), goal: items.length },
    ms: LONG,
    pad: () => ({ type: 'sort', a: s.a, b: s.b, items }),
    accept(p, v) {
      const me = at.get(p.id);
      if (v?.i !== me.i || (v.side !== 0 && v.side !== 1)) return null;
      const ok = items[me.i][1] === v.side;
      me.i++;
      me.up = Math.max(0, me.up + (ok ? 1 : -1));
      Object.assign(p.pad, { at: me.i, up: me.up });
      up(p.id, ok);
      if (me.i < items.length) return { again: {} };
      first.push(p.id);
      return { value: me.up };
    },
    locked: (p, v) => ({ title: 'All sorted', text: `${v} up` }),
  });
  g.onReplay = null;
  const rows = g.players.map((p) => {
    const n = at.get(p.id).up;
    const bonus = n > items.length / 2 ? PRIZE[first.indexOf(p.id)] || 0 : 0;
    return { id: p.id, n, label: `${n} high${bonus ? ' and quick' : ''}`, pts: g.award(p, n * 80 + bonus) };
  }).sort((x, y) => y.pts - x.pts);
  const of = (p) => rows.find((r) => r.id === p.id);
  await g.show({ scene: 'results', title: 'Sorted', rows }, 4800, (p) => ({ type: 'wait', mood: of(p).pts ? 'happy' : 'sad', title: of(p).label, text: of(p).pts ? plus(of(p).pts) : 'No points' }));
}

async function gamble(g) {
  const [item] = g.deal('stakes', 1);
  const sizes = [100, 500, 1000];
  const options = [{ id: 0, text: '100, just in case' }, { id: 1, text: '500, feeling good' }, { id: 2, text: '1,000, no fear' }];
  const got = await g.ask({
    tv: { scene: 'stakes', title: item.cat, text: 'How sure are you? Get it wrong and you lose what you stake', ids: g.players.map((p) => p.id) },
    ms: 15_000,
    pad: () => ({ type: 'choice', title: `The last question is about ${item.cat.toLowerCase()}. What will you stake?`, options }),
    accept: (p, v) => (sizes[v] ? { value: sizes[v] } : null),
    locked: (p, v) => ({ title: `${v.toLocaleString('en-US')} points at stake` }),
  });
  const stake = new Map(g.players.map((p) => [p.id, got.get(p.id) || sizes[0]]));
  await g.beat({ stake: Object.fromEntries(stake) }, 3400);
  await question(g, item, { sid: 'last', kicker: `Last question: ${item.cat}`, stake });
}
