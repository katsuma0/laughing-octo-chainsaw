import { h, anim, num, calm, SPRING } from './dom.js';
import { Link } from './net.js';
import { avatar } from './avatars.js';
import { PADS } from './pads.js';
import { stayAwake, stir, relax } from './awake.js';

const $ = (s) => document.querySelector(s);
const root = $('#pad');
const header = $('#me');
const clock = $('#clock');
const veil = $('#veil');
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(`rumpus-${k}`)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(`rumpus-${k}`, JSON.stringify(v)); } catch {} },
};

let code = (location.pathname.match(/^\/([a-z]{4})\/?$/i)?.[1] || '').toUpperCase();
let seat = store.get('seat'); // { code, token }
if (code && seat && seat.code !== code) seat = null;
let me = null;
let pad = null; // the mounted pad
let clockAnim = null;
let expire = null;
let asking = null; // the join request we're waiting to hear back about
let sent = []; // answers to the current pad, in case the connection drops before they land

// A clock that stands still while the game is paused.
let stopped = 0;
let skipped = 0;
const later = new Set();
const arm = (t) => { t.at = performance.now(); t.id = setTimeout(() => { later.delete(t); t.fn(); }, t.left); };
const halt = (t) => { clearTimeout(t.id); t.left -= performance.now() - t.at; };

/** What pads can use. */
export const phone = {
  room: { players: [] }, id: null,
  get me() { return this.room.players.find((p) => p.id === this.id); },
  player(id) { return this.room.players.find((p) => p.id === id) || { id, name: '?', avatar: 0 }; },
  put(v) { const m = { t: 'in', key: pad?.key, v }; sent = [...sent.slice(-3), m]; link.send(m); },
  now: () => (stopped || performance.now()) - skipped,
  /** setTimeout on the pausable clock. Returns a cancel function. */
  after(ms, fn) { const t = { left: Math.max(0, ms), at: performance.now(), fn }; later.add(t); if (!stopped) arm(t); return () => { clearTimeout(t.id); later.delete(t); }; },
  cmd: (c, more) => link.send({ t: 'cmd', c, ...more }),
  send: (m) => link.send(m),
  buzz: (ms = 12) => { try { navigator.vibrate?.(ms); } catch {} },
  nope,
};

const link = new Link({
  open() { if (asking) link.send(asking); else if (seat) link.send({ t: 'join', code: seat.code, token: seat.token, resume: true }); },
  message: receive,
  state(on) {
    document.body.classList.toggle('offline', !on);
    if (!on && phone.id) setTimeout(() => { if (document.body.classList.contains('offline')) showVeil('Reconnecting', 'Hang on a second', 'sad'); }, 700);
  },
});

function receive(m) {
  switch (m.t) {
    case 'you':
      seat = { code: m.code, token: m.token };
      store.set('seat', seat);
      phone.id = m.id;
      asking = null;
      if (location.pathname.slice(1).toUpperCase() !== m.code) history.replaceState(null, '', `/${m.code}`);
      hideVeil();
      stayAwake();
      break;
    case 'nojoin':
      asking = null;
      if (m.why === 'gone' || m.why === 'code') { if (seat) { seat = null; store.set('seat', null); } if (m.why === 'code') code = ''; }
      phone.id = null;
      joinForm(m.text);
      break;
    case 'room': phone.room = m; drawHeader(); pad?.view.room?.(); break;
    case 'pad': stir(); setPad(m); break;
    case 'fb': pad?.view.fb?.(m); break;
    case 'pick': pad?.view.pick?.(m.i); break;
    case 'nope': nope(m.text); pad?.view.refused?.(); break;
    case 'pause': paused(m.on, m.left); break;
    case 'tv': if (m.on) hideVeil(); else showVeil('TV went quiet', 'Waiting for the laptop to come back', 'doze'); break;
    case 'replaced': link.stop(); relax(); showVeil('Moved', 'You’re playing in another tab', 'happy'); break;
    case 'bye':
      seat = null; store.set('seat', null); phone.id = null; pad = null;
      relax();
      joinForm('You left the room.');
      break;
  }
}

