// Phase 4 of the foundation plan: where a continent's high ground lies. For each land mass over 3 million km2 (at the
// foundation's cells): how far the middle of its high ground (weighted by height over 500 m) lies from the middle of
// its land, in the land mass's own radius (the radius of a circle of its area): 0 high ground in the middle, towards
// 1 at an edge. The Earth's great rivers cross continents from mountains at one edge.
//   node divide.ts earth | <seed> ...
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { sampleGrid } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const mesh = meshAt(5), n = mesh.n, X = mesh.xyz; let tot = 0; for (let c = 0; c < n; c++) tot += mesh.area[c];
const all: number[] = [], weighted: Array<[number, number]> = [];
for (const arg of process.argv.slice(2)) {
  let h: ArrayLike<number>;
  if (arg === 'earth') { const t = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b))); h = sampleGrid(mesh, t.data, 4096, 2048, 1); }
  else h = ((await new Pipeline(new LocalExecutor()).product('sea', newDefinition('earthlike', Number(arg)), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any).heights;
  const id = new Int32Array(n).fill(-1), out: string[] = [];
  for (let s = 0; s < n; s++) {
    if (id[s] >= 0 || !(h[s] > 0)) continue;
    const cells = [s], st = [s]; id[s] = s;
    while (st.length) { const c = st.pop()!; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (id[j] < 0 && h[j] > 0) { id[j] = s; st.push(j); cells.push(j); } } }
    let a = 0, w = 0; const C = [0, 0, 0], H = [0, 0, 0];
    for (const c of cells) { const ar = mesh.area[c], hi = Math.max(0, h[c] - 500) * ar; a += ar; w += hi; for (let k = 0; k < 3; k++) { C[k] += ar * X[3 * c + k]; H[k] += hi * X[3 * c + k]; } }
    const km2 = (a / tot) * 510.1e6;
    if (km2 < 3e6 || !(w > 0)) continue;
    const cl = Math.hypot(C[0], C[1], C[2]), hl = Math.hypot(H[0], H[1], H[2]);
    const ang = Math.acos(Math.max(-1, Math.min(1, (C[0] * H[0] + C[1] * H[1] + C[2] * H[2]) / (cl * hl))));
    const off = (ang * 6371) / Math.sqrt(km2 / Math.PI);
    all.push(off); weighted.push([off, km2]); out.push(`${(km2 / 1e6).toFixed(0)} M km2: ${off.toFixed(2)}`);
  }
  if (process.argv.length <= 4) console.log(`${arg}: ${out.join('; ')}`);
}
all.sort((a, b) => a - b); weighted.sort((a, b) => a[0] - b[0]);
const W = weighted.reduce((s, v) => s + v[1], 0); let acc = 0, wm = 0; for (const [o, k] of weighted) { acc += k; if (acc >= W / 2) { wm = o; break; } }
console.log(`${all.length} land masses over 3 M km2: the high ground's middle from the land's middle, in the land's radius: middle ${all[Math.floor(all.length / 2)].toFixed(2)} (by area ${wm.toFixed(2)}); under 0.2: ${all.filter((v) => v < 0.2).length}, over 0.4: ${all.filter((v) => v > 0.4).length}`);
