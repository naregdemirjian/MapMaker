// Where the lands' outline is ragged: every sea cell beside land, by what it is (sea floor of the land's own plate; sea
// floor of another plate; continental crust under the sea; arc crust under the sea), how many there are for each 100
// land cells and how many of them are gulfs (land on 3 sides or more). And every land cell beside the sea by its
// crust (continental, arc, sea floor) and how many are spits (sea on 4 sides or more).
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } }
const G = globalThis as any; let S: any = null; G.__mmStep = (st: any) => { S = st; };
const seaNames = ['sea floor of the land\'s own plate', 'sea floor of another plate', 'continental crust under the sea', 'arc crust under the sea'], landNames = ['continental', 'arc', 'sea floor standing as land'];
const sea = seaNames.map(() => [0, 0, 0]), land = landNames.map(() => [0, 0]); let L = 0;
for (const seed of process.argv.slice(2).map(Number)) {
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const st = S, { mesh, owner, ref, plates } = st, { n, nbrStart, nbr, xyz } = mesh; const isLand = (c: number) => st.height[c] > st.seaLevel, kind = (c: number) => (owner[c] >= 0 ? plates[owner[c]].kind[ref[c]] : 1);
  for (let c = 0; c < n; c++) { if (Math.abs(xyz[3 * c + 2]) > 0.87) continue; let ln = 0, k = 0, other = 0; for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++, k++) { const j = nbr[e]; if (isLand(j)) { ln++; if (owner[j] !== owner[c] && groupOf(st, owner[j]) !== groupOf(st, owner[c])) other++; } }
    if (isLand(c)) { L++; if (ln < k) { const a = land[kind(c) === 2 ? 0 : kind(c) === 3 ? 1 : 2]; a[0]++; if (k - ln >= 4) a[1]++; } }
    else if (ln > 0) { const a = sea[kind(c) === 2 ? 2 : kind(c) === 3 ? 3 : other === ln ? 1 : 0]; a[0]++; if (ln >= 3) a[1]++; if (ln >= 5) a[2]++; } }
}
sea.forEach((a, i) => console.log(`sea beside land, ${seaNames[i]}: ${(100 * a[0] / L).toFixed(1)} for each 100 land cells; gulfs among them ${(100 * a[1] / Math.max(1, a[0])).toFixed(0)} % (${(100 * a[1] / L).toFixed(1)} for each 100 land cells); holes ${(100 * a[2] / L).toFixed(2)}`));
land.forEach((a, i) => console.log(`land beside the sea, ${landNames[i]}: ${(100 * a[0] / L).toFixed(1)} for each 100 land cells; spits among them ${(100 * a[1] / Math.max(1, a[0])).toFixed(0)} % (${(100 * a[1] / L).toFixed(1)} for each 100 land cells)`));
