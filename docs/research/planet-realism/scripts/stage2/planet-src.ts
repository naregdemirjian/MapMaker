// Stage 2: a planet's relief source (Earth-like preset, a seed) as the pipeline makes it in Node, kept on disk; with
// its ground's source and the water running off it (for its ground's picture).
//   node planet-src.ts <seed> <out.bin>
import { writeFileSync } from 'node:fs';
import { serialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { derive } = await import(`${R0}/src/planet/model/physics.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { reliefSourceOf, groundSourceOf } = await import(`${R0}/src/planet/detail/source.ts`);
// (The history's erosion tried other than as set: GRADE='key=value,...', as grade.ts.)
const er = await import(`${R0}/src/planet/tectonics/erode.ts`);
for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (er.GRADE && k in er.GRADE) er.GRADE[k] = Number(v); else throw new Error(`No setting ${k}`); }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.SHAPE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (k in sh.SHAPE) sh.SHAPE[k] = Number(v); else throw new Error(`No SHAPE setting ${k}`); }
  // (The plates' welding and breaking tried other than as set: WELD='key=value,...'.)
  for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (sh.WELD && k in sh.WELD) sh.WELD[k] = Number(v); else throw new Error(`No WELD setting ${k}`); } }
// (D350: thick crust's dense root tried other than as set: ROOT='fromKm=0' is the law before.)
if (process.env.ROOT) { const iso = await import(`${R0}/src/planet/tectonics/isostasy.ts`); for (const kv of process.env.ROOT.split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (k in iso.ROOT) iso.ROOT[k] = Number(v); else throw new Error(`No ROOT setting ${k}`); } }
const seed = Number(process.argv[2]), def = newDefinition('earthlike', seed);
// (D333: the number of plumes tried other than the preset's: HOT=<n>.)
if (process.env.HOT) { def.tectonics.hotspots = Number(process.env.HOT); console.log(`plumes ${def.tectonics.hotspots}`); }
const P = { level: 5, durationMyr: Math.min(def.simulation.spanMyr ?? 500, def.history.ageGyr * 1000), frameEveryMyr: 25, sea: true };
const p = new Pipeline(new LocalExecutor()), t0 = performance.now();
const src = await reliefSourceOf(p, def, P), ground = await groundSourceOf(p, def, P);
const ro = await p.product('raster', def, { ...P, width: 512, height: 256, layer: 'runoff', liquid: true });
const rain = { width: 512, height: 256, data: ro.data.raster as Float32Array, radiusKm: def.body.radiusKm, yearSeconds: derive(def).yearDays * 86_400, key: ro.key };
writeFileSync(process.argv[3], serialize(src));
writeFileSync(process.argv[3].replace(/\.bin$/, '-ground.bin'), serialize({ src: ground, rain }));
console.log(`seed ${seed}: source in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
