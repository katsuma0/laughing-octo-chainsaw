import { lists as raw } from './content/lists.js';
import { squash, distance } from './util.js';

/** The big answer lists, ready to search. Items run from the most obvious answer to the rarest. */
export const LISTS = raw.map(({ ask, short, all }) => {
  const items = all.split(',').map((s, i, a) => {
    const names = s.split('/').map((n) => n.replace(/\s+/g, ' ').trim());
    return { name: names[0], keys: names.map(squash), rare: i / (a.length - 1) };
  });
  const byKey = new Map();
  for (const it of items) for (const k of it.keys) if (!byKey.has(k)) byKey.set(k, it);
  return { ask, short, items, byKey };
});

/** Find what somebody typed, forgiving a slip in longer words. */
export function find(list, text) {
  const key = squash(text);
  if (!key) return null;
  const hit = list.byKey.get(key);
  if (hit || key.length < 5) return hit || null;
  let best = null;
  let least = 3;
  for (const [k, it] of list.byKey) {
    if (k.length < 5 || Math.abs(k.length - key.length) >= least) continue;
    const d = distance(key, k);
    if (d < least && (d === 1 || Math.max(k.length, key.length) >= 9)) { least = d; best = it; }
  }
  return best;
}
