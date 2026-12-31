// Planets' close-ups in the interface (the Planet Studio's overhaul, step 15, D287 and D288): closer in than its relief
// (5 or 2.5 km a cell), a planet's map is drawn from close-ups made for the region in view once the map rests, at the
// level that fits the view (about 2.5 km, 1.2 km, 600 m, 300 m or 150 m a cell), coloured by their own ground; the
// relief meanwhile, and wherever the close-up has no tile. Their tiles are held in memory (the last 300) and kept by the
// local service on this computer for every project (capped, D287), read back before any is made again.
import { memoryStore, makeCloseUp, encodeCloseTile, decodeCloseTile, type CloseStore } from '../planet/detail/closeup.ts';
import { closeUpDetailGently, closeLevelFor, tilesOver, type CloseTiles } from '../planet/detail/closeup-map.ts';
import type { ReliefSource, ReliefTop, ReliefTileId } from '../planet/detail/relief.ts';
import { reliefLevel, type ReliefMap, type CoverPicture } from '../planet/detail/relief-map.ts';
import { waterPatch } from '../planet/detail/water.ts';
import { corridorPatch, type GroundJob, type GroundTile, type GroundSource } from '../planet/detail/ground.ts';
import { reliefSourceOf, groundSourceOf } from '../planet/detail/source.ts';
import { cellMetres } from '../planet/detail/cube.ts';
import { deflateInBrowser, inflateInBrowser } from '../planet/state/codec.ts';
import { foundationKey } from '../planet/foundation.ts';
import { keyOf } from '../planet/state/hash.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import { FADE_MS, shownOf, share, within } from '../terrain/detail-cache.ts';
import { planetPipeline, simParams, simFoundation } from './planet-engine.ts';
import { RELIEF_VERSION, reliefQuickSteps, topMade } from './planet-relief.ts';
import { Api } from './api.ts';
import { wearsColours } from './mapcolour-sim.ts';
import { holedLongAgo, landKeyPart, realCloseGrid } from './real-land.ts';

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
export const closeupKey = (def: PlanetDefinition): string => keyOf(def.land ? { closeups: CLOSEUP_VERSION, foundation: foundationKey(def, simParams(def)), land: landKeyPart(def.land) } : { closeups: CLOSEUP_VERSION, relief: RELIEF_VERSION, foundation: foundationKey(def, simParams(def)) });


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
      // (D432) The whole planet at the coarsest level: the one the planet's relief was made from this session, if it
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

/** (D433) A picture made with a close-up: a coarser level's over a region around it. */
interface Room { level: number; region: Bounds }
const given = () => new DOMException('Cancelled', 'AbortError');

/**
 * A close-up's picture made for the map: its heights (and colours) over a region at a level. (D433) And meanwhile, as
 * the levels above are blended, those of `rooms` (each its level's over its region, from the tiles the close-up is
 * made from: where none reaches, the relief), each handed to `onRoom` as soon as made. `stop`: given up (the tiles
 * being made let finish).
 */
async function closeGrid(def: PlanetDefinition, m: ReliefMap, key: string, region: Bounds, level: number, cover: CoverPicture | null, onProgress: (share: number) => void, signal?: AbortSignal, fine = true, rooms: Room[] = [], onRoom?: (g: DetailGrid) => void, stop?: AbortSignal): Promise<DetailGrid> {
  // (Map Studio, D4040) Land built from the real Earth: its close-ups laid from the same pieces, by the Earth's tiles.
  if (m.land) return realCloseGrid(key, m, region, level, REAL_CELLS, onProgress, rooms, onRoom, stop ?? signal);
  const ctx = await contextOf(def, key), exec = planetPipeline().executor, steps = reliefQuickSteps();
  const want = tilesOver(region, level, m.radiusKm), pending: Array<Promise<unknown>> = [];
  const onLevel = (L: number, heights: Map<string, Float32Array>) => {
    const r = rooms.find((q) => q.level === L);
    if (!r || !onRoom) return;
    const tiles = tilesOver(r.region, L, m.radiusKm).filter((t) => heights.has(`${t.face}/${t.x}/${t.y}`));
    pending.push(pictureOf(ctx, m, key, r.region, L, heights, tiles, cover, fine, () => undefined, signal, stop).then(onRoom, () => undefined));
  };
  const cu = await makeCloseUp(level, want, { src: ctx.src, top: ctx.top, exec, store: ctx.store }, { onProgress: (f) => onProgress(0.9 * f), signal, ...(stop ? { stop } : {}), ...(rooms.length ? { onLevel, levels: rooms.map((r) => r.level) } : {}), ...(steps !== null ? { steps } : {}) });
  const g = await pictureOf(ctx, m, key, region, level, cu.heights, want, cover, fine, (f) => onProgress(0.9 + 0.1 * f), signal, stop);
  await Promise.all(pending);
  return g;
}

