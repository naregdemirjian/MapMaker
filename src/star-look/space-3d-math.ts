// (D6013) "Deep space" in 3D: the sums. The dust of the flat map stands in space as a thin wavy layer; a line of
// sight is followed through it in steps over the ground, and what it meets in each step is the flat map's own
// picture of that place. The graphics card does these sums for every point (render-engine/star-space-3d-shaders.ts);
// they are written here too, plainly, so that they can be tested without one.
// Design: docs/research/star-maps/looks/BUILD.md part 4, trial/deep2.py.

import { hash2, pcg } from './space-math.ts';

export type Vec3 = [number, number, number];

/**
 * The camera of a map seen in 3D, as Deep space needs it: camera.ts's `Deep`, with lengths on the picture in the
 * picture's own points (`scale`: points to a light-year at the place circled; `cx`, `cy`: the middle).
 */
export interface DeepCam { target: Vec3; right: Vec3; up: Vec3; toward: Vec3; near: number; scale: number; cx: number; cy: number }

/** Nearer the camera than this share of its distance to what it circles, nothing is drawn (as camera.ts). */
const NEAREST = 0.05;

/** A place in space on the picture: x, y, and how many times nearer than the place circled it looks; null behind the camera. */
export function deepPx(c: DeepCam, x: number, y: number, z: number): Vec3 | null {
  const rx = x - c.target[0], ry = y - c.target[1], rz = z - c.target[2];
  const w = 1 - (rx * c.toward[0] + ry * c.toward[1] + rz * c.toward[2]) * c.near;
  if (!(w > NEAREST)) return null;
  const f = c.scale / w;
  return [c.cx + (rx * c.right[0] + ry * c.right[1] + rz * c.right[2]) * f, c.cy - (rx * c.up[0] + ry * c.up[1] + rz * c.up[2]) * f, 1 / w];
}

/**
 * The line of sight through a point of the picture: a place on it (`o`, in the plane through the place circled),
 * the way it runs, away from the camera (`v`, of length 1), and where on it the camera stands (`cam`: so far
 * before `o`; minus infinity without perspective).
 */
export function rayOf(c: DeepCam, ox: number, oy: number): { o: Vec3; v: Vec3; cam: number } {
  const a = (ox - c.cx) / c.scale, b = -(oy - c.cy) / c.scale;
  const side = [0, 1, 2].map((i) => c.right[i] * a + c.up[i] * b);
  const o = [0, 1, 2].map((i) => c.target[i] + side[i]) as Vec3, d = [0, 1, 2].map((i) => c.toward[i] - side[i] * c.near), len = Math.hypot(d[0], d[1], d[2]);
  return { o, v: [-d[0] / len, -d[1] / len, -d[2] / len], cam: c.near > 0 ? -len / c.near : -Infinity };
}

/** How much of a bell curve lies below `u` widths from its middle (0 to 1). The card's own approximation, exact to a millionth. */
export function phi(u: number): number {
  const x = Math.abs(u) * Math.SQRT1_2, t = 1 / (1 + 0.3275911 * x);
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return u < 0 ? 0.5 - 0.5 * e : 0.5 + 0.5 * e;
}

/** (1 - e^(-q y)) / (1 - e^(-y)): the share `q` of a thick layer's light that a part of it gives, the part holding `q` of its dust. */
export const lightShare = (q: number, y: number): number => (y < 1e-3 ? q : (1 - Math.exp(-q * y)) / (1 - Math.exp(-y)));

/** How far the next step of a line goes: long away from the layer, short in it (`part`: widths of the layer to a step). `u`: how many widths over the layer's middle it is. */
export const strideAt = (u: number, sigma: number, vz: number, vh: number, i: number, part: number, most: number): number =>
  Math.min(most, ((Math.max(Math.abs(u) - 2.5, 0) * 0.8 + part) * sigma) / (Math.abs(vz) + 0.3 * vh)) * (1 + 0.015 * i);

