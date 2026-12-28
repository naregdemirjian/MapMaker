// A river that finds its way (step L3, D8070). From a spring it runs down to the sea, a lake, another river or the map's
// edge, whichever the ground leads to; it never crosses a lake and joins the river it meets. Before, it was walked from
// cell to cell in eight directions, so on even slopes and level land it ran in straight diagonals, hundreds of cells
// long. Now:
//  - the ground is flooded from every place a river can end, the lowest first; so each cell knows its lowest way out;
//  - land that is all but level has slight rises and hollows drawn by lot (never more than the height by which a river
//    may miss its ground, `tol`): there the river winds, on real slopes it keeps to the slope;
//  - the way is followed by the true direction of the fall, not the nearest of eight;
//  - its line gets bends as wide as its water or its cells ask, wide on level land, hardly any in a steep valley.
// On a map that keeps finer ground than its cells (one that has grown, D8066; one worked from near, D8017) the way is
// found again there on the finest.
// Plain functions: `riverGround` alone reads the project.
import type { World } from '../world-model/world.ts';
import { cellX, cellY, heightAt, heightsOf, lakeLevel, waterTol, type Heights } from './flat-ground.ts';
import { surfaceField } from './flat-surface.ts';
import { FLAT_TILE, flatIn, flatOf, frameOf, thingsOf, yearShown } from './flat.ts';
import { chaikin } from './flat-things.ts';

export interface RiverGround {
  hs: Heights; sea: number;
  /** The map's frame: west, south, east, north, plan metres. */
  frame: [number, number, number, number];
  /** How far a river may miss its ground, metres of height (`waterTol`). */
  tol: number;
  /** The waters it can end in: lakes by their shores, rivers by their lines. */
  lakes: ReadonlyArray<{ id: string; geom: number[] }>; rivers: ReadonlyArray<{ id: string; geom: number[] }>;
  /** (D8075) Ground it may not run over, round places x, y as far as r, one after another: along the river it carries on and those that run into it. */
  bar?: readonly number[];
}
export type RiverEnd = 'sea' | 'lake' | 'river' | 'edge';
/** A river found: its line from source to mouth (plan metres), what it ends in, and the lake it runs out of, if any. */
export interface RiverWay { line: number[]; end: RiverEnd; into: string | null; from: string | null }

/** What a river of a map in the project runs on. */
export function riverGround(world: World, spaceId: string): RiverGround | null {
  const f0 = flatOf(world.get('map_space', spaceId)), f = f0 && flatIn(f0, yearShown()), hs = heightsOf(world, spaceId);
  if (!f?.ground || !hs) return null;
  const waters = thingsOf(world, spaceId).filter((t) => (t.kind === 'lake' && t.geom.length >= 6) || (t.kind === 'river' && t.geom.length >= 4));
  return { hs, sea: f.ground.sea, frame: frameOf(f), tol: waterTol(f), lakes: waters.filter((t) => t.kind === 'lake'), rivers: waters.filter((t) => t.kind === 'river') };
}

// What a cell is to a river.
const LAND = 0, SEA = 1, LAKE = 2, RIVER = 3, EDGE = 4, WALL = 5, EXIT = 6;
type Grid = Pick<Heights, 'cols' | 'rows' | 'cell' | 'x0' | 'y0' | 'h'>;
interface Cells { g: Grid; what: Uint8Array; who: Int32Array }

export const inRing = (g: readonly number[], x: number, y: number): boolean => {
  let inside = false;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if ((g[i + 1] > y) !== (g[j + 1] > y) && x < ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]) inside = !inside;
  return inside;
};
/** The place of a line (a ring with `closed`) nearest to a place. */
export function nearest(g: readonly number[], x: number, y: number, closed = false): { x: number; y: number; d: number } {
  let best = { x: g[0], y: g[1], d: Infinity };
  const n = g.length / 2;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const ax = g[i * 2], ay = g[i * 2 + 1], j = (i + 1) % n, dx = g[j * 2] - ax, dy = g[j * 2 + 1] - ay, L2 = dx * dx + dy * dy, t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)) : 0;
    const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
    if (d < best.d) best = { x: px, y: py, d };
  }
  return best;
}

