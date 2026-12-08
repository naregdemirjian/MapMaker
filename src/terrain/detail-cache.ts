// Close-up terrain in the interface and in exports (D101, D355, D356). Terrain Tiles are fetched through the local
// data service, many in one request and several requests at once, the most wanted first (the heights coming soonest,
// then those nearest the middle of the view, then those for the next turn of the wheel); decoded and kept (the last
// 1,200, as whole metres; one that could not be had is asked for again after a minute). What is no longer wanted (the
// view has moved on) is dropped before it is asked for. A region's grid is built once its tiles are in (a part at a
// time in the working view, so the interface is not held up), and kept with the others built (up to some 48 million
// heights). The working view draws with the finest grid kept that covers all it shows; while none does, the one it
// drew last. A grid built with tiles missing is made again a minute later. A region none of whose tiles can be had
// gets the finest coarser zoom's that can (offline, with those kept from before); with none at all, no grid: the
// bundled heights are drawn. An export waits for each frame's.
import { detailBuilder, detailCells, coarserNeed, covers, tileXY, TILE, type DetailNeed, type DetailGrid } from './detail.ts';
import type { ElevationGrid } from './grid.ts';

type Base = { grid: ElevationGrid; key: string; touched?: Uint8Array | null; under?: ElevationGrid };
type Bounds = { west: number; south: number; east: number; north: number };

// ---- Tiles ----

/** What tiles are wanted for: alive while it is still wanted (`done` and `total`: how many of its tiles are in). */
interface Wish { alive: boolean; done: number; total: number }
const always = (): Wish => ({ alive: true, done: 0, total: 0 });
/** A tile: its heights; null when it cannot be had; undefined when it is no longer wanted. */
type Got = Int16Array | null | undefined;

const tiles = new Map<string, Int16Array>();
const failed = new Map<string, number>();
const RETRY_MS = 60_000;
const KEEP_TILES = 1200;
/** Requests at once (a browser asks a service about six things at a time) and tiles in each. */
const AT_ONCE = 6, BATCH = 16;
interface Pending { key: string; z: number; x: number; y: number; prio: number; sent: boolean; wishes: Set<Wish>; waiters: Array<(t: Got) => void> }
const pending = new Map<string, Pending>();
let inFlight = 0, pumping = false;

/** A tile's heights, fetched once; lower `prio` first. */
function loadTile(z: number, x: number, y: number, prio: number, wish: Wish): Promise<Got> {
  const key = `${z}/${x}/${y}`;
  const have = tiles.get(key);
  if (have) { tiles.delete(key); tiles.set(key, have); return Promise.resolve(have); }
  if (Date.now() - (failed.get(key) ?? -Infinity) < RETRY_MS) return Promise.resolve(null);
  return new Promise<Got>((resolve) => {
    let p = pending.get(key);
    if (!p) { p = { key, z, x, y, prio, sent: false, wishes: new Set(), waiters: [] }; pending.set(key, p); }
    p.prio = Math.min(p.prio, prio);
    p.wishes.add(wish);
    p.waiters.push(resolve);
    if (!pumping) { pumping = true; queueMicrotask(pump); }
  });
}

