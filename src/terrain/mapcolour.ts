// Satellite colours (D4000 to D4003): the software's own colouring of the land for the terrain view. One rule, from
// what the land is to a colour: a colour for each kind of land (rainforest, broadleaf and needle forest, savanna,
// steppe, scrub, farmland, wet ground, tundra), the plants' density saying how much of it shows over the bare
// ground, whose own tone is kept inside a band of lightness so that the relief reads on sand as on forest; lasting
// ice white. No grain, no texture. The Earth's picture is made with it once (scripts/build-mapcolour-earth.ts) and
// shipped; an invented planet's land goes through the same rule.

/** What the land is at a place: shares (0 to 1) of each kind, the plants' density, the bare ground's tone. */
export interface LandAt {
  /** How dense the plants are in the place's green season, 0 (none) to 1. */
  plants: number;
  /** Shares of the kinds of land (they need not add up to 1: the rest is open land by the plants' density). */
  rain: number; mixed: number; conif: number; woodsav: number; sav: number; shrub: number; grass: number; wet: number; crop: number; mosaic: number;
  /** The bare ground's own colour, sRGB 0 to 1. */
  bareR: number; bareG: number; bareB: number;
  /** Lasting ice and snow, 0 to 1. */
  snow: number;
  /** The year's mean temperature, °C. */
  temp: number;
  /** Close in, from the heights: above the tree line, the thinning of mountain meadow, bare rock (each 0 to 1). */
  above: number; thin: number; rock: number;
  /** (D4007) The year's mean greenness as a share of the three greenest months' (1: green all year), for farmland. */
  year?: number;
}
export const noLand = (): LandAt => ({ plants: 0, rain: 0, mixed: 0, conif: 0, woodsav: 0, sav: 0, shrub: 0, grass: 0, wet: 0, crop: 0, mosaic: 0, bareR: 0.72, bareG: 0.6, bareB: 0.44, snow: 0, temp: 15, above: 0, thin: 0, rock: 0 });

type RGB = [number, number, number];
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];

/** The palette (step 1's look D, "Clear colours", the user's choice of 22 December 2026). */
export const MAP_COLOURS = {
  rain: hex('#1d4a22'), mixed: hex('#3a5f2c'), conif: hex('#27473a'), woodsav: hex('#4d6330'), sav: hex('#787638'), shrub: hex('#857852'),
  grass: hex('#8a8550'), lushgrass: hex('#5f7a3a'), wet: hex('#48603a'), crop: hex('#64753a'), tundra: hex('#716f58'), rock: hex('#8b8478'),
  snow: hex('#eceff3'), meadow: hex('#6c743c'), dryfield: hex('#878248'), taiga: hex('#455746'), bog: hex('#5d6648'),
  /** The band of lightness (CIE L*) the bare ground's tone is brought into, and how much of its strength of colour is kept. */
  sandLow: 40, sandHigh: 67, chroma: 0.9,
};

const ss = (x: number, lo: number, hi: number): number => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
const lin = (v: number): number => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
const gam = (v: number): number => { const c = Math.min(1, Math.max(0, v)); return c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c; };
const fLab = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const gLab = (t: number): number => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787);

