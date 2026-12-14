// Through a history: the welded groups that hold continents: how many, the greatest's share; logged whenever the count changes.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; let lastKey = '', lastNext = -1, welds = 0, parts = 0, sumTop = 0, steps = 0, lastCount = -1;
G.__mmStep = (state: any) => {
  if (state.time < 0) return;
  const { mesh, owner, ref, plates } = state, n = mesh.n;
  const area = new Map<number, number>(), cont = new Map<number, number>(); let allCont = 0;
  for (let c = 0; c < n; c++) { const o = owner[c]; if (o < 0) continue; const g = groupOf(state, o); area.set(g, (area.get(g) ?? 0) + 1); if (plates[o].kind[ref[c]] === 2) { cont.set(g, (cont.get(g) ?? 0) + 1); allCont++; } }
  const withCont = [...cont.entries()].filter(([, a]) => a > 0.02 * allCont).sort((a, b) => b[1] - a[1]);
  const count = withCont.length, top = (100 * withCont[0][1]) / allCont;
  sumTop += top; steps++;
  const recon = state.nextReorganisation !== lastNext; lastNext = state.nextReorganisation;
  if (lastCount >= 0 && count !== lastCount) { if (recon) parts += count - lastCount; else welds += lastCount - count; if (process.env.LOG) console.log(`t ${state.time.toFixed(0)} ${recon ? 'at a reconsideration' : 'between'}: groups holding continents ${lastCount} -> ${count}; the greatest holds ${top.toFixed(0)} % of the continents`); }
  lastCount = count;
};
for (const seed of (process.env.SEEDS ?? '2').split(',').map(Number)) { lastCount = -1; await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }); }
console.log(`groups holding continents: net joined between reconsiderations ${welds}, net parted at reconsiderations ${parts}; the greatest group held ${(sumTop / steps).toFixed(0)} % of the continental crust on average`);
