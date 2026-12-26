export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const plus = (n) => `+${n.toLocaleString('en-US')}`;

export const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

export const clean = (v, max = 60) => (typeof v === 'string' ? v.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, max).trim() : '');

const SMALL = new Set(['a', 'an', 'the', 'of', 'some', 'my']);

/** Reduce text to something comparable: case, accents, articles and plurals removed. */
export function squash(text) {
  return text
    .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9\p{L}\p{N}]+/gu, ' ')
    .split(' ').filter((w) => w && !SMALL.has(w))
    .map((w) => (w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join('');
}

export function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return row[b.length];
}

/** Same answer, allowing for a typo in longer words. */
export function same(a, b) {
  const x = squash(a) || a.trim().toLowerCase();
  const y = squash(b) || b.trim().toLowerCase();
  if (x === y) return true;
  if (/\d/.test(x + y)) return false; // 81 and 82 are different answers
  const n = Math.min(x.length, y.length);
  return n >= 5 && distance(x, y) <= (n >= 9 ? 2 : 1);
}
