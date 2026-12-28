// The making of the Earth's finer heights (D101, D355, D356, D357): fetching Terrain Tiles through the local data
// service (many in one request and several requests at once, the most wanted first; what is no longer wanted dropped
// before it is asked for), decoding them, putting each together with the edges' land and the sea floor (D2001:
// edge-tiles.ts; kept so: the last 1,200, as whole metres; what could not be had is asked for again after a minute),
// and building a region's grid from them. In the interface this runs in a worker of its own (detail-worker.ts,
// D357), so that the map is never held up by it; in tests and where no worker can be had, in place.
import { detailBuilder, coarserNeed, evenRows, ownTiles, terrariumHeights, tileLonLat, tileXY, TILE, type DetailNeed, type DetailGrid } from './detail.ts';
import { decodeTerrain, inflateInBrowser, type ElevationGrid } from './grid.ts';
import { coarseOf, composeTile, filesOf, markShores, southCoast, trueLand, usesOld, type EdgeData, type EdgeFile, type Heights } from './edge-tiles.ts';
import { readSeaMends } from './sea-mends.ts';
import { tilesMissing } from './missing.ts';

export type Base = { grid: ElevationGrid; key: string; touched?: Uint8Array | null; under?: ElevationGrid };

// ---- Tiles ----

/** What tiles are wanted for: alive while it is still wanted (`done` and `total`: how many of its tiles are in). */
export interface Wish { alive: boolean; done: number; total: number }
export const always = (): Wish => ({ alive: true, done: 0, total: 0 });
/** A tile: its heights; null when it cannot be had; undefined when it is no longer wanted. */
type Got = Int16Array | null | undefined;
/** What tiles are made of, as it comes: the Terrain Tiles (''), our own coarser ones ('o', D358), Mapterhorn's ('m', D2001: 'sea' where it has nothing). */
type Kind = '' | 'o' | 'm';
type Raw = Heights | 'sea';

const tiles = new Map<string, Int16Array>();
/** (D2001) Tiles kept that lack a part (since when): asked for again after a minute. */
const lacking = new Map<string, number>();
/** Parts kept: the old tiles of zooms 7 and 8 (finer ones have their sea floor from them), and Mapterhorn's last few (each holds four). */
const parts = { floor: new Map<string, Raw>(), edge: new Map<string, Raw>() }, KEEP = { floor: 160, edge: 24 };
const failed = new Map<string, number>();
const RETRY_MS = 60_000;
const KEEP_TILES = 1200;
/** Requests at once (a browser asks a service about six things at a time) and tiles in each. */
const AT_ONCE = 6, BATCH = 16;
interface Pending { key: string; kind: Kind; z: number; x: number; y: number; prio: number; sent: boolean; wishes: Set<Wish>; waiters: Array<(t: Raw | null | undefined) => void> }
const pending = new Map<string, Pending>();
let inFlight = 0, pumping = false;

const keptAs = (kind: Kind, z: number) => (kind === 'm' ? 'edge' : kind === '' && (z === 7 || z === 8) ? 'floor' : null);
/** A part of a tile, fetched once; lower `prio` first. */
function part(kind: Kind, z: number, x: number, y: number, prio: number, wish: Wish): Promise<Raw | null | undefined> {
  const key = `${kind}${z}/${x}/${y}`, kept = keptAs(kind, z), have = kept && parts[kept].get(key);
  if (kept && have) { parts[kept].delete(key); parts[kept].set(key, have); return Promise.resolve(have); }
  if (Date.now() - (failed.get(key) ?? -Infinity) < RETRY_MS) return Promise.resolve(null);
  return new Promise((resolve) => {
    let p = pending.get(key);
    if (!p) { p = { key, kind, z, x, y, prio, sent: false, wishes: new Set(), waiters: [] }; pending.set(key, p); }
    p.prio = Math.min(p.prio, prio);
    p.wishes.add(wish);
    p.waiters.push(resolve);
    if (!pumping) { pumping = true; queueMicrotask(pump); }
  });
}

