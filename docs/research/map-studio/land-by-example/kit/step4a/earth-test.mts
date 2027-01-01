// Step 4A's test of ranges on the real Earth (D4045): mountain regions of the Earth rebuilt by the app's own builder
// from pieces of the Earth none of which comes from within 2,600 km (as step 1's truth test, ../step1/marks.mts), twice:
// as step 1 built (told nothing of the plate lines) and as now (told the Earth's own plate lines, earth-lines.mts). Of
// each region, the true Earth, step 1's way and today's: the mark of form (form.mts) of the ground within 1,200 km of
// its middle, and a picture of the three beside each other, the same place at the same scale.
//   node earth-test.mts <earth-lines.json> <out folder> [regions=andes,zagros,…]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { choosePieces, libraryOf } from '../../../../../../src/planet/real-land/choose.ts';
import { finder, gridRaster, layHeights, lonLatCells } from '../../../../../../src/planet/real-land/lay.ts';
import { EARTH_KM, kmBetween } from '../../../../../../src/planet/real-land/pieces.ts';
import { rangeLinesOf, type PlanetCauses } from '../../../../../../src/planet/real-land/causes.ts';
import { lineKm } from '../../../../../../src/planet/real-land/ranges.ts';
import { earthGrid, readerOf, shape } from '../step1/common.mts';
import { picture, png } from '../step1/view.mts';
import { LINE, unit } from './common.mts';
import { formOf, type Form } from './form.mts';

