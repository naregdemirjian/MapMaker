// A flat map's ground (D381 step 2): heights on a grid of the map's own, kept in tiles of FLAT_TILE × FLAT_TILE
// cells (only the tiles changed from the even ground are saved, and a stroke saves and undoes only the tiles it
// touched). Drawn from them: contours, colours by height, hill shading, spot heights, the sea; rivers that run
// downhill, lakes that fill to a level.
import { World, Tx } from '../world-model/world.ts';
import type { FlatTileRow, RowDiff } from '../world-model/schema.ts';
import { FLAT_TILE, flatOf, groundGrid, seaNow, thingsOf, yearShown, type CellRect, type FlatGround, type FlatSettings, type GroundGrid } from './flat.ts';
import { worldSettings } from '../world-model/world-settings.ts';
import { coarseField, surfaceField } from './flat-surface.ts';
import { keptHeightAt } from './flat-grown.ts';
import type { LandMaker, MadeLand } from './flat-more-land.ts';
import { fbm, ridged } from './flat-noise.ts';
import { beginFit, endFit, FIT_BRUSHES, FIT_ONLY, fitHold, fitReach, fitTo, type CellBox, type Fit, type FitBrush } from './flat-fit.ts';
export { noise, fbm } from './flat-noise.ts';

/** The heights of a flat map: `cols` × `rows` cells of `cell` metres, row 0 along the top (north) edge. */
export interface Heights {
  cols: number; rows: number; cell: number;
  /** West and north edges of the grid, plan metres. */
  x0: number; y0: number;
  h: Float32Array;
  /** Changes whenever the heights do. */
  key: string;
  min: number; max: number;
  /** The year these heights stand in (D426; null: the map's own ground, with no year's changes). */
  year: number | null;
  /** (D8013) A brush stroke under way, shown before it is kept: `h` changes in place; `n` counts its changes, `box` holds the cells of the last. */
  live?: { n: number; box: [number, number, number, number]; /** All the cells the stroke has changed so far. */ all: [number, number, number, number] };
  /** (D8017) Finer heights where the user worked from near. */
  fine?: FineLayer;
  /** (D8064) Where the grid's first cell lies on the ground's lattice (absent: 0, 0). Its tiles are counted from the lattice's corner, which no change of the map's size moves. */
  c0?: number; r0?: number;
  /** (D8066) The finer cells the ground had before its cells became larger with the map, coarser first. */
  kept?: FineLayer[];
}
/**
 * (D8017) Finer heights where the user worked from near: what is added to the smooth surface through the map's cells
 * (`flat-surface.ts`), on cells `f` times finer, kept in tiles of FLAT_TILE × FLAT_TILE of them only where worked
 * (`tiles`, by "i:j"). `live`: a fine stroke under way, on a window of the finer cells from (`c0`, `r0`): what it has
 * added so far is `now` less `start`.
 */
export interface FineLayer { f: number; tiles: Map<string, Float32Array>; live?: { c0: number; r0: number; cols: number; rows: number; start: Float32Array; now: Float32Array } }
/** How many times finer the finer heights are than the map's cells. */
export const FINE_F = 8;

export const gridSize = (f: FlatSettings, g: FlatGround): GroundGrid => groundGrid(f, g);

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

// The ground by year (D426): land raised or dug from a year on. A tile changed in a year is kept a second time,
// whole, under that year (rows of the same table, their map named `<map>#ground@<year>`); the map shown in a year
// takes each tile as it was last kept up to that year, or the map's own. A map with no such rows reads and is
// written exactly as before.
const DATED = '#ground@';
const yearSpace = (spaceId: string, year: number) => `${spaceId}${DATED}${year}`;
interface Dated { years: number[]; by: Map<number, Map<string, FlatTileRow>> }
const datedCache = new WeakMap<World, { rev: number; by: Map<string, Dated> }>();
function datedOf(world: World, spaceId: string): Dated | null {
  const rev = world.tableRevision('flat_tile');
  let c = datedCache.get(world);
  if (!c || c.rev !== rev) {
    c = { rev, by: new Map() };
    for (const t of world.rows('flat_tile')) {
      const at = t.space_id.lastIndexOf(DATED);
      if (at < 0) continue;
      const year = Number(t.space_id.slice(at + DATED.length)), id = t.space_id.slice(0, at);
      if (!Number.isFinite(year)) continue;
      let d = c.by.get(id);
      if (!d) c.by.set(id, (d = { years: [], by: new Map() }));
      let m = d.by.get(year);
      if (!m) { d.by.set(year, (m = new Map())); d.years.push(year); }
      m.set(`${t.i}:${t.j}`, t);
    }
    for (const d of c.by.values()) d.years.sort((a, b) => a - b);
    datedCache.set(world, c);
  }
  return c.by.get(spaceId) ?? null;
}
/** The years whose changes of the ground are in force in a year (D426), as a key: what is drawn changes with it. */
export function groundIn(world: World, spaceId: string, year: number | null): string {
  const dated = datedOf(world, spaceId);
  return dated && year !== null ? dated.years.filter((y) => y <= year).join(',') : '';
}
/** Has this map any ground of its own making (heights changed from the even ground, in any year)? */
export function hasGroundTiles(world: World, spaceId: string): boolean {
  return !!datedOf(world, spaceId) || world.rows('flat_tile').some((t) => t.space_id === spaceId);
}
function lay(h: Float32Array, g: GroundGrid, t: FlatTileRow): void {
  // (The tile's first cell in the grid, and the part of it that lies in the grid.)
  const T = FLAT_TILE, x = t.i * T - g.c0, y = t.j * T - g.r0, ca = Math.max(0, -x), cb = Math.min(T, g.cols - x), ra = Math.max(0, -y), rb = Math.min(T, g.rows - y);
  if (ca >= cb || ra >= rb) return;
  const d = fromB64(t.data);
  for (let r = ra; r < rb; r++) h.set(d.subarray(r * T + ca, r * T + cb), (y + r) * g.cols + x + ca);
}

// (D8017) The finer heights are rows of the same table under the map's name with this ending (the ending of the
// ground by year, with no year: they are deleted and copied with the map as those are, and are in every year) and how
// many times finer their cells are than the map's.
const FINER = `${DATED}fine`;
export const fineSpace = (spaceId: string, f: number) => `${spaceId}${FINER}${f}`;
const fineRead = new WeakMap<FlatTileRow, Float32Array>();
const fineCache = new WeakMap<World, { rev: number; by: Map<string, Map<number, Map<string, Float32Array>>> }>();
function fineOf(world: World, spaceId: string): Map<number, Map<string, Float32Array>> | null {
  const rev = world.tableRevision('flat_tile');
  let c = fineCache.get(world);
  if (!c || c.rev !== rev) {
    c = { rev, by: new Map() };
    for (const t of world.rows('flat_tile')) {
      const at = t.space_id.lastIndexOf(FINER), f = at < 0 ? 0 : Number(t.space_id.slice(at + FINER.length));
      if (!(f > 1)) continue;
      const id = t.space_id.slice(0, at);
      let of = c.by.get(id);
      if (!of) c.by.set(id, (of = new Map()));
      let m = of.get(f);
      if (!m) of.set(f, (m = new Map()));
      let d = fineRead.get(t);
      if (!d) fineRead.set(t, (d = fromB64(t.data)));
      m.set(`${t.i}:${t.j}`, d);
    }
    fineCache.set(world, c);
  }
  return c.by.get(spaceId) ?? null;
}
/** Has this map finer heights anywhere (D8017)? */
export const hasFineGround = (world: World, spaceId: string): boolean => !!fineOf(world, spaceId);
/** The finer heights of a map all let go (the whole ground is made anew). */
function fineGone(tx: Tx, spaceId: string): void {
  const start = `${spaceId}${FINER}`;
  for (const t of tx.world.all('flat_tile')) if (t.space_id.startsWith(start)) tx.remove('flat_tile', t.id);
}

// (D8080) The ground under a city, evened (`flat-ease.ts`): what it differs from the land by is kept with the city, in
// rows of the same table under the map's name with this ending, how many times finer their cells are than the map's, and
// the city's id. It lies on top of the land in every year and is never written into it: with its rows gone, the land is
// as it was to the last bit. A change of the ground changes the land under it.
const EASED = `${DATED}ease`;
export const easeSpace = (spaceId: string, town: string, f = 1): string => `${spaceId}${EASED}${f}.${town}`;
/** What one city adds to the ground, on cells `f` times finer than the map's. */
export interface EaseLayer { town: string; f: number; tiles: Map<string, Float32Array> }
const easeCache = new WeakMap<World, { rev: number; by: Map<string, EaseLayer[]> }>();
/** The layers of a map's cities, in one order whatever came first. */
export function easesOf(world: World, spaceId: string): readonly EaseLayer[] {
  const rev = world.tableRevision('flat_tile');
  let c = easeCache.get(world);
  if (!c || c.rev !== rev) {
    c = { rev, by: new Map() };
    for (const t of world.rows('flat_tile')) {
      const at = t.space_id.lastIndexOf(EASED), m = at < 0 ? null : /^(\d+)\.(.+)$/.exec(t.space_id.slice(at + EASED.length));
      if (!m) continue;
      const id = t.space_id.slice(0, at), f = Number(m[1]);
      let of = c.by.get(id);
      if (!of) c.by.set(id, (of = []));
      let l = of.find((x) => x.town === m[2] && x.f === f);
      if (!l) of.push((l = { town: m[2], f, tiles: new Map() }));
      let d = fineRead.get(t);
      if (!d) fineRead.set(t, (d = fromB64(t.data)));
      l.tiles.set(`${t.i}:${t.j}`, d);
    }
    for (const of of c.by.values()) of.sort((a, b) => (a.town < b.town ? -1 : a.town > b.town ? 1 : a.f - b.f));
    easeCache.set(world, c);
  }
  return c.by.get(spaceId) ?? [];
}
/** A tile of differences added to the grid's heights (nought leaves a height to the last bit). */
function laySum(h: Float32Array, g: GroundGrid, i: number, j: number, d: Float32Array): void {
  const T = FLAT_TILE, x = i * T - g.c0, y = j * T - g.r0, ca = Math.max(0, -x), cb = Math.min(T, g.cols - x), ra = Math.max(0, -y), rb = Math.min(T, g.rows - y);
  for (let r = ra; r < rb; r++) for (let c = ca, o = (y + r) * g.cols + x + ca, q = r * T + ca; c < cb; c++, o++, q++) if (d[q] !== 0) h[o] += d[q];
}
/** Finer cells of the land with what the cities add on cells as fine; the land's own where none does. */
function fineWith(own: Map<string, Float32Array> | undefined, over: readonly EaseLayer[]): Map<string, Float32Array> | undefined {
  if (!over.length) return own;
  const out = new Map(own ?? []);
  for (const l of over) for (const [k, d] of l.tiles) { const had = out.get(k); out.set(k, had ? had.map((v, q) => v + d[q]) : d); }
  return out;
}
/** A city's layer let go (`town` absent: every city's; the whole ground is made anew). Whether there was any. */
export function easeGone(tx: Tx, spaceId: string, town?: string): boolean {
  const start = `${spaceId}${EASED}`;
  let any = false;
  for (const t of tx.world.all('flat_tile')) if (t.space_id.startsWith(start) && (town === undefined || t.space_id.endsWith(`.${town}`))) { tx.remove('flat_tile', t.id); any = true; }
  return any;
}

