// How peaked a foundation's land is at its own cells' scale: each land cell against the mean of the cells round it
// (m, rms), by its height; and the share of the land in each band.
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
for (const f of process.argv.slice(2)) {
  const s = deserialize(readFileSync(f)), mesh = meshAt(s.meshLevel), n = mesh.n, h = s.heights;
  const bands = [[0, 500], [500, 1000], [1000, 1500], [1500, 2500], [2500, 9000]], sum = bands.map(() => 0), area = bands.map(() => 0);
  let land = 0;
  for (let c = 0; c < n; c++) {
    if (!(h[c] > 0) || Math.abs(mesh.lat[c]) > Math.PI / 3) continue;
    let m = 0, k = 0; for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) { m += Math.max(0, h[mesh.nbr[e]]); k++; }
    const d = h[c] - m / k, b = bands.findIndex(([a, z]) => h[c] >= a && h[c] < z);
    land += mesh.area[c]; if (b >= 0) { sum[b] += d * d * mesh.area[c]; area[b] += mesh.area[c]; }
  }
  console.log(f.split('/').pop()!.padEnd(16), bands.map(([a, z], i) => `${a}-${z}: ${Math.sqrt(sum[i] / Math.max(1e-12, area[i])).toFixed(0).padStart(4)} m (${(100 * area[i] / land).toFixed(1)}%)`).join('  '));
}
