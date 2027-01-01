// Land from the real Earth, ranges (Map Studio, D4045): a real range laid along a planet's line.
//
// Along each of a planet's lines that a range belongs on (causes.ts) places lie some 800 km apart, each for one real
// piece. Up to three in a row come from one real range (ranges.ts), from stretches of it that follow each other as the
// places do: so the real range goes on whole from piece to piece, bent as the planet's line bends. Then another real
// range takes over (no long stretch of one is shown whole: it would be known at a glance). A piece is turned so that the
// real line runs as the planet's does, and laid as in a mirror where the real range's high side is the other one.
import { ballCell } from './ball.ts';
import { lonLatOf, type V3 } from '../detail/cube.ts';
import { frameAt, toPlane, EARTH_KM } from './pieces.ts';
import { beside, lineAt, lineKm, RANGE, type BallLine, type Range } from './ranges.ts';
import { COAST_KM, type RangeLine } from './causes.ts';

/** How far apart along a line its pieces lie (km), and how many in a row come from one real range at most (D4053: a range reads as one where it goes on whole; three before). */
export const ALONG_KM = 800, RUN = 6;
/** How far from its line, to the high side, a piece's middle lies where nothing says better (km), by the line's kind. */
const OFF: Record<number, number> = { [RANGE.coast]: 250, [RANGE.collision]: 200 };
/** The ground by a line that stays the range's own where nothing says better (km from the line: towards its other side, and towards its high side; with no high side, that far to both), by the line's kind. */
const CORE: Record<number, [number, number]> = { [RANGE.coast]: [0, 520], [RANGE.collision]: [120, 480], [RANGE.old]: [220, 220], [RANGE.arc]: [250, 200] };
/**
 * (D4053) A range's whole breadth comes from one real place: the piece's middle lies where the real belt's middle lies
 * from its line (no nearer than `MID[0]` km and no farther than `MID[1]`), and the ground that stays the range's own is
 * the real belt's breadth and `EDGE_KM` more to each side, no less than `HALF[0]` km to each side of its middle and no
 * more than `HALF[1]` (what a piece's round covers between two places).
 */
const MID: readonly [number, number] = [150, 450], HALF: readonly [number, number] = [220, 520], EDGE_KM = 80;
/** Half the breadth (km) of the own ground of a great system's range at most: the real belt whole, as Tibet is between the Himalaya and the Kunlun. */
const GREAT_HALF = 620;

/** Where along a line (km) its pieces' places lie. */
export function spotsAlong(l: BallLine): number[] {
  const L = lineKm(l), k = Math.max(1, Math.round(L / ALONG_KM));
  return Array.from({ length: k }, (_, i) => (L * (i + 0.5)) / k);
}

const p: V3 = [0, 0, 0], d: V3 = [0, 0, 0], q: V3 = [0, 0, 0], a2 = new Float64Array(2), b2 = new Float64Array(2);
/**
 * A place by a line: `off` km to one side (1 left, −1 right of the way gone: `travel` 1 as the line is listed, −1 against
 * it) of its point at `km` along it; and the angle (radians, anticlockwise from that place's east) the line runs at
 * there, the way gone.
 */
export function placeBy(l: BallLine, km: number, travel: number, side: number, off: number, radiusKm: number): { at: [number, number]; angle: number } {
  lineAt(l, km, p, d);
  beside(p, [travel * d[0], travel * d[1], travel * d[2]], side, off, radiusKm, q);
  const at = lonLatOf(q) as [number, number], f = frameAt(at[0], at[1]);
  lineAt(l, km - travel * 100, p); toPlane(f, radiusKm, p[0], p[1], p[2], a2);
  lineAt(l, km + travel * 100, p); toPlane(f, radiusKm, p[0], p[1], p[2], b2);
  return { at, angle: Math.atan2(b2[1] - a2[1], b2[0] - a2[0]) };
}

