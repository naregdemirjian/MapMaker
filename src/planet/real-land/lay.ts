// Land from the real Earth (Map Studio, D4040): laying the pieces a planet's land is built from, at any place and any
// cell size, by their recipe (pieces.ts). The same routine makes the picture of the whole planet and a valley close in: only
// the Earth's heights it reads differ (the app's own shipped Earth, or its finer tiles).
//
// The cells go by small squares: the way from the planet to the Earth is worked out at a square's corners and read
// between them; the last laid piece comes first, and what it hides is not worked out at all.
import { dirOf, faceOf, faceAB, faceDir, cellA, cellB, type V3 } from '../detail/cube.ts';
import { laid, sunk, toPlane, planeRead, earthOf, OWN_KM, OWN_N, FACTOR_KM, FACTOR_N, REACH_KM, type Laid, type Piece } from './pieces.ts';
import type { ElevationGrid } from '../../terrain/grid.ts';

/** What a planet's land is built from: its pieces, in the order they are laid. */
export interface Recipe { radiusKm: number; pieces: Piece[] }

/** The Earth's heights as a picture that goes round it: its size, where a direction lies in it, and its cells. */
export interface EarthRaster {
  W: number; H: number;
  /** The (fractional) column and row of a direction, a cell's middle at its whole numbers. */
  place(x: number, y: number, z: number, out: Float64Array, o: number): void;
  /** Copies the cells from column `i`, row `j` (`w` × `h`; the columns go round, the rows hold at the ends) into `out`; false where some are lacking. */
  read(i: number, j: number, w: number, h: number, out: Float32Array): boolean;
}

/** The shipped Earth (4096 × 2048, longitude and latitude). */
export function gridRaster(g: ElevationGrid): EarthRaster {
  const { width: W, height: H, data, step } = g;
  return {
    W, H,
    place(x, y, z, out, o) {
      out[o] = (Math.atan2(y, x) / (2 * Math.PI) + 0.5) * W - 0.5;
      out[o + 1] = (0.5 - Math.asin(Math.max(-1, Math.min(1, z))) / Math.PI) * H - 0.5;
    },
    read(i, j, w, h, out) {
      for (let q = 0, k = 0; q < h; q++) {
        const row = Math.max(0, Math.min(H - 1, j + q)) * W;
        for (let p = 0, c = ((i % W) + W) % W; p < w; p++, k++) { out[k] = data[row + c] * step; if (++c === W) c = 0; }
      }
      return true;
    },
  };
}

/** The cells to be laid: how many, and the direction of any (whole or fractional) column and row. */
export interface Cells { width: number; height: number; km: number; dir(i: number, j: number, out: V3): void }
/** Cells of longitude and latitude from a north-west corner (degrees). */
export function lonLatCells(west: number, north: number, dLon: number, dLat: number, width: number, height: number, radiusKm: number): Cells {
  return { width, height, km: (Math.max(dLat, 0) * Math.PI * radiusKm) / 180, dir: (i, j, out) => { dirOf(west + (i + 0.5) * dLon, Math.max(-90, Math.min(90, north - (j + 0.5) * dLat)), out); } };
}
/** The cells of one face of the cube (`N` a side), or of a square part of it. */
export function faceCellsOf(face: number, N: number, radiusKm: number, x0 = 0, y0 = 0, width = N, height = N): Cells {
  return { width, height, km: ((Math.PI / 2) * radiusKm) / N, dir: (i, j, out) => { faceDir(face, cellA(x0 + i, N), cellB(y0 + j, N), out); } };
}

/** Which pieces reach a place: found by a coarse grid of the ball. */
export interface Finder { laid: Laid[]; near(p: ArrayLike<number>): number[]; reachKm: number }
const INDEX = 24;
export function finder(recipe: Recipe): Finder {
  const all = recipe.pieces.map((p) => laid(p, recipe.radiusKm)), lists = new Map<number, number[]>(), ab: [number, number] = [0, 0], mid: V3 = [0, 0, 0];
  // (A cell of the coarse grid reaches 1.5 of half its side at most from its middle.)
  const cell = (Math.PI / 2 / INDEX) * recipe.radiusKm, far = Math.cos(Math.min(Math.PI, (REACH_KM + 1.6 * cell) / recipe.radiusKm));
  return {
    laid: all, reachKm: 0.5 * cell,
    near(p) {
      const f = faceOf(p);
      faceAB(f, p, ab);
      const i = Math.max(0, Math.min(INDEX - 1, Math.floor(((ab[0] + 1) / 2) * INDEX))), j = Math.max(0, Math.min(INDEX - 1, Math.floor(((1 - ab[1]) / 2) * INDEX))), k = (f * INDEX + j) * INDEX + i;
      let l = lists.get(k);
      if (!l) {
        faceDir(f, cellA(i, INDEX), cellB(j, INDEX), mid);
        l = [];
        for (let q = 0; q < all.length; q++) { const c = all[q].at.c; if (c[0] * mid[0] + c[1] * mid[1] + c[2] * mid[2] >= far) l.push(q); }
        lists.set(k, l);
      }
      return l;
    },
  };
}

