// A planet's relief at about 5 km (the Planet Studio's overhaul, Stage 2 step 12, D276): what each place is, from the
// planet's own history (its foundation's heights, today's plate boundaries and volcanoes, the rock at its surface),
// worn by the landscape model (lem.ts).
//
// What a place gives the model:
//  - its height at the start: the foundation's, read smoothly between its cells; where the sea lies over continental
//    crust, a shelf (the foundation's smooth slope to the deep sea made shallow near the coast and steep beyond); the
//    crust's grain (blocks standing a little higher or lower, at 50 to 400 km, as much as the rock says: old mountain
//    roots most, platforms and shelves least, the deep ocean floor none); and its volcanoes' cones;
//  - uplift where the plates make mountains today: along collision belts (in ridges along the belt, some tens of
//    kilometres apart, stronger and weaker along it) and behind trenches where the arcs stand; rifts sink between
//    raised shoulders. How much is held to what keeps each foundation cell's land at its mean height: the
//    foundation's heights are the planet's, the relief only what lies within its cells;
//  - how readily its rock wears (shale and sandstone most, shields least; nothing under an ice sheet), and the water
//    running off it (the foundation's).
//
// The whole planet is worked out first at the coarsest level (about 39 km a cell on an Earth, the cube's six faces at
// once): its great rivers and basins, the same everywhere. The relief at about 5 km is then worked out a tile at a
// time (256 × 256 cells, with a margin round it), from that level's relief and what it cannot hold; the tile's edge
// held to it and its great rivers flowing in. Tiles made apart differ a little where they meet, so a band either side
// of each join is blended between them.
//
// For the High quality (D283) the relief at about 2.5 km is worked out the same way from the relief at 5 km (its
// heights blended at its joins, its rivers): each finer level adds only what the level above cannot hold. Close-ups
// (D286) go on the same way, a level at a time, to about 150 m (level 8) where they are viewed; from 1.2 km (level 5)
// the level above is first smoothed a little, so that its one-cell valleys are read as valleys, not as rows of pits.
import { T, faceCells, faceDir, faceOf, faceAB, cellA, cellB, colOf, rowOf, cellMetres, type V3 } from './cube.ts';
import type { ErodeGraph } from './erode.ts';
import { Lem, type LemInput, type LemParams } from './lem.ts';
import { rasterAt, underIce, seedNoise, placeHash, steepest, type Raster, type TileData } from './levels.ts';
import { meshAt, type Mesh } from '../mesh/icosphere.ts';
import { walkNearest } from '../tectonics/plates.ts';
import { LINE, POINT } from '../tectonics/features.ts';
import { ROCK } from '../tectonics/rocks.ts';

/** The relief's level (about 5 km a cell on an Earth): the planet's map. */
export const RELIEF = 3;
/** The High quality's level (about 2.5 km a cell on an Earth, D283): the relief refined. */
export const HIGH = 4;
/** Close-ups (D286): the first level made only where it is viewed (about 1.2 km a cell on an Earth), and the finest (about 150 m). */
export const CLOSE = 5, CLOSEST = 8;
/** Cells of margin round a relief tile while it is worked out, and of the band either side of a join that is blended. */
export const RMARGIN = 32, BAND = 12;
/** The domain a relief tile is worked out on. */
export const RDOMAIN = T + 2 * RMARGIN;
/** What a relief tile keeps: the tile and the band beyond each edge. */
export const KEPT = T + 2 * BAND;

/** What the relief reads of a planet. */
export interface ReliefSource {
  radiusKm: number;
  /** A world with no sea. */
  noSea: boolean;
  /** The foundation: its mesh level, heights against the sea (m), rock at the surface, continental crust (1) or not. */
  meshLevel: number;
  heights: ArrayLike<number>;
  rock: ArrayLike<number>;
  continental: ArrayLike<number>;
  /** Water running off (m a year) and ice sheets' thickness (m), as pictures of the whole planet. */
  runoff: Raster;
  ice: Raster;
  /** Today's plate boundaries (lines) and volcanoes (points), as the features stage has them. */
  lines: { start: ArrayLike<number>; xyz: ArrayLike<number>; kind: ArrayLike<number>; side: ArrayLike<number>; slabAge: ArrayLike<number> };
  points: { xyz: ArrayLike<number>; kind: ArrayLike<number>; age: ArrayLike<number>; size?: ArrayLike<number> };
}

/**
 * The model's settings at a level, from the cells' size there: steps, years a step, the share of the span the sea
 * stands low, the drainage below which water cuts no valley of its own (m²; CHANNEL_AREA if not given), and how much
 * of a cell's slope creep wears in a step (CREEP if not given); and whether the crust's blocks move during the run
 * (D296: at the two levels whose long spans make the land's shapes; finer levels refine what those made in spans too
 * short for wear to keep pace with the fastest blocks, and would raise them a second time).
 */
export interface ReliefSettings { steps: number; dt: number; lowstand: number; channelArea?: number; creep?: number; blocks?: boolean }
export const SETTINGS: Record<number, ReliefSettings> = {
  // (The coarsest level: the longest span, the great rivers and basins. The relief's level: from it, shorter. High's,
  // D283: from the relief's, half its span in half its steps, valleys of their own from half the drainage: as the
  // Earth's ground gets steeper from 5 to 2.5 km, measured.)
  0: { steps: 40, dt: 3.75e5, lowstand: 0, blocks: true },
  // (D343: at the relief's level a stream cuts a valley of its own from 200 km² of drainage, eight cells' worth; 800
  // before, when only rivers with 32 cells behind them cut and the land between them kept the round shapes it
  // started with. Measured on the real Earth's land through the relief: the land's ups and downs under 20 km across
  // were 35 m where the Earth's are 61, now 46; from 40 km up they were the Earth's and are.)
  [RELIEF]: { steps: 40, dt: 2e5, lowstand: 0.25, blocks: true, channelArea: 2e8 },
  [HIGH]: { steps: 20, dt: 2e5, lowstand: 0.25, channelArea: 4e8 },
  // (Close-ups, D286, each level against the Earth's Terrain Tiles at its cells' size, in rugged highlands, mountains,
  // coasts and plains: valleys of their own from about ten cells' drainage; at 600 m and finer twice the steps, and
  // the span 2 million years (1 million at 150 m), or the land stays smoother than the Earth's; soil creep twice as
  // strong, or slopes crowd against the steepest the ground stands where the Earth's spread below it.)
  [CLOSE]: { steps: 10, dt: 2e5, lowstand: 0.25, channelArea: 1.5e7, creep: 0.064 },
  6: { steps: 20, dt: 1e5, lowstand: 0.25, channelArea: 3.7e6, creep: 0.064 },
  7: { steps: 20, dt: 1e5, lowstand: 0.25, channelArea: 9.3e5, creep: 0.064 },
  [CLOSEST]: { steps: 20, dt: 5e4, lowstand: 0.25, channelArea: 2.3e5, creep: 0.064 },
};
/** Erodibility at the base (for water in m³ a year), the water's power, how readily what is carried settles. */
const KBASE = 3e-6, M = 0.5, G = 1;
/** Drainage below which water cuts no valley of its own, where a level sets none (m²: the coarsest level, whose every cell holds more). */
const CHANNEL_AREA = 8e8;
/** Creep: how much of a cell's slope wears in a step (D dt / dx²). */
const CREEP = 0.032;
/** The share of what is worn away the crust gives back. */
const ISO = 0.8;
/** How much the grain stands up or down on a shelf beyond the rock's own (m): drowned land, hills and hollows. */
const SHELF_GRAIN = 120;
/** The sea's level in the glacial times (m), and how much of the span they last. */
const LOW_SEA = -120;

