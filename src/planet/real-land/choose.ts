// Land from the real Earth (Map Studio, D4040): choosing the real pieces a planet's land is built from, and cutting them
// against each other.
//
// The planet is covered by places spread evenly, about 960 km apart, wherever land lies within some 330 km; the open sea
// beyond stays the planet's own. Each place gets one real piece of the Earth, about 1,300 km across. It is chosen by how
// like the two are (describe.ts: where the land lies, how high, how rough, how deep the sea) in every turn and as in a
// mirror; by how well it meets what is laid already; and so that no real place comes twice near itself and none known at
// a glance comes at all (famous.ts). Then it is cut against what lies there along the cheapest line (cut.ts). What comes
// out is the recipe (pieces.ts), from which any part of the planet can be laid at any cell size (lay.ts).
import { ballCell, ballCells, ballRead, cubeMapAt, cubeMapOf, smoothOnBall, type CubeMap } from './ball.ts';
import { bell, cheapestCut, FREE, NEW, NONE, OLD } from './cut.ts';
import { describe, evenPlaces, factorsAt, spotOf, KINDS, RINGS, SHAPE_N, SHAPE_WIDE, SPOKES, SPOTS, type Shape } from './describe.ts';
import { easeJoins } from './ease.ts';
import { LANDMARKS, LANDMARK_SHARE, LESSER, OUTLINES, OUTLINE_SHARE, UPRIGHT } from './famous.ts';
import { faceCellsOf, finder, layHeights, lonLatCells, type Cells, type EarthRaster, type Finder, type Recipe } from './lay.ts';
import { earthOf, frameAt, fromPlane, kmBetween, laid, planeRead, sunk, toPlane, EARTH_KM, FACTOR_KM, FACTOR_N, OWN_KM, OWN_N, REACH_KM, type Frame, type Laid, type Piece } from './pieces.ts';
import { dirOf, lonLatOf, type V3 } from '../detail/cube.ts';
import { islandsOf, type Island } from './islands.ts';
import { chained, chainRunsOf, floorAt, gashAt, gashesOf, openFloorAt, realSeaLines, seaLinePoints, seaPieceAt, seaPlacesOf, seaRunsOf, strongLines, turnAt, SEA, SEA_ALONG_KM, SEA_BELT_KM, SEA_PLACES_KM, SEA_ROOM_KM, type Gashes, type SeaLine, type SeaPlace } from './seafloor.ts';
import { LINE } from '../tectonics/features.ts';
import { highLandsOf, likeHighLands, rootsOf, FOOT_M, HIGH_AROUND_KM, HIGH_KM2, HIGH_M } from './highlands.ts';
import { rangeLinesOf, LESSER_STRENGTH, type PlanetCauses, type RangeLine } from './causes.ts';
import { markCore, meanAlong, middleOf, pieceOf, runsFor, spotsAlong, turnAlong, type Run } from './guide.ts';
import { ballLine, beside as besideOf, lineAt, lineKm, realRanges, RANGE, type BallLine, type Range } from './ranges.ts';
import { underIce } from '../../terrain/detail.ts';

/** How far apart the places are that get a piece (km), and how far from land (km) the sea floor is still laid from pieces. */
export const PLACES_KM = 960, SHORE_KM = 330;
/** Within this distance on the planet (km) no real place is shown twice. */
const AGAIN_KM = 5200;
/**
 * Farther away than that a real place may be shown again, but it counts against it: so much for each time it is on the planet
 * already (three times at most), in the measure of how unlike two places are. So a planet uses the Earth's ground more
 * evenly, and what is seen twice is what fits far better than anything else (D4051).
 */
const AGAIN_MORE = 0.2, AGAIN_MOST = 3;
/** How close to its rim (km) a piece is never used against another: room for the join to fade. */
const RIM_KM = 40;

/**
 * (D4060) The planet's islands between these sizes (km²) are each laid as a whole real island of about the size, before
 * the land around: a round cut out of some other land is no island. How much larger or smaller the real one may be; how
 * far round an island (cells) the sea is the island's own (its shelf, so that no cut shows by its shore).
 */
export const ISLAND_KM2: readonly [number, number] = [600, 250_000];
const ISLAND_RATIO: readonly [number, number] = [0.55, 1.8], ISLAND_SEA = 8, ISLAND_ROOM_KM = 160, ISLAND_TRIES = 12;
/**
 * (D4061) Small pieces close the joins of high land too. Where two pieces meet with a step of more than `FRONT_STEP_M`
 * between them (along `FRONT_LEAST` cells of the join at the least), the ground within `FRONT_NEAR` cells is laid anew
 * from a real place whose heights, as they read at some 70 km, go from the one side's to the other's: a real front, where
 * a cut would show as a ramp without form. Real places inland are held for it where the land's height differs by
 * `FRONT_M` within 190 km, and a planet's places where its own does by `FRONT_OWN_M`. A piece laid for this alone must
 * fit this well (`FRONT_MOST`, in the measure of how a small piece fits).
 */
const FRONT_STEP_M = 700, FRONT_LEAST = 8, FRONT_NEAR = 6, FRONT_M = 1500, FRONT_OWN_M = 1000, FRONT_MOST = 0.8;
/** How much a land's height (as it reads at some 50 km) differs within 190 km of a place (m). */
function reliefAbout(s: Shape, f: Frame, radiusKm: number): number {
  let lo = Infinity, hi = -Infinity;
  for (let q = 0; q < 12; q++) { const a = (2 * Math.PI * q) / 12; fromPlane(f, radiusKm, 190 * Math.cos(a), 190 * Math.sin(a), smallDir); ballRead(SHAPE_N, [s.share, s.tall], smallDir, smallOne); lo = Math.min(lo, smallOne[1]); hi = Math.max(hi, smallOne[1]); }
  return hi - lo;
}
/** Cells a side of a face of the mark of what is a whole island's own ground (some 10 km on an Earth). */
const KEPT_N = 1024;
/**
 * (D4060) A coast's kind goes by its latitude too: where ice has lain, shores are carved into fjords and skerries, and no
 * others are. How cold a latitude counts (0: never under ice, 1: always), by where the Earth's carved shores begin; and how
 * much it counts against a real place by a coast that it is of the other kind (in the measure of how unlike two places
 * are; inland a quarter of it). So a coast's kind does not hang on the order its pieces were chosen in.
 */
export const coldOf = (lat: number): number => { const t = Math.max(0, Math.min(1, (Math.abs(lat) - 42) / 14)); return t * t * (3 - 2 * t); };
const COLD = 0.6;
/**
 * (D4060) Small pieces: where the land as built does not follow the planet's own outline (a peninsula, a bay, a sound some
 * 100 km across and more: the great pieces are chosen by the outline as it reads at 200 km), or where a cut between two
 * pieces has itself become the shore, a small real piece is laid over it, chosen by the outline read finer and by how it
 * meets what lies round it. How far it reaches (km), how far apart the places are that are looked at (km), how wide the
 * two outlines are read to be held side by side (cells: the bell's width) and how much they must differ; how near a
 * shore made by a cut (cells) the ground is laid anew; and the least ground (cells) worth a piece.
 */
export const SMALL_KM = 300;
const SMALL_PLACES_KM = 250, SMALL_SIGMA = 4, SMALL_DIFFER = 0.45, SHORE_NEAR = 5, SMALL_LEAST = 14, SMALL_TRIES = 6;
/** How much it counts against a small piece that all the ground it is to mend would not be as the planet has it (in the measure of how it fits). */
const SMALL_MEND = 1.2, SMALL_HIGH = 0.5 / 81;
/** A small piece is described by the land's share at spots on these rings (km), and how high the land stands there. */
const SMALL_RINGS = [40, 90, 140, 190, 240], SMALL_SPOTS = SMALL_RINGS.length * SPOKES, SMALL_KINDS = 2;
const SMALL_WEIGHT = (() => { const s = SMALL_RINGS.reduce((a, b) => a + b); return SMALL_RINGS.map((x) => x / s / SPOKES); })();

export interface ChooseOptions {
  seed: number;
  /** How closely the planet's own outline is followed: 1 by the plan (free below some 600 km); more, closer. */
  outline?: number;
  /** Real places never to be used: true for a longitude and latitude left out (the marks' test regions). */
  without?: (lon: number, lat: number) => boolean;
  /** Whether places known at a glance may be used. */
  famous?: boolean;
  /** Only the planet's places here are given a piece (the marks' tests rebuild one region at a time). */
  only?: (lon: number, lat: number) => boolean;
  /** What the planet's own history says of where ranges belong (causes.ts); none: a map made by hand. */
  causes?: PlanetCauses;
  onProgress?: (done: number, total: number) => void;
  /** Told of every place along a line: what was laid there, or why nothing (for a look at it). */
  tell?: (what: string) => void;
  /** Called between places (so that a page or a worker can do other things): await it. */
  rest?: () => Promise<void> | void;
  /** (D4060) Without the whole islands, or without the small pieces over coasts (to see what each does). */
  noIslands?: boolean; noSmall?: boolean;
  /** (D4068) Without the whole high lands. */
  noHighlands?: boolean;
  /** Trials only: the open sea's floor is left the planet's own. */
  noSea?: boolean;
  /** Trials only: a range's low back on the planet's high land is not given to a high land. */
  noBacks?: boolean;
}
/** What was chosen, for a look at it. */
export interface Chosen { at: [number, number]; from: [number, number]; turn: number; mirror: boolean; match: number; meet: number; cut: number; tries: number; land: [number, number]; /** The real range it is a stretch of, where it was laid along one of the planet's lines. */ range?: string; /** (D4060) A whole island, or a small piece over a coast. */ kind?: 'island' | 'small' | 'highland' | 'sea' }

const mulberry = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Heights on a scale on which a difference of 1 looks about the same anywhere: land by the root of its height, the sea much less, a step between them. */
const seen = (h: number) => (h > 0 ? 3 + Math.sqrt(h) : -3 - 0.25 * Math.sqrt(-h));

/** A place's plane as cells to lay (`n` × `n` of `km`, its middle in the middle). */
export function planeCells(f: Frame, radiusKm: number, n: number, km: number): Cells {
  const h = (n - 1) / 2;
  return { width: n, height: n, km, dir: (i, j, out) => fromPlane(f, radiusKm, (i - h) * km, (h - j) * km, out) };
}

/** The Earth's places a piece can be taken from, described; and how the Earth looks at every place (`seen` of its heights, about 12 km a cell). */
export interface Library { /** (D4069) The real sea floor's lines and open places (seafloor.ts); (D4071) its gashes, and where its lines lie. */ seas: { lines: SeaLine[]; places: SeaPlace[]; gashes: Gashes; linePts: Array<[number, number]> }; places: Array<[number, number]>; about: Float32Array; /** Its rings' means (which no turning changes). */ rings: Float32Array; land: Float32Array; looks: CubeMap; /** The real ranges, by their causes (ranges.ts). */ ranges: Range[]; /** (D4060) How cold each place counts (`coldOf`); the Earth's islands of middling size; and its places by a coast (every 75 km), described finer. */ cold: Float32Array; islands: Island[]; small: { places: Array<[number, number]>; about: Float32Array; rings: Float32Array; cold: Float32Array }; /** (D4068) The Earth's high places (every 80 km), and its land heights' roots (highlands.ts). */ highs: { places: Array<[number, number]>; roots: Float32Array } }
export function libraryOf(earth: Shape, raster: EarthRaster, km = 190): Library {
  const all = evenPlaces(EARTH_KM, km, 0.37), places: Array<[number, number]> = [], one = new Float32Array(SPOTS * KINDS), about: Float32Array[] = [], land: number[] = [];
  for (const [lon, lat] of all) {
    // (The ice of Greenland and the Antarctic is no land to build from; the far north is where the finer heights end.)
    if (lat < -56 || lat > 74 || (lat > 59 && lon > -75 && lon < -10)) continue;
    describe(earth, lon, lat, one);
    let s = 0, w = 0;
    for (let r = 0, o = 0; r < RINGS.length; r++) for (let q = 0; q < SPOKES; q++, o += KINDS) { s += RINGS[r] * one[o]; w += RINGS[r]; }
    if (s / w / 4 < 0.004) continue;
    places.push([lon, lat]); about.push(one.slice()); land.push(s / w / 4);
  }
  const A = new Float32Array(places.length * SPOTS * KINDS), R = new Float32Array(places.length * RINGS.length * KINDS);
  about.forEach((v, i) => { A.set(v, i * SPOTS * KINDS); ringsOf(v, 0, R, i * RINGS.length * KINDS); });
  const at = new Float64Array(2), four = new Float32Array(4);
  const looks = cubeMapOf(1024, (x, y, z) => {
    raster.place(x, y, z, at, 0);
    const i = Math.floor(at[0]), j = Math.floor(at[1]), tx = at[0] - i, ty = at[1] - j;
    raster.read(i, j, 2, 2, four);
    return seen((four[0] * (1 - tx) + four[1] * tx) * (1 - ty) + (four[2] * (1 - tx) + four[3] * tx) * ty);
  });
  const height = (p: ArrayLike<number>) => { raster.place(p[0], p[1], p[2], at, 0); raster.read(Math.round(at[0]), Math.round(at[1]), 1, 1, four); return four[0]; };
  const free = (lon: number, lat: number) => !(lat < -56 || lat > 74 || (lat > 59 && lon > -75 && lon < -10));
  const d3: V3 = [0, 0, 0], islands = islandsOf((lon, lat) => height(dirOf(lon, lat, d3)), EARTH_KM, ISLAND_KM2[0] * ISLAND_RATIO[0], ISLAND_KM2[1] * ISLAND_RATIO[1]).filter((i) => free(...i.at));
  // The places by a coast: land and sea both within some 200 km.
  const coast = evenPlaces(EARTH_KM, 75, 0.71).filter(([lon, lat]) => { if (!free(lon, lat)) return false; ballRead(SHAPE_WIDE, [earth.wide], dirOf(lon, lat, d3), four); return (four[0] > 0.02 && four[0] < 0.98) || (four[0] >= 0.98 && reliefAbout(earth, frameAt(lon, lat), EARTH_KM) >= FRONT_M); });
  const SA = new Float32Array(coast.length * SMALL_SPOTS * SMALL_KINDS), SR = new Float32Array(coast.length * SMALL_RINGS.length);
  coast.forEach((c, i) => { describeSmall(earth, frameAt(...c), EARTH_KM, SA, i * SMALL_SPOTS * SMALL_KINDS); smallRings(SA, i * SMALL_SPOTS * SMALL_KINDS, SR, i * SMALL_RINGS.length); });
  const roots = rootsOf(earth), highs = evenPlaces(EARTH_KM, 80, 0.53).filter(([lon, lat]) => free(lon, lat) && roots[ballCell(SHAPE_N, dirOf(lon, lat, d3))] >= Math.sqrt(FOOT_M));
  const seaLines = realSeaLines(earth), gashes = gashesOf((lon, lat) => height(dirOf(lon, lat, d3)));
  return { seas: { lines: seaLines, places: seaPlacesOf(earth, seaLines, gashes), gashes, linePts: seaLinePoints(seaLines) }, places, about: A, rings: R, land: Float32Array.from(land), looks, ranges: realRanges(height, EARTH_KM, earth), cold: Float32Array.from(places, (q) => coldOf(q[1])), islands, small: { places: coast, about: SA, rings: SR, cold: Float32Array.from(coast, (q) => coldOf(q[1])) }, highs: { places: highs, roots } };
}
const smallOne = new Float32Array(2), smallDir = new Float64Array(3);
/** (D4060) A place described for a small piece: at each spot the land's share (as the cells of some 40 km have it) and how high the land stands. */
function describeSmall(s: Shape, f: Frame, radiusKm: number, out: Float32Array, o = 0): void {
  for (let r = 0; r < SMALL_RINGS.length; r++) for (let q = 0; q < SPOKES; q++, o += SMALL_KINDS) {
    const a = (2 * Math.PI * q) / SPOKES;
    fromPlane(f, radiusKm, SMALL_RINGS[r] * Math.cos(a), SMALL_RINGS[r] * Math.sin(a), smallDir);
    smallSpot(s, smallDir, out, o);
  }
}
function smallSpot(s: Shape, p: ArrayLike<number>, out: Float32Array, o: number): void {
  ballRead(SHAPE_N, [s.share, s.tall], p, smallOne);
  out[o] = smallOne[0] * 4; out[o + 1] = Math.sqrt(Math.max(0, smallOne[1])) / 9;
}
/** Each ring's mean share of land (which no turning changes). */
function smallRings(v: Float32Array, at: number, out: Float32Array, o: number): void {
  for (let r = 0; r < SMALL_RINGS.length; r++) { let s = 0; for (let q = 0; q < SPOKES; q++) s += v[at + (r * SPOKES + q) * SMALL_KINDS]; out[o + r] = s / SPOKES; }
}
/** How unlike two places are as small pieces see them (`unlike`'s way: the real one turned by `t` spokes, or mirrored first). */
function unlikeSmall(P: Float32Array, A: Float32Array, a: number, t: number, mirror: boolean, stop: number): number {
  let sum = 0;
  for (let r = SMALL_RINGS.length - 1; r >= 0; r--) {
    let s = 0;
    for (let q = 0; q < SPOKES; q++) {
      const e = mirror ? (((SPOKES / 2 - q + t) % SPOKES) + SPOKES) % SPOKES : (((q - t) % SPOKES) + SPOKES) % SPOKES;
      const o = (r * SPOKES + q) * SMALL_KINDS, m = a + (r * SPOKES + e) * SMALL_KINDS, d0 = P[o] - A[m], d1 = P[o + 1] - A[m + 1];
      s += d0 * d0 + ((P[o] + A[m]) / 16) * d1 * d1;
    }
    sum += s * SMALL_WEIGHT[r];
    if (sum > stop) return sum;
  }
  return sum;
}
function ringsOf(v: Float32Array, at: number, out: Float32Array, o: number): void {
  for (let r = 0; r < RINGS.length; r++) for (let k = 0; k < KINDS; k++) { let s = 0; for (let q = 0; q < SPOKES; q++) s += v[at + (r * SPOKES + q) * KINDS + k]; out[o + r * KINDS + k] = s / SPOKES; }
}

/** How much each ring counts (by its ground, the outermost half: most of it is cut away), all together 1. */
const RING_WEIGHT = (() => { const w = RINGS.map((r, i) => r * (i === RINGS.length - 1 ? 0.5 : 1)), s = w.reduce((a, b) => a + b); return w.map((x) => x / s / SPOKES); })();

/** How unlike a planet's place (`P`) and a real one (`A` from `a`) are, the real one turned by `t` spokes, or mirrored first. */
function unlike(P: Float32Array, A: Float32Array, a: number, t: number, mirror: boolean, outline: number, stop: number): number {
  let sum = 0;
  for (let r = RINGS.length - 1; r >= 0; r--) {
    let s = 0;
    for (let q = 0; q < SPOKES; q++) {
      const e = mirror ? (((SPOKES / 2 - q + t) % SPOKES) + SPOKES) % SPOKES : (((q - t) % SPOKES) + SPOKES) % SPOKES;
      const o = (r * SPOKES + q) * KINDS, m = a + (r * SPOKES + e) * KINDS;
      const d0 = P[o] - A[m], l = (P[o] + A[m]) / 8, d1 = P[o + 1] - A[m + 1], d2 = P[o + 2] - A[m + 2], d3 = P[o + 3] - A[m + 3];
      s += outline * d0 * d0 + l * (d1 * d1 + 0.8 * d2 * d2) + 0.5 * (1 - l) * d3 * d3;
    }
    sum += s * RING_WEIGHT[r];
    if (sum > stop) return sum;
  }
  return sum;
}

