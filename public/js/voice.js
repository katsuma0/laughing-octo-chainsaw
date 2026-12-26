import { sfx, isMuted } from './sfx.js';

// Reads lines out loud, with a different silly voice for each character. Only voices that live on this computer
// are used, so nothing anybody types gets sent anywhere. With none of those, characters burble instead.
const synth = window.speechSynthesis;
let voices = [];
const look = () => { voices = (synth?.getVoices() || []).filter((v) => v.localService && /^en\b/i.test(v.lang) && !/bells|bubbles|cellos|organ|zarvox|trinoids|whisper|wobble|boing|bad news|good news|jester|superstar/i.test(v.name)); };
if (synth) { look(); synth.addEventListener?.('voiceschanged', look); }

const PITCH = [1.45, 1.2, 0.55, 1.75, 0.8, 1.9, 1.05, 0.35];
const PACE = [1.12, 1.25, 1, 1.2, 0.95, 1.1, 1.3, 0.95];

/** Say `text` as character `a`, taking roughly `ms`. */
export function speak(a, text, ms) {
  if (isMuted()) return;
  if (!voices.length) { sfx.burble(a, ms); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voices[(a * 3) % voices.length];
  u.lang = u.voice.lang;
  u.pitch = PITCH[a % 8];
  u.rate = PACE[a % 8];
  u.volume = 0.9;
  synth.speak(u);
}
export const hush = () => { if (voices.length) synth.cancel(); };
