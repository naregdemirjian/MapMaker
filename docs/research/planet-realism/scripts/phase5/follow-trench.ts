// Follow every trench begun at a margin (the one-stretch rule) through time, by the plates' motions (not by the
// step's flags, which mark a trench cell only in the step its crust is consumed): what ends it.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`); sh.WELD.sector = Number(process.env.SECTOR ?? 2);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const ro = await import(`${R0}/src/planet/tectonics/reorganise.ts`);
for (const kv of (process.env.SUBD ?? 'founderChance=0,marginChance=1').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (ro.SUBDUCTION as any)[k] = Number(v); }
const AGES = [0, 5, 10, 20, 30, 45, 60, 80, 100];
type Row = { cells: number; own: number; ownClosing: number; rate: number; otherCont: number; seaClosing: number; seaOpening: number; seaAll: number; welded: number; turn: number };
type Ev = { q: number; p: number; t: number; cells0: number; w0: number[]; rows: Record<number, Row> };
let events: Ev[] = [];
const G = globalThis as any;
const measure = (state: any, ev: Ev): Row => {
  const { mesh, owner, ref, plates } = state, { n, xyz, nbrStart, nbr } = mesh;
  const q = plates[ev.q], gq = groupOf(state, ev.q), gp = groupOf(state, ev.p);
  const row: Row = { cells: 0, own: 0, ownClosing: 0, rate: 0, otherCont: 0, seaClosing: 0, seaOpening: 0, seaAll: 0, welded: gq === ev.q ? 0 : gq === gp ? 2 : 1, turn: 0 };
  const seenOwn = new Set<number>(), seenClose = new Set<number>();
  for (let c = 0; c < n; c++) {
    if (owner[c] !== ev.q) continue;
    row.cells++;
    const x = xyz[3 * c], y = xyz[3 * c + 1], z = xyz[3 * c + 2];
    for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) {
      const j = nbr[k], o = owner[j];
      if (o < 0 || o === ev.q) continue;
      const pl = plates[o], w = [q.omega[0] - pl.omega[0], q.omega[1] - pl.omega[1], q.omega[2] - pl.omega[2]];
      const v = [w[1] * z - w[2] * y, w[2] * x - w[0] * z, w[0] * y - w[1] * x];
      let nx = xyz[3 * j] - x, ny = xyz[3 * j + 1] - y, nz = xyz[3 * j + 2] - z; const nl = Math.hypot(nx, ny, nz);
      const closing = ((v[0] * nx + v[1] * ny + v[2] * nz) / nl) * 6371;   // km/Myr, q towards the neighbour
      if (pl.kind[ref[j]] === 2) {
        if (groupOf(state, o) === gp || o === ev.p) { if (!seenOwn.has(c)) { seenOwn.add(c); row.own++; row.rate += closing; } if (closing > 10 && !seenClose.has(c)) { seenClose.add(c); row.ownClosing++; } }
        else row.otherCont++;
      } else { row.seaAll++; if (closing > 10) row.seaClosing++; else if (closing < -10) row.seaOpening++; }
    }
  }
  row.rate = row.own ? row.rate / row.own : 0;
  const pp = plates[ev.p], w = [q.omega[0] - pp.omega[0], q.omega[1] - pp.omega[1], q.omega[2] - pp.omega[2]], l = Math.hypot(...w), l0 = Math.hypot(...ev.w0);
  row.turn = l > 0 && l0 > 0 ? (Math.acos(Math.max(-1, Math.min(1, (w[0] * ev.w0[0] + w[1] * ev.w0[1] + w[2] * ev.w0[2]) / (l * l0)))) * 180) / Math.PI : 0;
  return row;
};
G.__mmMargin = (state: any, p: any, q: any) => {
  let cells = 0; for (let c = 0; c < state.mesh.n; c++) if (state.owner[c] === q.id) cells++;
  events.push({ q: q.id, p: p.id, t: state.time, cells0: cells, w0: [q.omega[0] - p.omega[0], q.omega[1] - p.omega[1], q.omega[2] - p.omega[2]], rows: {} });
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
  all.push(...events.filter((e) => e.t >= 50));
}
const big = all.filter((e) => 0 in e.rows && e.rows[0].own >= 5);
console.log(`${all.length} trenches begun at margins on ${seeds.length} planets (after the first 50 Myr); ${big.length} with 5 or more cells beside their continent at birth, followed here; floor cut off ${(big.reduce((s, e) => s + e.cells0, 0) / big.length).toFixed(0)} cells`);
console.log('Myr after | followed | floor left | cells beside own continent | of them closing >10 km/Myr | mean closing rate there | trench alive (3+ cells closing), % | ended: floor used up, % | welded, % | no longer beside the continent, % | beside it but not closing, % | turn of its motion against the continent, deg | its edge at sea: closing %, opening %');
for (const a of AGES) {
  const evs = big.filter((e) => a in e.rows), rows = evs.map((e) => e.rows[a]);
  if (!rows.length) continue;
  const mean = (f: (r: Row) => number) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
  let alive = 0, used = 0, welded = 0, away = 0, still = 0;
  evs.forEach((e) => { const r = e.rows[a]; if (r.welded) welded++; else if (r.ownClosing >= 3) alive++; else if (r.cells < 0.15 * e.cells0) used++; else if (r.own < 3) away++; else still++; });
  const pc = (k: number) => ((100 * k) / rows.length).toFixed(0).padStart(4);
  const turnMid = rows.map((r) => r.turn).sort((x, y) => x - y)[rows.length >> 1];
  console.log(`${String(a).padStart(9)} | ${String(rows.length).padStart(4)} | ${mean((r) => r.cells).toFixed(0).padStart(4)} | ${mean((r) => r.own).toFixed(1).padStart(5)} | ${mean((r) => r.ownClosing).toFixed(1).padStart(5)} | ${mean((r) => r.rate).toFixed(0).padStart(4)} | ${pc(alive)} | ${pc(used)} | ${pc(welded)} | ${pc(away)} | ${pc(still)} | ${turnMid.toFixed(0).padStart(4)} | ${(100 * mean((r) => r.seaClosing) / Math.max(1e-9, mean((r) => r.seaAll))).toFixed(0)}, ${(100 * mean((r) => r.seaOpening) / Math.max(1e-9, mean((r) => r.seaAll))).toFixed(0)}`);
}
