import { plus } from '../util.js';

// One unit is a tenth of a player across. The floor is centred on 0,0.
const R = 5.2;
const FLOOR = { w: 72, h: 33 };
const STEP = 1 / 120; // seconds. Small, so nobody passes clean through anybody
const RUN = 50;
const SHOVE = { speed: 128, time: 0.15, rest: 0.8, hit: 135, daze: 0.45 };
const COUNT_IN = 2; // seconds of standing still before it starts
const SPARE = 1.3; // seconds between falling off and coming back
const CRUMB = 50;
const CROWN = 50; // points for each second you hold on to it

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (n) => (Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0);

/** How far past the edge a point is. Below zero is safely on. */
export function past({ x, y }, { w, h }) {
  const r = Math.min(w, h, 24);
  const [qx, qy] = [Math.abs(x) - (w - r), Math.abs(y) - (h - r)];
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

export default {
  id: 'elbowroom', name: 'Elbow Room', bg: 'green', min: 2, mins: 5,
  tagline: 'Your phone is a joystick. Shove everybody off.',
  how: ['Steer with your left thumb.', 'Hit Shove to send somebody flying.', 'Stay on the biscuit. It gets smaller.'],

  async play(g) {
    const lives = g.n <= 3 ? 3 : 2;
    await brawl(g, { title: 'Last one standing', sub: `${lives} lives each. The biscuit is shrinking`, lives });
    await crumbs(g);
    await g.scores(4500);
    await crown(g);
    await brawl(g, { title: 'Last one standing, on ice', sub: 'Slippery, and worth double', lives, ice: true, mult: 2 });
  },
};

const card = (g, title, sub) => g.card(title, sub, 3600);
const showResults = (g, title, rows) => {
  const of = (p) => rows.find((r) => r.id === p.id);
  return g.show({ scene: 'results', title, rows }, 4800, (p) => ({ type: 'wait', mood: of(p).pts ? 'happy' : 'sad', title: of(p).label, text: of(p).pts ? plus(of(p).pts) : 'No points' }));
};

async function brawl(g, { title, sub, lives, ice = false, mult = 1 }) {
  await card(g, title, sub);
  const out = []; // first to go comes first
  const a = arena(g, {
    ice, lives,
    size: (t) => (t < 6 ? 1 : Math.max(0, t < 38 ? 1 - ((t - 6) / 32) * 0.66 : 0.34 * (1 - (t - 38) / 12))),
    fell(b) {
      b.n--;
      if (b.n > 0) return SPARE;
      out.push(b);
      g.tell(b.p, { over: 'You’re out', text: 'Now pick somebody to shout at' });
      return Infinity;
    },
    finished: () => out.length >= g.players.length - 1,
  });
  await a.run({ mode: 'brawl', title, ms: 54_000 });
  const rest = a.bodies.filter((b) => !out.includes(b)).sort((x, y) => x.n - y.n);
  const order = [...out, ...rest].reverse();
  const [champ] = order;
  await g.beat({ won: champ.p.id }, 2600);
  const rows = order.map((b, i) => {
    const place = Math.round((1000 * (order.length - 1 - i)) / Math.max(1, order.length - 1) / 50) * 50;
    return { id: b.p.id, label: i ? (b.kos ? `${b.kos} shoved off` : 'Shoved nobody') : 'Still standing', pts: g.award(b.p, (place + b.kos * 100) * mult) };
  });
  await showResults(g, title, rows);
}

async function crumbs(g) {
  await card(g, 'Hoover up the crumbs', 'Shove people and they drop some');
  let next = 0.4;
  let id = 0;
  const bits = [];
  const put = (x, y, gold = false, wait = 0) => bits.push({ id: ++id, x, y, gold, wait });
  const anywhere = () => { let at; do at = { x: rand(-FLOOR.w, FLOOR.w), y: rand(-FLOOR.h, FLOOR.h) }; while (past(at, FLOOR) > -5); return at; };
  const scatter = (b, n) => { for (let i = 0; i < Math.min(n, b.n); i++) { let at = { x: b.x + rand(-17, 17), y: b.y + rand(-13, 13) }; if (past(at, FLOOR) > -4) at = anywhere(); put(at.x, at.y, false, 0.5); } b.n -= Math.min(n, b.n); };
  const a = arena(g, {
    size: () => 1,
    hit: (b) => scatter(b, 3),
    fell(b) { scatter(b, Math.ceil(b.n / 2)); return SPARE; },
    step(dt, t) {
      next -= dt;
      if (next <= 0 && bits.length < 14 + g.n * 2) { next = rand(0.6, 1.1) * (4 / (g.n + 2)); const at = anywhere(); put(at.x, at.y, id % 9 === 8); }
      for (let i = bits.length - 1; i >= 0; i--) {
        const c = bits[i];
        if (c.wait > 0) { c.wait -= dt; continue; }
        const b = a.bodies.find((x) => !x.off && Math.hypot(x.x - c.x, x.y - c.y) < R + 2.6);
        if (b) { b.n += c.gold ? 5 : 1; bits.splice(i, 1); a.say({ k: 'got', id: b.p.id, gold: c.gold }); }
      }
    },
    extra: () => ({ c: bits.map((c) => [c.id, Math.round(c.x * 10) / 10, Math.round(c.y * 10) / 10, c.gold ? 1 : 0]) }),
  });
  for (let i = 0; i < 6 + g.n; i++) { const at = anywhere(); put(at.x, at.y); }
  await a.run({ mode: 'crumbs', title: 'Hoover up the crumbs', ms: 36_000, clock: true });
  await g.beat({ over: true }, 1500);
  await showResults(g, 'Best fed', ranked(g, a.bodies, (b) => b.n * CRUMB, (b) => `${b.n} ${b.n === 1 ? 'crumb' : 'crumbs'}`));
}

async function crown(g) {
  await card(g, 'Hang on to the crown', `${CROWN} points for every second you wear it`);
  const c = { x: 0, y: 0, by: null, last: null, wait: 0 };
  const loose = (b, x, y) => { c.by = null; c.last = b; c.wait = 0.9; c.x = x; c.y = y; };
  const a = arena(g, {
    size: () => 1,
    slow: (b) => (c.by === b ? 0.88 : 1),
    hit(b, by) {
      if (c.by !== b) return;
      const at = { x: b.x + by.fx * 16, y: b.y + by.fy * 16 };
      const safe = past(at, FLOOR) < -6;
      loose(b, safe ? at.x : b.x * 0.6, safe ? at.y : b.y * 0.6);
      a.say({ k: 'loose' });
    },
    fell(b) { if (c.by === b) { loose(b, 0, 0); a.say({ k: 'loose' }); } return SPARE; },
    step(dt) {
      c.wait -= dt;
      if (c.by) { c.by.n += dt; return; }
      const b = a.bodies.find((x) => !x.off && !(x === c.last && c.wait > 0) && Math.hypot(x.x - c.x, x.y - c.y) < R + 4);
      if (b) { c.by = b; a.say({ k: 'crowned', id: b.p.id }); }
    },
    extra: () => ({ w: c.by ? [c.by.p.id] : [null, Math.round(c.x * 10) / 10, Math.round(c.y * 10) / 10] }),
  });
  await a.run({ mode: 'crown', title: 'Hang on to the crown', ms: 36_000, clock: true });
  await g.beat({ over: true }, 1500);
  await showResults(g, 'Longest reign', ranked(g, a.bodies, (b) => Math.round(b.n) * CROWN, (b) => `${Math.round(b.n)} ${Math.round(b.n) === 1 ? 'second' : 'seconds'}`));
}

const ranked = (g, bodies, worth, label) => [...bodies].sort((x, y) => y.n - x.n).map((b) => ({ id: b.p.id, label: label(b), pts: g.award(b.p, worth(b)) }));

/**
 * Bodies on a biscuit. Everything that differs between rounds comes in as `rules`:
 * size(t), fell(b) => seconds until they're back, and maybe hit, step, slow, extra, finished.
 */
function arena(g, rules) {
  const ring = Math.PI * 2;
  const bodies = g.players.map((p, i) => {
    const a = (i / g.players.length) * ring + 0.4;
    return { p, x: Math.cos(a) * 34, y: Math.sin(a) * 19, vx: 0, vy: 0, sx: 0, sy: 0, fx: -Math.cos(a), fy: -Math.sin(a), dash: 0, rest: 0, daze: 0, off: 0, safe: 0, n: rules.lives || 0, kos: 0, by: null, since: 9 };
  });
  const of = new Map(bodies.map((b) => [b.p.id, b]));
  let t = -COUNT_IN;
  const say = (m) => g.room.toHost({ t: 'fx', ...m });
  const floor = () => { const s = rules.size(Math.max(0, t)); return { w: FLOOR.w * s, h: FLOOR.h * s }; };

  const back = (b, f) => { // the emptiest of a few spots
    let best = null;
    for (let i = 0; i < 8; i++) {
      const at = { x: rand(-0.5, 0.5) * f.w, y: rand(-0.5, 0.5) * f.h };
      const room = Math.min(60, ...bodies.filter((o) => o !== b && !o.off).map((o) => Math.hypot(o.x - at.x, o.y - at.y)));
      if (!best || room > best.room) best = { ...at, room };
    }
    Object.assign(b, { x: best.x, y: best.y, vx: 0, vy: 0, off: 0, safe: 1.4, dash: 0, daze: 0, by: null, since: 9 });
    say({ k: 'back', id: b.p.id });
  };

  const meet = (a, b) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const d = Math.hypot(dx, dy) || 0.01;
    if (d >= R * 2) return;
    const [nx, ny] = [dx / d, dy / d];
    const lap = (R * 2 - d) / 2;
    a.x -= nx * lap; a.y -= ny * lap; b.x += nx * lap; b.y += ny * lap;
    let landed = false;
    for (const [from, to, sx, sy] of [[a, b, nx, ny], [b, a, -nx, -ny]]) {
      if (from.dash <= 0 || to.safe > 0 || from.fx * sx + from.fy * sy < 0.2) continue;
      landed = true;
      // Mostly the way you were aiming, a bit the way you caught them.
      const [mx, my] = [from.fx * 0.65 + sx * 0.35, from.fy * 0.65 + sy * 0.35];
      const m = Math.hypot(mx, my) || 1;
      Object.assign(to, { vx: (mx / m) * SHOVE.hit, vy: (my / m) * SHOVE.hit, daze: SHOVE.daze, dash: 0, by: from, since: 0 });
      Object.assign(from, { dash: 0, vx: -sx * 18, vy: -sy * 18 });
      say({ k: 'hit', a: from.p.id, b: to.p.id });
      rules.hit?.(to, from);
    }
    if (landed) return;
    const push = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (push > 0) { const j = push * 0.9; a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; }
  };

  const step = (dt) => {
    t += dt;
    if (t < 0) return;
    const f = floor();
    for (const b of bodies) {
      if (b.off) { b.off -= dt; if (b.off <= 0) back(b, f); continue; }
      b.safe -= dt; b.rest -= dt; b.daze -= dt; b.dash -= dt; b.since += dt;
      if (!b.p.connected) b.sx = b.sy = 0;
      if (b.dash > 0) { b.vx = b.fx * SHOVE.speed; b.vy = b.fy * SHOVE.speed; } else {
        const top = RUN * (rules.slow?.(b) ?? 1);
        const grip = 1 - Math.exp(-dt * (b.daze > 0 ? 1.4 : rules.ice ? 1.5 : 7.5));
        b.vx += (b.sx * top - b.vx) * grip;
        b.vy += (b.sy * top - b.vy) * grip;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) if (!bodies[i].off && !bodies[j].off) meet(bodies[i], bodies[j]);
    for (const b of bodies) {
      if (b.off || past(b, f) < 1) continue;
      const by = b.by && b.since < 2.5 && b.by !== b ? b.by : null;
      if (by) by.kos++;
      b.off = rules.fell(b);
      say({ k: 'fall', id: b.p.id, by: by?.p.id });
      if (b.off !== Infinity) g.tell(b.p, { fell: true });
      if (rules.finished?.()) return;
    }
    rules.step?.(dt, t);
  };

  const one = (n) => Math.round(n * 10) / 10;
  const send = () => {
    const f = floor();
    say({
      k: 'sim', f: [one(f.w), one(f.h)],
      // x, y, facing, and what they're up to: 1 off, 2 shoving, 4 reeling, 8 just back, 16 gone for good
      p: bodies.map((b) => [one(b.x), one(b.y), one(b.fx), one(b.fy), (b.off ? 1 : 0) | (b.dash > 0 ? 2 : 0) | (b.daze > 0 ? 4 : 0) | (b.safe > 0 ? 8 : 0) | (b.off === Infinity ? 16 : 0), Math.floor(b.n)]),
      ...rules.extra?.(),
    });
  };

  return {
    bodies, say,
    run: ({ mode, title, ms, clock = false }) => g.open({
      tv: { scene: 'arena', mode, title, ice: Boolean(rules.ice), ids: bodies.map((b) => b.p.id), lives: rules.lives || 0, floor: [FLOOR.w, FLOOR.h] },
      ms: ms + COUNT_IN * 1000, clock, every: 16,
      pad: () => ({ type: 'stick', title }),
      onInput(p, v) {
        const b = of.get(p.id);
        if (!b || !v) return;
        let [x, y] = [clamp(v.x), clamp(v.y)];
        const m = Math.hypot(x, y);
        if (m > 1) { x /= m; y /= m; }
        b.sx = x; b.sy = y;
        if (m > 0.15) { b.fx = x / Math.min(1, m); b.fy = y / Math.min(1, m); const k = Math.hypot(b.fx, b.fy); b.fx /= k; b.fy /= k; }
        if (v.shove && t >= 0 && !b.off && b.rest <= 0 && b.daze <= 0) { b.dash = SHOVE.time; b.rest = SHOVE.rest; say({ k: 'dash', id: p.id }); }
      },
      tick(dt, stop) {
        for (let left = dt / 1000; left > 0; left -= STEP) { step(Math.min(STEP, left)); if (rules.finished?.()) { stop(); break; } }
        send();
      },
    }),
  };
}