// ---------------------------------------------------------------- joining
function joinForm(note) {
  header.hidden = clock.hidden = true;
  hideVeil();
  setBg('green');
  pad = null;
  const known = Boolean(code);
  const codeIn = h('input.code', { id: 'code', type: 'text', maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'next', placeholder: 'ABCD', value: code });
  const nameIn = h('input', { id: 'name', type: 'text', maxLength: 12, autocomplete: 'off', autocapitalize: 'words', spellcheck: false, enterKeyHint: 'go', placeholder: 'Your name', value: store.get('name') || '' });
  codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z]/g, ''); if (codeIn.value.length === 4) nameIn.focus(); });
  const go = h('button.cta', { type: 'submit' }, 'Join');
  const form = h('form', {
    onsubmit(e) {
      e.preventDefault();
      const c = codeIn.value.trim().toUpperCase();
      const name = nameIn.value.trim();
      if (c.length !== 4) { nope('The code is four letters'); codeIn.focus(); return; }
      if (!name) { nope('Type your name first'); nameIn.focus(); return; }
      if (asking) return;
      code = c;
      store.set('name', name);
      const old = store.get('seat');
      asking = { t: 'join', code: c, name, token: old?.code === c ? old.token : undefined };
      link.send(asking); // if the line isn't up yet, it goes the moment it is
      go.textContent = 'Joining';
      stayAwake();
      nameIn.blur();
    },
  }, h('label', { htmlFor: 'code', class: known ? 'known' : '' }, 'Room code', codeIn), h('label', { htmlFor: 'name' }, 'Name', nameIn), go);
  const view = h('div.join', h('h1.word', ...[...'RUMPUS'].map((c, i) => h('span', { style: { '--i': i } }, c))), form);
  if (!matchMedia('(pointer: coarse)').matches) view.append(h('a.host', { href: '/tv' }, 'Host a game on this screen'));
  root.replaceChildren(view);
  if (note) nope(note);
}

// ---------------------------------------------------------------- pads
const COLOURS = { green: '#0B6E58', pink: '#FF7BAC', gold: '#FFB31A', ink: '#2A1133', paper: '#FFF6E9' };
const surface = () => document.body.className.match(/on-(\w+)/)[1];
let tap = { x: 38, y: 32, at: -1e9 };
addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { capture: true, passive: true });

/** Change the background. The new colour pours out of wherever you just tapped, or out of your own face. */
function setBg(bg) {
  const was = surface();
  if (!bg || bg === was) return;
  document.body.className = document.body.className.replace(/on-\w+/, `on-${bg}`);
  $('meta[name=theme-color]').content = COLOURS[bg];
  if (calm) return;
  document.querySelector('.flood')?.remove();
  const from = performance.now() - tap.at < 1500 ? tap : { x: 38, y: 32 };
  const at = `at ${from.x}px ${from.y}px`;
  const flood = h('div.flood');
  document.body.style.backgroundColor = COLOURS[was];
  document.body.prepend(flood);
  anim(flood, [{ clipPath: `circle(0px ${at})` }, { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px ${at})` }], { duration: 420, easing: 'cubic-bezier(.4,0,.3,1)' })
    .onfinish = () => { flood.remove(); if (!document.querySelector('.flood')) document.body.style.backgroundColor = ''; };
}

/** Old controls lift away as the new ones spring up. The new ones work from the first instant. */
function swap(el, type, was) {
  const old = root.firstElementChild;
  const talking = type === 'wait' && root.className === 'p-wait' && surface() === was;
  document.querySelector('.ghost')?.remove();
  if (old && !calm && !talking) {
    const box = root.getBoundingClientRect();
    const ghost = h('div.ghost', { class: `${root.className} on-${was}`, style: { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` } }, old);
    ghost.inert = true;
    document.body.append(ghost);
    anim(ghost, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-34px) scale(.96)', opacity: 0 }], { duration: 130, easing: 'cubic-bezier(.4,0,.8,.4)' }).onfinish = () => ghost.remove();
  }
  root.className = `p-${type}`;
  root.replaceChildren(el);
  root.scrollTop = 0;
  if (talking) { // one message after another: your face stays put and says the next thing
    anim(el.querySelector('.face'), [{ transform: 'scale(1.06, .92)' }, { transform: 'none' }], { duration: 480, easing: SPRING });
    el.querySelectorAll('h1, p').forEach((x, i) => anim(x, [{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, delay: i * 50, fill: 'backwards' }));
    return true;
  }
  anim(el, [{ transform: 'translateY(46px)' }, { transform: 'none' }], { duration: 460, easing: SPRING, fill: 'backwards' });
  anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: old && !calm ? 60 : 0, fill: 'backwards' });
  return false;
}

function setPad(m) {
  hideVeil();
  if (pad && pad.key === m.key) { // we dropped out for a moment and the game is still waiting on us
    setClock(m);
    if (pad.view.resync) pad.view.resync(m); else sent.forEach((x) => link.send(x));
    return;
  }
  pad?.view.destroy?.();
  sent = [];
  const was = surface();
  setBg(m.bg);
  header.hidden = false;
  drawHeader();
  const view = (PADS[m.type] || PADS.wait)(phone, m);
  pad = { key: m.key, view };
  if (!swap(view.el, m.type, was)) view.enter?.();
  setClock(m);
}

