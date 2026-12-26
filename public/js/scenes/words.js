import { h, anim, pop, rise, drop, roll, num, gapped, fit, SPRING, SLAM } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, who, mini, later, picture, chars, popChars } from './kit.js';
import { framed } from './film.js';

export default {
  // ------------------------------------------------------------------ Back Talk
  duel(tv, d) {
    const T = later();
    const card = (k) => h(`div.side.${k}`, h('div.crowd'), h('div.say', { style: { 'font-size': fit(d[k] || '', [[18, '7.2rem'], [36, '5.8rem'], [999, '4.8rem']]) } }, d[k] || '(said nothing)'), h('div.by'));
    const a = card('a');
    const b = card('b');
    const vs = h('div.vs', 'or');
    const q = h('h1.q', { style: { 'font-size': fit(d.text, [[30, '8.4rem'], [60, '6.8rem'], [999, '5.6rem']]) } }, gapped(d.text));
    return {
      el: h('div', q, h('div.pair', a, vs, b)),
      enter(t) {
        rise(q, t);
        T.at(t + 1300, () => { a.style.visibility = 'visible'; anim(a, [{ transform: 'translateX(-120rem) rotate(-14deg)' }, { transform: 'rotate(-2deg)' }], { duration: 560, easing: SLAM }); tv.sfx.thud(); });
        T.at(t + 2500, () => { b.style.visibility = 'visible'; anim(b, [{ transform: 'translateX(120rem) rotate(14deg)' }, { transform: 'rotate(2deg)' }], { duration: 560, easing: SLAM }); pop(vs, 200); vs.style.visibility = 'visible'; tv.sfx.thud(); });
      },
      update(s, p) {
        if (!p.votes) return;
        vs.style.visibility = 'hidden';
        const order = [];
        for (const k of ['a', 'b']) s.votes[k].forEach((id) => order.push([k, id]));
        const sides = { a, b };
        order.forEach(([k, id], i) => T.at(250 + i * 180, () => { const m = mini(tv, id); sides[k].querySelector('.crowd').append(m); drop(m); tv.sfx.pop(i); }));
        T.at(900 + order.length * 180, () => {
          const best = s.pts.a === s.pts.b ? null : s.pts.a > s.pts.b ? 'a' : 'b';
          for (const k of ['a', 'b']) {
            const pts = h('b', '0');
            sides[k].querySelector('.by').replaceChildren(who(tv, s.who[k], best === k ? 'happy' : best ? 'sad' : 'idle'), s.pts[k] ? pts : '');
            rise(sides[k].querySelector('.by'), 0, '3rem');
            roll(pts, 0, s.pts[k], 900, (n) => `+${num(n)}`);
            const tilt = k === 'a' ? -2 : 2;
            if (best) anim(sides[k], [{ transform: `rotate(${tilt}deg)` }, { transform: k === best ? 'scale(1.07)' : `scale(.88) rotate(${tilt * 2}deg)` }], { duration: 700, easing: SPRING });
            sides[k].classList.toggle('won', k === best);
          }
          tv.sfx.good();
          if (s.sweep) { const st = h('div.stamp', 'Clean sweep'); sides[s.sweep].append(st); anim(st, [{ transform: 'rotate(-9deg) scale(3)', opacity: 0 }, { transform: 'rotate(-9deg) scale(1)', opacity: 1 }], { duration: 380, delay: 700 }); T.at(850, tv.sfx.thud); }
        });
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ a wall of answers (Bald-Faced, Art Fraud, last laugh)
  lineup(tv, d) {
    const art = d.art ? picture(d.art, false) : d.still ? framed(tv, d.still, d.options.length > 6 ? 0.33 : 0.4) : null;
    const long = Math.max(...d.options.map((o) => o.text.length));
    const n = d.options.length;
    const cols = art ? (n > 4 ? 2 : 1) : n > 6 || (n > 4 && long <= 34) ? 3 : 2;
    const rows = Math.ceil(n / cols);
    const spare = rows * cols - n; // centre a short last row
    const size = fit('x'.repeat(long), art ? [[16, n > 6 ? '4rem' : '5rem'], [40, '3.4rem'], [999, n > 6 ? '2.9rem' : '3.4rem']] : [[16, '5.4rem'], [34, n > 6 ? '3.8rem' : '4.4rem'], [999, n > 6 ? '3.1rem' : '3.6rem']]);
    const cards = new Map(d.options.map((o, i) => [o.id, h('div.opt', { style: { 'grid-column': i === n - (cols - spare) && spare ? `${spare + 1} / span 2` : 'span 2' } }, h('div.crowd'), h('div.say', { style: { 'font-size': size } }, o.text), h('div.by'))]));
    const kick = h('p.kick', d.kicker);
    const q = !art && h('h1.q', { style: { 'font-size': fit(d.text || '', [[50, '6.2rem'], [90, '5rem'], [999, '4.4rem']]) } }, gapped(d.text || ''));
    const seen = {};
    return {
      el: h(`div${art ? '.has-art' : ''}`, art?.el, h('div.txt', kick, q, h('div.wall', { style: { '--cols': cols, '--rows': rows } }, [...cards.values()]))),
      enter(t) { rise(kick, t); if (q) rise(q, t + 60); art?.play?.(); [...cards.values()].forEach((c, i) => { pop(c, t + 300 + i * 130); setTimeout(() => tv.sfx.pop(i), t + 300 + i * 130); }); },
      update(s, p) {
        if (p.kicker) kick.textContent = p.kicker;
        if ('focus' in p && p.focus) for (const [id, c] of cards) { c.classList.toggle('focus', id === p.focus); c.classList.toggle('dim', id !== p.focus); if (id === p.focus) anim(c, [{ transform: 'none' }, { transform: 'scale(1.07)' }], { duration: 500, easing: SPRING }); else if (c.getAnimations().length) anim(c, [{ transform: 'none' }], 200); }
        for (const [id, x] of Object.entries(s.shown || {})) {
          const c = cards.get(id);
          const was = seen[id] || {};
          if (!c || JSON.stringify(was) === JSON.stringify(x)) continue;
          if (!was.pickers) x.pickers.forEach((pid, i) => { const m = mini(tv, pid); c.querySelector('.crowd').append(m); drop(m, 200 + i * 130, 40, 560); setTimeout(() => tv.sfx.pop(i), 250 + i * 130); });
          if (x.by && !was.by) {
            const by = c.querySelector('.by');
            const names = x.truth && !x.by.length ? [] : x.by.length > (n > 6 ? 1 : 2) ? x.by.map((pid) => h('div.f', face(tv, pid, x.pts ? 'happy' : 'idle'))) : x.by.length ? x.by.map((pid) => who(tv, pid, x.pts ? 'happy' : 'idle')) : [h('span.house', 'Rumpus made that up')];
            by.replaceChildren(...names);
            rise(by, 250, '2rem');
            if (x.pts) { const b = h('b.pts', `+${num(x.pts)}`); c.append(b); pop(b, 420); }
            if (x.stamp) { const st = h('div.stamp', x.stamp); c.append(st); anim(st, [{ transform: 'rotate(-8deg) scale(3)', opacity: 0 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], 340); }
            c.classList.add(x.truth ? 'true' : x.stamp ? 'lie' : x.quiet ? 'quiet' : 'shown');
            c.querySelectorAll('.crowd .av').forEach((v) => setMood(v, x.stamp ? (x.truth ? 'happy' : 'sad') : 'happy'));
            if (x.truth) tv.sfx.good(); else if (!x.quiet) tv.sfx.thud();
          }
          seen[id] = x;
        }
      },
    };
  },

  // ------------------------------------------------------------------ Same Brain
  groups(tv, d) {
    const T = later();
    const big = Math.max(...d.groups.map((g) => g.ids.length));
    const base = fit('x'.repeat(d.groups.length), [[3, '8rem'], [5, '6.6rem'], [99, '5.4rem']]);
    const blobs = d.groups.map((g) => {
      const hit = g.ids.length > 1;
      return { g, el: h(`div.blob${hit ? '.hit' : ''}`, { style: { '--n': g.ids.length, '--k': hit ? 0.75 + 0.25 * (g.ids.length / big) : 0.62 } }, h('div.crowd', g.ids.map((id) => mini(tv, id, hit ? 'happy' : 'sad'))), h('h2', g.text), h('b', hit ? `+${num(g.pts)}` : 'All alone')) };
    });
    const q = h('p.kick', d.text);
    const title = d.all ? chars('One brain!') : null;
    return {
      el: h('div', q, title, h('div.pool', { style: { '--base': base } }, blobs.map((b) => b.el))),
      enter(t) {
        rise(q, t);
        [...blobs].reverse().forEach(({ el, g }, i) => { el.style.visibility = 'hidden'; T.at(t + 500 + i * 650, () => { el.style.visibility = 'visible'; pop(el, 0, 800); g.ids.length > 1 ? tv.sfx.good() : tv.sfx.thud(); }); });
        if (title) { popChars(title, t + 1200, 50); T.at(t + 1200, tv.sfx.win); }
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Odd Duck
  clues(tv, d) {
    const T = later();
    const cards = new Map(d.clues.map((c) => [c.id, h('div.clue', h('div.f', face(tv, c.id)), h('span.n', tv.player(c.id).name), h('div.say', { style: { 'font-size': fit(c.text || '', [[10, '5.4rem'], [15, '4.4rem'], [99, '3.6rem']]) } }, c.text || '(silence)'), h('div.crowd'))]));
    const line = h('h1.q', d.line);
    const words = h('div.words');
    const setLine = (t) => { line.textContent = t; rise(line, 0, '3rem'); };
    return {
      el: h('div', h('p.kick', `Topic: ${d.topic}`), line, h('div.wall', { style: { '--cols': d.clues.length <= 4 ? d.clues.length : Math.ceil(d.clues.length / 2) } }, [...cards.values()]), words),
      enter(t) { rise(line, t); [...cards.values()].forEach((c, i) => { c.style.visibility = 'hidden'; T.at(t + 700 + i * 850, () => { c.style.visibility = 'visible'; pop(c); tv.sfx.pop(i); }); }); },
      update(s, p) {
        if (p.line) setLine(p.line);
        if (p.votes) { let i = 0; for (const [id, ids] of Object.entries(p.votes)) for (const v of ids) { const m = mini(tv, v); cards.get(id)?.querySelector('.crowd').append(m); const n = i++; drop(m, 200 + n * 170); T.at(200 + n * 170, () => tv.sfx.pop(n)); } }
        if (p.duck) {
          for (const [id, c] of cards) { c.classList.toggle('duck', id === p.duck); c.classList.toggle('dim', id !== p.duck); }
          const c = cards.get(p.duck);
          setMood(c.querySelector('.f .av'), s.caught ? 'sad' : 'happy');
          anim(c, [{ transform: 'none' }, { transform: 'scale(1.1) rotate(-2deg)' }], { duration: 700, easing: SPRING });
          s.caught ? tv.sfx.good() : tv.sfx.bad();
        }
        if ('words' in p) { words.replaceChildren(...(p.words || []).map((w) => h('span', w))); [...words.children].forEach((w, i) => pop(w, i * 60)); }
        if (p.pts) for (const [id, n] of Object.entries(p.pts)) if (n) { const b = h('b.pts', `+${num(n)}`); cards.get(id)?.append(b); pop(b, 200); }
      },
      destroy: T.clear,
    };
  },
};