const [linesPath, out, only] = process.argv.slice(2), t0 = performance.now();
const said = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${s}`);
/** name, the region's middle, what it is. */
const REGIONS: Array<[string, [number, number], string]> = [
  ['andes', [-69, -24], 'a coast range above a trench'], ['zagros', [51, 31], 'a collision\'s folded belt'], ['himalaya', [84, 30], 'a collision with high land behind'],
  ['alps', [12, 44.5], 'mountains by a sea'], ['rockies', [-118, 44], 'mountains and basins'], ['sumatra', [102, -1], 'an island range above a trench'],
  // (Asked for by name only: step 1's regions of islands and fjords, for the coasts.)
  ['philippines', [120, 8], 'islands above trenches'], ['norway', [13, 62], 'fjords'],
];
// (Step 4B, D4053: NEAR=0 FAMOUS=1 rebuilds each region from the whole Earth, itself and its known places included: does each line take its own range back?)
const NEAR = Number(process.env.NEAR ?? 2600), BUILT = 2300, SEEN = 1200, wanted = only ? only.split(',') : REGIONS.slice(0, 6).map((r) => r[0]);
mkdirSync(out, { recursive: true });
const earth = await earthGrid(), raster = gridRaster(earth), read = readerOf(earth), es = shape(earth, EARTH_KM), lib = libraryOf(es, raster);
// The Earth's lines as a planet's are told (tectonics/features.ts); for the mark, those a range belongs on: trenches with land above them and collisions on land.
const all = JSON.parse(readFileSync(linesPath, 'utf8')) as Array<{ kind: number; rate: number; side: number; land: number; pts: Array<[number, number]> }>;
const start = [0], xyz: number[] = [];
for (const l of all) { for (const [lon, lat] of l.pts) xyz.push(...unit(lon, lat)); start.push(xyz.length / 3); }
const causes: PlanetCauses = { lineStart: Int32Array.from(start), lineXyz: Float32Array.from(xyz), lineKind: Uint8Array.from(all.map((l) => l.kind)), lineRate: Float32Array.from(all.map((l) => l.rate)), lineSide: Int8Array.from(all.map((l) => l.side)) };
const makers = all.filter((l) => (l.kind === LINE.trench && l.land >= 0.33) || (l.kind === LINE.collision && l.land >= 0.5)).map((l) => l.pts);
const found = rangeLinesOf(causes, es);
said(`the Earth described: ${lib.places.length} real places; of its plate lines the builder takes ${found.length} for ranges (${Math.round(found.reduce((s, l) => s + lineKm(l.line), 0))} km)`);

const W = 2048, H = 1024, truth = new Float32Array(W * H), cellsAll = lonLatCells(-180, 90, 360 / W, 180 / H, W, H, EARTH_KM), p = [0, 0, 0];
for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { cellsAll.dir(i, j, p); truth[k] = read(p); }
const f0 = (v: number) => v.toFixed(0), f2 = (v: number | null) => (v === null ? ' –' : v.toFixed(2));
const told = (f: Form) => `${(100 * f.share).toFixed(1)} % of land, in long pieces ${f0(100 * f.long)} %, along the lines ${f2(f.along)}, lines with a range ${f.lined === null ? '–' : f0(100 * f.lined)} %`;
const table: string[] = ['| region | | above 1,000 m: % of land | in long pieces % | along the lines | lines with a range % | above 2,000 m: % of land | in long pieces % | along | lines with a range % |', '|---|---|---|---|---|---|---|---|---|---|'];
const sums: Record<string, number[]> = {};
for (const [name, mid, kind] of REGIONS.filter((r) => wanted.includes(r[0]))) {
  const inside = (lon: number, lat: number) => kmBetween([lon, lat], mid, EARTH_KM) < SEEN, skip = (lon: number, lat: number) => !inside(lon, lat);
  const lands: Record<string, Float32Array> = { 'the Earth': truth };
  // (Of the lines, the parts within the region.)
  const here: Array<Array<[number, number]>> = [];
  for (const l of makers) { let part: Array<[number, number]> = []; for (const q of l) { if (inside(q[0], q[1])) part.push(q); else { if (part.length > 1) here.push(part); part = []; } } if (part.length > 1) here.push(part); }
  for (const [what, withLines] of [['step 1', false], ['now', true]] as const) {
    const t = performance.now(), names: string[] = [];
    const { recipe, chosen } = await choosePieces(es, read, es, raster, lib, { seed: 1, without: (lon, lat) => kmBetween([lon, lat], mid, EARTH_KM) < NEAR, only: (lon, lat) => kmBetween([lon, lat], mid, EARTH_KM) < BUILT, ...(process.env.FAMOUS ? { famous: true } : {}), ...(process.env.TELL ? { tell: (t: string) => { if (withLines && /^line/.test(t)) console.log(`         ${t.slice(0, 230)}`); } } : {}), ...(withLines ? { causes } : {}) });
    for (const c of chosen) if (c.range && kmBetween(c.at, mid, EARTH_KM) < SEEN + 300 && !names.includes(c.range)) names.push(c.range);
    const h = truth.slice(), part = new Float32Array(W * H);
    layHeights(finder(recipe), cellsAll, raster, part, { own: read });
    for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) if (inside(-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H)) h[k] = part[k];
    lands[what] = h;
    said(`${name}, ${what}: ${recipe.pieces.length} pieces in ${((performance.now() - t) / 1000).toFixed(0)} s${names.length ? `; along its lines: ${names.join(', ')}` : ''}`);
  }
  // The mark of each, and the picture: 2,400 km a side each, the three beside each other.
  const N = 600, px = new Uint8Array((3 * N + 12) * N * 3).fill(255), km = (2 * SEEN) / N, c: number[] = [0, 0, 0];
  let x = 0;
  for (const [what, h] of Object.entries(lands)) {
    const a = formOf(h, W, H, 1000, here, { skip, maxLat: 80 }), b = formOf(h, W, H, 2000, here, { skip, maxLat: 80 });
    console.log(`       ${what.padEnd(9)} above 1,000 m: ${told(a)}\n                 above 2,000 m: ${told(b)}`);
    table.push(`| ${what === 'the Earth' ? `${name} (${kind})` : ''} | ${what} | ${(100 * a.share).toFixed(1)} | ${f0(100 * a.long)} | ${f2(a.along)} | ${a.lined === null ? '–' : f0(100 * a.lined)} | ${(100 * b.share).toFixed(1)} | ${f0(100 * b.long)} | ${f2(b.along)} | ${b.lined === null ? '–' : f0(100 * b.lined)} |`);
    (sums[what] ??= [0, 0, 0, 0, 0, 0, 0]).forEach((_, i, s) => { s[i] += [a.long, a.along ?? 0, a.lined ?? 0, b.long, b.along ?? 0, b.lined ?? 0, 1][i]; });
    // (A square about the region's middle on its own flat plane: east to the right, north up.)
    const z = new Float32Array(N * N), la0 = (mid[1] * Math.PI) / 180, lo0 = (mid[0] * Math.PI) / 180, e = [-Math.sin(lo0), Math.cos(lo0), 0], n = [-Math.sin(la0) * Math.cos(lo0), -Math.sin(la0) * Math.sin(lo0), Math.cos(la0)], m = unit(mid[0], mid[1]);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      const u = ((i + 0.5 - N / 2) * km) / EARTH_KM, v = ((N / 2 - j - 0.5) * km) / EARTH_KM, r = Math.hypot(u, v), s = r > 0 ? Math.sin(r) / r : 1, co = Math.cos(r);
      c[0] = co * m[0] + s * (u * e[0] + v * n[0]); c[1] = co * m[1] + s * (u * e[1] + v * n[1]); c[2] = co * m[2] + s * (u * e[2] + v * n[2]);
      const lon = (Math.atan2(c[1], c[0]) * 180) / Math.PI, lat = (Math.asin(c[2]) * 180) / Math.PI, fi = ((lon + 180) / 360) * W - 0.5, fj = Math.max(0, Math.min(H - 1.001, ((90 - lat) / 180) * H - 0.5)), i0 = Math.floor(fi), j0 = Math.floor(fj), tx = fi - i0, ty = fj - j0, a0 = ((i0 % W) + W) % W, a1 = (a0 + 1) % W;
      z[k] = (h[j0 * W + a0] * (1 - tx) + h[j0 * W + a1] * tx) * (1 - ty) + (h[(j0 + 1) * W + a0] * (1 - tx) + h[(j0 + 1) * W + a1] * tx) * ty;
    }
    const one = picture(z, N, N, () => km * 1000, km * 1000, 0);
    for (let j = 0; j < N; j++) px.set(one.subarray(3 * j * N, 3 * (j + 1) * N), 3 * (j * (3 * N + 12) + x));
    x += N + 6;
  }
  png(join(out, `${name}.png`), px, 3 * N + 12, N);
}
for (const [what, s] of Object.entries(sums)) console.log(`the mean of ${s[6]} regions, ${what}: above 1,000 m in long pieces ${f0((100 * s[0]) / s[6])} %, along ${f2(s[1] / s[6])}, lines with a range ${f0((100 * s[2]) / s[6])} %; above 2,000 m ${f0((100 * s[3]) / s[6])} %, ${f2(s[4] / s[6])}, ${f0((100 * s[5]) / s[6])} %`);
writeFileSync(join(out, 'earth-test.md'), table.join('\n') + '\n');
said('done');
