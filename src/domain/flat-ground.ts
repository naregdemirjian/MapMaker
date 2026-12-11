// A flat map's ground (D381 step 2): heights on a grid of the map's own, kept in tiles of FLAT_TILE × FLAT_TILE
// cells (only the tiles changed from the even ground are saved, and a stroke saves and undoes only the tiles it
// touched). Drawn from them: contours, colours by height, hill shading, spot heights, the sea; rivers that run
// downhill, lakes that fill to a level.
import { World, Tx } from '../world-model/world.ts';
import type { FlatTileRow, RowDiff } from '../world-model/schema.ts';
import { FLAT_TILE, flatOf, type FlatGround, type FlatSettings } from './flat.ts';

/** The heights of a flat map: `cols` × `rows` cells of `cell` metres, row 0 along the top (north) edge. */
export interface Heights {
  cols: number; rows: number; cell: number;
  /** West and north edges of the grid, plan metres. */
  x0: number; y0: number;
  h: Float32Array;
  /** Changes whenever the heights do. */
  key: string;
  min: number; max: number;
}

export function gridSize(f: FlatSettings, g: FlatGround): { cols: number; rows: number } {
  return { cols: Math.max(2, Math.ceil(f.width / g.cell)), rows: Math.max(2, Math.ceil(f.height / g.cell)) };
}

// ------------------------------------------------------------------------------------------------ tiles

function toB64(a: Float32Array): string {
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  if (typeof Buffer !== 'undefined') return Buffer.from(u).toString('base64');
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(s: string): Float32Array {
  let u: Uint8Array;
  if (typeof Buffer !== 'undefined') { const b = Buffer.from(s, 'base64'); u = new Uint8Array(b.length); u.set(b); }
  else { const bin = atob(s); u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); }
  return new Float32Array(u.buffer, 0, u.length >> 2);
}
export const tileId = (spaceId: string, i: number, j: number) => `${spaceId}:${i}:${j}`;

const cache = new WeakMap<World, Map<string, Heights>>();
/** A flat map's heights (null: it has no ground), assembled from its tiles; kept until they change. */
export function heightsOf(world: World, spaceId: string): Heights | null {
  const sp = world.get('map_space', spaceId), f = flatOf(sp);
  if (!f?.ground) return null;
  const g = f.ground, { cols, rows } = gridSize(f, g);
  const key = `${spaceId}|${world.tableRevision('flat_tile')}|${cols}x${rows}|${g.cell}|${g.base}`;
  let m = cache.get(world);
  if (!m) cache.set(world, (m = new Map()));
  const kept = m.get(spaceId);
  if (kept && kept.key === key) return kept;
  const h = new Float32Array(cols * rows).fill(g.base);
  for (const t of world.rows('flat_tile')) {
    if (t.space_id !== spaceId) continue;
    const d = fromB64(t.data);
    for (let r = 0; r < FLAT_TILE; r++) {
      const y = t.j * FLAT_TILE + r;
      if (y >= rows) break;
      for (let c = 0; c < FLAT_TILE; c++) {
        const x = t.i * FLAT_TILE + c;
        if (x >= cols) break;
        h[y * cols + x] = d[r * FLAT_TILE + c];
      }
    }
  }
  const hs: Heights = { cols, rows, cell: g.cell, x0: -f.width / 2, y0: f.height / 2, h, key, min: 0, max: 0 };
  extent(hs);
  m.set(spaceId, hs);
  return hs;
}
function extent(hs: Heights) { let lo = Infinity, hi = -Infinity; for (const v of hs.h) { if (v < lo) lo = v; if (v > hi) hi = v; } hs.min = lo; hs.max = hi; }

/**
 * Write changed heights back as tiles: every tile holding a cell of `box` (cells [c0, r0, c1, r1], inclusive) is
 * saved from `h` (rows recorded in the transaction: one undo step).
 */
export function writeTiles(tx: Tx, spaceId: string, hs: { cols: number; rows: number }, h: Float32Array, box: [number, number, number, number]): void {
  const [c0, r0, c1, r1] = box;
  for (let j = Math.floor(Math.max(0, r0) / FLAT_TILE); j <= Math.floor(Math.min(hs.rows - 1, r1) / FLAT_TILE); j++) {
    for (let i = Math.floor(Math.max(0, c0) / FLAT_TILE); i <= Math.floor(Math.min(hs.cols - 1, c1) / FLAT_TILE); i++) {
      const d = new Float32Array(FLAT_TILE * FLAT_TILE);
      for (let r = 0; r < FLAT_TILE; r++) {
        const y = Math.min(hs.rows - 1, j * FLAT_TILE + r);
        for (let c = 0; c < FLAT_TILE; c++) d[r * FLAT_TILE + c] = h[y * hs.cols + Math.min(hs.cols - 1, i * FLAT_TILE + c)];
      }
      const id = tileId(spaceId, i, j), row: FlatTileRow = { id, space_id: spaceId, i, j, data: toB64(d) };
      if (tx.world.get('flat_tile', id)) tx.update('flat_tile', row); else tx.insert('flat_tile', row);
    }
  }
}

