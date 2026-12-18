// The making of the Earth's finer heights (D101, D355, D356, D357): fetching Terrain Tiles through the local data
// service (many in one request and several requests at once, the most wanted first; what is no longer wanted dropped
// before it is asked for), decoding them (kept: the last 1,200, as whole metres; one that could not be had is asked for
// again after a minute), and building a region's grid from them. In the interface this runs in a worker of its own
// (detail-worker.ts, D357), so that the map is never held up by it; in tests and where no worker can be had, in place.
import { detailBuilder, coarserNeed, ownTiles, tileXY, TILE, type DetailNeed, type DetailGrid } from './detail.ts';
import type { ElevationGrid } from './grid.ts';
import { tilesMissing } from './missing.ts';

export type Base = { grid: ElevationGrid; key: string; touched?: Uint8Array | null; under?: ElevationGrid };

// ---- Tiles ----

/** What tiles are wanted for: alive while it is still wanted (`done` and `total`: how many of its tiles are in). */
export interface Wish { alive: boolean; done: number; total: number }
export const always = (): Wish => ({ alive: true, done: 0, total: 0 });
/** A tile: its heights; null when it cannot be had; undefined when it is no longer wanted. */
type Got = Int16Array | null | undefined;

const tiles = new Map<string, Int16Array>();
const failed = new Map<string, number>();
const RETRY_MS = 60_000;
const KEEP_TILES = 1200;
/** Requests at once (a browser asks a service about six things at a time) and tiles in each. */
const AT_ONCE = 6, BATCH = 16;
interface Pending { key: string; z: number; x: number; y: number; own: boolean; prio: number; sent: boolean; wishes: Set<Wish>; waiters: Array<(t: Got) => void> }
const pending = new Map<string, Pending>();
let inFlight = 0, pumping = false;

/** A tile's heights, fetched once; lower `prio` first. (D358) `own`: our own (zooms 6 and coarser), not their maker's. */
export function loadTile(z: number, x: number, y: number, prio: number, wish: Wish, own = false): Promise<Got> {
  const key = `${own ? 'o' : ''}${z}/${x}/${y}`;
  const have = tiles.get(key);
  if (have) { tiles.delete(key); tiles.set(key, have); return Promise.resolve(have); }
  if (Date.now() - (failed.get(key) ?? -Infinity) < RETRY_MS) return Promise.resolve(null);
  return new Promise<Got>((resolve) => {
    let p = pending.get(key);
    if (!p) { p = { key, z, x, y, own, prio, sent: false, wishes: new Set(), waiters: [] }; pending.set(key, p); }
    p.prio = Math.min(p.prio, prio);
    p.wishes.add(wish);
    p.waiters.push(resolve);
    if (!pumping) { pumping = true; queueMicrotask(pump); }
  });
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
    const z = first.z, own = first.own, batch = [...pending.values()].filter((p) => !p.sent && p.z === z && p.own === own).sort((a, b) => a.prio - b.prio).slice(0, BATCH);
    for (const p of batch) p.sent = true;
    inFlight++;
    fetchBatch(z, batch, own).finally(() => { inFlight--; pump(); });
  }
}

let decoder: OffscreenCanvasRenderingContext2D | null = null;
/** Heights from a tile's PNG ("terrarium": red × 256 + green + blue / 256 − 32,768 metres; kept to the metre, as the grids are). */
let decode = async (png: Uint8Array): Promise<Int16Array> => {
  const bitmap = await createImageBitmap(new Blob([png as BlobPart], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  decoder ??= new OffscreenCanvas(TILE, TILE).getContext('2d', { willReadFrequently: true })!;
  decoder.clearRect(0, 0, TILE, TILE);
  decoder.drawImage(bitmap, 0, 0);
  bitmap.close();
  const rgba = decoder.getImageData(0, 0, TILE, TILE).data, out = new Int16Array(TILE * TILE);
  for (let k = 0; k < out.length; k++) out[k] = Math.max(-32768, Math.min(32767, Math.round(rgba[k * 4] * 256 + rgba[k * 4 + 1] + rgba[k * 4 + 2] / 256 - 32768)));
  return out;
};
/** For tests (Node has no image decoding): how a tile's bytes become heights. */
export function setTileDecoder(f: (png: Uint8Array) => Promise<Int16Array>): void { decode = f; }

/** A request for several tiles of a zoom; each tile's waiters are answered. */
async function fetchBatch(z: number, batch: Pending[], own: boolean): Promise<void> {
  let pngs: Array<Uint8Array | null> = batch.map(() => null);
  try {
    const res = await fetch(`api/terrain-tiles/${z}?t=${batch.map((p) => `${p.x}.${p.y}`).join(',')}${own ? '&own=1' : ''}`);
    if (res.ok) {
      const all = new Uint8Array(await res.arrayBuffer()), dv = new DataView(all.buffer, all.byteOffset, all.byteLength);
      let at = 4 * batch.length;
      pngs = batch.map((_, i) => { const n = dv.getUint32(4 * i, true), png = n ? all.subarray(at, at + n) : null; at += n; return png; });
    }
  } catch { /* offline: none of them */ }
  if (pngs.every((x) => !x)) tilesMissing();
  for (let i = 0; i < batch.length; i++) {
    const p = batch[i], png = pngs[i];
    let out: Int16Array | null = null;
    if (png) try { out = await decode(png); } catch { out = null; }
    if (out) { tiles.set(p.key, out); failed.delete(p.key); } else failed.set(p.key, Date.now());
    pending.delete(p.key);
    for (const r of p.waiters) r(out);
  }
  while (tiles.size > KEEP_TILES) tiles.delete(tiles.keys().next().value!);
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
  const own = ownTiles(need), pre = own ? 'o' : '';
  const got = await Promise.all(wanted.map(([x, y, d]) => loadTile(need.z, x, y, prio + d, wish, own).then((t) => { wish.done++; return t; })));
  if (got.some((t) => t === undefined) || !wish.alive) return undefined;
  if (!got.some((t) => t)) return null;
  // (The need's own tiles as they came, whether still kept or not; those beside them if kept.)
  const mine = new Map<string, Int16Array | null>(wanted.map(([x, y], k) => [`${x}/${y}`, got[k] ?? null]));
  const { grid, rows } = detailBuilder(need, (x, y) => mine.get(`${x}/${y}`) ?? tiles.get(`${pre}${need.z}/${x}/${y}`) ?? null, base, maxCells);
  const holes = got.some((t) => !t);
  if (!slice) rows(0, grid.height);
  else for (let j = 0; j < grid.height;) {
    if (!wish.alive) return undefined;
    const until = performance.now() + slice;
    do { rows(j, j + 16); j += 16; } while (j < grid.height && performance.now() < until);
    if (j < grid.height) await new Promise<void>((resolve) => setTimeout(resolve, 0));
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
export function forgetTiles(): void { tiles.clear(); failed.clear(); }
