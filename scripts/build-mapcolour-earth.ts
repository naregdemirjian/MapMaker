// Makes the Earth's picture for the terrain view's "Satellite colours" (D4003): data/terrain/earth-mapcolour-8192.webp's
// pixels, 8,192 x 4,096 (4.9 km), laid like the heights. The Earth's layer 1 (what grows where) comes from public data
// through docs/research/map-studio/satellite-colours/kit (its README.md: step1-fetch.sh, step1_layer1.py,
// build_world_layer1.py); this script colours it by the app's own rule (src/terrain/mapcolour.ts) and writes plain
// RGB bytes, which kit/to_webp.py saves as WebP. The file is committed: run this only to rebuild it.
// With a third argument, a folder, it also writes the rule's parts for the close-in colouring (D4004): open.rgb (the
// open land's colour), woods.rgb (the woods' colour) and woods.u8 (the woods' share), which kit/pack_tiles.py packs
// with the plants' density, the lasting ice and the snow line into data/terrain/mapcolour/.
//   node --disable-warning=ExperimentalWarning scripts/build-mapcolour-earth.ts <scratch folder>/l1/world8192 <out.rgb> [<parts folder>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { decodeTerrain } from '../src/terrain/grid.ts';
import { mapColour, openColour, woodsColour, woodsShare, noLand, roughTemp } from '../src/terrain/mapcolour.ts';
import { iceAlone, iceFar, iceTone } from '../src/terrain/ice.ts';

const dir = process.argv[2], out = process.argv[3];
const W = 8192, H = 4096;
const f = (name: string) => new Uint8Array(readFileSync(join(dir, name)));
const kinds = ['rain', 'mixed', 'conif', 'woodsav', 'sav', 'shrub', 'grass', 'wet', 'crop', 'mosaic'] as const;
const K = kinds.map((k) => f(`${k}.u8`)), plants = f('plants.u8'), year = f('year.u8'), ice = f('ice.u8'), glnear = f('glnear.u8'), bare = f('bare.rgb');
// (D2000) The lasting ice as it is mapped (docs/research/earth-edges/kit/ice_tiles.py), where the folder has it: its share and how bare it lies.
const mapped = existsSync(join(dir, 'ice-share.u8')) ? { share: f('ice-share.u8'), bare: f('ice-bare.u8') } : null, tone = [0, 0, 0];
const grid = await decodeTerrain(new Uint8Array(readFileSync('data/terrain/earth-4096.bin')), (z) => new Uint8Array(inflateSync(z)));
const ss = (x: number, lo: number, hi: number) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
const px = new Uint8Array(W * H * 3), l = noLand(), c = [0, 0, 0];
const parts = process.argv[4], openPx = parts ? new Uint8Array(W * H * 3) : null, woodsPx = parts ? new Uint8Array(W * H * 3) : null, sharePx = parts ? new Uint8Array(W * H) : null;
for (let y = 0; y < H; y++) {
  const lat = 90 - ((y + 0.5) * 180) / H, gy = Math.min(grid.height - 1, Math.floor(((y + 0.5) * grid.height) / H));
  for (let x = 0; x < W; x++) {
    const i = y * W + x, h = grid.data[gy * grid.width + Math.min(grid.width - 1, Math.floor(((x + 0.5) * grid.width) / W))];
    l.plants = plants[i] / 255; l.year = year[i] / 255;
    for (let k = 0; k < kinds.length; k++) l[kinds[k]] = K[k][i] / 255;
    l.bareR = bare[3 * i] / 255; l.bareG = bare[3 * i + 1] / 255; l.bareB = bare[3 * i + 2] / 255;
    l.temp = roughTemp(lat, h);
    // Lasting ice: shown from a small share on, so that the high ranges' glaciers read from afar; not where it is warm (salt pans).
    // (D4008) Ice counts only near mapped glaciers (and in the far north and south): salt lakes and lake ice classed as ice are none.
    l.snow = ss((ice[i] / 255) * (glnear[i] / 255), 0.06, 0.38) * (1 - ss(l.temp, 4, 10));
    if (mapped) l.snow *= 1 - iceAlone(lat);
    mapColour(l, c);
    if (mapped && mapped.share[i]) { const a = iceFar(mapped.share[i] / 255, lat); iceTone(mapped.bare[i] / 255, tone); for (let q = 0; q < 3; q++) c[q] += (tone[q] - c[q]) * a; }
    px[3 * i] = Math.round(c[0] * 255); px[3 * i + 1] = Math.round(c[1] * 255); px[3 * i + 2] = Math.round(c[2] * 255);
    if (openPx && woodsPx && sharePx) {
      openColour(l, c); for (let q = 0; q < 3; q++) openPx[3 * i + q] = Math.round(Math.min(1, Math.max(0, c[q])) * 255);
      woodsColour(l, c); for (let q = 0; q < 3; q++) woodsPx[3 * i + q] = Math.round(Math.min(1, Math.max(0, c[q])) * 255);
      sharePx[i] = Math.round(woodsShare(l) * 255);
    }
  }
}
writeFileSync(out, px);
if (parts && openPx && woodsPx && sharePx) { writeFileSync(join(parts, 'open.rgb'), openPx); writeFileSync(join(parts, 'woods.rgb'), woodsPx); writeFileSync(join(parts, 'woods.u8'), sharePx); }
console.log('written', out, W, H);
