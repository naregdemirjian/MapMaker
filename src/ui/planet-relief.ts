// A simulated planet's relief at about 5 km on its map (the Planet Studio's overhaul, Stage 2 step 12, second part,
// D277): read from the project where it is kept; otherwise, when asked for, made in the background workers (the whole
// planet at the coarsest level, then the relief's 384 tiles, blended where they join; D276) and kept with the project.
// Only for planets of the second calculation (D257), whose foundation it is made from.
import { Api } from './api.ts';
import { planetPipeline, simParams, simFoundation, foundationProjectNow } from './planet-engine.ts';
import { foundationKey } from '../planet/foundation.ts';
import { keyOf } from '../planet/state/hash.ts';
import { deflateInBrowser, inflateInBrowser } from '../planet/state/codec.ts';
import { reliefSourceOf } from '../planet/detail/source.ts';
import { RELIEF, KEPT, topWindowOf, bakeTile, type ReliefJob, type ReliefTop } from '../planet/detail/relief.ts';
import { reliefMapOf, encodeRelief, decodeRelief, reliefDetail, reliefCellMetres, type ReliefMap } from '../planet/detail/relief-map.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import { faceCells } from '../planet/detail/cube.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { ElevationGrid } from '../terrain/grid.ts';

/** The relief's own version: a change to how it is made gives it a new key (and planets a new relief). */
export const RELIEF_VERSION = 1;

