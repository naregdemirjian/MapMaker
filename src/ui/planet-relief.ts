// A simulated planet's relief at about 5 km on its map (the Planet Studio's overhaul, Stage 2 step 12, second part,
// D277): read from the project where it is kept; otherwise, when asked for, made in the background workers (the whole
// planet at the coarsest level, then the relief's 384 tiles, blended where they join; D276) and kept with the project.
// Only for planets of the second calculation (D257), whose foundation it is made from.
import { Api } from './api.ts';
import { planetPipeline, simParams, simFoundation, simRunoff, foundationProjectNow } from './planet-engine.ts';
import { foundationKey } from '../planet/foundation.ts';
import { keyOf } from '../planet/state/hash.ts';
import { deflateInBrowser, inflateInBrowser } from '../planet/state/codec.ts';
import { reliefSourceOf, groundSourceOf } from '../planet/detail/source.ts';
import { RELIEF, HIGH, KEPT, topWindowOf, bakeTile, type ReliefJob, type ReliefTile, type ReliefTop } from '../planet/detail/relief.ts';
import { refineRelief } from '../planet/detail/refine.ts';
import { reliefMapOf, encodeRelief, decodeRelief, reliefDetail, reliefCellMetres, reliefLevel, type ReliefMap, type CoverPicture } from '../planet/detail/relief-map.ts';
import { corridorPatch, type GroundJob, type GroundTile, type FrozenSea } from '../planet/detail/ground.ts';
import { waterPatch, waterHeights, type ReliefWater } from '../planet/detail/water.ts';
import type { PlanetLakes } from '../planet/detail/lakes.ts';
import { T } from '../planet/detail/cube.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import { faceCells } from '../planet/detail/cube.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { ElevationGrid } from '../terrain/grid.ts';

/**
 * The relief's own version: a change to how it is made gives it a new key, and planets with no relief yet get the
 * new one. (9, D342: at 5 km a stream cuts a valley of its own from 200 km² of drainage, not 800; 8, D335: the lesser plumes' volcanoes on the sea floor; 7, D333: a hotspot's volcano at sea has gentle slopes above the water, is cut back with age and sinks as its plate carries it off the plume's swell; 6, D328: an island arc's ridge under the sea stands twice as high; 5, D321: an arc stands 40 to 280 km behind its trench, not by the slab's dip; 4, D313: the blocks quiet on low ground, only great rivers' mouths flooded; 3, D308: making the cells'
 * means right shuts no hollows; 2, D296: the crust's blocks move.)
 */
export const RELIEF_VERSION = 9;
/**
 * Versions before whose reliefs, kept with a project, stay in use as they are (D308): a planet's detailed land that
 * is kept is not made again by itself because the way of making it changed. Newest first.
 */
export const RELIEF_VERSIONS_KEPT: readonly number[] = [8, 7, 6, 5, 4, 3, 2];

/** How fine a relief is made (D283): Standard at about 5 km (the relief's level), High refined to about 2.5 km. */
export type ReliefQuality = 'standard' | 'high';
/** The level a quality's relief is made at. */
export const qualityLevel = (q: ReliefQuality): number => (q === 'high' ? HIGH : RELIEF);

/** The key of a planet's relief as a version of the relief kept it. */
const reliefKeyAt = (def: PlanetDefinition, quality: ReliefQuality, version: number): string => keyOf({ relief: version, foundation: foundationKey(def, simParams(def)), ...(quality === 'standard' ? {} : { quality }) });
/** The keys a planet's kept relief is looked for under: today's, then those of the versions before that stay in use. */
export const reliefKeysKept = (def: PlanetDefinition, quality: ReliefQuality = 'standard'): string[] => [reliefKey(def, quality), ...RELIEF_VERSIONS_KEPT.map((v) => reliefKeyAt(def, quality, v))];
/** The key a planet's relief is kept under: the planet as defined (its foundation's key), the relief's version and its quality (High's apart, D283). */
const keys = new Map<string, string>();
export function reliefKey(def: PlanetDefinition, quality: ReliefQuality = 'standard'): string {
  const text = `${quality}:${JSON.stringify(def)}`;
  let k = keys.get(text);
  if (!k) {
    k = reliefKeyAt(def, quality, RELIEF_VERSION);
    keys.set(text, k);
    while (keys.size > 16) keys.delete(keys.keys().next().value!);
  }
  return k;
}