/** How often a place's real pieces are looked for, each time without those refused before. */
const ROUNDS = 6;
/** Whether one of these places of the Earth lies within so many km of another. */
const closeTo = (these: Array<[number, number]>, p: [number, number], km: number) => these.some((q) => Math.abs(q[1] - p[1]) * 111 < km && kmBetween(q, p, EARTH_KM) < km);

interface Candidate { from: [number, number]; turn: number; mirror: boolean; match: number; meet: number; cost: number; again?: number }

/** The most of how unlike a real range's stretch may be to a planet's place and still be laid there; how much a place more in a row is worth (the first more, and each beyond it: D4053, much, so that a line's range is one real range as far as it goes, not the best for each place by itself); how many are tried. */
const RANGE_MOST = 2.2, RANGE_MORE = 0.9, RANGE_LONGER = 0.3, RANGE_TRIES = 10;
/**
 * (D4053) A real range is chosen by how alike the causes are: how much it counts that the sizes of the two causes differ
 * (`strengthOf`, squared), that the land stands higher or lower (the square roots of the heights, as before), that the
 * high ground is broader or narrower (in 700 km, squared) and that the line bends otherwise than the real range does
 * (radians beyond `BEND_FREE`, which a piece's own turning takes up, squared). All in the measure of how unlike two places are.
 */
const CAUSE = 6, RANGE_HIGH = 0.4, BROAD = 0.8, BEND = 0.6, BEND_FREE = 0.45;
/** A real range of a greater cause than asked for counts that much more against it (it would be laid lower than it is, and be gone for a line that asks for it). */
const CAUSE_OVER = 10;
/** A real stretch whose cause is greater than a line's places ask for by more than this (the mean along it) is not laid there: a great range on a weak line would be a great range too many. */
const OVER_MOST = 0.2;
/** Nor one whose land would stand higher than asked for by more than this (m, the mean along it, lowered as far as may be). */
const HIGH_OVER_M = 600;
/** What a run of the real range a line has begun with is worth more than another's; and the least breadth (km) a place is taken to ask for. */
const RANGE_SAME = 0.6, ASKED_LEAST = 200;
/** Of all that counts for or against a real stretch, only how its land and sea fit the planet's can rule it out (`RANGE_MOST`): a range of a lesser cause than asked for is still this line's range. */
/** The land a cause of a size raises at the least (m, as it shows at some 50 km), whatever the planet's own land there: by the Earth's ranges of such causes. An island arc's: `ARC_LEAST`. */
const topFor = (strength: number) => 700 + 3000 * strength, ARC_LEAST = 300;
/** Outside a planet's great systems (causes.ts) no line asks for more than this: a cause this great, land this high (m), high ground this broad (km). So a planet has its few great ranges where its history made them, and high ranges elsewhere. */
const LESSER_MOST = { strength: LESSER_STRENGTH, top: 3300, wide: 650 } as const;
/** No line asks for land higher than the Earth's own highest (m, as it shows at some 50 km: Tibet's), and no land is lifted above it: a plateau lifted further stands all in snow, a white patch without form. */
const TOP_MOST = 5200;
/** A range's land is laid all by one factor, so that it stands about as high as its cause says: no lower and no higher than these (the form stays the real one's; farther it looks false close in). */
const LIFT: readonly [number, number] = [0.8, 1.25];
/**
 * (D4061) A range lifted counts that much against it for each part in ten (a real range lifted much is steeper than any
 * real one of its height: another stretch of a range that fits comes before a lesser range lifted); a row's pieces are
 * all lifted by one factor.
 */
const LIFTED = 1;
/**
 * (D4061) No cut through open high ground. The border of a run's own ground (its far and near edge, and its ends where
 * it ends) is looked at on the real Earth: where the real land still stands high there (above half its range's height:
 * a plateau going on, not a front or a rim range) and the planet's own land does not, the range would end in a cut-out
 * edge. How much the share of such border counts against a run.
 */
const OPEN = 2.5;
/**
 * (D4063) And a border open by more than this share is a block's however well the range fits otherwise (two of four
 * sides cut: the Kunlun with Tibet behind it, cut at both ends of a short line): it counts `OPEN_OVER` more, so that
 * such a range is taken only where nothing else fits at all. A quarter: at three tenths the Kunlun still stood as a
 * block with straight sides on planet 5 (the sheet's pictures 104 to 106), at a fifth the Hengduan read as a range.
 */
const OPEN_MOST = 0.25, OPEN_OVER = 3;
const liftFor = (top: number, crest: number) => Math.max(LIFT[0], Math.min(LIFT[1], top / Math.max(1, crest)));
/** No stretch of a real range is laid twice on a planet as a range: not from within this (km) of one laid already. */
const RANGE_AGAIN_KM = 600;
/** How much farther than its own ground (guide.ts) a range's piece reaches every way (km): beyond, the land is chosen as everywhere. */
const STRIP_KM = 180;
/** Beside a planet's ranges its land above this (m, the mean within some 200 km) counts as only `ROOF_MORE` of what is above: a planet's own high land is squarish and without form; the Earth's stands in ranges, with plains of some such height between them and behind. */
const ROOF_M = 1500, ROOF_MORE = 0.35;
/** How far from a great system's line (km) the planet's high land still counts as that system's own. */
const GREAT_BEHIND_KM = 900;
/**
 * (D4068) A planet's high lands, each laid whole before the ranges (highlands.ts). How many real places are tried for
 * one; the cells (km) of the plane a high land is worked out on; how far beyond the planet's own high land (km) the real
 * one may go on before it is cut; how far round it (km) the cut to its neighbours may lie; and how near an edge that is
 * such a cut (km) its ground is still free for a later piece (a real front can be laid over the step there).
 */
/** (D4069) The open sea: the land's own shore zone ends where the share of land near by falls to this; a place of open floor with fewer cells still the planet's own than this gets no piece; real floors tried for one place; a floor that deepens less than this (m a km) lies flat: it is turned by lot. */
const SEA_SHORE = 0.05, SEA_LEAST = 150, SEA_TRIES = 3, SEA_SLOPE = 0.25;
/** A real stretch for a planet's line: real ground above this depth (m) under its belt is ground to fold (a land or a bank); with more than this share of it another stretch is tried, so many times. */
const SEA_BANK_M = 400, SEA_BANK_MOST = 0.004, SEA_LINE_TRIES = 8, BEND_WEIGHT = 4;
/** The open sea's floor is laid anew only where the planet's own lies deeper than this (m): a shallow sea far from land (a broad shelf, a sea on a continent) stays the planet's own. */
const SEA_DEEP_M = 1500;
/**
 * (D4071) A trench only where the planet has a cause for one (seafloor.ts: `strongLines`). How far from such a line
 * (km), out to the plate going down and in over the plate above, a real gash counts as that line's own (an island arc's
 * or a coast range's real trench lies where the real one does from its land, not where the planet's line is); the
 * planet's floor by the line must lie deeper than this (m) for a trench to be laid; a piece of floor that would lay more
 * cells of gash than this where the planet has no cause is not laid; by land a trench's belt is this narrow (km to
 * either side, and the room round it); gashes fewer than this many cells (of some 20 km) together are left; and a
 * gash's spots to mend lie this far apart at most (km).
 */
const WANT_SEA_KM = 200, WANT_LAND_KM = 450, TRENCH_FLOOR_M = 2000, GASH_MOST = 30, LAND_BELT_KM = 110, LAND_ROOM_KM = 60, MEND_LEAST = 10, MEND_KM = 400;
/** (D4071) A real trench or ridge is laid whole, by one factor for its depths: the far floor's beside the planet's line against the real line's (no less and no more than these): a factor from place to place flattened a ridge's swell to the planet's own low one, and deepened a trench to 11 km. A ridge's belt is this broad (km to either side): the real swell. */
const LINE_DEEP: readonly [number, number] = [0.7, 1.25], TRENCH_DEEP_MOST = 1, RIDGE_BELT_KM = 400;
/** (D4071) A hot spot's chain's belt to either side of its line (km): the volcanoes and the swell they stand on. */
const CHAIN_BELT_KM = 150;
/** (D4071) At its two ends a trench's stretch goes over into the floor under it within this (km). */
const TAPER_KM = 250;
/** (D4071) A piece of open floor that would lay more cells than this of real ground above `SHOAL_M` (m under the sea) where the planet's own floor lies deeper than `SHOAL_OWN_M` is not laid. */
const SHOAL_M = 700, SHOAL_OWN_M = 2500, SHOAL_MOST = 40;
/** (D4071) A place of open floor goes on from the floor laid beside it where the real floor there is open floor too, about as deep (the logarithm of the two depths no farther apart than this): the same real floor from piece to piece, with no join at all. */
const ON_DEEP = 0.5;
const HIGH_TRIES = 8, HIGH_CELL_KM = 20, HIGH_ON_KM = 120, HIGH_ROOM_KM = 160, HIGH_OPEN_KM = 80;
/** What counts for a real place for a high land beside how alike the heights lie (in the measure of how unlike two places are): against it, the share of the ring round the high land where the real land is high and the planet's is not (its edge there would be a cut through open high ground); for it, rough ground (mountains, not a plateau's smooth top: for each 5 of `rough`). */
const HIGH_OPEN = 4, HIGH_ROUGH = 1, HIGH_OPEN_MOST = 0.5;
const crestDir: V3 = [0, 0, 0], crestOne = new Float32Array(1);
/** The highest land within 300 km of a place (m; as it shows at some 50 km). */
function crestAt(s: Shape, at: readonly [number, number]): number {
  const f = frameAt(at[0], at[1]);
  let top = 0;
  for (let r = 0; r <= 300; r += 100) for (let q = 0; q < (r ? 12 : 1); q++) {
    fromPlane(f, s.radiusKm, r * Math.cos((q * Math.PI) / 6), r * Math.sin((q * Math.PI) / 6), crestDir);
    ballRead(SHAPE_N, [s.tall], crestDir, crestOne);
    if (crestOne[0] > top) top = crestOne[0];
  }
  return top;
}

