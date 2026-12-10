// Planets' close-ups in the interface (the Planet Studio's overhaul, step 15, D287 and D288): closer in than its relief
// (5 or 2.5 km a cell), a planet's map is drawn from close-ups made for the region in view once the map rests, at the
// level that fits the view (about 2.5 km, 1.2 km, 600 m, 300 m or 150 m a cell), coloured by their own ground; the
// relief meanwhile, and wherever the close-up has no tile. Their tiles are held in memory (the last 300) and kept by the
// local service on this computer for every project (capped, D287), read back before any is made again.
import { memoryStore, makeCloseUp, encodeCloseTile, decodeCloseTile, type CloseStore } from '../planet/detail/closeup.ts';
import { closeUpDetail, closeLevelFor, tilesOver, type CloseTiles } from '../planet/detail/closeup-map.ts';
import type { ReliefSource, ReliefTop } from '../planet/detail/relief.ts';
import type { ReliefMap, CoverPicture } from '../planet/detail/relief-map.ts';
import { waterPatch } from '../planet/detail/water.ts';
import { corridorPatch, type GroundJob, type GroundTile, type GroundSource } from '../planet/detail/ground.ts';
import { reliefSourceOf, groundSourceOf } from '../planet/detail/source.ts';
import { cellMetres } from '../planet/detail/cube.ts';
import { deflateInBrowser, inflateInBrowser } from '../planet/state/codec.ts';
import { foundationKey } from '../planet/foundation.ts';
import { keyOf } from '../planet/state/hash.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import { planetPipeline, simParams, simFoundation } from './planet-engine.ts';
import { RELIEF_VERSION, reliefQuickSteps, topMade } from './planet-relief.ts';
import { Api } from './api.ts';

/** A planet's close-ups (`key`: the planet's, D287): in memory, and kept by the service. */
export function serviceStore(key: string, memory: CloseStore = memoryStore()): CloseStore {
  const writes: Array<() => Promise<unknown>> = [];
  let writing = 0;
  const pump = () => {
    while (writing < 4 && writes.length) {
      writing++;
      void writes.shift()!().catch(() => undefined).finally(() => { writing--; pump(); });
    }
  };
  return {
    get: (level, t) => memory.get(level, t),
    put(level, t, tile) {
      memory.put(level, t, tile);
      writes.push(async () => Api.saveCloseTile(key, level, t, await encodeCloseTile(level, t, tile, deflateInBrowser)));
      pump();
    },
    async load(level, tiles, signal) {
      const todo = tiles.filter((t) => !memory.get(level, t));
      let next = 0;
      const run = async () => {
        while (next < todo.length && !signal?.aborted) {
          const t = todo[next++], bytes = await Api.closeTile(key, level, t).catch(() => null);
          if (!bytes) continue;
          const got = await decodeCloseTile(bytes, inflateInBrowser, { level, ...t }).catch(() => null);
          if (got) memory.put(level, t, got.tile);
        }
      };
      await Promise.all(Array.from({ length: Math.min(6, todo.length) }, run));
    },
  };
}

/** The close-ups' own version (D286): a change to how they are made gives every planet's close-ups a new key. */
export const CLOSEUP_VERSION = 1;
/** A planet's key for its close-ups: its foundation, the relief's version and the close-ups' own. */
export const closeupKey = (def: PlanetDefinition): string => keyOf({ closeups: CLOSEUP_VERSION, relief: RELIEF_VERSION, foundation: foundationKey(def, simParams(def)) });


type Bounds = { west: number; south: number; east: number; north: number };
export { closeLevelFor };


/** What a planet's close-ups need, made once a session: what the relief reads of it, its coarsest level, its ground's source, its store. */
interface Context { src: ReliefSource; top: ReliefTop; ground: GroundSource; store: CloseStore }
const contexts = new Map<string, Promise<Context>>();
function contextOf(def: PlanetDefinition, key: string): Promise<Context> {
  let c = contexts.get(key);
  if (!c) {
    c = (async () => {
      const p = planetPipeline(), params = simParams(def), steps = reliefQuickSteps();
      await simFoundation(def);
      const src = await reliefSourceOf(p, def, params);
      // (D370) The whole planet at the coarsest level: the one the planet's relief was made from this session, if it
      // was (the same to the last bit), else made here.
      const top = topMade(def, steps ?? undefined) ?? ((await p.executor.run('reliefTop', { src, ...(steps !== null ? { steps } : {}) })) as ReliefTop);
      const ground = await groundSourceOf(p, def, params);
      return { src, top, ground, store: serviceStore(key, memoryStore(300)) };
    })();
    c.catch(() => contexts.delete(key));
    contexts.set(key, c);
    while (contexts.size > 2) contexts.delete(contexts.keys().next().value!);
  }
  return c;
}

