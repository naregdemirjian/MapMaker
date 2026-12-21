// How rings are drawn (step 11a, D917; galaxy-rings.ts places them): look 5's way, as its arms are drawn.
// - The face-on maps read a field of the rings' own (`ringPieces`, laid with the arms' program into a second map, read by
//   MAP5R_FS beside the arms' field): the ring's young light as an arm's ridge, its glowing gas as an arm's band, and its
//   old light added to the old disc's (an inner or outer ring of a lens-shaped galaxy is old light). Unlike the arms'
//   field it is not faded inside the bar, so a nuclear ring shows round the heart.
// - Along each ring, star complexes with their groups and pink glowing regions (`ringClouds`), as look 5 lays them along
//   an arm, more clumped as Clumps says; and a dust lane on its inner edge, broken in places.
// - The painter (computers without 3D) reads the same ring across as a formula (`ringLightAt`).
// The ring's light varies round it (brighter at the bar's ends for an inner ring, uneven as Clumps says) and its course
// wanders a little; every number from its own seed. Pure arithmetic: the same in Node and the browser.
import type { StudioModel } from './galaxy-shape.ts';
import type { RingModel } from './galaxy-rings.ts';
import { ringHash } from './galaxy-rings.ts';
import { clamp, cloudShare, drawnAt, gauss, sizeOf, stream, CLOUD_KIND } from './galaxy-clouds.ts';
import { ARM_PIECE_FLOATS } from './galaxy-arms.ts';

/** A ring's own periodic wave round it (t radians): a few sines with phases from its seed, about −1 to 1. */
function wave(seed: number, salt: number, t: number): number {
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    const ph = ((ringHash(seed, salt, k, 1) + 0.5) / 4294967296) * Math.PI * 2, f = [2, 3, 5, 8][k];
    sum += Math.sin(f * t + ph) / (1 + k * 0.6);
  }
  return sum / 1.9;
}
/** How a ring's light varies round it (mean about 1): uneven as Clumps says; an inner ring brighter at the bar's ends (t 0 and π). */
export const ringShare = (g: RingModel, t: number): number => Math.max(0.15, (1 + 0.45 * g.clumps * wave(g.seed, 2, t)) * (g.kind === 1 ? 1 + 0.3 * Math.cos(2 * t) : 1));
/** Where a ring lies at t (radians round it, from its long axis), in the arms' frame (before the 3D's push). */
export function ringAt(g: RingModel, t: number): [number, number] {
  const f = 1 + 0.03 * wave(g.seed, 1, t), u = g.r * f * Math.cos(t), v = g.r * g.axis * f * Math.sin(t);
  const c = Math.cos(g.angle), s = Math.sin(g.angle);
  return [u * c - v * s, u * s + v * c];
}
/** A ring's length round (Ramanujan's). */
const around = (g: RingModel): number => { const a = g.r, b = g.r * g.axis; return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); };

/**
 * The pieces the rings are laid on their field with (the arms' program, ARM_PIECE_FLOATS each): each ring a closed
 * loop of pieces about two thirds of its width apart, `young` strengths (its ridge and glowing band) and `old` (its old
 * light), drawn in two passes.
 */
export function ringPieces(m: StudioModel): { young: Float32Array; old: Float32Array } {
  const young: number[] = [], old: number[] = [];
  for (const g of m.rings ?? []) {
    const n = Math.max(24, Math.min(4000, Math.ceil(around(g) / (g.width / 1.5))));
    const ts = Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2), pts = ts.map((t) => ringAt(g, t));
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i], prev = pts[(i + n - 1) % n], next = pts[(i + 1) % n];
      const back = Math.hypot(x - prev[0], y - prev[1]), fwd = Math.hypot(next[0] - x, next[1] - y);
      const way = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      const side = -Math.sin(way) * x + Math.cos(way) * y >= 0 ? 1 : -1, w = g.width;
      const cross = ((x - prev[0]) * (next[1] - y) - (y - prev[1]) * (next[0] - x)) / (back * fwd);
      const kappa = Math.max(-0.5 / w, Math.min(0.5 / w, (-cross * side) / ((back + fwd) / 2)));
      const sh = ringShare(g, ts[i]);
      young.push(x, y, way, back, fwd, w * side, g.young * sh * RC.smooth, kappa);
      old.push(x, y, way, back, fwd, w * side, g.old * (0.6 + 0.4 * sh), kappa);
    }
  }
  return { young: new Float32Array(young), old: new Float32Array(old) };
}
export { ARM_PIECE_FLOATS as RING_PIECE_FLOATS };

