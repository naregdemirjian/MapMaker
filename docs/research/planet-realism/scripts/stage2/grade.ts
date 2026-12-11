// Stage 2 (D295): foundations' levels for several seeds of the Earth-like preset, with settings of the history's
// erosion tried other than as set, against the Earth's levels as a foundation would hold them (earth-src.bin).
//   GRADE='key=value,...' node grade.ts <earth-src.bin> [seeds, default 1,2,3,4,5]
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
import { levels } from './found-stats.ts';
const R0 = '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const er = await import(`${R0}/src/planet/tectonics/erode.ts`);
for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) {
  const [k, v] = kv.split('=');
  if (er.GRADE && k in er.GRADE) er.GRADE[k] = Number(v);
  else throw new Error(`No setting ${k}`);
}
const earth = deserialize(readFileSync(process.argv[2])), seeds = (process.argv[3] ?? '1,2,3,4,5').split(',').map(Number);
const rows: Array<Record<string, unknown>> = [];
const t0 = performance.now();
for (const seed of seeds) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
  const sea = (await new Pipeline(new LocalExecutor()).product('sea', def, P)).data;
  rows.push(levels(sea.heights as Int16Array, 5));
}
const keys = Object.keys(rows[0]), E = levels(earth.heights, earth.meshLevel) as Record<string, unknown>;
const mean = (k: string) => { const v = rows.map((r) => r[k]); return Array.isArray(v[0]) ? (v[0] as number[]).map((_, i) => Math.round((10 * v.reduce((a, b) => a + (b as number[])[i], 0)) / v.length) / 10) : Math.round((10 * (v as number[]).reduce((a, b) => a + b, 0)) / v.length) / 10; };
console.log(`settings: ${process.env.GRADE ?? '(as set)'}; ${seeds.length} seeds in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
for (const k of keys) console.log(`${k.padEnd(44)} Earth ${JSON.stringify(E[k]).padEnd(36)} planets ${JSON.stringify(mean(k)).padEnd(40)} each ${rows.map((r) => JSON.stringify(Array.isArray(r[k]) ? (r[k] as number[])[Math.floor((r[k] as number[]).length / 2)] : r[k])).join(' ')}`);
