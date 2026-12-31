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

/** How far apart along a line its pieces lie (km), and how many in a row come from one real range. */
export const ALONG_KM = 800, RUN = 3;
/** How far from its line, to the high side, a piece's middle lies (km), by the line's kind. */
const OFF: Record<number, number> = { [RANGE.coast]: 250, [RANGE.collision]: 200 };
/** The ground by a line that stays the range's own (km from the line: towards its other side, and towards its high side; with no high side, that far to both), by the line's kind. */
const CORE: Record<number, [number, number]> = { [RANGE.coast]: [0, 520], [RANGE.collision]: [120, 480], [RANGE.old]: [220, 220] };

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
}

/** The middle of the piece for a place of a planet's line (`spot`: km along it). */
export function middleOf(line: RangeLine, spot: number, radiusKm: number): [number, number] {
  return placeBy(line.line, spot, 1, line.side || 1, line.side ? (OFF[line.kind] ?? 0) : 0, radiusKm).at;
}

/** A run's piece for a place of the planet's line (`spot`: km along it; `first`: the run's first place's). */
export function pieceOf(run: Run, real: Range, line: RangeLine, spot: number, first: number, radiusKm: number): { at: [number, number]; from: [number, number]; turn: number; mirror: boolean } {
  const off = line.side ? (OFF[line.kind] ?? 0) : 0, side = line.side || 1;
  const here = placeBy(line.line, spot, 1, side, off, radiusKm);
  // (A real coast put on the planet's: the real trench lies as far off its coast as it does, the planet's line `COAST_KM`.)
  const there = placeBy(real.line, run.start + run.travel * (spot - first), run.travel, run.mirror ? -side : side, off + run.shift + (real.kind === RANGE.coast && line.kind === RANGE.coast ? real.shore - COAST_KM : 0), EARTH_KM);
  return { at: here.at, from: there.at, turn: run.mirror ? here.angle + there.angle - Math.PI : here.angle - there.angle, mirror: run.mirror };
}

/** How much worse (in the measure of how unlike two places are) a real range of one kind is for a line of another; none: not at all. */
function misfit(line: number, real: number): number | undefined {
  if (line === real) return 0;
  // (Where two continents met, an old worn range may stand as well: not every such line of a planet is a young one.)
  if (line === RANGE.collision && real === RANGE.old) return 0.25;
  if (line === RANGE.old && real === RANGE.collision) return 0.6;
  return undefined;
}

/** The runs to be tried for the places of a planet's line from the `k`-th on: every real range of a kind that fits, every stretch of it (100 km apart), both ways, as it is and as in a mirror. */
export function runsFor(line: RangeLine, spots: number[], k: number, ranges: Range[]): Run[] {
  const out: Run[] = [], most = Math.min(RUN, spots.length - k);
  ranges.forEach((r, i) => {
    const worse = misfit(line.kind, r.kind);
    if (worse === undefined) return;
    const L = lineKm(r.line), margin = Math.min(250, L / 4);
    for (let count = most; count >= 1; count--) {
      const span = spots[k + count - 1] - spots[k];
      if (span > L - 2 * margin) continue;
      for (const travel of [1, -1]) for (const mirror of [false, true]) {
        // (The high side of the two on the same side.)
        if (line.side && r.side && line.side !== r.side * travel * (mirror ? -1 : 1)) continue;
        for (let u = margin; u <= L - margin - span + 1e-6; u += 100) out.push({ range: i, start: travel > 0 ? u : L - u, travel, mirror, shift: 0, count, cost: worse });
      }
    }
  });
  return out;
}

/** Marks the ground by a stretch of a planet's line (`from` to `to` km along it) as the range's own, on a ball's cells (`n` a side of a face). */
export function markCore(core: Uint8Array, n: number, line: RangeLine, from: number, to: number, radiusKm: number): void {
  const [back, front] = CORE[line.kind] ?? [200, 200], lo = line.side ? -back : -Math.max(back, front), hi = line.side ? front : Math.max(back, front);
  for (let km = from; km <= to; km += 20) {
    lineAt(line.line, km, p, d);
    for (let off = lo; off <= hi; off += 20) { beside(p, d, line.side || 1, off, radiusKm, q); core[ballCell(n, q)] = 1; }
  }
}
