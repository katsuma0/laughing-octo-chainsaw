import { h, svg, anim, pop, rise, drop, num, fit, SPRING, SLAM } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, mini, later, chars, popChars } from './kit.js';

const points = (n) => h('b.pts', `+${num(n)}`);
const PAW = '<svg viewBox="0 0 120 400"><path d="M22 0H98V300Q98 360 60 360Q22 360 22 300Z" fill="var(--gold)" stroke="var(--ink)" stroke-width="7"/><path d="M22 60H98V84H22ZM22 130H98V154H22ZM22 200H98V224H22Z" fill="var(--ink)"/><path d="M12 318Q12 290 38 290H82Q108 290 108 318Q108 362 84 366Q72 368 60 360Q48 368 36 366Q12 362 12 318Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="7"/><path d="M44 336V360M76 336V360" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/></svg>';
const PRINT = '<svg class="print" viewBox="0 0 100 100"><g fill="var(--gold)"><ellipse cx="50" cy="66" rx="22" ry="18"/><ellipse cx="20" cy="46" rx="9" ry="12"/><ellipse cx="39" cy="30" rx="9" ry="12"/><ellipse cx="61" cy="30" rx="9" ry="12"/><ellipse cx="80" cy="46" rx="9" ry="12"/></g></svg>';

/**
 * Finds room for faces above these points (in order, left to right): how many rows up, and how far to lean sideways.
 * A good clue bunches everybody on one spot, so past three high they fan out like flowers in a vase.
 */
function bunch(xs, gap) {
  const ends = [];
  const spots = xs.map((x) => {
    let up = 0;
    while (ends[up] !== undefined && x - ends[up] < gap) up++;
    ends[up] = x;
    return { up, lean: 0 };
  });
  if (ends.length <= 3) return spots;
  const loose = xs.map((_, i) => i).filter((i) => spots[i].up);
  for (const up of [1, 2]) {
    const row = loose.filter((_, k) => k % 2 === up - 1);
    // Push neighbours apart until they fit, each as little as possible.
    const sets = [];
    row.forEach((i, k) => {
      let set = { sum: xs[i] - k * gap, n: 1 };
      while (sets.length && sets[sets.length - 1].sum / sets[sets.length - 1].n > set.sum / set.n) {
        const last = sets.pop();
        set = { sum: last.sum + set.sum, n: last.n + set.n };
      }
      sets.push(set);
    });
    let k = 0;
    for (const { sum, n } of sets) for (let j = 0; j < n; j++, k++) spots[row[k]] = { up, lean: sum / n + k * gap - xs[row[k]] };
  }
  return spots;
}

