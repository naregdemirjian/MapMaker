// Land from the real Earth, ranges (Map Studio, D4045): the real Earth's mountain ranges as lines, each with the cause
// that made it, so that a planet's own lines of the same cause can be given a range of the real Earth's form: long and
// narrow, running along the line, whole from piece to piece.
//
// A line here is the line the cause lies on, not the crest: for a range above a trench the trench itself (the range, the
// coast and the plain behind lie where the real ones lie from it); for a belt where two continents met, its front; for an
// old worn range its axis. The lists are coarse (a point every few hundred kilometres, from an atlas: no data set is
// carried for them) and are made smooth here; a trench is then moved onto the deepest sea floor near it by the shipped
// Earth's own heights. Easy to add to: a name, a kind, the side, the points in order.
import type { V3 } from '../detail/cube.ts';
import { ballRead } from './ball.ts';
import { SHAPE_N, SHAPE_WIDE, type Shape } from './describe.ts';

/** The kinds of line a range lies on: above a trench by a continent; where two continents met; an old join of the crust; a row of islands above a trench at sea; a rift. */
export const RANGE = { coast: 1, collision: 2, old: 3, arc: 4, rift: 5 } as const;

/** A line on a ball: unit vectors along it (x y z each, `STEP_KM` apart on the ball it was made for). */
export interface BallLine { xyz: Float64Array; n: number; stepKm: number }
/** How far apart a line's points are laid (km). */
export const STEP_KM = 50;

const D = Math.PI / 180;
const unit = (lon: number, lat: number): V3 => [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];
const norm = (v: number[]): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const angle = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** A line through points (unit vectors) laid anew with a point every `stepKm` on a ball of `radiusKm`, and made smooth over `smoothKm` to either side. */
export function ballLine(points: ArrayLike<ArrayLike<number>>, radiusKm: number, stepKm = STEP_KM, smoothKm = 150): BallLine {
  const even: V3[] = [];
  let over = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1], d = angle(a, b) * radiusKm;
    if (!(d > 0)) continue;
    let t = over;
    for (; t < d; t += stepKm) { const f = t / d, s = Math.sin(d / radiusKm) || 1, wa = Math.sin(((1 - f) * d) / radiusKm) / s, wb = Math.sin((f * d) / radiusKm) / s; even.push(norm([wa * a[0] + wb * b[0], wa * a[1] + wb * b[1], wa * a[2] + wb * b[2]])); }
    over = t - d;
  }
  if (points.length) { const last = points[points.length - 1]; if (!even.length || angle(even[even.length - 1], last) * radiusKm > 0.3 * stepKm) even.push(norm([last[0], last[1], last[2]])); }
  // Smooth: each point the mean of those within `smoothKm` along the line (fewer towards an end, so the ends stay).
  const n = even.length, w = Math.max(0, Math.round(smoothKm / stepKm)), xyz = new Float64Array(3 * n);
  for (let i = 0; i < n; i++) {
    const r = Math.min(w, i, n - 1 - i), s = [0, 0, 0];
    for (let q = i - r; q <= i + r; q++) { const g = 1 - Math.abs(q - i) / (r + 1); s[0] += g * even[q][0]; s[1] += g * even[q][1]; s[2] += g * even[q][2]; }
    xyz.set(norm(s), 3 * i);
  }
  return { xyz, n, stepKm };
}
export const lineKm = (l: BallLine) => (l.n - 1) * l.stepKm;
/** A line's point at a distance along it (km; held at its ends), and its direction of travel there (a unit vector along the ball, taken over 100 km to either side). */
export function lineAt(l: BallLine, km: number, out: V3, dir?: V3): void {
  const f = Math.max(0, Math.min(l.n - 1, km / l.stepKm)), i = Math.min(l.n - 2, Math.floor(f)), t = f - i, x = l.xyz;
  const p = norm([x[3 * i] * (1 - t) + x[3 * i + 3] * t, x[3 * i + 1] * (1 - t) + x[3 * i + 4] * t, x[3 * i + 2] * (1 - t) + x[3 * i + 5] * t]);
  out[0] = p[0]; out[1] = p[1]; out[2] = p[2];
  if (!dir) return;
  const a = Math.max(0, Math.round(f) - 2), b = Math.min(l.n - 1, Math.round(f) + 2), v = [x[3 * b] - x[3 * a], x[3 * b + 1] - x[3 * a + 1], x[3 * b + 2] - x[3 * a + 2]], along = v[0] * p[0] + v[1] * p[1] + v[2] * p[2];
  const d = norm([v[0] - along * p[0], v[1] - along * p[1], v[2] - along * p[2]]);
  dir[0] = d[0]; dir[1] = d[1]; dir[2] = d[2];
}
/** The place `km` to the left (`side` 1) or right (−1) of a place, looking along `dir`, on a ball of `radiusKm`. */
export function beside(p: ArrayLike<number>, dir: ArrayLike<number>, side: number, km: number, radiusKm: number, out: V3): void {
  // (Left of the way one travels: the place crossed with the direction.)
  const l = [p[1] * dir[2] - p[2] * dir[1], p[2] * dir[0] - p[0] * dir[2], p[0] * dir[1] - p[1] * dir[0]], a = (side * km) / radiusKm, c = Math.cos(a), s = Math.sin(a);
  out[0] = c * p[0] + s * l[0]; out[1] = c * p[1] + s * l[1]; out[2] = c * p[2] + s * l[2];
}