/** The clouds' writer (eight numbers each, CLOUD_FLOATS, as galaxy-clouds.ts writes them; dust as galaxy-dust.ts's pieces). */
class Out {
  data: number[] = [];
  add(x: number, y: number, a: number, b: number, lum: number, kind: number, angle: number, turn: number): void {
    if (!(lum > 0) || !(a > 0) || !(b > 0)) return;
    this.data.push(x, y, a, b, lum, kind, angle, turn);
  }
  stars(x: number, y: number, a: number, b: number, light: number, angle: number, turn: number): void { this.add(x, y, a, b, (2 * light) / (Math.PI * a * b), CLOUD_KIND.stars, angle, turn); }
  glow(x: number, y: number, r: number, light: number, turn: number): void { this.add(x, y, r, r, (2 * light) / (Math.PI * r * r), CLOUD_KIND.glow, 0, turn); }
}

/** The numbers of a ring's clouds and dust: its light carried by clouds as an arm's; the share in its groups and glowing gas; its lane. */
const RC = {
  /**
   * How much brighter a ring's smooth young light is drawn than an arm's (the maps keep LOOK5.smooth of an arm's, the
   * clouds the rest): a ring's light is more even than an arm's, its clouds carry `clouds` of it.
   */
  smooth: 2.0, clouds: 0.5,
  keep: 0.3, groups: [3, 6], glow: { light: 0.2, nuclear: 0.28, n: [1, 3] }, lane: { across: -0.7, width: [0.3, 60, 650], depth: 2.0, run: [4, 8], gap: [1, 2.5], gaps: 0.3 } } as const;

/**
 * A galaxy's rings as clouds and dust (look 5's clouds' numbers, CLOUD_FLOATS each; none without rings): along each
 * ring complexes of young stars at uneven gaps (wider apart, so brighter, the clumpier it is), each with groups round it
 * and a few glowing regions; and its dust lane on its inner edge. `seed`: the galaxy's clouds' seed. Each place is drawn
 * where the 3D's push takes the ring (`drawnAt`), as the field is read.
 */
