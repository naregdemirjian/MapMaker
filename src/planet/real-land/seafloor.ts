// Land from the real Earth (Map Studio, D4069): the open sea's floor from real sea floor.
//
// Far from land a planet's own sea floor is the engine's: the right depths in the large (as deep as the Earth's, with
// as much trench), but smooth (a tenth of the Earth's small relief), its trenches strokes, its chains rows of dots. So
// the floor far from land is laid from real sea floor, as the land is laid from real land:
//   - along a planet's trenches of today, real trenches of the open ocean (the Mariana, the Tonga, the Aleutian…): the
//     real trench's line on the planet's line, its arc on the side of the plate above; one real trench as far as it
//     reaches, in as few pieces as reach it (`SEA_ALONG_KM`);
//   - along its spreading ridges, real ridges that spread about as fast (the East Pacific Rise: fast and smooth; the
//     Mid-Atlantic Ridge: slow, with its rift valley and fracture zones);
//   - everywhere else, real floor that lies about as deep, far from any real land, trench or ridge, turned so that it
//     deepens the way the planet's floor does (a floor's grain runs with the ridge it was made at).
// The planet's own depths stay the guide: every piece's floor is brought to the planet's depth from place to place (its
// `sea` factors), and near land nothing changes (choose.ts).
import { dirOf, lonLatOf, type V3 } from '../detail/cube.ts';
import { ballRead } from './ball.ts';
import { SHAPE_N, SHAPE_WIDE, evenPlaces, type Shape } from './describe.ts';
import { EARTH_KM, frameAt, fromPlane, kmBetween, toPlane } from './pieces.ts';
import { ballLine, beside, lineAt, lineKm, type BallLine } from './ranges.ts';
import type { PlanetCauses } from './causes.ts';
import { LINE } from '../tectonics/features.ts';

/** The kinds of line on a sea floor. */
export const SEA = { ridge: 1, trench: 2 } as const;
/** Along a line one piece carries at most so much of it (km: a line in few pieces has few joins, where a real line's run is offset against the next piece's; but a piece reaches 720 km from its middle, and its belt with the room round it must end well inside that: at its rim a piece's ground ends within 80 km, a cut); its own floor reaches so far to either side of the line (km); a stretch of line shorter than this (km) gets none. */
export const SEA_ALONG_KM = 800, SEA_BELT_KM = 220, SEA_RUN_LEAST_KM = 300;
/** A trench's stretch in the open sea shorter than this (km) gets no real trench: a real trench so short is a stub of its arc, cut at both ends (a stroke again); the floor there is laid as the open floor round it. Round a line's belt a piece first takes so much more (km), which the floor laid after it may take back where the two join best: else every belt ends at its own straight edge. */
export const SEA_TRENCH_LEAST_KM = 700, SEA_ROOM_KM = 160;
/** Places of the floor between the lines: so far apart (km). */
export const SEA_PLACES_KM = 900;

/** A real line of the sea floor: its name, kind, the side the plate above a trench lies on walking along its points (1 left, −1 right), how fast a ridge spreads (mm a year, both sides together), its points (longitude, latitude). They are laid onto the real floor itself (`realSeaLines`): a point need only be within some 150 km. */
export type RealSeaLine = readonly [name: string, kind: number, side: number, rate: number, points: ReadonlyArray<readonly [number, number]>];
// (Trenches of the open ocean only, with small islands on their arcs: a trench by a great land (the Java, the
// Philippine, the Kuril, the Puerto Rico Trench) would lay that land's whole pedestal into a planet's open sea.)
export const REAL_SEA_LINES: ReadonlyArray<RealSeaLine> = [
  ['the Mariana Trench', SEA.trench, -1, 0, [[147.6, 23], [147.8, 20], [147.6, 17.5], [147, 15], [145.8, 13], [144, 11.8], [142, 11.2], [140.5, 10.8]]],
  ['the Izu-Bonin Trench', SEA.trench, -1, 0, [[141.9, 34.3], [142.2, 32], [142.6, 30], [143.2, 28], [143.4, 26]]],
  ['the Tonga Trench', SEA.trench, -1, 0, [[-172.4, -15.6], [-172.3, -18], [-173, -20.5], [-174.5, -23], [-175.5, -25.5]]],
  ['the Kermadec Trench', SEA.trench, -1, 0, [[-175.8, -27], [-176.5, -30], [-177.5, -32.5], [-178.6, -35]]],
  ['the Aleutian Trench', SEA.trench, 1, 0, [[170, 51.6], [175, 50.6], [180, 50.3], [-175, 50.3], [-170, 51], [-165, 52.6]]],
  ['the South Sandwich Trench', SEA.trench, -1, 0, [[-26, -55.5], [-24.9, -57], [-24.6, -58.5], [-25.5, -60]]],
  ['the East Pacific Rise', SEA.ridge, 0, 140, [[-104.3, 12], [-104.2, 9.5], [-102.7, 5], [-102.4, 0.5], [-106.5, -5], [-110.5, -10], [-112.6, -14], [-113.5, -19]]],
  ['the Southeast Indian Ridge', SEA.ridge, 0, 70, [[78, -38.5], [88, -42], [96, -46], [106, -49], [118, -49.7], [130, -50.2], [140, -51]]],
  ['the Central Indian Ridge', SEA.ridge, 0, 45, [[67.5, -3], [68, -9], [66.5, -14], [65.5, -18.5], [68.5, -23], [70, -25.5]]],
  ['the Mid-Atlantic Ridge in the north', SEA.ridge, 0, 24, [[-33, 36], [-37, 33.5], [-41, 30], [-43.5, 27], [-45, 24], [-46, 20], [-46.5, 16], [-45, 13.5]]],
  ['the Mid-Atlantic Ridge in the south', SEA.ridge, 0, 34, [[-13, -5], [-13.3, -10], [-14.5, -15], [-12.5, -20], [-12, -25], [-14, -30], [-14.5, -35], [-16, -40]]],
  ['the Southwest Indian Ridge', SEA.ridge, 0, 15, [[57.5, -32], [50, -37.5], [43, -41], [35, -45.5], [25, -52.5], [15, -52.5]]],
];

