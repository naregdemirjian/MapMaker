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
import { ballCell, ballRead } from './ball.ts';
import { SHAPE_N, SHAPE_WIDE, evenPlaces, type Shape } from './describe.ts';
import { EARTH_KM, frameAt, fromPlane, kmBetween, toPlane } from './pieces.ts';
import { ballLine, beside, lineAt, lineKm, type BallLine } from './ranges.ts';
import type { PlanetCauses } from './causes.ts';
import { LINE, POINT } from '../tectonics/features.ts';

/** The kinds of line on a sea floor. */
export const SEA = { ridge: 1, trench: 2, /** (D4071) A hot spot's chain of volcanoes on the sea floor. */ chain: 3 } as const;
/** Along a line one piece carries at most so much of it (km: a line in few pieces has few joins, where a real line's run is offset against the next piece's; but a piece reaches 720 km from its middle, and its belt with the room round it must end well inside that: at its rim a piece's ground ends within 80 km, a cut); its own floor reaches so far to either side of the line (km); a stretch of line shorter than this (km) gets none. */
export const SEA_ALONG_KM = 800, SEA_BELT_KM = 220, SEA_RUN_LEAST_KM = 300;
/** (D4071) A trench's pieces lie closer together (km): a real trench is an arc, and where the planet's line bends otherwise each piece's stretch runs off the line towards its ends, 70 km at 400 km from its middle, 17 km at 200: at every join the trench was offset. */
export const TRENCH_ALONG_KM = 400;
/** Round a line's belt a piece first takes so much more (km), which the floor laid after it may take back where the two join best: else every belt ends at its own straight edge. (D4071: step 5A's least length of a trench's stretch, 700 km, is gone: a trench goes by the size of its cause, `TRENCH_LEAST_KM`.) */
export const SEA_ROOM_KM = 160;
/** Places of the floor between the lines: so far apart (km). */
export const SEA_PLACES_KM = 900;