/** A real range: its name, its kind (`RANGE`), the side its high ground lies on walking along its points (1 left, −1 right, 0: on the line itself), and its line (longitude and latitude, degrees). */
export type RealRange = readonly [name: string, kind: number, side: number, points: ReadonlyArray<readonly [number, number]>];
const { coast, collision, old, arc } = RANGE;
export const REAL_RANGES: ReadonlyArray<RealRange> = [
  // Above a trench by a continent (the line: the trench).
  ['the Andes', coast, -1, [[-76.5, -52], [-76.5, -49], [-76, -45.5], [-75.3, -42], [-74.6, -38.5], [-73.6, -35], [-72.8, -32], [-72.2, -29], [-71.6, -26], [-71.3, -23], [-71.3, -21], [-72, -19], [-73.5, -17.5], [-75.9, -15.7], [-78, -13], [-80, -10], [-81.3, -7], [-81.9, -4.5], [-81.6, -3.2], [-81.2, -1], [-80.6, 1], [-79.6, 2.5], [-78.8, 4], [-78.2, 6]]],
  ['Central America and Mexico', coast, -1, [[-84.5, 8.5], [-86.5, 10], [-88.5, 11.8], [-90.9, 12.6], [-93, 13.8], [-95, 14.6], [-97, 15.2], [-99, 15.9], [-101, 16.6], [-103, 17.6], [-105.2, 18.8], [-106, 20]]],
  ['the Cascades and the Coast Ranges', coast, -1, [[-124.7, 40.3], [-125.3, 42], [-125.6, 44], [-125.8, 46], [-126.5, 48], [-128.5, 50], [-130.8, 51.6]]],
  ['the south of Alaska', coast, 1, [[-163, 53.5], [-158, 54.8], [-154, 56], [-151, 57.2], [-148, 58.5], [-145.8, 59.3]]],
  ['Sumatra and Java', coast, 1, [[92.3, 7], [93, 4], [95, 2], [97, 0], [99, -2.5], [101, -5], [103.5, -7.5], [106, -9], [110, -10], [114, -10.8], [118, -11.2], [120.9, -11.5]]],
  ['Japan, the Kurils and Kamchatka', coast, 1, [[141.9, 34.2], [143, 37], [144.5, 40.8], [147, 43], [151, 45.5], [155, 48.5], [159, 51.5], [162.5, 54], [164, 55.2]]],
  ['the Makran', coast, 1, [[57.5, 24.5], [60, 24.3], [62.5, 24.2], [65, 24.3]]],
  ['the north of New Guinea', coast, -1, [[132.5, 0], [135.5, -0.5], [138.8, -1.2], [141, -2], [143.5, -2.8]]],
  // Island arcs above trenches at sea: each along its islands; the side: the plate above (the sea behind the arc).
  ['the Aleutians', arc, -1, [[-164.5, 54.5], [-168, 53.3], [-172, 52.3], [-176, 51.8], [180, 51.5], [176, 52], [173, 52.8]]],
  ['the Kurils', arc, 1, [[145.5, 44], [148, 45.5], [150.5, 46.8], [152.8, 48.2], [154.5, 49.5], [156, 50.5]]],
  ['the Izu, Bonin and Mariana Islands', arc, -1, [[139.5, 34], [140.3, 31], [141.3, 27.5], [142.5, 24], [144.8, 20.5], [145.8, 18], [145.7, 15.2], [144.8, 13.4]]],
  ['the Lesser Antilles', arc, 1, [[-61.7, 12.1], [-61.2, 13.2], [-61, 14.5], [-61.4, 15.4], [-61.7, 16.3], [-62.2, 17.3], [-63, 18.1]]],
  ['Tonga and the Kermadec Islands', arc, -1, [[-173.9, -15.9], [-174.5, -18.6], [-175.2, -21.2], [-176.5, -24], [-177.9, -29.2], [-178.6, -31.4], [-179.5, -34]]],
  ['the Ryukyu Islands', arc, -1, [[130.5, 30.5], [129.5, 28.3], [128, 26.5], [126, 25], [124, 24.4]]],
  ['Vanuatu', arc, 1, [[166.6, -13.5], [167.5, -15.5], [168.3, -17.7], [169.3, -19.5], [169.8, -20.3]]],
  ['the Solomon Islands', arc, 1, [[154.5, -5.5], [156.5, -6.8], [158.5, -8], [160.5, -9.5], [162, -10.6]]],
  ['the Andaman and Nicobar Islands', arc, 1, [[92.8, 13.5], [92.7, 12], [92.8, 10.5], [93.3, 8.5], [93.8, 7.2]]],
  // Where two continents met (the line: the belt's front; the side: the high land behind it).
  ['the Himalaya', collision, 1, [[73.5, 33.5], [76, 31.5], [78.5, 29.7], [81, 28.2], [84, 27.3], [87, 26.7], [90, 26.7], [93, 27], [95.5, 27.8]]],
  ['the Zagros', collision, 1, [[45, 35], [46.5, 33], [48.5, 31.5], [50.5, 29.8], [52.5, 28.3], [54.5, 27.2], [56.5, 26.8]]],
  ['the Caucasus', collision, -1, [[37.5, 44.8], [40, 43.8], [42.5, 43], [45, 42.3], [47.5, 41.3], [49.5, 40.6]]],
  ['the Kunlun and the Qilian', collision, -1, [[77, 36.8], [80, 36.3], [83, 36.2], [86, 37], [89, 38.2], [92, 39], [95, 39.5], [98, 39.3], [101, 38.3], [103, 37.3]]],
  ['the Tian Shan', collision, 0, [[70, 41.5], [73, 41.3], [76, 41.8], [79, 42], [82, 42.5], [85, 43.2], [88, 43.3], [91, 43.2], [94, 43]]],
  ['the Atlas', collision, 0, [[-9.5, 30.5], [-7.5, 31.3], [-5.5, 32.3], [-3.5, 33.3], [-1, 34], [2, 34.8], [5, 35.5], [8, 35.8], [10, 36.2]]],
  ['the Hindu Kush and the Karakoram', collision, 0, [[66, 35], [68.5, 35.5], [71, 36.3], [73.5, 36.5], [76, 35.7], [78.5, 34.5]]],
  ['the Taurus', collision, 1, [[36, 37.2], [38.5, 37.8], [41, 38.2], [43.5, 37.8], [45, 36.5]]],
  ['the Altai', collision, 0, [[82, 50.5], [85, 49.8], [88, 49], [91, 47.5], [94, 46.3], [97, 45.3]]],
  ['the ranges of Burma', collision, 1, [[95.5, 27.8], [94.5, 25.5], [93.8, 23], [93.5, 20.5], [94.2, 18], [94.5, 16.3]]],
  ['the highlands of New Guinea', collision, 0, [[133.5, -3.8], [136, -4], [138.5, -4.3], [141, -5], [143.5, -5.8], [146, -6.5], [148.5, -8.5]]],
  ['the Canadian Rockies', collision, 0, [[-114, 49.5], [-116, 51.3], [-118.5, 53], [-121, 55], [-123.5, 57], [-126, 59], [-128, 61], [-130, 63.5]]],
  ['the Rockies', collision, 0, [[-106, 33], [-105.8, 36], [-106, 39], [-107, 41], [-109.5, 43.3], [-111.5, 45], [-113.5, 47], [-114, 49.5]]],
  ['the Sulaiman', collision, 1, [[67, 25.5], [67.3, 28], [69, 30], [70, 32]]],
  ['the Kopet Dag', collision, 0, [[54, 38.8], [56, 38], [58, 37.5], [60, 36.5]]],
  ['the Alps', collision, 0, [[6.8, 44.2], [7, 45.3], [7.8, 46], [9.5, 46.5], [11.5, 46.9], [13.5, 47.2], [15.3, 47.4]]],
  ['the Carpathians', collision, 0, [[17.5, 48.8], [19.5, 49.3], [21.5, 49.2], [23.5, 48.5], [25, 47.5], [26, 46.3], [26.2, 45.5], [25, 45.4], [23, 45.3]]],
  ['the Dinarides and the Pindus', collision, 0, [[14.5, 45.5], [16, 44.3], [17.8, 43.3], [19.3, 42.5], [20.3, 41], [21, 39.8], [21.8, 38.6]]],
  ['the Elburz', collision, 0, [[48.5, 37.8], [50, 36.7], [52, 36], [54, 36.5], [56, 37.3]]],
  ['the Alaska Range', collision, 0, [[-153.5, 61.5], [-151, 62.8], [-148.5, 63.5], [-146, 63.5], [-143.5, 63], [-141.5, 61.8]]],
  ['the Saint Elias Mountains', collision, 0, [[-145, 61.5], [-142.5, 60.8], [-140, 60.3], [-137.5, 59.3], [-135.5, 58.2]]],
  ['the Hengduan Mountains', collision, 0, [[98, 30.5], [99, 28.5], [100, 26.5], [100.8, 24.5], [101, 23]]],
  ['the Pyrenees', collision, 0, [[-1.8, 43.1], [0, 42.7], [1.5, 42.6], [2.8, 42.4]]],
  // Old worn ranges (the line: the axis).
  ['the Urals', old, 0, [[59.5, 51], [58.5, 53.5], [59, 56], [59.5, 58.5], [59.5, 61], [60, 63.5], [62, 65.5], [65, 67.3]]],
  ['the Appalachians', old, 0, [[-86.5, 33.5], [-84.5, 35], [-82.5, 36], [-81, 37.3], [-79.5, 38.8], [-78, 40.2], [-76, 41.3], [-74, 42.3], [-72.5, 44], [-71, 45.5], [-69, 46.5]]],
  ['the mountains of Scandinavia', old, 0, [[6.5, 59.5], [8, 61.5], [10.5, 63], [13, 65], [15.5, 67], [18.5, 68.7], [21, 69.7]]],
  ['the Great Dividing Range', old, 0, [[144, -37.3], [147, -36.8], [149, -35], [150.5, -33], [151.5, -30.5], [152, -28], [150, -25.5], [148.5, -23], [146.5, -20.5], [145.5, -17.5]]],
  ['the Verkhoyansk Range', old, 0, [[136, 62], [133, 63.5], [130, 65], [128.5, 67], [128, 69], [127.5, 71]]],
  ['the Drakensberg', old, 0, [[26, -32], [28, -31], [29.3, -29.5], [29.5, -27.5], [30.5, -25.5], [30.2, -23.8]]],
  ['the Brooks Range', old, 0, [[-163, 68.2], [-158, 68], [-153, 68], [-148, 68.5], [-143, 68.8], [-139, 68.3]]],
  ['the Sierra Madre Oriental', old, 0, [[-99.5, 20.5], [-100, 23], [-100.8, 25.3], [-102, 27], [-103.5, 29]]],
  ['the Sierra Madre Occidental', old, 0, [[-104, 21], [-105.5, 23.5], [-107, 26], [-108.3, 28.5], [-109, 31]]],
  ['the Annamite Range', old, 0, [[104, 19.5], [105.5, 18], [107, 16], [108, 14], [108.3, 12]]],
  ['the Sikhote-Alin', old, 0, [[133.5, 44], [135.5, 46], [137.5, 48], [139, 50], [140, 52]]],
  ['the Stanovoy and the Yablonovy', old, 0, [[112, 51.5], [115, 52.5], [118, 54], [122, 55.5], [126, 56.3], [130, 56.5], [134, 56]]],
  ['the Greater Khingan', old, 0, [[119, 43], [120.5, 46], [121.5, 48.5], [123, 51]]],
  ['the Qinling', old, 0, [[104, 34], [107, 33.9], [110, 33.8], [113, 32.5], [116, 31.2]]],
  ['the ranges of eastern Brazil', old, 0, [[-46.5, -23], [-44.5, -21.5], [-43.5, -19], [-43.3, -16.5], [-42.5, -14], [-41.5, -11.5]]],
  ['the Chersky Range', old, 0, [[140, 61], [143, 63.5], [146, 65.5], [149, 67], [152, 68]]],
  ['the Sayan', old, 0, [[93, 52.5], [96, 52.5], [99, 52], [101.5, 51.5]]],
];

