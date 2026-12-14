// Trial bench for the engine's rain: the engine's climate over the Earth's land at the foundation's cells (as
// earth-ground.ts makes it), with the rain model's settings changed from the command line, written as each cell's
// twelve months of rain (mm).   [MM_ROOT=<sources>] [SET='{"HYDRO":{"recycle":0.4}}'] node rain-trial.ts <out.f32>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const hc = await import(`${R0}/src/planet/climate/hydroclimate.ts`);
const set = JSON.parse(process.env.SET ?? '{}');
for (const k of Object.keys(set)) Object.assign(hc[k], set[k]);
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
const heights = new Int16Array(n), kinds = new Uint8Array(n);
for (let c = 0; c < n; c++) { const h = all[c] > 0 ? sumH[c] / all[c] : 0; heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h))); kinds[c] = h > -2000 ? 2 : 1; }
const def = newDefinition('earthlike', 1);
const params = { level: MESH, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the Earth', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
const t0 = performance.now();
const cl = await pipe.product('climate', def, params);
const P = cl.data.precipMonthly as Float32Array, o = new Float32Array(n * 12);
for (let c = 0; c < n; c++) for (let m = 0; m < 12; m++) o[c * 12 + m] = Math.max(0, P[m * n + c]);
writeFileSync(out, Buffer.from(o.buffer));
console.log(`rain written (${((performance.now() - t0) / 1000).toFixed(1)} s); the planet's mean ${(cl.data.meanPrecip as number).toFixed(0)} mm`);
process.exit(0);
