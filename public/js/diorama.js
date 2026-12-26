import { h, svg, anim, drop, calm } from './dom.js';
import { avatar, setMood } from './avatars.js';
import { backdrop } from './sets.js';
import { pic } from './pictures.js';
import { I, W, P, G, E } from './shapes.js';

// Little puppet scenes: a backdrop with the players' own characters standing in it, dressed for the part.
// Everything is in rem, measured on a 192 x 108 stage with the floor at 92.

const shape = (d, fill, extra = '') => `<path d="${d}" fill="${W}" stroke="${W}" stroke-width="14" stroke-linejoin="round"/><path d="${d}" fill="${fill}" stroke="${I}" stroke-width="5" stroke-linejoin="round"/>${extra}`;
const line = (d, c = I, w = 5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, q, f, edge = true) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"${edge ? ` stroke="${I}" stroke-width="5"` : ''}/>`;

// Drawn round 0,0, which sits just below the top of the head.
const HATS = {
  chef: shape('M-23 6V-15Q-40 -18 -35 -34Q-29 -47 -14 -43Q0 -58 14 -43Q29 -47 35 -34Q40 -18 23 -15V6Q0 1 -23 6Z', W, line('M-22 -5Q0 -10 22 -5')),
  crown: shape('M-28 6L-34 -28L-14 -12L0 -37L14 -12L34 -28L28 6Q0 0 -28 6Z', G, dot(0, -6, 4, P, false)),
  wizard: shape('M-42 8Q0 -4 42 8Q38 -4 24 -8L10 -58Q4 -68 -4 -58L-24 -8Q-38 -4 -42 8Z', E, `<path d="M0 -42L4 -33L14 -32L6 -26L9 -16L0 -22L-9 -16L-6 -26L-14 -32L-4 -33Z" fill="${G}"/>`),
  tophat: shape('M-40 6Q0 16 40 6Q38 -4 24 -7V-46Q0 -52 -24 -46V-7Q-38 -4 -40 6Z', I, `<path d="M-24 -18Q0 -13 24 -18V-9Q0 -4 -24 -9Z" fill="${P}"/>`),
  cap: shape('M-31 0Q-40 -24 -20 -31Q0 -36 20 -31Q40 -24 31 0Q44 4 41 11Q0 0 -41 11Q-44 4 -31 0Z', E, dot(0, -16, 6, G)),
  beret: shape('M-35 4Q-46 -16 -14 -24Q25 -31 38 -10Q41 3 28 6Q0 -4 -35 4Z', P, line('M5 -27L9 -36')),
  straw: shape('M-50 7Q0 18 50 7Q42 -5 25 -5Q23 -32 0 -32Q-23 -32 -25 -5Q-42 -5 -50 7Z', G, `<path d="M-25 -14Q0 -9 25 -14V-4Q0 2 -25 -4Z" fill="${P}"/>`),
  flowers: [[-24, 1, P], [24, 1, P], [-9, -7, G], [9, -7, W]].map(([x, y, f]) => dot(x, y, 10, f) + dot(x, y, 2.5, I, false)).join(''),
  alien: line('M-9 6Q-14 -18 -26 -30M9 6Q14 -18 26 -30', W, 13) + line('M-9 6Q-14 -18 -26 -30M9 6Q14 -18 26 -30') + dot(-26, -31, 8, G) + dot(26, -31, 8, G),
  beanie: shape('M-32 9Q-35 -30 0 -33Q35 -30 32 9Q0 1 -32 9Z', I, `<path d="M-32 9Q0 1 32 9L31 -5Q0 -12 -31 -5Z" fill="${P}" stroke="${I}" stroke-width="4"/>`),
  knight: `<path d="M0 -32Q-6 -60 24 -56Q42 -50 36 -30Q22 -46 0 -32Z" fill="${P}" stroke="${I}" stroke-width="5" stroke-linejoin="round"/>${shape('M-36 15Q-40 -31 0 -35Q40 -31 36 15Q0 3 -36 15Z', W, line('M-20 -4H20M-14 -15H14'))}`,
  party: shape('M-25 6Q0 13 25 6L4 -50Q0 -56 -4 -50Z', P, line('M-15 -14L14 -4', G, 6) + dot(0, -54, 7, W)),
};
// Drawn over the whole 100 x 100 face instead.
const WORN = {
  helmet: `<circle cx="50" cy="52" r="57" fill="none" stroke="${I}" stroke-width="13"/><circle cx="50" cy="52" r="57" fill="none" stroke="${W}" stroke-width="6"/><path d="M14 30A44 44 0 0 1 32 12" stroke="${W}" stroke-width="6" stroke-linecap="round" fill="none"/>${line('M50 -7V-20')}${dot(50, -24, 6, P)}`,
  headset: `${line('M8 52A42 42 0 0 1 92 52', W, 15)}${line('M8 52A42 42 0 0 1 92 52', I, 7)}<rect x="-1" y="40" width="16" height="27" rx="7" fill="${P}" stroke="${I}" stroke-width="5"/><rect x="85" y="40" width="16" height="27" rx="7" fill="${P}" stroke="${I}" stroke-width="5"/>${line('M93 66Q92 82 72 81')}${dot(70, 80, 5, G)}`,
  mirror: `${line('M16 31Q50 14 84 31', I, 13)}${line('M16 31Q50 14 84 31', W, 5)}${dot(50, 20, 13, W)}${dot(50, 20, 3.5, I, false)}`,
  bowtie: `<path d="M50 91L30 81V103L50 93L70 103V81Z" fill="${P}" stroke="${I}" stroke-width="5" stroke-linejoin="round"/>${dot(50, 92, 5, G)}`,
  tie: `<path d="M43 82H57L54 92L62 116L50 126L38 116L46 92Z" fill="${P}" stroke="${I}" stroke-width="5" stroke-linejoin="round"/>`,
};
const TOPS = [8, 5, 13, 12, 9, 11, 9, 6]; // where each character's head starts

