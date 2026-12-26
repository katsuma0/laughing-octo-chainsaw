import { h, svg, anim, SPRING } from '../dom.js';
import { avatar } from '../avatars.js';
import { Ink } from '../ink.js';

// Bits and pieces most scenes share.
export const face = (tv, id, mood) => avatar(tv.player(id).avatar, mood);
export const who = (tv, id, mood) => h('div.who', h('div.f', face(tv, id, mood)), h('span', tv.player(id).name));
export const mini = (tv, id, mood) => h('div.mini', { title: tv.player(id).name }, face(tv, id, mood));

// Timers that stand still while the game is paused.
const waiting = new Set();
let still = false;
const arm = (t) => { t.at = performance.now(); t.id = setTimeout(() => { waiting.delete(t); t.fn(); }, t.left); };
export const later = () => {
  const mine = [];
  return {
    at(ms, fn) { const t = { left: Math.max(0, ms), fn }; mine.push(t); waiting.add(t); if (!still) arm(t); },
    clear() { mine.forEach((t) => { clearTimeout(t.id); waiting.delete(t); }); mine.length = 0; },
  };
};
/** Pause or resume everything that moves on the TV. */
export function freeze(on) {
  if (on === still) return;
  still = on;
  for (const t of waiting) if (on) { clearTimeout(t.id); t.left -= performance.now() - (t.at || performance.now()); } else arm(t);
  if (on) held = document.querySelector('#stage').getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
  held.forEach((a) => (on ? a.pause() : a.play()));
  if (!on) held = [];
}
let held = [];

export function picture(strokes, replay = true) {
  const canvas = h('canvas');
  const el = h('div.art', canvas);
  const ink = new Ink(canvas);
  ink.size(900);
  return { el, ink, play() { if (strokes) replay ? ink.replay(strokes) : ink.set(strokes); } };
}

export function confetti(root, n = 70) {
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

export const chars = (text, cls = '') => h(`h1.chars${cls}`, { 'aria-label': text }, ...text.split(' ').map((w) => h('span.w', ...[...w].map((c) => h('span', c)))).flatMap((w, i) => (i ? [' ', w] : [w])));
export const popChars = (el, delay = 0, step = 28) => el.querySelectorAll('.w > span').forEach((c, i) => anim(c, [{ transform: 'translateY(.5em) scale(0)' }, { transform: 'none' }], { duration: 620, delay: delay + i * step, easing: SPRING }));