// (D2001) The files the edges' tiles are made with (they ship with the app): each loaded when first needed; null until
// then, and where one cannot be had (asked for again after a minute).
const shipped: EdgeData = { mends: null, northSea: null, southSea: null, southLand: null, southInner: null, coast: null };
const FILES: Record<EdgeFile, string> = { mends: 'terrain/sea-mends.bin', northSea: 'terrain/pole-n-sea.bin', southSea: 'terrain/pole-s-sea.bin', southLand: 'terrain/pole-s-land.bin', southInner: 'terrain/pole-s-inner.bin', coast: 'natural-earth/ne-10m.json' };
const loading = new Map<EdgeFile, { at: number; done: Promise<void> }>();
export function loadShipped(f: EdgeFile): Promise<void> {
  const l = loading.get(f);
  if (l && (shipped[f] || Date.now() - l.at < RETRY_MS)) return l.done;
  const done = (async () => {
    try {
      const res = await fetch(`data/${FILES[f]}`);
      if (!res.ok) return;
      if (f === 'coast') { shipped.coast = southCoast(await res.json()); return; }
      const g = await decodeTerrain(new Uint8Array(await res.arrayBuffer()), inflateInBrowser);
      if (f === 'mends') shipped.mends = readSeaMends(g); else shipped[f] = g;
    } catch { /* none, then */ }
  })();
  loading.set(f, { at: Date.now(), done });
  return done;
}

/** Whether a tile may have sea in it (by the bundled heights: then its sea floor's tiles are asked for with it, not after it). */
export type MaybeSea = (z: number, x: number, y: number) => boolean;
const seaBy = (base: Base): MaybeSea => (z, x, y) => {
  const g = base.under ?? base.grid, n = 2 ** z, row = (v: number) => { const [, lat] = tileLonLat(x, v, z); return ((90 - lat) / 180) * g.height; };
  for (let j = Math.max(0, Math.floor(row(y)) - 1), end = Math.min(g.height - 1, Math.floor(row(y + 1)) + 1); j <= end; j++) for (let i = Math.floor((x / n) * g.width) - 1, to = Math.floor(((x + 1) / n) * g.width) + 1; i <= to; i++) if (g.data[j * g.width + (((i % g.width) + g.width) % g.width)] * g.step < 30) return true;
  return false;
};
const below = (h: Heights) => { for (let k = 0; k < h.length; k++) if (h[k] < 0.5) return true; return false; };
/** Whether a quarter of one of Mapterhorn's tiles has water in it. */
const wetQuarter = (h: Heights, x: number, y: number) => {
  for (let j = 0; j < TILE; j++) for (let i = 0, o = ((y & 1) * TILE + j) * 2 * TILE + (x & 1) * TILE; i < TILE; i++, o++) if (h[o] <= 0.5) return true;
  return false;
};

/**
 * A tile's heights, put together once and kept; lower `prio` first. (D358) `own`: our own (zooms 6 and coarser), not
 * their maker's. (D2001) Its parts are asked for together: the old tile (where any of it is used), the edges' land,
 * and the coarser ones its sea floor is read from.
 */