/** The cells of a grid, each as what it is to a river: land to run over, or an end. */
function cellsOf(r: RiverGround, g: Grid, rivers: ReadonlyArray<number[]>): Cells {
  const { cols, rows, cell, h } = g, N = cols * rows, what = new Uint8Array(N), who = new Int32Array(N).fill(-1), [w, s, e, n] = r.frame;
  const cOf = (x: number) => Math.floor((x - g.x0) / cell), rOf = (y: number) => Math.floor((g.y0 - y) / cell);
  for (let i = 0; i < N; i++) if (h[i] < r.sea) what[i] = SEA;
  const line = (geom: readonly number[], closed: boolean, kind: number, k: number) => {
    const m = geom.length / 2;
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const ax = geom[i * 2], ay = geom[i * 2 + 1], j = (i + 1) % m, dx = geom[j * 2] - ax, dy = geom[j * 2 + 1] - ay, st = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (0.4 * cell)));
      for (let q = 0; q <= st; q++) { const c = cOf(ax + (dx * q) / st), y = rOf(ay + (dy * q) / st); if (c >= 0 && y >= 0 && c < cols && y < rows && what[y * cols + c] !== SEA) { what[y * cols + c] = kind; who[y * cols + c] = k; } }
    }
  };
  rivers.forEach((l, k) => line(l, false, RIVER, k));
  r.lakes.forEach((l, k) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < l.geom.length; i += 2) { x0 = Math.min(x0, l.geom[i]); x1 = Math.max(x1, l.geom[i]); y0 = Math.min(y0, l.geom[i + 1]); y1 = Math.max(y1, l.geom[i + 1]); }
    for (let y = Math.max(0, rOf(y1)); y <= Math.min(rows - 1, rOf(y0)); y++) {
      // (Row by row, by where the shore crosses the row's middle.)
      const py = g.y0 - (y + 0.5) * cell, xs: number[] = [], G = l.geom;
      for (let i = 0, j = G.length - 2; i < G.length; j = i, i += 2) if ((G[i + 1] > py) !== (G[j + 1] > py)) xs.push(((G[j] - G[i]) * (py - G[i + 1])) / (G[j + 1] - G[i + 1]) + G[i]);
      xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) for (let c = Math.max(0, Math.ceil((xs[q] - g.x0) / cell - 0.5)); c <= Math.min(cols - 1, Math.floor((xs[q + 1] - g.x0) / cell - 0.5)); c++) if (what[y * cols + c] !== SEA) { what[y * cols + c] = LAKE; who[y * cols + c] = k; }
    }
    line(l.geom, true, LAKE, k);
  });
  if (r.bar) for (let i = 0; i < r.bar.length; i += 3) {
    const x = r.bar[i], y = r.bar[i + 1], d = r.bar[i + 2];
    for (let q = Math.max(0, rOf(y + d)); q <= Math.min(rows - 1, rOf(y - d)); q++) for (let c = Math.max(0, cOf(x - d)); c <= Math.min(cols - 1, cOf(x + d)); c++) if (Math.hypot(g.x0 + (c + 0.5) * cell - x, g.y0 - (q + 0.5) * cell - y) <= d) what[q * cols + c] = WALL;
  }
  // The frame's outermost cells are where a river leaves the map; beyond them is nothing.
  const ca = Math.max(0, cOf(w + cell * 1e-3)), cb = Math.min(cols - 1, cOf(e - cell * 1e-3)), ra = Math.max(0, rOf(n - cell * 1e-3)), rb = Math.min(rows - 1, rOf(s + cell * 1e-3));
  const wl = g.x0 <= w + cell, el = g.x0 + cols * cell >= e - cell, nl = g.y0 >= n - cell, sl = g.y0 - rows * cell <= s + cell;
  for (let y = 0; y < rows; y++) for (let c = 0; c < cols; c++) {
    const i = y * cols + c;
    if (c < ca || c > cb || y < ra || y > rb) what[i] = WALL;
    else if (what[i] === LAND && ((wl && c === ca) || (el && c === cb) || (nl && y === ra) || (sl && y === rb))) what[i] = EDGE;
  }
  return { g, what, who };
}

/** The lowest first: cells by the height the water stands at. */
export class Heap {
  private i = new Int32Array(8192); private k = new Float64Array(8192); size = 0;
  push(i: number, k: number): void {
    if (this.size === this.i.length) { const a = new Int32Array(this.size * 2), b = new Float64Array(this.size * 2); a.set(this.i); b.set(this.k); this.i = a; this.k = b; }
    const I = this.i, K = this.k;
    let j = this.size++;
    while (j > 0) { const p = (j - 1) >> 1; if (K[p] <= k) break; I[j] = I[p]; K[j] = K[p]; j = p; }
    I[j] = i; K[j] = k;
  }
  pop(): number {
    const I = this.i, K = this.k, top = I[0], i = I[--this.size], k = K[this.size], n = this.size;
    let j = 0;
    for (;;) { let m = 2 * j + 1; if (m >= n) break; if (m + 1 < n && K[m + 1] < K[m]) m++; if (K[m] >= k) break; I[j] = I[m]; K[j] = K[m]; j = m; }
    I[j] = i; K[j] = k;
    return top;
  }
}

