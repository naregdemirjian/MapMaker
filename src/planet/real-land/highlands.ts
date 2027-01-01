// Land from the real Earth (Map Studio, D4068): a planet's high lands, and the real high ground most like each.
//
// A planet's own high land stands in lumps (its engine's plateaus: smooth tops, straight sides), many of them, each
// some 1,000 km across. The Earth's stands in a few great highlands with real fronts all round: Tibet between the
// Himalaya and the Kunlun, the Andes' high middle between its two cordilleras, and lesser ones (Iran, Ethiopia, Mexico,
// the Rockies, Mongolia). A real range laid along a plate line alone has whatever lies behind it on the Earth, and the
// planet's high land behind the line is lost. So, once the ranges are laid, each lump is looked at (choose.ts):
//   - where a range lies on it, that range's own real land goes on over what of the lump is still free, by the
//     range's own motion of the ball: one real land, with no join between the range and its high land;
//   - else, and where a range's own ground lies low on it, the real high ground whose heights lie most like the lump's
//     as they read at some 50 km: where the planet's high land ends, the real one ends too, in a real front. A real
//     place whose high ground goes on past the lump most of the way round is not taken: it would be a plateau cut out
//     of open high ground, with a cut for an edge.
// A high land is laid by one motion of the ball, in as many pieces as its size needs (one piece reaches 720 km), so
// that it is one real land with no join inside it. The Earth has almost no high land closed all round at a lump's
// size but the Andes' high middle: many lumps keep what their ranges gave them.
import { islandsOf, type Island } from './islands.ts';
import { ballCell, ballRead } from './ball.ts';
import { SHAPE_N, type Shape } from './describe.ts';
import { EARTH_KM, frameAt, fromPlane } from './pieces.ts';
import { dirOf, type V3 } from '../detail/cube.ts';

/** A planet's land above this (m, as it reads at some 50 km) in one piece of at least so much ground (km²) is a high land of its own. */
export const HIGH_M = 2000, HIGH_KM2 = 40_000;
/** The real ground that goes with a high land, its fronts and foothills: down to this height (m, as laid). */
export const FOOT_M = 1200;
/** How far round a high land (km) the planet's ground is looked at with it: what lies beside a high land says how it ends. */
export const HIGH_AROUND_KM = 250;
/** A real high land is laid no lower and no higher than by these (the form stays the real one's: see `LIFT` in choose.ts). */
export const HIGH_LIFT: readonly [number, number] = [0.8, 1.25];

/** A ball's high lands, the largest first: each with its middle, ground, length and breadth, and how high it stands above `level` (`high`: the mean, m). */
export function highLandsOf(s: Shape, level = HIGH_M, least = HIGH_KM2): Island[] {
  const d: V3 = [0, 0, 0], two = new Float32Array(2), W = 2 * Math.max(256, Math.round((1024 * s.radiusKm) / EARTH_KM));
  return islandsOf((lon, lat) => { dirOf(lon, lat, d); ballRead(SHAPE_N, [s.tall, s.share], d, two); return two[1] > 0.5 ? two[0] - level : -1; }, s.radiusKm, least, Infinity, W).sort((a, b) => b.km2 - a.km2);
}

/** The roots of a ball's land heights as they read at some 50 km (0: sea), on the cells of `SHAPE_N`: on this scale a difference looks about the same at any height. */
export function rootsOf(s: Shape): Float32Array {
  return Float32Array.from(s.tall, (v, k) => (s.share[k] > 0.5 && v > 0 ? Math.sqrt(v) : 0));
}

/** A real place for a high land: where from, turned and mirrored how, lifted by how much, and how unlike the two lie (the mean square of the difference of their heights' roots). */
export interface HighPlace { from: [number, number]; turn: number; mirror: boolean; lift: number; unlike: number }

const TURNS = 24;
/** Real land lower than the planet's high land counts that much more against it than land that lies otherwise: the height is what a high land is for, and a low plateau of the right outline is no stand-in for it. */
const LOWER = 6;
/**
 * The real places most like a planet's high land at `at` (reaching `reachKm` from there): of `places` (the Earth's
 * high places), every way each can lie. The heights are held side by side on the flat plane round the high land's
 * middle, out to `HIGH_AROUND_KM` beyond it; the real land's are lifted by the one factor that brings them nearest
 * (within `HIGH_LIFT`). `skip`: real places not to be used.
 */
