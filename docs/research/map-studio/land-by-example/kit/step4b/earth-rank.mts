// Step 4B, the ranking's test on the Earth (D4053): the size of the cause (ranges.ts, `strengthOf`) of every real range
// of the builder's list, and of the Earth's own plate lines as a planet's are told to the builder (Bird's steps,
// ../step4a/earth-lines.mts). The Himalaya's and the Andes' must stand on top, old worn ranges low.
//   node earth-rank.mts <earth-lines.json> <out prefix>
// Writes <out>-strength.png: the Earth with its plate lines a range belongs on, drawn by strength as a planet's are
// (facts.mts), and the list's ranges thin in blue.
import { readFileSync } from 'node:fs';
import { libraryOf } from '../../../../../../src/planet/real-land/choose.ts';
import { rangeLinesOf, type PlanetCauses } from '../../../../../../src/planet/real-land/causes.ts';
import { gridRaster } from '../../../../../../src/planet/real-land/lay.ts';
import { EARTH_KM, kmBetween } from '../../../../../../src/planet/real-land/pieces.ts';
import { RANGE, lineAt, lineKm, GREAT, HIGH, MIDDLING } from '../../../../../../src/planet/real-land/ranges.ts';
import { earthGrid, shape } from '../step1/common.mts';
import { lonLat, unit, worldPicture, drawLine, png } from '../step4a/common.mts';

const [linesPath, out] = process.argv.slice(2);
const earth = await earthGrid(), es = shape(earth, EARTH_KM), lib = libraryOf(es, gridRaster(earth));
const NAME: Record<number, string> = { [RANGE.coast]: 'coast', [RANGE.collision]: 'collision', [RANGE.old]: 'old', [RANGE.arc]: 'arc' };
const klass = (s: number) => (s >= GREAT ? 'great' : s >= HIGH ? 'high' : s >= MIDDLING ? 'middling' : 'low');
const mean = (v: ArrayLike<number>) => Array.from(v).reduce((a, b) => a + b, 0) / v.length;
console.log('The real ranges of the list, by the size of their cause (the whole range; and its strongest and weakest place):');
console.log('  size  most least  class     kind        km  rate  land(high side, other)  top m  broad km  name');
for (const r of [...lib.ranges].filter((r) => r.kind !== RANGE.arc).sort((a, b) => b.size - a.size)) console.log(`  ${r.size.toFixed(2)}  ${Math.max(...r.strength).toFixed(2)}  ${Math.min(...r.strength).toFixed(2)}  ${klass(r.size).padEnd(9)} ${NAME[r.kind].padEnd(9)} ${String(Math.round(lineKm(r.line))).padStart(5)} ${String(r.rate).padStart(5)}   ${r.across.lands[0].toFixed(2)} ${r.across.lands[1].toFixed(2)}  ${mean(r.across.top).toFixed(0).padStart(16)} ${mean(r.across.wide).toFixed(0).padStart(7)}    ${r.name}`);
// The Earth's own plate lines, as a planet's are told.
const all = JSON.parse(readFileSync(linesPath, 'utf8')) as Array<{ kind: number; rate: number; side: number; pts: Array<[number, number]> }>;
const start = [0], xyz: number[] = [];
for (const l of all) { for (const [lon, lat] of l.pts) xyz.push(...unit(lon, lat)); start.push(xyz.length / 3); }
const causes: PlanetCauses = { lineStart: Int32Array.from(start), lineXyz: Float32Array.from(xyz), lineKind: Uint8Array.from(all.map((l) => l.kind)), lineRate: Float32Array.from(all.map((l) => l.rate)), lineSide: Int8Array.from(all.map((l) => l.side)) };
const lines = rangeLinesOf(causes, es), p: [number, number, number] = [0, 0, 0];
/** The list's range nearest to a place (within 500 km of one of its points). */
const nearest = (at: [number, number]) => { let best = '', d = 500; for (const r of lib.ranges) for (let i = 0; i < r.line.n; i += 2) { const q = lonLat(r.line.xyz[3 * i], r.line.xyz[3 * i + 1], r.line.xyz[3 * i + 2]), k = kmBetween(at, q, EARTH_KM); if (k < d) { d = k; best = r.name; } } return best; };
console.log(`\nThe Earth's own plate lines that the builder takes for ranges (${lines.length}; island arcs left out), by the size of their cause:`);
console.log('  size  most  class     kind        km  rate  land(high side, other)  top m  broad km  at            by');
for (const l of lines.filter((l) => l.kind !== RANGE.arc)) { lineAt(l.line, lineKm(l.line) / 2, p); const at = lonLat(p[0], p[1], p[2]); console.log(`  ${l.size.toFixed(2)}  ${Math.max(...l.strength).toFixed(2)}  ${klass(l.size).padEnd(9)} ${NAME[l.kind].padEnd(9)} ${String(Math.round(lineKm(l.line))).padStart(5)} ${l.rate.toFixed(1).padStart(5)}   ${l.across.lands[0].toFixed(2)} ${l.across.lands[1].toFixed(2)}  ${mean(l.across.top).toFixed(0).padStart(16)} ${mean(l.across.wide).toFixed(0).padStart(7)}    ${at.map((v) => v.toFixed(0)).join(', ').padEnd(12)}  ${nearest(at)}`); }
const pic = worldPicture(earth.data, earth.width, earth.height, 2048), pts = (l: { line: { n: number; xyz: Float64Array } }) => Array.from({ length: l.line.n }, (_, i) => [l.line.xyz[3 * i], l.line.xyz[3 * i + 1], l.line.xyz[3 * i + 2]] as [number, number, number]);
for (const r of lib.ranges) drawLine(pic.px, pic.w, pic.h, pts(r), [90, 170, 255], 0);
for (const l of [...lines].reverse()) { const s = l.size; drawLine(pic.px, pic.w, pic.h, pts(l), l.kind === RANGE.arc ? [90, 255, 160] : s >= GREAT ? [255, 30, 30] : s >= HIGH ? [255, 150, 40] : s >= MIDDLING ? [255, 235, 80] : [235, 235, 235], s >= GREAT ? 3 : s >= HIGH ? 2 : 1, l.side); }
png(`${out}-strength.png`, pic.px, pic.w, pic.h);
