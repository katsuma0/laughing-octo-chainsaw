import { h, svg, anim, pop, rise, drop, roll, num, gapped, fit, SPRING, SLAM } from './dom.js';
import { avatar, setMood } from './avatars.js';
import { poster } from './posters.js';
import { Ink } from './ink.js';

// Each scene is a function (tv, data) returning { el, enter, update, ... }.
const face = (tv, id, mood) => avatar(tv.player(id).avatar, mood);
const who = (tv, id, mood) => h('div.who', h('div.f', face(tv, id, mood)), h('span', tv.player(id).name));
const mini = (tv, id, mood) => h('div.mini', { title: tv.player(id).name }, face(tv, id, mood));
const later = () => { const t = []; return { at: (ms, fn) => t.push(setTimeout(fn, ms)), clear: () => t.forEach(clearTimeout) }; };

function picture(strokes, replay = true) {
  const canvas = h('canvas');
  const el = h('div.art', canvas);
  const ink = new Ink(canvas);
  ink.size(900);
  return { el, ink, play() { if (strokes) replay ? ink.replay(strokes) : ink.set(strokes); } };
}

function confetti(root, n = 70) {
  const box = h('div.confetti');
  for (let i = 0; i < n; i++) {
    const c = ['pink', 'gold', 'paper', 'green'][i % 4];
    const bit = h('i', { style: { background: `var(--${c})`, left: `${Math.random() * 100}%`, 'border-radius': i % 3 ? '0' : '50%', width: `${1.2 + Math.random() * 1.6}rem`, height: `${1.2 + Math.random() * 2.4}rem` } });
    box.append(bit);
    const sway = (Math.random() - 0.5) * 30;
    anim(bit, [
      { transform: 'translate(0,-12rem) rotate(0)' },
      { transform: `translate(${sway}rem,130rem) rotate(${(Math.random() - 0.5) * 1400}deg)` },
    ], { duration: 2600 + Math.random() * 2600, delay: Math.random() * 1600, easing: 'cubic-bezier(.2,.4,.6,1)', iterations: 2 });
  }
  root.append(box);
}

const chars = (text, cls = '') => h(`h1.chars${cls}`, { 'aria-label': text }, ...text.split(' ').map((w) => h('span.w', ...[...w].map((c) => h('span', c)))).flatMap((w, i) => (i ? [' ', w] : [w])));
const popChars = (el, delay = 0, step = 28) => el.querySelectorAll('.w > span').forEach((c, i) => anim(c, [{ transform: 'translateY(.5em) scale(0)' }, { transform: 'none' }], { duration: 620, delay: delay + i * step, easing: SPRING }));

