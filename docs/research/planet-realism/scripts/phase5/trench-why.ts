// D307 again: what the planets' trenches lie between, by the rule that made each of the two plates. In every step of
// a history (after the first 100 Myr), for every cell above a trench (where sea floor really goes down under the
// cell's plate: the cells arcs are fed at, D321): what stands above (a continent, a thick arc, sea floor), which rule
// made the plate going down and the plate above (or split it last), whether each moves with a continent, how old
// the floor going down is, how long ago the younger of the two plates was made, how far the trench lies from the
// nearest continent of the plate above, and how fast they close. Shares of
// the trenches' length through time (cells times steps), and the floor that goes down at each (length times rate).
// Needs a copy of the code whose plate history names the rule at each new plate (`__bk`, `__why`: the lines are in
// trench-trials.patch) and hands out the cells arcs are fed at (`__mmSeeds`, the same patch).
//   [WELD=...] [SUBD=...] [CAPT=...] [SEEDS=1,2,...] MM_ROOT=<copy with the patches> node trench-why.ts
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
const re = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const { CRUST } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const set = (env: string | undefined, o: any, name: string) => { for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in o)) throw new Error(`No ${name} setting ${k}`); o[k] = Number(v); } };
set(process.env.WELD, sh.WELD, 'WELD'); set(process.env.SUBD, re.SUBDUCTION, 'SUBD'); set(process.env.CAPT, re.CAPTURE, 'CAPT');
const G = globalThis as any;
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
type Row = { above: string; lo: string; up: string; loCont: boolean; upCont: boolean; age: number; young: number; rate: number };
const rows = new Map<string, { n: number; flux: number; r: Row }>();
let stepsAll = 0;
for (const seed of seeds) {
  G.__bk = {} as Record<number, string>;
  G.__mmSeeds = (state: any, sd: Int32Array, rate: Float32Array) => {
    if (state.time < 100) return;
    stepsAll++;
    const { mesh, plates, owner, ref } = state, { n, nbrStart, nbr } = mesh;
    const cont = new Float64Array(plates.length);
    const contCells = new Map<number, number[]>();
    for (let c = 0; c < n; c++) { const o = owner[c]; if (o >= 0 && plates[o].kind[ref[c]] === CRUST.continental) { const g = groupOf(state, o); cont[g] += mesh.area[c]; if (!contCells.has(g)) contCells.set(g, []); contCells.get(g)!.push(c); } }
    for (let c = 0; c < n; c++) {
      const b = sd[c]; if (b < 0) continue;
      const a = owner[c], pa = plates[a], k = pa.kind[ref[c]], th = pa.thickness[ref[c]];
      const above = k === CRUST.continental ? 'continent' : th >= 20 ? 'thick arc' : k === CRUST.arc ? 'thin arc' : 'sea floor';
      // How far the cell is from the nearest continent of its own plate (what moves as one): the trench's place.
      let far = 9; { const g = groupOf(state, a), x = mesh.xyz[3 * c], y = mesh.xyz[3 * c + 1], z = mesh.xyz[3 * c + 2]; let best = -1; const L = contCells.get(g); if (L) for (const j of L) { const d = x * mesh.xyz[3 * j] + y * mesh.xyz[3 * j + 1] + z * mesh.xyz[3 * j + 2]; if (d > best) best = d; } const km = best < -0.999 ? 1e9 : Math.acos(Math.min(1, best)) * 6371; far = !L ? 4 : km < 400 ? 0 : km < 1000 ? 1 : km < 2500 ? 2 : 3; }
      let age = 0; for (let q = nbrStart[c]; q < nbrStart[c + 1]; q++) { const j = nbr[q]; if (owner[j] === b) age = Math.max(age, plates[b].age[ref[j]]); }
      const young = Math.min(state.time - state.born[a], state.time - state.born[b]);
      const r: Row = { above, lo: G.__bk[b] ?? 'first', up: G.__bk[a] ?? 'first', loCont: cont[groupOf(state, b)] > 0.002 * 4 * Math.PI, upCont: cont[groupOf(state, a)] > 0.002 * 4 * Math.PI, age, young, rate: rate[c] };
      const key = [r.above, r.lo, r.up, +r.loCont, +r.upCont, age < 20 ? 0 : age < 60 ? 1 : age < 120 ? 2 : 3, young < 10 ? 0 : young < 40 ? 1 : young < 100 ? 2 : 3, far].join('|');
      const e = rows.get(key) ?? { n: 0, flux: 0, r }; e.n++; e.flux += rate[c]; rows.set(key, e);
    }
  };
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
}
const all = [...rows.entries()].map(([key, e]) => ({ key: key.split('|'), ...e }));
const N = all.reduce((s, e) => s + e.n, 0), F = all.reduce((s, e) => s + e.flux, 0);
const KM = Math.sqrt(4 * Math.PI / 10242) * 6371 * 0.93;      // a cell's width across (hexagons)
console.log(`${seeds.length} planets, ${stepsAll} steps: cells above a trench in the middle step ${(N / stepsAll).toFixed(0)} (about ${(N / stepsAll * KM / 1e3).toFixed(0)} thousand km); mean closing ${(F / N).toFixed(0)} km a Myr`);
const table = (title: string, of: (e: typeof all[0]) => boolean, by: (e: typeof all[0]) => string, least = 1.5) => {
  const m = new Map<string, [number, number]>(); let n = 0, f = 0;
  for (const e of all) if (of(e)) { const k = by(e), v = m.get(k) ?? [0, 0]; v[0] += e.n; v[1] += e.flux; m.set(k, v); n += e.n; f += e.flux; }
  console.log(`\n${title}  (${(100 * n / N).toFixed(0)} % of all trench length, ${(100 * f / F).toFixed(0)} % of the floor going down; shares of this part: length, floor, closing km a Myr)`);
  for (const [k, v] of [...m].sort((x, y) => y[1][0] - x[1][0])) if (100 * v[0] / n >= least) console.log(`   ${k.padEnd(46)} ${(100 * v[0] / n).toFixed(0).padStart(3)} %  ${(100 * v[1] / f).toFixed(0).padStart(3)} %  ${(v[1] / v[0]).toFixed(0).padStart(3)}`);
};
const AGE = ['under 20 Myr', '20 to 60', '60 to 120', 'over 120'], YOUNG = ['under 10 Myr', '10 to 40', '40 to 100', 'over 100'];
table('What stands above the trench', () => true, (e) => e.key[0], 0);
const FAR = ['within 400 km', '400 to 1,000 km', '1,000 to 2,500 km', 'farther', 'its plate has no continent'];
table('What stands above, and how far the nearest continent of the plate above is', () => true, (e) => `${e.key[0]}, ${FAR[+e.key[7]]}`, 0);
const land = (e: typeof all[0]) => e.key[0] === 'continent';
const bare = (e: typeof all[0]) => e.key[0] === 'sea floor', arc = (e: typeof all[0]) => e.key[0].endsWith('arc');
for (const [name, of] of [['Bare sea floor above', bare], ['An arc above', arc], ['A continent above', land]] as Array<[string, typeof sea]>) {
  table(`${name}: the rule that made the plate going down`, of, (e) => e.key[1]);
  table(`${name}: the rule that made the plate above`, of, (e) => e.key[2]);
  table(`${name}: going down | above`, of, (e) => `${e.key[1]} | ${e.key[2]}`, 3);
  table(`${name}: which of the two moves with a continent`, of, (e) => (e.key[3] === '1' ? 'the one going down' : '') + (e.key[3] === '1' && e.key[4] === '1' ? ' and ' : '') + (e.key[4] === '1' ? 'the one above' : '') || 'neither', 0);
  table(`${name}: the age of the floor going down`, of, (e) => AGE[+e.key[5]], 0);
  table(`${name}: how long ago the younger of the two plates was made or split`, of, (e) => YOUNG[+e.key[6]], 0);
}
