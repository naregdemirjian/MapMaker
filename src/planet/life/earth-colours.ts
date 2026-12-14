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
  /**
   * (D347) Its steep ground's colour as photographed (slopes of 0.03 and more), and how far its ground goes to that
   * colour as it steepens (0 to 1, at STEEP_SLOPE and beyond); left out where too little steep ground was measured or
   * its colour does not go there.
   */
  steep?: readonly number[];
  steepShare?: number;
}

/** (D347) The slope (rise over run, to the neighbours about 10 km away) from which ground is steep ground wholly. */
export const STEEP_SLOPE = 0.04;
/** The slope from which ground counts as steep where steep ground's colour is measured. */
export const STEEP_MEASURED = 0.03;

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

/**
 * (D347) A kind of land's colour on ground of a slope (rise over run): from its colour by its climate (`rgb`, 0 to
 * 255) towards the colour that kind's steep ground has on the Earth, as far as the slope is of STEEP_SLOPE (measured:
 * the Earth's deserts, forests and ice go there evenly with the slope) and as far as that kind goes there. Steep
 * ground is bare rock, scree and shadow, much the same under any climate: so a steep slope in a dark red desert is
 * no darker red, as a share of its colour made it (D280), but the grey brown of rock. Into `out`; `rgb` itself where
 * nothing is measured.
 */
export function steepGroundColour(kind: string, rgb: readonly number[], slope: number, out: number[], model: ColourModel = EARTH_COLOURS): readonly number[] {
  const k = model.kinds[kind];
  if (!k?.steep || !k.steepShare || !(slope > 0)) return rgb;
  const t = k.steepShare * Math.min(1, slope / STEEP_SLOPE);
  for (let ch = 0; ch < 3; ch++) out[ch] = rgb[ch] + t * (255 * k.steep[ch] - rgb[ch]);
  return out;
}
