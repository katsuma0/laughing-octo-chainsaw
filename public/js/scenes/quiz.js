import { h, anim, pop, rise, drop, roll, num, fit, SPRING } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, mini, later } from './kit.js';

export default {
  // ------------------------------------------------------------------ Know-It-All
  quiz(tv, d) {
    const q = h('h1.q', { style: { 'font-size': fit(d.text, [[30, '10rem'], [55, '8.4rem'], [999, '7rem']]) } }, d.text);
    const kick = h('p.kick', d.kicker);
    const wall = h('div.wall');
    const cards = [];
    const T = later();
    return {
      el: h('div', kick, q, wall),
      enter(t) { rise(kick, t); rise(q, t + 80, '9rem'); },
      update(s, p) {
        if (p.options) p.options.forEach((o, i) => { const c = h(`div.opt.q${i}`, h('span', o.text), h('div.crowd')); cards[i] = c; wall.append(c); pop(c, i * 90); T.at(i * 90, () => tv.sfx.pop(i)); });
        if (p.right === undefined) return;
        for (const [i, ids] of Object.entries(s.picks)) ids.forEach((id, k) => { const m = mini(tv, id, Number(i) === s.right ? 'happy' : 'sad'); const crowd = cards[i].querySelector('.crowd'); crowd.classList.toggle('many', ids.length > 4); crowd.append(m); pop(m, 100 + k * 90); });
        T.at(900, () => {
          cards.forEach((c, i) => {
            c.classList.add(i === s.right ? 'true' : 'no');
            anim(c, [{ transform: 'none' }, { transform: i === s.right ? 'scale(1.06)' : 'scale(.86)' }], { duration: 600, easing: SPRING });
          });
          Object.keys(s.pts).length ? tv.sfx.good() : tv.sfx.bad();
          cards[s.right].querySelectorAll('.mini').forEach((m, i) => { const id = s.picks[s.right][i]; const b = h('b', `+${num(s.pts[id] || 0)}`); m.append(b); rise(b, i * 80, '2rem'); });
          cards.forEach((c, k) => { if (k !== s.right) c.querySelectorAll('.mini').forEach((m, i) => { const lost = s.pts[s.picks[k][i]]; if (lost < 0) { const b = h('b', `−${num(-lost)}`); m.append(b); rise(b, i * 80, '2rem'); } }); });
        });
      },
      destroy: T.clear,
    };
  },

  /** The sorting dash: every right answer slides another crate under your feet. */
  towers(tv, d) {
    const q = h('h1.q', d.title);
    const cols = new Map(d.ids.map((id) => { const pile = h('div.crates'); const f = h('div.f', face(tv, id)); const top = h('div.atop', f, h('span', tv.player(id).name)); return [id, { n: 0, pile, f, top, el: h('div.tower', top, pile) }]; }));
    const size = `${Math.min(6, 60 / d.goal)}rem`;
    return {
      noPeek: true,
      el: h('div', q, h('div.towers', { style: { '--h': size } }, [...cols.values()].map((c) => c.el)), h('div.lawn')),
      enter(t) { rise(q, t); [...cols.values()].forEach((c, i) => drop(c.top, t + 200 + i * 70, 90)); tv.sfx.go(); },
      fx(m) {
        const c = m.k === 'up' && cols.get(m.id);
        if (!c) return;
        while (c.n < m.n) { const b = h(`i.crate.k${c.n % 4}`); c.pile.prepend(b); c.n++; anim(b, [{ height: 0 }, { height: size }], { duration: 170, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'none' }); }
        while (c.n > m.n) { c.n--; const b = c.pile.firstChild; b?.remove(); }
        clearTimeout(c.calm);
        setMood(c.f.firstChild, m.ok ? 'happy' : 'sad');
        c.calm = setTimeout(() => setMood(c.f.firstChild, 'idle'), 500);
        if (!m.ok) anim(c.el, [{ rotate: '0deg' }, { rotate: '5deg' }, { rotate: '-4deg' }, { rotate: '0deg' }], { duration: 380 });
        if (m.ok) tv.sfx.pop(Math.min(9, c.n)); else tv.sfx.nope();
      },
      destroy() { cols.forEach((c) => clearTimeout(c.calm)); },
    };
  },

  /** The last question: what it's about, then what everybody has bet. */
  stakes(tv, d) {
    const chips = d.ids.map((id) => ({ id, el: h('div.bet', h('div.f', face(tv, id)), h('b', '?')) }));
    const row = h('div.bets', chips.map((c) => c.el));
    const title = h('h1', { style: { 'font-size': fit(d.title, [[8, '22rem'], [12, '17rem'], [99, '14rem']]) } }, d.title);
    const kick = h('p.kick', 'The last question is about');
    return {
      el: h('div', kick, title, h('p', d.text), row),
      enter(t) { rise(kick, t); pop(title, t + 200); tv.sfx.drum(); },
      update(s, p) { if (p.stake) { row.classList.add('show'); chips.forEach(({ id, el }, i) => { const b = el.querySelector('b'); b.textContent = num(s.stake[id]); el.classList.toggle('big', s.stake[id] === 1000); if (s.stake[id] === 1000) setMood(el.querySelector('.av'), 'happy'); pop(el, i * 80); setTimeout(() => tv.sfx.pop(i), i * 80); }); } },
    };
  },

  // ------------------------------------------------------------------ Ballpark
  line(tv, d) {
    const at = (v) => ((v - d.min) / (d.max - d.min)) * 100;
    const show = (v) => (d.year ? String(v) : num(v)) + (d.unit === '%' ? '%' : '');
    const lanes = [];
    const spots = [...d.pins].sort((x, y) => x.v - y.v).map((p) => {
      let lane = 0;
      while (lanes[lane] !== undefined && at(p.v) - lanes[lane] < 8.5) lane++;
      lanes[lane] = at(p.v);
      return { p, lane };
    });
    const step = Math.min(16, 58 / Math.max(1, lanes.length));
    const pins = spots.map(({ p, lane }) => {
      const style = { left: `${at(p.v)}%`, '--up': `${lane * step}rem`, 'font-size': `${step / 16}rem` };
      return { p, stick: h('i.stick', { style }), el: h('div.pin', { style }, h('div.f', face(tv, p.id)), h('span', show(p.v))) };
    });
    const q = h('h1.q', { style: { 'font-size': fit(d.text, [[50, '7rem'], [999, '5.8rem']]) } }, d.text);
    const ruler = h('div.ruler');
    const flag = h('div.flag', h('b', show(d.min)), h('i'));
    const axis = h('div.axis', ruler, h('div.ends', h('span', show(d.min)), h('span', show(d.max))), pins.map((p) => p.stick), flag, pins.map((p) => p.el));
    const T = later();
    return {
      el: h('div', q, axis),
      enter(t) {
        rise(q, t);
        anim(ruler, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 700, delay: t + 200 });
        pins.forEach(({ el, stick }, i) => { drop(el, t + 900 + i * 230, 90, 700); anim(stick, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 260, delay: t + 1280 + i * 230 }); T.at(t + 1280 + i * 230, () => tv.sfx.pop(i)); });
      },
      update(s, p) {
        if (p.answer === undefined) return;
        const x = at(s.answer);
        flag.style.visibility = 'visible';
        tv.sfx.drum();
        anim(flag, [{ left: '0%' }, { left: `${x}%` }], { duration: 1500, easing: 'cubic-bezier(.4,0,.1,1)' });
        roll(flag.querySelector('b'), d.min, s.answer, 1500, (n) => (d.year ? String(n) : show(n)));
        T.at(1550, () => {
          flag.querySelector('b').textContent = show(s.answer) + (d.unit && d.unit !== '%' && !d.year ? ` ${d.unit}` : '');
          const tag = flag.querySelector('b');
          const half = (tag.offsetWidth * 1.5) / 2 + 20;
          const mid = axis.getBoundingClientRect().left + (axis.offsetWidth * x) / 100;
          tag.style.left = `${Math.max(half, Math.min(innerWidth - half, mid)) - mid}px`;
          axis.querySelectorAll('.ends span').forEach((s, i) => { const r = s.getBoundingClientRect(); if (Math.abs((r.left + r.right) / 2 - Math.max(half, Math.min(innerWidth - half, mid))) < half + r.width / 2) s.style.visibility = 'hidden'; });
          anim(flag.querySelector('b'), [{ transform: 'translateX(-50%) scale(1)' }, { transform: 'translateX(-50%) scale(1.5)' }], { duration: 600, easing: SPRING });
          tv.sfx.good();
          pins.forEach(({ p: pin, el }, i) => {
            setMood(el.querySelector('.av'), pin.best ? 'happy' : pin.pts ? 'idle' : 'sad');
            el.classList.toggle('best', pin.best);
            const tag = el.querySelector('span');
            T.at(700 + i * 110, () => { tag.textContent = pin.pts ? `+${num(pin.pts)}` : '0'; anim(tag, [{ transform: 'translateX(-50%) scale(1.4)' }, { transform: 'translateX(-50%)' }], 350); if (pin.best) anim(el.querySelector('.f'), [{ transform: 'none' }, { transform: 'translateY(-4rem)' }, { transform: 'none' }], { duration: 500, iterations: 3, easing: 'ease-in-out' }); });
          });
        });
      },
      destroy: T.clear,
    };
  },
};