function run<T>(world: World, label: string, fn: (tx: Tx) => T): { label: string; diffs: RowDiff[]; result: T } {
  const tx = new Tx(world);
  try { const result = fn(tx); return { label, diffs: tx.finish(), result }; } catch (e) { tx.rollback(); throw e; }
}

// ------------------------------------------------------------------------------------------------ sampling

/** Plan metres → cell coordinates (fractional; cell centres at whole numbers). */
export const cellX = (hs: Heights, x: number) => (x - hs.x0) / hs.cell - 0.5;
export const cellY = (hs: Heights, y: number) => (hs.y0 - y) / hs.cell - 0.5;
export const planX = (hs: Heights, c: number) => hs.x0 + (c + 0.5) * hs.cell;
export const planY = (hs: Heights, r: number) => hs.y0 - (r + 0.5) * hs.cell;
/** The height at a place (bilinear), metres. */
export function heightAt(hs: Heights, x: number, y: number): number {
  const fx = Math.max(0, Math.min(hs.cols - 1, cellX(hs, x))), fy = Math.max(0, Math.min(hs.rows - 1, cellY(hs, y)));
  const c = Math.min(hs.cols - 2, Math.floor(fx)), r = Math.min(hs.rows - 2, Math.floor(fy)), u = fx - c, v = fy - r, n = hs.cols;
  const a = hs.h[r * n + c], b = hs.h[r * n + c + 1], d = hs.h[(r + 1) * n + c], e = hs.h[(r + 1) * n + c + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v;
}

// ------------------------------------------------------------------------------------------------ sculpting

export type GroundBrush = 'raise' | 'lower' | 'smooth' | 'flatten' | 'roughen' | 'terrace';
export const GROUND_BRUSHES: Array<{ id: GroundBrush; name: string; hint: string }> = [
  { id: 'raise', name: 'Raise', hint: 'Raise the ground under the brush' },
  { id: 'lower', name: 'Lower', hint: 'Lower the ground under the brush' },
  { id: 'smooth', name: 'Smooth', hint: 'Even out bumps and hollows' },
  { id: 'flatten', name: 'Flatten', hint: 'Level the ground to the height where the stroke starts' },
  { id: 'roughen', name: 'Roughen', hint: 'Add small bumps (the same every time)' },
  { id: 'terrace', name: 'Terrace', hint: 'Steps in the slope, at the contour interval' },
];

/** A smooth fall-off from the middle of a brush (1) to its edge (0). */
const fall = (d: number) => (d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d));
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth value noise (0..1) at cell coordinates, at a wavelength of `size` cells. */
export function noise(x: number, y: number, size: number, seed: number): number {
  const fx = x / size, fy = y / size, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a * (1 - s(u)) + b * s(u)) * (1 - s(v)) + (c * (1 - s(u)) + d * s(u)) * s(v);
}
/** Fractal noise (about -1..1) of several octaves. */
export function fbm(x: number, y: number, size: number, seed: number, octaves = 5): number {
  let sum = 0, amp = 1, norm = 0, sz = size;
  for (let o = 0; o < octaves && sz >= 0.75; o++) { sum += amp * (noise(x, y, sz, seed + o * 31) * 2 - 1); norm += amp; amp *= 0.5; sz /= 2; }
  return sum / (norm || 1);
}

