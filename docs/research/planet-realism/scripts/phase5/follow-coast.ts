// Follow the PLACE of every trench begun at a margin: the stretch of the continent's coast it was begun at.
// At each age: what lies beside those coast cells, and is sea floor going down there (by the plates' motions).
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); sh.WELD.sector = Number(process.env.SECTOR ?? 2);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const ro = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
for (const kv of (process.env.SUBD ?? 'founderChance=0,marginChance=1').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (ro.SUBDUCTION as any)[k] = Number(v); }
const AGES = [0, 5, 10, 20, 30, 45, 60, 80, 100, 150];
// per coast cell of the stretch: 0 lost (no longer the plate's continent, or inland), 1 its own floor beside it,
// 2 floor of q closing, 3 floor of another plate closing, 4 another plate's floor not closing (sliding, or slow), 5 opening, 6 another continent
type Ev = { q: number; p: number; t: number; S: Set<number>; rows: Record<number, number[]> };
let events: Ev[] = [];
const G = globalThis as any;
const measure = (state: any, ev: Ev): number[] => {
  const { mesh, owner, ref, plates } = state, { n, xyz, nbrStart, nbr } = mesh;
  const out = [0, 0, 0, 0, 0, 0, 0], p = plates[ev.p];
  const seen = new Set<number>();
  for (let j = 0; j < n; j++) {
    if (owner[j] !== ev.p || !ev.S.has(ref[j]) || seen.has(ref[j]) || p.kind[ref[j]] !== 2) continue;
    seen.add(ref[j]);
    const x = xyz[3 * j], y = xyz[3 * j + 1], z = xyz[3 * j + 2];
    let best = -1, bestRate = 0;
    for (let k = nbrStart[j]; k < nbrStart[j + 1]; k++) {
      const c = nbr[k], o = owner[c];
      if (o < 0) continue;
      const pl = plates[o];
      if (o === ev.p) { if (pl.kind[ref[c]] !== 2 && best < 1) best = 1; continue; }
      if (pl.kind[ref[c]] === 2) { if (best < 1) best = 6; continue; }
      const w = [pl.omega[0] - p.omega[0], pl.omega[1] - p.omega[1], pl.omega[2] - p.omega[2]];
      const v = [w[1] * z - w[2] * y, w[2] * x - w[0] * z, w[0] * y - w[1] * x];
      const nx = x - xyz[3 * c], ny = y - xyz[3 * c + 1], nz = z - xyz[3 * c + 2], nl = Math.hypot(nx, ny, nz);
      const closing = ((v[0] * nx + v[1] * ny + v[2] * nz) / nl) * 6371;
      const kind = closing > 10 ? (o === ev.q ? 2 : 3) : closing < -10 ? 5 : 4;
      const rank = (k2: number) => (k2 === 2 || k2 === 3 ? 9 : k2 === 4 ? 5 : k2 === 5 ? 4 : k2 === 1 ? 3 : k2 === 6 ? 2 : 0);
      if (rank(kind) > rank(best)) { best = kind; bestRate = closing; }
    }
    out[best < 0 ? 0 : best]++;
  }
  out[0] += ev.S.size - seen.size;
  return out;
};
G.__mmMargin = (state: any, p: any, q: any) => {
  const { mesh, owner, ref } = state, S = new Set<number>();
  for (let c = 0; c < mesh.n; c++) {
    if (owner[c] !== q.id) continue;
    for (let k = mesh.nbrStart[c]; k < mesh.nbrStart[c + 1]; k++) { const j = mesh.nbr[k]; if (owner[j] === p.id && p.kind[ref[j]] === 2) S.add(ref[j]); }
  }
  events.push({ q: q.id, p: p.id, t: state.time, S, rows: {} });
};
G.__mmStep = (state: any) => {
  for (const ev of events) {
    const age = state.time - ev.t, bin = AGES.find((a) => age >= a && !(a in ev.rows));
    if (bin === undefined) continue;
    ev.rows[bin] = measure(state, ev);
  }
};
const all: Ev[] = [];
const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
for (const seed of seeds) {
  events = [];
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  all.push(...events.filter((e) => e.t >= 50 && e.S.size >= 5));
}
console.log(`${all.length} stretches of coast where a trench was begun (5 or more cells; ${(all.reduce((s, e) => s + e.S.size, 0) / all.length).toFixed(1)} cells in the middle), ${seeds.length} planets`);
console.log('Myr after | followed | of the stretch\'s coast cells, %: the cut-off floor going down | another plate\'s floor going down | other floor beside, not closing | opening | the continent\'s own floor again | another continent | lost');
for (const a of AGES) {
  const rows = all.filter((e) => a in e.rows).map((e) => e.rows[a]);
  if (!rows.length) continue;
  const tot = rows.reduce((s, r) => s + r.reduce((x, y) => x + y, 0), 0), sum = (k: number) => ((100 * rows.reduce((s, r) => s + r[k], 0)) / tot).toFixed(0).padStart(5);
  console.log(`${String(a).padStart(9)} | ${String(rows.length).padStart(4)} | ${sum(2)} | ${sum(3)} | ${sum(4)} | ${sum(5)} | ${sum(1)} | ${sum(6)} | ${sum(0)}`);
}
