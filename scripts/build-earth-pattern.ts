// (D352) Makes data/terrain/earth-pattern.bin: the fine pattern of the Earth's photograph that our rules' colours for
// the Earth lack, and what each of its patches of wild land is like (src/planet/detail/pattern.ts). Run after
//   node --disable-warning=ExperimentalWarning scripts/measure-ground.ts --variant rivers --cache <folder> --dump <dump>
// which writes our colours for the Earth (ground.rgb), its wild land (wild.u8) and the photograph (photo.rgb):
//   node --disable-warning=ExperimentalWarning scripts/build-earth-pattern.ts <dump> [out file]
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { decodeTerrain } from '../src/terrain/grid.ts';
import { earthPattern, encodeEarthPattern, decodeEarthPattern } from '../src/planet/detail/pattern.ts';

const root = join(import.meta.dirname, '..'), dump = process.argv[2], out = process.argv[3] ?? join(root, 'data/terrain/earth-pattern.bin');
if (!dump) throw new Error('Usage: build-earth-pattern.ts <dump folder of measure-ground.ts> [out file]');
const grid = await decodeTerrain(new Uint8Array(readFileSync(join(root, 'data/terrain/earth-4096.bin'))), (b) => new Uint8Array(inflateSync(b)));
const W = grid.width, H = grid.height, raw = (name: string) => new Uint8Array(readFileSync(join(dump, name)));
const photo = raw('photo.rgb'), ours = raw('ground.rgb'), wild = raw('wild.u8');
if (photo.length !== 3 * W * H || ours.length !== 3 * W * H || wild.length !== W * H) throw new Error('The dump is not of the Earth\'s photograph\'s size');
const e = earthPattern(photo, ours, grid.data, wild, W, H), bytes = encodeEarthPattern(e), packed = deflateSync(bytes, { level: 9 });
decodeEarthPattern(new Uint8Array(inflateSync(packed)));
writeFileSync(out, packed);
console.log(`${e.n} patches of wild land; the pattern's strength ${e.rms.toFixed(2)} of 255; ${(packed.length / 1e6).toFixed(2)} MB (${(bytes.length / 1e6).toFixed(1)} before packing) -> ${out}`);
