// Land from the real Earth in the interface (Map Studio, D4040): a planet's land built from pieces of the real Earth where
// it was asked for, and its close-ups laid from the same pieces, both in a worker of their own (planet/real-land/worker.ts,
// built to land-worker.js). The planet's own land stays as it is, kept apart: this is laid over it, and can be taken off.
import { reliefArray, type ReliefMap } from '../planet/detail/relief-map.ts';
import type { FromLand, ToLand } from '../planet/real-land/worker.ts';
import type { BuiltLand } from '../planet/real-land/maker.ts';
import type { PlanetCauses } from '../planet/real-land/causes.ts';
import type { LandFrom, PlanetDefinition } from '../planet/model/definition.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import type { PlanetLakes } from '../planet/detail/lakes.ts';

/** The building's own version: a change to how pieces are chosen or laid gives a new key; what is kept with a project stays as it was made. (2, D4045: mountain ranges laid along a planet's plate lines first. 3, D4053: each range by the size of its cause. 4, D4060: whole real islands, and the outline read finer along coasts. 5, D4068 and D4069: a planet's high lands from whole real high lands; the open sea's floor from real sea floor. 6, D4071 on: the water finished: a trench only by the size of its cause, the open floor one real floor from piece to piece.) */
export const REAL_LAND_VERSION = 6;
/** About how long a planet's building takes on a computer of four cores (s). */
export const REAL_LAND_SECONDS = 900;
/** What a planet's land built from the real Earth is kept under, beside its foundation (its own land's key has nothing of this). */
export const landKeyPart = (land: LandFrom, version = REAL_LAND_VERSION) => ({ realLand: version, ...land });
/** (D4045) The versions before whose land, kept with a project, stays in use as it was made (a recipe is laid the same by every version). */
export const REAL_LAND_VERSIONS_KEPT: readonly number[] = [1, 2, 3, 4, 5];
/** The planet with its own land: the same but for the choice. */
export function ownLandOf(def: PlanetDefinition): PlanetDefinition {
  if (!def.land) return def;
  const { land: _l, ...own } = def;
  return own;
}

const gone = () => new DOMException('Cancelled', 'AbortError');
const start = () => new Worker(new URL('land-worker.js', document.baseURI), { type: 'module' });

/** How the last building went (s), and the real places chosen, to read by the pictures' script (as window.__mapmaker is). */
const tellBuilt = (b: Pick<BuiltLand, 'chosen' | 'seconds'> & { all: number }) => { (window as { __mapmakerRealLand?: typeof b }).__mapmakerRealLand = b; };

/** Builds a planet's land from the real Earth, from its own (`own`: its relief with its whole picture; of a map made by hand the picture alone): minutes, in a worker of its own. */
export function buildRealLand(def: PlanetDefinition, own: ReliefMap | Pick<ReliefMap, 'radiusKm' | 'base'>, opts: { onProgress?: (share: number) => void; signal?: AbortSignal; /** (D4045) What the planet's history says of where ranges belong. */ causes?: PlanetCauses } = {}): Promise<ReliefMap> {
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) { reject(gone()); return; }
    const t0 = performance.now(), worker = start();
    const end = () => { worker.terminate(); opts.signal?.removeEventListener('abort', stop); };
    const stop = () => { end(); reject(gone()); };
    opts.signal?.addEventListener('abort', stop);
    worker.onerror = (e) => { end(); reject(new Error(e.message || 'The land could not be built.')); };
    worker.onmessage = (e: MessageEvent<FromLand>) => {
      const m = e.data;
      if (m.type === 'progress') { opts.onProgress?.(m.share); return; }
      end();
      if (m.type !== 'built') { reject(new Error(m.type === 'failed' ? m.message : 'The land could not be built.')); return; }
      const b = m.built, data = reliefArray(Int16Array, b.data.length);
      data.set(b.data);
      tellBuilt({ chosen: b.chosen, seconds: b.seconds, all: (performance.now() - t0) / 1000 });
      resolve({ radiusKm: b.radiusKm, N: b.N, data, base: b.base, land: b.recipe });
    };
    const g = own.base!;
    worker.postMessage({ type: 'build', id: 1, planet: { radiusKm: own.radiusKm, ...('data' in own ? { N: own.N, data: own.data } : {}), base: { width: g.width, height: g.height, step: g.step, data: g.data } }, seed: def.seed, ...(def.land?.outline !== undefined ? { outline: def.land.outline } : {}), ...(opts.causes ? { causes: opts.causes } : {}) } satisfies ToLand);
  });
}

