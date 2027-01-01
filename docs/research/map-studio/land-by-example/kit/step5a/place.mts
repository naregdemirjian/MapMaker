// Step 5A: a Node picture of a place as the app's flat map frames it (../step1/view.mts: NOT the app's picture), with a
// planet's range lines drawn over it (range-lines.json of ../step4a/build.mts: a coast's pink, a collision's red, an old
// join's yellow, an island arc's green; a great system's lines thicker where `great` is given).
//   node place.mts <heights.i16> <out.png> <lon> <lat> <zoom> [range-lines.json] [width height]
import { readFileSync } from 'node:fs';
import { view, png } from '../step1/view.mts';
import { planetGrid } from '../step1/common.mts';

const [path, out, lon, lat, zoom, linesPath = '', w = '1916', h = '1118'] = process.argv.slice(2), W = Number(w), H = Number(h), Z = Number(zoom), LON = Number(lon), LAT = Number(lat);
const px = view(planetGrid(path), LON, LAT, Z, W, H), deg = 360 / (0.96 * 1916 * 2 ** Z);
const COL: Record<number, [number, number, number]> = { 1: [255, 60, 220], 2: [255, 40, 40], 3: [255, 214, 64], 4: [90, 255, 160] };
const dot = (x: number, y: number, c: readonly number[], r: number) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const i = Math.round(x) + a, j = Math.round(y) + b; if (i >= 0 && j >= 0 && i < W && j < H) px.set(c, 3 * (j * W + i)); } };
if (linesPath) for (const l of JSON.parse(readFileSync(linesPath, 'utf8')) as Array<{ kind: number; great?: number; pts: Array<[number, number]> }>) {
  for (let q = 0; q + 1 < l.pts.length; q++) {
    const [a0, b0] = l.pts[q], [a1, b1] = l.pts[q + 1];
    let d = a1 - a0; if (d > 180) d -= 360; if (d < -180) d += 360;
    for (let t = 0; t <= 1; t += 0.01) { let lo = a0 + d * t - LON; if (lo > 180) lo -= 360; if (lo < -180) lo += 360; dot(W / 2 + lo / deg, H / 2 - (b0 + (b1 - b0) * t - LAT) / deg, COL[l.kind] ?? [255, 255, 255], l.great ? 2 : 1); }
  }
}
png(out, px, W, H);