const within = (u: number): number => Math.max(-2, Math.min(2, u));
/** Where in a step its dust is met: the middle of the part of the layer (two widths each way) the step passes. */
export function meetAt(s0: number, u0: number, s1: number, u1: number): number {
  const d = u1 - u0;
  return Math.abs(d) < 1e-4 ? 0.5 * (s0 + s1) : s0 + (s1 - s0) * Math.max(0, Math.min(1, ((within(u0) + within(u1)) / 2 - u0) / d));
}

/** What the flat map shows at a place of the ground: the dust's own light, how much dust, the nebulae's glow, and the layer there. */
export interface GroundAt { light: Vec3; dust: number; glow: Vec3; height: number; sigma: number }

/**
 * A line of sight followed through the layer, as the card does it: the light it gathers and how much of what lies
 * behind is let through, colour by colour. `ground`: the flat map at a place; `kappa`: how strongly dust dims red,
 * green and blue; `from`, `to`: the part of the line to follow.
 */
export function followRay(o: Vec3, v: Vec3, from: number, to: number, ground: (x: number, y: number) => GroundAt, kappa: Vec3, opts: { steps?: number; slices?: number; graze?: number; most?: number } = {}): { light: Vec3; through: Vec3 } {
  const part = 4 / (opts.slices ?? 7), graze = opts.graze ?? 0.16, vh = Math.hypot(v[0], v[1]), path = 1 / Math.max(Math.abs(v[2]), graze);
  const kbar = (kappa[0] + kappa[1] + kappa[2]) / 3, light: Vec3 = [0, 0, 0], through: Vec3 = [1, 1, 1];
  let mean = 1;
  const at = (s: number): { u: number; sigma: number } => { const g = ground(o[0] + v[0] * s, o[1] + v[1] * s); return { u: (o[2] + v[2] * s - g.height) / g.sigma, sigma: g.sigma }; };
  let sa = from, a = at(sa);
  for (let i = 0; i < (opts.steps ?? 150) && sa < to; i++) {
    const sb = Math.min(to, sa + strideAt(a.u, a.sigma, v[2], vh, i, part, opts.most ?? 4)), b = at(sb), share = Math.abs(phi(b.u) - phi(a.u));
    if (share > 0.0008) {
      const sj = meetAt(sa, a.u, sb, b.u), g = ground(o[0] + v[0] * sj, o[1] + v[1] * sj), tb = kbar * g.dust, q = share * path, qe = share * Math.min(path, 2);
      for (let k = 0; k < 3; k++) { light[k] += mean * (g.light[k] * lightShare(q, tb) + g.glow[k] * lightShare(qe, tb)); through[k] *= Math.exp(-kappa[k] * g.dust * q); }
      mean *= Math.exp(-tb * q);
    }
    sa = sb; a = b;
  }
  return { light, through };
}

/**
 * The dust ends beyond the map. Seen from nearly straight above it must not (the flat map's dust has no end, and
 * the glide between the two views would jump): so many times further out it ends, by how far the camera is tilted.
 */
export function endScale(tiltDeg: number): number {
  const t = Math.max(0, Math.min(1, (tiltDeg - 8) / 22)), s = t * t * (3 - 2 * t);
  return 1 + 3 * (1 - s);
}
/** The largest `endScale`. */
export const END_MOST = 4;

/** How much a star's dimming by the dust before it is 3D's own (1) and not the flat map's rule (0), by the camera's tilt: the glide between the views must not jump. */
export function starBlend(tiltDeg: number): number {
  const t = Math.max(0, Math.min(1, (tiltDeg - 4) / 21));
  return t * t * (3 - 2 * t);
}

/**
 * How much dust counts against a star that lies behind `dust` of it: all of thin dust, and never more than so much of
 * thick. A bright star behind the thickest cloud is a faint red ember, not gone.
 */