/** A real line of the sea floor: its name, kind, the side the plate above a trench lies on walking along its points (1 left, −1 right), how fast a ridge spreads (mm a year, both sides together), its points (longitude, latitude). They are laid onto the real floor itself (`realSeaLines`): a point need only be within some 150 km. */
export type RealSeaLine = readonly [name: string, kind: number, side: number, rate: number, points: ReadonlyArray<readonly [number, number]>, /** (D4071) A trench at a great land's foot: for a planet's trench along a coast only. */ byLand?: boolean];
// (Trenches of the open ocean only, with small islands on their arcs: a trench by a great land (the Java, the
// Philippine, the Kuril, the Puerto Rico Trench) would lay that land's whole pedestal into a planet's open sea.)
export const REAL_SEA_LINES: ReadonlyArray<RealSeaLine> = [
  // (D4071: the Tonga with the Kermadec Trench as the single line it is: a planet's long trench is one real trench as far as that goes. The Mariana Trench only where it is one clear trench, south of 18° north: between it and the Izu-Bonin Trench the line ran over ridges, and a piece laid by it lay askew. Check a line with kit/step5b/reallines.mts.)
  ['the Izu-Bonin Trench', SEA.trench, -1, 0, [[141.9, 34.3], [142.2, 32], [142.6, 30], [143.2, 28], [143.4, 26.8]]],
  ['the Mariana Trench', SEA.trench, -1, 0, [[147.9, 18.3], [147.8, 16.6], [147.4, 15], [146.5, 13.4], [145.2, 12.3], [143.6, 11.6], [141.9, 11.2], [141, 10.9]]],
  ['the Tonga and Kermadec Trenches', SEA.trench, -1, 0, [[-172.4, -15.6], [-172.3, -18], [-173, -20.5], [-174.5, -23], [-175.5, -25.5], [-175.8, -27], [-176.5, -30], [-177.5, -32.5], [-178.6, -35]]],
  ['the Aleutian Trench', SEA.trench, 1, 0, [[170, 51.6], [175, 50.6], [180, 50.3], [-175, 50.3], [-170, 51], [-165, 52.6]]],
  ['the South Sandwich Trench', SEA.trench, -1, 0, [[-26, -55.5], [-24.9, -57], [-24.6, -58.5], [-25.5, -60]]],
  // (D4071) Trenches at a great land's foot, for a planet's trench along a coast: only the trench and its walls are laid there (the land above is the planet's, as it was built).
  ['the trench off Peru and Chile', SEA.trench, 1, 0, [[-81.5, -5], [-81, -8], [-79.5, -11.5], [-77.5, -14.5], [-75, -17], [-72.5, -19], [-71.4, -22], [-71.5, -26], [-72.3, -30], [-73, -33.5], [-74.5, -37], [-75.5, -40]], true],
  ['the Sunda Trench', SEA.trench, 1, 0, [[92.5, 7], [93, 3.5], [95.5, 0.5], [98, -3], [100.5, -6], [103.5, -8.3], [107, -9.8], [111, -10.6], [115, -11.2], [119, -11.3]], true],
  ['the Middle America Trench', SEA.trench, 1, 0, [[-106, 19], [-103.5, 17.5], [-100.5, 16], [-97, 15], [-94, 14], [-91.5, 12.8], [-88.5, 11.5], [-87.2, 10.6]], true],
  ['the Kuril and Japan Trenches', SEA.trench, -1, 0, [[163.5, 55], [161, 52.5], [158, 49.5], [155, 47], [152, 45], [148.5, 43], [145.8, 41.3], [144.3, 39], [143.8, 36.5]], true],
  ['the East Pacific Rise', SEA.ridge, 0, 140, [[-104.3, 12], [-104.2, 9.5], [-102.7, 5], [-102.4, 0.5], [-106.5, -5], [-110.5, -10], [-112.6, -14], [-113.5, -19]]],
  ['the Southeast Indian Ridge', SEA.ridge, 0, 70, [[78, -38.5], [88, -42], [96, -46], [106, -49], [118, -49.7], [130, -50.2], [140, -51]]],
  ['the Central Indian Ridge', SEA.ridge, 0, 45, [[67.5, -3], [68, -9], [66.5, -14], [65.5, -18.5], [68.5, -23], [70, -25.5]]],
  ['the Mid-Atlantic Ridge in the north', SEA.ridge, 0, 24, [[-33, 36], [-37, 33.5], [-41, 30], [-43.5, 27], [-45, 24], [-46, 20], [-46.5, 16], [-45, 13.5]]],
  ['the Mid-Atlantic Ridge in the south', SEA.ridge, 0, 34, [[-13, -5], [-13.3, -10], [-14.5, -15], [-12.5, -20], [-12, -25], [-14, -30], [-14.5, -35], [-16, -40]]],
  ['the Southwest Indian Ridge', SEA.ridge, 0, 15, [[57.5, -32], [50, -37.5], [43, -41], [35, -45.5], [25, -52.5], [15, -52.5]]],
  // (D4071) Hot spots' chains, each from its young end: drowned volcanoes and low islands in the open sea (the high young islands at their heads left out: a piece of the open sea lays no land).
  ['the Hawaiian Ridge', SEA.chain, 0, 0, [[-160.5, 22], [-164, 23.3], [-168, 25], [-171.7, 25.8], [-175, 27.5], [-177.4, 28.2], [-179.5, 29], [177, 30.5], [174, 31.8], [172, 32.5]]],
  ['the Emperor Seamounts', SEA.chain, 0, 0, [[171.5, 33.5], [171, 37], [170.5, 41], [170, 44.5], [169, 48], [167.5, 51]]],
  ['the Louisville Ridge', SEA.chain, 0, 0, [[-139, -50.5], [-144, -48], [-150, -45], [-156, -42.5], [-161, -40.5], [-165.5, -38], [-169, -35], [-171.5, -31.5], [-173.5, -28]]],
  ['the Line Islands', SEA.chain, 0, 0, [[-150.5, -11], [-152, -7], [-155, -2.5], [-157.5, 2], [-160.4, 6], [-163, 9.5], [-166.5, 13], [-169, 16.5]]],
  ['the Austral and Cook Islands', SEA.chain, 0, 0, [[-140.5, -29], [-144.5, -27.5], [-149.5, -23.5], [-153, -22], [-157.5, -21.5], [-160, -19.5]]],
  ['the New England Seamounts', SEA.chain, 0, 0, [[-57, 34.5], [-60, 36.5], [-63, 38.3], [-66, 39.5]]],
  ['the Walvis Ridge', SEA.chain, 0, 0, [[-9, -36], [-5, -33.5], [-1, -31], [3, -28], [6.5, -25], [9, -22]]],
  ['the Sala y Gómez and Nazca Ridges', SEA.chain, 0, 0, [[-109, -27], [-104, -26.5], [-98, -26], [-92, -25.5], [-86, -25], [-81.5, -24]]],
];

