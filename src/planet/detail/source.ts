// What a planet's relief reads of it (D276), and its ground (D278, D280), from its pipeline's products: its foundation's heights against the sea,
// the rock at its surface, which of its crust is continental, today's plate boundaries and volcanoes, the water
// running off it and its ice sheets.
import type { Pipeline } from '../pipeline/scheduler.ts';
import type { StageParams } from '../pipeline/stages.ts';
import type { PlanetDefinition } from '../model/definition.ts';
import { CRUST } from '../tectonics/plates.ts';
import type { ReliefSource } from './relief.ts';
import type { GroundSource } from './ground.ts';
import { derive } from '../model/physics.ts';
import { bareRockColour } from '../life/biomes.ts';
import { rockGroundColour } from '../life/rock-colours.ts';
import { BARE_GROUND } from '../life/rock-colours.data.ts';
import { ROCK_IDS } from '../tectonics/rocks.ts';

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
    points: { xyz: feat.pointXyz as Float32Array, kind: feat.pointKind as Uint8Array, age: feat.pointAge as Float32Array, ...(feat.pointSize ? { size: feat.pointSize as Float32Array } : {}) },
  };
}

/**
 * What a planet's ground reads of it (D278): its foundation's climate (temperatures, rain, sunlight and winds by month,
 * the share of the year water lies frozen), its ice sheets, its land's heights, and the rules its land follows (the
 * biomes and palette stages': life/kind.ts).
 */
export async function groundSourceOf(p: Pipeline, def: PlanetDefinition, params: StageParams, opts: { signal?: AbortSignal; rocks?: boolean } = {}): Promise<GroundSource> {
  const o = { signal: opts.signal };
  const sea = (await p.product('sea', def, params, o)).data, climate = (await p.product('climate', def, params, o)).data;
  const water = (await p.product('water', def, params, o)).data, ins = (await p.product('insolation', def, params, o)).data;
  // (D280) Bare ground's colour by the rock at the surface (step 11's rock map, made from the plate history the
  // foundation keeps: about 0.3 s). `rocks: false` for land given without its history (the Earth test, which gives
  // the Earth's own rock); bare ground then by its slope alone.
  let bare: Float32Array | undefined;
  if (opts.rocks !== false) {
    const rocks = (await p.product('rocks', def, params, o)).data.rock as Uint8Array, byRock = ROCK_IDS.map((id) => rockGroundColour(id));
    bare = new Float32Array(3 * rocks.length);
    for (let c = 0; c < rocks.length; c++) bare.set(byRock[rocks[c]] ?? BARE_GROUND.mean, 3 * c);
  }
  const heights = sea.heights as Int16Array, x = derive(def), life = def.life;
  const dry = !!sea.dry, thin = sea.fate === 'frozen';
  const rules = life.biomeSet === 'custom' ? [...life.customBiomes].sort((a, b) => a.priority - b.priority) : [];
  return {
    radiusKm: def.body.radiusKm, meshLevel: params.level, noSea: dry,
    height: Float32Array.from(heights, (h) => Math.max(0, h)),
    frozen: Float32Array.from(climate.ice as Float32Array), iceM: Float32Array.from(water.ice as Float32Array),
    ...(climate.dayHigh ? { dayHigh: Float32Array.from(climate.dayHigh as Float32Array) } : {}),
    ...(climate.caps ? { caps: Uint8Array.from(climate.caps as Uint8Array) } : {}),
    ...(sea.crust ? { crust: Uint8Array.from(sea.crust as Uint8Array) } : {}),
    temp: Float32Array.from(climate.monthly as Float32Array), precip: Float32Array.from(climate.precipMonthly as Float32Array),
    sun: Float32Array.from(ins.monthly as Float32Array),
    windJan: Float32Array.from(climate.windJan as Float32Array), windJul: Float32Array.from(climate.windJul as Float32Array),
    world: { second: true, dry, thin, life: { vegetation: life.vegetation }, bareRock: bareRockColour(sea.pressureBar as number), rules },
    // (The palette stage's word on when the colours measured from the Earth colour the land, D273.)
    measured: !dry && !thin && life.vegetation !== 'none',
    lapse: x.air.lapse, monthDays: x.yearDays / 12,
    ...(bare ? { bare, bareMean: BARE_GROUND.mean } : {}),
  };
}