/**
 * (D296) The crust's own shapes, set against the Earth as the test planet (docs/research/planet-realism/scripts/stage2,
 * whose bench tries others: `TRIAL='name=value,…'`).
 *  - The grain the land starts with: how much it stands (`grain`, times the rock's own), from what size of block
 *    down (`grainTop`, m), each size half the one before and `grainFall` times as strong, in `grainOctaves` sizes;
 *    the shelves' (`shelfGrain`, times); and how readily rock wears (`k`, times).
 *  - The blocks' movement: the same pattern rising and sinking all through the run, `blockRate` metres a year where
 *    the pattern is strongest on the most rugged rock; faster on high ground (1 + (height / `blockHigh`)^`blockPow`
 *    times, at most 1 + `blockCap`), over an arc (1 + `blockArc` times) and in a collision belt (1 + `blockCol`).
 *  - `arcGap`, `arcVary` (D321): how far behind its trench an arc stands (m), and by what share of that it is nearer
 *    and farther along the trench (0: by the slab's dip, as before).
 *  - `seaRidge`: how high the ridge stands where the plates make mountains under the sea (m, at its mean crest).
 *  - `arcRidge` (D328): an island arc's ridge under the sea, times `seaRidge`. On the Earth the crest of an arc out
 *    at sea stands 1,600 to 2,900 m above the mean height of the 240 km round it (nine arcs, the Marianas to the
 *    Aleutians); at 1 ours stood 800 m above it, and the Earth's own arcs through the relief kept 14 of their 51
 *    islands (at 2: 28; the Aleutians, the Kurils and Tonga are rows of islands again).
 *  - `mend` (D308): making the cells' means right shuts no hollows (0: as before D308, when it did).
 *  - `blockLow` (D311, D313): the blocks move in full only from this height up (m) and not at all at the sea's
 *    level: low ground by the sea is built of what rivers and the sea lay down and plane off, and does not founder
 *    or rise in blocks. Moving there too they made the coasts lumpy (capes and bays that are on no map: the real
 *    Earth's land through the relief showed it) and broke the great river basins up. 0: as before, everywhere.
 *  - `drown0`, `drown1`, `drownTop` (D312, D313): while the sea stands low at the end of the run a river cuts its
 *    cell below today's sea only from `drown0` m³/s of water (in full from `drown1`; at 5 km cells, by the cell's
 *    area at others); a smaller one no lower than `drownTop` m over today's sea. A cell is kilometres wide and a
 *    small stream's valley is not: before, every stream's mouth was flooded when the sea came back, a bay at each
 *    of a row of streams (the scalloped coasts the user reported). `drown1` 0: as before, every stream.
 *  - `hotFlat`, `hotWear`, `hotWearMin`, `hotSink`, `hotNear`, `hotFar`, `hotScatter`, `hotWide` (D333): a
 *    hotspot's volcano on the sea floor. Under water it is built as before, `hotWide` times as far round (the run
 *    spreads an island's land: what it wears off settles round it); what stands above the sea has a shield's
 *    gentle slopes (`hotFlat` of the height the cone would have: lava that flows on land runs far, under water it
 *    piles up steeply) and is cut back with age (to exp(−age / `hotWear` Myr), no lower than `hotWearMin`); the
 *    whole volcano sinks by up to `hotSink` m as its plate carries it off the plume's swell (not at all within
 *    `hotNear` m of a plume that builds now, in full from `hotFar`); and it stands up to `hotScatter` m from the
 *    plume's track. `hotFlat` 0: as before (every volcano on the track, worn to the sea's surface after 3 Myr
 *    wherever it is), when the islands stood four times as high as the Earth's and twice as large, 1.6 to a
 *    chain. Volcanoes on the land's side are as before.
 *  - For the bench only, 1 as the app has them: `lowstand` (how long the sea stands low, times), and at the
 *    relief's level alone `channel` (the drainage from which water cuts a valley of its own, times: 4 is the relief
 *    before D343) and `creep` (the slopes' creep, times). Tried and not kept: D309 to D312; a quarter of the creep, D343.
 *  - `shortcut` (D345): 0 puts a tile wholly under deep sea through the erosion's steps all the same (for the test
 *    that the shortcut changes nothing).
 *  - `peakMost` (D350): no block of the crust and no range's ridge is raised once it stands this many metres above
 *    the foundation's height there, and no block sinks once it lies as far below (0: without limit, as before).
 *    Blocks on high ground move four times as fast, and one that sank went on sinking all through the run while the
 *    land beside it was raised to keep the foundation cell's mean: cones 100 km wide, 10 to 27 km high (37 places
 *    above 9 km on one planet; the Earth's own land through the relief had peaks of 10.8 km at the Himalaya's east
 *    end and 9.9 km in Peru). On the Earth, at 10 km a pixel, no land stands more than 3.3 km above the mean of
 *    the 240 km round it.
 *  - `blockSink` (D350): no block sinks on once the land of its cell of the foundation has lost this many metres
 *    of its mean height (in full up to half of that; 0: without limit). Where a cell has no range to make the loss
 *    good, a sinking block took a highland of 2 km down to the sea, and the cell's height was then heaped on the
 *    few cells left above it: a lone peak of 14 km on one planet of 16 and of 10 km on another.
 */
export const TRIAL = { grain: 1, grainTop: 400e3, grainFall: 0.6, grainOctaves: 4, shelfGrain: 1, k: 1, blockRate: 1.25e-4, blockHigh: 1050, blockPow: 3, blockCap: 3, blockArc: 4, blockCol: 0.8, seaRidge: 2000, arcRidge: 2, mend: 1, blockLow: 300, drown0: 1000, drown1: 10000, drownTop: 3, lowstand: 1, channel: 1, creep: 1, arcGap: 140e3, arcVary: 1, hotFlat: 0.33, hotWear: 15, hotWearMin: 0.2, hotSink: 1200, hotNear: 300e3, hotFar: 700e3, hotScatter: 40e3, hotWide: 0.75, shortcut: 1, peakMost: 3000, blockSink: 600 };

/** How readily each rock wears (D276; the Earth's bedrock erodibility runs over about a factor of ten, weak shale to hard shield). */
export const ERODIBLE: Record<number, number> = {
  [ROCK.shale]: 2, [ROCK.sandstone]: 1.5, [ROCK.platform]: 1.3, [ROCK.limestone]: 1, [ROCK.youngMountains]: 0.9, [ROCK.arcVolcanic]: 0.8,
  [ROCK.hotspotVolcanic]: 0.7, [ROCK.floodBasalt]: 0.6, [ROCK.metamorphic]: 0.5, [ROCK.shield]: 0.4, [ROCK.impact]: 1, [ROCK.oceanFloor]: 1, [ROCK.none]: 1,
};
/** How much the crust's grain stands up or down (m), by rock. */
export const GRAIN: Record<number, number> = {
  [ROCK.youngMountains]: 300, [ROCK.metamorphic]: 260, [ROCK.shield]: 200, [ROCK.arcVolcanic]: 220, [ROCK.hotspotVolcanic]: 150, [ROCK.floodBasalt]: 120,
  [ROCK.impact]: 150, [ROCK.sandstone]: 110, [ROCK.limestone]: 90, [ROCK.shale]: 80, [ROCK.platform]: 80, [ROCK.oceanFloor]: 0, [ROCK.none]: 0,
};

// ---------------------------------------------------------------------------------------------------------------
// What each place is.

/**
 * (D321) How far behind its trench an arc stands (m), at `along` metres along the trench: `TRIAL.arcGap` in the
 * middle, nearer and farther by up to `TRIAL.arcVary` of it over some hundreds of km (40 to 280 km). Before, the
 * slab's dip put it 63 to 190 km behind, an old slab's arc nearest. Judged on the Earth's own trenches through our
 * relief, the share of land at 50, 100, 150, 200, 250, 300 km behind a trench at sea: the Earth 5, 13, 15, 17, 15,
 * 21 %; by the dip 8, 10, 4, 5, 8, 15; now 2, 10, 15, 13, 10, 12; and behind a trench under a continent: the Earth 7,
 * 43, 78, 89, 95, 98 %; by the dip 31, 47, 50, 84, 98, 100; now 9, 36, 70, 86, 91, 98. (Farther on the whole, 180 or
 * 200 km in the middle, fits worse: the land comes too late.)
 */
export function arcGapAt(along: number): number {
  return Math.max(40e3, TRIAL.arcGap * (1 + TRIAL.arcVary * noise2(along / 900e3, 0.5, 24)));
}

/** Value noise in a plane, from −1 to 1. */
const hash2 = (i: number, j: number, salt: number) => {
  let x = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(salt, 83492791);
  x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917);
  return ((x ^ (x >>> 16)) >>> 0) / 2147483648 - 1;
};
function noise2(x: number, y: number, salt: number): number {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j, salt), b = hash2(i + 1, j, salt), c = hash2(i, j + 1, salt), d = hash2(i + 1, j + 1, salt);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm2 = (x: number, y: number, salt: number) => 0.65 * noise2(x, y, salt) + 0.35 * noise2(2.1 * x + 5.3, 2.1 * y + 1.7, salt + 1);

/**
 * (D333) A hotspot's volcano at sea. Measured on the Earth (47 hotspots at sea, the yardstick's map at 10 km): 17
 * have islands of 300 km² or more, 2.7 each, all within 600 km of the plume (30 of 45 within 150 km); the islands
 * near the plume are 450 to 1,100 km² (quartiles) and their highest ground on that map 570 to 1,250 m (the highest,
 * Hawaii's, 3,700 m); farther off 600 to 1,600 km² and 300 to 900 m. The planets' stood 1,800 to 4,100 m high (the
 * highest 7,200 m) on some 1,900 km², 1.6 to a chain, nearly all at the plume: every cone stood above the sea as
 * steep as under it, on its plume's track, and was worn to the sea's surface 3 Myr after it was built wherever it
 * was.
 *  - `hotspotAtSea`: what a cone `cone` m high at a place adds where the sea floor lies at `floor` m (under 0):
 *    under water as built; above the sea `TRIAL.hotFlat` of the height it would have, times `wear`; the whole lower
 *    by `sink` m.
 *  - `hotspotWear`: how much of its height above the sea a volcano `age` Myr old has left.
 *  - `hotspotSink`: how far a volcano has sunk that stands `far` m from the nearest plume that builds now (a plume
 *    holds the sea floor up for some hundreds of km round it: the swell; carried off it, the floor and its
 *    volcanoes sink). Hawaii's last large island stands 530 km from the plume, the Canaries' 340 km; none on the
 *    Earth stands beyond 600 km.
 */
export function hotspotAtSea(cone: number, floor: number, wear: number, sink: number): number {
  return Math.max(0, Math.min(cone, -floor) + Math.max(0, floor + cone) * TRIAL.hotFlat * wear - sink);
}
export const hotspotWear = (age: number) => Math.max(TRIAL.hotWearMin, Math.exp(-age / TRIAL.hotWear));
export function hotspotSink(far: number): number {
  const t = Math.max(0, Math.min(1, (far - TRIAL.hotNear) / Math.max(1, TRIAL.hotFar - TRIAL.hotNear)));
  return TRIAL.hotSink * t * t * (3 - 2 * t);
}

/** The cells' places and how to find the cells near a place (for the volcanoes' cones). */
export interface Cells {
  n: number;
  /** Unit vectors, x y z per cell. */
  pos: Float32Array;
  /** Metres across a cell (about). */
  cellM: number;
  /** The cells within `radius` metres of `p`, given to `visit` with their distance (m). */
  near(p: ArrayLike<number>, radius: number, visit: (c: number, d: number) => void): void;
}

/** What the model needs of each cell. */
export interface Fields {
  /** Height to start from (m): the foundation's with its shelf, grain and volcanoes; and the foundation's alone. */
  start: Float32Array;
  base: Float32Array;
  runoff: Float32Array;
  K: Float32Array;
  /** Where the plates make mountains (0 none; about 1 on a belt's crest). */
  belt: Float32Array;
  /** (D296) How the crust's blocks move, in `TRIAL.blockRate`s (under 0 sinking, over 0 rising): the grain's own pattern, as much as its rock's grain stands, more on high ground and where plates meet. */
  block: Float32Array;
  /** The foundation cells (groups) near each cell: its nearest (local index), and spreading weights. */
  group: Int32Array;
  groups: number;
  groupCell: Int32Array;
  spreadIdx: Int32Array;
  spreadW: Float32Array;
}

