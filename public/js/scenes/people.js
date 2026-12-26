import { h, svg, anim, pop, rise, drop, num, fit, SPRING, SLAM } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, mini, later } from './kit.js';

const FINGER = '<svg viewBox="0 0 90 120"><path d="M16 0H74V34H16Z" fill="var(--ink)"/><path d="M14 30H76Q84 30 84 40V60Q84 74 70 74H62V104Q62 118 51 118Q40 118 40 104V74H22Q6 74 6 58V40Q6 30 14 30Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="6" stroke-linejoin="round"/><path d="M24 74V60M8 52H22M8 62H22" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" fill="none"/></svg>';
const TROUSERS = '<svg viewBox="0 0 120 100"><path d="M14 4H106L114 92Q92 100 72 92L62 42H58L48 92Q28 100 6 92Z" fill="var(--green)" stroke="var(--paper)" stroke-width="14" stroke-linejoin="round"/><path d="M14 4H106L114 92Q92 100 72 92L62 42H58L48 92Q28 100 6 92Z" fill="var(--green)" stroke="var(--ink)" stroke-width="6" stroke-linejoin="round"/><path d="M14 4H106L108 20H12Z" fill="var(--ink)"/><rect x="52" y="4" width="16" height="16" rx="3" fill="var(--gold)"/></svg>';
const flame = () => svg('<svg class="flame" viewBox="0 0 60 80"><path d="M30 2C36 20 56 30 56 52C56 70 44 78 30 78C16 78 4 70 4 52C4 40 12 36 14 24C20 28 22 34 22 38C30 30 32 16 30 2Z" fill="var(--gold)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/><path d="M31 38C34 48 42 52 42 62C42 72 36 76 30 76C22 76 17 70 18 62C19 54 30 50 31 38Z" fill="var(--paper)"/></svg>');
const fire = (n) => h('div.fire', Array.from({ length: n }, (_, i) => h('i', { style: { '--i': i } }, flame())));
const points = (n) => h('b.pts', `+${num(n)}`);

