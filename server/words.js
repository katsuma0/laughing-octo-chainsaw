import fs from 'node:fs';
import file from 'word-list';

let words = null;
/** Is it a real English word? British and American spellings both count. */
export function isWord(w) {
  words ||= new Set(fs.readFileSync(file, 'utf8').split('\n')); // read once, the first time anybody needs it
  return words.has(w);
}

// For the pretend phones in scripts/.
const list = () => { isWord(''); return [...words]; };
export const fitting = (bit) => list().filter((w) => w.includes(bit));
export const starting = (letter) => { const all = list().filter((w) => w[0] === letter.toLowerCase() && w.length < 9); return all[Math.floor(Math.random() * all.length)]; };