// ---- Close-ups ----

type Bounds = { west: number; south: number; east: number; north: number };
interface Job { done: (m: { grid: DetailGrid; holes: boolean } | undefined) => void; failed: (e: Error) => void; share: (f: number) => void }
let closer: Worker | null = null, next = 1;
const jobs = new Map<number, Job>(), given: string[] = [], lakeJobs = new Map<number, { done: (l: PlanetLakes) => void; failed: (e: Error) => void }>();
/** Close-ups made with some of the Earth's tiles not to be had, and since when: made again after a minute. */
const holed = new WeakMap<DetailGrid, number>();
/** Whether a close-up lacked tiles and is worth making again. */
export const holedLongAgo = (g: DetailGrid): boolean => { const at = holed.get(g); return at !== undefined && performance.now() - at > 60_000; };
function worker(): Worker {
  if (closer) return closer;
  const w = start();
  w.onmessage = (e: MessageEvent<FromLand>) => {
    const m = e.data, j = jobs.get(m.id), l = lakeJobs.get(m.id);
    if (l) { lakeJobs.delete(m.id); if (m.type === 'lakes') l.done(m.lakes); else l.failed(new Error(m.type === 'failed' ? m.message : 'No lakes were carried.')); return; }
    if (!j) return;
    if (m.type === 'progress') { j.share(m.share); return; }
    jobs.delete(m.id);
    if (m.type === 'laid') j.done(m.made); else j.failed(new Error(m.type === 'failed' ? m.message : 'No close-up was laid.'));
  };
  w.onerror = () => { closer = null; given.length = 0; w.terminate(); for (const j of [...jobs.values(), ...lakeJobs.values()]) j.failed(new Error('No close-up could be laid.')); jobs.clear(); lakeJobs.clear(); };
  return (closer = w);
}
/** The lakes of land built from the real Earth: the real ones that lie whole on its pieces, carried with them (waters.ts). */
export function realLakesOf(m: ReliefMap): Promise<PlanetLakes> {
  return new Promise((done, failed) => { const id = next++; lakeJobs.set(id, { done, failed }); worker().postMessage({ type: 'lakes', id, recipe: m.land! } satisfies ToLand); });
}
/** One close-up laid from a planet's pieces (`key`: the planet's close-ups'), once the Earth's tiles are in; rejects with AbortError when given up. */
function lay(key: string, m: ReliefMap, region: Bounds, level: number, maxCells: number, prio: number, share: (f: number) => void, stop?: AbortSignal): Promise<DetailGrid> {
  return new Promise((resolve, reject) => {
    if (stop?.aborted) { reject(gone()); return; }
    const w = worker(), id = next++;
    if (!given.includes(key)) {
      w.postMessage({ type: 'land', key, recipe: m.land!, N: m.N, data: m.data } satisfies ToLand);
      given.push(key);
      while (given.length > 2) given.shift();
    }
    const drop = () => { if (jobs.delete(id)) { w.postMessage({ type: 'drop', id } satisfies ToLand); reject(gone()); } };
    stop?.addEventListener('abort', drop);
    const end = () => stop?.removeEventListener('abort', drop);
    jobs.set(id, {
      share,
      done: (made) => { end(); if (!made) { reject(gone()); return; } if (made.holes) holed.set(made.grid, performance.now()); resolve(made.grid); },
      failed: (e) => { end(); reject(e); },
    });
    w.postMessage({ type: 'close', id, key, ask: { region, level, maxCells, prio, slice: 40 } } satisfies ToLand);
  });
}

/**
 * A view's close-up on land built from the real Earth, and with it those of `rooms` (coarser, more around it: the
 * coarsest first, soon there), each handed to `onRoom` as it is laid.
 */
export async function realCloseGrid(key: string, m: ReliefMap, region: Bounds, level: number, maxCells: number, onProgress: (share: number) => void, rooms: ReadonlyArray<{ level: number; region: Bounds }> = [], onRoom: (g: DetailGrid) => void = () => undefined, stop?: AbortSignal): Promise<DetailGrid> {
  const order = [...rooms].sort((a, b) => a.level - b.level), others: Array<Promise<unknown>> = [];
  order.forEach((r, i) => { others.push(lay(key, m, r.region, r.level, maxCells, i === 0 ? 0 : 2e4 + 1e4 * i, () => undefined, stop).then(onRoom, () => undefined)); });
  return lay(key, m, region, level, maxCells, 1e4, onProgress, stop);
}
