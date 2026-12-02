// What the greatest plate (what moves as one) is made of, through a history.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf, groups } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any; let next = 0;
G.__mmStep = (state: any) => {
  if (state.time < next) return; next = state.time + 50;
  const { mesh, owner, ref, plates } = state, n = mesh.n;
  const area = new Map<number, number>(), cont = new Map<number, number>();
  const pa = new Float64Array(plates.length);
  for (let c = 0; c < n; c++) { const o = owner[c]; if (o < 0) continue; const g = groupOf(state, o); area.set(g, (area.get(g) ?? 0) + 1); pa[o]++; if (plates[o].kind[ref[c]] === 2) cont.set(g, (cont.get(g) ?? 0) + 1); }
  const top = [...area.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const gs = groups(state);
  const desc = top.map(([g, a]) => { const mem = gs.get(g) ?? []; const live = mem.filter((p: any) => pa[p.id] > 0); const cap = live.filter((p: any) => state.weldTime[p.id] === -Infinity).length; const big = live.filter((p: any) => pa[p.id] > 0.02 * n).length; return `${((100 * a) / n).toFixed(0)} % (${live.length} plates, ${big} over 2 % of the planet, ${cap} captured for good; ${((100 * (cont.get(g) ?? 0)) / a).toFixed(0)} % continent)`; });
  let alone = 0; for (const [g, mem] of gs) if (mem.filter((p: any) => pa[p.id] > 0).length) alone++;
  console.log(`t ${state.time.toFixed(0)}: ${alone} plates moving on their own; the three greatest: ${desc.join('; ')}`);
};
for (const seed of (process.env.SEEDS ?? '2').split(',').map(Number)) { next = 0; await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }); }