/** A stroke of a ground brush along `points` (plan metres): radius and strength in metres. One undo step. */
export function sculptGround(world: World, spaceId: string, o: { brush: GroundBrush; points: Array<[number, number]>; radius: number; strength: number; interval?: number; seed?: number }) {
  const hs = heightsOf(world, spaceId);
  if (!hs) throw new Error('This map has no ground yet.');
  const h = new Float32Array(hs.h), n = hs.cols;
  const rc = o.radius / hs.cell;
  // Points of the stroke a quarter of the brush apart.
  const pts: Array<[number, number]> = [];
  for (let k = 0; k < o.points.length; k++) {
    const p = o.points[k], q = o.points[k + 1];
    pts.push(p);
    if (q) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), steps = Math.floor(d / Math.max(hs.cell, o.radius / 4)); for (let s = 1; s < steps; s++) pts.push([p[0] + ((q[0] - p[0]) * s) / steps, p[1] + ((q[1] - p[1]) * s) / steps]); }
  }
  // How much of the brush each cell had (the most over the stroke: a slow stroke is not stronger than a quick one).
  const c0 = Math.floor(Math.min(...pts.map((p) => cellX(hs, p[0]))) - rc - 1), c1 = Math.ceil(Math.max(...pts.map((p) => cellX(hs, p[0]))) + rc + 1);
  const r0 = Math.floor(Math.min(...pts.map((p) => cellY(hs, p[1]))) - rc - 1), r1 = Math.ceil(Math.max(...pts.map((p) => cellY(hs, p[1]))) + rc + 1);
  const bx0 = Math.max(0, c0), bx1 = Math.min(n - 1, c1), by0 = Math.max(0, r0), by1 = Math.min(hs.rows - 1, r1);
  if (bx0 > bx1 || by0 > by1) return run(world, 'Sculpt the ground', () => undefined);
  const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1, wgt = new Float32Array(bw * bh);
  for (const p of pts) {
    const cx = cellX(hs, p[0]), cy = cellY(hs, p[1]);
    for (let r = Math.max(by0, Math.floor(cy - rc)); r <= Math.min(by1, Math.ceil(cy + rc)); r++) for (let c = Math.max(bx0, Math.floor(cx - rc)); c <= Math.min(bx1, Math.ceil(cx + rc)); c++) {
      const f = fall(Math.hypot(c - cx, r - cy) / rc), i = (r - by0) * bw + (c - bx0);
      if (f > wgt[i]) wgt[i] = f;
    }
  }
  const flatTo = heightAt(hs, o.points[0][0], o.points[0][1]);
  const step = o.interval && o.interval > 0 ? o.interval : 5;
  for (let r = by0; r <= by1; r++) for (let c = bx0; c <= bx1; c++) {
    const f = wgt[(r - by0) * bw + (c - bx0)];
    if (!f) continue;
    const i = r * n + c, v = hs.h[i];
    switch (o.brush) {
      case 'raise': h[i] = v + o.strength * f; break;
      case 'lower': h[i] = v - o.strength * f; break;
      case 'flatten': h[i] = v + (flatTo - v) * f; break;
      case 'terrace': h[i] = v + (Math.round(v / step) * step - v) * f; break;
      case 'roughen': h[i] = v + o.strength * 0.25 * f * fbm(c, r, Math.max(2, rc / 2), o.seed ?? 7, 3); break;
      case 'smooth': {
        let s = 0, k = 0;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < hs.rows && cc >= 0 && cc < n) { s += hs.h[rr * n + cc]; k++; } }
        h[i] = v + (s / k - v) * f;
        break;
      }
    }
  }
  return run(world, `${o.brush[0].toUpperCase()}${o.brush.slice(1)} the ground`, (tx) => writeTiles(tx, spaceId, hs, h, [bx0, by0, bx1, by1]));
}

/** Whole-map ground generators: hills, the sea along an edge, an island. */
export type GroundRecipe = 'hills' | 'mountains' | 'coast-south' | 'coast-north' | 'coast-east' | 'coast-west' | 'island' | 'valley' | 'even';
export const GROUND_RECIPES: Array<{ id: GroundRecipe; name: string; hint: string }> = [
  { id: 'hills', name: 'Rolling hills', hint: 'Gentle hills over the whole map, from the seed' },
  { id: 'mountains', name: 'Hills and ridges', hint: 'Higher hills with ridges and valleys between them' },
  { id: 'valley', name: 'A river valley', hint: 'Hills either side of a broad valley across the map' },
  { id: 'coast-south', name: 'Sea to the south', hint: 'The land falls to the sea along the bottom edge' },
  { id: 'coast-north', name: 'Sea to the north', hint: 'The land falls to the sea along the top edge' },
  { id: 'coast-east', name: 'Sea to the east', hint: 'The land falls to the sea along the right edge' },
  { id: 'coast-west', name: 'Sea to the west', hint: 'The land falls to the sea along the left edge' },
  { id: 'island', name: 'An island', hint: 'Land in the middle, sea all round' },
  { id: 'even', name: 'Even ground', hint: 'Back to even ground at the base height' },
];

