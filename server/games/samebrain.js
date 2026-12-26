import { clean, same } from '../util.js';

export default {
  id: 'samebrain', name: 'Same Brain', bg: 'pink', min: 2, mins: 5,
  tagline: 'Match minds. Type what everyone else will type.',
  how: ['You all get the same category.', 'Type the answer you think others will give.', 'Matching answers score. Loners get nothing.'],

  async play(g) {
    const list = g.deal('minds', 8);
    for (const [i, text] of list.entries()) {
      const mult = i === list.length - 1 ? 2 : 1;
      if (mult === 2) await g.card('Last one', 'Points are doubled', 2600);
      const got = await g.ask({
        tv: { scene: 'write', title: `Think alike, ${i + 1} of ${list.length}`, text, big: true },
        ms: 30_000,
        pad: () => ({ type: 'text', title: 'Match the room', prompts: [text], max: 24, hint: 'The obvious answer' }),
        accept: (p, v) => { const t = clean(v?.text, 24); return t ? { value: t } : null; },
      });
      const groups = [];
      for (const [id, t] of got) {
        const g0 = groups.find((q) => same(q.text, t));
        if (g0) g0.ids.push(id);
        else groups.push({ text: t, ids: [id] });
      }
      groups.sort((a, b) => b.ids.length - a.ids.length);
      const all = groups.length === 1 && got.size === g.n;
      for (const q of groups) {
        q.pts = q.ids.length > 1 ? 10 * Math.round((((1000 * (q.ids.length - 1)) / (g.n - 1) + (all ? 500 : 0)) * mult) / 10) : 0;
        for (const id of q.ids) g.award(id, q.pts);
      }
      if (!groups.length) continue;
      await g.show({ scene: 'groups', text, groups, all }, 4200 + groups.length * 650);
      if (i === 3) await g.scores();
    }
  },
};
