// Every time a continent's edge is stretched into a gap (step.ts newCrust): what lies across the gap (another
// plate's continent: a true parting; or sea floor: an edge nibbled), how long since the last reconsideration, and
// how many times a cell has been stretched before.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { TAG } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
{ const er = await import(`${R0}/src/planet/tectonics/erode.ts`); for (const kv of (process.env.GRADE ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (er.GRADE as any)[k] = Number(v); } }
{ const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); } }
const G = globalThis as any; let S: any = null; G.__mmStep = (st: any) => { S = st; };
const tally = { parting: 0, sameGroup: 0, floor: 0, alone: 0, again: 0, all: 0 }; const byAge: number[] = [0, 0, 0, 0];
G.__mmStretch = (st: any, p: any, r: number, c: number, from: number[], mean: number) => {
  const { mesh, owner, ref, plates } = st; tally.all++;
  let other = 0, cont = 0, same = 0;
  // (What lies within two cells across the gap on other plates.)
  const seen = new Set<number>([c]); let front = [c];
  for (let ring = 0; ring < 2; ring++) { const nx: number[] = []; for (const a of front) for (let e = mesh.nbrStart[a]; e < mesh.nbrStart[a + 1]; e++) { const j = mesh.nbr[e]; if (seen.has(j)) continue; seen.add(j); nx.push(j); const o = owner[j]; if (o < 0 || o === p.id) continue; other++; if (plates[o].kind[ref[j]] === 2) { cont++; if (groupOf(st, o) === groupOf(st, p.id)) same++; } } front = nx; }
  if (!other) tally.alone++; else if (cont) { if (same) tally.sameGroup++; else tally.parting++; } else tally.floor++;
  if (from.some((rj: number) => p.tags[rj] & TAG.rift)) tally.again++;
};
for (const seed of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) {
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
}
const pc = (v: number) => (100 * v / tally.all).toFixed(0) + ' %';
console.log(`stretchings: ${tally.all} in all; with another plate's continent across the gap (a parting) ${pc(tally.parting)}; a continent of the same welded group across ${pc(tally.sameGroup)}; only sea floor across (an edge nibbled) ${pc(tally.floor)}; no other plate near ${pc(tally.alone)}; of crust stretched before ${pc(tally.again)}`);
