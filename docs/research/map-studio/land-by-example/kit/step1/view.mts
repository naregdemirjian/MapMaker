// A quick picture of heights, coloured and lit by the app's own arithmetic for its terrain view (src/terrain/look.ts), for
// trying things outside the app. NOT the app's picture (no lakes, rivers or coastline, no finer heights): say so of any shown.
//   node view.mts <base.i16> <out.png> <lon> <lat> <zoom> [width height]      a flat map's view, as the app frames it
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { PALETTES, reliefExaggeration, slopeShade } from '../../../../../../src/terrain/look.ts';
import { planetGrid } from './common.mts';
import type { ElevationGrid } from '../../../../../../src/terrain/grid.ts';

const ramp = (stops: Array<[number, string]>, h: number, out: number[]) => {
  const hex = (s: string) => [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16));
  let i = 0;
  while (i < stops.length - 1 && h > stops[i + 1][0]) i++;
  const a = stops[i], b = stops[Math.min(stops.length - 1, i + 1)], t = b[0] === a[0] ? 0 : Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]))), ca = hex(a[1]), cb = hex(b[1]);
  for (let k = 0; k < 3; k++) out[k] = ca[k] + (cb[k] - ca[k]) * t;
};
const TABLE = (() => { const t = new Float32Array(3 * 20001), c = [0, 0, 0]; for (let h = -11000; h <= 9000; h++) { ramp(h > 0 ? PALETTES.natural.land : PALETTES.natural.sea, h, c); t.set(c, 3 * (h + 11000)); } return t; })();

/** Heights (`w` × `h`, metres; `mx`, `my` metres a cell east and south) coloured and lit. */
export function picture(z: Float32Array, w: number, h: number, mx: (j: number) => number, my: number, cell = 0): Uint8Array {
  const px = new Uint8Array(3 * w * h);
  const ex = reliefExaggeration(1, Math.max(2 * my, 2 * cell));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, v = z[k], l = z[i > 0 ? k - 1 : k], r = z[i < w - 1 ? k + 1 : k], u = z[j > 0 ? k - w : k], d = z[j < h - 1 ? k + w : k];
    const s = slopeShade((r - l) / (2 * mx(j)), (u - d) / (2 * my), ex), q = 3 * (Math.max(-11000, Math.min(9000, v > 0 ? Math.max(1, Math.round(v)) : Math.round(v))) + 11000);
    for (let c = 0; c < 3; c++) { const b = TABLE[q + c]; px[3 * k + c] = Math.max(0, Math.min(255, s < 0 ? b * (1 + Math.max(s, -0.85)) : b + (255 - b) * Math.min(s * 0.6, 0.6))); }
  }
  return px;
}
export function png(path: string, px: Uint8Array, w: number, h: number): void {
  const raw = Buffer.alloc((3 * w + 1) * h);
  for (let j = 0; j < h; j++) Buffer.from(px.buffer, px.byteOffset + 3 * w * j, 3 * w).copy(raw, (3 * w + 1) * j + 1);
  const part = (type: string, data: Buffer) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)) >>> 0, 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw, { level: 4 })), part('IEND', Buffer.alloc(0))]));
}
/** A view of a whole planet's heights as the app's flat map frames it at a zoom (the user's map size unless given). */
export function view(g: ElevationGrid, lon: number, lat: number, zoom: number, W = 1916, H = 1118, radiusKm = 6371): Uint8Array {
  const deg = 360 / (0.96 * W * 2 ** zoom), z = new Float32Array(W * H), S = Math.max(1, Math.round((deg / 360) * g.width));
  const at = (x: number, y: number) => { const i = Math.floor(x), j = Math.max(0, Math.min(g.height - 2, Math.floor(y))), tx = x - i, ty = Math.max(0, Math.min(1, y - j)), a = ((i % g.width) + g.width) % g.width, b = (a + 1) % g.width, o = j * g.width, d = g.data; return (d[o + a] * (1 - tx) + d[o + b] * tx) * (1 - ty) + (d[o + g.width + a] * (1 - tx) + d[o + g.width + b] * tx) * ty; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let s = 0;
    for (let q = 0; q < S * S; q++) s += at(((lon + (i + ((q % S) + 0.5) / S - W / 2) * deg + 180) / 360) * g.width - 0.5, ((90 - lat + (j + (Math.floor(q / S) + 0.5) / S - H / 2) * deg) / 180) * g.height - 0.5);
    z[j * W + i] = s / (S * S);
  }
  const m = (deg * Math.PI * radiusKm * 1000) / 180, px = picture(z, W, H, (j) => m * Math.max(0.05, Math.cos(((lat - (j + 0.5 - H / 2) * deg) * Math.PI) / 180)), m, 0);
  for (let j = 0; j < H; j++) { const la = lat - (j + 0.5 - H / 2) * deg; if (Math.abs(la) > 90) px.fill(26, 3 * j * W, 3 * (j + 1) * W); }
  if (zoom < 0.05) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (Math.abs((i + 0.5 - W / 2) * deg) > 180) px.fill(26, 3 * (j * W + i), 3 * (j * W + i) + 3);
  return px;
}
if (process.argv[1]?.endsWith('view.mts')) {
  const [path, out, lon, lat, zoom, w = '1916', h = '1118'] = process.argv.slice(2);
  png(out, view(planetGrid(path), Number(lon), Number(lat), Number(zoom), Number(w), Number(h)), Number(w), Number(h));
}
