// Land from the real Earth (Map Studio, D4040): how a ball's land is described, a planet's and the Earth's alike, so that
// a real place like a planet's can be found: how much of the ground around is land, how high the land lies, how deep the
// sea is, how rough the land is. Nothing finer than what a planet's own shape can be trusted for (some 600 km across)
// is read from the first three; the roughness says of what kind the land there is.
import { ballCells, ballCell, ballRead, smoothOnBall } from './ball.ts';
import { frameAt, fromPlane, EARTH_KM } from './pieces.ts';
import { dirOf, type V3 } from '../detail/cube.ts';
import type { ElevationGrid } from '../../terrain/grid.ts';

/** Cells a side of a face of the fields a ball is described by (about 39 km on an Earth), and of the widely smoothed ones. */
const FINE = 256, WIDE = 128;

/** A ball described: fields on the cube's faces (`FINE` cells a side unless said). */
export interface Shape {
  radiusKm: number;
  /** Heights' means of each cell (m), and the share of it that is land. */
  mean: Float32Array; share: Float32Array;
  /** Within some 100 km: the share of land; how rough the land is (the square root of its heights' spread within a cell, m). */
  near: Float32Array; rough: Float32Array;
  /** Within some 50 km: how high the land lies (m). */
  tall: Float32Array;
  /** Within some 200 km (`WIDE` cells a side): how high the land lies and how deep the sea is (m), and the share of land. */
  high: Float32Array; deep: Float32Array; wide: Float32Array;
}

/** Describes a ball from heights read cell by cell: `each` gives every cell's direction, height (m) and size. */
export function shapeOf(radiusKm: number, each: (put: (p: ArrayLike<number>, h: number, area: number) => void) => void): Shape {
  const n = 6 * FINE * FINE, a = new Float64Array(n), s = new Float64Array(n), sl = new Float64Array(n), al = new Float64Array(n), s2 = new Float64Array(n), sd = new Float64Array(n);
  each((p, h, area) => {
    const k = ballCell(FINE, p);
    a[k] += area; s[k] += area * h;
    if (h > 0) { al[k] += area; sl[k] += area * h; s2[k] += area * h * h; } else sd[k] -= area * h;
  });
  const mean = new Float32Array(n), share = new Float32Array(n), spread = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    if (a[k] > 0) { mean[k] = s[k] / a[k]; share[k] = al[k] / a[k]; }
    if (al[k] > 0) spread[k] = Math.max(0, s2[k] / al[k] - (sl[k] / al[k]) ** 2);
  }
  const near = smoothOnBall(FINE, [share], 90 / radiusKm).fields[0];
  const rough = smoothOnBall(FINE, [spread], 80 / radiusKm, share).fields[0];
  for (let k = 0; k < n; k++) rough[k] = Math.sqrt(Math.sqrt(rough[k]));
  const tall = smoothOnBall(FINE, [Float32Array.from(sl, (v, k) => (al[k] > 0 ? v / al[k] : 0))], 50 / radiusKm, share).fields[0];
  // The wide fields, from the means of four cells.
  const W = WIDE, m = 6 * W * W, lw = new Float32Array(m), lh = new Float32Array(m), dw = new Float32Array(m), dh = new Float32Array(m), whole = new Float32Array(m), r = FINE / WIDE;
  for (let f = 0; f < 6; f++) for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
    const k = (f * FINE + j) * FINE + i, o = (f * W + ((j / r) | 0)) * W + ((i / r) | 0);
    if (!(a[k] > 0)) continue;
    whole[o]++; lw[o] += al[k] / a[k]; lh[o] += sl[k] / a[k]; dw[o] += 1 - al[k] / a[k]; dh[o] += sd[k] / a[k];
  }
  for (let o = 0; o < m; o++) { if (lw[o] > 0) lh[o] /= lw[o]; if (dw[o] > 0) dh[o] /= dw[o]; if (whole[o] > 0) { lw[o] /= whole[o]; dw[o] /= whole[o]; } }
  const high = smoothOnBall(W, [lh], 200 / radiusKm, lw), deep = smoothOnBall(W, [dh], 200 / radiusKm, dw), wide = smoothOnBall(W, [lw], 200 / radiusKm).fields[0];
  return { radiusKm, mean, share, near, rough, tall, high: high.fields[0], deep: deep.fields[0], wide };
}