/** Groups and weights a cell (the foundation cell nearest it and the two rings round it: at most 19). */
export const SPREAD = 19;
/** Each foundation cell with the two rings round it, by mesh level. */
const rings = new Map<number, { start: Int32Array; list: Int32Array }>();
export function ringsOf(mesh: Mesh) {
  let r = rings.get(mesh.level);
  if (r) return r;
  const start = new Int32Array(mesh.n + 1), list: number[] = [], seen = new Set<number>();
  for (let c = 0; c < mesh.n; c++) {
    start[c] = list.length; seen.clear(); seen.add(c); list.push(c);
    for (let e = mesh.nbrStart[c]; e < mesh.nbrStart[c + 1]; e++) {
      const a = mesh.nbr[e];
      if (!seen.has(a)) { seen.add(a); list.push(a); }
      for (let e2 = mesh.nbrStart[a]; e2 < mesh.nbrStart[a + 1]; e2++) { const b = mesh.nbr[e2]; if (!seen.has(b)) { seen.add(b); list.push(b); } }
    }
  }
  start[mesh.n] = list.length;
  r = { start, list: Int32Array.from(list) };
  rings.set(mesh.level, r);
  return r;
}

/** A line's segments near some cells: for each, its ends (unit vectors), how far along its line it starts (m), and the line's index. */
interface Seg { ax: number; ay: number; az: number; bx: number; by: number; bz: number; run: number; len: number; line: number }

function segmentsOf(src: ReliefSource, kind: number): Seg[] {
  const { start, xyz, kind: kinds } = src.lines, R = src.radiusKm * 1000, out: Seg[] = [];
  for (let l = 0; l + 1 < start.length; l++) {
    if (kinds[l] !== kind) continue;
    let run = 0;
    for (let k = start[l]; k + 1 < start[l + 1]; k++) {
      const ax = xyz[3 * k], ay = xyz[3 * k + 1], az = xyz[3 * k + 2], bx = xyz[3 * k + 3], by = xyz[3 * k + 4], bz = xyz[3 * k + 5];
      const len = Math.hypot(bx - ax, by - ay, bz - az) * R;
      out.push({ ax, ay, az, bx, by, bz, run, len, line: l });
      run += len;
    }
  }
  return out;
}

/**
 * For each cell, the nearest point of the segments: its distance (m), how far along its line (m, each line its own
 * start, far apart), on which side (1 left of the way along, −1 right) and the line's index. Cells are taken in
 * blocks of `blocks[b]` cell indices with a centre and an angular radius, and only segments that can be within
 * `reach` metres of a block are looked at.
 */
function nearestSegments(segs: Seg[], cells: Cells, blocks: Array<{ ids: Int32Array; c: V3; rad: number }>, reach: number, R: number) {
  const n = cells.n, dist = new Float32Array(n).fill(1e12), along = new Float32Array(n), side = new Int8Array(n), line = new Int32Array(n).fill(-1);
  if (!segs.length) return { dist, along, side, line };
  const pos = cells.pos;
  for (const b of blocks) {
    const lim = Math.cos(Math.min(Math.PI, b.rad + reach / R + 0.02));
    const near = segs.filter((s) => s.ax * b.c[0] + s.ay * b.c[1] + s.az * b.c[2] > lim || s.bx * b.c[0] + s.by * b.c[1] + s.bz * b.c[2] > lim);
    if (!near.length) continue;
    for (let q = 0; q < b.ids.length; q++) {
      const c = b.ids[q], px = pos[3 * c], py = pos[3 * c + 1], pz = pos[3 * c + 2];
      let best = Infinity, bs: Seg | null = null, bt = 0;
      for (const s of near) {
        const dx = s.bx - s.ax, dy = s.by - s.ay, dz = s.bz - s.az, l2 = dx * dx + dy * dy + dz * dz;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy + (pz - s.az) * dz) / l2)) : 0;
        const ex = px - (s.ax + t * dx), ey = py - (s.ay + t * dy), ez = pz - (s.az + t * dz), d2 = ex * ex + ey * ey + ez * ez;
        if (d2 < best) { best = d2; bs = s; bt = t; }
      }
      if (!bs) continue;
      dist[c] = Math.sqrt(best) * R;
      along[c] = bs.line * 1e8 + bs.run + bt * bs.len;
      // (Left of the way along: on the side of the plane through the segment that its normal a × b points to.)
      const nx = bs.ay * bs.bz - bs.az * bs.by, ny = bs.az * bs.bx - bs.ax * bs.bz, nz = bs.ax * bs.by - bs.ay * bs.bx;
      side[c] = px * nx + py * ny + pz * nz >= 0 ? 1 : -1;
      line[c] = bs.line;
    }
  }
  return { dist, along, side, line };
}

/**
 * What each of `cells` is (see the file's head). (D389) `startOnly`: the start alone (a finer level's window,
 * `windowStart`), the same to the last bit as with all the rest; nothing else is worked out, and the rest comes back
 * empty.
 */
