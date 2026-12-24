// Satellite colours on simulated planets (Map Studio, D4005): the land's colours from the planet's own climate model
// (the year's mean temperature, its rain and snow, where ice lies), by the satellite colours' rule; today's and at
// each earlier picture of its history. Where the sea lies frozen is kept from the planet's own cover (its alpha).
//
// (D4009) Its land in detail and its close-ups: every cell coloured by the Earth's close-in rule (woods to the tree
// line and on the slopes, meadow, rock, snow above the snow line) from the cell's own height and slope and the planet's
// own climate brought smoothly to it (terrain/mapcolour-climate.ts, ui/mapcolour-source.ts), in the background workers.
// Colours are not kept (D341): made again in a moment whenever the choice is shown.
import { planetPipeline, simCover, simCoverFrame, simFoundation, simParams } from './planet-engine.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { CoverSet, TerrainCover } from '../terrain/cover.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import type { ElevationGrid } from '../terrain/grid.ts';
import { climateMapColours } from '../terrain/mapcolour-planet.ts';
import { wetAir } from '../terrain/mapcolour.ts';
import { climatePatch, type ClimatePicture } from '../terrain/mapcolour-climate.ts';
import { gridColours } from '../terrain/mapcolour-close.ts';
import { coloursInWorkers } from '../terrain/mapcolour-tiles.ts';
import { climatePictureMaker, withoutSeas } from './mapcolour-source.ts';
import { groundSourceOf } from '../planet/detail/source.ts';
import type { FrozenSea } from '../planet/detail/ground.ts';
import { foundationKey } from '../planet/foundation.ts';
import { keyOf } from '../planet/state/hash.ts';

/** A simulated planet's land in the satellite colours: today's (frame −1, the default) or one of its history's pictures'. */
export async function simMapCover(def: PlanetDefinition, opts: { frame?: number; signal?: AbortSignal } = {}): Promise<{ width: number; height: number; pixels: Uint8Array; ice?: boolean }> {
  const frame = opts.frame ?? -1, base = await simCover(def, opts), p = planetPipeline(), params = simParams(def);
  const picture = async (layer: 'temperature' | 'precipitation' | 'ice') =>
    (await p.product('raster', def, { ...params, width: base.width, height: base.height, layer, ...(frame >= 0 ? { frame } : {}) }, { signal: opts.signal })).data.raster as Float32Array;
  const [temp, rain] = await Promise.all([picture('temperature'), picture('precipitation')]);
  // (How long ice and snow lie is known for today alone; an earlier moment's ice follows from its cold.)
  const ice = frame < 0 ? await picture('ice').catch(() => null) : null;
  // (D4009: on a planet where nothing grows, bare ground alone.)
  // (D4022) Today's, with the planet's own rock where its own look knows the ground by it: a dry world's old sea floors, ground scorched dry.
  // (Asked for only where there can be any: no seas, or a year's mean of 40 °C somewhere, a warmest month of 90 being far off below that.)
  const own = frame < 0 && (withoutSeas(def) || temp.some((t) => t >= 40)) ? await simClimateNow(def) : null;
  return { ...base, pixels: climateMapColours(base.pixels, temp, rain, ice, def.life.vegetation !== 'none', wetAir(rain, base.width, base.height), own && (own.tone || own.baked) ? { width: base.width, picture: own } : null) };
}

/** The same at every picture of its history, youngest first (for exports); `key` names them. (D693: of those in `only`, where given.) */
export async function simMapCovers(def: PlanetDefinition, ages: number[], opts: { signal?: AbortSignal; only?: readonly boolean[] } = {}): Promise<CoverSet> {
  const key = `sim-mapcolour:${keyOf({ def, params: simParams(def) })}`;
  const covers = await Promise.all(ages.map(async (_, i) => (opts.only && !opts.only[i] ? null : { ...(await simMapCover(def, { frame: simCoverFrame(i, ages.length), signal: opts.signal })), key: `${key}:${i}` })));
  return { ages, covers, key };
}

// ---- (D4009) Close in: the planet's own climate, and its grids coloured by the close-in rule.

const keys = new WeakMap<PlanetDefinition, string>();
const keyFor = (def: PlanetDefinition): string => { let k = keys.get(def); if (!k) { k = foundationKey(def, simParams(def)); keys.set(def, k); } return k; };
/** Planets' climates as the rule reads them, the last two planets'. */
const climates = new Map<string, ClimatePicture | Promise<ClimatePicture | null>>();

/** A planet's climate for the satellite colours, waited for (made once: a moment in a worker and here). */
export function simClimateNow(def: PlanetDefinition): Promise<ClimatePicture | null> {
  const k = keyFor(def), have = climates.get(k);
  if (have) return Promise.resolve(have);
  const run = (async () => {
    const p = planetPipeline(), params = simParams(def);
    await simFoundation(def);
    const src = await groundSourceOf(p, def, params);
    const frozen = (await p.executor.run('frozenSea', { meshLevel: src.meshLevel, frozen: src.frozen, height: src.height, noSea: src.noSea, thin: src.world.thin })) as FrozenSea;
    // (In slices, the app drawing between: a quarter of a second in all.)
    const m = climatePictureMaker(src, frozen);
    for (let j = 0; j < m.picture.height; j += 12) { m.rows(j, j + 12); await new Promise((r) => setTimeout(r, 0)); }
    return m.picture;
  })().then((pic) => { climates.set(k, pic); return pic; }, () => { climates.delete(k); return null; });
  climates.set(k, run);
  while (climates.size > 2) climates.delete(climates.keys().next().value!);
  return run;
}
/** The same if it is made; otherwise null, and `onReady` is called once it is. */
function simClimateSoon(def: PlanetDefinition, onReady: () => void): ClimatePicture | null {
  const have = climates.get(keyFor(def));
  if (have && !(have instanceof Promise)) return have;
  if (!have) void simClimateNow(def).then((pic) => { if (pic) onReady(); });
  return null;
}

