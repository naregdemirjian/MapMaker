// Strokes of Sea and Land that fit the land around (step L1, D8058 on). The user: "I just paint on the land, and it
// almost makes it look like it was originally the coast was starting from there". The brush says only where and how
// much, over a wide band; the shore comes out of the ground itself:
//  - SEA, "the sea rises here": the land sinks, all of it under the stroke and a little in a wide band round it. So the
//    new shore is a height line of the old land: low ground floods, ridges stay as headlands.
//  - LAND, "the land rises here": hills are added before the shore is found, so capes lie on ridges and coves at
//    valleys, and the new land meets the old by a smooth maximum.
// Everything is worked out a cell at a time from the ground as it was and the way of the stroke, so a stroke can be
// fitted piece by piece while it is drawn (`fitTo`), and formed again from the same start with other numbers (`refit`).
// When it ends, hollows the sea does not reach are filled (`endFit`).
// Plain functions on arrays: nothing here knows the project. The trial it comes from: `trials/coast/NOTES.md`.
import { hillsOn, levelsOf, plain, ridge, valley, type Levels } from './flat-forms.ts';
import { beginLake, lakeOn, type LakeFit } from './flat-lake.ts';
import { Field, NoiseField } from './flat-noise.ts';
import { coarseField } from './flat-surface.ts';

export type CellBox = [number, number, number, number];
/** (D8072 to D8074) The brushes that fit: Sea and Land, those of `flat-forms.ts`, and Lake (`flat-lake.ts`). */
export type FitBrush = 'sea' | 'land' | 'ridge' | 'hills' | 'valley' | 'plain' | 'lake';
export const FIT_BRUSHES: readonly string[] = ['sea', 'land', 'ridge', 'hills', 'valley', 'plain', 'lake'];
/** Of them, those there is no plain brush of: they always fit. */
export const FIT_ONLY: readonly string[] = ['valley', 'plain', 'lake'];
/** Of them, those that go by the whole of the stroke's way: worked out all along with each piece, and once more when it ends. */
const WHOLE: readonly string[] = ['ridge', 'valley', 'lake'];
/** What a stroke is fitted with: its half width and its height (Sea: how deep) in metres, how far its shape wanders (0 to 1, by the brush's size), its lot. */
export interface FitAsk { brush: FitBrush; radius: number; height: number; rough: number; seed: number; /** (Lake) Its water is held where the land beyond lies lower (D8075). */ hold?: boolean }
/**
 * The ground a stroke is fitted into: the map's cells, or a window of finer ones. `at`: where its first cell lies and how
 * wide its cells are, in the map's own cells ([0, 0, 1]: the whole map), so that a stroke makes the same land on either.
 * `long`: the map's longer side in its own cells.
 */
export interface FitGround { cols: number; rows: number; cell: number; h: Float32Array; sea: number; at: [number, number, number]; long: number; /** (Lake) The lakes there are: each cell's, counted from 1; how high the water of each stands. */ old?: Uint16Array; oldLevel?: number[] }

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** How far from the stroke's line each kind reaches, in brushes, before the wander. */
export const OUT: Record<FitBrush, number> = { sea: 3.5, land: 2.2, ridge: 2.3, hills: 2.4, valley: 2, plain: 2.4, lake: 2.2 };
/** How far the shape wanders at the most, in brushes, at a roughness of 1. */
export const WANDER = 1.5;
/** How far a stroke can change the ground at the most, in brushes, at any roughness. */
export const fitReach = (brush: FitBrush): number => OUT[brush] + WANDER;
/** How far the shore wanders for a roughness (0 to 1) and a brush's half width, metres: a middle figure, to show beside the slider. */
export const roughMetres = (rough: number, radius: number): number => 0.7 * clamp(rough) * radius;