/** Heights made by a recipe for the whole map (`relief` metres from the lowest to the highest hills). */
export function recipeHeights(hs: Pick<Heights, 'cols' | 'rows' | 'cell'>, recipe: GroundRecipe, seed: number, relief: number, base: number, sea: number): Float32Array {
  const { cols, rows } = hs, h = new Float32Array(cols * rows);
  // Features about a fifth of the map across (in cells), whatever its size.
  const size = Math.max(cols, rows) / 4.5;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u = c / (cols - 1), v = r / (rows - 1);
    let z: number;
    const n = fbm(c, r, size, seed, 6);
    if (recipe === 'even') z = base;
    else if (recipe === 'hills') z = base + relief * (0.5 + 0.5 * n);
    else if (recipe === 'mountains') { const ridge = 1 - Math.abs(fbm(c, r, size * 0.8, seed + 5, 5)); z = base + relief * (0.35 * (0.5 + 0.5 * n) + 0.65 * ridge * ridge); }
    else if (recipe === 'valley') {
      const across = v - 0.5 - 0.15 * fbm(c, 0, size * 1.5, seed + 9, 3);
      z = base + relief * (0.15 + 0.85 * Math.min(1, Math.abs(across) * 2.4)) * (0.65 + 0.35 * (0.5 + 0.5 * n));
    } else {
      // Distance inland from the sea's side (0 at the coast's middle line), the coast wandering.
      const wob = 0.08 * fbm(recipe === 'coast-east' || recipe === 'coast-west' ? r : c, 0, size, seed + 3, 4);
      const inland = recipe === 'coast-south' ? 0.82 - v + wob : recipe === 'coast-north' ? v - 0.18 + wob : recipe === 'coast-east' ? 0.82 - u + wob : recipe === 'coast-west' ? u - 0.18 + wob
        : 0.36 - Math.hypot(u - 0.5, (v - 0.5) * (rows / cols)) + 0.1 * n;
      const land = Math.max(-1, Math.min(1, inland * 6));
      z = sea + (land > 0 ? (relief * 0.12 + relief * (0.5 + 0.5 * n) * Math.min(1, land * 1.6)) * Math.min(1, land * 4) : land * relief * 0.6);
    }
    h[r * cols + c] = z;
  }
  return h;
}
export function applyRecipe(world: World, spaceId: string, recipe: GroundRecipe, seed: number, relief: number) {
  const hs = heightsOf(world, spaceId), f = flatOf(world.get('map_space', spaceId));
  if (!hs || !f?.ground) throw new Error('This map has no ground yet.');
  const h = recipeHeights(hs, recipe, seed, relief, f.ground.base, f.ground.sea);
  const name = GROUND_RECIPES.find((x) => x.id === recipe)?.name ?? recipe;
  return run(world, `Ground: ${name}`, (tx) => {
    if (recipe === 'even') { for (const t of tx.world.all('flat_tile')) if (t.space_id === spaceId) tx.remove('flat_tile', t.id); return; }
    writeTiles(tx, spaceId, hs, h, [0, 0, hs.cols - 1, hs.rows - 1]);
  });
}

/** Heights from a picture (grey levels, `grey` 0..1 row by row, `w` × `h`), from `low` to `high` metres. */
export function heightsFromPicture(world: World, spaceId: string, grey: Float32Array, w: number, ht: number, low: number, high: number) {
  const hs = heightsOf(world, spaceId);
  if (!hs) throw new Error('This map has no ground yet.');
  // One gentle pass of smoothing first: a picture's 256 grey levels would make steps of ground (D382).
  const src = grey;
  grey = new Float32Array(w * ht);
  for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
    let sum = 0, k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= ht || xx >= w) continue; const wt = dx || dy ? (dx && dy ? 1 : 2) : 4; sum += src[yy * w + xx] * wt; k += wt; }
    grey[y * w + x] = sum / k;
  }
  // …stretched back to the picture's own darkest and lightest, so the heights span what was asked.
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (let i = 0; i < src.length; i++) { a0 = Math.min(a0, src[i]); a1 = Math.max(a1, src[i]); b0 = Math.min(b0, grey[i]); b1 = Math.max(b1, grey[i]); }
  if (b1 > b0) for (let i = 0; i < grey.length; i++) grey[i] = a0 + ((grey[i] - b0) / (b1 - b0)) * (a1 - a0);
  const h = new Float32Array(hs.cols * hs.rows);
  for (let r = 0; r < hs.rows; r++) for (let c = 0; c < hs.cols; c++) {
    const fx = (c / Math.max(1, hs.cols - 1)) * (w - 1), fy = (r / Math.max(1, hs.rows - 1)) * (ht - 1);
    const x = Math.min(w - 2, Math.floor(fx)), y = Math.min(ht - 2, Math.floor(fy)), u = fx - x, v = fy - y;
    const g = (grey[y * w + x] * (1 - u) + grey[y * w + x + 1] * u) * (1 - v) + (grey[(y + 1) * w + x] * (1 - u) + grey[(y + 1) * w + x + 1] * u) * v;
    h[r * hs.cols + c] = low + (high - low) * g;
  }
  return run(world, 'Ground from a height picture', (tx) => writeTiles(tx, spaceId, hs, h, [0, 0, hs.cols - 1, hs.rows - 1]));
}

// ------------------------------------------------------------------------------------------------ contours

/**
 * Contour lines at every `interval` metres between the lowest and highest ground, by marching squares, joined
 * into polylines (plan metres, [x0, y0, x1, y1, …]). `stride`: cells taken together (coarser lines zoomed out).
 */
