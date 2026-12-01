const R0 = '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`), er = await import(`${R0}/src/planet/tectonics/erode.ts`);
for (const kv of (process.env.SHAPE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); sh.SHAPE[k] = Number(v); }
for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); er.GRADE[k] = Number(v); }
const def = newDefinition('earthlike', 4), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true };
await new Pipeline(new LocalExecutor()).product('tectonics', def, P);
const g = (globalThis as any).__dep, T = (g?.steps ?? 0) * 5;
if (g) console.log(`over ${T} Myr: laid on land ${(g.land / T / 1e6).toFixed(2)}, in the sea beside land ${(g.coast / T / 1e6).toFixed(2)}, in the open sea ${(g.deep / T / 1e6).toFixed(2)} million km3 a Myr; cells of sea beside land ${(g.coastCells / g.steps).toFixed(0)}; room left in them ${(g.roomLeft / g.steps / 1e6).toFixed(0)} million km3`);
const r = (globalThis as any).__rec; console.log(`worn: sediment ${(r.sed / (r.steps * 5) / 1e6).toFixed(2)}, rock ${(r.rock / (r.steps * 5) / 1e6).toFixed(2)} million km3 a Myr; sediment lying at the end: under the sea ${(r.seaSed / 1e6).toFixed(0)}, on land ${(r.landSed / 1e6).toFixed(0)} million km3`);
