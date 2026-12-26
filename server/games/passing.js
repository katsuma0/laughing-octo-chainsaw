import { clean } from '../util.js';

/**
 * Pass it on before it goes off. Whoever holds it has to say something good, and nobody can
 * see how long is left. Shared by Pop Quiz and Short Fuse.
 *   fuse    game ms until it goes off
 *   least   everybody gets this long after a pass, however late it is. Shrinks each time it's needed.
 *   check(p, text) => { no: 'why not' } or anything to put on the TV beside the answer, plus
 *                     `then` for other changes to the scene
 * Resolves with whoever was holding it at the end, or null if the round was skipped.
 */
export async function passItOn(g, { tv, pad, alive, first, fuse, least, check }) {
  let at = alive.indexOf(first);
  let left = fuse;
  let age = 0;
  let sent = 0;
  let loser = null;
  const now = () => ({ turn: alive[at].id, next: alive[(at + 1) % alive.length].id });

  // Phones keep the same pad all game, so the keyboard never drops away mid-panic.
  for (const p of g.players) {
    const next = { ...pad, ...now(), said: null, popped: null, out: !alive.includes(p) };
    if (p.pad?.type === 'hot') g.tell(p, next);
    else g.room.setPad(p, { bg: g.bg, type: 'hot', ...next });
  }
  const move = (more = {}) => {
    for (let i = 0; i < alive.length; i++) { at = (at + 1) % alive.length; if (alive[at].connected) break; }
    if (left < least) { left = least; least *= 0.88; }
    const news = { ...now(), ...more };
    g.room.patchStage(news);
    for (const p of g.players) g.tell(p, news);
  };
  if (!alive[at].connected) move();

  await g.open({
    tv: { ...tv, ...now() },
    pad: null,
    ms: 15 * 60_000,
    every: 50,
    onInput(p, v) {
      if (p !== alive[at] || !v || typeof v !== 'object') return;
      if (typeof v.live === 'string') { g.room.toHost({ t: 'fx', k: 'typing', id: p.id, text: v.live.slice(0, 28) }); return; }
      const text = clean(v.say, 28);
      if (!text) return;
      const { no, then, ...said } = check(p, text);
      if (no) {
        p.send({ t: 'fb', no });
        g.room.toHost({ t: 'fx', k: 'wrong', id: p.id, text });
      } else move({ said: { id: p.id, text, ...said }, ...then });
    },
    onPeople() { if (!alive[at].connected && alive.some((p) => p.connected)) move(); },
    tick(dt, stop) {
      age += dt;
      left -= dt;
      if (age - sent > 400) { sent = age; g.room.toHost({ t: 'fx', k: 'heat', f: Math.min(1, age / 36_000) }); }
      if (left <= 0) { loser = alive[at]; stop(); }
    },
  });
  return loser;
}