/** (D8066) How many times finer than the map's cells the worked heights are (D8017): eight times the finest the ground had before the map grew. */
export const workedF = (g: Pick<FlatGround, 'finer'>): number => FINE_F * (g.finer?.length ? g.finer[g.finer.length - 1] : 1);

const cache = new WeakMap<World, Map<string, Heights>>();
/**
 * A flat map's heights (null: it has no ground), assembled from its tiles; kept until they change. In a year
 * (by default the year the map is shown in) with what was raised or dug up to that year (D426).
 */
export function heightsOf(world: World, spaceId: string, year: number | null = yearShown()): Heights | null {
  if (shown && shown.world === world && shown.spaceId === spaceId) return shown.hs;
  return assembled(world, spaceId, year, null);
}
/** (D8080) The heights without what a city itself adds to them: the land its ground is evened from. */
export function landUnder(world: World, spaceId: string, town: string, year: number | null = yearShown()): Heights | null { return assembled(world, spaceId, year, easesOf(world, spaceId).some((l) => l.town === town) ? town : null); }
function assembled(world: World, spaceId: string, year: number | null, not: string | null): Heights | null {
  const sp = world.get('map_space', spaceId), f = flatOf(sp);
  if (!f?.ground) return null;
  const g = f.ground, grid = gridSize(f, g), { cols, rows } = grid;
  const dated = datedOf(world, spaceId), upTo = dated && year !== null ? dated.years.filter((y) => y <= year) : [];
  // (The key names the years in force, not the year asked: a year with no change of ground keeps the same heights.
  // It ends with them whole, so that no key is the beginning of another: what is kept by it is told apart.)
  const key = `${spaceId}|${world.tableRevision('flat_tile')}|${cols}x${rows}|${g.cell}|${g.base}|${g.origin ? `${g.origin.join()}/${grid.c0},${grid.r0}${g.finer ? `/${g.finer.join()}` : ''}|` : ''}y${upTo.join(',')}${not === null ? '' : `|without ${not}`}`, at = not === null ? spaceId : `${spaceId}|under`;
  let m = cache.get(world);
  if (!m) cache.set(world, (m = new Map()));
  const kept = m.get(at);
  if (kept && kept.key === key) { kept.year = year; return kept; }
  const h = new Float32Array(cols * rows).fill(g.base);
  for (const t of world.rows('flat_tile')) if (t.space_id === spaceId) lay(h, grid, t);
  for (const y of upTo) for (const t of dated!.by.get(y)!.values()) lay(h, grid, t);
  const eases = easesOf(world, spaceId).filter((l) => l.town !== not), easesAt = (q: number) => eases.filter((l) => l.f === q);
  for (const l of easesAt(1)) for (const [k, d] of l.tiles) { const [i, j] = k.split(':').map(Number); laySum(h, grid, i, j, d); }
  const hs: Heights = { cols, rows, cell: g.cell, x0: grid.x0, y0: grid.y0, h, key, min: 0, max: 0, year };
  if (g.origin) { hs.c0 = grid.c0; hs.r0 = grid.r0; }
  const finer = fineOf(world, spaceId), worked = fineWith(finer?.get(workedF(g)), easesAt(workedF(g)));
  if (worked) hs.fine = { f: workedF(g), tiles: worked };
  if (g.finer?.length) hs.kept = g.finer.map((q) => ({ f: q, tiles: fineWith(finer?.get(q), easesAt(q)) ?? new Map<string, Float32Array>() }));
  extent(hs);
  m.set(at, hs);
  return hs;
}
/**
 * (D8066) The map's own ground, without its years, over any cells of its lattice, in the frame or not: for what goes on
 * with it where it lies outside. Cells never made have the heights of the nearest that were, as the drawing takes them past
 * a map's edge: so the surface at the edge is the one drawn there.
 */
export function heightsIn(world: World, spaceId: string, [c0, r0, c1, r1]: CellRect): Heights {
  const g = flatOf(world.get('map_space', spaceId))!.ground!, [ox, oy] = g.origin!, cols = c1 - c0 + 1, rows = r1 - r0 + 1, grid: GroundGrid = { cols, rows, c0, r0, x0: ox + c0 * g.cell, y0: oy - r0 * g.cell }, h = new Float32Array(cols * rows).fill(g.base), finer = fineOf(world, spaceId);
  for (const t of world.rows('flat_tile')) if (t.space_id === spaceId) lay(h, grid, t);
  const made = (g.known ?? []).map((q) => [Math.max(0, q[0] - c0), Math.max(0, q[1] - r0), Math.min(cols - 1, q[2] - c0), Math.min(rows - 1, q[3] - r0)]).filter((q) => q[0] <= q[2] && q[1] <= q[3]);
  if (made.length) for (let r = 0; r < rows; r++) {
    if (made.some((q) => q[0] === 0 && q[2] === cols - 1 && r >= q[1] && r <= q[3])) continue;
    for (let c = 0; c < cols; c++) {
      let best = Infinity, from = 0;
      for (const q of made) { const x = c < q[0] ? q[0] : c > q[2] ? q[2] : c, y = r < q[1] ? q[1] : r > q[3] ? q[3] : r, d = (x - c) ** 2 + (y - r) ** 2; if (d < best) { best = d; from = y * cols + x; } }
      if (best) h[r * cols + c] = h[from];
    }
  }
  return { ...grid, cell: g.cell, h, key: `${spaceId}|${world.tableRevision('flat_tile')}|cells ${c0},${r0},${c1},${r1}`, min: 0, max: 0, year: null, ...(g.finer?.length ? { kept: g.finer.map((q) => ({ f: q, tiles: finer?.get(q) ?? new Map<string, Float32Array>() })) } : {}) };
}
function extent(hs: Heights) { let lo = Infinity, hi = -Infinity; for (const v of hs.h) { if (v < lo) lo = v; if (v > hi) hi = v; } hs.min = lo; hs.max = hi; }

/** A tile cut from the grid's heights. Cells of it beyond the grid: those of `beyond` (what is kept of the ground outside the frame), or with none those of the grid's edge. */
function cut(hs: Pick<Heights, 'cols' | 'rows' | 'c0' | 'r0'>, h: Float32Array, i: number, j: number, beyond: Float32Array | null = null): Float32Array {
  const T = FLAT_TILE, d = new Float32Array(T * T), x = i * T - (hs.c0 ?? 0), y = j * T - (hs.r0 ?? 0), n = hs.cols;
  for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) {
    const xx = x + c, yy = y + r, q = r * T + c;
    if (xx >= 0 && yy >= 0 && xx < n && yy < hs.rows) d[q] = h[yy * n + xx];
    else d[q] = beyond ? beyond[q] : h[Math.max(0, Math.min(hs.rows - 1, yy)) * n + Math.max(0, Math.min(n - 1, xx))];
  }
  return d;
}
function put(tx: Tx, space: string, i: number, j: number, d: Float32Array): void {
  const id = tileId(space, i, j), row: FlatTileRow = { id, space_id: space, i, j, data: toB64(d) };
  if (tx.world.get('flat_tile', id)) tx.update('flat_tile', row); else tx.insert('flat_tile', row);
}
/** (D8064) A kept tile's heights, of the map's own ground (`space` the map's id) or another keeping of it (`fineSpace`); null: none is kept. */
export function tileOf(world: World, space: string, i: number, j: number): Float32Array | null { const t = world.get('flat_tile', tileId(space, i, j)); return t ? fromB64(t.data) : null; }
/** (D8064) A tile kept as it is given, within a step. */
export const keepTile = put;
/** (D8064) The spaces a map's ground of years is kept in (D426), the earliest first. */
export const yearSpaces = (world: World, spaceId: string): Array<{ year: number; space: string }> => (datedOf(world, spaceId)?.years ?? []).map((year) => ({ year, space: yearSpace(spaceId, year) }));
/**
 * Write changed heights back as tiles: every tile holding a cell of `box` (cells [c0, r0, c1, r1], inclusive) is
 * saved from `h` (rows recorded in the transaction: one undo step). `hs` are the heights the change was made on.
 *
 * With `from` a year, the change holds from that year on: the map's own ground and the years before keep theirs.
 * With no year on a map whose ground changes by year, the same change is made in every year. Either way the
 * heights seen (those of `hs`) become `h` exactly, and every other keeping of a tile moves by the difference.
 */
export function writeTiles(tx: Tx, spaceId: string, hs: Heights, h: Float32Array, box: [number, number, number, number], from: number | null = null): void {
  const [c0, r0, c1, r1] = box, dated = datedOf(tx.world, spaceId), T = FLAT_TILE, C0 = hs.c0 ?? 0, R0 = hs.r0 ?? 0;
  if (from !== null) from = Math.round(from);
  const ground = flatOf(tx.world.get('map_space', spaceId))?.ground, base = ground?.base ?? 0;
  // (D8080) What a city adds to the ground is in `hs` and in `h`, and not in what is kept: the land under it moves by the
  // difference, and a cell that does not change keeps its height to the last bit.
  const eases = easesOf(tx.world, spaceId).filter((l) => l.f === 1);
  for (let j = Math.floor((Math.max(0, r0) + R0) / T); j <= Math.floor((Math.min(hs.rows - 1, r1) + R0) / T); j++) {
    for (let i = Math.floor((Math.max(0, c0) + C0) / T); i <= Math.floor((Math.min(hs.cols - 1, c1) + C0) / T); i++) {
      const k = `${i}:${j}`, have = dated ? dated.years.filter((y) => dated.by.get(y)!.has(k)) : [];
      // The keeping seen in `hs`: it takes the new heights as they are; the others move by as much.
      let seen: number | null = null;
      if (hs.year !== null) for (const y of have) if (y <= hs.year) seen = y;
      const kept = (year: number | null): Float32Array => {
        if (year !== null) return fromB64(dated!.by.get(year)!.get(k)!.data);
        const row = tx.world.get('flat_tile', tileId(spaceId, i, j));
        return row ? fromB64(row.data) : new Float32Array(T * T).fill(base);
      };
      // (D8064) On a map whose size was changed, the cells of a tile that lie outside the frame stay as they are kept.
      const out = !!ground?.origin && (i * T < C0 || j * T < R0 || (i + 1) * T > C0 + hs.cols || (j + 1) * T > R0 + hs.rows), beyond = out ? kept(seen) : null;
      const now = cut(hs, h, i, j, beyond), under = eases.some((l) => l.tiles.has(k));
      if (from === null && !dated && !under) { put(tx, spaceId, i, j, now); continue; }
      const was = cut(hs, hs.h, i, j, beyond);
      if (now.every((v, q) => v === was[q])) continue;
      const moved = (year: number | null): Float32Array => {
        if (year === seen && !under) return now;
        const d = kept(year), o = new Float32Array(d.length);
        for (let q = 0; q < d.length; q++) o[q] = now[q] === was[q] ? d[q] : d[q] + (now[q] - was[q]);
        return o;
      };
      if (from === null) put(tx, spaceId, i, j, moved(null));
      else if (!have.includes(from)) { let before: number | null = null; for (const y of have) if (y < from) before = y; put(tx, yearSpace(spaceId, from), i, j, moved(before)); }
      for (const y of have) if (from === null || y >= from) put(tx, yearSpace(spaceId, y), i, j, moved(y));
    }
  }
}