/** Smooth numbers by lot over the plane, -1 to 1, from a table: the flood asks for them out of order, a million times. */
class Lot {
  private readonly t = new Float32Array(65536); private readonly a: number; private readonly b: number;
  constructor(size: number, seed: number) {
    let v = (seed * 2654435761) >>> 0 || 1;
    for (let i = 0; i < 65536; i++) { v = (Math.imul(v, 1664525) + 1013904223) >>> 0; this.t[i] = (v >>> 8) / 8388608 - 1; }
    // (Its grid turned, so that none of its forms lies along the cells.)
    const w = 0.35 + (seed % 7) * 0.13; this.a = Math.cos(w) / size; this.b = Math.sin(w) / size;
  }
  at(x: number, y: number): number {
    const fx = x * this.a - y * this.b + 4096, fy = x * this.b + y * this.a + 4096, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, t = this.t;
    const p = ((j & 255) << 8) | (i & 255), q = ((j & 255) << 8) | ((i + 1) & 255), m = (((j + 1) & 255) << 8) | (i & 255), n = (((j + 1) & 255) << 8) | ((i + 1) & 255), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    return (t[p] + (t[q] - t[p]) * su) * (1 - sv) + (t[m] + (t[n] - t[m]) * su) * sv;
  }
}
/** The rises and hollows drawn by lot, in cells: how wide, and how much of `tol` each has (the wider the higher, so that all are about as steep). */
const WAVES: ReadonlyArray<[number, number]> = [[80, 0.42], [33, 0.24], [14, 0.12], [6, 0.05]];
/**
 * From where a river starts (`starts`: 1 at such cells) to an end, cell by cell: the cells it passes, the end's last.
 * Null: no way. Water stands at each cell as high as its lowest way out is, and a little higher with every step from it,
 * less so where the ground lies deep under it: so through a hollow the way keeps to its floor.
 */
function wayOut(r: RiverGround, q: Cells, starts: Uint8Array, seed: number): Int32Array | null {
  const { g: { cols, rows, h }, what } = q, N = cols * rows, W = new Float32Array(N).fill(Infinity), next = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = new Heap();
  const waves = WAVES.map(([size, a], k) => ({ f: new Lot(size, seed + 17 * k), a: a * r.tol })), odd = new Lot(9, seed + 71), eps = 0.005 * r.tol;
  const ground = new Float32Array(N).fill(NaN), at = (i: number): number => {
    let v = ground[i];
    if (v === v) return v;
    const c = i % cols, y = (i - c) / cols;
    v = h[i];
    if (!starts[i]) for (const w of waves) v += w.a * w.f.at(c, y);
    // (As it is kept, so that it is the same however often it is asked for.)
    ground[i] = v;
    return ground[i];
  };
  const source = (i: number, k: number) => { W[i] = k; heap.push(i, k); };
  const lakeLevels = new Map<number, number>();
  for (let i = 0; i < N; i++) {
    const t = what[i];
    if (t === LAND || t === WALL) continue;
    if (t === EDGE || t === RIVER || t === EXIT) { source(i, at(i)); continue; }
    // (Of the sea and a lake only the cells by the land.)
    const c = i % cols, y = (i - c) / cols;
    let shore = false;
    for (let dy = -1; dy <= 1 && !shore; dy++) for (let dx = -1; dx <= 1; dx++) { const a = c + dx, b = y + dy; if (a >= 0 && b >= 0 && a < cols && b < rows && what[b * cols + a] === LAND) { shore = true; break; } }
    if (!shore) continue;
    if (t === SEA) { source(i, r.sea - r.tol); continue; }
    const k = q.who[i];
    let level = lakeLevels.get(k);
    if (level === undefined) { level = lakeLevel(r.hs, r.lakes[k].geom); lakeLevels.set(k, level); }
    source(i, level);
  }
  let start = -1;
  while (heap.size) {
    const i = heap.pop();
    if (done[i]) continue;
    done[i] = 1;
    if (starts[i]) { start = i; break; }
    const c = i % cols, y = (i - c) / cols, k = W[i];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const a = c + dx, b = y + dy;
      if (a < 0 || b < 0 || a >= cols || b >= rows) continue;
      const j = b * cols + a;
      if (done[j] || what[j] !== LAND) continue;
      const v = at(j), under = Math.max(0, k - v) / r.tol, step = eps * (dx && dy ? Math.SQRT2 : 1) * (1 + 0.7 * odd.at(a, b)) / (1 + under), up = Math.max(k + step, v);
      if (up < W[j]) { W[j] = up; next[j] = i; heap.push(j, up); }
    }
  }
  if (start < 0) return null;
  // Followed by the direction the water falls in: between a side and a corner neighbour, the one that keeps the way
  // nearest to that direction so far. Each step goes to lower water, so it always comes to an end.
  const out = [start], RING = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]] as const;
  let i = start, off = 0;
  const water = (a: number, b: number): number => { if (a < 0 || b < 0 || a >= cols || b >= rows) return Infinity; const j = b * cols + a; return what[j] === WALL || (!done[j] && what[j] === LAND) ? Infinity : W[j]; };
  for (let n = 0; n < N && what[i] === LAND; n++) {
    const c = i % cols, y = (i - c) / cols, w0 = W[i];
    let steep = 0, ang = 0, one = -1, two = -1, turn = 1;
    for (let s = 0; s < 8; s += 2) for (const side of [1, -1]) {
      const p = RING[s], d = RING[(s + side + 8) % 8], w1 = water(c + p[0], y + p[1]), w2 = water(c + d[0], y + d[1]);
      if (w1 === Infinity && w2 === Infinity) continue;
      let u = Math.atan2(w1 - w2, w0 - w1), fall = Math.hypot(w0 - w1, w1 - w2);
      if (w1 === Infinity || u > Math.PI / 4) { u = Math.PI / 4; fall = (w0 - w2) / Math.SQRT2; } else if (w2 === Infinity || u < 0) { u = 0; fall = w0 - w1; }
      if (fall > steep) { steep = fall; ang = u; one = s; two = (s + side + 8) % 8; turn = side; }
    }
    let to = next[i];
    if (one >= 0) {
      const a = RING[one], b = RING[two], ia = (y + a[1]) * cols + c + a[0], ib = (y + b[1]) * cols + c + b[0], oa = off + turn * Math.sin(ang), ob = off - turn * Math.SQRT2 * Math.sin(Math.PI / 4 - ang);
      const okA = water(c + a[0], y + a[1]) < w0, okB = water(c + b[0], y + b[1]) < w0;
      if (okA && (!okB || Math.abs(oa) <= Math.abs(ob))) { to = ia; off = oa; } else if (okB) { to = ib; off = ob; }
    }
    if (to < 0) return null;
    out.push(to); i = to;
  }
  return Int32Array.from(out);
}

