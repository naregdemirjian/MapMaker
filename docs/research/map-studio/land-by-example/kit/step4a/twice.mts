// Step 4A's tools (D4051): how much of a built planet's land is real ground that the planet shows more than once.
//   node --disable-warning=ExperimentalWarning twice.mts <a folder of build.mts> [cell km, default 25]
// Every third cell of the planet's map (4096 × 2048) that is land is traced back to its place on the real Earth; the Earth
// is divided into cells of 25 km; a land cell counts as "twice" where another piece of the planet shows the same cell of
// the Earth. Shares are of the land's area. Also: which real places are shown most often.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { earthOf, laid, toPlane, type Recipe } from '../../../../../../src/planet/real-land/pieces.ts';
import { dirOf } from '../../../../../../src/planet/detail/cube.ts';

const dir = process.argv[2], cellKm = Number(process.argv[3] ?? 25), W = 4096, H = 2048, EARTH_KM = 6371;
const recipe = JSON.parse(readFileSync(join(dir, 'recipe.json'), 'utf8')) as Recipe, all = recipe.pieces.map((p) => laid(p, recipe.radiusKm));
const which = new Int32Array(new Uint8Array(readFileSync(join(dir, 'which.i32'))).buffer), h = new Int16Array(new Uint8Array(readFileSync(join(dir, 'base.i16'))).buffer);
const rows = Math.round((Math.PI * EARTH_KM) / cellKm), xy = [0, 0], p: [number, number, number] = [0, 0, 0], q = [0, 0, 0];
const seen = new Map<number, number[]>(), cells: Array<[number, number, number]> = [];
let land = 0;
for (let y = 1; y < H; y += 3) {
  const lat = 90 - ((y + 0.5) / H) * 180, w = Math.cos((lat * Math.PI) / 180);
  for (let x = 1; x < W; x += 3) {
    const k = y * W + x, n = which[k];
    if (h[k] <= 0 || n < 0) continue;
    dirOf(-180 + ((x + 0.5) / W) * 360, lat, p);
    toPlane(all[n].at, recipe.radiusKm, p[0], p[1], p[2], xy);
    earthOf(all[n], xy[0], xy[1], q);
    const la = Math.asin(Math.max(-1, Math.min(1, q[2]))), lo = Math.atan2(q[1], q[0]), r = Math.min(rows - 1, Math.floor(((Math.PI / 2 - la) / Math.PI) * rows)), cols = Math.max(1, Math.round(2 * rows * Math.cos(Math.PI / 2 - ((r + 0.5) / rows) * Math.PI))), c = Math.min(cols - 1, Math.floor(((lo + Math.PI) / (2 * Math.PI)) * cols)), cell = r * 4 * rows + c;
    land += w;
    cells.push([cell, n, w]);
    const s = seen.get(cell);
    if (!s) seen.set(cell, [n]); else if (!s.includes(n)) s.push(n);
  }
}
let twice = 0, thrice = 0;
for (const [cell, , w] of cells) { const s = seen.get(cell)!.length; if (s > 1) twice += w; if (s > 2) thrice += w; }
console.log(`${dir}: ${recipe.pieces.length} pieces; of its land ${((100 * twice) / land).toFixed(1)} % is real ground shown by more than one piece, ${((100 * thrice) / land).toFixed(1)} % by more than two`);
