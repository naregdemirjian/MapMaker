// Close-up terrain in the interface and in exports (D101, D355, D356, D357). A region's grid of finer heights is made
// from Terrain Tiles by the maker (detail-maker.ts: in a worker of its own in the interface, so the map is never held
// up by it), and kept with the others made (up to some 48 million heights). The working view draws with the finest
// grid kept that covers all it shows; while that one is not yet as fine as the view wants, also with the finer ones
// kept that show part of it (D357: laid over it, their edges soft); a grid that comes into the picture fades in over
// what was drawn before. A grid built with tiles missing is made again a minute later. A region none of whose tiles
// can be had gets the finest coarser zoom's that can (offline, with those kept from before); with none at all, no
// grid: the bundled heights are drawn. An export waits for each frame's.
import { detailCells, coarserNeed, covers, ownTiles, type DetailNeed, type DetailGrid } from './detail.ts';
import { make, makeBest, wantTiles, pump, always, makerIdle, forgetTiles, type Base, type Wish, type Made, type ToMaker, type FromMaker } from './detail-maker.ts';
export { setTileDecoder } from './detail-maker.ts';

type Bounds = { west: number; south: number; east: number; north: number };
const RETRY_MS = 60_000;

// ---- The maker: in a worker where there is one ----

/** The longest the interface is held up at a time while a grid is built on its own thread (milliseconds); a worker's parts. */
const SLICE_MS = 10, WORKER_SLICE_MS = 40;
interface Port {
  make(need: DetailNeed, base: Base, maxCells: number, gently: boolean, wish: Wish, prio: number, mid: [number, number], best: boolean): Promise<Made | null | undefined>;
  tiles(needs: DetailNeed[], wish: Wish, prio: number, mid: [number, number]): void;
  drop(wish: Wish): void;
}
const here: Port = {
  make: (need, base, maxCells, gently, wish, prio, mid, best) => (best ? makeBest : make)(need, base, maxCells, gently ? SLICE_MS : 0, wish, prio, mid),
  tiles: wantTiles,
  drop: (wish) => { wish.alive = false; pump(); },
};
/** Called when the worker fails: the view is drawn again, and asks afresh. */
let wake: () => void = () => undefined;
function inWorker(): Port | null {
  if (typeof Worker === 'undefined' || typeof document === 'undefined') return null;
  let worker: Worker;
  try { worker = new Worker(new URL('detail-worker.js', document.baseURI), { type: 'module' }); } catch { return null; }
  const post = (m: ToMaker) => worker.postMessage(m);
  const ids = new Map<Wish, number>(), wishes = new Map<number, Wish>(), jobs = new Map<number, (m: Made | null | undefined) => void>();
  let next = 1;
  const idOf = (w: Wish) => { let id = ids.get(w); if (!id) { id = next++; ids.set(w, id); wishes.set(id, w); } return id; };
  /** The bases the worker holds (the last few given, as it keeps them). */
  const given: string[] = [];
  worker.onmessage = (e: MessageEvent<FromMaker>) => {
    const m = e.data;
    if (m.type === 'progress') { const w = wishes.get(m.wish); if (w) { w.done = m.done; w.total = m.total; } }
    else { const r = jobs.get(m.id); jobs.delete(m.id); r?.(m.made); }
  };
  // (A worker that cannot be had, or that fails: the work is done here from then on.)
  worker.onerror = () => {
    port = here;
    worker.terminate();
    for (const r of jobs.values()) r(undefined);
    jobs.clear();
    wake();
  };
  return {
    make: (need, base, maxCells, gently, wish, prio, mid, best) => new Promise((resolve) => {
      if (!given.includes(base.key)) {
        const g = base.grid, u = base.under;
        post({ type: 'base', base: { key: base.key, grid: { width: g.width, height: g.height, step: g.step, data: g.data }, touched: base.touched ?? null, ...(u ? { under: { width: u.width, height: u.height, step: u.step, data: u.data } } : {}) } });
        given.push(base.key);
        while (given.length > 3) given.shift();
      }
      const id = next++;
      jobs.set(id, resolve);
      post({ type: 'make', id, wish: idOf(wish), need, baseKey: base.key, maxCells, slice: WORKER_SLICE_MS, prio, mid, best, levels: gently });
    }),
    tiles: (needs, wish, prio, mid) => post({ type: 'tiles', wish: idOf(wish), needs, prio, mid }),
    drop: (wish) => {
      wish.alive = false;
      const id = ids.get(wish);
      if (id) { post({ type: 'drop', wish: id }); ids.delete(wish); wishes.delete(id); }
    },
  };
}
let port: Port | null = null;
const maker = (): Port => (port ??= inWorker() ?? here);