/** The years from which a map's ground changes (D426), with how much each changed: its area, its most up and down. */
export function groundYears(world: World, spaceId: string): Array<{ year: number; area: number; up: number; down: number }> {
  const f = flatOf(world.get('map_space', spaceId)), dated = datedOf(world, spaceId);
  if (!f?.ground || !dated) return [];
  const { cols, rows, c0, r0 } = gridSize(f, f.ground), out: Array<{ year: number; area: number; up: number; down: number }> = [];
  for (const year of dated.years) {
    let cells = 0, up = 0, down = 0;
    for (const [k, row] of dated.by.get(year)!) {
      const was = keptBefore(world, spaceId, dated, year, k, f.ground.base), now = fromB64(row.data);
      const x = row.i * FLAT_TILE - c0, y = row.j * FLAT_TILE - r0;
      for (let r = Math.max(0, -y); r < FLAT_TILE && y + r < rows; r++) for (let c = Math.max(0, -x); c < FLAT_TILE && x + c < cols; c++) {
        const d = now[r * FLAT_TILE + c] - was[r * FLAT_TILE + c];
        if (Math.abs(d) < 0.005) continue;
        cells++; if (d > up) up = d; if (d < down) down = d;
      }
    }
    out.push({ year, area: cells * f.ground.cell * f.ground.cell, up, down });
  }
  return out;
}
// A tile as it stood just before a year: its latest keeping before that year, or the map's own, or the even ground.
function keptBefore(world: World, spaceId: string, dated: Dated, year: number, k: string, base: number): Float32Array {
  let row: FlatTileRow | undefined;
  for (const y of dated.years) if (y < year && dated.by.get(y)!.has(k)) row = dated.by.get(y)!.get(k);
  if (!row) { const [i, j] = k.split(':').map(Number); row = world.get('flat_tile', tileId(spaceId, i, j)) ?? undefined; }
  return row ? fromB64(row.data) : new Float32Array(FLAT_TILE * FLAT_TILE).fill(base);
}
/** Take a year's changes of the ground away: the years after keep their own changes, without this year's. */
export function groundYearGone(world: World, spaceId: string, year: number) {
  const f = flatOf(world.get('map_space', spaceId)), dated = datedOf(world, spaceId), tiles = dated?.by.get(year);
  if (!f?.ground || !dated || !tiles) throw new Error(`The ground has no changes from ${year}.`);
  const base = f.ground.base;
  return run(world, `The ground's changes from ${year} taken away`, (tx) => {
    for (const [k, row] of tiles) {
      const was = keptBefore(tx.world, spaceId, dated, year, k, base), now = fromB64(row.data);
      for (const y of dated.years) {
        const later = y > year ? dated.by.get(y)!.get(k) : undefined;
        if (!later) continue;
        const d = fromB64(later.data), o = new Float32Array(d.length);
        for (let q = 0; q < d.length; q++) o[q] = d[q] - (now[q] - was[q]);
        tx.update('flat_tile', { ...later, data: toB64(o) });
      }
      tx.remove('flat_tile', row.id);
    }
  });
}

const fromText = (from: number | null | undefined) => (from === null || from === undefined ? '' : ` from ${Math.round(from)}`);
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
  if (hs.kept) return keptHeightAt(hs, x, y);
  const fx = Math.max(0, Math.min(hs.cols - 1, cellX(hs, x))), fy = Math.max(0, Math.min(hs.rows - 1, cellY(hs, y)));
  const c = Math.min(hs.cols - 2, Math.floor(fx)), r = Math.min(hs.rows - 2, Math.floor(fy)), u = fx - c, v = fy - r, n = hs.cols;
  const a = hs.h[r * n + c], b = hs.h[r * n + c + 1], d = hs.h[(r + 1) * n + c], e = hs.h[(r + 1) * n + c + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v;
}

// ------------------------------------------------------------------------------------------------ sculpting

export type GroundBrush = 'land' | 'sea' | 'lake' | 'ridge' | 'hills' | 'valley' | 'plain' | 'raise' | 'lower' | 'smooth' | 'flatten' | 'roughen' | 'terrace';
export const GROUND_BRUSHES: Array<{ id: GroundBrush; name: string; hint: string }> = [
  // (D8007, D8008) Brushes that build land along the stroke.
  { id: 'land', name: 'Land', hint: 'Paint land: it rises from the sea along your stroke, with hills and a shore that fit the land around' },
  { id: 'sea', name: 'Sea', hint: 'Paint sea: it comes in along your stroke, over the low land first, and the shore follows the land around' },
  { id: 'lake', name: 'Lake', hint: 'Paint a lake: the land sinks under your stroke, the shore follows the land, and a river runs out of it' },
  { id: 'ridge', name: 'Mountain range', hint: 'Draw its line: a range rises along it, its crest as high as Height, its spurs running out into the land around' },
  { id: 'hills', name: 'Hills', hint: 'Paint hills: they rise along your stroke and run out into the land around' },
  { id: 'valley', name: 'Valley', hint: 'Draw its line: a valley is cut along it, its floor falling to the lower end, its sides the land beside it' },
  { id: 'plain', name: 'Plain', hint: 'Paint a plain: hills under your stroke sink towards the land\'s own level, and it runs out softly' },
  { id: 'raise', name: 'Raise', hint: 'Raise the ground under the brush' },
  { id: 'lower', name: 'Lower', hint: 'Lower the ground under the brush' },
  { id: 'smooth', name: 'Smooth', hint: 'Even out bumps and hollows' },
  { id: 'flatten', name: 'Flatten', hint: 'Level the ground to the height where the stroke starts' },
  { id: 'roughen', name: 'Roughen', hint: 'Add small bumps (the same every time)' },
  { id: 'terrace', name: 'Terrace', hint: 'Steps in the slope, at the contour interval' },
];

/** A smooth fall-off from the middle of a brush (1) to its edge (0). */
const fall = (d: number) => (d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d));
export type StrokeAsk = { brush: GroundBrush; radius: number; strength: number; interval?: number; seed?: number; from?: number | null; rough?: number; detail?: number; /** (D8074) Lake: the lakes there are. */ lakes?: ReadonlyArray<{ id: string; geom: number[]; props?: Record<string, unknown> }>; /** (D8075) Lake: where the land beyond lies lower than the water, a low rise holds it. */ hold?: boolean; /** (D8058, D8072) The brushes of `FIT_BRUSHES`: fitted to the land around (`flat-fit.ts`); left out: the plain cut along the brush's edge, as before. */ fit?: boolean };
/** (D8058) The roughness a fitted stroke has when none is set. */
export const FIT_ROUGH = 0.5;
/**
 * (D8013) A brush stroke under way. The user: "It should apply on the fly so you could circle around the same place
 * and it goes higher and higher". Each cell gathers of the brush by the way the brush travels past it (`W`: the
 * brush's fall-off summed along the line, a straight pass giving 1 under its middle), so one pass is even and has no
 * rings, a second pass over the same place adds as much again, and a slow and a fast hand give the same land. Land
 * and Sea go by the distance to the line (`D`). The heights are worked out from the ground as it was (`hs`) into `h`.
 */
export interface GroundStroke { hs: Heights; h: Float32Array; W: Float32Array; D: Float32Array; o: StrokeAsk; last: [number, number] | null; first: [number, number] | null; moved: boolean; box: [number, number, number, number] | null; flatTo: number; sea: number; n: number;
  /** (D8017) A fine stroke: `hs` is then a window of cells `f` times finer, from the map's cell (`c0`, `r0`), over the map's heights `base`. */
  fine?: { base: Heights; c0: number; r0: number; f: number };
  /** (D8058) Land or Sea fitted to the land around: its working (`W` and `D` are then not used). */
  fit?: Fit }
const over = (a: CellBox | null, b: CellBox | null): CellBox | null => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
let shown: { world: World; spaceId: string; hs: Heights } | null = null;
let strokeCount = 0;
/** Goes up with every change of a stroke under way (pictures kept of the map are then drawn again). */
export const strokeEpoch = (): number => strokeCount;
/** The stroke under way shown in place of the map's heights (null: the map's own again). `box`: the cells its last change touched. */
export function showStroke(world: World, spaceId: string, st: GroundStroke | null, box?: [number, number, number, number] | null): void {
  strokeCount++;
  if (!st) { shown = null; return; }
  if (st.fine) {
    // (A fine stroke: the map's cells stay as they are while it is drawn; its boxes are told in the map's cells.)
    const { base, c0, r0, f: F } = st.fine;
    const inC = (b: [number, number, number, number] | null | undefined): [number, number, number, number] => (b ? [c0 + Math.floor(b[0] / F), r0 + Math.floor(b[1] / F), c0 + Math.floor(b[2] / F), r0 + Math.floor(b[3] / F)] : [0, 0, -1, -1]);
    const live = { n: ++st.n, box: inC(box), all: inC(st.box) };
    if (shown && shown.world === world && shown.spaceId === spaceId && (shown.hs.fine?.live?.now === st.h || shown.hs.kept?.some((l) => l.live?.now === st.h))) { shown.hs.live = live; return; }
    const going = { c0: c0 * F, r0: r0 * F, cols: st.hs.cols, rows: st.hs.rows, start: st.hs.h, now: st.h };
    shown = { world, spaceId, hs: { ...base, key: `${base.key}|live`, live, ...(base.kept?.some((l) => l.f === F) ? { kept: base.kept.map((l) => (l.f === F ? { ...l, live: going } : l)) } : { fine: { f: F, tiles: base.fine?.tiles ?? new Map(), live: going } }) } };
    return;
  }
  const live = { n: ++st.n, box: box ?? [0, 0, -1, -1] as [number, number, number, number], all: st.box ?? [0, 0, -1, -1] as [number, number, number, number] };
  if (shown && shown.world === world && shown.spaceId === spaceId && shown.hs.h === st.h) { shown.hs.live = live; return; }
  shown = { world, spaceId, hs: { ...st.hs, h: st.h, key: `${st.hs.key}|live`, live } };
}
/**
 * A stroke begun. (D8017) `near`: the part of the map in view (plan metres) and the metres a pixel of the screen
 * shows. Seen from near (a cell six pixels wide and more) with a brush smaller than four cells, the stroke is a
 * fine one: it works on cells eight times finer over the part in view, so its shape is as small as the brush.
 */