export function fieldsOf(src: ReliefSource, cells: Cells, blocks: Array<{ ids: Int32Array; c: V3; rad: number }>, startOnly = false): Fields {
  const mesh = meshAt(src.meshLevel), n = cells.n, R = src.radiusKm * 1000, pos = cells.pos;
  const spacing = Math.sqrt((4 * Math.PI) / mesh.n), sigma = 0.6 * spacing;
  // (For the start alone, no room for what only the rest needs.)
  const all = !startOnly, na = all ? n : 0;
  const base = new Float32Array(n), start = new Float32Array(n), runoff = new Float32Array(na), K = new Float32Array(na), belt = new Float32Array(na);
  const cont = new Float32Array(n), grainAmp = new Float32Array(n), group = new Int32Array(na), block = new Float32Array(na);
  const spreadIdx = new Int32Array(SPREAD * na), spreadW = new Float32Array(SPREAD * na);
  // (D389) Each foundation cell's group, numbered as they are first met, kept by the cell's index in the mesh
  // (−1: not met yet): a Map before, the same numbers more slowly. (None for the start alone, which has no groups.)
  const local = new Int32Array(all ? mesh.n : 0).fill(-1), groupCell: number[] = [];
  const localOf = (m: number) => { let g = local[m]; if (g < 0) { g = groupCell.length; local[m] = g; groupCell.push(m); } return g; };
  // The foundation read smoothly: each cell's nearest foundation cell and the two rings round it, by Gaussian weights
  // (also how a foundation cell's value is spread to the cells round it).
  const { start: rs, list: rl } = ringsOf(mesh), inv = 1 / (sigma * sigma);
  let hint = 0;
  for (let c = 0; c < n; c++) {
    const x = pos[3 * c], y = pos[3 * c + 1], z = pos[3 * c + 2];
    hint = walkNearest(mesh, x, y, z, hint);
    if (!all) {
      // (D389) For the start alone: the same weights, without what only the rest needs. (A loop of its own: one
      // loop for both made all the rest slower.)
      let sw = 0, sh = 0, sc = 0, sg = 0;
      for (let e = rs[hint]; e < rs[hint + 1]; e++) {
        const m = rl[e], d = Math.acos(Math.max(-1, Math.min(1, x * mesh.xyz[3 * m] + y * mesh.xyz[3 * m + 1] + z * mesh.xyz[3 * m + 2])));
        const w = Math.exp(-d * d * inv);
        sw += w; sh += w * src.heights[m]; sc += w * (src.continental[m] ? 1 : 0); sg += w * (GRAIN[src.rock[m]] ?? 80);
      }
      base[c] = sh / sw; cont[c] = sc / sw; grainAmp[c] = sg / sw;
      continue;
    }
    group[c] = localOf(hint);
    let sw = 0, sh = 0, sc = 0, sk = 0, sg = 0, q = 0;
    for (let e = rs[hint]; e < rs[hint + 1]; e++, q++) {
      const m = rl[e], d = Math.acos(Math.max(-1, Math.min(1, x * mesh.xyz[3 * m] + y * mesh.xyz[3 * m + 1] + z * mesh.xyz[3 * m + 2])));
      const w = Math.exp(-d * d * inv);
      sw += w; sh += w * src.heights[m]; sc += w * (src.continental[m] ? 1 : 0);
      sk += w * (ERODIBLE[src.rock[m]] ?? 1); sg += w * (GRAIN[src.rock[m]] ?? 80);
      spreadIdx[c * SPREAD + q] = localOf(m); spreadW[c * SPREAD + q] = w;
    }
    for (let k = c * SPREAD; k < c * SPREAD + q; k++) spreadW[k] /= sw;
    base[c] = sh / sw; cont[c] = sc / sw; K[c] = KBASE * TRIAL.k * (sk / sw); grainAmp[c] = sg / sw;
    const p = [x, y, z];
    runoff[c] = Math.max(0, rasterAt(src.runoff, p));
    K[c] *= underIce(rasterAt(src.ice, p));
  }
  // Today's plate boundaries: collision belts, trenches with their arcs, rifts.
  const col = nearestSegments(segmentsOf(src, LINE.collision), cells, blocks, 300e3, R);
  const tre = nearestSegments(segmentsOf(src, LINE.trench), cells, blocks, 450e3, R);
  const rif = all ? nearestSegments(segmentsOf(src, LINE.rift), cells, blocks, 150e3, R) : null;
  const lineSide = src.lines.side, slabAge = src.lines.slabAge, active = new Float32Array(na), ridge = new Float32Array(n);
  // (How much more the blocks move where the plates meet: over an arc, in a collision belt.)
  for (let c = 0; c < n; c++) {
    // A collision belt's uplift in ridges along it (fold and thrust sheets some tens of kilometres apart), stronger
    // and weaker along its length.
    let b = 0;
    if (col.line[c] >= 0 && col.dist[c] < 300e3) {
      const across = col.side[c] * col.dist[c], along = 0.65 + 0.35 * noise2(col.along[c] / 600e3, 0.5, 12);
      if (all) {
        const fine = Math.max(0.1, 1 + 0.9 * fbm2(col.along[c] / 250e3, across / 32e3, 11));
        b += Math.exp(-((col.dist[c] / 90e3) ** 2)) * fine * along;
        active[c] = TRIAL.blockCol * Math.exp(-((col.dist[c] / 150e3) ** 2));
      }
      // (Under the sea the belt stands as a ridge, higher and lower along it, with a trough each side that holds as
      // much: see the start.)
      const peaks = Math.max(0, 1 + 1.2 * fbm2(col.along[c] / 90e3, across / 40e3, 13));
      ridge[c] = along * (Math.exp(-((col.dist[c] / 90e3) ** 2)) * peaks - 0.5 * Math.exp(-((col.dist[c] / 180e3) ** 2)));
    }
    // An arc: on the plate above a trench, as far behind it as the slab's dip puts it.
    const tl = tre.line[c];
    if (tl >= 0 && lineSide[tl] && tre.side[c] === lineSide[tl] && tre.dist[c] < 450e3) {
      const dip = ((30 + 30 * Math.min(1, slabAge[tl] / 100)) * Math.PI) / 180, arcM = TRIAL.arcGap > 0 ? arcGapAt(tre.along[c]) : (110e3 / Math.tan(dip)), across = tre.dist[c] - arcM;
      const along = 0.65 + 0.35 * noise2(tre.along[c] / 500e3, 0.5, 22);
      if (all) {
        const fine = Math.max(0.1, 1 + 0.9 * fbm2(tre.along[c] / 200e3, across / 30e3, 21));
        b += 0.8 * Math.exp(-((across / 70e3) ** 2)) * fine * along;
        active[c] = Math.max(active[c], TRIAL.blockArc * Math.exp(-((across / 150e3) ** 2)));
      }
      const peaks = Math.max(0, 1 + 1.6 * fbm2(tre.along[c] / 60e3, across / 40e3, 23));
      ridge[c] += TRIAL.arcRidge * along * (Math.exp(-((across / 50e3) ** 2)) * peaks - 0.5 * Math.exp(-((across / 100e3) ** 2)));
    }
    if (!rif) continue;
    // A rift: its floor sinks, its shoulders rise.
    if (rif.line[c] >= 0 && rif.dist[c] < 150e3) b += -0.6 * Math.exp(-((rif.dist[c] / 25e3) ** 2)) + 0.4 * Math.exp(-(((rif.dist[c] - 60e3) / 30e3) ** 2));
    belt[c] = b;
  }
  // The start: the foundation, a shelf where the sea lies over continental crust, the grain, the volcanoes.
  for (let c = 0; c < n; c++) {
    const d = base[c];
    let h = d;
    if (!src.noSea && d < 0) {
      const t = Math.max(0, Math.min(1, (cont[c] - 0.3) / 0.4)), w = t * t * (3 - 2 * t);
      const shelf = d > -1500 ? (d / 1500) * 130 : d > -3500 ? -130 - ((-1500 - d) / 2000) * 3370 : d;
      h = (1 - w) * d + w * shelf;
      // (D296) Where the plates make mountains under the sea (an arc over a trench, a collision belt), the ridge stands
      // as on land, with a trough on each side that holds as much as the ridge: the foundation's cell keeps its mean.
      if (TRIAL.seaRidge > 0 && ridge[c] !== 0) { const u = Math.min(1, -d / 400); h += TRIAL.seaRidge * ridge[c] * u * u * (3 - 2 * u); }
    }
    // (The grain: on continental crust and arcs as the rock says; on a shelf a little; none on the deep floor.)
    const c01 = Math.max(0, Math.min(1, (cont[c] - 0.3) / 0.4)), amp = TRIAL.grain * grainAmp[c] * c01 + (d < 0 ? TRIAL.shelfGrain * SHELF_GRAIN * c01 : 0);
    if (amp > 0) {
      const p = [pos[3 * c], pos[3 * c + 1], pos[3 * c + 2]];
      let g = 0, a = 1, tot = 0, scale = TRIAL.grainTop / R;
      for (let o = 0; o < TRIAL.grainOctaves; o++) { g += a * seedNoise(p, scale, 40 + o); tot += a; a *= TRIAL.grainFall; scale /= 2; }
      h += 2 * amp * (g / tot);
      // (The blocks' movement: on the land's crust, by the rock's grain against the strongest rock's; more on high
      // ground and where the plates meet: there the crust is moving most.)
      if (all) block[c] = (g / tot) * (grainAmp[c] / 300) * c01 * 2 * (1 + Math.min(TRIAL.blockCap, (Math.max(0, d) / TRIAL.blockHigh) ** TRIAL.blockPow)) * (1 + active[c]);
    }
    start[c] = h;
  }
  // Volcanoes: arc volcanoes 2.5 km high and 15 km round; hotspot volcanoes 8 km above the sea floor and 60 km round
  // when young, small on continents. (D333) At sea: what stands above the water has a shield's gentle slopes, is cut
  // back with age, and sinks as its plate carries it off the swell of the plume that built it (`hotspotAtSea`).
  // (Each as large as its place says, from half to one and a half times; of a hotspot's older volcanoes some are
  // only the small ones between larger, as a plume's output comes and goes.)
  // (D335) A lesser plume's volcano: as a plume's at sea, lower by its plume's strength; nothing of it on land.
  const { xyz: vx, kind: vk, age: va, size: vs } = src.points, vol = new Float32Array(n);
  // (D333) The plumes that build now: where their youngest volcanoes stand.
  const heads: number[] = [], law = TRIAL.hotFlat > 0 && !src.noSea;
  if (law) for (let v = 0; v < vk.length; v++) if ((vk[v] === POINT.hotspot || vk[v] === POINT.lesser) && va[v] < 2.5) heads.push(v);
  let under = 0;
  for (let v = 0; v < vk.length; v++) {
    const lesser = vk[v] === POINT.lesser, hot = vk[v] === POINT.hotspot || lesser, age = va[v], p = [vx[3 * v], vx[3 * v + 1], vx[3 * v + 2]];
    // (D333: a hotspot's volcano on the sea floor, by the foundation's cell under its place on the track.)
    let atSea = false;
    if (hot && law) { under = walkNearest(mesh, p[0], p[1], p[2], under); atSea = src.heights[under] < 0; }
    if (lesser && !atSea) continue;
    const size = 0.5 + placeHash(p, 1e-6, 71), big = placeHash(p, 1e-6, 72) < 0.45 || age < 1.5;
    const H = hot ? 8000 * Math.exp(-age / 40) * size * (big ? 1 : 0.35) * (lesser ? (vs ? vs[v] : 1) : 1) : 2500 * (0.6 + 0.6 * size / 1.5), Rr = hot ? 60e3 * (0.6 + 0.4 * size / 1.5) * (0.7 + 0.3 * Math.exp(-age / 20)) * (big ? 1 : 0.6) * (atSea ? TRIAL.hotWide : 1) : 15e3;
    if (H < 50) continue;
    const top = -Math.min(2000, 40 * (age - 3));
    // (D333) How far the plate has carried it from a plume that builds now, and what that and its age have cost it.
    let sink = 0, wear = 1;
    const at = p.slice();
    if (atSea) {
      let far = Infinity;
      for (const q of heads) { const dot = p[0] * vx[3 * q] + p[1] * vx[3 * q + 1] + p[2] * vx[3 * q + 2]; far = Math.min(far, Math.acos(Math.max(-1, Math.min(1, dot))) * R); }
      sink = hotspotSink(far); wear = hotspotWear(age);
      // (Off the plume's track, anywhere within the reach.)
      const s = (TRIAL.hotScatter / R) * Math.sqrt(placeHash(p, 1e-6, 73)), th = 2 * Math.PI * placeHash(p, 1e-6, 74);
      const ax = Math.abs(p[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const e1 = [p[1] * ax[2] - p[2] * ax[1], p[2] * ax[0] - p[0] * ax[2], p[0] * ax[1] - p[1] * ax[0]], l1 = Math.hypot(e1[0], e1[1], e1[2]);
      const e2 = [p[1] * e1[2] - p[2] * e1[1], p[2] * e1[0] - p[0] * e1[2], p[0] * e1[1] - p[1] * e1[0]];
      let len = 0;
      for (let k = 0; k < 3; k++) { at[k] = p[k] + s * (Math.cos(th) * e1[k] / l1 + Math.sin(th) * e2[k] / l1); len += at[k] * at[k]; }
      len = Math.sqrt(len);
      for (let k = 0; k < 3; k++) at[k] /= len;
    }
    cells.near(at, Rr, (c, d) => {
      if (lesser && start[c] >= 0) return;
      let add = H * (1 - d / Rr) ** 2 * (hot && start[c] > 0 ? 0.15 : 1);
      if (atSea && start[c] < 0) add = hotspotAtSea(add, start[c], wear, sink);
      else if (hot && !atSea && age > 3 && start[c] < 0 && start[c] + add > top) {
        // (A volcano of the land's side whose cone reaches the sea: worn to the sea's surface and sinking, a low dome.)
        add = Math.max(0, top - start[c] + 0.15 * (start[c] + add - top));
      }
      if (add > vol[c]) vol[c] = add;
    });
  }
  for (let c = 0; c < n; c++) start[c] += vol[c];
  return { start, base, runoff, K, belt, block, group, groups: groupCell.length, groupCell: Int32Array.from(groupCell), spreadIdx, spreadW };
}

// ---------------------------------------------------------------------------------------------------------------
// The model run: uplift held to the foundation's means, the sea's level, the waves.

/**
 * Runs the landscape model on `cells` from `h` (worked in place): `steps` of `dt` years, the uplift on the belts held
 * each step to what keeps each group's land at its mean height at the start, the sea low for the last `lowstand` of
 * the span, then each group's land brought to that mean exactly (smoothly), and the coast's smallest teeth worn.
 */
export function runRelief(graph: ErodeGraph, f: Fields, h: Float32Array, area: Float32Array, held: Uint8Array, inject: Float32Array | null, pick: Float32Array, cellM: number, s: ReliefSettings, noSea: boolean): Lem {
  const n = graph.n, G0 = f.groups;
  const U = new Float32Array(n);
  const inp: LemInput = { graph, h, area, runoff: f.runoff, inject, U, K: f.K, held, pick, group: f.group, groups: G0, spreadK: SPREAD, spreadIdx: f.spreadIdx, spreadW: f.spreadW };
  const lem = new Lem(inp);
  const sea = (c: number) => !noSea && h[c] < 0;
  // The targets: each group's land's mean height at the start; and how much of each group's land is belt.
  const start = Float32Array.from(h), target = new Float64Array(G0), cnt = new Float64Array(G0), wsum = new Float64Array(G0), mean = new Float64Array(G0);
  const land = new Uint8Array(n);
  for (let c = 0; c < n; c++) if ((noSea || start[c] > 0) && !held[c]) { land[c] = 1; const g = f.group[c]; target[g] += start[c] * area[c]; cnt[g] += area[c]; wsum[g] += Math.max(0, f.belt[c]) * area[c]; }
  for (let g = 0; g < G0; g++) if (cnt[g] > 0) { target[g] /= cnt[g]; wsum[g] /= cnt[g]; }
  const meanOf = () => { mean.fill(0); for (let c = 0; c < n; c++) if (land[c]) mean[f.group[c]] += h[c] * area[c]; for (let g = 0; g < G0; g++) if (cnt[g] > 0) mean[g] /= cnt[g]; };
  const aC = new Float64Array(G0);
  const p: LemParams = { dt: s.dt, m: M, G, Sc: steepest(cellM), channelCells: ((cellM < 10e3 ? TRIAL.channel : 1) * (s.channelArea ?? CHANNEL_AREA)) / (cellM * cellM), D: ((cellM < 10e3 ? TRIAL.creep : 1) * (s.creep ?? CREEP) * cellM * cellM) / s.dt, iso: ISO, iters: 2, seaLevel: 0, noSea, basinsFill: true,
    // (D313: which rivers' mouths the low sea floods: m³/s at 5 km cells, by the cell's area at other sizes.)
    drownQ: TRIAL.drown1 > 0 ? [TRIAL.drown0 * 3.156e7 * (cellM / 5000) ** 2, TRIAL.drown1 * 3.156e7 * (cellM / 5000) ** 2] : null, drownSea: TRIAL.drownTop };
  const water = f.runoff.some((v) => v > 0), most = TRIAL.peakMost, sink = TRIAL.blockSink;
  meanOf();
  for (let step = 0; step < s.steps && water; step++) {
    // Uplift on the belts: what each group's controller says, spread smoothly between groups.
    for (let c = 0; c < n; c++) {
      // (D296) The crust's blocks rising and sinking slowly, all through the span: rivers cut the rising ones into
      // hills and the sinking ones become plains of what is laid down in them (`basinsFill`), so the land keeps
      // hills and basins that water runs through, where a grain given at the start alone is worn flat within a few
      // million years.
      // (D313: quiet on low ground by the sea, in full from `blockLow` metres up.)
      let ub = s.blocks && land[c] ? TRIAL.blockRate * f.block[c] * (TRIAL.blockLow > 0 ? Math.max(0, Math.min(1, h[c] / TRIAL.blockLow)) : 1) : 0;
      // (D350) Nothing is raised further once it stands `peakMost` metres above the foundation's height there, and no
      // block sinks further once it lies as far below it (in full up to two thirds of that).
      const room = most > 0 && land[c] ? Math.max(0, Math.min(1, (most - (h[c] - f.base[c])) / (most / 3))) : 1;
      if (ub > 0) ub *= room;
      else if (ub < 0 && most > 0) ub *= Math.max(0, Math.min(1, (most - (f.base[c] - h[c])) / (most / 3)));
      // (D350) And no block sinks on once the land of its cell of the foundation has lost `blockSink` metres of its
      // mean height (in full up to half of that): where no range stands to make the loss good, a sinking block took
      // a whole highland down to the sea, and its height was then heaped on the few cells left above it.
      if (ub < 0 && sink > 0) ub *= Math.max(0, Math.min(1, 2 - (target[f.group[c]] - mean[f.group[c]]) / (sink / 2)));
      if (!land[c] || f.belt[c] <= 0) { U[c] = ub; continue; }
      let a = 0;
      for (let q = 0; q < SPREAD; q++) { const w = f.spreadW[c * SPREAD + q]; if (w) a += w * aC[f.spreadIdx[c * SPREAD + q]]; }
      U[c] = Math.min(1e-2, a * f.belt[c]) * room + ub;
    }
    p.seaLevel = !noSea && step >= s.steps * (1 - s.lowstand * TRIAL.lowstand) ? LOW_SEA : 0;
    lem.step(p);
    // Each group's controller: a fifth of what its land lacks made up each step, on its belts.
    meanOf();
    for (let g = 0; g < G0; g++) {
      if (!(cnt[g] > 0) || !(wsum[g] > 0.05)) continue;
      aC[g] = Math.max(0, aC[g] + (0.5 * (target[g] - mean[g])) / 5 / (s.dt * wsum[g]));
    }
  }
  // Each group's land made its mean at the start, smoothly (the difference spread as the foundation is read, again
  // and again: each time closer).
  const diff = new Float64Array(G0);
  // (D308) Making the means right tilts the land gently over the foundation's cells (the more, the more the crust's
  // blocks have moved), and where it tilts a river's way up it shuts a hollow behind it: on a planet's land a
  // fifth lay in such hollows, with three times the Earth's lakes in the wet ones and rivers ending in them. Such a
  // hollow is a plain: its floor is put as far under its brim as it lay before (so hollows the rivers left stay as
  // they were). What the plains add is taken off again by making the means right once more, and so on, the plains
  // last. `hollow`: how deep each cell lies in a hollow before.
  let hollow: Float32Array | null = null;
  if (TRIAL.mend > 0 && water) { const r = lem.flow({ ...p, seaLevel: 0 }); hollow = new Float32Array(n); for (let c = 0; c < n; c++) hollow[c] = Math.max(0, r.filled[c] - h[c]); }
  for (let round = 0; round < (hollow ? 3 : 1); round++) {
    for (let pass = 0; pass < 8; pass++) {
      meanOf();
      for (let g = 0; g < G0; g++) diff[g] = cnt[g] > 0 ? mean[g] - target[g] : 0;
      for (let c = 0; c < n; c++) {
        if (!land[c] || sea(c)) continue;
        let d = 0;
        for (let q = 0; q < SPREAD; q++) { const w = f.spreadW[c * SPREAD + q]; if (w) d += w * diff[f.spreadIdx[c * SPREAD + q]]; }
        h[c] = noSea ? h[c] - d : Math.max(0.5, h[c] - d);
      }
    }
    if (hollow) {
      const r = lem.flow({ ...p, seaLevel: 0 });
      for (let c = 0; c < n; c++) if (land[c] && !held[c] && !sea(c) && r.filled[c] - h[c] > hollow[c] + 0.01) h[c] = r.filled[c] - hollow[c];
    }
  }
  // Waves: the coast's smallest teeth worn and filled (cells near the sea's level touching both land and sea take
  // half their neighbours' mean, twice).
  if (!noSea && water) {
    const { nbrStart, nbr } = graph;
    for (let w = 0; w < 2; w++) {
      const prev = Float32Array.from(h);
      for (let c = 0; c < n; c++) {
        if (held[c] || Math.abs(prev[c]) > 150) continue;
        let sum = 0, k = 0, landN = 0;
        for (let e = nbrStart[c]; e < nbrStart[c + 1]; e++) { const v = prev[nbr[e]]; sum += v; k++; if (v > 0) landN++; }
        if (!k || landN === 0 || landN === k) continue;
        h[c] = 0.5 * prev[c] + (0.5 * sum) / k;
      }
    }
  }
  lem.flow({ ...p, seaLevel: 0 });
  return lem;
}

/** The place-fixed choice of way down for each cell. */
function picks(cells: Cells, salt: number): Float32Array {
  const out = new Float32Array(cells.n), p = [0, 0, 0], scale = (cells.cellM * 0.5) / 6.4e6;
  for (let c = 0; c < cells.n; c++) { p[0] = cells.pos[3 * c]; p[1] = cells.pos[3 * c + 1]; p[2] = cells.pos[3 * c + 2]; out[c] = placeHash(p, scale, salt); }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// The whole planet at the coarsest level.

/** The whole planet at level 0: its relief (h), the start it was worn from (start), its water (Q) and its ways (dir). */
export interface ReliefTop extends TileData { start: Float32Array }

/** The six faces' cells at level 0 as a graph (neighbours across a face's edge: the cell of the next face where the next one along would be). */
export function topGraph(radiusKm: number): { graph: ErodeGraph; pos: Float32Array; area: Float32Array } {
  return cubeGraph(0, radiusKm);
}

/** The six faces' cells at any level as a graph, as `topGraph` at level 0 (D280: level 1 for the relief's water). */
export function cubeGraph(level: number, radiusKm: number): { graph: ErodeGraph; pos: Float32Array; area: Float32Array } {
  const N = faceCells(level), n = 6 * N * N, R = radiusKm * 1000, pos = new Float32Array(3 * n), p: V3 = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    faceDir(f, cellA(i, N), cellB(j, N), p);
    const c = (f * N + j) * N + i;
    pos[3 * c] = p[0]; pos[3 * c + 1] = p[1]; pos[3 * c + 2] = p[2];
  }
  const cellOf = (f: number, gi: number, gj: number) => {
    if (gi >= 0 && gj >= 0 && gi < N && gj < N) return (f * N + gj) * N + gi;
    faceDir(f, cellA(gi, N), cellB(gj, N), p);
    const g = faceOf(p), [a, b] = faceAB(g, p);
    return (g * N + Math.max(0, Math.min(N - 1, Math.round(rowOf(b, N))))) * N + Math.max(0, Math.min(N - 1, Math.round(colOf(a, N))));
  };
  // (Up to eight neighbours each; at a cube's corners two of them can be one cell, kept once.)
  const nbrStart = new Int32Array(n + 1), nbrAll = new Int32Array(8 * n), distAll = new Float32Array(8 * n), seen = new Int32Array(9);
  let k = 0;
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = (f * N + j) * N + i;
    nbrStart[c] = k;
    let m = 0;
    seen[m++] = c;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const o = cellOf(f, i + di, j + dj);
      let again = false;
      for (let s = 0; s < m; s++) if (seen[s] === o) { again = true; break; }
      if (again) continue;
      seen[m++] = o; nbrAll[k] = o;
      distAll[k++] = Math.hypot(pos[3 * c] - pos[3 * o], pos[3 * c + 1] - pos[3 * o + 1], pos[3 * c + 2] - pos[3 * o + 2]) * R;
    }
  }
  nbrStart[n] = k;
  const nbr = nbrAll.slice(0, k), dist = distAll.slice(0, k);
  const area = new Float32Array(n), e1: V3 = [0, 0, 0], e2: V3 = [0, 0, 0], n1: V3 = [0, 0, 0], n2: V3 = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = cellA(i, N), b = cellB(j, N), d = 1 / N;
    faceDir(f, a + d, b, e1); faceDir(f, a - d, b, e2); faceDir(f, a, b + d, n1); faceDir(f, a, b - d, n2);
    const ux = e1[0] - e2[0], uy = e1[1] - e2[1], uz = e1[2] - e2[2], vx = n1[0] - n2[0], vy = n1[1] - n2[1], vz = n1[2] - n2[2];
    area[(f * N + j) * N + i] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * R * R;
  }
  return { graph: { n, nbrStart, nbr, dist }, pos, area };
}

