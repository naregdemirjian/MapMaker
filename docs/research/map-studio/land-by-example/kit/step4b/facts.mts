// Step 4B, the first measure (D4053): what a kept planet's history keeps of each line a range belongs on, and how
// those facts sit beside the planet's own heights.
//   node facts.mts <a kept project's folder> <heights.i16 (4096 × 2048)> <out prefix>
// Says first what the history holds at all (how many pictures of the past, which fields). Then of every line the
// builder takes for a range (causes.ts): its kind, length, rate; how much land stands to each side; how thick the
// crust is by it and how much thickened crust lies across it; how long the line has gone on (read back through the
// history's pictures); how high and how broad the planet's own land stands there; and the strength the builder gives
// it (causes.ts). Writes <out>-facts.json and <out>-strength.png: the planet's own land with the lines drawn by strength
// (a great cause broad and red, a high one orange, a middling one yellow, a low one white; island arcs green).
import { writeFileSync } from 'node:fs';
import { causesOf, rangeLinesOf } from '../../../../../../src/planet/real-land/causes.ts';
import { RANGE, lineAt, lineKm, beside, STEP_KM, GREAT, HIGH, MIDDLING } from '../../../../../../src/planet/real-land/ranges.ts';
import { ballRead } from '../../../../../../src/planet/real-land/ball.ts';
import { SHAPE_N, SHAPE_WIDE } from '../../../../../../src/planet/real-land/describe.ts';
import { quatMul, quatRotate, walkNearest, CRUST } from '../../../../../../src/planet/tectonics/plates.ts';
import { planetGrid, shape } from '../step1/common.mts';
import { planetOf, lonLat, worldPicture, drawLine, png } from '../step4a/common.mts';

const [keep, heights, out] = process.argv.slice(2), R = 6371.0088;
const { mesh, features, history } = await planetOf(keep), grid = planetGrid(heights), ps = shape(grid, R);
const n = mesh.n, F = history.times.length, P = F - 1, times = Array.from(history.times as ArrayLike<number>);
console.log(`the history: ${F} pictures, from ${times[0].toFixed(0)} Myr ago, ${(times[0] / Math.max(1, F - 1)).toFixed(1)} Myr apart; cells ${n} (${Math.sqrt((4 * Math.PI * R * R) / n).toFixed(0)} km); kept of the present, per cell: ${['age', 'thickness', 'boundary', 'boundaryRate', 'tags', 'sediment', 'discharge'].filter((k) => (history as any)[k]?.length === n).join(', ')}; per picture and cell: ${['heights', 'plates', 'kinds'].filter((k) => (history as any)[k]?.length === n * F).join(', ')}; each plate's turning per picture: ${history.frameRotations ? 'yes' : 'no'}`);
const thick = history.thickness as ArrayLike<number>, kindsAll = history.kinds as ArrayLike<number>, platesAll = history.plates as ArrayLike<number>, rot = history.frameRotations as ArrayLike<Float64Array> | undefined;
const two = new Float32Array(2);
const landAt = (p: ArrayLike<number>) => { ballRead(SHAPE_WIDE, [ps.wide], p, two); return two[0]; };
const tallAt = (p: ArrayLike<number>) => { ballRead(SHAPE_N, [ps.tall, ps.near], p, two); return two[1] > 0.3 ? two[0] : 0; };
let hint = 0;
const cellAt = (p: ArrayLike<number>) => (hint = walkNearest(mesh, p[0], p[1], p[2], hint));
const conj = (q: ArrayLike<number>) => Float64Array.of(q[0], -q[1], -q[2], -q[3]);
/** A place carried back with its crust from picture f + 1 to picture f (null: its plate did not exist then). */
function back(x: number[], f: number): number[] | null {
  if (!rot) return null;
  const id = platesAll[(f + 1) * n + cellAt(x)], r0 = rot[f], r1 = rot[f + 1];
  if (id === 255 || 8 * id + 7 >= r0.length || 8 * id + 7 >= r1.length || r0[8 * id + 7] !== 1 || r1[8 * id + 7] !== 1) return null;
  const q = quatMul(r1.subarray(8 * id, 8 * id + 4), conj(r0.subarray(8 * id, 8 * id + 4))), o = [0, 0, 0];
  quatRotate(conj(q), x[0], x[1], x[2], o);
  return o;
}
const ang = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
/** Whether sea floor lay between two places at a picture (any oceanic cell on the way from one to the other). */
function oceanBetween(a: number[], b: number[], f: number): boolean {
  const d = ang(a, b) * R, k = Math.max(2, Math.ceil(d / 100));
  for (let t = 0; t <= k; t++) { const u = t / k, v = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], l = Math.hypot(v[0], v[1], v[2]), c = cellAt([v[0] / l, v[1] / l, v[2] / l]); if (kindsAll[f * n + c] === CRUST.oceanic || kindsAll[f * n + c] === CRUST.none) return true; }
  return false;
}

