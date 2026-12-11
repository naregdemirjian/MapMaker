// Stage 2: a bench relief's ground and its whole pictures (heights with lakes laid, colours, frozen sea), as the app
// makes them (ui/planet-relief.ts groundNow), from the relief the bench kept (relief.i16) and the planet's ground
// source (planet-src.ts).   node picture.ts <ground source.bin> <bench folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R = '/home/user/MapMaker/src';
const { TASKS } = await import(`${R}/planet/worker/tasks.ts`);
const { reliefLevel } = await import(`${R}/planet/detail/relief-map.ts`);
const { waterPatch } = await import(`${R}/planet/detail/water.ts`);
const { corridorPatch } = await import(`${R}/planet/detail/ground.ts`);
const { T } = await import(`${R}/planet/detail/cube.ts`);
const [srcFile, out] = process.argv.slice(2), { src, rain } = deserialize(readFileSync(srcFile)), t0 = performance.now();
const b = readFileSync(`${out}/relief.i16`), data = new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2), N = Math.round(Math.sqrt(data.length / 6));
const relief: any = { radiusKm: src.radiusKm, N, data: Int16Array.from(data), ...(src.noSea ? { noSea: true } : {}) };
relief.base = (TASKS.reliefBase as any)({ radiusKm: relief.radiusKm, N, data: relief.data, noSea: !!relief.noSea });
const L = reliefLevel(relief), k = 2 ** L;
const water = (TASKS.reliefWater as any)({ src, data: relief.data, level: L });
const corridor = src.measured ? (TASKS.riverCorridor as any)({ grid: relief.base, rain, radiusKm: relief.radiusKm }) : null;
const ground = new Uint8Array(3 * 6 * N * N);
for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
  const h = new Int16Array(T * T);
  for (let j = 0; j < T; j++) { const row = (f * N + y * T + j) * N + x * T; h.set(relief.data.subarray(row, row + T), j * T); }
  const r = (TASKS.groundTile as any)({ face: f, x, y, level: L, src, h, rain: null, water: waterPatch(water, f, L, x, y), corridor: corridor ? corridorPatch(corridor, f, L, x, y) : null });
  for (let j = 0; j < T; j++) ground.set(r.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * ((f * N + y * T + j) * N + x * T));
  if (r.surface) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const v = r.surface[j * T + i], at = (f * N + y * T + j) * N + x * T + i; if (v === v && Math.round(v) > relief.data[at]) relief.data[at] = Math.round(v); }
}
const frozen = (TASKS.frozenSea as any)({ meshLevel: src.meshLevel, frozen: src.frozen, height: src.height, noSea: src.noSea, thin: src.world.thin });
const base = (TASKS.groundBase as any)({ radiusKm: relief.radiusKm, N, data: relief.data, ground, noSea: !!relief.noSea, frozenSea: frozen });
const heights = (TASKS.reliefBase as any)({ radiusKm: relief.radiusKm, N, data: relief.data, noSea: !!relief.noSea });
writeFileSync(`${out}/planet-base-colour.rgba`, Buffer.from(base.pixels.buffer, base.pixels.byteOffset, base.pixels.byteLength));
writeFileSync(`${out}/planet-base-heights.i16`, Buffer.from(heights.data.buffer, heights.data.byteOffset, heights.data.byteLength));
console.log(`ground and pictures in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
