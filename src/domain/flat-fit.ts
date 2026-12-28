// Strokes of Sea and Land that fit the land around (step L1, D8058 on). The user: "I just paint on the land, and it
// almost makes it look like it was originally the coast was starting from there". The brush says only where and how
// much, over a wide band; the shore comes out of the ground itself:
//  - SEA, "the sea rises here": the land sinks, all of it under the stroke and a little in a wide band round it. So the
//    new shore is a height line of the old land: low ground floods, ridges stay as headlands.
//  - LAND, "the land rises here": hills are added before the shore is found, so capes lie on ridges and coves at
//    valleys, and the new land meets the old by a smooth maximum.
// Everything is worked out a cell at a time from the ground as it was and the way of the stroke, so a stroke can be
// fitted piece by piece while it is drawn, and formed again from the same start with other numbers.
// Plain functions on arrays: nothing here knows the project. The trial it comes from: `trials/coast/NOTES.md`.
import { NoiseField } from './flat-noise.ts';
import { coarseField } from './flat-surface.ts';

export type CellBox = [number, number, number, number];
/** What a stroke is fitted with: its half width and its height (Sea: how deep) in metres, how far its shape wanders (0 to 1, by the brush's size), its lot. */
export interface FitAsk { brush: 'sea' | 'land'; radius: number; height: number; rough: number; seed: number }
/**
 * The ground a stroke is fitted into: the map's cells, or a window of finer ones. `at`: where its first cell lies and how
 * wide its cells are, in the map's own cells ([0, 0, 1]: the whole map), so that a stroke makes the same land on either.
 * `long`: the map's longer side in its own cells.
 */
export interface FitGround { cols: number; rows: number; cell: number; h: Float32Array; sea: number; at: [number, number, number]; long: number }

/** How far from the stroke's line each kind reaches, in brushes, before the wander. */
const OUT = { sea: 3.5, land: 2.2 };
/** How far the shape wanders at the most, in brushes, at a roughness of 1. */
const WANDER = 1.5;

export interface Fit {
  g: FitGround; o: FitAsk;
  /** The brush's half width, cells. */
  R: number;
  /** How near each cell is to the stroke's line after its wander: `out` less the distance in brushes; 0: out of reach. */
  near: Float32Array;
  /** Each cell's own wander (2 added) and, for land, its hills (1 added); 0: not asked yet. */
  wx: Float32Array; wy: Float32Array; hill: Float32Array | null;
  /** The broad highest and mean ground round each place, on a coarse grid (Sea). */
  broad: Broad | null;
  /** The new heights. */
  h: Float32Array;
  /** The cells changed so far, and the line so far (cells). */
  box: CellBox | null; pts: Array<[number, number]>;
}
interface Broad { step: number; cols: number; rows: number; top: Float32Array; mean: Float32Array }

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const S = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const join = (a: CellBox | null, b: CellBox | null): CellBox | null => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);

export function beginFit(g: FitGround, o: FitAsk, h: Float32Array = new Float32Array(g.h)): Fit {
  const n = g.cols * g.rows, R = Math.max(0.75, o.radius / g.cell);
  return { g, o, R, near: new Float32Array(n), wx: new Float32Array(n), wy: new Float32Array(n), hill: o.brush === 'land' ? new Float32Array(n) : null, broad: o.brush === 'sea' ? broadOf(g, R) : null, h, box: null, pts: [] };
}

/** The stroke carried on to a place (cells). Gives the cells whose heights it changed (null: none). */
export function fitTo(fit: Fit, q: [number, number]): CellBox | null {
  const a = fit.pts[fit.pts.length - 1] ?? q;
  fit.pts.push(q);
  const box = reach(fit, a, q);
  if (box) shape(fit, box);
  fit.box = join(fit.box, box);
  return box;
}

