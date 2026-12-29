// (D8066) The ground of a map that has grown past what its cells can hold. A map of 6 km has cells of 5 or 10 metres;
// grown to 60 km it cannot keep them everywhere, so its cells become larger (2, 4, 8… times) while the ground made so
// far keeps its own as a finer layer over them: what a finer cell's height has more than the smooth surface through the
// larger ones. The surface drawn from near is then the one drawn before, and a height read at a place (`keptHeightAt`)
// the one read before: a house stays on its hilltop. The layers are those of the worked ground (D8017), read alike.
import type { Tx } from '../world-model/world.ts';
import { easesOf, easeSpace, fineSpace, heightsIn, keepTile, tileOf, workedF, yearSpaces, type Heights } from './flat-ground.ts';
import { coarseField, surfaceField } from './flat-surface.ts';
import { FLAT_TILE, groundCells, groundGrid, type CellRect, type FlatGround, type FlatSettings } from './flat.ts';

const Z = Math.sqrt(3) - 2, MARGIN = 12;
/** A line of samples turned in place into the points a smooth surface (flat-surface.ts) must be given to pass through them. */
function through(a: Float64Array, o: number, n: number, d: number): void {
  let v = (6 * a[o]) / (1 - Z);
  a[o] = v;
  for (let i = 1, q = o + d; i < n; i++, q += d) a[q] = v = 6 * a[q] + Z * v;
  let q = o + (n - 1) * d;
  a[q] = v = (-Z / (1 - Z)) * v;
  for (let i = n - 2; i >= 0; i--) { q -= d; a[q] = v = Z * (v - a[q]); }
}
let room: { v: Float32Array; a: Float64Array } | null = null;
/**
 * What the cells of a finer layer (`f` times finer than the map's) would hold if they said nothing of their own: the
 * surface of all that is less fine, in the points that surface is built from. A layer keeps its heights less these.
 * The block of cells from (`c0`, `r0`), counted on the ground's lattice.
 */
export function plainCells(hs: Heights, f: number, c0: number, r0: number, cols: number, rows: number): Float32Array {
  const w = cols + 2 * MARGIN, h = rows + 2 * MARGIN, fc = hs.cell / f, ox = hs.x0 - (hs.c0 ?? 0) * hs.cell, oy = hs.y0 + (hs.r0 ?? 0) * hs.cell;
  if (!room || room.v.length < w * h) room = { v: new Float32Array(w * h), a: new Float64Array(w * h) };
  const { v, a } = room;
  surfaceField(hs, ox + (c0 - MARGIN + 0.5) * fc, oy - (r0 - MARGIN + 0.5) * fc, fc, w, h, { v, sx: null, sy: null }, f);
  for (let i = 0; i < w * h; i++) a[i] = v[i];
  for (let r = 0; r < h; r++) through(a, r * w, w, 1);
  for (let c = MARGIN; c < w - MARGIN; c++) through(a, c, h, w);
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out[r * cols + c] = a[(r + MARGIN) * w + c + MARGIN];
  return out;
}