/**
 * How fast the plates close on each other at a real range today (mm a year, across it; from the literature, to a few
 * millimetres): the one fact of a real range's cause that the Earth's heights do not show. A range not named here: none
 * (an old one, or one whose plates have stopped).
 */
export const REAL_RATES: Readonly<Record<string, number>> = {
  'the Andes': 70, 'Central America and Mexico': 65, 'the Cascades and the Coast Ranges': 37, 'the south of Alaska': 55, 'Sumatra and Java': 55, 'Japan, the Kurils and Kamchatka': 85, 'the Makran': 35, 'the north of New Guinea': 80,
  'the Aleutians': 65, 'the Kurils': 80, 'the Izu, Bonin and Mariana Islands': 50, 'the Lesser Antilles': 20, 'Tonga and the Kermadec Islands': 150, 'the Ryukyu Islands': 70, 'Vanuatu': 90, 'the Solomon Islands': 90, 'the Andaman and Nicobar Islands': 30,
  'the Himalaya': 40, 'the Zagros': 22, 'the Caucasus': 12, 'the Kunlun and the Qilian': 8, 'the Tian Shan': 18, 'the Atlas': 3, 'the Hindu Kush and the Karakoram': 30, 'the Taurus': 10, 'the Altai': 5, 'the ranges of Burma': 20,
  'the highlands of New Guinea': 20, 'the Sulaiman': 30, 'the Kopet Dag': 8, 'the Alps': 3, 'the Carpathians': 2, 'the Dinarides and the Pindus': 4, 'the Elburz': 6, 'the Alaska Range': 10, 'the Saint Elias Mountains': 45, 'the Hengduan Mountains': 10,
};