/** A real line laid onto the real floor: its line on the Earth, point by point at the floor's deepest (a trench) or shallowest (a ridge) within `ACROSS_KM` to either side. */
export interface SeaLine { name: string; kind: number; side: number; rate: number; line: BallLine; byLand: boolean }
const ACROSS_KM = 150;
export function realSeaLines(earth: Shape): SeaLine[] {
  const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0], one = new Float32Array(1);
  return REAL_SEA_LINES.map(([name, kind, side, rate, pts, byLand]) => {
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
    return { name, kind, side, rate, line: ballLine(moved, EARTH_KM, 50, 150), byLand: !!byLand };
  });
}

/**
 * (D4071) A trench by the size of its cause. A planet's history has some fifty trenches of today, most of them short or
 * slow; the Earth shows a dozen, long ones at its oceans' edges (its trenches that read from afar: 26, half of them
 * 1,000 km and more; where plates close slowly or only for a short way, off Cascadia, the Makran, Calabria, no trench
 * shows). So a planet's trenches are first joined end to end into systems (`JOIN_KM`: ends this near, the plate above on
 * the same hand going through), and a real trench belongs only along a system at least `TRENCH_LEAST_KM` long that
 * closes by `TRENCH_LEAST_RATE` mm a year and more (the mean along it). Ridges likewise: a real ridge's swell reads as
 * a line only where it is long (`RIDGE_LEAST_KM`, joined the same way).
 */
export const JOIN_KM = 250, TRENCH_LEAST_KM = 1000, TRENCH_LEAST_RATE = 40, RIDGE_LEAST_KM = 1500;
/** Of each of a planet's lines: how long the system of lines it belongs to is (km) and how fast it closes or opens (mm a year, the mean along it); 0 for a line of another kind. */
export function systemsOf(c: PlanetCauses, radiusKm: number, kind: number): { km: Float32Array; rate: Float32Array } {
  const n = c.lineStart.length - 1, km = new Float32Array(n), rate = new Float32Array(n), of = Int32Array.from({ length: n }, (_, i) => i), len = new Float32Array(n);
  const root = (i: number): number => { while (of[i] !== i) i = of[i]; return i; };
  const mine: number[] = [], near = Math.cos(JOIN_KM / radiusKm);
  for (let l = 0; l < n; l++) {
    if (c.lineKind[l] !== kind || c.lineStart[l + 1] - c.lineStart[l] < 2) continue;
    mine.push(l);
    for (let i = c.lineStart[l]; i + 1 < c.lineStart[l + 1]; i++) len[l] += radiusKm * Math.acos(Math.max(-1, Math.min(1, c.lineXyz[3 * i] * c.lineXyz[3 * i + 3] + c.lineXyz[3 * i + 1] * c.lineXyz[3 * i + 4] + c.lineXyz[3 * i + 2] * c.lineXyz[3 * i + 5])));
  }
  const end = (l: number, e: number) => 3 * (e ? c.lineStart[l + 1] - 1 : c.lineStart[l]);
  for (let a = 0; a < mine.length; a++) for (let b = a + 1; b < mine.length; b++) for (let ea = 0; ea < 2; ea++) for (let eb = 0; eb < 2; eb++) {
    const p = end(mine[a], ea), q = end(mine[b], eb);
    if (c.lineXyz[p] * c.lineXyz[q] + c.lineXyz[p + 1] * c.lineXyz[q + 1] + c.lineXyz[p + 2] * c.lineXyz[q + 2] < near) continue;
    // (Going on through the join the plate above stays on the same hand: end to start with the same side, end to end with the other.)
    const sa = c.lineSide[mine[a]], sb = c.lineSide[mine[b]];
    if (sa && sb && (sa === sb) !== (ea !== eb)) continue;
    of[root(mine[b])] = root(mine[a]);
  }
  const sumKm = new Float64Array(n), sumRate = new Float64Array(n);
  for (const l of mine) { sumKm[root(l)] += len[l]; sumRate[root(l)] += len[l] * c.lineRate[l]; }
  for (const l of mine) { km[l] = sumKm[root(l)]; rate[l] = sumKm[root(l)] > 0 ? sumRate[root(l)] / sumKm[root(l)] : 0; }
  return { km, rate };
}
/**
 * (D4071) A planet's lines with the trenches of each system made one line, end to end (the first of them turned where
 * need be, its plate above on the other hand then): a real trench goes on through where two of the planet's lines join.
 * A system that forks stays in as many lines as it has arms.
 */