/** Reliefs read or made this session, by key (the last two: each is some 70 MB). */
const memo = new Map<string, ReliefMap>();
function remember(key: string, m: ReliefMap): ReliefMap {
  memo.delete(key); memo.set(key, m);
  while (memo.size > 2) memo.delete(memo.keys().next().value!);
  return m;
}
/** A planet's relief (of a quality, D283) if it has been read or made this session. */
export const reliefLoaded = (def: PlanetDefinition, quality: ReliefQuality = 'standard'): ReliefMap | null => (reliefFor(def) ? memo.get(reliefKey(def, quality)) ?? null : null);
/** A planet's relief (of a quality): as read or made this session, else as kept with the project (null if neither). */
export async function loadRelief(def: PlanetDefinition, quality: ReliefQuality = 'standard'): Promise<ReliefMap | null> {
  const have = reliefLoaded(def, quality);
  if (have) return have;
  const kept = await keptRelief(def, quality);
  return kept ? remember(reliefKey(def, quality), kept) : null;
}

/** Whether a planet can have a relief: one of the second calculation. */
export const reliefFor = (def: PlanetDefinition | null | undefined): boolean => !!def && def.engine === 2;

/** The qualities a planet's relief can be made at, the finest first (D285: the map uses the finest it has). */
export const QUALITIES: readonly ReliefQuality[] = ['high', 'standard'];
/** A planet's finest relief read or made this session, and its quality. */
export function bestLoaded(def: PlanetDefinition): { relief: ReliefMap; quality: ReliefQuality } | null {
  for (const quality of QUALITIES) { const relief = reliefLoaded(def, quality); if (relief) return { relief, quality }; }
  return null;
}
/** A planet's finest relief: as read or made this session, else the finest kept with the project (null if none). */
export async function loadBestRelief(def: PlanetDefinition): Promise<{ relief: ReliefMap; quality: ReliefQuality } | null> {
  const have = bestLoaded(def);
  if (have) return have;
  for (const quality of QUALITIES) { const relief = await loadRelief(def, quality); if (relief) return { relief, quality }; }
  return null;
}
/**
 * About how long making a relief of a quality takes (s) with `workers` workers (D285): its tiles' measured times on
 * one core (D276, D283: 1.9 s a tile at 5 km, 1.2 s at 2.5 km, here and on the user's computer alike) and the rest.
 */
export function reliefSeconds(quality: ReliefQuality, workers: number): number {
  const w = Math.max(1, workers), standard = 20 + (384 * 1.9) / w;
  return quality === 'high' ? standard + 45 + (1536 * 1.2) / w : standard;
}
/** About how long, in words. */
export const sayMinutes = (s: number): string => (s < 75 ? 'about a minute' : `about ${Math.round(s / 60)} minutes`);

/** For the interface's own tests: fewer steps of erosion, so a relief is made in seconds (D277). */
let quickSteps: number | null = null;
export const setReliefQuick = (steps: number | null): void => { quickSteps = steps; };
/** The steps set for the interface's tests (null: the levels' own). */
export const reliefQuickSteps = (): number | null => quickSteps;

/** The relief (of a quality) kept with the project, if it is (null: none kept, or kept in another layout). */
export async function keptRelief(def: PlanetDefinition, quality: ReliefQuality = 'standard'): Promise<ReliefMap | null> {
  const project = foundationProjectNow();
  if (!project || !reliefFor(def)) return null;
  // (Today's, else one kept by a version before: it stays as it was made, D308.)
  for (const key of reliefKeysKept(def, quality)) {
    const bytes = await Api.relief(project, key).catch(() => null);
    if (!bytes) continue;
    try { return await decodeRelief(bytes, inflateInBrowser); } catch { /* (kept in another layout: the next) */ }
  }
  return null;
}

/**
 * Makes a planet's relief in the background workers, and keeps it with the project. `onProgress` is told how far
 * along it is (0 to 1); `signal` stops it. Of `quality` High (D283): the relief at about 5 km, then refined from it to
 * about 2.5 km.
 */
