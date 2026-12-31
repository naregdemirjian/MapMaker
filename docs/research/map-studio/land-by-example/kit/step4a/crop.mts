// A part of a whole ball's heights as a picture, to look at a build quickly (D4045):
//   node crop.mts <heights.i16 (4096 × 2048)> <out.png> <west> <north> <degrees wide> [lines.json] [pixels to a cell = 2]
// The picture is as many degrees high as its shape allows (1,200 × 800 at 2 pixels to a cell covers 52.7° × 35.2°).
import { readFileSync } from 'node:fs';
import { picture, png } from '../step1/view.mts';
import { drawLine } from './common.mts';

const [path, out, west, north, wide, linesPath, zoom = '2'] = process.argv.slice(2), W = 4096, H = 2048, z = Number(zoom);
const b = readFileSync(path), g = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * W * H));
const w = Math.round((Number(wide) / 360) * W * z), h = Math.round((w * 2) / 3), f = new Float32Array(w * h), x0 = ((Number(west) + 180) / 360) * W, y0 = ((90 - Number(north)) / 180) * H;
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  const x = x0 + (i + 0.5) / z - 0.5, y = Math.max(0, Math.min(H - 1.001, y0 + (j + 0.5) / z - 0.5)), a = Math.floor(x), c = Math.floor(y), tx = x - a, ty = y - c, l = ((a % W) + W) % W, r = (l + 1) % W;
  f[j * w + i] = (g[c * W + l] * (1 - tx) + g[c * W + r] * tx) * (1 - ty) + (g[(c + 1) * W + l] * (1 - tx) + g[(c + 1) * W + r] * tx) * ty;
}
const m = (Math.PI * 6371000) / H / z, px = picture(f, w, h, (j) => m * Math.max(0.05, Math.cos(((Number(north) - ((j + 0.5) / z) * (180 / H)) * Math.PI) / 180)), m, 0);
if (linesPath && linesPath !== '-') {
  // (Drawn on a whole ball's picture of the same scale, then cut out.)
  const D = Math.PI / 180, unit = (lo: number, la: number) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)];
  const FW = W * z, FH = H * z, layer = new Uint8Array(3 * FW * FH), COL: Record<number, number[]> = { 1: [255, 60, 220], 2: [255, 40, 40], 3: [255, 214, 64] };
  for (const l of JSON.parse(readFileSync(linesPath, 'utf8'))) drawLine(layer, FW, FH, l.pts.map((p: [number, number]) => unit(p[0], p[1])), COL[l.kind] ?? [255, 255, 255], 1, 0);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = (((Math.round(x0 * z) + i) % FW) + FW) % FW, Y = Math.round(y0 * z) + j; if (Y < 0 || Y >= FH) continue; const o = 3 * (Y * FW + X); if (layer[o] || layer[o + 1] || layer[o + 2]) { px[3 * (j * w + i)] = layer[o]; px[3 * (j * w + i) + 1] = layer[o + 1]; px[3 * (j * w + i) + 2] = layer[o + 2]; } }
}
png(out, px, w, h);
