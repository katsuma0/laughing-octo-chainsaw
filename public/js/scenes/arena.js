import { h, svg, anim, pop, rise, calm } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, later } from './kit.js';

const CROWN = '<svg viewBox="0 0 100 80"><path d="M12 70L5 22L31 42L50 8L69 42L95 22L88 70Z" fill="#FF7BAC" stroke="#2A1133" stroke-width="7" stroke-linejoin="round"/></svg>';
const BIT = '<svg viewBox="0 0 40 40"><path d="M9 14L20 5L33 11L35 25L24 35L9 31L4 22Z" fill="var(--c)" stroke="#2A1133" stroke-width="5" stroke-linejoin="round"/></svg>';
const FLAG = { off: 1, dash: 2, daze: 4, safe: 8, gone: 16 };

export default {
  /** Elbow Room. The laptop's server does the shoving; this only draws where everybody is. */
  arena(tv, d) {
    const T = later();
    const rects = ['side', 'top', 'dots'].map((c) => `<rect class="${c}"/>`).join('');
    const floor = svg(`<svg class="biscuit" viewBox="-96 -50 192 108"><defs><pattern id="holes" width="18" height="16.500" patternUnits="userSpaceOnUse"><circle cx="9" cy="8.250" r="1" fill="#2A1133"/></pattern><pattern id="glints" width="46" height="33" patternUnits="userSpaceOnUse"><path d="M12 22L20 10M18 24L22 18" stroke="#2A1133" stroke-width="1.100" stroke-linecap="round"/></pattern></defs>${rects}</svg>`);
    const [side, top, dots] = floor.querySelectorAll('rect');
    const people = d.ids.map((id) => {
      const arm = h('i.arm', h('b'));
      const inner = h('div.in', h('u.trot', h('s'), h('s')), arm, h('div.f', face(tv, id)));
      const el = h('div.bod', { class: 'named' }, h('i.shade'), inner, h('span', tv.player(id).name));
      const n = h('b');
      const chip = h('div.chip', h('div.f', face(tv, id)), n);
      return { id, el, inner, arm, chip, n, look: inner.querySelector('.face'), av: inner.querySelector('.av'), x: 0, y: 0, was: 0, n0: null, first: true, glad: 0 };
    });
    const crown = d.mode === 'crown' ? h('div.diadem', svg(CROWN)) : null;
    const bits = new Map();
    const crumbs = h('div.litter');
    const shout = h('h1.shout');
    const strip = h('div.pegs', people.map((p) => p.chip));
    const box = h('div.pitch', floor, crumbs, people.map((p) => p.el), crown, shout, strip);
    const el = h('div', { class: d.ice ? 'ice' : '' }, h('p.kick', d.title), box);
    let sim = null;
    let raf = null;
    let rem = 10;
    let size = [...d.floor];
    let crumbling = 0;

    const put = (e, x, y) => { e.style.transform = `translate(${((96 + x) * rem).toFixed(1)}px, ${((50 + y) * rem).toFixed(1)}px)`; };
    const lay = (r, w, hh, dy = 0) => { r.setAttribute('x', -w); r.setAttribute('y', -hh + dy); r.setAttribute('width', w * 2); r.setAttribute('height', hh * 2); r.setAttribute('rx', Math.min(w, hh, 24)); };
    const platform = ([w, hh]) => { lay(side, w + 1, hh + 1, 4); lay(top, w, hh); lay(dots, w, hh); };
    const say = (text) => { shout.textContent = text; anim(shout, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.15)', offset: 0.35 }, { transform: 'translate(-50%,-50%) scale(1)', offset: 0.8 }, { transform: 'translate(-50%,-50%) scale(0)' }], { duration: 900 }); };
    const names = (p, ms) => { p.el.classList.add('named'); clearTimeout(p.quiet); p.quiet = setTimeout(() => p.el.classList.remove('named'), ms); };
    const score = (p, n) => {
      if (n === p.n0) return;
      if (d.lives) p.n.replaceChildren(...Array.from({ length: d.lives }, (_, i) => h('i', { class: i < n ? 'on' : '' }))); else p.n.textContent = n;
      if (p.n0 !== null && n > p.n0 && d.mode !== 'crown') pop(p.n, 0, 300);
      p.n0 = n;
    };
    const bit = (c) => { const e = h('div.crumb', { class: c[3] ? 'gold' : '' }, svg(BIT)); put(e, c[1], c[2]); crumbs.append(e); pop(e.firstChild, 0, 420); return e; };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!sim) return;
      if (Math.abs(size[0] - sim.f[0]) > 0.02) {
        size = [size[0] + (sim.f[0] - size[0]) * 0.3, size[1] + (sim.f[1] - size[1]) * 0.3];
        platform(size);
        if (!calm && ++crumbling % 9 === 0) flake();
      }
      sim.p.forEach(([x, y, fx, fy, flags], i) => {
        const p = people[i];
        const on = !(flags & FLAG.off);
        const far = Math.hypot(x - p.x, y - p.y) > 30;
        const speed = Math.hypot(x - p.x, y - p.y);
        const k = p.first || far ? 1 : 0.5;
        if (on || !(p.was & FLAG.off)) { p.x += (x - p.x) * k; p.y += (y - p.y) * k; }
        p.first = false;
        if (on) { put(p.el, p.x, p.y); p.el.style.zIndex = Math.round(100 + p.y); }
        if (flags !== p.was) {
          p.el.classList.toggle('dash', Boolean(flags & FLAG.dash));
          p.el.classList.toggle('safe', Boolean(flags & FLAG.safe));
          if (flags & FLAG.daze) setMood(p.av, 'sad'); else if (p.was & FLAG.daze) setMood(p.av, 'idle');
          if (flags & FLAG.off && !(p.was & FLAG.off)) tumble(p);
          if (!(flags & FLAG.off) && p.was & FLAG.off) arrive(p);
          p.chip.classList.toggle('out', Boolean(flags & FLAG.gone));
          p.was = flags;
        }
        p.el.classList.toggle('go', on && speed > 0.25);
        p.look.style.transform = `translate(${fx * 7}px, ${fy * 5}px)`;
        p.arm.style.transform = `rotate(${Math.atan2(fy, fx)}rad)`;
      });
      if (crown && sim.w) {
        const p = people.find((q) => q.id === sim.w[0]);
        const [x, y] = p ? [p.x, p.y - 8.6] : [sim.w[1], sim.w[2] - 2];
        crown.x = crown.x === undefined ? x : crown.x + (x - crown.x) * (p ? 0.6 : 0.22);
        crown.y = crown.y === undefined ? y : crown.y + (y - crown.y) * (p ? 0.6 : 0.22);
        crown.classList.toggle('free', !p);
        crown.style.zIndex = p ? Math.round(101 + p.y) : 99;
        put(crown, crown.x, crown.y);
      }
    };
    const tumble = (p) => {
      const behind = p.y < 0;
      p.el.style.zIndex = behind ? -1 : 300;
      p.el.classList.remove('named');
      const a = Math.sign(p.x || 1) * 260;
      p.fall = anim(p.inner, [{ transform: 'none' }, { transform: `translateY(${behind ? 12 : 34}rem) rotate(${a}deg) scale(.1)` }], { duration: 760, easing: 'cubic-bezier(.4,0,.9,.6)' });
      p.el.classList.add('down');
    };
    const arrive = (p) => {
      p.fall?.cancel();
      p.first = true;
      setMood(p.av, 'idle');
      p.el.classList.remove('down');
      anim(p.inner, [{ transform: 'translateY(-70rem)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'none', offset: 0.7 }, { transform: 'scale(1.2,.75)', offset: 0.82 }, { transform: 'none' }], { duration: 520, easing: 'linear' });
      names(p, 1600);
    };
    const flake = () => { // a bit of the edge drops off
      const a = Math.random() * Math.PI * 2;
      const c = h('i.flake');
      put(c, Math.cos(a) * size[0], Math.sin(a) * size[1] + 3);
      crumbs.append(c);
      const b = h('b');
      c.append(b);
      anim(b, [{ transform: 'none' }, { transform: `translateY(30rem) rotate(${(a - 3) * 90}deg) scale(.2)` }], { duration: 900, easing: 'cubic-bezier(.4,0,.9,.6)' }).onfinish = () => c.remove();
    };
    const measure = () => { rem = parseFloat(getComputedStyle(document.documentElement).fontSize); };
    addEventListener('resize', measure);
    measure();
    platform(size);

    return {
      el, noPeek: true,
      enter(t) {
        anim(floor, [{ transform: 'translateY(80rem)' }, { transform: 'none' }], { duration: 620, delay: t, fill: 'backwards', easing: 'cubic-bezier(.17,1.1,.35,1)' });
        people.forEach((p, i) => { anim(p.inner, [{ transform: 'translateY(-90rem)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'none', offset: 0.75 }, { transform: 'scale(1.2,.75)', offset: 0.85 }, { transform: 'none' }], { duration: 560, delay: t + 380 + i * 60, fill: 'backwards', easing: 'linear' }); T.at(t + 780 + i * 60, () => tv.sfx.pop(i)); names(p, t + 5200); score(p, d.lives || 0); });
        rise(strip, t + 300);
        T.at(Math.max(t, 900), () => { say('Ready'); tv.sfx.tick(); });
        T.at(2000, () => { say('Go'); tv.sfx.go(); });
        raf = requestAnimationFrame(draw);
      },
      fx(m) {
        const p = people.find((q) => q.id === (m.id || m.a));
        if (m.k === 'sim') {
          sim = m;
          m.p.forEach((s, i) => score(people[i], s[5]));
          if (m.c) {
            const now = new Set(m.c.map((c) => c[0]));
            for (const [id, e] of bits) if (!now.has(id)) { bits.delete(id); anim(e.firstChild, [{ transform: 'none' }, { transform: 'scale(0)' }], { duration: 140 }).onfinish = () => e.remove(); }
            for (const c of m.c) if (!bits.has(c[0])) bits.set(c[0], bit(c));
          }
        } else if (m.k === 'hit') {
          tv.sfx.thud();
          if (p) { setMood(p.av, 'happy'); clearTimeout(p.glad); p.glad = setTimeout(() => setMood(p.av, 'idle'), 700); }
          const q = people.find((x) => x.id === m.b);
          if (q) { const star = h('i.bam'); put(star, q.x, q.y); box.append(star); anim(star, [{ scale: 0.2 }, { scale: 1.25 }], { duration: 170 }).onfinish = () => star.remove(); }
          if (!calm) anim(box, [{ translate: '0' }, { translate: '.7rem .4rem' }, { translate: '-.5rem -.3rem' }, { translate: '0' }], { duration: 160 });
        } else if (m.k === 'dash') tv.sfx.dash();
        else if (m.k === 'fall') tv.sfx.fall();
        else if (m.k === 'back') tv.sfx.pop(4);
        else if (m.k === 'got') tv.sfx.pop(m.gold ? 7 : people.indexOf(p) % 5);
        else if (m.k === 'crowned') tv.sfx.lock(5);
        else if (m.k === 'loose') tv.sfx.nope();
      },
      update(s, c) {
        if (c.over) { say('Time'); tv.sfx.go(); }
        if (c.won) {
          const p = people.find((q) => q.id === c.won);
          shout.textContent = `${tv.player(c.won).name} wins it`;
          shout.classList.add('win');
          anim(shout, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 420 });
          if (p && !(p.was & FLAG.off)) { setMood(p.av, 'happy'); anim(p.inner, [{ transform: 'none' }, { transform: 'translateY(-7rem)' }, { transform: 'none' }], { duration: 420, iterations: 4, easing: 'ease-in-out' }); }
          tv.sfx.win();
        }
      },
      destroy() { cancelAnimationFrame(raf); removeEventListener('resize', measure); people.forEach((p) => { clearTimeout(p.quiet); clearTimeout(p.glad); }); T.clear(); },
    };
  },
};