export const STAR_DUST_MOST = 2.6;
export const dustBefore = (dust: number): number => STAR_DUST_MOST * (1 - Math.exp(-dust / STAR_DUST_MOST));

/** Dust nearer the camera than so many times its distance to what it circles thins out, and is gone at the first: the camera flies through the layer as through mist, with no edge where it cuts it. */
export const NEAR_FADE: [number, number] = [0.06, 0.22];

/** The sixteen ways the slope of a cell of noise can point (the shaders' `G`). */
const WAYS: Array<[number, number]> = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);
const ease5 = (f: number): number => f * f * f * (f * (f * 6 - 15) + 10);
/**
 * How high the middle of the layer stands at a place (light-years, for waves of full strength): the shaders'
 * FS_WAVE, number for number. `size`: how wide a wave is (light-years).
 */
export function waveAt(x: number, y: number, size: number, seed: number): number {
  const lot = pcg(seed * 8 + 131), px = x / size + 2.2, py = y / size - 6.1, ix = Math.floor(px), iy = Math.floor(py);
  let s = 0, a = 0.5;
  for (let i = 0; i < 3; i++) {
    const m = 1 << i, qx = (px - ix) * m + 17.1 * i, qy = (py - iy) * m - 9.7 * i, fx = Math.floor(qx), fy = Math.floor(qy), cx = ix * m + fx, cy = iy * m + fy, dx = qx - fx, dy = qy - fy;
    const at = (u: number, v: number): number => { const w = WAYS[hash2((cx + u) >>> 0, (cy + v) >>> 0, (lot + i * 101) >>> 0) & 15]; return w[0] * (dx - u) + w[1] * (dy - v); };
    const ux = ease5(dx), uy = ease5(dy), low = at(0, 0) * (1 - ux) + at(1, 0) * ux, high = at(0, 1) * (1 - ux) + at(1, 1) * ux;
    s += a * (low * (1 - uy) + high * uy);
    a /= 2;
  }
  return 12 * s;
}

/** What a picture shows of the layer: the place in its middle, how many times nearer than the place circled it looks, and how far round that place the picture shows the layer (light-years). */
export interface Seen { x: number; y: number; near: number; reach: number }

/**
 * Where the picture meets the layer. The camera circles a place on or off the map's plane, and the layer waves up to
 * some light-years over and under that plane: seen aslant, or flown at, what is in the middle of the picture can lie
 * far from the place circled. So lines of sight all over the picture are followed to the layer (`height`: how high it
 * stands at a place; `top`: further from the plane it never is; `cover`: beyond so far from the map's middle there is
 * no dust), and what they meet is weighed, the middle of the picture most: the outcome slides as the camera does.
 */
