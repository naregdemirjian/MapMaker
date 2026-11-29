// The colours of a planet's land seen from space, measured from the real Earth (D273).
//
// For each kind of land plants, snow and ice make or leave (forest, grass, scrub, desert, tundra, ice), the colour the
// real Earth has where the engine's own climate, worked out over the Earth's land, makes that kind of land and the land
// truly is of that kind: the mean colour of those places as photographed from space (Sentinel-2 cloudless 2016 by
// EOX, CC BY 4.0), on wild land whose cover (NASA's MODIS land cover of 2016) is that kind of land's, and how it
// changes with the climate among them (drier savanna paler, a hotter desert brighter...), held to the range the
// photographs of that kind of land show: so a place's colour is always one its kind of land has on the Earth. Fitted
// by scripts/fit-planet-colours.ts.
//
// The kinds of land stay the engine's (its biomes, with their sharp edges where its climate crosses a limit); within
// each, the colour follows the climate as on the Earth.
import { EARTH_COLOURS } from './earth-colours.data.ts';

/** The kinds of land coloured as the Earth's under the same climate (biomes' ids): those plants, snow and ice make or leave. */
export const MEASURED_KINDS = [
  'ice', 'polarDesert', 'tundra', 'alpine', 'boreal', 'temperateRainforest', 'temperateForest', 'mediterranean', 'grassland',
  'steppe', 'desert', 'savanna', 'tropicalSeasonal', 'rainforest', 'wetland', 'swamp',
] as const;

/** What the model reads of a place, in order (colourInputs). */
export const COLOUR_INPUTS = [
  'warmest month (°C)', 'coldest month (°C)', 'rain against what could evaporate (log10)',
  "wettest month's rain (log10 mm)", "driest month's rain (log10 mm)", 'share of the year frozen', 'ice sheet (log10 m)',
] as const;
export const COLOUR_INPUT_COUNT = COLOUR_INPUTS.length;

/** The least evaporation a year (mm) rain is measured against: where less could evaporate, rain is plenty. */
const PET_FLOOR_MM = 50;

/**
 * What the model reads of cell `c` (of `n`), into `out`: from the climate's monthly temperatures (°C) and rain (mm,
 * month m of cell c at [m·n + c]), the share of the year it lies frozen, the water stage's potential evaporation
 * (mm a year) and ice sheet (m).
 */
export function colourInputs(
  c: number, n: number, temp: ArrayLike<number>, precip: ArrayLike<number>, frozen: ArrayLike<number>,
  pet: ArrayLike<number>, iceM: ArrayLike<number>, out: Float64Array = new Float64Array(COLOUR_INPUT_COUNT),
): Float64Array {
  let hot = -Infinity, cold = Infinity, wet = 0, dry = Infinity, year = 0;
  for (let m = 0; m < 12; m++) {
    const t = temp[m * n + c], p = Math.max(0, precip[m * n + c]);
    if (t > hot) hot = t;
    if (t < cold) cold = t;
    if (p > wet) wet = p;
    if (p < dry) dry = p;
    year += p;
  }
  out[0] = hot;
  out[1] = cold;
  out[2] = Math.log10(year / Math.max(PET_FLOOR_MM, pet[c]) + 0.01);
  out[3] = Math.log10(wet + 1);
  out[4] = Math.log10(dry + 1);
  out[5] = Math.max(0, Math.min(1, frozen[c]));
  out[6] = Math.log10(Math.max(0, iceM[c]) + 1);
  return out;
}

/** One kind of land's colours as measured (sRGB values, 0 to 1). */
export interface KindColours {
  /** How many of the Earth's wild land cells (of about 55 km) of this kind were measured. */
  cells: number;
  /** Their mean colour as photographed, and the mean of what the model reads of them (in spreads, below). */
  colour: readonly number[];
  at: readonly number[];
  /** How the colour changes with each of what is read, per spread of it (inputs × 3, by input). */
  change: readonly number[];
  /** The range the photographs of this kind of land keep to (their 5th to 95th percentile, per channel). */
  lo: readonly number[];
  hi: readonly number[];
}

/** The measured colours: what is read is put in spreads of the Earth's wild land (each input less `mean`, over `spread`). */
export interface ColourModel {
  mean: readonly number[];
  spread: readonly number[];
  kinds: Readonly<Record<string, KindColours>>;
}

/**
 * The colour (0 to 255) of a place of a kind of land (a biome's id) from what the model reads of it (`x`,
 * colourInputs); null for a kind not measured (its colour stays its biome's).
 */
export function measuredColour(kind: string, x: ArrayLike<number>, model: ColourModel = EARTH_COLOURS): [number, number, number] | null {
  const k = model.kinds[kind];
  if (!k) return null;
  const D = model.mean.length, out: [number, number, number] = [0, 0, 0];
  for (let ch = 0; ch < 3; ch++) {
    let v = k.colour[ch];
    for (let d = 0; d < D; d++) {
      const z = Number.isFinite(x[d]) ? (x[d] - model.mean[d]) / model.spread[d] : k.at[d];
      v += (z - k.at[d]) * k.change[3 * d + ch];
    }
    out[ch] = Math.round(255 * Math.max(k.lo[ch], Math.min(k.hi[ch], v)));
  }
  return out;
}