/** Square blocks of a face's cells (B × B), for finding the lines near them. */
function faceBlocks(pos: Float32Array, idOf: (i: number, j: number) => number, W: number, B: number) {
  const out: Array<{ ids: Int32Array; c: V3; rad: number }> = [];
  for (let bj = 0; bj < W; bj += B) for (let bi = 0; bi < W; bi += B) {
    const ids: number[] = [];
    for (let j = bj; j < Math.min(W, bj + B); j++) for (let i = bi; i < Math.min(W, bi + B); i++) ids.push(idOf(i, j));
    let cx = 0, cy = 0, cz = 0;
    for (const c of ids) { cx += pos[3 * c]; cy += pos[3 * c + 1]; cz += pos[3 * c + 2]; }
    const l = Math.hypot(cx, cy, cz) || 1, c: V3 = [cx / l, cy / l, cz / l];
    let rad = 0;
    for (const k of ids) rad = Math.max(rad, Math.acos(Math.max(-1, Math.min(1, c[0] * pos[3 * k] + c[1] * pos[3 * k + 1] + c[2] * pos[3 * k + 2]))));
    out.push({ ids: Int32Array.from(ids), c, rad });
  }
  return out;
}

/** The whole planet's relief at level 0 (D276). `steps` fewer for the tests. */
export function reliefTop(src: ReliefSource, steps?: number): ReliefTop {
  const N = faceCells(0), R = src.radiusKm * 1000, cellM = cellMetres(0, src.radiusKm);
  const { graph, pos, area } = topGraph(src.radiusKm), n = graph.n;
  const cells: Cells = {
    n, pos, cellM,
    near(p, radius, visit) {
      const f = faceOf(p), [a, b] = faceAB(f, p), ci = colOf(a, N), cj = rowOf(b, N), reach = Math.ceil(radius / cellM) + 1;
      for (let j = Math.max(0, Math.floor(cj - reach)); j <= Math.min(N - 1, Math.ceil(cj + reach)); j++) for (let i = Math.max(0, Math.floor(ci - reach)); i <= Math.min(N - 1, Math.ceil(ci + reach)); i++) {
        const c = (f * N + j) * N + i, d = Math.acos(Math.max(-1, Math.min(1, p[0] * pos[3 * c] + p[1] * pos[3 * c + 1] + p[2] * pos[3 * c + 2]))) * R;
        if (d < radius) visit(c, d);
      }
    },
  };
  const blocks = [];
  for (let f = 0; f < 6; f++) blocks.push(...faceBlocks(pos, (i, j) => (f * N + j) * N + i, N, 16));
  const fields = fieldsOf(src, cells, blocks);
  const h = Float32Array.from(fields.start);
  const s = { ...SETTINGS[0], ...(steps !== undefined ? { steps } : {}) };
  const lem = runRelief(graph, fields, h, area, new Uint8Array(n), null, picks(cells, 97), cellM, s, src.noSea);
  // Which way each cell's water goes, in its face's columns and rows (across a face's edge, as near as they say).
  const dir = new Int8Array(n), ab: [number, number] = [0, 0];
  for (let c = 0; c < n; c++) {
    const o = lem.receiver[c];
    if (o === c) { dir[c] = 4; continue; }
    const f = Math.floor(c / (N * N)), i = c % N, j = Math.floor(c / N) % N;
    faceAB(f, [pos[3 * o], pos[3 * o + 1], pos[3 * o + 2]], ab);
    const di = Math.max(-1, Math.min(1, Math.round(colOf(ab[0], N) - i))), dj = Math.max(-1, Math.min(1, Math.round(rowOf(ab[1], N) - j)));
    dir[c] = (di + 1) * 3 + (dj + 1);
  }
  return { h, start: fields.start, Q: Float32Array.from(lem.Q), dir };
}

