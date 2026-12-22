// Writes the bundled Earth heights as plain int16 (4096 x 2048, row by row from the north-west corner), for the sketches.
//   node --disable-warning=ExperimentalWarning docs/research/map-studio/satellite-colours/kit/heights.mts <scratch folder>/work/earth-4096.i16
// (run from the repository's folder)
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeTerrain } from '../../../../../src/terrain/grid.ts';
const bytes = new Uint8Array(readFileSync('data/terrain/earth-4096.bin'));
const grid = await decodeTerrain(bytes, (z) => new Uint8Array(inflateSync(z)));
writeFileSync(process.argv[2], Buffer.from(grid.data.buffer, grid.data.byteOffset, grid.data.byteLength));
console.log(grid.width, grid.height, grid.step);