export function beginStroke(world: World, spaceId: string, o: StrokeAsk, near?: { box: [number, number, number, number]; mpp: number } | null): GroundStroke | null {
  shown = null;
  const hs = heightsOf(world, spaceId);
  if (!hs) return null;
  const f0 = flatOf(world.get('map_space', spaceId)), sea = f0?.ground?.sea ?? 0, kind = (o.fit && FIT_BRUSHES.includes(o.brush)) || FIT_ONLY.includes(o.brush) ? (o.brush as FitBrush) : null;
  // (Its hills as large as those of the land around: by the size of the map the land was made at, D8064.)
  const made = f0?.ground?.made, long = made ? Math.max(...made) / hs.cell : Math.max(hs.cols, hs.rows);
  // (D8058) A stroke that fits the land around: the same land on the map's cells and on finer ones (`at`: the window's place).
  const ready = (g: Heights, at: [number, number, number], fine?: GroundStroke['fine']): GroundStroke => {
    const h = new Float32Array(g.h), n = kind ? 0 : h.length;
    const fit = kind ? beginFit({ cols: g.cols, rows: g.rows, cell: g.cell, h: g.h, sea, at, long, ...(kind === 'lake' && o.lakes?.length ? { old: lakesIn(g, o.lakes), oldLevel: o.lakes.map((l) => { const low = lakeLevel(g, l.geom), said = Number(l.props?.level ?? NaN); return f0 && Math.abs(said - low) <= 2 * waterTol(f0) ? said : low; }) } : {}) }, { brush: kind, radius: o.radius, height: o.strength, rough: Math.max(0, Math.min(1, o.rough ?? FIT_ROUGH)), seed: o.seed ?? 7, ...(o.hold ? { hold: true } : {}) }, h) : undefined;
    return { hs: g, h, W: new Float32Array(n), D: new Float32Array(n).fill(1e9), o, last: null, first: null, moved: false, box: null, flatTo: 0, sea, n: 0, ...(fine ? { fine } : {}), ...(fit ? { fit } : {}) };
  };
  const C0 = hs.c0 ?? 0, R0 = hs.r0 ?? 0;
  if (near && (o.from ?? null) === null) {
    // The cells it works on: the next finer ones while the brush is smaller than four cells and a cell is six pixels
    // wide and more (on a map whose cells became larger as it grew, first those it had before, D8066).
    const finer = [...(hs.kept ?? []).map((l) => l.f), workedF(f0?.ground ?? {})], take: number[] = [];
    for (let k = 0, C = hs.cell; k < finer.length && o.radius < FINE_BRUSH * C && C >= FINE_NEAR * near.mpp; C = hs.cell / finer[k++]) take.push(finer[k]);
    for (const F of take.reverse()) {
      const m = Math.ceil((o.radius * (kind ? fitReach(kind) : 1)) / hs.cell) + 2;
      const c0 = Math.max(0, Math.floor((near.box[0] - hs.x0) / hs.cell) - m), c1 = Math.min(hs.cols - 1, Math.floor((near.box[2] - hs.x0) / hs.cell) + m);
      const r0 = Math.max(0, Math.floor((hs.y0 - near.box[3]) / hs.cell) - m), r1 = Math.min(hs.rows - 1, Math.floor((hs.y0 - near.box[1]) / hs.cell) + m);
      const cols = (c1 - c0 + 1) * F, rows = (r1 - r0 + 1) * F;
      if (c1 < c0 || r1 < r0 || cols * rows > 6e6) continue;
      // The window's heights: the smooth surface through the coarser cells at each finer cell's middle, and what the
      // finer cells hold already.
      const fc = hs.cell / F, x0 = hs.x0 + c0 * hs.cell, y0 = hs.y0 - r0 * hs.cell, h = new Float32Array(cols * rows);
      surfaceField(hs, x0 + fc / 2, y0 - fc / 2, fc, cols, rows, { v: h, sx: null, sy: null }, F);
      const held = hs.kept?.find((l) => l.f === F) ?? (hs.fine?.f === F ? hs.fine : null), T = FLAT_TILE, ca = (c0 + C0) * F, ra = (r0 + R0) * F, cb = ca + cols - 1, rb = ra + rows - 1;
      if (held) for (let j = Math.floor(ra / T); j <= Math.floor(rb / T); j++) for (let i = Math.floor(ca / T); i <= Math.floor(cb / T); i++) {
        const d = held.tiles.get(`${i}:${j}`);
        if (!d) continue;
        for (let r = Math.max(ra, j * T); r <= Math.min(rb, j * T + T - 1); r++) for (let c = Math.max(ca, i * T); c <= Math.min(cb, i * T + T - 1); c++) h[(r - ra) * cols + c - ca] += d[(r - j * T) * T + c - i * T];
      }
      const win: Heights = { cols, rows, cell: fc, x0, y0, h, key: `${hs.key}|fine`, min: hs.min, max: hs.max, year: hs.year };
      return ready(win, [C0 + c0, R0 + r0, 1 / F], { base: hs, c0, r0, f: F });
    }
  }
  return ready(hs, [C0, R0, 1]);
}
/** The lakes on a ground's cells: each cell's, counted from 1. */
function lakesIn(g: Heights, lakes: ReadonlyArray<{ geom: number[] }>): Uint16Array {
  const out = new Uint16Array(g.cols * g.rows);
  lakes.forEach((l, k) => { if (l.geom.length >= 6) eachInRing(g, l.geom, true, (c, r) => { out[r * g.cols + c] = k + 1; }); });
  return out;
}
/** A brush under this many cells in radius, seen from near (a cell this many pixels wide and more), makes a fine stroke (D8017). */
export const FINE_BRUSH = 4, FINE_NEAR = 6;
/** The stroke carried on to a place (plan metres). Gives the cells it changed (null: none). */
export function strokeTo(st: GroundStroke, p: [number, number]): [number, number, number, number] | null {
  const { hs, o } = st, n = hs.cols, rc = Math.max(0.5, o.radius / hs.cell), paint = o.brush === 'land' || o.brush === 'sea';
  const rough = Math.max(0, Math.min(1, o.rough ?? 0.3)), reach = rc * (paint ? 1 + 0.6 * rough : 1);
  const q: [number, number] = [cellX(hs, p[0]), cellY(hs, p[1])];
  if (!st.last) { st.flatTo = heightAt(hs, p[0], p[1]); st.first = q; }
  if (st.fit) { st.last = q; const b = fitTo(st.fit, q); st.box = over(st.box, b); return b; }
  const a = st.last ?? q, dx = q[0] - a[0], dy = q[1] - a[1], L = Math.hypot(dx, dy), L2 = dx * dx + dy * dy;
  st.last = q;
  const bx0 = Math.max(0, Math.floor(Math.min(a[0], q[0]) - reach - 1)), bx1 = Math.min(n - 1, Math.ceil(Math.max(a[0], q[0]) + reach + 1));
  const by0 = Math.max(0, Math.floor(Math.min(a[1], q[1]) - reach - 1)), by1 = Math.min(hs.rows - 1, Math.ceil(Math.max(a[1], q[1]) + reach + 1));
  if (bx0 > bx1 || by0 > by1) return null;
  if (paint) {
    for (let r = by0; r <= by1; r++) for (let c = bx0; c <= bx1; c++) {
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((c - a[0]) * dx + (r - a[1]) * dy) / L2)) : 0, d = Math.hypot(c - a[0] - dx * t, r - a[1] - dy * t), i = r * n + c;
      if (d < st.D[i]) st.D[i] = d;
    }
  } else if (L > 0) {
    // The brush's fall-off summed along the piece, in steps of a quarter of the brush at most (each by its length).
    st.moved = true;
    const steps = Math.max(1, Math.ceil(L / Math.max(0.5, rc / 4))), ds = L / steps / rc;
    for (let k = 0; k < steps; k++) {
      const mx = a[0] + (dx * (k + 0.5)) / steps, my = a[1] + (dy * (k + 0.5)) / steps;
      for (let r = Math.max(by0, Math.floor(my - rc)); r <= Math.min(by1, Math.ceil(my + rc)); r++) for (let c = Math.max(bx0, Math.floor(mx - rc)); c <= Math.min(bx1, Math.ceil(mx + rc)); c++) {
        const f = fall(Math.hypot(c - mx, r - my) / rc);
        if (f) st.W[r * n + c] += f * ds;
      }
    }
  } else if (st.box) return null;
  const box: [number, number, number, number] = [bx0, by0, bx1, by1];
  strokeHeights(st, box);
  st.box = st.box ? [Math.min(st.box[0], bx0), Math.min(st.box[1], by0), Math.max(st.box[2], bx1), Math.max(st.box[3], by1)] : box;
  return box;
}
/** The heights of the stroke's cells in a box, from the ground as it was and what each cell gathered. */
function strokeHeights(st: GroundStroke, box: [number, number, number, number]): void {
  const { hs, h, o } = st, n = hs.cols, rc = Math.max(0.5, o.radius / hs.cell), paint = o.brush === 'land' || o.brush === 'sea';
  const rough = Math.max(0, Math.min(1, o.rough ?? 0.3)), detail = Math.max(0, Math.min(1, o.detail ?? 0.7)), seed = o.seed ?? 7;
  const step = o.interval && o.interval > 0 ? o.interval : 5, sea = st.sea;
  const S = (t: number) => t * t * (3 - 2 * t), kr = Math.max(2, Math.round(rc / 6));
  for (let r = box[1]; r <= box[3]; r++) for (let c = box[0]; c <= box[2]; c++) {
    const i = r * n + c, v = hs.h[i];
    if (paint) {
      const d = st.D[i];
      if (d > 1e8) continue;
      // The edge of the painted land or sea: the brush's, moved in and out by the roughness (bays and points).
      const dn = d / rc + (rough > 0 ? rough * 0.55 * fbm(c, r, Math.max(3, rc * 0.8), seed, 5) : 0), p = 1 - dn;
      if (p <= 0) { h[i] = v; continue; }
      const rise = Math.max(0.02, S(Math.min(1, p))) * o.strength * (1 + (rough > 0 ? rough * 0.35 * fbm(c, r, Math.max(2, rc / 3), seed + 5, 4) : 0));
      h[i] = o.brush === 'land' ? Math.max(v, sea + rise) : Math.min(v, sea - rise);
      continue;
    }
    const w = st.W[i];
    if (!w) continue;
    const f = Math.min(1, w);
    switch (o.brush) {
      case 'raise': h[i] = v + o.strength * w; break;
      case 'lower': h[i] = v - o.strength * w; break;
      case 'flatten': h[i] = v + (st.flatTo - v) * f; break;
      case 'terrace': h[i] = v + (Math.round(v / step) * step - v) * f; break;
      case 'roughen': h[i] = v + o.strength * 0.25 * w * fbm(c, r, Math.max(2, rc / 2), seed, 3); break;
      case 'ridge': {
        // A range: its body the brush's, its ridges and valleys from ridged noise (bent a little, so none runs straight).
        const wx = fbm(c, r, Math.max(3, rc * 0.7), seed + 91, 3) * rc * 0.25, wy = fbm(c, r, Math.max(3, rc * 0.7), seed + 92, 3) * rc * 0.25;
        const rg = ridged(c + wx, r + wy, Math.max(4, rc * 0.9), seed, 5);
        h[i] = v + o.strength * Math.pow(w, 1.15) * ((1 - detail) + detail * (0.12 + 1.25 * rg));
        break;
      }
      case 'hills': h[i] = v + o.strength * w * ((1 - detail) + detail * (0.55 + 0.75 * fbm(c, r, Math.max(3, rc * 0.6), seed, 4))); break;
      case 'smooth': {
        // (The mean of a box that grows with the brush: before, of 5 cells, which a wide brush hardly felt.)
        let sm = 0, k = 0;
        const stp = Math.max(1, Math.floor(kr / 3));
        for (let dr = -kr; dr <= kr; dr += stp) for (let dc = -kr; dc <= kr; dc += stp) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < hs.rows && cc >= 0 && cc < n) { sm += hs.h[rr * n + cc]; k++; } }
        h[i] = v + (sm / k - v) * f;
        break;
      }
    }
  }
}
/** The stroke kept: one step of Undo. (A press without a drag: one dab of the brush.) */
/** (D8015) The stroke kept last: its heights and the cells it changed (a picture of the stroke under way is handed on to the kept ground by it). */
export const strokeKept = (): { h: Float32Array; box: [number, number, number, number] | null } | null => keptLast;
let keptLast: { h: Float32Array; box: [number, number, number, number] | null } | null = null;
export function commitStroke(world: World, spaceId: string, st: GroundStroke, waters: readonly Water[] = []) {
  shown = null;
  keptLast = st;
  const o = st.o, paint = o.brush === 'land' || o.brush === 'sea';
  if (!paint && !st.fit && !st.moved && st.first) {
    const { hs } = st, rc = Math.max(0.5, o.radius / hs.cell), [cx, cy] = st.first;
    const box: [number, number, number, number] = [Math.max(0, Math.floor(cx - rc)), Math.max(0, Math.floor(cy - rc)), Math.min(hs.cols - 1, Math.ceil(cx + rc)), Math.min(hs.rows - 1, Math.ceil(cy + rc))];
    if (box[0] <= box[2] && box[1] <= box[3]) { for (let r = box[1]; r <= box[3]; r++) for (let c = box[0]; c <= box[2]; c++) st.W[r * hs.cols + c] += fall(Math.hypot(c - cx, r - cy) / rc); strokeHeights(st, box); st.box = box; }
  }
  const name = o.brush === 'land' ? 'Paint land' : o.brush === 'sea' ? 'Paint sea' : o.brush === 'ridge' ? 'Build a mountain range' : o.brush === 'hills' ? 'Build hills' : o.brush === 'valley' ? 'Cut a valley' : o.brush === 'plain' ? 'Make a plain' : `${o.brush[0].toUpperCase()}${o.brush.slice(1)} the ground`;
  if (!st.box) return run(world, 'Sculpt the ground', () => undefined);
  if (st.fit) st.box = over(st.box, endFit(st.fit));
  return run(world, st.fine ? name : `${name}${fromText(o.from)}`, (tx) => writeStroke(tx, spaceId, st, waters));
}
/**
 * A stroke's ground written into the project (within a step). (D8060) `waters`: the map's lakes and rivers; those a
 * fitted stroke touched and made a misfit of have the ground fitted to them again, in the same step.
 */
