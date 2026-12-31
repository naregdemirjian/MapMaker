// Step 4A, the first measure (D4045): a kept planet's plate lines by kind drawn over its land, and where its high ground
// lies against them.
//   node lines.mts <a kept project's folder> <heights.i16 (4096 × 2048)> <out prefix> [name]
// Writes <out>-lines.png (the land with its lines: ridges white, rifts yellow, trenches pink with ticks to the plate
// above, collisions red, transforms grey; arc volcanoes orange dots, hotspots' cyan; cells of crust that was joined on
// (sutures) or added (accreted) as small black and brown dots), <out>-lines.json (the lines and points, degrees) and
// says: how long each kind of line is, how much of it runs on or by land, and how far the high ground lies from them.
import { readFileSync, writeFileSync } from 'node:fs';
import { planetOf, linesOf, lonLat, worldPicture, drawLine, dot, png, COLOUR, LINE, POINT, unit } from './common.mts';
import { coarse } from './form.mts';
import { TAG, CRUST } from '../../../../../../src/planet/tectonics/plates.ts';

const [keep, heights, out, name = 'the planet'] = process.argv.slice(2), KM = 6371.0088;
const { mesh, features, history } = await planetOf(keep), lines = linesOf(features);
const b = readFileSync(heights), g = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 2 * 4096 * 2048)), W = 2048, H = 1024, z = coarse(g, 4096, 2048, W);
const at = (p: ArrayLike<number>) => { const [lo, la] = lonLat(p[0], p[1], p[2]); return z[Math.max(0, Math.min(H - 1, Math.floor(((90 - la) / 180) * H))) * W + (((Math.floor(((lo + 180) / 360) * W) % W) + W) % W)]; };
const { px, w, h } = worldPicture(g, 4096, 2048, W);
// The cells' own marks.
const P = history.times.length - 1, n = mesh.n, tags = history.tags as Uint8Array, kinds = history.kinds as Uint8Array;
for (let c = 0; c < n; c++) {
  const t = tags[c], [lo, la] = lonLat(mesh.xyz[3 * c], mesh.xyz[3 * c + 1], mesh.xyz[3 * c + 2]);
  if (kinds[P * n + c] !== CRUST.continental) continue;
  if (t & TAG.suture) dot(px, w, h, lo, la, [0, 0, 0], 2); else if (t & TAG.accreted) dot(px, w, h, lo, la, [120, 70, 20], 2); else if (t & TAG.rift) dot(px, w, h, lo, la, [255, 214, 64], 1);
}
for (const l of lines) drawLine(px, w, h, l.pts, COLOUR[l.kind], l.kind === LINE.trench || l.kind === LINE.collision ? 2 : 1, l.kind === LINE.trench ? l.side : 0);
for (let i = 0; i < features.pointKind.length; i++) { const [lo, la] = lonLat(features.pointXyz[3 * i], features.pointXyz[3 * i + 1], features.pointXyz[3 * i + 2]); dot(px, w, h, lo, la, features.pointKind[i] === POINT.arc ? [255, 150, 30] : features.pointKind[i] === POINT.hotspot ? [60, 255, 255] : [40, 160, 160], 1); }
png(`${out}-lines.png`, px, w, h);