export function likeHighLands(planetRoots: Float32Array, earthRoots: Float32Array, places: ReadonlyArray<readonly [number, number]>, at: readonly [number, number], reachKm: number, radiusKm: number, lot: () => number, keep = 24, skip?: (from: [number, number]) => boolean): HighPlace[] {
  const far = reachKm + HIGH_AROUND_KM, step = Math.max(40, Math.min(70, far / 14)), m = Math.ceil(far / step), f0 = frameAt(at[0], at[1]), p = new Float64Array(3);
  // The planet's side: each spot's height, and its direction from the middle as the Earth's plane will read it.
  const sx: number[] = [], sy: number[] = [], sz: number[] = [], sp: number[] = [];
  let SP = 0;
  for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
    const x = i * step, y = j * step, r = Math.hypot(x, y);
    if (r > far) continue;
    fromPlane(f0, radiusKm, x, y, p);
    const v = planetRoots[ballCell(SHAPE_N, p)], a = r / EARTH_KM, s = r < 1e-9 ? 1 / EARTH_KM : Math.sin(a) / r;
    sx.push(x * s); sy.push(y * s); sz.push(Math.cos(a)); sp.push(v); SP += v * v;
  }
  const n = sp.length, e = new Float64Array(3), se = new Float32Array(n), high = Math.sqrt(HIGH_M);
  /** How unlike a way of lying is, on every `each`th spot, and the lift: the one that brings the real land's height to the planet's where the planet's land is high. */
  const unlike = (from: readonly [number, number], turn: number, mirror: boolean, each: number): [number, number] => {
    const F = frameAt(from[0], from[1]), co = Math.cos(turn), si = Math.sin(turn), mm = mirror ? -1 : 1, a = mm * co, b = mm * si, c = -si, d = co;
    let eIn = 0, pIn = 0;
    for (let q = 0; q < n; q += each) {
      const X = a * sx[q] + b * sy[q], Y = c * sx[q] + d * sy[q], Z = sz[q];
      e[0] = Z * F.c[0] + X * F.e[0] + Y * F.n[0]; e[1] = Z * F.c[1] + X * F.e[1] + Y * F.n[1]; e[2] = Z * F.c[2] + X * F.e[2] + Y * F.n[2];
      const v = earthRoots[ballCell(SHAPE_N, e)];
      se[q] = v;
      if (sp[q] >= high) { eIn += v * v; pIn += sp[q] * sp[q]; }
    }
    const lift = Math.max(HIGH_LIFT[0], Math.min(HIGH_LIFT[1], eIn > 0 ? pIn / eIn : HIGH_LIFT[1])), root = Math.sqrt(lift);
    let s = 0, count = 0;
    for (let q = 0; q < n; q += each) { const dv = root * se[q] - sp[q]; s += dv * dv * (dv < 0 && sp[q] >= high ? LOWER : 1); count++; }
    return [s / count, lift];
  };
  // Every place, every turn, each also as in a mirror, on a few spots; the best of them on all.
  const first: Array<{ i: number; t: number; mirror: boolean; v: number }> = [];
  for (let i = 0; i < places.length; i++) {
    if (skip?.(places[i] as [number, number])) continue;
    for (let mi = 0; mi < 2; mi++) for (let t = 0; t < TURNS; t++) first.push({ i, t, mirror: mi === 1, v: unlike(places[i], (2 * Math.PI * t) / TURNS, mi === 1, 5)[0] });
  }
  first.sort((a, b) => a.v - b.v);
  const out: HighPlace[] = first.slice(0, 12 * keep).map((c) => { const from: [number, number] = [places[c.i][0], places[c.i][1]], turn = (2 * Math.PI * c.t) / TURNS, [v, lift] = unlike(from, turn, c.mirror, 1); return { from, turn, mirror: c.mirror, lift, unlike: v }; }).sort((a, b) => a.unlike - b.unlike);
  // (No two of them the same real ground lying the same way.)
  const few: HighPlace[] = [];
  for (const c of out) {
    if (few.length >= keep) break;
    if (few.some((o) => o.mirror === c.mirror && Math.abs(o.from[1] - c.from[1]) < 3 && Math.cos(o.turn - c.turn) > 0.9 && Math.hypot((o.from[0] - c.from[0]) * Math.cos((c.from[1] * Math.PI) / 180), o.from[1] - c.from[1]) < 2.5)) continue;
    few.push(c);
  }
  // Each moved and turned a little, to where it lies best.
  for (const c of few) for (let t = 0; t < 40; t++) {
    const wide = t < 14 ? 1 : t < 28 ? 0.5 : 0.25, F = frameAt(c.from[0], c.from[1]), a = 2 * Math.PI * lot(), km = 90 * wide * Math.sqrt(lot());
    fromPlane(F, EARTH_KM, km * Math.cos(a), km * Math.sin(a), e);
    const from: [number, number] = [(Math.atan2(e[1], e[0]) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, e[2]))) * 180) / Math.PI], turn = c.turn + (lot() - 0.5) * 0.3 * wide;
    if (skip?.(from)) continue;
    const [v, lift] = unlike(from, turn, c.mirror, 1);
    if (v < c.unlike) { c.from = from; c.turn = turn; c.lift = lift; c.unlike = v; }
  }
  return few.sort((a, b) => a.unlike - b.unlike);
}