export const SCENES = {
  // ------------------------------------------------------------------ lobby
  lobby(tv) {
    const qr = h('div.qr');
    const url = h('b.url');
    const code = h('div.code');
    const swap = h('button.swap', { onclick: () => tv.send({ t: 'addr' }) }, 'Phones can’t connect? Try another address');
    const status = h('div.status');
    const seats = h('div.seats');
    const word = h('h1.word', ...[...'RUMPUS'].map((c, i) => h('span', { style: { '--i': i } }, c)));
    const el = h('div',
      h('div.top', h('div.scan', qr, h('p', 'Scan to join')),
        h('div.how', word, h('div.steps', h('p', 'or open ', url), h('p', 'and type the code')), code, swap)),
      seats, h('div.floor', status));
    const spots = new Map();

    function address() {
      const a = tv.address;
      if (!a) return;
      el.classList.toggle('lost', Boolean(a.none));
      swap.hidden = !a.many;
      if (a.none) { qr.replaceChildren(h('p', 'Connect this laptop to your Wi-Fi and the code will appear here')); return; }
      url.textContent = a.short;
      const n = a.qr.size;
      let d = '';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (a.qr.bits[y * n + x] === '1') d += `M${x} ${y}h1v1h-1z`;
      qr.replaceChildren(svg(`<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="QR code to join"><path d="${d}" fill="#2A1133"/></svg>`));
      pop(qr, 100);
    }
    function room() {
      const { players, code: c, max, min } = tv.room;
      if (c && code.dataset.c !== c) {
        code.dataset.c = c;
        code.replaceChildren(...[...c].map((l) => h('span', l)));
        [...code.children].forEach((s, i) => pop(s, 250 + i * 90));
      }
      for (const [id, s] of spots) if (!players.some((p) => p.id === id)) { spots.delete(id); anim(s, [{ transform: 'none' }, { transform: 'translateY(120%)' }], 300).onfinish = () => { s.remove(); room(); }; }
      players.forEach((p) => {
        let s = spots.get(p.id);
        if (!s) {
          s = h('button.seat', { title: `Remove ${p.name}`, onclick: () => ask(s, p) }, h('div.f'), h('span'), h('small'));
          spots.set(p.id, s);
          seats.insertBefore(s, seats.querySelector('.empty'));
          drop(s, 0, 95, 820);
          tv.sfx.join(spots.size - 1);
        }
        const f = s.querySelector('.f');
        if (f.dataset.a !== String(p.avatar)) { f.dataset.a = p.avatar; f.replaceChildren(avatar(p.avatar)); pop(f.firstChild); }
        s.querySelector('span').textContent = p.name;
        s.classList.toggle('off', !p.on);
        s.dataset.crowns = p.crowns ? '★'.repeat(Math.min(5, p.crowns)) : '';
      });
      const empties = seats.querySelectorAll('.empty');
      const want = Math.max(0, (max || 8) - spots.size);
      for (let i = empties.length; i < want; i++) seats.append(h('div.empty', h('i')));
      for (let i = want; i < empties.length; i++) empties[i].remove();
      const on = players.filter((p) => p.on).length;
      const vip = players.find((p) => p.vip);
      status.textContent = on < (min || 2) ? (on ? 'One more player and you can start' : 'Up to 8 players. Grab your phone.') : `${vip?.name}, pick a game on your phone`;
      pings();
    }
    function pings() {
      for (const [id, s] of spots) { const v = tv.pings[id]; s.querySelector('small').textContent = s.classList.contains('off') ? 'away' : v >= 0 && v !== null ? `${v} ms` : ''; }
    }
    function ask(s, p) {
      if (s.classList.contains('sure')) { tv.send({ t: 'kick', id: p.id }); return; }
      s.classList.add('sure');
      setTimeout(() => s.classList.remove('sure'), 2500);
    }
    return {
      el, address, room, pings,
      enter() { address(); room(); },
      fx(m) {
        if (m.k !== 'wave') return;
        const s = spots.get(m.id);
        if (!s) return;
        const av = s.querySelector('.av');
        setMood(av, 'happy');
        setTimeout(() => setMood(av, 'idle'), 900);
        anim(s.querySelector('.f'), [{ transform: 'none' }, { transform: 'translateY(-7rem) rotate(-8deg)', offset: 0.35 }, { transform: 'none' }], { duration: 520, easing: 'ease-in-out' });
        tv.sfx.pop(spots.size);
      },
      key(k) { if (k !== 'Enter') return false; tv.send({ t: 'cmd', c: 'menu' }); return true; },
    };
  },

  // ------------------------------------------------------------------ choosing a game
  menu(tv, d) {
    const tiles = tv.games.map((g, i) => h(`button.tile.on-${g.bg}`, { onclick: () => (i === pick ? start() : choose(i)) }, poster(g.id), h('span', g.name)));
    const side = h('div.side');
    const el = h('div', h('div.grid', tiles), side);
    let pick = d.pick;
    const start = () => tv.send({ t: 'cmd', c: 'start' });
    const choose = (i) => tv.send({ t: 'cmd', c: 'pick', i });
    function show(i, quiet) {
      pick = i;
      const g = tv.games[i];
      const on = tv.players.filter((p) => p.on).length;
      tiles.forEach((t, j) => t.classList.toggle('on', j === i));
      side.replaceChildren(
        h('h1', g.name), h('p', g.tagline),
        h('div.meta', h('span', `${g.min}–8 players`), h('span', `${g.mins} min`)),
        on < g.min ? h('p.need', `Needs ${g.min - on} more ${g.min - on === 1 ? 'player' : 'players'}`) : h('button.cta', { onclick: start }, 'Play'),
      );
      if (!quiet) { tv.sfx.pop(i); [...side.children].forEach((c, k) => rise(c, k * 40, '3rem')); }
    }
    return {
      el,
      enter(delay) { show(pick, true); tiles.forEach((t, i) => pop(t, delay + i * 45)); [...side.children].forEach((c, k) => rise(c, delay + 200 + k * 60)); },
      update(s, p) { if ('pick' in p) show(p.pick); },
      room() { show(pick, true); },
      key(k) {
        const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[k];
        if (move) { const n = pick + move; if (tv.games[n]) choose(n); return true; }
        if (k === 'Enter') { start(); return true; }
        if (k === 'Escape' || k === 'Backspace') { tv.send({ t: 'cmd', c: 'lobby' }); return true; }
        return false;
      },
    };
  },

  intro(tv, d) {
    const art = h('div.pic', poster(d.game));
    const title = chars(d.name);
    const steps = d.how.map((s, i) => h('li', h('b', `${i + 1}`), h('span', s)));
    return {
      el: h('div', art, h('div.txt', title, h('ol', steps))),
      enter(t) { pop(art, t, 900); popChars(title, t + 150, 45); tv.sfx.good(); steps.forEach((s, i) => { anim(s, [{ transform: 'translateX(30rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: t + 1100 + i * 1500 }); setTimeout(() => tv.sfx.pop(i), t + 1100 + i * 1500); }); },
    };
  },

  card(tv, d) {
    const title = chars(d.title || '');
    title.style.fontSize = fit('x'.repeat(Math.max(...(d.title || '').split(' ').map((w) => w.length))), [[10, '17rem'], [99, '14rem']]);
    const sub = d.sub && h('p', d.sub);
    const f = d.face && h('div.f', face(tv, d.face, 'happy'));
    return { el: h('div', f, title, sub), noPeek: true, enter(t) { if (f) pop(f, t); popChars(title, t + 80); if (sub) rise(sub, t + 420, '3rem'); tv.sfx.thud(); } };
  },

  // ------------------------------------------------------------------ everyone's typing
  write(tv, d) {
    const art = d.art && picture(d.art);
    const text = h('h1', { style: { 'font-size': d.big ? fit(d.text, [[24, '12rem'], [48, '9.6rem'], [80, '8rem'], [999, '6.6rem']]) : '7rem' } }, gapped(d.text));
    const kick = h('p.kick', d.title);
    return { el: h(`div${art ? '.has-art' : ''}`, art?.el, h('div.txt', kick, text)), enter(t) { rise(kick, t); rise(text, t + 90, '8rem'); if (art) { pop(art.el, t); art.play(); } } };
  },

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
    const art = d.art && picture(d.art, false);
    const long = Math.max(...d.options.map((o) => o.text.length));
    const n = d.options.length;
    const cols = art ? (n > 4 ? 2 : 1) : n > 6 || (n > 4 && long <= 34) ? 3 : 2;
    const rows = Math.ceil(n / cols);
    const spare = rows * cols - n; // centre a short last row
    const size = fit('x'.repeat(long), art ? [[16, n > 6 ? '4rem' : '5rem'], [999, '3.4rem']] : [[16, '5.4rem'], [34, n > 6 ? '3.8rem' : '4.4rem'], [999, n > 6 ? '3.1rem' : '3.6rem']]);
    const cards = new Map(d.options.map((o, i) => [o.id, h('div.opt', { style: { 'grid-column': i === n - (cols - spare) && spare ? `${spare + 1} / span 2` : 'span 2' } }, h('div.crowd'), h('div.say', { style: { 'font-size': size } }, o.text), h('div.by'))]));
    const kick = h('p.kick', d.kicker);
    const q = !art && h('h1.q', { style: { 'font-size': fit(d.text || '', [[50, '6.2rem'], [90, '5rem'], [999, '4.4rem']]) } }, gapped(d.text || ''));
    const seen = {};
    return {
      el: h(`div${art ? '.has-art' : ''}`, art?.el, h('div.txt', kick, q, h('div.wall', { style: { '--cols': cols, '--rows': rows } }, [...cards.values()]))),
      enter(t) { rise(kick, t); if (q) rise(q, t + 60); art?.play(); [...cards.values()].forEach((c, i) => { pop(c, t + 300 + i * 130); setTimeout(() => tv.sfx.pop(i), t + 300 + i * 130); }); },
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

  // ------------------------------------------------------------------ Wet Paint
  easel(tv, d) {
    const pic = picture(null);
    const hint = h('div.hint');
    const feed = h('div.feed');
    const letters = (s) => hint.replaceChildren(...s.split(' ').map((w) => h('span.w', ...[...w].map((c) => h('i', { class: c === '_' ? '' : 'set' }, c === '_' ? '\u00a0' : c)))));
    const head = h('div.head', h('div.f', face(tv, d.artist, 'happy')), h('p', `${tv.player(d.artist).name} is drawing`));
    letters(d.hint);
    return {
      el: h('div', pic.el, h('div.txt', head, hint, feed)),
      enter(t) { pop(pic.el, t); rise(head, t + 100); rise(hint, t + 200); },
      ink(m) { pic.ink.stream(m); },
      fx(m) {
        if (m.k !== 'guess') return;
        const el = h(`div.guess${m.ok ? '.ok' : ''}`, h('div.f', face(tv, m.id, m.ok ? 'happy' : 'idle')), h('span', m.ok ? `${tv.player(m.id).name} got it` : m.text));
        feed.prepend(el);
        anim(el, [{ transform: 'translateX(60rem)' }, { transform: 'none' }], { duration: 420, easing: SLAM });
        while (feed.children.length > 5) feed.lastChild.remove();
        m.ok ? tv.sfx.good() : tv.sfx.pop(2);
      },
      update(s, p) {
        if (p.hint) { letters(p.hint); tv.sfx.pop(5); }
        if (!p.answer) return;
        const rows = s.winners.map((w) => h('div.row', who(tv, w.id, 'happy'), h('b', `+${num(w.pts)}`)));
        if (s.tip) rows.push(h('div.row', who(tv, s.artist, 'happy'), h('b', `+${num(s.tip)}`)));
        const word = chars(s.answer);
        const box = pic.el.nextSibling;
        box.replaceChildren(h('p.kick', s.winners.length ? 'It was' : 'Nobody got it. It was'), word, h('div.rows', rows));
        popChars(word, 100, 40);
        rows.forEach((r, i) => rise(r, 500 + i * 110, '3rem'));
        s.winners.length ? tv.sfx.win() : tv.sfx.bad();
      },
    };
  },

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

  // ------------------------------------------------------------------ Butterfingers
  signal(tv, d) {
    const big = h('div.lamp', h('span', 'Wait'));
    return { el: h('div', big), enter: (t) => pop(big, t), update(s, p) { if (!p.go) return; big.classList.add('go'); big.firstChild.textContent = 'NOW'; anim(big, [{ transform: 'scale(.8)' }, { transform: 'scale(1.15)' }], { duration: 500, easing: SPRING }); tv.sfx.go(); } };
  },

  stopwatch(tv, d) {
    const n = h('h1', '0.0');
    const dial = h('div.dial', h('i.hand'), n);
    const t0 = performance.now();
    let raf;
    const tick = () => { const s = (performance.now() - t0) / 1000; n.textContent = s < 2 ? s.toFixed(1) : '?'; dial.classList.toggle('blind', s >= 2); if (s < 2.1) raf = requestAnimationFrame(tick); };
    return { el: h('div', h('p.kick', `Stop at ${d.target / 1000} seconds`), dial), enter(t) { pop(dial, t); tick(); }, destroy: () => cancelAnimationFrame(raf) };
  },

  race(tv, d) {
    const ids = d.who?.length ? d.who : tv.players.map((p) => p.id);
    const lanes = new Map(ids.map((id) => { const run = h('div.run', h('div.f', face(tv, id))); return [id, { run, el: h('div.lane', h('span', tv.player(id).name), h('div.track', run)) }]; }));
    return {
      noPeek: true,
      el: h('div', h('h1.q', d.title), h('div.lanes', { style: { '--n': ids.length } }, [...lanes.values()].map((l) => l.el), h('i.finish'))),
      enter(t) { [...lanes.values()].forEach((l, i) => anim(l.el, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], { duration: 500, delay: t + i * 60 })); tv.sfx.go(); },
      fx(m) {
        const l = m.k === 'run' && lanes.get(m.id);
        if (!l) return;
        l.run.style.transform = `translateX(${m.f * 100}%)`;
        if (m.f >= 1 && !l.end) { l.end = true; setMood(l.run.querySelector('.av'), 'happy'); l.el.classList.add('done'); tv.sfx.join(3); }
      },
    };
  },

  melt(tv, d) {
    const T = later();
    const spots = new Map((d.who || []).map((id) => [id, h('div.rider.off', h('div.f', face(tv, id)), h('span', tv.player(id).name))]));
    const line = h('h1.q', 'Thumbs down now');
    const butter = h('div.butter', h('i'), h('i'), h('i'));
    return {
      noPeek: true,
      el: h('div', line, h('div.board', h('div.riders', [...spots.values()]), butter, h('div.plate'))),
      enter(t) { pop(butter, t); T.at(d.ready, () => { line.textContent = 'Let go before it melts'; rise(line, 0, '3rem'); butter.classList.add('hot'); tv.sfx.go(); }); },
      fx(m) {
        const s = m.k === 'melt' && spots.get(m.id);
        if (!s) return;
        s.classList.toggle('off', m.state === 'off');
        if (m.state === 'on') { drop(s.querySelector('.f'), 0, 22, 420); tv.sfx.pop(3); }
        if (m.state === 'safe') { s.classList.add('safe'); setMood(s.querySelector('.av'), 'happy'); s.querySelector('span').textContent = `${(m.t / 1000).toFixed(1)}s`; anim(s.querySelector('.f'), [{ transform: 'none' }, { transform: 'translateY(-16rem)', offset: 0.4 }, { transform: 'translateY(-9rem)' }], { duration: 600 }); tv.sfx.lock(4); }
      },
      update(s, p) {
        if (!p.melted) return;
        line.textContent = 'Splat';
        butter.classList.add('gone');
        tv.sfx.bad();
        for (const r of spots.values()) {
          if (r.classList.contains('safe')) continue;
          anim(r, [{ transform: 'none' }, { transform: 'translateY(21.6rem)' }], { duration: 460, easing: 'cubic-bezier(.5,0,1,.6)' });
          if (r.classList.contains('off')) continue;
          setMood(r.querySelector('.av'), 'sad');
          anim(r.querySelector('.f'), [{ transform: 'none' }, { transform: 'rotate(76deg)' }], { duration: 460, easing: 'cubic-bezier(.5,0,1,.6)' });
        }
      },
      destroy: T.clear,
    };
  },

  results(tv, d) {
    const title = chars(d.title);
    const rows = d.rows.map((r, i) => h(`div.row${i === 0 && r.pts ? '.first' : ''}`, who(tv, r.id, r.pts ? (i ? 'idle' : 'happy') : 'sad'), h('span.val', r.label), h('b', r.pts ? `+${num(r.pts)}` : '0')));
    return { el: h('div', title, h('div.rows', { style: { '--cols': rows.length > 4 ? 2 : 1, '--rows': rows.length > 4 ? Math.ceil(rows.length / 2) : rows.length } }, rows)), enter(t) { popChars(title, t); rows.forEach((r, i) => anim(r, [{ transform: 'translateX(-130rem)' }, { transform: 'none' }], { duration: 560, delay: t + 200 + i * 80 })); tv.sfx.good(); } };
  },

  // ------------------------------------------------------------------ scores
  scores(tv, d) { return columns(tv, d, false); },
  podium(tv, d) { return columns(tv, d, true); },
};

function columns(tv, d, final) {
  const T = later();
  const top = Math.max(1, ...d.rows.map((r) => r.score));
  // Keep people in seat order so the climb is what tells the story.
  const rows = tv.players.map((p) => d.rows.find((r) => r.id === p.id)).filter(Boolean);
  const cols = rows.map((r) => {
    const pct = 13 + 87 * (r.score / top);
    const was = final ? 0 : 13 + 87 * (Math.min(r.was, r.score) / top);
    const score = h('b', num(final ? 0 : r.was));
    const riser = h('div.riser', h('div.f', face(tv, r.id)), h('span', tv.player(r.id).name));
    const post = h('div.post', score);
    return { r, pct, was, score, riser, post, el: h('div.col', riser, post) };
  });
  const title = chars(final ? d.name || 'Final scores' : 'Scores');
  const el = h('div', title, h('div.cols', { style: { '--n': rows.length } }, cols.map((c) => c.el)));
  const climb = (c, from, to, ms, delay) => {
    // Post and rider move with transforms only, so the climb stays on the compositor.
    c.post.style.height = '100%';
    anim(c.post, [{ transform: `translateY(${100 - from}%)` }, { transform: `translateY(${100 - to}%)` }], { duration: ms, delay, easing: 'cubic-bezier(.3,0,.1,1)' });
    anim(c.riser, [{ transform: `translateY(${((100 - from) / 100) * 58}rem)` }, { transform: `translateY(${((100 - to) / 100) * 58}rem)` }], { duration: ms, delay, easing: 'cubic-bezier(.3,0,.1,1)' });
  };
  return {
    el,
    enter(t) {
      popChars(title, t);
      if (final) tv.sfx.drum();
      cols.forEach((c, i) => {
        const ms = final ? 2400 : 1300;
        const delay = t + 500 + (final ? 0 : i * 60);
        climb(c, c.was, c.pct, ms, delay);
        T.at(delay, () => roll(c.score, final ? 0 : c.r.was, c.r.score, ms));
      });
      T.at(t + (final ? 3000 : 1900), () => {
        for (const c of cols) {
          const first = c.r.place === 1 && c.r.score > 0;
          setMood(c.riser.querySelector('.av'), first ? 'happy' : final && c.r.place === rows.length && rows.length > 2 ? 'sad' : 'idle');
          c.el.classList.toggle('first', first);
          if (first && final) { c.el.classList.add('crowned'); const k = svg('<svg class="crown" viewBox="0 0 100 60"><path d="M8 54L2 12L28 30L50 4L72 30L98 12L92 54Z" fill="#FFF6E9" stroke="#2A1133" stroke-width="6" stroke-linejoin="round"/></svg>'); c.riser.querySelector('.f').append(k); anim(k, [{ transform: 'translateY(-50rem) rotate(-60deg)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'rotate(-6deg)', offset: 0.6 }, { transform: 'translateY(-2.4rem) rotate(2deg)', offset: 0.8 }, { transform: 'rotate(-6deg)' }], { duration: 760, easing: 'linear' }); }
        }
        if (final) {
          const winners = cols.filter((c) => c.r.place === 1 && c.r.score > 0).map((c) => tv.player(c.r.id).name);
          if (winners.length) { const t2 = chars(winners.length > 2 ? 'It’s a tie' : `${winners.join(' & ')} ${winners.length > 1 ? 'win' : 'wins'}`); title.replaceWith(t2); popChars(t2, 0, 45); }
          confetti(el);
          tv.sfx.win();
        } else tv.sfx.good();
      });
    },
    destroy: T.clear,
  };
}
