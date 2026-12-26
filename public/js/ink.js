export const INKS = ['#2A1133', '#FF7BAC', '#FFB31A', '#0B6E58', '#FFF6E9']; // the last one is paper, so it erases
export const NIBS = [9, 22, 54];

/** A square drawing surface in 0..1000 units, shared by phones and the TV. */
export class Ink {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.strokes = [];
    this.queue = [];
    this.cursor = null;
    this.clear();
  }

  size(px) {
    const n = Math.max(1, Math.round(px));
    if (this.canvas.width === n) return;
    this.canvas.width = this.canvas.height = n;
    this.redraw();
  }

  clear() {
    const { ctx, canvas } = this;
    ctx.fillStyle = INKS[4];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  redraw() { clearTimeout(this.idle); this.clear(); for (const s of this.strokes) this.segment(s, 0, true); }

  /**
   * Draw stroke `s` from point index `from`, curving through midpoints. A line still in
   * progress stops at the last midpoint; `tail` runs it out to the final point.
   */
  segment(s, from, tail) {
    const k = this.canvas.width / 1000;
    const { ctx } = this;
    const p = s.p;
    const n = p.length / 2;
    ctx.strokeStyle = ctx.fillStyle = INKS[s.c];
    ctx.lineWidth = NIBS[s.w] * k;
    ctx.lineCap = ctx.lineJoin = 'round';
    if (n === 1) {
      ctx.beginPath();
      ctx.arc(p[0] * k, p[1] * k, (NIBS[s.w] / 2) * k, 0, 7);
      ctx.fill();
      return;
    }
    const X = (i) => p[i * 2] * k;
    const Y = (i) => p[i * 2 + 1] * k;
    ctx.beginPath();
    let i = Math.max(1, from);
    if (i === 1) ctx.moveTo(X(0), Y(0));
    else ctx.moveTo((X(i - 2) + X(i - 1)) / 2, (Y(i - 2) + Y(i - 1)) / 2);
    for (; i < n; i++) ctx.quadraticCurveTo(X(i - 1), Y(i - 1), (X(i - 1) + X(i)) / 2, (Y(i - 1) + Y(i)) / 2);
    if (tail) ctx.lineTo(X(n - 1), Y(n - 1));
    ctx.stroke();
  }

  set(strokes) { this.queue = []; this.strokes = strokes.map((s) => ({ ...s, p: [...s.p] })); this.redraw(); }
  begin(s) { const c = { c: s.c, w: s.w, p: [...s.p] }; this.strokes.push(c); this.segment(c, 0); return c; }
  extend(points) {
    const s = this.strokes[this.strokes.length - 1];
    if (!s) return;
    const from = s.p.length / 2;
    s.p.push(...points);
    this.segment(s, from);
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.redraw(), 120);
  }

  // ---- TV side: batches arrive ~40 times a second; spread them over frames so lines glide.
  stream(m) {
    if (m.all) { this.set(m.all); return; }
    if (m.start) this.queue.push({ start: m.start });
    else for (let i = 0; i < m.more.length; i += 2) this.queue.push({ x: m.more[i], y: m.more[i + 1] });
    if (!this.raf) this.raf = requestAnimationFrame(() => this.drain());
  }

  drain() {
    this.raf = null;
    let n = Math.max(1, Math.ceil(this.queue.length / 3));
    let pts = [];
    const flush = () => { if (pts.length) this.extend(pts); pts = []; };
    while (n-- && this.queue.length) {
      const q = this.queue.shift();
      if (q.start) { flush(); this.begin(q.start); } else pts.push(q.x, q.y);
    }
    flush();
    if (this.queue.length) this.raf = requestAnimationFrame(() => this.drain());
  }

  /** Replay a finished picture stroke by stroke. */
  replay(strokes, ms = 1400) {
    this.set([]);
    const total = strokes.reduce((a, s) => a + s.p.length / 2, 0);
    const t0 = performance.now();
    let si = 0, pi = 0, drawn = 0;
    const step = (t) => {
      const want = Math.min(total, Math.ceil((total * (t - t0)) / ms));
      while (drawn < want) {
        const s = strokes[si];
        if (!pi) { this.begin({ c: s.c, w: s.w, p: s.p.slice(0, 2) }); pi = 1; drawn++; } else {
          const n = Math.min(want - drawn, s.p.length / 2 - pi);
          this.extend(s.p.slice(pi * 2, (pi + n) * 2));
          pi += n; drawn += n;
        }
        if (pi >= s.p.length / 2) { si++; pi = 0; }
      }
      if (drawn < total && this.canvas.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
