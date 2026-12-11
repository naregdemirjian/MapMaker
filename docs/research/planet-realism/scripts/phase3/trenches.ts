// Phase 3 of the foundation plan: where a world's trenches are: the length of them with a continent above (its
// crust 150 km behind the trench, on the plate above), with ocean floor above, and how long each trench is.
//   node trenches.ts <source.bin> ...     (sources as planet-src.ts or earth-src.ts keep them)
import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
for (const f of process.argv.slice(2)) {
  const src = deserialize(readFileSync(f)), L = src.lines, mesh = meshAt(src.meshLevel); let hint = 0;
  let cont = 0, ocean = 0, unsided = 0, short = 0, n = 0; const lens: number[] = [];
  for (let l = 0; l + 1 < L.start.length; l++) {
    if (L.kind[l] !== 3) continue;
    let len = 0;
    for (let k = L.start[l]; k + 1 < L.start[l + 1]; k++) {
      const a = [L.xyz[3 * k], L.xyz[3 * k + 1], L.xyz[3 * k + 2]], b = [L.xyz[3 * k + 3], L.xyz[3 * k + 4], L.xyz[3 * k + 5]];
      const km = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 6371; len += km;
      if (!L.side[l]) { unsided += km; continue; }
      // 150 km to the side of the plate above (left of the way along for side 1).
      const nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0], nl = Math.hypot(nx, ny, nz) || 1, off = (L.side[l] * 150) / 6371;
      const q = [(a[0] + b[0]) / 2 + (off * nx) / nl, (a[1] + b[1]) / 2 + (off * ny) / nl, (a[2] + b[2]) / 2 + (off * nz) / nl], ql = Math.hypot(q[0], q[1], q[2]);
      hint = walkNearest(mesh, q[0] / ql, q[1] / ql, q[2] / ql, hint);
      if (src.continental[hint]) cont += km; else ocean += km;
    }
    lens.push(len); n++; if (len < 1000) short += len;
  }
  lens.sort((x, y) => y - x);
  console.log(`${f.split('/').pop()}: trenches ${Math.round((cont + ocean + unsided) / 1000)}k km in ${n}: a continent above ${Math.round(cont / 1000)}k, ocean floor above ${Math.round(ocean / 1000)}k; in trenches under 1,000 km long ${Math.round(short / 1000)}k; the five longest ${lens.slice(0, 5).map((x) => Math.round(x)).join(', ')} km`);
}