export async function choosePieces(planet: Shape, own: (p: ArrayLike<number>) => number, earth: Shape, raster: EarthRaster, lib: Library, opts: ChooseOptions): Promise<{ recipe: Recipe; chosen: Chosen[]; places: number; /** Places that needed a piece and got none. */ bare: number }> {
  const R = planet.radiusKm, outline = opts.outline ?? 1, rand = mulberry(opts.seed * 7919 + 17), recipe: Recipe = { radiusKm: R, pieces: [] }, chosen: Chosen[] = [];
  // Where land is near: there the ground is laid from pieces.
  const W = SHAPE_WIDE, r2 = SHAPE_N / W, some = new Float32Array(6 * W * W);
  for (let f = 0; f < 6; f++) for (let j = 0; j < SHAPE_N; j++) for (let i = 0; i < SHAPE_N; i++) if (planet.share[(f * SHAPE_N + j) * SHAPE_N + i] > 0.02) some[(f * W + ((j / r2) | 0)) * W + ((i / r2) | 0)] = 1;
  const nearLand = smoothOnBall(W, [some], SHORE_KM / 3 / R).fields[0], wanted = (p: ArrayLike<number>) => nearLand[ballCell(W, p)] > 0;
  // The places, those of them that have such ground nearest to them, and their neighbours.
  const all = evenPlaces(R, PLACES_KM, 1 + (opts.seed % 97) * 0.41), dirs = all.map((p) => frameAt(...p).c), needs = new Float32Array(all.length), landOf = new Float32Array(all.length);
  const { dirs: cells, area } = ballCells(W);
  for (let k = 0; k < nearLand.length; k++) if (nearLand[k] > 0) {
    let best = 0, dot = -2;
    for (let q = 0; q < dirs.length; q++) { const d = dirs[q][0] * cells[3 * k] + dirs[q][1] * cells[3 * k + 1] + dirs[q][2] * cells[3 * k + 2]; if (d > dot) { dot = d; best = q; } }
    needs[best] += area[k]; landOf[best] += area[k] * planet.wide[k];
  }
  const open = new Set(all.map((_, i) => i).filter((i) => needs[i] > 0 && (!opts.only || opts.only(...all[i])))), done: number[] = [];
  // The planet's lines that a range belongs on, and the places along them (ranges first: guide.ts).
  const lines = opts.causes ? rangeLinesOf(opts.causes, planet) : [], spotsOf = lines.map((l) => spotsAlong(l.line));
  // (D4060) The planet's islands of middling size, the largest first; and the places by a coast that are looked at for a small piece.
  const d3: V3 = [0, 0, 0], two = new Float32Array(2);
  const isles = opts.noIslands ? [] : islandsOf((lon, lat) => own(dirOf(lon, lat, d3)), R, ISLAND_KM2[0], ISLAND_KM2[1], 2 * Math.max(512, Math.round((2048 * R) / EARTH_KM))).filter((i) => !opts.only || opts.only(...i.at)).sort((a, b) => b.km2 - a.km2);
  const smalls = opts.noSmall ? [] : evenPlaces(R, SMALL_PLACES_KM, 2.3 + (opts.seed % 89) * 0.37).filter(([lon, lat]) => { if (!wanted(dirOf(lon, lat, d3)) || (opts.only && !opts.only(lon, lat))) return false; ballRead(SHAPE_WIDE, [planet.wide], d3, two); return (two[0] > 0.02 && two[0] < 0.98) || (two[0] >= 0.98 && reliefAbout(planet, frameAt(lon, lat), R) >= FRONT_OWN_M); });
  const highs = opts.noHighlands ? [] : highLandsOf(planet).filter((i) => !opts.only || opts.only(...i.at));
  // (D4069) The open sea: what is far from any land; the planet's trenches and ridges there, and the places between them.
  const openSea = (p: ArrayLike<number>) => !wanted(p) && own(p) < -SEA_DEEP_M;
  // (D4071) A real trench or ridge only along the lines of the planet's long systems; where along a trench is known once the land is laid: here only how many, about.
  const seaCauses = opts.noSea || !opts.causes ? null : chained(opts.causes, R), strong = seaCauses ? strongLines(seaCauses, R) : null;
  const onlyRuns = <T extends { line: BallLine; spots: number[] }>(runs: T[]): T[] => runs.map((r) => ({ ...r, spots: r.spots.filter((km) => { if (!opts.only) return true; lineAt(r.line, km, d3); const ll = lonLatOf(d3); return opts.only(ll[0], ll[1]); }) })).filter((r) => r.spots.length > 0);
  const seaRuns0 = strong ? onlyRuns(seaRunsOf(seaCauses!, R, (p, _d, l) => strong[l] === 1 && openSea(p))) : [];
  const seaSpots = opts.noSea ? [] : evenPlaces(R, SEA_PLACES_KM, 3.1 + (opts.seed % 83) * 0.29).filter(([lon, lat]) => openSea(dirOf(lon, lat, d3)) && (!opts.only || opts.only(lon, lat)));
  const total = seaRuns0.reduce((s, r) => s + r.spots.length, 0) + seaSpots.length + highs.length + open.size + spotsOf.reduce((s, l) => s + l.length, 0) + isles.length + smalls.length;
  let bare = 0, told = 0;
  const laidPieces: Laid[] = [], used: Array<{ from: [number, number]; at: [number, number]; laid: Laid; run: number; /** Within this (km) of its real middle no other piece is taken from near it on the planet. */ far: number }> = [];
  /** How often each real place of the library is on the planet already (a piece from within 850 km of it). */
  const uses = new Uint16Array(lib.places.length), usedAt = (from: readonly [number, number]) => { let s = 0; for (const u of used) if (Math.abs(u.from[1] - from[1]) < 9 && kmBetween(u.from, from as [number, number], EARTH_KM) < u.far) s++; return AGAIN_MORE * Math.min(AGAIN_MOST, s); };
  /** How many of the laid pieces are ranges', and the ground that stays theirs (on the cells of `SHAPE_N`). */
  let ranged = 0;
  const core = lines.length ? new Uint8Array(6 * SHAPE_N * SHAPE_N) : null;
  // (A range's piece is a strip along its line, not a whole round: `strip` the ground of all those laid, `mine` of the one being laid.)
  const strip = core ? new Uint8Array(core.length) : null, own1 = core ? new Uint8Array(core.length) : null;
  /** Whose own ground each cell is (the run's number and one; 0: no range's), and the run being laid. */
  const coreOf = core ? new Int16Array(core.length) : null;
  let nowRun = 0;
  /** (D4060) The ground that is a whole island's own (cells of `KEPT_N`): no later piece takes it. How far the piece being laid reaches (km). */
  const kept = new Uint8Array(6 * KEPT_N * KEPT_N);
  let reach = REACH_KM;
  /** (D4071) The sea's depths of the piece being laid all by this one factor (a real trench or ridge laid whole); 0: by the planet's own depths from place to place. */
  let seaAll = 0;
  /** (D4060) Where a cut between two pieces has itself become a shore: the place (three numbers) and the piece that was laid then. */
  const shores: number[] = [];
  const P = new Float32Array(SPOTS * KINDS), PR = new Float32Array(RINGS.length * KINDS), Q = new Float32Array(SPOTS * KINDS);
  const n = OWN_N, h = (n - 1) / 2, G = n * n, must = new Uint8Array(G), cost = new Float32Array(G), old = new Float32Array(G), fresh = new Float32Array(G), dirOfCell = new Float64Array(3 * G);
  const sx = new Float32Array(G), sy = new Float32Array(G), sz = new Float32Array(G), so = new Float32Array(G), whichAt = new Int32Array(G);
  /** A piece's whole round (to ask of a piece not yet cut whether it could show a known place). */
  const disc = new Uint8Array(G);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) disc[k] = Math.hypot(i - h, j - h) * OWN_KM <= REACH_KM ? 1 : 0;
  const LAB = 2, e3 = new Float64Array(3), px = new Float64Array(2), cr = new Float64Array(2), one = new Float32Array(16), left = new Uint8Array(G), bp: V3 = [0, 0, 0], tall1 = new Float32Array(1);
  /** A real height at a direction of the Earth (between its four cells). */
  const real = (x: number, y: number, z: number) => {
    raster.place(x, y, z, cr, 0);
    const i = Math.floor(cr[0]), j = Math.floor(cr[1]), tx = cr[0] - i, ty = cr[1] - j;
    raster.read(i, j, 2, 2, one);
    return (one[0] * (1 - tx) + one[1] * tx) * (1 - ty) + (one[2] * (1 - tx) + one[3] * tx) * ty;
  };
  /**
   * What lies at a place before its piece (`old`), and what each cell of the piece's plane must be (`must`): how many must
   * be the new piece's, and how many may be either's. A range's own ground stays what it is under every later piece that
   * is no range's (`general`).
   */
  const lookAt = (at: [number, number], general: boolean, byStrip = false): { fresh0: number; shared: number } => {
    const frame = frameAt(...at);
    const around = laidPieces.map((_, i) => i).filter((i) => { const c = laidPieces[i].at.c; return c[0] * frame.c[0] + c[1] * frame.c[1] + c[2] * frame.c[2] > Math.cos(Math.min(Math.PI, (2 * REACH_KM + 60) / R)); });
    const here: Finder = { laid: laidPieces, near: () => around, reachKm: 0 }, plane = planeCells(frame, R, n, OWN_KM), dir: V3 = [0, 0, 0];
    layHeights(here, plane, raster, old, { own, which: whichAt });
    let fresh0 = 0, shared = 0;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM, r = Math.hypot(x, y);
      if (r > REACH_KM) { must[k] = NONE; continue; }
      plane.dir(i, j, dir);
      dirOfCell[3 * k] = dir[0]; dirOfCell[3 * k + 1] = dir[1]; dirOfCell[3 * k + 2] = dir[2];
      // (D4061: by what is laid there in truth. Where a range's own ground was left out of it, or the planet's own still shows, the next piece must lie.)
      const isle = kept[ballCell(KEPT_N, dir)] === 1, w = whichAt[k], cell = strip ? ballCell(SHAPE_N, dir) : 0;
      let there = !wanted(dir) || isle || w >= 0;
      // (Whether a line's place is taken already is asked as D4053 did, by the strips of the ranges laid before: where lines meet, the range laid first goes on whole as one knot, and a lesser line's range is not laid over it.)
      if (byStrip && !there && strip![cell]) for (let q = 0; q < around.length && !there; q++) { toPlane(laidPieces[around[q]].at, R, dir[0], dir[1], dir[2], px); there = Math.hypot(px[0], px[1]) <= REACH_KM - RIM_KM; }
      const held = isle || (general && !!core && core[ballCell(SHAPE_N, dir)] === 1 && w >= 0 && w < ranged);
      // (D4053: where two ranges meet, the one laid first, of the greater cause, goes on whole; the other ends before its own ground.)
      must[k] = !general && (!own1![cell] || (coreOf![cell] && coreOf![cell] !== nowRun)) ? OLD : !there ? NEW : r > REACH_KM - RIM_KM || held ? OLD : FREE;
      if (must[k] === NEW) fresh0++; else shared++;
    }
    return { fresh0, shared };
  };
  /** A real place laid at a place (`fresh`) and cut against what lies there, on cells twice as large (a tenth of the time, and near enough to tell which comes out best). `lift`: its land all by that one factor (a range's, see `LIFT`); 0: by the planet's own heights from place to place. */
  const freshOf = (at: [number, number], c: Pick<Piece, 'from' | 'turn' | 'mirror' | 'sunk'>, lift: number): Laid => {
    const l = laid({ at, ...c }, R);
    const land = new Float32Array(FACTOR_N * FACTOR_N), sea = new Float32Array(FACTOR_N * FACTOR_N);
    factorsOf(lower, earth, l, land, sea);
    if (lift) land.fill(lift);
    if (seaAll) sea.fill(seaAll);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      if (must[k] === NONE) { fresh[k] = 0; continue; }
      const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM;
      earthOf(l, x, y, e3);
      const v = real(e3[0], e3[1], e3[2]), fo = Math.round((FACTOR_N - 1) / 2 - y / FACTOR_KM) * FACTOR_N + Math.round(x / FACTOR_KM + (FACTOR_N - 1) / 2);
      fresh[k] = v > 0 ? v * land[fo] : v * sea[fo];
      if (c.sunk) fresh[k] = sunk(fresh[k]);
    }
    return l;
  };
  const cutOf = (at: [number, number], c: Pick<Piece, 'from' | 'turn' | 'mirror' | 'sunk'>, bends: Float32Array, lift: number): { l: Laid; mine: Uint8Array; sum: number } => {
    const l = freshOf(at, c, lift);
    costOf(old, fresh, must, n, bends, cost);
    const { mine, total: sum } = halfCut(n, must, cost);
    return { l, mine, sum };
  };
  /** A tried piece laid for good (after `lookAt` there): cut at the cells themselves, its joins made, and written down. */
  /** (The open sea: the cells a piece may not take only because they are a line's belt.) */
  let beltOnly: Uint8Array | null = null;
  const settle = (at: [number, number], c: Candidate, heights: Float32Array, bends: Float32Array, lift: number, run: number, note: Pick<Chosen, 'cut' | 'tries' | 'kind'> & { land: number; range?: string; far?: number }): Piece => {
    costOf(old, heights, must, n, bends, cost);
    const mine = cheapestCut(n, must, cost).mine;
    const piece: Piece = { at, from: c.from, turn: c.turn, mirror: c.mirror, ...(note.kind === 'sea' ? { sunk: true } : {}), own: new Uint8Array(G), land: new Float32Array(FACTOR_N * FACTOR_N), sea: new Float32Array(FACTOR_N * FACTOR_N) };
    factorsOf(lower, earth, laid(piece, R), piece.land, piece.sea);
    if (lift) piece.land.fill(lift);
    if (seaAll) piece.sea.fill(seaAll);
    const mask = Float32Array.from(mine, (v, k) => (must[k] === NONE ? nearestOf(mine, must, n, k) : v)), soft = bell(mask, n, 1.2);
    // (D4069: a piece of the open sea fades into a line's belt beside it too: else the belt's ground ends at its straight edge.)
    fadeAtSea(soft, mask, old, heights, note.kind === 'sea' && beltOnly ? must.map((v, k) => (beltOnly![k] ? FREE : v)) : must, n, reach);
    for (const q of sinkAtShores(soft, mask, mine, old, heights, must, n, reach)) shores.push(dirOfCell[3 * q], dirOfCell[3 * q + 1], dirOfCell[3 * q + 2], laidPieces.length);
    let sumL = 0, sumN = 0;
    for (let k = 0; k < G; k++) { piece.own[k] = must[k] === NONE ? 0 : Math.round(255 * soft[k]); if (mine[k]) { sumN++; if (heights[k] > 0) sumL++; } }
    // (At its rim, where others lie: nothing of it, so that no edge is left.)
    for (let k = 0; k < G; k++) if (must[k] === OLD && soft[k] < 0.01) piece.own[k] = 0;
    recipe.pieces.push(piece); laidPieces.push(laid(piece, R)); used.push({ from: c.from, at, laid: laidPieces[laidPieces.length - 1], run, far: note.far ?? 850 });
    if (!note.kind) for (let i = 0; i < lib.places.length; i++) { const f = lib.places[i]; if (Math.abs(f[1] - c.from[1]) < 9 && kmBetween(f, c.from, EARTH_KM) < 850) uses[i]++; }
    chosen.push({ at, from: c.from, turn: c.turn, mirror: c.mirror, match: c.match, meet: c.meet, cut: note.cut, tries: note.tries, land: [sumL / Math.max(1, sumN), note.land], ...(note.range ? { range: note.range } : {}), ...(note.kind ? { kind: note.kind } : {}) });
    return piece;
  };

  // (Where a planet has lines, its high land is its ranges' business: the land beside them is sought and laid lower, see `ROOF_M`.)
  // (D4053: but by the lines of a great system the broad high land behind the range is the cause's own, as Tibet is the Himalaya's: there the land is sought as high as the planet has it, up to the Earth's highest.)
  const behind = new Float32Array(planet.high.length);
  { const ws = ballCells(SHAPE_WIDE).dirs, far = Math.cos(GREAT_BEHIND_KM / R); for (const l of lines) if (l.greatness > 0) for (let k = 0; k < behind.length; k++) { if (behind[k] >= l.greatness || !(planet.high[k] > ROOF_M)) continue; for (let i = 0; i < l.line.n; i += 2) if (l.line.xyz[3 * i] * ws[3 * k] + l.line.xyz[3 * i + 1] * ws[3 * k + 1] + l.line.xyz[3 * i + 2] * ws[3 * k + 2] > far) { behind[k] = l.greatness; break; } } }
  const lower: Shape = lines.length ? { ...planet, high: planet.high.map((v, k) => { if (!(v > ROOF_M)) return v; const roofed = ROOF_M + ROOF_MORE * (v - ROOF_M); return roofed + behind[k] * (Math.min(v, TOP_MOST) - roofed); }) } : planet;
  // Ranges first: along each of the planet's lines that a range belongs on, the one with the greatest cause first, real ranges of a like cause.
  for (let li = 0, run = 0; li < lines.length; li++) {
    const line = lines[li], spots = spotsOf[li], L = lineKm(line.line), half = L / spots.length / 2, lot = mulberry(opts.seed * 7919 + 4001 + 613 * li), spot: V3 = [0, 0, 0], arc = line.kind === RANGE.arc;
    // What each place asks for: the size of its cause, how high its land is to stand and how broad (see `topFor`, `LESSER_MOST`).
    const wants = spots.map((s) => {
      let strength = meanAlong(line.strength, line.line, s - half, s + half), own = meanAlong(line.across.top, line.line, s - half, s + half), wide = meanAlong(line.across.wide, line.line, s - half, s + half);
      // (D4061: as far as the line's system is great, the more is asked, on a sliding scale.)
      const g = line.greatness;
      if (g < 1) { strength = Math.min(strength, LESSER_MOST.strength + g * (1 - LESSER_MOST.strength)); own = Math.min(own, LESSER_MOST.top + g * (TOP_MOST - LESSER_MOST.top)); wide = Math.min(wide, LESSER_MOST.wide * (1 + g)); }
      return { strength, top: arc ? Math.max(ARC_LEAST, crestAt(planet, middleOf(line, s, R))) : Math.min(TOP_MOST, Math.max(own, topFor(strength))), wide };
    });
    // (The planet's land about a place's piece, by how far from the line its middle lies.)
    const about = new Map<number, { at: [number, number]; P: Float32Array }>(), aboutAt = (j: number, off: number) => { let a = about.get(1000 * j + off); if (!a) { const at = middleOf(line, spots[j], R, off), P = new Float32Array(SPOTS * KINDS); describe(planet, at[0], at[1], P); about.set(1000 * j + off, (a = { at, P })); } return a; };
    const refused: Array<[number, number]> = [];
    let lineRange = -1;
    /** What a real range shows at a place along it: the size of its cause, its land's height, its high ground's breadth. */
    const realAt = (r: Range, km: number, from: [number, number]) => { const i = Math.max(0, Math.min(r.line.n - 1, Math.round(km / r.line.stepKm))); return { strength: r.strength[i], top: arc ? crestAt(earth, from) : meanAlong(r.across.top, r.line, km, km, 250), wide: meanAlong(r.across.wide, r.line, km, km, 250) }; };
    for (let k = 0; k < spots.length;) {
      await opts.rest?.();
      opts.onProgress?.(told++, total);
      // (Not where another line's range lies already, nor outside what is to be built.)
      lineAt(line.line, spots[k], spot);
      const stripAt = (j: number, across?: readonly [number, number]) => { own1!.fill(0); markCore(own1!, SHAPE_N, line, spots[j] - half, spots[j] + half, R, STRIP_KM, across); };
      stripAt(k);
      nowRun = run + 1;
      const first = middleOf(line, spots[k], R);
      if (core![ballCell(SHAPE_N, spot)] || strip![ballCell(SHAPE_N, spot)] || (opts.only && !opts.only(...first)) || lookAt(first, false, true).fresh0 < 0.1 * G) { opts.tell?.(`line ${li} (kind ${line.kind}), place ${k}: taken already`); k++; continue; }
      // (A range's own ground: no broader than its places ask for.)
      const askedWide = (count: number) => { let w = 0; for (let j = 0; j < count; j++) w += wants[Math.min(spots.length - 1, k + j)].wide; return Math.max(ASKED_LEAST, w / count); };
      const runs = runsFor(line, spots, k, lib.ranges, false, arc ? undefined : askedWide), turns = new Map<number, number>(), overOf = new Map<Run, number>();
      /** How unlike the causes are, and how the real stretch bends otherwise than the line: known without a look at the land. */
      const byCause = (r: Run): number => {
        const real = lib.ranges[r.range];
        let s = 0, over = 0;
        for (let j = 0; j < r.count; j++) {
          const km = r.start + r.travel * (spots[k + j] - spots[k]), w = wants[k + j], i = Math.max(0, Math.min(real.line.n - 1, Math.round(km / real.line.stepKm)));
          if (arc) continue;
          const top = meanAlong(real.across.top, real.line, km, km, 250), wide = meanAlong(real.across.wide, real.line, km, km, 250);
          // (Too great a cause, or land that would stand too high: each by its own measure, together.)
          over += (Math.max(0, real.strength[i] - w.strength) + (Math.max(0, liftFor(w.top, top) * top - w.top) / HIGH_OVER_M) * OVER_MOST) / r.count;
          s += (CAUSE + (real.strength[i] > w.strength ? CAUSE_OVER : 0)) * (w.strength - real.strength[i]) ** 2 + (RANGE_HIGH * (Math.sqrt(liftFor(w.top, top) * top) - Math.sqrt(w.top)) ** 2) / 81 + BROAD * ((w.wide - wide) / 700) ** 2 + LIFTED * Math.max(0, liftFor(w.top, top) - 1);
        }
        let here = turns.get(r.count);
        if (here === undefined) turns.set(r.count, (here = turnAlong(line.line, spots[k], spots[k + r.count - 1], 300)));
        const end = r.start + r.travel * (spots[k + r.count - 1] - spots[k]), there = turnAlong(real.line, r.start, end, 300) * r.travel * (r.mirror ? -1 : 1);
        overOf.set(r, over);
        // (The real range this line has begun with is the line's own: its other stretches first.)
        return s / r.count + BEND * Math.max(0, Math.abs(here - there) - BEND_FREE) ** 2 - RANGE_MORE * Math.min(1, r.count - 1) - RANGE_LONGER * Math.max(0, r.count - 2) - (r.range === lineRange ? RANGE_SAME : 0);
      };
      /** How unlike the land and sea about the pieces are (and, of an island arc, how high its islands stand). */
      const byShore = (r: Run): number => {
        let s = 0;
        for (let j = 0; j < r.count; j++) { const c = pieceOf(r, lib.ranges[r.range], line, spots[k + j], spots[k], R); describeTurned(earth, c.from, c.turn, c.mirror, Q); s += outline * unlikeShore(aboutAt(k + j, r.offP).P, Q) + (arc || line.kind === RANGE.coast ? COLD * Math.abs(coldOf(c.at[1]) - coldOf(c.from[1])) : 0); if (arc) { const crest = crestAt(earth, c.from), w = wants[k + j]; s += (RANGE_HIGH * (Math.sqrt(liftFor(w.top, crest) * crest) - Math.sqrt(w.top)) ** 2) / 81; } }
        return s / r.count;
      };
      /** (D4061) How much of the border of a run's own ground would be a cut through open high ground (see `OPEN`). */
      const openOf = (r: Run): number => {
        if (arc) return 0;
        const real = lib.ranges[r.range];
        let open = 0, all = 0;
        for (let j = 0; j < r.count; j++) {
          const s = spots[k + j], c = pieceOf(r, real, line, s, spots[k], R), l = laid(c, R), km = r.start + r.travel * (s - spots[k]), level = Math.max(700, meanAlong(real.across.top, real.line, km, km, 250) / 2);
          const look = (along: number, off: number) => {
            borderAt(line, along, off, R, bp);
            toPlane(l.at, R, bp[0], bp[1], bp[2], px);
            earthOf(l, px[0], px[1], e3);
            ballRead(SHAPE_N, [earth.tall], e3, tall1);
            const there = tall1[0];
            ballRead(SHAPE_N, [planet.tall], bp, tall1);
            all++;
            if (tall1[0] < level) open += Math.max(0, Math.min(1, (there - level) / (0.5 * level)));
          };
          for (let q = 0; q < 5; q++) { const a = s - half + ((q + 0.5) * 2 * half) / 5; look(a, r.core[1] + 20); look(a, r.core[0] - 20); }
          for (let q = 0; q < 5; q++) { const off = r.core[0] + ((q + 0.5) * (r.core[1] - r.core[0])) / 5; if (j === 0) look(s - half - 40, off); if (j === r.count - 1) look(s + half + 40, off); }
        }
        return all ? open / all : 0;
      };
      /** (What counts against a run for the real ground of it that the planet shows already.) */
      const seenBefore = (r: Run): number => { let s = 0; for (let j = 0; j < r.count; j++) s += usedAt(pieceOf(r, lib.ranges[r.range], line, spots[k + j], spots[k], R).from); return s / r.count; };
      // (By their causes first: only the better of them are looked at for their land and sea, which takes long.)
      const causeOf = new Map<Run, number>(), openCost = new Map<Run, number>(), openShare = new Map<Run, number>(), fits = (r: Run) => r.cost - (causeOf.get(r) ?? 0) - (openCost.get(r) ?? 0);
      for (const r of runs) { const c = byCause(r); causeOf.set(r, c); r.cost += c; }
      runs.sort((a, b) => a.cost - b.cost);
      runs.length = Math.min(runs.length, 900);
      for (const r of runs) { const share = openOf(r), o = OPEN * share + (share > OPEN_MOST ? OPEN_OVER : 0); openShare.set(r, share); openCost.set(r, o); r.cost += byShore(r) + seenBefore(r) + o; }
      runs.sort((a, b) => a.cost - b.cost);
      // The best of them moved nearer to their line or farther from it, each to where its shore fits the planet's best.
      // (Of those that may be laid at all by what is known beforehand: no real place twice near itself, no stretch of a real range twice, none left out. No more than six of one real range, so that others are tried where it cannot be laid.)
      const few: Run[] = [], per = new Map<number, number>();
      const twice = (c: { at: [number, number]; from: [number, number] }) => used.some((u) => u.run !== run && Math.abs(u.from[1] - c.from[1]) < 9 && ((kmBetween(u.from, c.from, EARTH_KM) < u.far && kmBetween(u.at, c.at, R) < AGAIN_KM) || (u.run >= 0 && kmBetween(u.from, c.from, EARTH_KM) < RANGE_AGAIN_KM)));
      const may = (r: Run): number => {
        let j = 0;
        for (; j < r.count; j++) { const c = pieceOf(r, lib.ranges[r.range], line, spots[k + j], spots[k], R); if (opts.without?.(c.from[0], c.from[1]) || closeTo(refused, c.from, 300) || twice(c)) break; }
        return j;
      };
      for (const r of runs) {
        if (few.length >= 3 * RANGE_TRIES) break;
        if (fits(r) > RANGE_MOST + 0.5 || (overOf.get(r) ?? 0) > OVER_MOST || (per.get(r.range) ?? 0) >= 6 || few.some((f) => f.range === r.range && f.travel === r.travel && f.mirror === r.mirror && Math.abs(f.start - r.start) < 250)) continue;
        // (Whole rows only: a row that may be laid in part is there as a shorter one too, at its own worth.)
        if (may(r) < r.count) continue;
        few.push(r); per.set(r.range, (per.get(r.range) ?? 0) + 1);
      }
      for (const r of few) for (const shift of [-150, -75, 75, 150]) { const moved = { ...r, shift, cost: 0 }; moved.cost = r.cost - byShore(r) + byShore(moved); if (moved.cost < r.cost) { r.shift = shift; r.cost = moved.cost; } }
      // (A run moved is the same run: what was worked out for it holds.)
      few.sort((a, b) => a.cost - b.cost);
      let laidHere = 0, tries = 0, name = '', how = '';
      for (const r of few) {
        if (tries >= RANGE_TRIES) break;
        if (fits(r) > RANGE_MOST) continue;
        // The run's pieces, as many of them as may be laid at all: no real place twice near itself, none known at a glance.
        const realRange = lib.ranges[r.range], row: Array<{ c: ReturnType<typeof pieceOf>; beside: typeof used }> = [];
        for (let j = 0; j < r.count; j++) {
          const c = pieceOf(r, realRange, line, spots[k + j], spots[k], R), beside = used.filter((u) => u.run !== run && kmBetween(u.at, c.at, R) < AGAIN_KM);
          if (opts.without?.(c.from[0], c.from[1]) || closeTo(refused, c.from, 300) || twice(c)) break;
          row.push({ c, beside });
        }
        // (D4061: the row's pieces all lifted by one factor.)
        let rowLift = 0;
        for (let j = 0; j < row.length; j++) rowLift += liftFor(wants[k + j].top, realAt(realRange, r.start + r.travel * (spots[k + j] - spots[k]), row[j].c.from).top) / row.length;
        for (let j = 0; j < row.length; j++) {
          const { c, beside } = row[j];
          stripAt(k + j, r.core);
          if (lookAt(c.at, false).fresh0 < 0.1 * G) { opts.tell?.(`      no room for piece ${j} of ${realRange.name}`); break; }
          // (Land that stands as high as the Earth's highest is not lifted.)
          const there = realAt(realRange, r.start + r.travel * (spots[k + j] - spots[k]), c.from), bends = bendsOf(n, lot), lift = arc ? liftFor(wants[k + j].top, there.top) : Math.min(rowLift, Math.max(1, TOP_MOST / Math.max(1, there.top)));
          let { l, mine, sum } = cutOf(c.at, c, bends, lift);
          tries++;
          // (D4061) An outline is only known where it would be seen: what of one lies on the range's strip is left out of it (the next piece lies there), if the range keeps its own ground so.
          if (!opts.famous) {
            const shown = knownOf(l, mine, n, h);
            // (A single landmark stays out as before: a hole in a range where one stood would be seen.)
            if (!shown.ice && shown.discs.length && shown.discs.every((d) => d.length === 4)) {
              let had = 0, lost = 0;
              for (let jj = 0, q = 0; jj < n; jj++) for (let ii = 0; ii < n; ii++, q++) {
                if (must[q] !== NEW && must[q] !== FREE) continue;
                earthOf(l, (ii - h) * OWN_KM, (h - jj) * OWN_KM, e3);
                let inside = false;
                for (const d of shown.discs) if (e3[0] * d[0] + e3[1] * d[1] + e3[2] * d[2] > d[3]) { inside = true; break; }
                if (mine[q]) { had++; if (inside) lost++; }
                if (inside) left[q] = 1; else left[q] = 0;
              }
              if (lost <= 0.3 * had) {
                for (let q = 0; q < G; q++) if ((must[q] === NEW || must[q] === FREE) && left[q]) must[q] = OLD;
                costOf(old, fresh, must, n, bends, cost);
                const again = halfCut(n, must, cost);
                mine = again.mine; sum = again.total;
                opts.tell?.(`      ${realRange.name} from ${c.from.map((v) => v.toFixed(1)).join(', ')}: ${Math.round((100 * lost) / Math.max(1, had))} % of it left out, a known place's`);
              }
            }
          }
          if ((!opts.famous && known(l, mine, n, h)) || shownNear(l, mine, n, h, beside.map((u) => u.laid))) { refused.push(c.from); opts.tell?.(`      refused: ${realRange.name} from ${c.from.map((v) => v.toFixed(1)).join(', ')}: ${!opts.famous && known(l, mine, n, h) ? 'a known place' : 'shown near already'}`); break; }
          describeTurned(earth, c.from, c.turn, c.mirror, Q);
          settle(c.at, { ...c, match: unlikeShore(aboutAt(k + j, r.offP).P, Q), meet: 0, cost: r.cost }, fresh.slice(), bends, lift, run, { cut: sum / n, tries, land: 0, range: realRange.name });
          markCore(core!, SHAPE_N, line, spots[k + j] - half, spots[k + j] + half, R, 0, r.core);
          markCore(coreOf!, SHAPE_N, line, spots[k + j] - half, spots[k + j] + half, R, 0, r.core, run + 1);
          for (let q = 0; q < own1!.length; q++) if (own1![q]) strip![q] = 1;
          ranged = laidPieces.length;
          laidHere++; name = realRange.name; lineRange = r.range;
          how += `${j ? ';' : ''} ${there.strength.toFixed(2)}, ${there.top.toFixed(0)} m × ${lift.toFixed(2)}, ${there.wide.toFixed(0)} km`;
        }
        if (laidHere) { how = ` at ${r.cost.toFixed(2)} (its cause, land, breadth:${how}; own ground ${r.core[0].toFixed(0)} to ${r.core[1].toFixed(0)} km; ${Math.round(100 * (openShare.get(r) ?? 0))} % of its border open; others: ${few.filter((f) => f !== r).slice(0, 4).map((f) => `${lib.ranges[f.range].name} ×${f.count} ${f.cost.toFixed(2)} (${Math.round(100 * (openShare.get(f) ?? 0))} %)`).join(', ')})`; break; }
      }
      const w = wants[k];
      opts.tell?.(`line ${li} (kind ${line.kind}, ${Math.round(L)} km${line.greatness > 0 ? `, great ${line.greatness.toFixed(2)}` : ''}), place ${k}, asks ${w.strength.toFixed(2)}, ${w.top.toFixed(0)} m, ${w.wide.toFixed(0)} km: ${laidHere ? `${laidHere} of ${name}${how}` : `none (the best ${few[0] ? `${lib.ranges[few[0].range].name} at ${few[0].cost.toFixed(2)}` : runs[0] ? `${lib.ranges[runs[0].range].name} at ${runs[0].cost.toFixed(2)}, not to be laid` : 'none'}, ${tries} tried)`}`);
      run++;
      k += Math.max(1, laidHere);
    }
  }
  ranged = laidPieces.length;

  // (D4068) Then the high lands: what of each of the planet's own high lands no range along a line has taken gets the real
  // high ground that lies most like it, whole (highlands.ts): like the planet's own land where nothing is laid, and like
  // the ranges where they are, so that it goes on from them. A real front stands where the planet's high land ends; its
  // ground stays its own under everything laid after.
  if (highs.length) {
    // (The heights to be met: the planet's own, and where a range lies, the range's.)
    // (A range's low back: where a range's own real ground lies low on the planet's high land, that ground is free for a high land.)
    const proots = rootsOf(planet), back = new Uint8Array(SHAPE_N * SHAPE_N), lowRoot = Math.sqrt(FOOT_M), highRoot = Math.sqrt(HIGH_M), three = new Float32Array(3);
    if (laidPieces.length) {
      const w1 = new Int32Array(SHAPE_N * SHAPE_N), z1 = new Float32Array(SHAPE_N * SHAPE_N), d1: V3 = [0, 0, 0], xy1 = new Float64Array(2), e1 = new Float64Array(3), t1 = new Float32Array(2);
      for (let f = 0; f < 6; f++) {
        const face = faceCellsOf(f, SHAPE_N, R);
        layHeights(finder(recipe), face, raster, z1, { own, which: w1 });
        for (let j = 0, k = 0; j < SHAPE_N; j++) for (let i = 0; i < SHAPE_N; i++, k++) {
          if (w1[k] < 0) continue;
          const lp = laidPieces[w1[k]];
          face.dir(i, j, d1); toPlane(lp.at, R, d1[0], d1[1], d1[2], xy1); earthOf(lp, xy1[0], xy1[1], e1);
          ballRead(SHAPE_N, [earth.tall, earth.share], e1, t1);
          const cell = ballCell(SHAPE_N, d1), laidRoot = t1[1] > 0.5 ? Math.sqrt(Math.max(0, t1[0] * planeRead(lp.piece.land, FACTOR_N, FACTOR_KM, xy1[0], xy1[1]))) : 0;
          if (!opts.noBacks && laidRoot < lowRoot && proots[cell] >= highRoot) back[cell] = 1; else proots[cell] = laidRoot;
        }
      }
    }
    const BK = HIGH_CELL_KM, two2 = new Float32Array(2), bxy = new Float64Array(2), hd: V3 = [0, 0, 0], he = new Float64Array(3), hp = new Float64Array(3);
    for (let q = 0; q < highs.length; q++) {
      await opts.rest?.();
      opts.onProgress?.(told++, total);
      const hl = highs[q], at = hl.at, f0 = frameAt(...at), lot = mulberry(opts.seed * 7919 + 409 * q + 11), said = `high land ${q} (${Math.round(hl.km2 / 1000)} thousand km², ${Math.round(2 * hl.long)} by ${Math.round(2 * hl.wide)} km, ${Math.round(HIGH_M + hl.high)} m) at ${at.map((v) => v.toFixed(1)).join(', ')}`;
      // The plane it is worked out on: where the planet's land is high, what is free, and how far each cell lies from the high land.
      const M = Math.ceil((hl.reach + HIGH_AROUND_KM + 100) / BK), nb = 2 * M + 1, GB = nb * nb, pHigh = new Uint8Array(GB), free = new Uint8Array(GB), dist = new Uint8Array(GB).fill(255), eh = new Float32Array(GB), er = new Float32Array(GB), body = new Uint8Array(GB), room = new Uint8Array(GB), queueB = new Int32Array(GB);
      let tail = 0, lump = 0, left = 0, nearest = -1, least = Infinity;
      for (let j = 0, k = 0; j < nb; j++) for (let i = 0; i < nb; i++, k++) {
        const x = (i - M) * BK, y = (M - j) * BK;
        if (Math.hypot(x, y) > M * BK) continue;
        fromPlane(f0, R, x, y, hd);
        ballRead(SHAPE_N, [planet.tall, planet.share], hd, two2);
        free[k] = own(hd) > 0 && !kept[ballCell(KEPT_N, hd)] && !(core && core[ballCell(SHAPE_N, hd)] && !back[ballCell(SHAPE_N, hd)]) && wanted(hd) ? 1 : 0;
        if (two2[1] > 0.5 && two2[0] >= HIGH_M) { pHigh[k] = 1; const r = Math.hypot(x, y); if (r < least) { least = r; nearest = k; } }
      }
      const near4 = (k: number) => { const x = k % nb; return [x > 0 ? k - 1 : -1, x < nb - 1 ? k + 1 : -1, k >= nb ? k - nb : -1, k < GB - nb ? k + nb : -1]; };
      // (The high land itself: the planet's high ground joined to its middle. What of it is still free.)
      if (nearest >= 0) { dist[nearest] = 0; queueB[tail++] = nearest; }
      for (let head = 0; head < tail;) { const k = queueB[head++]; lump++; if (free[k]) left++; for (const m of near4(k)) if (m >= 0 && pHigh[m] && dist[m] === 255) { dist[m] = 0; queueB[tail++] = m; } }
      if (left * BK * BK < Math.max(0.5 * HIGH_KM2, 0.25 * lump * BK * BK)) { opts.tell?.(`${said}: its ranges' already (${Math.round((100 * left) / Math.max(1, lump))} % of it free)`); continue; }
      for (let head = 0, most = Math.round(HIGH_ON_KM / BK); head < tail;) { const k = queueB[head++]; if (dist[k] >= most) continue; for (const m of near4(k)) if (m >= 0 && dist[m] === 255) { dist[m] = dist[k] + 1; queueB[tail++] = m; } }
      const beside = used.filter((u) => kmBetween(u.at, at, R) < AGAIN_KM), coldHere = coldOf(at[1]);
      /** The piece at another middle (a place on the plane of `f`: km east and north) that shows the same real land as `l` does, by the one motion of the ball. */
      const pieceBy = (l: Laid, f: Frame, cx: number, cy: number): { at: [number, number]; from: [number, number]; turn: number; mirror: boolean } => {
        fromPlane(f, R, cx, cy, hp);
        const pat = lonLatOf(hp) as [number, number], fi = frameAt(...pat);
        earthOf(l, cx, cy, he);
        const from = lonLatOf(he) as [number, number];
        // (Its turn: the way the planet's east at its middle lies on the Earth.)
        fromPlane(fi, R, 10, 0, hp); toPlane(f, R, hp[0], hp[1], hp[2], bxy); earthOf(l, bxy[0], bxy[1], he); toPlane(frameAt(...from), EARTH_KM, he[0], he[1], he[2], bxy);
        const phi = Math.atan2(bxy[1], bxy[0]);
        return { at: pat, from, turn: l.piece.mirror ? phi - Math.PI : -phi, mirror: l.piece.mirror };
      };
      // (The ranges that lie on it: how much of it each has.)
      const onIt = new Map<number, number>();
      if (coreOf) for (let k = 0; k < GB; k++) if (dist[k] === 0) { fromPlane(f0, R, ((k % nb) - M) * BK, (M - Math.floor(k / nb)) * BK, hd); const r = coreOf[ballCell(SHAPE_N, hd)]; if (r) onIt.set(r - 1, (onIt.get(r - 1) ?? 0) + 1); }
      const searched = likeHighLands(proots, lib.highs.roots, lib.highs.places, at, hl.reach, R, lot, 3 * HIGH_TRIES, (from) => !!opts.without?.(from[0], from[1]) || beside.some((u) => Math.abs(u.from[1] - from[1]) < 12 && kmBetween(u.from, from, EARTH_KM) < u.far + 150));
      const measured = (c: { from: [number, number]; turn: number; mirror: boolean; lift: number; unlike: number; same?: number }) => {
          // (How much of what is free of the high land the real high ground covers; how much of the ring round it is high too, where the planet's is not: an edge that would be a cut; and how rough the real ground is.)
          const l0 = laid({ at, from: c.from, turn: c.turn, mirror: c.mirror }, R);
          let cover = 0, all = 0, over = 0, ring = 0, rough = 0;
          for (let j = 0, k = 0; j < nb; j += 2, k = j * nb) for (let i = 0; i < nb; i += 2, k += 2) {
            const inside = dist[k] === 0 && free[k] === 1, about = !inside && dist[k] >= 3 && dist[k] !== 255 && free[k] === 1 && !pHigh[k];
            if (!inside && !about) continue;
            earthOf(l0, (i - M) * BK, (M - j) * BK, he);
            ballRead(SHAPE_N, [earth.tall, earth.share, earth.rough], he, three);
            const v = three[1] > 0.5 ? c.lift * three[0] : 0;
            if (inside) { all++; if (v >= HIGH_M) cover++; rough += three[2]; } else { ring++; if (v >= 0.75 * HIGH_M) over++; }
          }
          const open = over / Math.max(1, ring);
          return { ...c, open, rough: rough / Math.max(1, all), cover: cover / Math.max(1, all), cost: c.same !== undefined ? -1000 + (onIt.get(c.same) ?? 0) * -1e-3 : c.unlike / 81 + HIGH_OPEN * open - HIGH_ROUGH * (rough / Math.max(1, all) - 15) / 5 + usedAt(c.from) + 0.25 * COLD * Math.abs(coldHere - coldOf(c.from[1])) };
      };
      // (First the real land of a range that lies on it already, going on behind the range by the range's own motion: one real land, and no join. Then the real places most like it.)
      const going: Array<Parameters<typeof measured>[0]> = [];
      for (const [r, cells] of [...onIt].sort((a, b) => b[1] - a[1])) {
        if (cells < 0.05 * lump) continue;
        // (Of the run's pieces, the one nearest to the high land's middle.)
        const us = used.filter((u) => u.run === r).sort((a, b) => kmBetween(a.at, at, R) - kmBetween(b.at, at, R))[0];
        if (!us) continue;
        toPlane(us.laid.at, R, f0.c[0], f0.c[1], f0.c[2], bxy);
        const pc = pieceBy(us.laid, us.laid.at, bxy[0], bxy[1]);
        going.push({ from: pc.from, turn: pc.turn, mirror: pc.mirror, lift: us.laid.piece.land[0], unlike: 0, same: r });
      }
      // (A real place whose high ground goes on past the high land more than half the way round would be cut out of open high ground: not taken, unless it is the range's own land going on.)
      const found = [...going, ...searched].map(measured).filter((c) => c.same !== undefined || c.open <= HIGH_OPEN_MOST).sort((a, b) => a.cost - b.cost);
      /** What lies at one of its pieces, and what each cell of that piece must be: the high land's own ground the piece's, round it free. */
      const lookHigh = (pat: [number, number]): void => {
        const frame = frameAt(...pat), around = laidPieces.map((_, i) => i).filter((i) => { const c = laidPieces[i].at.c; return c[0] * frame.c[0] + c[1] * frame.c[1] + c[2] * frame.c[2] > Math.cos(Math.min(Math.PI, (2 * REACH_KM + 60) / R)); });
        const here: Finder = { laid: laidPieces, near: () => around, reachKm: 0 }, plane = planeCells(frame, R, n, OWN_KM), dir: V3 = [0, 0, 0];
        layHeights(here, plane, raster, old, { own });
        for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
          const r = Math.hypot(i - h, j - h) * OWN_KM;
          if (r > REACH_KM) { must[k] = NONE; continue; }
          plane.dir(i, j, dir);
          dirOfCell[3 * k] = dir[0]; dirOfCell[3 * k + 1] = dir[1]; dirOfCell[3 * k + 2] = dir[2];
          toPlane(f0, R, dir[0], dir[1], dir[2], bxy);
          const bi = Math.round(bxy[0] / BK) + M, bj = M - Math.round(bxy[1] / BK), b = bi >= 0 && bj >= 0 && bi < nb && bj < nb ? bj * nb + bi : -1;
          must[k] = r > REACH_KM - RIM_KM || kept[ballCell(KEPT_N, dir)] || (core && core[ballCell(SHAPE_N, dir)] && !back[ballCell(SHAPE_N, dir)]) ? OLD : b >= 0 && body[b] ? NEW : b >= 0 && room[b] && wanted(dir) ? FREE : OLD;
        }
      };
      let tries = 0, done = false;
      const why: string[] = [];
      for (const c of found) {
        if (tries >= HIGH_TRIES) break;
        // The real land as it would lie, and of it what goes with the planet's high land: the real high ground joined to it, with its fronts and foothills.
        const l0 = laid({ at, from: c.from, turn: c.turn, mirror: c.mirror }, R);
        body.fill(0); room.fill(0);
        let bt = 0, highCells = 0;
        for (let j = 0, k = 0; j < nb; j++) for (let i = 0; i < nb; i++, k++) {
          eh[k] = 0;
          if (Math.hypot(i - M, j - M) > M) continue;
          earthOf(l0, (i - M) * BK, (M - j) * BK, he);
          ballRead(SHAPE_N, [earth.tall, earth.share], he, two2);
          eh[k] = two2[1] > 0.5 ? c.lift * two2[0] : 0;
          if (dist[k] === 0 && free[k] && eh[k] >= HIGH_M) { body[k] = 1; queueB[bt++] = k; }
        }
        for (let head = 0; head < bt;) { const k = queueB[head++]; if (eh[k] >= HIGH_M) highCells++; for (const m of near4(k)) if (m >= 0 && !body[m] && free[m] && dist[m] !== 255 && eh[m] >= FOOT_M) { body[m] = 1; queueB[bt++] = m; } }
        if (highCells < 0.5 * left) { why.push(`${c.from.map((v) => v.toFixed(0)).join(', ')}: covers ${Math.round((100 * highCells) / left)} %`); continue; }
        // (Where the real high land goes on beyond that, the edge is a cut: counted, and left free for a real front.)
        let edge = 0, cutEdge = 0;
        const openAt: number[] = [];
        for (let q2 = 0; q2 < bt; q2++) { const k = queueB[q2]; for (const m of near4(k)) if (m >= 0 && !body[m]) { edge++; if (free[m] && eh[m] >= 0.75 * HIGH_M) { cutEdge++; openAt.push(k); } break; } }
        // (Two cells more round it: the foot. And the room round that for the cut to its neighbours.)
        let ring = queueB.slice(0, bt), all = bt;
        for (let step = 0; step < 2 + Math.round(HIGH_ROOM_KM / BK); step++) {
          const next: number[] = [];
          for (const k of ring) for (const m of near4(k)) if (m >= 0 && !body[m] && !room[m] && Math.hypot((m % nb) - M, Math.floor(m / nb) - M) <= M) { if (step < 2 && free[m]) { body[m] = 1; all++; } else room[m] = 1; next.push(m); }
          ring = Int32Array.from(next);
        }
        // Its pieces: one where it fits within a piece's reach, else as few as cover it, all by the one motion of the ball.
        const cells: number[] = [];
        let farthest = 0;
        for (let k = 0; k < GB; k++) if (body[k]) { cells.push(k); farthest = Math.max(farthest, Math.hypot((k % nb) - M, Math.floor(k / nb) - M) * BK); }
        const centres: Array<[number, number]> = [], fits = REACH_KM - RIM_KM - 2 * BK;
        if (farthest <= fits) centres.push([0, 0]);
        else {
          const covered = new Uint8Array(cells.length), spots: Array<[number, number]> = [], gap = 240, span = Math.ceil(farthest / gap);
          for (let b = -span; b <= span; b++) for (let a = -span; a <= span; a++) spots.push([a * gap, b * gap]);
          for (let left = cells.length; left > 0 && centres.length < 9;) {
            let best = -1, most = 0;
            for (let s = 0; s < spots.length; s++) { let v = 0; for (let t = 0; t < cells.length; t++) if (!covered[t] && Math.hypot(((cells[t] % nb) - M) * BK - spots[s][0], (M - Math.floor(cells[t] / nb)) * BK - spots[s][1]) <= fits) v++; if (v > most) { most = v; best = s; } }
            if (best < 0) break;
            for (let t = 0; t < cells.length; t++) if (!covered[t] && Math.hypot(((cells[t] % nb) - M) * BK - spots[best][0], (M - Math.floor(cells[t] / nb)) * BK - spots[best][1]) <= fits) { covered[t] = 1; left--; }
            centres.push(spots[best]);
          }
          if (covered.some((v) => !v)) { why.push(`${c.from.map((v) => v.toFixed(0)).join(', ')}: too large`); continue; }
        }
        const row = centres.map(([cx, cy]) => pieceBy(l0, f0, cx, cy));
        tries++;
        // (None of its pieces may show a place known at a glance, or ground shown near already.)
        let may = true;
        for (const pc of row) { lookHigh(pc.at); const { l, mine } = cutOf(pc.at, pc, bendsOf(n, lot), c.lift); if ((!opts.famous && known(l, mine, n, h)) || shownNear(l, mine, n, h, beside.filter((u) => c.same === undefined || u.run !== c.same).map((u) => u.laid))) { may = false; break; } }
        if (!may) { why.push(`${c.from.map((v) => v.toFixed(0)).join(', ')}: a known place, or shown near already`); continue; }
        for (const pc of row) { lookHigh(pc.at); const bends = bendsOf(n, lot), { sum } = cutOf(pc.at, pc, bends, c.lift); settle(pc.at, { ...pc, match: c.unlike / 81, meet: 0, cost: c.cost }, fresh.slice(), bends, c.lift, -3, { cut: sum / n, tries, land: 1, kind: 'highland' }); }
        // Its ground stays its own (but for what lies by an edge that is a cut).
        const openNear = new Uint8Array(GB).fill(255);
        { let t2 = 0; for (const k of openAt) if (openNear[k] === 255) { openNear[k] = 0; queueB[t2++] = k; } for (let head = 0, most = Math.round(HIGH_OPEN_KM / BK); head < t2;) { const k = queueB[head++]; if (openNear[k] >= most) continue; for (const m of near4(k)) if (m >= 0 && openNear[m] === 255) { openNear[m] = openNear[k] + 1; queueB[t2++] = m; } } }
        for (const k of cells) if (openNear[k] === 255) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { fromPlane(f0, R, ((k % nb) - M) * BK + u * 4, (M - Math.floor(k / nb)) * BK + v * 4, hd); kept[ballCell(KEPT_N, hd)] = 1; }
        opts.tell?.(`${said}: ${row.length} piece${row.length > 1 ? 's' : ''} of the real land at ${c.from.map((v) => v.toFixed(1)).join(', ')}${c.mirror ? ', mirrored' : ''}${c.same !== undefined ? ', going on from its range' : ''}, lifted ${c.lift.toFixed(2)}, at ${c.cost.toFixed(2)} (unlike ${c.unlike.toFixed(0)}, covers ${Math.round(100 * c.cover)} %, ring high ${Math.round(100 * c.open)} %, rough ${c.rough.toFixed(1)}); ${Math.round((all * BK * BK) / 1000)} thousand km², ${Math.round((100 * cutEdge) / Math.max(1, edge))} % of its edge a cut; others: ${found.filter((f) => f !== c).slice(0, 3).map((f) => `${f.from.map((v) => v.toFixed(0)).join(', ')} ${f.cost.toFixed(2)}`).join('; ')}`);
        done = true;
        break;
      }
      if (!done) opts.tell?.(`${said}: none (${found.length} real places, ${tries} tried: ${why.join('; ')})`);
    }
  }
  // (D4060) Then the islands: each of the planet's middling islands a whole real island of about its size, turned to lie as it does.
  const pl = new Uint8Array(G), isl = new Uint8Array(G), comp = new Uint8Array(G), dI = new Uint8Array(G), dO = new Uint8Array(G), dC = new Uint8Array(G), dX = new Uint8Array(G), queueG = new Int32Array(G), which = new Int32Array(G);
  /** How far (cells, by their sides, `most` at the most) every cell is from those for which `is` holds. */
  const spread = (is: (k: number) => boolean, out: Uint8Array, most: number): void => {
    out.fill(255);
    let head = 0, tail = 0;
    for (let k = 0; k < G; k++) if (is(k)) { out[k] = 0; queueG[tail++] = k; }
    while (head < tail) {
      const k = queueG[head++], d = out[k] + 1, x = k % n;
      if (d > most) continue;
      if (x > 0 && out[k - 1] === 255) { out[k - 1] = d; queueG[tail++] = k - 1; }
      if (x < n - 1 && out[k + 1] === 255) { out[k + 1] = d; queueG[tail++] = k + 1; }
      if (k >= n && out[k - n] === 255) { out[k - n] = d; queueG[tail++] = k - n; }
      if (k < G - n && out[k + n] === 255) { out[k + n] = d; queueG[tail++] = k + n; }
    }
  };
  /** The land joined to the cells for which `seed` holds, marked in `out`: how many cells, and whether it stays on ground that is free. */
  const grow = (land: (k: number) => boolean, seed: (k: number) => boolean, out: Uint8Array): { cells: number; whole: boolean } => {
    out.fill(0);
    let head = 0, tail = 0, taken = 0;
    for (let k = 0; k < G; k++) if (must[k] !== NONE && land(k) && seed(k)) { out[k] = 1; queueG[tail++] = k; }
    while (head < tail) {
      const k = queueG[head++], x = k % n;
      if (must[k] !== FREE && must[k] !== NEW) taken++;
      for (const m of [x > 0 ? k - 1 : -1, x < n - 1 ? k + 1 : -1, k >= n ? k - n : -1, k < G - n ? k + n : -1]) if (m >= 0 && !out[m] && must[m] !== NONE && land(m)) { out[m] = 1; queueG[tail++] = m; }
    }
    // (Whole: no more than a tenth of it on ground that is another's, and none beyond the piece's reach.)
    let rim = false;
    for (let q = 0; q < tail && !rim; q++) { const k = queueG[q]; if (Math.hypot((k % n) - h, Math.floor(k / n) - h) * OWN_KM > reach - RIM_KM) rim = true; }
    return { cells: tail, whole: !rim && taken <= 0.1 * tail };
  };
  /** The pieces laid that may reach a place. */
  const aroundOf = (frame: Frame) => laidPieces.map((_, i) => i).filter((i) => { const c = laidPieces[i].at.c; return c[0] * frame.c[0] + c[1] * frame.c[1] + c[2] * frame.c[2] > Math.cos(Math.min(Math.PI, (2 * REACH_KM + 60) / R)); });
  for (let q = 0; q < isles.length; q++) {
    await opts.rest?.();
    opts.onProgress?.(told++, total);
    const isle = isles[q], at = isle.at, frame = frameAt(...at), lot = mulberry(opts.seed * 7919 + 977 * q + 5);
    if ((core && core[ballCell(SHAPE_N, frame.c)]) || isle.reach + ISLAND_ROOM_KM + RIM_KM > REACH_KM) continue;
    reach = Math.min(REACH_KM, OWN_KM * Math.ceil((1.4 * isle.reach + ISLAND_ROOM_KM + RIM_KM) / OWN_KM));
    // What lies there, the planet's own land, and of it the island: the land joined to its middle.
    const around = aroundOf(frame), here: Finder = { laid: laidPieces, near: () => around, reachKm: 0 }, plane = planeCells(frame, R, n, OWN_KM), dir: V3 = [0, 0, 0];
    layHeights(here, plane, raster, old, { own });
    let nearest = -1, least = Infinity;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const r = Math.hypot(i - h, j - h) * OWN_KM;
      pl[k] = 0;
      if (r > reach) { must[k] = NONE; continue; }
      plane.dir(i, j, dir);
      dirOfCell[3 * k] = dir[0]; dirOfCell[3 * k + 1] = dir[1]; dirOfCell[3 * k + 2] = dir[2];
      pl[k] = own(dir) > 0 ? 1 : 0;
      must[k] = r > reach - RIM_KM || (core && core[ballCell(SHAPE_N, dir)]) || kept[ballCell(KEPT_N, dir)] ? OLD : FREE;
      if (pl[k] && r < least) { least = r; nearest = k; }
    }
    if (nearest < 0 || least > isle.reach) continue;
    const mine0 = grow((k) => pl[k] === 1, (k) => k === nearest, isl);
    if (!mine0.whole) { opts.tell?.(`island ${q} (${Math.round(isle.km2)} km²) at ${at.map((v) => v.toFixed(1)).join(', ')}: not free`); continue; }
    spread((k) => isl[k] === 1, dI, ISLAND_SEA + 1); spread((k) => pl[k] === 1 && !isl[k], dO, ISLAND_SEA + 2);
    // The real islands of about its size, each the four ways its length can lie along the planet's island's, by how alike their shapes are.
    const beside = used.filter((u) => kmBetween(u.at, at, R) < AGAIN_KM), list: Array<Candidate & { isle: Island }> = [];
    for (const c of lib.islands) {
      const ratio = c.km2 / isle.km2;
      if (ratio < ISLAND_RATIO[0] || ratio > ISLAND_RATIO[1] || c.reach + ISLAND_ROOM_KM + RIM_KM > reach || opts.without?.(c.at[0], c.at[1])) continue;
      if (beside.some((u) => Math.abs(u.from[1] - c.at[1]) < 12 && kmBetween(u.from, c.at, EARTH_KM) < Math.min(u.far, 200 + c.reach))) continue;
      const base = Math.abs(Math.log(ratio)) + 0.5 * Math.abs(Math.log(c.long / c.wide / (isle.long / isle.wide))) + (RANGE_HIGH * (Math.sqrt(Math.max(0, c.high)) - Math.sqrt(Math.max(0, isle.high))) ** 2) / 81 + COLD * Math.abs(coldOf(at[1]) - coldOf(c.at[1]));
      for (const mirror of [false, true]) for (const more of [0, Math.PI]) {
        const turn = (mirror ? isle.angle + c.angle - Math.PI : isle.angle - c.angle) + more, l = laid({ at, from: c.at, turn, mirror }, R);
        let miss = 0, all = 0;
        for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) {
          const k = j * n + i;
          if (must[k] === NONE || dI[k] > ISLAND_SEA) continue;
          earthOf(l, (i - h) * OWN_KM, (h - j) * OWN_KM, e3);
          if (isl[k]) all++;
          if (cubeMapAt(lib.looks, e3[0], e3[1], e3[2]) > 0 !== (isl[k] === 1)) miss++;
        }
        const misfit = miss / Math.max(1, all);
        list.push({ from: c.at, turn, mirror, match: base, meet: misfit, cost: base + 0.8 * misfit + 0.03 * lot(), isle: c });
      }
    }
    list.sort((a, b) => a.cost - b.cost);
    let tries = 0, done = false;
    for (const c of list.slice(0, 4 * ISLAND_TRIES)) {
      if (tries >= ISLAND_TRIES) break;
      for (let k = 0; k < G; k++) if (must[k] === NEW) must[k] = FREE;
      const l = freshOf(at, c, 0), real = grow((k) => fresh[k] > 0, (k) => isl[k] === 1, comp);
      if (!real.cells || !real.whole) continue;
      // (Not where it would lie on the planet's other land; its own sea round it, and the planet's island's, as far as the next land's.)
      let out = 0;
      for (let k = 0; k < G; k++) if (comp[k] && dO[k] === 0) out++;
      if (out > 0.05 * real.cells) continue;
      spread((k) => comp[k] === 1, dC, ISLAND_SEA + 1); spread((k) => must[k] !== NONE && fresh[k] > 0 && !comp[k], dX, ISLAND_SEA + 2);
      for (let k = 0; k < G; k++) if (must[k] === FREE && dO[k] > 1 && ((dC[k] <= ISLAND_SEA && dC[k] < dX[k]) || (dI[k] <= ISLAND_SEA && dI[k] < dO[k]))) must[k] = NEW;
      tries++;
      const bends = bendsOf(n, lot);
      costOf(old, fresh, must, n, bends, cost);
      const { mine, total: sum } = halfCut(n, must, cost);
      if ((!opts.famous && known(l, mine, n, h)) || shownNear(l, mine, n, h, beside.map((u) => u.laid))) continue;
      const piece = settle(at, c, fresh.slice(), bends, 0, -2, { cut: sum / n, tries, land: 1, kind: 'island', far: 200 + c.isle.reach });
      for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) if (must[k] !== NONE && piece.own[k] > 127) for (const [u, v] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) { plane.dir(i + u, j + v, dir); kept[ballCell(KEPT_N, dir)] = 1; }
      opts.tell?.(`island ${q} (${Math.round(isle.km2)} km², ${Math.round(2 * isle.long)} by ${Math.round(2 * isle.wide)} km) at ${at.map((v) => v.toFixed(1)).join(', ')}: the island at ${c.from.map((v) => v.toFixed(1)).join(', ')} (${Math.round(c.isle.km2)} km²)${c.mirror ? ', mirrored' : ''}, shapes unlike by ${c.meet.toFixed(2)}`);
      done = true;
      break;
    }
    if (!done) opts.tell?.(`island ${q} (${Math.round(isle.km2)} km²) at ${at.map((v) => v.toFixed(1)).join(', ')}: none (${list.length} ways, ${tries} tried)`);
  }
  reach = REACH_KM;
  ranged = laidPieces.length;

  while (open.size) {
    await opts.rest?.();
    opts.onProgress?.(total - smalls.length - open.size, total);
    // Next: the place with most of its neighbours laid (so that each is chosen to fit what is there); of those, the one with most land.
    let place = -1, best = -Infinity;
    for (const i of open) {
      let near = 0;
      for (const j of done) { const d = dirs[i][0] * dirs[j][0] + dirs[i][1] * dirs[j][1] + dirs[i][2] * dirs[j][2]; if (d > Math.cos((1.3 * PLACES_KM) / R)) near++; }
      const v = near + (landOf[i] / (needs[i] + 1e-12)) * 0.9;
      if (v > best) { best = v; place = i; }
    }
    open.delete(place); done.push(place);
    const at = all[place];
    describe(lower, at[0], at[1], P);
    ringsOf(P, 0, PR, 0);
    // (How cold the place is, and how much of a coast: see `coldOf`.)
    const shareHere = (PR[0] + PR[KINDS] + PR[2 * KINDS]) / 12, coldHere = coldOf(at[1]), coldMore = COLD * (0.25 + 0.75 * Math.min(1, 5 * shareHere * (1 - shareHere)));
    // What lies there already, on the piece's own plane.
    const { fresh0, shared } = lookAt(at, true);
    if (!fresh0) continue;
    // No real place twice near itself.
    const beside = used.filter((u) => kmBetween(u.at, at, R) < AGAIN_KM), refused: Array<[number, number]> = [];
    const again = (from: [number, number]) => closeTo(refused, from, 400) || beside.some((u) => Math.abs(u.from[1] - from[1]) < 9 && kmBetween(u.from, from, EARTH_KM) < u.far);
    // (Where every one of them is refused, each showing ground shown near already or a place known at a glance, it is looked
    // for again without the refused, by a lot of its own, so that the rest of the planet stays as it is: no hole is left.)
    let pick: { c: Candidate; v: number; cut: number; heights: Float32Array; bends: Float32Array } | null = null, tries = 0;
    for (let round = 0; !pick && round < ROUNDS; round++) {
      const lot = round ? mulberry(opts.seed * 7919 + 131 * place + round) : rand, before = tries;
      // The real places most like it: every place, every turn, each also as in a mirror.
      const KEEP = 160, found: Array<{ i: number; t: number; m: boolean; v: number; pen: number }> = [];
      let worst = Infinity;
      for (let i = 0; i < lib.places.length; i++) {
        // (By its rings' means alone it can be no better than this.)
        let least = 0;
        for (let r = 0; r < RINGS.length; r++) {
          const o = r * KINDS, a = i * RINGS.length * KINDS + o, d0 = PR[o] - lib.rings[a];
          least += outline * d0 * d0 * RING_WEIGHT[r] * SPOKES;
        }
        const pen = AGAIN_MORE * Math.min(AGAIN_MOST, uses[i]) + coldMore * Math.abs(coldHere - lib.cold[i]);
        if (least + pen > worst) continue;
        const from = lib.places[i];
        if (opts.without?.(from[0], from[1])) continue;
        if (again(from)) continue;
        // (Its two best ways to lie.)
        let v1 = Infinity, t1 = 0, m1 = false, v2 = Infinity, t2 = 0, m2 = false;
        for (let m = 0; m < 2; m++) for (let t = 0; t < SPOKES; t++) {
          const v = unlike(P, lib.about, i * SPOTS * KINDS, t, m === 1, outline, Math.min(worst - pen, v2));
          if (v < v1) { v2 = v1; t2 = t1; m2 = m1; v1 = v; t1 = t; m1 = m === 1; } else if (v < v2) { v2 = v; t2 = t; m2 = m === 1; }
        }
        for (const c of [{ i, t: t1, m: m1, v: v1 + pen, pen }, { i, t: t2, m: m2, v: v2 + pen, pen }]) if (c.v < worst) {
          found.push(c);
          if (found.length >= 2 * KEEP) { found.sort((a, b) => a.v - b.v); found.length = KEEP; worst = found[KEEP - 1].v; }
        }
      }
      found.sort((a, b) => a.v - b.v); found.length = Math.min(found.length, KEEP);
      // How each meets what lies there (every second cell): the mean of how unlike the two look where both are.
      let spots = 0;
      for (let j = 0; j < n; j += LAB) for (let i = 0; i < n; i += LAB) {
        const k = j * n + i;
        if (must[k] !== FREE && must[k] !== OLD) continue;
        const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM, r = Math.hypot(x, y), s = r < 1e-9 ? 1 / EARTH_KM : Math.sin(r / EARTH_KM) / r;
        sx[spots] = x * s; sy[spots] = y * s; sz[spots] = Math.cos(r / EARTH_KM); so[spots++] = seen(old[k]);
      }
      // (Where nothing but the planet's own open sea lies there, the meeting counts for little: the share of land counts.)
      const meets = (c: { from: [number, number]; turn: number; mirror: boolean }, stop: number) => {
        if (!spots) return 0;
        const l = laid({ at, ...c }, R), bar = stop * spots * 100, { c: C, e: E, n: Nn } = l.from;
        let s = 0;
        for (let q = 0; q < spots; q++) {
          const X = l.a * sx[q] + l.b * sy[q], Y = l.c * sx[q] + l.d * sy[q], Z = sz[q];
          const d = cubeMapAt(lib.looks, Z * C[0] + X * E[0] + Y * Nn[0], Z * C[1] + X * E[1] + Y * Nn[1], Z * C[2] + X * E[2] + Y * Nn[2]) - so[q], dd = d * d;
          s += dd < 400 ? dd : 400;
          if ((q & 127) === 127 && s > bar) return s / (100 * spots);
        }
        return s / (100 * spots);
      };
      const part = Math.min(1, (2 * shared) / (fresh0 + shared)), MEET = 1.1 * part;
      const list: Candidate[] = found.map((f) => { const c = { from: lib.places[f.i], turn: (2 * Math.PI * f.t) / SPOKES, mirror: f.m }, meet = meets(c, Infinity); return { ...c, match: f.v - f.pen, again: f.pen, meet, cost: f.v + MEET * meet + 0.03 * lot() }; }).sort((a, b) => a.cost - b.cost);
      // The best few moved and turned a little, each to where it fits best.
      const few = list.slice(0, 10);
      for (const c of few) for (let t = 0; t < 36; t++) {
        const wide = t < 12 ? 1 : t < 24 ? 0.5 : 0.25, f = frameAt(...c.from), a = 2 * Math.PI * lot(), km = 130 * wide * Math.sqrt(lot());
        fromPlane(f, EARTH_KM, km * Math.cos(a), km * Math.sin(a), e3);
        const from = lonLatOf(e3), turn = c.turn + (lot() - 0.5) * 0.5 * wide;
        if (opts.without?.(from[0], from[1]) || again(from)) continue;
        const match = unlikeAt(P, earth, from, turn, c.mirror, outline, Q), base = match + (c.again ?? 0);
        if (base >= c.cost) continue;
        const meet = meets({ from, turn, mirror: c.mirror }, (c.cost - base) / Math.max(1e-9, MEET)), v = base + MEET * meet;
        if (v < c.cost) { c.from = from; c.turn = turn; c.match = match; c.meet = meet; c.cost = v; }
      }
      few.sort((a, b) => a.cost - b.cost);
      // The best of them cut against what lies there; the one that comes out best is laid.
      const bends = bendsOf(n, lot);
      for (const c of [...few, ...list.slice(10)]) {
        if (pick && (tries - before >= 4 || c.cost > pick.v)) break;
        const { l, mine, sum } = cutOf(at, c, bends, 0);
        tries++;
        if ((!opts.famous && known(l, mine, n, h)) || shownNear(l, mine, n, h, beside.map((u) => u.laid))) { if (!closeTo(refused, c.from, 100)) refused.push(c.from); continue; }
        const v = c.cost + (sum / n) * 0.08;
        if (!pick || v < pick.v) pick = { c, v, cut: sum / n, heights: fresh.slice(), bends };
      }
    }
    if (!pick) { bare++; continue; }
    settle(at, pick.c, pick.heights, pick.bends, 0, -1, { cut: pick.cut, tries, land: landOf[place] / needs[place] });
  }
  // (D4060) Small pieces last: over the coasts that do not follow the planet's own outline, and over the shores that cuts have made.
  reach = SMALL_KM;
  const PS = new Float32Array(SMALL_SPOTS * SMALL_KINDS), PSR = new Float32Array(SMALL_RINGS.length), byShore = new Uint8Array(G), byFront = new Uint8Array(G), stepAt: number[] = [];
  const hs = new Float32Array(G), sh = new Float32Array(G);
  /** A small piece's middle (within 180 km): what of it is surely shown. */
  const middle = new Uint8Array(G);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) middle[k] = Math.hypot(i - h, j - h) * OWN_KM <= 180 ? 1 : 0;
  for (let q = 0; q < smalls.length; q++) {
    await opts.rest?.();
    opts.onProgress?.(total - smalls.length + q, total);
    const at = smalls[q], frame = frameAt(...at), lot = mulberry(opts.seed * 7919 + 389 * q + 11);
    // What lies there and what the planet has: laid anew is the ground where the two outlines differ, and the shores that cuts have made.
    const around = aroundOf(frame), here: Finder = { laid: laidPieces, near: () => around, reachKm: 0 }, plane = planeCells(frame, R, n, OWN_KM), dir: V3 = [0, 0, 0];
    layHeights(here, plane, raster, old, { own, which });
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const r = Math.hypot(i - h, j - h) * OWN_KM;
      pl[k] = 0; byShore[k] = 0; byFront[k] = 0;
      if (r > reach) { must[k] = NONE; continue; }
      plane.dir(i, j, dir);
      dirOfCell[3 * k] = dir[0]; dirOfCell[3 * k + 1] = dir[1]; dirOfCell[3 * k + 2] = dir[2];
      pl[k] = own(dir) > 0 ? 1 : 0;
      must[k] = r > reach - RIM_KM || (core && core[ballCell(SHAPE_N, dir)]) || kept[ballCell(KEPT_N, dir)] ? OLD : FREE;
    }
    const a = bell(Float32Array.from(pl), n, SMALL_SIGMA), b = bell(Float32Array.from(old, (v) => (v > 0 ? 1 : 0)), n, SMALL_SIGMA), inner = (reach - RIM_KM - 50) / OWN_KM;
    let need = 0;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) if (must[k] === FREE && Math.hypot(i - h, j - h) <= inner && Math.abs(a[k] - b[k]) > SMALL_DIFFER) { must[k] = NEW; need++; }
    for (let s = 0, far = Math.cos(reach / R); s < shores.length; s += 4) {
      if (shores[s] * frame.c[0] + shores[s + 1] * frame.c[1] + shores[s + 2] * frame.c[2] < far) continue;
      toPlane(frame, R, shores[s], shores[s + 1], shores[s + 2], px);
      const i0 = Math.round(px[0] / OWN_KM + h), j0 = Math.round(h - px[1] / OWN_KM);
      // (Only where the piece that made it still lies there.)
      let live = false;
      for (let v = j0 - 1; v <= j0 + 1 && !live; v++) for (let u = i0 - 1; u <= i0 + 1; u++) if (u >= 0 && v >= 0 && u < n && v < n && which[v * n + u] === shores[s + 3]) { live = true; break; }
      if (!live) continue;
      for (let v = Math.max(0, j0 - SHORE_NEAR); v <= Math.min(n - 1, j0 + SHORE_NEAR); v++) for (let u = Math.max(0, i0 - SHORE_NEAR); u <= Math.min(n - 1, i0 + SHORE_NEAR); u++) {
        const k = v * n + u;
        if ((u - i0) ** 2 + (v - j0) ** 2 > SHORE_NEAR ** 2 || must[k] !== FREE || Math.hypot(u - h, v - h) > inner) continue;
        must[k] = NEW; byShore[k] = 1; need++;
      }
    }
    // (D4061) And the joins of high land: where two pieces meet with a step between them.
    let fronts = 0;
    stepAt.length = 0;
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i;
      if (must[k] === NONE || which[k] < 0 || !(old[k] > 0) || Math.hypot(i - h, j - h) > inner) continue;
      for (const o of [k + 1, k + n]) if (which[o] >= 0 && which[o] !== which[k] && old[o] > 0 && Math.abs(old[o] - old[k]) >= FRONT_STEP_M) { stepAt.push(i, j); break; }
    }
    if (stepAt.length >= 2 * FRONT_LEAST) for (let s = 0; s < stepAt.length; s += 2) {
      const i0 = stepAt[s], j0 = stepAt[s + 1];
      for (let v = Math.max(0, j0 - FRONT_NEAR); v <= Math.min(n - 1, j0 + FRONT_NEAR); v++) for (let u = Math.max(0, i0 - FRONT_NEAR); u <= Math.min(n - 1, i0 + FRONT_NEAR); u++) {
        const k = v * n + u;
        if ((u - i0) ** 2 + (v - j0) ** 2 > FRONT_NEAR ** 2 || must[k] !== FREE || Math.hypot(u - h, v - h) > inner) continue;
        must[k] = NEW; byFront[k] = 1; need++; fronts++;
      }
    }
    if (need < SMALL_LEAST) continue;
    // The real places by a coast most like it, as the outline reads finer: every place, every turn, each also as in a mirror.
    describeSmall(planet, frame, R, PS); smallRings(PS, 0, PSR, 0);
    const coldHere = coldOf(at[1]);
    const beside = used.filter((u) => kmBetween(u.at, at, R) < AGAIN_KM), KEEP = 120, found: Array<{ i: number; t: number; m: boolean; v: number }> = [];
    let worst = Infinity;
    for (let i = 0; i < lib.small.places.length; i++) {
      let least = 0;
      for (let r = 0; r < SMALL_RINGS.length; r++) { const d = PSR[r] - lib.small.rings[i * SMALL_RINGS.length + r]; least += d * d * SMALL_WEIGHT[r] * SPOKES; }
      const pen = COLD * Math.abs(coldHere - lib.small.cold[i]);
      if (least + pen > worst) continue;
      const from = lib.small.places[i];
      if (opts.without?.(from[0], from[1]) || beside.some((u) => Math.abs(u.from[1] - from[1]) < 4 && kmBetween(u.from, from, EARTH_KM) < Math.min(u.far, 250))) continue;
      let v1 = Infinity, t1 = 0, m1 = false;
      for (let m = 0; m < 2; m++) for (let t = 0; t < SPOKES; t++) { const v = pen + unlikeSmall(PS, lib.small.about, i * SMALL_SPOTS * SMALL_KINDS, t, m === 1, Math.min(worst, v1) - pen); if (v < v1) { v1 = v; t1 = t; m1 = m === 1; } }
      if (v1 < worst) { found.push({ i, t: t1, m: m1, v: v1 }); if (found.length >= 2 * KEEP) { found.sort((x, y) => x.v - y.v); found.length = KEEP; worst = found[KEEP - 1].v; } }
    }
    found.sort((x, y) => x.v - y.v); found.length = Math.min(found.length, KEEP);
    // How each fits what is wanted there: the land's share and its height as they read at some 70 km (so that a ragged
    // shore counts no more against a piece than a smooth one), round the ground laid anew as it lies there, on that ground
    // as the planet has it.
    let spots = 0, mends = 1e-9;
    for (let k = 0; k < G; k++) hs[k] = Math.max(0, old[k]);
    const hb = bell(hs, n, SMALL_SIGMA);
    for (let j = 1; j < n; j += 3) for (let i = 1; i < n; i += 3) {
      const k = j * n + i;
      if (must[k] === NONE || (must[k] === NEW && byShore[k])) continue;
      const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM, r = Math.hypot(x, y), t = r < 1e-9 ? 1 / EARTH_KM : Math.sin(r / EARTH_KM) / r, mend = must[k] === NEW && !byFront[k];
      sx[spots] = x * t; sy[spots] = y * t; sz[spots] = Math.cos(r / EARTH_KM); so[spots] = mend ? -1 - a[k] : b[k]; sh[spots++] = Math.sqrt(hb[k] / Math.max(0.05, b[k]));
      if (mend) mends++;
    }
    const fits = (c: { from: [number, number]; turn: number; mirror: boolean }, stop: number) => {
      const l = laid({ at, ...c }, R), bar = stop * spots, { c: C, e: E, n: Nn } = l.from;
      let s = 0, miss = 0;
      for (let t = 0; t < spots; t++) {
        const X = l.a * sx[t] + l.b * sy[t], Y = l.c * sx[t] + l.d * sy[t], Z = sz[t], w = so[t];
        e3[0] = Z * C[0] + X * E[0] + Y * Nn[0]; e3[1] = Z * C[1] + X * E[1] + Y * Nn[1]; e3[2] = Z * C[2] + X * E[2] + Y * Nn[2];
        ballRead(SHAPE_N, [earth.share, earth.tall], e3, two);
        // (The ground laid anew for its outline: how much of it would not be as the planet has it, by a measure of its own, so that a small mend counts as a large one does.)
        if (w < 0) { if (Math.abs(-1 - w - two[0]) > 0.5) miss++; } else { const d = w - two[0], dh = sh[t] - Math.sqrt(Math.max(0, two[1])); s += 16 * d * d + ((w + two[0]) / 2) * SMALL_HIGH * dh * dh; }
        if ((t & 63) === 63 && s + (SMALL_MEND * spots * miss) / mends > bar) break;
      }
      return s / spots + (SMALL_MEND * miss) / mends;
    };
    const besideLaid = beside.map((u) => u.laid);
    const list: Candidate[] = found.filter((f) => !shownNear(laid({ at, from: lib.small.places[f.i], turn: (2 * Math.PI * f.t) / SPOKES, mirror: f.m }, R), middle, n, h, besideLaid)).map((f) => { const c = { from: lib.small.places[f.i], turn: (2 * Math.PI * f.t) / SPOKES, mirror: f.m }, meet = fits(c, Infinity); return { ...c, match: f.v, meet, cost: 0.5 * f.v + 1.5 * meet + 0.02 * lot() }; }).sort((x, y) => x.cost - y.cost);
    // The best few moved and turned a little, each to where it fits best.
    const few = list.slice(0, 8);
    for (const c of few) for (let t = 0; t < 24; t++) {
      const wide = t < 12 ? 1 : 0.5, f = frameAt(...c.from), an = 2 * Math.PI * lot(), km = 50 * wide * Math.sqrt(lot());
      fromPlane(f, EARTH_KM, km * Math.cos(an), km * Math.sin(an), e3);
      const from = lonLatOf(e3), turn = c.turn + (lot() - 0.5) * 0.4 * wide;
      if (opts.without?.(from[0], from[1])) continue;
      const meet = fits({ from, turn, mirror: c.mirror }, c.meet);
      if (meet < c.meet) { c.cost += 1.5 * (meet - c.meet); c.from = from; c.turn = turn; c.meet = meet; }
    }
    few.sort((x, y) => x.cost - y.cost);
    let pick: { c: Candidate; v: number; cut: number; heights: Float32Array; bends: Float32Array } | null = null, tries = 0, why = '';
    const bends = bendsOf(n, lot);
    for (const c of few) {
      if (tries >= SMALL_TRIES || (pick && c.cost > pick.v)) break;
      const { l, mine, sum } = cutOf(at, c, bends, 0);
      tries++;
      if (!opts.famous && known(l, mine, n, h)) { why += ' known'; continue; }
      if (shownNear(l, mine, n, h, beside.map((u) => u.laid))) { why += ' shown'; continue; }
      // (It must mend: most of the ground laid anew for its outline must now be as the planet has it.)
      let ok = 0, all = 0;
      for (let k = 0; k < G; k++) if (must[k] === NEW && !byShore[k] && !byFront[k]) { all++; if (fresh[k] > 0 === (pl[k] === 1)) ok++; }
      // (One laid for a join of high land alone must fit it.)
      if (fronts === need && c.meet > FRONT_MOST) { why += ` fits ${c.meet.toFixed(2)}`; continue; }
      if (ok < 0.6 * all) { why += ` mends ${((100 * ok) / all).toFixed(0)} %`; continue; }
      const v = c.cost + (sum / n) * 0.08;
      if (!pick || v < pick.v) pick = { c, v, cut: sum / n, heights: fresh.slice(), bends };
    }
    if (!pick) { opts.tell?.(`small ${q} at ${at.map((v) => v.toFixed(1)).join(', ')}: ${need} cells to mend, none fits (${tries} tried:${why})`); continue; }
    settle(at, pick.c, pick.heights, pick.bends, 0, -3, { cut: pick.cut, tries, land: 0, kind: 'small', far: 250 });
    opts.tell?.(`small ${q} at ${at.map((v) => v.toFixed(1)).join(', ')}: ${need} cells to mend${fronts ? ` (${fronts} at a join of high land)` : ''}, from ${pick.c.from.map((v) => v.toFixed(1)).join(', ')}${pick.c.mirror ? ', mirrored' : ''}: outline unlike by ${pick.c.match.toFixed(2)}, fits by ${pick.c.meet.toFixed(2)}`);
  }
  // (D4069) The open sea last: its floor from real sea floor (seafloor.ts). Near land nothing changes: there the land's
  // own pieces lie, with their own shelves and slopes. (D4071) But for trenches: one is laid by land too where the planet
  // has a cause for it and none lies yet, and a real gash the planet has no cause for is laid over with open floor.
  if (!opts.noSea && (seaSpots.length || strong)) {
    reach = REACH_KM;
    const belts = new Uint8Array(6 * KEPT_N * KEPT_N), seaUsed: Array<{ from: [number, number]; at: [number, number]; group: number }> = [], fl = { deep: 0, way: 0, slope: 0 };
    const gashes = lib.seas.gashes, causes = seaCauses, pd: V3 = [0, 0, 0], dd: V3 = [0, 0, 0], qd: V3 = [0, 0, 0];
    // Where the planet has a cause for a trench: by the lines of its strong systems.
    const want = new Uint8Array(6 * SHAPE_N * SHAPE_N);
    if (causes && strong) for (let l = 0; l + 1 < causes.lineStart.length; l++) {
      if (causes.lineKind[l] !== LINE.trench || !strong[l] || causes.lineStart[l + 1] - causes.lineStart[l] < 2) continue;
      const pts: V3[] = [];
      for (let i = causes.lineStart[l]; i < causes.lineStart[l + 1]; i++) pts.push([causes.lineXyz[3 * i], causes.lineXyz[3 * i + 1], causes.lineXyz[3 * i + 2]]);
      const line = ballLine(pts, R), side = causes.lineSide[l];
      for (let km = 0; km <= lineKm(line); km += 20) {
        lineAt(line, km, pd, dd);
        for (let off = side ? -WANT_SEA_KM : -WANT_LAND_KM; off <= WANT_LAND_KM; off += 20) { besideOf(pd, dd, side || 1, off, R, qd); want[ballCell(SHAPE_N, qd)] = 1; }
      }
    }
    /** What is laid, on cells of some 20 km: where a real gash lies that the planet has a cause for (1) or none (2). */
    const SW = 2048, SH = 1024, scanCells = lonLatCells(-180, 90, 360 / SW, 180 / SH, SW, SH, R), scanZ = new Float32Array(SW * SH), scanWhich = new Int32Array(SW * SH), scanXY = new Float64Array(2);
    const ridgePieces = new Set<number>();
    const scan = (): Uint8Array => {
      const f = finder(recipe), out = new Uint8Array(SW * SH);
      layHeights(f, scanCells, raster, scanZ, { own, which: scanWhich });
      for (let j = 0, k = 0; j < SH; j++) for (let i = 0; i < SW; i++, k++) {
        const w = scanWhich[k];
        if (w < 0 || !(scanZ[k] < -SEA_DEEP_M)) continue;
        scanCells.dir(i, j, qd);
        const l = f.laid[w];
        toPlane(l.at, R, qd[0], qd[1], qd[2], scanXY); earthOf(l, scanXY[0], scanXY[1], e3);
        // (A ridge's own deep valleys and cross faults are its form: a slow real ridge's count as gashes, and laid over they were a patch of smooth floor in a ridge.)
        if (gashAt(gashes, e3)) out[k] = want[ballCell(SHAPE_N, qd)] ? 1 : ridgePieces.has(w) ? 0 : 2;
      }
      return out;
    };
    const scanCell = (p: ArrayLike<number>) => Math.min(SH - 1, Math.max(0, Math.floor((0.5 - Math.asin(Math.max(-1, Math.min(1, p[2]))) / Math.PI) * SH))) * SW + Math.min(SW - 1, Math.max(0, Math.floor(((Math.atan2(p[1], p[0]) / Math.PI + 1) / 2) * SW)));
    /**
     * What lies at a place of the sea before its piece, and what each cell must be. `how` 0, the open sea alone: the open
     * floor that is still the planet's own (or `belt`: a line's own belt) the piece's, other open floor either's, all else
     * as it is. (D4071) 1, a trench's belt by land too: whatever is laid deep there and is no island's or range's own.
     * 2, gashes to mend (`bad`: where they lie): those the piece's, other deep floor either's.
     */
    const lookSea = (at: [number, number], belt?: (x: number, y: number) => boolean, how = 0, bad?: Uint8Array): number => {
      const frame = frameAt(...at);
      const around = laidPieces.map((_, i) => i).filter((i) => { const c = laidPieces[i].at.c; return c[0] * frame.c[0] + c[1] * frame.c[1] + c[2] * frame.c[2] > Math.cos(Math.min(Math.PI, (2 * REACH_KM + 60) / R)); });
      const here: Finder = { laid: laidPieces, near: () => around, reachKm: 0 }, plane = planeCells(frame, R, n, OWN_KM), dir: V3 = [0, 0, 0];
      layHeights(here, plane, raster, old, { own, which: whichAt });
      let fresh0 = 0;
      beltOnly = beltOnly ?? new Uint8Array(G);
      beltOnly.fill(0);
      for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
        const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM, r = Math.hypot(x, y);
        if (r > REACH_KM) { must[k] = NONE; continue; }
        plane.dir(i, j, dir);
        dirOfCell[3 * k] = dir[0]; dirOfCell[3 * k + 1] = dir[1]; dirOfCell[3 * k + 2] = dir[2];
        // (Out from the shore zone's outer part the join with the land's pieces may run where it shows least.)
        const shore = nearLand[ballCell(W, dir)], open = own(dir) < -SEA_DEEP_M && shore <= SEA_SHORE, inBelt = belts[ballCell(KEPT_N, dir)] === 1;
        const deep = how > 0 && old[k] < -SEA_DEEP_M && (how === 2 || kept[ballCell(KEPT_N, dir)] !== 1) && !(core && core[ballCell(SHAPE_N, dir)] === 1 && whichAt[k] >= 0 && whichAt[k] < ranged);
        const free = r <= REACH_KM - RIM_KM && (open || deep);
        if (free && inBelt) beltOnly[k] = 1;
        must[k] = !free || inBelt ? OLD : how === 2 ? (bad![scanCell(dir)] === 2 ? NEW : FREE) : belt ? (belt(x, y) && (how === 1 || shore <= 0) ? NEW : FREE) : shore > 0 ? FREE : whichAt[k] < 0 ? NEW : FREE;
        if (must[k] === NEW) fresh0++;
      }
      return fresh0;
    };
    const nearUsed = (from: readonly [number, number], at: [number, number], km: number, group = -1) => seaUsed.some((u) => u.group !== group && Math.abs(u.from[1] - from[1]) < 9 && kmBetween(u.from, from as [number, number], EARTH_KM) < km && kmBetween(u.at, at, R) < AGAIN_KM);
    /** How many cells of a cut piece would lay a real gash where the planet has no cause for one. */
    const gashOf = (l: Laid, mine: Uint8Array): number => {
      let c = 0;
      for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
        if (!mine[k] || must[k] === NONE || must[k] === OLD) continue;
        earthOf(l, (i - h) * OWN_KM, (h - j) * OWN_KM, e3);
        if (gashAt(gashes, e3) && !want[ballCell(SHAPE_N, [dirOfCell[3 * k], dirOfCell[3 * k + 1], dirOfCell[3 * k + 2]])]) c++;
      }
      return c;
    };
    /** (D4071) How many cells of a cut piece would lay a bank (real ground above `SHOAL_M`) where the planet's own floor lies deep: a drowned plateau's pale top, ending at hard edges where its piece does. */
    const shoalOf = (mine: Uint8Array): number => {
      let c = 0;
      for (let k = 0; k < G; k++) if (mine[k] && must[k] !== NONE && must[k] !== OLD && fresh[k] > -SHOAL_M && own([dirOfCell[3 * k], dirOfCell[3 * k + 1], dirOfCell[3 * k + 2]]) < -SHOAL_OWN_M) c++;
      return c;
    };
    /** The far floor's depth beside a line's place (m, as the wide fields have it): to one side (1 left, −1 right), or both (0). */
    const one1 = new Float32Array(1), farFloor = (s: Shape, line: BallLine, km: number, side: number, offs: readonly number[]): number => {
      let sum = 0, c = 0;
      lineAt(line, km, pd, dd);
      for (const g of side ? [side] : [1, -1]) for (const off of offs) { besideOf(pd, dd, g, off, s.radiusKm, qd); ballRead(SHAPE_WIDE, [s.deep], qd, one1); if (one1[0] > 0) { sum += one1[0]; c++; } }
      return c ? sum / c : 0;
    };
    // Along the planet's trenches and ridges: real trenches and ridges, each real line as far as it reaches. A ridge where
    // its line lies in the open sea; a trench wherever the planet's floor going down lies deep and no real trench lies yet
    // (an island arc's or a coast range's own).
    let laidGash: Uint8Array | null = null;
    const onLine = (p: V3, d: V3, l: number): boolean => {
      if (!strong![l]) return false;
      if (causes!.lineKind[l] !== LINE.trench) return false;
      const side = causes!.lineSide[l];
      let deep = false;
      for (let off = side ? -150 : 0; off <= 0 && !deep; off += 50) { besideOf(p, d, side || 1, off, R, qd); if (own(qd) < -TRENCH_FLOOR_M) deep = true; }
      if (!deep) return false;
      laidGash = laidGash ?? scan();
      for (let off = side ? -WANT_SEA_KM : -WANT_LAND_KM; off <= WANT_LAND_KM; off += 20) { besideOf(p, d, side || 1, off, R, qd); if (laidGash[scanCell(qd)]) return false; }
      return true;
    };
    /** The floor's pieces laid, for the floor beside them to go on from: each with the real floor it is one with (its group). */
    const floors: Array<{ at: [number, number]; laid: Laid; group: number }> = [];
    let groups = 0, lines = 0;
    const chains = new Map<BallLine, { real: SeaLine; lr: number; back: boolean; t0: number }>();
    /** Whether a real trench lies on beyond a stretch's end (`way` −1: before its start, 1: past its end; 150 and 250 km on along the line): an arc's or a coast range's own, which the stretch runs up to. */
    const goesOn = (run: ReturnType<typeof seaRunsOf>[number], way: number): boolean => {
      for (const more of [150, 250]) {
        const km = way < 0 ? run.from - more : run.to + more;
        if (km < 0 || km > lineKm(run.line) || !laidGash) continue;
        lineAt(run.line, km, pd, dd);
        for (let off = run.side ? -WANT_SEA_KM : -WANT_LAND_KM; off <= WANT_LAND_KM; off += 20) { besideOf(pd, dd, run.side || 1, off, R, qd); if (laidGash[scanCell(qd)]) return true; }
      }
      return false;
    };
    const layRuns = async (seaRuns: ReturnType<typeof seaRunsOf>, first: number): Promise<void> => { for (let ri = 0; ri < seaRuns.length; ri++) {
      const run = seaRuns[ri], lot = mulberry(opts.seed * 7919 + 9001 + 331 * (first + ri)), L = run.to - run.from, mid: V3 = [0, 0, 0];
      lineAt(run.line, (run.from + run.to) / 2, mid);
      const midAt = lonLatOf(mid) as [number, number];
      // (The real line: of its kind; a ridge that spreads about as fast; one not shown near already; long enough if any is.)
      // (D4071: a trench along a coast from the real trenches at a great land's foot, a trench at sea from those of the open ocean.)
      // (By a coast: land on the plate above within 320 km of the line, along most of the stretch. An arc's small islands are not that.)
      const landAbove = (km: number): boolean => { lineAt(run.line, km, pd, dd); let sh = 0; for (const off of [80, 160, 240, 320]) { besideOf(pd, dd, run.side || 1, off, R, qd); sh += planet.share[ballCell(SHAPE_N, qd)]; } return sh / 4 >= 0.25; };
      const landRun = run.kind === SEA.trench && run.side !== 0 && run.spots.filter(landAbove).length * 2 > run.spots.length;
      const reals = lib.seas.lines.filter((l) => l.kind === run.kind && (run.kind !== SEA.trench || l.byLand === landRun)).map((l) => {
        const lr = lineKm(l.line), shown = seaUsed.filter((u) => kmBetween(u.at, midAt, R) < AGAIN_KM && nearLine(l.line, u.from)).length;
        return { l, lr, v: (run.kind === SEA.ridge ? 1.5 * Math.abs(Math.log(Math.max(8, run.rate) / l.rate)) : 0) + 1.2 * shown + (lr < L ? (run.kind === SEA.trench ? 1.5 : 0.4) * Math.min(2, (L - lr) / 1000) : 0) + 0.5 * lot() };
      }).sort((a, b) => a.v - b.v);
      if (!reals.length) continue;
      // (Of the real lines that suit best, and of a few stretches of each by lot: the one with the least ground to fold under
      // water. A piece of the open sea lays no land: a real land or broad bank by the line would be a flat pale bank, cut where the piece ends.)
      const half = Math.max(150, L / run.spots.length / 2 - 40), ridge = run.kind === SEA.ridge, chain = run.kind === SEA.chain;
      // (By land a trench's belt is narrow: the trench and its walls, not its arc.)
      const byLand = run.spots.map((km) => { lineAt(run.line, km, pd); return !ridge && !chain && wanted(pd); }), beltOf = (si: number) => (ridge ? RIDGE_BELT_KM : chain ? CHAIN_BELT_KM : byLand[si] || landRun ? LAND_BELT_KM : SEA_BELT_KM), roomOf = (si: number) => (byLand[si] || landRun ? LAND_ROOM_KM : SEA_ROOM_KM);
      // (D4071: a planet's line laid in several stretches, between an arc's own trenches, is one real trench all along: each stretch the part of it that belongs there.)
      const before = ridge ? undefined : chains.get(run.line);
      const plan = (real: SeaLine, lr: number) => {
        const back = before ? before.back : chain ? false : run.kind === SEA.trench && run.side !== 0 ? real.side !== run.side : lot() < 0.5, t0 = before ? before.t0 : (lr > L ? lot() * (lr - L) : lot() * lr) - run.from;
        // (Where the real line ends before the planet's does, it is gone along again from its start.)
        const kms = run.spots.map((km) => { const lap = Math.max(100, lr), along = (((t0 + km) % lap) + lap) % lap; return back ? lr - along : along; });
        const pcs = run.spots.map((km, si) => seaPieceAt(run.line, km, R, real.line, kms[si], back));
        // (D4071) How unlike the two lines bend, place by place (radians): a real arc laid along a straight line, or the other way, is a row of scallops.
        let bend = 0;
        run.spots.forEach((km, si) => { bend += Math.abs(turnAt(run.line, km, R) - (back ? -1 : 1) * turnAt(real.line, kms[si], EARTH_KM)); });
        bend /= run.spots.length;
        let all = 0, bank = 0;
        pcs.forEach((pc, si) => {
          const l = laid(pc, R), cw = Math.cos(pc.way), sw = Math.sin(pc.way), wide = beltOf(si) + roomOf(si);
          for (let y = -half - roomOf(si); y <= half + roomOf(si); y += 60) for (let x = -wide; x <= wide; x += 60) {
            earthOf(l, y * cw - x * sw, y * sw + x * cw, e3);
            all++;
            if (earth.mean[ballCell(SHAPE_N, e3)] > -SEA_BANK_M) bank++;
          }
        });
        // (And how many of its pieces lie at the real line's own ends, where the real trench turns away or stops.)
        const atEnds = kms.filter((km) => km < 150 || km > lr - 150).length / kms.length;
        return { real, lr, back, t0, pcs, kms, bend: bend + 0.25 * atEnds, bank: bank / Math.max(1, all) };
      };
      let chosenPlan = before ? plan(before.real, before.lr) : plan(reals[0].l, reals[0].lr);
      if (!before) {
        // (Of every real line of its kind, a few stretches by lot: the one that suits and bends most alike, with no ground to fold under water.)
        let best = Infinity;
        for (const c of reals) for (let q = 0; q < SEA_LINE_TRIES; q++) {
          const p = plan(c.l, c.lr), v = c.v + BEND_WEIGHT * p.bend + (p.bank > SEA_BANK_MOST ? 2 + 50 * p.bank : 0);
          if (v < best) { best = v; chosenPlan = p; }
        }
      }
      const { real, back, pcs, kms } = chosenPlan;
      if (!ridge && !before) chains.set(run.line, { real, lr: chosenPlan.lr, back, t0: chosenPlan.t0 });
      let laidHere = 0;
      for (let si = 0; si < run.spots.length; si++) {
        await opts.rest?.();
        opts.onProgress?.(Math.min(total - 1, told++), total);
        const pc = pcs[si], cw = Math.cos(pc.way), sw = Math.sin(pc.way), wide = beltOf(si), room = roomOf(si);
        const belt = (x: number, y: number) => Math.abs(x * cw + y * sw) <= half + room && Math.abs(-x * sw + y * cw) <= wide + room;
        if (lookSea(pc.at, belt, ridge || chain ? 0 : 1) < 40) continue;
        // (The whole real form by one factor: the far floor of the plate going down, or of both a ridge's sides.)
        const offs = ridge ? [500, 650] : chain ? [300, 400] : [300, 400, 500], mine = farFloor(planet, run.line, run.spots[si], ridge || chain ? 0 : -(run.side || 0), offs), theirs = farFloor(earth, real.line, kms[si], ridge || chain ? 0 : -(real.side || 0), offs);
        seaAll = mine > 0 && theirs > 0 ? Math.max(LINE_DEEP[0], Math.min(ridge || chain ? LINE_DEEP[1] : TRENCH_DEEP_MOST, (mine + 300) / (theirs + 300))) : 1;
        const bends = bendsOf(n, lot), { sum } = cutOf(pc.at, { ...pc, sunk: true }, bends, 0);
        const piece = settle(pc.at, { ...pc, match: 0, meet: 0, cost: 0 }, fresh.slice(), bends, 0, -4, { cut: sum / n, tries: 1, land: 0, kind: 'sea', far: 400 });
        seaAll = 0;
        seaUsed.push({ from: pc.from, at: pc.at, group: groups });
        if (ridge) { floors.push({ at: pc.at, laid: laidPieces[laidPieces.length - 1], group: groups }); ridgePieces.add(recipe.pieces.length - 1); }
        // (A trench ends as a real one does, shallower and shallower: at a stretch's two ends its piece goes over into the floor under it. Cut off, it is a stroke.)
        const ends = [si === 0 && (chain || !goesOn(run, -1)), si === run.spots.length - 1 && (chain || !goesOn(run, 1))];
        if (!ridge && (ends[0] || ends[1])) {
          const end = half + room, taper = Math.min(TAPER_KM, 0.6 * end);
          for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
            if (!piece.own[k]) continue;
            const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM, u = x * cw + y * sw, t = Math.max(0, Math.min(1, Math.min(ends[0] ? (u + end) / taper : 1, ends[1] ? (end - u) / taper : 1)));
            if (t < 1) piece.own[k] = Math.round(piece.own[k] * t * t * (3 - 2 * t));
          }
        }
        // (Its belt is its own from now on.)
        const f = frameAt(...pc.at);
        for (let y = -half; y <= half; y += 8) for (let x = -wide; x <= wide; x += 8) { fromPlane(f, R, y * cw - x * sw, y * sw + x * cw, d3); if (byLand[si] || openSea(d3)) belts[ballCell(KEPT_N, d3)] = 1; }
        laidHere++;
      }
      groups++; lines++;
      opts.tell?.(`sea line ${first + ri} (${chain ? 'a hot spot\'s chain' : run.kind === SEA.trench ? `a trench, ${Math.round(run.rate)} mm a year` : `a ridge, ${Math.round(run.rate)} mm a year`}, ${Math.round(L)} km${byLand.some(Boolean) ? ', by land too' : ''}) at ${midAt.map((v) => v.toFixed(1)).join(', ')}: ${laidHere} of ${real.name}${back ? ', the other way' : ''}`);
    } };
    // The ridges first: the floor beside a ridge goes on from it.
    const ridges = causes && strong ? onlyRuns(seaRunsOf(causes, R, (p, _d, l) => strong[l] === 1 && causes.lineKind[l] === LINE.ridge && openSea(p))) : [];
    await layRuns(ridges, 0);
    /** (D4071) The piece that goes on from a laid one at another place: the same way from the planet to the Earth (on a planet of the Earth's size the very same). */
    const onwards = (from: Laid, at: [number, number]): { from: [number, number]; turn: number; mirror: boolean } => {
      const f = frameAt(...at);
      toPlane(from.at, R, f.c[0], f.c[1], f.c[2], px); earthOf(from, px[0], px[1], e3);
      const there = lonLatOf(e3) as [number, number], m = from.piece.mirror ? -1 : 1;
      fromPlane(f, R, 10, 0, d3); toPlane(from.at, R, d3[0], d3[1], d3[2], px); earthOf(from, px[0], px[1], e3);
      toPlane(frameAt(...there), EARTH_KM, e3[0], e3[1], e3[2], px);
      return { from: there, turn: Math.atan2(-px[1], m * px[0]), mirror: !!from.piece.mirror };
    };
    /** A place of floor laid: going on from the floor beside it where that is open floor too, else real floor about as deep, turned to deepen the planet's floor's way. `how`, `bad`: see `lookSea`. */
    let floorsLaid = 0, none = 0, onward = 0;
    const layFloor = (at: [number, number], lot: () => number, how: number, bad: Uint8Array | undefined, least: number): boolean => {
      if (lookSea(at, undefined, how, bad) < least) return false;
      floorAt(planet, at, fl);
      const deep = fl.deep, way = fl.way, slope = fl.slope;
      let pick: { c: { from: [number, number]; turn: number; mirror: boolean }; sum: number; heights: Float32Array; bends: Float32Array; group: number } | null = null;
      // (The floor beside it, the nearest first.)
      const beside = floors.map((f) => ({ f, km: kmBetween(f.at, at, R) })).filter((f) => f.km < 1.5 * SEA_PLACES_KM).sort((a, b) => a.km - b.km).slice(0, 4);
      for (const { f } of beside) {
        const c = onwards(f.laid, at);
        if ((opts.without && opts.without(c.from[0], c.from[1])) || !openFloorAt(earth, lib.seas.linePts, c.from) || nearUsed(c.from, at, 900, f.group)) continue;
        floorAt(earth, c.from, fl);
        if (Math.abs(Math.log((deep + 300) / (fl.deep + 300))) > ON_DEEP) continue;
        const bends = bendsOf(n, lot), { l, mine, sum } = cutOf(at, { ...c, sunk: true }, bends, 0);
        if (gashOf(l, mine) > GASH_MOST || shoalOf(mine) > SHOAL_MOST) continue;
        pick = { c, sum, heights: fresh.slice(), bends, group: f.group };
        onward++;
        break;
      }
      if (!pick) {
        // (The real places about as deep, not shown near already: a few by lot, the one that joins best.)
        let pool: SeaPlace[] = [];
        for (let wide = 0.1; wide <= 0.6 && pool.length < 6; wide += 0.1) pool = lib.seas.places.filter((c) => Math.abs(Math.log((deep + 300) / (c.deep + 300))) < wide && !nearUsed(c.at, at, 900) && !(opts.without && opts.without(c.at[0], c.at[1])));
        for (let t = 0; t < SEA_TRIES && pool.length; t++) {
          const c = pool.splice(Math.floor(lot() * pool.length), 1)[0], mirror = lot() < 0.5;
          // (Turned so that its floor deepens the way the planet's does; where either lies flat, by lot.)
          const turn = slope > SEA_SLOPE && c.slope > SEA_SLOPE ? (mirror ? way - Math.PI + c.way : way - c.way) : lot() * 2 * Math.PI, pc = { from: c.at, turn, mirror }, bends = bendsOf(n, lot), { l, mine, sum } = cutOf(at, { ...pc, sunk: true }, bends, 0);
          if (gashOf(l, mine) > GASH_MOST || shoalOf(mine) > SHOAL_MOST) continue;
          if (!pick || sum < pick.sum) pick = { c: pc, sum, heights: fresh.slice(), bends, group: groups };
        }
        if (pick) groups++;
      }
      if (!pick) { none++; return false; }
      settle(at, { ...pick.c, match: 0, meet: 0, cost: 0 }, pick.heights, pick.bends, 0, -4, { cut: pick.sum / n, tries: SEA_TRIES, land: 0, kind: 'sea', far: 400 });
      seaUsed.push({ from: pick.c.from, at, group: pick.group });
      floors.push({ at, laid: laidPieces[laidPieces.length - 1], group: pick.group });
      floorsLaid++;
      return true;
    };
    // Between the lines: each place after a place beside it, so that one real floor goes on as far as it is open floor.
    const state = new Uint8Array(seaSpots.length), queue: number[] = [];
    for (let first = 0; ;) {
      if (!queue.length) { while (first < seaSpots.length && state[first]) first++; if (first >= seaSpots.length) break; state[first] = 1; queue.push(first); }
      const q = queue.shift()!;
      await opts.rest?.();
      opts.onProgress?.(Math.min(total - 1, told++), total);
      layFloor(seaSpots[q], mulberry(opts.seed * 7919 + 12007 + 173 * q), 0, undefined, SEA_LEAST);
      for (let m = 0; m < seaSpots.length; m++) if (!state[m] && kmBetween(seaSpots[m], seaSpots[q], R) < 1.45 * SEA_PLACES_KM) { state[m] = 1; queue.push(m); }
    }
    const open0 = floorsLaid;
    // (D4071) Then the trenches, over the floor: each of a strong system's stretches that has no real trench yet.
    // (D4071) The hot spots' chains, over the floor: where the planet's history has a long one in the open sea.
    const chainRuns = causes ? onlyRuns(chainRunsOf(causes, R, (p) => openSea(p))) : [];
    await layRuns(chainRuns, ridges.length);
    await layRuns(causes && strong ? onlyRuns(seaRunsOf(causes, R, onLine)) : [], ridges.length + chainRuns.length);
    // (D4071) Last, the real gashes the planet has no cause for (a trench that came with a real island, a real coast, a
    // stretch of real floor): laid over with open floor, the land and its shelves as they are.
    let mended = 0, gashesLeft = 0;
    if (strong) {
      const found = scan(), bad = new Uint8Array(SW * SH), zone = new Int32Array(SW * SH).fill(-1);
      for (let j = 0, k = 0; j < SH; j++) for (let i = 0; i < SW; i++, k++) if (found[k] === 2) for (let b = Math.max(0, j - 2); b <= Math.min(SH - 1, j + 2); b++) for (let a = -2; a <= 2; a++) bad[b * SW + ((i + a + SW) % SW)] = 2;
      for (let k0 = 0, zones = 0; k0 < SW * SH; k0++) {
        if (bad[k0] !== 2 || zone[k0] >= 0) continue;
        const cells = [k0]; zone[k0] = zones;
        let own2 = 0;
        for (let head = 0; head < cells.length; head++) {
          const k = cells[head], i = k % SW, j = (k / SW) | 0;
          if (found[k] === 2) own2++;
          for (let b = Math.max(0, j - 1); b <= Math.min(SH - 1, j + 1); b++) for (let a = -1; a <= 1; a++) { const m = b * SW + ((i + a + SW) % SW); if (bad[m] === 2 && zone[m] < 0) { zone[m] = zones; cells.push(m); } }
        }
        zones++;
        if (own2 < MEND_LEAST) continue;
        // (Its places: each cell of it within `MEND_KM` of one.)
        const spots: Array<[number, number]> = [];
        for (const k of cells) {
          if (found[k] !== 2) continue;
          const at: [number, number] = [((k % SW) + 0.5) * (360 / SW) - 180, 90 - (((k / SW) | 0) + 0.5) * (180 / SH)];
          if (Math.abs(at[1]) > 86 || (opts.only && !opts.only(at[0], at[1])) || spots.some((q) => kmBetween(q, at, R) < MEND_KM)) continue;
          spots.push(at);
        }
        for (let q = 0; q < spots.length; q++) { await opts.rest?.(); if (layFloor(spots[q], mulberry(opts.seed * 7919 + 15013 + 211 * (zones * 7 + q)), 2, bad, MEND_LEAST)) mended++; else gashesLeft++; }
      }
    }
    opts.tell?.(`the open sea: ${lines} stretches of trench and ridge, ${open0} places of open floor of ${seaSpots.length} (${onward} going on from the floor beside them; ${none} with no real floor as deep), ${mended} places of gashes without a cause laid over (${gashesLeft} not)`);
  }
  reach = REACH_KM;
  easeJoins(recipe, earth);
  opts.onProgress?.(total, total);
  return { recipe, chosen, places: total, bare };
}

