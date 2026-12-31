// A simulated planet's relief at about 5 km on its map (the Planet Studio's overhaul, Stage 2 step 12, second part,
// D277): read from the project where it is kept; otherwise, when asked for, made in the background workers (the whole
// planet at the coarsest level, then the relief's 384 tiles, blended where they join; D276) and kept with the project.
// Only for planets of the second calculation (D257), whose foundation it is made from.
import { Api } from './api.ts';
import { planetPipeline, simParams, simFoundation, simCover, simRunoff, foundationProjectNow } from './planet-engine.ts';
import { wearsColours } from './mapcolour-sim.ts';
import { foundationKey } from '../planet/foundation.ts';
import { keyOf } from '../planet/state/hash.ts';
import { deflateInBrowser, inflateInBrowser } from '../planet/state/codec.ts';
import { reliefSourceOf, groundSourceOf } from '../planet/detail/source.ts';
import { RELIEF, HIGH, type ReliefTop } from '../planet/detail/relief.ts';
import { makeStandardRelief, makeHighRelief, type ReliefKept } from '../planet/detail/whole.ts';
import { heightsPicture, heightsPictureAgain, groundPicture } from '../planet/detail/pictures.ts';
import { reliefMapOf, encodeRelief, decodeRelief, reliefDetail, reliefCellMetres, reliefLevel, reliefArray, markPicture, type ReliefMap, type CoverPicture } from '../planet/detail/relief-map.ts';
import { corridorPatch, type GroundJob, type GroundTile, type FrozenSea, type GroundSource } from '../planet/detail/ground.ts';
import { waterPatch, type ReliefWater } from '../planet/detail/water.ts';
import type { PlanetLakes } from '../planet/detail/lakes.ts';
import { T, faceDir, cellA, cellB, lonLatOf } from '../planet/detail/cube.ts';
import { decodeEarthPattern, type EarthPattern } from '../planet/detail/pattern.ts';
import { decodeEarthFiner, planetFiner, type EarthFiner } from '../planet/detail/finer.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import { faceCells } from '../planet/detail/cube.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { ElevationGrid } from '../terrain/grid.ts';
import { buildRealLand, realLakesOf, landKeyPart, ownLandOf, REAL_LAND_VERSIONS_KEPT } from './real-land.ts';
import { causesOf, type PlanetCauses } from '../planet/real-land/causes.ts';
import { meshAt } from '../planet/mesh/icosphere.ts';

/**
 * The relief's own version: a change to how it is made gives it a new key, and planets with no relief yet get the
 * new one. (10, D350: no block of the crust and no ridge raised more than 3 km above the foundation's height, none sunk more than 3 km below it; 9, D343: at 5 km a stream cuts a valley of its own from 200 km² of drainage, not 800; 8, D335: the lesser plumes' volcanoes on the sea floor; 7, D333: a hotspot's volcano at sea has gentle slopes above the water, is cut back with age and sinks as its plate carries it off the plume's swell; 6, D328: an island arc's ridge under the sea stands twice as high; 5, D321: an arc stands 40 to 280 km behind its trench, not by the slab's dip; 4, D313: the blocks quiet on low ground, only great rivers' mouths flooded; 3, D308: making the cells'
 * means right shuts no hollows; 2, D296: the crust's blocks move.)
 */
export const RELIEF_VERSION = 10;
/**
 * Versions before whose reliefs, kept with a project, stay in use as they are (D308): a planet's detailed land that
 * is kept is not made again by itself because the way of making it changed. Newest first.
 */
export const RELIEF_VERSIONS_KEPT: readonly number[] = [9, 8, 7, 6, 5, 4, 3, 2];

/** How fine a relief is made (D283): Standard at about 5 km (the relief's level), High refined to about 2.5 km. */
export type ReliefQuality = 'standard' | 'high';
/** The level a quality's relief is made at. */
export const qualityLevel = (q: ReliefQuality): number => (q === 'high' ? HIGH : RELIEF);

