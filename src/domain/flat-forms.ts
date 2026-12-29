// More strokes that fit the land around (step L3, D8072 on), shapes for the engine of `flat-fit.ts`: each cell is
// worked out from the ground as it was and how near it lies to the stroke's line. Nothing here knows the project.
//  - RANGE: mountains along the line, on top of the land there was. Not noise cut out by a brush (that made lumps in a
//    band): from the crest spurs run down both flanks, gullies down the spurs, each along the fall of the slope it
//    lies on, and they fork as real ones do. Spurs reach far out, the valleys between them end early, and all of it
//    runs out level: so the foot is uneven and no edge shows.
//  - HILLS: the land's own kind of hills, under a wide soft cover.
//  - VALLEY (D8073): a floor worked out along the whole way: it never rises towards the lower end, lies under the lowest
//    ground it crosses, and the deeper under the land the higher the land is. Its sides are the land beside it, drawn
//    down to the floor, with ravines between spurs; so no trench of one shape, and no hollows strung along it.
//  - PLAIN: the land's relief made smaller about its own broad level, which stays as it was: no table at one height.
import { blur, OUT, S, WANDER, type CellBox, type Fit, type FitGround } from './flat-fit.ts';
import { Field, NoiseField } from './flat-noise.ts';
import { coarseField } from './flat-surface.ts';

const TURN = 2048, WAVE = Float32Array.from({ length: TURN + TURN / 4 }, (_, k) => Math.cos((2 * Math.PI * k) / TURN));
/** Stripes across a direction that may turn from place to place, in phase over about two of their widths, then by lot: so they part and join. */
class Stripes {
  /** Where in a stripe the place last asked lies: 0 at a crest, to -1 and 1 at the furrows beside it; how sure that is, 0 to 1. */
  p = 0; sure = 0;
  private readonly seed: number;
  constructor(seed: number) { this.seed = seed; }
  /** `x`, `y`: the place, in 1.4 widths of a stripe. `ux`, `uy`: across the stripes, one long. */
  at(x: number, y: number, ux: number, uy: number): void {
    const i = Math.floor(x), j = Math.floor(y), fx = ux * 1.4 * TURN, fy = uy * 1.4 * TURN;
    let C = 0, D = 0, W = 0;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      let q = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(this.seed, 982451653)) | 0;
      q = Math.imul(q ^ (q >>> 13), 1274126177); q ^= q >>> 16;
      const dx = x - a - 0.2 - (q & 1023) * 0.000586, dy = y - b - 0.2 - ((q >>> 10) & 1023) * 0.000586, d2 = dx * dx + dy * dy;
      if (d2 >= 1.44) continue;
      const w = 1 - d2 / 1.44, w2 = w * w, k = Math.round(fx * dx + fy * dy) & (TURN - 1);
      C += w2 * WAVE[k]; D += w2 * WAVE[k + TURN * 0.75 & (TURN - 1)]; W += w2;
    }
    this.p = Math.atan2(D, C) / Math.PI;
    this.sure = Math.min(1, (2.5 * Math.sqrt(C * C + D * D)) / (W || 1));
  }
}

/** Places half a brush apart along the stroke's line (cells). */
function placesOf(fit: Fit): { x: number[]; y: number[] } {
  const { R, pts } = fit, x: number[] = [pts[0][0]], y: number[] = [pts[0][1]], step = Math.max(1, 0.5 * R);
  let left = step;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, L = Math.hypot(dx, dy);
    let s = left;
    for (; s <= L; s += step) { x.push(ax + (dx * s) / L); y.push(ay + (dy * s) / L); }
    left = s - L;
  }
  const e = pts[pts.length - 1];
  if (Math.hypot(e[0] - x[x.length - 1], e[1] - y[y.length - 1]) > 0.05 * step) { x.push(e[0]); y.push(e[1]); }
  return { x, y };
}
/**
 * What the line is like about a cell, from its places in reach, the nearest by far the most: so it changes smoothly
 * everywhere, also inside a bend, where the nearest place of the line jumps from one arm to the other (spurs and ravines
 * that went by it had a crack there).
 */