/** How unlike a planet's place and a real one are in where their land lies alone (a range's own heights are not the planet's to say). */
function unlikeShore(P: Float32Array, A: Float32Array): number {
  let sum = 0;
  for (let r = 0; r < RINGS.length; r++) {
    let s = 0;
    for (let q = 0, o = r * SPOKES * KINDS; q < SPOKES; q++, o += KINDS) { const d = P[o] - A[o]; s += d * d; }
    sum += s * RING_WEIGHT[r];
  }
  return sum;
}

/** Out at sea a join fades over some 100 km (cells: the bell's width), but nowhere this near to land of either side (cells). */
const SEA_FADE = 4, SEA_CLEAR = 7;
/**
 * Out at sea, clear of any land and island of the two, the join fades much wider: there is no shore to keep sharp, and one
 * piece's shelf would end over another's deep sea as a wall (it showed as a dark line on the whole planet's picture).
 */
function fadeAtSea(soft: Float32Array, mask: Float32Array, old: Float32Array, fresh: Float32Array, must: Uint8Array, n: number, reachKm: number): void {
  const h = (n - 1) / 2, clear = new Float32Array(n * n).fill(1);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if (must[k] === NONE || !(old[k] > 0 || fresh[k] > 0)) continue;
    // (Only land by the sea has anything to clear: inland the whole neighbourhood is land.)
    for (let b = Math.max(0, j - SEA_CLEAR); b <= Math.min(n - 1, j + SEA_CLEAR); b++) for (let a = Math.max(0, i - SEA_CLEAR); a <= Math.min(n - 1, i + SEA_CLEAR); a++) if ((a - i) ** 2 + (b - j) ** 2 <= SEA_CLEAR ** 2) clear[b * n + a] = 0;
  }
  const wide = bell(mask, n, SEA_FADE), much = bell(clear, n, 1.5);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if (must[k] === NONE || must[k] === OLD) continue;
    // (Nothing of it is left at the piece's rim, but where nothing else lies.)
    const rim = (reachKm - RIM_KM) / OWN_KM - Math.hypot(i - h, j - h), room = must[k] === NEW ? 1 : Math.max(0, Math.min(1, rim / 8));
    soft[k] += (wide[k] - soft[k]) * much[k] * room;
  }
}