/** A real line laid onto the real floor: its line on the Earth, point by point at the floor's deepest (a trench) or shallowest (a ridge) within `ACROSS_KM` to either side. */
export interface SeaLine { name: string; kind: number; side: number; rate: number; line: BallLine }
const ACROSS_KM = 150;
export function realSeaLines(earth: Shape): SeaLine[] {
  const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0], one = new Float32Array(1);
  return REAL_SEA_LINES.map(([name, kind, side, rate, pts]) => {
    const rough = ballLine(pts.map(([lon, lat]) => dirOf(lon, lat)), EARTH_KM, 50, 100), moved: V3[] = [];
    for (let i = 0; i < rough.n; i++) {
      lineAt(rough, i * rough.stepKm, p, d);
      let best = 0, at = Infinity;
      for (let off = -ACROSS_KM; off <= ACROSS_KM; off += 25) {
        beside(p, d, 1, off, EARTH_KM, q);
        ballRead(SHAPE_N, [earth.mean], q, one);
        // (A little for staying where the list put it: on a flat floor the line does not wander.)
        const v = (kind === SEA.trench ? one[0] : -one[0]) + 0.5 * Math.abs(off);
        if (v < at) { at = v; best = off; }
      }
      beside(p, d, 1, best, EARTH_KM, q);
      moved.push([q[0], q[1], q[2]]);
    }
    return { name, kind, side, rate, line: ballLine(moved, EARTH_KM, 50, 150) };
  });
}

/** A stretch of a planet's line that lies in the open sea: the line, the stretch (km along it) and the places of its pieces (km along it). */
export interface SeaRun { kind: number; side: number; rate: number; line: BallLine; from: number; to: number; spots: number[] }
/** A planet's trenches and ridges of today where they lie in the open sea (`deep`: whether a place does), trenches first, the longest first. */
export function seaRunsOf(c: PlanetCauses, radiusKm: number, deep: (p: ArrayLike<number>) => boolean): SeaRun[] {
  const out: SeaRun[] = [], p: V3 = [0, 0, 0];
  for (let l = 0; l + 1 < c.lineStart.length; l++) {
    const kind = c.lineKind[l] === LINE.trench ? SEA.trench : c.lineKind[l] === LINE.ridge ? SEA.ridge : 0;
    if (!kind) continue;
    const pts: V3[] = [];
    for (let i = c.lineStart[l]; i < c.lineStart[l + 1]; i++) pts.push([c.lineXyz[3 * i], c.lineXyz[3 * i + 1], c.lineXyz[3 * i + 2]]);
    if (pts.length < 2) continue;
    const line = ballLine(pts, radiusKm);
    for (let i = 0, start = -1; i <= line.n; i++) {
      const on = i < line.n && (lineAt(line, i * line.stepKm, p), deep(p));
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        const from = start * line.stepKm, to = (i - 1) * line.stepKm, L = to - from;
        if (L >= (kind === SEA.trench ? SEA_TRENCH_LEAST_KM : SEA_RUN_LEAST_KM)) { const count = Math.max(1, Math.ceil(L / SEA_ALONG_KM)); out.push({ kind, side: c.lineSide[l], rate: c.lineRate[l], line, from, to, spots: Array.from({ length: count }, (_, q) => from + ((q + 0.5) * L) / count) }); }
        start = -1;
      }
    }
  }
  return out.sort((a, b) => (b.kind - a.kind) || (b.to - b.from) - (a.to - a.from));
}