export function contourLines(hs: Heights, interval: number, stride = 1): Array<{ level: number; lines: number[][] }> {
  const out: Array<{ level: number; lines: number[][] }> = [];
  if (!(interval > 0)) return out;
  const s = Math.max(1, Math.floor(stride)), cols = Math.floor((hs.cols - 1) / s) + 1, rows = Math.floor((hs.rows - 1) / s) + 1;
  const at = (c: number, r: number) => hs.h[Math.min(hs.rows - 1, r * s) * hs.cols + Math.min(hs.cols - 1, c * s)];
  const first = Math.ceil(hs.min / interval) * interval;
  let levels = 0;
  for (let level = first; level <= hs.max && levels < 400; level += interval, levels++) {
    if (level === hs.min) continue;
    // Each crossing of the level on a cell edge, as a point; each square's segments join two of them.
    const segs: number[] = [];
    const px = (c: number) => hs.x0 + (c * s + 0.5) * hs.cell, py = (r: number) => hs.y0 - (r * s + 0.5) * hs.cell;
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = at(c, r), b = at(c + 1, r), d = at(c + 1, r + 1), e = at(c, r + 1);
      const k = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (d >= level ? 2 : 0) | (e >= level ? 1 : 0);
      if (k === 0 || k === 15) continue;
      const t = (p: number, q: number) => (level - p) / (q - p || 1e-9);
      const top = (): [number, number] => [px(c + t(a, b)), py(r)], right = (): [number, number] => [px(c + 1), py(r + t(b, d))];
      const bottom = (): [number, number] => [px(c + t(e, d)), py(r + 1)], left = (): [number, number] => [px(c), py(r + t(a, e))];
      const add = (p: [number, number], q: [number, number]) => segs.push(p[0], p[1], q[0], q[1]);
      switch (k) {
        case 1: case 14: add(left(), bottom()); break;
        case 2: case 13: add(bottom(), right()); break;
        case 3: case 12: add(left(), right()); break;
        case 4: case 11: add(top(), right()); break;
        case 6: case 9: add(top(), bottom()); break;
        case 7: case 8: add(left(), top()); break;
        case 5: add(left(), top()); add(bottom(), right()); break;
        case 10: add(top(), right()); add(left(), bottom()); break;
      }
    }
    out.push({ level, lines: joinSegments(segs) });
  }
  return out;
}

/** Segments [x0, y0, x1, y1, …] joined end to end into polylines. */
export function joinSegments(segs: number[]): number[][] {
  const key = (x: number, y: number) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
  const ends = new Map<string, number[]>();
  const n = segs.length / 4, used = new Uint8Array(n);
  for (let i = 0; i < n; i++) for (const e of [0, 1]) { const k = key(segs[i * 4 + e * 2], segs[i * 4 + e * 2 + 1]); const l = ends.get(k); if (l) l.push(i * 2 + e); else ends.set(k, [i * 2 + e]); }
  const lines: number[][] = [];
  for (let i = 0; i < n; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line = [segs[i * 4], segs[i * 4 + 1], segs[i * 4 + 2], segs[i * 4 + 3]];
    // Grow forwards from the end, then backwards from the start.
    for (const back of [false, true]) {
      for (;;) {
        const x = back ? line[0] : line[line.length - 2], y = back ? line[1] : line[line.length - 1];
        const cand = ends.get(key(x, y))?.find((v) => !used[v >> 1]);
        if (cand === undefined) break;
        const j = cand >> 1, e = cand & 1;
        used[j] = 1;
        const ox = segs[j * 4 + (1 - e) * 2], oy = segs[j * 4 + (1 - e) * 2 + 1];
        if (back) line.unshift(ox, oy); else line.push(ox, oy);
      }
    }
    lines.push(line);
  }
  return lines;
}

/** A contour interval that gives a readable number of lines for this relief (1, 2, 5, 10, 25, 50, 100 … m). */
export function autoInterval(relief: number): number {
  const steps = [1, 2, 5, 10, 25, 50, 100, 200, 250, 500, 1000];
  return steps.find((s) => relief / s <= 30) ?? 1000;
}

/** The tops of hills: cells higher than every cell within `reach` cells, highest first. */
export function spotHeights(hs: Heights, reach: number, most = 60): Array<{ x: number; y: number; h: number }> {
  const out: Array<{ x: number; y: number; h: number }> = [];
  const n = hs.cols, R = Math.max(2, Math.round(reach));
  for (let r = R; r < hs.rows - R; r += Math.max(1, R >> 2)) for (let c = R; c < n - R; c += Math.max(1, R >> 2)) {
    // The highest cell of this little window, then whether it is the highest of its neighbourhood.
    let bi = r * n + c;
    for (let dr = 0; dr < Math.max(1, R >> 2); dr++) for (let dc = 0; dc < Math.max(1, R >> 2); dc++) { const i = Math.min(hs.rows - 1, r + dr) * n + Math.min(n - 1, c + dc); if (hs.h[i] > hs.h[bi]) bi = i; }
    const br = Math.floor(bi / n), bc = bi % n, v = hs.h[bi];
    let top = true;
    for (let dr = -R; dr <= R && top; dr++) for (let dc = -R; dc <= R; dc++) { const rr = br + dr, cc = bc + dc; if (rr < 0 || cc < 0 || rr >= hs.rows || cc >= n) continue; if (hs.h[rr * n + cc] > v) { top = false; break; } }
    if (top && !out.some((p) => Math.abs(p.x - planX(hs, bc)) < hs.cell * R && Math.abs(p.y - planY(hs, br)) < hs.cell * R)) out.push({ x: planX(hs, bc), y: planY(hs, br), h: v });
  }
  out.sort((a, b) => b.h - a.h);
  // One height for each summit: the ground a little below a top (a flat hilltop, a ridge) is flooded from it, and a
  // lower top met in that ground is the same hill's (D382).
  const drop = Math.max(1, 0.03 * (hs.max - hs.min)), owner = new Int32Array(n * hs.rows), far = 8 * R, kept: typeof out = [];
  for (let t = 0; t < out.length; t++) {
    const p = out[t], me = t + 1;
    const c0 = Math.round(cellX(hs, p.x)), r0 = Math.round(cellY(hs, p.y)), i0 = r0 * n + c0;
    if (owner[i0]) continue;
    let mine = true;
    const queue = [i0];
    owner[i0] = me;
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k], ci = i % n, ri = (i - ci) / n;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const cc = ci + dc, rr = ri + dr;
        if (cc < 0 || rr < 0 || cc >= n || rr >= hs.rows || Math.abs(cc - c0) > far || Math.abs(rr - r0) > far) continue;
        const j = rr * n + cc;
        if (hs.h[j] < p.h - drop) continue;
        if (owner[j]) { if (owner[j] !== me) mine = false; continue; }
        owner[j] = me; queue.push(j);
      }
    }
    if (mine) kept.push(p);
    if (kept.length >= most) break;
  }
  return kept;
}