export function writeStroke(tx: Tx, spaceId: string, st: GroundStroke, waters: readonly Water[] = []): void {
  const o = st.o, paint = o.brush === 'land' || o.brush === 'sea', f = flatOf(tx.world.get('map_space', spaceId));
  const beds = (was: Heights, h: Float32Array, box: CellBox): CellBox => (st.fit && f && waters.length ? over(box, waterBeds(f, was, h, box, st.sea, waters))! : box);
  keptLast = st;
  if (st.fine) { keepFine(tx, spaceId, st, beds); return; }
  st.box = beds(st.hs, st.h, st.box!);
  writeTiles(tx, spaceId, st.hs, st.h, st.box, o.from ?? null);
  // (D8017) Where a wide brush levels, smooths or paints land or sea, the finer heights under it go with the old shape.
  if ((o.from ?? null) === null && fades(o.brush)) fadeFine(tx, spaceId, st, st.hs, 1, 0, 0);
}
const fades = (b: GroundBrush): boolean => b === 'land' || b === 'sea' || b === 'lake' || b === 'valley' || b === 'plain' || b === 'flatten' || b === 'smooth' || b === 'terrace';
function putFine(tx: Tx, spaceId: string, f: number, i: number, j: number, d: Float32Array): void {
  const sid = fineSpace(spaceId, f);
  if (d.some((v) => v !== 0)) put(tx, sid, i, j, d);
  else if (tx.world.get('flat_tile', tileId(sid, i, j))) tx.remove('flat_tile', tileId(sid, i, j));
}
/**
 * (D8017) A fine stroke kept. What it added at the finer cells is shared out: each of the map's cells takes the mean
 * over its finer cells (so the picture from afar, the waters, the 3D view and all else that goes by the map's cells
 * see the change as far as cells of their size can hold it), and the finer cells keep the rest: what was added, less
 * the smooth surface through those means. The surface seen from near is then what the stroke showed. (D8066: on a
 * map whose cells became larger as it grew, the cells between take their means of what is left in the same way.)
 */
function keepFine(tx: Tx, spaceId: string, st: GroundStroke, beds: (was: Heights, h: Float32Array, box: CellBox) => CellBox): void {
  const { base, c0, r0, f: F } = st.fine!, win = st.hs, box = st.box!, n = base.cols, C0 = base.c0 ?? 0, R0 = base.r0 ?? 0, T = FLAT_TILE;
  const ca = c0 + Math.floor(box[0] / F), cb = c0 + Math.floor(box[2] / F), ra = r0 + Math.floor(box[1] / F), rb = r0 + Math.floor(box[3] / F);
  // (Three more cells round: the smooth surface through the means reaches two cells beyond them.)
  const la = Math.max(0, ca - 3), lb = Math.min(base.cols - 1, cb + 3), ma = Math.max(0, ra - 3), mb = Math.min(base.rows - 1, rb + 3), lw = lb - la + 1, lh = mb - ma + 1;
  const mean = new Float32Array(lw * lh), h = new Float32Array(base.h);
  for (let r = ra; r <= rb; r++) for (let c = ca; c <= cb; c++) {
    let sum = 0;
    for (let v = 0; v < F; v++) { const o = ((r - r0) * F + v) * win.cols + (c - c0) * F; for (let u = 0; u < F; u++) sum += st.h[o + u] - win.h[o + u]; }
    mean[(r - ma) * lw + c - la] = sum / (F * F);
    h[r * n + c] += sum / (F * F);
  }
  const fc = base.cell / F, fw = lw * F, fh = lh * F, rest = new Float32Array(fw * fh), X0 = base.x0 + la * base.cell, Y0 = base.y0 - ma * base.cell;
  const less = (m: Float32Array, w: number, k: number, cell: number) => {
    const part = new Float32Array(fw * fh);
    coarseField({ cols: w, rows: k, cell, x0: X0, y0: Y0, h: m }, X0 + fc / 2, Y0 - fc / 2, fc, fw, fh, { v: part, sx: null, sy: null });
    for (let i = 0; i < rest.length; i++) rest[i] -= part[i];
  };
  less(mean, lw, lh, base.cell);
  for (let r = box[1]; r <= box[3]; r++) { const o = r * win.cols, q = (r + (r0 - ma) * F) * fw + (c0 - la) * F; for (let c = box[0]; c <= box[2]; c++) rest[q + c] += st.h[o + c] - win.h[o + c]; }
  writeTiles(tx, spaceId, base, h, beds(base, h, [ca, ra, cb, rb]), null);
  // What is added to the finer cells `q` times finer than the map's (`d`: the region's cells, `w` a row).
  const add = (q: number, d: Float32Array, w: number, k: number) => {
    const tiles = fineOf(tx.world, spaceId)?.get(q), fa = (la + C0) * q, fb = fa + w - 1, ga = (ma + R0) * q, gb = ga + k - 1;
    for (let j = Math.floor(ga / T); j <= Math.floor(gb / T); j++) for (let i = Math.floor(fa / T); i <= Math.floor(fb / T); i++) {
      const was = tiles?.get(`${i}:${j}`);
      let t: Float32Array | null = null;
      for (let r = Math.max(ga, j * T); r <= Math.min(gb, j * T + T - 1); r++) for (let c = Math.max(fa, i * T); c <= Math.min(fb, i * T + T - 1); c++) {
        const v = d[(r - ga) * w + c - fa];
        // (Under a millimetre: nothing to keep.)
        if (v > -1e-3 && v < 1e-3) continue;
        t ??= was ? new Float32Array(was) : new Float32Array(T * T);
        t[(r - j * T) * T + c - i * T] += v;
      }
      if (t) putFine(tx, spaceId, q, i, j, t);
    }
  };
  for (const l of base.kept ?? []) {
    if (l.f >= F) continue;
    const k = F / l.f, w = lw * l.f, t = lh * l.f, m = new Float32Array(w * t);
    for (let r = 0; r < fh; r++) { const o = Math.floor(r / k) * w, q = r * fw; for (let c = 0; c < fw; c++) m[o + Math.floor(c / k)] += rest[q + c]; }
    for (let i = 0; i < m.length; i++) m[i] /= k * k;
    less(m, w, t, base.cell / l.f);
    add(l.f, m, w, t);
  }
  add(F, rest, fw, fh);
  if (fades(st.o.brush)) fadeFine(tx, spaceId, st, base, F, c0, r0);
}
/** (D8017) The finer heights under a wide stroke that levels, smooths, terraces or paints: let go by as much as the stroke took hold. `hs`: the map's heights; the stroke's own cells are `F0` times finer than the map's (1: the map's), from its cell (`c0`, `r0`). */
function fadeFine(tx: Tx, spaceId: string, st: GroundStroke, hs: Heights, F0: number, c0: number, r0: number): void {
  const n = st.hs.cols, rows = st.hs.rows, box = st.box!, paint = st.o.brush === 'land' || st.o.brush === 'sea', T = FLAT_TILE;
  const hold = (c: number, r: number): number => {
    c = Math.max(0, Math.min(n - 1, c)); r = Math.max(0, Math.min(rows - 1, r));
    const i = r * n + c;
    return st.fit ? fitHold(st.fit, i) : paint ? (st.h[i] !== st.hs.h[i] ? 1 : 0) : Math.min(1, st.W[i]);
  };
  for (const l of [...(hs.kept ?? []), ...(hs.fine ? [hs.fine] : [])]) {
    if (l.f <= F0) continue;
    const own = fineOf(tx.world, spaceId)?.get(l.f);
    // (`ox`, `oy`: the stroke's first cell on the finer cells' lattice.)
    const F = l.f / F0, ox = ((hs.c0 ?? 0) + c0) * l.f, oy = ((hs.r0 ?? 0) + r0) * l.f, fa = ox + box[0] * F, fb = ox + box[2] * F + F - 1, ga = oy + box[1] * F, gb = oy + box[3] * F + F - 1;
    for (let j = Math.floor(ga / T); j <= Math.floor(gb / T); j++) for (let i = Math.floor(fa / T); i <= Math.floor(fb / T); i++) {
      const was = own?.get(`${i}:${j}`);
      if (!was) continue;
      let d: Float32Array | null = null;
      for (let r = Math.max(ga, j * T); r <= Math.min(gb, j * T + T - 1); r++) for (let c = Math.max(fa, i * T); c <= Math.min(fb, i * T + T - 1); c++) {
        const q = (r - j * T) * T + c - i * T;
        if (was[q] === 0) continue;
        const x = (c - ox + 0.5) / F - 0.5, y = (r - oy + 0.5) / F - 0.5, cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy;
        const k = (hold(cx, cy) * (1 - u) + hold(cx + 1, cy) * u) * (1 - v) + (hold(cx, cy + 1) * (1 - u) + hold(cx + 1, cy + 1) * u) * v;
        if (k <= 0) continue;
        d ??= new Float32Array(was);
        d[q] = was[q] * (1 - k);
      }
      if (d) putFine(tx, spaceId, l.f, i, j, d);
    }
  }
}

