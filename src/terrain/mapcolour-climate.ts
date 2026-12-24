// Satellite colours on an invented planet close in (Map Studio, D4009): the planet's own climate as the rule reads it.
// The Earth's close-in rule (mapcolour-close.ts) takes what the land is from the shipped pictures of the Earth, and its
// tree line and snow line from tables. A planet has neither. Here its climate (the warmth at sea level, the year's
// rain, where its ice lasts) is a picture in longitude and latitude, and from it follow, cell by cell at the cell's own
// height: what grows there (the same kinds of land as from afar: mapcolour.ts, landFromClimate), the tree line (where
// the growing season is too cold for trees) and the snow line (above which a year's snow no longer melts).
// Warmth falls with height at the planet's own rate. Only its heights and its climate: no grain, no made-up pattern.
import { groundColour, landFromClimate, moistureOf, noLand, openColour, woodsColour, woodsShare, wetAir, GREY_GROUND, WARM_GROUND, WHOLE_SNOW } from './mapcolour.ts';
import type { ClimateCells, LandPatch } from './mapcolour-close.ts';

/** A planet's climate for the satellite colours: pictures in longitude and latitude, row by row from the north-west. */
export interface ClimatePicture {
  width: number; height: number;
  /** Brought to sea level, °C: the year's mean temperature and the growing season's. */
  mean: Float32Array; grow: Float32Array;
  /** The snow line, m above the sea (snowLineOf). */
  snow: Float32Array;
  /** A year's rain and snow, mm. */
  rain: Float32Array;
  /** Where the planet's ice lasts (its ice sheets and caps), 0 to 1. */
  ice: Float32Array;
  /** The bare ground's tone by the rock at the surface: red, green and blue as shares of the mean bare ground's (1: the mean); none: plain sand and stone. */
  rock?: Float32Array;
  /**
   * (D4022) The planet's own rock, where its own look knows the ground by it (planet/life/kind.ts, D259). `tone`: on
   * a world without seas the bare ground's lightness by its crust (the dark basalt of its old sea floors under 1, its
   * old continents over it), laid on after the band of lightness. `baked`: ground scorched dry, four numbers each: its
   * rock's colour (red, green, blue, 0 to 1, times its share) and its share of the ground (0 to 1). None: neither.
   */
  tone?: Float32Array; baked?: Float32Array;
  /** How fast it gets colder with height (K a km), the planet's radius (km), and whether anything grows on it. */
  lapse: number; radiusKm: number; plants: boolean;
  /** Where its sea lies frozen (0 to 255, the ice's edge at 128), a picture of its own size; none: no sea freezes. */
  frozen: { width: number; height: number; data: Uint8Array } | null;
}

/** The growing season's warmth from the year's mean and the warmest month's (°C): three quarters of the way to the warmest. */
export const growingWarmth = (mean: number, warmest: number): number => mean + 0.75 * (warmest - mean);
/** Trees end where the growing season's mean falls to this (°C; Körner and Paulsen 2004: 6.7 ± 0.8 at tree lines the world over). */
export const TREE_WARMTH = 6.5;
/**
 * The snow line (m above the sea) of a place by its twelve months: the height above which a year's snow no longer
 * melts. `warmth`: each month's mean temperature brought to sea level (°C); `fall`: each month's rain and snow (mm);
 * `lapse`: how fast it gets colder with height (K a km). At a height, a month's fall counts as snow by the share of
 * its days colder than SNOW_BELOW, and its melt is MELT mm for each day and degree above freezing (the degree-day
 * rule of glaciers; the days of a month spread DAY_SPREAD round its mean). So a wet coast has a lower snow line than
 * a desert of the same warmth, and where no season is cold the line lies near the year's freezing level. On the
 * Earth's glaciers the same rule gives Ohmura's line (P = 645 + 296 T + 9 T² of 70 glaciers; test). Between
 * SNOW_FLOOR (snow at any height) and SNOW_NONE (none at any).
 * (D4015) Three things more, where the land is not a glacier's wet mountains. In a dry land's air snow also goes
 * straight into the air, without melting: DRY_LOSS mm a day for each hectopascal of water the air could hold at the
 * snow, by how dry the land below is (from a moisture of DRY_FROM down). High mountains catch more than the land they
 * stand in, which is all the climate's wide cells know: at least HEIGHTS_CATCH mm a year from 3,500 m up, at most
 * CATCH_MOST times the land's own (as between the Karakoram's valleys and its heights). And that loss, and the melting
 * of days above freezing in a month below it, are the sun's work, weak near the poles: there only months above
 * freezing melt, so land whose warmest month stays below it keeps its snow (the planet's own rule: life/biomes.ts; how
 * much of the ground it covers where little falls: snowCover).
 * The amounts are set on the lines of the Earth's dry mountains (test): inner Tibet 6,140 m (5,900 there), Quelccaya
 * 5,550 (5,300), the Khumbu 5,820 (5,600), the Alps 2,900 (2,950).
 */