/** Dress a character. Returns the avatar with its costume drawn on. */
export function dressed(a, hat, mood = 'idle') {
  const el = avatar(a, mood);
  if (!hat) return el;
  const g = HATS[hat] ? `<g class="hat" transform="translate(50 ${TOPS[a % TOPS.length] + 7})">${HATS[hat]}</g>` : `<g class="hat">${WORN[hat] || ''}</g>`;
  el.append(...svg(`<svg>${g}</svg>`).childNodes);
  return el;
}
export const HAT_NAMES = [...Object.keys(HATS), ...Object.keys(WORN)];

// Limbs carry the same pale edge as the body, so they show up on a dark floor.
const limb = (d, cls, hand = '') => svg(`<svg class="${cls}" viewBox="0 0 20 20">${line(d, W, 4.4)}${line(d, I, 2.6)}${hand}</svg>`);
const LEGS = () => [limb('M7 2V16.500H9.500', 'leg one'), limb('M13 2V16.500H15.500', 'leg two')];
const ARM = (cls) => { const [a, b, c] = cls === 'l' ? [17, 7, 6] : [3, 13, 14]; return limb(`M${a} 3L${b} 12`, `limb ${cls}`, `<circle cx="${c}" cy="13" r="3.600" fill="${W}"/><circle cx="${c}" cy="13" r="2.500" fill="${W}" stroke="${I}" stroke-width="1.100"/>`); };

const SPOTS = { 1: [96], 2: [60, 132], 3: [44, 96, 148], 4: [34, 75, 117, 158] };

/**
 * cast: [{ a: avatar number, hat, hold: picture id, mood, x, lean, size, up }]
 * props: [[picture id, x, y, size, turn], ...] with x, y at the bottom middle of the picture
 */
export function diorama({ set, cast = [], props = [] }) {
  const spots = SPOTS[cast.length] || SPOTS[4];
  const actors = cast.map((c, i) => {
    const x = c.x ?? spots[i];
    const left = x > 96; // look towards the middle
    const av = dressed(c.a, c.hat, c.mood);
    const look = av.querySelector('.face');
    if (cast.length > 1) look.style.transform = `translateX(${left ? -5 : 5}px)`;
    const inner = h('div.puppet', LEGS(), ARM('l'), ARM('r'), h('div.f', av), c.hold && h('div.held', pic(c.hold, { bare: true })));
    const el = h(`div.actor${left ? '.left' : ''}`, { style: { left: `${x}rem`, '--s': c.size || 1, '--lean': `${c.lean || 0}deg`, '--up': `${c.up || 0}rem` } }, inner);
    let flap = null;
    const hush = () => { clearInterval(flap); flap = null; el.classList.remove('talking'); setMood(av, c.mood || 'idle'); };
    return {
      el, inner, x, av,
      /** Move the mouth for a while. */
      talk(ms) {
        hush();
        el.classList.add('talking');
        let open = false;
        const t0 = performance.now();
        flap = setInterval(() => { if (performance.now() - t0 > ms) { hush(); return; } open = !open || Math.random() < 0.2; setMood(av, open ? 'talk' : 'hum'); }, 95);
      },
      hush,
      mood(m) { hush(); setMood(av, m); },
      enter(delay = 0) { anim(el, [{ transform: `translateX(${left ? 110 : -110}rem)` }, { transform: 'none' }], { duration: 900, delay, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'backwards' }); if (!calm) anim(inner, [{ rotate: '-5deg' }, { rotate: '5deg' }], { duration: 150, delay, iterations: 6, direction: 'alternate', easing: 'ease-in-out' }).onfinish = (e) => e.target.cancel?.(); },
      hop() { anim(inner, [{ transform: 'none' }, { transform: 'translateY(-4rem)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); },
    };
  });
  const bits = props.map(([id, x, y, size = 18, turn = 0]) => h('div.thing', { style: { left: `${x - size / 2}rem`, bottom: `${108 - y}rem`, width: `${size}rem`, height: `${size}rem`, rotate: `${turn}deg` } }, pic(id, { bare: true })));
  const el = h('div.diorama', backdrop(set), h('div.boards', bits, actors.map((a) => a.el)));
  return { el, actors, props: bits, land(t = 0) { actors.forEach((a, i) => drop(a.inner, t + i * 90, 70)); }, stop() { actors.forEach((a) => a.hush()); } };
}
