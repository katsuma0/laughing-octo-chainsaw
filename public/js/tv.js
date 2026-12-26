import { h, svg, anim, calm, SPRING, OUT, num } from './dom.js';
import { Link } from './net.js';
import { avatar, setMood } from './avatars.js';
import { sfx, unlock, toggleMute, isMuted } from './sfx.js';
import { SCENES } from './scenes.js';

const $ = (s) => document.querySelector(s);
const stageEl = $('#stage');
const wipes = $('#wipes');
const peekEl = $('#peek');
const timerEl = $('#timer');
const chip = $('#chip');
const overlay = $('#overlay');

/** Everything a scene can use. */
export const tv = {
  games: [], room: { players: [] }, address: null, pings: {}, sfx,
  get players() { return this.room.players; },
  player(id) { return this.players.find((p) => p.id === id) || { id, name: '?', avatar: 0 }; },
  send: (m) => link?.send(m),
};

let link = null;
let stage = null; // latest stage message
let scene = null; // mounted scene
let bg = 'green';

// ---------------------------------------------------------------- connection
function open() {
  link = new Link({
    open() {
      const saved = JSON.parse(sessionStorage.getItem('rumpus-host') || 'null');
      link.send({ t: 'host', origin: location.origin, ...saved });
    },
    message: receive,
    state(on) { if (!on) showOverlay('Reconnecting', 'Lost the game server. Is it still running?'); else hideOverlay(); },
  });
}

function receive(m) {
  switch (m.t) {
    case 'hosting':
      tv.games = m.games;
      sessionStorage.setItem('rumpus-host', JSON.stringify({ code: m.code, token: m.token }));
      break;
    case 'address': tv.address = m; scene?.address?.(); break;
    case 'room': room(m); break;
    case 'stage': setStage(m); break;
    case 'patch':
      if (!stage || m.key !== stage.key) return;
      Object.assign(stage, m.d);
      scene?.update?.(stage, m.d);
      break;
    case 'done': done(m.ids); break;
    case 'closed': closed(); break;
    case 'pings': tv.pings = m.v; scene?.pings?.(); break;
    case 'pause': paused(m.on, m.left); break;
    case 'ink': scene?.ink?.(m); break;
    case 'fx':
      if (m.k === 'need') toast(`That one needs ${m.n} players`);
      scene?.fx?.(m);
      break;
    case 'replaced': link.stop(); showOverlay('Moved', 'This room is open in another window.'); break;
  }
}

function room(m) {
  const before = tv.room.players;
  tv.room = m;
  document.title = `Rumpus ${m.code}`;
  const fresh = m.players.filter((p) => !before.some((q) => q.id === p.id));
  scene?.room?.(fresh);
  for (const el of peekEl.children) {
    const p = m.players.find((q) => q.id === el.dataset.id);
    el.classList.toggle('off', !p?.on);
  }
}

// ---------------------------------------------------------------- changing scenes
function setStage(m) {
  const same = scene && stage && m.sid && m.sid === stage.sid && m.scene === stage.scene;
  const old = stage;
  stage = m;
  timer(m);
  if (same) {
    const patch = {};
    for (const k of Object.keys(m)) if (JSON.stringify(m[k]) !== JSON.stringify(old[k])) patch[k] = m[k];
    for (const k of Object.keys(old)) if (!(k in m)) patch[k] = undefined;
    scene.update?.(stage, patch);
  } else mount(m);
  peek(m);
  done(m.done || [], true);
  const inGame = !['lobby', 'menu', 'podium'].includes(m.scene);
  document.body.classList.toggle('playing', inGame);
  chip.hidden = m.scene !== 'menu' || !tv.room.code;
  chip.textContent = `Join: ${tv.address?.short || ''}  ${tv.room.code || ''}`;
  paused(m.paused, m.left);
}

function mount(m) {
  const prev = scene;
  if (prev) {
    prev.destroy?.();
    const gone = prev.el;
    gone.classList.add('leaving');
    anim(gone, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: 200, easing: 'ease-in' }).onfinish = () => gone.remove();
    setTimeout(() => gone.remove(), 400);
  }
  const make = SCENES[m.scene] || SCENES.card;
  if (m.bg !== bg || !prev) wipe(m.bg, Boolean(prev));
  scene = make(tv, m);
  scene.el.classList.add('scene', `s-${m.scene}`);
  if (prev) anim(scene.el, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: 160 });
  stageEl.append(scene.el);
  scene.enter?.(prev ? 200 : 0);
}

/** A flat disc of the next colour rolls over the old one. */
function wipe(next, animate) {
  bg = next;
  document.body.className = document.body.className.replace(/on-\w+/, `on-${next}`);
  const disc = h(`i.on-${next}`);
  wipes.append(disc);
  const clear = () => { while (wipes.firstChild && wipes.firstChild !== disc) wipes.firstChild.remove(); disc.classList.add('full'); disc.getAnimations().forEach((a) => a.cancel()); };
  if (!animate || calm) { clear(); return; }
  sfx.whoosh();
  const corners = [['0%', '100%'], ['100%', '100%'], ['50%', '100%'], ['100%', '0%']];
  const [x, y] = corners[Math.floor(Math.random() * corners.length)];
  disc.style.left = x;
  disc.style.top = y;
  anim(disc, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)' }).onfinish = clear;
}

