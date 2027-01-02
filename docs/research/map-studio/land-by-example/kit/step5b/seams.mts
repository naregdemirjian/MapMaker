// Step 5B, the sea (D4071): a Node picture of a place of a built land with the joins of its pieces drawn over it (white:
// between two pieces; yellow: against the planet's own ground), and, with AT=lon,lat, which piece lies at a place.
//   node seams.mts <a build's folder (../step4a/build.mts)> <out.png> <lon> <lat> <zoom> [width height]
import { readFileSync } from 'node:fs';
import { view, png } from '../step1/view.mts';
import { planetGrid } from '../step1/common.mts';

const [dir, out, lon, lat, zoom, w = '1400', h = '1100'] = process.argv.slice(2), W = Number(w), H = Number(h), Z = Number(zoom), LON = Number(lon), LAT = Number(lat);
const px = view(planetGrid(`${dir}/base.i16`), LON, LAT, Z, W, H), deg = 360 / (0.96 * 1916 * 2 ** Z);
const raw = readFileSync(`${dir}/which.i32`), which = new Int32Array(raw.buffer, raw.byteOffset, raw.length / 4), gw = Math.round(Math.sqrt(which.length * 2)), gh = gw / 2;
const pieces = JSON.parse(readFileSync(`${dir}/pieces.json`, 'utf8')) as Array<Record<string, unknown>>;
const at = (lo: number, la: number) => { let x = Math.floor(((lo + 180) / 360) * gw) % gw; if (x < 0) x += gw; const y = Math.max(0, Math.min(gh - 1, Math.floor(((90 - la) / 180) * gh))); return which[y * gw + x]; };
for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
  const a = at(LON + (i - W / 2) * deg, LAT - (j - H / 2) * deg), b = at(LON + (i + 1 - W / 2) * deg, LAT - (j - H / 2) * deg), c = at(LON + (i - W / 2) * deg, LAT - (j + 1 - H / 2) * deg);
  if (a !== b || a !== c) px.set(a < 0 || b < 0 || c < 0 ? [255, 214, 64] : [255, 255, 255], 3 * (j * W + i));
}
png(out, px, W, H);
if (process.env.AT) for (const one of process.env.AT.split(';')) { const [lo, la] = one.split(',').map(Number), k = at(lo, la); console.log(`${lo}, ${la}: piece ${k}${k >= 0 ? ` of ${pieces.length}: ${JSON.stringify(pieces[k])}` : ' (the planet\'s own)'}`); }