/** A shore made by a cut: how wide the land sinks there (cells: the bell's width), and how near to such a cut (cells). */
const SINK = 5, SINK_NEAR = 7;
/**
 * Where a cut runs between one piece's land and the other's sea it would itself be the shore: a smooth line no real coast
 * is like. So near it the two go over into each other widely: the land sinks into the sea, and the shore comes to lie
 * where the real land's own valleys and hills put it, as on a drowned coast.
 */
function sinkAtShores(soft: Float32Array, mask: Float32Array, mine: Uint8Array, old: Float32Array, fresh: Float32Array, must: Uint8Array, n: number, reachKm: number): number[] {
  const h = (n - 1) / 2, near = new Float32Array(n * n), found: number[] = [];
  let any = false;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const q = j * n + i;
    if (must[q] === NONE || old[q] > 0 === fresh[q] > 0 || (mine[q] === mine[q + 1] && mine[q] === mine[q + n] && mine[q] === mine[q - 1] && mine[q] === mine[q - n])) continue;
    any = true; found.push(q);
    for (let b = Math.max(0, j - SINK_NEAR); b <= Math.min(n - 1, j + SINK_NEAR); b++) for (let a = Math.max(0, i - SINK_NEAR); a <= Math.min(n - 1, i + SINK_NEAR); a++) if ((a - i) ** 2 + (b - j) ** 2 <= SINK_NEAR ** 2) near[b * n + a] = 1;
  }
  if (!any) return found;
  const wide = bell(mask, n, SINK), much = bell(near, n, 2.5);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if (must[k] === NONE || must[k] === OLD) continue;
    const rim = (reachKm - RIM_KM) / OWN_KM - Math.hypot(i - h, j - h), room = must[k] === NEW ? 1 : Math.max(0, Math.min(1, rim / 8));
    soft[k] += (wide[k] - soft[k]) * much[k] * room;
  }
  return found;
}