// ---------------------------------------------------------------- the crowd along the bottom edge
let leaving = null;
/** Everyone has answered. Freeze the clock, give the last hop a moment, then clear the crowd. */
function closed() {
  if (stage) Object.assign(stage, { timer: false, open: false });
  timer({ timer: false });
  clearTimeout(leaving);
  leaving = setTimeout(() => { peekEl.classList.remove('show'); document.body.classList.remove('crowded'); }, 520);
}

function peek(m) {
  const show = m.open && m.who?.length && !scene?.noPeek;
  clearTimeout(leaving);
  peekEl.classList.toggle('show', Boolean(show));
  document.body.classList.toggle('crowded', Boolean(show));
  if (!show) return;
  peekEl.replaceChildren(...m.who.map((id, i) => {
    const p = tv.player(id);
    const el = h('div.peeker', { 'data-id': id, class: p.on === false ? 'off' : '' }, h('div.body', avatar(p.avatar)), h('span', p.name));
    anim(el, [{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 600, delay: 350 + i * 60, easing: SPRING, fill: 'backwards' });
    return el;
  }));
}

function done(ids, quiet) {
  if (stage) stage.done = ids;
  for (const el of peekEl.children) {
    const is = ids.includes(el.dataset.id);
    if (is && !el.classList.contains('done')) {
      el.classList.add('done');
      setMood(el.querySelector('.av'), 'happy');
      if (!quiet) sfx.lock(ids.length - 1);
    }
  }
  scene?.done?.(ids);
}

// ---------------------------------------------------------------- clock
const bar = timerEl.querySelector('i');
const count = timerEl.querySelector('b');
let barAnim = null;
let endsAt = 0;
let lastSec = null;
function timer(m) {
  barAnim?.cancel();
  barAnim = null;
  timerEl.hidden = !m.timer;
  if (!m.timer) return;
  endsAt = performance.now() + m.left;
  lastSec = null;
  timerEl.classList.remove('low');
  barAnim = bar.animate([{ transform: `scaleX(${m.left / m.ms})` }, { transform: 'scaleX(0)' }], { duration: m.left, easing: 'linear', fill: 'both' });
}
setInterval(() => {
  if (!stage?.timer || stage.paused) return;
  const s = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
  if (s === lastSec) return;
  lastSec = s;
  count.textContent = s;
  timerEl.classList.toggle('low', s <= 10);
  if (s <= 5 && s > 0) { sfx.tick(); anim(count, [{ transform: 'scale(1.35)' }, { transform: 'none' }], 400); }
}, 100);

function paused(on, left) {
  if (stage) stage.paused = on;
  document.body.classList.toggle('paused', Boolean(on));
  $('[data-c=pause]').textContent = on ? 'Resume' : 'Pause';
  if (on) {
    barAnim?.pause();
    if (link?.ws?.readyState === 1) showOverlay('Paused', 'Press space to carry on');
  } else {
    if (left) endsAt = performance.now() + left;
    if (barAnim?.playState === 'paused') barAnim.play();
    hideOverlay();
  }
}

// ---------------------------------------------------------------- overlays and controls
function showOverlay(title, text) {
  overlay.hidden = false;
  overlay.replaceChildren(h('div', h('h1', title), h('p', text)));
}
function hideOverlay() { overlay.hidden = true; }

let toastTimer;
export function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = h('div.toast', text);
  document.body.append(el);
  anim(el, [{ transform: 'translate(-50%,-150%)' }, { transform: 'translate(-50%,0)' }], { duration: 500, easing: SPRING });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2600);
}

function act(c) {
  if (c === 'mute') { $('[data-c=mute]').textContent = toggleMute() ? 'Sound off' : 'Sound on'; return; }
  if (c === 'full') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); return; }
  if (c === 'quit' && !$('[data-c=quit]').classList.contains('sure')) {
    const b = $('[data-c=quit]');
    b.classList.add('sure');
    b.textContent = 'Really end it?';
    setTimeout(() => { b.classList.remove('sure'); b.textContent = 'End game'; }, 2500);
    return;
  }
  link?.send({ t: 'cmd', c });
}
$('[data-c=mute]').textContent = isMuted() ? 'Sound off' : 'Sound on';
$('#controls').addEventListener('click', (e) => { const c = e.target.dataset.c; if (c) { act(c); e.target.blur(); } });

let idle;
addEventListener('pointermove', () => {
  document.body.classList.add('mouse');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.remove('mouse'), 2500);
});
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !link) return;
  if (scene?.key?.(e.key)) { e.preventDefault(); return; }
  if (e.key === ' ') { e.preventDefault(); act('pause'); }
  else if (e.key === 'ArrowRight') act('skip');
  else if (e.key === 'f' || e.key === 'F') act('full');
  else if (e.key === 'm' || e.key === 'M') act('mute');
});

// ---------------------------------------------------------------- opening screen
const splash = $('#splash');
const go = h('button.cta', { onclick: begin }, 'Open the room');
splash.append(
  h('div.cast', ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => h('div', { style: { '--i': i } }, avatar(i, i % 3 ? 'idle' : 'happy')))),
  h('h1.word', ...[...'RUMPUS'].map((c, i) => h('span', { style: { '--i': i } }, c))),
  h('p', 'A party game for one big screen and a sofa full of phones'), go,
);
go.focus();
function begin() {
  unlock();
  if (!new URLSearchParams(location.search).has('window')) document.documentElement.requestFullscreen?.().catch(() => {});
  sfx.good();
  anim(splash, [{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 600, easing: 'cubic-bezier(.6,0,.3,1)' }).onfinish = () => splash.remove();
  open();
}