export function snowLineOf(warmth: ArrayLike<number>, fall: ArrayLike<number>, lapse: number): number {
  let year = 0, mean = 0;
  for (let m = 0; m < 12; m++) { year += Math.max(0, fall[m]); mean += warmth[m] / 12; }
  const sun = sunAt(mean), loss = sun * MONTH_DAYS * DRY_LOSS * Math.max(0, 1 - moistureOf(year, mean) / DRY_FROM);
  const balance = (h: number): number => {
    // (D4015) High mountains catch more than the land they stand in.
    const caught = year > 0 ? Math.max(1, Math.min(CATCH_MOST, (HEIGHTS_CATCH * ss(h, 1000, 3500)) / year)) : 0;
    let sum = 0;
    for (let m = 0; m < 12; m++) {
      const x = Math.min(DEGREE_N - 1.001, Math.max(0, (warmth[m] - (lapse * h) / 1000 - DEGREE_0) * DEGREE_PER)), i = Math.floor(x), f = x - i;
      sum += caught * Math.max(0, fall[m]) * (SNOWING[i] + (SNOWING[i + 1] - SNOWING[i]) * f) - MELT * MONTH_DAYS * (sun * (MELTING[i] + (MELTING[i + 1] - MELTING[i]) * f) + (1 - sun) * Math.max(0, DEGREE_0 + x / DEGREE_PER))
        - loss * (VAPOUR[i] + (VAPOUR[i + 1] - VAPOUR[i]) * f);
    }
    return sum;
  };
  let lo = SNOW_FLOOR, hi = SNOW_NONE;
  if (balance(lo) >= 0) return lo;
  if (balance(hi) < 0) return hi;
  for (let k = 0; k < 15; k++) { const mid = (lo + hi) / 2; if (balance(mid) < 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
export const SNOW_FLOOR = -3000, SNOW_NONE = 12000;
/** (D4015) How strong the sun is on a place's snow (0 near the poles to 1), by its year's mean warmth at sea level (°C). */
const sunAt = (mean: number): number => ss(mean, -15, 5);
/**
 * (D4015) How much higher (m) the snow line lies on smooth high ground than on the ranges that catch HEIGHTS_CATCH: by
 * the land's yearly rain (mm) and its mean warmth at sea level (°C). The rule above worked out without the catch, for
 * climates from 8 to 34 °C, is 1,900 m higher at 60 mm, 510 at 150, 155 at 230 and no higher from 300 up (within 50 m);
 * half of that, since the Earth's smooth high ground catches some too (Tibet's domes carry ice above 6,000 m); near the
 * poles, where little melts, nothing.
 */
export function smoothLift(rain: number, mean: number): number {
  if (rain >= HEIGHTS_CATCH) return 0;
  const x = Math.log(HEIGHTS_CATCH / Math.max(25, rain));
  return sunAt(mean) * (220 * x + 230 * x * x);
}
const MELT = 3.5, DAY_SPREAD = 4, SNOW_BELOW = 1, MONTH_DAYS = 30.4, DRY_LOSS = 0.2, DRY_FROM = 0.6, HEIGHTS_CATCH = 300, CATCH_MOST = 12;
// (By a month's mean temperature, from DEGREE_0 in steps of a tenth of a degree: the share of its fall that is snow, and
// its days' mean warmth above freezing: the positive part of a normal spread, σ·φ(T/σ) + T·Φ(T/σ); and (D4015) the water
// the air can hold at the snow, hectopascals: over ice, the snow no warmer than 0 °C.)
const DEGREE_0 = -45, DEGREE_PER = 10, DEGREE_N = 901, SNOWING = new Float32Array(DEGREE_N), MELTING = new Float32Array(DEGREE_N), VAPOUR = new Float32Array(DEGREE_N);
{
  // (The normal's share below x: Abramowitz and Stegun 26.2.17, to 1e-7.)
  const below = (x: number): number => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp((-x * x) / 2), q = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - q : q; };
  for (let i = 0; i < DEGREE_N; i++) {
    const t = DEGREE_0 + i / DEGREE_PER, x = t / DAY_SPREAD;
    SNOWING[i] = below((SNOW_BELOW - t) / DAY_SPREAD);
    MELTING[i] = DAY_SPREAD * 0.3989423 * Math.exp((-x * x) / 2) + t * below(x);
    VAPOUR[i] = 6.11 * Math.exp((22.46 * Math.min(0, t)) / (272.62 + Math.min(0, t)));
  }
}

const ss = (x: number, lo: number, hi: number): number => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/**
 * (D4022) The planet's own rock laid on `count` bare-ground colours (red, green, blue, 0 to 1, from `o` in `out`) at
 * the picture's place `k`: toned by its crust, and its scorched rock's colour by that rock's share.
 */
function ownRock(pic: ClimatePicture, k: number, out: Float32Array | number[], o: number, count: number): void {
  const t = pic.tone ? pic.tone[k] : 1, b = pic.baked, w = b ? b[4 * k + 3] : 0;
  if (t === 1 && !(w > 0)) return;
  for (let q = 0; q < 3 * count; q++) out[o + q] = Math.min(1, out[o + q] * t) * (1 - w) + (w > 0 ? b![4 * k + (q % 3)] : 0);
}
/**
 * (D4022) The same from afar: what to lay on the bare ground of the far picture's place (`u`, `v`: 0 to 1 across and
 * down the planet), read smoothly between the picture's cells: into `at` its tone, then its scorched rock's colour
 * times its share, and that share. Whether there is anything to lay.
 */
export function ownRockAt(pic: ClimatePicture, u: number, v: number, at: Float32Array | number[]): boolean {
  if (!pic.tone && !pic.baked) return false;
  const W = pic.width, H = pic.height, x = u * W - 0.5, y = Math.min(H - 1, Math.max(0, v * H - 0.5));
  const i0 = Math.floor(x), j0 = Math.min(H - 1, Math.floor(y)), j1 = Math.min(H - 1, j0 + 1), fx = x - i0, fy = y - j0;
  const a = j0 * W + ((i0 % W) + W) % W, b = j0 * W + (((i0 + 1) % W) + W) % W, c = j1 * W + ((i0 % W) + W) % W, d = j1 * W + (((i0 + 1) % W) + W) % W;
  const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
  at[0] = pic.tone ? pic.tone[a] * wa + pic.tone[b] * wb + pic.tone[c] * wc + pic.tone[d] * wd : 1;
  for (let q = 0; q < 4; q++) at[1 + q] = pic.baked ? pic.baked[4 * a + q] * wa + pic.baked[4 * b + q] * wb + pic.baked[4 * c + q] * wc + pic.baked[4 * d + q] * wd : 0;
  return true;
}

/** The numbers the rule keeps of each cell of a planet's climate (ClimateCells.data). */
export const CLIMATE_N = 10;
const cellsOf = new WeakMap<ClimatePicture, Float32Array>(), wetOf = new WeakMap<ClimatePicture, number>();
/**
 * A climate's picture as the rule's cells, ten numbers each: the bare ground as drawn where it is warm and where it
 * is cold (red, green, blue, 0 to 1, each), the year's mean temperature at sea level (°C), the year's rain (mm), the
 * tree line and the snow line (m above the sea; under lasting ice the snow line lies at the ground).
 */
export function climateCells(pic: ClimatePicture): Float32Array {
  const have = cellsOf.get(pic);
  if (have) return have;
  const n = pic.width * pic.height, out = new Float32Array(CLIMATE_N * n), g: [number, number, number] = [0, 0, 0], perM = 1000 / pic.lapse;
  for (let k = 0; k < n; k++) {
    const o = CLIMATE_N * k, r = pic.rock ? pic.rock[3 * k] : 1, gr = pic.rock ? pic.rock[3 * k + 1] : 1, b = pic.rock ? pic.rock[3 * k + 2] : 1;
    groundColour(Math.min(1, WARM_GROUND[0] * r), Math.min(1, WARM_GROUND[1] * gr), Math.min(1, WARM_GROUND[2] * b), 0, g);
    out[o] = g[0]; out[o + 1] = g[1]; out[o + 2] = g[2];
    groundColour(Math.min(1, GREY_GROUND[0] * r), Math.min(1, GREY_GROUND[1] * gr), Math.min(1, GREY_GROUND[2] * b), 1, g);
    out[o + 3] = g[0]; out[o + 4] = g[1]; out[o + 5] = g[2];
    // (D4022) The planet's own rock: its crust's tone on a world without seas, and its own colour where it is scorched dry.
    if (pic.tone || pic.baked) ownRock(pic, k, out, o, 2);
    // (Under lasting ice the snow line lies at the ground, and all of it is white however little falls there, D4015.)
    const lasting = ss(pic.ice[k], 0.3, 0.7);
    out[o + 6] = pic.mean[k]; out[o + 7] = Math.max(0, pic.rain[k], WHOLE_SNOW * lasting);
    out[o + 8] = (pic.grow[k] - TREE_WARMTH) * perM;
    out[o + 9] = pic.snow[k] + (SNOW_FLOOR - pic.snow[k]) * lasting;
  }
  cellsOf.set(pic, out);
  return out;
}

/**
 * A planet's climate over a region as the close-in rule's patch (two cells more all round; round the planet where the
 * region goes on round it): its cells are the picture's own, made finer smoothly for the grid they colour (finerPatch).
 */
export function climatePatch(pic: ClimatePicture, r: { west: number; south: number; east: number; north: number }): LandPatch {
  const W = pic.width, H = pic.height, d = 360 / W, cells = climateCells(pic);
  const x0 = Math.floor((r.west + 180) / d) - 2, x1 = Math.ceil((r.east + 180) / d) + 2;
  const y0 = Math.max(0, Math.floor((90 - r.north) / d) - 2), y1 = Math.min(H, Math.ceil((90 - r.south) / d) + 2);
  const w = Math.max(1, Math.min(W + 4, x1 - x0)), h = Math.max(1, y1 - y0), data = new Float32Array(CLIMATE_N * w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = CLIMATE_N * ((y0 + y) * W + ((((x0 + x) % W) + W) % W));
    data.set(cells.subarray(from, from + CLIMATE_N), CLIMATE_N * (y * w + x));
  }
  const none = () => new Uint8Array(0);
  let wet = wetOf.get(pic);
  if (wet === undefined) wetOf.set(pic, (wet = wetAir(pic.rain, W, H)));
  const climate: ClimateCells = { data, wet, lapse: pic.lapse / 1000, metresPerDegree: (Math.PI * pic.radiusKm * 1000) / 180, plants: pic.plants, frozen: pic.frozen };
  return { west: x0 * d - 180, north: 90 - y0 * d, d, width: w, height: h, open: none(), woods: none(), share: none(), ice: none(), plants: none(), snowLine: none(), climate };
}

/**
 * What grows by warmth and moisture, as a table read between its entries: for each, eight numbers: the colour of the
 * open land's plants, the woods' colour (red, green, blue, 0 to 1, each), the woods' share and the plants' density.
 * The same kinds of land as a planet has from afar (landFromClimate), so near and far agree.
 */
export interface LandTable { warmth0: number; perDegree: number; nw: number; nm: number; data: Float32Array }
export const TABLE_N = 8;
let table: LandTable | null = null;
export function landTable(): LandTable {
  if (table) return table;
  const warmth0 = -30, perDegree = 2, nw = 131, nm = 65, data = new Float32Array(TABLE_N * nw * nm), l = noLand(), open = [0, 0, 0], low = [0, 0, 0], woods = [0, 0, 0];
  for (let m = 0; m < nm; m++) for (let w = 0; w < nw; w++) {
    landFromClimate(warmth0 + w / perDegree, m / (nm - 1), l, true);
    openColour(l, open, 0, low); woodsColour(l, woods);
    data.set([low[0], low[1], low[2], woods[0], woods[1], woods[2], woodsShare(l), l.plants], TABLE_N * (m * nw + w));
  }
  return (table = { warmth0, perDegree, nw, nm, data });
}
