import { shuffle, pickOne } from '../util.js';
import { pictures, pictureName } from '../content/pictures.js';

const MS = 16_000;
const some = (n, not = []) => shuffle(pictures.map((p) => p.id).filter((id) => !not.includes(id))).slice(0, n);
const lower = (id) => pictureName(id).replace(/^(An?|The) /, 'the ').replace(/^the (slice|piece|pair) of /, 'the ');
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];

export default {
  id: 'goldfish', name: 'Goldfish', bg: 'green', min: 2, mins: 5,
  tagline: 'Memory games for people with terrible memories.',
  how: ['Watch the TV very carefully.', 'Something changes, or hides, or swims off.', 'Answer on your phone. Quick ones score more.'],

  async play(g) {
    const seen = new Set();
    const see = (list) => { list.forEach((id) => seen.add(id)); return list; };
    await missing(g, see(some(6)));
    await cups(g, 3, 6, 620);
    await where(g, see(some(9)));
    await parade(g, see(some(5)));
    await g.scores(4500);
    await count(g, see(some(3)));
    await cups(g, 5, 11, 430);
    await swapped(g, see(some(9)));
    await longMemory(g, seen);
  },
};

/** Ask, mark, and show who got it. `right(v)` gives a share of the points, 0 to 1. */
async function test(g, base, { line, pad, right, answer, mult = 1, title }) {
  const got = await g.ask({
    tv: { ...base, ask: line },
    ms: MS,
    pad: () => ({ title: title || line, ...pad }),
    accept: (p, v) => (Number.isInteger(v) || typeof v === 'string' ? { value: { v, left: g.room.leftOf(g.room.stage.endsAt) } } : null),
  });
  const pts = {};
  for (const [id, a] of got) {
    const share = right(a.v);
    if (share) pts[id] = g.award(id, 10 * Math.round(((600 + (400 * a.left) / MS) * share * mult) / 10));
  }
  g.pads((p) => ({ type: 'wait', mood: pts[p.id] ? 'happy' : 'sad', title: pts[p.id] ? 'Well remembered' : got.has(p.id) ? 'Not quite' : 'Too slow', text: pts[p.id] ? `+${pts[p.id].toLocaleString('en-US')}` : '' }));
  await g.beat({ pts, ...answer }, 4200);
}

const watch = (g, stage, ms, title = 'Look closely') => g.show(stage, ms, () => ({ type: 'wait', title, text: 'Eyes on the TV' }));

async function missing(g, pics) {
  const gone = pickOne(pics);
  const base = { scene: 'tray', sid: `tray${gone}`, line: 'Remember all of these' };
  await watch(g, { ...base, pics }, 6500);
  await g.beat({ cover: true, line: 'No peeking' }, 1300);
  const left = shuffle(pics.filter((id) => id !== gone));
  const options = shuffle([gone, ...some(5, pics)]).map((id) => ({ id, pic: id }));
  await test(g, { ...base, pics: left, line: 'One of them has gone' }, {
    line: 'Which one has gone?', pad: { type: 'choice', options }, right: (v) => (v === gone ? 1 : 0), answer: { found: gone, line: `It was ${lower(gone)}` },
  });
}

async function where(g, pics) {
  const i = Math.floor(Math.random() * pics.length);
  const base = { scene: 'tray', sid: `where${pics[i]}`, pics };
  await watch(g, { ...base, line: 'Remember where everything is' }, 8000);
  await g.beat({ down: true, line: 'And turn them over' }, 1500);
  await test(g, { ...base, down: true, line: `Where is ${lower(pics[i])}?`, target: pics[i] }, {
    line: `Where is ${lower(pics[i])}?`, pad: { type: 'grid', cols: 3, cells: pics.map(() => null), target: pics[i] }, right: (v) => (v === i ? 1 : 0), answer: { up: i, line: 'Right here' },
  });
}

