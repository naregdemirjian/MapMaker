// Land from the real Earth (Map Studio, D4040): the Earth's finer heights as pictures the pieces are laid from (lay.ts): the
// same tiles the app's Earth map is drawn from close in, got the same way (src/terrain/detail-maker.ts, the Earth area's:
// used, not changed), at a zoom chosen for each piece by where on the Earth it lies, so that its heights are as fine as the
// cells to be laid. Where a tile cannot be had (no internet), the shipped Earth stands in for it.
import { MAX_ZOOM, MIN_ZOOM, SOFTEST, TILE } from '../../terrain/detail.ts';
import { smoothHeightAt, type ElevationGrid } from '../../terrain/grid.ts';
import { EARTH_KM, type Laid } from './pieces.ts';
import type { EarthRaster } from './lay.ts';

/** A tile's heights (`TILE` × `TILE` whole metres), or none to be had. */
export type TileOf = (z: number, x: number, y: number) => Int16Array | null;
/** What a composed tile holds where nothing is known (edge-tiles.ts). */
const MISSING = -32768;
/** The Caspian Sea, where some tiles have its floor and others only its surface (28 to 30 m below the ocean's), as the Earth map mends it (D355, detail.ts): there the shipped Earth's floor is kept. */
const CASPIAN = { west: 46.5, east: 55, south: 36.4, north: 47.3 }, FLOOR = -50;

/** Metres across a tile's pixel at a zoom and latitude. */
export const pixelMetres = (z: number, lat: number) => (2 * Math.PI * EARTH_KM * 1000 * Math.cos((lat * Math.PI) / 180)) / (TILE * 2 ** z);
/** The zoom whose pixels are as fine as cells of `metres` at a latitude (the Earth map's own rule for its pixels). */
export function zoomFor(metres: number, lat: number): number {
  let z = MIN_ZOOM;
  while (z < MAX_ZOOM && pixelMetres(z, lat) > SOFTEST * metres) z++;
  return z;
}
/** The latitude a piece comes from. */
export const latOf = (l: Laid) => (Math.asin(Math.max(-1, Math.min(1, l.from.c[2]))) * 180) / Math.PI;

/** The Earth's heights at a zoom, from tiles; `asked`: called for every tile read (to learn which are wanted). */
export function tileRaster(z: number, tile: TileOf, shipped: ElevationGrid | null, asked: ((x: number, y: number) => void) | null = null): EarthRaster {
  const n = 2 ** z, W = n * TILE;
  // (Its box in this zoom's pixels.)
  const colOf = (lon: number) => ((lon + 180) / 360) * W, rowOf = (lat: number) => (0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)) * W;
  const west = colOf(CASPIAN.west), east = colOf(CASPIAN.east), north = rowOf(CASPIAN.north), south = rowOf(CASPIAN.south);
  let lastKey = -1, last: Int16Array | null = null;
  return {
    W, H: W,
    place(x, y, z3, out, o) {
      out[o] = (Math.atan2(y, x) / (2 * Math.PI) + 0.5) * W - 0.5;
      // (Mercator's own rows: the tiles end at 85 degrees.)
      const s = Math.max(-0.99627, Math.min(0.99627, z3));
      out[o + 1] = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * W - 0.5;
    },
    read(i, j, w, h, out) {
      if (asked) {
        for (let ty = Math.max(0, Math.floor(j / TILE)), y1 = Math.min(n - 1, Math.floor((j + h - 1) / TILE)); ty <= y1; ty++) for (let tx = Math.floor(i / TILE), x1 = Math.floor((i + w - 1) / TILE); tx <= x1; tx++) asked(((tx % n) + n) % n, ty);
        return true;
      }
      let whole = true;
      for (let q = 0; q < h; q++) {
        const row = Math.max(0, Math.min(W - 1, j + q)), ty = row >> 8, ry = (row & 255) << 8;
        for (let p = 0; p < w;) {
          const col = (((i + p) % W) + W) % W, tx = col >> 8, run = Math.min(w - p, TILE - (col & 255)), key = ty * n + tx;
          if (key !== lastKey) { last = tile(z, tx, ty); lastKey = key; }
          const t = last, o = q * w + p, a = ry + (col & 255), caspian = shipped !== null && col >= west && col < east && row >= north && row < south;
          for (let k = 0; k < run; k++) {
            const v = t ? t[a + k] : MISSING, flat = caspian && v >= -30 && v <= -28;
            if (v !== MISSING && !flat) { out[o + k] = v; continue; }
            const lon = ((col + k + 0.5) / W) * 360 - 180, lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (row + 0.5)) / W))) * 180) / Math.PI, h = shipped ? smoothHeightAt(shipped, lon, lat).height : NaN;
            if (flat) { out[o + k] = h < FLOOR ? h : v; continue; }
            whole = false;
            out[o + k] = h;
          }
          p += run;
        }
      }
      return whole;
    },
  };
}