class About {
  /** The way out from the line there, one long; the mean of `a` and of `b`. */
  ux = 0; uy = 0; a = 0; b = 0;
  private readonly x: ArrayLike<number>; private readonly y: ArrayLike<number>; private readonly A: ArrayLike<number> | null; private readonly B: ArrayLike<number> | null; private readonly c2: number; private readonly far: number;
  private list: number[] = []; private bx = NaN; private by = NaN;
  private readonly wx: Float32Array; private readonly wy: Float32Array; private readonly amp: number;
  constructor(fit: Fit, reach: number, x: ArrayLike<number>, y: ArrayLike<number>, A: ArrayLike<number> | null = null, B: ArrayLike<number> | null = null) {
    this.x = x; this.y = y; this.A = A; this.B = B; this.wx = fit.wx; this.wy = fit.wy; this.amp = WANDER * Math.max(0, Math.min(1, fit.o.rough)) * fit.R;
    this.c2 = (reach * fit.R) ** 2; this.far = (reach * fit.R + 1.3 * this.amp + 12) ** 2;
  }
  /** At the cell `i` in column `c`, row `r`. `vx`, `vy`: the way from the nearest place of the line, `d` brushes off: it holds close to the line. False: none in reach. */
  at(i: number, c: number, r: number, vx: number, vy: number, d: number): boolean {
    // (Where the cell lies after its wander: the line bends by it.)
    const { x, y, A, B, c2, amp } = this, bx = c >> 4, by = r >> 4, px = amp > 0 ? c + (this.wx[i] - 2) * amp : c, py = amp > 0 ? r + (this.wy[i] - 2) * amp : r;
    // (The places in reach of a square of 16 cells, kept until a cell lies in another.)
    if (bx !== this.bx || by !== this.by) { this.bx = bx; this.by = by; this.list = []; for (let k = 0; k < x.length; k++) { const dx = x[k] - bx * 16 - 7.5, dy = y[k] - by * 16 - 7.5; if (dx * dx + dy * dy < this.far) this.list.push(k); } }
    let W = 0, sa = 0, sb = 0, sx = 0, sy = 0;
    for (let q = 0; q < this.list.length; q++) {
      const k = this.list[q], dx = px - x[k], dy = py - y[k], u = 1 - (dx * dx + dy * dy) / c2;
      if (u <= 0) continue;
      const u2 = u * u, u4 = u2 * u2, w = u4 * u4 + 1e-12;
      W += w; sx += w * dx; sy += w * dy;
      if (A) sa += w * A[k];
      if (B) sb += w * B[k];
    }
    if (!W) return false;
    this.a = sa / W; this.b = sb / W;
    const m = S((d - 0.15) / 0.5), n = Math.sqrt(sx * sx + sy * sy) || 1, ex = vx * (1 - m) + (sx / n) * m, ey = vy * (1 - m) + (sy / n) * m, l = Math.sqrt(ex * ex + ey * ey);
    if (l > 0.05) { this.ux = ex / l; this.uy = ey / l; } else { this.ux = vx; this.uy = vy; }
    return true;
  }
}

