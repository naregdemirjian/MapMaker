// Trial: the engine's rain over the Earth's land when some of its temperatures are given (measured) instead of
// worked out: files of each cell's twelve months (NaN: keep the engine's own), written as rain-trial.ts writes.
//   [MM_ROOT=<sources>] [SET=...] [GIVEN=<months.f32>[,<months.f32>]] node rain-given.ts <out.f32>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { seasonalClimate } = await import(`${R0}/src/planet/climate/ebm.ts`);
const hc = await import(`${R0}/src/planet/climate/hydroclimate.ts`);
const set = JSON.parse(process.env.SET ?? '{}'); for (const k of Object.keys(set)) Object.assign(hc[k], set[k]);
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
const heights = new Int16Array(n);
for (let c = 0; c < n; c++) heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(all[c] > 0 ? sumH[c] / all[c] : 0)));
const def = newDefinition('earthlike', 1), x = derive(def);
const cl = seasonalClimate(mesh, def, x, heights);
const monthly = Float32Array.from(cl.monthly as ArrayLike<number>);
let changed = 0;
for (const f of (process.env.GIVEN ?? '').split(',').filter(Boolean)) {
  const b = readFileSync(f), g = new Float32Array(b.buffer, b.byteOffset, n * 12);
  for (let c = 0; c < n; c++) for (let m = 0; m < 12; m++) { const v = g[c * 12 + m]; if (!Number.isNaN(v)) { monthly[m * n + c] = v + (process.env.KEEP_DRYWARM ? 0 : 0); changed++; } }
}
const r = hc.hydroclimate(mesh, def, x, heights, monthly, 4, cl.dryWarm);
const o = new Float32Array(n * 12);
for (let c = 0; c < n; c++) for (let m = 0; m < 12; m++) o[c * 12 + m] = Math.max(0, r.precipMonthly[m * n + c]);
writeFileSync(out, Buffer.from(o.buffer));
console.log(`rain written; ${changed / 12} cells' temperatures given; the planet's mean ${r.meanPrecip.toFixed(0)} mm`);