// ------------------------------------------------------------------------------------------------ water on the ground

/**
 * The way water runs from a place to the sea or the map's edge (plan metres). The whole ground is flooded inwards from
 * the edge and the sea, the lowest first (a priority flood): each cell learns the neighbour the water reached it
 * from, which is its lowest way out, so water runs straight downhill, fills a hollow to its lowest rim and spills
 * over it, and crosses a flat by the shortest way. The way is then followed from the place. Smoothed and thinned.
 */
export function downhill(hs: Heights, x: number, y: number, sea: number): number[] {
  const n = hs.cols, rows = hs.rows, N = n * rows;
  let c = Math.round(cellX(hs, x)), r = Math.round(cellY(hs, y));
  c = Math.max(0, Math.min(n - 1, c)); r = Math.max(0, Math.min(rows - 1, r));
  const start = r * n + c;
  if (hs.h[start] < sea) return [];
  const next = new Int32Array(N).fill(-1), seen = new Uint8Array(N);
  // A binary heap of cells by water level, the first come first where levels are equal (across a flat the way is short).
  let size = 0, seq = 0;
  let heapI = new Int32Array(4096), heapK = new Float64Array(4096), heapS = new Float64Array(4096);
  const less = (a: number, b: number) => heapK[a] < heapK[b] || (heapK[a] === heapK[b] && heapS[a] < heapS[b]);
  const swap = (a: number, b: number) => { const i = heapI[a], k = heapK[a], q = heapS[a]; heapI[a] = heapI[b]; heapK[a] = heapK[b]; heapS[a] = heapS[b]; heapI[b] = i; heapK[b] = k; heapS[b] = q; };
  const push = (i: number, k: number) => {
    if (size === heapI.length) { const L = heapI.length * 2, a = new Int32Array(L), b = new Float64Array(L), q = new Float64Array(L); a.set(heapI); b.set(heapK); q.set(heapS); heapI = a; heapK = b; heapS = q; }
    let j = size++; heapI[j] = i; heapK[j] = k; heapS[j] = seq++;
    while (j > 0) { const p = (j - 1) >> 1; if (!less(j, p)) break; swap(j, p); j = p; }
  };
  const pop = () => {
    const top = heapI[0], k = heapK[0];
    size--;
    if (size > 0) { heapI[0] = heapI[size]; heapK[0] = heapK[size]; heapS[0] = heapS[size]; let j = 0; for (;;) { const a = 2 * j + 1, b = a + 1; let m = j; if (a < size && less(a, m)) m = a; if (b < size && less(b, m)) m = b; if (m === j) break; swap(j, m); j = m; } }
    return [top, k] as const;
  };
  // The outlets: the sea and the map's edge.
  for (let i = 0; i < N; i++) {
    const ci = i % n, ri = (i - ci) / n;
    if (hs.h[i] < sea || ci === 0 || ri === 0 || ci === n - 1 || ri === rows - 1) { seen[i] = 1; push(i, hs.h[i]); }
  }
  while (size > 0 && !seen[start]) {
    const [i, level] = pop();
    const ci = i % n, ri = (i - ci) / n;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const cc = ci + dc, rr = ri + dr;
      if (cc < 0 || rr < 0 || cc >= n || rr >= rows) continue;
      const j = rr * n + cc;
      if (seen[j]) continue;
      seen[j] = 1; next[j] = i;
      push(j, Math.max(level, hs.h[j]));
    }
  }
  const path: number[] = [];
  for (let i = start, k = 0; i >= 0 && k < N; i = next[i], k++) {
    const ci = i % n;
    path.push(planX(hs, ci), planY(hs, (i - ci) / n));
    if (i !== start && hs.h[i] < sea) break;
  }
  if (path.length < 4) return [];
  return simplify(smoothLine(path, 4), hs.cell * 0.5);
}

