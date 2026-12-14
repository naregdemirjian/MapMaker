// A bench planet's rain worked out again on its own land with the rain model's settings changed (as rain-trial.ts
// does for the Earth): the planet's land as its ground source holds it, given to the pipeline as the plate history's
// end, the climate made from it; written as each cell's twelve months of rain (mm). The plate history is not run
// again, so the land is the same under every setting.
//   [MM_ROOT=<sources>] [SET='{"HYDRO":{"pullLevel":1}}'] node planet-rain.ts <seed> <planet-ground.bin> <out.f32>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const hc = await import(`${R0}/src/planet/climate/hydroclimate.ts`);
const set = JSON.parse(process.env.SET ?? '{}');
for (const k of Object.keys(set)) Object.assign(hc[k], set[k]);
const [seed, file, out] = process.argv.slice(2);
// (The relief's source beside it holds the heights with the sea's depths; the ground's source the planet's own rain.)
const { src } = deserialize(readFileSync(file)), rel = deserialize(readFileSync(file.replace(/-ground\.bin$/, '.bin'))), n = src.height.length;
const heights = Int16Array.from(rel.heights as Int16Array), kinds = Uint8Array.from(rel.continental as Uint8Array, (k) => (k ? 2 : 1));
const def = newDefinition('earthlike', Number(seed));
const params = { level: src.meshLevel, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const pipe = new Pipeline(new LocalExecutor());
pipe.adopt('the planet', [{ key: pipe.keyOf('tectonics', def, params), data: { times: Float64Array.of(0), heights, frameSea: Float64Array.of(0), kinds } }]);
const cl = await pipe.product('climate', def, params);
const P = cl.data.precipMonthly as Float32Array, o = new Float32Array(n * 12);
for (let c = 0; c < n; c++) for (let m = 0; m < 12; m++) o[c * 12 + m] = Math.max(0, P[m * n + c]);
writeFileSync(out, Buffer.from(o.buffer));
let d = 0, s = 0; for (let c = 0; c < n; c++) for (let m = 0; m < 12; m++) { d += Math.abs(o[c * 12 + m] - Math.max(0, src.precip[m * n + c])); s += Math.max(0, src.precip[m * n + c]); }
console.log(`seed ${seed}: rain written; the planet's mean ${(cl.data.meanPrecip as number).toFixed(0)} mm; differs from the planet's own rain by ${(100 * d / s).toFixed(1)} %`);
process.exit(0);