/** The way a line runs at a place, as an angle on the flat plane round that place (from east, anticlockwise). */
function wayAt(line: BallLine, km: number, radiusKm: number, back: boolean, at: V3): number {
  const d: V3 = [0, 0, 0], xy = new Float64Array(2);
  lineAt(line, km, at, d);
  const s = back ? -1 : 1, f = frameAt(...(lonLatOf(at) as [number, number]));
  toPlane(f, radiusKm, at[0] + (s * d[0] * 20) / radiusKm, at[1] + (s * d[1] * 20) / radiusKm, at[2] + (s * d[2] * 20) / radiusKm, xy);
  return Math.atan2(xy[1], xy[0]);
}
/**
 * The piece that lays a real line's place (`realKm` along it) at a planet's line's place (`km` along it), the real line
 * running the planet's line's way (`back`: against its own points' order). Not mirrored: a line's left stays its left.
 */
export function seaPieceAt(line: BallLine, km: number, radiusKm: number, real: BallLine, realKm: number, back: boolean): { at: [number, number]; from: [number, number]; turn: number; mirror: boolean; way: number } {
  const p: V3 = [0, 0, 0], e: V3 = [0, 0, 0], way = wayAt(line, km, radiusKm, false, p), realWay = wayAt(real, realKm, EARTH_KM, back, e);
  return { at: lonLatOf(p) as [number, number], from: lonLatOf(e) as [number, number], turn: way - realWay, mirror: false, way };
}

/** A real place of the deep sea floor, far from land and from the listed trenches and ridges: where, how deep the floor lies round it (m), and the way it deepens (the angle on its own plane; `slope`: m a km). */
export interface SeaPlace { at: [number, number]; deep: number; way: number; slope: number }
/** How a ball's floor lies at a place: how deep within some 200 km, and the way and the rate at which it deepens (over 600 km). */
export function floorAt(s: Shape, at: readonly [number, number], out: { deep: number; way: number; slope: number }): void {
  const f = frameAt(at[0], at[1]), p: V3 = [0, 0, 0], one = new Float32Array(1), v: number[] = [];
  // (East, north, west, south of it, 300 km off.)
  ballRead(SHAPE_WIDE, [s.deep], f.c, one); out.deep = one[0];
  for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2; fromPlane(f, s.radiusKm, 300 * Math.cos(a), 300 * Math.sin(a), p); ballRead(SHAPE_WIDE, [s.deep], p, one); v.push(one[0]); }
  const gx = (v[0] - v[2]) / 600, gy = (v[1] - v[3]) / 600;
  out.way = Math.atan2(gy, gx); out.slope = Math.hypot(gx, gy);
}
/** The Earth's places of open deep floor for a planet's: some 250 km apart, with no land within some 700 km, none of the listed lines within 350 km, between 68° south and north. */
export function seaPlacesOf(earth: Shape, lines: SeaLine[]): SeaPlace[] {
  const out: SeaPlace[] = [], p: V3 = [0, 0, 0], q: V3 = [0, 0, 0], two = new Float32Array(2), fl = { deep: 0, way: 0, slope: 0 };
  const linePts: Array<[number, number]> = [];
  for (const l of lines) for (let km = 0; km <= lineKm(l.line); km += 150) { lineAt(l.line, km, q); linePts.push(lonLatOf(q) as [number, number]); }
  for (const at of evenPlaces(EARTH_KM, 250, 0.71)) {
    if (Math.abs(at[1]) > 68) continue;
    const f = frameAt(at[0], at[1]);
    let ok = true;
    for (let r = 0; r <= 700 && ok; r += 350) for (let a = 0; a < (r ? 8 : 1) && ok; a++) {
      fromPlane(f, EARTH_KM, r * Math.cos((a * Math.PI) / 4), r * Math.sin((a * Math.PI) / 4), p);
      ballRead(SHAPE_WIDE, [earth.wide, earth.deep], p, two);
      if (two[0] > 0.01 || !(two[1] > 1500)) ok = false;
    }
    if (!ok || linePts.some((l) => Math.abs(l[1] - at[1]) < 4 && kmBetween(l, at, EARTH_KM) < 350)) continue;
    floorAt(earth, at, fl);
    out.push({ at, deep: fl.deep, way: fl.way, slope: fl.slope });
  }
  return out;
}
