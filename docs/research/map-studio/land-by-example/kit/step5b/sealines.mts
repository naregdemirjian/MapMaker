// Step 5B, the sea (D4071): a planet's own trenches of today, line by line, as the builder is told them: how long each
// is, how fast it closes, how old the floor going down is, and where it runs (by land: within the builder's shore zone;
// in the open sea: the rest, where the floor lies deeper than 1,500 m); and how deep a trench stands along it, on the
// planet's own floor and on a built land's (the deepest within 100 km of the line against the floor 250 to 400 km out on
// the side of the plate going down).
//   node sealines.mts <a kept project's folder> <planet-heights.i16> [<a built land's base.i16>] [PNG=<file>]
// PNG: the built land (or the planet's own) with the lines drawn: a trench pink (ticks to the plate above), a ridge white.
import { ballCell, smoothOnBall } from '../../../../../../src/planet/real-land/ball.ts';
import { SHAPE_N, SHAPE_WIDE } from '../../../../../../src/planet/real-land/describe.ts';
import { ballLine, beside, lineAt, lineKm } from '../../../../../../src/planet/real-land/ranges.ts';
import { SHORE_KM } from '../../../../../../src/planet/real-land/choose.ts';
import { lonLatOf, type V3 } from '../../../../../../src/planet/detail/cube.ts';
import { planetGrid, readerOf, shape } from '../step1/common.mts';
import { planetOf, linesOf, worldPicture, drawLine, LINE } from '../step4a/common.mts';
import { png } from '../step1/view.mts';

