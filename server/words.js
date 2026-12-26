import fs from 'node:fs';
import file from 'word-list';

let words = null;
/** Is it a real English word? British and American spellings both count. */
export function isWord(w) {
  words ||= new Set(fs.readFileSync(file, 'utf8').split('\n')); // read once, the first time anybody needs it
  return words.has(w);
}
export const fitting = (bit) => { isWord(''); return [...words].filter((w) => w.includes(bit)); };
