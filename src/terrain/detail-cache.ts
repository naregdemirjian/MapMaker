// Close-up terrain in the interface and in exports (D101): Terrain Tiles fetched through the local
// data service (a few at a time), decoded and kept (the last 1,000, as whole metres; one that could not be had is
// asked for again after a minute); a region's grid built once its tiles are in (a part at a time in the working
// view, so the interface is not held up: D355), and kept (the last 3). A region none of whose tiles can be had
// gets the finest coarser zoom's that can (offline, with those kept from before); with none at all, no grid: the
// bundled heights are drawn. The working view draws with the last grid built meanwhile (first, where that does not
// cover the view, the region's two zooms coarser: soon had); an export waits for each frame's.
import { detailBuilder, coarserNeed, covers, TILE, type DetailNeed, type DetailGrid } from './detail.ts';
import type { ElevationGrid } from './grid.ts';

type Base = { grid: ElevationGrid; key: string; touched?: Uint8Array | null; under?: ElevationGrid };

const tiles = new Map<string, Int16Array>();
const failed = new Map<string, number>();
const RETRY_MS = 60_000;
const loading = new Map<string, Promise<Int16Array | null>>();
const KEEP_TILES = 1000;
const queue: Array<() => void> = [];
let running = 0;
const AT_ONCE = 6;

function next(): void {
  while (running < AT_ONCE && queue.length) { running++; queue.shift()!(); }
}

/** A tile's heights (null when it cannot be had, e.g. offline), fetched once. */
function loadTile(z: number, x: number, y: number): Promise<Int16Array | null> {
  const key = `${z}/${x}/${y}`;
  if (tiles.has(key)) return Promise.resolve(tiles.get(key)!);
  if (Date.now() - (failed.get(key) ?? -Infinity) < RETRY_MS) return Promise.resolve(null);
  let p = loading.get(key);
  if (!p) {
    p = new Promise<Int16Array | null>((resolve) => {
      queue.push(async () => {
        let out: Int16Array | null = null;
        try {
          const res = await fetch(`api/terrain-tile/${z}/${x}/${y}`);
          if (res.ok) {
            const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
            const canvas = new OffscreenCanvas(TILE, TILE), ctx = canvas.getContext('2d', { willReadFrequently: true })!;
            ctx.drawImage(bitmap, 0, 0);
            bitmap.close();
            // ("Terrarium": red × 256 + green + blue / 256 − 32,768 metres; kept to the metre, as the grids are.)
            const rgba = ctx.getImageData(0, 0, TILE, TILE).data;
            out = new Int16Array(TILE * TILE);
            for (let k = 0; k < out.length; k++) out[k] = Math.max(-32768, Math.min(32767, Math.round(rgba[k * 4] * 256 + rgba[k * 4 + 1] + rgba[k * 4 + 2] / 256 - 32768)));
          }
        } catch { out = null; }
        if (out) { tiles.set(key, out); failed.delete(key); } else failed.set(key, Date.now());
        while (tiles.size > KEEP_TILES) tiles.delete(tiles.keys().next().value!);
        loading.delete(key);
        running--;
        resolve(out);
        next();
      });
      next();
    });
    loading.set(key, p);
  }
  return p;
}

const grids = new Map<string, DetailGrid | 'working' | 'none'>();
let last: DetailGrid | null = null;
function keep(key: string, g: DetailGrid | 'working' | 'none'): void {
  grids.delete(key);
  grids.set(key, g);
  while (grids.size > 3) grids.delete(grids.keys().next().value!);
}

/** The longest the interface is held up at a time while a grid is built in the working view (milliseconds). */
const SLICE_MS = 10;

/**
 * A need's grid once its tiles are in; null when none of them can be had. `gently`: built a part at a time, the
 * interface drawn between the parts.
 */
