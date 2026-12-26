// The few pencils every drawing is made with. All of them return SVG markup.
export const I = '#2A1133', W = '#FFF6E9', P = '#FF7BAC', G = '#FFB31A', E = '#0B6E58';

export const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
export const ring = (x, y, r, f, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${f}" stroke-width="${w}"/>`;
export const e = (x, y, rx, ry, f, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`;
export const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
export const l = (d, f = I, w = 6) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const r = (x, y, w, h, q, f, turn = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"${turn ? ` transform="rotate(${turn} ${x + w / 2} ${y + h / 2})"` : ''}/>`;
/** The same shape again and again: each(4, (i) => ...) */
export const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
