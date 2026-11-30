// How much of a source's land lies near its plate boundaries (as the relief engine reads them), and its rocks' grain.
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { LINE } = await import(`${R0}/src/planet/tectonics/features.ts`);
const rel = await import(`${R0}/src/planet/detail/relief.ts`);
for (const f of process.argv.slice(2)) {
  const s = deserialize(readFileSync(f)), mesh = meshAt(s.meshLevel), n = mesh.n, R = s.radiusKm;
  const { start, xyz, kind } = s.lines;
  const near = (k: number, km: number) => {
    const lim = Math.cos(km / R), pts: number[] = [];
    for (let l = 0; l + 1 < start.length; l++) if (kind[l] === k) for (let q = start[l]; q < start[l + 1]; q++) pts.push(xyz[3 * q], xyz[3 * q + 1], xyz[3 * q + 2]);
    let a = 0, land = 0, len = 0;
    for (let l = 0; l + 1 < start.length; l++) if (kind[l] === k) for (let q = start[l]; q + 1 < start[l + 1]; q++) len += Math.hypot(xyz[3 * q + 3] - xyz[3 * q], xyz[3 * q + 4] - xyz[3 * q + 1], xyz[3 * q + 5] - xyz[3 * q + 2]) * R;
    for (let c = 0; c < n; c++) {
      if (!(s.heights[c] > 0) || Math.abs(mesh.lat[c]) > Math.PI / 3) continue;
      land += mesh.area[c];
      const x = mesh.xyz[3 * c], y = mesh.xyz[3 * c + 1], z = mesh.xyz[3 * c + 2];
      for (let q = 0; q < pts.length; q += 3) if (x * pts[q] + y * pts[q + 1] + z * pts[q + 2] > lim) { a += mesh.area[c]; break; }
    }
    return `${(100 * a / land).toFixed(1)} % of land (${Math.round(len / 1000)} thousand km of line)`;
  };
  let g = 0, la = 0; for (let c = 0; c < n; c++) if (s.heights[c] > 0 && Math.abs(mesh.lat[c]) < Math.PI / 3) { g += (rel.GRAIN[s.rock[c]] ?? 80) * mesh.area[c]; la += mesh.area[c]; }
  console.log(`${f.split('/').pop()}: within 300 km of a collision belt ${near(LINE.collision, 300)}; within 450 km of a trench ${near(LINE.trench, 450)}; within 150 km of a rift ${near(LINE.rift, 150)}; the land's mean grain ${(g / la).toFixed(0)} m; volcanoes ${s.points.kind.length}`);
}