// ---------------------------------------------------------------------------------------------------------------
// A tile at the relief's level.

/**
 * What a relief tile is made from of the level above (level 0 for the relief's level; the relief's for High's, D283):
 * its cells over the tile's domain and round it (in the tile's face's columns and rows).
 */
export interface TopWindow {
  /** Cells across (square), and the level above's column and row of the first (on the tile's face; beyond its edge, the face round it). */
  pw: number; pi0: number; pj0: number;
  /** Its relief, water and ways; and the start its relief was worn from (level 0's; for a finer level's window worked out by the tile, D283). */
  h: Float32Array; start?: Float32Array; Q: Float32Array; dir: Int8Array;
  /** Where each cell of the window is kept: its face, column and row. */
  f: Int8Array; gi: Int32Array; gj: Int32Array;
}

/** A relief tile to make (`level`: the relief's, or High's, D283; `heightsOnly`: its heights alone are wanted, not its water and ways). */
export interface ReliefJob { face: number; x: number; y: number; src: ReliefSource; window: TopWindow; level?: number; steps?: number; heightsOnly?: boolean }

/** A relief tile: its heights over the tile and a band beyond each edge (KEPT × KEPT), its water and ways over the tile (T × T). */
export interface ReliefTile { h: Float32Array; Q: Float32Array; dir: Int8Array }

/** The level above a level's tiles are made from: level 0 for the relief's, the level just above for finer ones (D283). */
export const reliefParent = (level: number): number => (level === RELIEF ? 0 : level - 1);

/** A window's cells (`F` cells of the tile's level to each of the level above, `Np` along a face's side there): where each is kept. */
function windowFrame(face: number, x: number, y: number, F: number, Np: number): TopWindow {
  const gi0 = x * T - RMARGIN, gj0 = y * T - RMARGIN;
  const pi0 = Math.floor(gi0 / F) - 3, pj0 = Math.floor(gj0 / F) - 3, pw = Math.ceil(RDOMAIN / F) + 7;
  const win: TopWindow = { pw, pi0, pj0, h: new Float32Array(pw * pw), Q: new Float32Array(pw * pw), dir: new Int8Array(pw * pw), f: new Int8Array(pw * pw), gi: new Int32Array(pw * pw), gj: new Int32Array(pw * pw) };
  const p: V3 = [0, 0, 0];
  for (let j = 0; j < pw; j++) for (let i = 0; i < pw; i++) {
    let f = face, gi = pi0 + i, gj = pj0 + j;
    if (gi < 0 || gj < 0 || gi >= Np || gj >= Np) {
      faceDir(face, cellA(gi, Np), cellB(gj, Np), p);
      f = faceOf(p); const [a, b] = faceAB(f, p);
      gi = Math.max(0, Math.min(Np - 1, Math.round(colOf(a, Np)))); gj = Math.max(0, Math.min(Np - 1, Math.round(rowOf(b, Np))));
    }
    const k = j * pw + i;
    win.f[k] = f; win.gi[k] = gi; win.gj[k] = gj;
  }
  return win;
}

/** The level-0 window a relief tile needs (cells of level 0 over its domain, and three more round it for smooth reading). */
export function topWindowOf(top: ReliefTop, face: number, x: number, y: number): TopWindow {
  const N0 = faceCells(0), win = windowFrame(face, x, y, 2 ** RELIEF, N0), start = new Float32Array(win.pw * win.pw);
  for (let k = 0; k < start.length; k++) {
    const c = (win.f[k] * N0 + win.gj[k]) * N0 + win.gi[k];
    win.h[k] = top.h[c]; start[k] = top.start[c]; win.Q[k] = top.Q[c]; win.dir[k] = top.dir[c];
  }
  win.start = start;
  return win;
}

/**
 * The window of the level above a finer level's tile needs (D283: the relief's for High's). `read` gives each of its
 * cells (`win.f`, `win.gi`, `win.gj` at k: kept where) its relief (blended at its joins), water and way (`win.h`,
 * `win.Q`, `win.dir` at k). The start is worked out by the tile.
 */
