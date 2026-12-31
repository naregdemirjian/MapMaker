// Step 1's tools (D4040): a map made by hand (byhand.json: outlines drawn on an all-sea quick planet, its cells 20 km) built
// from the real Earth by the app's own builder, its outline followed closely. The app has the choice for simulated planets
// only as yet, so what is built is put in the place of a kept simulated planet's built land, to be seen in the app's own
// terrain view (app.e2e.ts, KEEP=<that project's folder>). The map as it was drawn is photographed in the app as it is.
//   node byhand.mts <a copy of a kept project's folder with a planet's built land on> [outline]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { decodeRelief, encodeRelief } from '../../../../../../src/planet/detail/relief-map.ts';
import { cellA, cellB, faceDir, type V3 } from '../../../../../../src/planet/detail/cube.ts';
import { buildLand, knowEarth } from '../../../../../../src/planet/real-land/maker.ts';
import { generatePlanet, planetParamsOf } from '../../../../../../src/terrain/planet.ts';
import { applyStamps, cleanStamps } from '../../../../../../src/terrain/sculpt.ts';
import { earthGrid, readerOf } from './common.mts';

const [folder, closer] = process.argv.slice(2), map = JSON.parse(readFileSync(new URL('byhand.json', import.meta.url), 'utf8')), reliefs = join(folder, 'Planet.mapmaker/reliefs');
const t0 = performance.now(), said = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${s}`);
const inflate = (b: Uint8Array) => new Uint8Array(inflateSync(b)), deflate = (b: Uint8Array) => new Uint8Array(deflateSync(b, { level: 6 }));
let into = '', radiusKm = 6371;
for (const f of readdirSync(reliefs)) if (f.endsWith('.mmr')) { const m = await decodeRelief(new Uint8Array(readFileSync(join(reliefs, f))), inflate); if (m?.land) { into = f; radiusKm = m.radiusKm; } }
if (!into) throw new Error('That project has no planet with land built from the real Earth');
const drawn = applyStamps(generatePlanet(planetParamsOf(map.planet)!), cleanStamps(map.strokes.map((s: object, i: number) => ({ ...s, id: `by-hand-${i}` }))), radiusKm).grid, read = readerOf(drawn);
const N = 2048, data = new Int16Array(6 * N * N), p: V3 = [0, 0, 0];
for (let f = 0, k = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { faceDir(f, cellA(i, N), cellB(j, N), p); data[k] = Math.round(read(p)); }
said(`the map drawn: ${drawn.width} × ${drawn.height}`);
const earth = knowEarth(await earthGrid());
said('the Earth described');
const b = await buildLand({ radiusKm, N, data, base: drawn }, earth, { seed: 1, outline: Number(closer ?? map.outline) });
said(`built of ${b.recipe.pieces.length} pieces: ${JSON.stringify(b.seconds)}`);
writeFileSync(join(reliefs, into), await encodeRelief({ radiusKm, N: b.N, data: b.data, base: b.base, land: b.recipe }, async (x) => deflate(x)));
writeFileSync(join(folder, 'byhand-places.json'), JSON.stringify(b.chosen));
const g = b.base.data, W = 4096, H = 2048;
let same = 0, all = 0;
for (let j = 0, k = 0; j < H; j++) { const la = 90 - ((j + 0.5) * 180) / H, c = Math.cos((la * Math.PI) / 180); for (let i = 0; i < W; i++, k++) { const lo = (-180 + ((i + 0.5) * 360) / W) * (Math.PI / 180); all += c; if (g[k] > 0 === read([c * Math.cos(lo), c * Math.sin(lo), Math.sin((la * Math.PI) / 180)]) > 0) same += c; } }
said(`land and sea as drawn on ${((100 * same) / all).toFixed(1)} % of the planet; kept as ${into}`);