export async function makeRelief(def: PlanetDefinition, opts: { onProgress?: (share: number) => void; signal?: AbortSignal; quality?: ReliefQuality } = {}): Promise<ReliefMap> {
  if (!reliefFor(def)) throw new Error('Only a planet of the second calculation has a detailed relief.');
  const quality = opts.quality ?? 'standard', high = quality === 'high';
  const p = planetPipeline(), params = simParams(def), exec = p.executor, signal = opts.signal;
  // Its foundation first (read from the project where kept, D269), then what the relief reads of it.
  await simFoundation(def, { signal });
  const src = await reliefSourceOf(p, def, params, { signal });
  opts.onProgress?.(0.02);
  const steps = quickSteps ?? undefined;
  const top = (await exec.run('reliefTop', { src, ...(steps !== undefined ? { steps } : {}) }, { signal })) as ReliefTop & { seconds: number };
  // (How far along: Standard's tiles to 0.9; High's at 5 km to 0.26, then at 2.5 km to 0.93.)
  const a = 0.08, b = high ? 0.26 : 0.9;
  opts.onProgress?.(a);
  // The 384 tiles, as many at once as there are workers: their heights alone; for High their water and ways too (the
  // finer tiles take in what flows to them, D283).
  const k = 2 ** RELIEF, N = faceCells(RELIEF), raw = new Map<string, Float32Array>(), all: Array<{ face: number; x: number; y: number }> = [];
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  const Q = high ? new Float32Array(6 * N * N) : null, ways = high ? new Int8Array(6 * N * N) : null;
  let done = 0;
  await Promise.all(all.map(async (t) => {
    const job: ReliefJob = { ...t, src, window: topWindowOf(top, t.face, t.x, t.y), heightsOnly: !high, ...(steps !== undefined ? { steps } : {}) };
    const r = (await exec.run('reliefTile', job, { signal })) as ReliefTile;
    if (r.h.length !== KEPT * KEPT || (Q && r.Q.length !== T * T)) throw new Error('A tile of the relief came back damaged');
    raw.set(`${t.face}/${t.x}/${t.y}`, r.h);
    if (Q && ways) for (let j = 0; j < T; j++) { const row = (t.face * N + t.y * T + j) * N + t.x * T; Q.set(r.Q.subarray(j * T, (j + 1) * T), row); ways.set(r.dir.subarray(j * T, (j + 1) * T), row); }
    opts.onProgress?.(a + ((b - a) * ++done) / all.length);
  }));
  // Their joins blended, into the map's relief (a little at a time, so the window stays responsive).
  const baked = new Map<string, Float32Array>(), c = high ? 0.01 : 0.06;
  for (let i = 0; i < all.length; i++) {
    const t = all[i];
    baked.set(`${t.face}/${t.x}/${t.y}`, bakeTile(t.face, t.x, t.y, (q) => raw.get(`${q.face}/${q.x}/${q.y}`)));
    if (i % 16 === 15) { opts.onProgress?.(b + (c * i) / all.length); await new Promise((ok) => setTimeout(ok, 0)); if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); }
  }
  raw.clear();
  let map = reliefMapOf((f, x, y) => ({ h: baked.get(`${f}/${x}/${y}`)!, Q: new Float32Array(0), dir: new Int8Array(0) }), def.body.radiusKm, src.noSea);
  baked.clear();
  // (D283) High: refined from it to about 2.5 km; (D284) its water to be worked out from the relief at 5 km's heights.
  if (Q && ways) {
    const waterBase = Int16Array.from(waterHeights(map.data, RELIEF), (v) => Math.max(-32768, Math.min(32767, Math.round(v))));
    map = (await refineRelief(map, src, { Q, dir: ways }, exec, { onProgress: (s) => opts.onProgress?.(b + c + (0.93 - b - c) * s), signal, ...(steps !== undefined ? { steps } : {}) })).map;
    map.waterBase = waterBase;
  }
  // The whole planet's picture, in a worker (some seconds of reading the relief).
  const base = (await exec.run('reliefBase', { radiusKm: map.radiusKm, N: map.N, data: map.data, noSea: !!map.noSea }, { signal })) as ElevationGrid;
  map.base = base;
  opts.onProgress?.(0.98);
  remember(reliefKey(def, quality), map);
  // (D285) A finer one made: the coarser no longer held (the map uses the finest).
  if (high) memo.delete(reliefKey(def, 'standard'));
  // Kept with the project for next time.
  const project = foundationProjectNow();
  if (project) void encodeRelief(map, deflateInBrowser).then((bytes) => Api.saveRelief(project, reliefKey(def, quality), bytes)).catch(() => undefined);
  opts.onProgress?.(1);
  return map;
}

