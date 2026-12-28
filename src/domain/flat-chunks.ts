// A flat map's things kept by the square kilometre (D391): what is made in great numbers (the buildings, streets and
// lots of a city) is not kept a row each, which two million buildings would not survive (measured: 1.6 GB in memory,
// a project file read as one text of half a gigabyte), but together in one row for each square kilometre of the
// plan, written short. A thing kept so is a thing like any other: it has an id, a layer, a name and properties, and
// is chosen, changed and deleted singly; only where it is written differs. Nothing here knows what the things mean.
import type { World, Tx } from '../world-model/world.ts';
import type { FlatChunkRow } from '../world-model/schema.ts';
import type { Thing, FlatKind } from './flat.ts';
import { BUILT_N, builtHeight, builtWeight, farLine, layBuilt, packBuilt, unpackBuilt } from './flat-built.ts';

/** The side of a square of the plan whose things are kept together, metres. */
export const CHUNK_M = 1000;
/** The kinds as they are numbered in a square's text (never reorder: kept projects use these numbers). */
const KINDS: FlatKind[] = ['building', 'road', 'area', 'river', 'lake', 'symbol', 'name', 'picture'];

/** What is known of a square without reading its things: how many, where, on which layers, of which sorts. */
export interface ChunkHead {
  /** Something in the square has a year built or gone (D393). */
  years?: 1;
  /** The years its things are built or gone in, each once, rising (D429; a square written before has `years` alone). */
  ys?: number[];
  /** How many things. */
  n: number;
  /** The number the next thing put here gets (numbers are never used twice, so an id always means the same thing). */
  next: number;
  /** The box of its things' points, plan metres [west, south, east, north]. */
  box: [number, number, number, number];
  /** Things on each layer. */
  layers: Record<string, number>;
  /** Things of each sort ("building/house", "road/street", "area/wood"), for the legend and the lists. */
  sorts: Record<string, number>;
  /** (D8052) How built it is, as a small picture (`flat-built.ts`); its main lines by kind, metres from its south-west corner; 1: something in it is gone in some year; the tallest height kept in it, m. A square written before has none of them: `builtOf` and `mainsOf` then read its things. */
  b?: string; m?: Record<string, number[][]>; g?: 1; h?: number;
  /** (D8040) All in it was made by this one city and is still its own: nothing of it need be read to know what stands there of others. */
  own?: string;
}
/** A square's things as written: the layers and the properties named once, then each thing in numbers. */
interface ChunkData { L: string[]; P: string[]; t: Array<Array<number | string>> }

export const chunkId = (spaceId: string, i: number, j: number) => `${spaceId}:${i}:${j}`;
/** Whether an id is of a thing kept in a square (`<square>#<number>`). */
export const isPackedId = (id: string) => id.includes('#');
const tile = (v: number) => Math.floor(v / CHUNK_M);
/** The sort of a thing, as the heads count them. */
export const sortOf = (t: { kind: string; props: Record<string, unknown> }) => (t.kind === 'building' || t.kind === 'road' ? `${t.kind}/${String(t.props.cls ?? '')}` : t.kind === 'area' ? `area/${String(t.props.cover ?? '')}` : t.kind);

const heads = new WeakMap<FlatChunkRow, ChunkHead>();
export function headOf(row: FlatChunkRow): ChunkHead {
  let h = heads.get(row);
  if (!h) {
    try { h = JSON.parse(row.head) as ChunkHead; } catch { h = { n: 0, next: 1, box: [0, 0, 0, 0], layers: {}, sorts: {} }; }
    heads.set(row, h);
  }
  return h;
}

const lists = new WeakMap<World, { rev: number; by: Map<string, FlatChunkRow[]> }>();
/** The squares of a flat map that hold things (the same list until one changes). */
export function chunksOf(world: World, spaceId: string): readonly FlatChunkRow[] {
  const rev = world.tableRevision('flat_chunk');
  let c = lists.get(world);
  if (!c || c.rev !== rev) {
    const by = new Map<string, FlatChunkRow[]>();
    for (const r of world.rows('flat_chunk')) { let l = by.get(r.space_id); if (!l) by.set(r.space_id, (l = [])); l.push(r); }
    lists.set(world, (c = { rev, by }));
  }
  return c.by.get(spaceId) ?? [];
}
const meets = (a: readonly number[], b: readonly number[]) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
/** The squares with a thing in a box of the plan (metres). */
export function chunksIn(world: World, spaceId: string, box: readonly [number, number, number, number]): FlatChunkRow[] {
  return chunksOf(world, spaceId).filter((r) => meets(headOf(r).box, box));
}