/** (Map Studio, D4040) The most cells a side of a close-up of land built from the real Earth (the Earth map's own, detail-cache.ts). */
const REAL_CELLS = 4096;

/** A close-up's tiles at a level (`heights`, blended at their joins) as the map's picture of a region: their ground made for `tiles`. */
async function pictureOf(ctx: Context, m: ReliefMap, key: string, region: Bounds, level: number, heights: Map<string, Float32Array>, tiles: ReliefTileId[], cover: CoverPicture | null, fine: boolean, onProgress: (share: number) => void, signal?: AbortSignal, stop?: AbortSignal): Promise<DetailGrid> {
  const exec = planetPipeline().executor, c: CloseTiles = { level, heights };
  // Their ground (D288): each tile's colours and lakes at its own level, as the relief's (D279, D282).
  if (m.ground && m.water && cover) {
    const rgb = new Map<string, Uint8Array>(), surface = new Map<string, Float32Array>(), water = m.water;
    let done = 0;
    await Promise.all(tiles.map(async (t) => {
      if (stop?.aborted) throw given();
      const k = `${t.face}/${t.x}/${t.y}`, job: GroundJob = { ...t, level, src: ctx.ground, h: heights.get(k)!, rain: null, water: waterPatch(water, t.face, level, t.x, t.y), corridor: m.corridor ? corridorPatch(m.corridor, t.face, level, t.x, t.y) : null };
      const r = (await exec.run('groundTile', job, { signal })) as GroundTile;
      rgb.set(k, r.rgb);
      if (r.surface) surface.set(k, r.surface);
      onProgress(++done / tiles.length);
    }));
    c.rgb = rgb; c.surface = surface;
  }
  if (stop?.aborted) throw given();
  // (Laid out a little at a time: the map stays smooth meanwhile, D433.)
  return closeUpDetailGently(c, m, region, key, 2048, cover, fine, 16, signal, stop);
}

// The map's close-ups: one made at a time. (D433) With each, pictures a level or two coarser of more around it (ROOM);
// the last eight used kept; a making given up once the map rests on a view it is not for.
const KEEP = 8;
const grids = new Map<string, DetailGrid>();
let last: DetailGrid | null = null, making: { key: string; level: number; share: number; region: Bounds; stop: AbortController } | null = null, running: Promise<unknown> | null = null;
/** Keeps a picture made (`final`: a close-up of a view, not one of its rooms). */
const keep = (g: DetailGrid, final = true) => {
  grids.delete(g.key); grids.set(g.key, g);
  while (grids.size > KEEP) grids.delete(grids.keys().next().value!);
  if (final) last = g;
  // (Map Studio, D4040: a texture's heights made beforehand are large: the last few alone keep theirs until drawn.)
  let left = grids.size - 3;
  for (const old of grids.values()) if (left-- > 0) delete old.levels;
};
/** A kept picture used: kept longest. */
const touch = (g: DetailGrid) => { if (grids.get(g.key) === g) { grids.delete(g.key); grids.set(g.key, g); } };
/**
 * (D433) The pictures made with a close-up, as soon as the levels above it are blended: a level coarser over the view
 * with three tenths of it more on every side (1.6 times as wide), two coarser with eight tenths more (2.6 times),
 * three coarser with 1.6 more (4.2 times; where finer than the relief): two, five and eight turns of the wheel out,
 * with a little to spare. The tiles a close-up is made from reach that far anyway (1.7, 2.7 and 4.4 times at least),
 * so these cost their colours and pictures alone; zooming out, even fast, they show at once what comes into the view
 * (a cell to two to four pixels where each is wanted), under what was sharp, until the view's own close-up is made.
 */