/** Beyond the disc the mask goes on as at its rim, so that the smoothing makes no edge there. */
function nearestOf(mine: Uint8Array, must: Uint8Array, n: number, k: number): number {
  const h = (n - 1) / 2, x = (k % n) - h, y = Math.floor(k / n) - h, r = Math.hypot(x, y), t = (REACH_KM / OWN_KM - 1) / r;
  const i = Math.round(x * t + h), j = Math.round(y * t + h), o = j * n + i;
  return must[o] === NONE ? 0 : mine[o];
}

const spotDir = new Float64Array(3);
/** As `unlike`, for a real place and a turn between the library's. */
function unlikeAt(P: Float32Array, earth: Shape, from: [number, number], turn: number, mirror: boolean, outline: number, Q: Float32Array): number {
  // (The real place described with its first spoke turned: then no step is left to turn.)
  describeTurned(earth, from, turn, mirror, Q);
  return unlike(P, Q, 0, 0, false, outline, Infinity);
}
function describeTurned(earth: Shape, from: [number, number], turn: number, mirror: boolean, out: Float32Array): void {
  const l = laid({ at: [0, 0], from, turn, mirror }, EARTH_KM);
  for (let r = 0, o = 0; r < RINGS.length; r++) for (let q = 0; q < SPOKES; q++, o += KINDS) {
    const a = (2 * Math.PI * q) / SPOKES;
    earthOf(l, RINGS[r] * Math.cos(a), RINGS[r] * Math.sin(a), spotDir);
    spotOf(earth, spotDir, out, o);
  }
}

