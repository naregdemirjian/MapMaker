// The age of the sea floor that goes down, beside the age of the sea floor there is.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const ro = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
for (const kv of (process.env.SUBD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (ro.SUBDUCTION as any)[k] = Number(v); }
const G = globalThis as any;
const B = [0, 30, 60, 100, 150, 1e9]; const eat = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], have = [0, 0, 0, 0, 0]; let ageEat = [0, 0], nEat = [0, 0], ageHave = 0, nHave = 0, samples = 0, T = 0, t0 = -1;
// The age of consumed floor is not kept by the state after a step; so: the floor's age at the cells of the plate going down beside where it goes down.
G.__mmStep = (state: any) => {
  if (state.time < 100) return; if (t0 < 0) t0 = state.time; T = state.time - t0;
  const { owner, ref, plates, subducting, mesh } = state, { nbrStart, nbr } = mesh;
  for (let c = 0; c < mesh.n; c++) {
    const lo = subducting[c], up = owner[c];
    if (lo < 0 || up < 0) continue;
    let a = 0, k2 = 0; for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (owner[j] === lo && plates[lo].kind[ref[j]] === 1) { a += plates[lo].age[ref[j]]; k2++; } }
    if (!k2) continue; a /= k2;
    const cls = plates[up].kind[ref[c]] === 1 ? 0 : 1;
    eat[cls][B.findIndex((b, i) => a >= b && a < B[i + 1])]++; ageEat[cls] += a; nEat[cls]++;
  }
  if (state.steps % 20 === 0) { samples++; for (let c = 0; c < mesh.n; c++) { const o = owner[c]; if (o < 0 || plates[o].kind[ref[c]] !== 1) continue; const a = plates[o].age[ref[c]]; have[B.findIndex((b, i) => a >= b && a < B[i + 1])]++; ageHave += a; nHave++; } }
};
const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
for (const seed of seeds) { t0 = -1; await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }); }
const pc = (v: number[]) => { const t = v.reduce((x, y) => x + y, 0); return v.map((x) => ((100 * x) / t).toFixed(0)).join(', '); };
console.log(`sea floor there is: mean age ${(ageHave / nHave).toFixed(0)} Myr; by age under 30, 30-60, 60-100, 100-150, over 150 Myr: ${pc(have)} %`);
console.log(`sea floor going down under sea floor: ${(nEat[0] / seeds.length / 400 * 0.0498).toFixed(2)} M km2 a Myr, mean age ${(ageEat[0] / nEat[0]).toFixed(0)}; by age ${pc(eat[0])} %`);
console.log(`sea floor going down under continents and arcs: ${(nEat[1] / seeds.length / 400 * 0.0498).toFixed(2)} M km2 a Myr, mean age ${(ageEat[1] / nEat[1]).toFixed(0)}; by age ${pc(eat[1])} %`);
