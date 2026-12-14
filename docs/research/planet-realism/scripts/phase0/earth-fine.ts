// Phase 0 of the foundation plan, the first experiment: the real Earth as a foundation of finer cells would hold it
// (mesh level 6: about 120 km; 7: about 60 km), for the relief engine. As ../stage2/earth-src.ts makes it at level 5
// (240 km), with only what depends on the cells made anew: the heights (the cells' means), the crust and the rock
// (GLiM); the water running off, the ice and the plate boundaries are taken from the level-5 source as they are.
//   node earth-fine.ts <earth-src.bin (level 5)> <out.bin> <mesh level> <cache with glim-0point5deg.zip>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, inflateRawSync } from 'node:zlib';
import { serialize, deserialize } from 'node:v8';
const R0 = process.env.MM_ROOT ?? '/home/user/MapMaker';
const { decodeTerrain } = await import(`${R0}/src/terrain/grid.ts`);
const { meshAt } = await import(`${R0}/src/planet/mesh/icosphere.ts`);
const { walkNearest } = await import(`${R0}/src/planet/tectonics/plates.ts`);
const { ROCK } = await import(`${R0}/src/planet/tectonics/rocks.ts`);
const { dirOf } = await import(`${R0}/src/planet/detail/cube.ts`);
const [srcFile, out, lv, cache] = process.argv.slice(2), MESH = Number(lv), W = 4096, H = 2048;
const base = deserialize(readFileSync(srcFile));
const grid = await decodeTerrain(new Uint8Array(readFileSync(`${R0}/data/terrain/earth-4096.bin`)), (b: Uint8Array) => new Uint8Array(inflateSync(b)));
const mesh = meshAt(MESH), n = mesh.n, all = new Float64Array(n), sumH = new Float64Array(n);
let cell = 0, rowStart = 0;
for (let j = 0; j < H; j++) {
  const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
  cell = rowStart;
  for (let i = 0; i < W; i++) {
    const lon = ((i + 0.5) / W) * 2 * Math.PI - Math.PI;
    cell = walkNearest(mesh, cl * Math.cos(lon), cl * Math.sin(lon), sl, cell);
    if (i === 0) rowStart = cell;
    all[cell] += cl; sumH[cell] += grid.data[j * W + i] * grid.step * cl;
  }
}
const heights = new Int16Array(n), continental = new Uint8Array(n);
let empty = 0;
for (let c = 0; c < n; c++) {
  if (!(all[c] > 0)) empty++;
  const h = all[c] > 0 ? sumH[c] / all[c] : 0;
  heights[c] = Math.max(-32_000, Math.min(32_000, Math.round(h))); continental[c] = h > -2000 ? 1 : 0;
}
function unzip(buf: Buffer, name: string): Buffer {
  for (let o = 0; o + 30 <= buf.length && buf.readUInt32LE(o) === 0x04034b50;) {
    const method = buf.readUInt16LE(o + 8), size = buf.readUInt32LE(o + 18), nameLen = buf.readUInt16LE(o + 26), extra = buf.readUInt16LE(o + 28);
    const fname = buf.subarray(o + 30, o + 30 + nameLen).toString('utf8'), start = o + 30 + nameLen + extra;
    if (fname === name) { const data = buf.subarray(start, start + size); return method === 8 ? inflateRawSync(data) : Buffer.from(data); }
    o = start + size;
  }
  throw new Error(`${name} is not in the archive`);
}
const asc = unzip(readFileSync(`${cache}/glim-0point5deg.zip`), 'glim_wgs84_0point5deg.txt.asc').toString('latin1').split(/\r?\n/);
const GW = Number(asc[0].trim().split(/\s+/)[1]), GH = Number(asc[1].trim().split(/\s+/)[1]), names = ['', 'su', 'vb', 'ss', 'pb', 'sm', 'sc', 'va', 'mt', 'pa', 'vi', 'wb', 'py', 'pi', 'ev', 'nd', 'ig'];
const AS: Record<string, number> = { su: ROCK.platform, ss: ROCK.sandstone, sm: ROCK.shale, sc: ROCK.limestone, ev: ROCK.limestone, mt: ROCK.metamorphic, pa: ROCK.shield, pi: ROCK.shield, pb: ROCK.shield, vb: ROCK.floodBasalt, va: ROCK.arcVolcanic, vi: ROCK.arcVolcanic, py: ROCK.arcVolcanic };
// (GLiM's half degree is coarser than the finest cells here: each cell takes the rock at its own middle.)
const rock = new Uint8Array(n);
for (let c = 0; c < n; c++) {
  const lon = (mesh.lon[c] * 180) / Math.PI, lat = (mesh.lat[c] * 180) / Math.PI;
  const i = Math.min(GW - 1, Math.max(0, Math.floor(((lon + 180) / 360) * GW))), j = Math.min(GH - 1, Math.max(0, Math.floor(((90 - lat) / 180) * GH)));
  const r = AS[names[Number(asc[6 + j].trim().split(/\s+/)[i])] ?? ''];
  rock[c] = heights[c] < 0 && !continental[c] ? ROCK.oceanFloor : r !== undefined ? r : heights[c] < 0 ? ROCK.oceanFloor : ROCK.platform;
}
void dirOf;
writeFileSync(out, serialize({ ...base, meshLevel: MESH, heights, rock, continental }));
let land = 0; for (let c = 0; c < n; c++) if (heights[c] > 0) land++;
// (At level 5: how far these heights are from the source's own, which went through the engine's sea.)
let diff = 0; if (MESH === base.meshLevel) for (let c = 0; c < n; c++) diff = Math.max(diff, Math.abs(heights[c] - base.heights[c]));
console.log(`the Earth at mesh level ${MESH}: ${n} cells, land ${(100 * land / n).toFixed(1)} % of cells, cells no height fell in ${empty}${MESH === base.meshLevel ? `, furthest from the level-5 source's heights ${diff} m` : ''}`);