/** The key a planet's relief is kept under: the planet as defined (its foundation's key) and the relief's version. */
const keys = new Map<string, string>();
export function reliefKey(def: PlanetDefinition): string {
  const text = JSON.stringify(def);
  let k = keys.get(text);
  if (!k) {
    k = keyOf({ relief: RELIEF_VERSION, foundation: foundationKey(def, simParams(def)) });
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
/** A planet's relief if it has been read or made this session. */
export const reliefLoaded = (def: PlanetDefinition): ReliefMap | null => (reliefFor(def) ? memo.get(reliefKey(def)) ?? null : null);
/** A planet's relief: as read or made this session, else as kept with the project (null if neither). */
export async function loadRelief(def: PlanetDefinition): Promise<ReliefMap | null> {
  const have = reliefLoaded(def);
  if (have) return have;
  const kept = await keptRelief(def);
  return kept ? remember(reliefKey(def), kept) : null;
}

/** Whether a planet can have a relief: one of the second calculation. */
export const reliefFor = (def: PlanetDefinition | null | undefined): boolean => !!def && def.engine === 2;

/** For the interface's own tests: fewer steps of erosion, so a relief is made in seconds (D277). */
let quickSteps: number | null = null;
export const setReliefQuick = (steps: number | null): void => { quickSteps = steps; };

/** The relief kept with the project, if it is (null: none kept, or kept in another layout). */
export async function keptRelief(def: PlanetDefinition): Promise<ReliefMap | null> {
  const project = foundationProjectNow();
  if (!project || !reliefFor(def)) return null;
  const bytes = await Api.relief(project, reliefKey(def)).catch(() => null);
  if (!bytes) return null;
  try { return await decodeRelief(bytes, inflateInBrowser); } catch { return null; }
}

/**
 * Makes a planet's relief in the background workers, and keeps it with the project. `onProgress` is told how far
 * along it is (0 to 1); `signal` stops it.
 */
export async function makeRelief(def: PlanetDefinition, opts: { onProgress?: (share: number) => void; signal?: AbortSignal } = {}): Promise<ReliefMap> {
  if (!reliefFor(def)) throw new Error('Only a planet of the second calculation has a detailed relief.');
  const p = planetPipeline(), params = simParams(def), exec = p.executor, signal = opts.signal;
  // Its foundation first (read from the project where kept, D269), then what the relief reads of it.
  await simFoundation(def, { signal });
  const src = await reliefSourceOf(p, def, params, { signal });
  opts.onProgress?.(0.02);
  const steps = quickSteps ?? undefined;
  const top = (await exec.run('reliefTop', { src, ...(steps !== undefined ? { steps } : {}) }, { signal })) as ReliefTop & { seconds: number };
  opts.onProgress?.(0.08);
  // The 384 tiles, as many at once as there are workers, their heights alone.
  const k = 2 ** RELIEF, raw = new Map<string, Float32Array>(), all: Array<{ face: number; x: number; y: number }> = [];
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  let done = 0;
  await Promise.all(all.map(async (t) => {
    const job: ReliefJob = { ...t, src, window: topWindowOf(top, t.face, t.x, t.y), heightsOnly: true, ...(steps !== undefined ? { steps } : {}) };
    const r = (await exec.run('reliefTile', job, { signal })) as { h: Float32Array };
    if (r.h.length !== KEPT * KEPT) throw new Error('A tile of the relief came back damaged');
    raw.set(`${t.face}/${t.x}/${t.y}`, r.h);
    opts.onProgress?.(0.08 + (0.82 * ++done) / all.length);
  }));
  // Their joins blended, into the map's relief (a little at a time, so the window stays responsive).
  const baked = new Map<string, Float32Array>();
  for (let i = 0; i < all.length; i++) {
    const t = all[i];
    baked.set(`${t.face}/${t.x}/${t.y}`, bakeTile(t.face, t.x, t.y, (q) => raw.get(`${q.face}/${q.x}/${q.y}`)));
    if (i % 16 === 15) { opts.onProgress?.(0.9 + (0.06 * i) / all.length); await new Promise((ok) => setTimeout(ok, 0)); if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); }
  }
  raw.clear();
  const map = reliefMapOf((f, x, y) => ({ h: baked.get(`${f}/${x}/${y}`)!, Q: new Float32Array(0), dir: new Int8Array(0) }), def.body.radiusKm, src.noSea);
  baked.clear();
  // The whole planet's picture, in a worker (some seconds of reading the relief).
  const base = (await exec.run('reliefBase', { radiusKm: map.radiusKm, N: map.N, data: map.data, noSea: !!map.noSea }, { signal })) as ElevationGrid;
  map.base = base;
  opts.onProgress?.(0.98);
  remember(reliefKey(def), map);
  // Kept with the project for next time.
  const project = foundationProjectNow();
  if (project) void encodeRelief(map, deflateInBrowser).then((bytes) => Api.saveRelief(project, reliefKey(def), bytes)).catch(() => undefined);
  opts.onProgress?.(1);
  return map;
}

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
export function reliefDetailSoon(m: ReliefMap, key: string, view: Bounds, around: Bounds, onReady: () => void, start = true, maxCells = 2048): DetailGrid | null {
  const want = cellOf(m, around, maxCells);
  if (lastGrid && lastGrid.key.startsWith(`relief:${key}:`) && covers(lastGrid, view) && lastGrid.dLat <= want * 1.5) return lastGrid;
  const k = `${key}:${around.west.toFixed(2)},${around.north.toFixed(2)},${around.east.toFixed(2)},${around.south.toFixed(2)}`, have = grids.get(k);
  if (have && have !== 'working') { lastGrid = have; return have; }
  if (!have && start) {
    grids.set(k, 'working');
    setTimeout(() => {
      const g = reliefDetail(m, around, key, maxCells);
      grids.delete(k); grids.set(k, g);
      while (grids.size > 3) grids.delete(grids.keys().next().value!);
      lastGrid = g;
      onReady();
    }, 0);
  }
  return lastGrid && lastGrid.key.startsWith(`relief:${key}:`) ? lastGrid : null;
}

/** The close-up heights last made from a relief (for the tests): its key and size. */
export const lastReliefDetail = (): { key: string; width: number; height: number; dLat: number } | null => (lastGrid ? { key: lastGrid.key, width: lastGrid.width, height: lastGrid.height, dLat: lastGrid.dLat } : null);

/** The relief's close-up heights for a view, made now (for exports; one that still covers it is used again). */
export function reliefDetailNow(m: ReliefMap, key: string, view: Bounds, around: Bounds, maxCells = 2048): DetailGrid {
  const want = cellOf(m, around, maxCells);
  if (lastGrid && lastGrid.key.startsWith(`relief:${key}:`) && covers(lastGrid, view) && lastGrid.dLat <= want * 1.5) return lastGrid;
  return (lastGrid = reliefDetail(m, around, key, maxCells));
}