export function chained(c: PlanetCauses, radiusKm: number): PlanetCauses {
  const n = c.lineStart.length - 1, near = Math.cos(JOIN_KM / radiusKm), used = new Uint8Array(n);
  const pts = (l: number, back: boolean): number[] => { const out: number[] = []; for (let i = c.lineStart[l]; i < c.lineStart[l + 1]; i++) { const q = back ? c.lineStart[l] + c.lineStart[l + 1] - 1 - i : i; out.push(c.lineXyz[3 * q], c.lineXyz[3 * q + 1], c.lineXyz[3 * q + 2]); } return out; };
  const start = [0], xyz: number[] = [], kind: number[] = [], rate: number[] = [], side: number[] = [];
  const trench = (l: number) => c.lineKind[l] === LINE.trench && c.lineSide[l] !== 0 && c.lineStart[l + 1] - c.lineStart[l] >= 2;
  /** The trench that goes on from a chain's end (a place; the plate above on `hand`): which, and whether turned. */
  const next = (x: number, y: number, z: number, hand: number): { l: number; back: boolean } | null => {
    for (let l = 0; l < n; l++) {
      if (used[l] || !trench(l)) continue;
      for (const back of [false, true]) {
        const q = 3 * (back ? c.lineStart[l + 1] - 1 : c.lineStart[l]);
        if (c.lineXyz[q] * x + c.lineXyz[q + 1] * y + c.lineXyz[q + 2] * z >= near && (back ? -c.lineSide[l] : c.lineSide[l]) === hand) return { l, back };
      }
    }
    return null;
  };
  for (let l = 0; l < n; l++) {
    if (used[l]) continue;
    used[l] = 1;
    let line = pts(l, false), km = 0, rated = 0;
    const len = (p: number[]) => { let s = 0; for (let i = 0; i + 5 < p.length; i += 3) s += radiusKm * Math.acos(Math.max(-1, Math.min(1, p[i] * p[i + 3] + p[i + 1] * p[i + 4] + p[i + 2] * p[i + 5]))); return s; };
    km = len(line); rated = km * c.lineRate[l];
    if (trench(l)) {
      // (On from its end, then back from its start: what is found there is put before it, turned the other way.)
      for (let more = next(line[line.length - 3], line[line.length - 2], line[line.length - 1], c.lineSide[l]); more; more = next(line[line.length - 3], line[line.length - 2], line[line.length - 1], c.lineSide[l])) { used[more.l] = 1; const p = pts(more.l, more.back), k = len(p); km += k; rated += k * c.lineRate[more.l]; line = line.concat(p); }
      for (let more = next(line[0], line[1], line[2], -c.lineSide[l]); more; more = next(line[0], line[1], line[2], -c.lineSide[l])) { used[more.l] = 1; const p = pts(more.l, !more.back), k = len(p); km += k; rated += k * c.lineRate[more.l]; line = p.concat(line); }
    }
    xyz.push(...line); start.push(xyz.length / 3); kind.push(c.lineKind[l]); rate.push(km > 0 ? rated / km : c.lineRate[l]); side.push(c.lineSide[l]);
  }
  return { ...c, lineStart: Int32Array.from(start), lineXyz: Float32Array.from(xyz), lineKind: Uint8Array.from(kind), lineRate: Float32Array.from(rate), lineSide: Int8Array.from(side) };
}
/** Which of a planet's lines a real trench or a real ridge belongs along (see `TRENCH_LEAST_KM`). */
export function strongLines(c: PlanetCauses, radiusKm: number): Uint8Array {
  const t = systemsOf(c, radiusKm, LINE.trench), r = systemsOf(c, radiusKm, LINE.ridge);
  return Uint8Array.from({ length: c.lineStart.length - 1 }, (_, l) => (c.lineKind[l] === LINE.trench ? (t.km[l] >= TRENCH_LEAST_KM && t.rate[l] >= TRENCH_LEAST_RATE ? 1 : 0) : c.lineKind[l] === LINE.ridge ? (r.km[l] >= RIDGE_LEAST_KM ? 1 : 0) : 0));
}

