// D332: maps of the cells through time, with the trenches at continents' edges and the new crust made near them.
//   [WELD=...] SEED=1 FROM=300 TO=360 EVERY=10 MM_ROOT=<copy with the hooks> node edge-map.ts <out.json>
// (the hooks: trench-trials.patch and edge-floor-hook.patch; the picture: edge-map.py <out.json> <out.jpg> [lon0 lon1 lat0 lat1])
import { writeFileSync } from 'node:fs';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { CRUST } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); (sh.WELD as any)[k] = Number(v); }
const G = globalThis as any, FROM = Number(process.env.FROM ?? 300), TO = Number(process.env.TO ?? 360), EVERY = Number(process.env.EVERY ?? 10);
let lastT = new Map<number, Float32Array>(), lastLow = new Map<number, Int32Array>(), seedsNow: Int32Array | null = null, nextShot = FROM;
let events: number[][] = [];
const shots: any[] = [];
G.__mmSeeds = (state: any, seeds: Int32Array) => {
  seedsNow = seeds;
  const { owner, ref, plates, mesh } = state;
  for (let c = 0; c < mesh.n; c++) {
    if (seeds[c] < 0 || owner[c] < 0) continue;
    const p = plates[owner[c]], r = ref[c];
    if (p.kind[r] !== CRUST.continental) continue;
    let a = lastT.get(p.id); if (!a) { a = new Float32Array(mesh.n).fill(-1e9); lastT.set(p.id, a); lastLow.set(p.id, new Int32Array(mesh.n).fill(-1)); }
    a[r] = state.time; lastLow.get(p.id)![r] = seeds[c];
  }
};
G.__mmNew = (state: any, pid: number, r: number, c: number, cls: number, other: number) => {
  if (state.time < FROM - EVERY) return;
  const { mesh, plates } = state, { nbrStart, nbr } = mesh, p = plates[pid], T = lastT.get(pid);
  let best = -1e9, low = -1;
  if (T) for (let k = nbrStart[r]; k < nbrStart[r + 1]; k++) {
    const r1 = nbr[k];
    if (p.member[r1] && p.kind[r1] === CRUST.continental && T[r1] > best) { best = T[r1]; low = lastLow.get(pid)![r1]; }
    for (let e = nbrStart[r1]; e < nbrStart[r1 + 1]; e++) { const r2 = nbr[e]; if (p.member[r2] && p.kind[r2] === CRUST.continental && T[r2] > best) { best = T[r2]; low = lastLow.get(pid)![r2]; } }
  }
  const near = state.time - best <= 20;
  events.push([c, cls, near ? (other === low ? 2 : 1) : 0, pid, r]);
};
G.__mmStep = (state: any) => {
  if (state.time < nextShot || state.time > TO + 1) return;
  nextShot += EVERY;
  const { mesh, owner, ref, plates } = state, n = mesh.n;
  const o = new Array(n), k = new Array(n), g = new Array(n), age = new Array(n), th = new Array(n), sd = new Array(n);
  for (let c = 0; c < n; c++) { const p = owner[c] >= 0 ? plates[owner[c]] : null; o[c] = owner[c]; g[c] = p ? groupOf(state, p.id) : -1; k[c] = p ? p.kind[ref[c]] : 0; age[c] = p ? Math.round(p.age[ref[c]]) : 0; th[c] = p ? Math.round(p.thickness[ref[c]]) : 0; sd[c] = seedsNow ? seedsNow[c] : -1; }
  // Where each event's piece lies now.
  const where = new Map<number, number>(); for (let c = 0; c < n; c++) if (owner[c] >= 0) where.set(owner[c] * n + ref[c], c);
  shots.push({ t: Math.round(state.time), owner: o, group: g, kind: k, age, thick: th, seed: sd, events: events.map((e) => [where.get(e[3] * n + e[4]) ?? e[0], e[1], e[2]]) });
  events = [];
  if (shots.length === 1) (shots[0] as any).lat = Array.from(mesh.lat as Float32Array, (x: number) => +(x * 180 / Math.PI).toFixed(2)), (shots[0] as any).lon = Array.from(mesh.lon as Float32Array, (x: number) => +(x * 180 / Math.PI).toFixed(2));
};
await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', Number(process.env.SEED ?? 1)), { level: 5, durationMyr: Math.min(500, TO + 5), frameEveryMyr: 25, sea: true });
writeFileSync(process.argv[2], JSON.stringify(shots));
console.log(`${shots.length} shots`);