const causes = causesOf(features, history as any, mesh.xyz), lines = rangeLinesOf(causes, ps);
const NAME: Record<number, string> = { [RANGE.coast]: 'coast', [RANGE.collision]: 'collision', [RANGE.old]: 'old', [RANGE.arc]: 'arc' };
const p: [number, number, number] = [0, 0, 0], d: [number, number, number] = [0, 0, 0], q: [number, number, number] = [0, 0, 0];
const rows: any[] = [];
for (const l of lines) {
  const L = lineKm(l.line), side = l.side || 1;
  let crest = 0, broad = 0, tMax = 0, cross = 0, landA = 0, landB = 0, c = 0, since = 0, short = 0, sinceN = 0;
  for (let km = 0; km <= L; km += 100) {
    lineAt(l.line, km, p, d); c++;
    // The planet's own land: the highest within 400 km (to the high side, or either), and how broad the ground at least half as high is.
    let top = 0;
    for (const g of l.side ? [side] : [1, -1]) for (let off = 0; off <= 400; off += 25) { beside(p, d, g, off, R, q); top = Math.max(top, tallAt(q)); }
    crest += top;
    const level = Math.max(700, top / 2);
    for (let off = l.side ? -300 : -600; off <= (l.side ? 900 : 600); off += 25) { beside(p, d, side, off, R, q); if (tallAt(q) >= level) broad += 25; }
    // The crust: the thickest within 400 km, and how much of it above 38 km lies across the line (km²).
    let t = 0;
    for (let off = -600; off <= 900; off += 50) { beside(p, d, side, off, R, q); const th = thick[cellAt(q)]; if (Math.abs(off) <= 400 && th > t) t = th; cross += Math.max(0, th - 38) * 50; }
    tMax += t;
    // Land to each side: the mean of the land's share within 200 km at 300, 700, 1,100 and 1,500 km, straight across and 35° to either hand.
    for (const g of [1, -1]) { let s = 0, w = 0; for (const far of [300, 700, 1100, 1500]) for (const turn of [-0.6, 0, 0.6]) { const dir: [number, number, number] = [d[0] * Math.cos(turn) + (p[1] * d[2] - p[2] * d[1]) * Math.sin(turn), d[1] * Math.cos(turn) + (p[2] * d[0] - p[0] * d[2]) * Math.sin(turn), d[2] * Math.cos(turn) + (p[0] * d[1] - p[1] * d[0]) * Math.sin(turn)]; beside(p, dir, g, far, R, q); s += landAt(q); w++; } if (g * side > 0) landA += s / w; else landB += s / w; }
    // How long: two places 200 km to each side of the line carried back with their own crust, picture by picture,
    // until sea floor lies between them (a collision began when the sea between closed), or one of them is no
    // continent any more; and how much nearer they have come since (km).
    if (rot && (l.kind === RANGE.collision || l.kind === RANGE.coast) && km % 200 === 0) {
      beside(p, d, 1, 200, R, q); let a: number[] | null = [...q]; beside(p, d, -1, 200, R, q); let b: number[] | null = [...q];
      const d0 = ang(a, b) * R; let at = 0, gone = d0;
      for (let f = P - 1; f >= 0 && a && b; f--) {
        a = back(a, f); b = a && back(b, f);
        if (!a || !b) break;
        const apart = ang(a, b) * R;
        if (l.kind === RANGE.collision ? oceanBetween(a, b, f) : !oceanBetween(a, b, f) || apart < gone - 1) { break; }
        at = times[f]; gone = apart;
      }
      since += at; short += Math.abs(gone - d0); sinceN++;
    }
  }
  lineAt(l.line, L / 2, p);
  rows.push({ kind: NAME[l.kind], km: Math.round(L), side: l.side, rate: +l.rate.toFixed(1), crest: Math.round(crest / c), broad: Math.round(broad / c), thick: +(tMax / c).toFixed(1), cross: Math.round(cross / c), landHigh: +(landA / c).toFixed(2), landOther: +(landB / c).toFixed(2), since: sinceN ? Math.round(since / sinceN) : null, shortened: sinceN ? Math.round(short / sinceN) : null, strength: +l.size.toFixed(2), most: +Math.max(...l.strength).toFixed(2), at: lonLat(p[0], p[1], p[2]).map((v) => Math.round(v)), pts: Array.from({ length: l.line.n }, (_, i) => lonLat(l.line.xyz[3 * i], l.line.xyz[3 * i + 1], l.line.xyz[3 * i + 2]).map((v) => +v.toFixed(2))) });
}
const by = process.env.BY ?? 'crest';
rows.sort((a, b) => b[by] - a[by]);
console.log(`${lines.length} lines a range belongs on. By ${by}:`);
console.log('  kind        km  rate  crest broad  thick  cross  land(high side, other)  since Myr  nearer km  strength  at');
for (const r of rows) console.log(`  ${r.kind.padEnd(9)} ${String(r.km).padStart(5)} ${String(r.rate).padStart(5)} ${String(r.crest).padStart(6)} ${String(r.broad).padStart(5)} ${String(r.thick).padStart(6)} ${String(r.cross).padStart(6)}   ${r.landHigh.toFixed(2)} ${r.landOther.toFixed(2)}  ${String(r.since ?? '–').padStart(12)} ${String(r.shortened ?? '–').padStart(9)} ${r.strength.toFixed(2).padStart(8)} (at most ${r.most.toFixed(2)})   ${r.at.join(', ')}`);
// How the facts go with the planet's own height (rank correlation over the lines, each weighed alike).
const rank = (v: number[]) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = new Array(v.length); o.forEach(([, i], k) => (r[i] = k)); return r; };
const corr = (a: number[], b: number[]) => { const ra = rank(a), rb = rank(b), m = (a.length - 1) / 2; let s = 0, sa = 0, sb = 0; for (let i = 0; i < a.length; i++) { s += (ra[i] - m) * (rb[i] - m); sa += (ra[i] - m) ** 2; sb += (rb[i] - m) ** 2; } return s / Math.sqrt(sa * sb || 1); };
{ const some = rows.filter((r) => r.kind !== 'arc'); console.log(`  all ${some.length} lines (no arcs): the strength goes with the planet's own crest ${corr(some.map((r) => r.crest), some.map((r) => r.strength)).toFixed(2)}, with its thickest crust ${corr(some.map((r) => r.thick), some.map((r) => r.strength)).toFixed(2)}, with the rate ${corr(some.map((r) => r.rate), some.map((r) => r.strength)).toFixed(2)}`); }
for (const kind of ['collision', 'coast']) {
  const some = rows.filter((r) => r.kind === kind && r.rate > 0);
  if (some.length < 4) continue;
  const crest = some.map((r) => r.crest);
  console.log(`  ${kind} (${some.length} lines of today): the planet's own crest goes with the rate ${corr(crest, some.map((r) => r.rate)).toFixed(2)}, the thickest crust ${corr(crest, some.map((r) => r.thick)).toFixed(2)}, thickened crust across ${corr(crest, some.map((r) => r.cross)).toFixed(2)}, land on the lesser side ${corr(crest, some.map((r) => Math.min(r.landHigh, r.landOther))).toFixed(2)}, how long ${corr(crest, some.map((r) => r.since ?? 0)).toFixed(2)}, how much nearer ${corr(crest, some.map((r) => r.shortened ?? 0)).toFixed(2)}, the strength ${corr(crest, some.map((r) => r.strength)).toFixed(2)} (1: the same order, 0: none)`);
}
writeFileSync(`${out}-facts.json`, JSON.stringify(rows));
// The picture: the planet's own land, the lines by strength.
const pic = worldPicture(grid.data, 4096, 2048, 2048);
const unit = (lon: number, lat: number): [number, number, number] => { const lo = (lon * Math.PI) / 180, la = (lat * Math.PI) / 180; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
for (const r of [...rows].sort((a, b) => a.strength - b.strength)) { const s = Math.max(0, Math.min(1, r.strength)); drawLine(pic.px, pic.w, pic.h, r.pts.map((v: [number, number]) => unit(v[0], v[1])), r.kind === 'arc' ? [90, 255, 160] : s >= GREAT ? [255, 30, 30] : s >= HIGH ? [255, 150, 40] : s >= MIDDLING ? [255, 235, 80] : [235, 235, 235], s >= GREAT ? 3 : s >= HIGH ? 2 : 1, r.side); }
png(`${out}-strength.png`, pic.px, pic.w, pic.h);
void STEP_KM;
