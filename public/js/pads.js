import { h, svg, anim, pop, rise, num, gapped } from './dom.js';
import { avatar, setMood, CAST_SIZE } from './avatars.js';
import { poster } from './posters.js';
import { Ink, INKS } from './ink.js';
import { pic } from './pictures.js';
import { W, H, fromMap, loadGlobe } from './globe.js';

/** Send now, then at most every `ms` while there's more to say. */
function drip(ms, send) {
  let timer = null;
  let dirty = false;
  const run = () => { timer = null; if (!dirty) return; dirty = false; send(); timer = setTimeout(run, ms); };
  return {
    poke() { dirty = true; if (!timer) run(); },
    flush() { clearTimeout(timer); timer = null; if (dirty) { dirty = false; send(); } },
  };
}

/** How much of this pad's time had already gone when it reached us (after a refresh, say). */
const gone = (d) => Math.max(0, (d.ms || 0) - (d.left ?? d.ms ?? 0));

// Each pad is a function (phone, data) returning { el, enter, expire, fb, ... }.
// expire() runs when the clock hits zero, so half-finished answers still count.

export const PADS = {
  wait(ph, d) {
    const f = h('div.face', avatar(ph.me?.avatar || 0, d.mood || 'idle'));
    return { el: h('div.center', f, h('h1', d.title || ''), d.text && h('p', d.text)), enter: () => pop(f), noClock: true };
  },

  // ------------------------------------------------------------------ lobby
  lobby(ph, d) {
    const big = h('button.face', { 'aria-label': 'Wave at the TV', onclick: () => { ph.send({ t: 'wave' }); ph.buzz(); anim(big, [{ transform: 'none' }, { transform: 'translateY(-26px) rotate(-8deg)' }, { transform: 'none' }], 420); setMood(big.firstChild, 'happy'); setTimeout(() => setMood(big.firstChild, 'idle'), 800); } });
    const row = h('div.pick', Array.from({ length: CAST_SIZE }, (_, i) => h('button', { 'aria-label': `Character ${i + 1}`, onclick: () => ph.send({ t: 'avatar', a: i }) }, avatar(i))));
    const foot = d.boss
      ? h('button.cta', { disabled: !d.enough, onclick: () => ph.cmd('menu') }, d.enough ? 'Pick a game' : 'Waiting for one more')
      : h('p', 'Waiting for the first player to pick a game');
    const room = () => {
      const a = ph.me?.avatar ?? 0;
      if (big.dataset.a !== String(a)) { big.dataset.a = a; big.replaceChildren(avatar(a)); pop(big.firstChild); }
      [...row.children].forEach((b, i) => { const owner = ph.room.players.find((p) => p.avatar === i); b.classList.toggle('mine', i === a); b.disabled = Boolean(owner && owner.id !== ph.id); });
    };
    return { el: h('div.stack', h('div.center', big, h('h1', "You're in"), h('p', 'Tap your face to wave. Pick another below.')), row, foot), enter: room, room };
  },

  menu(ph, d) {
    let at = d.pick;
    const play = h('button.cta', { onclick: () => ph.cmd('start', { i: at }) });
    const items = d.games.map((g, i) => h(`button.game.on-${g.bg}`, { onclick: () => { set(i); ph.cmd('pick', { i }); ph.buzz(); } }, poster(g.id), h('span', h('b', g.name), h('small', g.tagline)), h('em', `${g.min}+`)));
    const list = h('div.list', d.games.flatMap((g, i) => (g.group !== d.games[i - 1]?.group ? [h('h2', g.group), items[i]] : [items[i]])));
    const die = h('button.die', { 'aria-label': 'Surprise us', onclick: () => { ph.cmd('surprise'); ph.buzz(); anim(die.firstChild, [{ transform: 'none' }, { transform: 'rotate(360deg)' }], 500); } },
      svg('<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="8" fill="#FFF6E9"/><g fill="#2A1133"><circle cx="13" cy="13" r="3.4"/><circle cx="27" cy="13" r="3.4"/><circle cx="20" cy="20" r="3.4"/><circle cx="13" cy="27" r="3.4"/><circle cx="27" cy="27" r="3.4"/></g></svg>'));
    const set = (i) => {
      at = i;
      items.forEach((b, j) => b.classList.toggle('on', j === i));
      const g = d.games[i];
      play.disabled = d.count < g.min;
      play.textContent = d.count < g.min ? `Needs ${g.min} players` : `Play ${g.name}`;
    };
    const look = (behavior) => items[at].scrollIntoView({ block: 'center', behavior });
    set(at);
    return { el: h('div.stack', list, h('div.foot', play, die)), enter: () => look('instant'), pick: (i) => { if (i === at) return; set(i); look('smooth'); } };
  },

  over(ph, d) {
    const f = h('div.face', avatar(ph.me?.avatar || 0, d.place === 1 ? 'happy' : 'idle'));
    const place = { 1: 'You won', 2: 'Second place', 3: 'Third place' }[d.place] || (d.place ? `You came ${d.place}th` : 'Good game');
    return {
      el: h('div.stack', h('div.center', f, h('h1', d.score ? place : 'Good game'), h('p', `${num(d.score)} points`)),
        d.boss ? h('div.btns', h('button.cta', { onclick: () => ph.cmd('menu') }, 'Pick another game'), h('button.plain', { onclick: () => ph.cmd('again') }, 'Play this one again'), h('button.plain', { onclick: () => ph.cmd('lobby') }, 'Back to the lobby'))
          : h('p', `${d.vip} is picking what's next`)),
      enter: () => pop(f),
    };
  },

  // ------------------------------------------------------------------ typing
  text(ph, d) {
    let i = Math.min(d.start || 0, d.prompts.length - 1);
    let sent = false;
    const q = h('h2');
    const box = h('textarea', { rows: 2, maxLength: d.max, placeholder: d.hint || '', 'aria-label': 'Your answer', autocomplete: 'off', autocapitalize: 'sentences', enterKeyHint: 'send' });
    const left = h('small');
    const send = h('button.cta', { onclick: () => submit() }, 'Send');
    const step = d.prompts.length > 1 && h('p.step');
    const secret = d.secret && h(`div.secret${d.secret.duck ? '.duck' : ''}`, h('small', d.secret.note || `Topic: ${d.secret.topic}`), h('b', d.secret.duck ? "You're the odd duck" : d.secret.word), h('small', d.secret.duck ? "You don't know the word" : 'Keep it secret'));
    const scale = d.scale && h('div.mark', h('div.bar', h('i', { style: { left: `${d.scale.at}%` } })), h('div.ends', h('span', d.scale.ends[0]), h('span', d.scale.ends[1])));
    const art = d.art && h('canvas.art');
    const script = d.script && h('div.dialogue', d.script.map(([name, line]) => h('p', { class: line === null ? 'gone' : '' }, h('b', `${name[0].toUpperCase()}${name.slice(1)}`), line === null ? h('i') : line)));
    const ideas = d.ideas && h('p.ideas', h('b', 'Stuck? '), `Try ${d.ideas.slice(0, -1).join(', ')} or ${d.ideas[d.ideas.length - 1]}.`);
    const count = () => { left.textContent = d.max - box.value.length; send.disabled = !box.value.trim(); };
    const show = () => { q.replaceChildren(...gapped(d.prompts[i])); if (step) step.textContent = `${i + 1} of ${d.prompts.length}`; box.value = ''; count(); };
    function submit(late) {
      const text = box.value.trim();
      if (!text || sent) return;
      ph.put({ i, text });
      ph.buzz();
      if (i < d.prompts.length - 1) {
        i++;
        show();
        if (!late) { anim(q, [{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260); box.focus(); }
      } else { sent = true; send.disabled = true; send.textContent = 'Sent'; }
    }
    box.addEventListener('input', () => { if (box.value.includes('\n')) { box.value = box.value.replace(/\n/g, ' '); submit(); } count(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    show();
    return {
      el: h('div.stack.typing', h('div', h('p.kick', d.title || '', step), secret, scale, art, script, q), h('div.entry', box, left), send, ideas),
      enter: () => { if (art) { const ink = new Ink(art); ink.size(640); ink.set(d.art); } if (matchMedia('(pointer: fine)').matches) box.focus(); },
      refused() { sent = false; send.textContent = 'Send'; count(); box.select(); },
      expire: () => submit(true),
    };
  },

  guess(ph, d) {
    const hint = h('p.letters', d.hint);
    const box = h('input', { type: 'text', maxLength: 32, placeholder: 'Type a guess', 'aria-label': 'Your guess', autocomplete: 'off', autocapitalize: 'none', enterKeyHint: 'send' });
    const said = h('p.said', { 'aria-live': 'polite' });
    const form = h('form', { onsubmit(e) { e.preventDefault(); const v = box.value.trim(); if (!v) return; ph.put(v); box.value = ''; box.focus(); } }, box, h('button.cta', 'Guess'));
    return {
      el: h('div.stack.typing', h('div', h('h2', d.title), hint), said, form),
      enter: () => { if (matchMedia('(pointer: fine)').matches) box.focus(); },
      resync() {},
      fb(m) { if (m.hint) { hint.textContent = m.hint; return; } said.textContent = m.text; said.classList.toggle('near', Boolean(m.near)); anim(said, [{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], 200); if (m.near) ph.buzz(40); },
    };
  },

  /** Pass-it-on games. Stays put for the whole game; turns arrive as updates. */
  hot(ph, d) {
    const title = h('h2');
    const letters = h('b.run');
    const state = h('h1.state', { 'aria-live': 'assertive' });
    const note = h('p.said');
    const box = h('input', { type: 'text', maxLength: 28, 'aria-label': 'Your answer', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: false, enterKeyHint: 'send' });
    const send = h('button.cta', 'Send');
    const form = h('form', { onsubmit(e) { e.preventDefault(); go(); } }, box, send);
    const el = h('div.stack.typing.hot', h('div', title, letters), h('div.center', state, note), form);
    const mine = () => d.turn === ph.id;
    const live = drip(70, () => { if (mine()) ph.send({ t: 'in', v: { live: box.value } }); });
    const say = (text, near) => { note.textContent = text; note.classList.toggle('near', Boolean(near)); };
    const go = () => {
      const v = box.value.trim();
      box.focus();
      if (!v) return;
      if (!mine()) { say(d.turn ? 'Ready. Wait for your turn' : ''); return; }
      live.flush();
      ph.put({ say: v });
    };
    box.addEventListener('input', () => { say(''); live.poke(); });
    const draw = () => {
      const holder = d.turn && ph.player(d.turn).name;
      title.textContent = d.title;
      letters.textContent = d.letters || '';
      letters.hidden = !d.letters;
      el.classList.toggle('mine', mine());
      el.classList.toggle('out', Boolean(d.out));
      form.hidden = Boolean(d.out);
      state.textContent = d.popped ? (d.popped === ph.id ? 'That was you' : `Unlucky, ${ph.player(d.popped).name}`) : mine() ? 'Your turn' : d.out ? "You're out" : d.next === ph.id ? "You're next" : holder ? `${holder} has it` : '';
      box.placeholder = mine() ? 'Type it' : 'Get ready';
    };
    draw();
    return {
      el, noClock: true,
      enter: () => { if (matchMedia('(pointer: fine)').matches) box.focus(); },
      resync(m) { Object.assign(d, m); draw(); if (mine()) live.poke(); },
      fb(m) {
        if (m.no) { say(m.no, true); anim(note, [{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], 200); ph.buzz(40); box.select(); return; }
        const had = mine();
        Object.assign(d, m);
        if (m.said?.id === ph.id) box.value = '';
        if (mine() && !had) { ph.buzz([40, 40, 40]); say(''); if (box.value) live.poke(); }
        else if (m.popped === ph.id) { ph.buzz(300); box.value = ''; say(''); }
        else if (!mine()) say('');
        draw();
      },
    };
  },

  // ------------------------------------------------------------------ choosing
  choice(ph, d) {
    const off = new Set(d.off || []);
    const opts = d.people ? d.people.map((id) => ({ id, text: ph.player(id).name, face: ph.player(id).avatar })) : d.options;
    let done = false;
    const btns = opts.map((o, i) => h(`button.opt${d.quad ? `.q${i}` : ''}`, {
      disabled: off.has(o.id),
      onclick() { if (done) return; done = true; ph.put(o.id); ph.buzz(); btns.forEach((b) => b.classList.toggle('no', b !== this)); this.classList.add('yes'); },
    }, o.pic ? pic(o.pic) : [o.face !== undefined && h('div.f', avatar(o.face)), h('span', o.text)], off.has(o.id) && h('small', 'yours')));
    btns.forEach((b, i) => rise(b, i * 30, '24px'));
    const shape = opts[0]?.pic ? 'pics' : d.quad ? 'quad' : d.halves ? 'halves' : d.people && opts.length > 4 ? 'two.people' : opts.length > 5 && Math.max(...opts.map((o) => o.text.length)) < 15 ? 'two' : opts.length < 5 ? 'few' : opts.length > 5 ? 'many' : 'some';
    return { el: h('div.stack.fill', h('h2', gapped(d.title)), h(`div.opts.${shape}`, btns)) };
  },

  /** Two pigeonholes. The phone marks you on the spot, so there's never a wait between taps. */
  sort(ph, d) {
    let i = d.at || 0;
    let stuck = false;
    const word = h('h1');
    const count = h('p', '');
    const show = () => { const it = d.items[i]; if (!it) { word.textContent = 'All sorted'; count.textContent = ''; return; } word.textContent = it[0]; word.style.fontSize = it[0].length > 12 ? '34px' : ''; count.textContent = `${i + 1} of ${d.items.length}`; };
    const hit = (side, b) => {
      const it = d.items[i];
      if (!it || stuck) return;
      const ok = it[1] === side;
      ph.put({ i, side });
      i++;
      anim(b, [{ transform: 'scale(.94)' }, { transform: 'none' }], 160);
      if (ok) { ph.buzz(); show(); anim(word, [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 130); return; }
      stuck = true; // a moment to feel bad about it
      ph.buzz(90);
      word.classList.add('wrong');
      anim(word, [{ transform: 'translateX(-12px)' }, { transform: 'translateX(12px)' }, { transform: 'translateX(-8px)' }, { transform: 'none' }], 260);
      ph.after(620, () => { stuck = false; word.classList.remove('wrong'); show(); });
    };
    const bin = (side, name) => h('button.bin', { onpointerdown(e) { e.preventDefault(); hit(side, this); } }, name);
    show();
    return { el: h('div.stack.sorting', h('div.center', count, word), h('div.bins', bin(0, d.a), bin(1, d.b))), resync(m) { i = m.at || 0; stuck = false; word.classList.remove('wrong'); show(); } };
  },

  /** Tap a place on a grid. Cells can hold a number, a picture, a bucket or nothing at all. */
  grid(ph, d) {
    let done = false;
    const inside = (c, i) => (c === 'bucket' ? [svg(BUCKET), h('b', `${i + 1}`)] : typeof c === 'number' ? h('b', `${c}`) : c ? pic(c) : h('b', '?'));
    const cells = d.cells.map((c, i) => h(`button.cell${c === 'bucket' ? '.pail' : c && typeof c === 'string' ? '.pic' : ''}`, { 'aria-label': `${i + 1}`, onclick() { if (done) return; done = true; ph.put(i); ph.buzz(); cells.forEach((b) => b.classList.toggle('no', b !== this)); this.classList.add('yes'); } }, inside(c, i)));
    cells.forEach((b, i) => pop(b, i * 25, 420));
    return { el: h('div.stack', h('div.asked', d.target && pic(d.target), h('h2', d.title)), h('div.cells', { style: { '--n': d.cols, '--r': Math.ceil(d.cells.length / d.cols) } }, cells)) };
  },

  slider(ph, d) {
    const range = d.max - d.min;
    let v = d.min + Math.round(range / 2 / d.step) * d.step;
    let touched = false;
    let sent = false;
    const show = () => { out.textContent = d.ends ? '' : d.year ? v : num(v); fill.style.transform = `scaleX(${(v - d.min) / range})`; knob.style.left = `${((v - d.min) / range) * 100}%`; track.setAttribute('aria-valuenow', v); };
    const set = (n) => { v = Math.max(d.min, Math.min(d.max, d.min + Math.round((n - d.min) / d.step) * d.step)); touched = true; show(); };
    const out = h('div.value');
    const fill = h('i');
    const knob = h('b');
    const track = h('div.track', { role: 'slider', tabIndex: 0, 'aria-label': 'Your guess', 'aria-valuemin': d.min, 'aria-valuemax': d.max, onkeydown(e) { const s = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (s) { e.preventDefault(); set(v + s * d.step); } } }, fill, knob);
    const drag = (e) => { const r = track.getBoundingClientRect(); set(d.min + (Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * range)); };
    track.addEventListener('pointerdown', (e) => { track.setPointerCapture(e.pointerId); drag(e); });
    track.addEventListener('pointermove', (e) => { if (track.hasPointerCapture(e.pointerId)) drag(e); });
    let rep;
    const nudge = (s) => ({ onpointerdown() { set(v + s * d.step); let n = 0; clearInterval(rep); rep = setInterval(() => { if (++n > 5) set(v + s * d.step * (n > 30 ? 5 : 1)); }, 60); }, onpointerup: () => clearInterval(rep), onpointerleave: () => clearInterval(rep), onpointercancel: () => clearInterval(rep) });
    const submit = () => { if (sent) return; sent = true; ph.put(v); ph.buzz(); go.disabled = true; go.textContent = 'Locked in'; };
    const go = h('button.cta', { onclick: submit }, 'Lock it in');
    show();
    return {
      el: d.ends ? h('div.stack', h('h2', d.title), h('div.dialer.words', h('div.ends', h('span', d.ends[0]), h('span', d.ends[1])), track, h('p', 'Drag it to where you think it belongs')), go)
        : h('div.stack', h('h2', d.title), h('div.dialer', out, h('p', d.unit || (d.year ? 'year' : '')), track, h('div.ends', h('span', d.year ? d.min : num(d.min)), h('span', d.year ? d.max : num(d.max))), h('div.nudge', h('button', { 'aria-label': 'Lower', ...nudge(-1) }, '−'), h('button', { 'aria-label': 'Higher', ...nudge(1) }, '+'))), go),
      expire: () => { if (touched) submit(); },
      destroy: () => clearInterval(rep),
    };
  },

  /** Tap things in order. Tap again to take one back. */
  order(ph, d) {
    let picked = [];
    let sent = false;
    const btns = d.items.map((text, i) => h('button.opt', { onclick: () => { if (sent) return; picked = picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i]; ph.buzz(); draw(); } }, h('b.num'), h('span', text)));
    const go = h('button.cta', { onclick: () => { if (picked.length < btns.length) return; sent = true; ph.put(picked); go.disabled = true; go.textContent = 'Sent'; } }, 'Lock it in');
    const draw = () => {
      btns.forEach((b, i) => { const n = picked.indexOf(i); b.classList.toggle('set', n >= 0); b.firstChild.textContent = n >= 0 ? n + 1 : ''; });
      go.disabled = picked.length < btns.length;
    };
    draw();
    btns.forEach((b, i) => rise(b, i * 40, '24px'));
    return {
      el: h('div.stack.fill', h('div', h('p.kick', d.sub), h('h2', d.title)), h('div.opts.few', btns), go),
      // Out of time: whatever's left goes in as it stands.
      expire: () => { if (sent || !picked.length) return; picked = [...picked, ...d.items.map((_, i) => i).filter((i) => !picked.includes(i))]; draw(); go.click(); },
    };
  },

  /** One letter, five boxes. Half-finished lists are saved as you go. */
  letters(ph, d) {
    let sent = false;
    const boxes = d.cats.map((c, i) => h('input', { type: 'text', maxLength: 26, placeholder: `${d.letter}…`, 'aria-label': c, autocomplete: 'off', autocapitalize: 'words', enterKeyHint: i < d.cats.length - 1 ? 'next' : 'done' }));
    const all = () => boxes.map((b) => b.value.trim());
    const save = drip(700, () => ph.send({ t: 'in', v: { a: all() } }));
    const submit = () => { if (sent) return; sent = true; ph.put({ a: all(), done: true }); ph.buzz(); go.disabled = true; go.textContent = 'Sent'; };
    const go = h('button.cta', { onclick: submit }, 'Pencil down');
    const rows = boxes.map((b, i) => {
      b.addEventListener('input', () => { rows[i].classList.toggle('bad', Boolean(b.value.trim()) && !starts(b.value, d.letter)); save.poke(); });
      b.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); if (boxes[i + 1]) boxes[i + 1].focus(); else if (all().every(Boolean)) submit(); });
      return h('label', h('span', d.cats[i]), b);
    });
    return { el: h('div.stack.sheet5', h('h2', 'Starts with ', h('b', d.letter)), h('div.rows', rows), go), enter: () => { if (matchMedia('(pointer: fine)').matches) boxes[0].focus(); }, resync: () => { if (sent) ph.put({ a: all(), done: true }); else save.poke(); }, expire: submit };
  },

  /** Read everybody's answers and cross out the cheeky ones. */
  object(ph, d) {
    const no = new Set();
    let sent = false;
    const btns = d.answers.map((a) => h('button.opt', { disabled: a.mine, onclick() { if (sent) return; no.has(a.id) ? no.delete(a.id) : no.add(a.id); this.classList.toggle('cross', no.has(a.id)); ph.buzz(); draw(); } }, h('div.f', avatar(ph.player(a.id).avatar)), h('span', a.text), a.mine && h('small', 'yours')));
    const go = h('button.cta', { onclick: () => submit() });
    const submit = () => { if (sent) return; sent = true; ph.put([...no]); go.disabled = true; };
    const draw = () => { go.textContent = no.size ? 'Rip it up' : 'All fine'; };
    draw();
    btns.forEach((b, i) => rise(b, i * 25, '20px'));
    return { el: h('div.stack.fill', h('div', h('p.kick', 'Tap anything that shouldn’t count'), h('h2', d.title)), h('div.opts.list2', btns), go), expire: submit };
  },

  /** The whole world under your thumb. The pin stays put in the middle; the map slides beneath it. */
  map(ph, d) {
    const canvas = h('canvas');
    const pin = h('div.pin', h('div.f', avatar(ph.me?.avatar || 0)), h('i'));
    const zoom = (k) => h('button', { 'aria-label': k > 1 ? 'Zoom in' : 'Zoom out', onclick: () => glide(k) }, k > 1 ? '+' : '−');
    const box = h('div.globe', canvas, pin, h('u'), h('div.zooms', zoom(2.2), zoom(1 / 2.2)));
    const go = h('button.cta', { onclick: () => submit() }, 'Drop pin');
    const ctx = canvas.getContext('2d', { alpha: false });
    const [SEA, SHORE] = ['#FF7BAC', '#FFF6E9'];
    let paint = null;
    let [cx, cy, k] = [1900, 700, 0.3]; // middle of the view in map units, and pixels per unit
    let [w, hh, dpr] = [1, 1, 1];
    let raf = null;
    let moved = false;
    let sent = false;
    let push = null; // carrying on after a flick
    const least = () => Math.max(w / W, hh / 2300);
    const tidy = () => {
      k = Math.max(least(), Math.min(5.5, k));
      cx = ((cx % W) + W) % W;
      const half = hh / 2 / k;
      cy = half * 2 >= 2100 ? 900 : Math.max(half - 250, Math.min(2050 - half, cy));
      cy = Math.max(0, Math.min(H, cy));
    };
    const draw = () => {
      raf = null;
      if (push) {
        cx -= push.x / k; cy -= push.y / k; push.x *= 0.93; push.y *= 0.93;
        if (Math.hypot(push.x, push.y) < 0.4) push = null; else raf = requestAnimationFrame(draw);
      }
      tidy();
      if (!paint) { ctx.fillStyle = SEA; ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
      paint(ctx, { cx, cy, k, w, h: hh, dpr }, { sea: SEA, land: SHORE, detail: 0.7 });
    };
    const redraw = () => { raf ||= requestAnimationFrame(draw); };
    const size = () => { dpr = Math.min(2, devicePixelRatio || 1); w = canvas.clientWidth || 1; hh = canvas.clientHeight || 1; canvas.width = w * dpr; canvas.height = hh * dpr; draw(); };
    const zoomAt = (f, px = w / 2, py = hh / 2) => { // keep whatever is under the fingers under the fingers
      const was = k;
      k = Math.max(least(), Math.min(5.5, k * f));
      cx += (px - w / 2) * (1 / was - 1 / k);
      cy += (py - hh / 2) * (1 / was - 1 / k);
    };
    const glide = (f) => { push = null; moved = true; const t0 = performance.now(); let done = 0; const step = (t) => { const e = Math.min(1, (t - t0) / 220); const now = 1 - (1 - e) ** 3; zoomAt(f ** (now - done)); done = now; draw(); if (e < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };

    const touches = new Map();
    let flick = [];
    canvas.addEventListener('pointerdown', (e) => { if (sent) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.offsetX, e.offsetY]); push = null; flick = []; pin.classList.add('up'); });
    canvas.addEventListener('pointermove', (e) => {
      const was = touches.get(e.pointerId);
      if (!was) return;
      const now = [e.offsetX, e.offsetY];
      moved = true;
      if (touches.size === 1) { cx -= (now[0] - was[0]) / k; cy -= (now[1] - was[1]) / k; flick = [...flick.slice(-4), [now[0] - was[0], now[1] - was[1], e.timeStamp]]; } else {
        const other = [...touches].find(([id]) => id !== e.pointerId)[1];
        const mid = [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2];
        cx -= (now[0] - was[0]) / 2 / k; cy -= (now[1] - was[1]) / 2 / k;
        zoomAt(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(20, Math.hypot(was[0] - other[0], was[1] - other[1])), ...mid);
        flick = [];
      }
      touches.set(e.pointerId, now);
      redraw();
    });
    const lift = (e) => {
      if (!touches.delete(e.pointerId)) return;
      if (touches.size) return;
      pin.classList.remove('up');
      const last = flick[flick.length - 1];
      if (last && e.timeStamp - last[2] < 60) push = { x: flick.reduce((a, f) => a + f[0], 0) / flick.length, y: flick.reduce((a, f) => a + f[1], 0) / flick.length };
      redraw();
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); moved = true; zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY); redraw(); }, { passive: false });

    const submit = () => {
      if (sent || !paint) return;
      sent = true;
      push = null;
      tidy();
      const [lat, lon] = fromMap(cx, cy);
      ph.put({ lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 });
      ph.buzz(40);
      go.disabled = true;
      go.textContent = 'Pin dropped';
      anim(pin, [{ transform: 'translateY(-26px)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.6)' });
    };
    loadGlobe().then((p) => { paint = p; redraw(); });
    const watch = new ResizeObserver(size);
    return { el: h('div.stack.fill', h('h2', d.title), box, go), enter: () => { size(); watch.observe(canvas); }, expire: () => { if (moved) submit(); }, destroy: () => { watch.disconnect(); cancelAnimationFrame(raf); push = null; } };
  },

  /**
   * Blown Cover. Everybody's phone looks the same from across the sofa: a card to peek at,
   * whose turn it is, and two buttons. Only the spy's list of places does anything.
   */
  spy(ph, d) {
    const big = h('b');
    const small = h('small');
    const card = h('button.card', { 'aria-label': 'Hold to peek' }, big, small);
    const peek = (on) => {
      card.classList.toggle('up', on);
      card.classList.toggle('red', on && Boolean(d.spy));
      big.textContent = on ? (d.spy ? 'You’re the spy' : d.place) : 'Hold to peek';
      small.textContent = on ? (d.spy ? 'Work out the place, then name it under Places' : `Your part: ${d.role[0].toLowerCase()}${d.role.slice(1)}`) : 'Don’t let anybody see';
    };
    const down = (e) => { e.preventDefault(); try { card.setPointerCapture(e.pointerId); } catch {} peek(true); };
    card.addEventListener('pointerdown', down);
    for (const k of ['pointerup', 'pointercancel', 'blur']) card.addEventListener(k, () => peek(false));
    card.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); peek(true); } });
    card.addEventListener('keyup', () => peek(false));
    card.addEventListener('contextmenu', (e) => e.preventDefault());
    peek(false);

    const turn = h('div.turn');
    const vote = h('button.cta.second', { onclick: () => { d.mine = !d.mine; ph.put({ ready: d.mine }); ph.buzz(); draw(); } });
    const where = h('button.cta.second', { onclick: () => list(true) }, 'Places');
    const el = h('div.stack.spying', card, turn, h('div.two', where, vote));
    let mine = null;
    const draw = () => {
      vote.textContent = d.mine ? `Ready, ${d.ready} of ${d.need}` : 'Ready to vote';
      vote.classList.toggle('on', Boolean(d.mine));
      const me = d.asker === ph.id;
      if (!me) turn.replaceChildren(h('div.f', avatar(ph.player(d.asker).avatar)), h('h2', `${ph.player(d.asker).name} is asking`), h('p', 'If they ask you, answer out loud. Not too precisely.'));
      else if (!mine) {
        const others = d.people.filter((id) => id !== ph.id);
        turn.replaceChildren(h('h2', 'Your turn to ask'), h('p', 'Ask somebody a question, then tap who you asked.'),
          h('div.askees', others.map((id) => h('button', { disabled: id === d.from && others.length > 1, onclick() { ph.put({ ask: id }); ph.buzz(); this.classList.add('yes'); } }, h('div.f', avatar(ph.player(id).avatar)), h('span', ph.player(id).name)))));
        ph.buzz([40, 40, 40]);
      }
      mine = me;
    };
    let sheet = null;
    const list = (open) => {
      sheet?.remove();
      sheet = null;
      if (!open) return;
      let picked = null;
      const name = h('button.cta', { disabled: true, onclick: () => { if (!picked || !d.spy) return; ph.put({ place: picked }); ph.buzz(60); list(false); } }, 'Name it');
      const all = d.places.map((t) => h('button', { onclick() { if (!d.spy) return; picked = t; all.forEach((b) => b.classList.toggle('yes', b === this)); name.disabled = false; ph.buzz(); } }, t));
      sheet = h('div.wheres', h('div.names', all), h('p', 'Only the spy can name the place. One guess, right or wrong.'), h('div.two', h('button.cta.second', { onclick: () => list(false) }, 'Back'), name));
      el.append(sheet);
      anim(sheet, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 300 });
    };
    draw();
    return { el, enter: () => pop(card), resync(m) { Object.assign(d, m); mine = null; draw(); if (d.mine) ph.put({ ready: true }); }, fb(m) { Object.assign(d, m); draw(); }, expire: () => list(false), destroy: () => peek(false) };
  },

  // ------------------------------------------------------------------ drawing
  draw(ph, d) {
    let sent = false;
    const s = sketch({});
    const submit = () => { if (sent) return; if (!s.ink.strokes.length) { ph.nope('Draw something first'); return; } sent = true; ph.put({ ink: s.ink.strokes }); go.disabled = true; go.textContent = 'Sent'; };
    const go = h('button.cta', { onclick: submit }, 'Hang it up');
    return { el: h('div.stack.drawing', h('h2', d.title), s.el, go), enter: s.enter, destroy: s.destroy, expire: () => { if (s.ink.strokes.length) submit(); } };
  },

  easel(ph, d) {
    // Ink leaves the phone every frame or so and goes straight through to the TV.
    let batch = [];
    const out = drip(16, () => { ph.put({ more: batch }); batch = []; });
    const s = sketch({
      strokes: d.ink,
      start: (st) => { out.flush(); ph.put({ start: st }); },
      more: (pts) => { batch.push(...pts); out.poke(); },
      end: out.flush,
      undo: () => { out.flush(); ph.put({ undo: true }); },
      clear: () => { out.flush(); ph.put({ clear: true }); },
    });
    return { el: h('div.stack.drawing', h('h2', h('small', 'Draw this: '), d.word), s.el, h('p', "It's live on the TV")), enter: s.enter, resync: () => { batch = []; ph.put({ all: s.ink.strokes }); }, destroy: () => { s.destroy(); out.flush(); } };
  },

  // ------------------------------------------------------------------ thumbs
  signal(ph, d) {
    let state = 'wait';
    let t0 = 0;
    const text = h('h1', 'Wait for it');
    const el = h('button.slab', text);
    const cancel = ph.after(d.wait - gone(d), () => requestAnimationFrame(() => { if (state !== 'wait') return; state = 'go'; el.classList.add('go'); text.textContent = 'NOW'; t0 = ph.now(); ph.buzz(30); }));
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state === 'wait') { state = 'done'; text.textContent = 'Too soon'; ph.put({ early: true }); } else if (state === 'go') { state = 'done'; const ms = Math.max(1, ph.now() - t0); text.textContent = `${Math.round(ms)} ms`; ph.put({ ms }); }
    });
    return { el, noClock: true, destroy: cancel };
  },

  stopwatch(ph, d) {
    const t0 = ph.now() - gone(d);
    let done = false;
    let raf;
    const n = h('h1', '0.0');
    const el = h('button.slab', h('p', `Stop at ${d.target / 1000} seconds`), n, h('p', 'Tap to stop'));
    const tick = () => { const s = (ph.now() - t0) / 1000; if (done) return; n.textContent = s < 2 ? s.toFixed(1) : '?'; if (s < 2.1) raf = requestAnimationFrame(tick); };
    tick();
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (done || ph.now() - t0 < 600) return; done = true; ph.put({ ms: ph.now() - t0 }); ph.buzz(); });
    return { el, noClock: true, destroy: () => cancelAnimationFrame(raf) };
  },

  /** Left thumb steers, wherever it lands. Right thumb shoves. */
  stick(ph, d) {
    const FAR = 58; // pixels from the middle to full tilt
    const knob = h('i.knob');
    const base = h('div.base', knob);
    const zone = h('div.zone', base, h('p', 'Steer'));
    const shove = h('button.shove', h('b', 'Shove'));
    const over = h('div.center.over', h('div.face', avatar(ph.me?.avatar || 0, 'sad')), h('h1'), h('p'));
    const el = h('div.pilot', h('h2', d.title), h('div.deck', zone, shove), over);
    let id = null;
    let at = [0, 0];
    let x = 0;
    let y = 0;
    let out = false;
    const steer = drip(33, () => ph.put({ x, y }));
    const show = () => { knob.style.transform = `translate(${x * FAR}px, ${y * FAR}px)`; };
    const set = (nx, ny) => { x = Math.round(nx * 100) / 100; y = Math.round(ny * 100) / 100; show(); steer.poke(); };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null || out) return;
      e.preventDefault();
      id = e.pointerId;
      zone.setPointerCapture(id);
      const r = zone.getBoundingClientRect();
      at = [e.clientX, e.clientY];
      base.style.left = `${e.clientX - r.left}px`;
      base.style.top = `${e.clientY - r.top}px`;
      zone.classList.add('held');
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const [dx, dy] = [e.clientX - at[0], e.clientY - at[1]];
      const m = Math.hypot(dx, dy);
      if (m > FAR) at = [at[0] + dx * (1 - FAR / m), at[1] + dy * (1 - FAR / m)]; // the stick trails after a thumb that wanders
      const k = m < 7 ? 0 : 1 / Math.max(m, FAR);
      set(dx * k, dy * k);
    });
    const lift = (e) => { if (e.pointerId !== id) return; id = null; zone.classList.remove('held'); base.style.left = base.style.top = ''; set(0, 0); };
    zone.addEventListener('pointerup', lift);
    zone.addEventListener('pointercancel', lift);
    shove.addEventListener('pointerdown', (e) => { e.preventDefault(); if (out) return; ph.put({ x, y, shove: 1 }); ph.buzz(); anim(shove, [{ transform: 'scale(.9)' }, { transform: 'none' }], 160); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    const end = (m) => { out = true; el.classList.add('out'); over.querySelector('h1').textContent = m.over; over.querySelector('p').textContent = m.text || ''; pop(over.firstChild); };
    if (d.over) end(d);
    return { el, fb(m) { if (m.over) { end(m); ph.buzz(120); } else if (m.fell) ph.buzz(80); }, resync: () => ph.put({ x, y }) };
  },

  tiles(ph, d) {
    const t0 = ph.now() - gone(d);
    let i = d.done || 0;
    let frozen = 0;
    const board = h('div.tiles');
    const step = h('p');
    const SHAPES = [['a', 'b'], ['sq', 'rd'], ['up', 'dn'], ['b', 'c'], ['rd', 'pill']];
    const draw = () => {
      const b = d.boards[i];
      const [norm, odd] = SHAPES[b.kind];
      step.textContent = `${i + 1} of ${d.boards.length}`;
      board.style.setProperty('--n', b.n);
      board.replaceChildren(...Array.from({ length: b.n * b.n }, (_, k) => h('button', { 'aria-label': 'Tile', onpointerdown(e) { e.preventDefault(); tap(this, k === b.odd); } }, h('i', { class: k === b.odd ? odd : norm }))));
    };
    const tap = (el, right) => {
      if (performance.now() < frozen) return;
      if (!right) { frozen = performance.now() + 900; board.classList.add('frozen'); setTimeout(() => board.classList.remove('frozen'), 900); ph.buzz(60); return; }
      i++;
      ph.put({ n: i, ms: ph.now() - t0 });
      ph.buzz();
      if (i < d.boards.length) draw();
      else board.replaceChildren();
    };
    draw();
    return { el: h('div.stack', h('h2', 'Tap the odd one'), board, step) };
  },

  churn(ph, d) {
    const t0 = ph.now() - gone(d);
    let n = d.done || 0;
    const out = drip(40, () => ph.put({ n, ms: ph.now() - t0 }));
    // Two copies of the same words, so they change colour exactly where the butter reaches.
    const counts = [h('h1'), h('h1')];
    const layers = counts.map((c, k) => h(`div.layer${k ? '.on' : ''}`, c, h('p', 'Tap tap tap')));
    layers[1].ariaHidden = 'true';
    const draw = () => { for (const c of counts) c.textContent = d.goal - n; layers[1].style.clipPath = `inset(${100 - (n / d.goal) * 100}% 0 0 0)`; };
    const el = h('button.slab.churn', layers);
    draw();
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (n >= d.goal) return;
      n++;
      draw();
      for (const c of counts) c.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], 90);
      out.poke();
      if (n >= d.goal) { out.flush(); ph.buzz(50); }
    });
    return { el, expire: out.flush };
  },

  melt(ph, d) {
    let holding = false;
    let over = false;
    let live = false;
    const text = h('h1', 'Hold your thumb here');
    const el = h('button.slab.hold', h('i'), text);
    const cancel = ph.after(d.ready - gone(d), () => { live = true; if (holding) text.textContent = 'Let go before it melts'; else if (!over) { over = true; el.classList.add('no'); text.textContent = 'Too late to join in'; } });
    const down = (e) => { e.preventDefault(); if (over || live) return; try { el.setPointerCapture(e.pointerId); } catch {} holding = true; el.classList.add('down'); text.textContent = 'Keep holding'; ph.put('hold'); ph.buzz(); };
    const up = () => { if (!holding) return; holding = false; el.classList.remove('down'); ph.put('drop'); if (live) over = true; else text.textContent = 'Hold your thumb here'; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return { el, noClock: true, resync() {}, destroy: cancel };
  },
};

