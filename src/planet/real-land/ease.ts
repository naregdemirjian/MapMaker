// Land from the real Earth (Map Studio, D4040): the two sides of a join brought to one height.
//
// Two real places meet along a join, and the land of one may lie some thousand metres above the other's: cut there, it
// would end in a wall. So towards a join the land of both goes over, on some 100 km to each side, into a height between
// theirs (nearer the lower: high land comes down to a plain, as a plateau does; a plain is not made hills of). It is done
// with the factor each piece keeps for its land's height (pieces.ts, `land`): so no shore moves, no lake is filled, and
// the same land comes out at any fineness.
import { ballRead } from './ball.ts';
import { bell } from './cut.ts';
import { SHAPE_N, type Shape } from './describe.ts';
import { finder, type Recipe } from './lay.ts';
import { earthOf, fromPlane, planeRead, toPlane, FACTOR_KM, FACTOR_N, OWN_KM, OWN_N, REACH_KM, type Piece } from './pieces.ts';

/** How wide a join is eased (km: the bell's width), and how close to its rim (km) a piece no longer counts whole. */
const EASE_KM = 60, RIM_KM = 120;
/** Heights this low (m) count as alike; the least a piece's land is made of by it, and the most (steeper it looks false close in). */
const LOW_M = 40, LEAST = 0.12, MOST = 1.9;

/** How much of each place is a piece's own, told over a wide join (0 to 1), nothing of it left at its rim. */
function wideOwn(p: Piece): Float32Array {
  const n = OWN_N, h = (n - 1) / 2, w = bell(Float32Array.from(p.own, (v) => v / 255), n, EASE_KM / OWN_KM);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const t = Math.max(0, Math.min(1, (REACH_KM - Math.hypot(i - h, j - h) * OWN_KM) / RIM_KM)); w[k] *= t * t * (3 - 2 * t); }
  return w;
}

/** Eases every join of a planet's pieces: changes their factors for the land's height. */
export function easeJoins(recipe: Recipe, earth: Shape): void {
  const R = recipe.radiusKm, find = finder(recipe), wide = recipe.pieces.map(wideOwn), h = (FACTOR_N - 1) / 2;
  const p = new Float64Array(3), xy = new Float64Array(2), e = new Float64Array(3), two = new Float32Array(2), out = recipe.pieces.map((q) => q.land.slice());
  for (let i = 0; i < find.laid.length; i++) for (let j = 0, k = 0; j < FACTOR_N; j++) for (let c = 0; c < FACTOR_N; c++, k++) {
    const x = (c - h) * FACTOR_KM, y = (h - j) * FACTOR_KM;
    if (Math.hypot(x, y) > REACH_KM) continue;
    fromPlane(find.laid[i].at, R, x, y, p);
    const near = find.near(p);
    let left = 1, all = 0, sum = 0, mine = -1;
    for (let q = near.length - 1; q >= 0; q--) {
      const m = find.laid[near[q]];
      if (left < 0.002 && near[q] !== i) continue;
      toPlane(m.at, R, p[0], p[1], p[2], xy);
      if (Math.hypot(xy[0], xy[1]) >= REACH_KM + 1) continue;
      earthOf(m, xy[0], xy[1], e);
      ballRead(SHAPE_N, [earth.tall, earth.near], e, two);
      const high = two[0] * planeRead(m.piece.land, FACTOR_N, FACTOR_KM, xy[0], xy[1]);
      if (near[q] === i) mine = high;
      const take = left * Math.max(0, Math.min(1, planeRead(wide[near[q]], OWN_N, OWN_KM, xy[0], xy[1])));
      left -= take;
      // (Where its real place has hardly any land it has no height to meet.)
      const some = take * Math.min(1, two[1] / 0.1);
      all += some; sum += some / (high + LOW_M);
    }
    if (mine < 0 || all < 0.01) continue;
    const was = recipe.pieces[i].land[k];
    out[i][k] = Math.min(Math.max(was, MOST), was * Math.max(LEAST, (all / sum - LOW_M + 10) / (mine + 10)));
  }
  recipe.pieces.forEach((q, i) => q.land.set(out[i]));
}
