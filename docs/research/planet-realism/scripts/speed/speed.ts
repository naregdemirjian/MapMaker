// Where the time goes in making a planet's land in detail (Standard at 5 km, then High at 2.5 km), as the app makes it:
// the same tasks in a pool of Node workers, each phase timed (wall), with the workers' own seconds for the tiles.
//   node speed.ts <seed> <workers> [standard|high] [out.json]
import { Worker } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { WorkerPool, LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { reliefSourceOf } = await import(`${R0}/src/planet/detail/source.ts`);
const rel = await import(`${R0}/src/planet/detail/relief.ts`);
const { refineRelief } = await import(`${R0}/src/planet/detail/refine.ts`);
const { reliefMapOf } = await import(`${R0}/src/planet/detail/relief-map.ts`);
const { waterHeights } = await import(`${R0}/src/planet/detail/water.ts`);
const { T, faceCells } = await import(`${R0}/src/planet/detail/cube.ts`);
const seed = Number(process.argv[2] ?? 4), W = Number(process.argv[3] ?? 3), quality = process.argv[4] ?? 'high', high = quality === 'high';
const nodeWorker = () => {
  const w = new Worker(new URL(`file://${R0}/test/fixtures/planet-worker-node.ts`));
  const like: any = { postMessage: (m: unknown) => w.postMessage(m), terminate: () => { void w.terminate(); }, onmessage: null, onerror: null };
  w.on('message', (data) => like.onmessage?.({ data })); w.on('error', (e) => like.onerror?.(e));
  return like;
};
const pool = new WorkerPool(nodeWorker, W);
const stats: Record<string, { n: number; worker: number; wall: number; max: number }> = {};
const exec = { size: W, dispose: () => pool.dispose(), run: async (task: string, args: any, opts?: any) => {
  const key = task === 'reliefTile' ? `reliefTile L${args.level ?? rel.RELIEF}` : task, t0 = performance.now();
  const r: any = await pool.run(task, args, opts), wall = (performance.now() - t0) / 1000;
  const s = (stats[key] ??= { n: 0, worker: 0, wall: 0, max: 0 }); s.n++; s.worker += r?.seconds ?? 0; s.wall += wall; s.max = Math.max(s.max, r?.seconds ?? 0);
  return r;
} };
const phases: Array<[string, number]> = []; let tp = performance.now();
const mark = (name: string) => { const now = performance.now(); phases.push([name, (now - tp) / 1000]); console.log(`${name}: ${((now - tp) / 1000).toFixed(1)} s`); tp = now; };
const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const src = await reliefSourceOf(new Pipeline(new LocalExecutor()), def, P); mark('the foundation and the source (not counted)');
const t0 = performance.now(); tp = t0;
const whole = await import(`${R0}/src/planet/detail/whole.ts`);
let part = '', last = performance.now();
const onProgress = (p: string, share: number) => { if (p !== part) { if (part) mark(part); part = p; } if (p === 'finer' && performance.now() - last > 120_000) { last = performance.now(); console.log(`  finer ${(100 * share).toFixed(0)} % at ${((last - t0) / 1000).toFixed(0)} s`); } };
const made = await whole.makeStandardRelief(src, exec as any, { onProgress }); mark(part || 'joins'); part = '';
let map: any = made.map;
if (high) { map = await whole.makeHighRelief(made.kept, src, exec as any, { onProgress }); mark('finer (1,536 tiles at 2.5 km)'); }
const base: any = await exec.run('reliefBase', { radiusKm: map.radiusKm, N: map.N, data: map.data, noSea: !!map.noSea }); mark('whole picture of heights (reliefBase)');
const total = (performance.now() - t0) / 1000;
console.log(`TOTAL ${quality}, ${W} workers: ${total.toFixed(0)} s`);
for (const [k2, s] of Object.entries(stats)) console.log(`  ${k2}: ${s.n} tasks, in the worker ${s.worker.toFixed(0)} s (mean ${(s.worker / s.n).toFixed(2)}, max ${s.max.toFixed(2)}), wall mean ${(s.wall / s.n).toFixed(2)} s`);
if (process.argv[5]) writeFileSync(process.argv[5], JSON.stringify({ seed, W, quality, total, phases, stats }, null, 1));
// (A fingerprint of the result, to prove a faster way gives the same land.)
{ const { createHash } = await import('node:crypto'); console.log('heights sha256', createHash('sha256').update(new Uint8Array(map.data.buffer, map.data.byteOffset, map.data.byteLength)).digest('hex').slice(0, 16), 'base', createHash('sha256').update(new Uint8Array(base.data.buffer, base.data.byteOffset, base.data.byteLength)).digest('hex').slice(0, 16)); }
pool.dispose();
