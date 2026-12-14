// D332: where is the new sea floor laid that comes to lie before a continent's edge which stood above a trench?
// In every step of a history (after its first 100 Myr): each piece of continent above a trench is remembered (its
// plate, its own cell, the time, the plate going down). Every cell of new crust made is then asked: does a piece of
// continent of its own plate, above a trench within the last 20 Myr, lie within two cells of it? If so it is new
// floor before a continent's edge. Counted by what the plates round the new cell do (part, close, slide, move as
// one), by how long ago the edge was above a trench, by whether the motions were set anew since, and by whether the
// plate on the other side is the one that went down there.
// Needs the hooks `__mmSeeds`, `__mmStep` (trench-trials.patch) and `__mmNew` (edge-floor-hook.patch, on that copy).   [WELD=...] [SEEDS=...] MM_ROOT=<copy> node edge-floor.ts
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { CRUST } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any;
const CLASS = ['?', 'the plates part', 'the plates close', 'the plates slide', 'two plates that move as one', 'one plate all round', 'no motion read', 'a hole filled as before'];
const KM2 = 6371 * 6371;
let lastT = new Map<number, Float32Array>(), lastLow = new Map<number, Int32Array>();
let reorgT = -1e9, nextSeen = -1, myr = 0, t0 = -1;
const all: Record<string, number> = {}, edge: Record<string, number> = {}, lag: Record<string, number> = {}, reset: Record<string, number> = {}, who: Record<string, number> = {}, obl: Record<string, number> = {}, kindNew: Record<string, number> = {};
const add = (o: Record<string, number>, k: string, v: number) => { o[k] = (o[k] ?? 0) + v; };
G.__mmSeeds = (state: any, seeds: Int32Array) => {
  if (state.time < 80) return;
  const { owner, ref, plates, mesh } = state;
  for (let c = 0; c < mesh.n; c++) {
    if (seeds[c] < 0 || owner[c] < 0) continue;
    const p = plates[owner[c]], r = ref[c];
    if (p.kind[r] !== CRUST.continental) continue;
    let a = lastT.get(p.id); if (!a) { a = new Float32Array(mesh.n).fill(-1e9); lastT.set(p.id, a); lastLow.set(p.id, new Int32Array(mesh.n).fill(-1)); }
    a[r] = state.time; lastLow.get(p.id)![r] = seeds[c];
  }
};
G.__mmStep = (state: any) => {
  if (state.nextReorganisation !== nextSeen) { if (nextSeen >= 0) reorgT = state.time; nextSeen = state.nextReorganisation; }
  // A plate split in two: the new plate's pieces keep their own cells' numbers; hand the memory on.
  for (const p of state.plates) if (!lastT.has(p.id) && state.born[p.id] >= state.time - 1.5) {
    let from = -1; for (const [id, a] of lastT) { let hit = 0; for (let r = 0; r < state.mesh.n; r += 7) if (p.member[r] && a[r] > -1e8) hit++; if (hit > 0) { from = id; break; } }
    if (from >= 0) { lastT.set(p.id, Float32Array.from(lastT.get(from)!)); lastLow.set(p.id, Int32Array.from(lastLow.get(from)!)); }
  }
  if (state.time >= 100) { if (t0 < 0) t0 = state.time; myr = state.time - t0; }
};
G.__mmNew = (state: any, pid: number, r: number, c: number, cls: number, other: number, opening: number, speed: number) => {
  if (state.time < 100) return;
  const { mesh, plates } = state, { nbrStart, nbr } = mesh, p = plates[pid], a = mesh.area[c] * KM2;
  add(all, CLASS[cls], a);
  add(kindNew, `${CLASS[cls]}: ${p.kind[r] === CRUST.continental ? 'stretched continent' : 'sea floor'}`, a);
  const T = lastT.get(pid); if (!T) return;
  // A piece of continent of this plate within two cells, above a trench in the last 20 Myr.
  let best = -1e9, low = -1;
  for (let k = nbrStart[r]; k < nbrStart[r + 1]; k++) {
    const r1 = nbr[k];
    if (p.member[r1] && p.kind[r1] === CRUST.continental && T[r1] > best) { best = T[r1]; low = lastLow.get(pid)![r1]; }
    for (let e = nbrStart[r1]; e < nbrStart[r1 + 1]; e++) { const r2 = nbr[e]; if (p.member[r2] && p.kind[r2] === CRUST.continental && T[r2] > best) { best = T[r2]; low = lastLow.get(pid)![r2]; } }
  }
  const since = state.time - best;
  if (since > 20) return;
  add(edge, CLASS[cls], a);
  add(lag, since <= 1.5 ? 'above a trench in this step or the last' : since <= 5 ? '2 to 5 Myr ago' : '5 to 20 Myr ago', a);
  add(reset, reorgT > best ? 'the motions were set anew since' : 'no change of motions since', a);
  const same = other === low, born = other >= 0 && state.born[other] > best;
  add(who, other < 0 ? 'no other plate beside' : same ? 'the other plate is the one that went down there' : born ? 'the other plate was made since' : groupOf(state, other) === groupOf(state, pid) ? 'the other plate moves as one with it' : 'another plate, older', a);
  if (cls === 1) add(obl, opening > 0.7 * speed ? 'parting squarely (over 0.7 of the speed)' : 'parting slantwise (0.25 to 0.7)', a);
};
const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
let total = 0;
for (const seed of seeds) {
  lastT = new Map(); lastLow = new Map(); reorgT = -1e9; nextSeen = -1; t0 = -1;
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  total += myr;
}
const show = (title: string, o: Record<string, number>, of?: number) => { const t = of ?? Object.values(o).reduce((s, x) => s + x, 0); console.log(`\n${title}`); for (const [k, v] of Object.entries(o).sort((x, y) => y[1] - x[1])) console.log(`   ${k.padEnd(52)} ${(v / total / 1e6).toFixed(3)} million km² a Myr  ${(100 * v / t).toFixed(0).padStart(3)} %`); };
console.log(`${seeds.length} planets, ${total.toFixed(0)} Myr in all`);
show('All new crust made, by what the plates round the cell do', all);
show('The same, by what is made', kindNew);
const E = Object.values(edge).reduce((s, x) => s + x, 0), A = Object.values(all).reduce((s, x) => s + x, 0);
console.log(`\nNew crust within two cells of a piece of continent that stood above a trench in the last 20 Myr: ${(E / total / 1e6).toFixed(3)} million km² a Myr (${(100 * E / A).toFixed(1)} % of all new crust)`);
show('  by what the plates do', edge); show('  by how long ago the edge was above a trench', lag); show('  by whether the motions changed', reset); show('  by the plate on the other side', who); show('  of that made where plates part', obl);