async function make(need: DetailNeed, base: Base, maxCells: number, gently: boolean): Promise<DetailGrid | null> {
  const n = 2 ** need.z, wanted: Array<[number, number]> = [];
  for (let y = need.y0; y <= need.y1; y++) for (let x = need.x0; x <= need.x1; x++) wanted.push([((x % n) + n) % n, y]);
  const got = await Promise.all(wanted.map(([x, y]) => loadTile(need.z, x, y)));
  if (!got.some((t) => t)) return null;
  // (The need's own tiles as they came, whether still kept or not; those beside them if kept.)
  const own = new Map<string, Int16Array | null>(wanted.map(([x, y], k) => [`${x}/${y}`, got[k]]));
  const { grid, rows } = detailBuilder(need, (x, y) => own.get(`${x}/${y}`) ?? tiles.get(`${need.z}/${x}/${y}`) ?? null, base, maxCells);
  if (!gently) { rows(0, grid.height); return grid; }
  for (let j = 0; j < grid.height;) {
    const until = performance.now() + SLICE_MS;
    do { rows(j, j + 16); j += 16; } while (j < grid.height && performance.now() < until);
    if (j < grid.height) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return grid;
}

/**
 * A need's grid; where none of its tiles can be had (offline, with only coarser ones kept from before), the finest
 * coarser zoom's that can; null when none can be had at all.
 */
async function makeBest(need: DetailNeed, base: Base, maxCells: number, gently: boolean): Promise<DetailGrid | null> {
  for (let n: DetailNeed | null = need; n; n = coarserNeed(n, 1)) {
    const g = await make(n, base, maxCells, gently);
    if (g) return g;
  }
  return null;
}

type Bounds = { west: number; south: number; east: number; north: number };
/**
 * The last grid built over `base`, if it covers `view` with heights fine enough for the need (its zoom's, or the
 * next finer's: then it will do, and no new one is made).
 */
const reusable = (view: Bounds, need: DetailNeed, base: Base) => (last && (last.z === need.z || last.z === need.z + 1) && last.key.endsWith(`:${base.key}`) && covers(last, view) ? last : null);

/** A view with a fifth more on every side: a new grid is started before the last one's edge comes into the view (D355). */
const roomy = (v: Bounds): Bounds => {
  const dx = (v.east - v.west) * 0.2, dy = (v.north - v.south) * 0.2;
  return { west: v.west - dx, east: v.east + dx, south: Math.max(-85, v.south - dy), north: Math.min(85, v.north + dy) };
};

/**
 * A grid of finer heights for a view (`view`: what it shows; `need`: the tiles for it and around it)
 * over `base`: the last one built if it still covers the view and more at this zoom, else this need's if
 * built; otherwise the last one (or null) while this one is made (`start`: not while the map
 * moves), and `onReady` is called once it is.
 */
export function detailSoon(view: Bounds, need: DetailNeed, base: Base, onReady: () => void, start = true, maxCells = 4096): DetailGrid | null {
  const again = reusable(roomy(view), need, base);
  if (again) return again;
  const key = `detail:${need.key}:${maxCells}:${base.key}`, have = grids.get(key);
  if (have && have !== 'working' && have !== 'none') { last = have; return have; }
  if (!have && start) {
    keep(key, 'working');
    // Nothing fine enough to draw the view with meanwhile: first the same region two zooms coarser (a sixteenth of
    // the tiles, soon had), drawn until the need's own is made.
    const soon = coarserNeed(need);
    if (soon && !(last && last.z >= soon.z && last.key.endsWith(`:${base.key}`) && covers(last, view))) {
      make(soon, base, maxCells, true).then((g) => {
        if (g && grids.get(key) === 'working') { last = g; onReady(); }
      }, () => undefined);
    }
    makeBest(need, base, maxCells, true).then((g) => {
      keep(key, g ?? 'none');
      if (g) { last = g; onReady(); }
    }, () => grids.delete(key));
  }
  return last && last.key.endsWith(`:${base.key}`) ? last : null;
}

/** The grid of finer heights for a view, once its tiles are in (for exports; reused while it covers the frames; null when none can be had). */
export async function detailNow(view: Bounds, need: DetailNeed, base: Base, maxCells = 8192): Promise<DetailGrid | null> {
  const again = reusable(view, need, base);
  if (again) return again;
  const key = `detail:${need.key}:${maxCells}:${base.key}`, have = grids.get(key);
  if (have === 'none') return null;
  if (have && have !== 'working') { last = have; return have; }
  const g = await makeBest(need, base, maxCells, false);
  keep(key, g ?? 'none');
  if (g) last = g;
  return g;
}