/**
 * (D4071) The Earth's gashes: its sea floor that lies more than `GASH_M` below the deep floor round it (the mean within
 * some 300 km of the floor deeper than `GASH_FLOOR_M`: the foot of a shelf's slope is none), on cells of some 20 km, one
 * cell more all round. They are its trenches and the deepest of its fracture valleys: what reads from afar as a dark
 * stroke. A real piece lays one on a planet only where the planet has a cause for it.
 */
export interface Gashes { w: number; h: number; is: Uint8Array }
export const GASH_M = 1200, GASH_FLOOR_M = 3000;
export function gashesOf(heightAt: (lon: number, lat: number) => number, w = 2048): Gashes {
  const h = w / 2, z = new Float32Array(w * h), cellKm = (Math.PI * EARTH_KM) / h;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) z[k] = heightAt(((i + 0.5) * 360) / w - 180, 90 - ((j + 0.5) * 180) / h);
  const is = gashCells(z, w, h, cellKm), out = new Uint8Array(w * h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) if (is[k]) for (let b = Math.max(0, j - 1); b <= Math.min(h - 1, j + 1); b++) for (let a = -1; a <= 1; a++) out[b * w + ((i + a + w) % w)] = 1;
  return { w, h, is: out };
}
/** The cells of a whole ball's heights (longitude and latitude, `w` × `h`, each `cellKm` high) that are gashes. */
export function gashCells(z: ArrayLike<number>, w: number, h: number, cellKm: number, gashM = GASH_M): Uint8Array {
  const r = Math.max(1, Math.round(300 / cellKm));
  // (Means within some 300 km, of the cells for which `ok` holds: a box as wide in km at every latitude.)
  const meanOf = (v: (k: number) => number, ok: (k: number) => boolean): Float32Array => {
    const sum = new Float64Array(w * h), cnt = new Float64Array(w * h), out = new Float32Array(w * h);
    for (let j = 0; j < h; j++) {
      const ri = Math.min(w >> 2, Math.max(1, Math.round(r / Math.max(0.2, Math.cos(((90 - ((j + 0.5) * 180) / h) * Math.PI) / 180)))));
      let s = 0, c = 0;
      for (let i = -ri; i <= ri; i++) { const k = j * w + ((i + w) % w); if (ok(k)) { s += v(k); c++; } }
      for (let i = 0; i < w; i++) {
        sum[j * w + i] = s; cnt[j * w + i] = c;
        const a = j * w + ((i - ri + w) % w), b = j * w + ((i + ri + 1) % w);
        if (ok(a)) { s -= v(a); c--; } if (ok(b)) { s += v(b); c++; }
      }
    }
    for (let i = 0; i < w; i++) {
      let s = 0, c = 0;
      for (let j = 0; j <= r && j < h; j++) { s += sum[j * w + i]; c += cnt[j * w + i]; }
      for (let j = 0; j < h; j++) {
        out[j * w + i] = c > 0 ? s / c : NaN;
        const a = j - r, b = j + r + 1;
        if (a >= 0) { s -= sum[a * w + i]; c -= cnt[a * w + i]; } if (b < h) { s += sum[b * w + i]; c += cnt[b * w + i]; }
      }
    }
    return out;
  };
  const deep = (k: number) => z[k] < -GASH_FLOOR_M, sea = (k: number) => z[k] < 0, at = (k: number) => z[k];
  const round = meanOf(at, deep), all = meanOf(at, sea), has = meanOf((k) => (deep(k) ? 1 : 0), sea), is = new Uint8Array(w * h);
  // (Where hardly any deep floor lies near: against the sea's own mean there, and no shallower than the deep floor begins: a hollow in a shallow sea is none.)
  for (let k = 0; k < w * h; k++) if (z[k] < 0) { const floor = has[k] > 0.1 ? round[k] : Math.min(all[k], -GASH_FLOOR_M); if (z[k] < floor - gashM) is[k] = 1; }
  return is;
}
/** Whether a direction of the Earth lies in one of its gashes. */
export function gashAt(g: Gashes, p: ArrayLike<number>): boolean {
  const lat = Math.asin(Math.max(-1, Math.min(1, p[2]))), lon = Math.atan2(p[1], p[0]);
  const i = Math.min(g.w - 1, Math.max(0, Math.floor(((lon / Math.PI + 1) / 2) * g.w))), j = Math.min(g.h - 1, Math.max(0, Math.floor((0.5 - lat / Math.PI) * g.h)));
  return g.is[j * g.w + i] === 1;
}

