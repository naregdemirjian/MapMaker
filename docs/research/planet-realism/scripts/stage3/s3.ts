// A planet's ground made in Node as the app makes it (its relief at 5 km kept in a cache folder, made once), for trying
// changes to its colours in seconds: the whole picture (4,096 x 2,048) and windows at the relief's own 5 km.
//   [MM_ROOT=<sources>] node s3.ts <cache folder> <seed> <out folder> ["lon,lat,km;lon,lat,km;..."]
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { Worker } from 'node:worker_threads';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker', HERE = import.meta.dirname;
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { WorkerPool, LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { reliefSourceOf, groundSourceOf } = await import(`${R0}/src/planet/detail/source.ts`);
const { TASKS } = await import(`${R0}/src/planet/worker/tasks.ts`);
const { waterPatch } = await import(`${R0}/src/planet/detail/water.ts`);
const { corridorPatch } = await import(`${R0}/src/planet/detail/ground.ts`);
const { T, faceCells, dirOf, faceOf, faceAB, colOf, rowOf } = await import(`${R0}/src/planet/detail/cube.ts`);
const { encodePNG } = await import(`${R0}/src/export/png.ts`);
const [dir, seedS, out, regionsS] = process.argv.slice(2), seed = Number(seedS), L = 3, NW = Number(process.env.WORKERS ?? 4);
mkdirSync(dir, { recursive: true }); mkdirSync(out, { recursive: true });
const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const cache = async <V>(name: string, make: () => V | Promise<V>): Promise<V> => { const f = `${dir}/${name}-${seed}.bin`; if (existsSync(f)) return deserialize(readFileSync(f)); const v = await make(); writeFileSync(f, serialize(v)); return v; };
const t00 = performance.now(), say = (s: string) => console.log(`${((performance.now() - t00) / 1000).toFixed(0)} s  ${s}`);
// The relief at 5 km (some minutes, once).
const relief: any = await cache('relief', async () => {
  const nodeWorker = () => { const w = new Worker(new URL(`file://${R0}/test/fixtures/planet-worker-node.ts`)); const like: any = { postMessage: (m: unknown) => w.postMessage(m), terminate: () => { void w.terminate(); }, onmessage: null, onerror: null }; w.on('message', (data) => like.onmessage?.({ data })); w.on('error', (e) => like.onerror?.(e)); return like; };
  const pool = new WorkerPool(nodeWorker, NW), exec = { size: NW, dispose: () => pool.dispose(), run: (task: string, args: any, opts?: any) => pool.run(task, args, opts) };
  const src = await reliefSourceOf(new Pipeline(new LocalExecutor()), def, P);
  const whole = await import(`${R0}/src/planet/detail/whole.ts`);
  const made = await whole.makeStandardRelief(src, exec as any, {});
  pool.dispose();
  return { N: made.map.N, data: made.map.data, radiusKm: made.map.radiusKm };
});
say('relief');
const g: any = await cache('gsrc', async () => { const p = new Pipeline(new LocalExecutor()); const src = await groundSourceOf(p, def, P); const ro = await p.product('raster', def, { ...P, width: 512, height: 256, layer: 'runoff', liquid: true }); return { src, rain: { width: 512, height: 256, data: ro.data.raster, radiusKm: def.body.radiusKm, yearSeconds: derive(def).yearDays * 86_400, key: 'x' } }; });
say('source');
const N = faceCells(L), data: Int16Array = relief.data.slice();
const run = (task: string, args: any) => (TASKS as any)[task](structuredClone(args), () => {});
const lakes: any = await cache('lakes', () => run('reliefLakes', { src: g.src, data, level: L }));
const base1: any = run('reliefBase', { radiusKm: def.body.radiusKm, N, data, noSea: false });
const corridor: any = run('riverCorridor', { grid: base1, rain: g.rain, radiusKm: def.body.radiusKm });
say('lakes, heights, belts');
const k = 2 ** L, all: any[] = []; for (let f = 0; f < 6; f++) for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) all.push({ face: f, x, y });
const ground = new Uint8Array(3 * 6 * N * N), kind = new Uint8Array(6 * N * N), rainY = new Float32Array(6 * N * N), warm = new Float32Array(6 * N * N);
let next = 0;
await Promise.all(Array.from({ length: NW }, () => new Promise<void>((done) => {
  const w = new Worker(`${HERE}/s3-worker.ts`, { workerData: { root: R0 } }); let t: any = null;
  const send = () => { if (next >= all.length) { void w.terminate(); done(); return; } t = all[next++]; const h = new Int16Array(T * T); for (let j = 0; j < T; j++) { const row = (t.face * N + t.y * T + j) * N + t.x * T; h.set(data.subarray(row, row + T), j * T); }
    w.postMessage({ ...t, level: L, src: g.src, h, rain: null, water: waterPatch(lakes.water, t.face, L, t.x, t.y), corridor: corridorPatch(corridor, t.face, L, t.x, t.y) }); };
  w.on('message', (r: any) => { if (r !== 'ready') { for (let j = 0; j < T; j++) { const at = (t.face * N + t.y * T + j) * N + t.x * T; ground.set(r.rgb.subarray(3 * j * T, 3 * (j + 1) * T), 3 * at); kind.set(r.kind.subarray(j * T, (j + 1) * T), at); rainY.set(r.rain.subarray(j * T, (j + 1) * T), at); warm.set(r.warmest.subarray(j * T, (j + 1) * T), at);
      if (r.surface) for (let i = 0; i < T; i++) { const v = r.surface[j * T + i]; if (v === v && Math.round(v) > data[at + i]) data[at + i] = Math.round(v); } } } send(); });
  w.on('error', (e) => { console.error(e); process.exit(1); });
})));
say('ground tiles');
const base: any = run('reliefBase', { radiusKm: def.body.radiusKm, N, data, noSea: false });
const frozen: any = run('frozenSea', { meshLevel: g.src.meshLevel, frozen: g.src.frozen, height: g.src.height, noSea: g.src.noSea, thin: g.src.world.thin });
const gb: any = run('groundBase', { radiusKm: def.body.radiusKm, N, data, ground, noSea: false, frozenSea: frozen });
writeFileSync(`${out}/planet-base-colour.rgba`, gb.pixels); writeFileSync(`${out}/planet-base-heights.i16`, new Uint8Array(base.data.buffer, base.data.byteOffset, base.data.byteLength));
writeFileSync(`${out}/world.png`, encodePNG(gb.width, gb.height, gb.pixels));
say(`whole picture ${gb.width} x ${gb.height}`);
// Windows at the relief's own cells (plate carrée about the window's middle, 2.5 km a pixel): the ground's colour, the sea plain.
const R = def.body.radiusKm, p: any = [0, 0, 0], ab: any = [0, 0];
(regionsS ?? '').split(';').filter(Boolean).forEach((s, n) => {
  const [lon0, lat0, km] = s.split(',').map(Number), px = Number(process.env.PX ?? 2.5), W = Math.round(km / px), H = Math.round((km * 0.62) / px), rgba = new Uint8Array(4 * W * H), kd = new Uint8Array(W * H), hh = new Int16Array(W * H), rr = new Float32Array(W * H);
  const dlat = (px / R) * (180 / Math.PI), dlon = dlat / Math.cos((lat0 * Math.PI) / 180);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    dirOf(lon0 + (i - W / 2 + 0.5) * dlon, lat0 - (j - H / 2 + 0.5) * dlat, p); const f = faceOf(p); faceAB(f, p, ab);
    const gi = Math.max(0, Math.min(N - 1, Math.round(colOf(ab[0], N)))), gj = Math.max(0, Math.min(N - 1, Math.round(rowOf(ab[1], N)))), at = (f * N + gj) * N + gi, o = 4 * (j * W + i);
    const sea = data[at] < 0 || (ground[3 * at] === 0 && ground[3 * at + 1] === 0 && ground[3 * at + 2] === 0);
    rgba[o] = sea ? 24 : ground[3 * at]; rgba[o + 1] = sea ? 44 : ground[3 * at + 1]; rgba[o + 2] = sea ? 73 : ground[3 * at + 2]; rgba[o + 3] = 255;
    kd[j * W + i] = sea ? 255 : kind[at]; hh[j * W + i] = data[at]; rr[j * W + i] = rainY[at];
  }
  writeFileSync(`${out}/win${n + 1}.png`, encodePNG(W, H, rgba));
  writeFileSync(`${out}/win${n + 1}.bin`, serialize({ W, H, kd, hh, rr, lon0, lat0, km }));
});
say('windows');
process.exit(0);
