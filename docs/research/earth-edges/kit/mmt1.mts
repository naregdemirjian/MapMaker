// Writes a plain int16 grid as one of the app's terrain files (MMT1, src/terrain/grid.ts); `step`: metres a stored unit.
//   node --disable-warning=ExperimentalWarning docs/research/earth-edges/kit/mmt1.mts <in.i16> <width> <height> <step> <out.bin>
// And back again, in metres:   mmt1.mts back <in.bin> <out.i16>
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { decodeTerrain, terrainHeader, terrainPlanes } from '../../../../src/terrain/grid.ts';
if (process.argv[2] === 'back') {
  const g = await decodeTerrain(readFileSync(process.argv[3]), (z) => inflateSync(z));
  const m = Int16Array.from(g.data, (v) => v * g.step);
  writeFileSync(process.argv[4], Buffer.from(m.buffer, m.byteOffset, m.byteLength));
  console.log(process.argv[4], g.width, g.height);
} else {
  const [src, w, h, s, out] = process.argv.slice(2), b = readFileSync(src), step = Number(s);
  const m = new Int16Array(b.buffer, b.byteOffset, b.length / 2), data = Int16Array.from(m, (v) => Math.round(v / step));
  const grid = { width: Number(w), height: Number(h), step, data };
  if (data.length !== grid.width * grid.height) throw new Error('the size does not fit');
  const bytes = Buffer.concat([terrainHeader(grid), deflateSync(terrainPlanes(grid), { level: 9, memLevel: 9 })]);
  writeFileSync(out, bytes);
  console.log(out, grid.width, grid.height, (bytes.length / 1048576).toFixed(2), 'MB');
}