/**
 * The ground's own version (D279; 2, D280: bare ground by its slope and rock; 3, D282: lakes; 4, D291: nothing read of
 * whole foundation cells; 5, D293: green beside rivers; 6, D341: near a limit between kinds of land the colour is
 * their mix): a change to how it is made gives the planets' reliefs a new ground.
 */
export const GROUND_VERSION = 6;

/**
 * Makes a planet's ground on its relief (D279) in the background workers: its land's colours at about 5 km
 * (detail/ground.ts: its foundation's climate brought down to the relief, each place's kind of land and colour), and
 * the whole planet's picture of them for its map. The relief carries them; they are not kept (made again in seconds
 * when the relief is read back). `onProgress` is told how far along it is (0 to 1); `signal` stops it.
 */
export function makeGround(def: PlanetDefinition, relief: ReliefMap, opts: { onProgress?: (share: number) => void; signal?: AbortSignal } = {}): Promise<ReliefMap> {
  // (One at a time for a relief: its lakes are laid into its heights once, D282; a second asking waits for the first.)
  if (relief.groundBase) return Promise.resolve(relief);
  const running = groundRuns.get(relief);
  if (running) return running;
  const run = groundNow(def, relief, opts).finally(() => groundRuns.delete(relief));
  groundRuns.set(relief, run);
  return run;
}
const groundRuns = new WeakMap<ReliefMap, Promise<ReliefMap>>();

/** Runs `work` on each item, at most `limit` at once, in order of the items; the first failure stops the rest. */
async function inTurn<I>(items: I[], limit: number, work: (item: I) => Promise<void>): Promise<void> {
  let next = 0, failed = false;
  const run = async () => {
    try { while (next < items.length && !failed) await work(items[next++]); } catch (e) { failed = true; throw e; }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, run));
}
async function groundNow(def: PlanetDefinition, relief: ReliefMap, opts: { onProgress?: (share: number) => void; signal?: AbortSignal }): Promise<ReliefMap> {
  const p = planetPipeline(), params = simParams(def), exec = p.executor, signal = opts.signal;
  await simFoundation(def, { signal });
  const src = await groundSourceOf(p, def, params, { signal });
  opts.onProgress?.(0.03);
  // (D282) The relief's water first: its lakes at about 20 km (D281), laid by each tile at the relief's own level (5 km;
  // High's 2.5 km from the relief at 5 km's water, D284). (D338: worked out once for a relief, with its lakes' shapes,
  // before any lake is laid into its heights.)
  const L = reliefLevel(relief);
  await makeLakes(def, relief, { signal });
  const water = relief.water!;
  // (D293) The land its rivers water: the rivers its map draws (down the relief's whole picture, by the water that runs
  // off its land), each with a belt as wide as the water it carries makes it. Only where plants colour the land.
  const corridor = src.measured && relief.base && !relief.noSea
    ? ((await exec.run('riverCorridor', { grid: relief.base, rain: await simRunoff(def, { signal }), radiusKm: relief.radiusKm }, { signal })) as NonNullable<ReliefMap['corridor']>) : null;
  if (corridor) relief.corridor = corridor;
  opts.onProgress?.(0.1);
  const N = relief.N, k = 2 ** L, ground = new Uint8Array(3 * 6 * N * N), all: Array<{ face: number; x: number; y: number }> = [];
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  let done = 0, raised = 0;
  // (Each tile's heights sliced only as it is sent: twice as many sent as there are workers.)
  await inTurn(all, 2 * exec.size, async (t) => {
    const h = new Int16Array(T * T);
    for (let j = 0; j < T; j++) { const row = (t.face * N + t.y * T + j) * N + t.x * T; h.set(relief.data.subarray(row, row + T), j * T); }
    const job: GroundJob = { ...t, level: L, src, h, rain: null, water: waterPatch(water, t.face, L, t.x, t.y), corridor: corridor ? corridorPatch(corridor, t.face, L, t.x, t.y) : null };
    const r = (await exec.run('groundTile', job, { signal })) as GroundTile;
    if (r.rgb.length !== 3 * T * T) throw new Error('A tile of the ground came back damaged');
    for (let j = 0; j < T; j++) ground.set(r.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * ((t.face * N + t.y * T + j) * N + t.x * T));
    // (D282) Where it lays a lake, the map's ground is the water's flat surface, not the lake's bed.
    if (r.surface) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const v = r.surface[j * T + i], at = (t.face * N + t.y * T + j) * N + t.x * T + i;
      if (v === v && Math.round(v) > relief.data[at]) { relief.data[at] = Math.round(v); raised++; }
    }
    opts.onProgress?.(0.1 + (0.8 * ++done) / all.length);
  });
  // (D282) With its lakes laid, the whole planet's picture of the heights made again (its key marks them).
  if (raised && !relief.lakes) {
    relief.base = (await exec.run('reliefBase', { radiusKm: relief.radiusKm, N, data: relief.data, noSea: !!relief.noSea }, { signal })) as ElevationGrid;
    relief.lakes = true;
  }
  // (D291) Where the sea lies frozen, read smoothly of the foundation's climate; then the whole planet's picture, both
  // in a worker.
  const frozen = (await exec.run('frozenSea', { meshLevel: src.meshLevel, frozen: src.frozen, height: src.height, noSea: src.noSea, thin: src.world.thin }, { signal })) as FrozenSea;
  const base = (await exec.run('groundBase', { radiusKm: relief.radiusKm, N, data: relief.data, ground, noSea: !!relief.noSea, frozenSea: frozen }, { signal })) as ReliefMap['groundBase'];
  relief.frozenSea = frozen;
  relief.ground = ground;
  relief.groundBase = base;
  opts.onProgress?.(1);
  return relief;
}

