export default {
  id: 'fingerpointing', name: 'Finger Pointing', bg: 'green', min: 3, mins: 6,
  tagline: 'Who’s most likely to? Point the finger in secret.',
  how: ['The TV asks who is most likely to do something.', 'Point at somebody in secret. Yourself counts.', 'Go with the crowd to score. Own up for a bonus.'],

  async play(g) {
    const rounds = 8;
    for (const [i, text] of g.deal('likely', rounds).entries()) {
      const mult = i >= rounds - 2 ? 2 : 1;
      if (i === rounds - 2) await g.card('Last two', 'Points are doubled');
      const got = await g.ask({
        tv: { scene: 'write', title: 'Who is most likely to', text: `${text}?`, big: true },
        ms: 25_000,
        pad: () => ({ type: 'choice', title: `Most likely to ${text}?`, people: g.players.map((p) => p.id) }),
        accept: (p, v) => (g.players.some((q) => q.id === v) ? { value: v } : null),
        locked: (p, v) => (v === p.id ? { title: 'Owning it', text: 'Brave' } : { title: 'Finger pointed', text: 'Act natural' }),
      });
      if (!got.size) continue;
      const votes = {};
      for (const [from, at] of got) (votes[at] ||= []).push(from);
      const most = Math.max(...Object.values(votes).map((v) => v.length));
      const top = most > 1 ? Object.keys(votes).filter((id) => votes[id].length === most) : [];
      const pts = {};
      for (const [from, at] of got) if (top.includes(at)) pts[from] = g.award(from, (from === at ? 600 : 300) * mult);
      await g.show({ scene: 'point', text, order: g.players.map((p) => p.id), votes, top, pts }, 3600 + got.size * 420 + (top.length ? 2600 : 1200), (p) => ({
        type: 'wait', mood: top.includes(p.id) ? 'sad' : 'idle',
        title: top.includes(p.id) ? 'They mean you' : top.length ? 'Not you. Phew.' : 'No idea, then', text: pts[p.id] ? `+${pts[p.id]}` : 'Eyes on the TV',
      }));
      if (i === 3) await g.scores();
    }
  },
};