/** A stretch of a planet's line that lies in the open sea: the line, the stretch (km along it) and the places of its pieces (km along it). */
export interface SeaRun { kind: number; side: number; rate: number; line: BallLine; from: number; to: number; spots: number[] }
/**
 * A planet's trenches and ridges of today where a real one is to be laid along them (`on`: whether at a place of a line,
 * given the way the line runs there and the line's number), trenches first, the longest first. (D4071) Gaps of up to
 * `SEA_GAP_KM` are closed: a line goes on whole.
 */
export const SEA_GAP_KM = 100;
export function seaRunsOf(c: PlanetCauses, radiusKm: number, on: (p: V3, d: V3, line: number) => boolean): SeaRun[] {
  const out: SeaRun[] = [];
  for (let l = 0; l + 1 < c.lineStart.length; l++) {
    const kind = c.lineKind[l] === LINE.trench ? SEA.trench : c.lineKind[l] === LINE.ridge ? SEA.ridge : 0;
    if (!kind) continue;
    const pts: V3[] = [];
    for (let i = c.lineStart[l]; i < c.lineStart[l + 1]; i++) pts.push([c.lineXyz[3 * i], c.lineXyz[3 * i + 1], c.lineXyz[3 * i + 2]]);
    if (pts.length < 2) continue;
    runsAlong(ballLine(pts, radiusKm), kind, c.lineSide[l], c.lineRate[l], (p, d) => on(p, d, l), SEA_RUN_LEAST_KM, out);
  }
  return out.sort((a, b) => (b.kind - a.kind) || (b.to - b.from) - (a.to - a.from));
}
/** The stretches of a line where `on` holds (gaps of up to `SEA_GAP_KM` closed), each at least `least` km long, with the places of its pieces. */
function runsAlong(line: BallLine, kind: number, side: number, rate: number, on: (p: V3, d: V3) => boolean, least: number, out: SeaRun[]): void {
  const is = new Uint8Array(line.n), p: V3 = [0, 0, 0], d: V3 = [0, 0, 0];
  let any = false;
  for (let i = 0; i < line.n; i++) { lineAt(line, i * line.stepKm, p, d); if (on(p, d)) { is[i] = 1; any = true; } }
  if (!any) return;
  for (let i = 1; i + 1 < line.n; i++) if (!is[i] && is[i - 1]) { let e = i; while (e < line.n && !is[e]) e++; if (e < line.n && (e - i) * line.stepKm <= SEA_GAP_KM) is.fill(1, i, e); }
  for (let i = 0, start = -1; i <= line.n; i++) {
    const here = i < line.n && is[i] === 1;
    if (here && start < 0) start = i;
    if (!here && start >= 0) {
      const from = start * line.stepKm, to = (i - 1) * line.stepKm, L = to - from;
      if (L >= least) { const count = Math.max(1, Math.ceil(L / (kind === SEA.ridge ? SEA_ALONG_KM : TRENCH_ALONG_KM))); out.push({ kind, side, rate, line, from, to, spots: Array.from({ length: count }, (_, q) => from + ((q + 0.5) * L) / count) }); }
      start = -1;
    }
  }
}
/**
 * (D4071) A planet's hot spots' chains where a real one is to be laid along them: the history lists each plume's
 * volcanoes, where they stand today and how old (tectonics/features.ts; nothing of it is changed). A chain is a plume's
 * volcanoes from the youngest on, as far as each lies within `CHAIN_GAP_KM` of the one before (beyond: another plate
 * carried the older ones off); a real chain only where one runs at least `CHAIN_LEAST_KM` through the open sea (`on`): by
 * the size of its cause again, as the Earth shows a dozen long chains and not its every seamount's.
 */