export async function loadTile(z: number, x: number, y: number, prio: number, wish: Wish, own = false, maybeSea: MaybeSea = () => false): Promise<Got> {
  const key = `${own ? 'o' : ''}${z}/${x}/${y}`;
  const kept = (): Int16Array | null => {
    const have = tiles.get(key);
    if (!have || Date.now() - (lacking.get(key) ?? Infinity) > RETRY_MS) return null;
    tiles.delete(key); tiles.set(key, have);
    return have;
  };
  const now = kept();
  if (now) return now;
  const oldOf = () => part(own ? 'o' : '', z, x, y, prio, wish), edgeOf = () => part('m', z - 1, x >> 1, y >> 1, prio, wish);
  const floorOf = () => Promise.all(coarseOf(z, x, y).map(async (t) => [t.join('/'), await part('', ...t, prio, wish)] as const));
  const first = usesOld(z, y) ? oldOf() : null, edge = trueLand(z, x, y, null) ? edgeOf() : null, sea = first && maybeSea(z, x, y) ? floorOf() : null;
  await Promise.all([loadShipped('mends'), ...filesOf(z, y).map(loadShipped)]);
  const theirs = trueLand(z, x, y, shipped.mends), [a, parent] = await Promise.all([first, edge ?? (theirs ? edgeOf() : null)]);
  if (a === undefined || parent === undefined) return undefined;
  // (Mapterhorn's not to be had: the land as the old tiles have it, also where they are not used otherwise.)
  const old = first || !theirs || parent ? a : await oldOf();
  if (old === undefined) return undefined;
  if (first && !old) return null;
  const heights = old as Heights | null, wet = !!heights && (below(heights) || (theirs && !!parent && (parent === 'sea' || wetQuarter(parent, x, y))));
  const floor = new Map((sea ? await sea : wet && first ? await floorOf() : []) as Array<readonly [string, Heights | null | undefined]>);
  if ([...floor.values()].includes(undefined)) return undefined;
  const meanwhile = kept();
  if (meanwhile) return meanwhile;
  const out = composeTile(z, x, y, { old: heights, parent, coarse: (...t) => floor.get(t.join('/')) ?? null }, shipped);
  if (!out) return null;
  tiles.delete(key); tiles.set(key, out);
  if ((theirs && !parent) || (wet && [...floor.values()].includes(null))) lacking.set(key, Date.now()); else lacking.delete(key);
  while (tiles.size > KEEP_TILES) { const k = tiles.keys().next().value!; tiles.delete(k); lacking.delete(k); }
  return out;
}

/** Sends what is wanted most, dropping what is no longer wanted. */
export function pump(): void {
  pumping = false;
  for (const p of [...pending.values()]) {
    if (p.sent || [...p.wishes].some((w) => w.alive)) continue;
    pending.delete(p.key);
    for (const r of p.waiters) r(undefined);
  }
  while (inFlight < AT_ONCE) {
    let first: Pending | null = null;
    for (const p of pending.values()) if (!p.sent && (!first || p.prio < first.prio)) first = p;
    if (!first) break;
    const { z, kind } = first, batch = [...pending.values()].filter((p) => !p.sent && p.z === z && p.kind === kind).sort((a, b) => a.prio - b.prio).slice(0, BATCH);
    for (const p of batch) p.sent = true;
    inFlight++;
    fetchBatch(z, batch, kind).finally(() => { inFlight--; pump(); });
  }
}

const decoders = new Map<number, OffscreenCanvasRenderingContext2D>();
/** Heights (metres) from a picture `size` pixels wide ("terrarium": red × 256 + green + blue / 256 − 32,768). */
const heightsOf = async (bytes: Uint8Array, type: string, size: number): Promise<Heights> => {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  let g = decoders.get(size);
  if (!g) { g = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })!; decoders.set(size, g); }
  g.clearRect(0, 0, size, size);
  g.drawImage(bitmap, 0, 0);
  bitmap.close();
  return terrariumHeights(g.getImageData(0, 0, size, size).data);
};
let decode = (png: Uint8Array): Promise<Heights> => heightsOf(png, 'image/png', TILE);
let decodeEdge = (webp: Uint8Array): Promise<Heights> => heightsOf(webp, 'image/webp', 2 * TILE);
/** For tests (Node has no image decoding): how a tile's bytes become heights; and one of the edges' own. */
export function setTileDecoder(f: (png: Uint8Array) => Promise<Heights>, edge?: (webp: Uint8Array) => Promise<Heights>): void { decode = f; if (edge) decodeEdge = edge; }

