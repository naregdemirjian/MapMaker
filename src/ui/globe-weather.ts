// The weather of a project's invented planet for the globe's clouds (step 3 of the overhaul, D1060): the Planet
// Studio's own figures for its climate (its months' temperatures, rain and snow by place, its sea's currents, its
// land and sea) and for the planet itself (its size, turning, air, the cells of its circulation, its own cloud
// setting) made into what the globe's own bundle makes clouds from (src/globe3d/weather.ts: numbers and small
// pictures by place; it knows nothing of planets). The part that needs no store, and so is tested, is weatherFrom;
// the app asks the planet's products and calls it (globe-planet.ts).
//
// The Planet Studio's files are read only here (Map Studio's): its stages' products and its exported rules.
import type { PlanetDefinition } from '../planet/model/definition.ts';
import { definitionFromPreset } from '../planet/model/definition.ts';
import { derive } from '../planet/model/physics.ts';
import { orbitAt } from '../planet/climate/insolation.ts';
import { meshAt } from '../planet/mesh/icosphere.ts';
import { rasterize } from '../planet/mesh/transfer.ts';
import type { PlanetParams } from '../terrain/planet.ts';
import type { WeatherSpec } from '../globe3d/weather.ts';
import { asItIsNow } from './globe-paint.ts';

/** The size of the weather's pictures by place: the planet's cells are some 2 degrees wide, these 1.4. */
export const WEATHER_W = 256, WEATHER_H = 128;
/**
 * A planet has weather of this kind (clouds of water and ice, by its rain) with at least this much air (bar; Mars
 * has 0.006 and thin clouds), a cloud setting of at least this, and ground no hotter on average than this (K): over
 * hotter ground no water clouds stand (a hothouse's deck is another thing, and not made here).
 */
export const WEATHER_AIR_BAR = 0.001, WEATHER_CLOUDS = 0.004, WEATHER_MOST_K = 380;

/**
 * (D1060, D1062) Whether invented planets' own clouds are made, and the fine shapes close in drawn (the Earth's too):
 * yes. (`localStorage['mapmaker.globe.ownClouds'] = '0'` switches them off for a comparison, as the kit does; '1' on.)
 */
export const OWN_CLOUDS_DEFAULT = true;
export function ownClouds(): boolean {
  let v: string | null = null;
  try { v = globalThis.localStorage?.getItem('mapmaker.globe.ownClouds') ?? null; } catch { /* (no store: as built) */ }
  return v === '1' ? true : v === '0' ? false : OWN_CLOUDS_DEFAULT;
}

/**
 * (D1081, D1082) An invented planet's clouds with height close in: off since D1084 (through Direct3D the planet from
 * afar was drawn far too white with them), its clouds as before the step, with D1061's shapes close in
 * (`localStorage['mapmaker.globe.cloudHeight'] = '1'` switches them on for the kit). The real Earth's own
 * clouds are its photograph's either way.
 */
export const CLOUD_HEIGHT_DEFAULT = false;
export function cloudHeight(): boolean {
  let v: string | null = null;
  try { v = globalThis.localStorage?.getItem('mapmaker.globe.cloudHeight') ?? null; } catch { /* (no store: as built) */ }
  return v === '1' ? true : v === '0' ? false : CLOUD_HEIGHT_DEFAULT;
}

/** (For the kit, whose test browser draws slowly: a cloud picture this wide, `localStorage['mapmaker.globe.cloudWidth']`; else as the card can.) */
export function cloudWidthAsked(): number | null {
  let v: string | null = null;
  try { v = globalThis.localStorage?.getItem('mapmaker.globe.cloudWidth') ?? null; } catch { /* (no store: as the card can) */ }
  const n = Number(v);
  return n === 2048 || n === 4096 || n === 8192 ? n : null;
}

/** Whether a planet, as it is now, has weather the globe makes clouds from. */
export function hasWeather(def: PlanetDefinition): boolean {
  const now = asItIsNow(def), x = derive(now);
  return now.atmosphere.pressureBar >= WEATHER_AIR_BAR && now.atmosphere.clouds >= WEATHER_CLOUDS && x.surfaceK <= WEATHER_MOST_K;
}