interface Blocks { n: number; at: Map<number, Float32Array | null> }
const blocks = new WeakMap<Heights, Blocks>();
const one = { v: new Float32Array(1), sx: null, sy: null };
/** The height at a place of a ground with finer cells kept (`hs.kept`): between the finest cells' heights, as before the map grew; away from them the surface's own. */
export function keptHeightAt(hs: Heights, x: number, y: number): number {
  const T = FLAT_TILE, kept = hs.kept!, f = kept[kept.length - 1].f, fc = hs.cell / f, n = hs.live?.n ?? 0;
  let b = blocks.get(hs);
  if (!b || b.n !== n || b.at.size > 1500) blocks.set(hs, (b = { n, at: new Map() }));
  const C0 = (hs.c0 ?? 0) * f, R0 = (hs.r0 ?? 0) * f;
  const fx = Math.max(0, Math.min(hs.cols * f - 1, (x - hs.x0) / fc - 0.5)), fy = Math.max(0, Math.min(hs.rows * f - 1, (hs.y0 - y) / fc - 0.5));
  const c = Math.min(hs.cols * f - 2, Math.floor(fx)), r = Math.min(hs.rows * f - 2, Math.floor(fy)), u = fx - c, v = fy - r;
  const i = Math.floor((c + C0) / T), j = Math.floor((r + R0) / T), key = (i + 1048576) * 2097152 + j + 1048576;
  let h = b.at.get(key);
  if (h === undefined) b.at.set(key, (h = blockOf(hs, i, j)));
  if (!h) { coarseField(hs, x, y, 1, 1, 1, one); return one.v[0]; }
  const q = (r + R0 - j * T) * (T + 1) + c + C0 - i * T;
  return (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + T + 1] * (1 - u) + h[q + T + 2] * u) * v;
}
/** The finest kept cells' heights over one tile and the row and column beyond it; null: none is kept there or beside it. */
function blockOf(hs: Heights, i: number, j: number): Float32Array | null {
  const T = FLAT_TILE, l = hs.kept![hs.kept!.length - 1], tile = (a: number, b: number) => l.tiles.get(`${a}:${b}`);
  let any = false;
  for (let b = j - 1; b <= j + 1 && !any; b++) for (let a = i - 1; a <= i + 1; a++) if (tile(a, b)) { any = true; break; }
  if (!any) return null;
  const h = plainCells(hs, l.f, i * T, j * T, T + 1, T + 1), W = T + 1;
  for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) {
    const d = tile(a, b);
    if (!d) continue;
    const ox = (a - i) * T, oy = (b - j) * T;
    for (let r = oy; r < Math.min(W, oy + T); r++) for (let c = ox; c < Math.min(W, ox + T); c++) h[r * W + c] += d[(r - oy) * T + c - ox];
  }
  return h;
}
/**
 * A piece of the ground at the finest cells it is kept at, as heights of its own: for what works on cells (a town built,
 * a model of a part), so that it finds the ground it found before the map grew. The ground itself where nothing finer
 * is kept; no more than `most` cells.
 */
export function fineWindow(hs: Heights, box: readonly [number, number, number, number], most = 4_000_000): Heights {
  if (!hs.kept) return hs;
  const T = FLAT_TILE, inside = (f: number) => { const c = hs.cell / f; return { f, c0: Math.max(0, Math.floor((box[0] - hs.x0) / c) - 1), r0: Math.max(0, Math.floor((hs.y0 - box[3]) / c) - 1), c1: Math.min(hs.cols * f - 1, Math.ceil((box[2] - hs.x0) / c) + 1), r1: Math.min(hs.rows * f - 1, Math.ceil((hs.y0 - box[1]) / c) + 1) }; };
  for (const l of [...hs.kept].reverse()) {
    const w = inside(l.f), cols = w.c1 - w.c0 + 1, rows = w.r1 - w.r0 + 1, C = (hs.c0 ?? 0) * l.f, R = (hs.r0 ?? 0) * l.f;
    if (cols < 2 || rows < 2) return hs;
    if (cols * rows > most) continue;
    let any = false;
    for (let j = Math.floor((w.r0 + R) / T); j <= Math.floor((w.r1 + R) / T) && !any; j++) for (let i = Math.floor((w.c0 + C) / T); i <= Math.floor((w.c1 + C) / T); i++) if (l.tiles.has(`${i}:${j}`)) { any = true; break; }
    if (!any) return hs;
    const cell = hs.cell / l.f, x0 = hs.x0 + w.c0 * cell, y0 = hs.y0 - w.r0 * cell, h = new Float32Array(cols * rows);
    let min = Infinity, max = -Infinity;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = keptHeightAt(hs, x0 + (c + 0.5) * cell, y0 - (r + 0.5) * cell); h[r * cols + c] = v; if (v < min) min = v; if (v > max) max = v; }
    return { cols, rows, cell, x0, y0, h, min, max, year: hs.year, key: `${hs.key}|${l.f}:${w.c0},${w.r0},${cols}x${rows}` };
  }
  return hs;
}