// The things of the squares read last (a square of 800 houses is read in about a millisecond, so few are kept).
const KEEP = 360;
const read = new Map<FlatChunkRow, Thing[]>();
/** A square's things (read from its text once, then kept while it is among the last few hundred asked for). */
export function chunkThings(row: FlatChunkRow): readonly Thing[] {
  const kept = read.get(row);
  if (kept) { read.delete(row); read.set(row, kept); return kept; }
  const out: Thing[] = [];
  let d: ChunkData;
  try { d = JSON.parse(row.data) as ChunkData; } catch { d = { L: [], P: [], t: [] }; }
  const props = d.P.map((p) => { try { return Object.freeze(JSON.parse(p)) as Record<string, unknown>; } catch { return {}; } });
  const ox = row.i * CHUNK_M, oy = row.j * CHUNK_M;
  for (const a of d.t) {
    const geom: number[] = [];
    let x = 0, y = 0;
    for (let k = 5; k + 1 < a.length; k += 2) { x += a[k] as number; y += a[k + 1] as number; geom.push(ox + x / 100, oy + y / 100); }
    out.push({ id: `${row.id}#${a[0]}`, kind: KINDS[a[1] as number] ?? 'building', layer: d.L[a[2] as number] ?? '', props: props[a[3] as number] ?? {}, name: typeof a[4] === 'string' ? a[4] : '', geom, seq: a[0] as number });
  }
  read.set(row, out);
  if (read.size > KEEP) for (const k of read.keys()) { read.delete(k); if (read.size <= KEEP) break; }
  return out;
}

/**
 * A square as seen from far: each building as a speck (its middle, and a box of its true area), in lists by layer and
 * properties, and every other thing as it is. Read straight from the square's text without making a thing of each
 * building (a third of the time), and kept while the square is the same: all of a city's are some 40 MB.
 */
export interface ChunkFar { specks: Array<{ layer: string; props: Record<string, unknown>; at: Float32Array }>; rest: Thing[] }
const fars = new WeakMap<FlatChunkRow, ChunkFar>();
export function chunkFar(row: FlatChunkRow): ChunkFar {
  let far = fars.get(row);
  if (far) return far;
  let d: ChunkData;
  try { d = JSON.parse(row.data) as ChunkData; } catch { d = { L: [], P: [], t: [] }; }
  const props = d.P.map((p) => { try { return Object.freeze(JSON.parse(p)) as Record<string, unknown>; } catch { return {}; } });
  const ox = row.i * CHUNK_M, oy = row.j * CHUNK_M, rest: Thing[] = [];
  const lists = new Map<number, number[]>();
  for (const a of d.t) {
    if (a[1] !== 0) {
      const geom: number[] = [];
      let x = 0, y = 0;
      for (let k = 5; k + 1 < a.length; k += 2) { x += a[k] as number; y += a[k + 1] as number; geom.push(ox + x / 100, oy + y / 100); }
      rest.push({ id: `${row.id}#${a[0]}`, kind: KINDS[a[1] as number] ?? 'building', layer: d.L[a[2] as number] ?? '', props: props[a[3] as number] ?? {}, name: typeof a[4] === 'string' ? a[4] : '', geom, seq: a[0] as number });
      continue;
    }
    let x = 0, y = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, area = 0, fx = 0, fy = 0, px = 0, py = 0;
    for (let k = 5; k + 1 < a.length; k += 2) {
      x += a[k] as number; y += a[k + 1] as number;
      if (k === 5) { fx = x; fy = y; } else area += px * y - x * py;
      px = x; py = y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    area = Math.abs(area + px * fy - fx * py) / 2;
    const w = x1 - x0, h = y1 - y0, s = w > 0 && h > 0 ? Math.sqrt(Math.min(1, area / (w * h))) : 1;
    const key = (a[2] as number) * 65536 + (a[3] as number);
    let l = lists.get(key);
    if (!l) lists.set(key, (l = []));
    l.push(ox + (x0 + x1) / 200, oy + (y0 + y1) / 200, (w * s) / 100, (h * s) / 100);
  }
  far = { specks: [...lists].map(([key, l]) => ({ layer: d.L[Math.floor(key / 65536)] ?? '', props: props[key % 65536] ?? {}, at: Float32Array.from(l) })), rest };
  fars.set(row, far);
  return far;
}

/** Forget the things read (a side thread is given every square anew: it need keep none). */
export const forgetThings = (): void => { read.clear(); };

const noYears: readonly number[] = [];
const yearsOf = new WeakMap<FlatChunkRow, readonly number[]>();
/** The years in which something of a square is built or gone, each once, rising: between two of them it looks the same (D429). */
export function chunkYears(row: FlatChunkRow): readonly number[] {
  const h = headOf(row);
  if (!h.years) return noYears;
  if (h.ys) return h.ys;
  let ys = yearsOf.get(row);
  if (!ys) {
    // (A square written before the years were listed in its head: read from its things' properties.)
    const set = new Set<number>();
    for (const p of chunkAsk(row).props) { if (typeof p.built === 'number') set.add(p.built); if (typeof p.gone === 'number') set.add(p.gone); }
    yearsOf.set(row, (ys = [...set].sort((p, q) => p - q)));
  }
  return ys;
}
/** How many of some rising years have come by a year: the same number, the same things standing. */
export function yearBand(years: readonly number[], year: number | null): number {
  if (year === null) return 0;
  let lo = 0, hi = years.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (years[mid] <= year) lo = mid + 1; else hi = mid; }
  return lo;
}