// ---- Grids ----

interface Kept { grid: DetailGrid; holes: boolean; at: number; used: number }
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
  // (A texture's heights made beforehand are large: only the newest grids', not yet drawn, keep theirs.)
  for (let i = 0; i < built.length - 2; i++) delete built[i].grid.levels;
}
/** The finest grid kept over `base` that covers `view` (the newest of equals). */
function finest(view: Bounds, baseKey: string): Kept | null {
  let best: Kept | null = null;
  for (const k of built) if (k.grid.key.endsWith(`:${baseKey}`) && covers(k.grid, view) && (!best || k.grid.dLat < best.grid.dLat * 0.999 || (k.grid.dLat <= best.grid.dLat * 1.001 && k.at >= best.at))) best = k;
  if (best) best.used = ++uses;
  return best;
}
const keyOf = (need: DetailNeed, maxCells: number, base: Base) => `detail:${need.key}:${maxCells}:${base.key}`;
/**
 * Whether a grid's heights are as fine as a need's. (D358: once our own overview is made, not one of the tiles' own zooms
 * 6 and coarser, which their maker smoothed: our own is made, the other drawn meanwhile.)
 */
const fineFor = (g: DetailGrid, need: DetailNeed, maxCells: number) =>
  g.dLat <= detailCells(need, maxCells).dLat * 1.001 && !(ownTiles(need) && g.z <= 6 && !g.key.startsWith('detail:o'));
/** The part of a view a grid shows (longitudes on the view's side of the planet); null when none of it. */
export function shownOf(g: DetailGrid, r: Bounds): Bounds | null {
  const shift = 360 * Math.round((g.west + (g.width * g.dLon) / 2 - (r.west + r.east) / 2) / 360);
  const west = Math.max(g.west - shift, r.west), east = Math.min(g.west + g.width * g.dLon - shift, r.east);
  const south = Math.max(g.north - g.height * g.dLat, r.south), north = Math.min(g.north, r.north);
  return east > west && north > south ? { west, east, south, north } : null;
}
/** How much of a view that is (0 to 1). */
export const share = (p: Bounds | null, r: Bounds) => (p ? ((p.east - p.west) * (p.north - p.south)) / Math.max(1e-12, (r.east - r.west) * (r.north - r.south)) : 0);
/** Whether a part of a view shows next to nothing outside another (less than a tenth of the view). */
export const within = (p: Bounds, q: Bounds, r: Bounds) => {
  const w = Math.min(p.east, q.east) - Math.max(p.west, q.west), h = Math.min(p.north, q.north) - Math.max(p.south, q.south);
  const both = w > 0 && h > 0 ? w * h : 0;
  return ((p.east - p.west) * (p.north - p.south) - both) / Math.max(1e-12, (r.east - r.west) * (r.north - r.south)) < 0.1;
};

/** A view with a fifth more on every side (or `more` of it): a new grid is started before the last one's edge comes into the view (D355). */
const roomy = (v: Bounds, more = 0.2): Bounds => {
  const dx = (v.east - v.west) * more, dy = (v.north - v.south) * more;
  return { west: v.west - dx, east: v.east + dx, south: Math.max(-90, v.south - dy), north: Math.min(90, v.north + dy) };
};

/** The working view's grid being made (its key and what it is wanted for), and where nothing could be had (when). */
let making: { key: string; wish: Wish } | null = null;
let wished: Wish | null = null;
const nothing = new Map<string, number>();
/** (D2002) The last need whose own tiles could not be had (offline), and the coarser grid it got: not made again within the minute (each one made has the view drawn, which would ask for it anew). */
let instead: { key: string; at: number; grid: DetailGrid } | null = null;
const insteadOf = (key: string): DetailGrid | null => (instead?.key === key && Date.now() - instead.at < RETRY_MS ? instead.grid : null);
/** (D2002) A view something was missing for is drawn again by itself once that may be asked for anew; three times at most (offline it stays as it is until it is moved). */
let lackingView = '', drawnAgain = 0, again: ReturnType<typeof setTimeout> | undefined;
function askAgain(key: string, onReady: () => void): void {
  if (key !== lackingView) { lackingView = key; drawnAgain = 0; }
  clearTimeout(again);
  if (++drawnAgain > 3) return;
  again = setTimeout(onReady, RETRY_MS + 1000);
  // (Node, for the tests: it need not wait for it.)
  (again as { unref?: () => void }).unref?.();
}