const [keep, ownPath, builtPath] = process.argv.slice(2), R = Number(process.env.RADIUS ?? 6371);
const { features } = await planetOf(keep), grid = planetGrid(ownPath), own = readerOf(grid), built = builtPath ? readerOf(planetGrid(builtPath)) : null, ps = shape(grid, R);
const W = SHAPE_WIDE, r2 = SHAPE_N / W, some = new Float32Array(6 * W * W);
for (let f = 0; f < 6; f++) for (let j = 0; j < SHAPE_N; j++) for (let i = 0; i < SHAPE_N; i++) if (ps.share[(f * SHAPE_N + j) * SHAPE_N + i] > 0.02) some[(f * W + ((j / r2) | 0)) * W + ((i / r2) | 0)] = 1;
const nearLand = smoothOnBall(W, [some], SHORE_KM / 3 / R).fields[0];
const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
/** How deep a trench stands at a place of a line: the deepest within 100 km across it, below the floor 250 to 400 km out to the side of the plate going down (both sides' mean where that is not known). */
function standsAt(read: (p: ArrayLike<number>) => number, side: number): number {
  let deepest = 0, s = 0, c = 0;
  for (let off = -100; off <= 100; off += 10) { beside(p, d, 1, off, R, q); deepest = Math.min(deepest, read(q)); }
  for (const g of side ? [-side] : [1, -1]) for (let off = 250; off <= 400; off += 50) { beside(p, d, g, off, R, q); const v = read(q); if (v < -1000) { s += v; c++; } }
  return c ? s / c - deepest : 0;
}
const all = linesOf(features);
console.log(`${all.filter((l) => l.kind === LINE.trench).length} trenches, ${all.filter((l) => l.kind === LINE.ridge).length} ridges of today`);
const rows: string[] = [];
let open = 0, by = 0;
all.forEach((l, i) => {
  if (l.kind !== LINE.trench || l.pts.length < 2) return;
  const line = ballLine(l.pts, R), L = lineKm(line);
  let o = 0, ownS = 0, builtS = 0, n = 0, run = 0, longest = 0;
  for (let k = 0; k < line.n; k++) {
    lineAt(line, k * line.stepKm, p, d);
    const sea = nearLand[ballCell(W, p)] <= 0 && own(p) < -1500;
    if (sea) { o++; run++; longest = Math.max(longest, run); ownS += standsAt(own, l.side); if (built) builtS += standsAt(built, l.side); n++; } else run = 0;
  }
  lineAt(line, L / 2, p);
  const at = lonLatOf(p), oKm = o * line.stepKm;
  open += oKm; by += L - oKm;
  rows.push(`${String(i).padStart(4)} at ${at[0].toFixed(0).padStart(5)}, ${at[1].toFixed(0).padStart(4)}: ${Math.round(L).toString().padStart(5)} km, ${l.rate.toFixed(0).padStart(4)} mm a year, floor of ${l.slabAge.toFixed(0).padStart(4)} Myr; in the open sea ${Math.round(oKm).toString().padStart(5)} km (the longest stretch ${Math.round(longest * line.stepKm)})${n ? `, a trench ${Math.round(ownS / n)} m deep on the planet's own floor${built ? `, ${Math.round(builtS / n)} m on the built` : ''}` : ''}`);
});
console.log(rows.join('\n'));
console.log(`in the open sea ${Math.round(open).toLocaleString('en')} km of trench, by land ${Math.round(by).toLocaleString('en')} km`);
if (process.env.PNG) {
  const g = builtPath ? planetGrid(builtPath) : grid, pic = worldPicture(g.data, g.width, g.height, 2048);
  for (const l of all) if (l.kind === LINE.trench) drawLine(pic.px, pic.w, pic.h, l.pts, [255, 60, 220], 1, l.side); else if (l.kind === LINE.ridge) drawLine(pic.px, pic.w, pic.h, l.pts, [235, 235, 235], 0);
  png(process.env.PNG, pic.px, pic.w, pic.h);
}
// The trenches joined end to end (ends within JOIN km, the plate above on the same hand going through): systems.
{
  const JOIN = Number(process.env.JOIN ?? 250), tr = all.map((l, i) => ({ l, i })).filter(({ l }) => l.kind === LINE.trench && l.pts.length >= 2 && l.side !== 0);
  const ends = tr.map(({ l }) => [l.pts[0], l.pts[l.pts.length - 1]]), of = tr.map((_, i) => i), root = (i: number): number => { while (of[i] !== i) i = of[i]; return i; };
  const km = (a: ArrayLike<number>, b: ArrayLike<number>) => R * Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  for (let a = 0; a < tr.length; a++) for (let b = a + 1; b < tr.length; b++) for (const ea of [0, 1]) for (const eb of [0, 1]) {
    if (km(ends[a][ea], ends[b][eb]) > JOIN) continue;
    const same = ea !== eb;
    if ((tr[a].l.side === tr[b].l.side) === same) of[root(b)] = root(a);
  }
  const sys = new Map<number, { km: number; rated: number; open: number; n: number; at: number[]; most: number }>();
  tr.forEach(({ l }, k) => {
    const line = ballLine(l.pts, R), L = lineKm(line), s = sys.get(root(k)) ?? { km: 0, rated: 0, open: 0, n: 0, at: [0, 0, 0], most: 0 };
    let o = 0;
    for (let q = 0; q < line.n; q++) { lineAt(line, q * line.stepKm, p, d); if (nearLand[ballCell(W, p)] <= 0 && own(p) < -1500) o++; }
    lineAt(line, L / 2, p);
    s.km += L; s.rated += L * l.rate; s.open += o * line.stepKm; s.n++; s.most = Math.max(s.most, l.rate); for (let q = 0; q < 3; q++) s.at[q] += p[q] * L;
    sys.set(root(k), s);
  });
  console.log(`\n${sys.size} systems of trenches (joined within ${JOIN} km):`);
  for (const s of [...sys.values()].sort((a, b) => b.km - a.km)) { const at = lonLatOf(s.at.map((v) => v / Math.hypot(...s.at)) as V3); console.log(`  at ${at[0].toFixed(0).padStart(5)}, ${at[1].toFixed(0).padStart(4)}: ${Math.round(s.km).toString().padStart(5)} km in ${s.n} lines, ${(s.rated / s.km).toFixed(0).padStart(4)} mm a year (the fastest ${s.most.toFixed(0)}), ${Math.round(s.open)} km in the open sea`); }
}