/** A close-up's picture made for the map: its heights (and colours) over a region at a level. */
async function closeGrid(def: PlanetDefinition, m: ReliefMap, key: string, region: Bounds, level: number, cover: CoverPicture | null, onProgress: (share: number) => void, signal?: AbortSignal, fine = true): Promise<DetailGrid> {
  const ctx = await contextOf(def, key), exec = planetPipeline().executor, steps = reliefQuickSteps();
  const want = tilesOver(region, level, m.radiusKm);
  const cu = await makeCloseUp(level, want, { src: ctx.src, top: ctx.top, exec, store: ctx.store }, { onProgress: (f) => onProgress(0.9 * f), signal, ...(steps !== null ? { steps } : {}) });
  const tiles: CloseTiles = { level, heights: cu.heights };
  // Their ground (D288): each tile's colours and lakes at its own level, as the relief's (D279, D282).
  if (m.ground && m.water && cover) {
    const rgb = new Map<string, Uint8Array>(), surface = new Map<string, Float32Array>(), water = m.water;
    let done = 0;
    await Promise.all(want.map(async (t) => {
      const k = `${t.face}/${t.x}/${t.y}`, job: GroundJob = { ...t, level, src: ctx.ground, h: cu.heights.get(k)!, rain: null, water: waterPatch(water, t.face, level, t.x, t.y), corridor: m.corridor ? corridorPatch(m.corridor, t.face, level, t.x, t.y) : null };
      const r = (await exec.run('groundTile', job, { signal })) as GroundTile;
      rgb.set(k, r.rgb);
      if (r.surface) surface.set(k, r.surface);
      onProgress(0.9 + (0.1 * ++done) / want.length);
    }));
    tiles.rgb = rgb; tiles.surface = surface;
  }
  return closeUpDetail(tiles, m, region, key, 2048, cover, fine);
}

// The map's close-ups: one made at a time; the last three kept.
const grids = new Map<string, DetailGrid>();
let last: DetailGrid | null = null, making: { key: string; level: number; share: number } | null = null, running: Promise<unknown> | null = null;
const keep = (g: DetailGrid) => { grids.delete(g.key); grids.set(g.key, g); while (grids.size > 3) grids.delete(grids.keys().next().value!); last = g; };
const covers = (g: DetailGrid, v: Bounds) => {
  const east = g.west + g.width * g.dLon, south = g.north - g.height * g.dLat;
  const shift = 360 * Math.round((g.west + (g.width * g.dLon) / 2 - (v.west + v.east) / 2) / 360);
  return v.west + shift >= g.west && v.east + shift <= east && v.north <= g.north && v.south >= south;
};
const levelOf = (g: DetailGrid) => Number(g.key.split(':')[2]);

/**
 * The map's close-up for a view (`view`: what it shows; `region`: what to make, a little larger) at `level`: the last
 * made if it covers the view at that level or finer, and is coloured if the relief is; otherwise that one (or null)
 * while this one is made (`start`: not while the map moves), `onChange` called as it goes and once it is.
 */
export function closeUpSoon(def: PlanetDefinition, m: ReliefMap, view: Bounds, region: Bounds, level: number, onChange: () => void, start = true, cover: CoverPicture | null = null, fine = true): DetailGrid | null {
  // (D352: with the land's fine pattern or without, as the map shows it.)
  const key = closeupKey(def), coloured = !!(m.ground && m.water && cover), grain = coloured && fine && !!m.pattern;
  const usable = (g: DetailGrid) => g.key.startsWith(`closeup:${key}:`) && !!g.colour === coloured && g.key.includes(':grain:') === grain && covers(g, view);
  if (last && usable(last) && levelOf(last) >= level) return last;
  for (const g of grids.values()) if (usable(g) && levelOf(g) >= level) return (last = g);
  if (start && !making && !running) {
    making = { key, level, share: 0 };
    running = closeGrid(def, m, key, region, level, coloured ? cover : null, (f) => { if (making) making.share = f; onChange(); }, undefined, fine).then(keep, () => undefined)
      .finally(() => { making = null; running = null; onChange(); });
  }
  return last && usable(last) ? last : null;
}

/** The map's close-up for a view, made now if none covers it (for exports, D288: each frame waits for its own). */
export async function closeUpNow(def: PlanetDefinition, m: ReliefMap, view: Bounds, region: Bounds, level: number, cover: CoverPicture | null = null, fine = true): Promise<DetailGrid> {
  const key = closeupKey(def), coloured = !!(m.ground && m.water && cover), grain = coloured && fine && !!m.pattern;
  const usable = (g: DetailGrid) => g.key.startsWith(`closeup:${key}:`) && !!g.colour === coloured && g.key.includes(':grain:') === grain && covers(g, view) && levelOf(g) >= level;
  // (One being made for the map is let finish first: the workers are shared.)
  while (running) await running.catch(() => undefined);
  if (last && usable(last)) return last;
  for (const g of grids.values()) if (usable(g)) return (last = g);
  const job = closeGrid(def, m, key, region, level, coloured ? cover : null, () => undefined, undefined, fine);
  running = job.finally(() => { running = null; });
  const g = await job;
  keep(g);
  return g;
}

/** The close-up being made, if one is: its level and how far along (0 to 1). */
export const closeUpMaking = (): { level: number; share: number } | null => (making ? { level: making.level, share: making.share } : null);
/** The close-up last made (for the tests): its key, level and size, and whether it is coloured. */
export const lastCloseUp = (): { key: string; level: number; width: number; height: number; coloured: boolean } | null => (last ? { key: last.key, level: levelOf(last), width: last.width, height: last.height, coloured: !!last.colour } : null);
/** About how fine a level's cells are, in words (on an Earth-sized planet). */
export const closeLevelWords = (level: number, radiusKm: number): string => { const m = cellMetres(level, radiusKm); return m >= 1000 ? `about ${(m / 1000).toFixed(1).replace(/\.0$/, '')} km` : `about ${Math.round(m / 50) * 50} m`; };