export function ringClouds(m: StudioModel, seed: number): Float32Array {
  const out = new Out(), share = (RC.clouds * cloudShare(m.birth ?? 1)) / cloudShare(1);
  (m.rings ?? []).forEach((g, gi) => {
    const P = around(g), w = g.width;
    const lam = share * 1.6 * Math.exp(-g.r / (m.disc * 3.5)) * g.young * 1.66 * w;
    const lo = Math.min(g.knots[0], w * 0.5), hi = Math.max(lo * 1.5, Math.min(g.knots[1], w * 2));
    const spread = 1 + 1.6 * g.clumps;
    // (Complexes round it: their place by length round, turned into t.)
    let s = 0;
    for (let c = 0; s < P && c < 4000; c++) {
      const u = stream(seed, 0x7100 + gi, g.seed % 65521, c);
      const D = sizeOf(u(), lo, hi, 1.3);
      // (Uneven gaps, some knots touching, some far apart; their light uneven too, so that the ring is no string of pearls.)
      const gap = (D * (0.5 + 1.3 * Math.min(4, -Math.log(1 - u() * 0.999))) + w * 0.5) * spread;
      const sc = s + gap / 2;
      s += gap;
      if (sc >= P) break;
      const t = (sc / P) * Math.PI * 2, [px, py] = ringAt(g, t), [qx, qy] = ringAt(g, t + 0.01);
      const way = Math.atan2(qy - py, qx - px), nx = Math.sin(way), ny = -Math.cos(way);
      const out1 = (nx * px + ny * py) >= 0 ? 1 : -1;
      const L = lam * gap * ringShare(g, t) * Math.exp(0.55 * clamp(gauss(u), -2.5, 2.5) - 0.15);
      const across = w * (0.05 + 0.38 * clamp(gauss(u), -2, 2)) * out1;
      const [x, y] = drawnAt(m, px + nx * across, py + ny * across);
      const st = 1 + 0.6 * u(), ha = (D / 2) * Math.sqrt(st), hb = D / 2 / Math.sqrt(st);
      out.stars(x, y, ha, hb, L * RC.keep, way + (u() - 0.5) * 1.2, u() * 100);
      const ng = RC.groups[0] + Math.floor(u() * (RC.groups[1] - RC.groups[0] + 1));
      const wts = Array.from({ length: ng }, () => 0.3 + u()), sum = wts.reduce((a, b) => a + b, 0);
      wts.forEach((wt) => {
        const d = D * (0.15 + 0.3 * u()), al = ha * 0.8 * clamp(gauss(u), -2, 2), ac = hb * 0.6 * clamp(gauss(u), -2, 2);
        out.stars(x + al * Math.cos(way) - ac * Math.sin(way), y + al * Math.sin(way) + ac * Math.cos(way), d / 2, d / 2 / (1 + 0.3 * u()), (L * (1 - RC.keep) * wt) / sum, u() * Math.PI, u() * 100);
      });
      // (Glowing regions just inside it, the pink of new stars: more in a nuclear ring, its hot spots.)
      const nh = RC.glow.n[0] + Math.floor(u() * (RC.glow.n[1] - RC.glow.n[0] + 1)), gl = L * (g.kind === 0 ? RC.glow.nuclear : RC.glow.light);
      for (let i = 0; i < nh; i++) {
        const dr = sizeOf(u(), Math.min(40, D * 0.3), Math.max(60, Math.min(1500, D * 0.6)), 1.2), al = ha * clamp(gauss(u), -2, 2), ac = -w * 0.2 * out1 + hb * 0.4 * clamp(gauss(u), -2, 2);
        out.glow(x + al * Math.cos(way) - ac * Math.sin(way), y + al * Math.sin(way) + ac * Math.cos(way), dr / 2, gl / nh, u() * 100);
      }
    }
    // Its dust lane on its inner edge: runs of pieces with gaps between, as an arm's lane is broken.
    if (g.dust > 0.01) {
      const lw = clamp(w * RC.lane.width[0], RC.lane.width[1], RC.lane.width[2]), step = lw * 0.75, depth = RC.lane.depth * g.dust;
      const u = stream(seed, 0x7200 + gi, g.seed % 65521, 0);
      let at = u() * step * 4, on = true, left = (RC.lane.run[0] + RC.lane.run[1] * u()) * w;
      for (let i = 0; at < P && i < 20000; i++) {
        if (on) {
          const t = (at / P) * Math.PI * 2, [px, py] = ringAt(g, t), [qx, qy] = ringAt(g, t + 0.01);
          const way = Math.atan2(qy - py, qx - px), nx = Math.sin(way), ny = -Math.cos(way), o1 = (nx * px + ny * py) >= 0 ? 1 : -1;
          const off = w * (RC.lane.across + 0.08 * wave(g.seed, 3, t)) * o1;
          const [x, y] = drawnAt(m, px + nx * off, py + ny * off);
          out.add(x, y, Math.max(step, lw * 0.6), lw / 2, (depth * (0.7 + 0.6 * u())) / 1.77, 3, way, gi * 13.7 + i * 0.37);
        }
        at += step;
        left -= step;
        if (left <= 0) {
          on = on ? u() > RC.lane.gaps : true;
          left = (on ? RC.lane.run[0] + RC.lane.run[1] * u() : RC.lane.gap[0] + RC.lane.gap[1] * u()) * w;
        }
      }
    }
  });
  return new Float32Array(out.data);
}

/**
 * The rings' light at a place of the arms' frame, as the painter reads it (computers without 3D): the young light's
 * ridge, the old light and the glowing band across each ring, as the field holds them.
 */
export function ringLightAt(rings: readonly RingModel[], x: number, y: number): { young: number; old: number; glow: number } {
  let young = 0, old = 0, glow = 0;
  for (const g of rings) {
    const c = Math.cos(g.angle), s = Math.sin(g.angle), u = x * c + y * s, v = -x * s + y * c;
    const e = Math.hypot(u / g.r, v / (g.r * g.axis));
    if (e < 1e-6) continue;
    const t = Math.atan2(v / g.axis, u), along = Math.hypot(u, v) / e, d = (e - 1 - 0.03 * wave(g.seed, 1, t)) * along, q = d / g.width;
    if (Math.abs(q) > 5) continue;
    const sh = ringShare(g, t);
    young += g.young * sh * (q < 0 ? Math.exp(-q * q / 0.85) : Math.exp(-q * q / 3.4));
    old += g.old * (0.6 + 0.4 * sh) * Math.exp(-q * q / 7);
    const qp = (q + 0.45) / 0.5;
    glow += g.young * sh * Math.exp(-qp * qp);
  }
  return { young, old, glow };
}