/** A mountain range on the land there was: `height` its crest's, `rough` how deep it is cut. */
export function ridge(fit: Fit, box: CellBox): void {
  const { g, o, R, near, h, ux, uy } = fit, H = g.h, [m0, m1, unit] = g.at, out = OUT.ridge, Rm = R * unit, high = o.height, cut = Math.max(0, Math.min(1, o.rough)), seed = o.seed;
  // How wide the spurs are, and the gullies on them, and those between: by the brush, in the map's cells (none narrower than some four of the cells they are drawn on).
  const way = placesOf(fit), about = new About(fit, out + 0.6, way.x, way.y), wide = [0.72 * Rm, 0.31 * Rm, 0.135 * Rm], on = wide.map((w) => S((w / unit - 3) / 3) * Math.min(1, 2 * cut)), f = wide.map((_, k) => new Stripes(seed + 401 + 37 * k)), scale = wide.map((w) => 1 / (1.4 * w));
  const tall = new NoiseField(3.4 * Rm, seed + 61), tall2 = new NoiseField(1.4 * Rm, seed + 62), lean = new NoiseField(1.7 * Rm, seed + 63), near2 = new NoiseField(2.6 * Rm, seed + 64), reach = out * Rm, round = 0.7 / R;
  // (Crests and furrows rounded over about a cell.)
  const soft = wide.map((w) => Math.min(0.5, (1.6 * unit) / w)), at = (p: number, k: number): number => { const e = soft[k], a = Math.sqrt(p * p + e * e) - e, b = 1 - a; return 1 - (Math.sqrt(b * b + e * e) - e); };
  for (let r = box[1]; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++) {
    if (near[i] === 0) continue;
    const x = m0 + (c + 0.5) * unit - 0.5, y = m1 + (r + 0.5) * unit - 0.5;
    // Where the crest is high the range is wide.
    const big = tall.at(x, y), w = 0.7 + 0.3 * S(1.6 * big - 0.3);
    // (The crest a cell wide, no knife edge.)
    const e = out - near[i], t = (Math.sqrt(e * e + round * round) - round) / (out * w), q = 1 - t;
    if (q <= 0) continue;
    // The spurs lean, here to one side, there to the other, and lie closer here than there.
    const turn = 1.5 * (lean.at(x, y) - 0.5), cs = 1 - turn * turn * 0.5, sn = turn, ok = about.at(i, c, r, ux![i], uy![i], e), ux0 = ok ? about.ux : ux![i], uy0 = ok ? about.uy : uy![i], L0 = Math.sqrt(cs * cs + sn * sn), vx = (ux0 * cs - uy0 * sn) / L0, vy = (ux0 * sn + uy0 * cs) / L0, close = 0.75 + 0.5 * near2.at(x, y);
    // A spur falls slowly and far, the valley beside it fast.
    f[0].at(x * scale[0], y * scale[0], -vy * close, vx * close);
    const p1 = f[0].p, spur = 0.5 + (0.5 - at(p1, 0)) * f[0].sure * on[0], deep = 0.9 + 0.9 * cut, E = 1.75 + deep * (1 - spur), l = Math.log(q), body = Math.exp(E * l);
    let z = body * (1 - 0.3 * on[0] * (1 - spur) * q * q * q);
    // Which way it falls there: out along the flank, and from the spur's crest to its sides (shares of the height a cell of the map).
    const down = (E * body) / (q * reach * w), side = (Math.sign(p1) * f[0].sure * on[0] * deep * -l * body * 2 * close) / wide[0];
    let fx = ux0 * down - vy * side, fy = uy0 * down + vx * side;
    // (From the crest itself on, so that it is no smooth ribbon; less towards the foot.)
    const start = Math.min(1, 0.45 + t / 0.04) * Math.min(1, 2 * q);
    for (let k = 1; k < 3; k++) {
      if (!on[k]) break;
      const L = Math.sqrt(fx * fx + fy * fy) || 1e-9, nx = fx / L, ny = fy / L;
      f[k].at(x * scale[k], y * scale[k], -ny, nx);
      // Gullies as deep as the slope is steep; none on the lines where the slope turns over.
      const a = Math.abs(f[k - 1].p), line = 4 * a * (1 - a), d = 0.36 * on[k] * L * wide[k] * start * line * f[k].sure;
      z -= d * at(f[k].p, k);
      const s2 = (Math.sign(f[k].p) * d * 2) / wide[k];
      fx += -ny * s2; fy += nx * s2;
    }
    const crest = 1 + 0.6 * (big - 0.5) + 0.45 * (tall2.at(x, y) - 0.5);
    h[i] = H[i] + high * crest * Math.max(0, z);
  }
}