const CLOSEUP_ROOM: ReadonlyArray<{ coarser: number; margin: number }> = [{ coarser: 3, margin: 1.6 }, { coarser: 2, margin: 0.8 }, { coarser: 1, margin: 0.3 }];
const covers = (g: DetailGrid, v: Bounds) => {
  const east = g.west + g.width * g.dLon, south = g.north - g.height * g.dLat;
  const shift = 360 * Math.round((g.west + (g.width * g.dLon) / 2 - (v.west + v.east) / 2) / 360);
  return v.west + shift >= g.west && v.east + shift <= east && v.north <= g.north && v.south >= south;
};
const levelOf = (g: DetailGrid) => Number(g.key.split(':')[2]);
/** Whether a region covers a view (longitudes taken round to the region's side of the planet). */
const regionCovers = (r: Bounds, v: Bounds) => {
  const shift = 360 * Math.round(((r.west + r.east) / 2 - (v.west + v.east) / 2) / 360);
  return v.west + shift >= r.west && v.east + shift <= r.east && v.north <= r.north && v.south >= r.south;
};

/**
 * (D433) What a planet's view is drawn with: its grids, the uppermost first, each laid over those after it (the last
 * over the planet's whole picture) with soft edges, as the Earth's terrain (D357); `fades`: how far each has come into
 * the picture (0 to 1); `settling`: one is still coming in (the view is to be drawn again at once).
 */
export interface CloseUpStack {
  grids: DetailGrid[]; fades: number[]; settling: boolean;
  /** The last grid covers the view: drawn to its edge (where it ends lies beyond the view). */
  hard: boolean;
}
/** The grids the map drew last, since when each, and whose (the planet's close-ups' key, coloured, with the fine pattern). */
let drawn: Array<{ grid: DetailGrid; since: number; whose: string }> = [];

/**
 * The grids to draw a planet's view with (`view`: what it shows) when its close-ups fit it at `level` (null: its
 * relief's own cells do, `base`'s picture). The finest that covers the view; while that is not as fine as wanted (or
 * none covers), over it the finer ones kept that show most of the view (what was sharp stays sharp: zooming out, the
 * close-up of a moment ago over the pictures made with it of more around it); under them, while one is still fading
 * in, what was drawn before. `base`: the relief's picture of the view, asked for only where no close-up covers it or
 * none is wanted. Where none at the level covers the view, its close-up is made (`start`: not while the map moves, and
 * one being made for another view is given up; `roomOf(m)`: the view with m of it more on every side), `onChange`
 * called as it goes and as each picture is made. `now`: the moment drawn (milliseconds, as performance.now() counts).
 */
