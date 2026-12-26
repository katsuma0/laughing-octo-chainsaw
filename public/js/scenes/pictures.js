import { h, svg, anim, pop, rise, drop, num, fit, SPRING, SLAM } from '../dom.js';
import { setMood } from '../avatars.js';
import { pic, picFile, silhouette } from '../pictures.js';
import { face, who, mini, later, chars, popChars } from './kit.js';

const COLOURS = [[42, 17, 51], [255, 246, 233], [255, 123, 172], [255, 179, 26], [11, 110, 88]];
const N = 200;

/** A picture as a 200 x 200 grid of our five colours. */
async function raster(id) {
  const img = new Image();
  img.src = picFile(id);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, N, N);
  const px = ctx.getImageData(0, 0, N, N).data;
  const out = new Uint8Array(N * N);
  for (let i = 0; i < out.length; i++) {
    let best = 1e9;
    COLOURS.forEach((q, k) => { const d = (px[i * 4] - q[0]) ** 2 + (px[i * 4 + 1] - q[1]) ** 2 + (px[i * 4 + 2] - q[2]) ** 2; if (d < best) { best = d; out[i] = k; } });
  }
  return out;
}

// Five ways to be coy about a picture. Each takes (id, screen) and returns a function of
// how far along we are, from 0 (hopeless) to 1 (obvious).
const REVEAL = {
  // Big flat blocks that keep getting smaller. Each one takes whichever colour there's most of.
  blocks(id, screen) {
    const c = h('canvas');
    c.width = c.height = 800;
    screen.append(c);
    const ctx = c.getContext('2d');
    const STEPS = [3, 4, 5, 6, 7, 8, 10, 12, 14, 17, 20, 25, 34, 50, 100];
    let grid = null;
    let drawn = 0;
    let f = 0;
    const draw = () => {
      const n = STEPS[Math.min(STEPS.length - 1, Math.floor(f * STEPS.length))];
      if (!grid || n === drawn) return;
      drawn = n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const [x0, x1, y0, y1] = [x, x + 1, y, y + 1].map((v) => Math.round((v * N) / n));
        const tally = [0, 0, 0, 0, 0];
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) tally[grid[j * N + i]]++;
        ctx.fillStyle = `rgb(${COLOURS[tally.indexOf(Math.max(...tally))]})`;
        ctx.fillRect(x0 * 4, y0 * 4, (x1 - x0) * 4, (y1 - y0) * 4);
      }
    };
    raster(id).then((g) => { grid = g; draw(); });
    return (k) => { f = k; draw(); };
  },
  // Starts nose to the glass on whichever patch has the most going on, then backs away.
  zoom(id, screen) {
    const el = pic(id);
    screen.append(el);
    const size = 17;
    let at = [100, 100];
    let ready = false;
    let f = 0;
    const draw = () => { const w = ready ? size * (N / size) ** f : size; const k = (w - size) / (N - size); el.setAttribute('viewBox', `${(at[0] - w / 2) * (1 - k)} ${(at[1] - w / 2) * (1 - k)} ${w} ${w}`); };
    raster(id).then((g) => {
      const spots = [];
      for (let y = 24; y < N - 24; y += 6) for (let x = 24; x < N - 24; x += 6) {
        const tally = [0, 0, 0, 0, 0];
        for (let j = -8; j <= 8; j += 2) for (let i = -8; i <= 8; i += 2) tally[g[(y + j) * N + x + i]]++;
        const kinds = tally.filter((n) => n > 6).length;
        if (kinds > 1) spots.push([kinds + Math.random(), x, y]);
      }
      spots.sort((a, b) => b[0] - a[0]);
      if (spots.length) at = spots[0].slice(1);
      ready = true;
      draw();
    });
    draw();
    return (k) => { f = k; draw(); };
  },
  tiles(id, screen) {
    const n = 6;
    const tiles = Array.from({ length: n * n }, () => h('i'));
    screen.append(pic(id), h('div.tilework', tiles));
    const order = tiles.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
    return (k) => order.forEach((t, i) => t.classList.toggle('off', i < Math.floor(k ** 1.25 * order.length)));
  },
  shadow(id, screen) {
    const el = silhouette(id);
    screen.classList.add('light');
    screen.append(el);
    const spin = Math.random() < 0.5 ? 1 : -1;
    return (k) => { const m = Math.min(1, k / 0.85); el.style.transform = `rotate(${spin * (1 - m) * 560}deg) scale(${0.22 + 0.78 * m ** 1.6})`; };
  },
  torch(id, screen) {
    const el = pic(id);
    screen.classList.add('dark');
    screen.append(el);
    const phase = Math.random() * 6;
    return (k, t) => {
      const x = 50 + 34 * Math.sin(t * 0.9 + phase) * (1 - k ** 3);
      const y = 50 + 34 * Math.cos(t * 0.63 + phase * 2) * (1 - k ** 3);
      el.style.clipPath = `circle(${8 + 14 * k + 60 * Math.max(0, k - 0.8) * 5}% at ${x}% ${y}%)`;
    };
  },
};