/** The cells a piece of the stroke comes nearer to than any before it. */
function reach(fit: Fit, a: [number, number], b: [number, number]): CellBox | null {
  const { g, o, R, near, wx, wy } = fit, out = OUT[o.brush], amp = WANDER * clamp(o.rough) * R, far = out * R + amp + 1, [m0, m1, unit] = g.at;
  const c0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - far)), c1 = Math.min(g.cols - 1, Math.ceil(Math.max(a[0], b[0]) + far));
  const r0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - far)), r1 = Math.min(g.rows - 1, Math.ceil(Math.max(a[1], b[1]) + far));
  if (c0 > c1 || r0 > r1) return null;
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, inv = L2 > 0 ? 1 / L2 : 0, lim = far * Math.SQRT2 * far * Math.SQRT2, out2 = out * R * out * R;
  // The wander: two long waves, sized to the brush, so the whole shape bends and its rim stays smooth.
  const Rm = R * unit, x1 = new NoiseField(2.2 * Rm, o.seed + 301), x2 = new NoiseField(1.1 * Rm, o.seed + 332), y1 = new NoiseField(2.2 * Rm, o.seed + 302), y2 = new NoiseField(1.1 * Rm, o.seed + 333);
  let ca = Infinity, cb = -1, ra = Infinity, rb = -1;
  for (let r = r0; r <= r1; r++) for (let c = c0, i = r * g.cols + c0; c <= c1; c++, i++) {
    let t = ((c - a[0]) * dx + (r - a[1]) * dy) * inv; t = t < 0 ? 0 : t > 1 ? 1 : t;
    let ex = c - a[0] - dx * t, ey = r - a[1] - dy * t;
    if (ex * ex + ey * ey > lim) continue;
    if (amp > 0) {
      let u = wx[i], v = wy[i];
      if (u === 0) {
        const x = m0 + (c + 0.5) * unit - 0.5, y = m1 + (r + 0.5) * unit - 0.5;
        u = wx[i] = 2 + (2 * x1.at(x, y) - 1 + 0.5 * (2 * x2.at(x, y) - 1)) / 1.5;
        v = wy[i] = 2 + (2 * y1.at(x, y) - 1 + 0.5 * (2 * y2.at(x, y) - 1)) / 1.5;
      }
      const px = c + (u - 2) * amp, py = r + (v - 2) * amp;
      t = ((px - a[0]) * dx + (py - a[1]) * dy) * inv; t = t < 0 ? 0 : t > 1 ? 1 : t;
      ex = px - a[0] - dx * t; ey = py - a[1] - dy * t;
    }
    const d2 = ex * ex + ey * ey;
    if (d2 >= out2) continue;
    const v = out - Math.sqrt(d2) / R;
    if (v > near[i]) { near[i] = v; if (c < ca) ca = c; if (c > cb) cb = c; if (r < ra) ra = r; if (r > rb) rb = r; }
  }
  return cb < 0 ? null : [ca, ra, cb, rb];
}

/** The new heights of the cells in a box. */
function shape(fit: Fit, box: CellBox): void { if (fit.o.brush === 'sea') sink(fit, box); else rise(fit, box); }

// ---------------------------------------------------------------------------------------------------------- the sea

