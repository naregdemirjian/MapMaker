// What a planet's relief reads of it (D276), from its pipeline's products: its foundation's heights against the sea,
// the rock at its surface, which of its crust is continental, today's plate boundaries and volcanoes, the water
// running off it and its ice sheets.
import type { Pipeline } from '../pipeline/scheduler.ts';
import type { StageParams } from '../pipeline/stages.ts';
import type { PlanetDefinition } from '../model/definition.ts';
import { CRUST } from '../tectonics/plates.ts';
import type { ReliefSource } from './relief.ts';

/** The size of the pictures of the planet's run-off and ice the relief reads. */
export const SOURCE_WIDTH = 1024, SOURCE_HEIGHT = 512;

export async function reliefSourceOf(p: Pipeline, def: PlanetDefinition, params: StageParams, opts: { signal?: AbortSignal } = {}): Promise<ReliefSource> {
  const o = { signal: opts.signal };
  const sea = (await p.product('sea', def, params, o)).data, rocks = (await p.product('rocks', def, params, o)).data;
  const feat = (await p.product('features', def, params, o)).data, tec = (await p.product('tectonics', def, params, o)).data;
  const heights = sea.heights as Int16Array, n = heights.length, kinds = tec.kinds as Uint8Array, F = (tec.times as Float64Array).length;
  const raster = async (layer: 'runoff' | 'iceThickness') => (await p.product('raster', def, { ...params, width: SOURCE_WIDTH, height: SOURCE_HEIGHT, layer }, o)).data.raster as Float32Array;
  // (All the water that falls and does not evaporate, in metres a year: on ground that never thaws, as snow, which
  // wears the land as glaciers and frost do; under a thick ice sheet nothing is worn, see levels.ts underIce.)
  const runoff = await raster('runoff'), ice = await raster('iceThickness');
  return {
    radiusKm: def.body.radiusKm, noSea: !!sea.dry, meshLevel: params.level, heights,
    rock: rocks.rock as Uint8Array,
    continental: Uint8Array.from({ length: n }, (_, c) => (kinds.length >= F * n && kinds[(F - 1) * n + c] === CRUST.continental ? 1 : 0)),
    runoff: { width: SOURCE_WIDTH, height: SOURCE_HEIGHT, data: Float32Array.from(runoff, (v) => Math.max(0, v) / 1000) },
    ice: { width: SOURCE_WIDTH, height: SOURCE_HEIGHT, data: ice },
    lines: { start: feat.lineStart as Int32Array, xyz: feat.lineXyz as Float32Array, kind: feat.lineKind as Uint8Array, side: feat.lineSide as Int8Array, slabAge: feat.lineSlabAge as Float32Array },
    points: { xyz: feat.pointXyz as Float32Array, kind: feat.pointKind as Uint8Array, age: feat.pointAge as Float32Array },
  };
}
