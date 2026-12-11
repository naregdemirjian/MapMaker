// The young sea floor (under 30 Myr) that goes down: on what plates. By the size of the plate going down, how
// long ago that plate was made, and what is above.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any;
const SZ = [0, 100, 500, 2000, 1e9], AG = [0, 30, 100, 1e9];
const young = { size: [0, 0, 0, 0], made: [0, 0, 0], n: 0 }, all = { size: [0, 0, 0, 0], made: [0, 0, 0], n: 0 };
let sizes: Float64Array | null = null, at = -1;
G.__mmStep = (state: any) => {
  if (state.time < 100) return;
  const { owner, ref, plates, subducting, mesh } = state, { nbrStart, nbr } = mesh;
  if (!sizes || state.steps - at >= 5 || sizes.length !== plates.length) { sizes = new Float64Array(plates.length); for (let c = 0; c < mesh.n; c++) if (owner[c] >= 0) sizes[groupOf(state, owner[c])]++; at = state.steps; }
  for (let c = 0; c < mesh.n; c++) {
    const lo = subducting[c], up = owner[c];
    if (lo < 0 || up < 0) continue;
    let a = 0, k2 = 0; for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (owner[j] === lo && plates[lo].kind[ref[j]] === 1) { a += plates[lo].age[ref[j]]; k2++; } }
    if (!k2) continue; a /= k2;
    const si = SZ.findIndex((b, i) => sizes![groupOf(state, lo)] >= b && sizes![groupOf(state, lo)] < SZ[i + 1]), mi = AG.findIndex((b, i) => state.time - state.born[lo] >= b && state.time - state.born[lo] < AG[i + 1]);
    all.size[si]++; all.made[mi]++; all.n++;
    if (a < 30) { young.size[si]++; young.made[mi]++; young.n++; }
  }
};
for (const seed of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
const pc = (v: number[], n: number) => v.map((x) => ((100 * x) / n).toFixed(0)).join(', ');
console.log(`floor going down: by the size of its plate (what moves as one: under 100, 100-500, 500-2,000, over 2,000 cells of 240 km; the planet has 10,242): all ${pc(all.size, all.n)} %; the floor under 30 Myr old (${((100 * young.n) / all.n).toFixed(0)} % of all) ${pc(young.size, young.n)} %`);
console.log(`   by how long ago its plate was made or last split (under 30, 30-100, over 100 Myr): all ${pc(all.made, all.n)} %; the young floor ${pc(young.made, young.n)} %`);