/** A real range taken for some places in a row of a planet's line. */
export interface Run {
  /** Which real range; where on it (km along it) the first place's piece comes from; which way it is gone along as the planet's line goes on (1 as listed, −1 against). */
  range: number; start: number; travel: number;
  mirror: boolean;
  /** How much farther from the real line than from the planet's the real piece's middle lies (km). */
  shift: number;
  /** How many places in a row. */
  count: number;
  cost: number;
  /** Of a range that is no trench's, laid by a planet's coast: how far behind its own coast its line lies (km), as a negative distance. */
  shore?: number;
  /** (D4053) How far from the planet's line the piece's middle lies, to its high side, and how far from the real line the real piece's, to the real range's (km). */
  offP: number; offR: number;
  /** The ground that stays the range's own: from and to (km from the planet's line, towards its high side). */
  core: [number, number];
}

/** The mean of what is known at each point of a line (`v`) between two places along it (km), and `more` km beyond each. */
export function meanAlong(v: Float32Array, l: BallLine, from: number, to: number, more = 0): number {
  const lo = Math.max(0, Math.round((Math.min(from, to) - more) / l.stepKm)), hi = Math.min(l.n - 1, Math.round((Math.max(from, to) + more) / l.stepKm));
  let s = 0, c = 0;
  for (let i = lo; i <= hi; i++) { s += v[i]; c++; }
  return c ? s / c : 0;
}
/** How much a line turns to the left between two places along it (radians, the way it is listed; `more` km beyond each). */
export function turnAlong(l: BallLine, from: number, to: number, more = 0): number {
  const lo = Math.max(0, Math.min(from, to) - more), hi = Math.min(lineKm(l), Math.max(from, to) + more), was: V3 = [0, 0, 0];
  let turn = 0;
  for (let km = lo, first = true; km <= hi + 1e-6; km += 100, first = false) {
    lineAt(l, km, p, d);
    // (From one step to the next: the angle between the two directions, to the left where the new one leans that way.)
    if (!first) turn += Math.atan2((was[1] * d[2] - was[2] * d[1]) * p[0] + (was[2] * d[0] - was[0] * d[2]) * p[1] + (was[0] * d[1] - was[1] * d[0]) * p[2], was[0] * d[0] + was[1] * d[1] + was[2] * d[2]);
    was[0] = d[0]; was[1] = d[1]; was[2] = d[2];
  }
  return turn;
}
const q50 = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, 50 * Math.round(v / 50)));

/** The middle of the piece for a place of a planet's line (`spot`: km along it), `off` km to its high side (none given: by its kind). */
export function middleOf(line: RangeLine, spot: number, radiusKm: number, off?: number): [number, number] {
  return placeBy(line.line, spot, 1, line.side || 1, off ?? (line.side ? (OFF[line.kind] ?? 0) : 0), radiusKm).at;
}

/** A run's piece for a place of the planet's line (`spot`: km along it; `first`: the run's first place's). */
export function pieceOf(run: Run, real: Range, line: RangeLine, spot: number, first: number, radiusKm: number): { at: [number, number]; from: [number, number]; turn: number; mirror: boolean } {
  const side = line.side || 1;
  const here = placeBy(line.line, spot, 1, side, run.offP, radiusKm);
  // (A real coast put on the planet's: the real trench lies as far off its coast as it does, the planet's line `COAST_KM`.)
  // (The real piece's middle lies to the real range's own high side; of one without, to the side that comes to lie on the planet's.)
  const there = placeBy(real.line, run.start + run.travel * (spot - first), run.travel, real.side && real.kind !== RANGE.arc && run.shore === undefined ? real.side * run.travel : run.mirror ? -side : side, run.offR + run.shift + (line.kind === RANGE.coast ? (run.shore ?? real.shore) - COAST_KM : 0), EARTH_KM);
  return { at: here.at, from: there.at, turn: run.mirror ? here.angle + there.angle - Math.PI : here.angle - there.angle, mirror: run.mirror };
}

