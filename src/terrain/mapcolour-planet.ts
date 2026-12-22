// Satellite colours on invented planets (Map Studio, D4005): the same rule as the Earth's (mapcolour.ts), fed from
// the planet's own climate. A quick planet's warmth and moisture come from its latitude, heights and distance from
// the sea, exactly as its present satellite look counts them (biomes.ts); a simulated planet's from its climate
// model's temperature and rain. No photograph, no grain.
import type { ElevationGrid } from './grid.ts';
import { airMoisture, biomeColours, equatorRain, rainBelt, warmthAt, EARTH_CLIMATE, type Biome, type Climate } from './biomes.ts';
import { climateMapColour, coldForSnow, landFromClimate, mapColour, moistureOf, noLand, snowCover, MAP_COLOURS } from './mapcolour.ts';

const ss = (x: number, lo: number, hi: number): number => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** Borders between kinds of land blended: two passes of averaging with the four neighbours (as the present look does). */
function soften(out: Uint8Array, W: number, H: number): void {
  const tmp = new Uint8Array(out.length);
  for (let pass = 0; pass < 2; pass++) {
    tmp.set(out);
    for (let j = 0; j < H; j++) {
      const up = j > 0 ? -W : 0, down = j < H - 1 ? W : 0;
      for (let i = 0; i < W; i++) {
        const k = j * W + i, l = j * W + ((i + W - 1) % W), r = j * W + ((i + 1) % W);
        for (let q = 0; q < 3; q++) out[k * 4 + q] = (tmp[k * 4 + q] * 4 + tmp[l * 4 + q] + tmp[r * 4 + q] + tmp[(k + up) * 4 + q] + tmp[(k + down) * 4 + q] + 4) >> 3;
      }
    }
  }
}

/**
 * A quick planet's land in the satellite colours (RGBA for its heights' cells): the climate its present satellite
 * look works out, coloured by the satellite colours' rule; above the trees meadow, then rock; ice where it is cold
 * enough and inside its ice caps. A world without life keeps its own bare ground's colours.
 */
export function planetMapColours(grid: ElevationGrid, radiusKm: number, climate: Climate = EARTH_CLIMATE): Uint8Array {
  if (climate.barren) return biomeColours(grid, radiusKm, climate);
  const { width: W, height: H, data, step } = grid, out = new Uint8Array(W * H * 4), air = airMoisture(grid, radiusKm), l = noLand(), c = [0, 0, 0];
  const edge = (i: number, south: boolean) => {
    const a = ((i + 0.5) / W) * 2 * Math.PI + (south ? 2.4 : 0);
    return climate.iceFrom + 2.5 * (Math.sin(3 * a + 1.3) + 0.6 * Math.sin(7 * a + 0.4) + 0.3 * Math.sin(17 * a + 2.1));
  };
  for (let j = 0; j < H; j++) {
    const lat = 90 - ((j + 0.5) / H) * 180, belt = rainBelt(lat) * climate.wetness, rain = equatorRain(lat) * climate.wetness;
    for (let i = 0; i < W; i++) {
      const k = j * W + i, e = data[k] * step;
      const moisture = Math.min(1, rain + (1 - rain) * belt * (0.3 + 0.7 * air[k])), warmth = warmthAt(lat, e) + climate.warmth;
      landFromClimate(warmth, moisture, l);
      // High ground: above the trees (by its warmth) meadow, then bare rock; the woods end there.
      l.above = e > 300 ? 1 - ss(warmth, -3, 2) : 0;
      l.thin = e > 300 ? 1 - ss(warmth, -9, -4) : 0;
      l.rock = e > 600 ? 1 - ss(warmth, -15, -9) : 0;
      if (climate.iceFrom < 90 && e > 0 && Math.abs(lat) >= edge(i, lat < 0)) l.snow = 1;
      mapColour(l, c);
      out[4 * k] = Math.round(c[0] * 255); out[4 * k + 1] = Math.round(c[1] * 255); out[4 * k + 2] = Math.round(c[2] * 255); out[4 * k + 3] = 255;
    }
  }
  soften(out, W, H);
  return out;
}

/**
 * (D4015) A simulated planet's land without its snow, by warmth (four steps a degree from FAR_FROM up; nothing changes
 * beyond its ends) and moisture: worked out once, for every planet. A planet's history has some twenty pictures, made on
 * the page's own thread for each small picture of its map: 0.4 s each by the rule itself, a few hundredths from here.
 */
const FAR_FROM = -10, FAR_NW = 145, FAR_NM = 257, farTables: Array<Float32Array | undefined> = [];
function farTable(plants: boolean): Float32Array {
  const have = farTables[+plants];
  if (have) return have;
  const data = new Float32Array(3 * FAR_NW * FAR_NM), l = noLand();
  for (let m = 0; m < FAR_NM; m++) for (let w = 0; w < FAR_NW; w++) {
    landFromClimate(FAR_FROM + w / 4, m / (FAR_NM - 1), l, true);
    // (D4009: a planet where nothing grows: its bare ground alone.)
    if (!plants) { l.plants = 0; l.rain = 0; l.mixed = 0; l.conif = 0; }
    mapColour(l, data, 3 * (m * FAR_NW + w));
  }
  return (farTables[+plants] = data);
}

/**
 * A simulated planet's land in the satellite colours (RGB into the cover's pixels, its alpha kept): from its climate
 * model's pictures of the year's mean temperature (°C), rain and snow (mm a year) and, where there is one, the share
 * of the year that ice and snow lie (0 to 1), all laid like `pixels` (RGBA).
 */
export function climateMapColours(pixels: Uint8Array, temp: Float32Array, rain: Float32Array, ice: Float32Array | null, plants = true): Uint8Array {
  const out = pixels.slice(), n = temp.length, land = farTable(plants), white = MAP_COLOURS.snow, up = 3 * FAR_NW;
  for (let k = 0; k < n; k++) {
    const t = temp[k], x = Math.min(FAR_NW - 1.001, Math.max(0, (t - FAR_FROM) * 4)), y = Math.min(FAR_NM - 1.001, moistureOf(rain[k], t) * (FAR_NM - 1));
    // (D4015: a cold land where next to nothing falls is bare, as in the planet's own kinds of land.)
    let snow = coldForSnow(t) * snowCover(rain[k]);
    if (ice) snow = Math.max(snow, ss(ice[k], 0.8, 0.97));
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = 3 * (j * FAR_NW + i), b = a + up;
    for (let q = 0; q < 3; q++) {
      const c = (land[a + q] * (1 - u) + land[a + 3 + q] * u) * (1 - v) + (land[b + q] * (1 - u) + land[b + 3 + q] * u) * v;
      out[4 * k + q] = Math.round((c + (white[q] - c) * snow) * 255);
    }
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
