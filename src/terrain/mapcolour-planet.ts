// Satellite colours on invented planets (Map Studio, D4005): the same rule as the Earth's (mapcolour.ts), fed from
// the planet's own climate. A quick planet's warmth and moisture come from its latitude, heights and distance from
// the sea, exactly as its present satellite look counts them (biomes.ts); a simulated planet's from its climate
// model's temperature and rain. No photograph, no grain.
import type { ElevationGrid } from './grid.ts';
import { airMoistureSteps, biomeSteps, equatorRain, rainBelt, warmthAt, EARTH_CLIMATE, type Biome, type Climate } from './biomes.ts';
import { ownRockAt, type ClimatePicture } from './mapcolour-climate.ts';
import { climateMapColour, coldForSnow, landFromClimate, mapColour, moistureOf, noLand, snowCover, MAP_COLOURS } from './mapcolour.ts';
import { whole, type Steps } from './pieces.ts';

const ss = (x: number, lo: number, hi: number): number => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** Borders between kinds of land blended: two passes of averaging with the four neighbours (as the present look does). */
function* softenSteps(out: Uint8Array, W: number, H: number): Steps<void> {
  const tmp = new Uint8Array(out.length);
  for (let pass = 0; pass < 2; pass++) {
    tmp.set(out);
    for (let j = 0; j < H; j++) {
      const up = j > 0 ? -W : 0, down = j < H - 1 ? W : 0;
      for (let i = 0; i < W; i++) {
        const k = j * W + i, l = j * W + ((i + W - 1) % W), r = j * W + ((i + 1) % W);
        for (let q = 0; q < 3; q++) out[k * 4 + q] = (tmp[k * 4 + q] * 4 + tmp[l * 4 + q] + tmp[r * 4 + q] + tmp[(k + up) * 4 + q] + tmp[(k + down) * 4 + q] + 4) >> 3;
      }
      yield;
    }
  }
}

/**
 * (D4015) An invented planet's low land without its snow, by warmth (four steps a degree from TABLE_FROM up; nothing
 * changes beyond its ends) and moisture: worked out once for a quick planet's rule, a simulated planet's and one's
 * where nothing grows. These pictures are made on the page's own thread, a simulated planet's twenty for each small
 * picture of its map, a quick planet's after each stroke of its land: 0.8 millionths of a second a cell by the rule
 * itself, a tenth of that from here, never more than one step of 255 off it.
 */
type FarRule = 'quick' | 'simulated' | 'bare';
const TABLE_FROM = -10, TABLE_W = 145, TABLE_M = 257, tables = new Map<FarRule, Float32Array>();
function tableOf(rule: FarRule): Float32Array { return tables.get(rule) ?? whole(tableSteps(rule)); }
function* tableSteps(rule: FarRule): Steps<Float32Array> {
  const have = tables.get(rule);
  if (have) return have;
  const data = new Float32Array(3 * TABLE_W * TABLE_M), l = noLand();
  for (let m = 0; m < TABLE_M; m++) {
    for (let w = 0; w < TABLE_W; w++) {
      landFromClimate(TABLE_FROM + w / 4, m / (TABLE_M - 1), l, rule !== 'quick');
      // (D4009: a planet where nothing grows: its bare ground alone.)
      if (rule === 'bare') { l.plants = 0; l.rain = 0; l.mixed = 0; l.conif = 0; }
      mapColour(l, data, 3 * (m * TABLE_W + w));
    }
    yield;
  }
  tables.set(rule, data);
  return data;
}
/** A place's colour from its table, its lasting snow (0 to 1) laid over it: 0 to 255, into `out` from `o`. */
function fromTable(land: Float32Array, warmth: number, moisture: number, snow: number, out: Uint8Array, o: number, own: ArrayLike<number> | null = null): void {
  const x = Math.min(TABLE_W - 1.001, Math.max(0, (warmth - TABLE_FROM) * 4)), y = Math.min(TABLE_M - 1.001, moisture * (TABLE_M - 1));
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = 3 * (j * TABLE_W + i), b = a + 3 * TABLE_W, white = MAP_COLOURS.snow;
  for (let q = 0; q < 3; q++) {
    let c = (land[a + q] * (1 - u) + land[a + 3 + q] * u) * (1 - v) + (land[b + q] * (1 - u) + land[b + 3 + q] * u) * v;
    // (D4022) The planet's own rock under the snow: its crust's tone, its scorched rock (ownRockAt).
    if (own) c = Math.min(1, c * own[0]) * (1 - own[4]) + own[1 + q];
    out[o + q] = Math.round((c + (white[q] - c) * snow) * 255);
  }
}
/** The same for one place alone, by the rule's name (for the test that holds the tables to the rule). */
export function tableColour(rule: FarRule, warmth: number, moisture: number, snow = 0): number[] {
  const out = new Uint8Array(3);
  fromTable(tableOf(rule), warmth, moisture, snow, out, 0);
  return [...out];
}

/**
 * A quick planet's land in the satellite colours (RGBA for its heights' cells): the climate its present satellite
 * look works out, coloured by the satellite colours' rule; above the trees meadow, then rock; ice where it is cold
 * enough and inside its ice caps. A world without life keeps its own bare ground's colours.
 */
