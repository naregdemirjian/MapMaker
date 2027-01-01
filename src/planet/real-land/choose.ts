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
import { layHeights, type Cells, type EarthRaster, type Finder, type Recipe } from './lay.ts';
import { earthOf, frameAt, fromPlane, kmBetween, laid, toPlane, EARTH_KM, FACTOR_KM, FACTOR_N, OWN_KM, OWN_N, REACH_KM, type Frame, type Laid, type Piece } from './pieces.ts';
import { lonLatOf, type V3 } from '../detail/cube.ts';
import { rangeLinesOf, LESSER_STRENGTH, type PlanetCauses } from './causes.ts';
import { markCore, meanAlong, middleOf, pieceOf, runsFor, spotsAlong, turnAlong, type Run } from './guide.ts';
import { lineAt, lineKm, realRanges, RANGE, type Range } from './ranges.ts';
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
}
/** What was chosen, for a look at it. */
export interface Chosen { at: [number, number]; from: [number, number]; turn: number; mirror: boolean; match: number; meet: number; cut: number; tries: number; land: [number, number]; /** The real range it is a stretch of, where it was laid along one of the planet's lines. */ range?: string }

const mulberry = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Heights on a scale on which a difference of 1 looks about the same anywhere: land by the root of its height, the sea much less, a step between them. */
const seen = (h: number) => (h > 0 ? 3 + Math.sqrt(h) : -3 - 0.25 * Math.sqrt(-h));

/** A place's plane as cells to lay (`n` × `n` of `km`, its middle in the middle). */
export function planeCells(f: Frame, radiusKm: number, n: number, km: number): Cells {
  const h = (n - 1) / 2;
  return { width: n, height: n, km, dir: (i, j, out) => fromPlane(f, radiusKm, (i - h) * km, (h - j) * km, out) };
}

