// Satellite colours on simulated planets (Map Studio, D4005): the land's colours from the planet's own climate model
// (the year's mean temperature, its rain and snow, where ice lies), by the satellite colours' rule; today's and at
// each earlier picture of its history. Where the sea lies frozen is kept from the planet's own cover (its alpha).
import { planetPipeline, simCover, simCoverFrame, simParams } from './planet-engine.ts';
import type { PlanetDefinition } from '../planet/model/definition.ts';
import type { CoverSet } from '../terrain/cover.ts';
import { climateMapColours } from '../terrain/mapcolour-planet.ts';
import { keyOf } from '../planet/state/hash.ts';

/** A simulated planet's land in the satellite colours: today's (frame −1, the default) or one of its history's pictures'. */
export async function simMapCover(def: PlanetDefinition, opts: { frame?: number; signal?: AbortSignal } = {}): Promise<{ width: number; height: number; pixels: Uint8Array; ice?: boolean }> {
  const frame = opts.frame ?? -1, base = await simCover(def, opts), p = planetPipeline(), params = simParams(def);
  const picture = async (layer: 'temperature' | 'precipitation' | 'ice') =>
    (await p.product('raster', def, { ...params, width: base.width, height: base.height, layer, ...(frame >= 0 ? { frame } : {}) }, { signal: opts.signal })).data.raster as Float32Array;
  const [temp, rain] = await Promise.all([picture('temperature'), picture('precipitation')]);
  // (How long ice and snow lie is known for today alone; an earlier moment's ice follows from its cold.)
  const ice = frame < 0 ? await picture('ice').catch(() => null) : null;
  return { ...base, pixels: climateMapColours(base.pixels, temp, rain, ice) };
}

/** The same at every picture of its history, youngest first (for exports); `key` names them. */
export async function simMapCovers(def: PlanetDefinition, ages: number[], opts: { signal?: AbortSignal } = {}): Promise<CoverSet> {
  const key = `sim-mapcolour:${keyOf({ def, params: simParams(def) })}`;
  const covers = await Promise.all(ages.map(async (_, i) => ({ ...(await simMapCover(def, { frame: simCoverFrame(i, ages.length), signal: opts.signal })), key: `${key}:${i}` })));
  return { ages, covers, key };
}