/** A way under construction: its places (plan metres) and how wide the cells were it was found on. */
interface Way { p: number[]; cell: number[]; end: number; who: number }
const wayOf = (q: Cells, cells: Int32Array): Way => {
  const w: Way = { p: [], cell: [], end: LAND, who: -1 };
  for (const i of cells) { const c = i % q.g.cols; w.p.push(q.g.x0 + (c + 0.5) * q.g.cell, q.g.y0 - ((i - c) / q.g.cols + 0.5) * q.g.cell); w.cell.push(q.g.cell); }
  const last = cells[cells.length - 1];
  w.end = q.what[last]; w.who = q.who[last];
  return w;
};

/** Where the map keeps finer ground along a way, the way found again on it. */
function onFinest(r: RiverGround, way: Way, rivers: ReadonlyArray<number[]>, from: number, seed: number): Way {
  const { hs } = r, layers = [...(hs.kept ?? []), ...(hs.fine ? [hs.fine] : [])].filter((l) => l.tiles.size).sort((a, b) => b.f - a.f);
  if (!layers.length) return way;
  const C0 = hs.c0 ?? 0, R0 = hs.r0 ?? 0, n = way.cell.length, cs = Array.from({ length: n }, (_, k) => Math.floor((way.p[k * 2] - hs.x0) / hs.cell)), rs = Array.from({ length: n }, (_, k) => Math.floor((hs.y0 - way.p[k * 2 + 1]) / hs.cell));
  const finer = (k: number): number => { for (const l of layers) if (l.tiles.has(`${Math.floor(((cs[k] + C0) * l.f) / FLAT_TILE)}:${Math.floor(((rs[k] + R0) * l.f) / FLAT_TILE)}`)) return l.f; return 1; };
  const out: Way = { p: [], cell: [], end: way.end, who: way.who };
  const plain = (k: number) => { out.p.push(way.p[k * 2], way.p[k * 2 + 1]); out.cell.push(way.cell[k]); };
  for (let a = 0; a < n;) {
    if (finer(a) === 1) { plain(a++); continue; }
    // A stretch over finer ground, to the first cell without it (or the way's end), and the window round it.
    let b = a, f = 1;
    while (b < n && finer(b) > 1) f = Math.max(f, finer(b++));
    const stop = Math.min(b, n - 1), m = 8;
    let c0 = Infinity, c1 = -Infinity, r0 = Infinity, r1 = -Infinity;
    for (let k = a; k <= stop; k++) { c0 = Math.min(c0, cs[k]); c1 = Math.max(c1, cs[k]); r0 = Math.min(r0, rs[k]); r1 = Math.max(r1, rs[k]); }
    c0 = Math.max(0, c0 - m); r0 = Math.max(0, r0 - m); c1 = Math.min(hs.cols - 1, c1 + m); r1 = Math.min(hs.rows - 1, r1 + m);
    const F = [...new Set(layers.map((l) => l.f))].find((v) => v <= f && (c1 - c0 + 1) * (r1 - r0 + 1) * v * v <= 3_500_000);
    let done: Way | null = null;
    if (F) {
      const cell = hs.cell / F, cols = (c1 - c0 + 1) * F, rows = (r1 - r0 + 1) * F, g: Grid = { cols, rows, cell, x0: hs.x0 + c0 * hs.cell, y0: hs.y0 - r0 * hs.cell, h: new Float32Array(cols * rows) };
      surfaceField(hs, g.x0 + cell / 2, g.y0 - cell / 2, cell, cols, rows, { v: g.h, sx: null, sy: null }, F + 1);
      const q = cellsOf(r, g, rivers), starts = new Uint8Array(cols * rows), place = (k: number) => Math.max(0, Math.min(rows - 1, Math.floor((g.y0 - way.p[k * 2 + 1]) / cell))) * cols + Math.max(0, Math.min(cols - 1, Math.floor((way.p[k * 2] - g.x0) / cell)));
      if (a === 0 && from >= 0) { for (let i = 0; i < starts.length; i++) if (q.what[i] === LAKE && q.who[i] === from) { starts[i] = 1; q.what[i] = LAND; } }
      else starts[place(a)] = 1;
      // (The way goes on beyond the finer ground: it leaves it where it did, at the lowest place about there.)
      if (stop === b) {
        const e = place(stop), ec = e % cols, er = (e - ec) / cols;
        let low = -1;
        for (let y = Math.max(0, er - F); y <= Math.min(rows - 1, er + F); y++) for (let c = Math.max(0, ec - F); c <= Math.min(cols - 1, ec + F); c++) { const i = y * cols + c; if (q.what[i] === LAND && !starts[i] && (low < 0 || g.h[i] < g.h[low])) low = i; }
        if (low >= 0) q.what[low] = EXIT;
      }
      const cells = wayOut(r, q, starts, seed);
      if (cells) done = wayOf(q, cells);
    }
    if (!done) { for (let k = a; k < b; k++) plain(k); a = b; continue; }
    out.p.push(...done.p); out.cell.push(...done.cell);
    if (done.end !== EXIT) { out.end = done.end; out.who = done.who; return out; }
    a = Math.max(b, a + 1);
  }
  return out;
}