const BUCKET = '<svg viewBox="0 0 100 110"><path d="M14 104L26 10H74L86 104Q50 112 14 104Z" fill="#FF7BAC" stroke="#2A1133" stroke-width="5" stroke-linejoin="round"/><path d="M23 34H77L79.500 52H20.500Z" fill="#FFF6E9"/><path d="M26 10H74" stroke="#2A1133" stroke-width="9" stroke-linecap="round"/></svg>';

/** "The Beatles" starts with B as well as T. */
const starts = (text, letter) => { const t = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); return [t, t.replace(/^(the|an?)\s+/i, '')].some((x) => x[0]?.toUpperCase() === letter); };

/** Canvas plus colours, nibs, undo and clear. */
function sketch({ strokes = [], start, more, end, undo, clear }) {
  const canvas = h('canvas', { 'aria-label': 'Drawing area' });
  const ink = new Ink(canvas);
  ink.strokes = strokes.map((s) => ({ ...s, p: [...s.p] }));
  let c = 0;
  let w = 0;
  let id = null;
  let last = null;
  let box = null;
  const pt = (e) => [Math.round(((e.clientX - box.left) / box.width) * 1000), Math.round(((e.clientY - box.top) / box.height) * 1000)].map((n) => Math.max(0, Math.min(1000, n)));
  canvas.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    e.preventDefault();
    id = e.pointerId;
    canvas.setPointerCapture(id);
    box = canvas.getBoundingClientRect();
    last = pt(e);
    const s = { c, w, p: [...last] };
    ink.begin(s);
    start?.(s);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const pts = [];
    const list = e.getCoalescedEvents?.() || [];
    for (const x of list.length ? list : [e]) { const p = pt(x); if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 5) { pts.push(...p); last = p; } }
    if (pts.length) { ink.extend(pts); more?.(pts); }
  });
  const stop = (e) => { if (e.pointerId === id) { id = null; ink.redraw(); end?.(); } };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  const names = ['Dark', 'Pink', 'Gold', 'Green', 'Eraser'];
  const inks = INKS.map((x, i) => h(`button.ink${i === 4 ? '.erase' : ''}`, { 'aria-label': names[i], style: { '--c': x }, onclick: () => { c = i; mark(); } }));
  const nibs = [10, 18, 30].map((x, i) => h('button.nib', { 'aria-label': `Brush ${i + 1}`, onclick: () => { w = i; mark(); } }, h('i', { style: { width: `${x}px`, height: `${x}px` } })));
  const mark = () => { inks.forEach((b, i) => b.classList.toggle('on', i === c)); nibs.forEach((b, i) => b.classList.toggle('on', i === w)); };
  mark();
  const fit = () => ink.size(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
  const watch = new ResizeObserver(fit);
  return {
    ink,
    el: h('div.sketch', h('div.sheet1', canvas), h('div.tools', inks), h('div.tools', nibs, h('button.word', { onclick: () => { ink.strokes.pop(); ink.redraw(); undo?.(); } }, 'Undo'), h('button.word', { onclick: () => { ink.set([]); clear?.(); } }, 'Clear'))),
    enter: () => { fit(); ink.redraw(); watch.observe(canvas); },
    destroy: () => watch.disconnect(),
  };
}
