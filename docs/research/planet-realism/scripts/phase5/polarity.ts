// Where sea floor goes down under sea floor: does one plate of a pair stay the one on top? For each pair of
// plates, in spans of 20 Myr, the cells consumed each way; the share that went the lesser way.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any;
let M = new Map<string, number[]>(); let total = 0, lesser = 0, both = 0, pairs = 0, oneWayThenOther = 0, seaSea = 0, contAbove = 0;
const last = new Map<number, number>();
G.__mmStep = (state: any) => {
  if (state.time < 100) return;
  const { owner, ref, plates, subducting, mesh } = state, span = Math.floor(state.time / 20);
  for (let c = 0; c < mesh.n; c++) {
    const lo = subducting[c], up = owner[c];
    if (lo < 0 || up < 0) continue;
    if (plates[up].kind[ref[c]] !== 1) { contAbove++; continue; }
    seaSea++;
    const a = Math.min(lo, up), b = Math.max(lo, up), key = `${a}:${b}:${span}`;
    let e = M.get(key); if (!e) M.set(key, (e = [0, 0]));
    e[lo === a ? 0 : 1]++;
  }
};
for (const seed of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) {
  M = new Map();
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  const dom = new Map<string, number>();
  for (const [key, e] of [...M.entries()].sort((x, y) => Number(x[0].split(':')[2]) - Number(y[0].split(':')[2]))) {
    if (e[0] + e[1] < 8) continue;
    pairs++; total += e[0] + e[1]; lesser += Math.min(e[0], e[1]); if (Math.min(e[0], e[1]) > 0.2 * (e[0] + e[1])) both++;
    const [a, b, s] = key.split(':'), pk = `${a}:${b}`, d = e[0] >= e[1] ? 0 : 1, prev = dom.get(pk + ':' + (Number(s) - 1));
    if (prev !== undefined && prev !== d) oneWayThenOther++;
    dom.set(pk + ':' + s, d);
  }
}
console.log(`cells of sea floor consumed under sea floor ${seaSea}, under continents ${contAbove}. Pairs of plates in spans of 20 Myr (8 cells or more): ${pairs}; of their cells ${((100 * lesser) / total).toFixed(0)} % went the lesser way; in ${((100 * both) / pairs).toFixed(0)} % of the spans over a fifth went each way; the plate on top changed from one span to the next in ${oneWayThenOther} of them`);