/** The key of a planet's relief as a version of the relief kept it. */
const reliefKeyAt = (def: PlanetDefinition, quality: ReliefQuality, version: number): string => keyOf({ relief: version, foundation: foundationKey(def, simParams(def)), ...(quality === 'standard' ? {} : { quality }) });
/** (Map Studio, D4040) The key of a planet's land built from the real Earth: one of its own beside its own land's, by the building's version alone (a kept one stays whatever the relief becomes). */
const realKey = (def: PlanetDefinition, quality: ReliefQuality, version?: number): string => keyOf({ ...landKeyPart(def.land!, version), foundation: foundationKey(def, simParams(def)), ...(quality === 'standard' ? {} : { quality }) });
/** The keys a planet's kept relief is looked for under: today's, then those of the versions before that stay in use. */
export const reliefKeysKept = (def: PlanetDefinition, quality: ReliefQuality = 'standard'): string[] => (def.land ? [reliefKey(def, quality), ...REAL_LAND_VERSIONS_KEPT.map((v) => realKey(def, quality, v))] : [reliefKey(def, quality), ...RELIEF_VERSIONS_KEPT.map((v) => reliefKeyAt(def, quality, v))]);
/** The key a planet's relief is kept under: the planet as defined (its foundation's key), the relief's version and its quality (High's apart, D283). */
const keys = new Map<string, string>();
export function reliefKey(def: PlanetDefinition, quality: ReliefQuality = 'standard'): string {
  const text = `${quality}:${JSON.stringify(def)}`;
  let k = keys.get(text);
  if (!k) {
    k = def.land ? realKey(def, quality) : reliefKeyAt(def, quality, RELIEF_VERSION);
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
 * About how long each part of making a relief of a quality takes (s) with `workers` workers, on the computer these
 * were measured on (D345, after it was made faster, in the app: on one core a tile at 5 km takes 1.25 s and one at
 * 2.5 km 0.95 s on an Earth-like planet, less with more sea; the whole planet at the coarsest level 11 s; the joins
 * no time of their own, D432: blended on the interface's own thread while the workers make the tiles, not in 7 s after
 * the last). `fromKept`: High refined from the relief at 5 km made this session, not from one made again. `ground`:
 * what follows before the map shows it (its lakes' water by one worker, its ground's tiles, its whole pictures).
 */
export function reliefParts(quality: ReliefQuality, workers: number, fromKept = false): { top: number; tiles: number; joins: number; finer: number; picture: number; ground: number } {
  const w = Math.max(1, workers), high = quality === 'high', again = !(high && fromKept);
  return {
    top: again ? 11 : 0, tiles: again ? (384 * 1.25) / w : 0, joins: 0, finer: high ? (1536 * 0.95) / w : 0, picture: 1 + (high ? 14 : 4) / w,
    ground: 10 + (high ? 1536 * 0.17 + 20 : 384 * 0.13 + 6) / w,
  };
}
/**
 * How much slower (or faster) than measured this computer has made reliefs (D345): the time its last ones took over
 * what `reliefParts` gave for them, remembered on this computer. 1 until one has been made here. (The estimate said
 * six minutes where a relief took half an hour: it knew nothing of the computer it ran on.)
 */
const PACE_KEY = 'mapmaker.reliefPace';
export function reliefPace(): number {
  try {
    const v = Number(globalThis.localStorage?.getItem(PACE_KEY));
    if (v > 0.1 && v < 50) return v;
    // (D502, longwork-20) Until a relief has been made here, the pace the computer test measured.
    const t = Number(globalThis.localStorage?.getItem(TEST_PACE_KEY));
    return t > 0.1 && t < 50 ? t : 1;
  } catch { return 1; }
}
const TEST_PACE_KEY = 'mapmaker.reliefPaceTest';
/** (D502, longwork-20) The pace the computer test measured (its whole planet at 5 km against what the parts say). */
export function learnTestPace(wholeSeconds: number, workers: number): void {
  const p = reliefParts('standard', workers), expected = p.top + p.tiles;
  if (!(expected > 0) || !(wholeSeconds > 0)) return;
  try { globalThis.localStorage?.setItem(TEST_PACE_KEY, String(wholeSeconds / expected)); } catch { /* (not remembered) */ }
}
function learnPace(expected: number, took: number): void {
  if (!(expected > 5) || !(took > 5)) return;
  // (Half the old pace, half the new: one odd making, with the computer busy, does not set it.)
  try { const had = globalThis.localStorage?.getItem(PACE_KEY), now = took / expected; globalThis.localStorage?.setItem(PACE_KEY, String(had ? (reliefPace() + now) / 2 : now)); } catch { /* (not remembered) */ }
}
/**
 * (D345) How the last relief made on this computer went: how long it took against what was expected, with how many
 * workers, and what its tiles took the workers that made them. Remembered on this computer, and said in words where
 * the map says the land is in detail: from these it shows whether a computer is slow at each tile (its processor) or
 * its workers do not all work at once (the time in all is far more than the tiles' own, shared among them).
 */
export interface ReliefMaking { quality: ReliefQuality; fromKept: boolean; seconds: number; expected: number; workers: number; tiles: number; tileSeconds: number; quick: boolean }
const LAST_KEY = 'mapmaker.reliefLast';
let lastMade: ReliefMaking | null = null;
function noteMaking(m: ReliefMaking): void {
  lastMade = m;
  if (!m.quick) try { globalThis.localStorage?.setItem(LAST_KEY, JSON.stringify(m)); } catch { /* (not remembered) */ }
}
export function lastMaking(): ReliefMaking | null {
  if (lastMade) return lastMade;
  try { const text = globalThis.localStorage?.getItem(LAST_KEY); return text ? (JSON.parse(text) as ReliefMaking) : null; } catch { return null; }
}
/** The last making in words. */
export function sayMaking(m: ReliefMaking): string {
  const whole = Math.round(m.seconds), time = whole < 90 ? `${whole} seconds` : `${Math.floor(whole / 60)} min ${whole % 60} s`;
  const each = m.tiles ? m.tileSeconds / m.tiles : 0, busy = m.seconds > 0 ? m.tileSeconds / m.seconds : 0;
  return `The last one made on this computer (${m.quality === 'high' ? (m.fromKept ? 'High' : 'High') : 'Standard'}) took ${time} with ${m.workers} workers: ${m.tiles.toLocaleString('en')} tiles at ${each.toFixed(2)} s each on a core, ${busy.toFixed(1)} cores busy on average.`;
}

/** About how long making a relief of a quality takes here until the map shows it (s): its parts, at this computer's pace. */
export function reliefSeconds(quality: ReliefQuality, workers: number, fromKept = false): number {
  const p = reliefParts(quality, workers, fromKept);
  return reliefPace() * (p.top + p.tiles + p.joins + p.finer + p.picture + p.ground);
}
/** About how long, in words. */
export const sayMinutes = (s: number): string => (s < 40 ? 'under a minute' : s < 90 ? 'about a minute' : `about ${Math.round(s / 60)} minutes`);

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
    // (D432: in memory shared with the workers, as a relief made here.)
    try { return await decodeRelief(bytes, inflateInBrowser, true); } catch { /* (kept in another layout: the next) */ }
  }
  return null;
}