/** The most cells a side of a square whose corners alone are worked out. */
const SQUARE = 16;
const patch = new Float32Array(1 << 14), corner = new Float64Array(8), xy = new Float64Array(8), dir: V3 = [0, 0, 0], e3 = new Float64Array(3);
const gl = new Float64Array(4), gs = new Float64Array(4), left = new Float32Array(SQUARE * SQUARE), wOf = new Float32Array(SQUARE * SQUARE), dirs = new Float64Array(12);
const cx = new Float64Array(4), cy = new Float64Array(4);

/** The four weights of a smooth curve through the cells' own values (Catmull-Rom) at `t` between two of them. */
function through(t: number, w: Float64Array): void {
  w[0] = ((-t + 2) * t - 1) * t * 0.5; w[1] = ((3 * t - 5) * t * t + 2) * 0.5; w[2] = ((-3 * t + 4) * t + 1) * t * 0.5; w[3] = (t - 1) * t * t * 0.5;
}

export interface LayOptions {
  /** Only these pieces (the first so many): a build half way. */
  upTo?: number;
  /** What lies under and beside the pieces: the planet's own ground, a direction at a time (none: NaN there). */
  own?: ((p: ArrayLike<number>) => number) | null;
  /** Rows to lay (from, to: not included); all if not given. */
  rows?: [number, number];
  /** Tells for each cell the piece that has most of it (−1: the planet's own ground). */
  which?: Int32Array;
  /** Only finds out what of the Earth is read (every `read` is asked for as it would be), and lays nothing. */
  ask?: boolean;
}

/**
 * Lays the cells' heights (metres) into `out` (one to a cell of the rows laid, row by row) from the Earth's heights in
 * `earth` (one picture of them for all, or each piece's own by its number: finer tiles are chosen by where on the Earth a
 * piece comes from). Returns how many squares lacked some of the Earth's heights.
 */
