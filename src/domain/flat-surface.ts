// (D8015) A flat map's ground seen from near: one smooth surface over its heights, worked out for the screen's pixels.
// The ground is kept as heights on cells; from afar it is painted a pixel a cell. Near in, a cell is many pixels wide
// and that picture, enlarged, is a blur with straight-sided height lines over it. Here the cells' heights are joined
// by a smooth surface (a cubic that bends evenly everywhere: its slope at a cell's middle is the slope the far picture
// shades by), and its height and slope are given at any place: for the shading, the colours and the height lines
// alike. It adds no shape: only what the cells hold, joined smoothly. It follows the heights without passing exactly
// through each (a single cell standing above its neighbours is rounded off by up to a third of what it stands out):
// tried first was a surface through every cell's height, which showed each cell-to-cell jag of a slope as a tooth.
import type { Heights, FineLayer } from './flat-ground.ts';
import { FLAT_TILE } from './flat.ts';

/** The surface's four weights at `t` (0 to 1) between the second and third of four cells, and their slopes. */
function weights(t: number, w: Float32Array, dw: Float32Array, o: number): void {
  const t2 = t * t, t3 = t2 * t;
  const u = 1 - t;
  w[o] = (u * u * u) / 6; w[o + 1] = (3 * t3 - 6 * t2 + 4) / 6; w[o + 2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6; w[o + 3] = t3 / 6;
  dw[o] = -(u * u) / 2; dw[o + 1] = (3 * t2 - 4 * t) / 2; dw[o + 2] = (-3 * t2 + 2 * t + 1) / 2; dw[o + 3] = t2 / 2;
}

export interface SurfaceField { v: Float32Array; sx: Float32Array | null; sy: Float32Array | null }
let scratch: { ci: Int32Array; wx: Float32Array; dwx: Float32Array; A: Float32Array; Ax: Float32Array } | null = null;

/**
 * The surface on a grid of `w` × `h` places: the first at plan (`x0`, `y0`), each `step` metres farther east, each
 * row `step` metres farther south. `out.v` gets the heights; `out.sx` and `out.sy` (when given) the rise per metre
 * towards the east and towards the north. Beyond the outermost cells' middles the surface carries on level.
 */
export function surfaceField(hs: Heights, x0: number, y0: number, step: number, w: number, h: number, out: SurfaceField, below = Infinity): void {
  coarseField(hs, x0, y0, step, w, h, out);
  // (D8066) The finer cells the ground had before the map grew past what its cells can hold, then the worked ones. `below`: only cells less fine than so many to the map's.
  if (hs.kept) for (const l of hs.kept) if (l.f < below) addFine(hs, l, x0, y0, step, w, h, out);
  if (hs.fine && hs.fine.f < below) addFine(hs, hs.fine, x0, y0, step, w, h, out);
}
/** The same of the cells' heights alone (without the finer heights laid over them). */
export function coarseField(hs: Pick<Heights, 'cols' | 'rows' | 'cell' | 'x0' | 'y0' | 'h'>, x0: number, y0: number, step: number, w: number, h: number, out: SurfaceField): void {
  const { cols, rows, cell } = hs, H = hs.h, slopes = !!out.sx && !!out.sy;
  const fy0 = (hs.y0 - y0) / cell - 0.5, df = step / cell;
  const ra = Math.max(0, Math.min(rows - 1, Math.floor(fy0) - 1)), rb = Math.max(0, Math.min(rows - 1, Math.floor(fy0 + (h - 1) * df) + 2)), nr = rb - ra + 1;
  if (!scratch || scratch.ci.length < w || scratch.A.length < nr * w) {
    const n = Math.max(w, scratch?.ci.length ?? 0), m = Math.max(nr * w, scratch?.A.length ?? 0);
    scratch = { ci: new Int32Array(n), wx: new Float32Array(n * 4), dwx: new Float32Array(n * 4), A: new Float32Array(m), Ax: new Float32Array(m) };
  }
  const { ci, wx, dwx, A, Ax } = scratch;
  for (let i = 0; i < w; i++) {
    const fx = Math.max(0, Math.min(cols - 1, (x0 + i * step - hs.x0) / cell - 0.5)), c = Math.min(cols - 1, Math.floor(fx));
    ci[i] = c; weights(fx - c, wx, dwx, i * 4);
  }
  // Each row of cells in reach, joined along the row at the places' columns.
  const last = cols - 1;
  for (let r = ra; r <= rb; r++) {
    const o = r * cols, q = (r - ra) * w;
    for (let i = 0; i < w; i++) {
      const c = ci[i], k = i * 4;
      const a = H[o + (c > 0 ? c - 1 : 0)], b = H[o + c], d = H[o + (c < last ? c + 1 : last)], e = H[o + (c + 2 <= last ? c + 2 : last)];
      A[q + i] = a * wx[k] + b * wx[k + 1] + d * wx[k + 2] + e * wx[k + 3];
      if (slopes) Ax[q + i] = a * dwx[k] + b * dwx[k + 1] + d * dwx[k + 2] + e * dwx[k + 3];
    }
  }
  const wv = new Float32Array(4), dwv = new Float32Array(4), V = out.v, SX = out.sx, SY = out.sy;
  for (let j = 0; j < h; j++) {
    const fy = Math.max(0, Math.min(rows - 1, fy0 + j * df)), r = Math.min(rows - 1, Math.floor(fy));
    weights(fy - r, wv, dwv, 0);
    const q0 = (Math.max(ra, r - 1) - ra) * w, q1 = (r - ra) * w, q2 = (Math.min(rb, r + 1) - ra) * w, q3 = (Math.min(rb, r + 2) - ra) * w;
    const a0 = wv[0], a1 = wv[1], a2 = wv[2], a3 = wv[3], b0 = dwv[0], b1 = dwv[1], b2 = dwv[2], b3 = dwv[3], o = j * w;
    for (let i = 0; i < w; i++) {
      const p0 = A[q0 + i], p1 = A[q1 + i], p2 = A[q2 + i], p3 = A[q3 + i];
      V[o + i] = p0 * a0 + p1 * a1 + p2 * a2 + p3 * a3;
      if (slopes) {
        SX![o + i] = (Ax[q0 + i] * a0 + Ax[q1 + i] * a1 + Ax[q2 + i] * a2 + Ax[q3 + i] * a3) / cell;
        SY![o + i] = -(p0 * b0 + p1 * b1 + p2 * b2 + p3 * b3) / cell;
      }
    }
  }
}

// (D8017) The finer heights where the user worked from near: what they add to the surface, joined as smoothly over
// their own cells (an eighth of the map's). Only the finer cells in reach of the places asked are laid out.
let fineOut: { v: Float32Array; sx: Float32Array; sy: Float32Array } | null = null, fineGrid = new Float32Array(0);
function addFine(hs: Heights, fine: FineLayer, x0: number, y0: number, step: number, w: number, h: number, out: SurfaceField): void {
  // (The finer cells' tiles are counted from the lattice's corner, the grid here from the frame's: `oc`, `or`.)
  const F = fine.f, fc = hs.cell / F, fcols = hs.cols * F, frows = hs.rows * F, live = fine.live, oc = (hs.c0 ?? 0) * F, or = (hs.r0 ?? 0) * F;
  const ca = Math.max(0, Math.floor((x0 - hs.x0) / fc - 0.5) - 1), cb = Math.min(fcols - 1, Math.floor((x0 + (w - 1) * step - hs.x0) / fc - 0.5) + 2);
  const ra = Math.max(0, Math.floor((hs.y0 - y0) / fc - 0.5) - 1), rb = Math.min(frows - 1, Math.floor((hs.y0 - y0 + (h - 1) * step) / fc - 0.5) + 2);
  if (ca > cb || ra > rb) return;
  const lw = cb - ca + 1, lh = rb - ra + 1;
  // (D8066) Far finer cells than the places asked can show (a map grown a hundredfold, seen from afar): not laid out.
  if (F > 8 && lw * lh > 3e6 && w * h < lw * lh / 9) return;
  let any = false, laid = false;
  const grid = () => { if (!laid) { if (fineGrid.length < lw * lh) fineGrid = new Float32Array(lw * lh); else fineGrid.fill(0, 0, lw * lh); laid = true; } return fineGrid; };
  if (fine.tiles.size) for (let j = Math.floor((ra + or) / FLAT_TILE); j <= Math.floor((rb + or) / FLAT_TILE); j++) for (let i = Math.floor((ca + oc) / FLAT_TILE); i <= Math.floor((cb + oc) / FLAT_TILE); i++) {
    const d = fine.tiles.get(`${i}:${j}`);
    if (!d) continue;
    const g = grid(), tc = i * FLAT_TILE - oc, tr = j * FLAT_TILE - or, a = Math.max(ca, tc), b = Math.min(cb, tc + FLAT_TILE - 1);
    for (let r = Math.max(ra, tr); r <= Math.min(rb, tr + FLAT_TILE - 1); r++) {
      const o = (r - ra) * lw - ca, q = (r - tr) * FLAT_TILE - tc;
      for (let c = a; c <= b; c++) g[o + c] = d[q + c];
    }
    any = true;
  }
  if (live) {
    const a = Math.max(ca, live.c0), b = Math.min(cb, live.c0 + live.cols - 1), r0 = Math.max(ra, live.r0), r1 = Math.min(rb, live.r0 + live.rows - 1);
    if (a <= b && r0 <= r1) {
      const g = grid(), S = live.start, N = live.now;
      for (let r = r0; r <= r1; r++) {
        const o = (r - ra) * lw - ca, q = (r - live.r0) * live.cols - live.c0;
        for (let c = a; c <= b; c++) g[o + c] += N[q + c] - S[q + c];
      }
      any = true;
    }
  }
  if (!any) return;
  const n = w * h, slopes = !!out.sx && !!out.sy;
  if (!fineOut || fineOut.v.length < n) fineOut = { v: new Float32Array(n), sx: new Float32Array(n), sy: new Float32Array(n) };
  coarseField({ cols: lw, rows: lh, cell: fc, x0: hs.x0 + ca * fc, y0: hs.y0 - ra * fc, h: fineGrid }, x0, y0, step, w, h, slopes ? fineOut : { v: fineOut.v, sx: null, sy: null });
  const V = out.v, A = fineOut.v;
  for (let i = 0; i < n; i++) V[i] += A[i];
  if (slopes) { const SX = out.sx!, SY = out.sy!, B = fineOut.sx, C = fineOut.sy; for (let i = 0; i < n; i++) { SX[i] += B[i]; SY[i] += C[i]; } }
}

const one: SurfaceField = { v: new Float32Array(1), sx: new Float32Array(1), sy: new Float32Array(1) };
/** The surface at one place: its height, and its rise per metre towards the east and the north. */
export function surfaceAt(hs: Heights, x: number, y: number): [number, number, number] {
  surfaceField(hs, x, y, 1, 1, 1, one);
  return [one.v[0], one.sx![0], one.sy![0]];
}

/**
 * The height lines of a grid of the surface's heights (`n` + 1 places a side, the first at plan (`x0`, `y0`), `step`
 * metres apart, rows going south): for each level that crosses it, its pieces as [x0, y0, x1, y1, …] in plan
 * metres. The levels: every multiple of `interval`, and `extra` (the sea's level) besides.
 */
export function gridLines(v: Float32Array, n: number, x0: number, y0: number, step: number, interval: number, extra: number | null = null): Map<number, number[]> {
  const out = new Map<number, number[]>(), m = n + 1;
  const put = (level: number, a: number, b: number, d: number, e: number, c: number, r: number) => {
    const k = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (d >= level ? 2 : 0) | (e >= level ? 1 : 0);
    if (k === 0 || k === 15) return;
    let sg = out.get(level);
    if (!sg) out.set(level, (sg = []));
    const tx = x0 + (c + (level - a) / (b - a || 1e-9)) * step, ty = y0 - r * step;
    const rx = x0 + (c + 1) * step, ry = y0 - (r + (level - b) / (d - b || 1e-9)) * step;
    const bx = x0 + (c + (level - e) / (d - e || 1e-9)) * step, by = y0 - (r + 1) * step;
    const lx = x0 + c * step, ly = y0 - (r + (level - a) / (e - a || 1e-9)) * step;
    switch (k) {
      case 1: case 14: sg.push(lx, ly, bx, by); break;
      case 2: case 13: sg.push(bx, by, rx, ry); break;
      case 3: case 12: sg.push(lx, ly, rx, ry); break;
      case 4: case 11: sg.push(tx, ty, rx, ry); break;
      case 6: case 9: sg.push(tx, ty, bx, by); break;
      case 7: case 8: sg.push(lx, ly, tx, ty); break;
      case 5: sg.push(lx, ly, tx, ty, bx, by, rx, ry); break;
      case 10: sg.push(tx, ty, rx, ry, lx, ly, bx, by); break;
    }
  };
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const a = v[r * m + c], b = v[r * m + c + 1], d = v[(r + 1) * m + c + 1], e = v[(r + 1) * m + c];
    const lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e);
    if (lo === hi) continue;
    if (interval > 0) for (let q = Math.ceil(lo / interval), k = 0; q * interval <= hi && k < 400; q++, k++) put(q * interval, a, b, d, e, c, r);
    if (extra !== null && extra > lo && extra <= hi && !(interval > 0 && Math.abs(extra / interval - Math.round(extra / interval)) < 1e-9)) put(extra, a, b, d, e, c, r);
  }
  return out;
}