/**
 * A square for asking about its things (D429): their sorts, layers, properties and names in columns, read straight
 * from the square's text without making a thing of each, and kept while the square is the same (some 11 bytes a
 * thing: all of a city of two million, 25 MB). Things stand in it in the order `chunkThings` gives them.
 */
export interface ChunkAsk {
  n: number;
  /** Each thing's sort (its place in `CHUNK_KINDS`), its layer (in `layers`), its properties (in `props`) and its number (its id is `<square>#<number>`). */
  kind: Uint8Array; layer: Uint16Array; prop: Uint32Array; seq: Uint32Array;
  layers: string[]; props: Array<Record<string, unknown>>;
  /** The names of the things that have one, by their place. */
  names: Map<number, string>;
}
export const CHUNK_KINDS: readonly FlatKind[] = KINDS;
const asks = new WeakMap<FlatChunkRow, ChunkAsk>();
export function chunkAsk(row: FlatChunkRow): ChunkAsk {
  let ask = asks.get(row);
  if (ask) return ask;
  let d: ChunkData;
  try { d = JSON.parse(row.data) as ChunkData; } catch { d = { L: [], P: [], t: [] }; }
  const n = d.t.length;
  ask = { n, kind: new Uint8Array(n), layer: new Uint16Array(n), prop: new Uint32Array(n), seq: new Uint32Array(n), layers: d.L, names: new Map(),
    props: d.P.map((p) => { try { return Object.freeze(JSON.parse(p)) as Record<string, unknown>; } catch { return {}; } }) };
  // (A layer or properties the text does not name: none, as `chunkThings` reads them.)
  const noLayer = ask.layers.length, noProps = ask.props.length;
  ask.layers = [...ask.layers, '']; ask.props.push({});
  for (let i = 0; i < n; i++) {
    const a = d.t[i], k = a[1] as number, l = a[2] as number, p = a[3] as number;
    ask.seq[i] = a[0] as number;
    ask.kind[i] = KINDS[k] ? k : 0;
    ask.layer[i] = d.L[l] !== undefined ? l : noLayer;
    ask.prop[i] = p >= 0 && p < noProps ? p : noProps;
    if (typeof a[4] === 'string' && a[4]) ask.names.set(i, a[4]);
  }
  asks.set(row, ask);
  return ask;
}
/**
 * A square's shapes one after another, in the order of `chunkThings`, without making a thing of each: `fn` gets each
 * thing's place and its points in an array that is used again for the next (copy it to keep it).
 */
export function eachShape(row: FlatChunkRow, fn: (i: number, geom: number[]) => void): void {
  let d: ChunkData;
  try { d = JSON.parse(row.data) as ChunkData; } catch { return; }
  const ox = row.i * CHUNK_M, oy = row.j * CHUNK_M, geom: number[] = [];
  for (let i = 0; i < d.t.length; i++) {
    const a = d.t[i];
    geom.length = 0;
    let x = 0, y = 0;
    for (let k = 5; k + 1 < a.length; k += 2) { x += a[k] as number; y += a[k + 1] as number; geom.push(ox + x / 100, oy + y / 100); }
    fn(i, geom);
  }
}

