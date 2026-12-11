// Phase 4 of the foundation plan: the hollows in a foundation's land (its cells of 240 km): how much of the land lies
// in hollows with no way down to the sea (filled to their brims: Priority-Flood), by how deep the fill would stand.
//   node pits.ts earth | <seed> ...
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { sampleGrid } = await import(`${R0}/src/planet/mesh/transfer.ts`);
const { newDefinition } = await import(`${R0}/src/planet/model/definition.ts`);
const { Pipeline } = await import(`${R0}/src/planet/pipeline/scheduler.ts`);
const { LocalExecutor } = await import(`${R0}/src/planet/worker/pool.ts`);
const mesh = meshAt(5), n = mesh.n, rows: number[][] = [];
for (const arg of process.argv.slice(2)) {
  let h: ArrayLike<number>;
  if (arg === 'earth') {
    // (The Earth's heights as the means of the cells, as earth-src.ts takes them.)
    const t = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
    h = sampleGrid(mesh, t.data, 4096, 2048, 1);
  } else h = ((await new Pipeline(new LocalExecutor()).product('sea', newDefinition('earthlike', Number(arg)), { level: 5, durationMyr: 500, frameEveryMyr: 25, sea: true })).data as any).heights;
  // Priority-Flood from the sea: each land cell's level once every hollow is filled to its brim.
  const fill = new Float64Array(n).fill(Infinity), done = new Uint8Array(n), heap: number[] = [];
  const push = (c: number) => { heap.push(c); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (fill[heap[p]] <= fill[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { let k = i; const l = 2 * i + 1, r = l + 1; if (l < heap.length && fill[heap[l]] < fill[heap[k]]) k = l; if (r < heap.length && fill[heap[r]] < fill[heap[k]]) k = r; if (k === i) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return top; };
  for (let c = 0; c < n; c++) if (!(h[c] > 0)) { fill[c] = 0; done[c] = 1; push(c); }
  while (heap.length) { const c = pop(); for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { const j = mesh.nbr[e]; if (done[j]) continue; done[j] = 1; fill[j] = Math.max(h[j], fill[c]); push(j); } }
  let land = 0; const deep = [0, 0, 0, 0];
  for (let c = 0; c < n; c++) { if (!(h[c] > 0) || mesh.lat[c] < (-60 * Math.PI) / 180) continue; const a = mesh.area[c], d = fill[c] - h[c]; land += a; if (d > 1) deep[0] += a; if (d > 10) deep[1] += a; if (d > 50) deep[2] += a; if (d > 200) deep[3] += a; }
  rows.push(deep.map((v) => (100 * v) / land));
}
const mid = (k: number) => { const v = rows.map((r) => r[k]).sort((a, b) => a - b); return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2; };
console.log(`${rows.length} world(s), the middle of each: land in hollows of the foundation's cells, % of the land: over 1 m deep ${mid(0).toFixed(1)}, over 10 m ${mid(1).toFixed(1)}, over 50 m ${mid(2).toFixed(1)}, over 200 m ${mid(3).toFixed(1)}`);