/** A line smoothed by averaging each point with its neighbours (`passes` times; ends kept). */
export function smoothLine(p: number[], passes: number): number[] {
  let a = p;
  for (let k = 0; k < passes; k++) {
    const b = a.slice();
    for (let i = 2; i < a.length - 2; i += 2) { b[i] = (a[i - 2] + 2 * a[i] + a[i + 2]) / 4; b[i + 1] = (a[i - 1] + 2 * a[i + 1] + a[i + 3]) / 4; }
    a = b;
  }
  return a;
}
/** Douglas-Peucker simplification of a polyline (plan metres). */
export function simplify(p: number[], tol: number): number[] {
  const n = p.length / 2;
  if (n < 3) return p;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = p[a * 2], ay = p[a * 2 + 1], bx = p[b * 2], by = p[b * 2 + 1], L = Math.hypot(bx - ax, by - ay) || 1e-9;
    let far = -1, fd = tol;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (ay - p[i * 2 + 1]) - (ax - p[i * 2]) * (by - ay)) / L; if (d > fd) { fd = d; far = i; } }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2], p[i * 2 + 1]);
  return out;
}

/**
 * How high water can stand at a place before it runs away to the map's edge or the sea (its hollow's lowest rim on
 * the way there), at most `most` metres above the ground there: a priority flood from the hollow's bottom. Smaller
 * hollows within reach fill with it, as a real lake's would.
 */
export function spillLevel(hs: Heights, x: number, y: number, most: number, sea = -Infinity): number {
  const n = hs.cols, rows = hs.rows;
  const c0 = Math.max(0, Math.min(n - 1, Math.round(cellX(hs, x)))), r0 = Math.max(0, Math.min(rows - 1, Math.round(cellY(hs, y))));
  const top = heightAt(hs, x, y) + most;
  // The water first runs down to the hollow's bottom, and rises from there.
  let start = r0 * n + c0;
  for (let k = 0; k < n * rows; k++) {
    const ci = start % n, ri = (start - ci) / n;
    let best = start;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const cc = ci + dc, rr = ri + dr; if (cc >= 0 && rr >= 0 && cc < n && rr < rows && hs.h[rr * n + cc] < hs.h[best]) best = rr * n + cc; }
    if (best === start) break;
    start = best;
  }
  const h0 = hs.h[start];
  const seen = new Uint8Array(n * rows);
  // A heap of (level, cell): levels never fall as the water spreads, so when it first reaches the edge or the sea it
  // stands at the lowest rim on the way.
  const lev: number[] = [], cell: number[] = [];
  const push = (l: number, i: number) => { let j = lev.length; lev.push(l); cell.push(i); while (j > 0) { const p = (j - 1) >> 1; if (lev[p] <= lev[j]) break; [lev[p], lev[j]] = [lev[j], lev[p]]; [cell[p], cell[j]] = [cell[j], cell[p]]; j = p; } };
  const pop = () => { const l = lev[0], i = cell[0], ll = lev.pop()!, ii = cell.pop()!; if (lev.length) { lev[0] = ll; cell[0] = ii; let j = 0; for (;;) { const a = 2 * j + 1, b = a + 1; let m = j; if (a < lev.length && lev[a] < lev[m]) m = a; if (b < lev.length && lev[b] < lev[m]) m = b; if (m === j) break; [lev[m], lev[j]] = [lev[j], lev[m]]; [cell[m], cell[j]] = [cell[j], cell[m]]; j = m; } } return [l, i] as const; };
  seen[start] = 1; push(h0, start);
  while (lev.length) {
    const [l, i] = pop();
    if (l >= top) return top;
    if (hs.h[i] < sea) return l;
    const ci = i % n, ri = (i - ci) / n;
    if (ci === 0 || ri === 0 || ci === n - 1 || ri === rows - 1) return l;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const j = (ri + dr) * n + ci + dc;
      if (seen[j]) continue;
      seen[j] = 1; push(Math.max(l, hs.h[j]), j);
    }
  }
  return top;
}

/**
 * A lake filled from a place to a level: the cells joined to it that lie below the level, outlined (plan metres,
 * the outer ring of the largest piece). Null when the water would run off the map or would cover most of it.
 */
