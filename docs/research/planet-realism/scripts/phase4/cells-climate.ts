// A ground source's climate at the foundation's cells, for comparing with the Earth's measured climate:
// each cell lon, lat (degrees), area (km2), land (1/0), then 12 months each of temperature (C), rain and snow (mm), sunlight (W/m2).
//   node cells-climate.ts <ground source.bin> <out.f32>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const [srcFile, out] = process.argv.slice(2);
const { src } = deserialize(readFileSync(srcFile));
const mesh = meshAt(src.meshLevel), n = mesh.n, V = 40, o = new Float32Array(n * V), R = src.radiusKm;
for (let c = 0; c < n; c++) {
  const k = c * V;
  o[k] = (mesh.lon[c] * 180) / Math.PI; o[k + 1] = (mesh.lat[c] * 180) / Math.PI; o[k + 2] = mesh.area[c] * R * R; o[k + 3] = src.height[c] > 0 ? 1 : 0;
  for (let m = 0; m < 12; m++) { o[k + 4 + m] = src.temp[m * n + c]; o[k + 16 + m] = Math.max(0, src.precip[m * n + c]); o[k + 28 + m] = Math.max(0, src.sun[m * n + c]); }
}
writeFileSync(out, Buffer.from(o.buffer));
console.log(`${n} cells; month of ${src.monthDays} days; ice on ${Array.from(src.iceM as Float32Array).filter((x) => x > 0).length} cells`);