/** (D2001) An answer's length for a tile of the edges' that has nothing: all of it is sea. */
const NOTHING_THERE = 0xffffffff;
/** A request for several parts of a zoom; each one's waiters are answered. */
async function fetchBatch(z: number, batch: Pending[], kind: Kind): Promise<void> {
  let got: Array<Uint8Array | 'sea' | null> = batch.map(() => null);
  try {
    const res = await fetch(`api/${kind === 'm' ? 'edge' : 'terrain'}-tiles/${z}?t=${batch.map((p) => `${p.x}.${p.y}`).join(',')}${kind === 'o' ? '&own=1' : ''}`);
    if (res.ok) {
      const all = new Uint8Array(await res.arrayBuffer()), dv = new DataView(all.buffer, all.byteOffset, all.byteLength);
      let at = 4 * batch.length;
      got = batch.map((_, i) => { const n = dv.getUint32(4 * i, true); if (n === NOTHING_THERE) return 'sea'; const bytes = n ? all.subarray(at, at + n) : null; at += n; return bytes; });
    }
  } catch { /* offline: none of them */ }
  if (got.every((x) => !x)) tilesMissing();
  const kept = keptAs(kind, z);
  for (let i = 0; i < batch.length; i++) {
    const p = batch[i], bytes = got[i];
    let out: Raw | null = bytes === 'sea' ? 'sea' : null;
    if (bytes && bytes !== 'sea') try { out = await (kind === 'm' ? decodeEdge : decode)(bytes); } catch { out = null; }
    if (out) { failed.delete(p.key); if (kept) parts[kept].set(p.key, out); } else failed.set(p.key, Date.now());
    if (kept) while (parts[kept].size > KEEP[kept]) parts[kept].delete(parts[kept].keys().next().value!);
    pending.delete(p.key);
    for (const r of p.waiters) r(out);
  }
}

// ---- Grids ----

/** A grid made: whether a tile of it was missing (it is made again a minute later), and its texture's heights where asked for. */
export interface Made { grid: DetailGrid; holes: boolean }

/**
 * The heights of a grid's texture: in metres as floats, and halved again and again down to one cell (what the
 * graphics card is given: terrain-gl.ts makes the same where a grid brings none).
 */
export function heightLevels(grid: ElevationGrid): Float32Array[] {
  let w = grid.width, h = grid.height, level = new Float32Array(w * h);
  for (let k = 0; k < level.length; k++) level[k] = grid.data[k] * grid.step;
  if ((grid as DetailGrid).pole) evenRows(level, grid as DetailGrid);
  const out = [level];
  while (w > 1 || h > 1) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), next = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, 2 * x + 1), y0 = Math.min(h - 1, 2 * y), y1 = Math.min(h - 1, 2 * y + 1);
      next[y * nw + x] = (level[y0 * w + x0] + level[y0 * w + x1] + level[y1 * w + x0] + level[y1 * w + x1]) / 4;
    }
    level = next; w = nw; h = nh;
    out.push(level);
  }
  if ((grid as DetailGrid).shores) markShores(out[0], grid.data, grid.width, grid.height, (grid as DetailGrid).dLat * 111195);
  return out;
}

/**
 * A need's grid once its tiles are in (asked for nearest `mid` first, after `prio`); null when none of them can be
 * had; undefined when it is no longer wanted. `slice`: built a part at a time, at most so many milliseconds each,
 * with a pause between them (the interface drawn meanwhile, or a worker hearing that it is no longer wanted); 0: at once.
 * `levels`: with its texture's heights (a worker's grids: made there, not on the interface's thread).
 */