const points = (n) => h('b.pts', `+${num(n)}`);
/** Whoever got it, along the bottom, with what they earned. */
function scorers(tv, pts) {
  const ids = Object.keys(pts);
  const row = h('div.right', ids.length ? ids.sort((a, b) => pts[b] - pts[a]).map((id) => { const m = mini(tv, id, 'happy'); m.append(points(pts[id])); return m; }) : h('p', 'Nobody got that one'));
  return { row, enter() { [...row.children].forEach((m, i) => drop(m, i * 90)); ids.length ? tv.sfx.good() : tv.sfx.bad(); } };
}
const FISH = '<svg viewBox="0 0 100 70"><path d="M66 35Q84 14 97 9Q90 35 97 61Q84 56 66 35Z" fill="var(--gold)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/><path d="M4 36Q14 8 42 8Q66 10 76 35Q66 60 42 62Q14 62 4 36Z" fill="var(--gold)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/><path d="M34 9Q46 -4 60 14" fill="var(--pink)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/><circle cx="26" cy="30" r="7" fill="var(--paper)"/><circle cx="25" cy="31" r="3.500" fill="var(--ink)"/><path d="M10 44Q16 49 22 45M46 28Q54 35 46 43" stroke="var(--ink)" stroke-width="4" stroke-linecap="round" fill="none"/></svg>';
export const BUCKET = '<svg viewBox="0 0 100 110"><path d="M14 104L26 10H74L86 104Q50 112 14 104Z" fill="var(--pink)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/><path d="M23 34H77L79.500 52H20.500Z" fill="var(--paper)"/><path d="M26 10H74" stroke="var(--ink)" stroke-width="9" stroke-linecap="round"/></svg>';

