// A planet's kept land in detail read as a square piece in kilometres round a place:
//   node planet-heights.mts <relief .mmr> <lon> <lat> <half km> <cell km> <out.f32> [turn]
// or the whole planet as a picture: node planet-heights.mts <relief .mmr> whole <width> <out.f32>
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodeRelief, reliefAt } from '../../../../../src/planet/detail/relief-map.ts';
const [file, a, b, c, d, e, f] = process.argv.slice(2);
const m = (await decodeRelief(new Uint8Array(readFileSync(file)), (x) => inflateSync(x)))!;
const dir = (lon: number, lat: number): [number, number, number] => { const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
if (a === 'whole') {
  const W = Number(b), H = W / 2, out = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) out[j * W + i] = reliefAt(m, dir(-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H));
  writeFileSync(c, Buffer.from(out.buffer)); console.log(`whole ${W} x ${H}, N ${m.N}, radius ${m.radiusKm}`);
} else {
  const lon = Number(a), lat = Number(b), half = Number(c), cell = Number(d), turn = ((Number(f ?? 0)) * Math.PI) / 180, n = Math.round((2 * half) / cell), out = new Float32Array(n * n), kmDeg = (Math.PI * m.radiusKm) / 180;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const E = (i + 0.5) * cell - half, N = half - (j + 0.5) * cell, x = E * Math.cos(turn) - N * Math.sin(turn), y = E * Math.sin(turn) + N * Math.cos(turn);
    const la = lat + y / kmDeg, lo = lon + x / (kmDeg * Math.cos((la * Math.PI) / 180));
    out[j * n + i] = reliefAt(m, dir(lo, la));
  }
  writeFileSync(e, Buffer.from(out.buffer)); console.log(`${n} x ${n}, N ${m.N}, radius ${m.radiusKm}`);
}