/** Sends what is wanted most, dropping what is no longer wanted. */
function pump(): void {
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
    const z = first.z, batch = [...pending.values()].filter((p) => !p.sent && p.z === z).sort((a, b) => a.prio - b.prio).slice(0, BATCH);
    for (const p of batch) p.sent = true;
    inFlight++;
    fetchBatch(z, batch).finally(() => { inFlight--; pump(); });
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
async function fetchBatch(z: number, batch: Pending[]): Promise<void> {
  let pngs: Array<Uint8Array | null> = batch.map(() => null);
  try {
    const res = await fetch(`api/terrain-tiles/${z}?t=${batch.map((p) => `${p.x}.${p.y}`).join(',')}`);
    if (res.ok) {
      const all = new Uint8Array(await res.arrayBuffer()), dv = new DataView(all.buffer, all.byteOffset, all.byteLength);
      let at = 4 * batch.length;
      pngs = batch.map((_, i) => { const n = dv.getUint32(4 * i, true), png = n ? all.subarray(at, at + n) : null; at += n; return png; });
    }
  } catch { /* offline: none of them */ }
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

interface Kept { grid: DetailGrid; holes: boolean; at: number; used: number }
/** The grids built with a tile missing (made again a minute later). */
const holed = new WeakSet<DetailGrid>();
/** The grids built (the finest covering a view is drawn), up to about this many heights in all. */
const built: Kept[] = [];
const KEEP_CELLS = 48e6;
let uses = 0;
function remember(grid: DetailGrid, holes: boolean): void {
  const old = built.findIndex((k) => k.grid.key === grid.key);
  if (old >= 0) built.splice(old, 1);
  built.push({ grid, holes, at: Date.now(), used: ++uses });
  let cells = built.reduce((n, k) => n + k.grid.width * k.grid.height, 0);
  while (cells > KEEP_CELLS && built.length > 1) {
    let lru = 0;
    for (let i = 1; i < built.length - 1; i++) if (built[i].used < built[lru].used) lru = i;
    cells -= built[lru].grid.width * built[lru].grid.height;
    built.splice(lru, 1);
  }
}
/** The finest grid kept over `base` that covers `view` (the newest of equals). */
function finest(view: Bounds, baseKey: string): Kept | null {
  let best: Kept | null = null;
  for (const k of built) if (k.grid.key.endsWith(`:${baseKey}`) && covers(k.grid, view) && (!best || k.grid.dLat < best.grid.dLat * 0.999 || (k.grid.dLat <= best.grid.dLat * 1.001 && k.at >= best.at))) best = k;
  if (best) best.used = ++uses;
  return best;
}
const keyOf = (need: DetailNeed, maxCells: number, base: Base) => `detail:${need.key}:${maxCells}:${base.key}`;
/** Whether a grid's heights are as fine as a need's. */
const fineFor = (g: DetailGrid, need: DetailNeed, maxCells: number) => g.dLat <= detailCells(need, maxCells).dLat * 1.001;

/** The longest the interface is held up at a time while a grid is built in the working view (milliseconds). */
const SLICE_MS = 10;

/**
 * A need's grid once its tiles are in (asked for nearest `mid` first, after `prio`); null when none of them can be
 * had; undefined when it is no longer wanted. `gently`: built a part at a time, the interface drawn between the parts.
 */
async function make(need: DetailNeed, base: Base, maxCells: number, gently: boolean, wish: Wish, prio: number, mid: [number, number]): Promise<DetailGrid | null | undefined> {
  const n = 2 ** need.z, wanted: Array<[number, number, number]> = [];
  const [cx, cy] = tileXY(mid[0], mid[1], need.z);
  for (let y = need.y0; y <= need.y1; y++) for (let x = need.x0; x <= need.x1; x++) {
    const dx = Math.abs(x + 0.5 - cx), dxr = Math.min(dx, Math.abs(dx - n));
    wanted.push([((x % n) + n) % n, y, Math.hypot(dxr, y + 0.5 - cy)]);
  }
  wish.total += wanted.length;
  const got = await Promise.all(wanted.map(([x, y, d]) => loadTile(need.z, x, y, prio + d, wish).then((t) => { wish.done++; return t; })));
  if (got.some((t) => t === undefined) || !wish.alive) return undefined;
  if (!got.some((t) => t)) return null;
  // (The need's own tiles as they came, whether still kept or not; those beside them if kept.)
  const own = new Map<string, Int16Array | null>(wanted.map(([x, y], k) => [`${x}/${y}`, got[k] ?? null]));
  const { grid, rows } = detailBuilder(need, (x, y) => own.get(`${x}/${y}`) ?? tiles.get(`${need.z}/${x}/${y}`) ?? null, base, maxCells);
  if (got.some((t) => !t)) holed.add(grid);
  if (!gently) { rows(0, grid.height); return grid; }
  for (let j = 0; j < grid.height;) {
    if (!wish.alive) return undefined;
    const until = performance.now() + SLICE_MS;
    do { rows(j, j + 16); j += 16; } while (j < grid.height && performance.now() < until);
    if (j < grid.height) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return grid;
}

/**
 * A need's grid; where none of its tiles can be had (offline, with only coarser ones kept from before), the finest
 * coarser zoom's that can; null when none can be had at all; undefined when no longer wanted.
 */
async function makeBest(need: DetailNeed, base: Base, maxCells: number, gently: boolean, wish: Wish, prio: number, mid: [number, number]): Promise<DetailGrid | null | undefined> {
  for (let n: DetailNeed | null = need; n; n = coarserNeed(n, 1)) {
    const g = await make(n, base, maxCells, gently, wish, prio, mid);
    if (g !== null) return g;
  }
  return null;
}

/** A view with a fifth more on every side: a new grid is started before the last one's edge comes into the view (D355). */
const roomy = (v: Bounds): Bounds => {
  const dx = (v.east - v.west) * 0.2, dy = (v.north - v.south) * 0.2;
  return { west: v.west - dx, east: v.east + dx, south: Math.max(-85, v.south - dy), north: Math.min(85, v.north + dy) };
};

/** The working view's grid being made (its key and what it is wanted for), and where nothing could be had (when). */
let making: { key: string; wish: Wish } | null = null;
const nothing = new Map<string, number>();
/** The grid the working view drew last. */
let shown: DetailGrid | null = null;

/**
 * A grid of finer heights for a view (`view`: what it shows; `need`: the tiles for it and around it) over `base`: the
 * finest kept that covers the view; while none does, the one drawn last. When none kept is as fine as the need and
 * covers the view with room around it, the need's is made (`start`: not while the map moves; what was being made for
 * another view is dropped): first, where nothing covers the view, the same region a zoom or two coarser (a sixteenth
 * of the tiles, soon had); then the need's own; meanwhile the tiles for the next turn of the wheel (`ahead`), not
 * built. `onReady` is called when a grid is ready.
 */
export function detailSoon(view: Bounds, need: DetailNeed, base: Base, onReady: () => void, start = true, maxCells = 4096, ahead: () => DetailNeed[] = () => []): DetailGrid | null {
  const best = finest(view, base.key), key = keyOf(need, maxCells, base);
  const stale = (k: Kept) => k.holes && Date.now() - k.at > RETRY_MS;
  const enough = (best && fineFor(best.grid, need, maxCells) && covers(best.grid, roomy(view)) && !stale(best)) || built.some((k) => k.grid.key === key && !stale(k));
  if (!enough && start && making?.key !== key && Date.now() - (nothing.get(key) ?? -Infinity) > RETRY_MS) {
    if (making) making.wish.alive = false;
    const wish = always(), mine = { key, wish };
    making = mine;
    const mid: [number, number] = [(view.west + view.east) / 2, (view.south + view.north) / 2];
    const done = (g: DetailGrid | null | undefined, final: boolean) => {
      if (making === mine && final) making = null;
      if (g === null && final) nothing.set(key, Date.now());
      if (!g) return;
      remember(g, holed.has(g));
      onReady();
    };
    const soon = coarserNeed(need);
    if (soon && !best) make(soon, base, maxCells, true, wish, 0, mid).then((g) => { if (wish.alive && making === mine) done(g, false); }, () => undefined);
    makeBest(need, base, maxCells, true, wish, 1e4, mid).then((g) => done(g, true), () => { if (making === mine) making = null; });
    // (The next turn of the wheel's tiles, once all these are asked for: kept, not built.)
    for (const a of ahead()) {
      if (a.key === need.key) continue;
      const [cx, cy] = tileXY(mid[0], mid[1], a.z), n = 2 ** a.z;
      for (let y = a.y0; y <= a.y1; y++) for (let x = a.x0; x <= a.x1; x++) void loadTile(a.z, ((x % n) + n) % n, y, 2e4 + Math.hypot(x + 0.5 - cx, y + 0.5 - cy), wish);
    }
  }
  const out = best?.grid ?? (shown && shown.key.endsWith(`:${base.key}`) ? shown : null);
  shown = out;
  return out;
}

/** How far the working view's finer heights have come (tiles in, of those wanted), while they are being fetched. */
export function detailLoading(): { done: number; total: number } | null {
  return making && making.wish.alive && making.wish.total > 0 ? { done: making.wish.done, total: making.wish.total } : null;
}

/** The grid of finer heights for a view, once its tiles are in (for exports; a kept one as fine is used; null when none can be had). */
export async function detailNow(view: Bounds, need: DetailNeed, base: Base, maxCells = 8192): Promise<DetailGrid | null> {
  const best = finest(view, base.key);
  if (best && fineFor(best.grid, need, maxCells) && !best.holes) return best.grid;
  const key = keyOf(need, maxCells, base);
  if (Date.now() - (nothing.get(key) ?? -Infinity) < RETRY_MS) return null;
  const g = await makeBest(need, base, maxCells, false, always(), -1e4, [(view.west + view.east) / 2, (view.south + view.north) / 2]);
  if (!g) { nothing.set(key, Date.now()); return null; }
  remember(g, holed.has(g));
  return g;
}

/** For tests: whether nothing is being fetched or made for the working view. */
export const detailIdle = () => !making && pending.size === 0 && inFlight === 0;

/** For tests: forgets every tile and grid kept. */
export function forgetDetail(): void {
  tiles.clear(); failed.clear(); built.length = 0; nothing.clear(); shown = null;
  if (making) making.wish.alive = false;
  making = null;
}
