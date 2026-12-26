import { h, svg, anim, pop, rise, num, fit, SPRING } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, later } from './kit.js';

const spikes = (n, inner, colour) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2; const r = i % 2 ? inner : 50; d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; }
  return svg(`<svg class="bang" viewBox="0 0 100 100"><path d="${d}Z" fill="var(--${colour})"/></svg>`);
};
const bang = (box, colour) => {
  const el = spikes(12, 30, colour);
  box.append(el);
  anim(el, [{ transform: 'scale(.2) rotate(-30deg)' }, { transform: 'scale(1.25)', offset: 0.35, easing: 'ease-in' }, { transform: 'scale(0) rotate(20deg)' }], { duration: 760 }).onfinish = () => el.remove();
};
const shake = (el) => anim(el, [0, -1.6, 1.4, -1, 0.7, 0].map((x, i) => ({ transform: `translate(${x}rem,${i % 2 ? x / 2 : -x / 2}rem)` })), { duration: 420, easing: 'linear' });
const balloon = (colour) => svg(`<svg viewBox="0 0 100 126"><path d="M50 4C78 4 96 26 96 52C96 82 70 104 54 110L62 124H38L46 110C30 104 4 82 4 52C4 26 22 4 50 4Z" fill="var(--${colour})"/><path d="M24 44Q26 26 42 20" fill="none" stroke="var(--paper)" stroke-width="7" stroke-linecap="round"/></svg>`);