/**
 * Makes a planet's relief in the background workers, and keeps it with the project. `onProgress` is told how far
 * along it is (0 to 1); `signal` stops it. Of `quality` High (D283): the relief at about 5 km, then refined from it to
 * about 2.5 km.
 */
export async function makeRelief(def: PlanetDefinition, opts: { onProgress?: (share: number) => void; signal?: AbortSignal; quality?: ReliefQuality; own?: ElevationGrid } = {}): Promise<ReliefMap> {
  if (!reliefFor(def)) throw new Error('Only a planet of the second calculation has a detailed relief.');
  if (def.land) return makeRealRelief(def, opts);
  const quality = opts.quality ?? 'standard', high = quality === 'high';
  const p = planetPipeline(), params = simParams(def), exec = p.executor, signal = opts.signal;
  // Its foundation first (read from the project where kept, D269), then what the relief reads of it.
  await simFoundation(def, { signal });
  const src = await reliefSourceOf(p, def, params, { signal });
  opts.onProgress?.(0.02);
  // (D432) Its heights in memory shared with the workers from the start, where it can be: its whole pictures and its
  // lakes are made from them as they are, not from a copy each (High's: 200 MB a time).
  const steps = quickSteps ?? undefined, more = { signal, ...(steps !== undefined ? { steps } : {}), shared: true };
  // (D345) High after the relief at 5 km was made this session: refined from that as it was made, not from one made
  // again (the same relief to the last bit).
  let kept = high ? keptFor(def, steps) : null;
  const again = !kept;
  // (How far along: each part's share of the whole as long as it is expected to take here, so that what is left
  // can be told from what has passed.)
  const t0 = performance.now(), parts = reliefParts(quality, exec.size, !again), whole = parts.top + parts.tiles + parts.joins + parts.finer + parts.picture;
  const before = { top: 0, tiles: parts.top, joins: parts.top + parts.tiles, finer: parts.top + parts.tiles + parts.joins };
  const at = (part: 'top' | 'tiles' | 'joins' | 'finer', share: number) => opts.onProgress?.(Math.max(0.02, Math.min(0.99, (before[part] + parts[part] * share) / whole)));
  // (What its tiles took the workers, for the note of how this computer did.)
  const tiles = { n: 0, seconds: 0 }, onTile = (_level: number, seconds: number) => { tiles.n++; tiles.seconds += seconds; };
  let map: ReliefMap | null = null;
  if (!kept) {
    const made = await makeStandardRelief(src, exec, { ...more, onProgress: at, onTile });
    map = made.map; kept = made.kept;
    // (Kept for a finer making later this session: one planet's, some 180 MB.)
    if (!high) { keptFlows.clear(); keptFlows.set(reliefKey(def, 'standard'), { kept, steps }); }
    // (D432) And the whole planet at the coarsest level it was made from, for the planet's close-ups: some 5 MB.
    keepTop(def, steps, made.top);
  }
  if (high) {
    // (D432) Refined from the relief at 5 km made this session: its water is that relief's, not worked out again.
    const water = keptWater.get(kept);
    map = await makeHighRelief(kept, src, exec, { ...more, onProgress: at, onTile });
    if (water) givenWater.set(map, water);
  }
  if (!map) throw new Error('No relief was made');
  // (D345) Its lakes' water is begun at once, by one worker, beside its whole picture (its ground waits for both).
  const lakes = makeLakes(def, map, { signal });
  lakes.catch(() => undefined);
  // (D432) The relief at 5 km's water, for a finer relief refined from it later this session.
  if (!high) keptWater.set(kept, lakes.then((m) => m.water, () => undefined));
  // The whole planet's picture, by the workers in bands (some seconds of reading the relief).
  map.base = await heightsPicture(exec, map, { signal });
  // (D432) Made of its heights as they are now: when its ground lays its lakes into them, made again where they reach alone.
  pictureMarks.set(map, { base: map.base, pixels: null });
  remember(reliefKey(def, quality), map);
  // (What it took against what was expected: this computer's pace, for the next estimate. Not the tests' quick ones.)
  const took = (performance.now() - t0) / 1000;
  if (steps === undefined) learnPace(whole, took);
  noteMaking({ quality, fromKept: !again, seconds: took, expected: whole, workers: exec.size, tiles: tiles.n, tileSeconds: tiles.seconds, quick: steps !== undefined });
  // (D285) A finer one made: the coarser no longer held (the map uses the finest), nor what it was refined from.
  if (high) { memo.delete(reliefKey(def, 'standard')); keptFlows.clear(); }
  // Kept with the project for next time.
  const project = foundationProjectNow();
  if (project) void encodeRelief(map, deflateInBrowser).then((bytes) => Api.saveRelief(project, reliefKey(def, quality), bytes)).catch(() => undefined);
  opts.onProgress?.(1);
  return map;
}

