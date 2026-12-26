/** h('div.card', { onclick }, 'text', child) */
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}

/** Turn trusted, hand-written SVG markup into an element. Never pass player text in here. */
export function svg(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

export const SPRING = CSS.supports('transition-timing-function', 'linear(0,1)')
  ? 'linear(0,.009,.035 2.1%,.141,.281 6.7%,.723 12.9%,.938 16.7%,1.017,1.077,1.121,1.149 24.3%,1.159,1.163,1.161,1.154 29.9%,1.129 32.8%,1.051 39.6%,1.017 43.1%,.991,.977 51%,.974 53.8%,.975 57.1%,.997 69.8%,1.003 76.9%,1.004 83.8%,1)'
  : 'cubic-bezier(.34,1.56,.64,1)';
export const OUT = 'cubic-bezier(.2,.8,.2,1)';
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function anim(el, frames, opts = {}) {
  const o = typeof opts === 'number' ? { duration: opts } : { ...opts };
  o.duration ??= 500; o.easing ??= OUT; o.fill ??= 'both';
  if (calm) { o.duration = Math.min(o.duration, 1); o.delay = Math.min(o.delay || 0, 200); }
  return el.animate(frames, o);
}
export const pop = (el, delay = 0, duration = 700) => anim(el, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration, delay, easing: SPRING, fill: 'backwards' });
export const rise = (el, delay = 0, y = '6rem') => anim(el, [{ transform: `translateY(${y})`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay, fill: 'backwards' });

/** Slides that travel a long way: quick, with only a hint of overshoot. */
export const SLAM = 'cubic-bezier(.17,1.1,.35,1)';
/** Fall from above, land, one small bounce. */
export const drop = (el, delay = 0, from = 60, duration = 620) => anim(el, [
  { transform: `translateY(${-from}rem)`, easing: 'cubic-bezier(.5,0,.9,.6)' },
  { transform: 'none', offset: 0.58, easing: 'cubic-bezier(.2,.7,.5,1)' },
  { transform: 'translateY(-1.8rem)', offset: 0.78, easing: 'cubic-bezier(.5,0,.8,.5)' },
  { transform: 'none' },
], { duration, delay, easing: 'linear', fill: 'backwards' });

/** Count a number up in place. */
export function roll(el, from, to, ms = 900, fmt = num) {
  const t0 = performance.now();
  const step = (t) => {
    const f = Math.min(1, Math.max(0, (t - t0) / ms));
    el.textContent = fmt(Math.round(from + (to - from) * (1 - (1 - f) ** 3)));
    if (f < 1 && (el.isConnected || t - t0 < 100)) requestAnimationFrame(step);
  };
  el.textContent = fmt(from);
  requestAnimationFrame(step);
}
export const num = (n) => Math.round(n).toLocaleString('en-US');

/** Text with ___ turned into a drawn gap. */
export function gapped(text, fill) {
  const parts = text.split('___');
  return parts.flatMap((p, i) => (i ? [h('span.gap', fill || '\u00a0'), p] : [p]));
}

/** Pick a size step so long text still fits its box. */
export const fit = (text, steps) => { for (const [max, size] of steps) if (text.length <= max) return size; return steps[steps.length - 1][1]; };
