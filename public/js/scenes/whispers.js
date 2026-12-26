import { h, svg, anim, pop, rise, drop, num, fit, SPRING, SLAM } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, mini, later, picture } from './kit.js';

const points = (n) => h('b.pts', `+${num(n)}`);
const BIRD = '<svg viewBox="0 0 60 60"><path d="M6 26Q8 8 26 8Q40 8 44 22Q48 34 58 40Q46 50 28 48Q6 46 6 26Z" fill="var(--gold)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/><path d="M7 20L-3 24L8 28Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/><circle cx="18" cy="21" r="3.500" fill="var(--ink)"/><path d="M24 30Q34 26 42 34Q34 42 26 38Z" fill="var(--ink)"/><path d="M24 48V57M32 48V57" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/></svg>';
export const HAT = '<svg class="hat" viewBox="0 0 120 64"><path d="M30 42Q26 6 44 8Q60 16 76 8Q94 6 90 42Z" fill="var(--ink)" stroke="var(--paper)" stroke-width="5" stroke-linejoin="round"/><path d="M29 32H91V42H29Z" fill="var(--pink)"/><path d="M5 46Q60 32 115 46Q112 60 60 57Q8 60 5 46Z" fill="var(--ink)" stroke="var(--paper)" stroke-width="5" stroke-linejoin="round"/></svg>';