export interface Fit {
  g: FitGround; o: FitAsk;
  /** The brush's half width, cells. */
  R: number;
  /** How near each cell is to the stroke's line after its wander: `out` less the distance in brushes; 0: out of reach. */
  near: Float32Array;
  /** Each cell's own wander (2 added) and, for land, its hills (1 added); 0: not asked yet. */
  wx: Float32Array; wy: Float32Array; hill: Float32Array | null;
  /** The way from the stroke's line to each cell, one long (Range, Valley: spurs and ravines run along it). */
  ux: Float32Array | null; uy: Float32Array | null;
  /** The broad highest and mean ground round each place, on a coarse grid (Sea). */
  broad: Broad | null;
  /** The land's broad level (Valley, Plain). */
  levels: Levels | null;
  /** The water so far (Lake). */
  lake: LakeFit | null;
  /** The new heights. */
  h: Float32Array;
  /** The cells changed so far, and the line so far (cells). */
  box: CellBox | null; pts: Array<[number, number]>;
}
export interface Broad { step: number; cols: number; rows: number; top: Float32Array; mean: Float32Array }

export const S = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const join = (a: CellBox | null, b: CellBox | null): CellBox | null => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);

export function beginFit(g: FitGround, o: FitAsk, h: Float32Array = new Float32Array(g.h)): Fit {
  const n = g.cols * g.rows, R = Math.max(0.75, o.radius / g.cell), b = o.brush, falls = b === 'ridge' || b === 'valley';
  return { g, o, R, near: new Float32Array(n), wx: new Float32Array(n), wy: new Float32Array(n), hill: b === 'land' || b === 'hills' ? new Float32Array(n) : null, ux: falls ? new Float32Array(n) : null, uy: falls ? new Float32Array(n) : null, levels: b === 'valley' || b === 'plain' ? levelsOf(g, R, b) : null, broad: o.brush === 'sea' ? broadOf(g, R) : null, lake: b === 'lake' ? beginLake(g, broadOf(g, R, 1.2, 0.6)) : null, h, box: null, pts: [] };
}

/** The stroke carried on to a place (cells). Gives the cells whose heights it changed (null: none). */
export function fitTo(fit: Fit, q: [number, number]): CellBox | null {
  const a = fit.pts[fit.pts.length - 1] ?? q;
  fit.pts.push(q);
  const box = reach(fit, a, q);
  fit.box = join(fit.box, box);
  // (A valley's floor and a lake's level go by the whole of the way: each piece may change them all along.)
  if (fit.o.brush === 'valley') return fit.box ? valley(fit, fit.box) : null;
  if (fit.o.brush === 'lake') return fit.box ? lakeOn(fit, fit.box, false) : null;
  if (box) shape(fit, box);
  return box;
}

/**
 * The stroke ended: water that the fitting left in hollows is made land, just over the sea. A Sea stroke: all that
 * joins neither the sea there was nor the middle of the stroke. A Land stroke: only small ones (a lagoon ringed with
 * land on purpose stays). Gives the cells changed.
 */