/** A building laid over the square's picture of how built it is: its box and its true area. */
function lay(v: Float32Array, g: readonly number[], ox: number, oy: number, props: Record<string, unknown>): void {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, area = 0;
  for (let k = 0, n = g.length; k + 1 < n; k += 2) {
    const q = (k + 2) % n; area += g[k] * g[q + 1] - g[q] * g[k + 1];
    if (g[k] < x0) x0 = g[k]; if (g[k] > x1) x1 = g[k]; if (g[k + 1] < y0) y0 = g[k + 1]; if (g[k + 1] > y1) y1 = g[k + 1];
  }
  area = Math.abs(area) / 2;
  layBuilt(v, x0 - ox, y0 - oy, x1 - ox, y1 - oy, area, builtWeight(builtHeight(props, area)));
}
/** A line's points for the far picture: whole metres from the square's corner, those nearer than 8 m to the last left out. */
function farPoints(g: readonly number[], ox: number, oy: number): number[] {
  const out: number[] = [];
  for (let k = 0; k + 1 < g.length; k += 2) {
    const x = Math.round(g[k] - ox), y = Math.round(g[k + 1] - oy), n = out.length;
    if (n && k + 3 < g.length && Math.hypot(x - out[n - 2], y - out[n - 1]) < 8) continue;
    out.push(x, y);
  }
  return out;
}

/** Whether a square's own pictures (`builtOf`, `mainsOf`) are what a year shows: nothing in it still to come, nothing gone. */
export function wholeIn(row: FlatChunkRow, year: number | null): boolean {
  const h = headOf(row);
  if (!h.years || year === null) return true;
  const ys = chunkYears(row);
  return !h.g && !!h.b && year >= ys[ys.length - 1];
}
const builts = new WeakMap<FlatChunkRow, Uint8Array>();
/** How built a square is, cell by cell (0 to 15): from its head, without its buildings being read; from them for a square written before. */
export function builtOf(row: FlatChunkRow): Uint8Array {
  const h = headOf(row), kept = h.b === undefined ? null : unpackBuilt(h.b);
  if (kept) return kept;
  let v = builts.get(row);
  if (!v) builts.set(row, (v = builtFrom(chunkFar(row).specks, row.i, row.j)));
  return v;
}
/** How built a square is by specks of buildings (their middles and true boxes), those `keep` says. */
export function builtFrom(specks: ChunkFar['specks'], i: number, j: number): Uint8Array {
  const v = new Float32Array(BUILT_N * BUILT_N), ox = i * CHUNK_M, oy = j * CHUNK_M;
  for (const s of specks) for (let k = 0, at = s.at; k < at.length; k += 4) {
    const w = at[k + 2], h = at[k + 3], x = at[k] - ox, y = at[k + 1] - oy, area = w * h;
    layBuilt(v, x - w / 2, y - h / 2, x + w / 2, y + h / 2, area, builtWeight(builtHeight(s.props, area)));
  }
  return unpackBuilt(packBuilt(v))!;
}
/** A square's main lines by kind (metres from its south-west corner): from its head; from its things for a square written before. */
export function mainsOf(row: FlatChunkRow): Record<string, number[][]> {
  const h = headOf(row);
  if (h.b !== undefined) return h.m ?? {};
  let m = oldMains.get(row);
  if (!m) oldMains.set(row, (m = mainsFrom(chunkFar(row).rest, row.i, row.j)));
  return m;
}
const oldMains = new WeakMap<FlatChunkRow, Record<string, number[][]>>();
export function mainsFrom(things: readonly Thing[], i: number, j: number): Record<string, number[][]> {
  const m: Record<string, number[][]> = {};
  for (const t of things) if (t.kind === 'road' && farLine(t.props.cls)) (m[String(t.props.cls ?? '')] ??= []).push(farPoints(t.geom, i * CHUNK_M, j * CHUNK_M));
  return m;
}

