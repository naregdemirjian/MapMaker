// Step 4C's quick test of coasts on the real Earth (D4060 on): step 1's eight regions (../step1/marks.mts) rebuilt by the
// app's own builder from pieces none of which comes from within 2,600 km, and the far marks alone (no tiles, some ten
// seconds a region): coast and islands on the 2,400 km square at 10 km cells, beside the truth; the coast also as it
// reads at some 80 km (the outline's own share of it), the islands by their size; and a picture, the truth beside the built.
//   node coasts.mts <earth-lines.json> <out folder> [regions=alps,norway] [TELL=1]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { choosePieces, libraryOf } from '../../../../../../src/planet/real-land/choose.ts';
import type { PlanetCauses } from '../../../../../../src/planet/real-land/causes.ts';
import { finder, gridRaster, layHeights } from '../../../../../../src/planet/real-land/lay.ts';
import { EARTH_KM, kmBetween } from '../../../../../../src/planet/real-land/pieces.ts';
import { earthGrid, readerOf, shape, squareAt } from '../step1/common.mts';
import { coastKm, landShare, pools } from '../step1/measure.mts';
import { picture, png } from '../step1/view.mts';

const [linesPath, out, only] = process.argv.slice(2), t0 = performance.now();
const said = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${s}`);
export const REGIONS: Array<[string, [number, number]]> = [['alps', [12, 44.5]], ['norway', [13, 62]], ['zagros', [52, 32]], ['philippines', [120, 8]], ['westafrica', [2, 10]], ['rockies', [-118, 44]], ['amazon', [-57, -3]], ['andes', [-69, -31]]];
const wanted = only ? only.replace('regions=', '').split(',') : REGIONS.map((r) => r[0]);
mkdirSync(out, { recursive: true });
const earth = await earthGrid(), raster = gridRaster(earth), read = readerOf(earth), es = shape(earth, EARTH_KM), lib = libraryOf(es, raster);
const all = JSON.parse(readFileSync(linesPath, 'utf8')) as Array<{ kind: number; rate: number; side: number; pts: Array<[number, number]> }>, start = [0], xyz: number[] = [];
for (const l of all) { for (const [lon, lat] of l.pts) { const lo = (lon * Math.PI) / 180, la = (lat * Math.PI) / 180; xyz.push(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)); } start.push(xyz.length / 3); }
const causes: PlanetCauses = { lineStart: Int32Array.from(start), lineXyz: Float32Array.from(xyz), lineKind: Uint8Array.from(all.map((l) => l.kind)), lineRate: Float32Array.from(all.map((l) => l.rate)), lineSide: Int8Array.from(all.map((l) => l.side)) };
said(`the Earth described: ${lib.places.length} real places`);

/** Lands by their size (cells joined across their sides): how many of 1 cell, 2 to 5, 6 to 50, 51 to 400 (all under 40,000 km² at 10 km). */
function islandsBySize(h: Float32Array, n: number): number[] {
  const of = new Uint8Array(n * n), stack = new Int32Array(n * n), counts = [0, 0, 0, 0];
  for (let s = 0; s < n * n; s++) {
    if (of[s] || !(h[s] > 0)) continue;
    let top = 0, size = 0;
    stack[top++] = s; of[s] = 1;
    while (top) { const k = stack[--top], x = k % n, y = (k - x) / n; size++; for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { const m = v * n + u; if (u >= 0 && v >= 0 && u < n && v < n && !of[m] && h[m] > 0) { of[m] = 1; stack[top++] = m; } } }
    if (size < 400) counts[size === 1 ? 0 : size <= 5 ? 1 : size <= 50 ? 2 : 3]++;
  }
  return counts;
}
/** The coast as it reads at some 80 km: the land's share within a bell of 40 km, cut at a half (km of cell sides). */
function broadCoast(h: Float32Array, n: number): number {
  const s = 4, r = 12, w = Float32Array.from({ length: 2 * r + 1 }, (_, q) => Math.exp(-((q - r) ** 2) / (2 * s * s))), a = new Float32Array(n * n), b = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0, ws = 0; for (let q = -r; q <= r; q++) { const u = i + q; if (u < 0 || u >= n) continue; v += w[q + r] * (h[j * n + u] > 0 ? 1 : 0); ws += w[q + r]; } a[j * n + i] = v / ws; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0, ws = 0; for (let q = -r; q <= r; q++) { const u = j + q; if (u < 0 || u >= n) continue; v += w[q + r] * a[u * n + i]; ws += w[q + r]; } b[j * n + i] = v / ws - 0.5; }
  return coastKm(b, n, 10);
}
const sum = { truth: [0, 0, 0], built: [0, 0, 0] }, rows: string[] = [], table: Record<string, unknown> = {};
for (const [name, mid] of REGIONS.filter((r) => wanted.includes(r[0]))) {
  const t = performance.now(), { recipe, chosen } = await choosePieces(es, read, es, raster, lib, { seed: 1, without: (lon, lat) => kmBetween([lon, lat], mid, EARTH_KM) < 2600, only: (lon, lat) => kmBetween([lon, lat], mid, EARTH_KM) < 2300, causes, ...(process.env.TELL ? { tell: (s: string) => console.log(`         ${s.slice(0, 200)}`) } : {}) });
  const seconds = (performance.now() - t) / 1000, F = squareAt(mid[0], mid[1], 1200, 10, EARTH_KM), n = 240, p = [0, 0, 0];
  const truth = new Float32Array(n * n), built = new Float32Array(n * n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { F.dir(i, j, p as any); truth[k] = read(p); }
  layHeights(finder(recipe), F, raster, built, { own: read });
  const of = (h: Float32Array) => ({ coast: coastKm(h, n, 10), broad: broadCoast(h, n), islands: islandsBySize(h, n), land: 100 * landShare(h), pools: pools(h, n, 10)[1] });
  const a = of(truth), b = of(built), isl = (v: number[]) => v.reduce((x, y) => x + y, 0);
  sum.truth[0] += a.coast; sum.truth[1] += isl(a.islands); sum.truth[2] += a.broad; sum.built[0] += b.coast; sum.built[1] += isl(b.islands); sum.built[2] += b.broad;
  table[name] = { truth: a, built: b, pieces: recipe.pieces.length, small: chosen.filter((c: any) => c.small).length, seconds };
  said(`${name}: ${recipe.pieces.length} pieces in ${seconds.toFixed(0)} s; coast ${a.coast} → ${b.coast} km (at 80 km: ${a.broad} → ${b.broad}); islands ${isl(a.islands)} → ${isl(b.islands)} (by size ${a.islands.join(' ')} → ${b.islands.join(' ')}); land ${a.land.toFixed(0)} → ${b.land.toFixed(0)} %; pools ${a.pools.toFixed(3)} → ${b.pools.toFixed(3)} %`);
  rows.push(`| ${name} | ${a.coast} | ${b.coast} | ${a.broad} | ${b.broad} | ${isl(a.islands)} (${a.islands.join(', ')}) | ${isl(b.islands)} (${b.islands.join(', ')}) | ${a.pools.toFixed(3)} | ${b.pools.toFixed(3)} | ${recipe.pieces.length} | ${seconds.toFixed(0)} |`);
  // The picture: the truth and the built, 2,400 km a side each (4 km a dot).
  const N = 600, km = 4, P = squareAt(mid[0], mid[1], 1200, km, EARTH_KM), zt = new Float32Array(N * N), zb = new Float32Array(N * N), px = new Uint8Array((2 * N + 6) * N * 3).fill(255);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { P.dir(i, j, p as any); zt[k] = read(p); }
  layHeights(finder(recipe), P, raster, zb, { own: read });
  [zt, zb].forEach((z, q) => { const one = picture(z, N, N, () => km * 1000, km * 1000, 0); for (let j = 0; j < N; j++) px.set(one.subarray(3 * j * N, 3 * (j + 1) * N), 3 * (j * (2 * N + 6) + q * (N + 6))); });
  png(join(out, `${name}.png`), px, 2 * N + 6, N);
  // (AT=lon,lat,half km: the same closer in, and which piece each place is of.)
  if (process.env.AT) {
    const [lon, lat, half] = process.env.AT.split(',').map(Number), km2 = (2 * half) / N, Z = squareAt(lon, lat, half, km2, EARTH_KM), which = new Int32Array(N * N), wx = new Uint8Array((3 * N + 12) * N * 3).fill(255);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { Z.dir(i, j, p as any); zt[k] = read(p); }
    layHeights(finder(recipe), Z, raster, zb, { own: read, which });
    [zt, zb].forEach((z, q) => { const one = picture(z, N, N, () => km2 * 1000, km2 * 1000, 0); for (let j = 0; j < N; j++) wx.set(one.subarray(3 * j * N, 3 * (j + 1) * N), 3 * (j * (3 * N + 12) + q * (N + 6))); });
    // (Each piece a colour of its own, darker in the sea; the planet's own ground grey.)
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { const w = which[k], o = 3 * (j * (3 * N + 12) + 2 * (N + 6) + i), f = zb[k] > 0 ? 1 : 0.55, edge = (i && which[k - 1] !== w) || (j && which[k - N] !== w); wx[o] = edge ? 0 : f * (w < 0 ? 128 : 60 + ((w * 97) % 180)); wx[o + 1] = edge ? 0 : f * (w < 0 ? 128 : 60 + ((w * 57) % 180)); wx[o + 2] = edge ? 0 : f * (w < 0 ? 128 : 60 + ((w * 151) % 180)); }
    png(join(out, `${name}-close.png`), wx, 3 * N + 12, N);
  }
}
const pc = (i: number) => ((100 * sum.built[i]) / Math.max(1, sum.truth[i])).toFixed(1);
said(`all: coast ${sum.built[0]} of ${sum.truth[0]} km = ${pc(0)} %; islands ${sum.built[1]} of ${sum.truth[1]} = ${pc(1)} %; the coast at 80 km ${sum.built[2]} of ${sum.truth[2]} = ${pc(2)} %`);
writeFileSync(join(out, 'coasts.md'), ['| region | coast km, the Earth | built | at 80 km, the Earth | built | islands (1, 2–5, 6–50, 51–400 cells), the Earth | built | pools %, the Earth | built | pieces | s |', '|---|---|---|---|---|---|---|---|---|---|---|', ...rows, '', `All: coast ${pc(0)} %, islands ${pc(1)} %, the coast at 80 km ${pc(2)} %`].join('\n') + '\n');
writeFileSync(join(out, 'coasts.json'), JSON.stringify(table, null, 1));