/**
 * (Map Studio, D4040) A planet's land built from pieces of the real Earth, from its own land in detail (which stays, kept
 * apart), and kept with the project under a key of its own. One quality: its close-ups are laid from the same pieces.
 */
async function makeRealRelief(def: PlanetDefinition, opts: { onProgress?: (share: number) => void; signal?: AbortSignal; own?: ElevationGrid }): Promise<ReliefMap> {
  // (`own`: the heights of a map made by hand, which are not to be made from a history.)
  const own = opts.own ? { radiusKm: def.body.radiusKm, base: opts.own } as Pick<ReliefMap, 'radiusKm' | 'base' | 'noSea'> : (await loadBestRelief(ownLandOf(def)))?.relief;
  if (!own?.base) throw new Error('Its own land in detail is made first: the real land is chosen to fit it.');
  if (own.noSea) throw new Error('Only a planet with a sea can be built from the real Earth.');
  // (D4045) What its history says of where mountain ranges belong: its plate lines of today and its crust's cells (a map made by hand has none).
  let causes: PlanetCauses | undefined;
  if (!opts.own) {
    const p = planetPipeline(), params = simParams(def), o = { signal: opts.signal };
    await simFoundation(def, o);
    const lines = (await p.product('features', def, params, o)).data as unknown as Parameters<typeof causesOf>[0], history = (await p.product('tectonics', def, params, o)).data as unknown as Parameters<typeof causesOf>[1];
    causes = causesOf(lines, history, meshAt(params.level as number).xyz);
  }
  const map = await buildRealLand(def, own, { ...opts, ...(causes ? { causes } : {}), onProgress: (f) => opts.onProgress?.(0.99 * f) });
  remember(reliefKey(def), map);
  const project = foundationProjectNow();
  if (project) void encodeRelief(map, deflateInBrowser).then((bytes) => Api.saveRelief(project, reliefKey(def), bytes)).catch(() => undefined);
  opts.onProgress?.(1);
  return map;
}