const hash = (a: number, b: number): number => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** A wandering number along a line, -1 to 1: another at every whole `t`, smooth between. */
const drift = (t: number, seed: number): number => { const i = Math.floor(t), u = t - i, s = u * u * (3 - 2 * u); return 2 * (hash(i, seed) * (1 - s) + hash(i + 1, seed) * s) - 1; };

/**
 * The line drawn through the cells passed: smoothed, bent, thinned. `width`: how wide the water is at its source and its
 * mouth. The bends are ten of the river's widths long (eight cells at least); on level land a fifth of that to each side.
 */
function drawn(r: RiverGround, way: Way, width: [number, number], seed: number): number[] {
  let p = way.p.slice(), cell = way.cell.slice();
  const n0 = cell.length;
  if (n0 < 2) return p;
  // The steps from cell to cell smoothed out (about two cells wide).
  for (let k = 0; k < 6; k++) { const b = p.slice(); for (let i = 1; i + 1 < n0; i++) { b[i * 2] = (p[i * 2 - 2] + 2 * p[i * 2] + p[i * 2 + 2]) / 4; b[i * 2 + 1] = (p[i * 2 - 1] + 2 * p[i * 2 + 1] + p[i * 2 + 3]) / 4; } p = b; }
  // Places at even distances, less than a cell apart.
  const q: number[] = [p[0], p[1]], qc: number[] = [cell[0]];
  let left = 0.8 * cell[0];
  for (let i = 0; i + 1 < n0; i++) {
    const dx = p[i * 2 + 2] - p[i * 2], dy = p[i * 2 + 3] - p[i * 2 + 1], L = Math.hypot(dx, dy);
    let s = left;
    for (; s <= L; s += 0.8 * cell[i]) { q.push(p[i * 2] + (dx * s) / L, p[i * 2 + 1] + (dy * s) / L); qc.push(cell[i]); }
    left = s - L;
  }
  if (Math.hypot(q[q.length - 2] - p[p.length - 2], q[q.length - 1] - p[p.length - 1]) > 0.2 * cell[n0 - 1] || q.length < 4) { q.push(p[p.length - 2], p[p.length - 1]); qc.push(cell[n0 - 1]); }
  p = q; cell = qc;
  const n = cell.length, len = new Float64Array(n);
  for (let i = 1; i < n; i++) len[i] = len[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  const total = len[n - 1] || 1;
  // How level the land is about each place, 0 to 1 (level: it rises by less than `tol` in some eight cells).
  const z = (x: number, y: number) => heightAt(r.hs, x, y), level = new Float64Array(n);
  for (let i = 0; i < n; i++) { const d = 2 * Math.max(cell[i], 0.25 * r.hs.cell), x = p[i * 2], y = p[i * 2 + 1], s = (Math.hypot(z(x + d, y) - z(x - d, y), z(x, y + d) - z(x, y - d)) / (2 * d)) / (r.tol / (8 * cell[i])); level[i] = 1 / (1 + s * s); }
  for (let k = 0; k < 6; k++) for (let i = 1; i + 1 < n; i++) level[i] = (level[i - 1] + 2 * level[i] + level[i + 1]) / 4;
  const out = p.slice();
  let phase = hash(seed, 5);
  for (let i = 0; i < n; i++) {
    const wide = width[0] + (width[1] - width[0]) * Math.sqrt(len[i] / total), long = Math.max(8 * cell[i], 10 * wide) * (1 + 0.4 * drift(phase / 3, seed + 3));
    if (i) phase += (len[i] - len[i - 1]) / long;
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1], L = Math.hypot(dx, dy) || 1;
    // (None at its two ends.)
    const ends = Math.min(1, len[i] / (0.5 * long), (total - len[i]) / (0.5 * long));
    // (Two trains of bends, one nearly three times as long as the other and on level land alone, each stronger here and weaker there.)
    const swing = (0.6 + 0.45 * drift(phase / 1.9, seed + 9)) * Math.sin(2 * Math.PI * phase + 1.8 * drift(phase / 2.3, seed + 21)) * (0.07 + 0.13 * level[i]) + 0.26 * level[i] * (0.7 + 0.5 * drift(phase / 5, seed + 33)) * Math.sin((2 * Math.PI * phase) / 2.7 + 2 * drift(phase / 6, seed + 41));
    let by = long * swing * ends;
    // A bend does not climb: less of it where the ground there stands higher.
    const here = z(p[i * 2], p[i * 2 + 1]);
    for (let k = 0; k < 3 && z(p[i * 2] - (dy / L) * by, p[i * 2 + 1] + (dx / L) * by) > here + 0.3 * r.tol; k++) by *= 0.55;
    out[i * 2] = p[i * 2] - (dy / L) * by; out[i * 2 + 1] = p[i * 2 + 1] + (dx / L) * by;
  }
  const even = () => { const b = out.slice(); for (let i = 1; i + 1 < n; i++) { out[i * 2] = (b[i * 2 - 2] + 2 * b[i * 2] + b[i * 2 + 2]) / 4; out[i * 2 + 1] = (b[i * 2 - 1] + 2 * b[i * 2 + 1] + b[i * 2 + 3]) / 4; } };
  even(); even();
  // No stretch of nine cells is straight: the river bends there, the way it began to, or to the lower side. (Five
  // times over: a bend made may leave a straight piece beside it.)
  for (let sweep = 0; sweep < 5; sweep++, even()) for (let i = 2 * (sweep % 3); i + 4 < n; i++) {
    const e = Math.min(n - 1, i + 11), m = e - i, ax = out[i * 2], ay = out[i * 2 + 1], dx = out[e * 2] - ax, dy = out[e * 2 + 1] - ay, L = Math.hypot(dx, dy) || 1;
    let off = 0;
    for (let k = 1; k < m; k++) { const v = ((out[(i + k) * 2 + 1] - ay) * dx - (out[(i + k) * 2] - ax) * dy) / L; if (Math.abs(v) > Math.abs(off)) off = v; }
    if (m < 11 || Math.abs(off) > 0.6 * cell[i]) continue;
    const c = i + 5, u = 0.95 * cell[c], higher = (v: number) => z(out[c * 2] - (dy / L) * v, out[c * 2 + 1] + (dx / L) * v), side = Math.abs(off) > 0.12 * cell[i] ? Math.sign(off) : higher(2 * u) <= higher(-2 * u) ? 1 : -1;
    for (let k = 1; k < m; k++) { const v = side * u * Math.sin((Math.PI * k) / m); out[(i + k) * 2] -= (dy / L) * v; out[(i + k) * 2 + 1] += (dx / L) * v; }
    i += 4;
  }
  return thinned(out, cell);
}
/** The places that carry a line's shape, to a tenth of the cells it was found on. */
function thinned(p: number[], cell: number[]): number[] {
  const n = p.length / 2, keep = new Uint8Array(n), todo: Array<[number, number]> = [[0, n - 1]], out: number[] = [];
  keep[0] = keep[n - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop()!, ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay, L2 = dx * dx + dy * dy;
    let far = -1, most = 0.1;
    for (let i = a + 1; i < b; i++) { const t = L2 > 0 ? Math.max(0, Math.min(1, ((p[i * 2] - ax) * dx + (p[i * 2 + 1] - ay) * dy) / L2)) : 0, d = Math.hypot(p[i * 2] - ax - dx * t, p[i * 2 + 1] - ay - dy * t) / cell[i]; if (d > most) { most = d; far = i; } }
    if (far > 0) { keep[far] = 1; todo.push([a, far], [far, b]); }
  }
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2], p[i * 2 + 1]);
  return out;
}
/** Where a line crosses itself the loop goes. */
export function noLoops(p: number[], cell: number): number[] {
  const at = new Map<string, number[]>(), size = 4 * cell, out: number[] = [];
  const cross = (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number): number => { const D = (c - a) * (h - f) - (d - b) * (g - e); if (!D) return -1; const t = ((e - a) * (h - f) - (f - b) * (g - e)) / D, u = ((e - a) * (d - b) - (f - b) * (c - a)) / D; return t > 0 && t < 1 && u > 0 && u < 1 ? t : -1; };
  for (let i = 0; i < p.length; i += 2) {
    const m = out.length;
    if (m >= 2) {
      const ax = out[m - 2], ay = out[m - 1], bx = p[i], by = p[i + 1], keys = new Set<string>(), st = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (0.5 * size)));
      for (let k = 0; k <= st; k++) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) keys.add(`${Math.floor((ax + ((bx - ax) * k) / st) / size) + u}:${Math.floor((ay + ((by - ay) * k) / st) / size) + v}`);
      let first = -1, t = 0;
      for (const key of keys) for (const j of at.get(key) ?? []) { if (j + 4 > m || (first >= 0 && j >= first)) continue; const w = cross(out[j], out[j + 1], out[j + 2], out[j + 3], ax, ay, bx, by); if (w >= 0 && out[j] !== undefined) { first = j; t = w; } }
      if (first >= 0) { const x = out[first] + (out[first + 2] - out[first]) * t, y = out[first + 1] + (out[first + 3] - out[first + 1]) * t; out.length = first + 2; out.push(x, y); }
      const e = out.length, ex = out[e - 2], ey = out[e - 1], s2 = Math.max(1, Math.ceil(Math.hypot(bx - ex, by - ey) / (0.5 * size)));
      for (let k = 0; k <= s2; k++) { const key = `${Math.floor((ex + ((bx - ex) * k) / s2) / size)}:${Math.floor((ey + ((by - ey) * k) / s2) / size)}`; const l = at.get(key); if (!l) at.set(key, [e - 2]); else if (l[l.length - 1] !== e - 2) l.push(e - 2); }
    }
    out.push(p[i], p[i + 1]);
  }
  return out;
}