/** Whether a real place lies by a real line (within 400 km of one of its points). */
function nearLine(l: BallLine, from: readonly [number, number]): boolean {
  const d = dirOf(from[0], from[1]), far = Math.cos(400 / EARTH_KM);
  for (let i = 0; i < l.n; i += 2) if (l.xyz[3 * i] * d[0] + l.xyz[3 * i + 1] * d[1] + l.xyz[3 * i + 2] * d[2] > far) return true;
  return false;
}

/** The two factors on a piece's plane. */
export function factorsOf(planet: Shape, earth: Shape, l: Laid, land: Float32Array, sea: Float32Array): void {
  const h = (FACTOR_N - 1) / 2, p = new Float64Array(3), e = new Float64Array(3), f = [1, 1];
  for (let j = 0, k = 0; j < FACTOR_N; j++) for (let i = 0; i < FACTOR_N; i++, k++) {
    const x = (i - h) * FACTOR_KM, y = (h - j) * FACTOR_KM;
    fromPlane(l.at, l.radiusKm, x, y, p);
    earthOf(l, x, y, e);
    factorsAt(planet, p, earth, e, f);
    // (No land made more than half again as high, or less than six tenths: farther it looks false close in.)
    land[k] = Math.max(0.6, Math.min(1.5, f[0])); sea[k] = Math.max(0.5, Math.min(2, f[1]));
  }
}