/**
 * A stroke of a ground brush along `points` (plan metres): radius and strength in metres. One undo step.
 * (D8005) No chain of rings: a cell has of the brush by the stroke's line, not by a row of round dabs. (D8007) Land
 * and Sea paint to and from the sea level, their edge made uneven by `rough` (0 to 1). (D8008) Mountain range and
 * Hills build land along the line, with ridges and valleys of their own by `detail` (0 to 1); the same stroke gives
 * the same land every time. (D8013) The same routine as a stroke drawn live.
 */
export function sculptGround(world: World, spaceId: string, o: StrokeAsk & { points: Array<[number, number]> }) {
  const st = beginStroke(world, spaceId, o);
  if (!st) throw new Error('This map has no ground yet.');
  for (const p of o.points) strokeTo(st, p);
  return commitStroke(world, spaceId, st);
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

/** (D8020) An island's ground by how far out a place is (0.5: the middle of an edge) and the coast's wandering there: beyond the coast it falls faster and faster, wandering with it, so the sea is all round. */
const island = (d: number, wob: number): number => { const t = Math.max(0, d - 0.4 - 0.3 * wob); return 0.4 - d + wob - 25 * t * t; };
/** Heights made by a recipe for the whole map (`relief` metres from the lowest to the highest hills). */
export function recipeHeights(hs: Pick<Heights, 'cols' | 'rows' | 'cell'>, recipe: GroundRecipe, seed: number, relief: number, base: number, sea: number): Float32Array {
  const { cols, rows } = hs, h = new Float32Array(cols * rows);
  // Features about a fifth of the map across (in cells), whatever its size.
  const size = Math.max(cols, rows) / 4.5;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u = c / (cols - 1), v = r / (rows - 1);
    let z: number;
    const n = fbm(c, r, size, seed, 6);
    // (D8012) Land with ridges and valleys, not soft lumps: ridged noise, bent, where a broad wave says there are heights; plains between.
    const rg = recipe === 'even' ? 0 : ridged(c + fbm(c, r, size * 0.5, seed + 91, 3) * size * 0.18, r + fbm(c, r, size * 0.5, seed + 92, 3) * size * 0.18, size * 0.55, seed + 5, 4);
    if (recipe === 'even') z = base;
    else if (recipe === 'hills') z = base + relief * (0.5 + 0.5 * n) * (0.7 + 0.3 * rg);
    else if (recipe === 'mountains') { const m = Math.max(0, Math.min(1, 0.5 + 1.6 * fbm(c, r, size * 1.7, seed + 11, 3))), ms = m * m * (3 - 2 * m); z = base + relief * (0.1 * (0.5 + 0.5 * n) + 0.9 * ms * (0.15 + 0.85 * rg)); }
    else if (recipe === 'valley') {
      const across = v - 0.5 - 0.15 * fbm(c, 0, size * 1.5, seed + 9, 3);
      z = base + relief * (0.15 + 0.85 * Math.min(1, Math.abs(across) * 2.4)) * (0.65 + 0.35 * (0.5 + 0.5 * n));
    } else {
      // Distance inland from the sea's side (0 at the coast's middle line), the coast wandering.
      const wob = 0.08 * fbm(recipe === 'coast-east' || recipe === 'coast-west' ? r : c, 0, size, seed + 3, 4);
      const inland = recipe === 'coast-south' ? 0.82 - v + wob : recipe === 'coast-north' ? v - 0.18 + wob : recipe === 'coast-east' ? 0.82 - u + wob : recipe === 'coast-west' ? u - 0.18 + wob
        // (D8020) The island by the map's own shape (an oval on a map that is not square), and the sea sure at
        // the edge (it falls by the same oval and the coast's wandering, not by the distance to the frame: that showed
        // in the sea as a frame): by the width alone it ran off the top and bottom of a map wider than about 4 to 3.
        : island(Math.hypot(u - 0.5, v - 0.5), 0.1 * n + 0.025 * fbm(c, r, size / 5, seed + 21, 4));
      const land = Math.max(-1, Math.min(1, inland * 6));
      z = sea + (land > 0 ? (relief * 0.06 + relief * (0.3 * (0.5 + 0.5 * n) + 0.7 * rg) * Math.min(1, land * 1.6)) * Math.min(1, land * 4) : land * relief * 0.6);
    }
    h[r * cols + c] = z;
  }
  return h;
}
/** (D8068) The grid a recipe was made on, as a map's record of its land keeps it. */
export const gridAt = (hs: Heights): Pick<MadeLand, 'x0' | 'y0' | 'cell' | 'cols' | 'rows'> => ({ x0: hs.x0, y0: hs.y0, cell: hs.cell, cols: hs.cols, rows: hs.rows });
/** (D8068) The whole ground made anew (within a step): how it was made is kept (null: from elsewhere), it counts as made at the map's size now, and what was known of ground beyond it is let go. */
function wholeLand(tx: Tx, spaceId: string, hs: Heights, maker: LandMaker | null): void {
  const sp = tx.world.get('map_space', spaceId)!, st = worldSettings(sp) as { flat?: { ground?: Record<string, unknown> } }, g = st.flat?.ground;
  if (!g) return;
  const { maker: _m, made: _a, finer: _f, known: _k, ...rest } = g;
  void _m; void _a; void _f; void _k;
  const c0 = hs.c0 ?? 0, r0 = hs.r0 ?? 0;
  tx.update('map_space', { ...sp, settings: JSON.stringify({ ...st, flat: { ...st.flat, ground: { ...rest, ...(rest.origin ? { known: [[c0, r0, c0 + hs.cols - 1, r0 + hs.rows - 1]] } : {}), ...(maker ? { maker } : {}) } } }) });
}
export function applyRecipe(world: World, spaceId: string, recipe: GroundRecipe, seed: number, relief: number, from: number | null = null) {
  const hs = heightsOf(world, spaceId), f = flatOf(world.get('map_space', spaceId));
  if (!hs || !f?.ground) throw new Error('This map has no ground yet.');
  const h = recipeHeights(hs, recipe, seed, relief, f.ground.base, f.ground.sea);
  const name = GROUND_RECIPES.find((x) => x.id === recipe)?.name ?? recipe;
  return run(world, `Ground: ${name}${fromText(from)}`, (tx) => {
    const now = from === null && easeGone(tx, spaceId) ? heightsOf(world, spaceId)! : hs;
    if (from === null) { fineGone(tx, spaceId); wholeLand(tx, spaceId, hs, recipe === 'even' ? { v: 1, recipe } : { v: 1, recipe, seed, relief, base: f.ground!.base, sea: f.ground!.sea, ...gridAt(hs) }); }
    if (recipe === 'even' && from === null && !datedOf(tx.world, spaceId)) { for (const t of tx.world.all('flat_tile')) if (t.space_id === spaceId) tx.remove('flat_tile', t.id); return; }
    writeTiles(tx, spaceId, now, h, [0, 0, hs.cols - 1, hs.rows - 1], from);
  });
}

/** Heights from a picture (grey levels, `grey` 0..1 row by row, `w` × `h`), from `low` to `high` metres. */
export function heightsFromPicture(world: World, spaceId: string, grey: Float32Array, w: number, ht: number, low: number, high: number, from: number | null = null) {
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
  return run(world, `Ground from a height picture${fromText(from)}`, (tx) => { const now = from === null && easeGone(tx, spaceId) ? heightsOf(world, spaceId)! : hs; if (from === null) { fineGone(tx, spaceId); wholeLand(tx, spaceId, hs, null); } writeTiles(tx, spaceId, now, h, [0, 0, hs.cols - 1, hs.rows - 1], from); });
}

// ------------------------------------------------------------------------------------------------ contours

/**
 * How far each cell of sea lies from the nearest land, metres (D631; chamfer 3-4 over the grid): land cells -1, so
 * that a contour of the result at a distance runs in the sea only. With no land at all: no contour is found.
 */
export function seaDistance(hs: Pick<Heights, 'cols' | 'rows' | 'cell' | 'h'>, sea: number): { h: Float32Array; max: number } {
  const { cols, rows, h } = hs, INF = 1e9, d = new Float32Array(cols * rows);
  for (let i = 0; i < d.length; i++) d[i] = h[i] >= sea ? 0 : INF;
  const at = (c: number, r: number, v: number, w: number) => { const n = d[r * cols + c] + w; return n < v ? n : v; };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let v = d[r * cols + c];
    if (v === 0) continue;
    if (c > 0) v = at(c - 1, r, v, 3);
    if (r > 0) { v = at(c, r - 1, v, 3); if (c > 0) v = at(c - 1, r - 1, v, 4); if (c < cols - 1) v = at(c + 1, r - 1, v, 4); }
    d[r * cols + c] = v;
  }
  for (let r = rows - 1; r >= 0; r--) for (let c = cols - 1; c >= 0; c--) {
    let v = d[r * cols + c];
    if (v === 0) continue;
    if (c < cols - 1) v = at(c + 1, r, v, 3);
    if (r < rows - 1) { v = at(c, r + 1, v, 3); if (c < cols - 1) v = at(c + 1, r + 1, v, 4); if (c > 0) v = at(c - 1, r + 1, v, 4); }
    d[r * cols + c] = v;
  }
  let max = 0;
  for (let i = 0; i < d.length; i++) { if (h[i] >= sea) d[i] = -1; else { d[i] = d[i] >= INF ? 1e7 : (d[i] / 3) * hs.cell; if (d[i] < 1e7 && d[i] > max) max = d[i]; } }
  return { h: d, max };
}


/**
 * Contour lines at every `interval` metres between the lowest and highest ground, by marching squares, joined
 * into polylines (plan metres, [x0, y0, x1, y1, …]). `stride`: cells taken together (coarser lines zoomed out).
 */
