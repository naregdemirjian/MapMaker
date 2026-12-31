// Step 1's tools (D4040): the joins between the pieces of a planet built from the real Earth. How steep the land is on them
// beside the land away from them (a join that shows as a wall or a ditch is steeper than the land round it), and where the
// worst lie, to be looked at in the app:
//   node joins.mts <the built land's .mmr, or a folder of build.mts> [how many]
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { decodeRelief } from '../../../../../../src/planet/detail/relief-map.ts';
import { finder, gridRaster, layHeights, lonLatCells, type Recipe } from '../../../../../../src/planet/real-land/lay.ts';
import { kmBetween } from '../../../../../../src/planet/real-land/pieces.ts';
import { earthGrid } from './common.mts';

const [path, many = '12'] = process.argv.slice(2), W = 4096, H = 2048;
let recipe: Recipe;
if (existsSync(join(path, 'recipe.json'))) {
  const r = JSON.parse(readFileSync(join(path, 'recipe.json'), 'utf8'));
  recipe = { radiusKm: r.radiusKm, pieces: r.pieces.map((p: any) => ({ ...p, own: new Uint8Array(Buffer.from(p.own, 'base64')), land: Float32Array.from(p.land), sea: Float32Array.from(p.sea) })) };
} else recipe = (await decodeRelief(new Uint8Array(readFileSync(path)), (b) => new Uint8Array(inflateSync(b))))!.land!;
const R = recipe.radiusKm, h = new Float32Array(W * H), which = new Int32Array(W * H), raster = gridRaster(await earthGrid());
layHeights(finder(recipe), lonLatCells(-180, 90, 360 / W, 180 / H, W, H, R), raster, h, { own: () => -3000, which });
const cellKm = (Math.PI * R) / H, lonOf = (k: number) => -180 + (((k % W) + 0.5) * 360) / W, latOf = (k: number) => 90 - ((Math.floor(k / W) + 0.5) * 180) / H;
// How many cells each cell lies from a join (to 12).
const FAR = 12, off = new Uint8Array(W * H).fill(FAR);
let front: number[] = [];
for (let j = 1; j < H - 1; j++) for (let i = 0; i < W; i++) {
  const k = j * W + i, e = j * W + ((i + 1) % W), s = k + W;
  if (which[k] !== which[e]) { off[k] = off[e] = 0; front.push(k, e); }
  if (which[k] !== which[s]) { off[k] = off[s] = 0; front.push(k, s); }
}
for (let d = 1; d < FAR; d++) { const next: number[] = []; for (const k of front) { const j = Math.floor(k / W), i = k - j * W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const jj = j + b; if (jj < 0 || jj >= H) continue; const m = jj * W + ((i + a + W) % W); if (off[m] === FAR) { off[m] = d; next.push(m); } } } front = next; }
const slope = new Float32Array(W * H).fill(-1), sum = new Float64Array(FAR + 1), n = new Float64Array(FAR + 1);
for (let j = 1; j < H - 1; j++) {
  const la = 90 - ((j + 0.5) * 180) / H;
  if (Math.abs(la) > 75) continue;
  const mx = cellKm * Math.cos((la * Math.PI) / 180);
  for (let i = 0; i < W; i++) { const k = j * W + i, e = j * W + ((i + 1) % W), w = j * W + ((i + W - 1) % W); if (!(h[k] > 0 && h[e] > 0 && h[w] > 0 && h[k - W] > 0 && h[k + W] > 0)) continue; slope[k] = Math.hypot((h[e] - h[w]) / (2 * mx), (h[k - W] - h[k + W]) / (2 * cellKm)); const c = Math.cos((la * Math.PI) / 180); sum[off[k]] += c * slope[k]; n[off[k]] += c; }
}
const at = (a: number, b: number) => { let s = 0, m = 0; for (let d = a; d <= b; d++) { s += sum[d]; m += n[d]; } return s / m; };
console.log(`the land's steepness (m/km, 10 km cells): on the joins ${at(0, 1).toFixed(2)}, 20 to 40 km off ${at(2, 4).toFixed(2)}, 60 km and more off ${at(6, FAR).toFixed(2)}`);
// The worst: where the land for some 100 km along a join is steepest beside what it is 30 to 80 km to its sides.
const found: Array<[number, number, number, number]> = [];
for (let j = 40; j < H - 40; j += 3) for (let i = 0; i < W; i += 3) {
  const k = j * W + i;
  if (off[k] > 0 || slope[k] < 0) continue;
  let on = 0, onN = 0, by = 0, byN = 0, wide = Math.min(40, Math.round(8 / Math.cos((latOf(k) * Math.PI) / 180)));
  for (let b = -8; b <= 8; b++) for (let a = -wide; a <= wide; a++) { const m = (j + b) * W + ((i + a + W) % W); if (slope[m] < 0) continue; if (off[m] <= 1) { on += slope[m]; onN++; } else if (off[m] >= 3) { by += slope[m]; byN++; } }
  if (onN < 25 || byN < 60) continue;
  found.push([on / onN - by / byN, k, on / onN, by / byN]);
}
found.sort((a, b) => b[0] - a[0]);
const worst: typeof found = [];
for (const f of found) { if (worst.length >= Number(many)) break; if (worst.every((g) => kmBetween([lonOf(g[1]), latOf(g[1])], [lonOf(f[1]), latOf(f[1])], R) > 700)) worst.push(f); }
for (const [, k, a, b] of worst) console.log(`  ${lonOf(k).toFixed(1)}, ${latOf(k).toFixed(1)}: ${a.toFixed(1)} m/km on the join, ${b.toFixed(1)} beside it`);
console.log(JSON.stringify(worst.map(([, k], i) => [`j${i + 1}`, +lonOf(k).toFixed(2), +latOf(k).toFixed(2), 5])));
