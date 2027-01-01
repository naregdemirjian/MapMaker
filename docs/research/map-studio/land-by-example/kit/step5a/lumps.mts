// Step 5A, part B: where a planet's own high land is lost. Each lump of the planet's own land above 2,000 m (of at
// least 40,000 km², largest first): its own area above 2,000 and 3,000 m, and what a build has there and within some
// 160 km round it.
//   node lumps.mts <own heights.i16> <a build's heights.i16> [how many]
import { readFileSync } from 'node:fs';
import { coarse } from '../step4a/form.mts';

const W = 2048, H = 1024, KM = (Math.PI * 6371) / H;
const read = (path: string): Float32Array => { const b = readFileSync(path); return coarse(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * 4096 * 2048)), 4096, 2048); };
const own = read(process.argv[2]), built = read(process.argv[3]), many = Number(process.argv[4] ?? 30);
const areaOf = (j: number): number => KM * KM * Math.cos(((j + 0.5) / H - 0.5) * Math.PI);
const lump = new Int32Array(W * H).fill(-1), lumps: Array<{ cells: number[]; area: number }> = [];
for (let s = 0; s < W * H; s++) {
  if (lump[s] >= 0 || !(own[s] >= 2000)) continue;
  const cells = [s]; lump[s] = lumps.length; let area = 0;
  for (let q = 0; q < cells.length; q++) {
    const k = cells[q], i = k % W, j = (k - i) / W; area += areaOf(j);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = j + dj, x = (i + di + W) % W; if (y < 0 || y >= H) continue; const n = y * W + x; if (lump[n] < 0 && own[n] >= 2000) { lump[n] = lumps.length; cells.push(n); } }
  }
  lumps.push({ cells, area });
}
const rows = lumps.map((l, id) => ({ ...l, id })).filter((l) => l.area >= 40000).sort((a, b) => b.area - a.area).slice(0, many);
let sums = [0, 0, 0, 0];
for (const l of rows) {
  // (The lump with some 160 km round it: eight cells north and south, more east and west nearer the poles.)
  const seen = new Set<number>(); let lon = 0, lat = 0;
  for (const k of l.cells) {
    const i = k % W, j = (k - i) / W, wide = Math.min(64, Math.ceil(8 / Math.max(0.1, Math.cos(((j + 0.5) / H - 0.5) * Math.PI))));
    lon += i; lat += j;
    for (let dj = -8; dj <= 8; dj += 4) for (let di = -wide; di <= wide; di += 4) { const y = j + dj; if (y >= 0 && y < H) seen.add(y * W + ((i + di + W) % W)); }
  }
  const round = new Set<number>();
  for (const k of seen) { const i = k % W, j = (k - i) / W; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const y = j + dj; if (y >= 0 && y < H) round.add(y * W + ((i + di + W) % W)); } }
  const a = [0, 0, 0, 0];
  for (const k of l.cells) { const ar = areaOf(Math.floor(k / W)); if (own[k] >= 2000) a[0] += ar; if (own[k] >= 3000) a[1] += ar; }
  for (const k of round) { const ar = areaOf(Math.floor(k / W)); if (built[k] >= 2000) a[2] += ar; if (built[k] >= 3000) a[3] += ar; }
  sums = sums.map((v, q) => v + a[q]);
  const x = (lon / l.cells.length / W) * 360 - 180, y = 90 - (lat / l.cells.length / H) * 180;
  console.log(`  at ${x.toFixed(0).padStart(5)}, ${y.toFixed(0).padStart(4)}: its own ${Math.round(a[0] / 1000).toString().padStart(5)} / ${Math.round(a[1] / 1000).toString().padStart(5)} thousand km² above 2,000 / 3,000 m; built ${Math.round(a[2] / 1000).toString().padStart(5)} / ${Math.round(a[3] / 1000).toString().padStart(5)}`);
}
console.log(`  all: its own ${Math.round(sums[0] / 1000)} / ${Math.round(sums[1] / 1000)}; built ${Math.round(sums[2] / 1000)} / ${Math.round(sums[3] / 1000)}`);
