import { h, svg, anim, pop, rise, drop, num, fit, calm } from '../dom.js';
import { face, who, later } from './kit.js';
import { W, H, toMap, loadGlobe } from '../globe.js';

const [SEA, LAND] = ['#FF7BAC', '#FFF6E9'];
const FLAG = '<svg viewBox="0 0 60 136"><path d="M8 4V134" stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/><path d="M8 8H56L44 24L56 40H8Z" fill="var(--gold)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/></svg>';

export default {
  /** Far Flung: the whole world, then the corner of it everybody was looking for. */
  atlas(tv, d) {
    const T = later();
    const canvas = h('canvas.world');
    const ctx = canvas.getContext('2d', { alpha: false });
    const arcs = svg('<svg class="world" preserveAspectRatio="none"></svg>');
    const pins = h('div.pins');
    const title = h('div.find', h('p', d.kicker), h('h1', { style: { 'font-size': fit(d.name, [[18, '9rem'], [28, '7.4rem'], [99, '6rem']]) } }, d.name));
    const list = h('div.ranks');
    const el = h('div', canvas, arcs, pins, title, list);
    let paint = null;
    let view = null; // the bit of the world on screen: x, y, width, height in map units
    let raf = null;
    let dead = false;
    const stuck = []; // [element, x, y] in map units
    const aspect = () => innerWidth / innerHeight;
    const set = (v) => {
      view = v;
      paint(ctx, { cx: v.x + v.w / 2, cy: v.y + v.h / 2, k: canvas.width / v.w, w: canvas.width, h: canvas.height, dpr: 1 }, { sea: SEA, land: LAND, line: innerHeight / 480 });
      arcs.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
      for (const [e, x, y] of stuck) { e.style.left = `${((x - v.x) / v.w) * 100}%`; e.style.top = `${((y - v.y) / v.h) * 100}%`; }
    };
    const whole = () => { const w = Math.max(W, (H + 330) * aspect()); const hh = w / aspect(); return { x: (W - w) / 2, y: H + 60 - hh, w, h: hh }; };
    const fly = (to, ms) => {
      if (calm) { set(to); return; }
      const from = view;
      const t0 = performance.now();
      cancelAnimationFrame(raf);
      const step = (t) => {
        const f = Math.min(1, (t - t0) / ms);
        const k = f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2;
        // Zoom by ratio, so it feels even all the way in.
        const w = from.w * (to.w / from.w) ** k;
        const m = from.w === to.w ? k : (from.w - w) / (from.w - to.w);
        const cx = (from.x + from.w / 2) * (1 - m) + (to.x + to.w / 2) * m;
        const cy = (from.y + from.h / 2) * (1 - m) + (to.y + to.h / 2) * m;
        set({ x: cx - w / 2, y: cy - w / aspect() / 2, w, h: w / aspect() });
        if (f < 1 && !dead) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const size = () => { const k = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(innerWidth * k); canvas.height = Math.round(innerHeight * k); if (view) set({ ...view, h: view.w / aspect() }); };
    const ready = loadGlobe().then((p) => {
      if (dead) return;
      paint = p;
      size();
      addEventListener('resize', size);
      set(whole());
      anim(canvas, [{ clipPath: 'circle(0% at 50% 56%)' }, { clipPath: 'circle(75% at 50% 56%)' }], { duration: 700 });
    });

    const reveal = (s) => {
      const [ax, ay] = toMap(s.at.lat, s.at.lon);
      const spots = s.pins.map((p) => { let [x, y] = toMap(p.lat, p.lon); if (x - ax > W / 2) x -= W; if (x - ax < -W / 2) x += W; return { ...p, x, y }; });
      // Fit everybody in the space left of the list and below the title.
      const xs = [ax, ...spots.map((p) => p.x)];
      const ys = [ay, ...spots.map((p) => p.y)];
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const free = { l: 0.07, r: s.pins.length ? 0.67 : 0.93, t: 0.4, b: 0.92 };
      const w = Math.max(420, (x1 - x0) / (free.r - free.l), ((y1 - y0) / (free.b - free.t)) * aspect());
      const hh = w / aspect();
      const to = { x: (x0 + x1) / 2 - w * ((free.l + free.r) / 2), y: (y0 + y1) / 2 - hh * ((free.t + free.b) / 2), w, h: hh };
      fly(to, 1500);
      tv.sfx.whoosh();

      const flag = h('div.goal', svg(FLAG));
      spots.slice().reverse().forEach((p, i) => T.at(1500 + i * 260, () => {
        const e = h('div.stuck', h('div.f', face(tv, p.id, p === spots[0] ? 'happy' : 'idle')), h('i'));
        stuck.push([e, p.x, p.y]);
        pins.append(e);
        set(view);
        drop(e, 0, 50, 520);
        T.at(300, () => tv.sfx.pop(i));
      }));
      const after = 1700 + spots.length * 260;
      T.at(after, () => {
        stuck.push([flag, ax, ay]);
        pins.append(flag);
        set(view);
        drop(flag, 0, 90, 700);
        T.at(400, tv.sfx.thud);
        for (const p of spots) {
          const line = svg(`<svg><path d="M${p.x} ${p.y}L${ax} ${ay}" pathLength="1" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`).firstChild;
          arcs.append(line);
          anim(line, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: 500, easing: 'linear' });
        }
        title.replaceChildren(h('p', d.name), h('h1', { style: { 'font-size': fit(s.note, [[18, '8.4rem'], [28, '7rem'], [99, '5.6rem']]) } }, s.note));
        rise(title, 0, '3rem');
      });
      T.at(after + 900, () => {
        const rows = spots.map((p) => h('div.row', who(tv, p.id, p === spots[0] ? 'happy' : 'idle'), h('span', p.km < 10 ? 'Bang on' : `${num(p.km)} km`), h('b', `+${num(p.pts)}`)));
        list.replaceChildren(...rows);
        rows.forEach((r, i) => anim(r, [{ transform: 'translateX(70rem)' }, { transform: 'none' }], { duration: 480, delay: i * 70, fill: 'backwards' }));
        if (spots.length) tv.sfx.good(); else tv.sfx.bad();
      });
    };
    return {
      el,
      enter(t) { rise(title, t + 200); T.at(t, tv.sfx.whoosh); },
      update(s, p) { if (p.pins) ready.then(() => { if (!dead) reveal(s); }); },
      destroy() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); T.clear(); },
    };
  },
};