const regionOf = (g: DetailGrid) => ({ west: g.west, south: g.north - g.height * g.dLat, east: g.west + g.width * g.dLon, north: g.north });
const made = new WeakMap<DetailGrid, Uint8Array>(), failed = new WeakSet<DetailGrid>(), worn = new WeakSet<DetailGrid>();
let working: DetailGrid | null = null;

/**
 * A simulated planet's finer grid (its relief over a region, a close-up) in the satellite colours (RGBA for its cells,
 * the alpha where its sea lies frozen), if made; otherwise null, and `onReady` is called once it is (one grid at a time).
 */
export function simCloseColours(def: PlanetDefinition, g: DetailGrid, onReady: () => void): Uint8Array | null {
  const have = made.get(g);
  if (have) return have;
  if (working || failed.has(g)) return null;
  const pic = simClimateSoon(def, onReady);
  if (!pic) return null;
  working = g;
  void coloursInWorkers(g, climatePatch(pic, regionOf(g))).then((out) => { if (out) made.set(g, out); else failed.add(g); }, () => { failed.add(g); }).finally(() => { working = null; onReady(); });
  return null;
}
/** The same, waited for (exports and posters). */
export async function simCloseColoursNow(def: PlanetDefinition, g: DetailGrid): Promise<Uint8Array | null> {
  const have = made.get(g);
  if (have) return have;
  const pic = await simClimateNow(def);
  if (!pic) return null;
  const out = gridColours(g, climatePatch(pic, regionOf(g)));
  made.set(g, out);
  return out;
}
/**
 * Puts a grid's satellite colours on it for the map to draw (`colours`), or takes them off again (null): only those
 * put on here are ever taken off (a grid's ground colours, D279, are its own). Whether the grid now wears them.
 */
export function wearColours(g: DetailGrid, colours: Uint8Array | null): boolean {
  if (colours) { g.colour = colours; worn.add(g); return true; }
  if (worn.has(g)) { delete g.colour; worn.delete(g); }
  return false;
}
/** Whether a grid's colours are the satellite colours put on here (not its ground's own). */
export const wearsColours = (g: DetailGrid): boolean => worn.has(g);

/** A planet's whole picture of its land in detail as the close-in rule's grid (its heights in metres). */
const wholeGrid = (base: ElevationGrid): DetailGrid => ({ ...base, data: base.step === 1 ? base.data : Float32Array.from(base.data, (v) => v * base.step), step: 1, west: -180, north: 90, dLon: 360 / base.width, dLat: 180 / base.height, z: 0, key: 'whole' }) as unknown as DetailGrid;
const wholes = new WeakMap<ElevationGrid, TerrainCover | 'making' | 'failed'>();
/** One is made at a time; and each planet's last one made (the last two planets'). */
let wholeBusy = false;
const lastWholes = new Map<string, TerrainCover>();
/**
 * The whole planet's land in detail in the satellite colours (a picture as large as its heights' `base`, `key` naming
 * them), if made; otherwise null (the picture from its climate alone is drawn meanwhile), and `onReady` is called once it is.
 */
export function simWholeCover(def: PlanetDefinition, base: ElevationGrid, key: string, onReady: () => void): TerrainCover | null {
  const have = wholes.get(base), k = keyFor(def);
  if (have && typeof have !== 'string') return have;
  // (Meanwhile the planet's last picture, where it has one: land painted by hand makes new heights with each stroke.)
  if (have || wholeBusy) return lastWholes.get(k) ?? null;
  const pic = simClimateSoon(def, onReady);
  if (!pic) return lastWholes.get(k) ?? null;
  wholes.set(base, 'making');
  wholeBusy = true;
  const g = wholeGrid(base);
  void coloursInWorkers(g, climatePatch(pic, regionOf(g)), false).then((out) => {
    const cover: TerrainCover | null = out ? { width: base.width, height: base.height, pixels: out, key: `sim-mapcolour-whole:${key}`, ice: true } : null;
    wholes.set(base, cover ?? 'failed');
    if (cover) { lastWholes.delete(k); lastWholes.set(k, cover); while (lastWholes.size > 2) lastWholes.delete(lastWholes.keys().next().value!); }
  }, () => { wholes.set(base, 'failed'); }).finally(() => { wholeBusy = false; onReady(); });
  return lastWholes.get(k) ?? null;
}
export async function simWholeCoverNow(def: PlanetDefinition, base: ElevationGrid, key: string): Promise<TerrainCover | null> {
  const have = wholes.get(base);
  if (have && typeof have !== 'string') return have;
  const pic = await simClimateNow(def);
  if (!pic) return null;
  const g = wholeGrid(base), cover: TerrainCover = { width: base.width, height: base.height, pixels: gridColours(g, climatePatch(pic, regionOf(g)), 1, false), key: `sim-mapcolour-whole:${key}`, ice: true };
  wholes.set(base, cover);
  return cover;
}