export function planetMapColours(grid: ElevationGrid, radiusKm: number, climate: Climate = EARTH_CLIMATE): Uint8Array { return whole(planetMapSteps(grid, radiusKm, climate)); }
/** The same in steps of a row or so (D1165), for whoever runs them in pieces. */
export function* planetMapSteps(grid: ElevationGrid, radiusKm: number, climate: Climate): Steps<Uint8Array> {
  if (climate.barren || climate.ground) return yield* biomeSteps(grid, radiusKm, climate);
  const { width: W, height: H, data, step } = grid, out = new Uint8Array(W * H * 4), air = yield* airMoistureSteps(grid, radiusKm), l = noLand(), c = [0, 0, 0], land = yield* tableSteps('quick');
  const edge = (i: number, south: boolean) => {
    const a = ((i + 0.5) / W) * 2 * Math.PI + (south ? 2.4 : 0);
    return climate.iceFrom + 2.5 * (Math.sin(3 * a + 1.3) + 0.6 * Math.sin(7 * a + 0.4) + 0.3 * Math.sin(17 * a + 2.1));
  };
  for (let j = 0; j < H; j++) {
    const lat = 90 - ((j + 0.5) / H) * 180, belt = rainBelt(lat) * climate.wetness, rain = equatorRain(lat) * climate.wetness;
    for (let i = 0; i < W; i++) {
      const k = j * W + i, e = data[k] * step;
      const moisture = Math.min(1, rain + (1 - rain) * belt * (0.3 + 0.7 * air[k])), warmth = warmthAt(lat, e) + climate.warmth;
      const snow = climate.iceFrom < 90 && e > 0 && Math.abs(lat) >= edge(i, lat < 0) ? 1 : coldForSnow(warmth);
      out[4 * k + 3] = 255;
      if (e <= 300 || warmth >= 2) { fromTable(land, warmth, moisture, snow, out, 4 * k); continue; }
      landFromClimate(warmth, moisture, l);
      // High cold ground: above the trees (by its warmth) meadow, then bare rock; the woods end there.
      l.above = 1 - ss(warmth, -3, 2);
      l.thin = 1 - ss(warmth, -9, -4);
      l.rock = e > 600 ? 1 - ss(warmth, -15, -9) : 0;
      l.snow = snow;
      mapColour(l, c);
      out[4 * k] = Math.round(c[0] * 255); out[4 * k + 1] = Math.round(c[1] * 255); out[4 * k + 2] = Math.round(c[2] * 255);
    }
    yield;
  }
  yield* softenSteps(out, W, H);
  return out;
}

/**
 * A simulated planet's land in the satellite colours (RGB into the cover's pixels, its alpha kept): from its climate
 * model's pictures of the year's mean temperature (°C), rain and snow (mm a year) and, where there is one, the share
 * of the year that ice and snow lie (0 to 1), all laid like `pixels` (RGBA). `wet`: how far its air carries water (wetAir).
 */
export function climateMapColours(pixels: Uint8Array, temp: Float32Array, rain: Float32Array, ice: Float32Array | null, plants = true, wet = 0, rock: { width: number; picture: ClimatePicture } | null = null): Uint8Array {
  const out = pixels.slice(), n = temp.length, land = tableOf(plants ? 'simulated' : 'bare');
  // (D4022) `rock`: the planet's own rock by its climate's picture (its crust's tone on a world without seas, its
  // ground scorched dry), `pixels` being `width` across; none: as before.
  const W = rock?.width ?? 0, H = W ? n / W : 0, own = rock && (rock.picture.tone || rock.picture.baked) ? new Float32Array(5) : null;
  for (let k = 0; k < n; k++) {
    const t = temp[k];
    // (D4015: a cold land where next to nothing falls is bare, as in the planet's own kinds of land.)
    let snow = coldForSnow(t) * snowCover(rain[k], wet);
    if (ice) snow = Math.max(snow, ss(ice[k], 0.8, 0.97));
    if (own) ownRockAt(rock!.picture, ((k % W) + 0.5) / W, (Math.floor(k / W) + 0.5) / H, own);
    fromTable(land, t, moistureOf(rain[k], t), snow, out, 4 * k, own);
  }
  return out;
}

/** The colours land painted by hand takes with the satellite colours (D169's biomes, in this look). */
export const MAP_BIOMES: Record<Biome, readonly [number, number, number]> = {
  ice: [Math.round(MAP_COLOURS.snow[0] * 255), Math.round(MAP_COLOURS.snow[1] * 255), Math.round(MAP_COLOURS.snow[2] * 255)],
  tundra: climateMapColour(-10, 0.4), boreal: climateMapColour(0, 0.7), forest: climateMapColour(11, 0.75), grass: climateMapColour(10, 0.4),
  steppe: climateMapColour(10, 0.25), desert: climateMapColour(24, 0.05), savanna: climateMapColour(25, 0.45), rainforest: climateMapColour(26, 0.9),
  rock: [Math.round(MAP_COLOURS.rock[0] * 255), Math.round(MAP_COLOURS.rock[1] * 255), Math.round(MAP_COLOURS.rock[2] * 255)],
};