/** A stage's product, as the planet's pipeline gives it. */
type Data = Record<string, unknown>;

/**
 * A planet's weather for the globe from its model's products at mesh level `level`: `temperature` (its heights by
 * cell, metres from the sea) and `climate` (the months' temperatures, rain and snow by cell, the sea's currents).
 * `clouds`: its cloud setting, where another than its definition's is meant (a generated planet's, by its kind).
 * Null where it has no weather of this kind.
 */
export function weatherFrom(def: PlanetDefinition, level: number, temperature: Data, climate: Data, clouds?: number): WeatherSpec | null {
  if (!hasWeather(def)) return null;
  const now = asItIsNow(def), x = derive(now), mesh = meshAt(level), n = mesh.n;
  const monthly = climate.monthly as Float32Array | undefined, rain = climate.precipMonthly as Float32Array | undefined, heights = temperature.heights as ArrayLike<number> | undefined;
  if (!monthly || monthly.length < 12 * n || !rain || rain.length < 12 * n || !heights || heights.length < n) return null;
  const setting = clouds ?? now.atmosphere.clouds;
  if (!(setting >= WEATHER_CLOUDS)) return null;
  const W = WEATHER_W, H = WEATHER_H, cell = new Float32Array(n), temp: Float32Array[] = [], wet: Float32Array[] = [], lambda: number[] = [];
  for (let m = 0; m < 12; m++) {
    temp.push(rasterize(mesh, monthly.subarray(m * n, (m + 1) * n), W, H));
    wet.push(rasterize(mesh, rain.subarray(m * n, (m + 1) * n), W, H));
    lambda.push(orbitAt((m + 0.5) / 12, now.orbit.eccentricity, now.orbit.perihelionDeg).lambda);
  }
  const by = (f: (c: number) => number) => { for (let c = 0; c < n; c++) cell[c] = f(c); return rasterize(mesh, cell, W, H); };
  const currents = climate.currents as ArrayLike<number> | undefined;
  return {
    W, H, temp, rain: wet, lambda, monthDays: x.yearDays / 12,
    sea: by((c) => (heights[c] < 0 ? 1 : 0)), heightKm: by((c) => Math.max(0, heights[c]) / 1000), currents: by((c) => (currents ? currents[c] : 0)),
    radiusKm: now.body.radiusKm, omega: Math.abs(x.omega), retrograde: now.body.tiltDeg > 90, locked: x.tidallyLocked,
    hadleyDeg: x.hadleyEdgeDeg, cells: x.cellsPerHemisphere, gravity: x.gravityEarth, scaleHeightKm: x.air.scaleHeightKm,
    clouds: setting, cloudAlbedo: now.atmosphere.cloudAlbedo, pressureBar: now.atmosphere.pressureBar, seed: now.seed,
  };
}

/**
 * A generated planet (which has no model of its own) by its kind, for its weather: the Earth-like planet sized as it,
 * with its sea's share, warmer or colder as its kind says, and its cloud setting: a hot desert's few clouds, an ice
 * world's and a volcanic world's somewhat fewer than the Earth's. Null where it has no air to cloud (a barren moon),
 * or no ground (a gas giant: its bands are its clouds).
 */
export function generatedWeather(params: PlanetParams, radiusKm: number, seaShare: number, warmth: number): { def: PlanetDefinition; clouds: number } | null {
  if (params.preset === 'moon' || params.preset === 'gas') return null;
  const def = definitionFromPreset('earthlike', params.seed);
  def.name = 'Generated planet';
  def.body.radiusKm = Math.max(500, Math.min(20_000, radiusKm));
  def.water.oceanFraction = Math.max(0.01, Math.min(0.99, seaShare));
  def.atmosphere.co2 *= 2 ** (warmth / 3);
  return { def, clouds: params.preset === 'desert' ? 0.2 : params.preset === 'ice' ? 0.4 : params.preset === 'volcanic' ? 0.4 : 0.5 };
}
