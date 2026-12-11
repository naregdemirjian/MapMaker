// (D338) A bench planet's lakes as the app's ground lays them (the relief's water at about 20 km; a relief cell under
// a lake where it lies more than a metre under the lake's surface: the rule of detail/ground.ts and detail/lakes.ts,
// without the ice sheets), as a mask on the cube, to count by size with lake-sizes.py.
//   node lakes-app.ts <ground source.bin> <bench folder> <out mask.u8>
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { faceCells } = await import(`${R0}/src/planet/detail/cube.ts`);
const { RELIEF } = await import(`${R0}/src/planet/detail/relief.ts`);
const { waterHeights, reliefWater, WATER_LEVEL } = await import(`${R0}/src/planet/detail/water.ts`);
const { WATER } = await import(`${R0}/src/planet/water/hydrology.ts`);
const [srcFile, dir, out] = process.argv.slice(2), t0 = performance.now();
const { src } = deserialize(readFileSync(srcFile));
const b = readFileSync(`${dir}/relief.i16`), fine = new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2);
const w = reliefWater(src, waterHeights(fine, RELIEF), WATER_LEVEL);
const N = faceCells(RELIEF), M = faceCells(WATER_LEVEL), k = N / M, mask = new Uint8Array(6 * N * N);
let lake = 0, land = 0;
for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const c = (f * N + j) * N + i, h = fine[c];
  if (h < 0) continue;
  land++;
  const q = (f * M + Math.floor(j / k)) * M + Math.floor(i / k), wk = w.kind[q];
  if ((wk === WATER.lake || wk === WATER.saltLake) && h < w.surface[q] - 1) { mask[c] = wk === WATER.lake ? 1 : 2; lake++; }
}
writeFileSync(out, mask);
console.log(`lake cells ${lake} of ${land} land cells (${(100 * lake / land).toFixed(2)} %), in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