/**
 * (D357) What the working view draws: its grids, the uppermost first, each laid over those after it (and those over
 * the bundled heights) with soft edges; `fades`: how far each has come into the picture (0 to 1); `settling`: one is
 * still coming in (the view is to be drawn again at once).
 */
export interface DetailStack { grids: DetailGrid[]; fades: number[]; settling: boolean }
/** How long a grid takes to come into the picture (milliseconds). */
export const FADE_MS = 300;
/** The grids the working view drew last, and since when each. */
let stack: Array<{ grid: DetailGrid; since: number }> = [];

/**
 * The grids to draw a view with: the finest that covers it (`best`); while that is not as fine as the need (or none
 * covers), over it the finer ones kept that show most of the view (the last view's, say: what was sharp stays
 * sharp), those as fine as the need before the others; and under them, while one of these is still fading in, what
 * was drawn before. Three at most, the finer over the coarser; none that only shows what a finer one shows.
 */
function stackFor(view: Bounds, need: DetailNeed, baseKey: string, maxCells: number, best: Kept | null, now: number): DetailStack | null {
  type Part = { grid: DetailGrid; shows: Bounds; score: number };
  /** Of grids, the finer first: those that show something that neither a finer one does nor one drawn over them (`over`). */
  const telling = (parts: Part[], over: Part[] = []): Part[] => {
    const out: Part[] = [];
    for (const p of [...parts].sort((a, b) => a.grid.dLat - b.grid.dLat)) if (![...over, ...out].some((q) => within(p.shows, q.shows, view))) out.push(p);
    return out;
  };
  const most = (parts: Part[], n: number) => [...parts].sort((a, b) => b.score - a.score).slice(0, Math.max(0, n)).sort((a, b) => a.grid.dLat - b.grid.dLat);
  const want: DetailGrid[] = [];
  if (!(best && fineFor(best.grid, need, maxCells))) {
    const parts: Part[] = [];
    for (const k of built) {
      // (Finer than what covers the view by a fifth at least: less would not be seen.)
      if (!k.grid.key.endsWith(`:${baseKey}`) || (best && k.grid.dLat > best.grid.dLat * 0.8)) continue;
      const shows = shownOf(k.grid, view), s = share(shows, view);
      if (shows && s >= 0.02) parts.push({ grid: k.grid, shows, score: s + (fineFor(k.grid, need, maxCells) ? 1 : 0) });
    }
    for (const p of most(telling(parts), 2)) { want.push(p.grid); const k = built.find((b) => b.grid === p.grid); if (k) k.used = ++uses; }
  }
  if (best) want.push(best.grid);
  // (D2001) Zoomed out from closer in, the finest may reach past the view by less than its soft edge (some 64 pixels):
  // under it the finest that has room for that, or a blurred strip of the far heights stands along the picture's side.
  if (best && want.length < 3 && !covers(best.grid, roomy(view, 0.1))) { const under = finest(roomy(view, 0.1), baseKey); if (under) want.push(under.grid); }
  const fresh = want.map((g) => stack.find((s) => s.grid === g) ?? { grid: g, since: now });
  const fading = fresh.some((s) => now - s.since < FADE_MS);
  let before: typeof stack = [];
  if (fading && fresh.length < 3) {
    const partOf = (s: { grid: DetailGrid }): Part | null => { const shows = shownOf(s.grid, view); return shows ? { grid: s.grid, shows, score: share(shows, view) } : null; };
    // (What is already all in hides what lies under it; what is fading in does not yet.)
    const over = fresh.filter((s) => now - s.since >= FADE_MS).map(partOf).filter((p): p is Part => !!p);
    const old = stack.filter((s) => !want.includes(s.grid) && s.grid.key.endsWith(`:${baseKey}`)).map(partOf).filter((p): p is Part => !!p);
    before = most(telling(old, over), 3 - fresh.length).map((p) => stack.find((s) => s.grid === p.grid)!);
  }
  stack = [...fresh, ...before];
  if (!stack.length) return null;
  const fades = stack.map((s) => { const t = Math.max(0, Math.min(1, (now - s.since) / FADE_MS)); return t * t * (3 - 2 * t); });
  return { grids: stack.map((s) => s.grid), fades, settling: fades.some((f) => f < 1) };
}

/**
 * The grids of finer heights to draw a view with (`view`: what it shows; `need`: the tiles for it and around it) over
 * `base` (see `stackFor`; null while there is none). When none kept is as fine as the need and covers the view with
 * room around it, the need's is made (`start`: not while the map moves; what was being made for another view is
 * dropped): first, where nothing covers the view, the same region a zoom or two coarser (a sixteenth of the tiles,
 * soon had); then the need's own; meanwhile the tiles for the next turn of the wheel (`ahead`), not built. `onReady`
 * is called when a grid is ready. `now`: the moment drawn (milliseconds, as performance.now() counts them).
 */