// The lines' own numbers: each sampled every 50 km; "by land": land within 300 km on the upper side (a trench) or on either side.
const side = (a: number[], b2: number[], s: number, km: number) => { const m = [a[0] + b2[0], a[1] + b2[1], a[2] + b2[2]], ml = Math.hypot(m[0], m[1], m[2]), left = [m[1] * (b2[2] - a[2]) - m[2] * (b2[1] - a[1]), m[2] * (b2[0] - a[0]) - m[0] * (b2[2] - a[2]), m[0] * (b2[1] - a[1]) - m[1] * (b2[0] - a[0])], k = Math.hypot(left[0], left[1], left[2]) || 1, e = (s * km) / KM; return [(m[0] / ml) * Math.cos(e) + (left[0] / k) * Math.sin(e), (m[1] / ml) * Math.cos(e) + (left[1] / k) * Math.sin(e), (m[2] / ml) * Math.cos(e) + (left[2] / k) * Math.sin(e)]; };
const NAMES: Record<number, string> = { [LINE.ridge]: 'ridges', [LINE.rift]: 'rifts', [LINE.trench]: 'trenches', [LINE.collision]: 'collisions', [LINE.transform]: 'transforms' };
const sum: Record<number, { all: number; land: number; high1: number; high2: number }> = {};
const makers: Array<{ kind: number; rate: number; side: number; pts: Array<[number, number]> }> = [];
for (const l of lines) {
  const s = (sum[l.kind] ??= { all: 0, land: 0, high1: 0, high2: 0 });
  let run: Array<[number, number]> = [];
  for (let q = 0; q + 1 < l.pts.length; q++) {
    const a = l.pts[q], c = l.pts[q + 1], d = Math.acos(Math.max(-1, Math.min(1, a[0] * c[0] + a[1] * c[1] + a[2] * c[2]))) * KM;
    const sides = l.kind === LINE.trench ? [l.side || 1] : [1, -1];
    let land = false, top = -1e9;
    for (const sg of sides) for (const km of [60, 120, 200, 300]) { const v = at(side(a as number[], c as number[], sg, km)); if (v > 0) land = true; if (v > top) top = v; }
    s.all += d;
    if (land) { s.land += d; if (top >= 1000) s.high1 += d; if (top >= 2000) s.high2 += d; }
    if (land && (l.kind === LINE.trench || l.kind === LINE.collision)) { if (!run.length) run.push(lonLat(a[0], a[1], a[2])); run.push(lonLat(c[0], c[1], c[2])); } else if (run.length) { makers.push({ kind: l.kind, rate: l.rate, side: l.side, pts: run }); run = []; }
  }
  if (run.length) makers.push({ kind: l.kind, rate: l.rate, side: l.side, pts: run });
}
console.log(`${name}: ${lines.length} stretches of line`);
for (const k of [LINE.trench, LINE.collision, LINE.rift, LINE.ridge, LINE.transform]) { const s = sum[k]; if (s) console.log(`  ${NAMES[k].padEnd(11)} ${Math.round(s.all).toLocaleString('en').padStart(7)} km; by land ${Math.round(s.land).toLocaleString('en').padStart(7)} km, of that with ground over 1,000 m within 300 km ${Math.round(s.high1).toLocaleString('en').padStart(7)} km, over 2,000 m ${Math.round(s.high2).toLocaleString('en').padStart(7)} km`); }
// The high ground's distance from the range-making lines by land.
const pts: number[][] = [];
for (const m of makers) for (let q = 0; q + 1 < m.pts.length; q++) { const a = unit(...m.pts[q]), c = unit(...m.pts[q + 1]); for (let t = 0; t < 4; t++) { const v = [a[0] + ((c[0] - a[0]) * t) / 4, a[1] + ((c[1] - a[1]) * t) / 4, a[2] + ((c[2] - a[2]) * t) / 4], l = Math.hypot(v[0], v[1], v[2]); pts.push([v[0] / l, v[1] / l, v[2] / l]); } }
for (const level of [1000, 2000]) {
  const bins = [0, 0, 0, 0]; let all = 0;
  for (let j = 0; j < H; j += 2) { const la = 90 - ((j + 0.5) * 180) / H, c = Math.cos((la * Math.PI) / 180); if (Math.abs(la) > 66) continue; for (let i = 0; i < W; i += 2) { if (!(z[j * W + i] >= level)) continue; const p = unit(-180 + ((i + 0.5) * 360) / W, la); let best = -1; for (const q of pts) { const d = q[0] * p[0] + q[1] * p[1] + q[2] * p[2]; if (d > best) best = d; } const km = Math.acos(Math.min(1, best)) * KM; bins[km < 300 ? 0 : km < 600 ? 1 : km < 1000 ? 2 : 3] += c; all += c; } }
  console.log(`  ground over ${level} m: ${bins.map((v) => `${((100 * v) / Math.max(1e-9, all)).toFixed(0)} %`).join(', ')} of it within 300, 300 to 600, 600 to 1,000 and beyond 1,000 km of a trench or collision by land`);
}
const tagged = (bit: number) => { let s = 0; for (let c = 0; c < n; c++) if (kinds[P * n + c] === CRUST.continental && tags[c] & bit) s++; return s; };
let cont = 0; for (let c = 0; c < n; c++) if (kinds[P * n + c] === CRUST.continental) cont++;
console.log(`  continental cells ${cont}; of them sutured ${tagged(TAG.suture)}, accreted ${tagged(TAG.accreted)}, rifted ${tagged(TAG.rift)}, arc ${tagged(TAG.arc)}, hotspot ${tagged(TAG.hotspot)}; arc volcanoes ${[...features.pointKind].filter((k) => k === POINT.arc).length}, hotspot volcanoes ${[...features.pointKind].filter((k) => k === POINT.hotspot).length}`);
writeFileSync(`${out}-lines.json`, JSON.stringify(makers.map((m) => ({ ...m, pts: m.pts.map(([a, c]) => [+a.toFixed(2), +c.toFixed(2)]) }))));
writeFileSync(`${out}-all-lines.json`, JSON.stringify(lines.map((l) => ({ kind: l.kind, rate: +l.rate.toFixed(1), side: l.side, slabAge: Math.round(l.slabAge), pts: l.pts.map((p) => lonLat(p[0], p[1], p[2]).map((v) => +v.toFixed(2))) }))));
