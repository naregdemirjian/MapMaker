// (D6013) "Deep space" in 3D: the sums. The dust of the flat map stands in space as a thin wavy layer; a line of
// sight is followed through it in steps over the ground, and what it meets in each step is the flat map's own
// picture of that place. The graphics card does these sums for every point (render-engine/star-space-3d-shaders.ts);
// they are written here too, plainly, so that they can be tested without one.
// Design: docs/research/star-maps/looks/BUILD.md part 4, trial/deep2.py.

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

/** A square of ground kept as pictures: its left and bottom (light-years), its side, and its points to a light-year. */
export interface GroundLevel { x: number; y: number; size: number; ppl: number; n: number; whole: boolean }

/**
 * The squares of ground a view needs, the finest first: one round the place looked at, as fine as the picture is
 * there (`ppl`: the picture's points to a light-year at that place); the whole ground out to `cover` light-years
 * from the map's middle; and one between where those two are far apart. Each has `n` points a side at most.
 */
export function levelsWanted(o: { tx: number; ty: number; ppl: number; n: number; cover: number }): GroundLevel[] {
  const n = Math.max(16, Math.round(o.n)), wholePpl = n / (2 * o.cover);
  const whole: GroundLevel = { x: -o.cover, y: -o.cover, size: 2 * o.cover, ppl: wholePpl, n, whole: true };
  if (!(o.ppl > wholePpl * 1.15)) return [whole];
  const round = (ppl: number): GroundLevel => {
    // (Set to a coarse net, so that a small slide of the view keeps it.)
    const size = n / ppl, net = size / 16;
    return { x: Math.round((o.tx - size / 2) / net) * net, y: Math.round((o.ty - size / 2) / net) * net, size, ppl, n, whole: false };
  };
  const out = [round(o.ppl)];
  if (o.ppl > wholePpl * 3.4) out.push(round(Math.max(Math.sqrt(o.ppl * wholePpl), o.ppl / 4)));
  out.push(whole);
  return out;
}

/** Whether a square of ground in hand will do for the one wanted: at rest nearly the same, while the view moves anything that holds the place and is not much too coarse or fine. */
export function levelDoes(kept: GroundLevel, want: GroundLevel, moving: boolean): boolean {
  if (kept.whole !== want.whole) return false;
  if (want.whole) return kept.size >= want.size * 0.999 && (moving ? kept.size <= want.size * (END_MOST + 0.1) : kept.size <= want.size * 1.001 && kept.n === want.n);
  const off = Math.max(Math.abs(kept.x + kept.size / 2 - (want.x + want.size / 2)), Math.abs(kept.y + kept.size / 2 - (want.y + want.size / 2))) / kept.size, r = kept.ppl / want.ppl;
  return moving ? off < 0.3 && r > 0.45 && r < 2.4 : off < 0.07 && r > 0.8 && r < 1.25 && kept.n === want.n;
}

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