/** Where a run's pieces lie from their lines, and the ground that stays the range's own (see `MID`), for a real stretch (`start` to `end`, km along the real range) on the planet's places from `from` to `to` (km along its line). */
function lieOf(line: RangeLine, r: Range, start: number, end: number, from: number, to: number, bySea = false, asked = Infinity): Pick<Run, 'offP' | 'offR' | 'core'> {
  if (line.kind === RANGE.arc || r.kind === RANGE.arc) { const off = line.side ? (OFF[line.kind] ?? 0) : 0, [back, front] = CORE[line.kind] ?? [200, 200]; return { offP: off, offR: off, core: line.side ? [-back, front] : [-Math.max(back, front), Math.max(back, front)] }; }
  const midR = r.side ? q50(meanAlong(r.across.mid, r.line, start, end, 150), MID[0], MID[1]) : 0;
  // (A range of another kind put by a planet's coast is laid by its own shore, see `pieceOf`: both middles as far from their lines.)
  const offP = bySea ? OFF[RANGE.coast] : line.side ? (r.side ? midR : q50(meanAlong(line.across.mid, line.line, from, to, 150), 100, MID[1] - 50)) : 0, offR = bySea ? offP : midR;
  // (The real belt as it comes to lie by the planet's line: its middle, and half its breadth.)
  // (No broader than the planet's place asks for: beyond that the real land is there to be chosen or not, as any land.)
  // (A great system's line keeps the real belt whole, its far edge with it: a plateau cut through its middle has no edge.)
  // (D4061: as far as its system is great, see causes.ts.)
  const most = HALF[1] + line.greatness * (GREAT_HALF - HALF[1]);
  const half = Math.max(HALF[0], Math.min(most, Math.min(line.greatness >= 1 ? Infinity : asked, meanAlong(r.across.wide, r.line, start, end, 150)) / 2 + EDGE_KM));
  let lo = Math.max(offP - most, offP - half), hi = Math.min(offP + most, offP + half);
  // (A coast's range keeps its coast: its own ground begins at the line, off the shore.)
  if (line.kind === RANGE.coast) { lo = Math.min(lo, 0); hi = Math.max(hi, 400); }
  return { offP, offR, core: [lo, hi] };
}

/** A range reads as one where it is some two and a half times as long as it is broad: how broad (km) a real range's high ground may be for a row of so many places. */
export const broadestFor = (count: number) => (count * ALONG_KM) / 2.5;
/** How broad a real range's high ground is between two places along it (km; the mean, from 150 km before the first to 150 km past the last). */
export function broadOf(r: Range, from: number, to: number): number {
  const lo = Math.min(from, to) - 150, hi = Math.max(from, to) + 150;
  let s = 0, c = 0;
  for (let i = Math.max(0, Math.round(lo / r.line.stepKm)); i <= Math.min(r.line.n - 1, Math.round(hi / r.line.stepKm)); i++) { s += r.broad[i]; c++; }
  return c ? s / c : 0;
}

/** How much worse (in the measure of how unlike two places are) a real range of one kind is for a line of another; none: not at all. */
function misfit(line: number, real: number): number | undefined {
  if (line === real) return 0;
  // (Where two continents met, an old worn range may stand as well: not every such line of a planet is a young one.)
  if (line === RANGE.collision && real === RANGE.old) return 0.25;
  if (line === RANGE.old && real === RANGE.collision) return 0.6;
  return undefined;
}

