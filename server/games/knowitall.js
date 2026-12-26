import { shuffle, plus } from '../util.js';

export default {
  id: 'knowitall', name: 'Know-It-All', bg: 'green', min: 2, mins: 5,
  tagline: 'Fast trivia. Right is good, right and quick is better.',
  how: ['Read the question on the TV.', 'Tap the answer on your phone.', 'Speed counts, and streaks pay extra.'],

  async play(g) {
    const MS = 15_000;
    const streak = new Map();
    const list = g.deal('quiz', 8);
    for (const [i, item] of list.entries()) {
      const mult = i === list.length - 1 ? 2 : 1;
      const right = item.o[0];
      const options = shuffle(item.o).map((text, id) => ({ id, text }));
      const base = { scene: 'quiz', sid: `q${i}`, text: item.q, kicker: mult === 2 ? 'Last question, double points' : `Question ${i + 1} of ${list.length}` };
      await g.show(base, 3200, () => ({ type: 'wait', title: 'Read the question', text: 'Answers in a second' }));
      const got = await g.ask({
        tv: { ...base, options },
        ms: MS,
        pad: () => ({ type: 'choice', title: item.q, options, quad: true }),
        accept: (p, v) => (options[v] ? { value: { v, left: g.room.leftOf(g.room.stage.endsAt) } } : null),
      });
      const picks = {};
      const pts = {};
      const hot = [];
      for (const p of g.players) {
        const a = got.get(p.id);
        if (a) (picks[a.v] ||= []).push(p.id);
        if (a && options[a.v].text === right) {
          const run = (streak.get(p.id) || 0) + 1;
          streak.set(p.id, run);
          if (run >= 3) hot.push(p.id);
          pts[p.id] = g.award(p, 10 * Math.round(((500 + (500 * a.left) / MS + (run >= 3 ? 200 : 0)) * mult) / 10));
        } else streak.set(p.id, 0);
      }
      g.pads((p) => ({
        type: 'wait', mood: pts[p.id] ? 'happy' : 'sad',
        title: pts[p.id] ? 'Correct' : got.has(p.id) ? 'Not this time' : 'Too slow',
        text: pts[p.id] ? `${plus(pts[p.id])}${hot.includes(p.id) ? ', on a streak' : ''}` : `It was ${right}`,
      }));
      await g.beat({ right: options.find((o) => o.text === right).id, picks, pts, hot }, 5000);
      if (i === 3) await g.scores();
    }
  },
};
