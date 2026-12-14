// The foundation's highest cells of the bench's planet, and the relief's highest ground over them.
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { faceCells, faceOf, faceAB, colOf, rowOf } = await import(`${R0}/src/planet/detail/cube.ts`);
const [dir, seed] = process.argv.slice(2);
const g: any = deserialize(readFileSync(`${dir}/gsrc-${seed}.bin`)), relief: any = deserialize(readFileSync(`${dir}/relief-${seed}.bin`));
const src = g.src, mesh = meshAt(src.meshLevel), n = mesh.n, h: Float32Array = src.height, N = faceCells(3);
console.log('keys', Object.keys(src).join(' '));
const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => h[b] - h[a]);
let land = 0; for (let c = 0; c < n; c++) if (h[c] > 0) land++;
const above = (t: number) => { let k = 0; for (let c = 0; c < n; c++) if (h[c] > t) k++; return k; };
console.log(`foundation: ${n} cells, land ${land}; above 3 km ${above(3000)}, 4 km ${above(4000)}, 5 km ${above(5000)}, 6 km ${above(6000)}, 8 km ${above(8000)}`);
const ab: any = [0, 0];
for (const c of order.slice(0, 12)) {
  const p = [mesh.xyz[3 * c], mesh.xyz[3 * c + 1], mesh.xyz[3 * c + 2]], f = faceOf(p); faceAB(f, p, ab);
  const gi = Math.round(colOf(ab[0], N)), gj = Math.round(rowOf(ab[1], N));
  let mx = -1e9, sum = 0, k = 0;
  for (let dj = -20; dj <= 20; dj++) for (let di = -20; di <= 20; di++) { const i = gi + di, j = gj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const v = relief.data[(f * N + j) * N + i]; mx = Math.max(mx, v); sum += v; k++; }
  const lat = Math.asin(p[2]) * 180 / Math.PI, lon = Math.atan2(p[1], p[0]) * 180 / Math.PI;
  console.log(`cell ${c} lon ${lon.toFixed(1)} lat ${lat.toFixed(1)}: foundation ${Math.round(h[c])} m; relief within 100 km: mean ${Math.round(sum / k)}, highest ${mx}; crust ${src.crust ? src.crust[c] : '-'}`);
}