export const CHAIN_LEAST_KM = 1500, CHAIN_GAP_KM = 600;
export function chainRunsOf(c: PlanetCauses, radiusKm: number, on: (p: V3) => boolean): SeaRun[] {
  const out: SeaRun[] = [];
  if (!c.pointXyz || !c.pointKind || !c.pointAge || !c.pointPlume) return out;
  const by = new Map<number, number[]>(), age = c.pointAge, xyz = c.pointXyz;
  for (let i = 0; i < c.pointKind.length; i++) if (c.pointKind[i] === POINT.hotspot || c.pointKind[i] === POINT.lesser) { const k = c.pointPlume[i]; if (!by.has(k)) by.set(k, []); by.get(k)!.push(i); }
  const near = Math.cos(CHAIN_GAP_KM / radiusKm);
  for (const ids of by.values()) {
    ids.sort((a, b) => age[a] - age[b]);
    for (let s = 0; s < ids.length; ) {
      let e = s + 1;
      while (e < ids.length && xyz[3 * ids[e]] * xyz[3 * ids[e - 1]] + xyz[3 * ids[e] + 1] * xyz[3 * ids[e - 1] + 1] + xyz[3 * ids[e] + 2] * xyz[3 * ids[e - 1] + 2] >= near) e++;
      if (e - s >= 3) runsAlong(ballLine(ids.slice(s, e).map((i): V3 => [xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]]), radiusKm), SEA.chain, 0, 0, (p) => on(p), CHAIN_LEAST_KM, out);
      s = e;
    }
  }
  return out.sort((a, b) => (b.to - b.from) - (a.to - a.from));
}

/**
 * The way a line runs at a place, as an angle on the flat plane round that place (from east, anticlockwise). (D4071) Over
 * `WAY_KM` to either side, not at the place alone: a real line wanders from point to point, and a piece turned by its
 * way at one point lay up to 30° askew, its trench across the planet's line.
 */
