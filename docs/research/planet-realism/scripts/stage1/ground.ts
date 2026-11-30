// Scratch (stage 1b): the app's test planet's ground made outside the app from its kept relief, as planet-relief.ts
// groundNow makes it; its whole picture written as the look script writes the app's.
import { writeFileSync } from 'node:fs';
import { appSource, appRelief } from './app-src.ts';
const R = '/home/user/MapMaker/src';
const { TASKS } = await import(`${R}/planet/worker/tasks.ts`);
const { reliefLevel } = await import(`${R}/planet/detail/relief-map.ts`);
const { waterPatch } = await import(`${R}/planet/detail/water.ts`);
const { T } = await import(`${R}/planet/detail/cube.ts`);
const out = process.argv[2];
const t0 = performance.now(), { src, cover, rain } = await appSource(), relief = await appRelief();
const { corridorPatch } = await import(`${R}/planet/detail/ground.ts`);
const L = reliefLevel(relief), N = relief.N, k = 2 ** L;
const water = (TASKS.reliefWater as any)({ src, data: relief.data, level: L });
console.log(`water ${((performance.now() - t0) / 1000).toFixed(0)} s`);
const tc = performance.now(), corridor = process.env.NO_RIVERS ? null : (TASKS.riverCorridor as any)({ grid: relief.base, rain, radiusKm: relief.radiusKm });
if (corridor) { let n = 0; for (const v of corridor.data) if (v) n++; console.log(`rivers' belts ${((performance.now() - tc) / 1000).toFixed(1)} s, ${n} pixels`); writeFileSync(`${out}/corridor.u8`, Buffer.from(corridor.data.buffer, corridor.data.byteOffset, corridor.data.byteLength)); }
const ground = new Uint8Array(3 * 6 * N * N), extra: Record<string, Uint8Array> = {};
let raised = 0;
for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
  const h = new Int16Array(T * T);
  for (let j = 0; j < T; j++) { const row = (f * N + y * T + j) * N + x * T; h.set(relief.data.subarray(row, row + T), j * T); }
  const r = (TASKS.groundTile as any)({ face: f, x, y, level: L, src, h, rain: null, water: waterPatch(water, f, L, x, y), corridor: corridor ? corridorPatch(corridor, f, L, x, y) : null });
  for (let j = 0; j < T; j++) ground.set(r.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * ((f * N + y * T + j) * N + x * T));
  for (const key of ['frozen', 'land']) if (r[key]) { const a = (extra[key] ??= new Uint8Array(6 * N * N)); for (let j = 0; j < T; j++) a.set(r[key].subarray(j * T, (j + 1) * T), (f * N + y * T + j) * N + x * T); }
  if (r.surface) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const v = r.surface[j * T + i], at = (f * N + y * T + j) * N + x * T + i; if (v === v && Math.round(v) > relief.data[at]) { relief.data[at] = Math.round(v); raised++; } }
}
console.log(`ground ${((performance.now() - t0) / 1000).toFixed(0)} s, raised ${raised}`);
const tf = performance.now(), frozen = (TASKS.frozenSea as any)({ meshLevel: src.meshLevel, frozen: src.frozen, height: src.height, noSea: src.noSea, thin: src.world.thin });
console.log(`frozen sea ${((performance.now() - tf) / 1000).toFixed(1)} s`);
const tb = performance.now(), base = (TASKS.groundBase as any)({ radiusKm: relief.radiusKm, N, data: relief.data, ground, noSea: !!relief.noSea, frozenSea: frozen });
console.log(`picture ${((performance.now() - tb) / 1000).toFixed(1)} s`); void cover;
const heights = (TASKS.reliefBase as any)({ radiusKm: relief.radiusKm, N, data: relief.data, noSea: !!relief.noSea });
writeFileSync(`${out}/planet-base-colour.rgba`, Buffer.from(base.pixels.buffer, base.pixels.byteOffset, base.pixels.byteLength));
writeFileSync(`${out}/planet-base-heights.i16`, Buffer.from(heights.data.buffer, heights.data.byteOffset, heights.data.byteLength));
console.log(`done ${((performance.now() - t0) / 1000).toFixed(0)} s`);
