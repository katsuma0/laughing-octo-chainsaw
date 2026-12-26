// Every sound is made here from plain oscillators, so there's nothing to download.
let ctx = null;
let out = null;
let muted = localStorage.getItem('rumpus-mute') === '1';
const LEVEL = 0.9;

export function unlock() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : LEVEL;
  // Eight people can all set something off at once, so squash the pile-ups instead of letting them crackle.
  const lid = ctx.createDynamicsCompressor();
  for (const [k, v] of Object.entries({ threshold: -14, knee: 8, ratio: 10, attack: 0.002, release: 0.12 })) lid[k].value = v;
  out.connect(lid);
  lid.connect(ctx.destination);
}
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('rumpus-mute', muted ? '1' : '0');
  if (out) out.gain.setTargetAtTime(muted ? 0 : LEVEL, ctx.currentTime, 0.02);
  return muted;
}
export const isMuted = () => muted;

function tone(f, { at = 0, len = 0.15, type = 'triangle', vol = 0.3, to = null } = {}) {
  if (!ctx || ctx.state !== 'running' || muted) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}
function noise({ at = 0, len = 0.2, vol = 0.2, from = 800, to = 3000 } = {}) {
  if (!ctx || ctx.state !== 'running' || muted) return;
  const t = ctx.currentTime + at;
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = b;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t);
}

const NOTES = [392, 440, 523, 587, 659, 784, 880, 1047];
export const sfx = {
  join: (i = 0) => { tone(NOTES[i % 8], { len: 0.18 }); tone(NOTES[i % 8] * 1.5, { at: 0.08, len: 0.25 }); },
  lock: (i = 0) => tone(NOTES[i % 8], { len: 0.14, to: NOTES[i % 8] * 1.4 }),
  whoosh: () => noise({ len: 0.35, vol: 0.9, from: 300, to: 2200 }),
  clap: () => { noise({ len: 0.05, vol: 0.8, from: 2400, to: 900 }); tone(900, { len: 0.04, type: 'square', vol: 0.18, to: 300 }); },
  bleep: () => tone(1000, { len: 0.95, type: 'sine', vol: 0.12 }),
  /** Talking, more or less: a run of little hoots at a character's own pitch. */
  burble: (a, ms) => { const f = [330, 290, 130, 420, 190, 460, 260, 105][a % 8]; for (let t = 0; t < ms / 1000; t += 0.1 + Math.random() * 0.05) if (Math.random() < 0.9) tone(f * (0.85 + Math.random() * 0.4), { at: t, len: 0.085, vol: 0.16, type: a % 2 ? 'triangle' : 'square', to: f * (0.8 + Math.random() * 0.5) }); },
  dash: () => noise({ len: 0.13, vol: 0.9, from: 500, to: 1600 }),
  pop: (i = 0) => tone(300 + i * 40, { len: 0.09, to: 620 + i * 60, vol: 0.32 }),
  tick: () => tone(1100, { len: 0.05, type: 'square', vol: 0.14 }),
  thud: () => { tone(150, { len: 0.22, to: 55, type: 'sine', vol: 0.6 }); noise({ len: 0.08, vol: 0.15, from: 900, to: 300 }); },
  good: () => [523, 659, 784].forEach((f, i) => tone(f, { at: i * 0.08, len: 0.22 })),
  bad: () => { tone(233, { len: 0.25, type: 'sawtooth', vol: 0.12, to: 196 }); tone(185, { at: 0.2, len: 0.4, type: 'sawtooth', vol: 0.12, to: 140 }); },
  nope: () => tone(180, { len: 0.16, type: 'square', vol: 0.1, to: 120 }),
  boom: () => { noise({ len: 0.7, vol: 0.5, from: 1400, to: 90 }); tone(120, { len: 0.6, to: 34, type: 'sine', vol: 0.8 }); },
  fall: () => tone(900, { len: 0.9, to: 110, type: 'sine', vol: 0.25 }),
  dig: () => { for (let i = 0; i < 4; i++) noise({ at: i * 0.11, len: 0.09, vol: 0.7, from: 500 + i * 60, to: 160 }); },
  burn: () => { noise({ len: 1.1, vol: 0.5, from: 500, to: 2600 }); for (let i = 0; i < 6; i++) noise({ at: 0.15 + i * 0.13, len: 0.05, vol: 0.4, from: 2600, to: 900 }); },
  rip: () => { for (let i = 0; i < 7; i++) noise({ at: i * 0.035, len: 0.05, vol: 0.55, from: 1200 + i * 260, to: 3200 }); },
  meow: () => { tone(520, { len: 0.18, type: 'sawtooth', vol: 0.13, to: 860 }); tone(860, { at: 0.17, len: 0.34, type: 'sawtooth', vol: 0.13, to: 430 }); },
  go: () => { tone(880, { len: 0.35, type: 'square', vol: 0.12 }); tone(1320, { len: 0.35, vol: 0.2 }); },
  drum: () => { for (let i = 0; i < 26; i++) tone(120 + i * 2, { at: i * 0.05, len: 0.06, type: 'sine', vol: 0.18 + i * 0.012, to: 80 }); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(f, { at: i * 0.12, len: 0.3 }); tone(f / 2, { at: i * 0.12, len: 0.3, type: 'square', vol: 0.06 }); }),
};
