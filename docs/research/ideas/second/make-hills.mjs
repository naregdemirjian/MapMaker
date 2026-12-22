// The mountains round Europe and the Middle East as pencil shading, for the sketchbook's try-out page: how hard a
// pencil would press (0 to 255), from the software's own heights, lit from the north-west.   node make-hills.mjs <out.pgm>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeTerrain, smoothHeightAt } from '../../../../src/terrain/grid.ts';
const g = await decodeTerrain(new Uint8Array(readFileSync(new URL('../../../../data/terrain/earth-4096.bin', import.meta.url))), (z) => new Uint8Array(inflateSync(z)));
const LON = [-14, 90], LAT = [8, 66], W = 1700, R = Math.PI / 180, merc = (a) => Math.log(Math.tan(Math.PI / 4 + a * R / 2));
const k = W / ((LON[1] - LON[0]) * R), H = Math.round((merc(LAT[1]) - merc(LAT[0])) * k), o = new Float32Array(W * H), cell = 9.77;
for (let y = 0; y < H; y++) {
  const lat = (2 * Math.atan(Math.exp(merc(LAT[1]) - (y + .5) / k)) - Math.PI / 2) / R, c = Math.cos(lat * R);
  for (let x = 0; x < W; x++) {
    const lon = LON[0] + (x + .5) / k / R, s = smoothHeightAt(g, lon, lat); if (s.height <= 0) continue;
    const e = s.east / (cell * 1000 * c), n = s.south / (cell * 1000), slope = Math.hypot(e, n), lit = (-e - n) / Math.SQRT2; // (falling to the east or south lies in the shade)
    o[y * W + x] = Math.min(1, Math.max(0, lit) * 21 + slope * 5 + Math.max(0, s.height - 1500) / 16000);
  }
}
const out = Buffer.alloc(W * H); for (let i = 0; i < out.length; i++) out[i] = Math.round(255 * Math.pow(Math.max(0, o[i] - .1) / .9, .8));
writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P5\n${W} ${H}\n255\n`), out])); console.log(W, H);
