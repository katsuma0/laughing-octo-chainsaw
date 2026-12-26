// The world map, on the TV and on phones. The shapes live in world.js, which is big, so it only loads when it's needed.
export const W = 3600; // units round the world
export const H = 1803; // and from the top of Greenland to the bottom of Chile

const miller = (lat) => (1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180)) * 1800) / Math.PI;
const TOP = miller(84);
export const toMap = (lat, lon) => [(lon + 180) * 10, TOP - miller(lat)];
export const fromMap = (x, y) => [
  ((Math.atan(Math.exp((((TOP - y) * Math.PI) / 1800) / 1.25)) - Math.PI / 4) / 0.4) * (180 / Math.PI),
  ((((x / 10) % 360) + 360) % 360) - 180,
];

let art = null;
/** Resolves to paint(ctx, view, look): view is { cx, cy, k, w, h, dpr }, with k in pixels per unit. */
export const loadGlobe = () => (art ||= import('./world.js').then(({ ROUGH, FINE, TILE }) => {
  const rough = ROUGH.map((d) => new Path2D(d));
  const fine = FINE.map(([x, y, land, borders]) => ({ x, y, land: new Path2D(land), borders: new Path2D(borders) }));
  return (ctx, { cx, cy, k, w, h, dpr }, { sea, land, line = 1.4, detail = 0 }) => {
    const s = k * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const [x0, x1, y0, y1] = [cx - w / 2 / k, cx + w / 2 / k, cy - h / 2 / k, cy + h / 2 / k];
    const jobs = []; // [how far round the world, land, borders]
    for (let turn = Math.floor(x0 / W) * W - W; turn <= x1; turn += W) {
      if (k < detail) { jobs.push([turn, ...rough]); continue; }
      for (const t of fine) if (t.x + turn - 20 < x1 && t.x + turn + TILE + 20 > x0 && t.y - 20 < y1 && t.y + TILE + 20 > y0) jobs.push([turn, t.land, t.borders]);
    }
    const at = (turn) => ctx.setTransform(s, 0, 0, s, (turn - cx) * s + ctx.canvas.width / 2, -cy * s + ctx.canvas.height / 2);
    ctx.fillStyle = land;
    for (const [turn, shape] of jobs) { at(turn); ctx.fill(shape); }
    ctx.strokeStyle = sea;
    ctx.lineWidth = line / k;
    ctx.lineJoin = 'round';
    for (const [turn, , lines] of jobs) { at(turn); ctx.stroke(lines); }
  };
}));