/** A square's row from its things (null: none left). */
function write(spaceId: string, i: number, j: number, things: readonly Thing[], next: number): FlatChunkRow | null {
  if (!things.length) return null;
  const L: string[] = [], P: string[] = [], li = new Map<string, number>(), pi = new Map<string, number>();
  // (The same properties, as most houses of a street have, are the same object or the same text: written once.)
  const seen = new Map<object, number>();
  const head: ChunkHead = { n: things.length, next, box: [Infinity, Infinity, -Infinity, -Infinity], layers: {}, sorts: {} };
  const ys = new Set<number>();
  const ox = i * CHUNK_M, oy = j * CHUNK_M, t: Array<Array<number | string>> = [];
  const built = new Float32Array(BUILT_N * BUILT_N), mains: Record<string, number[][]> = {};
  let own: string | undefined;
  for (const th of things) {
    let l = li.get(th.layer);
    if (l === undefined) { li.set(th.layer, (l = L.length)); L.push(th.layer); }
    let p = seen.get(th.props);
    if (p === undefined) {
      const text = JSON.stringify(th.props ?? {});
      p = pi.get(text);
      if (p === undefined) { pi.set(text, (p = P.length)); P.push(text); const f = th.props?.fill, of = typeof f === 'string' && th.props.locked !== true ? f.slice(0, f.indexOf('.')) : ''; own = own === undefined || own === of ? of : ''; }
      seen.set(th.props, p);
    }
    const a: Array<number | string> = [Number(th.id.slice(th.id.indexOf('#') + 1)), Math.max(0, KINDS.indexOf(th.kind)), l, p, th.name || 0];
    let px = 0, py = 0;
    const g = th.geom, b = head.box;
    for (let k = 0; k + 1 < g.length; k += 2) {
      const x = Math.round((g[k] - ox) * 100), y = Math.round((g[k + 1] - oy) * 100);
      a.push(x - px, y - py); px = x; py = y;
      if (g[k] < b[0]) b[0] = g[k]; if (g[k] > b[2]) b[2] = g[k]; if (g[k + 1] < b[1]) b[1] = g[k + 1]; if (g[k + 1] > b[3]) b[3] = g[k + 1];
    }
    t.push(a);
    head.layers[th.layer] = (head.layers[th.layer] ?? 0) + 1;
    const s = sortOf(th);
    head.sorts[s] = (head.sorts[s] ?? 0) + 1;
    if (typeof th.props.built === 'number') { head.years = 1; ys.add(th.props.built); }
    if (typeof th.props.gone === 'number') { head.years = 1; head.g = 1; ys.add(th.props.gone); }
    if (th.kind === 'building') {
      lay(built, g, ox, oy, th.props);
      const high = typeof th.props.height === 'number' ? th.props.height : typeof th.props.floors === 'number' ? th.props.floors * 3 : 0;
      if (high > (head.h ?? 0)) head.h = Math.round(high);
    }
    else if (th.kind === 'road' && farLine(th.props.cls)) (mains[String(th.props.cls ?? '')] ??= []).push(farPoints(g, ox, oy));
  }
  head.b = packBuilt(built);
  if (Object.keys(mains).length) head.m = mains;
  if (ys.size) head.ys = [...ys].sort((p, q) => p - q);
  if (own) head.own = own;
  head.box = head.box.map((v) => Math.round(v * 100) / 100) as ChunkHead['box'];
  return { id: chunkId(spaceId, i, j), space_id: spaceId, i, j, head: JSON.stringify(head), data: JSON.stringify({ L, P, t } satisfies ChunkData) };
}

function put(tx: Tx, spaceId: string, i: number, j: number, things: readonly Thing[], next: number): void {
  const id = chunkId(spaceId, i, j), row = write(spaceId, i, j, things, next), had = tx.world.get('flat_chunk', id);
  if (row && had) tx.update('flat_chunk', row);
  else if (row) tx.insert('flat_chunk', row);
  else if (had) tx.remove('flat_chunk', id);
}

/** Put things into the squares they lie in (by the middle of their points). Returns their ids, in the order given. */
export function addPacked(tx: Tx, spaceId: string, things: ReadonlyArray<{ kind: FlatKind; layer: string; name: string; props: Record<string, unknown>; geom: number[] }>): string[] {
  const by = new Map<string, { i: number; j: number; at: number[] }>();
  things.forEach((t, k) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let q = 0; q + 1 < t.geom.length; q += 2) { x0 = Math.min(x0, t.geom[q]); x1 = Math.max(x1, t.geom[q]); y0 = Math.min(y0, t.geom[q + 1]); y1 = Math.max(y1, t.geom[q + 1]); }
    const i = tile((x0 + x1) / 2), j = tile((y0 + y1) / 2), key = `${i}:${j}`;
    let e = by.get(key);
    if (!e) by.set(key, (e = { i, j, at: [] }));
    e.at.push(k);
  });
  const ids = new Array<string>(things.length);
  for (const e of by.values()) {
    const id = chunkId(spaceId, e.i, e.j), had = tx.world.get('flat_chunk', id);
    const list: Thing[] = had ? [...chunkThings(had)] : [];
    let next = had ? headOf(had).next : 1;
    for (const k of e.at) { const t = things[k]; ids[k] = `${id}#${next}`; list.push({ id: ids[k], kind: t.kind, layer: t.layer, name: t.name, props: t.props, geom: t.geom, seq: next }); next++; }
    put(tx, spaceId, e.i, e.j, list, next);
  }
  return ids;
}