export function layHeights(find: Finder, cells: Cells, earth: EarthRaster | ((piece: number) => EarthRaster), out: Float32Array, opts: LayOptions = {}): number {
  const { width, height } = cells, [r0, r1] = opts.rows ?? [0, height], upTo = opts.upTo ?? Infinity, own = opts.own ?? null, which = opts.which ?? null, ask = !!opts.ask;
  // A square no wider than 40 km: on it the way to the Earth is read between its corners within a few metres.
  let side = SQUARE;
  while (side > 1 && side * cells.km > 40) side >>= 1;
  let lacking = 0;
  for (let j0 = r0; j0 < r1; j0 += side) for (let i0 = 0; i0 < width; i0 += side) {
    const bw = Math.min(side, width - i0), bh = Math.min(side, r1 - j0);
    for (let c = 0; c < 4; c++) { cells.dir(i0 + (c & 1) * side, j0 + (c >> 1) * side, dir); dirs[3 * c] = dir[0]; dirs[3 * c + 1] = dir[1]; dirs[3 * c + 2] = dir[2]; }
    cells.dir(i0 + bw / 2, j0 + bh / 2, dir);
    const near = find.near(dir);
    let open = bw * bh;
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) left[j * SQUARE + i] = 1;
    if (!ask) for (let j = 0; j < bh; j++) for (let i = 0, k = (j0 - r0 + j) * width + i0; i < bw; i++, k++) { out[k] = 0; if (which) which[k] = -1; }
    let gone = false;
    for (let r = near.length - 1; r >= 0 && open > 0; r--) {
      if (near[r] >= upTo) continue;
      const l = find.laid[near[r]], own2 = l.piece.own;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let c = 0; c < 4; c++) {
        toPlane(l.at, l.radiusKm, dirs[3 * c], dirs[3 * c + 1], dirs[3 * c + 2], xy, 2 * c);
        x0 = Math.min(x0, xy[2 * c]); x1 = Math.max(x1, xy[2 * c]); y0 = Math.min(y0, xy[2 * c + 1]); y1 = Math.max(y1, xy[2 * c + 1]);
      }
      // How much of the square is this piece's: none, all, or some (then worked out cell by cell).
      const h = (OWN_N - 1) / 2, c0 = Math.floor(x0 / OWN_KM + h) - 1, c1 = Math.floor(x1 / OWN_KM + h) + 2, w0 = Math.floor(h - y1 / OWN_KM) - 1, w1 = Math.floor(h - y0 / OWN_KM) + 2;
      if (c1 < 0 || w1 < 0 || c0 >= OWN_N || w0 >= OWN_N) continue;
      let lo = 255, hi = 0;
      if (c0 < 0 || w0 < 0 || c1 >= OWN_N || w1 >= OWN_N) lo = 0;
      for (let b = Math.max(0, w0); b <= Math.min(OWN_N - 1, w1); b++) for (let a = Math.max(0, c0), k = b * OWN_N + a; a <= Math.min(OWN_N - 1, c1); a++, k++) { const v = own2[k]; if (v < lo) lo = v; if (v > hi) hi = v; }
      if (hi === 0) continue;
      const whole = lo === 255;
      if (!whole) {
        let any = false;
        for (let j = 0; j < bh; j++) {
          const v = j / side;
          for (let i = 0; i < bw; i++) {
            const u = i / side, a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v;
            const w = left[j * SQUARE + i] > 0 ? Math.min(1, planeRead(own2, OWN_N, OWN_KM, xy[0] * a + xy[2] * b + xy[4] * c + xy[6] * d, xy[1] * a + xy[3] * b + xy[5] * c + xy[7] * d) / 255) : 0;
            wOf[j * SQUARE + i] = w;
            if (w > 0) any = true;
          }
        }
        if (!any) continue;
      }
      // Where the corners lie on the Earth, and the two factors there.
      const raster = typeof earth === 'function' ? earth(near[r]) : earth;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let c = 0; c < 4; c++) {
        earthOf(l, xy[2 * c], xy[2 * c + 1], e3);
        raster.place(e3[0], e3[1], e3[2], corner, 2 * c);
        if (c) { const d = corner[2 * c] - corner[0]; if (d > raster.W / 2) corner[2 * c] -= raster.W; else if (d < -raster.W / 2) corner[2 * c] += raster.W; }
        a0 = Math.min(a0, corner[2 * c]); a1 = Math.max(a1, corner[2 * c]); b0 = Math.min(b0, corner[2 * c + 1]); b1 = Math.max(b1, corner[2 * c + 1]);
        gl[c] = planeRead(l.piece.land, FACTOR_N, FACTOR_KM, xy[2 * c], xy[2 * c + 1]); gs[c] = planeRead(l.piece.sea, FACTOR_N, FACTOR_KM, xy[2 * c], xy[2 * c + 1]);
      }
      const pi = Math.floor(a0) - 1, pj = Math.floor(b0) - 1, pwide = Math.floor(a1) + 3 - pi, phigh = Math.floor(b1) + 3 - pj;
      const buf = pwide * phigh <= patch.length ? patch : new Float32Array(pwide * phigh);
      if (!raster.read(pi, pj, pwide, phigh, buf)) gone = true;
      if (ask) {
        for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const k = j * SQUARE + i; if (left[k] === 0) continue; const rest = whole ? 0 : left[k] * (1 - wOf[k]); if (rest < 1e-5) { left[k] = 0; open--; } else left[k] = rest; }
        continue;
      }
      const inv = 1 / side;
      for (let j = 0; j < bh; j++) {
        const v = j * inv, lx = corner[0] + (corner[4] - corner[0]) * v - pi, ly = corner[1] + (corner[5] - corner[1]) * v - pj, rx = corner[2] + (corner[6] - corner[2]) * v - pi, ry = corner[3] + (corner[7] - corner[3]) * v - pj;
        const la = gl[0] + (gl[2] - gl[0]) * v, lb = gl[1] + (gl[3] - gl[1]) * v, sa = gs[0] + (gs[2] - gs[0]) * v, sb = gs[1] + (gs[3] - gs[1]) * v;
        for (let i = 0; i < bw; i++) {
          const k = j * SQUARE + i, room = left[k];
          if (room === 0) continue;
          const w = whole ? 1 : wOf[k];
          if (w === 0) continue;
          const u = i * inv, fx = lx + (rx - lx) * u, fy = ly + (ry - ly) * u, ix = Math.floor(fx), iy = Math.floor(fy);
          through(fx - ix, cx); through(fy - iy, cy);
          let s = 0;
          for (let q = 0, o = (iy - 1) * pwide + ix - 1; q < 4; q++, o += pwide) s += cy[q] * (buf[o] * cx[0] + buf[o + 1] * cx[1] + buf[o + 2] * cx[2] + buf[o + 3] * cx[3]);
          s *= s > 0 ? la + (lb - la) * u : sa + (sb - sa) * u;
          if (l.piece.sunk) s = sunk(s);
          const at = (j0 - r0 + j) * width + i0 + i;
          out[at] += room * w * s;
          if (which && room * w >= 0.5) which[at] = near[r];
          const rest = room * (1 - w);
          if (rest < 1e-5) { left[k] = 0; open--; } else left[k] = rest;
        }
      }
    }
    if (gone) lacking++;
    if (open > 0 && !ask) for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const room = left[j * SQUARE + i];
      if (room === 0) continue;
      const at = (j0 - r0 + j) * width + i0 + i;
      if (own) { cells.dir(i0 + i, j0 + j, dir); out[at] += room * own(dir); } else if (room > 0.5) out[at] = NaN; else out[at] /= 1 - room;
    }
  }
  return lacking;
}
