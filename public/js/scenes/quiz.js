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
        });
      },
      destroy: T.clear,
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
