// Step 1's tools (D4040): what the scripts here share. The builder itself is the app's own (src/planet/real-land/).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { decodeTerrain, type ElevationGrid } from '../../../../../../src/terrain/grid.ts';
import { shapeOfGrid, type Shape } from '../../../../../../src/planet/real-land/describe.ts';
import { dirOf, lonLatOf } from '../../../../../../src/planet/detail/cube.ts';
import type { Cells, Recipe } from '../../../../../../src/planet/real-land/lay.ts';
import { decodeRelief } from '../../../../../../src/planet/detail/relief-map.ts';

/** The shipped Earth (4096 × 2048). */
export const earthGrid = (): Promise<ElevationGrid> => decodeTerrain(new Uint8Array(readFileSync(new URL('../../../../../../data/terrain/earth-4096.bin', import.meta.url))), (z) => new Uint8Array(inflateSync(z)));
/** A whole planet's heights as plain numbers (int16, 4096 × 2048), as the photographing script dumps them. */
export function planetGrid(path: string, width = 4096, height = 2048): ElevationGrid {
  const b = readFileSync(path);
  return { width, height, step: 1, data: new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * width * height)), evenCells: true };
}
export const timed = <T>(what: string, f: () => T): T => { const t = performance.now(), r = f(); console.log(`${what}: ${((performance.now() - t) / 1000).toFixed(1)} s`); return r; };
export const shape = (g: ElevationGrid, km: number): Shape => shapeOfGrid(g, km);
/** A grid read between its cells (bilinear) at a direction. */
export function readerOf(g: ElevationGrid): (p: ArrayLike<number>) => number {
  const { width: W, height: H, data, step } = g;
  return (p) => {
    const [lon, lat] = lonLatOf(p), x = ((lon + 180) / 360) * W - 0.5, y = Math.max(0, Math.min(H - 1.001, ((90 - lat) / 180) * H - 0.5)), i = Math.floor(x), j = Math.floor(y), tx = x - i, ty = y - j;
    const a = ((i % W) + W) % W, b = (a + 1) % W, o = j * W;
    return ((data[o + a] * (1 - tx) + data[o + b] * tx) * (1 - ty) + (data[o + W + a] * (1 - tx) + data[o + W + b] * tx) * ty) * step;
  };
}
/** A square of cells round a place, east and north, by distance and direction from it. */
export function squareAt(lon: number, lat: number, halfKm: number, cellKm: number, radiusKm: number): Cells {
  const n = Math.round((2 * halfKm) / cellKm), h = (n - 1) / 2, c = dirOf(lon, lat), lo = (lon * Math.PI) / 180, la = (lat * Math.PI) / 180;
  const e = [-Math.sin(lo), Math.cos(lo), 0], u = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
  return { width: n, height: n, km: cellKm, dir: (i, j, out) => {
    const x = (i - h) * cellKm, y = (h - j) * cellKm, r = Math.hypot(x, y), a = r / radiusKm, s = r < 1e-9 ? 1 / radiusKm : Math.sin(a) / r, k = Math.cos(a);
    for (let q = 0; q < 3; q++) out[q] = k * c[q] + s * (x * e[q] + y * u[q]);
  } };
}
export const saveF32 = (path: string, a: Float32Array) => writeFileSync(path, new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
export const saveI16 = (path: string, a: Int16Array) => writeFileSync(path, new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
/** The recipe of a planet built from the real Earth: from its kept land (.mmr), or from a folder of build.mts. */
export async function recipeOf(path: string): Promise<Recipe> {
  if (!existsSync(join(path, 'recipe.json'))) return (await decodeRelief(new Uint8Array(readFileSync(path)), (b) => new Uint8Array(inflateSync(b))))!.land!;
  const r = JSON.parse(readFileSync(join(path, 'recipe.json'), 'utf8'));
  return { radiusKm: r.radiusKm, pieces: r.pieces.map((p: any) => ({ ...p, own: new Uint8Array(Buffer.from(p.own, 'base64')), land: Float32Array.from(p.land), sea: Float32Array.from(p.sea) })) };
}
