// Writes a plain int16 grid as one of the app's terrain files (MMT1, src/terrain/grid.ts); `step`: metres a stored unit.
//   node --disable-warning=ExperimentalWarning docs/research/earth-edges/kit/mmt1.mts <in.i16> <width> <height> <step> <out.bin>
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { terrainHeader, terrainPlanes } from '../../../../src/terrain/grid.ts';
const [src, w, h, s, out] = process.argv.slice(2), b = readFileSync(src), step = Number(s);
const m = new Int16Array(b.buffer, b.byteOffset, b.length / 2), data = Int16Array.from(m, (v) => Math.round(v / step));
const grid = { width: Number(w), height: Number(h), step, data };
if (data.length !== grid.width * grid.height) throw new Error('the size does not fit');
const bytes = Buffer.concat([terrainHeader(grid), deflateSync(terrainPlanes(grid), { level: 9, memLevel: 9 })]);
writeFileSync(out, bytes);
console.log(out, grid.width, grid.height, (bytes.length / 1048576).toFixed(2), 'MB');