export function seenOf(c: DeepCam, w: number, h: number, height: (x: number, y: number) => number, top: number, cover: number): Seen {
  const met: Array<{ x: number; y: number; g: number; k: number; first: boolean }> = [];
  for (let j = 0; j <= 10; j++) for (let i = 0; i <= 12; i++) {
    const { o, v, cam } = rayOf(c, (w * i) / 12, (h * j) / 10), len = Number.isFinite(cam) ? -cam : 1e9;
    let s0 = Number.isFinite(cam) ? cam * 0.95 : -1e6, s1 = 1e6;
    if (Math.abs(v[2]) > 1e-5) { const ta = (top - o[2]) / v[2], tb = (-top - o[2]) / v[2]; s0 = Math.max(s0, Math.min(ta, tb)); s1 = Math.min(s1, Math.max(ta, tb)); } else if (Math.abs(o[2]) > top) continue;
    const a = v[0] * v[0] + v[1] * v[1], b = o[0] * v[0] + o[1] * v[1], q = b * b - a * (o[0] * o[0] + o[1] * o[1] - cover * cover);
    if (a > 1e-9) { if (q <= 0) continue; s0 = Math.max(s0, (-b - Math.sqrt(q)) / a); s1 = Math.min(s1, (-b + Math.sqrt(q)) / a); } else if (q < 0) continue;
    if (!(s1 > s0)) continue;
    const n = Math.max(3, Math.min(48, Math.ceil(((s1 - s0) * Math.max(Math.sqrt(a), 0.1)) / 3))), over = (s: number): number => o[2] + v[2] * s - height(o[0] + v[0] * s, o[1] + v[1] * s);
    const dx = i / 6 - 1, dy = j / 5 - 1, g = Math.exp(-(dx * dx + dy * dy) / 0.32);
    let sa = s0, fa = over(s0), first = true;
    for (let m = 1; m <= n; m++) {
      const sb = s0 + ((s1 - s0) * m) / n, fb = over(sb);
      if (fa * fb <= 0 && fa !== fb) {
        const s = sa + ((sb - sa) * fa) / (fa - fb), away = 1 + s / len;
        if (away > NEAR_FADE[0] * 1.5) { met.push({ x: o[0] + v[0] * s, y: o[1] + v[1] * s, g, k: 1 / away, first }); first = false; }
      }
      sa = sb; fa = fb;
    }
  }
  if (!met.length) return { x: c.target[0], y: c.target[1], near: 1, reach: 0 };
  let sw = 0, sx = 0, sy = 0, sg = 0, sl = 0, reach = 0;
  for (const p of met) if (p.first) { const u = p.g * p.k * p.k; sw += u; sx += u * p.x; sy += u * p.y; sg += p.g; sl += p.g * Math.log(p.k); }
  const x = sx / sw, y = sy / sw;
  for (const p of met) reach = Math.max(reach, Math.hypot(p.x - x, p.y - y));
  return { x, y, near: Math.exp(sl / sg), reach };
}

/** A square of ground kept as pictures: its left and bottom (light-years), its side, and its points to a light-year. */
export interface GroundLevel { x: number; y: number; size: number; ppl: number; n: number; /** All the ground that has dust: it stays where it is, whatever the view. */ whole: boolean }

/**
 * The squares of ground a view needs, the finest first: one round the place looked at, as fine as the picture is
 * there (`ppl`: the picture's points to a light-year at that place); where the picture shows more than that one
 * holds, another as large as is seen (`reach`), or the whole ground out to `cover` light-years from the map's middle;
 * and one between where those two are far apart. Each has `n` points a side at most.
 */
export function levelsWanted(o: { x: number; y: number; ppl: number; n: number; cover: number; reach: number }): GroundLevel[] {
  const n = Math.max(16, Math.round(o.n)), wholePpl = n / (2 * o.cover);
  const whole = (m: number): GroundLevel => ({ x: -o.cover, y: -o.cover, size: 2 * o.cover, ppl: m / (2 * o.cover), n: m, whole: true });
  // (Seen from far off the whole ground needs fewer points: twice as fine as the picture is in its middle, for what lies nearer.)
  if (!(o.ppl > wholePpl * 1.15)) return [whole(Math.min(n, Math.max(64, Math.ceil((o.ppl * 2 * o.cover * 2) / 64) * 64)))];
  const round = (ppl: number): GroundLevel => {
    // (Set to a coarse net, so that a small slide of the view keeps it.)
    const size = n / ppl, net = size / 16;
    return { x: Math.round((o.x - size / 2) / net) * net, y: Math.round((o.y - size / 2) / net) * net, size, ppl, n, whole: false };
  };
  // (`half`: what is seen and a little more. The net takes up to a sixteenth of a square's half.)
  const fine = round(o.ppl), half = o.reach * 1.08 + 1 / o.ppl, all = (h: number): GroundLevel => round(n / (2 * h * 1.0667));
  if (half <= (fine.size / 2) * 0.93) return [fine];
  if (half <= (fine.size / 2) * 1.2) return [all(half)];
  // (What is seen changes a little with every turn: the outer square comes in steps of a fifth.)
  const step = Math.pow(1.2, Math.ceil(Math.log(half) / Math.log(1.2) - 1e-6)), outer = step * 1.0667 >= o.cover * 0.8 ? whole(n) : all(step), out = [fine];
  if (o.ppl > outer.ppl * 3.4) out.push(round(Math.max(Math.sqrt(o.ppl * outer.ppl), o.ppl / 4)));
  out.push(outer);
  return out;
}

