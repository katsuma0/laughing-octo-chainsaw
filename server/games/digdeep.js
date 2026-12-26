import { find } from '../lists.js';
import { clean } from '../util.js';

const MOST = 500; // metres for the rarest answer on a list

export default {
  id: 'digdeep', name: 'Dig Deep', bg: 'gold', min: 2, mins: 5,
  tagline: 'Obvious answers barely scratch the surface. Think weirder.',
  how: ['Everyone answers the same category at once.', 'The rarer your answer, the deeper you dig.', 'Say the same as someone else and you split the hole.'],

  async play(g) {
    const rounds = 6;
    const depth = new Map(g.players.map((p) => [p.id, 0]));
    for (const [i, list] of g.deal('lists', rounds).entries()) {
      const mult = i === rounds - 1 ? 2 : 1;
      const got = await g.ask({
        tv: { scene: 'write', title: mult === 2 ? 'Last dig, double depth' : `Dig ${i + 1} of ${rounds}`, text: list.ask, big: true },
        ms: 28_000,
        pad: () => ({ type: 'text', title: mult === 2 ? 'Last dig, double depth' : 'Go for something rare', prompts: [list.ask], max: 28, hint: 'Not the obvious one' }),
        accept(p, v) {
          const t = clean(v?.text, 28);
          if (!t) return null;
          const it = find(list, t);
          return it ? { value: it } : { error: "That's not on our list. Try another." };
        },
        locked: (p, it) => ({ title: it.name, text: 'Shovels at the ready' }),
      });
      const rows = g.players.map((p) => {
        const it = got.get(p.id);
        const twins = it ? [...got.values()].filter((x) => x === it).length : 0;
        const dug = it ? 10 * Math.round(((25 + (MOST - 25) * it.rare ** 0.9) * mult) / twins / 10) : 0;
        const was = depth.get(p.id);
        depth.set(p.id, was + g.award(p, dug));
        return { id: p.id, text: it?.name || null, was, now: was + dug, dug, shared: twins > 1 };
      });
      const next = [...rows].sort((a, b) => a.dug - b.dug);
      const best = list.items.slice(-Math.ceil(list.items.length / 5));
      await g.show({ scene: 'dig', bg: 'paper', title: list.ask, rows, order: next.map((r) => r.id), tip: best[Math.floor(Math.random() * best.length)].name }, 3400 + rows.filter((r) => r.dug).length * 800 + 2400, (p) => {
        const r = rows.find((x) => x.id === p.id);
        return { type: 'wait', bg: 'paper', mood: r.dug > 200 * mult ? 'happy' : r.dug ? 'idle' : 'sad', title: r.dug ? `${r.dug} m` : 'Still up top', text: r.dug ? (r.shared ? 'Somebody dug the same hole' : `Now ${r.now.toLocaleString('en-US')} m down`) : 'No answer, no digging' };
      });
    }
  },
};