export default {
  // ------------------------------------------------------------------ Pop Quiz: everyone hangs from their balloons
  sky(tv, d) {
    const T = later();
    const ids = Object.keys(d.lives);
    const most = Math.max(...Object.values(d.lives));
    const title = h('h1.q');
    const list = h('div.used');
    const word = h('span.word');
    const orb = h('div.orb', balloon('gold'), word);
    const puff = h('div.puff', orb);
    const big = h('div.big', h('div.arc', puff, h('i.string')));
    const COLOURS = ['green', 'gold', 'paper'];
    const seats = new Map(ids.map((id, i) => {
      const bunch = h('div.bunch', Array.from({ length: Math.max(3, most) }, (_, k) => h(`div.b.b${k}`, balloon(COLOURS[k % 3]))));
      const drift = h('div.drift', { style: { '--i': i } }, bunch, h('div.f', face(tv, id)), h('span', tv.player(id).name));
      return [id, { bunch, drift, el: h('div.floater', drift), x: ((i + 0.5) / ids.length) * 100 }];
    }));
    const el = h('div', h('div.cloud.c1'), h('div.cloud.c2'), h('div.cloud.c3'), title, list, big, h(`div.floaters${ids.length < 5 ? '.few' : ''}`, [...seats.values()].map((s) => s.el)));
    let at = null;
    let gone = 0; // how many answers are on the list already

    const name = (text, ms) => { title.textContent = text; title.style.fontSize = fit(text, [[26, '9.6rem'], [40, '8rem'], [99, '6.6rem']]); rise(title, ms, '-6rem'); };
    const height = (lives, quiet) => {
      for (const [id, s] of seats) {
        const n = lives[id] || 0;
        [...s.bunch.children].forEach((b, k) => {
          const on = k < n;
          if (b.classList.contains('on') === on) return;
          b.classList.toggle('on', on);
          if (on && !quiet) pop(b, 100);
        });
        s.el.classList.toggle('sunk', !n);
        s.el.style.setProperty('--drop', `${n ? (Math.max(3, most) - n) * 5.4 : 60}rem`);
      }
    };
    const give = (id, quick) => {
      const s = seats.get(id);
      if (!s) return;
      for (const [k, o] of seats) o.el.classList.toggle('turn', k === id);
      const x = Math.max(13, Math.min(87, s.x));
      const from = at ?? x;
      at = x;
      big.style.visibility = 'visible';
      anim(big, [{ transform: `translateX(${from}vw)` }, { transform: `translateX(${x}vw)` }], { duration: quick ? 1 : 420, easing: 'cubic-bezier(.4,0,.3,1)' });
      if (!quick) anim(big.firstChild, [{ transform: 'none' }, { transform: 'translateY(-5rem)' }, { transform: 'none' }], { duration: 420, easing: 'ease-in-out' });
      setMood(s.el.querySelector('.av'), 'sad');
      for (const [k, o] of seats) if (k !== id) setMood(o.el.querySelector('.av'), 'idle');
    };
    const inflate = (f) => { orb.style.setProperty('--size', (0.5 + 0.5 * f).toFixed(3)); puff.classList.toggle('tense', f > 0.45); };
    const write = (t) => { word.textContent = t; word.style.fontSize = fit(t, [[7, '6.2rem'], [11, '4.8rem'], [16, '3.8rem'], [99, '3rem']]); };
    const fresh = () => { list.replaceChildren(); gone = 0; write(''); inflate(0); big.classList.remove('popped'); pop(puff, 0, 500); };

    return {
      el, noPeek: true,
      enter(t) {
        name(d.title, t);
        height(d.lives, true);
        [...seats.values()].forEach((s, i) => anim(s.drift, [{ transform: 'translateY(70rem)' }, { transform: 'none' }], { duration: 900, delay: t + i * 70, easing: SPRING, fill: 'backwards' }));
        T.at(t + 700, () => { fresh(); if (d.turn) give(d.turn, true); });
      },
      update(s, p) {
        if (p.round) { name(s.title, 0); fresh(); tv.sfx.whoosh(); }
        if (p.said) {
          const tag = h(`b.tag${p.said.rare ? '.rare' : ''}`, p.said.text, p.said.pts ? h('small', `+${p.said.pts}`) : null);
          list.append(tag);
          pop(tag);
          if (++gone > 8) list.firstChild.remove();
          write('');
          p.said.rare ? tv.sfx.good() : tv.sfx.lock(gone % 8);
        }
        if (p.lives && !p.popped) height(s.lives);
        if (p.popped) {
          const x = seats.get(p.popped);
          big.classList.add('popped');
          bang(big.firstChild, 'paper');
          shake(el);
          tv.sfx.boom();
          write('');
          setMood(x.el.querySelector('.av'), 'sad');
          T.at(420, () => { height(s.lives); if (s.lives[p.popped]) tv.sfx.bad(); else tv.sfx.fall(); });
          if (s.missed?.length) T.at(1200, () => { list.replaceChildren(h('b.said', 'Nobody said'), ...s.missed.map((m) => h('b.tag.rare', m))); [...list.children].forEach((c, i) => pop(c, i * 70)); });
        }
        if (p.turn && !p.popped) give(p.turn, Boolean(p.round));
      },
      fx(m) {
        if (m.k === 'heat') inflate(m.f);
        if (m.k === 'typing') write(m.text);
        if (m.k === 'wrong') { write(m.text); anim(word, [{ transform: 'translateX(-1.4rem)' }, { transform: 'translateX(1.4rem)' }, { transform: 'translateX(-1rem)' }, { transform: 'none' }], 260); tv.sfx.nope(); }
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Short Fuse: a ring of nervous people
  fuse(tv, d) {
    const T = later();
    const ids = d.order;
    const n = ids.length;
    const [rx, ry] = [n < 4 ? 56 : 68, 32];
    const spot = (i) => { const a = -Math.PI / 2 + ((i + (n % 2 ? 0 : 0.5)) / n) * Math.PI * 2; return { x: rx * Math.cos(a), y: ry * Math.sin(a), turn: (Math.atan2(ry * Math.sin(a), rx * Math.cos(a)) * 180) / Math.PI }; };
    const most = Math.max(...Object.values(d.lives));
    const seats = new Map(ids.map((id, i) => {
      const s = spot(i);
      const pips = h('div.pips', Array.from({ length: most }, () => h('i')));
      return [id, { ...s, pips, el: h('div.sitter', { style: { left: `calc(50% + ${s.x}rem)`, top: `calc(50% + ${s.y}rem)` } }, h('div.f', face(tv, id)), h('span', tv.player(id).name), pips) }];
    }));
    const letters = h('b.bit');
    const typed = h('div.typed');
    const spark = spikes(8, 24, 'paper');
    const shell = h('div.shell', svg('<svg viewBox="0 0 200 200"><path d="M128 34L142 14Q152 0 170 6" fill="none" stroke="var(--ink)" stroke-width="9" stroke-linecap="round"/><path d="M104 40L142 24L156 56L122 70Z" fill="var(--ink)"/><circle cx="96" cy="112" r="84" fill="var(--ink)"/><path d="M36 96Q42 62 72 48" fill="none" stroke="var(--paper)" stroke-width="9" stroke-linecap="round"/></svg>'), h('div.spark', spark), letters);
    const hand = h('i.hand');
    const bomb = h('div.bomb', hand, shell, typed);
    const el = h('div', h('div.ring', [...seats.values()].map((s) => s.el), bomb));
    let turned = 0;
    let holder = null;
    let bit = d.letters;

    const mark = (text, run) => {
      const i = text.toLowerCase().indexOf(run);
      return i < 0 ? [text] : [text.slice(0, i), h('em', text.slice(i, i + run.length)), text.slice(i + run.length)];
    };
    const write = (text, run = bit) => { typed.replaceChildren(...mark(text, run)); typed.classList.toggle('empty', !text); };
    const show = (text) => { letters.textContent = text; bit = text; letters.style.fontSize = text.length > 3 ? '10rem' : text.length > 2 ? '13rem' : '16rem'; pop(letters, 0, 480); };
    const pips = (lives) => { for (const [id, s] of seats) { [...s.pips.children].forEach((p, i) => p.classList.toggle('on', i < (lives[id] || 0))); s.el.classList.toggle('off', !lives[id]); } };
    const point = (id) => {
      const s = seats.get(id);
      if (!s) return;
      holder = id;
      for (const [k, o] of seats) { o.el.classList.toggle('turn', k === id); if (k !== id) setMood(o.el.querySelector('.av'), 'idle'); }
      turned += ((((s.turn - turned) % 360) + 540) % 360) - 180; // the short way round
      hand.style.transform = `rotate(${turned}deg)`;
      shell.style.transform = `translate(${s.x * 0.05}rem,${s.y * 0.05}rem)`;
      setMood(s.el.querySelector('.av'), 'sad');
    };
    return {
      el, noPeek: true,
      enter(t) {
        pips(d.lives);
        write('');
        pop(shell, t + 200, 900);
        [...seats.values()].forEach((s, i) => pop(s.el, t + 100 + i * 60));
        T.at(t + 500, () => { show(d.letters); point(d.turn); });
      },
      update(s, p) {
        if (p.round) { bomb.classList.remove('gone'); pop(shell, 0, 700); show(s.letters); write(''); tv.sfx.whoosh(); }
        if (p.said) {
          const from = seats.get(p.said.id);
          const tag = h('b.flew', { style: { left: from.el.style.left, top: from.el.style.top } }, mark(p.said.text, p.said.bit), h('small', `+${p.said.pts}`));
          from.el.parentNode.append(tag);
          anim(tag, [{ transform: 'translate(-50%,-50%) scale(.4)' }, { transform: 'translate(-50%,-13rem) scale(1)', offset: 0.25, easing: 'linear' }, { transform: 'translate(-50%,-14rem) scale(1)', offset: 0.8, easing: 'ease-in' }, { transform: 'translate(-50%,-14rem) scale(0)' }], { duration: 1500 }).onfinish = () => tag.remove();
          setMood(from.el.querySelector('.av'), 'happy');
          write('');
          tv.sfx.lock(ids.indexOf(p.said.id));
        }
        if (p.letters && !p.round) show(p.letters);
        if (p.turn && !p.popped) T.at(p.said ? 60 : 0, () => point(s.turn));
        if (p.popped) {
          const x = seats.get(p.popped);
          bomb.classList.add('gone');
          write('');
          bang(bomb, 'pink');
          shake(el);
          tv.sfx.boom();
          setMood(x.el.querySelector('.av'), 'sad');
          anim(x.el.querySelector('.f'), [{ transform: 'none' }, { transform: `translate(${x.x * 0.09}rem,${x.y * 0.12 - 5}rem) rotate(26deg)`, offset: 0.4 }, { transform: 'none' }], { duration: 760, easing: 'ease-out' });
          T.at(700, () => { pips(s.lives); if (!s.lives[p.popped]) tv.sfx.bad(); });
        }
      },
      fx(m) {
        if (m.k === 'heat') { shell.style.setProperty('--heat', `${0.5 - 0.42 * m.f}s`); shell.classList.toggle('hot', m.f > 0.25); }
        if (m.k === 'typing' && m.id === holder) write(m.text);
        if (m.k === 'wrong') { write(m.text); anim(typed, [{ transform: 'translateX(-1.6rem)' }, { transform: 'translateX(1.6rem)' }, { transform: 'translateX(-1rem)' }, { transform: 'none' }], 260); tv.sfx.nope(); }
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Dig Deep: a slice through the ground
  dig(tv, d) {
    const T = later();
    const TOP = 34; // rem from the top of the screen to the grass
    const ROOM = 62; // rem of ground for the deepest hole
    const BANDS = [[0, 'gold'], [450, 'pink'], [1100, 'green'], [2000, 'ink']];
    const deepest = (k) => Math.max(520, ...d.rows.map((r) => r[k]));
    const before = ROOM / deepest('was');
    const after = ROOM / deepest('now');
    const bands = BANDS.map(([m, c]) => ({ m, el: h(`div.band.on-${c}`, h('span', `${num(m)} m`)) }));
    const holes = new Map(d.rows.map((r, i) => {
      const f = h('div.f', face(tv, r.id));
      const digger = h('div.digger', f);
      const shaft = h('div.shaft');
      const tag = h('div.found', { style: { 'font-size': fit(r.text || '', [[9, '3.2rem'], [14, '2.6rem'], [99, '2.1rem']]) } }, r.text ? [h('b', r.text), h('span', `${r.shared ? 'Shared, ' : ''}${num(r.dug)} m`)] : h('span', 'No answer'));
      return [r.id, { r, f, digger, shaft, tag, el: h('div.hole', { style: { '--x': (i + 0.5) / d.rows.length } }, h('span.n', tv.player(r.id).name), shaft, digger, tag) }];
    }));
    const title = h('h1.q', d.title);
    const tip = h('p.tip', `You could have had: ${d.tip}`);
    const el = h('div', h('div.head', title, tip), h('div.ground', bands.map((b) => b.el), h('div.grass')), h('div.holes', [...holes.values()].map((x) => x.el)));
    const y = (m, k) => `translateY(${(m * k).toFixed(2)}rem)`;
    const move = (node, a, b, ms, delay = 0) => anim(node, [{ transform: a }, { transform: b }], { duration: ms, delay, easing: 'cubic-bezier(.45,0,.25,1)' });
    return {
      el,
      enter(t) {
        rise(title, t);
        tip.style.visibility = 'hidden';
        // The view pulls back first if tonight's holes have outgrown the screen.
        bands.forEach((b) => move(b.el, y(b.m, before), y(b.m, after), 700, t + 200));
        for (const x of holes.values()) {
          move(x.digger, y(x.r.was, before), y(x.r.was, after), 700, t + 200);
          move(x.shaft, `scaleY(${(x.r.was * before) / ROOM})`, `scaleY(${(x.r.was * after) / ROOM})`, 700, t + 200);
          x.tag.style.visibility = 'hidden';
        }
        const diggers = d.order.map((id) => holes.get(id)).filter((x) => x.r.dug);
        diggers.forEach((x, i) => T.at(t + 1200 + i * 800, () => {
          const ms = 420 + 380 * (x.r.dug / Math.max(...d.rows.map((r) => r.dug)));
          move(x.digger, y(x.r.was, after), y(x.r.now, after), ms);
          move(x.shaft, `scaleY(${(x.r.was * after) / ROOM})`, `scaleY(${(x.r.now * after) / ROOM})`, ms);
          anim(x.f, [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: ms, easing: 'linear' });
          tv.sfx.dig();
          T.at(ms, () => {
            setMood(x.f.querySelector('.av'), i === diggers.length - 1 ? 'happy' : 'idle');
            x.tag.style.visibility = 'visible';
            x.tag.classList.toggle('up', x.r.now * after > ROOM - 12);
            x.tag.style.top = `${TOP + x.r.now * after}rem`;
            pop(x.tag, 0, 500);
            i === diggers.length - 1 ? tv.sfx.good() : tv.sfx.thud();
          });
        }));
        T.at(t + 1700 + diggers.length * 800, () => {
          for (const x of holes.values()) if (!x.r.dug) { x.tag.style.visibility = 'visible'; x.tag.style.top = `${TOP + x.r.was * after}rem`; pop(x.tag, 0, 400); setMood(x.f.querySelector('.av'), 'sad'); }
          tip.style.visibility = 'visible';
          rise(tip, 0, '2rem');
        });
      },
      destroy: T.clear,
    };
  },
};