export const WAY_KM = 150;
function wayAt(line: BallLine, km: number, radiusKm: number, back: boolean, at: V3): number {
  const a: V3 = [0, 0, 0], b: V3 = [0, 0, 0], xy = new Float64Array(2), L = lineKm(line);
  lineAt(line, km, at); lineAt(line, Math.max(0, km - WAY_KM), a); lineAt(line, Math.min(L, km + WAY_KM), b);
  const f = frameAt(...(lonLatOf(at) as [number, number]));
  toPlane(f, radiusKm, a[0], a[1], a[2], xy);
  const ax = xy[0], ay = xy[1];
  toPlane(f, radiusKm, b[0], b[1], b[2], xy);
  return back ? Math.atan2(ay - xy[1], ax - xy[0]) : Math.atan2(xy[1] - ay, xy[0] - ax);
}
/** (D4071) How much a line turns at a place (radians, to the left positive): from its way over the `span` km before to its way over the `span` km after. */
export function turnAt(line: BallLine, km: number, radiusKm: number, span = 200): number {
  const a: V3 = [0, 0, 0], b: V3 = [0, 0, 0], c: V3 = [0, 0, 0], xy = new Float64Array(2), L = lineKm(line);
  lineAt(line, Math.max(0, km - span), a); lineAt(line, Math.max(0, Math.min(L, km)), b); lineAt(line, Math.min(L, km + span), c);
  const f = frameAt(...(lonLatOf(b) as [number, number]));
  toPlane(f, radiusKm, a[0], a[1], a[2], xy);
  const ax = xy[0], ay = xy[1];
  toPlane(f, radiusKm, c[0], c[1], c[2], xy);
  if (Math.hypot(ax, ay) < 20 || Math.hypot(xy[0], xy[1]) < 20) return 0;
  let t = Math.atan2(xy[1], xy[0]) - Math.atan2(-ay, -ax);
  while (t > Math.PI) t -= 2 * Math.PI;
  while (t < -Math.PI) t += 2 * Math.PI;
  return t;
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
/** Every 150 km along the real lines: where they lie. */
export const seaLinePoints = (lines: SeaLine[]): Array<[number, number]> => { const out: Array<[number, number]> = [], q: V3 = [0, 0, 0]; for (const l of lines) for (let km = 0; km <= lineKm(l.line); km += 150) { lineAt(l.line, km, q); out.push(lonLatOf(q) as [number, number]); } return out; };
/** Whether a real place is open deep floor for a planet's: no land within some 700 km, none of the listed lines within 350 km, between 68° south and north; (D4071) and no gash within `gashKm` (none asked: not looked at). */
export function openFloorAt(earth: Shape, linePts: Array<[number, number]>, at: readonly [number, number], gashes?: Gashes, gashKm = 0): boolean {
  if (Math.abs(at[1]) > 68) return false;
  const f = frameAt(at[0], at[1]), p: V3 = [0, 0, 0], two = new Float32Array(2);
  for (let r = 0; r <= 700; r += 350) for (let a = 0; a < (r ? 8 : 1); a++) {
    fromPlane(f, EARTH_KM, r * Math.cos((a * Math.PI) / 4), r * Math.sin((a * Math.PI) / 4), p);
    ballRead(SHAPE_WIDE, [earth.wide, earth.deep], p, two);
    if (two[0] > 0.01 || !(two[1] > 1500)) return false;
  }
  if (linePts.some((l) => Math.abs(l[1] - at[1]) < 4 && kmBetween(l, at, EARTH_KM) < 350)) return false;
  if (gashes) for (let r = 0; r <= gashKm; r += 40) for (let a = 0, m = r ? Math.ceil((2 * Math.PI * r) / 40) : 1; a < m; a++) { fromPlane(f, EARTH_KM, r * Math.cos((2 * Math.PI * a) / m), r * Math.sin((2 * Math.PI * a) / m), p); if (gashAt(gashes, p)) return false; }
  return true;
}
/** The Earth's places of open deep floor for a planet's: some 250 km apart (`openFloorAt`), (D4071) none with a gash within `SEA_GASH_KM`: an open floor lays no trench. */
export const SEA_GASH_KM = 400, SEA_SHOAL_M = 800;
export function seaPlacesOf(earth: Shape, lines: SeaLine[], gashes?: Gashes): SeaPlace[] {
  const out: SeaPlace[] = [], fl = { deep: 0, way: 0, slope: 0 }, linePts = seaLinePoints(lines);
  const p: V3 = [0, 0, 0];
  for (const at of evenPlaces(EARTH_KM, 250, 0.71)) {
    if (!openFloorAt(earth, linePts, at, gashes, SEA_GASH_KM)) continue;
    // (D4071) Nor a bank: real ground some 40 km across that stands above `SEA_SHOAL_M` within `SEA_GASH_KM` (a drowned plateau's pale top ends at hard edges where its piece does).
    let shoal = false;
    if (gashes) { const f = frameAt(at[0], at[1]); for (let r = 0; r <= SEA_GASH_KM && !shoal; r += 40) for (let a = 0, m = r ? Math.ceil((2 * Math.PI * r) / 40) : 1; a < m && !shoal; a++) { fromPlane(f, EARTH_KM, r * Math.cos((2 * Math.PI * a) / m), r * Math.sin((2 * Math.PI * a) / m), p); if (earth.mean[ballCell(SHAPE_N, p)] > -SEA_SHOAL_M) shoal = true; } }
    if (shoal) continue;
    floorAt(earth, at, fl);
    out.push({ at, deep: fl.deep, way: fl.way, slope: fl.slope });
  }
  return out;
}
