// D331: the plates' own continental crust (each plate holds its crust in its own frame: that is what is kept) beside
// what the world's cells show of it. A piece of a plate can be shown at two cells of the world, or at none: where more
// is shown twice than is hidden, the world shows crust from nothing. At each kept state of a history (every 50 Myr),
// the middle of the planets given: the plates' own continental crust (% of the sphere, counted in cells), its volume
// (km over the sphere), all the crust the plates hold (% of the sphere: over 100 is crust lying under other crust);
// then on the world: continental crust shown, its volume, how much of it is a piece shown a second time, and how
// much of the plates' own continental crust no cell shows.
//   [WELD=...] [MM_ROOT=<copy>] node true-crust.ts 1,2,3,4,5,6,7,8
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const seeds = process.argv[2].split(',').map(Number), acc: Record<number, number[]> = {};
for (const seed of seeds) {
  const def = newDefinition('earthlike', seed), P = { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }, pipe = new Pipeline(new LocalExecutor());
  const tec = (await pipe.product('tectonics', def, P)).data as any;
  if (seed === seeds[0]) { const s = tec.resume.states[0]; console.log('state keys', Object.keys(s).join(','), '| plate keys', Object.keys(s.plates[0]).join(',')); }
  tec.resume.states.forEach((s: any, i: number) => {
    const n = s.owner.length; let own = 0, vol = 0, ownAll = 0, shown = 0, shownVol = 0, twice = 0, hidden = 0;
    const seen = new Map<number, Uint8Array>(), kindOf = new Map<number, Uint8Array>(), thOf = new Map<number, Float32Array>();
    for (const p of s.plates) { const u = new Uint8Array(n), kd = new Uint8Array(n), th = new Float32Array(n); seen.set(p.id, u); kindOf.set(p.id, kd); thOf.set(p.id, th);
      for (let k = 0; k < p.cells.length; k++) { const r = p.cells[k]; kd[r] = p.kind[k]; th[r] = p.thickness[k]; ownAll++; if (p.kind[k] === 2) { own++; vol += p.thickness[k]; } } }
    for (let c = 0; c < n; c++) { const o = s.owner[c]; if (o < 0) continue; const r = s.ref[c]; if (kindOf.get(o)![r] === 2) { shown++; shownVol += thOf.get(o)![r]; const u = seen.get(o)!; if (u[r]) twice++; u[r] = 1; } }
    for (const p of s.plates) { const u = seen.get(p.id)!; for (let k = 0; k < p.cells.length; k++) if (p.kind[k] === 2 && !u[p.cells[k]]) hidden++; }
    const a = (acc[tec.resume.times[i]] ??= [0, 0, 0, 0, 0, 0, 0]); [100 * own / n, vol / n, 100 * ownAll / n, 100 * shown / n, shownVol / n, 100 * twice / n, 100 * hidden / n].forEach((x, k) => a[k] += x / seeds.length);
  });
}
console.log('time: the plates\' own continental crust % of the sphere, its volume (km over the sphere), all crust the plates hold %, | shown on the world: continental %, volume, of it shown a second time %, own continental cells not shown %');
for (const [t, a] of Object.entries(acc)) console.log(`${t}: ${a.map((x) => x.toFixed(2)).join(' ')}`);