export function contourLines(hs: Heights, interval: number, stride = 1): Array<{ level: number; lines: number[][] }> {
  const out: Array<{ level: number; lines: number[][] }> = [];
  if (!(interval > 0)) return out;
  const s = Math.max(1, Math.floor(stride)), cols = Math.floor((hs.cols - 1) / s) + 1, rows = Math.floor((hs.rows - 1) / s) + 1;
  const H = hs.h, nC = hs.cols, nR = hs.rows;
  const first = Math.ceil(hs.min / interval) * interval;
  // The levels (the lowest ground itself has no line), each with the segments found for it.
  const levels: number[] = [];
  for (let level = first, k = 0; level <= hs.max && k < 400; level += interval, k++) levels.push(level);
  const segs: number[][] = levels.map(() => []);
  if (!levels.length) return out;
  // (D8014) One pass over the squares, each asked only for the levels that cross it: before, every level went over
  // the whole ground (a second on a region after every stroke). Each crossing of a level on a square's edge is a
  // point; each square's segments join two of them. The same lines as before, in the same order.
  const x0 = hs.x0 + 0.5 * hs.cell, y0 = hs.y0 - 0.5 * hs.cell, sc = s * hs.cell, L = levels.length;
  for (let r = 0; r < rows - 1; r++) {
    const ra = Math.min(nR - 1, r * s) * nC, rb = Math.min(nR - 1, (r + 1) * s) * nC;
    for (let c = 0; c < cols - 1; c++) {
      const ca = Math.min(nC - 1, c * s), cb = Math.min(nC - 1, (c + 1) * s);
      const a = H[ra + ca], b = H[ra + cb], d = H[rb + cb], e = H[rb + ca];
      const lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e);
      if (hi < first || lo === hi) continue;
      let i = Math.max(0, Math.floor((lo - first) / interval) - 1);
      for (; i < L && levels[i] <= hi; i++) {
        const level = levels[i];
        const k = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (d >= level ? 2 : 0) | (e >= level ? 1 : 0);
        if (k === 0 || k === 15) continue;
        const sg = segs[i];
        const tx = x0 + (c + (level - a) / (b - a || 1e-9)) * sc, ty = y0 - r * sc;                 // top
        const rx = x0 + (c + 1) * sc, ry = y0 - (r + (level - b) / (d - b || 1e-9)) * sc;           // right
        const bx = x0 + (c + (level - e) / (d - e || 1e-9)) * sc, by = y0 - (r + 1) * sc;           // bottom
        const lx = x0 + c * sc, ly = y0 - (r + (level - a) / (e - a || 1e-9)) * sc;                 // left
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
      }
    }
  }
  for (let i = 0; i < L; i++) { if (levels[i] === hs.min) continue; out.push({ level: levels[i], lines: joinSegments(segs[i]) }); }
  return out;
}

/** Segments [x0, y0, x1, y1, …] joined end to end into polylines. */
export function joinSegments(segs: number[]): number[][] {
  // (D8014) The ends are found by a number (to a centimetre) where the map is small enough for one to hold both of a
  // point's measures, else by a text as before: numbers are several times faster to look up.
  let far = 0;
  for (let i = 0; i < segs.length; i++) { const v = Math.abs(segs[i]); if (v > far) far = v; }
  const small = far * 100 < 3.3e7, M = 67108864;
  const key = small ? (x: number, y: number): number | string => (Math.round(x * 100) + 33554432) * M + (Math.round(y * 100) + 33554432) : (x: number, y: number): number | string => `${Math.round(x * 100)},${Math.round(y * 100)}`;
  const ends = new Map<number | string, number[]>();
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

/**
 * (D620) The contours' interval, in metres, on a map measured in `unitMetres` (a foot 0.3048: the box's unit, D619): the
 * one set, or one for the relief at a round number of that unit, so that a map in feet has its lines at 5, 10, 25 ft.
 */
export function contourIntervalOf(g: Pick<FlatGround, 'interval' | 'sea'>, hs: Pick<Heights, 'min' | 'max'> & Partial<Pick<Heights, 'h' | 'key'>>, unitMetres = 1): number {
  if (g.interval > 0) return g.interval;
  return autoInterval(reliefOf(hs, g.sea) / unitMetres) * unitMetres;
}

/**
 * (D8001, D8014) The height the land's colours run up to, set by the map's size alone: 3,000 m for a region of
 * 500 km, some 870 m for 40 km, some 270 m for a town of 4 km (147 times the root of the size in km; 100 m at
 * least). By the root, as the heights of made land go (`startRelief`), so that the same land has the same colours
 * at every size.
 */
export function heightScale(f: Pick<FlatSettings, 'width' | 'height'> & Partial<Pick<FlatSettings, 'ground'>>): number {
  // (D8064: by the size its land was made at, so that a change of the map's size recolours nothing.)
  const [w, h] = f.ground?.made ?? [f.width, f.height];
  return Math.max(100, Math.min(3000, 147 * Math.sqrt(Math.sqrt(w * h) / 1000)));
}

const reliefs = new Map<string, number>();
/**
 * (D8001) The relief most of the map has: from the height 2 in 100 cells lie under to the one 2 in 100 lie over
 * (the sea level between them counted in). One new peak or pit, which the whole range from lowest to highest
 * followed, leaves it as it was: so the lines of the rest of the map stay.
 */
export function reliefOf(hs: Pick<Heights, 'min' | 'max'> & Partial<Pick<Heights, 'h' | 'key'>>, sea: number): number {
  const whole = Math.max(hs.max, sea) - Math.min(hs.min, sea);
  if (!hs.h || !hs.key || hs.h.length < 400 || !(hs.max > hs.min)) return whole;
  const k = `${hs.key}|${sea}`, was = reliefs.get(k);
  if (was !== undefined) return was;
  const bins = new Uint32Array(512), step = Math.max(1, Math.floor(hs.h.length / 200000)), span = hs.max - hs.min;
  let count = 0;
  for (let i = 0; i < hs.h.length; i += step) { bins[Math.min(511, Math.floor(((hs.h[i] - hs.min) / span) * 512))]++; count++; }
  const at = (q: number) => { let acc = 0; for (let b = 0; b < 512; b++) { acc += bins[b]; if (acc >= q * count) return hs.min + ((b + 0.5) / 512) * span; } return hs.max; };
  const out = Math.max(1, Math.max(at(0.98), sea) - Math.min(at(0.02), sea));
  if (reliefs.size > 40) reliefs.clear();
  reliefs.set(k, out);
  return out;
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
  const drop = Math.max(1, 0.03 * reliefOf(hs, hs.min)), owner = new Int32Array(n * hs.rows), far = 8 * R, kept: typeof out = [];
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
  // (D8066) Where the ground is kept finer than its cells: the top itself, as it was marked before the map grew.
  if (hs.kept) for (const p of kept) {
    const st = finestCell(hs), x = p.x, y = p.y, m = Math.round(hs.cell / st);
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) { const u = x - hs.cell / 2 + (a + 0.5) * st, v = y - hs.cell / 2 + (b + 0.5) * st, h = heightAt(hs, u, v); if (h > p.h || (!a && !b)) { p.x = u; p.y = v; p.h = h; } }
  }
  return kept;
}

// ------------------------------------------------------------------------------------------------ water on the ground

/** (D8070) The way water runs from a place, and rivers that end in the map's waters: `flat-river.ts`. */
export { downhill } from './flat-river.ts';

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

// ------------------------------------------------------------------------------------------------ water that fits the ground (D8011)