export function parentWindowOf(level: number, face: number, x: number, y: number, read: (win: TopWindow, k: number) => void): TopWindow {
  const P = reliefParent(level), win = windowFrame(face, x, y, 2 ** (level - P), faceCells(P));
  for (let k = 0; k < win.pw * win.pw; k++) read(win, k);
  return win;
}

/**
 * A window's start at its cells (D283), as the tiles of its level had it there: what each place is (`fieldsOf`) is
 * a matter of its place alone, and only the start is needed (with the plate boundaries near: the ridges they make
 * under the sea are part of it, D296). (D389) Only the start is worked out, not the rest of what each place is.
 */
function windowStart(src: ReliefSource, win: TopWindow, face: number, level: number): Float32Array {
  const Np = faceCells(level), W = win.pw, n = W * W, R = src.radiusKm * 1000, cellM = cellMetres(level, src.radiusKm), pos = new Float32Array(3 * n), p: V3 = [0, 0, 0];
  for (let k = 0; k < n; k++) { faceDir(win.f[k], cellA(win.gi[k], Np), cellB(win.gj[k], Np), p); pos[3 * k] = p[0]; pos[3 * k + 1] = p[1]; pos[3 * k + 2] = p[2]; }
  const cells: Cells = {
    n, pos, cellM,
    near(q, radius, visit) {
      const [a, b] = faceAB(face, q), ci = colOf(a, Np) - win.pi0, cj = rowOf(b, Np) - win.pj0, reach = Math.ceil(radius / cellM) + 1;
      if (ci < -reach || cj < -reach || ci > W + reach || cj > W + reach) return;
      for (let j = Math.max(0, Math.floor(cj - reach)); j <= Math.min(W - 1, Math.ceil(cj + reach)); j++) for (let i = Math.max(0, Math.floor(ci - reach)); i <= Math.min(W - 1, Math.ceil(ci + reach)); i++) {
        const c = j * W + i, d = Math.acos(Math.max(-1, Math.min(1, q[0] * pos[3 * c] + q[1] * pos[3 * c + 1] + q[2] * pos[3 * c + 2]))) * R;
        if (d < radius) visit(c, d);
      }
    },
  };
  return fieldsOf(src, cells, faceBlocks(pos, (i, j) => j * W + i, W, 16), true).start;
}

/** Catmull-Rom weights at t. */
function cr(t: number, w: Float64Array): void { const t2 = t * t, t3 = t2 * t; w[0] = -0.5 * t3 + t2 - 0.5 * t; w[1] = 1.5 * t3 - 2.5 * t2 + 1; w[2] = -1.5 * t3 + 2 * t2 + 0.5 * t; w[3] = 0.5 * t3 - 0.5 * t2; }

/**
 * A window's heights smoothed once (D286: each cell a quarter of its own, an eighth of each of the four beside it and
 * a sixteenth of each corner's; the window's edge read as its nearest cells). A valley one cell wide running
 * diagonally touches its next cell only at a corner, and read smoothly it would become a row of pits.
 */
export function smoothedOnce(h: Float32Array, pw: number): Float32Array {
  const out = new Float32Array(h.length), at = (i: number, j: number) => h[Math.max(0, Math.min(pw - 1, j)) * pw + Math.max(0, Math.min(pw - 1, i))];
  for (let j = 0; j < pw; j++) for (let i = 0; i < pw; i++) {
    out[j * pw + i] = (4 * at(i, j) + 2 * (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) + at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) / 16;
  }
  return out;
}

/** Under this (m) a cell is the sea's whatever the sea's level in a tile's span (the low sea's is higher) and out of the waves' reach (150 m). */
const DEEP_SEA = -150;

/**
 * The straight distances (as shares of the radius) from each cell of a W × W tile to the next along its row (`e`), down
 * its column (`s`) and to the two diagonal cells below (`se`, `sw`): each way worked out once (D345: it is the same
 * from either end, and was worked out from both and again for the areas).
 */
function tileWays(pos: Float32Array, W: number) {
  const n = W * W, e = new Float64Array(n), s = new Float64Array(n), se = new Float64Array(n), sw = new Float64Array(n);
  const way = (c: number, o: number) => Math.hypot(pos[3 * c] - pos[3 * o], pos[3 * c + 1] - pos[3 * o + 1], pos[3 * c + 2] - pos[3 * o + 2]);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i;
    if (i < W - 1) e[c] = way(c, c + 1);
    if (j < W - 1) { s[c] = way(c, c + W); if (i < W - 1) se[c] = way(c, c + W + 1); if (i > 0) sw[c] = way(c, c + W - 1); }
  }
  return { e, s, se, sw };
}
/** Each cell's area (m²) from the ways to the cells beside and below it (at the far edges, to those before). */
function areasOf(ways: ReturnType<typeof tileWays>, W: number, R: number): Float32Array {
  const area = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i;
    area[c] = (i < W - 1 ? ways.e[c] : ways.e[c - 1]) * (j < W - 1 ? ways.s[c] : ways.s[c - W]) * R * R;
  }
  return area;
}
const tileAreas = (pos: Float32Array, W: number, R: number): Float32Array => areasOf(tileWays(pos, W), W, R);
/** A W × W tile's cells as a graph (eight neighbours, at their distances in metres) and their areas. */
export function tileGraph(pos: Float32Array, W: number, R: number): { graph: ErodeGraph; area: Float32Array } {
  const n = W * W, ways = tileWays(pos, W), E = 8 * (W - 2) * (W - 2) + 20 * (W - 2) + 12;
  const nbrStart = new Int32Array(n + 1), nbr = new Int32Array(E), dist = new Float32Array(E);
  let k = 0;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i, up = j > 0, down = j < W - 1, left = i > 0, right = i < W - 1;
    nbrStart[c] = k;
    // (In the order they were always in: the row above from its left, the cells beside, the row below.)
    if (up) {
      if (left) { nbr[k] = c - W - 1; dist[k++] = ways.se[c - W - 1] * R; }
      nbr[k] = c - W; dist[k++] = ways.s[c - W] * R;
      if (right) { nbr[k] = c - W + 1; dist[k++] = ways.sw[c - W + 1] * R; }
    }
    if (left) { nbr[k] = c - 1; dist[k++] = ways.e[c - 1] * R; }
    if (right) { nbr[k] = c + 1; dist[k++] = ways.e[c] * R; }
    if (down) {
      if (left) { nbr[k] = c + W - 1; dist[k++] = ways.sw[c] * R; }
      nbr[k] = c + W; dist[k++] = ways.s[c] * R;
      if (right) { nbr[k] = c + W + 1; dist[k++] = ways.se[c] * R; }
    }
  }
  nbrStart[n] = k;
  if (k !== E) throw new Error('A tile\'s graph came out the wrong size');
  return { graph: { n, nbrStart, nbr, dist }, area: areasOf(ways, W, R) };
}

