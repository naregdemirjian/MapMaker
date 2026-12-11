// D331: do trenches outlive the moments when the plates' motions are set anew (a reconsideration, every 40 to 90
// Myr)? Every 4 Myr of a history after its first 100 Myr: the pieces of crust above a trench (a continent's, or sea
// floor and arcs), looked for again 4 Myr later: still above a trench; at a boundary that closes (the plate above
// another's now, or closing too slantwise to count); at one that opens; at one that slides; inside a plate. Spans
// with a reconsideration in them and spans without are counted apart.
// Needs the hooks of trench-trials.patch (`__mmStep`, `__mmSeeds`).
//   [WELD=...] [SUBD=...] [SEEDS=...] MM_ROOT=<copy> node trench-reset.ts
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf, BOUNDARY } = await import(`${R0}/src/planet/tectonics/state.ts`);
const { CRUST } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`), re = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
const set = (env: string | undefined, o: any, name: string) => { for (const kv of (env ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in o)) throw new Error(`No ${name} setting ${k}`); o[k] = Number(v); } };
set(process.env.WELD, sh.WELD, 'WELD'); set(process.env.SUBD, re.SUBDUCTION, 'SUBD');
const G = globalThis as any, SPAN = Number(process.env.SPAN ?? 4);
const NAMES = ['still above a trench', 'at a boundary that closes otherwise', 'at a boundary that opens', 'at a boundary that slides', 'inside a plate', 'lost (gone down or covered)'];
const tally: Record<string, number[]> = {};
let seedsNow: Int32Array | null = null;
let held: null | { t: number; next: number; pieces: Array<[number, number, number]> } = null;      // plate, own cell, kind above
G.__mmSeeds = (_s: any, sd: Int32Array) => { seedsNow = sd; };
G.__mmStep = (state: any) => {
  if (state.time < 100 || !seedsNow) return;
  const { mesh, owner, ref, plates } = state, n = mesh.n;
  if (held && state.time - held.t >= SPAN) {
    const reset = state.nextReorganisation !== held.next;
    const where = new Map<number, number>(), byRef = new Map<number, number[]>();
    for (let c = 0; c < n; c++) if (owner[c] >= 0) { where.set(owner[c] * n + ref[c], c); const a = byRef.get(ref[c]); if (a) a.push(c); else byRef.set(ref[c], [c]); }
    for (const [p, r, k] of held.pieces) {
      let c2 = where.get(p * n + r) ?? -1;
      if (c2 < 0) for (const x of byRef.get(r) ?? []) if (state.born[owner[x]] > held.t) { c2 = x; break; }
      let what = 5;
      if (c2 >= 0) {
        const b = state.boundary[c2];
        let edge = false; for (let q = mesh.nbrStart[c2]; q < mesh.nbrStart[c2 + 1]; q++) { const x = mesh.nbr[q]; if (owner[x] >= 0 && groupOf(state, owner[x]) !== groupOf(state, owner[c2])) edge = true; }
        what = seedsNow[c2] >= 0 ? 0 : !edge ? 4 : b === BOUNDARY.convergent ? 1 : b === BOUNDARY.divergent ? 2 : 3;
      }
      const key = (k === 0 ? 'a continent above' : 'sea floor or an arc above') + (reset ? ', the motions set anew in the span' : ', no change of motions');
      (tally[key] ??= NAMES.map(() => 0))[what]++;
    }
    held = null;
  }
  if (!held) {
    const pieces: Array<[number, number, number]> = [];
    for (let c = 0; c < n; c++) if (seedsNow[c] >= 0 && owner[c] >= 0) pieces.push([owner[c], ref[c], plates[owner[c]].kind[ref[c]] === CRUST.continental ? 0 : 1]);
    held = { t: state.time, next: state.nextReorganisation, pieces };
  }
};
const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
for (const seed of seeds) {
  held = null; seedsNow = null;
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
}
console.log(`${seeds.length} planets: pieces above a trench, ${SPAN} Myr later (% of the pieces)`);
for (const [k, v] of Object.entries(tally).sort()) { const t = v.reduce((s, x) => s + x, 0); console.log(`  ${k} (${t} pieces): ` + NAMES.map((nm, i) => `${nm} ${(100 * v[i] / t).toFixed(0)}`).join('; ')); }