/**
 * (D345) What the relief at 5 km made last this session leaves for a finer making (detail/whole.ts `ReliefKept`), by
 * the relief's key and the steps it was made with: one planet's at a time.
 */
const keptFlows = new Map<string, { kept: ReliefKept; steps: number | undefined }>();
const keptFor = (def: PlanetDefinition, steps: number | undefined): ReliefKept | null => {
  const k = keptFlows.get(reliefKey(def, 'standard'));
  return k && k.steps === steps ? k.kept : null;
};
/** Whether making a planet's relief finer now would be refined from the relief at 5 km made this session (D345: no making it again). */
export const finerFromKept = (def: PlanetDefinition): boolean => !!keptFor(def, quickSteps ?? undefined);
/**
 * (D432) The water of the relief at 5 km made this session, by what a finer relief is refined from (once worked out
 * with its lakes); and, for a finer relief refined from it, that water until the finer relief's own lakes are made.
 * High's water is worked out from the relief at 5 km's own heights at the water's level (D284), in whole metres as
 * they are: with the planet's climate as it was (`waterSource`), the same water to the last bit. Given, it is not
 * worked out again (some seconds of a worker).
 */
const keptWater = new WeakMap<ReliefKept, Promise<ReliefWater | undefined>>();
const givenWater = new WeakMap<ReliefMap, Promise<ReliefWater | undefined>>();
/** (D432) What each relief's water was worked out with: the planet's ground source (its climate, as the water reads it). */
const waterSource = new WeakMap<ReliefWater, GroundSource>();
/** (D432) Whether two values are the same to the last bit: typed arrays by their bytes, arrays and objects by their parts. */
function sameBits(a: unknown, b: unknown): boolean {
  if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
    if (a.constructor !== b.constructor || a.byteLength !== b.byteLength) return false;
    const x = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), y = new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !ArrayBuffer.isView(a) && !ArrayBuffer.isView(b) && Array.isArray(a) === Array.isArray(b)) {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => k in b && sameBits((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return Object.is(a, b);
}

/**
 * (D432) The whole planet at the coarsest level that the relief made last this session was made from (relief.ts
 * `ReliefTop`: 393,216 cells, some 5 MB), by the relief's key and the steps it was made with: one planet's at a time.
 * The planet's close-ups start from it (ui/planet-closeups.ts) and do not make it again (7 to 11 s): it is the same
 * to the last bit, made by the same task from the same planet. Another planet, the planet changed, or other steps:
 * none (`topMade` null).
 */
let keptTop: { key: string; steps: number | undefined; top: ReliefTop } | null = null;
/** Keeps a planet's whole planet at the coarsest level, made with `steps` (exported for the tests). */
export const keepTop = (def: PlanetDefinition, steps: number | undefined, top: ReliefTop): void => { keptTop = { key: reliefKey(def, 'standard'), steps, top }; };
/** A planet's whole planet at the coarsest level made this session with `steps`, if it is kept (null if not). */
export const topMade = (def: PlanetDefinition, steps: number | undefined): ReliefTop | null =>
  keptTop && keptTop.steps === steps && keptTop.key === reliefKey(def, 'standard') ? keptTop.top : null;

/**
 * The ground's own version (D279; 2, D280: bare ground by its slope and rock; 3, D282: lakes; 4, D291: nothing read of
 * whole foundation cells; 5, D293: green beside rivers; 6, D341: near a limit between kinds of land the colour is
 * their mix; 7, D346: a river's belt along its own line; 8, D347: steep ground as the Earth's; 9, D352: the land's
 * fine pattern learned from the Earth's photograph): a change to how it is made gives the planets' reliefs a new ground.
 */
export const GROUND_VERSION = 9;

let earthPattern: Promise<EarthPattern | null> | null = null;
/**
 * (D352) The Earth's fine pattern (data/terrain/earth-pattern.bin; detail/pattern.ts), loaded once from the
 * interface's data folder; null where it cannot be read (a planet's ground is then made without its fine pattern).
 */
export function loadEarthPattern(url = 'data/terrain/earth-pattern.bin'): Promise<EarthPattern | null> {
  if (!earthPattern) {
    earthPattern = (async () => {
      try {
        const res = await fetch(url);
        return res.ok ? decodeEarthPattern(await inflateInBrowser(new Uint8Array(await res.arrayBuffer()))) : null;
      } catch { return null; }
    })();
  }
  return earthPattern;
}
/** (For the tests, and where the data is at hand already.) The Earth's fine pattern given, or none. */
export const setEarthPattern = (e: EarthPattern | null): void => { earthPattern = Promise.resolve(e); };

let earthFiner: Promise<EarthFiner | null> | null = null;
/**
 * (D369) The Earth's finer pattern (data/terrain/earth-finer.bin; detail/finer.ts), loaded once from the interface's
 * data folder; null where it cannot be read (a planet's pictures closer in are then drawn without it).
 */
export function loadEarthFiner(url = 'data/terrain/earth-finer.bin'): Promise<EarthFiner | null> {
  if (!earthFiner) {
    earthFiner = (async () => {
      try {
        const res = await fetch(url);
        return res.ok ? decodeEarthFiner(await inflateInBrowser(new Uint8Array(await res.arrayBuffer()))) : null;
      } catch { return null; }
    })();
  }
  return earthFiner;
}
/** (For the tests.) The Earth's finer pattern given, or none. */
export const setEarthFiner = (e: EarthFiner | null): void => { earthFiner = Promise.resolve(e); };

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
/**
 * (D432) A relief's whole picture of its heights made here of its heights as they were (`base`), and the pixels of it
 * that the cells changed since can reach (`pixels`, detail/relief-map.ts markPicture): its lakes laid into its
 * heights, the picture is made again in those pixels alone. Kept until then; none for a relief read back from the
 * project (its picture is made again whole, as before).
 */
const pictureMarks = new WeakMap<ReliefMap, { base: ElevationGrid; pixels: Uint8Array | null }>();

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
  const L = reliefLevel(relief), lakes = makeLakes(def, relief, { signal });
  lakes.catch(() => undefined);
  // (D291) Where the sea lies frozen, read smoothly of the foundation's climate in a worker: (D432) begun beside the
  // lakes, for it needs nothing of them nor of the ground (it was begun after the ground's tiles, the other workers idle).
  const freezing = exec.run('frozenSea', { meshLevel: src.meshLevel, frozen: src.frozen, height: src.height, noSea: src.noSea, thin: src.world.thin }, { signal }) as Promise<FrozenSea>;
  freezing.catch(() => undefined);
  // (D293) The land its rivers water: the rivers its map draws (down the relief's whole picture, by the water that runs
  // off its land), each with a belt as wide as the water it carries makes it. Only where plants colour the land.
  const corridor = src.measured && relief.base && !relief.noSea
    ? ((await exec.run('riverCorridor', { grid: relief.base, rain: await simRunoff(def, { signal }), radiusKm: relief.radiusKm }, { signal })) as NonNullable<ReliefMap['corridor']>) : null;
  if (corridor) relief.corridor = corridor;
  // (D345: the lakes' water and the rivers' belts are worked out side by side, each by a worker.)
  await lakes;
  const water = relief.water!;
  opts.onProgress?.(0.1);
  // (D432: its colours in memory shared with the workers, where it can be: its whole picture is made from them as they are.)
  const N = relief.N, k = 2 ** L, ground = reliefArray(Uint8Array, 3 * 6 * N * N), all: Array<{ face: number; x: number; y: number }> = [];
  for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
  let done = 0, raised = 0;
  // (D432) Where its whole picture of the heights was made here of its heights as they are, the pixels of it each cell
  // raised can reach, marked as the lakes are laid: the picture is then made again in those pixels alone.
  const marks = pictureMarks.get(relief), before = marks && relief.base && marks.base === relief.base ? relief.base : null;
  const again = before ? (marks!.pixels ??= new Uint8Array(before.width * before.height)) : null;
  // (D352) Where the ground lays a lake, on the whole picture's pixels: no fine pattern of the land there.
  const earth = src.measured && !relief.noSea ? await loadEarthPattern() : null, PW = earth?.width ?? 0, PH = earth?.height ?? 0;
  const lakePixels = earth ? new Uint8Array(PW * PH) : null, dir: [number, number, number] = [0, 0, 0];
  const lakeAt = (face: number, gi: number, gj: number) => {
    const [lon, lat] = lonLatOf(faceDir(face, cellA(gi, N), cellB(gj, N), dir));
    const y = Math.max(0, Math.min(PH - 1, Math.floor(((90 - lat) / 180) * PH))), x = Math.floor(((lon + 180) / 360) * PW);
    const half = Math.min(PW >> 3, Math.floor(((0.5 * (90 / N)) / Math.max(0.02, Math.cos((lat * Math.PI) / 180))) / (360 / PW)));
    for (let d = -half; d <= half; d++) lakePixels![y * PW + ((x + d) % PW + PW) % PW] = 1;
  };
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
      if (v === v && Math.round(v) > relief.data[at]) { relief.data[at] = Math.round(v); raised++; if (again) markPicture(N, t.face, t.x * T + i, t.y * T + j, again, before!.width, before!.height); }
      if (v === v && lakePixels) lakeAt(t.face, t.x * T + i, t.y * T + j);
    }
    opts.onProgress?.(0.1 + (0.8 * ++done) / all.length);
  });
  // (D282) With its lakes laid, the whole planet's picture of the heights made again (its key marks them). (D432) Only
  // in the pixels they reach where it was made here of the heights before (the same picture, a fraction of the time).
  // (Map Studio, D4040: the whole picture of land built from the real Earth is laid from its pieces, and stays so.)
  if (raised && !relief.lakes && !relief.land) {
    relief.base = before && again && relief.base === before ? await heightsPictureAgain(exec, relief, before, again, { signal }) : await heightsPicture(exec, relief, { signal });
    relief.lakes = true;
  }
  pictureMarks.delete(relief);
  // Then the whole planet's picture of the ground, with where the sea lies frozen.
  const frozen = await freezing;
  const base = await groundPicture(exec, relief, ground, frozen, { signal });
  // (D352) The land's fine pattern seen from space, where the colours measured from the Earth colour the land: what
  // the Earth's photograph has under about 90 km that the rules lack, laid by example on the whole picture (a few
  // seconds in a worker), kept apart so a map shows its land with it or without (What is shown).
  const heights = relief.base;
  if (earth && lakePixels && heights && heights.width === PW && heights.height === PH && base.width === PW && base.height === PH) {
    opts.onProgress?.(0.95);
    const { pattern } = (await exec.run('finePattern', { pixels: base.pixels, heights: heights.data, earth, seed: def.seed, none: lakePixels }, { signal })) as { pattern: Int8Array };
    const pixels = base.pixels.slice();
    for (let k = 0; k < PW * PH; k++) if (heights.data[k] > 0) for (let c = 0; c < 3; c++) pixels[4 * k + c] = Math.max(0, Math.min(255, pixels[4 * k + c] + pattern[3 * k + c]));
    relief.pattern = pattern;
    relief.groundBaseFine = { width: PW, height: PH, pixels };
    // (D369) And its finer pattern, for its pictures closer in: what the Earth's photograph has down to 2.44 km.
    const finer = await loadEarthFiner();
    if (finer) relief.finer = planetFiner(finer, def.seed, relief.groundBaseFine, heights.data, lakePixels);
  }
  // (Map Studio, D4036) Last of all, so that nothing of the land follows from it: far from its shores the sea's colours, which
  // only land sculpted there or a floor left dry shows, are those land there would have by its climate.
  if (heights && !relief.noSea && heights.width === base.width && heights.height === base.height) {
    const fineOne = relief.groundBaseFine, cover = coverPicture(await simCover(def, { signal }));
    if (cover) {
      // (Copies: the finer pattern goes on reading the picture as it was.)
      const { pictures } = (await exec.run('climateAtSea', { pictures: [base.pixels.slice(), ...(fineOne ? [fineOne.pixels.slice()] : [])], heights: heights.data, width: base.width, height: base.height, radiusKm: relief.radiusKm, cover }, { signal })) as { pictures: Uint8Array[] };
      base.pixels = pictures[0];
      if (fineOne) relief.groundBaseFine = { ...fineOne, pixels: pictures[1] };
    }
  }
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
  if (relief.lakeShapes && (relief.water || def.land?.of)) return Promise.resolve(relief);
  const running = lakeRuns.get(relief);
  if (running) return running;
  const run = lakesNow(def, relief, opts).finally(() => lakeRuns.delete(relief));
  lakeRuns.set(relief, run);
  return run;
}
const lakeRuns = new WeakMap<ReliefMap, Promise<ReliefMap>>();
async function lakesNow(def: PlanetDefinition, relief: ReliefMap, opts: { signal?: AbortSignal }): Promise<ReliefMap> {
  if (relief.lakes) throw new Error('The lakes are worked out before they are laid into the relief\'s heights.');
  // (Map Studio, D4040: a map made by hand has no history and no climate of its own: the real lakes of its pieces alone.)
  if (def.land?.of) { relief.lakeShapes = await realLakesOf(relief); return relief; }
  const p = planetPipeline(), params = simParams(def), signal = opts.signal;
  await simFoundation(def, { signal });
  const src = await groundSourceOf(p, def, params, { signal });
  // (D432) A finer relief refined from the relief at 5 km made this session: that relief's water given (where the
  // planet's climate is as it was worked out with), only its lakes' shapes made.
  const given = givenWater.get(relief), had = given ? await given : undefined, water = had && sameBits(waterSource.get(had), src) ? had : undefined;
  const r = (await p.executor.run('reliefLakes', { src, data: relief.data, level: reliefLevel(relief), ...(water ? { water } : relief.waterBase ? { heights: relief.waterBase } : {}) }, { signal })) as { water: ReliefWater; shapes: PlanetLakes };
  relief.water = r.water;
  // (Map Studio, D4040: land built from the real Earth has the real lakes its pieces came with, not those of 20 km cells.)
  relief.lakeShapes = relief.land ? await realLakesOf(relief) : r.shapes;
  waterSource.set(r.water, src);
  givenWater.delete(relief);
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
export function reliefDetailSoon(m: ReliefMap, key: string, view: Bounds, around: Bounds, onReady: () => void, start = true, maxCells = 2048, cover: CoverPicture | null = null, fine = true): DetailGrid | null {
  const want = cellOf(m, around, maxCells), coloured = !!(m.ground && cover), grain = coloured && fine && !!m.pattern;
  // (One made before the ground's colours came is made again with them, D279; and one with the land's fine pattern
  // or without is made again the other way, D352.)
  // (Map Studio, D4009: one wearing the satellite colours has no ground colours of its own.)
  const usable = (g: DetailGrid) => g.key.startsWith(`relief:${key}:`) && (!!g.colour && !wearsColours(g)) === coloured && g.key.includes(':grain:') === grain;
  if (lastGrid && usable(lastGrid) && covers(lastGrid, view) && lastGrid.dLat <= want * 1.5) return lastGrid;
  const k = `${key}:${coloured ? 'ground:' : ''}${grain ? 'grain:' : ''}${around.west.toFixed(2)},${around.north.toFixed(2)},${around.east.toFixed(2)},${around.south.toFixed(2)}`, have = grids.get(k);
  if (have && have !== 'working') { lastGrid = have; return have; }
  if (!have && start) {
    grids.set(k, 'working');
    setTimeout(() => {
      const g = reliefDetail(m, around, key, maxCells, coloured ? cover : null, fine);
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
export function reliefDetailNow(m: ReliefMap, key: string, view: Bounds, around: Bounds, maxCells = 2048, cover: CoverPicture | null = null, fine = true): DetailGrid {
  const want = cellOf(m, around, maxCells), coloured = !!(m.ground && cover), grain = coloured && fine && !!m.pattern;
  if (lastGrid && lastGrid.key.startsWith(`relief:${key}:`) && (!!lastGrid.colour && !wearsColours(lastGrid)) === coloured && lastGrid.key.includes(':grain:') === grain && covers(lastGrid, view) && lastGrid.dLat <= want * 1.5) return lastGrid;
  return (lastGrid = reliefDetail(m, around, key, maxCells, coloured ? cover : null, fine));
}