/** A longitude and latitude grid of heights described (the shipped Earth, or a map's own picture of its planet). */
export function shapeOfGrid(g: ElevationGrid, radiusKm: number): Shape {
  const { width: W, height: H, data, step } = g, co = new Float64Array(W), si = new Float64Array(W), p: V3 = [0, 0, 0];
  for (let i = 0; i < W; i++) { const lo = (-180 + ((i + 0.5) * 360) / W) * (Math.PI / 180); co[i] = Math.cos(lo); si[i] = Math.sin(lo); }
  return shapeOf(radiusKm, (put) => {
    for (let j = 0; j < H; j++) {
      const la = (90 - ((j + 0.5) * 180) / H) * (Math.PI / 180), c = Math.cos(la), s = Math.sin(la);
      for (let i = 0; i < W; i++) { p[0] = c * co[i]; p[1] = c * si[i]; p[2] = s; put(p, data[j * W + i] * step, c); }
    }
  });
}

/**
 * The places round a middle by which two pieces are held side by side: rings, each of as many places, so that turning a
 * piece by a step moves every ring's values along by one, and laying it as in a mirror runs them backwards.
 */
export const RINGS = [90, 220, 350, 480, 610], SPOKES = 24, SPOTS = RINGS.length * SPOKES;
/** What is held side by side at each: the share of land near, how high, how rough (0 where there is no land), how deep. */
export const KINDS = 4;

const p3 = new Float64Array(3), v3 = new Float32Array(3), w3 = new Float32Array(3);
/**
 * A place of a ball described: `KINDS` values at each spot round its middle (spot = ring × SPOKES + spoke; a spoke
 * counted anticlockwise from the east), each scaled so that a difference of 1 is a plain one.
 */
export function describe(s: Shape, lon: number, lat: number, out: Float32Array, o = 0): void {
  const f = frameAt(lon, lat);
  for (let r = 0; r < RINGS.length; r++) for (let q = 0; q < SPOKES; q++, o += KINDS) {
    const a = (2 * Math.PI * q) / SPOKES;
    fromPlane(f, s.radiusKm, RINGS[r] * Math.cos(a), RINGS[r] * Math.sin(a), p3);
    spotOf(s, p3, out, o);
  }
}
/** One spot's values, at a direction. */
export function spotOf(s: Shape, p: ArrayLike<number>, out: Float32Array, o: number): void {
  ballRead(FINE, [s.near, s.rough], p, v3);
  ballRead(WIDE, [s.high, s.deep], p, w3);
  out[o] = v3[0] * 4;
  out[o + 1] = Math.sqrt(Math.max(0, w3[0])) / 9;
  out[o + 2] = v3[1] / 4;
  out[o + 3] = Math.sqrt(Math.max(0, w3[1])) / 25;
}

/** The factors that bring a real place's land and sea to a planet's: how high the land and how deep the sea lies there, against here. */
export function factorsAt(planet: Shape, px: ArrayLike<number>, earth: Shape, ex: ArrayLike<number>, out: number[]): void {
  ballRead(WIDE, [planet.high, planet.deep, planet.wide], px, v3);
  ballRead(WIDE, [earth.high, earth.deep, earth.wide], ex, w3);
  // (Where hardly any land, or hardly any sea, is near, the factor there says little: it goes to 1.)
  const l = Math.min(1, Math.min(v3[2], w3[2]) / 0.15), d = Math.min(1, Math.min(1 - v3[2], 1 - w3[2]) / 0.15);
  out[0] = Math.exp(l * Math.log((v3[0] + 120) / (w3[0] + 120)));
  out[1] = Math.exp(d * Math.log((v3[1] + 300) / (w3[1] + 300)));
}

/** Places spread evenly over a ball (degrees), about `km` apart; `spin` turns the whole set, so that no place is special. */
export function evenPlaces(radiusKm: number, km: number, spin = 0): Array<[number, number]> {
  const n = Math.max(4, Math.round((4 * Math.PI * radiusKm * radiusKm) / (0.866 * km * km))), golden = Math.PI * (3 - Math.sqrt(5)), out: Array<[number, number]> = [];
  const tilt = spin * 1.3, ct = Math.cos(tilt), st = Math.sin(tilt), cs = Math.cos(spin * 2.1), ss = Math.sin(spin * 2.1);
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - z * z), a = i * golden, x = r * Math.cos(a), y = r * Math.sin(a);
    const x1 = x * cs - y * ss, y1 = x * ss + y * cs, z2 = z * ct + x1 * st, x2 = x1 * ct - z * st;
    out.push([(Math.atan2(y1, x2) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, z2))) * 180) / Math.PI]);
  }
  return out;
}

export { FINE as SHAPE_N, WIDE as SHAPE_WIDE, EARTH_KM, ballCells, dirOf };