/** The bare ground's colour as drawn: its own tone, its variety kept, inside the band of lightness; greyer where it is cold. */
export function groundColour(r: number, g: number, b: number, cold: number, out: RGB): RGB {
  const R = lin(r), G = lin(g), B = lin(b);
  const fx = fLab((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047), fy = fLab(0.2126729 * R + 0.7151522 * G + 0.072175 * B), fz = fLab((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883);
  const L = 116 * fy - 16, a = 500 * (fx - fy), bb = 200 * (fy - fz);
  const P = MAP_COLOURS;
  const L2 = P.sandLow + (P.sandHigh - P.sandLow) * Math.min(1, Math.max(0, (L - 30) / 56));
  const ch = P.chroma * (1 - 0.3 * cold) * (1 - 0.2 * ss(Math.hypot(a, bb), 28, 46));
  const y = (L2 + 16) / 116, X = gLab(y + (a * ch) / 500) * 0.95047, Y = gLab(y), Z = gLab(y - (bb * ch) / 200) * 1.08883;
  out[0] = gam(3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z);
  out[1] = gam(-0.969266 * X + 1.8760108 * Y + 0.041556 * Z);
  out[2] = gam(0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z);
  return out;
}

const ground: RGB = [0, 0, 0];
/** How much of the land the woods take (0 to 1). */
export const woodsShare = (l: LandAt): number => Math.min(1, l.rain + l.mixed + l.conif + 1e-3) ** 0.8 * ss(l.plants, 0.2, 0.5) * 0.96;

/** The woods' own colour at a place, written into `out` from `o`. */
export function woodsColour(l: LandAt, out: Float32Array | number[], o = 0): void {
  const P = MAP_COLOURS, woods = l.rain + l.mixed + l.conif + 1e-3, mixedT = ss(l.temp, 19, 25) * 0.6, conifT = 0.3 + 0.35 * ss(l.temp, 2, 14); // (D4008: needle and leaf woods one family of green, differing gently)
  // (No woods to speak of: the leaf forest's colour, so that the picture of this colour stays even.)
  const none = 1 - Math.min(1, woods / 0.02);
  for (let q = 0; q < 3; q++) {
    const wc = (l.rain * P.rain[q] + l.mixed * (P.mixed[q] + (P.rain[q] - P.mixed[q]) * mixedT) + l.conif * (P.conif[q] + (P.mixed[q] - P.conif[q]) * conifT)) / woods;
    out[o + q] = wc + (P.mixed[q] - wc) * none;
  }
}

/**
 * The open land's colour at a place: the bare ground and what grows on it short of woods; no snow. Into `out` from `o`.
 * (D4009: `plantsOut`, if given, takes the colour of what grows there alone, before the bare ground shows through.)
 */
export function openColour(l: LandAt, out: Float32Array | number[], o = 0, plantsOut?: number[]): void {
  const P = MAP_COLOURS, dn = l.plants, cold = 1 - ss(l.temp, -7, 3);
  groundColour(l.bareR, l.bareG, l.bareB, cold, ground);
  const lush = ss(dn, 0.35, 0.8), savT = ss(dn, 0.6, 0.95) * 0.6;
  // (D4007) Farmland: green where the fields are green most of the year, a dry field's tone (leaning to the ground's own) where they lie bare for much of it.
  const cropT = 0.2 + 0.8 * ss(dn * (l.year ?? 1), 0.28, 0.6);
  // (D4008) The cold north: what the land cover calls savanna is thin needle woods on tundra, its wet ground bog.
  const north = 1 - ss(l.temp, -2, 5);
  const wsum = l.sav + l.shrub + l.grass + l.wet + l.crop + l.mosaic + l.woodsav + 1e-3;
  const open = Math.min(1, wsum / 0.5), veg = ss(dn, 0.03, 0.5);
  for (let q = 0; q < 3; q++) {
    const steppe = P.grass[q] + (P.lushgrass[q] - P.grass[q]) * lush, dry = P.dryfield[q] + (ground[q] - P.dryfield[q]) * 0.45;
    const savC = P.sav[q] + (P.woodsav[q] - P.sav[q]) * savT, thinWoods = P.tundra[q] + (P.taiga[q] - P.tundra[q]) * 0.4;
    let low = (l.sav * (savC + (thinWoods - savC) * north) + l.shrub * P.shrub[q] + l.grass * steppe + l.wet * (P.wet[q] + (P.bog[q] - P.wet[q]) * north)
      + l.crop * (dry + (P.crop[q] - dry) * cropT) + l.mosaic * (dry + (P.crop[q] - dry) * cropT + (P.mixed[q] - P.crop[q]) * 0.35) + l.woodsav * (P.woodsav[q] + (P.taiga[q] - P.woodsav[q]) * north)) / wsum;
    low = steppe + (low - steppe) * open;
    low += (P.tundra[q] - low) * cold * 0.9;
    if (plantsOut) plantsOut[q] = low;
    out[o + q] = ground[q] + (low - ground[q]) * veg;
  }
}

/**
 * The land's colour from its parts: the open land's colour (`open`, three numbers from `oo`), the woods' colour and
 * share, the plants' density, and from the heights how far the place is above the tree line, how thin its meadow, how
 * much bare rock and how much lasting snow (each 0 to 1). The one place the parts are put together: from afar (the
 * Earth's picture, an invented planet's) and close in (from the fine heights) alike.
 */
export function landColour(open: ArrayLike<number>, oo: number, woods: ArrayLike<number>, wo: number, woodsA: number, plants: number, above: number, thin: number, rock: number, snow: number, out: Float32Array | Uint8Array | Uint8ClampedArray | number[], o = 0, scale = 1): void {
  const P = MAP_COLOURS, veg = ss(plants, 0.03, 0.5), meadowA = above * ss(plants, 0.15, 0.5) * 0.8, thinA = thin * 0.7, rockDry = 1 - ss(plants, 0.1, 0.4);
  for (let q = 0; q < 3; q++) {
    // (The bare ground under the plants: the open land's own colour where little grows, plain rock where much does.)
    const g = open[oo + q] + (P.rock[q] - open[oo + q]) * veg;
    let c = open[oo + q];
    c += (P.meadow[q] - c) * meadowA;
    c += (g * 0.5 + P.rock[q] * 0.5 - c) * thinA;
    c += (woods[wo + q] - c) * woodsA;
    const rockC = P.rock[q] + (g * 0.62 + P.rock[q] * 0.3 - P.rock[q]) * rockDry;
    c += (rockC - c) * rock;
    c += (P.snow[q] - c) * snow;
    const v = Math.min(1, Math.max(0, c));
    out[o + q] = scale === 1 ? v : Math.round(v * scale);
  }
}

const openC = [0, 0, 0], woodsC = [0, 0, 0];
/** The colour of the land at a place (sRGB, 0 to 1), written into `out` from `o`. */
export function mapColour(l: LandAt, out: Float32Array | number[], o = 0): void {
  openColour(l, openC); woodsColour(l, woodsC);
  landColour(openC, 0, woodsC, 0, woodsShare(l) * (1 - l.above), l.plants, l.above, l.thin, l.rock, l.snow, out, o);
}

/** A year's mean temperature by latitude (degrees) and height (m): rough, for the colours' warmth alone. */
export const roughTemp = (lat: number, height: number): number => 27 - 0.0082 * lat * lat - 6.5 * Math.max(0, height) / 1000;

// ---- An invented planet's land (D4005): what the land is from its climate alone.

/** How moist the land is (0 dry to 1 wet) from a year's rain and snow (mm) and its mean temperature (°C): the rain against what the warmth takes back. */
export const moistureOf = (rainMm: number, temp: number): number => 1 - Math.exp((-0.75 * Math.max(0, rainMm)) / (200 + 42 * Math.max(-4, temp)));

/** An invented planet's bare ground where it is warm and where it is cold (its tone before it is brought into the band of lightness). */
export const SAND: RGB = [214 / 255, 182 / 255, 128 / 255], COLD_GROUND: RGB = [150 / 255, 140 / 255, 125 / 255];
/**
 * What the land is at a place of a climate: its warmth (°C, a year's mean) and its moisture (0 dry to 1 wet, as the
 * quick planets count it). One kind gives way to the next by degrees: desert to scrub to steppe or savanna to woods as
 * it gets wetter; rainforest, leaf forest, needle forest, tundra and lasting ice as it gets colder.
 */
export function landFromClimate(warmth: number, moisture: number, l: LandAt = noLand()): LandAt {
  const warm = ss(warmth, 14, 20), cool = 1 - ss(warmth, 1, 7);
  l.plants = ss(moisture, 0.1, 0.62) * (0.3 + 0.7 * ss(warmth, -9, 5));
  // Woods from a moisture that depends on the warmth (the tropics need more rain than the north).
  const from = 0.2 + 0.18 * ss(warmth, 0, 10) + 0.1 * warm, woods = ss(moisture, from, from + 0.14) * ss(warmth, -7, -3);
  l.rain = woods * warm * ss(moisture, 0.62, 0.8);
  l.conif = woods * cool;
  l.mixed = Math.max(0, woods - l.rain - l.conif);
  const scrub = 1 - ss(moisture, 0.16, 0.3);
  l.shrub = scrub; l.sav = (1 - scrub) * warm; l.grass = (1 - scrub) * (1 - warm);
  l.woodsav = 0; l.wet = 0; l.crop = 0; l.mosaic = 0;
  const w = ss(warmth, 0, 12);
  l.bareR = COLD_GROUND[0] + (SAND[0] - COLD_GROUND[0]) * w; l.bareG = COLD_GROUND[1] + (SAND[1] - COLD_GROUND[1]) * w; l.bareB = COLD_GROUND[2] + (SAND[2] - COLD_GROUND[2]) * w;
  l.snow = 1 - ss(warmth, -19, -14);
  l.temp = warmth; l.above = 0; l.thin = 0; l.rock = 0;
  return l;
}

/** The colour of a climate's land in the satellite colours, 0 to 255 (for land painted by its biome's name: D169). */
export function climateMapColour(warmth: number, moisture: number): [number, number, number] {
  const c = [0, 0, 0];
  mapColour(landFromClimate(warmth, moisture), c);
  return [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)];
}
