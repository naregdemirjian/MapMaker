// Phase 4 of the foundation plan: the real Earth's ground source for the water (water-lines.ts), made as earth-src.ts
// makes its relief's source: the engine's own climate over the Earth's land at the foundation's cells.
//   node earth-ground.ts <out-ground.bin>
// (From earth-src.ts:) Stage 2, proof 1 (D294): the real Earth as a planet's foundation would hold it, for the relief engine: its heights
// as the means of the foundation's cells (about 240 km), its rock (GLiM, 0.5 degrees), its crust, the water running
// off it and its ice by the engine's own climate over it, and its real plate boundaries (Bird 2003, PB2002). No
// volcanoes (no list of them here). Kept on disk once made.
//
//   node --disable-warning=ExperimentalWarning earth-src.ts <out.bin> <pb2002 steps.json> <cache with glim-0point5deg.zip>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, inflateRawSync } from 'node:zlib';
import { serialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { LINE } = await import(`${R0}/src/planet/tectonics/features.ts`);
const { ROCK } = await import(`${R0}/src/planet/tectonics/rocks.ts`);
const { dirOf } = await import(`${R0}/src/planet/detail/cube.ts`);
const [out] = process.argv.slice(2);
const MESH = 5, W = 4096, H = 2048;
const grid = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
const mesh = meshAt(MESH), n = mesh.n, all = new Float64Array(n), sumH = new Float64Array(n);
let cell = 0, rowStart = 0;
for (let j = 0; j < H; j++) {
  const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
  cell = rowStart;
  for (let i = 0; i < W; i++) {
    const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI;
    cell = walkNearest(mesh, cl * Math.cos(lon), cl * Math.sin(lon), sl, cell);
    if (i === 0) rowStart = cell;
    all[cell] += cl; sumH[cell] += grid.data[j * W + i] * grid.step * cl;
  }
}
const heights = new Int16Array(n), kinds = new Uint8Array(n), continental = new Uint8Array(n);
for (let c = 0; c < n; c++) {
  const h = all[c] > 0 ? sumH[c] / all[c] : 0;
  heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h)));
  kinds[c] = h > -2000 ? 2 : 1; continental[c] = h > -2000 ? 1 : 0;
}
// The engine's climate and water over the Earth's land, as the harness for the ground does it (scripts/measure-ground.ts).
const def = newDefinition('earthlike', 1);
const params = { level: MESH, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the Earth', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
const { groundSourceOf } = await import(`${R0}/src/planet/detail/source.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const ground = await groundSourceOf(pipe, def, params, { rocks: false });
const ro = await pipe.product('raster', def, { ...params, width: 512, height: 256, layer: 'runoff', liquid: true });
const rain = { width: 512, height: 256, data: ro.data.raster as Float32Array, radiusKm: def.body.radiusKm, yearSeconds: derive(def).yearDays * 86_400, key: ro.key };
writeFileSync(out, serialize({ src: ground, rain }));
console.log('the ground source of the Earth written');