export function endFit(fit: Fit): CellBox | null {
  const b = fit.box;
  if (!b) return null;
  // (Once more now that it is whole: so the ground is the same however the stroke came about.)
  if (WHOLE.includes(fit.o.brush)) { shape(fit, b); return b; }
  if (fit.o.brush !== 'sea' && fit.o.brush !== 'land') return null;
  const { g, o, R, near, h } = fit, w = b[2] - b[0] + 1, n = b[3] - b[1] + 1, sea = g.sea, isSea = o.brush === 'sea', few = 0.6 * R * R, over = Math.max(0.02, 0.002 * o.height);
  // 1: water not reached yet; 2: joined to open water (at the box's edge it goes on outside).
  const kind = new Uint8Array(w * n), q = new Int32Array(w * n);
  let t = 0, box: CellBox | null = null;
  for (let r = 0, k = 0; r < n; r++) for (let c = 0, i = (b[1] + r) * g.cols + b[0]; c < w; c++, i++, k++) {
    if (h[i] >= sea) continue;
    const open = r === 0 || c === 0 || r === n - 1 || c === w - 1 || (isSea && (g.h[i] < sea || near[i] > OUT.sea - 0.5));
    kind[k] = open ? 2 : 1;
    if (open) q[t++] = k;
  }
  const spread = (from: number, to: number): number => {
    for (let k = from; k < to; k++) {
      const i = q[k], c = i % w;
      if (c > 0 && kind[i - 1] === 1) { kind[i - 1] = 2; q[to++] = i - 1; }
      if (c < w - 1 && kind[i + 1] === 1) { kind[i + 1] = 2; q[to++] = i + 1; }
      if (i >= w && kind[i - w] === 1) { kind[i - w] = 2; q[to++] = i - w; }
      if (i < w * (n - 1) && kind[i + w] === 1) { kind[i + w] = 2; q[to++] = i + w; }
    }
    return to;
  };
  spread(0, t);
  for (let k = 0; k < kind.length; k++) {
    if (kind[k] !== 1) continue;
    kind[k] = 2; q[0] = k;
    const many = spread(0, 1), at = (j: number) => (b[1] + ((j / w) | 0)) * g.cols + b[0] + (j % w);
    if (!isSea) { let mine = false; for (let j = 0; j < many && !mine; j++) mine = near[at(q[j])] > OUT.land - 1.4; if (many > few || !mine) continue; }
    for (let j = 0; j < many; j++) { const i = at(q[j]), c = i % g.cols, r = (i - c) / g.cols; h[i] = sea + over + 0.15 * (sea - h[i]); box = join(box, [c, r, c, r]); }
  }
  return box;
}

/**
 * The same stroke formed again from the ground it began on, with another height, roughness or lot, in the same `h`.
 * Gives the cells that can differ: where it was and where it is.
 */