const rowOfThing = (world: World, id: string) => world.get('flat_chunk', id.slice(0, id.indexOf('#')));
/** A thing kept in a square, by its id. */
export function packedById(world: World, id: string): Thing | undefined {
  const row = rowOfThing(world, id);
  return row ? chunkThings(row).find((t) => t.id === id) : undefined;
}

/** Change things kept in squares (each stays in its square, wherever its points go) or take them away (`null`). */
export function changePacked(tx: Tx, changes: ReadonlyMap<string, Partial<Pick<Thing, 'name' | 'layer' | 'props' | 'geom'>> | null>): void {
  const rows = new Map<string, FlatChunkRow>();
  for (const id of changes.keys()) { const r = rowOfThing(tx.world, id); if (r) rows.set(r.id, r); }
  for (const row of rows.values()) {
    const list: Thing[] = [];
    for (const t of chunkThings(row)) {
      if (!changes.has(t.id)) { list.push(t); continue; }
      const c = changes.get(t.id);
      if (c) list.push({ ...t, ...c });
    }
    put(tx, row.space_id, row.i, row.j, list, headOf(row).next);
  }
}

/** Take away every thing in squares that `gone` says so of (a layer deleted, say). */
export function removePackedWhere(tx: Tx, spaceId: string, gone: (t: Thing) => boolean, only?: (h: ChunkHead) => boolean): number {
  let n = 0;
  for (const row of [...chunksOf(tx.world, spaceId)]) {
    const h = headOf(row);
    if (only && !only(h)) continue;
    const all = chunkThings(row), list = all.filter((t) => !gone(t));
    if (list.length === all.length) continue;
    n += all.length - list.length;
    put(tx, spaceId, row.i, row.j, list, h.next);
  }
  return n;
}

/**
 * (D8048) Change the properties things in squares have in common (`patch` gives the new ones; null: they stay), without
 * reading the things. `said`: only squares whose text has it. Returns of how many things they were changed.
 */
export function changeProps(tx: Tx, spaceId: string, patch: (props: Readonly<Record<string, unknown>>) => Record<string, unknown> | null, said = ''): number {
  let n = 0;
  for (const row of [...chunksOf(tx.world, spaceId)]) {
    if (said && !row.data.includes(said)) continue;
    let d: ChunkData;
    try { d = JSON.parse(row.data) as ChunkData; } catch { continue; }
    const to = d.P.map((p) => { const q = patch(JSON.parse(p) as Record<string, unknown>); return q ? JSON.stringify(q) : p; }), other = to.map((p, i) => p !== d.P[i]);
    if (!other.includes(true)) continue;
    const P: string[] = [], at = new Map<string, number>(), now = to.map((p) => { let k = at.get(p); if (k === undefined) at.set(p, (k = P.push(p) - 1)); return k; });
    for (const a of d.t) { const k = a[3] as number; if (other[k]) n++; a[3] = now[k] ?? k; }
    // (Whose the square is, as `write` has it.)
    const { own: _own, ...h } = headOf(row), of = new Set(P.map((p) => { const q = JSON.parse(p) as Record<string, unknown>; return typeof q.fill === 'string' && q.locked !== true ? q.fill.slice(0, q.fill.indexOf('.')) : ''; }));
    void _own;
    tx.update('flat_chunk', { ...row, head: JSON.stringify(of.size === 1 && !of.has('') ? { ...h, own: [...of][0] } : h), data: JSON.stringify({ L: d.L, P, t: d.t } satisfies ChunkData) });
  }
  return n;
}

/** How many things a flat map keeps in squares: in all, on each layer, of each sort. */
export function packedCounts(world: World, spaceId: string): { total: number; layers: Record<string, number>; sorts: Record<string, number> } {
  const out = { total: 0, layers: {} as Record<string, number>, sorts: {} as Record<string, number> };
  for (const r of chunksOf(world, spaceId)) {
    const h = headOf(r);
    out.total += h.n;
    for (const [k, v] of Object.entries(h.layers)) out.layers[k] = (out.layers[k] ?? 0) + v;
    for (const [k, v] of Object.entries(h.sorts)) out.sorts[k] = (out.sorts[k] ?? 0) + v;
  }
  return out;
}