/**
 * The size of a range's cause, from 0 (none) to 1 (the greatest the Earth has), a planet's line's and a real range's
 * alike (D4053), from two things. What the cause has built over its whole time: how high the land stands by the line
 * and how broad the high ground is (on a planet that is its crust's thickness, which its history has added up; on the
 * Earth the range itself). And the cause of today: how fast the plates close, and how much land stands on the plate
 * above a trench, or on the lesser side where two continents meet. An old join has only the first.
 */
export function strengthOf(kind: number, rate: number, lands: readonly [number, number], crest: number, broad: number): number {
  const c01 = (v: number) => Math.max(0, Math.min(1, v));
  const built = c01((crest - BUILT_FROM) / (BUILT_FULL - BUILT_FROM)) * (1 - BUILT_BROAD + BUILT_BROAD * c01(broad / BROAD_FULL));
  // (A line that is alive at all keeps its range young, however slowly it closes: a quarter of the whole for that alone.)
  const alive = (full: number) => (rate >= 1 ? ALIVE + (1 - ALIVE) * c01(rate / full) : 0);
  const today = kind === RANGE.collision ? alive(40) * (0.4 + 0.6 * c01(Math.min(lands[0], lands[1]) / 0.8)) : kind === RANGE.coast ? alive(80) * (0.4 + 0.6 * c01(lands[0] / 0.8)) : 0;
  return BUILT_SHARE * built + (1 - BUILT_SHARE) * today;
}
/** Of a strength: how much is what stands there (the rest: the cause of today); the land's height (m, as it shows at some 50 km) from which it counts and at which it counts in full; how much of it goes by the high ground's breadth, and the breadth that counts in full (km). */
const BUILT_SHARE = 0.65, BUILT_FROM = 700, BUILT_FULL = 4700, BUILT_BROAD = 0.55, BROAD_FULL = 700, ALIVE = 0.25;
/** A strength's names: from these on a range is a great one (the Himalaya with Tibet, the high Andes), a high one (the Tian Shan, the Zagros), a middling one. */
export const GREAT = 0.7, HIGH = 0.42, MIDDLING = 0.15;