/** How much of the sinking reaches the wide band: a share of the mean height of the land there. */
const ARMS = 0.4;
/** The broad highest and mean ground (metres over the sea, sea as 0): what a stroke must sink to flood all under it. */
function broadOf(g: FitGround, R: number): Broad {
  const step = Math.max(1, Math.round(R / 4)), cols = Math.ceil(g.cols / step), rows = Math.ceil(g.rows / step), top = new Float32Array(cols * rows), mean = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let hi = 0, sum = 0, n = 0;
    for (let y = r * step; y < Math.min(g.rows, (r + 1) * step); y++) for (let x = c * step, i = y * g.cols + x; x < Math.min(g.cols, (c + 1) * step); x++, i++) { const v = g.h[i] - g.sea; n++; if (v > 0) { sum += v; if (v > hi) hi = v; } }
    top[r * cols + c] = hi; mean[r * cols + c] = sum / n;
  }
  const k = R / step;
  widest(top, cols, rows, Math.ceil(2.5 * k));
  for (let p = 0; p < 2; p++) { blur(top, cols, rows, Math.round(k)); blur(mean, cols, rows, Math.round(2 * k)); }
  return { step, cols, rows, top, mean };
}
/** Each place takes the highest within `d` places along rows and columns. */
function widest(a: Float32Array, cols: number, rows: number, d: number): void {
  const line = (o: number, st: number, n: number, src: Float32Array, q: Int32Array) => {
    for (let i = 0; i < n; i++) src[i] = a[o + i * st];
    let h = 0, t = 0;
    for (let i = 0; i < n + d; i++) {
      if (i < n) { while (t > h && src[q[t - 1]] <= src[i]) t--; q[t++] = i; }
      if (i >= d) { while (q[h] < i - 2 * d) h++; a[o + (i - d) * st] = src[q[h]]; }
    }
  };
  const L = Math.max(cols, rows), src = new Float32Array(L), q = new Int32Array(L + 1);
  for (let r = 0; r < rows; r++) line(r * cols, 1, cols, src, q);
  for (let c = 0; c < cols; c++) line(c, cols, rows, src, q);
}
/** The mean within `d` places along rows and columns. */
function blur(a: Float32Array, cols: number, rows: number, d: number): void {
  if (d < 1) return;
  const line = (o: number, st: number, n: number, src: Float32Array) => {
    for (let i = 0; i < n; i++) src[i] = a[o + i * st];
    let sum = 0; for (let k = -d; k <= d; k++) sum += src[Math.max(0, Math.min(n - 1, k))];
    for (let i = 0; i < n; i++) { a[o + i * st] = sum / (2 * d + 1); sum += src[Math.min(n - 1, i + d + 1)] - src[Math.max(0, i - d)]; }
  };
  const src = new Float32Array(Math.max(cols, rows));
  for (let r = 0; r < rows; r++) line(r * cols, 1, cols, src);
  for (let c = 0; c < cols; c++) line(c, cols, rows, src);
}
function sink(fit: Fit, box: CellBox): void {
  const { g, o, near, h, broad } = fit, H = g.h, sea = g.sea, w = box[2] - box[0] + 1, n = box[3] - box[1] + 1, st = broad!.step, deep = Math.max(0.5, o.height), over = 0.35 * deep;
  const top = new Float32Array(w * n), mean = new Float32Array(w * n), from = { cols: broad!.cols, rows: broad!.rows, cell: st, x0: 0, y0: 0 };
  coarseField({ ...from, h: broad!.top }, box[0] + 0.5, -(box[1] + 0.5), 1, w, n, { v: top, sx: null, sy: null });
  coarseField({ ...from, h: broad!.mean }, box[0] + 0.5, -(box[1] + 0.5), 1, w, n, { v: mean, sx: null, sy: null });
  for (let r = box[1], k = 0; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++, k++) {
    if (near[i] === 0) continue;
    const e = OUT.sea - near[i], was = H[i] - sea, wide = ARMS * mean[k];
    let v = was - Math.max(0, top[k] + over - wide) * (1 - S((e - 0.3) / 1.6)) - wide * (1 - S((e - 1.2) / 2.3));
    // Under water the depth runs flat far down (as steep as the land at the shore: no wall, no ditch); old sea never gets shallower.
    if (v < 0) { v = -deep * (1 - Math.exp(v / deep)); if (was < 0) v = Math.min(v, was); }
    h[i] = sea + v;
  }
}

// ---------------------------------------------------------------------------------------------------------- the land