export function refit(fit: Fit, to: Partial<Pick<FitAsk, 'height' | 'rough' | 'seed'>>): CellBox | null {
  const { g, h } = fit, was = fit.box, o = { ...fit.o, ...to }, lot = o.seed !== fit.o.seed, way = lot || o.rough !== fit.o.rough;
  if (was) for (let r = was[1]; r <= was[3]; r++) { const i = r * g.cols; h.set(g.h.subarray(i + was[0], i + was[2] + 1), i + was[0]); if (way) fit.near.fill(0, i + was[0], i + was[2] + 1); }
  if (lot) { fit.wx.fill(0); fit.wy.fill(0); fit.hill?.fill(0); }
  fit.o = o;
  if (way) {
    // (A long stroke's way with the places left out that hardly bend it.)
    const line = fit.pts.length > 60 ? thin(fit.pts, 0.03 * fit.R) : fit.pts;
    fit.box = null;
    for (let k = 0; k < line.length; k++) fit.box = join(fit.box, reach(fit, line[Math.max(0, k - 1)], line[k]));
  }
  if (fit.box && !WHOLE.includes(o.brush)) shape(fit, fit.box);
  endFit(fit);
  return join(was, fit.box);
}
/** A line's places that carry its shape, to within `tol`. */
function thin(p: Array<[number, number]>, tol: number): Array<[number, number]> {
  const keep = new Uint8Array(p.length), todo: Array<[number, number]> = [[0, p.length - 1]];
  keep[0] = keep[p.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop()!, [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, L2 = dx * dx + dy * dy;
    let far = -1, most = tol * tol;
    for (let i = a + 1; i < b; i++) { const t = L2 > 0 ? clamp(((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / L2) : 0, ex = p[i][0] - ax - dx * t, ey = p[i][1] - ay - dy * t, d = ex * ex + ey * ey; if (d > most) { most = d; far = i; } }
    if (far > 0) { keep[far] = 1; todo.push([a, far], [far, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
/** How far the ground at a cell is the stroke's own, 0 to 1: what was worked there finer goes by as much. */
export function fitHold(fit: Fit, i: number): number {
  const v = fit.near[i];
  if (v === 0) return 0;
  switch (fit.o.brush) {
    case 'sea': return 1 - S((OUT.sea - v - 0.3) / 1.6);
    case 'land': return 1 - S((OUT.land - v - 0.8) / 1);
    case 'valley': return 1 - S((OUT.valley - v - 0.1) / 1.3);
    case 'plain': return 1 - S((OUT.plain - v - 0.3) / 2.1);
    case 'lake': return 1 - S((OUT.lake - v - 0.3) / 1.25);
    default: return 0;
  }
}

/** The cells a piece of the stroke comes nearer to than any before it. */
function reach(fit: Fit, a: [number, number], b: [number, number]): CellBox | null {
  const { g, o, R, near, wx, wy, ux, uy } = fit, out = OUT[o.brush], amp = WANDER * clamp(o.rough) * R, far = out * R + (ux ? 1.26 : 1) * amp + 1, [m0, m1, unit] = g.at;
  const c0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - far)), c1 = Math.min(g.cols - 1, Math.ceil(Math.max(a[0], b[0]) + far));
  const r0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - far)), r1 = Math.min(g.rows - 1, Math.ceil(Math.max(a[1], b[1]) + far));
  if (c0 > c1 || r0 > r1) return null;
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, inv = L2 > 0 ? 1 / L2 : 0, lim = far * Math.SQRT2 * far * Math.SQRT2, out2 = out * R * out * R;
  // The wander: two long waves, sized to the brush, so the whole shape bends and its rim stays smooth.
  const Rm = R * unit, x1 = new NoiseField(2.2 * Rm, o.seed + 301), x2 = new NoiseField(1.1 * Rm, o.seed + 332), y1 = new NoiseField(2.2 * Rm, o.seed + 302), y2 = new NoiseField(1.1 * Rm, o.seed + 333);
  // (Range: a shorter one too, so that its crest zigzags.)
  const x3 = o.brush === 'ridge' ? new NoiseField(0.6 * Rm, o.seed + 341) : null, y3 = o.brush === 'ridge' ? new NoiseField(0.6 * Rm, o.seed + 342) : null;
  let ca = Infinity, cb = -1, ra = Infinity, rb = -1;
  for (let r = r0; r <= r1; r++) for (let c = c0, i = r * g.cols + c0; c <= c1; c++, i++) {
    let t = ((c - a[0]) * dx + (r - a[1]) * dy) * inv; t = t < 0 ? 0 : t > 1 ? 1 : t;
    let ex = c - a[0] - dx * t, ey = r - a[1] - dy * t;
    if (ex * ex + ey * ey > lim) continue;
    if (amp > 0) {
      let u = wx[i], v = wy[i];
      if (u === 0) {
        const x = m0 + (c + 0.5) * unit - 0.5, y = m1 + (r + 0.5) * unit - 0.5;
        wx[i] = 2 + (2 * x1.at(x, y) - 1 + 0.5 * (2 * x2.at(x, y) - 1)) / 1.5 + (x3 ? 0.26 * (2 * x3.at(x, y) - 1) : 0);
        wy[i] = 2 + (2 * y1.at(x, y) - 1 + 0.5 * (2 * y2.at(x, y) - 1)) / 1.5 + (y3 ? 0.26 * (2 * y3.at(x, y) - 1) : 0);
        // (Read back as they are kept, so that the first piece to ask and a later one have the same to the last bit.)
        u = wx[i]; v = wy[i];
      }
      const px = c + (u - 2) * amp, py = r + (v - 2) * amp;
      t = ((px - a[0]) * dx + (py - a[1]) * dy) * inv; t = t < 0 ? 0 : t > 1 ? 1 : t;
      ex = px - a[0] - dx * t; ey = py - a[1] - dy * t;
    }
    const d2 = ex * ex + ey * ey;
    if (d2 >= out2) continue;
    const v = out - Math.sqrt(d2) / R;
    if (v > near[i]) { near[i] = v; if (ux) { const d = Math.sqrt(d2) || 1; ux[i] = ex / d; uy![i] = ey / d; } if (c < ca) ca = c; if (c > cb) cb = c; if (r < ra) ra = r; if (r > rb) rb = r; }
  }
  return cb < 0 ? null : [ca, ra, cb, rb];
}

/** The new heights of the cells in a box. */
function shape(fit: Fit, box: CellBox): void { ({ sea: sink, land: rise, ridge, hills: hillsOn, valley, plain, lake: lakeOn })[fit.o.brush](fit, box); }

// ---------------------------------------------------------------------------------------------------------- the sea

/** How much of the sinking reaches the wide band: a share of the mean height of the land there. */
const ARMS = 0.4;
/** The broad highest and mean ground (metres over the sea, sea as 0): what a stroke must sink to flood all under it. */
function broadOf(g: FitGround, R: number, far = 2.5, soft = 1): Broad {
  const step = Math.max(1, Math.round(R / 4)), cols = Math.ceil(g.cols / step), rows = Math.ceil(g.rows / step), top = new Float32Array(cols * rows), mean = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let hi = 0, sum = 0, n = 0;
    for (let y = r * step; y < Math.min(g.rows, (r + 1) * step); y++) for (let x = c * step, i = y * g.cols + x; x < Math.min(g.cols, (c + 1) * step); x++, i++) { const v = g.h[i] - g.sea; n++; if (v > 0) { sum += v; if (v > hi) hi = v; } }
    top[r * cols + c] = hi; mean[r * cols + c] = sum / n;
  }
  const k = R / step;
  widest(top, cols, rows, Math.ceil(far * k));
  for (let p = 0; p < 2; p++) { blur(top, cols, rows, Math.round(soft * k)); blur(mean, cols, rows, Math.round(2 * k)); }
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
export function blur(a: Float32Array, cols: number, rows: number, d: number): void {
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
  // How steep a metre of sinking over one brush looks: slopes are drawn steeper on larger maps by the root of the cell (`groundPicture`).
  const steep = (0.6 * Math.sqrt(g.cell / g.at[2])) / (0.66 * fit.R * g.cell);
  const top = new Float32Array(w * n), mean = new Float32Array(w * n), from = { cols: broad!.cols, rows: broad!.rows, cell: st, x0: 0, y0: 0 };
  coarseField({ ...from, h: broad!.top }, box[0] + 0.5, -(box[1] + 0.5), 1, w, n, { v: top, sx: null, sy: null });
  coarseField({ ...from, h: broad!.mean }, box[0] + 0.5, -(box[1] + 0.5), 1, w, n, { v: mean, sx: null, sy: null });
  for (let r = box[1], k = 0; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++, k++) {
    if (near[i] === 0) continue;
    const e = OUT.sea - near[i], was = H[i] - sea, wide = ARMS * mean[k], down = Math.max(0, top[k] + over - wide);
    // (High land for so small a brush: it sinks over a wider band, up to twice as wide, so no even wall runs along the water.)
    const far = 1.6 * Math.min(2, Math.sqrt(Math.max(1, down * steep)));
    let v = was - down * (1 - S((e - 0.3) / far)) - wide * (1 - S((e - 1.2) / 2.3));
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
    const z = s > 0 ? high * (0.9 * S(s / 1.2) + 0.1 * Math.min(1, s / 1.2)) * (0.15 + 1.35 * f) : -high * (0.08 * -s + 0.9 * s * s);
    // On old land the new hills give way as it rises, so that they run out on its plain.
    const old = a > 0 ? 1 - S(a / (0.6 * high)) : 1, t = z > 0 ? z * old : z;
    const both = 0.5 * (a + t + Math.sqrt((a - t) * (a - t) + fillet * fillet));
    h[i] = H[i] + (both - a) * (1 - S((e - 1.4) / 0.8)) * (a > 0 ? 1 - S(a / high) : 1);
  }
}