/** Whether a square of ground holds all that is seen round a place (`reach` light-years), or all there is. */
export const levelHolds = (l: GroundLevel, x: number, y: number, reach: number): boolean => l.whole || (l.x <= x - reach && l.y <= y - reach && l.x + l.size >= x + reach && l.y + l.size >= y + reach);

/** Whether a square of ground in hand will do for the one wanted: at rest nearly the same, while the view moves anything that holds the place and is not much too coarse or fine. */
export function levelDoes(kept: GroundLevel, want: GroundLevel, moving: boolean): boolean {
  if (want.whole !== kept.whole) return false;
  if (want.whole) return kept.size >= want.size * 0.999 && (moving ? kept.size <= want.size * (END_MOST + 0.1) && kept.n >= want.n * 0.45 : kept.size <= want.size * 1.001 && kept.n === want.n);
  const off = Math.max(Math.abs(kept.x + kept.size / 2 - (want.x + want.size / 2)), Math.abs(kept.y + kept.size / 2 - (want.y + want.size / 2))) / kept.size, r = kept.ppl / want.ppl;
  return moving ? off < 0.3 && r > 0.45 && r < 2.4 : off < 0.07 && r > 0.8 && r < 1.25 && kept.n === want.n;
}

/** Whether a square of ground in hand can stand in for the outer one wanted for a frame or two, until its turn comes to be made: it holds all that is seen, and is not hopelessly coarse. */
export const levelServes = (kept: GroundLevel, want: GroundLevel, x: number, y: number, reach: number): boolean => levelHolds(kept, x, y, reach) && kept.ppl > want.ppl * 0.2 && kept.ppl < want.ppl * 5;

/** The far sky's lens: so many points of the design to a radian (it does not grow with the zoom). */
export const SKY_LENS = 1300;

/**
 * Where a point of the picture looks into the far sky: its place on the sky's own flat sheet (points of the
 * design), for the half of the sky under the map (`below`) and the half over it (`above`), and how much of each
 * shows (the two are mixed round the map's own level). Looking straight down this is the flat map's own far sky,
 * turned as the map is; as the camera turns, the sky turns with it, all round.
 * `unit`: the picture's points to a point of the design.
 */
export function skyPlace(c: DeepCam, ox: number, oy: number, unit: number): { below: [number, number]; above: [number, number]; share: number; angle: number } {
  const qx = ox - c.cx, qy = -(oy - c.cy), r = Math.hypot(qx, qy), al = r / (SKY_LENS * unit);
  const dir = [0, 1, 2].map((i) => -c.toward[i] * Math.cos(al) + (r > 1e-9 ? ((c.right[i] * qx + c.up[i] * qy) / r) * Math.sin(al) : 0));
  const angle = Math.acos(Math.max(-1, Math.min(1, -dir[2]))), hl = Math.hypot(dir[0], dir[1]), ex = hl > 1e-9 ? dir[0] / hl : 0, ey = hl > 1e-9 ? dir[1] / hl : 0;
  const t = Math.max(0, Math.min(1, (angle - (80 * Math.PI) / 180) / ((20 * Math.PI) / 180)));
  return { below: [SKY_LENS * angle * ex, -SKY_LENS * angle * ey], above: [SKY_LENS * (Math.PI - angle) * ex, -SKY_LENS * (Math.PI - angle) * ey], share: 1 - t * t * (3 - 2 * t), angle };
}