export function detailStack(view: Bounds, need: DetailNeed, base: Base, onReady: () => void, start = true, maxCells = 4096, ahead: () => DetailNeed[] = () => [], now = performance.now()): DetailStack | null {
  const best = finest(view, base.key), key = keyOf(need, maxCells, base);
  const stale = (k: Kept) => k.holes && Date.now() - k.at > RETRY_MS;
  const enough = (best && fineFor(best.grid, need, maxCells) && covers(best.grid, roomy(view)) && !stale(best)) || built.some((k) => k.grid.key === key && !stale(k)) || !!insteadOf(key);
  wake = onReady;
  if (!enough && start && making?.key !== key && Date.now() - (nothing.get(key) ?? -Infinity) > RETRY_MS) {
    // (What the view before wanted is wanted no longer: also its tiles for the next turn of the wheel.)
    if (wished) maker().drop(wished);
    const wish = always(), mine = { key, wish };
    making = mine; wished = wish;
    const mid: [number, number] = [(view.west + view.east) / 2, (view.south + view.north) / 2];
    const done = (g: Made | null | undefined, final: boolean) => {
      const still = making === mine;
      if (still && final) making = null;
      if (g === null && final) nothing.set(key, Date.now());
      if (final && g !== undefined) {
        const own = !!g && fineFor(g.grid, need, maxCells);
        if (g && !own) instead = { key, at: Date.now(), grid: g.grid };
        if (own && !g.holes) { clearTimeout(again); lackingView = ''; } else if (still) askAgain(key, onReady);
      }
      if (!g) return;
      remember(g.grid, g.holes);
      onReady();
    };
    const soon = coarserNeed(need);
    if (soon && !best) maker().make(soon, base, maxCells, true, wish, 0, mid, false).then((g) => { if (wish.alive && making === mine) done(g, false); }, () => undefined);
    maker().make(need, base, maxCells, true, wish, 1e4, mid, true).then((g) => done(g, true), () => { if (making === mine) making = null; });
    // (The next turn of the wheel's tiles, once all these are asked for: kept, not built.)
    const next = ahead().filter((a) => a.key !== need.key);
    if (next.length) maker().tiles(next, wish, 2e4, mid);
  }
  return stackFor(view, need, base.key, maxCells, best, now);
}

/** The uppermost grid a view is drawn with (see `detailStack`). */
export function detailSoon(view: Bounds, need: DetailNeed, base: Base, onReady: () => void, start = true, maxCells = 4096, ahead: () => DetailNeed[] = () => []): DetailGrid | null {
  return detailStack(view, need, base, onReady, start, maxCells, ahead)?.grids[0] ?? null;
}

/** How far the working view's finer heights have come (tiles in, of those wanted), while they are being fetched. */
export function detailLoading(): { done: number; total: number } | null {
  return making && making.wish.alive && making.wish.total > 0 ? { done: making.wish.done, total: making.wish.total } : null;
}

/** The grid of finer heights for a view, once its tiles are in (for exports; a kept one as fine is used; null when none can be had). */
export async function detailNow(view: Bounds, need: DetailNeed, base: Base, maxCells = 8192): Promise<DetailGrid | null> {
  const best = finest(view, base.key);
  // (One with a tile missing as well, for the minute in which none is asked for again: a film offline is not made anew at every frame, D2001.)
  if (best && fineFor(best.grid, need, maxCells) && !(best.holes && Date.now() - best.at > RETRY_MS)) return best.grid;
  const key = keyOf(need, maxCells, base);
  if (Date.now() - (nothing.get(key) ?? -Infinity) < RETRY_MS) return null;
  const coarser = insteadOf(key);
  if (coarser) return coarser;
  const g = await maker().make(need, base, maxCells, false, always(), -1e4, [(view.west + view.east) / 2, (view.south + view.north) / 2], true);
  if (!g) { nothing.set(key, Date.now()); return null; }
  if (!fineFor(g.grid, need, maxCells)) instead = { key, at: Date.now(), grid: g.grid };
  remember(g.grid, g.holes);
  return g.grid;
}

/** For tests: whether nothing is being fetched or made for the working view. */
export const detailIdle = () => !making && makerIdle();

/** For tests: forgets every tile and grid kept. */
export function forgetDetail(): void {
  forgetTiles(); built.length = 0; nothing.clear(); stack = []; instead = null; lackingView = ''; clearTimeout(again);
  if (wished) maker().drop(wished);
  making = null; wished = null;
}
