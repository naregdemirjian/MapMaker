// Phase 4 of the foundation plan: how high the land stands by its distance from the sea, at the foundation's cells
// (240 km): the middle height of the land in each belt, and how much of the land far inland is low (under 300 m).
// A continent that rises steadily inland sheds its water outward in many rivers; one with low land far inland
// gathers it into few (the Amazon's, the Mississippi's, West Siberia's and the Congo's lowlands).
//   node inland.ts earth | <seed> ...
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { sampleGrid } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const mesh = meshAt(5), n = mesh.n, STEPS = [[0, 1], [2, 3], [4, 6], [7, 99]], NAMES = ['to 360 km', '360 to 840', '840 to 1,560', 'beyond 1,560'];
const rows: number[][] = [];
const med = (v: number[]) => { if (!v.length) return NaN; v.sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
for (const arg of process.argv.slice(2)) {
  let h: ArrayLike<number>;
  if (arg === 'earth') { const t = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b))); h = sampleGrid(mesh, t.data, 4096, 2048, 1); }
  else h = ((await new Pipeline(new LocalExecutor()).product('sea', newDefinition('earthlike', Number(arg)), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any).heights;
  const land = (c: number) => h[c] > 0 && mesh.lat[c] > (-60 * Math.PI) / 180, far = new Int32Array(n).fill(-1);
  let front: number[] = [];
  for (let c = 0; c < n; c++) if (land(c)) { for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) if (!(h[mesh.nbr[e]] > 0)) { far[c] = 0; front.push(c); break; } }
  for (let d = 1; front.length; d++) { const next: number[] = []; for (const c of front) for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (land(j) && far[j] < 0) { far[j] = d; next.push(j); } } front = next; }
  const hs: number[][] = STEPS.map(() => []); let inl = 0, low = 0;
  for (let c = 0; c < n; c++) { if (!land(c) || far[c] < 0) continue; hs[STEPS.findIndex(([lo, hi]) => far[c] >= lo && far[c] <= hi)].push(h[c]); if (far[c] >= 4) { inl++; if (h[c] < 300) low++; } }
  rows.push([...hs.map(med), inl ? (100 * low) / inl : NaN]);
}
const mid = (k: number) => med(rows.map((r) => r[k]).filter((v) => !Number.isNaN(v)));
console.log(`${rows.length} world(s), the middle of each: the land's middle height (m) ` + NAMES.map((nm, k) => `${nm} ${mid(k).toFixed(0)}`).join('; ') + `; of the land beyond 840 km, under 300 m: ${mid(4).toFixed(0)} %`);