/** Makes a relief tile (D276; at High's level from the relief's, D283). A pure function of the job: the same tile whoever makes it. */
export function reliefTile(job: ReliefJob): ReliefTile {
  const { face, x, y, src, window: win } = job, L = job.level ?? RELIEF, P = reliefParent(L);
  const W = RDOMAIN, n = W * W, N = faceCells(L), Np = faceCells(P), F = N / Np, R = src.radiusKm * 1000, cellM = cellMetres(L, src.radiusKm);
  const gi0 = x * T - RMARGIN, gj0 = y * T - RMARGIN;
  // (The level above's start: level 0's as given; a finer level's worked out here, D283. Its relief smoothed once for a
  // close-up, D286.)
  const winStart = win.start ?? windowStart(src, win, face, P), winH = L >= CLOSE ? smoothedOnce(win.h, win.pw) : win.h;
  // Cells: their places; the level above's relief and start read smoothly at them.
  const pos = new Float32Array(3 * n), top = new Float32Array(n), topStart = new Float32Array(n), p: V3 = [0, 0, 0];
  const wx = new Float64Array(4), wy = new Float64Array(4);
  for (let j = 0; j < W; j++) {
    const fy = (gj0 + j + 0.5) / F - 0.5 - win.pj0, y0 = Math.floor(fy);
    cr(fy - y0, wy);
    for (let i = 0; i < W; i++) {
      const c = j * W + i;
      faceDir(face, cellA(gi0 + i, N), cellB(gj0 + j, N), p);
      pos[3 * c] = p[0]; pos[3 * c + 1] = p[1]; pos[3 * c + 2] = p[2];
      const fx = (gi0 + i + 0.5) / F - 0.5 - win.pi0, x0 = Math.floor(fx);
      cr(fx - x0, wx);
      let s = 0, s2 = 0;
      for (let b = 0; b < 4; b++) {
        const row = (y0 - 1 + b) * win.pw;
        let r = 0, r2 = 0;
        for (let a = 0; a < 4; a++) { const k = row + x0 - 1 + a; r += wx[a] * winH[k]; r2 += wx[a] * winStart[k]; }
        s += wy[b] * r; s2 += wy[b] * r2;
      }
      top[c] = s; topStart[c] = s2;
    }
  }
  // The graph: eight neighbours, at their distances; areas. (D345: made only if the tile is worn, see below.)
  const held = new Uint8Array(n);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (i === 0 || j === 0 || i === W - 1 || j === W - 1) held[j * W + i] = 1;
  const cells: Cells = {
    n, pos, cellM,
    near(q, radius, visit) {
      const [a, b] = faceAB(face, q), ci = colOf(a, N) - gi0, cj = rowOf(b, N) - gj0, reach = Math.ceil(radius / cellM) + 1;
      if (ci < -reach || cj < -reach || ci > W + reach || cj > W + reach) return;
      for (let j = Math.max(0, Math.floor(cj - reach)); j <= Math.min(W - 1, Math.ceil(cj + reach)); j++) for (let i = Math.max(0, Math.floor(ci - reach)); i <= Math.min(W - 1, Math.ceil(ci + reach)); i++) {
        const c = j * W + i, d = Math.acos(Math.max(-1, Math.min(1, q[0] * pos[3 * c] + q[1] * pos[3 * c + 1] + q[2] * pos[3 * c + 2]))) * R;
        if (d < radius) visit(c, d);
      }
    },
  };
  const fields = fieldsOf(src, cells, faceBlocks(pos, (i, j) => j * W + i, W, 32));
  // The start: the level above's relief, and what it could not hold of the place (the start here less its start).
  const h = new Float32Array(n);
  for (let c = 0; c < n; c++) h[c] = top[c] + (fields.start[c] - topStart[c]);
  // (The edge held at the level above's relief.)
  for (let c = 0; c < n; c++) if (held[c]) h[c] = top[c];
  // Water from beyond: where the level above's water crosses into the domain, all it carries enters there.
  const inject = new Float32Array(n), ab: [number, number] = [0, 0], q3: V3 = [0, 0, 0], centre = faceDir(face, 0, 0);
  const inside = (ci: number, cj: number) => ci > 0 && cj > 0 && ci < W - 1 && cj < W - 1;
  for (let j = 0; j < win.pw; j++) for (let i = 0; i < win.pw; i++) {
    const k = j * win.pw + i, d = win.dir[k];
    if (d === 4 || !(win.Q[k] > 0)) continue;
    // (The cell's centre and its receiver's, in this tile's columns and rows.)
    const own = [(win.pi0 + i + 0.5) * F - 0.5 - gi0, (win.pj0 + j + 0.5) * F - 0.5 - gj0];
    let rc: [number, number];
    if (win.f[k] === face) rc = [own[0] + F * (Math.floor(d / 3) - 1), own[1] + F * ((d % 3) - 1)];
    else {
      faceDir(win.f[k], cellA(win.gi[k] + Math.floor(d / 3) - 1, Np), cellB(win.gj[k] + (d % 3) - 1, Np), q3);
      if (q3[0] * centre[0] + q3[1] * centre[1] + q3[2] * centre[2] <= 0) continue;
      faceAB(face, q3, ab);
      rc = [colOf(ab[0], N) - gi0, rowOf(ab[1], N) - gj0];
    }
    const oi = Math.round(own[0]), oj = Math.round(own[1]);
    if (inside(oi, oj)) continue;
    // (Into the lowest cell inside the domain near where it crosses the domain's edge.)
    let best = -1;
    const ri = Math.max(1, Math.min(W - 2, Math.round(rc[0]))), rj = Math.max(1, Math.min(W - 2, Math.round(rc[1])));
    if (!inside(Math.round(rc[0]), Math.round(rc[1])) && Math.hypot(rc[0] - ri, rc[1] - rj) > F) continue;
    for (let b = -F / 2; b <= F / 2; b++) for (let a = -F / 2; a <= F / 2; a++) {
      const X = ri + a, Y = rj + b;
      if (!inside(X, Y)) continue;
      const c = Y * W + X;
      if (best < 0 || h[c] < h[best]) best = c;
    }
    if (best >= 0) inject[best] += win.Q[k];
  }
  const s = { ...SETTINGS[L], ...(job.steps !== undefined ? { steps: job.steps } : {}) };
  const only = !!job.heightsOnly, out: ReliefTile = { h: new Float32Array(KEPT * KEPT), Q: new Float32Array(only ? 0 : T * T), dir: new Int8Array(only ? 0 : T * T) };
  const off = RMARGIN - BAND;
  // (D345) A tile that lies wholly under the sea, deeper than the low sea reaches and than waves work (every cell
  // under DEEP_SEA), is not worn: every cell is the sea's all through, nothing runs, cuts, slides or creeps, and
  // its relief is its start. What flows through each cell is then what falls on it and what comes in there, and it
  // goes nowhere. The same tile to the last bit, without the forty steps over it.
  let deep = !src.noSea && TRIAL.shortcut > 0;
  for (let c = 0; c < n && deep; c++) if (!(h[c] < DEEP_SEA)) deep = false;
  if (deep) {
    for (let j = 0; j < KEPT; j++) for (let i = 0; i < KEPT; i++) out.h[j * KEPT + i] = h[(j + off) * W + i + off];
    if (!only) {
      const area = tileAreas(pos, W, R), flow = new Float64Array(1);
      for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
        const c = (j + RMARGIN) * W + i + RMARGIN, k = j * T + i;
        flow[0] = Math.max(0, fields.runoff[c]) * area[c] + inject[c];
        out.Q[k] = flow[0]; out.dir[k] = 4;
      }
    }
    return out;
  }
  const { graph, area } = tileGraph(pos, W, R);
  const lem = runRelief(graph, fields, h, area, held, inject, picks(cells, 97 + L), cellM, s, src.noSea);
  // Kept: the tile and the band beyond each edge; the water and its ways over the tile.
  for (let j = 0; j < KEPT; j++) for (let i = 0; i < KEPT; i++) out.h[j * KEPT + i] = h[(j + off) * W + i + off];
  if (!only) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const c = (j + RMARGIN) * W + i + RMARGIN, o = lem.receiver[c], k = j * T + i;
    out.Q[k] = lem.Q[c];
    out.dir[k] = o === c ? 4 : ((o % W) - (c % W) + 1) * 3 + (Math.floor(o / W) - Math.floor(c / W) + 1);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Joins.

/** A relief tile's weight at a place, from how far inside its tile the place is (in its face's cells at `level`): ½ on the tile's edge, 1 a band inside, 0 a band outside. */
export function bandWeight(face: number, x: number, y: number, p: ArrayLike<number>, level = RELIEF): number {
  const N = faceCells(level), [a, b] = faceAB(face, p);
  const gi = colOf(a, N) + 0.5, gj = rowOf(b, N) + 0.5;
  const ux = Math.min(gi - x * T, (x + 1) * T - gi), uy = Math.min(gj - y * T, (y + 1) * T - gj);
  const s = (u: number) => Math.max(0, Math.min(1, 0.5 + u / (2 * BAND)));
  return s(ux) * s(uy);
}

/** A relief tile's height at a place (bilinear over what it keeps, `t.h`), or null outside what it keeps. */
export function keptHeight(t: { h: ArrayLike<number> }, face: number, x: number, y: number, p: ArrayLike<number>, level = RELIEF): number | null {
  const N = faceCells(level), [a, b] = faceAB(face, p);
  const fx = colOf(a, N) - (x * T - BAND), fy = rowOf(b, N) - (y * T - BAND);
  if (!(fx >= 0 && fy >= 0 && fx <= KEPT - 1 && fy <= KEPT - 1)) return null;
  const x0 = Math.min(KEPT - 2, Math.floor(fx)), y0 = Math.min(KEPT - 2, Math.floor(fy)), ax = fx - x0, ay = fy - y0, k = y0 * KEPT + x0;
  return (1 - ay) * ((1 - ax) * t.h[k] + ax * t.h[k + 1]) + ay * ((1 - ax) * t.h[k + KEPT] + ax * t.h[k + KEPT + 1]);
}

/** A relief tile's place: its face and where among the face's tiles. */
export interface ReliefTileId { face: number; x: number; y: number }

/** The relief tiles that meet a relief tile at `level` (those its band reaches into), itself first. */
export function reliefNeighbours(face: number, x: number, y: number, level = RELIEF): ReliefTileId[] {
  const out = new Map<string, ReliefTileId>(), N = faceCells(level), p: V3 = [0, 0, 0], k = 2 ** level;
  out.set(`${face}/${x}/${y}`, { face, x, y });
  for (const v of [-BAND / 2, T / 2, T + BAND / 2]) for (const u of [-BAND / 2, T / 2, T + BAND / 2]) {
    faceDir(face, cellA(x * T + u, N), cellB(y * T + v, N), p);
    const f = faceOf(p), [a, b] = faceAB(f, p);
    const gi = Math.max(0, Math.min(N - 1, Math.floor(colOf(a, N) + 0.5))), gj = Math.max(0, Math.min(N - 1, Math.floor(rowOf(b, N) + 0.5)));
    const t = { face: f, x: Math.min(k - 1, Math.floor(gi / T)), y: Math.min(k - 1, Math.floor(gj / T)) };
    out.set(`${t.face}/${t.x}/${t.y}`, t);
  }
  return [...out.values()];
}

/**
 * A relief tile's heights (T × T) with its joins blended with the tiles round it: away from its edges as it was
 * made, within a band of a join the tiles there weighted by how far inside each the place is. `heightsOf` gives a
 * made tile's kept heights (KEPT × KEPT), undefined for one not made (then left out). Tiles at `level`.
 */
export function bakeTile(face: number, x: number, y: number, heightsOf: (t: ReliefTileId) => ArrayLike<number> | undefined, level = RELIEF): Float32Array {
  const own = heightsOf({ face, x, y })!, near = reliefNeighbours(face, x, y, level).slice(1);
  const N = faceCells(level), h = new Float32Array(T * T), p: V3 = [0, 0, 0];
  const other = near.map((t) => ({ t, h: heightsOf(t) })).filter((o) => o.h);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const v = own[(j + BAND) * KEPT + i + BAND];
    if (i >= BAND && j >= BAND && i < T - BAND && j < T - BAND) { h[j * T + i] = v; continue; }
    faceDir(face, cellA(x * T + i, N), cellB(y * T + j, N), p);
    let w = bandWeight(face, x, y, p, level), s = w * v;
    for (const o of other) {
      const tw = bandWeight(o.t.face, o.t.x, o.t.y, p, level);
      if (!(tw > 0)) continue;
      const tv = keptHeight({ h: o.h! }, o.t.face, o.t.x, o.t.y, p, level);
      if (tv === null) continue;
      s += tw * tv; w += tw;
    }
    h[j * T + i] = w > 0 ? s / w : v;
  }
  return h;
}

/** Re-exported for the tests: a mesh's nearest cell. */
export function nearestCell(mesh: Mesh, p: ArrayLike<number>): number { return walkNearest(mesh, p[0], p[1], p[2], 0); }