/**
 * (D8080) Differences on cells `f` times finer than cells of `cell` metres (a block of whole larger cells, its first the
 * finer lattice's (`c0`, `r0`)), shared out as the ground's own finer cells are: the larger cells take the means, the
 * finer ones what the smooth surface through those leaves over. As tiles of both, by "i:j".
 */
export function sharedOut(cell: number, f: number, c0: number, r0: number, cols: number, rows: number, d: Float32Array): { larger: Map<string, Float32Array>; finer: Map<string, Float32Array> } {
  const T = FLAT_TILE, PAD = 4, C = cols / f, R = rows / f, w = C + 2 * PAD, ca = c0 / f - PAD, ra = r0 / f - PAD, mean = new Float32Array(w * (R + 2 * PAD));
  for (let r = 0; r < rows; r++) for (let c = 0, o = (Math.floor(r / f) + PAD) * w + PAD; c < cols; c++) mean[o + Math.floor(c / f)] += d[r * cols + c] / (f * f);
  const as: Heights = { cols: w, rows: R + 2 * PAD, cell, x0: ca * cell, y0: -ra * cell, c0: ca, r0: ra, h: mean, key: '', min: 0, max: 0, year: null };
  const larger = tilesOf(ca, ra, w, R + 2 * PAD, mean), finer = new Map<string, Float32Array>(), a0 = ca * f, b0 = ra * f, a1 = a0 + w * f - 1, b1 = b0 + (R + 2 * PAD) * f - 1;
  for (let j = Math.floor(b0 / T); j <= Math.floor(b1 / T); j++) for (let i = Math.floor(a0 / T); i <= Math.floor(a1 / T); i++) {
    const out = plainCells(as, f, i * T, j * T, T, T);
    let any = false;
    for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) {
      const x = i * T + c - c0, y = j * T + r - r0, v = (x >= 0 && y >= 0 && x < cols && y < rows ? d[y * cols + x] : 0) - out[r * T + c];
      // (Under a millimetre: nothing to keep.)
      out[r * T + c] = v > -1e-3 && v < 1e-3 ? 0 : v;
      if (out[r * T + c] !== 0) any = true;
    }
    if (any) finer.set(`${i}:${j}`, out);
  }
  return { larger, finer };
}
/** A block of cells as tiles of its lattice; none where all is nought. */
export function tilesOf(c0: number, r0: number, cols: number, rows: number, d: Float32Array): Map<string, Float32Array> {
  const T = FLAT_TILE, out = new Map<string, Float32Array>();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = d[r * cols + c];
    if (v === 0) continue;
    const x = c0 + c, y = r0 + r, i = Math.floor(x / T), j = Math.floor(y / T), k = `${i}:${j}`;
    let t = out.get(k);
    if (!t) out.set(k, (t = new Float32Array(T * T)));
    t[(y - j * T) * T + x - i * T] = v;
  }
  return out;
}
/** (D8080) What the cities add to the ground of a map whose cells become `k` times larger: the same ground on its new cells. */
function growEases(tx: Tx, spaceId: string, cell: number, k: number): void {
  const T = FLAT_TILE, gone = easesOf(tx.world, spaceId).map((l) => ({ ...l, tiles: new Map(l.tiles) }));
  for (const l of gone) for (const key of l.tiles.keys()) tx.remove('flat_tile', `${easeSpace(spaceId, l.town, l.f)}:${key}`);
  const keep = (town: string, f: number, tiles: Map<string, Float32Array>) => { for (const [key, d] of tiles) { const [i, j] = key.split(':').map(Number); keepTile(tx, easeSpace(spaceId, town, f), i, j, d); } };
  for (const l of gone) {
    if (l.f > 1) { keep(l.town, l.f * k, l.tiles); continue; }
    const at = [...l.tiles.keys()].map((key) => key.split(':').map(Number)), c0 = Math.floor((Math.min(...at.map((p) => p[0])) * T) / k) * k, r0 = Math.floor((Math.min(...at.map((p) => p[1])) * T) / k) * k;
    const cols = Math.ceil(((Math.max(...at.map((p) => p[0])) + 1) * T - c0) / k) * k, rows = Math.ceil(((Math.max(...at.map((p) => p[1])) + 1) * T - r0) / k) * k, d = new Float32Array(cols * rows);
    for (const [key, t] of l.tiles) { const [i, j] = key.split(':').map(Number); for (let r = 0; r < T; r++) d.set(t.subarray(r * T, r * T + T), (j * T + r - r0) * cols + i * T - c0); }
    const s = sharedOut(cell * k, k, c0, r0, cols, rows, d);
    keep(l.town, 1, s.larger); keep(l.town, k, s.finer);
  }
}