async function swapped(g, pics) {
  const [a, b] = shuffle(pics.map((_, i) => i));
  const after = [...pics];
  [after[a], after[b]] = [after[b], after[a]];
  const base = { scene: 'tray', sid: `swap${pics[a]}` };
  await watch(g, { ...base, pics, line: 'Remember where everything is' }, 8000);
  await g.beat({ cover: true, line: 'No peeking' }, 1300);
  await test(g, { ...base, pics: after, line: 'Two of them swapped places' }, {
    line: 'Tap one that moved', pad: { type: 'grid', cols: 3, cells: after }, right: (v) => (v === a || v === b ? 1 : 0), answer: { moved: [a, b], line: 'These two' },
  });
}

async function parade(g, pics) {
  const step = 1250;
  const base = { scene: 'parade', sid: `parade${pics[0]}`, pics, step };
  await watch(g, { ...base, line: 'Remember the order' }, 1200 + step * (pics.length + 1));
  const after = Math.random() < 0.5;
  const i = after ? 1 + Math.floor(Math.random() * (pics.length - 1)) : 1 + Math.floor(Math.random() * (pics.length - 2));
  const line = after ? `What came straight after ${lower(pics[i - 1])}?` : `What came ${NTH[i]}?`;
  await test(g, { ...base, line }, {
    line, pad: { type: 'choice', options: shuffle(after ? pics.filter((_, k) => k !== i - 1) : pics).map((id) => ({ id, pic: id })) },
    right: (v) => (v === pics[i] ? 1 : 0), answer: { nth: i, line: `It was ${lower(pics[i])}` },
  });
}

async function count(g, kinds) {
  const n = 4 + Math.floor(Math.random() * 5);
  const others = 12 - Math.floor(n / 2);
  const flock = shuffle([...Array(n).fill(kinds[0]), ...Array.from({ length: others }, (_, i) => kinds[1 + (i % 2)])]);
  const base = { scene: 'flock', sid: `flock${kinds[0]}`, flock };
  await watch(g, { ...base, line: 'Keep count of everything' }, 7500);
  const line = `How many times did you see ${lower(kinds[0])}?`;
  await test(g, { ...base, gone: true, target: kinds[0], line }, {
    line, pad: { type: 'grid', cols: 3, cells: Array.from({ length: 12 }, (_, i) => i + 1), target: kinds[0] },
    right: (v) => (v + 1 === n ? 1 : Math.abs(v + 1 - n) === 1 ? 0.4 : 0), answer: { count: n, line: `There were ${n}` },
  });
}

async function cups(g, n, turns, step) {
  let at = Math.floor(Math.random() * n);
  const start = at;
  const swaps = [];
  let prev = '';
  while (swaps.length < turns) {
    const [a, b] = shuffle([...Array(n).keys()]).slice(0, 2).sort((x, y) => x - y);
    if (`${a}${b}` === prev || (n > 3 && b - a > 3)) continue;
    prev = `${a}${b}`;
    swaps.push([a, b]);
    if (at === a) at = b; else if (at === b) at = a;
  }
  const base = { scene: 'cups', sid: `cups${n}`, n, start, swaps, step };
  await watch(g, { ...base, line: 'Follow the goldfish' }, 3300 + swaps.length * step + 500, 'Follow the goldfish');
  await test(g, { ...base, line: 'Where is the goldfish?', still: true }, {
    line: 'Which bucket is the goldfish under?', title: 'Where’s the goldfish?', pad: { type: 'grid', cols: n, cells: Array(n).fill('bucket') }, right: (v) => (v === at ? 1 : 0), answer: { lift: at, line: 'There you are' },
  });
}

async function longMemory(g, seen) {
  await g.card('One more thing', 'How far back does your memory go? Double points');
  const old = shuffle([...seen]).slice(0, 5);
  const [never] = some(1, [...seen]);
  const pics = shuffle([...old, never]);
  const base = { scene: 'tray', sid: 'never', pics, line: 'Five of these turned up earlier' };
  await test(g, base, {
    line: 'Which one did you never see?', pad: { type: 'choice', options: pics.map((id) => ({ id, pic: id })) }, mult: 2,
    right: (v) => (v === never ? 1 : 0), answer: { moved: [pics.indexOf(never)], line: `Nobody saw ${lower(never)}` },
  });
}