/**
 * (D338) Works out a relief's water (D281) and with it its lakes as shapes for its map (detail/lakes.ts), in a
 * background worker: once for a relief (a second asking waits for the first), and before its ground lays the lakes'
 * surfaces into its heights (the shapes are read off the heights as the relief made them). The relief carries both;
 * they are not kept (worked out again in some seconds when the relief is read back).
 */
export function makeLakes(def: PlanetDefinition, relief: ReliefMap, opts: { signal?: AbortSignal } = {}): Promise<ReliefMap> {
  if (relief.lakeShapes && relief.water) return Promise.resolve(relief);
  const running = lakeRuns.get(relief);
  if (running) return running;
  const run = lakesNow(def, relief, opts).finally(() => lakeRuns.delete(relief));
  lakeRuns.set(relief, run);
  return run;
}
const lakeRuns = new WeakMap<ReliefMap, Promise<ReliefMap>>();
async function lakesNow(def: PlanetDefinition, relief: ReliefMap, opts: { signal?: AbortSignal }): Promise<ReliefMap> {
  if (relief.lakes) throw new Error('The lakes are worked out before they are laid into the relief\'s heights.');
  const p = planetPipeline(), params = simParams(def), signal = opts.signal;
  await simFoundation(def, { signal });
  const src = await groundSourceOf(p, def, params, { signal });
  const r = (await p.executor.run('reliefLakes', { src, data: relief.data, level: reliefLevel(relief), ...(relief.waterBase ? { heights: relief.waterBase } : {}) }, { signal })) as { water: ReliefWater; shapes: PlanetLakes };
  relief.water = r.water;
  relief.lakeShapes = r.shapes;
  return relief;
}

/** A planet's cover as the ground's pictures read it (its pixels; none for a picture that is not pixels). */
export const coverPicture = (c: { width: number; height: number; pixels: unknown } | null | undefined): CoverPicture | null =>
  c && c.pixels instanceof Uint8Array ? { width: c.width, height: c.height, pixels: c.pixels } : null;