// ------------------------------------------------------------------------------------------------ growing

/** What new land is made as: the heights of cells `cell` metres wide, row by row, from the corner (`x0`, `y0`) of the north-west one, plan metres. */
export type Maker = (x0: number, y0: number, cell: number, cols: number, rows: number) => Float32Array;
/** The parts of a map's ground that have been made, as cells of its lattice, and the corner they are counted from. */
export function madeOf(f: FlatSettings): { origin: [number, number]; known: CellRect[] } {
  const g = f.ground!, first = groundGrid(f, g);
  return g.origin ? { origin: g.origin, known: g.known ?? [] } : { origin: [first.x0, first.y0], known: [[0, 0, first.cols - 1, first.rows - 1]] };
}
const meets = (a: CellRect, b: CellRect) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
const holds = (a: CellRect, b: CellRect) => a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3];

/**
 * The ground of a map whose cells become `k` times larger as its frame becomes `now`'s (within a step): the larger
 * cells' heights are written; `finish`, called once the map's settings hold the ground given back, writes the finer
 * layers that keep what was made as it was. Round it the new land is made as finely for a stretch, and evens out
 * into the larger cells, so that no line shows where the fineness changes. Ground of years (D426) keeps its changes on
 * the larger cells.
 */
export function growCells(tx: Tx, spaceId: string, was: FlatSettings, now: Pick<FlatSettings, 'width' | 'height' | 'at'>, k: number, make: Maker | null): { ground: FlatGround; finish: () => void } {
  const T = FLAT_TILE, g = was.ground!, { origin, known } = madeOf(was), [ox, oy] = origin, world = tx.world;
  // Each finer layer at most eight times finer than the one before.
  const steps: number[] = [];
  for (let left = k, f = 1; left > 1;) { const by = Math.min(8, left); f *= by; left /= by; steps.push(f); }
  // What is made finely: all that was made, and a stretch round it as far as the frame goes (beyond it nothing is made).
  const band = Math.max(100, 4 * k), whole = ([a, b, c, d]: CellRect): CellRect => [Math.floor(a / k) * k, Math.floor(b / k) * k, Math.ceil((c + 1) / k) * k - 1, Math.ceil((d + 1) / k) * k - 1], F = groundCells(now, { cell: g.cell, origin }), parts: CellRect[] = [];
  for (const [a, b, c, d] of known) {
    parts.push(whole([a, b, c, d]));
    const round: CellRect = [Math.max(F[0], a - band), Math.max(F[1], b - band), Math.min(F[2], c + band), Math.min(F[3], d + band)];
    if (round[0] <= round[2] && round[1] <= round[3]) parts.push(whole(round));
  }
  const inParts = (c: number, r: number) => { for (const p of parts) if (c >= p[0] && c <= p[2] && r >= p[1] && r <= p[3]) return true; return false; };
  const isKnown = (c: number, r: number) => { for (const p of known) if (c >= p[0] && c <= p[2] && r >= p[1] && r <= p[3]) return true; return false; };
  const away = (c: number, r: number) => { let d = Infinity; for (const p of known) d = Math.min(d, Math.hypot(Math.max(0, p[0] - c, c - p[2]), Math.max(0, p[1] - r, r - p[3]))); return d; };
  // The ground as it is, read before any of it is written anew.
  const about = (rects: CellRect[], by: number): CellRect => [Math.min(...rects.map((q) => q[0])) - by, Math.min(...rects.map((q) => q[1])) - by, Math.max(...rects.map((q) => q[2])) + by, Math.max(...rects.map((q) => q[3])) + by];
  const before = g.finer?.length ? heightsIn(world, spaceId, about(known, T)) : null;
  const own = new Map<string, Float32Array>(), old = world.all('flat_tile').filter((t) => t.space_id === spaceId);
  for (const t of old) own.set(`${t.i}:${t.j}`, tileOf(world, spaceId, t.i, t.j)!);
  const fine = new Map<string, Float32Array>();
  const fineTile = (i: number, j: number): Float32Array => {
    const key = `${i}:${j}`, had = fine.get(key);
    if (had) return had;
    const box: CellRect = [i * T, j * T, i * T + T - 1, j * T + T - 1], d = own.get(key)?.slice() ?? new Float32Array(T * T).fill(g.base);
    if (!known.some((p) => holds(p, box))) {
      const fresh = make?.(ox + i * T * g.cell, oy - j * T * g.cell, g.cell, T, T) ?? null;
      for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) if (!isKnown(box[0] + c, box[1] + r)) d[r * T + c] = fresh ? fresh[r * T + c] : g.base;
    }
    fine.set(key, d);
    return d;
  };
  // The heights of cells `q` times larger, a tile of them: the mean of the finer ones; NaN where none are made.
  const tileAt = (q: number, i: number, j: number): Float32Array => {
    const out = new Float32Array(T * T), sum = new Float64Array(T * T), n = new Int32Array(T * T), box: CellRect = [i * T * q, j * T * q, (i + 1) * T * q - 1, (j + 1) * T * q - 1];
    if (parts.some((p) => meets(p, box))) for (let b = Math.floor(box[1] / T); b <= Math.floor(box[3] / T); b++) for (let a = Math.floor(box[0] / T); a <= Math.floor(box[2] / T); a++) {
      const cells: CellRect = [Math.max(box[0], a * T), Math.max(box[1], b * T), Math.min(box[2], a * T + T - 1), Math.min(box[3], b * T + T - 1)], near = parts.filter((p) => meets(p, cells));
      if (!near.length) continue;
      const d = fineTile(a, b), whole = near.some((p) => holds(p, cells));
      for (let r = cells[1]; r <= cells[3]; r++) for (let c = cells[0]; c <= cells[2]; c++) {
        if (!whole && !inParts(c, r)) continue;
        const o = (Math.floor(r / q) - j * T) * T + Math.floor(c / q) - i * T;
        sum[o] += d[(r - b * T) * T + c - a * T]; n[o]++;
      }
    }
    for (let o = 0; o < T * T; o++) out[o] = n[o] ? sum[o] / n[o] : NaN;
    return out;
  };
  // What was kept finer before is as much finer again against the larger cells.
  const years = yearSpaces(world, spaceId), dated = years.map((y) => ({ ...y, rows: world.all('flat_tile').filter((t) => t.space_id === y.space) }));
  for (const f of [...(g.finer ?? []), workedF(g)]) for (const t of world.all('flat_tile').filter((x) => x.space_id === fineSpace(spaceId, f))) { const d = tileOf(world, t.space_id, t.i, t.j)!; tx.remove('flat_tile', t.id); keepTile(tx, fineSpace(spaceId, f * k), t.i, t.j, d); }
  // The larger cells: those of what is made finely, and the frame's others as new land.
  const cell = g.cell * k, larger = parts.map((p) => p.map((v, q) => (q < 2 ? v / k : (v + 1) / k - 1)) as CellRect), frame = groundCells(now, { cell, origin, known: larger }), done = new Set<string>();
  for (const p of [frame, ...larger]) for (let j = Math.floor(p[1] / T); j <= Math.floor(p[3] / T); j++) for (let i = Math.floor(p[0] / T); i <= Math.floor(p[2] / T); i++) {
    if (done.has(`${i}:${j}`)) continue;
    done.add(`${i}:${j}`);
    const d = tileAt(k, i, j);
    if (d.some((v) => v !== v)) {
      const here = meets(frame, [i * T, j * T, i * T + T - 1, j * T + T - 1]), fresh = here ? make?.(ox + i * T * cell, oy - j * T * cell, cell, T, T) ?? null : null;
      for (let o = 0; o < T * T; o++) if (d[o] !== d[o]) d[o] = fresh ? fresh[o] : g.base;
    }
    // (Even ground at the base height is not kept, as ever.)
    if (d.some((v) => v !== g.base) || dated.length) keepTile(tx, spaceId, i, j, d); else done.delete(`${i}:${j}`);
  }
  for (const t of old) if (!done.has(`${t.i}:${t.j}`)) tx.remove('flat_tile', t.id);
  // The ground of years: each year's change, as the larger cells can hold it.
  if (dated.length) {
    const byYear = dated.map((y) => new Map(y.rows.map((t) => [`${t.i}:${t.j}`, tileOf(world, y.space, t.i, t.j)!])));
    for (const y of dated) for (const t of y.rows) tx.remove('flat_tile', t.id);
    dated.forEach((y, n) => {
      for (const key of new Set(y.rows.map((t) => `${Math.floor(t.i / k)}:${Math.floor(t.j / k)}`))) {
        const [i, j] = key.split(':').map(Number), sum = new Float64Array(T * T);
        for (let b = j * k; b < (j + 1) * k; b++) for (let a = i * k; a < (i + 1) * k; a++) {
          let d: Float32Array | undefined;
          for (let m = 0; m <= n; m++) d = byYear[m].get(`${a}:${b}`) ?? d;
          if (!d) continue;
          const o = own.get(`${a}:${b}`);
          for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) if (isKnown(a * T + c, b * T + r)) sum[(Math.floor((b * T + r) / k) - j * T) * T + Math.floor((a * T + c) / k) - i * T] += d[r * T + c] - (o ? o[r * T + c] : g.base);
        }
        const d = tileOf(world, spaceId, i, j) ?? new Float32Array(T * T).fill(g.base);
        for (let o = 0; o < T * T; o++) d[o] += sum[o] / (k * k);
        keepTile(tx, y.space, i, j, d);
      }
    });
  }
  growEases(tx, spaceId, g.cell, k);
  const finer = [...steps, ...(g.finer ?? []).map((f) => f * k)];
  return {
    ground: { ...g, cell, origin, known: [frame, ...larger], finer },
    finish: () => {
      // (The heights under all of it, also where it lies outside the frame: what the frame alone holds ends at its edge.)
      const under = () => heightsIn(world, spaceId, about(larger, T));
      for (const f of steps) {
        const q = k / f, hs = under(), seen = new Set<string>();
        for (const p of parts) for (let j = Math.floor(p[1] / q / T); j <= Math.floor(p[3] / q / T); j++) for (let i = Math.floor(p[0] / q / T); i <= Math.floor(p[2] / q / T); i++) {
          if (seen.has(`${i}:${j}`)) continue;
          seen.add(`${i}:${j}`);
          const d = tileAt(q, i, j), plain = plainCells(hs, f, i * T, j * T, T, T);
          let any = false;
          for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) {
            const o = r * T + c;
            if (d[o] !== d[o]) { d[o] = 0; continue; }
            const x = Math.max(0, Math.min(1, (away((i * T + c + 0.5) * q - 0.5, (j * T + r + 0.5) * q - 0.5) - 0.3 * band) / (0.6 * band)));
            d[o] = (d[o] - plain[o]) * (1 - x * x * (3 - 2 * x));
            if (Math.abs(d[o]) >= 0.0005) any = true;
          }
          if (any) keepTile(tx, fineSpace(spaceId, f), i, j, d);
        }
      }
      // The layers kept before say what they have more than the surface under them, and that is now another by a hair: the
      // same heights again. Where nothing was made they say nothing.
      for (const l of before?.kept ?? []) {
        const hs = under();
        for (const [key, had] of l.tiles) {
          const [i, j] = key.split(':').map(Number), a = plainCells(before!, l.f, i * T, j * T, T, T), b = plainCells(hs, l.f * k, i * T, j * T, T, T);
          keepTile(tx, fineSpace(spaceId, l.f * k), i, j, had.map((v, o) => (isKnown(Math.floor((i * T + (o % T)) / l.f), Math.floor((j * T + Math.floor(o / T)) / l.f)) ? v + a[o] - b[o] : 0)));
        }
      }
    },
  };
}
