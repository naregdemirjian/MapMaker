// The rain the plate history's erosion reads (the past climate's, worked out coarsely: paleo.ts) over the Earth's
// land at the foundation's cells, each cell one number (the planet's mean 1).   node paleo-rain.ts <out.f32>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { paleoClimate } = await import(`${R0}/src/planet/climate/paleo.ts`);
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
const heights = new Float64Array(n);
for (let c = 0; c < n; c++) heights[c] = all[c] > 0 ? sumH[c] / all[c] : 0;
const def = newDefinition('earthlike', 1);
const climate = { star: def.star, orbit: def.orbit, body: def.body, atmosphere: def.atmosphere, water: def.water, history: { ageGyr: def.history.ageGyr, events: [] }, interior: def.interior };
const p = paleoClimate(mesh, heights, climate, 1, null);
writeFileSync(out, Buffer.from(Float32Array.from(p.rain).buffer));
console.log('written');