const misfitCache = new WeakMap<World, { key: string; spaceId: string; out: Misfit[] }>();
/** A lake or river the ground no longer fits: where, and by how many metres. */
export interface Misfit { id: string; kind: 'lake' | 'river'; at: [number, number]; by: number }
export type Water = { id: string; kind: string; geom: number[]; props: Record<string, unknown>; /** (D8074) A river: the height of the water it runs into: its bed goes no lower. */ least?: number };
const ringHas = (g: number[], x: number, y: number): boolean => {
  let inside = false;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if ((g[i + 1] > y) !== (g[j + 1] > y) && x < ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]) inside = !inside;
  return inside;
};
/** (D8075) The dead straight stretches of a shore along the map's rows or columns, ten cells and a twelfth of it long or longer: where an edge of the map cut it. Each by its two ends, in the shore's order. */
export function shoreCuts(g: readonly number[], cell: number): Array<[number, number, number, number]> {
  const n = g.length / 2, out: Array<{ i: number; cut: [number, number, number, number] }> = [];
  let round = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) round += Math.hypot(g[i * 2] - g[j * 2], g[i * 2 + 1] - g[j * 2 + 1]);
  for (const q of [0, 1]) for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < i + n && Math.abs(g[((j + 1) % n) * 2 + q] - g[i * 2 + q]) <= 0.25 * cell) j++;
    const b = j % n, cut: [number, number, number, number] = [g[i * 2], g[i * 2 + 1], g[b * 2], g[b * 2 + 1]];
    if (j > i && Math.hypot(cut[2] - cut[0], cut[3] - cut[1]) >= Math.max(10 * cell, round / 12)) { out.push({ i, cut }); i = j; } else i++;
  }
  return out.sort((a, b) => a.i - b.i).map((x) => x.cut);
}
/** A lake's water level: the lowest ground along its shore (D8074: where an edge of the map cuts it or did, that is no shore). */
export function lakeLevel(hs: Heights, g: readonly number[]): number {
  let lo = Infinity, all = Infinity;
  const cuts = shoreCuts(g, finestCell(hs)), m = 2 * finestCell(hs), cutAt = (x: number, y: number) => cuts.some((c) => x >= Math.min(c[0], c[2]) - m && x <= Math.max(c[0], c[2]) + m && y >= Math.min(c[1], c[3]) - m && y <= Math.max(c[1], c[3]) + m);
  for (let i = 0; i < g.length; i += 2) { const z = heightAt(hs, g[i], g[i + 1]), c = cellX(hs, g[i]), r = cellY(hs, g[i + 1]); if (z < all) all = z; if (z < lo && c >= 0 && r >= 0 && c <= hs.cols - 1 && r <= hs.rows - 1 && !cutAt(g[i], g[i + 1])) lo = z; }
  return lo < Infinity ? lo : all;
}
/** The cells of a ring's box, at most some 60 each way when only looked at (`all`: every cell). */
function eachInRing(hs: Heights, g: number[], all: boolean, f: (c: number, r: number) => void): void {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); }
  const ca = Math.max(0, Math.floor(cellX(hs, x0))), cb = Math.min(hs.cols - 1, Math.ceil(cellX(hs, x1))), ra = Math.max(0, Math.floor(cellY(hs, y1))), rb = Math.min(hs.rows - 1, Math.ceil(cellY(hs, y0)));
  const st = all ? 1 : Math.max(1, Math.ceil(Math.max(cb - ca, rb - ra) / 60));
  for (let r = ra; r <= rb; r += st) for (let c = ca; c <= cb; c += st) if (ringHas(g, planX(hs, c), planY(hs, r))) f(c, r);
}
/** (D8066) The size of the finest cells the ground is kept at, metres. */
export const finestCell = (hs: Heights): number => hs.cell / (hs.kept ? hs.kept[hs.kept.length - 1].f : 1);
/** A river's line in steps of a cell, to the sea. */
function riverSteps(hs: Heights, g: number[], sea: number): number[] {
  const out: number[] = [];
  let land = false;
  for (let i = 0; i + 2 < g.length; i += 2) {
    const n = Math.max(1, Math.ceil(Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1]) / finestCell(hs)));
    for (let k = i ? 1 : 0; k <= n; k++) { const x = g[i] + ((g[i + 2] - g[i]) * k) / n, y = g[i + 1] + ((g[i + 3] - g[i + 1]) * k) / n, wet = heightAt(hs, x, y) < sea; if (wet && land) return out; if (!wet) land = true; out.push(x, y); }
  }
  return out;
}
/** How far a lake or river is from fitting the ground, metres (0: it fits), and where it is worst. */
function misfitOf(hs: Heights, t: Water, sea: number): { at: [number, number]; by: number } {
  let worst = 0, at: [number, number] = [t.geom[0], t.geom[1]];
  if (t.kind === 'lake' && t.geom.length >= 6) {
    const level = lakeLevel(hs, t.geom);
    if (hs.kept) {
      // (D8066) The cells are larger than the shore's: the ground is read at places inside it.
      const g = t.geom;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); }
      const st = Math.max(finestCell(hs), Math.max(x1 - x0, y1 - y0) / 60);
      for (let y = y1 - st / 2; y > y0; y -= st) for (let x = x0 + st / 2; x < x1; x += st) if (ringHas(g, x, y)) { const d = heightAt(hs, x, y) - level; if (d > worst) { worst = d; at = [x, y]; } }
    } else eachInRing(hs, t.geom, false, (c, r) => { const d = hs.h[r * hs.cols + c] - level; if (d > worst) { worst = d; at = [planX(hs, c), planY(hs, r)]; } });
  } else if (t.kind === 'river' && t.geom.length >= 4) {
    const st = riverSteps(hs, t.geom, sea);
    let low = Infinity;
    for (let i = 0; i < st.length; i += 2) { const z = heightAt(hs, st[i], st[i + 1]); if (z < low) low = z; else if (z - low > worst) { worst = z - low; at = [st[i], st[i + 1]]; } }
  }
  return { at, by: worst };
}
/** The ground a lake or river needs, taken from `hs` and written into `h`: under a lake a level floor a little below its water; along a river a bed that never climbs. Gives the cells changed. */
function bedInto(hs: Heights, h: Float32Array, t: Water, sea: number, tol: number): CellBox | null {
  const n = hs.cols;
  let a = n, b = -1, d0 = hs.rows, d1 = -1;
  const put1 = (i: number, c: number, r: number, v: number) => { h[i] = v; if (c < a) a = c; if (c > b) b = c; if (r < d0) d0 = r; if (r > d1) d1 = r; };
  if (t.kind === 'lake') {
    const floor = lakeLevel(hs, t.geom) - tol * 0.2;
    eachInRing(hs, t.geom, true, (c, r) => { if (h[r * n + c] > floor) put1(r * n + c, c, r, floor); });
  } else {
    const st = riverSteps(hs, t.geom, sea), rc = Math.max(2, (Number(t.props.mouth ?? 12) * 2) / hs.cell);
    let floor = Infinity;
    for (let i = 0; i < st.length; i += 2) {
      floor = Math.max(t.least ?? -Infinity, Math.min(floor, heightAt(hs, st[i], st[i + 1])));
      const cx = cellX(hs, st[i]), cy = cellY(hs, st[i + 1]);
      for (let r = Math.max(0, Math.floor(cy - rc)); r <= Math.min(hs.rows - 1, Math.ceil(cy + rc)); r++) for (let c = Math.max(0, Math.floor(cx - rc)); c <= Math.min(n - 1, Math.ceil(cx + rc)); c++) {
        const d = Math.hypot(c - cx, r - cy) / rc;
        if (d >= 1) continue;
        const want = floor + (hs.h[r * n + c] - floor) * (1 - fall(d));
        if (want < h[r * n + c]) put1(r * n + c, c, r, want);
      }
    }
  }
  return b < 0 ? null : [a, d0, b, d1];
}
/** How far a lake or river may miss the ground before it is said, metres of height: a 150th of the heights the map's colours run to, 1 m at least. */
export const waterTol = (f: Pick<FlatSettings, 'width' | 'height' | 'ground'>) => Math.max(1, heightScale(f) / 150);
/**
 * (D8060) After a stroke that changed the cells of `box` (`was`: the ground before it, `h`: after it): the lakes and
 * rivers it touched that no longer fit the ground, or fit it worse than before, have the ground fitted to them in `h`.
 * One that did not fit before and is no worse stays as it is; so does a lake whose shore the sea has reached.
 */
function waterBeds(f: FlatSettings, was: Heights, h: Float32Array, box: CellBox, sea: number, waters: readonly Water[]): CellBox | null {
  const tol = waterTol(f);
  let now: Heights | null = null, out: CellBox | null = null;
  for (const t of waters) {
    if (!(t.kind === 'lake' ? t.geom.length >= 6 : t.kind === 'river' && t.geom.length >= 4)) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < t.geom.length; i += 2) { const x = t.geom[i], y = t.geom[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (cellX(was, x1) < box[0] || cellX(was, x0) > box[2] || cellY(was, y0) < box[1] || cellY(was, y1) > box[3]) continue;
    now ??= { ...was, h: new Float32Array(h) };
    let by = misfitOf(now, t, sea).by;
    if (by <= tol || by <= misfitOf(was, t, sea).by + 0.1 * tol || (t.kind === 'lake' && lakeLevel(now, t.geom) < sea)) continue;
    // (Through high new land one pass leaves some of it standing in the bed.)
    for (let pass = 0; pass < 3 && by > tol; pass++) {
      out = over(out, bedInto(now, h, t, sea, tol));
      now = { ...was, h: new Float32Array(h) };
      by = misfitOf(now, t, sea).by;
    }
  }
  return out;
}
/** (D8074) The hollows on a river's way that lie lower than the lake it runs into, filled up to its water as rivers fill them (all but level; nothing where one is open to the sea). Gives the cells changed. */
function fillHollows(hs: Heights, h: Float32Array, t: Water, lake: number[], sea: number, tol: number): CellBox | null {
  const n = hs.cols, least = t.least!, st = riverSteps(hs, t.geom, sea), seen = new Uint8Array(h.length), stack: number[] = [], all: number[] = [];
  eachInRing(hs, lake, true, (c, r) => { seen[r * n + c] = 1; });
  for (let i = 0; i < st.length; i += 2) {
    const c = Math.max(0, Math.min(n - 1, Math.round(cellX(hs, st[i])))), r = Math.max(0, Math.min(hs.rows - 1, Math.round(cellY(hs, st[i + 1])))), k = r * n + c;
    if (!seen[k] && h[k] < least) { seen[k] = 1; stack.push(k); }
  }
  let box: CellBox | null = null;
  while (stack.length) {
    const i = stack.pop()!, c = i % n, r = (i - c) / n;
    if (h[i] < sea || all.length > 0.1 * h.length) return null;
    all.push(i); box = over(box, [c, r, c, r]);
    for (const j of [c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < h.length && !seen[j] && h[j] < least) { seen[j] = 1; stack.push(j); }
  }
  for (const i of all) h[i] = least - Math.min(0.4 * tol, 0.1 * (least - h[i]));
  return box;
}
/**
 * (D8071) The ground for a river that has just found its way: where it would have to climb out of a hollow by more than it
 * may, its bed is cut through the rise, as for a river under a stroke. `cut`: the valley already cut along it. Null:
 * nothing of the ground changes.
 */
export function riverBed(world: World, spaceId: string, t: Water, cut: { h: Float32Array; box: CellBox; hs: Heights } | null = null): { h: Float32Array; box: CellBox; hs: Heights } | null {
  const hs = cut?.hs ?? heightsOf(world, spaceId), f = flatOf(world.get('map_space', spaceId));
  if (!hs || !f?.ground) return cut;
  const tol = waterTol(f), sea = seaNow(f.ground), h = cut?.h ?? new Float32Array(hs.h);
  let box = cut?.box ?? null, now: Heights = { ...hs, h: new Float32Array(h) };
  // (Into a lake it runs down to the water, not to the lake's bed, which would open its shore.)
  if (t.kind === 'river') {
    const ex = t.geom[t.geom.length - 2], ey = t.geom[t.geom.length - 1], lake = thingsOf(world, spaceId).find((l) => l.kind === 'lake' && l.geom.length >= 6 && ringHas(l.geom, ex, ey));
    if (lake) {
      t = { ...t, least: lakeLevel(hs, lake.geom) };
      const filled = misfitOf(now, t, sea).by > tol ? fillHollows(now, h, t, lake.geom, sea, tol) : null;
      if (filled) { box = over(box, filled); now = { ...hs, h: new Float32Array(h) }; }
    }
  }
  for (let pass = 0; pass < 3 && misfitOf(now, t, sea).by > tol; pass++) { const b = bedInto(now, h, t, sea, tol); if (!b) break; box = over(box, b); now = { ...hs, h: new Float32Array(h) }; }
  return box ? { h, box, hs } : null;
}
/**
 * (D8011) The lakes and rivers the ground does not fit: a lake with ground inside it standing above its water (it
 * lies on a slope), a river that would have to climb. By more than `tol` metres (a 150th of the heights the map's
 * colours run to, 1 m at least). Nothing is changed: the user's waters stay theirs.
 */
export function waterMisfits(world: World, spaceId: string, waters: readonly Water[]): Misfit[] {
  const hs = heightsOf(world, spaceId), f = flatOf(world.get('map_space', spaceId));
  if (!hs || !f?.ground) return [];
  // (Kept while neither the ground nor the things change: it is asked for at every drawing of the Water step.)
  const key = `${hs.key}|${f.ground.sea}|${world.tableRevision('flat_thing')}|${world.tableRevision('flat_chunk')}|${waters.length}`, was = misfitCache.get(world);
  if (was && was.key === key && was.spaceId === spaceId) return was.out;
  const tol = waterTol(f), sea = f.ground.sea, out: Misfit[] = [];
  misfitCache.set(world, { key, spaceId, out });
  for (const t of waters) {
    if (t.kind !== 'lake' && t.kind !== 'river') continue;
    const m = misfitOf(hs, t, sea);
    if (m.by > tol) out.push({ id: t.id, kind: t.kind, at: m.at, by: m.by });
  }
  return out;
}
/**
 * (D8011) The ground fitted to those waters, one step of Undo: under a lake a level floor a little below its water;
 * along a river a bed that never climbs, as wide as the river at its mouth twice over (two cells at least).
 */
export function fitGroundToWater(world: World, spaceId: string, waters: readonly Water[], from: number | null = null) {
  const hs = heightsOf(world, spaceId), f = flatOf(world.get('map_space', spaceId));
  if (!hs || !f?.ground) throw new Error('This map has no ground yet.');
  const bad = new Set(waterMisfits(world, spaceId, waters).map((m) => m.id)), h = new Float32Array(hs.h), tol = waterTol(f);
  for (const t of waters) if (bad.has(t.id)) bedInto(hs, h, t, f.ground.sea, tol);
  return run(world, `Fit the ground to ${bad.size === 1 ? 'a water' : `${bad.size} waters`}${fromText(from)}`, (tx) => writeTiles(tx, spaceId, hs, h, [0, 0, hs.cols - 1, hs.rows - 1], from));
}