/** Its last place set right on what it ends in: into the sea, on a lake's shore, on the other river's line, at the frame. The first water its bends touch on the way ends it there. */
function ended(r: RiverGround, line: number[], way: Way, rivers: ReadonlyArray<number[]>, from: number): { line: number[]; end: RiverEnd; into: string | null } | null {
  const cell = way.cell[way.cell.length - 1], [w, s, e, n] = r.frame, boxes = r.lakes.map((l) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < l.geom.length; i += 2) { a = Math.min(a, l.geom[i]); c = Math.max(c, l.geom[i]); b = Math.min(b, l.geom[i + 1]); d = Math.max(d, l.geom[i + 1]); } return [a, b, c, d]; });
  const out: number[] = [line[0], line[1]];
  let end = way.end, who = way.who, left = from < 0;
  walk: for (let i = 2; i < line.length; i += 2) {
    const ax = line[i - 2], ay = line[i - 1], bx = line[i], by = line[i + 1], st = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (0.4 * cell)));
    for (let k = 1; k <= st; k++) {
      const x = ax + ((bx - ax) * k) / st, y = ay + ((by - ay) * k) / st;
      for (let q = 0; q < r.lakes.length; q++) {
        const b = boxes[q];
        if (x < b[0] || x > b[2] || y < b[1] || y > b[3] || (q === from && !left) || !inRing(r.lakes[q].geom, x, y)) continue;
        end = LAKE; who = q; out.push(x, y); break walk;
      }
      if (!left && !inRing(r.lakes[from].geom, x, y)) left = true;
      if (left && heightAt(r.hs, x, y) < r.sea) { end = SEA; out.push(x, y); break walk; }
    }
    out.push(bx, by);
  }
  const m = out.length, x = out[m - 2], y = out[m - 1], px = out[m - 4] ?? x, py = out[m - 3] ?? y;
  if (end === LAKE) {
    // (On the shore, and a hair into the water, so that no gap shows.)
    const ring = r.lakes[who].geom, a = nearest(ring, px, py, true), b = inRing(ring, px, py) ? nearest(ring, x, y, true) : a, L = Math.hypot(b.x - px, b.y - py) || 1, u = 0.25 * cell;
    out[m - 2] = b.x; out[m - 1] = b.y;
    const ix = b.x + ((b.x - px) / L) * u, iy = b.y + ((b.y - py) / L) * u;
    if (inRing(ring, ix, iy)) out.push(ix, iy);
    return { line: out, end: 'lake', into: r.lakes[who].id };
  }
  if (end === RIVER) { const a = nearest(rivers[who], x, y); out[m - 2] = a.x; out[m - 1] = a.y; return { line: out, end: 'river', into: r.rivers[who].id }; }
  if (end === SEA) return { line: out, end: 'sea', into: null };
  if (end !== EDGE) return null;
  const to: Array<[number, number, number]> = [[x - w, w, y], [e - x, e, y], [y - s, x, s], [n - y, x, n]];
  to.sort((a, b) => a[0] - b[0]);
  if (to[0][0] > 1e-6) out.push(to[0][1], to[0][2]);
  return { line: out, end: 'edge', into: null };
}

