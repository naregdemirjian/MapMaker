// Follow every strip of arc that comes away from its plate (the trial `backarc`): what becomes of it and of the sea behind it.
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? 'backarc=0.5').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (sh.WELD as any)[k] = Number(v); }
const AGES = [5, 15, 30, 50, 80];
type Ev = { q: number; p: number; t: number; run: number; cells0: number; cont0: number; rows: Record<number, number[]> };
let events: Ev[] = []; const G = globalThis as any;
G.__mmBack = (state: any, p: any, q: any, run: number, strip: number) => { let cont = 0; for (let r = 0; r < state.mesh.n; r++) if (q.member[r] && q.kind[r] === 2) cont++; events.push({ q: q.id, p: p.id, t: state.time, run, cells0: strip, cont0: cont, rows: {} }); };
G.__mmStep = (state: any) => {
  for (const ev of events) {
    const age = state.time - ev.t, bin = AGES.find((a) => age >= a && !(a in ev.rows));
    if (bin === undefined) continue;
    const { mesh, owner, ref, plates } = state, { n, nbrStart, nbr } = mesh; const q = plates[ev.q];
    let cells = 0, behind = 0; const near = new Set<number>();
    for (let c = 0; c < n; c++) if (owner[c] === ev.q) { cells++; near.add(c); }
    let front = [...near];
    for (let r = 0; r < 4; r++) { const nx: number[] = []; for (const c of front) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (!near.has(j)) { near.add(j); nx.push(j); } } front = nx; }
    for (const c of near) { const o = owner[c]; if (o < 0) continue; const pl = plates[o]; if (pl.kind[ref[c]] === 1 && pl.age[ref[c]] <= age + 0.5 && (o === ev.q || groupOf(state, o) === groupOf(state, ev.p))) behind++; }
    const gq = groupOf(state, ev.q), gp = groupOf(state, ev.p);
    const w = [q.omega[0] - plates[ev.p].omega[0], q.omega[1] - plates[ev.p].omega[1], q.omega[2] - plates[ev.p].omega[2]];
    ev.rows[bin] = [cells / ev.cells0, behind, gq === ev.q ? 0 : gq === gp ? 1 : 2, Math.hypot(...w) * 6371];
  }
};
const all: Ev[] = []; const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
for (const seed of seeds) { events = []; await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true }); all.push(...events.filter((e) => e.t > 50)); }
console.log(`${all.length} arcs came away on ${seeds.length} planets (after the first 50 Myr): along ${(all.reduce((s, e) => s + e.run, 0) / Math.max(1, all.length)).toFixed(0)} cells of trench in the mean, ${(all.reduce((s, e) => s + e.cells0, 0) / Math.max(1, all.length)).toFixed(0)} cells each, ${(all.reduce((s, e) => s + e.cont0, 0) / Math.max(1, all.length)).toFixed(0)} of them continent`);
console.log('Myr after | followed | cells left of the strip | cells of new floor behind it (within 4 cells) | alone, % | welded back to its plate, % | welded to another, % | speed against its plate, km/Myr');
for (const a of AGES) { const rows = all.filter((e) => a in e.rows).map((e) => e.rows[a]); if (!rows.length) continue; const m = (k: number) => rows.reduce((s, r) => s + r[k], 0) / rows.length; const pc = (v: number) => ((100 * rows.filter((r) => r[2] === v).length) / rows.length).toFixed(0);
  console.log(`${String(a).padStart(9)} | ${String(rows.length).padStart(4)} | ${m(0).toFixed(2)} | ${m(1).toFixed(1)} | ${pc(0)} | ${pc(1)} | ${pc(2)} | ${m(3).toFixed(0)}`); }
