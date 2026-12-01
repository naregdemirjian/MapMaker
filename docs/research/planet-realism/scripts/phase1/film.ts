// Phase 1 of the foundation plan: one planet's history as pictures' data: every 50 million years, for each cell of
// the foundation, its height, its crust and the plate it moves with (plates that move as one numbered alike).
//   [WELD='key=value,...'] node film.ts <seed> <out.bin>     (then film.py draws it)
import { writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
{ const W = (await import(`${R0}/src/planet/tectonics/shape.ts`)).WELD; for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in W)) throw new Error(`No WELD setting ${k}`); W[k] = Number(v); } }
const mesh = meshAt(5), n = mesh.n, seed = Number(process.argv[2]);
const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 50, sea: true };
const tec = (await new Pipeline(new LocalExecutor()).product('tectonics', def, P)).data as any, F = tec.times.length;
// n, F, lon/lat (f32 x 2n), times (f32 x F), then per frame: heights (i16 x n), kinds (u8 x n), unit (u8 x n).
const head = Buffer.alloc(8); head.writeUInt32LE(n, 0); head.writeUInt32LE(F, 4);
const ll = new Float32Array(2 * n); for (let c = 0; c < n; c++) { ll[2 * c] = mesh.lon[c]; ll[2 * c + 1] = mesh.lat[c]; }
const parts: Buffer[] = [head, Buffer.from(ll.buffer), Buffer.from(Float32Array.from(tec.times).buffer)];
for (let f = 0; f < F; f++) {
  const o = f * n, rot = tec.frameRotations[f], ids = new Map<string, number>(), unit = new Uint8Array(n);
  for (let c = 0; c < n; c++) { const p = tec.plates[o + c], k = `${rot[8 * p + 4].toPrecision(9)},${rot[8 * p + 5].toPrecision(9)},${rot[8 * p + 6].toPrecision(9)}`; if (!ids.has(k)) ids.set(k, ids.size); unit[c] = ids.get(k)!; }
  const h = Int16Array.from(tec.heights.subarray(o, o + n));
  parts.push(Buffer.from(h.buffer), Buffer.from(Uint8Array.from(tec.kinds.subarray(o, o + n)).buffer), Buffer.from(unit.buffer));
}
writeFileSync(process.argv[3], Buffer.concat(parts));
console.log(`seed ${seed}: ${F} frames`);