/** What a line through each cell costs: how unlike the two look there, and more where the land is rough (a line shows less on plains, and none under the sea). */
function costOf(old: Float32Array, fresh: Float32Array, must: Uint8Array, n: number, bends: Float32Array, out: Float32Array): void {
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if (must[k] === NONE) { out[k] = 0; continue; }
    const l = i > 0 ? k - 1 : k, r = i < n - 1 ? k + 1 : k, u = j > 0 ? k - n : k, d = j < n - 1 ? k + n : k;
    const a = old[k], b = fresh[k];
    const ra = a > 0 ? Math.abs(old[r] - old[l]) + Math.abs(old[d] - old[u]) : 0, rb = b > 0 ? Math.abs(fresh[r] - fresh[l]) + Math.abs(fresh[d] - fresh[u]) : 0;
    out[k] = (Math.abs(seen(a) - seen(b)) + 0.12 * Math.sqrt(ra + rb) + (a > 0 || b > 0 ? 0.4 : 0.05)) * bends[k];
  }
}

/** Where two places differ alike all over, the cheapest line would run dead straight, as no land's edge does: so some ground (spots some 70 and 30 km wide, by lot) costs up to twice as much, some half. */
function bendsOf(n: number, rand: () => number): Float32Array {
  const out = new Float32Array(n * n), e = (t: number) => t * t * (3 - 2 * t);
  for (const [cell, much] of [[7, 1.7], [3, 0.9]]) {
    const m = Math.ceil(n / cell) + 2, g = Float32Array.from({ length: m * m }, () => rand() - 0.5);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const x = i / cell, y = j / cell, a = Math.floor(x), b = Math.floor(y), u = e(x - a), v = e(y - b), o = b * m + a;
      out[k] += much * ((g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + m] * (1 - u) + g[o + m + 1] * u) * v);
    }
  }
  for (let k = 0; k < out.length; k++) out[k] = Math.exp(out[k]);
  return out;
}

/** The cheapest cut found on cells twice as large (each what its four must be), told on the cells themselves. */
function halfCut(n: number, must: Uint8Array, cost: Float32Array): { mine: Uint8Array; total: number } {
  const m = Math.ceil(n / 2), must2 = new Uint8Array(m * m), cost2 = new Float32Array(m * m), mine = new Uint8Array(n * n);
  for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < m; i++, k++) {
    let s = 0, c = 0, fresh = false, old = false;
    for (let q = 0; q < 4; q++) {
      const x = 2 * i + (q & 1), y = 2 * j + (q >> 1);
      if (x >= n || y >= n) continue;
      const o = y * n + x;
      if (must[o] === NONE) continue;
      s += cost[o]; c++;
      if (must[o] === NEW) fresh = true; else if (must[o] === OLD) old = true;
    }
    must2[k] = !c ? NONE : fresh ? NEW : old ? OLD : FREE;
    cost2[k] = c ? (2 * s) / c : 0;
  }
  const r = cheapestCut(m, must2, cost2);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) mine[k] = must[k] === NONE || must[k] === OLD ? 0 : must[k] === NEW ? 1 : r.mine[(j >> 1) * m + (i >> 1)];
  return { mine, total: r.total };
}

/** Whether a piece, as cut, shows ground that one of the pieces near it (`beside`) shows already: more than a hundredth of it. */
function shownNear(l: Laid, mine: Uint8Array, n: number, h: number, beside: Laid[]): boolean {
  const e = new Float64Array(3), p = new Float64Array(2), far = Math.cos((2 * REACH_KM) / EARTH_KM), reach = Math.cos(REACH_KM / EARTH_KM);
  const some = beside.filter((b) => b.from.c[0] * l.from.c[0] + b.from.c[1] * l.from.c[1] + b.from.c[2] * l.from.c[2] > far);
  if (!some.length) return false;
  let all = 0, twice = 0;
  for (let j = 0; j < n; j += 3) for (let i = 0; i < n; i += 3) if (mine[j * n + i]) {
    all++;
    earthOf(l, (i - h) * OWN_KM, (h - j) * OWN_KM, e);
    for (const b of some) {
      if (e[0] * b.from.c[0] + e[1] * b.from.c[1] + e[2] * b.from.c[2] < reach) continue;
      toPlane(b.from, EARTH_KM, e[0], e[1], e[2], p);
      const x = Math.round((b.a * p[0] + b.c * p[1]) / OWN_KM + h), y = Math.round(h - (b.b * p[0] + b.d * p[1]) / OWN_KM);
      if (x >= 0 && y >= 0 && x < n && y < n && b.piece.own[y * n + x] > 127) { twice++; break; }
    }
  }
  return twice > 0.01 * all;
}

/** A place by a planet's line: `km` along it (before its start or past its end: straight on), `off` km to its high side. */
function borderAt(line: RangeLine, km: number, off: number, radiusKm: number, out: V3): void {
  const L = lineKm(line.line), at: V3 = [0, 0, 0], d: V3 = [0, 0, 0], over = km < 0 ? km : km > L ? km - L : 0;
  lineAt(line.line, Math.max(0, Math.min(L, km)), at, d);
  if (over) { const a = over / radiusKm, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const p = at[i], q = d[i]; at[i] = p * c + q * s; d[i] = q * c - p * s; } }
  besideOf(at, d, line.side || 1, off, radiusKm, out);
}

/** Whether a piece, as cut, shows a place known at a glance, or the smooth ice of Greenland or the Antarctic (which is no land's shape). */
function known(l: Laid, mine: Uint8Array, n: number, h: number): boolean {
  const k = knownOf(l, mine, n, h, true);
  return k.ice || k.discs.length > 0;
}
/** The places known at a glance that a piece, as cut, shows: each its middle on the Earth (three numbers) and the cosine of how far it reaches (a fifth number: a single landmark); `first`: the first found is enough. And whether it shows the ice. */
function knownOf(l: Laid, mine: Uint8Array, n: number, h: number, first = false): { ice: boolean; discs: number[][] } {
  const discs: number[][] = [];
  const p = new Float64Array(2), e = new Float64Array(3);
  let some = 0, ice = 0;
  for (let j = 0; j < n; j += 4) for (let i = 0; i < n; i += 4) if (mine[j * n + i]) {
    earthOf(l, (i - h) * OWN_KM, (h - j) * OWN_KM, e);
    some++;
    if (underIce((Math.atan2(e[1], e[0]) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, e[2]))) * 180) / Math.PI)) ice++;
  }
  if (ice > 0.03 * some) return { ice: true, discs };
  const has = (lon: number, lat: number, km: number, share: number): boolean => {
    if (kmBetween([lon, lat], [(Math.atan2(l.from.c[1], l.from.c[0]) * 180) / Math.PI, (Math.asin(l.from.c[2]) * 180) / Math.PI], EARTH_KM) > REACH_KM + km) return false;
    const f = frameAt(lon, lat);
    let on = 0, all = 0;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      if (x * x + y * y > 17) continue;
      fromPlane(f, EARTH_KM, (x * km) / 4, (y * km) / 4, e);
      // (The way back: from the Earth's plane to the piece's.)
      toPlane(l.from, EARTH_KM, e[0], e[1], e[2], p);
      const px = l.a * p[0] + l.c * p[1], py = l.b * p[0] + l.d * p[1], i = Math.round(px / OWN_KM + h), j = Math.round(h - py / OWN_KM);
      all++;
      if (i >= 0 && j >= 0 && i < n && j < n && mine[j * n + i]) on++;
    }
    return on / all > share;
  };
  const note = (lon: number, lat: number, km: number) => { const c = frameAt(lon, lat).c; discs.push([c[0], c[1], c[2], Math.cos((1.05 * km) / EARTH_KM)]); };
  for (const [, lon, lat, km] of OUTLINES) if (has(lon, lat, km, OUTLINE_SHARE)) { note(lon, lat, km); if (first) return { ice: false, discs }; }
  if (!l.piece.mirror && Math.cos(l.piece.turn) > Math.cos(UPRIGHT)) for (const [, lon, lat, km] of LESSER) if (has(lon, lat, km, OUTLINE_SHARE)) { note(lon, lat, km); if (first) return { ice: false, discs }; }
  for (const [, lon, lat, km] of LANDMARKS) if (has(lon, lat, km, LANDMARK_SHARE)) { note(lon, lat, km); discs[discs.length - 1].push(1); if (first) return { ice: false, discs }; }
  return { ice: false, discs };
}