/** Hills on the land there was, as high as `height`: made as the map's own are, by the brush's size. (Tried first with the map's own size mixed in: two patterns over each other looked wrinkled.) */
export function hillsOn(fit: Fit, box: CellBox): void {
  const { g, o, R, near, h } = fit, H = g.h, [m0, m1, unit] = g.at, hill = fit.hill!, own = new Field(5 * R * unit, o.seed + 4001, unit, 3), out = OUT.hills;
  for (let r = box[1]; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++) {
    if (near[i] === 0) continue;
    if (hill[i] === 0) { const x = m0 + (c + 0.5) * unit - 0.5, y = m1 + (r + 0.5) * unit - 0.5; hill[i] = 1 + own.at(x, y); }
    const f = Math.max(0, (hill[i] - 1 - 0.2) / 0.6), cover = 1 - S((out - near[i] - 0.2) / (out - 0.2));
    h[i] = H[i] + o.height * f * cover;
  }
}

// ------------------------------------------------------------------------------------------- the land's broad level

/** On a coarse grid (`step` cells): the land's broad level over the sea, and (Plain) how far the ground stands off it, metres. */
export interface Levels { step: number; cols: number; rows: number; mean: Float32Array; off: Float32Array | null }
export function levelsOf(g: FitGround, R: number, brush: 'valley' | 'plain'): Levels {
  const step = Math.max(1, Math.round(R / 4)), cols = Math.ceil(g.cols / step), rows = Math.ceil(g.rows / step), n = cols * rows, mean = new Float32Array(n), much = new Float32Array(n), k = R / step, plainly = brush === 'plain';
  const each = (f: (i: number, q: number) => void) => { for (let r = 0, i = 0; r < g.rows; r++) { const o = Math.floor(r / step) * cols; for (let c = 0; c < g.cols; c++, i++) f(i, o + Math.floor(c / step)); } };
  // (Of the land alone; where there is none about, the sea's level.)
  each((i, q) => { const v = g.h[i] - g.sea; if (v >= 0) { mean[q] += v; much[q]++; } });
  const soft = (a: Float32Array) => { for (let p = 0; p < 2; p++) blur(a, cols, rows, Math.max(1, Math.round((plainly ? 1.5 : 0.7) * k))); };
  soft(mean); soft(much);
  for (let q = 0; q < n; q++) mean[q] = much[q] > 1e-3 ? mean[q] / much[q] : 0;
  if (!plainly) return { step, cols, rows, mean, off: null };
  const off = new Float32Array(n), count = new Float32Array(n);
  each((i, q) => { const v = g.h[i] - g.sea; if (v >= 0) { off[q] += Math.abs(v - mean[q]); count[q]++; } });
  soft(off); soft(count);
  for (let q = 0; q < n; q++) off[q] = count[q] > 1e-3 ? off[q] / count[q] : 0;
  return { step, cols, rows, mean, off };
}
/** A coarse grid's numbers at each cell of a box. */
export function overBox(l: Pick<Levels, 'step' | 'cols' | 'rows'>, a: Float32Array, box: CellBox): Float32Array {
  const w = box[2] - box[0] + 1, n = box[3] - box[1] + 1, v = new Float32Array(w * n);
  coarseField({ cols: l.cols, rows: l.rows, cell: l.step, x0: 0, y0: 0, h: a }, box[0] + 0.5, -(box[1] + 0.5), 1, w, n, { v, sx: null, sy: null });
  return v;
}