/** Cells along a face's side at the relief's level (for the tests). */
export const reliefFaceCells = () => faceCells(RELIEF);

// Close-ups (D277): the relief over the region in view, as the map's close-up heights (D101's layout), made once the
// map rests and kept (the last three); one that still covers the view at the same fineness is used again.
type Bounds = { west: number; south: number; east: number; north: number };
/** Pixels finer than this (m) are drawn from the relief's close-ups rather than its whole picture (about 10 km a cell). */
export const RELIEF_CLOSE_M = 6000;
const grids = new Map<string, DetailGrid | 'working'>();
let lastGrid: DetailGrid | null = null;
const covers = (g: DetailGrid, v: Bounds) => {
  const east = g.west + g.width * g.dLon, south = g.north - g.height * g.dLat;
  const shift = 360 * Math.round((g.west + (g.width * g.dLon) / 2 - (v.west + v.east) / 2) / 360);
  return v.west + shift >= g.west && v.east + shift <= east && v.north <= g.north && v.south >= south;
};
/** Cells (degrees of latitude) the close-up of a region would have: the relief's, or coarser for a large region. */
const cellOf = (m: ReliefMap, r: Bounds, maxCells: number) => Math.max((reliefCellMetres(m) / (m.radiusKm * 1000)) * (180 / Math.PI), (r.north - r.south) / maxCells, ((r.east - r.west) * Math.max(0.05, Math.cos((((r.south + r.north) / 2) * Math.PI) / 180))) / maxCells);

/**
 * The relief's close-up heights for a view (`view`: what it shows; `around`: the region to make, larger): the last
 * made if it still covers the view as finely, else this region's if made; otherwise the last one (or null) while
 * this one is made (`start`: not while the map moves), and `onReady` is called once it is.
 */
export function reliefDetailSoon(m: ReliefMap, key: string, view: Bounds, around: Bounds, onReady: () => void, start = true, maxCells = 2048, cover: CoverPicture | null = null): DetailGrid | null {
  const want = cellOf(m, around, maxCells), coloured = !!(m.ground && cover);
  // (One made before the ground's colours came is made again with them, D279.)
  const usable = (g: DetailGrid) => g.key.startsWith(`relief:${key}:`) && !!g.colour === coloured;
  if (lastGrid && usable(lastGrid) && covers(lastGrid, view) && lastGrid.dLat <= want * 1.5) return lastGrid;
  const k = `${key}:${coloured ? 'ground:' : ''}${around.west.toFixed(2)},${around.north.toFixed(2)},${around.east.toFixed(2)},${around.south.toFixed(2)}`, have = grids.get(k);
  if (have && have !== 'working') { lastGrid = have; return have; }
  if (!have && start) {
    grids.set(k, 'working');
    setTimeout(() => {
      const g = reliefDetail(m, around, key, maxCells, coloured ? cover : null);
      grids.delete(k); grids.set(k, g);
      while (grids.size > 3) grids.delete(grids.keys().next().value!);
      lastGrid = g;
      onReady();
    }, 0);
  }
  return lastGrid && lastGrid.key.startsWith(`relief:${key}:`) ? lastGrid : null;
}

/** The close-up heights last made from a relief (for the tests): its key and size. */
export const lastReliefDetail = (): { key: string; width: number; height: number; dLat: number; coloured: boolean } | null => (lastGrid ? { key: lastGrid.key, width: lastGrid.width, height: lastGrid.height, dLat: lastGrid.dLat, coloured: !!lastGrid.colour } : null);

/** The relief's close-up heights for a view, made now (for exports; one that still covers it is used again). */
export function reliefDetailNow(m: ReliefMap, key: string, view: Bounds, around: Bounds, maxCells = 2048, cover: CoverPicture | null = null): DetailGrid {
  const want = cellOf(m, around, maxCells), coloured = !!(m.ground && cover);
  if (lastGrid && lastGrid.key.startsWith(`relief:${key}:`) && !!lastGrid.colour === coloured && covers(lastGrid, view) && lastGrid.dLat <= want * 1.5) return lastGrid;
  return (lastGrid = reliefDetail(m, around, key, maxCells, coloured ? cover : null));
}