export default {
  // ------------------------------------------------------------------ Finger Pointing: hands rain down
  point(tv, d) {
    const T = later();
    const order = d.order;
    const most = Math.max(...Object.values(d.votes).map((v) => v.length));
    const step = Math.min(10.4, 58 / most);
    const spots = new Map(order.map((id) => [id, h('div.mark', h('div.pile', { style: { '--step': `${step}rem` } }), h('div.f', face(tv, id)), h('span', tv.player(id).name))]));
    const kick = h('p.kick', 'Most likely to');
    const q = h('h1.q', { style: { 'font-size': fit(d.text, [[30, '8.4rem'], [50, '6.8rem'], [99, '5.6rem']]) } }, d.text);
    const hands = Object.entries(d.votes).flatMap(([at, from]) => from.map((id, i) => ({ at, id, i }))).sort((a, b) => a.i - b.i);
    const el = h('div', kick, q, h('div.marks', { style: { '--n': order.length } }, [...spots.values()]));
    return {
      el,
      enter(t) {
        rise(kick, t); rise(q, t + 60);
        [...spots.values()].forEach((s, i) => anim(s, [{ transform: 'translateY(40rem)' }, { transform: 'none' }], { duration: 600, delay: t + i * 50, easing: SPRING, fill: 'backwards' }));
        hands.forEach(({ at, id, i }, k) => T.at(t + 1500 + k * 420, () => {
          const s = spots.get(at);
          const hand = h('div.finger', { style: { '--i': i } }, svg(FINGER), h('div.f', face(tv, id)));
          s.querySelector('.pile').append(hand);
          drop(hand, 0, 70, 460);
          T.at(270, () => { tv.sfx.thud(); setMood(s.querySelector(':scope > .f .av'), 'sad'); anim(s.querySelector(':scope > .f'), [{ transform: 'none' }, { transform: 'scale(1.14,.84)' }, { transform: 'none' }], 260); });
          hand.dataset.id = id;
        }));
        T.at(t + 2100 + hands.length * 420, () => {
          if (!d.top.length) { q.textContent = 'You can’t agree on anything'; kick.textContent = 'No points'; rise(q, 0, '3rem'); tv.sfx.bad(); return; }
          for (const [id, s] of spots) s.classList.toggle('dim', !d.top.includes(id));
          for (const id of d.top) {
            const s = spots.get(id);
            const owned = d.votes[id].includes(id);
            setMood(s.querySelector(':scope > .f .av'), owned ? 'happy' : 'sad');
            const st = h('div.stamp', owned ? 'Owned it' : 'Guilty');
            s.append(st);
            anim(st, [{ transform: 'rotate(-8deg) scale(3)', opacity: 0 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], 340);
          }
          for (const hand of el.querySelectorAll('.finger')) if (d.pts[hand.dataset.id]) { setMood(hand.querySelector('.av'), 'happy'); const b = points(d.pts[hand.dataset.id]); hand.append(b); pop(b, 300); }
          tv.sfx.thud(); T.at(300, tv.sfx.good);
        });
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Tough Call: the screen itself takes sides
  split(tv, d) {
    const T = later();
    const W = innerWidth / parseFloat(getComputedStyle(document.documentElement).fontSize); // the screen's width in rem
    const half = (k, text, bg) => {
      const crowd = h('div.crowd');
      const mid = h('div.mid', h('h1', { style: { 'font-size': fit(text, [[18, '9rem'], [34, '7.4rem'], [99, '6rem']]) } }, text), crowd);
      return { el: h(`div.half.${k}.on-${bg}`, mid), mid, crowd, minis: {} };
    };
    const L = half('l', d.a, 'pink');
    const R = half('r', d.b, 'green');
    const or = h('div.or', h('b', 'or'));
    const line = h('div.line', d.hot && h('div.f', face(tv, d.hot)), h('span', d.line));
    const at = (x) => ({ // everything that hangs off the join, for a join x rem from the left
      right: { transform: `translateX(${x}rem)` },
      l: { transform: `translateX(${x / 2}rem) scale(${x < W * 0.45 ? 0.72 : 1})` },
      r: { transform: `translateX(${(W - x) / 2}rem) scale(${x > W * 0.55 ? 0.72 : 1})` },
    });
    let join = W / 2;
    const move = (to, ms) => {
      const [a, b] = [at(join), at(to)];
      const o = { duration: ms, easing: 'cubic-bezier(.5,0,.15,1)' };
      for (const [el, k] of [[R.el, 'right'], [or, 'right'], [L.mid, 'l'], [R.mid, 'r']]) anim(el, [a[k], b[k]], o);
      join = to;
    };
    return {
      el: h('div', L.el, R.el, or, line),
      enter(t) {
        move(W / 2, 1);
        anim(L.el, [{ transform: 'translateX(-60%)' }, { transform: 'none' }], { duration: 560, delay: t, easing: SLAM, fill: 'backwards' });
        anim(R.el, [{ transform: `translateX(${W * 1.1}rem)` }, at(W / 2).right], { duration: 560, delay: t, easing: SLAM });
        pop(or.firstChild, t + 420);
        T.at(t + 420, tv.sfx.thud);
        [L, R].forEach((x, i) => rise(x.mid.firstChild, t + 380 + i * 520, '8rem'));
        rise(line, t + 100, '-10rem');
      },
      update(s, p) {
        if (p.picks) p.picks.forEach((ids, k) => ids.forEach((id, i) => { const x = k ? R : L; const m = mini(tv, id); x.minis[id] = m; x.crowd.append(m); drop(m, i * 160 + k * 80); T.at(i * 160, () => tv.sfx.pop(i)); }));
        if (p.line) { line.querySelector('span').textContent = p.line; pop(line.lastChild, 0, 400); }
        if (!('answer' in p)) return;
        if (typeof p.answer !== 'number') { tv.sfx.bad(); return; }
        const [won, lost] = p.answer ? [R, L] : [L, R];
        move(W * (p.answer ? 0.3 : 0.7), 700);
        tv.sfx.whoosh();
        T.at(560, () => {
          tv.sfx.good();
          if (s.hot) { const f = h('div.chooser', face(tv, s.hot, 'happy')); won.mid.prepend(f); drop(f, 0, 70, 700); }
          for (const [id, m] of Object.entries(won.minis)) { setMood(m.querySelector('.av'), 'happy'); if (s.pts[id]) { const b = points(s.pts[id]); m.append(b); pop(b, 300); } }
          for (const m of Object.values(lost.minis)) setMood(m.querySelector('.av'), 'sad');
        });
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Pants on Fire
  fibs(tv, d) {
    const T = later();
    const long = Math.max(...d.options.map((o) => o.text.length));
    const cards = new Map(d.options.map((o) => [o.id, h('div.opt', h('div.say', { style: { 'font-size': fit('x'.repeat(long), [[24, '5.4rem'], [40, '4.6rem'], [99, '3.9rem']]) } }, o.text), h('div.crowd'))]));
    const f = h('div.f', face(tv, d.liar));
    const legs = h('div.legs', svg(TROUSERS));
    const liar = h('div.liar', h('div.hop', f, legs), h('span', tv.player(d.liar).name));
    const kick = h('p.kick', 'Two of these are true');
    return {
      el: h('div', liar, h('div.txt', kick, [...cards.values()])),
      enter(t) {
        anim(liar, [{ transform: 'translateX(-70rem)' }, { transform: 'none' }], { duration: 700, delay: t, easing: SPRING, fill: 'backwards' });
        rise(kick, t + 200);
        [...cards.values()].forEach((c, i) => { anim(c, [{ transform: 'translateX(130rem)' }, { transform: 'none' }], { duration: 560, delay: t + 600 + i * 420, easing: SLAM, fill: 'backwards' }); T.at(t + 600 + i * 420, () => tv.sfx.pop(i)); });
      },
      update(s, p) {
        if (p.votes) { let n = 0; for (const [id, ids] of Object.entries(p.votes)) for (const v of ids) { const m = mini(tv, v); m.dataset.id = v; cards.get(id).querySelector('.crowd').append(m); const k = n++; drop(m, k * 160); T.at(k * 160, () => tv.sfx.pop(k)); } }
        if (!p.lie) return;
        kick.textContent = '';
        const truths = [...cards].filter(([id]) => id !== p.lie);
        truths.forEach(([, c], i) => T.at(400 + i * 700, () => { c.classList.add('true'); c.querySelectorAll('.mini .av').forEach((a) => setMood(a, 'sad')); const st = h('div.stamp', 'True'); c.append(st); anim(st, [{ transform: 'rotate(-8deg) scale(3)', opacity: 0 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], 320); tv.sfx.thud(); }));
        T.at(2100, () => {
          const c = cards.get(p.lie);
          c.classList.add('lie');
          c.append(fire(9));
          anim(c, [{ transform: 'none' }, { transform: 'scale(1.05) rotate(-1deg)' }], { duration: 600, easing: SPRING });
          legs.append(fire(3));
          setMood(f.querySelector('.av'), s.fooled ? 'happy' : 'sad');
          anim(liar.firstChild, [{ transform: 'none' }, { transform: 'translateY(-7rem) rotate(-5deg)' }, { transform: 'none' }, { transform: 'translateY(-6rem) rotate(5deg)' }, { transform: 'none' }], { duration: 900, iterations: 3, easing: 'ease-in-out' });
          kick.textContent = s.fooled ? `${tv.player(d.liar).name} fooled ${s.fooled}` : 'Pants. On. Fire.';
          rise(kick, 0, '3rem');
          for (const m of c.querySelectorAll('.mini')) { setMood(m.querySelector('.av'), 'happy'); const b = points(s.pts[m.dataset.id]); m.append(b); pop(b, 200); }
          if (s.pts[d.liar]) { const b = points(s.pts[d.liar]); liar.append(b); pop(b, 300); }
          tv.sfx.burn();
        });
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Pecking Order: cards climb into place
  ranks(tv, d) {
    const T = later();
    const LOOSE = [[-42, 6, -3], [42, 4, 2], [-42, 29, 2], [42, 31, -2]];
    const slot = (i) => `translate(0rem,${i * 17.4}rem)`;
    const cards = d.items.map((text, i) => h('div.pecked', { style: { 'font-size': fit(text, [[16, '5.4rem'], [24, '4.4rem'], [99, '3.8rem']]) } }, text));
    const loose = (i) => `translate(${LOOSE[i][0]}rem,${LOOSE[i][1]}rem) rotate(${LOOSE[i][2]}deg)`;
    const nums = [1, 2, 3, 4].map((n, i) => h('b.no', { style: { transform: `translateY(${i * 17.4}rem)` } }, n));
    const gangs = [0, 1, 2, 3].map((i) => h('div.crowd', { style: { transform: `translateY(${i * 17.4}rem)` } }));
    const boss = h('div.boss', h('div.f', face(tv, d.boss)), h('span', tv.player(d.boss).name));
    const kick = h('p.kick', `${tv.player(d.boss).name} is putting these in order`);
    const q = h('h1.q', { style: { 'font-size': fit(d.ask, [[30, '8.4rem'], [99, '7rem']]) } }, d.ask);
    const el = h('div', kick, q, h('div.ladder', nums, cards, gangs), boss);
    return {
      el,
      enter(t) {
        rise(kick, t); rise(q, t + 60);
        nums.forEach((n) => { n.style.visibility = 'hidden'; });
        cards.forEach((c, i) => { anim(c, [{ transform: `translate(${LOOSE[i][0]}rem,110rem) rotate(${LOOSE[i][2] * 6}deg)` }, { transform: loose(i) }], { duration: 760, delay: t + 300 + i * 140, easing: SPRING }); T.at(t + 300 + i * 140, () => tv.sfx.pop(i)); });
        anim(boss, [{ transform: 'translateX(-50rem)' }, { transform: 'none' }], { duration: 700, delay: t + 200, easing: SPRING, fill: 'backwards' });
      },
      update(s, p) {
        if (p.skipped) { kick.textContent = `${tv.player(d.boss).name} couldn’t decide`; tv.sfx.bad(); return; }
        if (!p.truth) return;
        kick.textContent = `${tv.player(d.boss).name}’s order`;
        el.classList.add('settled');
        // Everything drops back to a queue, then climbs in from fourth to first.
        cards.forEach((c, i) => anim(c, [{ transform: loose(i) }, { transform: `translate(0rem,96rem)` }], { duration: 460, delay: i * 40, easing: 'cubic-bezier(.6,0,.9,.5)' }));
        nums.forEach((n, i) => { n.style.visibility = 'visible'; anim(n, [{ transform: `translateY(${i * 17.4}rem) scale(0)` }, { transform: `translateY(${i * 17.4}rem) scale(1)` }], { duration: 500, delay: 400 + i * 70, easing: SPRING, fill: 'backwards' }); });
        [3, 2, 1, 0].forEach((place, k) => T.at(1200 + k * 1500, () => {
          const c = cards[p.truth[place]];
          c.classList.toggle('top', !place);
          anim(c, [{ transform: 'translate(0rem,96rem)' }, { transform: slot(place) }], { duration: 620, easing: SPRING });
          tv.sfx.thud();
          p.spots[place].forEach((id, i) => T.at(500 + i * 110, () => { const m = mini(tv, id, 'happy'); m.dataset.id = id; gangs[place].append(m); drop(m, 0, 30, 460); tv.sfx.pop(i); }));
        }));
        T.at(1200 + 4 * 1500, () => {
          const first = {};
          for (const g of gangs) for (const m of g.children) first[m.dataset.id] ||= m;
          for (const [id, m] of Object.entries(first)) if (s.pts[id]) { const b = points(s.pts[id]); m.append(b); pop(b); }
          if (s.pts[d.boss]) { const b = points(s.pts[d.boss]); boss.append(b); pop(b); setMood(boss.querySelector('.av'), 'happy'); }
          if (s.perfect.length) { kick.textContent = `${s.perfect.map((id) => tv.player(id).name).join(' and ')} got it spot on`; rise(kick, 0, '3rem'); tv.sfx.win(); } else tv.sfx.good();
        });
      },
      destroy: T.clear,
    };
  },
};