export default {
  // ------------------------------------------------------------------ Square Eyes
  peep(tv, d) {
    const T = later();
    const screen = h('div.screen');
    const set = h('div.telly', svg('<svg class="ears" viewBox="0 0 200 60"><path d="M100 62L52 6M100 62L148 6" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/><circle cx="52" cy="6" r="7" fill="var(--pink)"/><circle cx="148" cy="6" r="7" fill="var(--pink)"/></svg>'),
      h('div.case', screen, h('div.knobs', h('i'), h('i'), h('u'), h('u'), h('u'), h('u'))), h('div.feet', h('i'), h('i')));
    const kick = h('h1', d.kicker);
    const feed = h('div.feed');
    const side = h('div.txt', kick, feed);
    const draw = (REVEAL[d.how] || REVEAL.blocks)(d.pic, screen);
    const t0 = performance.now();
    let f = 0;
    let raf = null;
    const tick = () => { const s = tv.spent(); if (s !== null) f = Math.min(1, s / 0.86); draw(f, (performance.now() - t0) / 1000); raf = requestAnimationFrame(tick); };
    return {
      noPeek: true,
      el: h('div', set, side),
      enter(t) { anim(set, [{ transform: 'translateX(-120rem) rotate(-12deg)' }, { transform: 'none' }], { duration: 700, delay: t, easing: SLAM, fill: 'backwards' }); rise(kick, t + 200); tick(); },
      fx(m) {
        if (m.k !== 'guess') return;
        const el = h(`div.guess${m.ok ? '.ok' : ''}`, h('div.f', face(tv, m.id, m.ok ? 'happy' : 'idle')), h('span', m.ok ? `${tv.player(m.id).name} got it` : m.text));
        feed.prepend(el);
        anim(el, [{ transform: 'translateX(70rem)' }, { transform: 'none' }], { duration: 420, easing: SLAM });
        while (feed.children.length > 6) feed.lastChild.remove();
        m.ok ? tv.sfx.good() : tv.sfx.pop(2);
      },
      update(s, p) {
        if (!p.answer) return;
        cancelAnimationFrame(raf);
        screen.className = 'screen';
        const full = pic(d.pic);
        screen.append(full);
        anim(full, [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }], { duration: 520 });
        anim(set, [{ transform: 'none' }, { transform: 'scale(1.03) rotate(-1.500deg)' }, { transform: 'none' }], { duration: 520, easing: 'ease-in-out' });
        const word = chars(s.answer);
        word.style.fontSize = fit('x'.repeat(Math.max(...s.answer.split(' ').map((w) => w.length))), [[7, '12rem'], [9, '10rem'], [99, '8rem']]);
        const rows = s.winners.map((w) => h('div.row', who(tv, w.id, 'happy'), h('b', `+${num(w.pts)}`)));
        side.classList.add('told');
        side.replaceChildren(h('p.kick', s.winners.length ? 'It was' : 'Nobody got it. It was'), word, h(`div.rows${rows.length > 5 ? '.many' : ''}`, rows));
        popChars(word, 60, 34);
        rows.forEach((r, i) => rise(r, 420 + i * 90, '3rem'));
        s.winners.length ? tv.sfx.win() : tv.sfx.bad();
      },
      destroy() { cancelAnimationFrame(raf); T.clear(); },
    };
  },

  // ------------------------------------------------------------------ Goldfish: a tray of things
  tray(tv, d) {
    const T = later();
    const line = h('h1');
    const say = (t) => { line.textContent = t; line.style.fontSize = fit(t, [[20, '10rem'], [34, '8.4rem'], [99, '7rem']]); rise(line, 0, '4rem'); };
    const target = h('div.target');
    const grid = h('div.grid9');
    const cloth = h('div.cloth', svg(FISH));
    const tray = h('div.trayed', grid, cloth);
    const side = h('div.txt', line, target);
    const el = h('div', side, tray);
    let cards = [];
    const deal = (pics) => {
      cards = pics.map((id) => h('div.pc', h('div.front', pic(id)), h('div.back', svg(FISH))));
      grid.classList.toggle('nine', pics.length > 6);
      grid.replaceChildren(...cards);
      cards.forEach((c) => c.classList.toggle('down', Boolean(d.down)));
    };
    const cover = (on) => { const to = on ? 'translateY(0)' : 'translateY(-118%)'; cloth.style.visibility = 'visible'; anim(cloth, [{ transform: on ? 'translateY(-118%)' : 'translateY(0)' }, { transform: to }], { duration: 460, easing: on ? SLAM : 'cubic-bezier(.6,0,.4,1)' }); tv.sfx.whoosh(); };
    const aim = (id) => { target.replaceChildren(...(id ? [h('div.pc', h('div.front', pic(id)))] : [])); if (id) pop(target.firstChild, 150); };
    const flip = (c, down) => { anim(c, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 130, easing: 'ease-in' }).onfinish = () => { c.classList.toggle('down', down); anim(c, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 260, easing: SPRING }); }; };
    return {
      el,
      enter(t) {
        line.textContent = d.line; line.style.fontSize = fit(d.line, [[20, '10rem'], [34, '8.4rem'], [99, '7rem']]);
        rise(line, t);
        deal(d.pics);
        anim(tray, [{ transform: 'translateY(110rem)' }, { transform: 'none' }], { duration: 700, delay: t, easing: SLAM, fill: 'backwards' });
        cards.forEach((c, i) => { pop(c, t + 420 + i * 70); T.at(t + 420 + i * 70, () => tv.sfx.pop(i)); });
        aim(d.target);
      },
      update(s, p) {
        if (p.line) say(p.line);
        if (p.cover) cover(true);
        else if ('cover' in p) { deal(s.pics); T.at(120, () => cover(false)); } else if (p.pics) deal(p.pics);
        if (p.down) cards.forEach((c, i) => T.at(i * 60, () => { flip(c, true); tv.sfx.pop(i % 4); }));
        if ('target' in p) aim(p.target);
        const lit = (i) => { cards.forEach((c, k) => c.classList.toggle('dim', !i.includes(k))); i.forEach((k) => anim(cards[k], [{ transform: 'none' }, { transform: 'scale(1.12)' }], { duration: 600, easing: SPRING })); };
        if (p.up !== undefined) { flip(cards[p.up], false); T.at(420, () => lit([p.up])); }
        if (p.moved) lit(p.moved);
        if (p.found) { aim(p.found); }
        if (p.pts) { const w = scorers(tv, p.pts); el.append(w.row); T.at(500, () => { w.row.classList.add('on'); w.enter(); }); }
      },
      destroy: T.clear,
    };
  },

  /** Things go by on a belt, one at a time. */
  parade(tv, d) {
    const T = later();
    const line = h('h1.q', d.line);
    const cards = d.pics.map((id) => h('div.pc', h('div.front', pic(id)), h('b')));
    const belt = h('div.belt', h('div.on', cards), h('div.rubber', Array.from({ length: 9 }, () => h('i'))));
    const el = h('div', line, belt);
    return {
      el,
      enter(t) {
        rise(line, t);
        cards.forEach((c, i) => {
          c.style.visibility = 'hidden';
          T.at(t + 700 + i * d.step, () => {
            c.style.visibility = 'visible';
            anim(c, [{ transform: 'translateX(130rem)', easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'none', offset: 0.32 }, { transform: 'none', offset: 0.68, easing: 'cubic-bezier(.7,0,.8,.3)' }, { transform: 'translateX(-130rem)' }], { duration: d.step * 1.5, easing: 'linear' }).onfinish = () => { if (!c.classList.contains('row')) c.style.visibility = 'hidden'; };
            tv.sfx.pop(i);
          });
        });
      },
      update(s, p) {
        if (p.line) { line.textContent = p.line; rise(line, 0, '4rem'); }
        if (p.nth === undefined) return;
        belt.classList.add('all');
        cards.forEach((c, i) => { c.getAnimations().forEach((a) => a.cancel()); c.classList.add('row'); c.style.visibility = 'visible'; c.lastChild.textContent = i + 1; c.classList.toggle('dim', i !== p.nth); pop(c, i * 80); });
        T.at(500, () => anim(cards[p.nth], [{ transform: 'none' }, { transform: 'scale(1.14)' }], { duration: 600, easing: SPRING }));
        const w = scorers(tv, p.pts);
        el.append(w.row);
        T.at(600, () => { w.row.classList.add('on'); w.enter(); });
      },
      destroy: T.clear,
    };
  },

  /** A shoal of pictures swims past. */
  flock(tv, d) {
    const T = later();
    const line = h('h1.q', d.line);
    const sea = h('div.shoal');
    const el = h('div', line, sea);
    const lanes = 5;
    const swim = (t) => d.flock.forEach((id, i) => {
      const f = h('div.swimmer', { style: { top: `${((i * 2) % lanes) * 13.6 + (i % 2) * 2}rem` } }, h('div', { style: { '--i': i } }, pic(id)));
      sea.append(f);
      const way = i % 2 ? 1 : -1;
      anim(f, [{ transform: `translateX(${way * 112}rem)` }, { transform: `translateX(${way * -112}rem)` }], { duration: 3900 + (i % 4) * 350, delay: t + 200 + (i / d.flock.length) * 2900, easing: 'linear' });
    });
    return {
      el,
      enter(t) { rise(line, t); if (!d.gone) swim(t); else if (d.target) sea.append(h('div.want', pic(d.target))); },
      update(s, p) {
        if (p.line) { line.textContent = p.line; line.style.fontSize = p.line.length > 34 ? '6.6rem' : ''; rise(line, 0, '4rem'); }
        if (p.target) { const w = h('div.want', pic(p.target)); sea.replaceChildren(w); pop(w); }
        if (p.count) {
          const n = h('b.total', '1');
          const row = h('div.tally', Array.from({ length: p.count }, () => h('div', pic(s.target))));
          sea.replaceChildren(row, n);
          [...row.children].forEach((c, i) => { pop(c, i * 170); T.at(i * 170, () => { n.textContent = i + 1; tv.sfx.pop(i); }); });
          const w = scorers(tv, p.pts);
          el.append(w.row);
          T.at(400 + p.count * 170, () => { w.row.classList.add('on'); w.enter(); anim(n, [{ transform: 'scale(1.6)' }, { transform: 'none' }], { duration: 500, easing: SPRING }); });
        }
      },
      destroy: T.clear,
    };
  },

  /** Follow the goldfish. */
  cups(tv, d) {
    const T = later();
    const line = h('h1.q', d.line);
    const gap = d.n > 3 ? 32 : 46;
    const x = (i) => (i - (d.n - 1) / 2) * gap;
    const pails = Array.from({ length: d.n }, () => h('div.pail', svg(BUCKET)));
    const fish = h('div.prize', svg(FISH));
    const bench = h(`div.bench${d.n > 3 ? '.five' : ''}`, h('div.top', fish, pails, pails.map((_, i) => h('b', { style: { left: `${x(i)}rem` } }, `${i + 1}`))));
    const el = h('div', line, bench);
    const slots = [...pails]; // slots[i] is whichever bucket now stands at place i
    const put = (b, i) => { b.style.transform = `translateX(${x(i)}rem)`; };
    const settle = () => slots.forEach((b, i) => put(b, i));
    let at = d.start;
    const swap = ([a, b], quiet) => {
      const [m, n] = [slots[a], slots[b]];
      const far = Math.abs(a - b);
      if (!quiet) for (const [bucket, from, to, front] of [[m, a, b, 1], [n, b, a, -1]]) {
        const mid = (x(from) + x(to)) / 2;
        bucket.style.zIndex = front > 0 ? 2 : 0;
        anim(bucket, [{ transform: `translateX(${x(from)}rem)` }, { transform: `translate(${mid}rem, ${front * (3 + far * 2)}rem) scale(${1 + front * 0.1})`, offset: 0.5 }, { transform: `translateX(${x(to)}rem)` }], { duration: d.step * 0.88, easing: 'ease-in-out' });
      }
      slots[a] = n; slots[b] = m;
      if (at === a) at = b; else if (at === b) at = a;
    };
    return {
      el,
      enter(t) {
        rise(line, t);
        fish.style.setProperty('--x', `${x(d.start)}rem`);
        anim(bench, [{ transform: 'translateY(90rem)' }, { transform: 'none' }], { duration: 640, delay: t, easing: SLAM, fill: 'backwards' });
        if (d.still) { d.swaps.forEach((s) => swap(s, true)); settle(); fish.style.visibility = 'hidden'; return; }
        settle();
        // Show the fish, drop the buckets, then start shuffling.
        pails.forEach((b, i) => anim(b, [{ transform: `translate(${x(i)}rem, -19rem)` }, { transform: `translate(${x(i)}rem, -19rem)`, offset: 0.78, easing: 'cubic-bezier(.6,0,.9,.6)' }, { transform: `translate(${x(i)}rem, 0)` }], { duration: 2900, delay: t, easing: 'linear', fill: 'backwards' }));
        T.at(t + 700, () => { anim(fish, [{ translate: '0 0' }, { translate: '0 -5rem' }, { translate: '0 0' }], { duration: 420, iterations: 2, easing: 'ease-in-out' }); tv.sfx.good(); });
        T.at(t + 2850, () => { tv.sfx.thud(); fish.style.visibility = 'hidden'; });
        d.swaps.forEach((s, i) => T.at(t + 3300 + i * d.step, () => { swap(s); tv.sfx.pop(i % 5); }));
      },
      update(s, p) {
        if (p.line) { line.textContent = p.line; rise(line, 0, '4rem'); }
        if (p.lift === undefined) return;
        fish.style.setProperty('--x', `${x(p.lift)}rem`);
        fish.style.visibility = 'visible';
        anim(slots[p.lift], [{ transform: `translateX(${x(p.lift)}rem)` }, { transform: `translate(${x(p.lift)}rem, -20rem) rotate(-8deg)` }], { duration: 520, easing: SPRING });
        anim(fish, [{ translate: '0 0' }, { translate: '0 -6rem' }, { translate: '0 0' }], { duration: 460, iterations: 3, delay: 300, easing: 'ease-in-out' });
        const w = scorers(tv, p.pts);
        el.append(w.row);
        T.at(700, () => { w.row.classList.add('on'); w.enter(); });
      },
      destroy: T.clear,
    };
  },
};
