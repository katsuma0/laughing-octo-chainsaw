import { svg } from './dom.js';

const C = { ink: '#2A1133', paper: '#FFF6E9', pink: '#FF7BAC', gold: '#FFB31A', green: '#0B6E58' };

function lobes(k, amp, r = 37, turn = -Math.PI / 2) {
  let d = '';
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const q = r * (1 + amp * Math.cos(k * a));
    d += `${i ? 'L' : 'M'}${(50 + q * Math.cos(a + turn)).toFixed(1)} ${(50 + q * Math.sin(a + turn)).toFixed(1)}`;
  }
  return `${d}Z`;
}

// Eight silhouettes, so nobody has to be told apart by colour alone.
const CAST = [
  { fill: 'pink', d: lobes(6, 0.13), y: 0, eyes: 'dots', mouth: 'smile' },
  { fill: 'gold', d: lobes(5, 0.2, 38), y: 1, eyes: 'wide', mouth: 'tooth' },
  { fill: 'paper', d: 'M28 13H72Q88 13 88 29V71Q88 87 72 87H28Q12 87 12 71V29Q12 13 28 13Z', y: -2, eyes: 'shades', mouth: 'flat' },
  { fill: 'green', d: 'M41 17Q50 3 59 17L91 72Q98 87 82 87H18Q2 87 9 72Z', y: 13, eyes: 'mono', mouth: 'smile' },
  { fill: 'gold', d: 'M50 7C55 23 86 37 86 60A36 32 0 0 1 14 60C14 37 45 23 50 7Z', y: 10, eyes: 'sleepy', mouth: 'oh' },
  { fill: 'paper', d: 'M13 84V48A37 37 0 0 1 87 48V84Q81 92 74.7 84Q68 76 62 84Q56 92 50 84Q44 76 38 84Q32 92 25.3 84Q19 76 13 84Z', y: -4, eyes: 'tall', mouth: 'oh' },
  { fill: 'pink', d: lobes(11, 0.055, 39), y: 0, eyes: 'wink', mouth: 'grin' },
  { fill: 'green', d: 'M50 6A29 29 0 0 1 79 35V65A29 29 0 0 1 21 65V35A29 29 0 0 1 50 6Z', y: -6, eyes: 'dots', mouth: 'flat' },
];
export const CAST_SIZE = CAST.length;

function face(c, mood) {
  const f = c.fill === 'green' ? C.paper : C.ink;
  const back = c.fill === 'green' ? C.ink : C.paper;
  const dot = (x, y, rx, ry = rx, fill = f) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const line = (d, w = 5) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  let eyes;
  if (mood === 'happy' && c.eyes === 'mono') eyes = line('M40 45Q50 32 60 45');
  else if (mood === 'happy' && c.eyes !== 'shades') eyes = line('M31 45Q37 36 43 45') + line('M57 45Q63 36 69 45');
  else if (mood === 'doze' && c.eyes !== 'shades') eyes = c.eyes === 'mono' ? line('M39 41Q50 51 61 41') : line('M31 42Q37 49 43 42') + line('M57 42Q63 49 69 42');
  else if (mood === 'sad' && c.eyes !== 'shades') eyes = c.eyes === 'mono' ? dot(50, 43, 6) + line('M41 32L59 32', 4) : dot(37, 45, 4.5) + dot(63, 45, 4.5) + line('M29 38L41 33', 4) + line('M71 38L59 33', 4);
  else {
    eyes = {
      dots: () => dot(37, 43, 5) + dot(63, 43, 5),
      tall: () => dot(39, 43, 4.5, 8) + dot(61, 43, 4.5, 8),
      wide: () => dot(38, 42, 8.5, 8.5, back) + dot(62, 42, 8.5, 8.5, back) + dot(40, 43, 4, 4, C.ink) + dot(60, 43, 4, 4, C.ink),
      mono: () => dot(50, 42, 12, 12, back === C.ink ? C.paper : back) + dot(50, 42, 5.5, 5.5, C.ink),
      wink: () => dot(37, 43, 5) + line('M57 44L69 41'),
      sleepy: () => line('M31 42H43') + line('M57 42H69') + dot(38, 45, 3) + dot(62, 45, 3),
      shades: () => `<path d="M24 36H76V42Q76 52 65 52Q55 52 53 42H47Q45 52 35 52Q24 52 24 42Z" fill="${f}"/>`,
    }[c.eyes]();
  }
  let mouth;
  if (mood === 'happy') mouth = `<path d="M36 58H64Q63 74 50 74Q37 74 36 58Z" fill="${f}" stroke="${f}" stroke-width="3" stroke-linejoin="round"/><path d="M42 69Q50 63 58 69Q55 73 50 73Q45 73 42 69Z" fill="${c.fill === 'pink' ? C.gold : C.pink}"/>`;
  else if (mood === 'sad') mouth = line('M40 68Q50 57 60 68');
  else if (mood === 'talk') mouth = `<path d="M37 57H63Q64 77 50 77Q36 77 37 57Z" fill="${f}" stroke="${f}" stroke-width="3" stroke-linejoin="round"/><path d="M42 71Q50 65 58 71Q55 75.500 50 75.500Q45 75.500 42 71Z" fill="${c.fill === 'pink' ? C.gold : C.pink}"/>`;
  else if (mood === 'hum') mouth = line('M42 63H58');
  else if (mood === 'doze') mouth = dot(50, 64, 4.5, 5.5);
  else {
    mouth = {
      smile: () => line('M39 60Q50 71 61 60'),
      flat: () => line('M41 64H59'),
      oh: () => dot(50, 65, 6, 7),
      grin: () => `<path d="M37 58H63Q62 71 50 71Q38 71 37 58Z" fill="${f}"/>`,
      tooth: () => `${line('M38 60Q50 70 62 60')}<path d="M46 65H54V73H46Z" fill="${back}" stroke="${f}" stroke-width="3" stroke-linejoin="round"/>`,
    }[c.mouth]();
  }
  return `<g transform="translate(0 ${c.y})"><g class="eyes">${eyes}</g>${mouth}</g>`;
}

export function avatar(i, mood = 'idle') {
  const c = CAST[((i % CAST.length) + CAST.length) % CAST.length];
  const el = svg(`<svg class="av" viewBox="0 0 100 100" aria-hidden="true"><path class="ring" d="${c.d}" fill="none" stroke="${C.paper}" stroke-width="12" stroke-linejoin="round"/><path class="skin" d="${c.d}" fill="${C[c.fill]}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/><g class="face">${face(c, mood)}</g></svg>`);
  el.style.setProperty('--blink', `${(Math.random() * 4).toFixed(2)}s`);
  el.dataset.a = i;
  el.dataset.mood = mood;
  return el;
}

export function setMood(el, mood) {
  if (!el || el.dataset.mood === mood) return;
  el.dataset.mood = mood;
  el.querySelector('.face').innerHTML = face(CAST[el.dataset.a % CAST.length], mood);
}