const two = new Float32Array(2);
/**
 * What stands across a line at each of its points, by a ball's land described (describe.ts; a planet's and the Earth's
 * alike): the highest land within 400 km to its high side (or either side), as it shows at some 50 km (m); how broad
 * the ground at least half as high (and 700 m) is across it, from 300 km on its other side to 900 km on its high side
 * (600 km to both where it has none), and where that ground's middle lies (km from the line, towards the high side).
 * And how much land stands to each side of the whole line (the high side first; within some 200 km of the places 300,
 * 700 and 1,100 km from it).
 */
export function acrossOf(s: Shape, line: BallLine, side: number): { top: Float32Array; wide: Float32Array; mid: Float32Array; lands: [number, number] } {
  const R = s.radiusKm, p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0], top = new Float32Array(line.n), wide = new Float32Array(line.n), mid = new Float32Array(line.n), lands: [number, number] = [0, 0];
  const tallAt = (v: ArrayLike<number>) => { ballRead(SHAPE_N, [s.tall, s.near], v, two); return two[1] > 0.3 ? two[0] : 0; };
  for (let i = 0; i < line.n; i++) {
    lineAt(line, i * line.stepKm, p, d);
    let t = 0;
    for (const g of side ? [side] : [1, -1]) for (let off = 0; off <= 400; off += 25) { beside(p, d, g, off, R, q); t = Math.max(t, tallAt(q)); }
    top[i] = t;
    const level = Math.max(700, t / 2);
    let sum = 0, c = 0;
    for (let off = side ? -300 : -600; off <= (side ? 900 : 600); off += 25) { beside(p, d, side || 1, off, R, q); if (tallAt(q) >= level) { c++; sum += off; } }
    wide[i] = 25 * c; mid[i] = c ? sum / c : 0;
    for (const g of [1, -1]) for (const far of [300, 700, 1100]) { beside(p, d, g * (side || 1), far, R, q); ballRead(SHAPE_WIDE, [s.wide], q, two); lands[g > 0 ? 0 : 1] += two[0] / (3 * line.n); }
  }
  return { top, wide, mid, lands };
}
/** A line's strength at each of its points (`strengthOf`, by what stands across it within 250 km along), and the whole line's (their mean). */
export function strengthsOf(kind: number, rate: number, a: ReturnType<typeof acrossOf>, stepKm: number): { at: Float32Array; whole: number } {
  const n = a.top.length, at = new Float32Array(n), w = Math.round(250 / stepKm);
  let whole = 0;
  for (let i = 0; i < n; i++) {
    let t = 0, b = 0, c = 0;
    for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k++) { t += a.top[k]; b += a.wide[k]; c++; }
    at[i] = strengthOf(kind, rate, a.lands, t / c, b / c); whole += at[i] / n;
  }
  return { at, whole };
}

