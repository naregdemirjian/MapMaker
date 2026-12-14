// What ends the feeding of an arc. Every 5 Myr of a history's last 300 Myr: the pieces of crust (a plate's own
// cells) that stand on the plate above where sea floor goes down, with sea floor or arc crust themselves. Each is
// looked for again 5, 10, 20 and 40 Myr later: still above a trench, or what has become of it.
// Needs the hooks of arc-budget.patch (`__mmStep`, `__mmSeeds`).   [WELD=...] [SEEDS=...] MM_ROOT=<copy> node arc-life.ts
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const { groupOf } = await import(`${R0}/src/planet/tectonics/state.ts`);
const { CRUST } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const sh = await import(`${R0}/src/planet/tectonics/shape.ts`);
for (const kv of (process.env.WELD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in sh.WELD)) throw new Error(`No WELD setting ${k}`); (sh.WELD as any)[k] = Number(v); }
{ const re = await import(`${R0}/src/planet/tectonics/reorganise.ts`); for (const kv of (process.env.SUBD ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (!(k in re.SUBDUCTION)) throw new Error(`No SUBD setting ${k}`); (re.SUBDUCTION as any)[k] = Number(v); } }
const G = globalThis as any;
// (CONT=1: the pieces of continent above a trench instead: what ends a trench at a continent's edge, D331.)
const CONT = process.env.CONT === '1';
type Snap = { t: number; n: number; owner: Int32Array; ref: Int32Array; seed: Int32Array; kind: Uint8Array; group: Int32Array; born: number[]; member: Map<number, Uint8Array>; bnd: Uint8Array; contAcross: Uint8Array; pg: number[]; why: string[]; age: Float32Array };
let snaps: Snap[] = [], lastT = -1e9, seedsNow: Int32Array | null = null, M: any = null;
G.__bk = {}; G.__mmSeeds = (_state: any, seeds: Int32Array) => { seedsNow = seeds; };
G.__mmStep = (state: any) => {
  if (state.time < 200 || state.time - lastT < 5 || !seedsNow) return;
  lastT = state.time;
  const { mesh, owner, ref, plates } = state, n = mesh.n, { nbrStart, nbr } = mesh; M = mesh;
  const kind = new Uint8Array(n), group = new Int32Array(n).fill(-1), bnd = new Uint8Array(n), contAcross = new Uint8Array(n);
  for (let c = 0; c < n; c++) if (owner[c] >= 0) { kind[c] = plates[owner[c]].kind[ref[c]]; group[c] = groupOf(state, owner[c]); }
  for (let c = 0; c < n; c++) for (let k = nbrStart[c]; k < nbrStart[c + 1]; k++) { const j = nbr[k]; if (group[j] !== group[c]) { bnd[c] = 1; if (kind[j] === CRUST.continental) contAcross[c] = 1; } }
  const member = new Map<number, Uint8Array>(); for (const p of plates) member.set(p.id, Uint8Array.from(p.member));
  snaps.push({ t: state.time, n, owner: Int32Array.from(owner), ref: Int32Array.from(ref), seed: Int32Array.from(seedsNow), kind, group, born: state.born.slice(), member, bnd, contAcross, age: Float32Array.from({ length: n }, (_, c) => (owner[c] >= 0 ? plates[owner[c]].age[ref[c]] : 0)), pg: plates.map((p: any) => groupOf(state, p.id)), why: plates.map((p: any) => (G.__bk?.[p.id] ?? 'first') + (state.weldTime[p.id] === -1 || state.weldTime[p.id] === -Infinity ? ' captured' : '')) });
};
const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number), LAGS = [5, 10, 20, 40];
const NAMES = ['still above a trench', 'gone down', 'now on the plate going down (sides changed)', 'at a boundary that no longer closes', 'a continent has come against it', 'inside a plate: the plate that went down now moves as one with it', 'covered by another plate', 'inside a plate: other (new floor before it, or another plate welded on)'];
const inside = new Map<string, number>(), in7 = new Map<string, number>();
const tally = LAGS.map(() => NAMES.map(() => 0)), total = LAGS.map(() => 0);
for (const seed of seeds) {
  snaps = []; lastT = -1e9; seedsNow = null;
  await new Pipeline(new LocalExecutor()).product('tectonics', newDefinition('earthlike', seed), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true });
  // Each snapshot: where every piece (plate, own cell) lies.
  const where = snaps.map((s) => { const m = new Map<number, number>(); for (let c = 0; c < s.n; c++) if (s.owner[c] >= 0) m.set(s.owner[c] * s.n + s.ref[c], c); return m; });
  const byRef = snaps.map((s) => { const m = new Map<number, number[]>(); for (let c = 0; c < s.n; c++) if (s.owner[c] >= 0) { const a = m.get(s.ref[c]); if (a) a.push(c); else m.set(s.ref[c], [c]); } return m; });
  for (let i = 0; i < snaps.length; i++) {
    const s = snaps[i];
    for (let li = 0; li < LAGS.length; li++) {
      const j = snaps.findIndex((x) => Math.abs(x.t - (s.t + LAGS[li])) < 2.5); if (j < 0) continue;
      const u = snaps[j];
      for (let c = 0; c < s.n; c++) {
        if (s.seed[c] < 0 || (s.kind[c] === CRUST.continental) !== CONT) continue;
        const p = s.owner[c], r = s.ref[c]; total[li]++;
        // The same piece later: on the same plate, or on a plate born since (split off it).
        let c2 = where[j].get(p * s.n + r) ?? -1, alive = !!u.member.get(p)?.[r];
        if (c2 < 0) for (const x of byRef[j].get(r) ?? []) if (u.born[u.owner[x]] > s.t) { c2 = x; alive = true; break; }
        if (c2 < 0 && !alive) for (const [id, m] of u.member) if (m[r] && u.born[id] > s.t) { alive = true; break; }
        let what: number;
        if (c2 < 0) what = alive ? 6 : 1;
        else if (u.seed[c2] >= 0) what = 0;
        else if (!u.bnd[c2]) { const b = s.seed[c]; what = u.born[b] <= s.t && u.pg[b] === u.pg[u.owner[c2]] ? 5 : 7; if (what === 7) { let young = false, other = false, sea = false; for (let k = M.nbrStart[c2]; k < M.nbrStart[c2 + 1]; k++) { const x = M.nbr[k]; if (u.kind[x] === CRUST.continental) continue; sea = true; if (u.age[x] <= LAGS[li] + 3) young = true; else if (u.owner[x] !== u.owner[c2]) other = true; } const k2 = `${LAGS[li]} Myr: ` + (young ? 'floor made since lies before it' : other ? 'older floor of another plate welded to its own' : sea ? 'older floor or arc of its own plate before it' : 'continent all round it'); in7.set(k2, (in7.get(k2) ?? 0) + 100 / 1); } if (what === 5 && li === 3) { const k = `the plate that went down: ${u.why[b]}`; inside.set(k, (inside.get(k) ?? 0) + 1); } }
        else if (u.contAcross[c2]) what = 4;
        else { let flipped = false; for (let k = M.nbrStart[c2]; k < M.nbrStart[c2 + 1]; k++) { const x = M.nbr[k]; if (u.seed[x] === u.owner[c2]) flipped = true; }
          what = flipped ? 2 : 3; }
        tally[li][what]++;
      }
    }
  }
}
console.log(`${seeds.length} planets, the last 300 Myr: pieces of sea floor or arc above a trench, and what they are later (% of the pieces)`);
for (let li = 0; li < LAGS.length; li++) console.log(`  ${String(LAGS[li]).padStart(2)} Myr later: ` + NAMES.map((nm, k) => `${nm} ${(100 * tally[li][k] / Math.max(1, total[li])).toFixed(0)}`).join('; '));

console.log('after 40 Myr, those inside a plate with the plate that went down: ' + [...inside].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / Math.max(1, total[3])).toFixed(0)}`).join('; '));
console.log('inside a plate, other (% of the pieces): ' + [...in7].sort().map(([k, v]) => `${k} ${(v / Math.max(1, total[LAGS.indexOf(parseInt(k))])).toFixed(1)}`).join('; '));
