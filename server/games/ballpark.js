export default {
  id: 'ballpark', name: 'Ballpark', bg: 'green', min: 2, mins: 5,
  tagline: 'Nobody knows the number. Get closest.',
  how: ['Every answer is a number.', 'Slide to your best guess.', 'The closer you land, the more you score.'],

  async play(g) {
    const list = g.deal('numbers', 8);
    for (const [i, q] of list.entries()) {
      const mult = i === list.length - 1 ? 2 : 1;
      if (mult === 2) await g.card('Last one', 'Points are doubled', 2200);
      const { min, max, step, unit = '', year = false } = q;
      const got = await g.ask({
        tv: { scene: 'write', title: `Question ${i + 1} of ${list.length}`, text: q.q, big: true },
        ms: 30_000,
        pad: () => ({ type: 'slider', title: q.q, min, max, step, unit, year }),
        accept(p, v) {
          const n = Number(v);
          return Number.isFinite(n) ? { value: Math.max(min, Math.min(max, min + Math.round((n - min) / step) * step)) } : null;
        },
      });
      const range = max - min;
      const best = Math.min(...[...got.values()].map((v) => Math.abs(v - q.a)));
      const pins = [...got].map(([id, v]) => {
        const off = Math.abs(v - q.a);
        let pts = Math.max(0, 800 * (1 - (off / range) * 4));
        if (off === best) pts += 400;
        if (off === 0) pts += 300;
        return { id, v, pts: 10 * Math.round((pts * mult) / 10), best: off === best };
      });
      const base = { scene: 'line', text: q.q, min, max, unit, year, pins };
      await g.show(base, 2600 + pins.length * 250);
      for (const p of pins) g.award(p.id, p.pts);
      await g.beat({ answer: q.a }, 6800);
      if (i === 3) await g.scores();
    }
  },
};
