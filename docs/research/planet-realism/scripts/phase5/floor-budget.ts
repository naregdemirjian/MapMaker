// The cut-off floor's budget over its first 40 Myr: how many cells went down where, how many it gained.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); sh.WELD.sector = Number(process.env.SECTOR ?? 3);
const ro = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
for (const kv of (process.env.SUBD ?? 'founderChance=0,marginChance=1').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (ro.SUBDUCTION as any)[k] = Number(v); }
const SPAN = Number(process.env.SPAN ?? 40);
type Ev = { q: number; p: number; t: number; cells0: number; last: number; ownCont: number; ownSea: number; otherCont: number; otherSea: number; end: number; done: boolean; overOther: number };
let events: Ev[] = [];
const G = globalThis as any; const K = [0, 0, 0, 0, 0, 0];
const count = (state: any, id: number) => { let k = 0; for (let c = 0; c < state.mesh.n; c++) if (state.owner[c] === id) k++; return k; };
G.__mmMargin = (state: any, p: any, q: any) => { const k = count(state, q.id); events.push({ q: q.id, p: p.id, t: state.time, cells0: k, last: k, ownCont: 0, ownSea: 0, otherCont: 0, otherSea: 0, end: k, done: false, overOther: 0 }); };
G.__mmStep = (state: any) => {
  const live = events.filter((e) => !e.done);
  if (!live.length) return;
  const byQ = new Map<number, Ev>(); for (const e of live) byQ.set(e.q, e);
  const { owner, ref, plates, subducting, mesh } = state;
  for (let c = 0; c < mesh.n; c++) {
    const s = subducting[c];
    if (s >= 0 && byQ.has(s)) {
      const e = byQ.get(s)!, o = owner[c];
      if (o < 0) continue;
      const cont = plates[o].kind[ref[c]] === 2, own = o === e.p || groupOf(state, o) === groupOf(state, e.p);
      if (own && !cont) {
        let beside = false; for (let k = mesh.nbrStart[c]; k < mesh.nbrStart[c + 1]; k++) { const j = mesh.nbr[k]; if (owner[j] >= 0 && plates[owner[j]].kind[ref[j]] === 2) beside = true; }
        const young = plates[o].age[ref[c]] < state.time - e.t + 1;
        K[(beside ? 0 : 2) + (young ? 0 : 1)]++; if (o === e.p) K[4]++; else K[5]++;
      }
      if (own) { if (cont) e.ownCont++; else e.ownSea++; } else if (cont) e.otherCont++; else e.otherSea++;
    }
    if (s >= 0 && byQ.has(owner[c])) byQ.get(owner[c])!.overOther++;
  }
  for (const e of live) if (state.time - e.t >= SPAN) { e.done = true; e.end = count(state, e.q); }
};
const all: Ev[] = [];
const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
for (const seed of seeds) {
  events = [];
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  all.push(...events.filter((e) => e.t >= 50 && e.done));
}
const m = (f: (e: Ev) => number) => (all.reduce((s, e) => s + f(e), 0) / all.length).toFixed(1);
console.log(`${all.length} floors cut off at margins, over their first ${SPAN} Myr, cells each (a cell 240 km across): at birth ${m((e) => e.cells0)}, at the end ${m((e) => e.end)}`);
console.log(`  went down under: its own continent ${m((e) => e.ownCont)}; its own continent's plate's sea floor ${m((e) => e.ownSea)}; other continents ${m((e) => e.otherCont)}; other plates' sea floor ${m((e) => e.otherSea)}`);
console.log(`  gained (new floor, and other): ${m((e) => e.end - e.cells0 + e.ownCont + e.ownSea + e.otherCont + e.otherSea)}; cells of others that went down under it: ${m((e) => e.overOther)}`);

console.log(`  the floor of its continent's plate it went under: beside the continent and made since the trench began ${K[0]}, beside the continent and older ${K[1]}; away from the continent, made since ${K[2]}, older ${K[3]}; the plate above the continent's own ${K[4]}, one welded to it ${K[5]}`);