/** How much worse a real range of another kind by a sea is for a planet's coast than one above a trench; and how far its sea may lie from it (km). */
const BY_SEA = 0.3, SEA_FAR = 320;
/** How far the sea lies from a real range between two places along it, to one side (`g`: 0 left, 1 right): the middle of its points', or null where it is not by a sea all along (four fifths of it) or the sea lies far. */
function seaBy(r: Range, from: number, to: number, g: number): number | null {
  const lo = Math.max(0, Math.round(Math.min(from, to) / r.line.stepKm)), hi = Math.min(r.line.n - 1, Math.round(Math.max(from, to) / r.line.stepKm)), has: number[] = [];
  for (let i = lo; i <= hi; i++) if (Number.isFinite(r.sea![g][i])) has.push(r.sea![g][i]);
  if (has.length < 0.8 * (hi - lo + 1)) return null;
  has.sort((x, y) => x - y);
  const mid = has[has.length >> 1];
  return mid <= SEA_FAR ? mid : null;
}

/** The runs to be tried for the places of a planet's line from the `k`-th on: every real range of a kind that fits, every stretch of it (100 km apart), both ways, as it is and as in a mirror. `broadest`: step 4A's rule, that a broad real range is laid only in a long row (D4053: not any more, a range's breadth goes by its cause). */
export function runsFor(line: RangeLine, spots: number[], k: number, ranges: Range[], broadest = false, asked?: (count: number) => number): Run[] {
  const out: Run[] = [], most = Math.min(RUN, spots.length - k);
  ranges.forEach((r, i) => {
    // (By a planet's coast above a trench, where the Earth's few such ranges are used up or known at a glance: a real range of another kind that stands by a sea, its sea to the trench's side.)
    const bySea = line.kind === RANGE.coast && !!r.sea, worse = bySea ? BY_SEA : misfit(line.kind, r.kind);
    if (worse === undefined) return;
    const L = lineKm(r.line), margin = Math.min(250, L / 4);
    for (let count = most; count >= 1; count--) {
      const span = spots[k + count - 1] - spots[k];
      if (span > L - 2 * margin) continue;
      for (const travel of [1, -1]) for (const mirror of [false, true]) {
        // (The high side of the two on the same side; of a range by a sea, the side away from its sea.)
        const high = line.side * travel * (mirror ? -1 : 1);
        if (!bySea && line.side && r.side && high !== r.side) continue;
        if (bySea && r.side && high !== r.side) continue;
        for (let u = margin; u <= L - margin - span + 1e-6; u += 100) {
          const start = travel > 0 ? u : L - u, end = start + travel * span;
          // (Step 4A: broad high ground reads as a belt only where it is long: on a piece or two it stands as a block.)
          if (broadest && broadOf(r, start, end) > broadestFor(count)) continue;
          const lie = lieOf(line, r, start, end, spots[k], spots[k + count - 1], false, asked?.(count));
          if (!bySea) { out.push({ range: i, start, travel, mirror, shift: 0, count, cost: worse, ...lie }); continue; }
          const far = seaBy(r, start, end, high > 0 ? 1 : 0);
          if (far !== null) out.push({ range: i, start, travel, mirror, shift: 0, count, cost: worse, shore: -far, ...lieOf(line, r, start, end, spots[k], spots[k + count - 1], true, asked?.(count)) });
        }
      }
    }
  });
  return out;
}

/** Marks the ground by a stretch of a planet's line (`from` to `to` km along it) as the range's own (`mark`: with what), on a ball's cells (`n` a side of a face); `more`: that much (km) farther every way; `across`: from and to where across the line (km towards its high side; none given: by its kind). */
export function markCore(core: Uint8Array | Int16Array, n: number, line: RangeLine, from: number, to: number, radiusKm: number, more = 0, across?: readonly [number, number], mark = 1): void {
  const [back, front] = CORE[line.kind] ?? [200, 200], lo = (across ? across[0] : line.side ? -back : -Math.max(back, front)) - more, hi = (across ? across[1] : line.side ? front : Math.max(back, front)) + more;
  for (let km = from - more; km <= to + more; km += 20) {
    lineAt(line.line, km, p, d);
    for (let off = lo; off <= hi; off += 20) { beside(p, d, line.side || 1, off, radiusKm, q); core[ballCell(n, q)] = mark; }
  }
}
