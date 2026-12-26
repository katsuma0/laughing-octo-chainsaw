import { h, svg, anim, pop, rise, drop, roll, num, gapped, fit, SPRING, SLAM } from '../dom.js';
import { avatar, setMood } from '../avatars.js';
import { poster } from '../posters.js';
import { face, who, later, picture, confetti, chars, popChars } from './kit.js';

// Each scene is a function (tv, data) returning { el, enter, update, ... }.

export default {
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
      const on = players.filter((p) => p.here).length;
      const vip = players.find((p) => p.vip);
      status.textContent = on < (min || 2) ? (on ? 'One more player and you can start' : 'Up to 8 players. Grab your phone.') : vip ? `${vip.name}, pick a game on your phone` : 'Unlock a phone to pick a game';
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
    const groups = [...new Set(tv.games.map((g) => g.group))];
    const tabs = groups.map((name) => h('button.tab', { onclick: () => choose(tv.games.findIndex((g) => g.group === name)) }, name));
    const book = h('div.book');
    const side = h('div.side');
    const el = h('div', h('div.tabs', tabs), h('div.shelf', book, side));
    let pick = d.pick;
    let page = null;
    let tiles = new Map();
    const start = () => tv.send({ t: 'cmd', c: 'start' });
    let aim = null; // where our own presses are heading, so an older echo can't drag us back
    const choose = (i) => { if (i !== pick) show(i); aim = i; tv.send({ t: 'cmd', c: 'pick', i }); };

    function turn(group, delay) {
      const old = book.firstElementChild;
      const way = page && groups.indexOf(group) < groups.indexOf(page) ? -1 : 1;
      page = group;
      tabs.forEach((t, i) => t.classList.toggle('on', groups[i] === group));
      tiles = new Map(tv.games.map((g, i) => [i, g]).filter(([, g]) => g.group === group)
        .map(([i, g]) => [i, h(`button.tile.on-${g.bg}`, { onclick: () => (i === pick ? start() : choose(i)) }, poster(g.id), h('span', g.name))]));
      const next = h('div.grid', [...tiles.values()]);
      if (old) {
        book.querySelectorAll('.grid.gone').forEach((x) => x.remove());
        old.classList.add('gone');
        anim(old, [{ transform: 'none' }, { transform: `translateX(${way * -125}%)` }], { duration: 420, easing: 'cubic-bezier(.6,0,.3,1)' }).onfinish = () => old.remove();
        [...tiles.values()].forEach((t, i) => anim(t, [{ transform: `translateX(${way * 150}rem)` }, { transform: 'none' }], { duration: 560, delay: 60 + (i % 4) * 45, easing: SLAM, fill: 'backwards' }));
      } else [...tiles.values()].forEach((t, i) => pop(t, delay + i * 55));
      book.prepend(next);
    }
    function show(i, { quiet, delay = 0 } = {}) {
      pick = i;
      const g = tv.games[i];
      if (g.group !== page) { turn(g.group, delay); if (!quiet) tv.sfx.whoosh(); }
      const on = tv.players.filter((p) => p.here).length;
      for (const [j, t] of tiles) t.classList.toggle('on', j === i);
      const long = Math.max(...g.name.split(/[ -]/).map((w) => w.length));
      side.replaceChildren(
        h('h1', { style: { 'font-size': long > 11 ? '6.6rem' : '8rem' } }, g.name), h('p', g.tagline),
        h('div.meta', h('span', `${g.min}–8 players`), h('span', `${g.mins} min`)),
        on < g.min ? h('p.need', `Needs ${g.min - on} more ${g.min - on === 1 ? 'player' : 'players'}`) : h('button.cta', { onclick: start }, 'Play'),
      );
      if (!quiet) { tv.sfx.pop(i % 9); [...side.children].forEach((c, k) => rise(c, k * 40, '3rem')); }
    }
    return {
      el,
      enter(delay) { show(pick, { quiet: true, delay }); tabs.forEach((t, i) => rise(t, delay + i * 50, '-4rem')); [...side.children].forEach((c, k) => rise(c, delay + 250 + k * 60)); },
      update(s, p) {
        if (!('pick' in p)) return;
        if (aim !== null) { if (p.pick === aim) aim = null; return; }
        if (p.pick !== pick) show(p.pick);
      },
      room() { show(pick, { quiet: true }); },
      key(k) {
        const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[k];
        if (move) {
          const ids = [...tiles.keys()];
          const n = pick + move;
          const i = Math.abs(move) === 1 ? n : ids.includes(n) ? n : move > 0 ? ids.at(-1) + 1 : ids[0] - 1;
          if (tv.games[i]) choose(i);
          return true;
        }
        if (k === 'Enter') { start(); return true; }
        if (k === 'r' || k === 'R') { tv.send({ t: 'cmd', c: 'surprise' }); return true; }
        if (k === 'Escape' || k === 'Backspace') { tv.send({ t: 'cmd', c: 'lobby' }); return true; }
        return false;
      },
    };
  },

  intro(tv, d) {
    const T = later();
    const art = h('div.pic', poster(d.game));
    const title = chars(d.name);
    const steps = d.how.map((s, i) => h('li', h('b', `${i + 1}`), h('span', s)));
    return {
      el: h('div', art, h('div.txt', title, h('ol', steps))),
      enter(t) { pop(art, t, 900); popChars(title, t + 150, 45); tv.sfx.good(); steps.forEach((s, i) => { anim(s, [{ transform: 'translateX(30rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: t + 1100 + i * 1500 }); T.at(t + 1100 + i * 1500, () => tv.sfx.pop(i)); }); },
      destroy: T.clear,
    };
  },

  card(tv, d) {
    const title = chars(d.title || '');
    title.style.fontSize = fit('x'.repeat(Math.max(...(d.title || '').split(' ').map((w) => w.length))), [[10, '17rem'], [99, '14rem']]);
    const sub = d.sub && h('p', d.sub);
    const f = d.face && h('div.f', face(tv, d.face, d.doze ? 'doze' : 'happy'), d.doze && ['z', 'z', 'z'].map((z, i) => h('b.zed', { style: { '--i': i } }, z)));
    return { el: h(`div${d.crowd ? '.low' : ''}`, f, title, sub), noPeek: !d.crowd, enter(t) { if (f) pop(f, t); popChars(title, t + 80); if (sub) rise(sub, t + 420, '3rem'); tv.sfx.thud(); } };
  },

  // ------------------------------------------------------------------ everyone's typing
  write(tv, d) {
    const art = d.art && picture(d.art);
    const text = h('h1', { style: { 'font-size': d.big ? fit(d.text, [[24, '12rem'], [48, '9.6rem'], [80, '8rem'], [999, '6.6rem']]) : '7rem' } }, gapped(d.text));
    const kick = h('p.kick', d.title);
    return { el: h(`div${art ? '.has-art' : ''}`, art?.el, h('div.txt', kick, text)), enter(t) { rise(kick, t); rise(text, t + 90, '8rem'); if (art) { pop(art.el, t); art.play(); } } };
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
