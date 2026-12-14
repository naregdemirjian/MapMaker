// What follows a relief before the map shows it, each part timed in this thread (the relief at 5 km kept by tiles.ts):
// its lakes' water, the rivers' belts, the ground's tiles (every n-th, for the rate), the whole pictures.
//   node ground.ts <cache folder> <seed> [every n-th ground tile, default 8]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { createHash } from 'node:crypto';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groundSourceOf } = await import(`${R0}/src/planet/detail/source.ts`);
const { TASKS } = await import(`${R0}/src/planet/worker/tasks.ts`);
const { waterPatch } = await import(`${R0}/src/planet/detail/water.ts`);
const { corridorPatch } = await import(`${R0}/src/planet/detail/ground.ts`);
const { T, faceCells } = await import(`${R0}/src/planet/detail/cube.ts`);
const [dir, seedS, everyS] = process.argv.slice(2), seed = Number(seedS ?? 4), every = Number(everyS ?? 8), L = 3;
const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const cache = async <V>(name: string, make: () => V | Promise<V>): Promise<V> => { const f = `${dir}/${name}-${seed}.bin`; if (existsSync(f)) return deserialize(readFileSync(f)); const v = await make(); writeFileSync(f, serialize(v)); return v; };
const g: any = await cache('ground', async () => { const p = new Pipeline(new LocalExecutor()); const src = await groundSourceOf(p, def, P); const ro = await p.product('raster', def, { ...P, width: 512, height: 256, layer: 'runoff', liquid: true }); return { src, rain: { width: 512, height: 256, data: ro.data.raster, radiusKm: def.body.radiusKm, yearSeconds: derive(def).yearDays * 86_400, key: ro.key } }; });
const coarse: any = deserialize(readFileSync(`${dir}/coarse-${seed}.bin`)), N = faceCells(L), data: Int16Array = coarse.data.slice();
const hash = createHash('sha256'), sum = (a: any) => hash.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
const time = <V>(name: string, f: () => V): V => { const t0 = performance.now(), v = f(); console.log(`${name}: ${((performance.now() - t0) / 1000).toFixed(1)} s`); return v; };
const run = (task: string, args: any) => (TASKS as any)[task](structuredClone(args), () => {});
const lakes: any = time('lakes (reliefLakes)', () => run('reliefLakes', { src: g.src, data, level: L })); sum(lakes.water.surface ?? new Uint8Array(0));
const base1: any = time('whole picture of heights (reliefBase)', () => run('reliefBase', { radiusKm: def.body.radiusKm, N, data, noSea: false })); sum(base1.data);
const corridor: any = time('rivers\' belts (riverCorridor)', () => run('riverCorridor', { grid: base1, rain: g.rain, radiusKm: def.body.radiusKm })); sum(corridor.data);
const k = 2 ** L, all: any[] = []; for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
const ground = new Uint8Array(3 * 6 * N * N); let tot = 0, n = 0, clone = 0;
for (let q = 0; q < all.length; q += every) {
  const t = all[q], h = new Int16Array(T * T);
  for (let j = 0; j < T; j++) { const row = (t.face * N + t.y * T + j) * N + t.x * T; h.set(data.subarray(row, row + T), j * T); }
  const job = { ...t, level: L, src: g.src, h, rain: null, water: waterPatch(lakes.water, t.face, L, t.x, t.y), corridor: corridorPatch(corridor, t.face, L, t.x, t.y) };
  const c0 = performance.now(), copy = structuredClone(job); clone += performance.now() - c0;
  const t0 = performance.now(), r: any = (TASKS as any).groundTile(copy, () => {}); tot += performance.now() - t0; n++;
  sum(r.rgb); if (r.surface) sum(r.surface);
  for (let j = 0; j < T; j++) ground.set(r.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * ((t.face * N + t.y * T + j) * N + t.x * T));
}
console.log(`ground tiles: ${n} in ${(tot / 1000).toFixed(1)} s (mean ${(tot / n / 1000).toFixed(2)} s; copying a job to a worker ${(clone / n).toFixed(0)} ms): all ${all.length} would take ${((tot / n) * all.length / 1000).toFixed(0)} s on one core`);
const frozen: any = time('frozen sea', () => run('frozenSea', { meshLevel: g.src.meshLevel, frozen: g.src.frozen, height: g.src.height, noSea: g.src.noSea, thin: g.src.world.thin }));
const gb: any = time('whole picture of colours (groundBase)', () => run('groundBase', { radiusKm: def.body.radiusKm, N, data, ground, noSea: false, frozenSea: frozen })); sum(gb.pixels);
console.log('fingerprint', hash.digest('hex').slice(0, 16));
