// A number painted over the map (D405): "how dense", in broad strokes. A coarse grid over the whole map, each
// cell 0 to 100 per cent (100 where nothing is painted); Fill reads it: where 40 is painted, 40 lots in a hundred
// of those the recipe would build are built. It is the map's own (one row beside the ground's tiles), not a thing.
import { World, Tx } from '../world-model/world.ts';
import type { RowDiff } from '../world-model/schema.ts';
import { flatOf, frameOf, type FlatSettings } from './flat.ts';

/** The painted number of a flat map: `cols` × `rows` cells of `cell` metres, row 0 along the top (north) edge. */
export interface Paint {
  cols: number; rows: number; cell: number;
  /** West and north edges of the grid, plan metres. */
  x0: number; y0: number;
  /** Per cent, 0 to 100. */
  v: Uint8Array;
  /** Whether anything is painted (any cell below 100). */
  any: boolean;
  key: string;
}
/** So many cells along the map's longer side: broad strokes. */
export const PAINT_CELLS = 96;
const rowId = (spaceId: string) => `${spaceId}#dense`;

function toB64(u: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(u).toString('base64');
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(s: string): Uint8Array {
  if (typeof Buffer !== 'undefined') { const b = Buffer.from(s, 'base64'), u = new Uint8Array(b.length); u.set(b); return u; }
  const bin = atob(s), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function run<T>(world: World, label: string, fn: (tx: Tx) => T): { label: string; diffs: RowDiff[]; result: T } {
  const tx = new Tx(world);
  try { const result = fn(tx); return { label, diffs: tx.finish(), result }; } catch (e) { tx.rollback(); throw e; }
}

/** The grid of a map's painted number: by the map's size, or as it was before the size was changed, reaching over the new frame (D8064). */
function paintGrid(f: Pick<FlatSettings, 'width' | 'height' | 'at' | 'dense'>): Pick<Paint, 'cols' | 'rows' | 'cell' | 'x0' | 'y0'> {
  if (f.dense) { const [x0, y0, cell, cols, rows] = f.dense; return { cols, rows, cell, x0, y0 }; }
  const cell = Math.max(f.width, f.height) / PAINT_CELLS, [w, , , n] = frameOf(f);
  return { cols: Math.max(1, Math.ceil(f.width / cell - 1e-9)), rows: Math.max(1, Math.ceil(f.height / cell - 1e-9)), cell, x0: w, y0: n };
}
/**
 * (D8064) The paint kept through a change of the map's size (within a step): on its own cells, where it lies, the grid
 * only made larger where the new frame reaches beyond it. Gives what the settings say of it (undefined: nothing is
 * painted). Past 512 cells a side the cells are taken together by twos: it is a broad stroke's number.
 */
export function paintKept(tx: Tx, spaceId: string, was: FlatSettings, now: Pick<FlatSettings, 'width' | 'height' | 'at'>): FlatSettings['dense'] {
  const row = tx.world.get('flat_tile', rowId(spaceId)), g = paintGrid(was);
  if (!row || row.i !== g.cols || row.j !== g.rows) return undefined;
  let v = fromB64(row.data), { cols, rows, cell, x0, y0 } = g;
  if (v.length !== cols * rows) return undefined;
  const [w, s, e, n] = frameOf(now), lay = (left: number, up: number, right: number, down: number) => {
    const C = cols + left + right, R = rows + up + down, o = new Uint8Array(C * R).fill(100);
    for (let r = 0; r < rows; r++) o.set(v.subarray(r * cols, (r + 1) * cols), (r + up) * C + left);
    v = o; cols = C; rows = R; x0 -= left * cell; y0 += up * cell;
  };
  const beyond = (d: number) => Math.max(0, Math.ceil(d / cell - 1e-6));
  while (Math.max(cols + beyond(x0 - w) + beyond(e - x0 - cols * cell), rows + beyond(n - y0) + beyond(y0 - rows * cell - s)) > 512) {
    lay(0, 0, cols % 2, rows % 2);
    const C = cols / 2, R = rows / 2, o = new Uint8Array(C * R);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) o[r * C + c] = Math.round((v[2 * r * cols + 2 * c] + v[2 * r * cols + 2 * c + 1] + v[(2 * r + 1) * cols + 2 * c] + v[(2 * r + 1) * cols + 2 * c + 1]) / 4);
    v = o; cols = C; rows = R; cell *= 2;
  }
  lay(beyond(x0 - w), beyond(n - y0), beyond(e - x0 - cols * cell), beyond(y0 - rows * cell - s));
  if (cols !== row.i || rows !== row.j || cell !== g.cell) tx.update('flat_tile', { ...row, i: cols, j: rows, data: toB64(v) });
  return [x0, y0, cell, cols, rows];
}

const cache = new WeakMap<World, Map<string, Paint>>();
/** A flat map's painted number (null: not a flat map); 100 everywhere until something is painted. */
export function paintOf(world: World, spaceId: string): Paint | null {
  const f = flatOf(world.get('map_space', spaceId));
  if (!f) return null;
  const { cols, rows, cell, x0, y0 } = paintGrid(f);
  const key = `${spaceId}|${world.tableRevision('flat_tile')}|${cols}x${rows}|${cell}|${x0},${y0}`;
  let m = cache.get(world);
  if (!m) cache.set(world, (m = new Map()));
  const kept = m.get(spaceId);
  if (kept && kept.key === key) return kept;
  const v = new Uint8Array(cols * rows).fill(100), row = world.get('flat_tile', rowId(spaceId));
  // (D8064: a map whose size was changed since keeps its paint: `dense` says where its grid lies.)
  if (row && row.i === cols && row.j === rows) { const d = fromB64(row.data); if (d.length === v.length) v.set(d); }
  const p: Paint = { cols, rows, cell, x0, y0, v, any: v.some((x) => x < 100), key };
  m.set(spaceId, p);
  return p;
}
/** The painted number at a place, 0 to 1, between the cells' middles; 1 off the map. */
export function denseAt(p: Paint | null, x: number, y: number): number {
  if (!p || !p.any) return 1;
  const cx = (x - p.x0) / p.cell - 0.5, cy = (p.y0 - y) / p.cell - 0.5;
  const c0 = Math.floor(cx), r0 = Math.floor(cy), fx = cx - c0, fy = cy - r0;
  const at = (c: number, r: number) => p.v[Math.max(0, Math.min(p.rows - 1, r)) * p.cols + Math.max(0, Math.min(p.cols - 1, c))];
  return ((at(c0, r0) * (1 - fx) + at(c0 + 1, r0) * fx) * (1 - fy) + (at(c0, r0 + 1) * (1 - fx) + at(c0 + 1, r0 + 1) * fx) * fy) / 100;
}
/** Whether the lot at a place is built: always where nothing is painted; else by lot, the same for the same place and try. */
export function builtAt(p: Paint | null, x: number, y: number, seed: number): boolean {
  const d = denseAt(p, x, y);
  if (d >= 1) return true;
  if (d <= 0) return false;
  let h = Math.imul(Math.round(x * 4) | 0, 374761393) ^ Math.imul(Math.round(y * 4) | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296 < d;
}
/** The grid after a stroke of the brush: within `radius` of the stroke the cells go to `value` (softly over the outer third). */
export function painted(p: Paint, points: ReadonlyArray<readonly [number, number]>, radius: number, value: number): Uint8Array {
  const v = p.v.slice(), R = Math.max(radius, p.cell * 0.75), to = Math.max(0, Math.min(100, Math.round(value)));
  if (!points.length) return v;
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const q of points) { bx0 = Math.min(bx0, q[0]); by0 = Math.min(by0, q[1]); bx1 = Math.max(bx1, q[0]); by1 = Math.max(by1, q[1]); }
  const c0 = Math.max(0, Math.floor((bx0 - R - p.x0) / p.cell)), c1 = Math.min(p.cols - 1, Math.floor((bx1 + R - p.x0) / p.cell));
  const r0 = Math.max(0, Math.floor((p.y0 - by1 - R) / p.cell)), r1 = Math.min(p.rows - 1, Math.floor((p.y0 - by0 + R) / p.cell));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const x = p.x0 + (c + 0.5) * p.cell, y = p.y0 - (r + 0.5) * p.cell;
    let d = Infinity;
    for (let k = 0; k < points.length; k++) {
      const a = points[k], b = points[Math.min(points.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
      d = Math.min(d, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
    }
    if (d >= R) continue;
    const s = Math.min(1, (R - d) / (R / 3)), w = s * s * (3 - 2 * s), i = r * p.cols + c;
    v[i] = Math.round(v[i] + (to - v[i]) * w);
  }
  return v;
}
/** Paint a stroke (one undo step). */
export function paintDense(world: World, spaceId: string, points: ReadonlyArray<readonly [number, number]>, radius: number, value: number) {
  const p = paintOf(world, spaceId);
  if (!p) throw new Error('That is not a flat map.');
  const v = painted(p, points, radius, value), id = rowId(spaceId);
  return run(world, `Paint how dense: ${Math.max(0, Math.min(100, Math.round(value)))} %`, (tx) => {
    const row = { id, space_id: id, i: p.cols, j: p.rows, data: toB64(v) };
    if (tx.world.get('flat_tile', id)) tx.update('flat_tile', row); else tx.insert('flat_tile', row);
  });
}
/** Take all the paint off (one undo step). */
export function clearPaint(world: World, spaceId: string) {
  const id = rowId(spaceId);
  if (!world.get('flat_tile', id)) throw new Error('Nothing is painted on this map.');
  return run(world, 'Clear the paint', (tx) => { tx.remove('flat_tile', id); });
}