export async function make(need: DetailNeed, base: Base, maxCells: number, slice: number, wish: Wish, prio: number, mid: [number, number], levels = false): Promise<Made | null | undefined> {
  const n = 2 ** need.z, wanted: Array<[number, number, number]> = [];
  const [cx, cy] = tileXY(mid[0], mid[1], need.z);
  for (let y = need.y0; y <= need.y1; y++) for (let x = need.x0; x <= need.x1; x++) {
    const dx = Math.abs(x + 0.5 - cx), dxr = Math.min(dx, Math.abs(dx - n));
    wanted.push([((x % n) + n) % n, y, Math.hypot(dxr, y + 0.5 - cy)]);
  }
  wish.total += wanted.length;
  const own = ownTiles(need), pre = own ? 'o' : '', sea = seaBy(base);
  // (D2001: past the tiles' end the poles' own files.)
  const polar = Promise.all([need.north && loadShipped('northSea'), need.south && loadShipped('southInner')]);
  const got = await Promise.all(wanted.map(([x, y, d]) => loadTile(need.z, x, y, prio + d, wish, own, sea).then((t) => { wish.done++; return t; })));
  await polar;
  if (got.some((t) => t === undefined) || !wish.alive) return undefined;
  if (!got.some((t) => t) && !(need.north && shipped.northSea) && !(need.south && shipped.southInner)) return null;
  // (The need's own tiles as they came, whether still kept or not; those beside them if kept.)
  const mine = new Map<string, Int16Array | null>(wanted.map(([x, y], k) => [`${x}/${y}`, got[k] ?? null]));
  const { grid, rows, shore } = detailBuilder(need, (x, y) => mine.get(`${x}/${y}`) ?? tiles.get(`${pre}${need.z}/${x}/${y}`) ?? null, base, maxCells, shipped);
  const holes = got.some((t) => !t) || wanted.some(([x, y]) => lacking.has(`${pre}${need.z}/${x}/${y}`));
  for (const go of [rows, shore]) {
    if (!slice) go(0, grid.height);
    else for (let j = 0; j < grid.height;) {
      if (!wish.alive) return undefined;
      const until = performance.now() + slice;
      do { go(j, j + 16); j += 16; } while (j < grid.height && performance.now() < until);
      if (j < grid.height) await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
  if (levels) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (!wish.alive) return undefined;
    grid.levels = heightLevels(grid);
  }
  return { grid, holes };
}

/**
 * A need's grid; where none of its tiles can be had (offline, with only coarser ones kept from before), the finest
 * coarser zoom's that can; null when none can be had at all; undefined when no longer wanted.
 */
export async function makeBest(need: DetailNeed, base: Base, maxCells: number, slice: number, wish: Wish, prio: number, mid: [number, number], levels = false): Promise<Made | null | undefined> {
  for (let n: DetailNeed | null = need; n; n = coarserNeed(n, 1)) {
    const g = await make(n, base, maxCells, slice, wish, prio, mid, levels);
    if (g !== null) return g;
  }
  return null;
}

/** Tiles wanted soon (the next turn of the wheel's): fetched after `prio` and kept, nothing built of them. */
export function wantTiles(needs: DetailNeed[], wish: Wish, prio: number, mid: [number, number]): void {
  for (const a of needs) {
    const [cx, cy] = tileXY(mid[0], mid[1], a.z), n = 2 ** a.z;
    for (let y = a.y0; y <= a.y1; y++) for (let x = a.x0; x <= a.x1; x++) void loadTile(a.z, ((x % n) + n) % n, y, prio + Math.hypot(x + 0.5 - cx, y + 0.5 - cy), wish, ownTiles(a));
  }
}

/** What the interface asks of the worker, and what the worker answers (D357). A wish is named by a number. */
export type ToMaker =
  | { type: 'base'; base: Base }
  | { type: 'make'; id: number; wish: number; need: DetailNeed; baseKey: string; maxCells: number; slice: number; prio: number; mid: [number, number]; best: boolean; levels: boolean }
  | { type: 'tiles'; wish: number; needs: DetailNeed[]; prio: number; mid: [number, number] }
  | { type: 'drop'; wish: number };
export type FromMaker =
  | { type: 'made'; id: number; made: Made | null | undefined }
  | { type: 'progress'; wish: number; done: number; total: number };

/** Whether nothing is being fetched. */
export const makerIdle = () => pending.size === 0 && inFlight === 0;

/** Forgets every tile kept. */
export function forgetTiles(): void { tiles.clear(); failed.clear(); lacking.clear(); parts.floor.clear(); parts.edge.clear(); }