export default {
  // ------------------------------------------------------------------ Crossed Wires: a message goes down the line
  chain(tv, d) {
    const T = later();
    const strip = h('div.strip');
    const line = h('h1.line');
    const birds = [18, 31, 154].map((x, i) => h('div.bird', { style: { left: `${x}rem`, '--i': i, scale: i === 1 ? '-1 1' : '' } }, svg(BIRD)));
    const wire = h('div.wire', h('i'), birds);
    const el = h('div', wire, strip, line);
    const WIDE = { text: 46, ink: 56 };
    const CLOSE = 1.24;
    const GAP = 6;
    const calls = [];
    let x = 0; // where the next card hangs, in rem from the start of the strip
    let at = null;

    const hang = (part, i) => {
      const name = tv.player(part.by).name;
      const art = part.ink && picture(part.ink);
      const text = part.lost ? (i % 2 ? 'The pen ran dry' : 'Nothing came through') : part.text;
      const w = art ? WIDE.ink : WIDE.text;
      const said = part.house ? 'The house wrote' : i === 0 ? `${name} wrote` : i % 2 ? `${name} drew` : `${name} saw`;
      const card = h(`div.note${part.lost ? '.lost' : ''}${art ? '.inked' : ''}`, art ? art.el : h('p.say', { style: { 'font-size': fit(text, [[12, '7.4rem'], [24, '6rem'], [40, '5rem'], [99, '4.4rem']]) } }, text));
      const by = h('div.by', !part.house && h('div.f', face(tv, part.by, part.lost ? 'sad' : 'idle')), h('span', said));
      const call = { el: h('div.call', { style: { left: `${x}rem`, width: `${w}rem` } }, h('i.peg'), card, by), card, by, mid: x + w / 2, art, part };
      x += w + GAP;
      calls.push(call);
      strip.append(call.el);
      return call;
    };
    const look = (mid, k, ms) => {
      const to = `translateX(${-mid * k}rem) scale(${k})`;
      anim(strip, [{ transform: at || to }, { transform: to }], { duration: ms, easing: 'cubic-bezier(.5,0,.15,1)' });
      at = to;
    };
    const swing = (c, delay = 0) => anim(c.el, [{ rotate: '-13deg' }, { rotate: '8deg' }, { rotate: '-4deg' }, { rotate: '1.5deg' }, { rotate: '0deg' }], { duration: 1500, delay, easing: 'ease-in-out', fill: 'backwards' });
    const whole = (ms = 800) => { const w = x - GAP; el.classList.add('whole'); look(w / 2, Math.min(1, 176 / w), ms); };
    const say = (t) => { line.textContent = t; if (t) rise(line, 0, '4rem'); };

    return {
      el,
      enter(t) {
        d.parts.forEach(hang);
        const c = calls.at(-1);
        if (d.ended) whole(1); else look(c.mid, CLOSE, 1);
        say(d.line || '');
        anim(wire, [{ transform: 'translateY(-30rem)' }, { transform: 'none' }], { duration: 500, delay: t, fill: 'backwards' });
        if (d.ended) { calls.forEach((k) => k.art?.ink.set(k.part.ink)); return; }
        anim(c.el, [{ transform: 'translateX(130rem)' }, { transform: 'none' }], { duration: 700, delay: t, easing: SLAM, fill: 'backwards' });
        swing(c, t + 350);
        T.at(t, tv.sfx.whoosh);
      },
      update(s, p) {
        if (p.parts && s.parts.length > calls.length) {
          for (const part of s.parts.slice(calls.length)) {
            const i = calls.length;
            const c = hang(part, i);
            look(c.mid, CLOSE, 700);
            anim(c.el, [{ transform: 'translateX(70rem)' }, { transform: 'none' }], { duration: 700, easing: SLAM, fill: 'backwards' });
            swing(c, 260);
            tv.sfx.whoosh();
            T.at(500, () => { c.art?.play(); if (part.lost) tv.sfx.bad(); else tv.sfx.pop(i); });
          }
        }
        if ('line' in p) say(p.line || '');
        if (p.ended && calls.length) {
          whole();
          const ends = [calls[0], calls.findLast((c) => c.part.text)];
          T.at(700, () => {
            ends.forEach((c) => { c.card.classList.add(s.ok ? 'match' : 'miss'); anim(c.card, [{ transform: 'none' }, { transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 600, easing: SPRING }); });
            s.ok ? tv.sfx.win() : tv.sfx.bad();
            if (!s.ok) birds.forEach((b, i) => anim(b, [{ transform: 'none' }, { transform: `translate(${i % 2 ? 40 : -50}rem, -40rem) rotate(${i % 2 ? 30 : -30}deg)` }], { duration: 900, delay: i * 90, easing: 'cubic-bezier(.5,0,.9,.5)' }));
          });
        }
        if (p.votes) {
          Object.entries(p.votes).forEach(([i, ids]) => {
            const row = h('div.crowd', ids.map((id) => mini(tv, id, 'happy')));
            calls[i].el.append(row);
            [...row.children].forEach((m, k) => { drop(m, 150 + k * 110, 40); T.at(300 + k * 110, () => tv.sfx.pop(k)); });
            calls[i].card.classList.add('liked');
            setMood(calls[i].by.querySelector('.av'), 'happy');
          });
          for (const c of calls) { const n = s.pts?.[c.part.by]; if (n && !c.part.house) { const b = points(n); c.card.append(b); pop(b, 900); } }
          T.at(900, tv.sfx.good);
        }
      },
      destroy: T.clear,
    };
  },

  // ------------------------------------------------------------------ Blown Cover
  spy(tv, d) {
    const T = later();
    const ask = h('div.asking');
    const line = h('h1.line');
    const count = h('p.count');
    const tiles = new Map(d.places.map((name) => [name, h('div', h('span', { style: { 'font-size': fit(name, [[16, '4.4rem'], [20, '3.8rem'], [99, '3.4rem']]) } }, name))]));
    const board = h('div.places', [...tiles.values()]);
    const people = new Map(tv.players.map((p) => [p.id, h('div.agent', h('div.pile'), h('div.f', face(tv, p.id)), h('span', p.name))]));
    const row = h('div.agents', { style: { '--n': people.size, '--k': people.size > 6 ? 1.02 : 1.35 } }, [...people.values()]);
    const el = h('div', h('div.top', ask, line), board, count, row);
    let asker = null;

    const turn = (s) => {
      for (const [id, p] of people) p.classList.toggle('turn', id === s.asker);
      if (!s.asker) { ask.replaceChildren(); return; }
      const p = tv.player(s.asker);
      const bubble = h('div.say', h('p', `${p.name}, ask anybody a question`), h('h2', `“${s.tip}”`));
      const f = h('div.f', face(tv, s.asker, 'happy'));
      ask.replaceChildren(f, bubble);
      if (asker !== s.asker) { drop(f, 0, 40); T.at(200, () => tv.sfx.pop(people.size)); }
      anim(bubble, [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 560, delay: 160, easing: SPRING, fill: 'backwards' });
      asker = s.asker;
    };
    const ready = (s) => {
      const on = s.ready || [];
      for (const [id, p] of people) {
        const had = p.querySelector('.vote');
        if (on.includes(id) && !had) { const v = h('b.vote', 'Vote'); p.append(v); pop(v); tv.sfx.lock(on.length); } else if (!on.includes(id)) had?.remove();
      }
      count.textContent = s.need ? (on.length ? `${on.length} of ${s.need} want to vote` : 'Think you know the spy? Tap “Ready to vote”') : '';
    };
    const say = (t) => { line.textContent = t || ''; line.style.fontSize = fit(t || '', [[24, '10rem'], [40, '8rem'], [99, '6.4rem']]); if (t) { ask.replaceChildren(); rise(line, 0, '4rem'); } };
    const unmask = (id, how) => {
      const p = people.get(id);
      if (!p || p.querySelector('.hat')) return;
      const hat = svg(HAT);
      const f = p.querySelector('.f');
      f.append(hat);
      p.classList.add('spy');
      anim(hat, [{ transform: 'translateY(-70rem) rotate(-50deg)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'none', offset: 0.6 }, { transform: 'translateY(-2.4rem) rotate(5deg)', offset: 0.8 }, { transform: 'none' }], { duration: 760, easing: 'linear' });
      T.at(460, () => { tv.sfx.thud(); setMood(f.querySelector('.av'), how); });
    };
    const trial = (on) => el.classList.toggle('trial', on);

    return {
      el,
      enter(t) {
        turn(d);
        ready(d);
        if (d.line) say(d.line);
        [...tiles.values()].forEach((x, i) => anim(x, [{ transform: 'rotateX(90deg)' }, { transform: 'none' }], { duration: 420, delay: t + 200 + i * 45, fill: 'backwards' }));
        [...people.values()].forEach((x, i) => anim(x, [{ transform: 'translateY(40rem)' }, { transform: 'none' }], { duration: 600, delay: t + 300 + i * 50, easing: SPRING, fill: 'backwards' }));
      },
      update(s, p) {
        if (s.asker && (p.asker || p.tip)) turn(s);
        if ('ready' in p || 'need' in p) ready(s);
        if ('asker' in p && !s.asker) turn(s);
        if ('line' in p) say(s.line);
        if (p.votes && !s.open) {
          trial(true);
          const all = Object.entries(p.votes).flatMap(([at, ids]) => ids.map((id, i) => ({ at, id, i }))).sort((a, b) => a.i - b.i);
          all.forEach(({ at, id }, k) => T.at(500 + k * 170, () => { const m = mini(tv, id); people.get(at)?.querySelector('.pile').append(m); drop(m, 0, 60, 460); tv.sfx.pop(k); }));
        }
        if (s.open && 'open' in p) trial(false);
        if (p.spy) { if (!s.votes) trial(true); T.at(s.votes ? 200 : 700, () => unmask(p.spy, s.caught ? 'sad' : 'happy')); }
        if (p.guess && !p.place) T.at(1500, () => { trial(false); mark(p.guess, 'named'); });
        if (p.place) {
          trial(false);
          el.querySelectorAll('.pile').forEach((x) => x.replaceChildren());
          for (const [name, x] of tiles) { x.classList.remove('named'); x.classList.toggle('dim', name !== p.place && name !== s.guess); }
          if (s.guess && s.guess !== p.place) mark(s.guess, 'wrong');
          T.at(500, () => { mark(p.place, 'lit'); s.caught ? tv.sfx.win() : tv.sfx.good(); });
          for (const [id, n] of Object.entries(p.pts || s.pts || {})) { const b = points(n); people.get(id)?.append(b); pop(b, 900); setMood(people.get(id)?.querySelector('.av'), 'happy'); }
        }
      },
      destroy: T.clear,
    };

    function mark(name, cls) {
      const x = tiles.get(name);
      if (!x) return;
      x.classList.add(cls);
      anim(x, [{ transform: 'none' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 560, easing: SPRING });
      if (cls === 'named') tv.sfx.thud();
    }
  },
};
