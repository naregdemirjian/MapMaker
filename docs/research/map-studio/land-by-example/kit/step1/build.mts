// Builds a planet's land from real pieces, outside the app (the app's own builder), to try the choice quickly:
//   node build.mts <planet-heights.i16> <out folder> [seed] [outline]
// Writes base.i16 (4096 × 2048, whole metres), which.i32 (each cell's piece) and pieces.json.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { choosePieces, libraryOf } from '../../../../../../src/planet/real-land/choose.ts';
import { finder, gridRaster, layHeights, lonLatCells } from '../../../../../../src/planet/real-land/lay.ts';
import { EARTH_KM } from '../../../../../../src/planet/real-land/pieces.ts';
import { earthGrid, planetGrid, readerOf, saveI16, shape, timed } from './common.mts';

const [path, out, seed = '1', outline = '1'] = process.argv.slice(2), R = Number(process.env.RADIUS ?? 6371);
mkdirSync(out, { recursive: true });
const earth = await earthGrid(), planet = planetGrid(path);
const es = timed('the Earth described', () => shape(earth, EARTH_KM)), ps = timed('the planet described', () => shape(planet, R));
const lib = timed('the library', () => libraryOf(es, gridRaster(earth)));
console.log(lib.places.length, 'real places');
const own = readerOf(planet), raster = gridRaster(earth);
let t = performance.now(), told = 0;
const { recipe, chosen, places } = await choosePieces(ps, own, es, raster, lib, { seed: Number(seed), outline: Number(outline), onProgress: (d, n) => { if (d - told >= 40) { told = d; console.log(`  ${d} of ${n}, ${((performance.now() - t) / 1000).toFixed(0)} s`); } } });
const mean = (f: (c: (typeof chosen)[number]) => number) => (chosen.reduce((s, c) => s + f(c), 0) / chosen.length).toFixed(3);
console.log(`chosen: ${recipe.pieces.length} pieces of ${places} places in ${((performance.now() - t) / 1000).toFixed(1)} s; match ${mean((c) => c.match)}, meet ${mean((c) => c.meet)}, cut ${mean((c) => c.cut)}, tries ${mean((c) => c.tries)}`);
const W = 4096, H = 2048, f = new Float32Array(W * H), which = new Int32Array(W * H);
timed('laid', () => layHeights(finder(recipe), lonLatCells(-180, 90, 360 / W, 180 / H, W, H, R), raster, f, { own, which }));
const base = new Int16Array(W * H);
let land = 0, was = 0, all = 0, nan = 0;
for (let j = 0, k = 0; j < H; j++) { const c = Math.cos(((90 - ((j + 0.5) * 180) / H) * Math.PI) / 180); for (let i = 0; i < W; i++, k++) { const v = f[k]; if (!(v === v)) nan++; base[k] = v > 0 ? Math.max(1, Math.round(v)) : Math.min(-1, Math.round(v)); all += c; if (v > 0) land += c; if (planet.data[k] > 0) was += c; } }
console.log(`land ${((100 * was) / all).toFixed(1)} % before, ${((100 * land) / all).toFixed(1)} % after; empty cells ${nan}`);
saveI16(join(out, 'base.i16'), base);
writeFileSync(join(out, 'which.i32'), new Uint8Array(which.buffer));
writeFileSync(join(out, 'pieces.json'), JSON.stringify(chosen, null, 0));
writeFileSync(join(out, 'recipe.json'), JSON.stringify({ radiusKm: recipe.radiusKm, pieces: recipe.pieces.map((p) => ({ ...p, own: Buffer.from(p.own).toString('base64'), land: [...p.land].map((x) => +x.toFixed(4)), sea: [...p.sea].map((x) => +x.toFixed(4)) })) }));