/** The land's hills at a place, 0 to 1: half of them the map's own size, as its starts have them, half the brush's. */
class Hills {
  private readonly a: Field; private readonly b: Field;
  constructor(long: number, R: number, unit: number, seed: number) { this.a = new Field(long / 4.5, seed, unit, 4); this.b = new Field(4 * R, seed + 4001, unit, 3); }
  at(x: number, y: number): number { return 0.5 * this.a.at(x, y) + 0.5 * this.b.at(x, y); }
}
/** Land as the starts make it (ridges, bent, on broad waves), at any size. */
class Field {
  private readonly waves: NoiseField[] = []; private readonly bend: NoiseField[]; private readonly ridges: Array<{ a: NoiseField; b: NoiseField; e: number; amp: number }> = []; private readonly size: number; private norm = 0;
  constructor(size: number, seed: number, unit: number, octaves: number) {
    this.size = size;
    // (No wave shorter than four of the cells it is asked at.)
    for (let k = 0, sz = size; k < 2 && sz >= 4 * unit; k++, sz /= 2) this.waves.push(new NoiseField(sz, seed + k * 31));
    this.bend = [new NoiseField(size * 0.5, seed + 91), new NoiseField(size * 0.25, seed + 122), new NoiseField(size * 0.5, seed + 92), new NoiseField(size * 0.25, seed + 123)];
    for (let k = 0, sz = size * 0.55, amp = 1; k < octaves && (k === 0 || sz >= 4 * unit); k++, sz /= 2.1, amp *= 0.5) { this.ridges.push({ a: new NoiseField(sz, seed + 5 + k * 17), b: new NoiseField(sz * 1.2, seed + 5 + k * 17 + 7001), e: Math.min(0.5, (1.5 * unit) / sz), amp }); this.norm += amp; }
  }
  at(x: number, y: number): number {
    let m = 0, k = 1, q = 0;
    for (const w of this.waves) { m += k * (2 * w.at(x, y) - 1); q += k; k *= 0.5; }
    const b = this.bend, f = this.size * 0.18, bx = x + ((2 * b[0].at(x, y) - 1 + 0.5 * (2 * b[1].at(x, y) - 1)) / 1.5) * f, by = y + ((2 * b[2].at(x, y) - 1 + 0.5 * (2 * b[3].at(x, y) - 1)) / 1.5) * f;
    let sum = 0;
    for (const r of this.ridges) { const d = (r.a.at(bx, by) + r.b.at(bx, by) - 1) * Math.SQRT2, v = Math.max(0, 1 + r.e - Math.sqrt(d * d + r.e * r.e)); sum += r.amp * v * v; }
    return 0.3 * (0.5 + 0.5 * (q ? m / q : 0)) + 0.7 * (sum / this.norm);
  }
}
function rise(fit: Fit, box: CellBox): void {
  const { g, o, near, h } = fit, H = g.h, sea = g.sea, [m0, m1, unit] = g.at, hill = fit.hill!, hills = new Hills(g.long, fit.R * unit, unit, o.seed), high = Math.max(0.5, o.height), fillet = 0.12 * high;
  const push = 0.35 + 0.3 * clamp(o.rough);
  for (let r = box[1]; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++) {
    if (near[i] === 0) continue;
    if (hill[i] === 0) hill[i] = 1 + hills.at(m0 + (c + 0.5) * unit - 0.5, m1 + (r + 0.5) * unit - 0.5);
    const e = OUT.land - near[i], f = hill[i] - 1, a = H[i] - sea;
    // How far inland a place lies, in brushes: hills push the shore out, valleys pull it in.
    const s = 1 + push * (2 * f - 1) * 1.6 - e;
    // From the shore the land rises gently, then to its hills; under water it falls ever faster.
    const z = s > 0 ? high * (0.9 * S(s / 1.2) + 0.1 * Math.min(1, s / 1.2)) * (0.4 + 0.9 * f) : -high * (0.08 * -s + 0.9 * s * s);
    // On old land the new hills give way as it rises, so that they run out on its plain.
    const old = a > 0 ? 1 - S(a / (0.6 * high)) : 1, t = z > 0 ? z * old : z;
    const both = 0.5 * (a + t + Math.sqrt((a - t) * (a - t) + fillet * fillet));
    h[i] = H[i] + (both - a) * (1 - S((e - 1.4) / 0.8)) * (a > 0 ? 1 - S(a / high) : 1);
  }
}