export function lakeOutline(hs: Heights, x: number, y: number, level: number): number[] | null {
  const n = hs.cols, c = Math.round(cellX(hs, x)), r = Math.round(cellY(hs, y));
  if (c < 0 || r < 0 || c >= n || r >= hs.rows || hs.h[r * n + c] >= level) return null;
  const wet = new Uint8Array(n * hs.rows), queue = [r * n + c];
  wet[r * n + c] = 1;
  let count = 0;
  while (queue.length) {
    const i = queue.pop()!;
    count++;
    const cc = i % n, rr = Math.floor(i / n);
    if (cc === 0 || rr === 0 || cc === n - 1 || rr === hs.rows - 1) return null;
    if (count > n * hs.rows * 0.4) return null;
    for (const j of [i - 1, i + 1, i - n, i + n]) if (!wet[j] && hs.h[j] < level) { wet[j] = 1; queue.push(j); }
  }
  // The outline: marching squares on the wet mask, the longest closed line.
  const segs: number[] = [];
  const px = (c2: number) => hs.x0 + (c2 + 0.5) * hs.cell, py = (r2: number) => hs.y0 - (r2 + 0.5) * hs.cell;
  const at = (c2: number, r2: number) => (c2 >= 0 && r2 >= 0 && c2 < n && r2 < hs.rows ? wet[r2 * n + c2] : 0);
  for (let r2 = -1; r2 < hs.rows; r2++) for (let c2 = -1; c2 < n; c2++) {
    const a = at(c2, r2), b = at(c2 + 1, r2), d = at(c2 + 1, r2 + 1), e = at(c2, r2 + 1);
    const k = (a ? 8 : 0) | (b ? 4 : 0) | (d ? 2 : 0) | (e ? 1 : 0);
    if (k === 0 || k === 15) continue;
    const top: [number, number] = [px(c2 + 0.5), py(r2)], right: [number, number] = [px(c2 + 1), py(r2 + 0.5)], bottom: [number, number] = [px(c2 + 0.5), py(r2 + 1)], left: [number, number] = [px(c2), py(r2 + 0.5)];
    const add = (p: [number, number], q: [number, number]) => segs.push(p[0], p[1], q[0], q[1]);
    switch (k) {
      case 1: case 14: add(left, bottom); break;
      case 2: case 13: add(bottom, right); break;
      case 3: case 12: add(left, right); break;
      case 4: case 11: add(top, right); break;
      case 6: case 9: add(top, bottom); break;
      case 7: case 8: add(left, top); break;
      case 5: add(left, top); add(bottom, right); break;
      case 10: add(top, right); add(left, bottom); break;
    }
  }
  const lines = joinSegments(segs).sort((p, q) => q.length - p.length);
  if (!lines.length) return null;
  const ring = smoothLine(lines[0], 2);
  // (Closed: the last point repeats the first; kept once.)
  if (ring.length > 4 && Math.hypot(ring[0] - ring[ring.length - 2], ring[1] - ring[ring.length - 1]) < hs.cell) ring.length -= 2;
  return simplify(ring, hs.cell * 0.3);
}

/** Lower the ground along a line (a river's valley): `depth` metres at the line, falling to nothing `halfWidth` away. */
export function carveAlong(world: World, spaceId: string, line: number[], depth: number, halfWidth: number) {
  const hs = heightsOf(world, spaceId);
  if (!hs || !(depth > 0)) return null;
  const h = new Float32Array(hs.h), n = hs.cols, rc = halfWidth / hs.cell;
  let bx0 = n, bx1 = 0, by0 = hs.rows, by1 = 0;
  // The valley floor falls steadily from source to mouth, so the river never has to climb.
  let along = 0;
  const lens = [0];
  for (let i = 2; i < line.length; i += 2) { along += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]); lens.push(along); }
  const floors: number[] = [];
  let last = Infinity;
  for (let i = 0; i < line.length; i += 2) { const z = Math.min(last, heightAt(hs, line[i], line[i + 1]) - depth); floors.push(z); last = z; }
  for (let i = 0; i + 2 < line.length; i += 2) {
    const ax = cellX(hs, line[i]), ay = cellY(hs, line[i + 1]), bx = cellX(hs, line[i + 2]), by = cellY(hs, line[i + 3]);
    const za = floors[i / 2], zb = floors[i / 2 + 1];
    for (let r = Math.max(0, Math.floor(Math.min(ay, by) - rc)); r <= Math.min(hs.rows - 1, Math.ceil(Math.max(ay, by) + rc)); r++) {
      for (let c = Math.max(0, Math.floor(Math.min(ax, bx) - rc)); c <= Math.min(n - 1, Math.ceil(Math.max(ax, bx) + rc)); c++) {
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
        const t = Math.max(0, Math.min(1, ((c - ax) * dx + (r - ay) * dy) / L2));
        const d = Math.hypot(c - (ax + t * dx), r - (ay + t * dy)) / rc;
        if (d >= 1) continue;
        const floor = za + (zb - za) * t, i2 = r * n + c, f = fall(d);
        const want = floor + (h[i2] - floor) * (1 - f);
        if (want < h[i2]) h[i2] = want;
        if (c < bx0) bx0 = c; if (c > bx1) bx1 = c; if (r < by0) by0 = r; if (r > by1) by1 = r;
      }
    }
  }
  if (bx0 > bx1) return null;
  return { h, box: [bx0, by0, bx1, by1] as [number, number, number, number], hs };
}