function setClock(m) {
  clockAnim?.cancel();
  clearTimeout(expire);
  clockAnim = null;
  const timed = m.ms > 0 && !pad.view.noClock;
  clock.hidden = !timed;
  if (!m.ms) return;
  if (timed) clockAnim = clock.firstElementChild.animate([{ transform: `scaleX(${m.left / m.ms})` }, { transform: 'scaleX(0)' }], { duration: m.left, easing: 'linear', fill: 'both' });
  expireIn(m.left);
}
function expireIn(left) {
  clearTimeout(expire);
  const mine = pad;
  expire = setTimeout(() => { if (pad === mine) mine.view.expire?.(); }, left);
}

function paused(on, left) {
  if (on && !stopped) { stopped = performance.now(); later.forEach(halt); }
  if (!on && stopped) { skipped += performance.now() - stopped; stopped = 0; later.forEach(arm); }
  if (on) { clockAnim?.pause(); clearTimeout(expire); showVeil('Paused', phone.me?.vip ? 'Tap your face to carry on' : 'Back in a moment', 'doze'); } else {
    hideVeil();
    if (clockAnim?.playState === 'paused') clockAnim.play();
    if (left) expireIn(left);
  }
  document.body.classList.toggle('paused', on);
}

// ---------------------------------------------------------------- header, with the host's controls tucked behind it
function drawHeader() {
  const p = phone.me;
  if (!p) return;
  if (header.dataset.a !== String(p.avatar)) { header.dataset.a = p.avatar; header.replaceChildren(h('button.f', { onclick: controls, 'aria-label': 'Game controls' }, avatar(p.avatar)), h('b'), h('span.score')); }
  header.children[1].textContent = p.name;
  header.children[2].textContent = p.score ? num(p.score) : '';
  header.classList.toggle('vip', p.vip);
}

function controls() {
  document.querySelector('.sheet')?.remove();
  const p = phone.me;
  if (!p) return;
  const busy = pad && !['lobby', 'menu', 'over'].includes(root.className.slice(2));
  const isPaused = document.body.classList.contains('paused');
  const close = () => sheet.remove();
  const item = (text, fn) => h('button', { onclick: () => { fn(); close(); } }, text);
  const sheet = h('div.sheet', { onclick: (e) => { if (e.target === sheet) close(); } }, h('div',
    p.vip && busy && [item(isPaused ? 'Carry on' : 'Pause', () => phone.cmd('pause')), item('Skip ahead', () => phone.cmd('skip')), item('End this game', () => phone.cmd('quit'))],
    item('Leave the room', () => phone.send({ t: 'leave' })), h('button.plain', { onclick: close }, 'Close')));
  document.body.append(sheet);
  anim(sheet.firstChild, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320 });
}

// ---------------------------------------------------------------- messages
function showVeil(title, text, mood) {
  const p = phone.me;
  const face = p && h('button.f', { onclick: () => { if (p.vip && document.body.classList.contains('paused')) controls(); } }, avatar(p.avatar, mood));
  veil.hidden = false;
  veil.replaceChildren(...[face, h('h1', title), h('p', text)].filter(Boolean));
  if (face) anim(face, [{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 480, easing: SPRING });
}
function hideVeil() { veil.hidden = true; }

let nopeTimer;
export function nope(text) {
  document.querySelector('.nope')?.remove();
  const el = h('div.nope', { role: 'alert' }, text);
  document.body.append(el);
  anim(el, [{ transform: 'translateY(-150%)' }, { transform: 'none' }], { duration: 350, easing: SPRING });
  clearTimeout(nopeTimer);
  nopeTimer = setTimeout(() => el.remove(), 2600);
}

// Every tap is a chance to keep the screen on, in case the last attempt was turned down.
const keepOn = () => { if (phone.id) stayAwake(); };
for (const kind of ['touchend', 'click', 'keydown']) addEventListener(kind, keepOn, { capture: true, passive: true });
document.addEventListener('visibilitychange', keepOn);
// Fit above the on-screen keyboard instead of hiding behind it.
const squeeze = () => {
  document.body.style.height = `${visualViewport.height}px`;
  document.body.classList.toggle('short', visualViewport.height < 440);
  scrollTo(0, 0);
  if (root.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: 'center' });
};
if (window.visualViewport) { visualViewport.addEventListener('resize', squeeze); squeeze(); }
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

if (!seat) joinForm();
