import { h, svg, anim, calm, SPRING, OUT, num } from './dom.js';
import { Link } from './net.js';
import { avatar, setMood } from './avatars.js';
import { sfx, unlock, toggleMute, isMuted } from './sfx.js';
import { SCENES } from './scenes/index.js';
import { freeze } from './scenes/kit.js';
import { wipe, clearAway } from './wipes.js';
import { stayAwake, stir } from './awake.js';

const $ = (s) => document.querySelector(s);
const stageEl = $('#stage');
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
  /** How much of this scene's clock has gone, 0 to 1, or null if it hasn't got one. Stands still while paused. */
  spent() { return stage?.timer ? 1 - Math.max(0, stage.paused ? pausedLeft : endsAt - performance.now()) / stage.ms : null; },
};

const HOUR = 60 * 60_000;
let link = null;
let stage = null; // latest stage message
let scene = null; // mounted scene
let bg = 'green';
let late = false; // just connected, so the next scene may already be half way through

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
      late = true;
      sessionStorage.setItem('rumpus-host', JSON.stringify({ code: m.code, token: m.token }));
      break;
    case 'address': tv.address = m; scene?.address?.(); break;
    case 'room': stir(HOUR); room(m); break;
    case 'stage': stir(HOUR); setStage(m); break;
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
  const same = scene && stage && (m.key === stage.key || (m.sid && m.sid === stage.sid && m.scene === stage.scene));
  const old = stage;
  stage = m;
  timer(m);
  if (same) {
    const patch = {};
    for (const k of Object.keys(m)) if (JSON.stringify(m[k]) !== JSON.stringify(old[k])) patch[k] = m[k];
    for (const k of Object.keys(old)) if (!(k in m)) patch[k] = undefined;
    scene.update?.(stage, patch);
  } else {
    mount(m);
    if (late) scene.update?.(stage, stage);
  }
  late = false;
  peek(m);
  done(m.done || [], true);
  const inGame = !['lobby', 'menu', 'podium'].includes(m.scene);
  document.body.classList.toggle('playing', inGame);
  chip.hidden = m.scene !== 'menu' || !tv.room.code;
  chip.textContent = `Join: ${tv.address?.short || ''}  ${tv.room.code || ''}`;
  paused(m.paused, m.left);
}

function mount(m) {
  const prev = scene?.el;
  const litter = prev ? [prev] : [];
  let t = 0;
  scene?.destroy?.();
  if (prev) {
    prev.classList.add('leaving');
    if (m.bg !== bg) {
      const w = wipe(stageEl, m.bg, m.game);
      litter.push(w.box);
      t = w.ms;
      sfx.whoosh();
    } else t = clearAway(prev);
  }
  bg = m.bg;
  document.body.className = document.body.className.replace(/on-\w+/, `on-${bg}`);
  scene = (SCENES[m.scene] || SCENES.card)(tv, m);
  scene.el.classList.add('scene', `s-${m.scene}`, `on-${bg}`);
  stageEl.append(scene.el);
  // The new scene waits on top, unseen, until the old one is covered.
  if (t) anim(scene.el, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: t, easing: 'linear', fill: 'backwards' });
  setTimeout(() => litter.forEach((el) => el.remove()), t + 80);
  scene.enter?.(t);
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
let pausedLeft = 0;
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
  if (on) pausedLeft = left || 0;
  freeze(Boolean(on));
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
document.addEventListener('visibilitychange', () => { if (link) stayAwake(); });
const go = h('button.cta', { onclick: begin }, sessionStorage.getItem('rumpus-host') ? 'Carry on' : 'Open the room');
splash.append(
  h('div.cast', ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => h('div', { style: { '--i': i } }, avatar(i, i % 3 ? 'idle' : 'happy')))),
  h('h1.word', ...[...'RUMPUS'].map((c, i) => h('span', { style: { '--i': i } }, c))),
  h('p', 'A party game for one big screen and a sofa full of phones'), go,
);
go.focus();
function begin() {
  unlock();
  stayAwake();
  if (!new URLSearchParams(location.search).has('window')) document.documentElement.requestFullscreen?.().catch(() => {});
  sfx.good();
  anim(splash, [{ transform: 'none' }, { transform: 'translateY(-100%)' }], { duration: 600, easing: 'cubic-bezier(.6,0,.3,1)' }).onfinish = () => splash.remove();
  open();
}
