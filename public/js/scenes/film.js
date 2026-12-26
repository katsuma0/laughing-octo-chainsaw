import { h, anim, pop, rise, fit, calm, SPRING } from '../dom.js';
import { later } from './kit.js';
import { diorama, dressed } from '../diorama.js';
import { speak, hush } from '../voice.js';

const DOTS = () => h('span.dots3', h('i'), h('i'), h('i'));

/** A puppet scene in a picture frame, `k` times life size. */
export function framed(tv, still, k) {
  const set = diorama({ ...still, cast: still.cast.map((c) => ({ ...c, a: tv.player(c.id).avatar })) });
  return { el: h('div.art.frame', { style: { '--k': k } }, set.el), land: set.land };
}

export default {
  /** Lip Service. The titles, the scene, the gap, and then every take in turn. */
  film(tv, d) {
    const T = later();
    const cast = d.cast.map((c) => ({ ...c, a: tv.player(c.id).avatar, name: tv.player(c.id).name }));
    const set = diorama({ set: d.set, cast });
    const boards = set.el.querySelector('.boards');
    const tag = h('div.take');
    const card = h('div.marquee', h('h1', { style: { 'font-size': fit(d.title, [[16, '12rem'], [22, '10rem'], [99, '8.4rem']]) } }, d.title),
      h('div.stars', cast.map((c) => h('div.starring', h('div.f', dressed(c.a, c.hat)), h('p', h('b', c.name), `as ${c.role}`)))));
    const el = h('div', set.el, card, tag);
    let bubble = null;

    const clear = () => { const b = bubble; bubble = null; if (b) anim(b, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.9)', opacity: 0 }], { duration: 110 }).onfinish = () => b.remove(); };
    const say = ({ who, text, ms, take }) => {
      clear();
      const actor = set.actors[who];
      const words = text === null ? [DOTS()] : text.split(/\s+/).map((w) => h('span', w));
      const size = text === null ? '8rem' : fit(text, [[18, '9.4rem'], [40, '7.4rem'], [70, '6rem'], [999, '5rem']]);
      const b = h('div.bubble', { class: take ? 'take-it' : '', style: { 'font-size': size } }, h('div', words.flatMap((w, i) => (i ? [' ', w] : [w]))), h('i.tail'));
      boards.append(b);
      bubble = b;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const w = b.offsetWidth / rem;
      const left = Math.max(8, Math.min(184 - w, actor.x - w / 2));
      b.style.left = `${left}rem`;
      b.querySelector('.tail').style.left = `${Math.max(5, Math.min(w - 9, actor.x - left - 3))}rem`;
      b.style.transformOrigin = `${actor.x - left}rem 100%`;
      anim(b, [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 420, easing: SPRING });
      const talk = Math.max(500, ms * 0.72);
      if (text === null) { tv.sfx.bleep(); actor.talk(Math.min(1100, talk)); return; }
      const step = Math.min(190, (talk * 0.8) / words.length);
      if (!calm) words.forEach((x, i) => anim(x, [{ opacity: 0, transform: 'translateY(.35em)' }, { opacity: 1, transform: 'none' }], { duration: 160, delay: 80 + i * step, fill: 'backwards' }));
      actor.talk(talk);
      speak(actor.av.dataset.a | 0, text, talk);
    };
    const curtain = () => { // titles off, actors on
      anim(card, [{ transform: 'none' }, { transform: 'translateY(-120rem)' }], { duration: 520, easing: 'cubic-bezier(.6,0,.9,.5)' }).onfinish = () => card.remove();
      set.actors.forEach((a) => { a.el.style.visibility = 'visible'; });
      set.land(260);
      T.at(520, tv.sfx.thud);
    };
    set.actors.forEach((a) => { a.el.style.visibility = 'hidden'; });

    return {
      el,
      enter(t) {
        if (d.line) { card.remove(); set.actors.forEach((a) => { a.el.style.visibility = 'visible'; }); return; } // the page was reloaded halfway through
        pop(card, t + 250);
        card.querySelectorAll('.starring').forEach((x, i) => rise(x, t + 700 + i * 260));
        T.at(t + 250, tv.sfx.whoosh);
        T.at(t + 3300, curtain);
      },
      update(s, p) {
        if ('tag' in p) { tag.textContent = s.tag || ''; if (s.tag) { pop(tag, 0, 380); if (s.clap) tv.sfx.clap(); } }
        if (p.line) say(s.line);
      },
      destroy() { T.clear(); set.stop(); hush(); },
    };
  },

  /** One odd picture, waiting for a caption. */
  still(tv, d) {
    const { el: box, land } = framed(tv, d.still, 0.6);
    const q = h('h1.q', d.title);
    return { el: h('div', q, box), enter(t) { rise(q, t); anim(box, [{ transform: 'translateY(110rem) rotate(9deg)' }, { transform: 'none' }], { duration: 620, delay: t + 120, easing: 'cubic-bezier(.17,1.1,.35,1)', fill: 'backwards' }); land(t + 700); } };
  },
};
