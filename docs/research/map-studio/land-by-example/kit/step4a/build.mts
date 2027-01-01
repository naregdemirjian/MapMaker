// Builds a kept planet's land from real pieces outside the app (the app's own builder), with the planet's own plate
// lines read from its kept project, to try the ranges quickly (D4045):
//   node build.mts <a kept project's folder> <planet-heights.i16> <out folder> [seed] [outline]
// PLAIN=1: without the planet's lines (step 1's way). NOSMALL=1, NOISLANDS=1, NOHIGH=1: without the small pieces, the whole
// islands, the whole high lands. ONLY=lon,lat,km: only the places within so many km east, west, north and south of a place. Writes base.i16 (4096 × 2048, whole metres), which.i32 (each
// cell's piece), pieces.json, recipe.json, range-lines.json (the planet's lines a range belongs on) and world.png (the
// built land with those lines: a coast's pink, a collision's red, an old join's yellow; PLAIN: the same lines, to compare).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { choosePieces, libraryOf } from '../../../../../../src/planet/real-land/choose.ts';
import { causesOf, rangeLinesOf, type PlanetCauses } from '../../../../../../src/planet/real-land/causes.ts';
import { RANGE } from '../../../../../../src/planet/real-land/ranges.ts';
import { finder, gridRaster, layHeights, lonLatCells } from '../../../../../../src/planet/real-land/lay.ts';
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { earthGrid, planetGrid, readerOf, saveI16, shape, timed } from '../step1/common.mts';
import { planetOf, lonLat, worldPicture, drawLine, png } from './common.mts';

const [keep, path, out, seed = '1', outline = '1'] = process.argv.slice(2), R = Number(process.env.RADIUS ?? 6371);
mkdirSync(out, { recursive: true });
/** What the builder is told of a kept planet: its lines of today, and its crust's cells (as the app tells it). */
export async function keptCauses(keep: string): Promise<PlanetCauses> {
  const { mesh, features, history } = await planetOf(keep);
  return causesOf(features, history as unknown as Parameters<typeof causesOf>[1], mesh.xyz);
}
const earth = await earthGrid(), planet = planetGrid(path), causes = await keptCauses(keep);
const es = timed('the Earth described', () => shape(earth, EARTH_KM)), ps = timed('the planet described', () => shape(planet, R));
const lib = timed('the library', () => libraryOf(es, gridRaster(earth)));
const own = readerOf(planet), raster = gridRaster(earth), lines = rangeLinesOf(causes, ps);
const NAME: Record<number, string> = { [RANGE.coast]: 'coast', [RANGE.collision]: 'collision', [RANGE.old]: 'old', [RANGE.arc]: 'island arc' };
for (const k of [RANGE.coast, RANGE.collision, RANGE.old, RANGE.arc]) { const some = lines.filter((l) => l.kind === k); console.log(`  ${NAME[k]}: ${some.length} lines, ${Math.round(some.reduce((s, l) => s + (l.line.n - 1) * l.line.stepKm, 0)).toLocaleString('en')} km`); }
let t = performance.now(), told = 0;
const { recipe, chosen, places, bare } = await choosePieces(ps, own, es, raster, lib, { seed: Number(seed), outline: Number(outline), ...(process.env.PLAIN ? {} : { causes }), ...(process.env.NOSMALL ? { noSmall: true } : {}), ...(process.env.NOBACKS ? { noBacks: true } : {}), ...(process.env.NOSEA ? { noSea: true } : {}), ...(process.env.NOISLANDS ? { noIslands: true } : {}), ...(process.env.NOHIGH ? { noHighlands: true } : {}), ...(process.env.ONLY ? { only: ((a: number[]) => (lon: number, lat: number) => { let d = lon - a[0]; if (d > 180) d -= 360; if (d < -180) d += 360; return Math.abs(d) * Math.cos((lat * Math.PI) / 180) * 111 < a[2] && Math.abs(lat - a[1]) * 111 < a[2]; })(process.env.ONLY.split(',').map(Number)) } : {}), ...(process.env.TELL ? { tell: (s: string) => console.log('    ' + s) } : {}), onProgress: (d, n) => { if (d - told >= 40) { told = d; console.log(`  ${d} of ${n}, ${((performance.now() - t) / 1000).toFixed(0)} s`); } } });
const seconds = (performance.now() - t) / 1000, ranged = chosen.filter((c) => c.range), mean = (f: (c: (typeof chosen)[number]) => number) => (chosen.reduce((s, c) => s + f(c), 0) / chosen.length).toFixed(3);
console.log(`chosen: ${recipe.pieces.length} pieces of ${places} places in ${seconds.toFixed(1)} s (${bare} bare); ${ranged.length} of them along lines; match ${mean((c) => c.match)}, meet ${mean((c) => c.meet)}, cut ${mean((c) => c.cut)}, tries ${mean((c) => c.tries)}`);
const by = new Map<string, number>();
for (const c of ranged) by.set(c.range!, (by.get(c.range!) ?? 0) + 1);
console.log('  ' + [...by].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
const W = 4096, H = 2048, f = new Float32Array(W * H), which = new Int32Array(W * H);
timed('laid', () => layHeights(finder(recipe), lonLatCells(-180, 90, 360 / W, 180 / H, W, H, R), raster, f, { own, which }));
const base = new Int16Array(W * H);
let land = 0, was = 0, all = 0;
for (let j = 0, k = 0; j < H; j++) { const c = Math.cos(((90 - ((j + 0.5) * 180) / H) * Math.PI) / 180); for (let i = 0; i < W; i++, k++) { const v = f[k]; base[k] = v > 0 ? Math.max(1, Math.round(v)) : Math.min(-1, Math.round(v)); all += c; if (v > 0) land += c; if (planet.data[k] > 0) was += c; } }
console.log(`land ${((100 * was) / all).toFixed(1)} % before, ${((100 * land) / all).toFixed(1)} % after`);
saveI16(join(out, 'base.i16'), base);
writeFileSync(join(out, 'which.i32'), new Uint8Array(which.buffer));
writeFileSync(join(out, 'pieces.json'), JSON.stringify(chosen, null, 0));
writeFileSync(join(out, 'recipe.json'), JSON.stringify({ radiusKm: recipe.radiusKm, pieces: recipe.pieces.map((p) => ({ ...p, own: Buffer.from(p.own).toString('base64'), land: [...p.land].map((x) => +x.toFixed(4)), sea: [...p.sea].map((x) => +x.toFixed(4)) })) }));
const pts = (l: (typeof lines)[number]) => Array.from({ length: l.line.n }, (_, i) => [l.line.xyz[3 * i], l.line.xyz[3 * i + 1], l.line.xyz[3 * i + 2]] as [number, number, number]);
writeFileSync(join(out, 'range-lines.json'), JSON.stringify(lines.map((l) => ({ kind: l.kind, side: l.side, rate: +l.rate.toFixed(1), pts: pts(l).map((p) => lonLat(p[0], p[1], p[2]).map((v) => +v.toFixed(2))) }))));
const pic = worldPicture(base, W, H, 2048), COL: Record<number, [number, number, number]> = { [RANGE.coast]: [255, 60, 220], [RANGE.collision]: [255, 40, 40], [RANGE.old]: [255, 214, 64], [RANGE.arc]: [90, 255, 160] };
png(join(out, 'world-plain.png'), pic.px, pic.w, pic.h);
for (const l of lines) drawLine(pic.px, pic.w, pic.h, pts(l), COL[l.kind], 1, l.side);
png(join(out, 'world.png'), pic.px, pic.w, pic.h);
