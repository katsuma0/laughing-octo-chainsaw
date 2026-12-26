import { shuffle } from '../util.js';
import { places as PLACES } from '../content/places.js';

export default {
  id: 'blowncover', name: 'Blown Cover', bg: 'green', min: 3, mins: 10,
  tagline: 'Everyone knows where you are. Except the spy.',
  how: ['Your phone says where you all are. One of you is a spy.', 'Take turns to ask each other questions out loud.', 'Catch the spy before the spy works out the place.'],

  async play(g) {
    const rounds = g.n > 5 ? 4 : 3;
    let queue = [];
    for (const [i, place] of g.deal('places', rounds).entries()) {
      if (!queue.length) queue = shuffle(g.players);
      const spy = queue.find((p) => p.connected) || queue[0];
      queue = queue.filter((p) => p !== spy);
      await g.card(`Mission ${i + 1}`, 'Check your phone. Keep it to yourself');
      await mission(g, place, spy, i);
      if (i < rounds - 1) await g.scores();
    }
  },
};

async function mission(g, place, spy, i) {
  const roles = shuffle(place.roles);
  const roleOf = new Map(g.players.filter((p) => p !== spy).map((p, k) => [p.id, roles[k]]));
  const places = shuffle([place, ...shuffle(PLACES.filter((x) => x !== place)).slice(0, 11)]).map((x) => x.name);
  const name = (id) => g.players.find((p) => p.id === id)?.name;
  const tips = g.deal('openers', 12);
  const ms = Math.min(240, 60 + 25 * g.n) * 1000;
  const need = () => Math.floor(g.players.filter((p) => g.about(p)).length / 2) + 1;
  const ready = new Set();
  let asker = shuffle(g.players.filter((p) => p.connected))[0] || g.players[0];
  let from = null; // whoever asked last can't be asked straight back
  let guess = null;
  let turn = 0;
  const now = () => ({ asker: asker.id, from: from?.id || null });
  const stage = () => ({ ...now(), tip: tips[turn % tips.length], ready: [...ready], need: need() });
  const base = { scene: 'spy', sid: `spy${i}`, places };
  const tellAll = () => { for (const p of g.players) g.tell(p, { ...now(), ready: ready.size, need: need(), mine: ready.has(p.id) }); };

  await g.open({
    tv: { ...base, ...stage() }, ms, clock: true,
    pad: (p) => ({ type: 'spy', places, ...(p === spy ? { spy: true } : { place: place.name, role: roleOf.get(p.id) }), ...now(), people: g.players.map((q) => q.id), ready: ready.size, need: need(), mine: false }),
    onInput(p, v, stop) {
      if (typeof v?.ask === 'string' && p === asker) {
        const to = g.players.find((q) => q.id === v.ask);
        if (!to || to === p || (to === from && g.n > 2)) return;
        from = p;
        asker = to;
        turn++;
        g.room.patchStage(stage());
        tellAll();
      } else if (typeof v?.ready === 'boolean') {
        v.ready ? ready.add(p.id) : ready.delete(p.id);
        g.room.patchStage({ ready: [...ready], need: need() });
        tellAll();
        if (ready.size >= need()) stop();
      } else if (p === spy && places.includes(v?.place)) { guess = v.place; stop(); }
    },
    every: 500,
    tick(dt, stop) {
      // Phones doze off while people talk, and that's fine. Somebody who has wandered off loses their go.
      if (!g.about(asker, 25_000)) { asker = g.players.find((p) => p.connected && p !== from) || asker; g.room.patchStage(stage()); tellAll(); }
      if (ready.size && ready.size >= need()) stop();
    },
  });

  const pts = {};
  const give = (p, n) => { pts[p.id] = (pts[p.id] || 0) + g.award(p, n); };
  const agents = g.players.filter((p) => p !== spy);

  if (guess) {
    const right = guess === place.name;
    g.pads(() => g.idle('Somebody knows something'));
    await g.show({ ...base, line: 'The spy has made a move', still: true }, 2200, null);
    if (right) give(spy, 1000); else agents.forEach((p) => give(p, 400));
    await g.beat({ spy: spy.id, guess, line: `${spy.name} says it’s ${small(guess)}` }, 3200);
    await g.beat({ place: place.name, caught: !right, pts, line: right ? 'Spot on. The spy wins' : `Wrong. It was ${small(place.name)}` }, 5200);
    return;
  }

  const got = await g.ask({
    tv: { ...base, line: 'Who’s the spy?', still: true },
    ms: 30_000,
    pad: (p) => ({ type: 'choice', title: p === spy ? 'Blame somebody' : 'Who’s the spy?', people: g.players.filter((q) => q !== p).map((q) => q.id) }),
    accept: (p, v) => (v !== p.id && name(v) ? { value: v } : null),
    locked: () => ({ title: 'Vote counted' }),
  });
  const votes = {};
  for (const [voter, target] of got) (votes[target] ||= []).push(voter);
  await g.beat({ votes, line: 'The votes are in' }, 3000);
  const tally = (id) => votes[id]?.length || 0;
  const most = Math.max(0, ...g.players.map((p) => tally(p.id)));
  const caught = most > 0 && tally(spy.id) === most && g.players.filter((p) => tally(p.id) === most).length === 1;
  for (const id of votes[spy.id] || []) give(g.players.find((p) => p.id === id), 200);
  if (caught) agents.forEach((p) => give(p, 400)); else give(spy, 800);
  await g.beat({ spy: spy.id, caught, line: caught ? `Got you, ${spy.name}` : `It was ${spy.name}, who got away with it` }, 3600);

  let last = null;
  if (caught) {
    const pick = await g.ask({
      tv: { ...base, votes, spy: spy.id, caught, still: true, line: `Last chance, ${spy.name}. Where are you?` },
      who: [spy],
      ms: 20_000,
      pad: () => ({ type: 'choice', title: 'Where do you think you are?', options: places.map((text) => ({ id: text, text })) }),
      accept: (p, v) => (places.includes(v) ? { value: v } : null),
      others: () => ({ type: 'wait', title: 'Caught', text: `${spy.name} gets one guess at the place` }),
    });
    last = pick.get(spy.id);
    if (last === place.name) give(spy, 300);
  }
  await g.beat({ place: place.name, guess: last, pts, line: last ? (last === place.name ? `Right. It was ${small(place.name)}` : `No. It was ${small(place.name)}`) : `You were at ${small(place.name)}` }, 5000);
}

const small = (t) => t.replace(/^(A|An|The) /, (m) => m.toLowerCase());
