// Where the sea floor over 150 Myr old lies today: on what kind of plate, how far from its own continent's coast
// and from any plate boundary, and whether its plate is going down anywhere.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const G = globalThis as any; let S: any = null; G.__mmStep = (st: any) => { S = st; };
const K = { all: 0, old: 0, contPlate: 0, nearCoast: 0, oceanPlate: 0, farBoundary: 0, groupHasTrench: 0, welded: 0 };
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
for (const seed of seeds) {
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const st = S, { mesh, owner, ref, plates } = st, { n, nbrStart, nbr } = mesh;
  const cont = (c: number) => owner[c] >= 0 && plates[owner[c]].kind[ref[c]] === 2;
  const ring = (seed: (c: number) => boolean, same: boolean, rings: number) => { const d = new Int32Array(n).fill(99); let f: number[] = []; for (let c = 0; c < n; c++) if (seed(c)) { d[c] = 0; f.push(c); } for (let r = 1; r <= rings; r++) { const nx: number[] = []; for (const c of f) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (d[j] > r && (!same || groupOf(st, owner[j]) === groupOf(st, owner[c]))) { d[j] = r; nx.push(j); } } f = nx; } return d; };
  const dCoast = ring(cont, true, 4);
  const dBound = ring((c) => { for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) if (groupOf(st, owner[nbr[k]]) !== groupOf(st, owner[c])) return true; return false; }, false, 4);
  const hasCont = new Set<number>(), trenchG = new Set<number>(), members = new Map<number, Set<number>>();
  for (let c = 0; c < n; c++) { const g = groupOf(st, owner[c]); if (cont(c)) hasCont.add(g); if (st.trench[c]) trenchG.add(g); if (!members.has(g)) members.set(g, new Set()); members.get(g)!.add(owner[c]); }
  // (the trench marks flicker: gather them over the polarity memory instead: plates that are below in some pair)
  for (const [key, e] of st.polarity) { const a = Math.floor(key / 4096), b = key % 4096, lower = e[0] === a ? b : a; if (st.time - e[1] <= 30) trenchG.add(groupOf(st, lower)); }
  for (let c = 0; c < n; c++) {
    const o = owner[c]; if (o < 0 || plates[o].kind[ref[c]] !== 1) continue;
    K.all++; if (plates[o].age[ref[c]] < 150) continue;
    K.old++; const g = groupOf(st, o);
    if (hasCont.has(g)) { K.contPlate++; if (dCoast[c] <= 4) K.nearCoast++; } else K.oceanPlate++;
    if (dBound[c] > 4) K.farBoundary++;
    if (trenchG.has(g)) K.groupHasTrench++;
    if ((members.get(g)?.size ?? 1) > 1) K.welded++;
  }
}
const pc = (k: number) => ((100 * k) / K.old).toFixed(0);
console.log(`${seeds.length} planets: sea floor over 150 Myr old is ${((100 * K.old) / K.all).toFixed(0)} % of the sea floor. Of it: on a plate (what moves as one) that carries a continent ${pc(K.contPlate)} % (within 1,000 km of that continent's coast ${pc(K.nearCoast)} %), on a plate of sea floor alone ${pc(K.oceanPlate)} %; over 1,000 km from any plate boundary ${pc(K.farBoundary)} %; on a plate that goes down under another somewhere ${pc(K.groupHasTrench)} %; on a plate of several welded ${pc(K.welded)} %`);
