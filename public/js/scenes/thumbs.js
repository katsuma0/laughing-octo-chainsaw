import { h, anim, pop, rise, drop, SPRING } from '../dom.js';
import { setMood } from '../avatars.js';
import { face, later } from './kit.js';

export default {
  // ------------------------------------------------------------------ Butterfingers
  signal(tv, d) {
    const big = h('div.lamp', h('span', 'Wait'));
    return { el: h('div', big), enter: (t) => pop(big, t), update(s, p) { if (!p.go) return; big.classList.add('go'); big.firstChild.textContent = 'NOW'; anim(big, [{ transform: 'scale(.8)' }, { transform: 'scale(1.15)' }], { duration: 500, easing: SPRING }); tv.sfx.go(); } };
  },

  stopwatch(tv, d) {
    const n = h('h1', '0.0');
    const dial = h('div.dial', h('i.hand'), n);
    const t0 = performance.now();
    let raf;
    const tick = () => { const s = (performance.now() - t0) / 1000; n.textContent = s < 2 ? s.toFixed(1) : '?'; dial.classList.toggle('blind', s >= 2); if (s < 2.1) raf = requestAnimationFrame(tick); };
    return { el: h('div', h('p.kick', `Stop at ${d.target / 1000} seconds`), dial), enter(t) { pop(dial, t); tick(); }, destroy: () => cancelAnimationFrame(raf) };
  },

  race(tv, d) {
    const ids = d.who?.length ? d.who : tv.players.map((p) => p.id);
    const lanes = new Map(ids.map((id) => { const run = h('div.run', h('div.f', face(tv, id))); return [id, { run, el: h('div.lane', h('span', tv.player(id).name), h('div.track', run)) }]; }));
    return {
      noPeek: true,
      el: h('div', h('h1.q', d.title), h('div.lanes', { style: { '--n': ids.length } }, [...lanes.values()].map((l) => l.el), h('i.finish'))),
      enter(t) { [...lanes.values()].forEach((l, i) => anim(l.el, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], { duration: 500, delay: t + i * 60 })); tv.sfx.go(); },
      fx(m) {
        const l = m.k === 'run' && lanes.get(m.id);
        if (!l) return;
        l.run.style.transform = `translateX(${m.f * 100}%)`;
        if (m.f >= 1 && !l.end) { l.end = true; setMood(l.run.querySelector('.av'), 'happy'); l.el.classList.add('done'); tv.sfx.join(3); }
      },
    };
  },

  melt(tv, d) {
    const T = later();
    const spots = new Map((d.who || []).map((id) => [id, h('div.rider.off', h('div.f', face(tv, id)), h('span', tv.player(id).name))]));
    const line = h('h1.q', 'Thumbs down now');
    const butter = h('div.butter', h('i'), h('i'), h('i'));
    return {
      noPeek: true,
      el: h('div', line, h('div.board', h('div.riders', [...spots.values()]), butter, h('div.plate'))),
      enter(t) { pop(butter, t); T.at(d.ready, () => { line.textContent = 'Let go before it melts'; rise(line, 0, '3rem'); butter.classList.add('hot'); tv.sfx.go(); }); },
      fx(m) {
        const s = m.k === 'melt' && spots.get(m.id);
        if (!s) return;
        s.classList.toggle('off', m.state === 'off');
        if (m.state === 'on') { drop(s.querySelector('.f'), 0, 22, 420); tv.sfx.pop(3); }
        if (m.state === 'safe') { s.classList.add('safe'); setMood(s.querySelector('.av'), 'happy'); s.querySelector('span').textContent = `${(m.t / 1000).toFixed(1)}s`; anim(s.querySelector('.f'), [{ transform: 'none' }, { transform: 'translateY(-16rem)', offset: 0.4 }, { transform: 'translateY(-9rem)' }], { duration: 600 }); tv.sfx.lock(4); }
      },
      update(s, p) {
        if (!p.melted) return;
        line.textContent = 'Splat';
        butter.classList.add('gone');
        tv.sfx.bad();
        for (const r of spots.values()) {
          if (r.classList.contains('safe')) continue;
          anim(r, [{ transform: 'none' }, { transform: 'translateY(21.6rem)' }], { duration: 460, easing: 'cubic-bezier(.5,0,1,.6)' });
          if (r.classList.contains('off')) continue;
          setMood(r.querySelector('.av'), 'sad');
          anim(r.querySelector('.f'), [{ transform: 'none' }, { transform: 'rotate(76deg)' }], { duration: 460, easing: 'cubic-bezier(.5,0,1,.6)' });
        }
      },
      destroy: T.clear,
    };
  },
};
