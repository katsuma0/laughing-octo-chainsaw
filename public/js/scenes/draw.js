import { h, anim, pop, rise, num, SLAM } from '../dom.js';
import { face, who, picture, chars, popChars } from './kit.js';

export default {
  // ------------------------------------------------------------------ Wet Paint
  easel(tv, d) {
    const pic = picture(null);
    const hint = h('div.hint');
    const feed = h('div.feed');
    const letters = (s) => hint.replaceChildren(...s.split(' ').map((w) => h('span.w', ...[...w].map((c) => h('i', { class: c === '_' ? '' : 'set' }, c === '_' ? '\u00a0' : c)))));
    const head = h('div.head', h('div.f', face(tv, d.artist, 'happy')), h('p', `${tv.player(d.artist).name} is drawing`));
    letters(d.hint);
    return {
      noPeek: true,
      el: h('div', pic.el, h('div.txt', head, hint, feed)),
      enter(t) { pop(pic.el, t); rise(head, t + 100); rise(hint, t + 200); },
      ink(m) { pic.ink.stream(m); },
      fx(m) {
        if (m.k !== 'guess') return;
        const el = h(`div.guess${m.ok ? '.ok' : ''}`, h('div.f', face(tv, m.id, m.ok ? 'happy' : 'idle')), h('span', m.ok ? `${tv.player(m.id).name} got it` : m.text));
        feed.prepend(el);
        anim(el, [{ transform: 'translateX(60rem)' }, { transform: 'none' }], { duration: 420, easing: SLAM });
        while (feed.children.length > 5) feed.lastChild.remove();
        m.ok ? tv.sfx.good() : tv.sfx.pop(2);
      },
      update(s, p) {
        if (p.hint) { letters(p.hint); tv.sfx.pop(5); }
        if (!p.answer) return;
        const rows = s.winners.map((w) => h('div.row', who(tv, w.id, 'happy'), h('b', `+${num(w.pts)}`)));
        if (s.tip) rows.push(h('div.row', who(tv, s.artist, 'happy'), h('b', `+${num(s.tip)}`)));
        const word = chars(s.answer);
        const box = pic.el.nextSibling;
        box.replaceChildren(h('p.kick', s.winners.length ? 'It was' : 'Nobody got it. It was'), word, h('div.rows', rows));
        popChars(word, 100, 40);
        rows.forEach((r, i) => rise(r, 500 + i * 110, '3rem'));
        s.winners.length ? tv.sfx.win() : tv.sfx.bad();
      },
    };
  },
};