export function closeUpStack(def: PlanetDefinition, m: ReliefMap, view: Bounds, level: number | null, roomOf: (margin: number) => Bounds | null, onChange: () => void, start: boolean, cover: CoverPicture | null, fine: boolean, base: () => DetailGrid | null, now: number): CloseUpStack | null {
  // (D352: with the land's fine pattern or without, as the map shows it.)
  // (Map Studio, D4040: those of land built from the real Earth have heights alone; its colours are the whole picture's.)
  const key = closeupKey(def), coloured = !!(m.ground && m.water && cover) && !m.land, grain = coloured && fine && !!m.pattern, whose = `${key}|${coloured}|${grain}`;
  // (Map Studio, D4009: a grid wearing the satellite colours has no ground colours of its own.)
  const mine = [...grids.values()].filter((g) => g.key.startsWith(`closeup:${key}:`) && (!!g.colour && !wearsColours(g)) === coloured && g.key.includes(':grain:') === grain);
  const shown = (g: DetailGrid) => drawn.some((s) => s.grid === g);
  // (The finer of two; of two as fine (the same tiles), the one drawn already, then the larger: always the same one,
  // whatever order they are kept in, or the picture would be drawn afresh each time the map is.)
  const area = (g: DetailGrid) => g.width * g.dLon * g.height * g.dLat;
  const order = (a: DetailGrid, b: DetailGrid) => (a.dLat < b.dLat * 0.999 ? -1 : b.dLat < a.dLat * 0.999 ? 1 : 0) || (shown(a) === shown(b) ? 0 : shown(a) ? -1 : 1) || area(b) - area(a) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const finer = (a: DetailGrid, b: DetailGrid | null) => !b || order(a, b) < 0;
  let best: DetailGrid | null = null;
  for (const g of mine) if (covers(g, view) && finer(g, best)) best = g;
  const enough = (g: DetailGrid) => level === null || (g.key.startsWith('closeup:') && levelOf(g) >= level && !holedLongAgo(g));
  if (start) {
    // (One being made for another view given up: its tiles made are kept.)
    if (making && !making.stop.signal.aborted && (making.level !== level || !regionCovers(making.region, view))) making.stop.abort();
    const region = level !== null && !(best && enough(best)) && !running ? roomOf(0.1) : null;
    if (level !== null && region) {
      // (Its rooms: those not yet covered as finely by one kept, and finer than the relief.)
      const rooms: Room[] = [];
      for (const r of CLOSEUP_ROOM) {
        const L = level - r.coarser, b = L > reliefLevel(m) ? roomOf(r.margin) : null;
        if (b && !mine.some((g) => levelOf(g) >= L && covers(g, b))) rooms.push({ level: L, region: b });
      }
      const stop = new AbortController();
      making = { key, level, share: 0, region, stop };
      running = closeGrid(def, m, key, region, level, coloured ? cover : null, (f) => { if (making) making.share = f; onChange(); }, undefined, fine, rooms, (g) => { keep(g, false); onChange(); }, stop.signal)
        .then((g) => keep(g), () => undefined)
        .finally(() => { making = null; running = null; onChange(); });
    }
  }
  // (Where no close-up covers the view, or none is wanted: the relief's own picture.)
  const all = [...mine];
  if (level === null || !best) {
    const b = base();
    if (b) { all.push(b); if (covers(b, view) && (level === null ? finer(b, best) || !best : !best)) best = b; }
  }
  type Part = { grid: DetailGrid; shows: Bounds; score: number };
  /** Of grids, the finer first: those that show something that neither a finer one does nor one drawn over them (`over`). */
  const telling = (parts: Part[], over: Part[] = []): Part[] => {
    const out: Part[] = [];
    for (const p of [...parts].sort((a, b) => order(a.grid, b.grid))) if (![...over, ...out].some((q) => within(p.shows, q.shows, view))) out.push(p);
    return out;
  };
  const most = (parts: Part[], n: number) => [...parts].sort((a, b) => b.score - a.score || order(a.grid, b.grid)).slice(0, Math.max(0, n)).sort((a, b) => order(a.grid, b.grid));
  const want: DetailGrid[] = [];
  if (!(best && enough(best))) {
    const parts: Part[] = [];
    for (const g of all) {
      // (Finer than what covers the view by a fifth at least: less would not be seen.)
      if (g === best || (best && g.dLat > best.dLat * 0.8)) continue;
      const shows = shownOf(g, view), sh = share(shows, view);
      if (shows && sh >= 0.02) parts.push({ grid: g, shows, score: sh + (enough(g) ? 1 : 0) });
    }
    for (const p of most(telling(parts), 2)) want.push(p.grid);
  }
  if (best) want.push(best);
  const fresh = want.map((g) => drawn.find((s) => s.grid === g) ?? { grid: g, since: now, whose });
  let before: typeof drawn = [];
  if (fresh.some((s) => now - s.since < FADE_MS) && fresh.length < 3) {
    const partOf = (s: { grid: DetailGrid }): Part | null => { const shows = shownOf(s.grid, view); return shows ? { grid: s.grid, shows, score: share(shows, view) } : null; };
    // (What is already all in hides what lies under it; what is fading in does not yet.)
    const over = fresh.filter((s) => now - s.since >= FADE_MS).map(partOf).filter((p): p is Part => !!p);
    const old = drawn.filter((s) => !want.includes(s.grid) && s.whose === whose).map(partOf).filter((p): p is Part => !!p);
    before = most(telling(old, over), 3 - fresh.length).map((p) => drawn.find((s) => s.grid === p.grid)!);
  }
  drawn = [...fresh, ...before];
  for (const s of drawn) touch(s.grid);
  if (!drawn.length) return null;
  const fades = drawn.map((s) => { const t = Math.max(0, Math.min(1, (now - s.since) / FADE_MS)); return t * t * (3 - 2 * t); });
  return { grids: drawn.map((s) => s.grid), fades, settling: fades.some((f) => f < 1), hard: covers(drawn[drawn.length - 1].grid, view) };
}

/** The map's close-up for a view, made now if none covers it (for exports, D288: each frame waits for its own). */
export async function closeUpNow(def: PlanetDefinition, m: ReliefMap, view: Bounds, region: Bounds, level: number, cover: CoverPicture | null = null, fine = true): Promise<DetailGrid> {
  const key = closeupKey(def), coloured = !!(m.ground && m.water && cover) && !m.land, grain = coloured && fine && !!m.pattern;
  const usable = (g: DetailGrid) => g.key.startsWith(`closeup:${key}:`) && (!!g.colour && !wearsColours(g)) === coloured && g.key.includes(':grain:') === grain && covers(g, view) && levelOf(g) >= level;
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