/** A real range made ready: its line on the Earth, and what lies across it at each of its points. */
export interface Range { name: string; kind: number; side: number; line: BallLine; /** At each point: the highest ground within 400 km to its high side (or either side), m. */ crest: Float32Array; /** At each point: how broad its high ground is across it (km): the ground at least half as high as its crest, from 300 km on its other side to 900 km on its high side (600 km to both where it has none). */ broad: Float32Array; /** Of a range above a trench: how far from the trench its coast lies (km, the middle of its points'). */ shore: number; /** Of any other range, at each point: how far the sea lies to its left and to its right (km; none within 400 km: infinite). */ sea?: [Float32Array, Float32Array]; /** (D4053) How fast its plates close today (mm a year); what stands across it by the Earth's land described as a planet's is (`acrossOf`); and the size of its cause at each point and as a whole (`strengthOf`). */ rate: number; across: ReturnType<typeof acrossOf>; strength: Float32Array; size: number }

/** The real ranges made ready from the Earth's heights (`at`: the height at a direction, m): each trench moved onto the deepest floor within 150 km of where the list has it. */
export function realRanges(at: (p: ArrayLike<number>) => number, radiusKm: number, earth?: Shape): Range[] {
  const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
  return REAL_RANGES.map(([name, kind, side, points]) => {
    let line = ballLine(points.map(([lon, lat]) => unit(lon, lat)), radiusKm);
    if (kind === RANGE.coast) {
      const moved: V3[] = [];
      for (let i = 0; i < line.n; i++) {
        lineAt(line, i * line.stepKm, p, d);
        let best = 0, deep = Infinity;
        for (let off = -150; off <= 150; off += 15) { beside(p, d, 1, off, radiusKm, q); const h = at(q) + 4 * Math.abs(off); if (h < deep) { deep = h; best = off; } }
        beside(p, d, 1, best, radiusKm, q);
        moved.push([q[0], q[1], q[2]]);
      }
      line = ballLine(moved, radiusKm, line.stepKm, 200);
    }
    if (kind === RANGE.arc) {
      // (An arc's line onto its islands: the highest ground within 60 km of where the list has it.)
      const moved: V3[] = [];
      for (let i = 0; i < line.n; i++) {
        lineAt(line, i * line.stepKm, p, d);
        let best = 0, high = -Infinity;
        for (let off = -60; off <= 60; off += 10) { beside(p, d, 1, off, radiusKm, q); const h = at(q) - 8 * Math.abs(off); if (h > high) { high = h; best = off; } }
        beside(p, d, 1, best, radiusKm, q);
        moved.push([q[0], q[1], q[2]]);
      }
      line = ballLine(moved, radiusKm, line.stepKm, 200);
    }
    const crest = new Float32Array(line.n), broad = new Float32Array(line.n);
    for (let i = 0; i < line.n; i++) {
      lineAt(line, i * line.stepKm, p, d);
      let top = -Infinity;
      for (const s of side && kind !== RANGE.arc ? [side] : [1, -1]) for (let off = 0; off <= (kind === RANGE.arc ? 100 : 400); off += 20) { beside(p, d, s, off, radiusKm, q); top = Math.max(top, at(q)); }
      crest[i] = top;
      if (kind === RANGE.arc) continue;
      const level = Math.max(700, top / 2);
      for (let off = side ? -300 : -600; off <= (side ? 900 : 600); off += 25) { beside(p, d, side || 1, off, radiusKm, q); if (at(q) >= level) broad[i] += 25; }
    }
    // (Its coast: the first land to its high side that goes on for 60 km.)
    const coasts: number[] = [];
    if (kind === RANGE.coast) for (let i = 0; i < line.n; i++) {
      lineAt(line, i * line.stepKm, p, d);
      for (let off = 0; off <= 500; off += 10) { beside(p, d, side, off, radiusKm, q); if (!(at(q) > 0)) continue; beside(p, d, side, off + 60, radiusKm, q); if (at(q) > 0) { coasts.push(off); break; } }
    }
    coasts.sort((x, y) => x - y);
    // (A range of another kind by a sea: the first sea to each side that goes on for 60 km.)
    let sea: [Float32Array, Float32Array] | undefined;
    if (kind === RANGE.collision || kind === RANGE.old) {
      sea = [new Float32Array(line.n).fill(Infinity), new Float32Array(line.n).fill(Infinity)];
      for (let i = 0; i < line.n; i++) {
        lineAt(line, i * line.stepKm, p, d);
        for (const g of [0, 1]) for (let off = 20; off <= 400; off += 20) { beside(p, d, g ? -1 : 1, off, radiusKm, q); if (at(q) > 0) continue; beside(p, d, g ? -1 : 1, off + 60, radiusKm, q); if (!(at(q) > 0)) { sea[g][i] = off; break; } }
      }
    }
    const rate = REAL_RATES[name] ?? 0, across = earth ? acrossOf(earth, line, kind === RANGE.arc ? 0 : side) : { top: crest, wide: broad, mid: new Float32Array(line.n), lands: [1, 1] as [number, number] }, st = strengthsOf(kind, rate, across, line.stepKm);
    return { name, kind, side, line, crest, broad, shore: coasts.length ? coasts[coasts.length >> 1] : 0, ...(sea ? { sea } : {}), rate, across, strength: st.at, size: st.whole };
  });
}
