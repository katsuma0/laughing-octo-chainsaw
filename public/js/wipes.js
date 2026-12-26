import { h, svg, anim, calm } from './dom.js';

// Ways to paint the next colour over the last scene. Each one fills `box` with flat shapes in
// currentColor and returns how long they take to cover the whole screen. Transforms only, so
// they stay smooth on an old laptop.
const GO = 'cubic-bezier(.6,0,.2,1)';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const bit = (box, style) => { const el = h('i', { style }); box.append(el); return el; };

const KINDS = {
  /** A disc rolls out of a corner. */
  disc(box) {
    const [x, y] = pick([['0%', '100%'], ['100%', '100%'], ['50%', '105%'], ['100%', '0%'], ['0%', '0%']]);
    anim(bit(box, { width: '250vmax', height: '250vmax', left: x, top: y, margin: '-125vmax', 'border-radius': '50%' }), [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 560, easing: GO });
    return 470;
  },

  /** Bars shoot in from alternate sides. */
  bars(box) {
    const n = 6;
    for (let i = 0; i < n; i++) anim(bit(box, { left: 0, width: '100%', top: `${(i * 100) / n}%`, height: `${100 / n + 0.3}%` }), [{ transform: `translateX(${i % 2 ? 101 : -101}%)` }, { transform: 'none' }], { duration: 380, delay: i * 42, easing: GO });
    return 590;
  },

  /** Window blinds, for anything sneaky. */
  blinds(box) {
    const n = 9;
    for (let i = 0; i < n; i++) anim(bit(box, { left: `${(i * 100) / n}%`, width: `${100 / n + 0.3}%`, top: 0, height: '100%', 'transform-origin': '0 50%' }), [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 340, delay: i * 26, easing: GO });
    return 550;
  },

  /** Paint runs down the screen. */
  drip(box) {
    const n = 11;
    for (let i = 0; i < n; i++) {
      const w = 100 / n;
      anim(bit(box, { left: `${i * w - 0.4}%`, width: `${w + 0.8}%`, top: `-${w / 2}vw`, height: `calc(100% + ${w}vw)`, 'border-radius': `0 0 ${w}vw ${w}vw` }), [{ transform: 'translateY(-102%)' }, { transform: 'none' }], { duration: 420 + ((i * 7) % 5) * 55, delay: ((i * 5) % 4) * 28, easing: 'cubic-bezier(.5,0,.3,1)' });
    }
    return 640;
  },

  /** Two halves slam shut. */
  curtain(box) {
    for (const s of [-1, 1]) anim(bit(box, { left: s < 0 ? 0 : '49.9%', width: '50.2%', top: 0, height: '100%' }), [{ transform: `translateX(${s * 101}%)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.7,0,.2,1)' });
    return 440;
  },

  /** A spiky bang from the middle. */
  burst(box) {
    let d = '';
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const r = i % 2 ? 34 : 50; d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; }
    const el = svg(`<svg viewBox="0 0 100 100"><path d="${d}Z" fill="currentColor"/></svg>`);
    Object.assign(el.style, { width: '190vmax', height: '190vmax', left: '50%', top: '50%', margin: '-95vmax' });
    box.append(el);
    anim(el, [{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)' });
    return 430;
  },

  /** The tide comes in. */
  wave(box) {
    const up = Math.random() < 0.7;
    const el = h('i', { style: { inset: '-14vh -20vw', background: 'none' } }, svg('<svg viewBox="0 0 140 128" preserveAspectRatio="none" style="width:100%;height:100%"><path d="M0 8Q8.75 0 17.5 8T35 8T52.5 8T70 8T87.5 8T105 8T122.5 8T140 8V120Q131.25 128 122.500 120T105 120T87.500 120T70 120T52.500 120T35 120T17.500 120T0 120Z" fill="currentColor"/></svg>'));
    box.append(el);
    anim(el, [{ transform: `translate(-12vw,${up ? 102 : -102}%)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.45,0,.2,1)' });
    return 540;
  },

  /** A slanted slab slides across. */
  slab(box) {
    const s = pick([-1, 1]);
    anim(bit(box, { left: '-40vw', width: '180vw', top: '-5vh', height: '110vh' }), [{ transform: `translateX(${s * 145}vw) skewX(-18deg)` }, { transform: 'skewX(-18deg)' }], { duration: 520, easing: GO });
    return 460;
  },

  /** Little squares, corner to corner. */
  mosaic(box) {
    const [cols, rows] = [12, 7];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) anim(bit(box, { left: `${(x * 100) / cols}%`, top: `${(y * 100) / rows}%`, width: `${100 / cols + 0.15}%`, height: `${100 / rows + 0.2}%` }), [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 260, delay: (x + y) * 18 + Math.random() * 60, easing: GO });
    return 620;
  },

  /** Dots swell until they meet. */
  dots(box) {
    const [cols, rows] = [9, 5];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const far = Math.hypot((x - 4) / 4, (y - 2) / 2);
      anim(bit(box, { left: `${((x + 0.5) * 100) / cols}%`, top: `${((y + 0.5) * 100) / rows}%`, width: '19vw', height: '19vw', margin: '-9.5vw', 'border-radius': '50%' }), [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 380, delay: far * 150, easing: GO });
    }
    return 560;
  },
};

/** Every game changes scenes in its own way. */
const STYLE = {
  backtalk: 'slab', baldfaced: 'bars', wetpaint: 'drip', knowitall: 'dots', samebrain: 'disc', butterfingers: 'drip', artfraud: 'curtain', ballpark: 'disc', oddduck: 'wave',
  popquiz: 'burst', digdeep: 'drip', shortfuse: 'burst', fingerpointing: 'slab', toughcall: 'curtain', pantsonfire: 'burst', crossedwires: 'bars', blowncover: 'blinds', squareeyes: 'mosaic',
  goldfish: 'wave', farflung: 'slab', elbowroom: 'dots', lipservice: 'curtain', letterrip: 'bars', copycat: 'disc', slidingscale: 'bars', peckingorder: 'blinds',
};

/** Paint `colour` over everything in `stage`. Returns ms until nothing underneath can be seen. */
export function wipe(stage, colour, game) {
  const kind = KINDS[STYLE[game]] ? STYLE[game] : pick(Object.keys(KINDS));
  const box = h(`div.wipe.on-${colour}`);
  stage.append(box);
  if (calm) { box.classList.add('full'); return { box, ms: 0 }; }
  return { box, ms: KINDS[kind](box) };
}

/** Same colour next, so clear the table instead: everything on it flies off. */
export function clearAway(el) {
  const parts = [];
  const gather = (node, depth) => {
    for (const c of node.children) {
      if (depth && c.children.length > 1 && c.matches('.txt, .wall, .pair, .cols, .rows, .pool, .lanes, .strip')) gather(c, depth - 1);
      else parts.push(c);
    }
  };
  gather(el, 2);
  const [x, y, r] = pick([[-150, 0, -4], [150, 0, 4], [0, -110, 3], [0, 115, -5], [0, 115, 5]]);
  parts.slice(0, 24).forEach((c, i) => {
    const now = getComputedStyle(c).transform;
    const from = now === 'none' ? '' : now;
    anim(c, [{ transform: from || 'none' }, { transform: `translate(${x}rem,${y}rem) rotate(${r * (i % 2 ? 1 : -0.6)}deg) ${from}` }], { duration: 300, delay: Math.min(i, 8) * 16, easing: 'cubic-bezier(.6,0,.9,.4)' });
  });
  return 300;
}