export default {
  // ------------------------------------------------------------------ Sliding Scale: a plank that takes sides
  plank(tv, d) {
    const T = later();
    const LEN = 156;
    const x = (v) => (v / 100 - 0.5) * (LEN - 14);
    const kick = h('p.kick', `${tv.player(d.giver).name}’s clue`);
    const q = h('h1.q', { style: { 'font-size': fit(d.clue, [[14, '15rem'], [20, '12rem'], [99, '9.6rem']]) } }, d.clue);
    const hill = h('div.hill', { style: { left: '50%' } }, h('i.z3'), h('i.z2'), h('i.z1'));
    const plank = h('div.plank', hill, h('div.deck', h('span', d.ends[0]), h('span', d.ends[1])));
    const saw = h('div.saw.rocking', plank, svg('<svg class="pivot" viewBox="0 0 100 80"><path d="M50 4L96 76H4Z" fill="var(--ink)" stroke="var(--ink)" stroke-width="8" stroke-linejoin="round"/></svg>'));
    const riders = new Map();
    return {
      el: h('div', kick, q, saw),
      enter(t) {
        rise(kick, t); pop(q, t + 120, 800);
        anim(saw, [{ transform: 'translateY(60rem)' }, { transform: 'none' }], { duration: 800, delay: t + 250, easing: SPRING, fill: 'backwards' });
        T.at(t + 300, tv.sfx.whoosh);
      },
      update(s, p) {
        if (p.pins) {
          saw.classList.remove('rocking');
          const pins = [...p.pins].sort((a, b) => a.v - b.v);
          const spots = bunch(pins.map((pin) => x(pin.v)), 11.4);
          pins.forEach((pin, i) => {
            const [up, lean] = [spots[i].up * 11, spots[i].lean];
            const stem = h('i', { style: { height: `${Math.hypot(lean, up + 4)}rem`, transform: `rotate(${Math.atan2(lean, up + 4)}rad)` } });
            riders.set(pin.id, h('div.on', { style: { left: `calc(50% + ${x(pin.v)}rem)` } }, stem, h('div.f', { style: { left: `${lean - 6}rem`, bottom: `${up}rem` } }, face(tv, pin.id))));
          });
          // Top row first, so stems pass behind the faces below.
          plank.append(...pins.map((pin, i) => [spots[i].up, riders.get(pin.id)]).sort((a, b) => b[0] - a[0]).map(([, r]) => r));
          p.pins.forEach((pin, i) => { drop(riders.get(pin.id), i * 200, 80, 620); T.at(i * 200 + 350, () => tv.sfx.pop(i)); });
        }
        if (p.at === undefined) return;
        tv.sfx.drum();
        // The hill wanders about before it settles on the answer.
        const stops = [50, p.at > 50 ? 12 : 88, p.at > 50 ? 90 : 10, p.at];
        hill.style.visibility = 'visible';
        [51, 28.4, 11.4].forEach((w, i) => { // keep every step on the plank, even when the spot is right at the end
          const [l, r] = [Math.max(-75, x(p.at) - w / 2), Math.min(75, x(p.at) + w / 2)];
          Object.assign(hill.children[i].style, { left: `${l - x(p.at)}rem`, width: `${r - l}rem` });
        });
        anim(hill, stops.map((v) => ({ transform: `translateX(${x(v)}rem)` })), { duration: 1500, easing: 'ease-in-out' });
        [...hill.children].forEach((z, i) => anim(z, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 500, delay: 1300 + i * 90, easing: SPRING, fill: 'backwards' }));
        anim(plank, [{ transform: 'none' }, ...stops.slice(1).map((v) => ({ transform: `rotate(${((v - 50) / 50) * 6}deg)` }))], { duration: 1500, easing: 'ease-in-out' });
        T.at(1900, () => {
          tv.sfx.good();
          for (const pin of s.pins) {
            const r = riders.get(pin.id);
            const f = r.querySelector('.f');
            setMood(f.querySelector('.av'), pin.pts ? 'happy' : 'sad');
            if (pin.pts) { const b = points(pin.pts); f.append(b); pop(b, 100); continue; }
            const side = pin.v > p.at ? 1 : -1;
            r.classList.add('gone');
            anim(f, [{ transform: 'none' }, { transform: `translate(${side * 14}rem,-16rem) rotate(${side * 90}deg)`, easing: 'cubic-bezier(.4,0,1,.8)' }, { transform: `translate(${side * 30}rem,120rem) rotate(${side * 300}deg)` }], { duration: 1100, delay: 100, easing: 'cubic-bezier(0,.6,.6,1)' });
          }
          if (s.tip) { kick.replaceChildren(`${tv.player(d.giver).name}’s clue`, h('b.tip', ` +${num(s.tip)}`)); rise(kick, 200, '2rem'); }
          if (s.pins.some((r) => r.pts === 1000)) T.at(200, tv.sfx.win);
          if (!s.pins.some((r) => r.pts)) tv.sfx.fall();
        });
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Letter Rip: the letter and the list
  letter(tv, d) {
    const big = h('div.leaf', h('b', d.letter));
    const rows = d.cats.map((c, i) => h('li', h('b', `${i + 1}`), h('span', c)));
    return {
      el: h('div', big, h('ol', rows)),
      enter(t) {
        anim(big, [{ transform: 'translateY(-110rem) rotate(-40deg)' }, { transform: 'rotate(-5deg)' }], { duration: 800, delay: t, easing: SPRING });
        setTimeout(tv.sfx.thud, t + 250);
        rows.forEach((r, i) => { anim(r, [{ transform: 'translateX(110rem)' }, { transform: 'none' }], { duration: 520, delay: t + 400 + i * 130, easing: SLAM, fill: 'backwards' }); setTimeout(() => tv.sfx.pop(i), t + 400 + i * 130); });
      },
    };
  },

  sheet(tv, d) {
    const T = later();
    const n = d.said.length;
    const cards = new Map(d.said.map((s) => [s.id, h(`div.slip${s.text ? '' : '.blank'}`, h('div.top', h('div.f', face(tv, s.id, s.text ? 'idle' : 'sad')), h('span', tv.player(s.id).name)), h('div.say', { style: { 'font-size': fit(s.text || '', [[9, '5rem'], [16, '4.2rem'], [99, '3.4rem']]) } }, s.text || 'Nothing'), h('div.crowd'))]));
    const line = h('p.kick', d.line);
    return {
      el: h('div', h('div.head', h('div.leaf', h('b', d.letter)), h('div', h('h1.q', d.cat), line)), h('div.wall', { style: { '--cols': n <= 4 ? n : Math.ceil(n / 2) } }, [...cards.values()])),
      enter(t) {
        rise(line.parentNode.parentNode, t, '-10rem');
        [...cards.values()].forEach((c, i) => { pop(c, t + 200 + i * 80); T.at(t + 200 + i * 80, () => tv.sfx.pop(i)); });
      },
      update(s, p) {
        if (p.line) { line.textContent = p.line; rise(line, 0, '2rem'); }
        if (!p.ripped) return;
        let k = 0;
        for (const [id, ids] of Object.entries(p.against)) for (const v of ids) { const m = mini(tv, v, 'sad'); cards.get(id).querySelector('.crowd').append(m); drop(m, 80 * k++, 40, 460); }
        T.at(500 + k * 80, () => {
          if (p.ripped.length) { tv.sfx.rip(); T.at(200, tv.sfx.fall); } else tv.sfx.good();
          for (const [id, c] of cards) {
            if (p.ripped.includes(id)) { rip(c); continue; }
            if (!s.pts[id]) continue;
            c.classList.toggle('twin', p.twins.includes(id));
            setMood(c.querySelector('.f .av'), p.twins.includes(id) ? 'idle' : 'happy');
            const b = points(s.pts[id]);
            c.append(b);
            pop(b, 120);
          }
        });
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Copycat
  cats(tv, d) {
    const T = later();
    const back = () => h('div.back', svg(PRINT));
    const fill = (c, text) => c.querySelector('.front').replaceChildren(h('div.say', { style: { 'font-size': fit(text, [[7, '6rem'], [11, '4.8rem'], [99, '3.7rem']]) } }, text));
    const cards = new Map(d.clues.map((c) => [c.id, h('div.cat', h('div.flip', back(), h('div.front')), h('div.by', h('div.f', face(tv, c.id)), h('span', tv.player(c.id).name)))]));
    const line = h('h1.q', d.line);
    const eatenRow = h('p.eaten');
    const el = h('div', line, h('div.wall', [...cards.values()]), eatenRow);
    const flip = (c, text, delay) => {
      const f = c.querySelector('.flip');
      anim(f, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 160, delay, easing: 'ease-in' }).onfinish = () => { f.classList.add('up'); fill(c, text); anim(f, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 260, easing: SPRING }); tv.sfx.pop(3); };
    };
    const swipe = (c, delay) => T.at(delay, () => {
      const paw = h('div.paw', svg(PAW));
      const f = c.querySelector('.flip');
      c.append(paw);
      tv.sfx.meow();
      anim(paw, [{ transform: 'translateY(-90rem)' }, { transform: 'translateY(0)', offset: 0.35, easing: 'linear' }, { transform: 'translateY(0)', offset: 0.5, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'translateY(-100rem)' }], { duration: 1000 }).onfinish = () => paw.remove();
      anim(f, [{ transform: 'none' }, { transform: 'none', offset: 0.35 }, { transform: 'rotate(-6deg)', offset: 0.5, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'translateY(-100rem) rotate(-20deg)' }], { duration: 1000 });
      T.at(900, () => { c.classList.add('eaten'); setMood(c.querySelector('.by .av'), 'sad'); });
    });
    return {
      el,
      enter(t) {
        rise(line, t);
        [...cards.values()].forEach((c, i) => { anim(c, [{ transform: 'translateY(90rem) rotate(12deg)' }, { transform: 'none' }], { duration: 600, delay: t + 150 + i * 110, easing: SPRING, fill: 'backwards' }); T.at(t + 150 + i * 110, () => tv.sfx.pop(i)); });
        const start = t + 900 + cards.size * 110;
        const eaten = d.clues.filter((c) => c.eaten);
        eaten.forEach((c, i) => swipe(cards.get(c.id), start + i * 180));
        d.clues.filter((c) => !c.eaten).forEach((c, i) => flip(cards.get(c.id), c.text, start + (eaten.length ? 1200 + eaten.length * 180 : 0) + i * 140));
      },
      update(s, p) {
        if (p.word) {
          const word = chars(p.word);
          el.querySelector('.q').replaceWith(h('div.told', h('p.kick', p.line), word));
          popChars(word, 60, 40);
          const lost = (p.all || []).filter((c) => c.eaten);
          if (lost.length) { eatenRow.replaceChildren('The cat ate ', ...lost.flatMap((c, i) => [i ? ', ' : '', h('b', c.text)])); rise(eatenRow, 500, '3rem'); }
          for (const [id, n] of Object.entries(s.pts)) { const c = cards.get(id); if (!c) continue; const b = points(n); c.append(b); pop(b, 400); setMood(c.querySelector('.by .av'), 'happy'); }
          p.right ? tv.sfx.win() : tv.sfx.bad();
        } else if (p.line) { line.textContent = p.line; rise(line, 0, '3rem'); }
      },
      destroy: T.clear,
    };
  },
};

/** Tear a card in two and drop the halves. */
function rip(card) {
  const cut = [[50, 0], [44, 12], [55, 25], [45, 38], [56, 50], [44, 63], [54, 76], [46, 88], [51, 100]];
  const edge = cut.map(([x, y]) => `${x}% ${y}%`);
  const halves = [`polygon(0 0, ${edge.join(', ')}, 0 100%)`, `polygon(100% 0, ${edge.join(', ')}, 100% 100%)`].map((clip) => { const c = card.cloneNode(true); c.classList.add('shred'); c.style.clipPath = clip; return c; });
  const shell = h('div.torn', { style: { width: `${card.offsetWidth}px`, height: `${card.offsetHeight}px` } }, halves);
  card.replaceWith(shell);
  halves.forEach((c, i) => {
    const s = i ? 1 : -1;
    anim(c, [{ transform: 'none' }, { transform: `translate(${s * 3}rem,-1rem) rotate(${s * 6}deg)`, offset: 0.25, easing: 'cubic-bezier(.5,0,1,.7)' }, { transform: `translate(${s * 12}rem,120rem) rotate(${s * 50}deg)` }], { duration: 1300, easing: 'ease-out' });
  });
}