/** The Earth's places a piece can be taken from, described; and how the Earth looks at every place (`seen` of its heights, about 12 km a cell). */
export interface Library { places: Array<[number, number]>; about: Float32Array; /** Its rings' means (which no turning changes). */ rings: Float32Array; land: Float32Array; looks: CubeMap; /** The real ranges, by their causes (ranges.ts). */ ranges: Range[] }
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
  return { places, about: A, rings: R, land: Float32Array.from(land), looks, ranges: realRanges(height, EARTH_KM, earth) };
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
const LIFT: readonly [number, number] = [0.8, 1.4];
const liftFor = (top: number, crest: number) => Math.max(LIFT[0], Math.min(LIFT[1], top / Math.max(1, crest)));
/** No stretch of a real range is laid twice on a planet as a range: not from within this (km) of one laid already. */
const RANGE_AGAIN_KM = 600;
/** How much farther than its own ground (guide.ts) a range's piece reaches every way (km): beyond, the land is chosen as everywhere. */
const STRIP_KM = 180;
/** Beside a planet's ranges its land above this (m, the mean within some 200 km) counts as only `ROOF_MORE` of what is above: a planet's own high land is squarish and without form; the Earth's stands in ranges, with plains of some such height between them and behind. */
const ROOF_M = 1500, ROOF_MORE = 0.35;
/** How far from a great system's line (km) the planet's high land still counts as that system's own. */
const GREAT_BEHIND_KM = 900;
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
  const lines = opts.causes ? rangeLinesOf(opts.causes, planet) : [], spotsOf = lines.map((l) => spotsAlong(l.line)), total = open.size + spotsOf.reduce((s, l) => s + l.length, 0);
  let bare = 0, told = 0;
  const laidPieces: Laid[] = [], used: Array<{ from: [number, number]; at: [number, number]; laid: Laid; run: number }> = [];
  /** How often each real place of the library is on the planet already (a piece from within 850 km of it). */
  const uses = new Uint16Array(lib.places.length), usedAt = (from: readonly [number, number]) => { let s = 0; for (const u of used) if (Math.abs(u.from[1] - from[1]) < 9 && kmBetween(u.from, from as [number, number], EARTH_KM) < 850) s++; return AGAIN_MORE * Math.min(AGAIN_MOST, s); };
  /** How many of the laid pieces are ranges', and the ground that stays theirs (on the cells of `SHAPE_N`). */
  let ranged = 0;
  const core = lines.length ? new Uint8Array(6 * SHAPE_N * SHAPE_N) : null;
  // (A range's piece is a strip along its line, not a whole round: `strip` the ground of all those laid, `mine` of the one being laid.)
  const strip = core ? new Uint8Array(core.length) : null, own1 = core ? new Uint8Array(core.length) : null;
  /** Whose own ground each cell is (the run's number and one; 0: no range's), and the run being laid. */
  const coreOf = core ? new Int16Array(core.length) : null;
  let nowRun = 0;
  const P = new Float32Array(SPOTS * KINDS), PR = new Float32Array(RINGS.length * KINDS), Q = new Float32Array(SPOTS * KINDS);
  const n = OWN_N, h = (n - 1) / 2, G = n * n, must = new Uint8Array(G), cost = new Float32Array(G), old = new Float32Array(G), fresh = new Float32Array(G), dirOfCell = new Float64Array(3 * G);
  const sx = new Float32Array(G), sy = new Float32Array(G), sz = new Float32Array(G), so = new Float32Array(G);
  /** A piece's whole round (to ask of a piece not yet cut whether it could show a known place). */
  const disc = new Uint8Array(G);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) disc[k] = Math.hypot(i - h, j - h) * OWN_KM <= REACH_KM ? 1 : 0;
  const LAB = 2, e3 = new Float64Array(3), px = new Float64Array(2), cr = new Float64Array(2), one = new Float32Array(16);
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
  const lookAt = (at: [number, number], general: boolean): { fresh0: number; shared: number } => {
    const frame = frameAt(...at);
    const around = laidPieces.map((_, i) => i).filter((i) => { const c = laidPieces[i].at.c; return c[0] * frame.c[0] + c[1] * frame.c[1] + c[2] * frame.c[2] > Math.cos(Math.min(Math.PI, (2 * REACH_KM + 60) / R)); });
    const here: Finder = { laid: laidPieces, near: () => around, reachKm: 0 }, plane = planeCells(frame, R, n, OWN_KM), dir: V3 = [0, 0, 0];
    layHeights(here, plane, raster, old, { own });
    let fresh0 = 0, shared = 0;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM, r = Math.hypot(x, y);
      if (r > REACH_KM) { must[k] = NONE; continue; }
      plane.dir(i, j, dir);
      dirOfCell[3 * k] = dir[0]; dirOfCell[3 * k + 1] = dir[1]; dirOfCell[3 * k + 2] = dir[2];
      let there = !wanted(dir), held = false;
      const cell = strip ? ballCell(SHAPE_N, dir) : 0;
      for (let q = 0; q < around.length && !there; q++) { if (around[q] < ranged && !strip![cell]) continue; const l = laidPieces[around[q]]; toPlane(l.at, R, dir[0], dir[1], dir[2], px); there = Math.hypot(px[0], px[1]) <= REACH_KM - RIM_KM; }
      if (general && core && core[ballCell(SHAPE_N, dir)]) for (let q = 0; q < around.length && !held; q++) if (around[q] < ranged) { const l = laidPieces[around[q]]; toPlane(l.at, R, dir[0], dir[1], dir[2], px); held = Math.hypot(px[0], px[1]) <= REACH_KM - RIM_KM; }
      // (D4053: where two ranges meet, the one laid first, of the greater cause, goes on whole; the other ends before its own ground.)
      must[k] = !general && (!own1![cell] || (coreOf![cell] && coreOf![cell] !== nowRun)) ? OLD : !there ? NEW : r > REACH_KM - RIM_KM || held ? OLD : FREE;
      if (must[k] === NEW) fresh0++; else shared++;
    }
    return { fresh0, shared };
  };
  /** A real place laid at a place (`fresh`) and cut against what lies there, on cells twice as large (a tenth of the time, and near enough to tell which comes out best). `lift`: its land all by that one factor (a range's, see `LIFT`); 0: by the planet's own heights from place to place. */
  const cutOf = (at: [number, number], c: Pick<Piece, 'from' | 'turn' | 'mirror'>, bends: Float32Array, lift: number): { l: Laid; mine: Uint8Array; sum: number } => {
    const l = laid({ at, ...c }, R);
    const land = new Float32Array(FACTOR_N * FACTOR_N), sea = new Float32Array(FACTOR_N * FACTOR_N);
    factorsOf(lower, earth, l, land, sea);
    if (lift) land.fill(lift);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      if (must[k] === NONE) { fresh[k] = 0; continue; }
      const x = (i - h) * OWN_KM, y = (h - j) * OWN_KM;
      earthOf(l, x, y, e3);
      const v = real(e3[0], e3[1], e3[2]), fo = Math.round((FACTOR_N - 1) / 2 - y / FACTOR_KM) * FACTOR_N + Math.round(x / FACTOR_KM + (FACTOR_N - 1) / 2);
      fresh[k] = v > 0 ? v * land[fo] : v * sea[fo];
    }
    costOf(old, fresh, must, n, bends, cost);
    const { mine, total: sum } = halfCut(n, must, cost);
    return { l, mine, sum };
  };
  /** A tried piece laid for good (after `lookAt` there): cut at the cells themselves, its joins made, and written down. */
  const settle = (at: [number, number], c: Candidate, heights: Float32Array, bends: Float32Array, lift: number, run: number, note: Pick<Chosen, 'cut' | 'tries'> & { land: number; range?: string }): void => {
    costOf(old, heights, must, n, bends, cost);
    const mine = cheapestCut(n, must, cost).mine;
    const piece: Piece = { at, from: c.from, turn: c.turn, mirror: c.mirror, own: new Uint8Array(G), land: new Float32Array(FACTOR_N * FACTOR_N), sea: new Float32Array(FACTOR_N * FACTOR_N) };
    factorsOf(lower, earth, laid(piece, R), piece.land, piece.sea);
    if (lift) piece.land.fill(lift);
    const mask = Float32Array.from(mine, (v, k) => (must[k] === NONE ? nearestOf(mine, must, n, k) : v)), soft = bell(mask, n, 1.2);
    fadeAtSea(soft, mask, old, heights, must, n);
    sinkAtShores(soft, mask, mine, old, heights, must, n);
    let sumL = 0, sumN = 0;
    for (let k = 0; k < G; k++) { piece.own[k] = must[k] === NONE ? 0 : Math.round(255 * soft[k]); if (mine[k]) { sumN++; if (heights[k] > 0) sumL++; } }
    // (At its rim, where others lie: nothing of it, so that no edge is left.)
    for (let k = 0; k < G; k++) if (must[k] === OLD && soft[k] < 0.01) piece.own[k] = 0;
    recipe.pieces.push(piece); laidPieces.push(laid(piece, R)); used.push({ from: c.from, at, laid: laidPieces[laidPieces.length - 1], run });
    for (let i = 0; i < lib.places.length; i++) { const f = lib.places[i]; if (Math.abs(f[1] - c.from[1]) < 9 && kmBetween(f, c.from, EARTH_KM) < 850) uses[i]++; }
    chosen.push({ at, from: c.from, turn: c.turn, mirror: c.mirror, match: c.match, meet: c.meet, cut: note.cut, tries: note.tries, land: [sumL / Math.max(1, sumN), note.land], ...(note.range ? { range: note.range } : {}) });
  };

  // (Where a planet has lines, its high land is its ranges' business: the land beside them is sought and laid lower, see `ROOF_M`.)
  // (D4053: but by the lines of a great system the broad high land behind the range is the cause's own, as Tibet is the Himalaya's: there the land is sought as high as the planet has it, up to the Earth's highest.)
  const behind = new Uint8Array(planet.high.length);
  { const ws = ballCells(SHAPE_WIDE).dirs, far = Math.cos(GREAT_BEHIND_KM / R); for (const l of lines) if (l.great) for (let k = 0; k < behind.length; k++) { if (behind[k] || !(planet.high[k] > ROOF_M)) continue; for (let i = 0; i < l.line.n; i += 2) if (l.line.xyz[3 * i] * ws[3 * k] + l.line.xyz[3 * i + 1] * ws[3 * k + 1] + l.line.xyz[3 * i + 2] * ws[3 * k + 2] > far) { behind[k] = 1; break; } } }
  const lower: Shape = lines.length ? { ...planet, high: planet.high.map((v, k) => (behind[k] ? Math.min(v, TOP_MOST) : v > ROOF_M ? ROOF_M + ROOF_MORE * (v - ROOF_M) : v)) } : planet;
  // Ranges first: along each of the planet's lines that a range belongs on, the one with the greatest cause first, real ranges of a like cause.
  for (let li = 0, run = 0; li < lines.length; li++) {
    const line = lines[li], spots = spotsOf[li], L = lineKm(line.line), half = L / spots.length / 2, lot = mulberry(opts.seed * 7919 + 4001 + 613 * li), spot: V3 = [0, 0, 0], arc = line.kind === RANGE.arc;
    // What each place asks for: the size of its cause, how high its land is to stand and how broad (see `topFor`, `LESSER_MOST`).
    const wants = spots.map((s) => {
      let strength = meanAlong(line.strength, line.line, s - half, s + half), own = meanAlong(line.across.top, line.line, s - half, s + half), wide = meanAlong(line.across.wide, line.line, s - half, s + half);
      if (!line.great) { strength = Math.min(strength, LESSER_MOST.strength); own = Math.min(own, LESSER_MOST.top); wide = Math.min(wide, LESSER_MOST.wide); }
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
      if (core![ballCell(SHAPE_N, spot)] || (opts.only && !opts.only(...first)) || lookAt(first, false).fresh0 < 0.1 * G) { opts.tell?.(`line ${li} (kind ${line.kind}), place ${k}: taken already`); k++; continue; }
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
          s += (CAUSE + (real.strength[i] > w.strength ? CAUSE_OVER : 0)) * (w.strength - real.strength[i]) ** 2 + (RANGE_HIGH * (Math.sqrt(liftFor(w.top, top) * top) - Math.sqrt(w.top)) ** 2) / 81 + BROAD * ((w.wide - wide) / 700) ** 2;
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
        for (let j = 0; j < r.count; j++) { const c = pieceOf(r, lib.ranges[r.range], line, spots[k + j], spots[k], R); describeTurned(earth, c.from, c.turn, c.mirror, Q); s += outline * unlikeShore(aboutAt(k + j, r.offP).P, Q); if (arc) { const crest = crestAt(earth, c.from), w = wants[k + j]; s += (RANGE_HIGH * (Math.sqrt(liftFor(w.top, crest) * crest) - Math.sqrt(w.top)) ** 2) / 81; } }
        return s / r.count;
      };
      /** (What counts against a run for the real ground of it that the planet shows already.) */
      const seenBefore = (r: Run): number => { let s = 0; for (let j = 0; j < r.count; j++) s += usedAt(pieceOf(r, lib.ranges[r.range], line, spots[k + j], spots[k], R).from); return s / r.count; };
      // (By their causes first: only the better of them are looked at for their land and sea, which takes long.)
      const causeOf = new Map<Run, number>(), fits = (r: Run) => r.cost - (causeOf.get(r) ?? 0);
      for (const r of runs) { const c = byCause(r); causeOf.set(r, c); r.cost += c; }
      runs.sort((a, b) => a.cost - b.cost);
      runs.length = Math.min(runs.length, 900);
      for (const r of runs) r.cost += byShore(r) + seenBefore(r);
      runs.sort((a, b) => a.cost - b.cost);
      // The best of them moved nearer to their line or farther from it, each to where its shore fits the planet's best.
      // (Of those that may be laid at all by what is known beforehand: no real place twice near itself, no stretch of a real range twice, none left out. No more than six of one real range, so that others are tried where it cannot be laid.)
      const few: Run[] = [], per = new Map<number, number>();
      const twice = (c: { at: [number, number]; from: [number, number] }) => used.some((u) => u.run !== run && Math.abs(u.from[1] - c.from[1]) < 9 && ((kmBetween(u.from, c.from, EARTH_KM) < 850 && kmBetween(u.at, c.at, R) < AGAIN_KM) || (u.run >= 0 && kmBetween(u.from, c.from, EARTH_KM) < RANGE_AGAIN_KM)));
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
        for (let j = 0; j < row.length; j++) {
          const { c, beside } = row[j];
          stripAt(k + j, r.core);
          if (lookAt(c.at, false).fresh0 < 0.1 * G) { opts.tell?.(`      no room for piece ${j} of ${realRange.name}`); break; }
          // (Land that stands as high as the Earth's highest is not lifted.)
          const there = realAt(realRange, r.start + r.travel * (spots[k + j] - spots[k]), c.from), bends = bendsOf(n, lot), lift = arc ? liftFor(wants[k + j].top, there.top) : Math.min(liftFor(wants[k + j].top, there.top), Math.max(1, TOP_MOST / Math.max(1, there.top))), { l, mine, sum } = cutOf(c.at, c, bends, lift);
          tries++;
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
        if (laidHere) { how = ` at ${r.cost.toFixed(2)} (its cause, land, breadth:${how}; own ground ${r.core[0].toFixed(0)} to ${r.core[1].toFixed(0)} km)`; break; }
      }
      const w = wants[k];
      opts.tell?.(`line ${li} (kind ${line.kind}, ${Math.round(L)} km${line.great ? ', great' : ''}), place ${k}, asks ${w.strength.toFixed(2)}, ${w.top.toFixed(0)} m, ${w.wide.toFixed(0)} km: ${laidHere ? `${laidHere} of ${name}${how}` : `none (the best ${few[0] ? `${lib.ranges[few[0].range].name} at ${few[0].cost.toFixed(2)}` : runs[0] ? `${lib.ranges[runs[0].range].name} at ${runs[0].cost.toFixed(2)}, not to be laid` : 'none'}, ${tries} tried)`}`);
      run++;
      k += Math.max(1, laidHere);
    }
  }
  ranged = laidPieces.length;

  while (open.size) {
    await opts.rest?.();
    opts.onProgress?.(total - open.size, total);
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
    // What lies there already, on the piece's own plane.
    const { fresh0, shared } = lookAt(at, true);
    if (!fresh0) continue;
    // No real place twice near itself.
    const beside = used.filter((u) => kmBetween(u.at, at, R) < AGAIN_KM), refused: Array<[number, number]> = [];
    const again = (from: [number, number]) => closeTo(refused, from, 400) || beside.some((u) => Math.abs(u.from[1] - from[1]) < 9 && kmBetween(u.from, from, EARTH_KM) < 850);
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
        const pen = AGAIN_MORE * Math.min(AGAIN_MOST, uses[i]);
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
function fadeAtSea(soft: Float32Array, mask: Float32Array, old: Float32Array, fresh: Float32Array, must: Uint8Array, n: number): void {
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
    const rim = (REACH_KM - RIM_KM) / OWN_KM - Math.hypot(i - h, j - h), room = must[k] === NEW ? 1 : Math.max(0, Math.min(1, rim / 8));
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
function sinkAtShores(soft: Float32Array, mask: Float32Array, mine: Uint8Array, old: Float32Array, fresh: Float32Array, must: Uint8Array, n: number): void {
  const h = (n - 1) / 2, near = new Float32Array(n * n);
  let any = false;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const q = j * n + i;
    if (must[q] === NONE || old[q] > 0 === fresh[q] > 0 || (mine[q] === mine[q + 1] && mine[q] === mine[q + n] && mine[q] === mine[q - 1] && mine[q] === mine[q - n])) continue;
    any = true;
    for (let b = Math.max(0, j - SINK_NEAR); b <= Math.min(n - 1, j + SINK_NEAR); b++) for (let a = Math.max(0, i - SINK_NEAR); a <= Math.min(n - 1, i + SINK_NEAR); a++) if ((a - i) ** 2 + (b - j) ** 2 <= SINK_NEAR ** 2) near[b * n + a] = 1;
  }
  if (!any) return;
  const wide = bell(mask, n, SINK), much = bell(near, n, 2.5);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if (must[k] === NONE || must[k] === OLD) continue;
    const rim = (REACH_KM - RIM_KM) / OWN_KM - Math.hypot(i - h, j - h), room = must[k] === NEW ? 1 : Math.max(0, Math.min(1, rim / 8));
    soft[k] += (wide[k] - soft[k]) * much[k] * room;
  }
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

/** Whether a piece, as cut, shows a place known at a glance, or the smooth ice of Greenland or the Antarctic (which is no land's shape). */
function known(l: Laid, mine: Uint8Array, n: number, h: number): boolean {
  const p = new Float64Array(2), e = new Float64Array(3);
  let some = 0, ice = 0;
  for (let j = 0; j < n; j += 4) for (let i = 0; i < n; i += 4) if (mine[j * n + i]) {
    earthOf(l, (i - h) * OWN_KM, (h - j) * OWN_KM, e);
    some++;
    if (underIce((Math.atan2(e[1], e[0]) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, e[2]))) * 180) / Math.PI)) ice++;
  }
  if (ice > 0.03 * some) return true;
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
  for (const [, lon, lat, km] of OUTLINES) if (has(lon, lat, km, OUTLINE_SHARE)) return true;
  if (!l.piece.mirror && Math.cos(l.piece.turn) > Math.cos(UPRIGHT)) for (const [, lon, lat, km] of LESSER) if (has(lon, lat, km, OUTLINE_SHARE)) return true;
  for (const [, lon, lat, km] of LANDMARKS) if (has(lon, lat, km, LANDMARK_SHARE)) return true;
  return false;
}