/** The river from a spring at (`x`, `y`), plan metres; out of a lake where the place lies in one. Null: none can run from there (the sea, a river, no land). `width`: at its source and its mouth, metres. */
export function riverWay(r: RiverGround, x: number, y: number, width: [number, number]): RiverWay | null {
  const { hs } = r, c = Math.floor(cellX(hs, x) + 0.5), y0 = Math.floor(cellY(hs, y) + 0.5);
  if (c < 0 || y0 < 0 || c >= hs.cols || y0 >= hs.rows) return null;
  // (The rivers as they are drawn: their corners rounded.)
  const rivers = r.rivers.map((t) => chaikin(t.geom, 2)), q = cellsOf(r, hs, rivers), start = y0 * hs.cols + c, starts = new Uint8Array(q.what.length), from = r.lakes.findIndex((l) => inRing(l.geom, x, y));
  if (from >= 0) { for (let i = 0; i < starts.length; i++) if (q.what[i] === LAKE && q.who[i] === from) { starts[i] = 1; q.what[i] = LAND; } }
  else if (q.what[start] === LAKE) { q.what[start] = LAND; starts[start] = 1; }
  else if (q.what[start] === LAND) starts[start] = 1;
  else return null;
  const seed = 1 + Math.floor(1e6 * hash(Math.round(x / hs.cell), Math.round(y / hs.cell))), cells = wayOut(r, q, starts, seed);
  if (!cells || cells.length < 2) return null;
  const way = onFinest(r, wayOf(q, cells), rivers, from, seed);
  // It rises where it was asked to; out of a lake, on its shore.
  if (from < 0) { way.p[0] = x; way.p[1] = y; } else { const a = nearest(r.lakes[from].geom, way.p[2], way.p[3], true); way.p[0] = a.x; way.p[1] = a.y; }
  const got = ended(r, noLoops(drawn(r, way, width, seed), way.cell[0]), way, rivers, from);
  return got && got.line.length >= 4 ? { ...got, from: from < 0 ? null : r.lakes[from].id } : null;
}

/** The way water runs from a place to the sea or the edge of the ground (plan metres); none: from the sea. */
export function downhill(hs: Heights, x: number, y: number, sea: number): number[] {
  const w = hs.cols * hs.cell, h = hs.rows * hs.cell, tol = Math.max(1, Math.max(100, Math.min(3000, 147 * Math.sqrt(Math.sqrt(w * h) / 1000))) / 150);
  const a = Math.max(hs.x0 + 0.5 * hs.cell, Math.min(hs.x0 + w - 0.5 * hs.cell, x)), b = Math.max(hs.y0 - h + 0.5 * hs.cell, Math.min(hs.y0 - 0.5 * hs.cell, y));
  return riverWay({ hs, sea, frame: [hs.x0, hs.y0 - h, hs.x0 + w, hs.y0], tol, lakes: [], rivers: [] }, a, b, [0, 0])?.line ?? [];
}