/** The relief under the stroke made as low as `height` about the land's broad level. */
export function plain(fit: Fit, box: CellBox): void {
  const { g, o, near, h, levels } = fit, H = g.h, mean = overBox(levels!, levels!.mean, box), off = overBox(levels!, levels!.off!, box), out = OUT.plain, left = Math.max(0.01, o.height);
  for (let r = box[1], k = 0; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++, k++) {
    const was = H[i] - g.sea;
    if (near[i] === 0 || was < 0) continue;
    const b = Math.max(0, mean[k]);
    let by = (b - was) * (1 - left / (left + Math.max(0, off[k])));
    // (Low ground by the sea is not raised: no wall at the shore.)
    if (by > 0) by *= S(was / (0.4 * b + 1e-6));
    h[i] = H[i] + by * (1 - S((out - near[i] - 0.3) / (out - 0.3)));
  }
}

// -------------------------------------------------------------------------------------------------------- the valley

/** The floor along the way: places half a brush apart (cells), its height over the sea there, how wide the valley is (brushes, from its line to its rim). */
interface Floor { x: Float64Array; y: Float64Array; f: Float64Array; w: Float64Array }
function floorOf(fit: Fit): Floor {
  const { g, o, R, levels } = fit, l = levels!, { x, y } = placesOf(fit), deep = Math.max(0.5, o.height);
  const n = x.length, broad = new Float64Array(n), low = new Float64Array(n), f = new Float64Array(n), w = new Float64Array(n);
  const mean = (px: number, py: number): number => { const u = Math.max(0, Math.min(l.cols - 1, (px + 0.5) / l.step - 0.5)), v = Math.max(0, Math.min(l.rows - 1, (py + 0.5) / l.step - 0.5)), i = Math.min(l.cols - 2, Math.floor(u)), j = Math.min(l.rows - 2, Math.floor(v)), a = u - i, b = v - j, q = j * l.cols + i; return l.cols < 2 || l.rows < 2 ? l.mean[0] : (l.mean[q] * (1 - a) + l.mean[q + 1] * a) * (1 - b) + (l.mean[q + l.cols] * (1 - a) + l.mean[q + l.cols + 1] * a) * b; };
  for (let k = 0; k < n; k++) {
    broad[k] = mean(x[k], y[k]);
    // The lowest ground the floor's width takes in (land: the sea's level at the least).
    let lo = Infinity;
    for (let q = 0; q < 17; q++) { const d = q === 0 ? 0 : (q < 9 ? 0.17 : 0.34) * R, a = q * 0.7854, c = Math.max(0, Math.min(g.cols - 1, Math.round(x[k] + d * Math.cos(a)))), r = Math.max(0, Math.min(g.rows - 1, Math.round(y[k] + d * Math.sin(a)))); lo = Math.min(lo, g.h[r * g.cols + c] - g.sea); }
    low[k] = Math.max(0, lo);
  }
  // It falls to the lower end; to the lowest place between, where the way leads through a basin.
  let to = broad[0] < broad[n - 1] ? 0 : n - 1, m = to;
  for (let k = 0; k < n; k++) if (broad[k] < broad[m]) m = k;
  if (broad[m] < broad[to] - 0.3 * deep) to = m;
  const end = broad[to], fall = Math.max(broad[0], broad[n - 1]) - end, least = 0.35 * (1 - Math.min(1, fall / (0.5 * deep)));
  f.fill(Infinity);
  const run = (from: number, dir: 1 | -1) => {
    let s = 0, down = Infinity;
    for (let k = from; ; k += dir) {
      if (k !== from) s += Math.hypot(x[k] - x[k - dir], y[k] - y[k - dir]) / R;
      // As deep under the land as asked where that stands high over the end, next to nothing at the end; it begins at the ground.
      const share = (least + (1 - least) * S((broad[k] - end) / (1.2 * deep))) * S(s / 2);
      down = Math.min(down, broad[k] - deep * share, low[k]);
      f[k] = Math.min(f[k], down);
      if (k === to) break;
    }
  };
  run(0, 1); if (to !== n - 1) run(n - 1, -1);
  // (Level stretches fall a little too, for the water.)
  let all = 0; const s = new Float64Array(n); for (let k = 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(x[k] - x[k - 1], y[k] - y[k - 1]); all = s[n - 1] || 1;
  for (let k = 0; k < n; k++) { w[k] = 1.45 * (0.7 + 0.45 * Math.max(0, Math.min(1, (broad[k] - f[k]) / deep))); f[k] = Math.max(0.02 * deep * Math.min(1, broad[k] / deep), f[k] - 0.03 * deep * (1 - Math.abs(s[k] - s[to]) / all)); }
  return { x: Float64Array.from(x), y: Float64Array.from(y), f, w };
}
/** A valley along the way, its floor down to `height` under the land. Gives the cells whose heights changed to be seen. */
export function valley(fit: Fit, box: CellBox): CellBox | null {
  const { g, o, R, near, h, ux, uy } = fit, H = g.h, [m0, m1, unit] = g.at, out = OUT.valley, Rm = R * unit, cut = Math.max(0, Math.min(1, o.rough)), way = floorOf(fit), about = new About(fit, out + 0.6, way.x, way.y, way.f, way.w), seen = 0.002 * o.height;
  const wide = [1.15 * Rm, 0.42 * Rm], on = wide.map((v) => S((v / unit - 3) / 3) * Math.min(1, 2 * cut)), f = wide.map((_, k) => new Stripes(o.seed + 501 + 37 * k)), scale = wide.map((v) => 1 / (1.4 * v)), lean = new NoiseField(1.4 * Rm, o.seed + 71), much = new NoiseField(2.3 * Rm, o.seed + 72), broad = new NoiseField(1.8 * Rm, o.seed + 73);
  let ca = Infinity, cb = -1, ra = Infinity, rb = -1;
  for (let r = box[1]; r <= box[3]; r++) {
    for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++) {
      if (near[i] === 0) continue;
      const was = H[i] - g.sea, e = out - near[i];
      if (!about.at(i, c, r, ux![i], uy![i], e)) continue;
      const F = about.a, B = about.b;
      let v = was;
      if (was > F) {
        // The floor is narrow here and wider there.
        const x = m0 + (c + 0.5) * unit - 0.5, y = m1 + (r + 0.5) * unit - 0.5, foot = 0.02 + 0.2 * S(1.8 * broad.at(x, y) - 0.4) * Math.min(1, 2 * cut);
        let ravine = 0;
        if (e > foot && on[0]) {
          // Ravines run down the sides, spurs stay between them; more of them here than there.
          const turn = 2.2 * (lean.at(x, y) - 0.5), L0 = Math.sqrt((1 - turn * turn * 0.5) ** 2 + turn * turn), cs = (1 - turn * turn * 0.5) / L0, sn = turn / L0, vx = about.ux * cs - about.uy * sn, vy = about.ux * sn + about.uy * cs;
          f[0].at(x * scale[0], y * scale[0], -vy, vx);
          ravine = Math.abs(f[0].p) * f[0].sure * on[0];
          if (on[1]) { f[1].at(x * scale[1], y * scale[1], -vy, vx); ravine = 0.75 * ravine + 0.25 * Math.abs(f[1].p) * f[1].sure * on[1]; }
          ravine *= cut * (0.5 + 1.6 * S(1.6 * much.at(x, y) - 0.3));
        }
        // From the floor the sides rise at once, and round off into the land; a ravine reaches farther back.
        const t = (e - foot) / (Math.min(out, B * (0.88 + 0.3 * ravine)) - foot);
        if (t < 1) { const u = 1 - t, side = t <= 0 ? 0 : 0.5 * t * t * (3 - 2 * t) + 0.5 * (1 - u * u); v = F + (was - F) * (ravine ? Math.pow(side, 0.9 + 1.1 * ravine) : side); }
      }
      const z = v === was ? H[i] : g.sea + v;
      if (Math.abs(z - h[i]) > seen) { if (c < ca) ca = c; if (c > cb) cb = c; if (r < ra) ra = r; if (r > rb) rb = r; }
      h[i] = z;
    }
  }
  return cb < 0 ? null : [ca, ra, cb, rb];
}
