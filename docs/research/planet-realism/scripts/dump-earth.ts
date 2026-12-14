import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeTerrain } from '/home/user/MapMaker/src/terrain/grid.ts';
const g = await decodeTerrain(new Uint8Array(readFileSync('/home/user/MapMaker/data/terrain/earth-4096.bin')), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
console.log(g.width, g.height, g.step);
const out = new Float32Array(g.width * g.height);
for (let k = 0; k < out.length; k++) out[k] = g.data[k] * g.step;
writeFileSync(process.argv[2], Buffer.from(out.buffer));
