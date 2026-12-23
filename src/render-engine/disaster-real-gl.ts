// The Realistic look of the kinds that play in seconds, on the graphics card (D13007, the overhaul's step 5). It has a
// canvas of its own, so that what a nuclear strike draws (`disaster-stamps.ts`) is not touched. This file only draws;
// `disaster-real.ts` knows what an earthquake or an eruption looks like and fills the layers.
//
//   Ground    craters, broken and burnt ground, a dead forest: each worked out point by point from its own number, lit
//             from the north-west like the map's relief, so that no two are alike and none is blurred close in; cut
//             by the land.
//   Cracks    a broken fault: short pieces, each dark with a pale edge; on the sea floor seen dimly through the water.
//   Ripples   the ground's shaking as light and dark crests running out round a fault (fainter over the sea), and a
//             shock in the air.
//   Clouds    many puffs summed as heights (the highest shows), then lit as one surface: a column of ash, thrown
//             ground, dust, steam. What is hot in them glows.
//   Lights    a flash, a fireball's glow, fires, the trail of what falls.
//
// Everything is worked out from the numbers given, never from the clock: the same frame is the same picture.
import { Rows } from './disaster-stamps.ts';

export type RGB = readonly [number, number, number];
/** The kinds of ground a spot can be. */
export const SPOT = { crater: 1, burnt: 2, broken: 3, slopes: 4, site: 5, forest: 6, stain: 7, dot: 8, /** a crater a few points wide */ small: 9, /** land on fire, from near */ fire: 10 } as const;
const UPWARD = [SPOT.dot, SPOT.stain, SPOT.forest, SPOT.burnt, SPOT.broken, SPOT.slopes, SPOT.site, SPOT.small, SPOT.crater, SPOT.fire];
/** How a light falls off: soft (a flash), a hot core (a fire), a trail with its head at the front. */
export const LIGHT = { soft: 0, core: 1, trail: 2 } as const;

/** Puffs of one colour: lit, in the shade, and how sooty and hot parts look. */
export interface PuffColours { lit: RGB; dark: RGB; soot: RGB; hot: RGB; /** Dust: a haze without folds, the ground showing through (0 to 1). */ haze?: number }
export interface PuffBatch extends PuffColours { rows: Rows; used: boolean; /** How coarse the grid they are heaped on (`gridFor`); how large their heaps are, for the light on them (`bigFor`); which are laid later, over the others. */ grid: number; big: number; rank: number }

/** How coarse the grid is that puffs are heaped and lit on: a share of the picture's own. */
const GRIDS = [1, 0.8, 0.65, 0.5, 0.4, 1 / 3, 0.25];
/**
 * The grid of a cloud whose puffs are about `size` design points wide. Large heaps are heaped and lit on a coarser one,
 * then laid on smoothly: cloud has no sharp edges, and drawn as finely as small ones they look like rock. By the
 * cloud's own full size, never by what else is in the picture: a cloud stays the same through its play, beside
 * others, and in the pieces a large picture is drawn in.
 */
export const gridFor = (size: number): number => { const want = (16 / Math.max(16, size)) ** 0.55; return GRIDS.find((g) => g <= 1.12 * want) ?? 0.25; };
/**
 * How many times larger than usual the heaps of a cloud are whose puffs are about `size` design points wide: its folds and
 * the shadows in it, what its light is reckoned by, grow with them. (In fixed points they would be hairlines on a heap that
 * fills the screen, and the heap two flat tones, spotted like a hide.) In steps, one for each grid and a few beyond the
 * coarsest, so that many clouds of about one size are still drawn as one; where few are in view (`finely`) in steps too
 * small to see, or a cloud's light would jump as one zooms.
 */
export const bigFor = (size: number, finely = false): number => { const g = gridFor(size), s = finely ? 16 * 1.05 ** Math.round(Math.log(Math.max(16, size) / 16) / Math.log(1.05)) : g > 0.25 ? 16 * g ** (-1 / 0.55) : 200 * 1.5 ** Math.max(0, Math.round(Math.log(size / 200) / Math.log(1.5))); return Math.max(1, s / 16) ** BIG_POWER; };
const BIG_POWER = 0.5;

/** The layers of a frame. */
export class RealLayers {
  // (Spots by their kind and ripples by theirs, each with a small program of its own.)
  spots = Object.values(SPOT).map(() => new Rows(14)); cracks = new Rows(12); waves = new Rows(16); shocks = new Rows(16); shades = new Rows(12); under = new Rows(12); lights = new Rows(12);
  puffs = new Map<string, PuffBatch>(); private spare: Rows[] = [];
  /** Whether few are in view: each cloud's light then goes by its own size (`bigFor`), whatever it costs to draw it apart. */
  finely = false;
  private get all(): Rows[] { return [...this.spots, this.cracks, this.waves, this.shocks, this.shades, this.under, this.lights]; }
  clear(): void {
    for (const r of this.all) r.clear();
    for (const [k, b] of this.puffs) { b.rows.clear(); if (!b.used) { this.puffs.delete(k); if (this.spare.length < 8) this.spare.push(b.rows); } b.used = false; }
  }
  get empty(): boolean { return this.count === 0; }
  get count(): number { let n = 0; for (const r of this.all) n += r.n; for (const b of this.puffs.values()) n += b.rows.n; return n; }
  /** Whether something in it is cut by the land. */
  get grounded(): boolean { return this.cracks.n + this.waves.n > 0 || this.spots.some((r) => r.n > 0); }

  /** A spot of ground: the matrix takes its square (-1 to 1 each way) to screen points round (x, y). `a`, `b`: what its kind needs. */
  spot(kind: number, x: number, y: number, m: ArrayLike<number>, seed: number, alpha: number, colour: RGB, a = 0, b = 0): void {
    if (!(alpha > 0.004)) return;
    const r = this.spots[kind - 1], o = r.next(), f = r.data;
    f[o] = x; f[o + 1] = y; f[o + 2] = m[0]; f[o + 3] = m[1]; f[o + 4] = m[2]; f[o + 5] = m[3]; f[o + 6] = kind; f[o + 7] = seed; f[o + 8] = Math.min(1, alpha); f[o + 9] = a; f[o + 10] = colour[0]; f[o + 11] = colour[1]; f[o + 12] = colour[2]; f[o + 13] = b;
  }
  /** A piece of a crack from one place to another (screen points), its half widths at both ends, how pale its edge is. */
  crack(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, seed: number, alpha: number, pale: RGB): void {
    if (!(alpha > 0.004)) return;
    const r = this.cracks, o = r.next(), f = r.data;
    f[o] = x0; f[o + 1] = y0; f[o + 2] = x1; f[o + 3] = y1; f[o + 4] = w0; f[o + 5] = w1; f[o + 6] = seed; f[o + 7] = Math.min(1, alpha); f[o + 8] = pale[0]; f[o + 9] = pale[1]; f[o + 10] = pale[2]; f[o + 11] = 0;
  }
  /** A ripple round a line (half of it: `hx`, `hy`, in the ground's own points; none: round a place), its front `radius` out from it. In the ground (`air` false) a train of crests `width` apart comes behind the front; in the air it is a shock, a thin line `width` wide. */
  ripple(x: number, y: number, shape: ArrayLike<number>, hx: number, hy: number, radius: number, width: number, alpha: number, air: boolean, colour: RGB = [1, 1, 1]): void {
    if (!(alpha > 0.004) || !(radius > 0)) return;
    const r = air ? this.shocks : this.waves, o = r.next(), f = r.data;
    f[o] = x; f[o + 1] = y; f[o + 2] = shape[0]; f[o + 3] = shape[1]; f[o + 4] = shape[2]; f[o + 5] = shape[3]; f[o + 6] = hx; f[o + 7] = hy; f[o + 8] = radius; f[o + 9] = width; f[o + 10] = Math.min(1, alpha); f[o + 11] = air ? 1 : 0; f[o + 12] = colour[0]; f[o + 13] = colour[1]; f[o + 14] = colour[2]; f[o + 15] = 0;
  }
  private round(rows: Rows, x: number, y: number, m: ArrayLike<number>, colour: RGB, alpha: number, how: number): void {
    if (!(alpha > 0.004)) return;
    const o = rows.next(), f = rows.data;
    f[o] = x; f[o + 1] = y; f[o + 2] = m[0]; f[o + 3] = m[1]; f[o + 4] = m[2]; f[o + 5] = m[3]; f[o + 6] = colour[0]; f[o + 7] = colour[1]; f[o + 8] = colour[2]; f[o + 9] = Math.min(1.6, alpha); f[o + 10] = how; f[o + 11] = 0;
  }
  /** A soft shadow. */
  shade(x: number, y: number, m: ArrayLike<number>, alpha: number): void { this.round(this.shades, x, y, m, [0.02, 0.025, 0.04], alpha, LIGHT.soft); }
  /** A light; `below`: under the clouds (fires on the ground). */
  light(x: number, y: number, m: ArrayLike<number>, colour: RGB, alpha: number, how: number, below = false): void { this.round(below ? this.under : this.lights, x, y, m, colour, alpha, how); }
  /** The puffs of a colour whose heaps are about `size` design points wide, on a grid of their own; those of a higher `rank` are laid over the others. */
  puffsOf(colour: string, colours: () => PuffColours, size = 1, rank = 1): Rows {
    const grid = gridFor(size), big = bigFor(size, this.finely), key = `${rank}|${grid}|${big}|${colour}`;
    let b = this.puffs.get(key);
    if (!b) { b = { ...colours(), rows: this.spare.pop() ?? new Rows(14), used: true, grid, big, rank }; this.puffs.set(key, b); }
    b.used = true;
    return b.rows;
  }
  /** One puff: `size` its half width (screen points), `z` how high its foot stands, `heat` and `soot` 0 to 1, `soft` how much of a haze it is (0: a billow). */
  static puff(r: Rows, x: number, y: number, shape: ArrayLike<number>, size: number, z: number, heat: number, soot: number, alpha: number, seed: number, soft = 0): void {
    if (!(alpha > 0.01) || !(size > 0.3)) return;
    const o = r.next(), f = r.data;
    f[o] = x; f[o + 1] = y; f[o + 2] = shape[0] * size; f[o + 3] = shape[1] * size; f[o + 4] = shape[2] * size; f[o + 5] = shape[3] * size; f[o + 6] = size; f[o + 7] = z; f[o + 8] = heat; f[o + 9] = Math.min(1, alpha); f[o + 10] = seed; f[o + 11] = soot; f[o + 12] = Math.min(1, soft); f[o + 13] = 0;
  }
}

export interface RealFrame {
  width: number; height: number; unit: number;
  land: { canvas: TexImageSource; key: string } | null;
  /** A piece of a larger picture (a poster's): nothing in it may go by what else is in this piece, or the next would not fit it. */
  part?: boolean;
}

const PLACE = `vec4 place(vec2 p) { return vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0); }`;
const HEAD = `#version 300 es
precision highp float;
precision highp int;`;

// ---- Ground. The light comes from the north-west: `v_l`, that way in the spot's own square, per unit of it.
const VS_SPOT = `${HEAD}
in vec2 a_corner; in vec2 i_pos; in vec4 i_m; in vec4 i_a; in vec4 i_b;
uniform vec2 u_size; uniform float u_scale; uniform sampler2D u_land; uniform bool u_masked;
out vec2 v_p; out vec2 v_l; flat out vec4 v_a; flat out vec4 v_b; flat out float v_px; flat out float v_round;
${PLACE}
void main() {
  // (Ground broken along a fault: a strip along it, not the whole square.)
  vec2 at_ = abs(i_a.x - 3.0) < 0.5 ? vec2(a_corner.x, a_corner.y * (1.0 - i_a.w)) : a_corner;
  gl_Position = place((i_pos + vec2(i_m.x * at_.x + i_m.z * at_.y, i_m.y * at_.x + i_m.w * at_.y)) * u_scale);
  // (A crater: whether land lies round it. The map draws a large one's own hollow as a lake at once: the crater is laid
  // over it whole. One in the sea leaves nothing.)
  v_round = 1.0;
  if (u_masked && (i_a.x < 1.5 || abs(i_a.x - 9.0) < 0.5)) {
    float n = 0.0;
    for (int i = 0; i < 12; i++) { float a = 0.5236 * float(i); vec2 q = 1.5 * i_a.w * vec2(cos(a), sin(a)); vec2 at = (i_pos + vec2(i_m.x * q.x + i_m.z * q.y, i_m.y * q.x + i_m.w * q.y)) * u_scale; n += textureLod(u_land, at / u_size, 0.0).a; }
    v_round = smoothstep(2.0, 5.0, n);
  }
  float det = i_m.x * i_m.w - i_m.y * i_m.z; float s = sqrt(abs(det));
  // (The way to the light, brought into the square: the inverse of the matrix, times its size.)
  vec2 L = vec2(-0.7071, -0.7071);
  v_l = vec2(i_m.w * L.x - i_m.z * L.y, -i_m.y * L.x + i_m.x * L.y) / det * s;
  v_p = at_; v_a = i_a; v_b = i_b; v_px = s * u_scale;
}`;
const FS_SPOT = (kind: number) => `${HEAD}
#define KIND ${kind}
in vec2 v_p; in vec2 v_l; flat in vec4 v_a; flat in vec4 v_b; flat in float v_px; flat in float v_round;
uniform sampler2D u_noise; uniform sampler2D u_land; uniform bool u_masked; uniform vec2 u_size; out vec4 o;
float nz(vec2 p) { return texture(u_noise, p).r; }
float sm(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec2 S;
// The way out from a crater's middle at a place, bent by lot the farther out the more: what it threw lies along it.
vec2 outward(vec2 p, float rc, float d) {
  vec2 q = p / rc * 0.2; return normalize(p + rc * 1.3 * max(0.0, d - 1.0) * (vec2(nz(q + S), nz(q + S.yx + 0.37)) - 0.5) + 1e-6);
}
// The height of a crater's ground at a place: a bowl (a flat floor and a peak where it is large), a raised rim, and what
// it threw out: a hummocky blanket, drawn out into ridges that wander away from it.
float craterAt(vec2 p, float rc, float big) {
  float len = length(p); vec2 dir = p / max(len, 1e-4);
  float d = len / rc * (1.0 + 0.2 * (nz(dir * 0.23 + S) - 0.5));
  float rough = nz(p / rc * 0.42 + S.yx) - 0.5;
  float bowl = d * d - 1.0, flat_ = max(-0.62, 1.9 * (d * d - 1.0));
  float h = d < 1.0 ? mix(bowl, flat_, big) * 0.55 : 0.0;
  h += (0.27 + 0.16 * rough) * exp(-pow((d - 1.0) / (d < 1.0 ? 0.13 : 0.34), 2.0));
  h += big * 0.3 * (0.55 + 0.9 * (rough + 0.5)) * exp(-pow(d / 0.2, 2.0));
  if (d > 1.0) { float ridge = nz(outward(p, rc, d) * 0.62 + vec2(0.07, 0.04) * d + S) - 0.5, hump = nz(p / rc * 0.8 + S) - 0.5; h += (0.17 * ridge + 0.2 * rough + 0.17 * hump) * pow(d, -0.9); }
  else h += 0.09 * rough;
  return h;
}
// The height of a volcano's slope at a place: a cone, cut by gullies that wind down it and part as they go, a crater at
// the top. (few: how near a large gully is, 0 in it.)
float slopeAt(vec2 p, out float few) {
  float l = length(p);
  vec2 q = p + (vec2(nz(p * 0.3 + S), nz(p * 0.3 + S.yx + 0.37)) - 0.5) * 1.1 * l;
  float m = max(length(q), 1e-4); vec2 d = q / m;
  few = abs(nz(d * 0.2 + 0.05 * m + S) - 0.5);
  float many = abs(nz(d * 0.52 + 0.12 * m + S.yx) - 0.5), k = sm(0.05, 0.3, l) * (1.0 - 0.7 * sm(0.4, 1.0, l));
  float c = l * (0.8 + 0.5 * nz(d * 0.25 + S.yx)) / 0.075;
  float whole = clamp(2.2 * nz(p * 0.7 + S) - 0.45, 0.15, 1.0);
  return -0.9 * l + 0.35 * l * l + k * (0.42 * whole * few + 0.2 * (1.2 - whole) * sm(0.1, 0.5, l) * many + 0.17 * nz(p * 0.8 + S.yx) + 0.05 * nz(p * 2.3 + S)) - (c < 1.0 ? 0.14 * (1.0 - c * c) : 0.0);
}
// Slid slopes at a place of the ground and a step on towards the light (by: how finely it is looked at): how high the
// fine unevenness stands over what is still whole there. (The broad unevenness is taken off: a fine speckle of many small
// scars, not a few large ones.)
vec2 slid(vec2 g, vec2 step_, float by, float dens) {
  mat2 k = mat2(0.82, 0.42, -0.57, 1.11) * (by * 2.8 / 256.0); vec2 q = k * g + S;
  // (Each repeat of the noise is taken from another place of it: no pattern is seen.)
  uvec2 t = uvec2(ivec2(floor(q)) + 65536); uint n = ((t.x * 1597334677u) ^ (t.y * 3812015801u)) * 2654435769u; n ^= n >> 15;
  q += vec2(n & 255u, (n >> 8) & 255u) / 256.0;
  float broad = textureLod(u_noise, q, 4.0).r + mix(0.2, -0.08, dens);
  return vec2(textureLod(u_noise, q, 0.0).r, textureLod(u_noise, q + k * step_, 0.0).r) - broad;
}
void main() {
  float alpha = v_a.z, len = length(v_p);
  S = vec2(fract(v_a.y * 0.61803), fract(v_a.y * 0.32471)) * 7.0;
  vec2 dir = v_p / max(len, 1e-4);
  vec3 c = v_b.rgb; float a = 0.0;
  float land = u_masked ? texture(u_land, vec2(gl_FragCoord.x / u_size.x, 1.0 - gl_FragCoord.y / u_size.y)).a : 1.0;
#if KIND == 1 || KIND == 9
    // A crater and the ground it threw out.
    float rc = v_a.w, big = v_b.a, e = max(1.5 / v_px, 0.02 * rc);
    float d = len / rc;
    if (len >= 1.0) discard;
#if KIND == 9
    // (A few points wide: a plain bowl, dark on the side towards the light and pale on the other, a raised rim, its edge a point soft.)
    float soft = clamp(1.1 / (v_px * rc), 0.06, 0.5), side = dot(dir, normalize(v_l));
    d *= 1.0 + 0.2 * (nz(dir * 0.23 + S) - 0.5);
    float in_ = 1.0 - sm(1.0 - soft, 1.0 + soft, d), rim = exp(-pow((d - 1.1) / (0.2 + 0.4 * soft), 2.0));
    float lit = clamp(0.62 - 0.62 * side * in_ * sm(0.1, 0.85, d) + (0.34 + 0.5 * side) * rim * (1.0 - 0.7 * in_), 0.0, 1.5);
#else
    float h0 = craterAt(v_p, rc, big), h1 = craterAt(v_p + vec2(e, 0.0), rc, big), h2 = craterAt(v_p + vec2(0.0, e), rc, big);
    vec2 g = vec2(h1 - h0, h2 - h0) / e * rc;
    float lit = clamp(0.62 - 1.05 * dot(g, v_l) , 0.0, 1.5);
#endif
    vec2 way = outward(v_p, rc, d);
    float streak = nz(way * 0.66 + vec2(0.05, 0.08) * d + S.yx), lobe = nz(way * 0.24 + S), patchy = nz(v_p / rc * 0.46 + S.yx);
    float reach = mix(1.7, 1.0 / rc, clamp(0.1 + 1.05 * lobe, 0.0, 1.0));
    float floor_ = 1.0 - sm(0.45, 1.0, d);
    vec3 thrown = c * (0.8 + 0.22 * (streak - 0.5) + 0.34 * (patchy - 0.5)), melt = mix(c * 0.42, vec3(0.13, 0.105, 0.09), 0.65);
    c = mix(thrown, melt, floor_ * 0.85) * mix(0.42, 1.12, lit / 1.1);
    a = d < 1.2 ? 1.0 : (1.0 - sm(1.2, reach, d)) * mix(1.0, clamp(1.5 * streak + 1.5 * patchy - 0.95, 0.0, 1.0), sm(1.3, 2.4, d));
    a = min(0.97, a) * alpha;
    land = v_round * max(land, 1.0 - sm(1.25, 1.6, d));
#elif KIND == 2
    // Burnt and flattened land: brown to black, darkest towards the middle, mottled, its edge in tongues, faintly streaked outward by the blast.
    float edge = 0.66 + 0.36 * nz(dir * 0.22 + S), t = clamp((edge - len) / edge, 0.0, 1.0);
    for (int once = 0; once < 1 && t > 0.0; once++) {
      float streak = nz(dir * 1.5 + 0.1 * v_p + S.yx), patchy = nz(v_p * 0.8 + S), out_ = sm(0.25, 0.8, len);
      a = pow(t, 0.75) * clamp(0.36 + 0.9 * patchy, 0.0, 1.0) * mix(1.0, clamp(0.3 + 1.3 * streak, 0.0, 1.0), 0.6 * out_) * 0.86 * alpha;
      c = mix(vec3(0.25, 0.19, 0.135), vec3(0.1, 0.082, 0.07), sm(0.15, 0.75, t)) * (0.82 + 0.4 * patchy);
    }
#elif KIND == 3
    // Ground broken by an earthquake (its fault runs from -a to a across the square; b: screen points a kilometre): a
    // brown wash of dust and rubble, and in it slopes that have slid, pale ragged patches, in clusters, thickest along
    // the fault. They keep their size on the screen as one comes closer (one set fades into the next, half as large on
    // the ground).
    float hl = v_a.w, rr = max(1.0 - hl, 1e-3), k = max(v_b.a, 1e-3);
    vec2 q = vec2(max(abs(v_p.x) - hl, 0.0), v_p.y) / rr; float d = length(q);
    if (d >= 1.0) discard;
    vec2 g = v_p * v_px / k; float ruin = rr * v_px / k;
    float clump = nz(g / ruin * 0.42 + S), dens = pow(1.0 - d, 1.3) * clamp(2.3 * clump - 0.22, 0.0, 1.2);
    // (Only where slopes have slid at all: a loop of one round, which is left out elsewhere also where there is no graphics card.)
    vec2 h = vec2(-1.0);
    for (int once = 0; once < 1 && dens > 0.05; once++) {
      float lv = log2(k), f = fract(lv), s0 = exp2(floor(lv)); vec2 to = v_l * 1.1 / k;
      h = mix(slid(g, to, s0, dens), slid(g, to, 2.0 * s0, dens), f);
    }
    float scar = sm(-0.01, 0.17, h.x), lee = clamp((h.x - h.y) * 7.0, -1.0, 1.0);
    float wash = 0.5 * pow(1.0 - d, 1.7) * (0.3 + nz(g / ruin * 0.9 + S.yx));
    c = mix(vec3(0.3, 0.25, 0.195), c * (0.82 + 0.9 * clamp(h.x, 0.0, 0.3)) * (1.0 + 0.3 * lee), scar); a = max(wash, 0.68 * scar) * alpha;
#elif KIND == 4
    // The slopes round a vent: a scarred grey cone, its gullies pale with what came down them, a crater at the top whose
    // rim stands in the light; its foot runs out in tongues, thinly.
    if (len >= 1.0) discard;
    float e = 1.4 / v_px, few;
    float hx = slopeAt(v_p + vec2(e, 0.0), few), hy = slopeAt(v_p + vec2(0.0, e), few), h0 = slopeAt(v_p, few);
    vec2 g = vec2(hx - h0, hy - h0) / e;
    float lit = clamp(0.66 - 0.5 * dot(g, v_l), 0.12, 1.4), patchy = nz(v_p * 0.9 + S.yx);
    vec2 w = vec2(nz(v_p * 0.35 + S), nz(v_p * 0.35 + S.yx + 0.37)) - 0.5;
    float t = clamp((0.46 + 0.62 * nz(normalize(v_p + 0.5 * w * len + 1e-5) * 0.2 + S.yx) - len) / 0.36, 0.0, 1.0);
    c = mix(vec3(0.4, 0.37, 0.335), vec3(0.235, 0.21, 0.195), 1.0 - sm(0.06, 0.42, len)) * (0.86 + 0.28 * patchy);
    c = mix(c, vec3(0.52, 0.48, 0.43), 0.6 * (1.0 - sm(0.015, 0.075, few)) * sm(0.14, 0.34, len));
    c *= mix(0.5, 1.28, lit / 1.2);
    a = t * t * (3.0 - 2.0 * t) * clamp(0.7 + 0.5 * patchy, 0.0, 1.0) * alpha;
#elif KIND == 5
    // The ruined site: bare, blackened ground, darkest where the building stood.
    float edge = 0.6 + 0.38 * nz(dir * 0.36 + S), n = nz(v_p * 0.9 + S.yx), t = clamp((edge - len) / 0.3, 0.0, 1.0);
    c = mix(vec3(0.42, 0.385, 0.33) * (0.8 + 0.4 * n), vec3(0.1, 0.09, 0.085), 1.0 - sm(0.12, 0.42, len));
    a = t * (0.6 + 0.4 * n) * alpha;
#elif KIND == 6 || KIND == 7
    // A tongue lying downwind (the square's first way), widest a third of the way out: the dead forest, tree by tree; or a stain, patchy.
    float u = 0.5 * (v_p.x + 1.0), mid = 0.5 * (nz(vec2(u * 0.3, 0.2) + S) - 0.5) * u;
    float half_ = 0.16 + 0.62 * pow(max(0.0, sin(3.1416 * min(1.0, u * 1.12))), 0.75) * (0.6 + 0.6 * nz(vec2(u * 0.45, 0.6) + S));
    float across = clamp(1.0 - abs(v_p.y - mid) / half_, 0.0, 1.0), along = sm(0.0, 0.07, u) * (1.0 - sm(0.45, 1.0, u));
    float patch_ = nz(v_p * vec2(0.62, 0.4) + S.yx), fine = nz(v_p * vec2(1.9, 1.3) + S);
    if (KIND == 6) { float t = sm(0.08, 0.62, across * along * (0.5 + 1.0 * patch_)); a = t * (0.42 + 0.42 * sm(0.3, 0.7, fine)) * alpha; c *= 0.72 + 0.5 * fine; }
    else a = sm(0.0, 1.0, across) * along * clamp(1.5 * patch_ - 0.2, 0.0, 1.0) * alpha;
#elif KIND == 10
    // Land on fire, seen from near (a: how strongly it burns; b: a front running out from burnt ground, 0, or a heap of
    // embers, 1): the front ragged, out in places, white where it is hottest, embers and black ground behind it, its
    // light on the land close by.
    if (len >= 1.0) discard;
    float on = v_a.w, heap = v_b.a, w = max(0.02, 1.2 / v_px);
    float broad = nz(v_p * 0.27 + S), mid = nz(v_p * 0.85 + S.yx), fine = nz(v_p * 2.4 + S + 0.19);
    float in_ = 0.47 - len + 1.05 * (broad - 0.5) + 0.42 * (mid - 0.5) + 0.12 * (fine - 0.5) - 1.6 * sm(0.62, 1.0, len);
    float runs = mix(sm(0.34, 0.6, nz(v_p * 0.42 + S.yx + 0.31)), 1.0, 0.7 * heap), front = exp(-pow(in_ / w, 2.0)) * runs * (1.0 - 0.55 * heap);
    float behind = in_ > 0.0 ? exp(-in_ / mix(0.09, 0.4, heap)) : 0.0, ember = behind * sm(0.52, 0.8, fine) * mix(runs, 1.0, 0.35);
    float glow = exp(-abs(in_) / 0.13) * runs * (1.0 - len), heat = clamp(on * (front + mix(0.75, 0.9, heap) * ember + heap * sm(-0.03, 0.16, in_) * (0.25 + 1.1 * sm(0.3, 0.75, mid))), 0.0, 1.0);
    vec3 hot = mix(mix(vec3(0.72, 0.15, 0.02), c, sm(0.1, 0.5, heat)), vec3(1.0, 0.93, 0.72), sm(0.62, 1.0, heat));
    float char_ = 0.62 * sm(-0.02, mix(0.34, 0.07, runs), in_) * (0.55 + 0.75 * mid) * alpha, lit_ = 0.5 * on * glow;
    // (Black ground, over it the light, over that the fire itself.)
    vec3 sum = vec3(0.075, 0.062, 0.055) * char_; a = char_;
    sum = sum * (1.0 - lit_) + vec3(0.95, 0.34, 0.06) * lit_; a = a + lit_ - a * lit_;
    sum = sum * (1.0 - heat) + hot * heat; a = a + heat - a * heat;
    c = sum / max(a, 1e-4);
#else
    // A soft spot (from far).
    float t = clamp(1.0 - len, 0.0, 1.0); a = sm(0.0, 0.7, t) * alpha;
#endif
  a *= land;
  if (a <= 0.002) discard;
  o = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;

// ---- A crack: dark, uneven, with a pale edge on its lit side.
const VS_CRACK = `${HEAD}
in vec2 a_corner; in vec4 i_ends; in vec4 i_w; in vec4 i_c;
uniform vec2 u_size; uniform float u_scale;
out vec2 v_p; flat out float v_len; flat out vec4 v_w; flat out vec4 v_c;
${PLACE}
void main() {
  vec2 a = i_ends.xy * u_scale, b = i_ends.zw * u_scale, d = b - a; float len = max(length(d), 1e-3); vec2 t = d / len, n = vec2(-t.y, t.x);
  float w = max(i_w.x, i_w.y) * u_scale, across = 3.4 * w + 3.0, more = w + 1.0;
  float u = mix(-more, len + more, a_corner.x * 0.5 + 0.5), v = a_corner.y * across;
  gl_Position = place(a + t * u + n * v);
  // (Its lit side: the one that looks north-west.)
  float side = dot(n, vec2(-0.7071, -0.7071)) > 0.0 ? 1.0 : -1.0;
  v_p = vec2(u, v * side); v_len = len; v_w = vec4(i_w.xy * u_scale, i_w.zw); v_c = i_c;
}`;
const FS_CRACK = `${HEAD}
in vec2 v_p; flat in float v_len; flat in vec4 v_w; flat in vec4 v_c;
uniform sampler2D u_noise; uniform sampler2D u_land; uniform bool u_masked; uniform vec2 u_size; uniform float u_unit; out vec4 o;
void main() {
  float land = u_masked ? texture(u_land, vec2(gl_FragCoord.x / u_size.x, 1.0 - gl_FragCoord.y / u_size.y)).a : 1.0;
  float f = clamp(v_p.x / v_len, 0.0, 1.0), w = mix(v_w.x, v_w.y, f);
  float s = v_w.z * 0.137, n = texture(u_noise, vec2(v_p.x / (90.0 * u_unit) + s, s * 1.7)).r, m = texture(u_noise, vec2(v_p.x / (52.0 * u_unit) + s * 2.3, 0.5 + s)).r;
  float hw = max(0.45, w * (0.45 + 1.1 * n)), c = (m - 0.5) * 1.5 * w;
  float past = max(max(-v_p.x, v_p.x - v_len), 0.0), d = length(vec2(past, v_p.y - c));
  float dark = 1.0 - smoothstep(hw - 0.55, hw + 0.65, d);
  float rim = (1.0 - smoothstep(0.5, 1.5, abs(v_p.y - c - hw - 0.75))) * step(past, 0.01);
  float soft = 0.34 * (1.0 - smoothstep(0.0, 2.6 * w + 2.0, d));
  float a = max(dark * 0.94, soft);
  vec3 rgb = vec3(0.07, 0.052, 0.042) * a; float pale = 0.62 * rim * (1.0 - dark);
  // (On the sea floor it is seen dimly through the water.)
  rgb = mix(vec3(0.42, 0.58, 0.68), v_c.rgb, land) * pale + rgb * (1.0 - pale); a = pale + a * (1.0 - pale);
  o = vec4(rgb, a) * v_w.w * mix(0.5, 1.0, land);
}`;

/** Laid on by squares, only where something is. */
const VS_TILE = `${HEAD}
in vec2 a_corner; in vec4 i_rect; uniform vec2 u_size;
${PLACE}
void main() { gl_Position = place(i_rect.xy + (a_corner * 0.5 + 0.5) * i_rect.zw); }`;

// ---- Ripples: how far a place is from a line, out to the crest; in the ground its slope is lit, in the air it is a thin pale line.
// (Drawn as a ring of narrow pieces, not as the whole square round it: with hundreds out at once most of each is empty.)
const RING = 9, RING_POINTS = (2 * RING + 2) * 6;
const VS_RIPPLE = `${HEAD}
in vec2 a_corner; in vec2 i_pos; in vec4 i_m; in vec4 i_a; in vec4 i_b; in vec2 i_c;
uniform vec2 u_size; uniform float u_scale;
out vec2 v_q; flat out vec4 v_a; flat out vec4 v_b; flat out vec4 v_m; flat out float v_blue;
${PLACE}
void main() {
  // (Two half circles, one round each end of the line, and the two straight sides between them.)
  int piece = gl_VertexID / 6, c = gl_VertexID % 6; bool far = c == 1 || c == 3 || c == 4, on = c == 2 || c == 4 || c == 5;
  float hl = length(i_a.xy); vec2 dir = hl > 0.01 ? i_a.xy / hl : vec2(1.0, 0.0), side = vec2(-dir.y, dir.x);
  int step_ = piece + (on ? 1 : 0), half_ = step_ <= ${RING} ? 0 : 1, at = half_ == 0 ? step_ : step_ - ${RING} - 1;
  if (at > ${RING}) { half_ = 0; at = 0; }
  float a = 3.14159265 * float(at) / float(${RING}) - 1.5707963, sg = half_ == 0 ? 1.0 : -1.0;
  vec2 d = sg * (dir * cos(a) + side * sin(a));
  float wide = i_b.y > 0.5 ? i_a.z + 0.65 * i_a.w + 1.0 : i_a.z + 1.0, in_ = max(0.0, i_a.z - (i_b.y > 0.5 ? 2.7 : 6.5) * i_a.w - 1.0);
  vec2 q = sg * i_a.xy + d * (far ? wide / cos(1.5707963 / float(${RING})) : in_ * cos(1.5707963 / float(${RING})));
  gl_Position = place((i_pos + vec2(i_m.x * q.x + i_m.z * q.y, i_m.y * q.x + i_m.w * q.y)) * u_scale);
  v_q = q; v_a = i_a; v_b = i_b; v_m = i_m; v_blue = i_c.x;
}`;
const RIPPLE_IN = `${HEAD}
in vec2 v_q; flat in vec4 v_a; flat in vec4 v_b; flat in vec4 v_m; flat in float v_blue;
uniform sampler2D u_land; uniform sampler2D u_noise; uniform bool u_masked; uniform vec2 u_size; uniform float u_unit; out vec4 o;
void main() {
  float hl = length(v_a.xy); vec2 dir = hl > 0.01 ? v_a.xy / hl : vec2(1.0, 0.0);
  vec2 r = v_q - dir * clamp(dot(v_q, dir), -hl, hl); float len = length(r), d = (len - v_a.z) / v_a.w;`;
const FS_SHOCK = `${RIPPLE_IN}
  if (abs(d) > 3.0) discard;
  // A shock in the air: a thin line with a paler band behind it.
  float line = 1.0 - smoothstep(0.32, 0.62, abs(d)), band = 0.24 * exp(-pow((d + 1.0) / 0.9, 2.0));
  float a = max(line, band) * v_b.x; o = vec4(v_b.z, v_b.w, v_blue, 1.0) * a;
}`;
const FS_WAVE = `${RIPPLE_IN}
  // The ground swells and sinks as the waves pass, crest behind crest, weaker towards the last: the slope towards the
  // light is bright, the one away from it dark.
  float x = -d; if (x < 0.0 || x > 6.5) discard;
  float land = u_masked ? texture(u_land, vec2(gl_FragCoord.x / u_size.x, 1.0 - gl_FragCoord.y / u_size.y)).a : 1.0;
  vec2 n = r / max(len, 1e-3); vec2 ns = normalize(vec2(v_m.x * n.x + v_m.z * n.y, v_m.y * n.x + v_m.w * n.y));
  float uneven = 0.55 + 0.9 * texture(u_noise, v_q / (260.0 * u_unit)).r, much = smoothstep(0.0, 0.7, x) * exp(-x / 2.1) * (1.0 - smoothstep(5.0, 6.5, x)) * uneven;
  float turn = 6.28318 * x, s = (cos(turn) * dot(ns, vec2(0.7071, 0.7071)) + 0.2 * sin(turn) + 0.08) * 1.5 * much;
  float a = clamp(abs(s), 0.0, 0.85) * v_b.x * mix(0.5, 1.0, land);
  o = vec4((s > 0.0 ? vec3(1.0, 0.985, 0.94) : vec3(0.03, 0.025, 0.03)) * a, a);
}`;

// ---- Lights and shadows.
const VS_LIGHT = `${HEAD}
in vec2 a_corner; in vec2 i_pos; in vec4 i_m; in vec4 i_c; in vec2 i_h;
uniform vec2 u_size; uniform float u_scale;
out vec2 v_p; flat out vec4 v_c; flat out float v_how;
${PLACE}
void main() { gl_Position = place((i_pos + vec2(i_m.x * a_corner.x + i_m.z * a_corner.y, i_m.y * a_corner.x + i_m.w * a_corner.y)) * u_scale); v_p = a_corner; v_c = i_c; v_how = i_h.x; }`;
const FS_LIGHT = `${HEAD}
in vec2 v_p; flat in vec4 v_c; flat in float v_how; out vec4 o;
void main() {
  float a; vec3 c = v_c.rgb;
  if (v_how > 1.5) {
    // A trail: its head at the front, bright; its tail thin, fading back.
    float u = 0.5 * (v_p.x + 1.0), w = 0.16 + 0.84 * u * u, across = abs(v_p.y) / w;
    a = clamp(1.0 - across, 0.0, 1.0); a = a * a * u * u * (1.0 - smoothstep(0.965, 1.0, u));
    c = mix(c, vec3(1.0, 0.97, 0.88), clamp(1.3 * a, 0.0, 1.0));
  } else {
    float d = length(v_p); if (d >= 1.0) discard;
    float f = 1.0 - d;
    if (v_how > 0.5) { a = f * f * f * 0.9 + 0.9 * smoothstep(0.72, 0.9, f); c = mix(c, vec3(1.0, 0.95, 0.8), smoothstep(0.62, 0.9, f)); }
    else a = f * f * (3.0 - 2.0 * f);
  }
  a = clamp(a * v_c.a, 0.0, 1.0);
  if (a <= 0.002) discard;
  o = vec4(c * a, a);
}`;

// ---- Clouds. First each puff as a round heap: its height, its heat and soot (the most of any), and how much of it covers.
const VS_PUFF = `${HEAD}
in vec2 a_corner; in vec2 i_pos; in vec4 i_m; in vec4 i_a; in vec4 i_b;
uniform vec2 u_size; uniform float u_scale; uniform vec2 u_to; uniform float u_rim;
out vec2 v_p; flat out vec4 v_a; flat out vec4 v_b;
${PLACE}
void main() { gl_Position = place((i_pos + vec2(i_m.x * a_corner.x + i_m.z * a_corner.y, i_m.y * a_corner.x + i_m.w * a_corner.y)) * u_to + u_rim); v_p = a_corner; v_a = vec4(i_a.xy * u_scale, i_a.zw); v_b = i_b; }`;
const FS_PUFF = (large: boolean) => `${HEAD}
#define LARGE ${large ? 1 : 0}
in vec2 v_p; flat in vec4 v_a; flat in vec4 v_b;
uniform sampler2D u_noise; uniform float u_high; uniform float u_wisps; out vec4 o;
void main() {
  if (dot(v_p, v_p) >= 1.0) discard;
  // (One that comes or goes is a haze for that while: no pale disc with an edge.)
  vec2 s = vec2(fract(v_b.x * 0.61803), fract(v_b.x * 0.7549)) * 5.0; float soft = max(v_b.z, 1.0 - smoothstep(0.12, 0.8, v_a.w));
  // (Its rim bent this way and that; round on top, in smaller billows.)
  vec2 bend = texture(u_noise, v_p * 0.15 + s).rg - 0.5;
  vec2 p = v_p * 1.16 + 0.62 * bend; float q = dot(p, p);
  if (q >= 1.0) discard;
  float dome = sqrt(1.0 - q), n1 = texture(u_noise, v_p * 0.36 + s.yx).r;
  // (A haze thins all the way out: no disc is seen.)
  float cov = smoothstep(0.0, mix(0.42, 0.95, soft), mix(dome, 1.0 - q, soft) + mix(0.12, 0.7, soft) * (n1 - 0.5)) * smoothstep(1.0, 0.86, dot(v_p, v_p)) * mix(1.0, 1.0 - q, soft * soft);
#if LARGE == 1
  // (Seen from near a large one that thins, or is a haze, is frayed at its rim: a plain round one would be a balloon.)
  float wisp = u_wisps * smoothstep(0.1, 0.5, soft) * smoothstep(14.0, 40.0, v_a.x);
  cov *= mix(1.0, smoothstep(0.2, 0.75, 0.5 * texture(u_noise, v_p * 0.85 + s).r + 0.5 * texture(u_noise, v_p * 2.3 + s.yx).r + 1.6 * (dome - 0.4)), wisp);
#endif
  if (cov <= 0.003) discard;
  // (A large one has finer billows on it; one that fades sinks, so that no disc is left standing.)
#if LARGE == 1
  // (Round heaps with narrow folds between: how far a value lies from the middle. Plain unevenness, as deep as it is high, is rock.)
  float fine = 0.34 * abs(texture(u_noise, v_p * 0.8 + s).r - 0.5) + 0.2 * smoothstep(16.0, 50.0, v_a.x) * abs(texture(u_noise, v_p * 1.9 + s.yx).r - 0.5) - 0.06; fine *= 1.0 + 0.6 * wisp;
#else
  float fine = 0.0;
#endif
  float h = (v_a.y + v_a.x * mix(1.0, 0.42, soft) * (0.86 * dome + 0.34 * (n1 - 0.5) + fine * dome)) * smoothstep(0.0, 0.55, v_a.w);
  o = vec4(max(0.0, h) * cov * u_high, v_a.z * cov * dome * (0.6 + 0.85 * n1), v_b.y * cov, v_a.w * cov);
}`;
// Then all of them as one surface, lit from the north-west: softly, in the large as in the small; hollows a little
// darker; what is hot glows out of the folds.
const FS_CLOUD = `${HEAD}
uniform sampler2D u_acc; uniform vec2 u_grid; uniform float u_unit; uniform float u_big; uniform float u_high; uniform vec3 u_lit; uniform vec3 u_dark; uniform vec3 u_soot; uniform vec3 u_hot; uniform float u_haze; uniform int u_rim; out vec4 o;
vec4 at(ivec2 p) { return texelFetch(u_acc, clamp(p, ivec2(0), ivec2(u_grid) - 1), 0); }
vec2 one_;
float high(vec2 p) { return textureLod(u_acc, clamp(p, vec2(0.5), u_grid - 0.5) * one_, 0.0).r; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) + u_rim; vec4 c = at(p);
  o = vec4(0.0);
  // (A loop of one round: what has no cloud is left out also where there is no graphics card.)
  for (int once = 0; once < 1 && c.a > 0.004; once++) {
  // (Its measures grow with its heaps.)
  // (Read between the points of the grid: how far the light reaches is no whole number of them, and does not jump as one zooms.)
  float k = 1.0 / u_high, h = c.r * k, U = u_unit * u_big, V = U * (1.0 + 0.1 * clamp((u_big - 1.0) / 0.3, 0.0, 1.0)), e = max(1.0, V), e2 = 4.0 * e, e3 = 13.0 * e;
  vec2 m = vec2(p) + 0.5; one_ = 1.0 / vec2(textureSize(u_acc, 0));
  float l = high(m - vec2(e, 0.0)) * k, r = high(m + vec2(e, 0.0)) * k, d = high(m - vec2(0.0, e)) * k, t = high(m + vec2(0.0, e)) * k;
  float l2 = high(m - vec2(e2, 0.0)) * k, r2 = high(m + vec2(e2, 0.0)) * k, d2 = high(m - vec2(0.0, e2)) * k, t2 = high(m + vec2(0.0, e2)) * k;
  float l3 = high(m - vec2(e3, 0.0)) * k, r3 = high(m + vec2(e3, 0.0)) * k, d3 = high(m - vec2(0.0, e3)) * k, t3 = high(m + vec2(0.0, e3)) * k;
  vec2 g1 = vec2(r - l, t - d) / (2.0 * e), g2 = vec2(r2 - l2, t2 - d2) / (2.0 * e2), g3 = vec2(r3 - l3, t3 - d3) / (2.0 * e3);
  // (A steep rim counts no more than a slope: no hard lines round each heap.)
  g1 /= 1.0 + 0.7 * length(g1);
  vec2 g = 0.2 * g1 + 0.42 * g2 + 0.85 * g3;
  float lit = 0.5 + 0.5 * dot(normalize(vec3(-g * 1.05, 1.0)), normalize(vec3(-0.66, 0.66, 0.5)));
  // (Every heap light on its round top and dark in the folds round it, whichever side the light comes from: that is what tells cloud from rock.)
  float around = 0.25 * (l2 + r2 + d2 + t2), wide = 0.25 * (l3 + r3 + d3 + t3), hollow = clamp((around - h) / (5.0 * U + 0.35 * around), 0.0, 1.0), behind = 0.0;
  float top = mix(0.8, 1.0, smoothstep(-2.6 * U, 0.9 * U, h - around)) * mix(0.66, 1.0, smoothstep(-9.0 * U, 3.0 * U, h - wide));
  for (int i = 1; i <= 3; i++) { float s = float(i * i) * 4.5 * U; float q = high(m + vec2(-0.7 * s, 0.7 * s)) * k; behind = max(behind, smoothstep(0.0, 1.1 * s, q - h - 0.8 * s)); }
  // (In the shade of large heaps the sky still lights their tops: else they are flat slabs, one on the other, seen from near.)
  float sun = smoothstep(0.16, 0.94, lit) * top * (1.0 - 0.36 * behind) * 1.12, sky = min(0.3, 0.16 * (u_big - 1.0)) * top * (0.3 + 0.7 * normalize(vec3(-g1 - g2, 1.0)).z);
  float shade = mix(sun + sky * (1.0 - min(1.0, sun)), 0.45 + 0.42 * lit, u_haze);
  vec3 lo = mix(u_dark, u_soot * 0.5, c.b), hi = mix(u_lit, u_soot * 1.1, c.b), mid = mix(lo, hi, 0.62);
  vec3 rgb = mix(lo, hi, shade);
  // (Where it is thin it has no folds of its own.)
  rgb = mix(mid, rgb, smoothstep(0.1, 0.75, c.a));
  float heat = clamp(c.g * (0.2 + 1.5 * hollow + 0.95 * (1.0 - shade)) + max(0.0, c.g - 0.72) * 1.6, 0.0, 1.0);
  vec3 fire = heat < 0.5 ? mix(u_hot * vec3(0.5, 0.3, 0.25), u_hot, heat / 0.5) : mix(u_hot, vec3(1.0, 0.93, 0.7), (heat - 0.5) / 0.5);
  rgb = mix(rgb, fire, smoothstep(0.06, 0.62, heat));
  o = vec4(rgb, 1.0) * min(1.0, c.a) * (1.0 - 0.22 * u_haze);
  }
}`;

/** Clouds heaped on a coarser grid, laid on smoothly: the coarsest by curves through its points, or their rims show its steps. */
const FS_LAY = (curved: boolean) => `${HEAD}
uniform sampler2D u_acc; uniform vec2 u_size; uniform vec2 u_cells; out vec4 o;
void main() {
#if ${curved ? 1 : 0}
  vec2 p = gl_FragCoord.xy / u_size * u_cells - 0.5, i = floor(p), f = p - i, g = 1.0 - f;
  vec2 a = g * g * g / 6.0, d = f * f * f / 6.0, b = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, c = 1.0 - a - b - d, s0 = a + b, s1 = c + d, t0 = (i - 0.5 + b / s0) / u_cells, t1 = (i + 1.5 + d / s1) / u_cells;
  o = s0.y * (s0.x * textureLod(u_acc, t0, 0.0) + s1.x * textureLod(u_acc, vec2(t1.x, t0.y), 0.0)) + s1.y * (s0.x * textureLod(u_acc, vec2(t0.x, t1.y), 0.0) + s1.x * textureLod(u_acc, t1, 0.0));
#else
  o = textureLod(u_acc, gl_FragCoord.xy / u_size, 0.0);
#endif
  if (o.a <= 0.002) discard;
}`;
/** How many points of puffs a frame may have, one over another, before their grids are made coarser still. */
const PUFF_POINTS = 2.2e6;

function program(gl: WebGL2RenderingContext, vs: string, fs: string, attribs: string[]): WebGLProgram {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`disasters seen from above: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
  }
  attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`disasters seen from above: ${gl.getProgramInfoLog(p)}`);
  return p;
}

const TILE = 32;
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; vao: WebGLVertexArrayObject };

export class RealGL {
  readonly canvas: OffscreenCanvas; private gl: WebGL2RenderingContext;
  private made = new Map<string, Prog>();
  private quad: WebGLBuffer; private inst: WebGLBuffer;
  private noiseTex: WebGLTexture; private landTex: WebGLTexture; private landKey = '';
  private targets = new Map<string, { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }>();
  private floats: boolean;
  private bySize = [new Rows(14), new Rows(14)];
  private tiles = new Rows(4); private marked = new Uint8Array(0);
  readonly max: number; private most: number;

  private constructor(canvas: OffscreenCanvas, gl: WebGL2RenderingContext) {
    this.canvas = canvas; this.gl = gl;
    this.floats = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.most = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number; this.max = Math.min(4096, this.most);
    this.quad = gl.createBuffer()!; this.inst = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.landTex = gl.createTexture()!; this.noiseTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.noiseTex);
    // (In its second number the same from another place: two in one reading.)
    const one = noiseData(), two = new Uint8Array(2 * one.length);
    for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) { two[2 * (y * NOISE + x)] = one[y * NOISE + x]; two[2 * (y * NOISE + x) + 1] = one[((x + 149) % NOISE) * NOISE + ((y + 87) % NOISE)]; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, NOISE, NOISE, 0, gl.RG, gl.UNSIGNED_BYTE, two);
    gl.generateMipmap(gl.TEXTURE_2D);
    // (One of its smaller copies at a time, not a blend of two: it is smooth, and this is what most of a frame reads.)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  static create(): RealGL | null {
    if (typeof OffscreenCanvas === 'undefined') return null;
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    return gl ? new RealGL(canvas, gl) : null;
  }
  get lost(): boolean { return this.gl.isContextLost(); }

  /** A program with its rows, made when first needed. */
  private prog(name: string, vs: string, fs: string, rows: Array<[string, number]>, uniforms: string[]): Prog {
    let m = this.made.get(name);
    if (m) return m;
    const gl = this.gl, p = program(gl, vs, fs, ['a_corner', ...rows.map((r) => r[0])]);
    const vao = gl.createVertexArray()!, stride = 4 * rows.reduce((a, r) => a + r[1], 0);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    let off = 0;
    rows.forEach(([, n], i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i + 1, 1); off += 4 * n; });
    gl.bindVertexArray(null);
    m = { p, vao, u: Object.fromEntries(['u_size', 'u_scale', ...uniforms].map((n) => [n, gl.getUniformLocation(p, n)])) };
    this.made.set(name, m);
    return m;
  }
  private target(name: string, w: number, h: number, float: boolean, smooth = false): { fbo: WebGLFramebuffer; tex: WebGLTexture } {
    const gl = this.gl;
    let t = this.targets.get(name);
    if (!t) { t = { fbo: gl.createFramebuffer()!, tex: gl.createTexture()!, w: 0, h: 0 }; this.targets.set(name, t); }
    if (t.w !== w || t.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      if (float && this.floats) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      t.w = w; t.h = h;
    }
    return t;
  }

  /** The frame's layers drawn on the context's canvas (as large as the picture, or smaller by the share returned where that is too large). */
  draw(L: RealLayers, f: RealFrame): number {
    const gl = this.gl;
    const scale = Math.min(1, this.max / Math.max(f.width, f.height)), w = Math.max(1, Math.round(f.width * scale)), h = Math.max(1, Math.round(f.height * scale)), unit = f.unit * scale;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; for (const [n, t] of this.targets) { gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex); this.targets.delete(n); } }
    const bind = (at: number, tex: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + at); gl.bindTexture(gl.TEXTURE_2D, tex); };
    const over = () => { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }, add = () => { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); };
    const use = (m: Prog) => { gl.useProgram(m.p); gl.uniform2f(m.u.u_size, w, h); gl.uniform1f(m.u.u_scale, scale); };
    const rows = (m: Prog, r: Rows, points = 6) => {
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      gl.bufferData(gl.ARRAY_BUFFER, r.data.subarray(0, r.n * r.width), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, points, r.n);
    };
    // The land, where something is cut by it.
    const masked = !!f.land && L.grounded;
    if (masked && f.land && this.landKey !== f.land.key) {
      bind(1, this.landTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.land.canvas);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.landKey = f.land.key;
    }
    // The squares of the picture that rows reach, each from its place out to `reach` points.
    const cols = Math.ceil(w / TILE), lines = Math.ceil(h / TILE);
    const box = [0, 0, 0, 0];
    const cover = (r: Rows): boolean => {
      if (this.marked.length < cols * lines) this.marked = new Uint8Array(cols * lines); else this.marked.fill(0, 0, cols * lines);
      const mk = this.marked, d = r.data;
      box[0] = cols; box[1] = lines; box[2] = -1; box[3] = -1;
      for (let i = 0, o = 0; i < r.n; i++, o += r.width) {
        const ex = Math.abs(d[o + 2]) + Math.abs(d[o + 4]), ey = Math.abs(d[o + 3]) + Math.abs(d[o + 5]), bx0 = d[o] - ex, by0 = d[o + 1] - ey, bx1 = d[o] + ex, by1 = d[o + 1] + ey;
        const x0 = Math.max(0, Math.floor((bx0 * scale - 2) / TILE)), x1 = Math.min(cols - 1, Math.floor((bx1 * scale + 2) / TILE)), y0 = Math.max(0, Math.floor((by0 * scale - 2) / TILE)), y1 = Math.min(lines - 1, Math.floor((by1 * scale + 2) / TILE));
        if (x1 < x0 || y1 < y0) continue;
        for (let ty = y0; ty <= y1; ty++) mk.fill(1, ty * cols + x0, ty * cols + x1 + 1);
        if (x0 < box[0]) box[0] = x0; if (y0 < box[1]) box[1] = y0; if (x1 > box[2]) box[2] = x1; if (y1 > box[3]) box[3] = y1;
      }
      const t = this.tiles; t.clear();
      for (let ty = 0; ty < lines; ty++) for (let tx = 0; tx < cols; tx++) {
        if (!mk[ty * cols + tx]) continue;
        let x1 = tx; while (x1 + 1 < cols && mk[ty * cols + x1 + 1]) x1++;
        const o = t.next(); t.data[o] = tx * TILE; t.data[o + 1] = ty * TILE; t.data[o + 2] = (x1 - tx + 1) * TILE; t.data[o + 3] = TILE;
        tx = x1;
      }
      return t.n > 0;
    };
    gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0);

    // From the ground up: the ground in its own colours, cut by the land.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
    const grounds = (m: Prog) => { bind(1, this.landTex); bind(2, this.noiseTex); gl.uniform1i(m.u.u_land, 1); gl.uniform1i(m.u.u_noise, 2); gl.uniform1i(m.u.u_masked, masked ? 1 : 0); };
    // (A small program for each kind of ground: one that knows them all works through every kind at every point where there is no graphics card. From far marks and stains up to craters.)
    for (const kind of UPWARD) {
      const r = L.spots[kind - 1];
      if (!r.n) continue;
      const m = this.prog(`spot${kind}`, VS_SPOT, FS_SPOT(kind), [['i_pos', 2], ['i_m', 4], ['i_a', 4], ['i_b', 4]], ['u_noise', 'u_land', 'u_masked']);
      use(m); over(); grounds(m); rows(m, r);
    }
    if (L.cracks.n) { const m = this.prog('crack', VS_CRACK, FS_CRACK, [['i_ends', 4], ['i_w', 4], ['i_c', 4]], ['u_noise', 'u_unit', 'u_land', 'u_masked']); use(m); over(); grounds(m); gl.uniform1f(m.u.u_unit, unit); rows(m, L.cracks); }
    const lights = (r: Rows, adds: boolean) => {
      if (!r.n) return;
      const m = this.prog('light', VS_LIGHT, FS_LIGHT, [['i_pos', 2], ['i_m', 4], ['i_c', 4], ['i_h', 2]], []);
      use(m); if (adds) add(); else over(); rows(m, r);
    };
    lights(L.under, true);
    for (const [air, r] of [[false, L.waves], [true, L.shocks]] as const) if (r.n) {
      const m = this.prog(air ? 'shock' : 'wave', VS_RIPPLE, air ? FS_SHOCK : FS_WAVE, [['i_pos', 2], ['i_m', 4], ['i_a', 4], ['i_b', 4], ['i_c', 2]], ['u_land', 'u_noise', 'u_masked', 'u_unit']);
      use(m); over(); bind(1, this.landTex); bind(2, this.noiseTex);
      gl.uniform1i(m.u.u_land, 1); gl.uniform1i(m.u.u_noise, 2); gl.uniform1i(m.u.u_masked, masked ? 1 : 0); gl.uniform1f(m.u.u_unit, f.unit);
      rows(m, r, RING_POINTS);
    }
    lights(L.shades, false);
    // (The clouds from the finest to the coarsest: the same order whatever else is in the picture.)
    const clouds = [...L.puffs].filter(([, b]) => b.rows.n > 0).sort(([p, a], [q, b]) => a.rank - b.rank || b.grid - a.grid || (p < q ? -1 : 1)).map(([, b]) => b);
    // (Where puffs lie many deep over a large picture, all of them are drawn that much coarser: a cloud that fills the screen stays quick.)
    let cost = 0;
    if (!f.part) for (const { rows: { data: d, n, width }, grid } of clouds) for (let i = 0, o = 0; i < n; i++, o += width) {
      const ex = Math.abs(d[o + 2]) + Math.abs(d[o + 4]), ey = Math.abs(d[o + 3]) + Math.abs(d[o + 5]);
      cost += grid * grid * Math.max(0, Math.min(w, (d[o] + ex) * scale) - Math.max(0, (d[o] - ex) * scale)) * Math.max(0, Math.min(h, (d[o + 1] + ey) * scale) - Math.max(0, (d[o + 1] - ey) * scale));
    }
    const crowded = Math.min(1, Math.sqrt(PUFF_POINTS / Math.max(1, cost)));
    for (const b of clouds) {
      if (!cover(b.rows)) continue;
      const k = crowded < 1 ? GRIDS.find((g) => g <= 1.12 * b.grid * crowded) ?? 0.25 : b.grid;
      const cw = Math.ceil(w * k), ch = Math.ceil(h * k);
      // (As far as the light on it reads, in points of its grid: its heights are summed so much farther than the picture on
      // every side, and a cloud is lit alike wherever a picture, or a piece of a poster, ends.)
      const far = unit * k * b.big, rim = Math.max(0, Math.min(Math.ceil(Math.max(28.4 * far, 15.6 * far + 6.5)) + 1, (this.most - Math.max(cw, ch)) >> 1)), gw = cw + 2 * rim, gh = ch + 2 * rim;
      const at = (m: Prog) => { gl.useProgram(m.p); gl.uniform2f(m.u.u_size, gw, gh); gl.uniform1f(m.u.u_scale, scale * k); gl.uniform2f(m.u.u_to, (scale * cw) / w, (scale * ch) / h); gl.uniform1f(m.u.u_rim, rim); };
      // (Only where its puffs are: a small cloud costs little in a large picture.)
      // (Two points more each way: laid on smoothly, its edge reads the points beside it, which must be empty.)
      const clip = (more: number) => { const x0 = Math.max(0, Math.floor(box[0] * TILE * k) - 2), x1 = Math.min(cw, Math.ceil((box[2] + 1) * TILE * k) + 2), y0 = Math.max(0, Math.floor(box[1] * TILE * k) - 2), y1 = Math.min(ch, Math.ceil((box[3] + 1) * TILE * k) + 2); gl.scissor(x0, ch - y1, x1 - x0 + 2 * more, y1 - y0 + 2 * more); };
      gl.enable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE0);
      // (One for each grid, never made smaller within a size of the picture: clouds of several sizes in a frame do not remake it.)
      const was = this.targets.get(`heap ${k}`), heap = this.target(`heap ${k}`, Math.max(was?.w ?? 0, 64 * Math.ceil(gw / 64)), Math.max(was?.h ?? 0, 64 * Math.ceil(gh / 64)), true, true), high = this.floats ? 1 : 1 / 1024;
      gl.bindFramebuffer(gl.FRAMEBUFFER, heap.fbo); gl.viewport(0, 0, gw, gh); clip(rim); gl.clear(gl.COLOR_BUFFER_BIT);
      // (Heights, heat and soot: the most of any puff there. Covering: one over another. Neither asks which came first: the
      // small ones by a shorter program.)
      gl.blendEquationSeparate(gl.MAX, gl.FUNC_ADD); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const [few, many] = this.bySize; few.clear(); many.clear();
      for (let i = 0, d = b.rows.data, wd = b.rows.width, o = 0; i < b.rows.n; i++, o += wd) { const r = d[o + 6] * scale * k > 13 ? few : many, q = r.next(); for (let c = 0; c < wd; c++) r.data[q + c] = d[o + c]; }
      for (const large of [false, true]) {
        const r = large ? few : many;
        if (!r.n) continue;
        const m = this.prog(large ? 'puff' : 'puffSmall', VS_PUFF, FS_PUFF(large), [['i_pos', 2], ['i_m', 4], ['i_a', 4], ['i_b', 4]], ['u_noise', 'u_high', 'u_wisps', 'u_to', 'u_rim']);
        at(m); bind(2, this.noiseTex); gl.uniform1i(m.u.u_noise, 2); gl.uniform1f(m.u.u_high, high); gl.uniform1f(m.u.u_wisps, Math.max(0, Math.min(1, (b.big - 1.15) / 0.8)));
        rows(m, r);
      }
      const lit = k < 1 ? this.target(`lit ${k}`, cw, ch, false, true) : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, lit ? lit.fbo : null);
      if (lit) { gl.viewport(0, 0, cw, ch); clip(0); gl.clear(gl.COLOR_BUFFER_BIT); } else gl.viewport(0, 0, w, h);
      gl.disable(gl.SCISSOR_TEST);
      const c = this.prog('cloud', VS_TILE, FS_CLOUD, [['i_rect', 4]], ['u_acc', 'u_grid', 'u_unit', 'u_big', 'u_high', 'u_lit', 'u_dark', 'u_soot', 'u_hot', 'u_haze', 'u_rim']);
      use(c); gl.uniform2f(c.u.u_grid, gw, gh); gl.uniform1i(c.u.u_rim, rim); if (lit) { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ZERO); } else over();
      bind(0, heap.tex);
      gl.uniform1i(c.u.u_acc, 0); gl.uniform1f(c.u.u_unit, unit * k); gl.uniform1f(c.u.u_big, b.big); gl.uniform1f(c.u.u_high, high);
      gl.uniform3f(c.u.u_lit, ...b.lit); gl.uniform3f(c.u.u_dark, ...b.dark); gl.uniform3f(c.u.u_soot, ...b.soot); gl.uniform3f(c.u.u_hot, ...b.hot); gl.uniform1f(c.u.u_haze, b.haze ?? 0);
      rows(c, this.tiles);
      if (!lit) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      const l = this.prog(k < 0.9 ? 'layCurved' : 'lay', VS_TILE, FS_LAY(k < 0.9), [['i_rect', 4]], ['u_acc', 'u_cells']);
      use(l); over(); bind(0, lit.tex); gl.uniform1i(l.u.u_acc, 0); gl.uniform2f(l.u.u_cells, cw, ch);
      rows(l, this.tiles);
    }
    lights(L.lights, true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    return scale;
  }
}

export const NOISE = 256;
/** Smooth unevenness that repeats without a seam, made from whole numbers: the same everywhere (as the pall's, `disaster-stamps.ts`). */
export function noiseData(): Uint8Array {
  const N = NOISE, data = new Uint8Array(N * N);
  const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < 5; o++) {
      const cells = 4 << o, fx = (x / N) * cells, fy = (y / N) * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
      const at = (i: number, j: number) => hash(((x0 + i) % cells + cells) % cells, ((y0 + j) % cells + cells) % cells, o + 11);
      v += amp * ((at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty); tot += amp; amp *= 0.5;
    }
    data[y * N + x] = Math.round(255 * Math.max(0, Math.min(1, (v / tot - 0.5) * 1.9 + 0.5)));
  }
  return data;
}

let shared: RealGL | null | undefined;
let failed = false, had = false;
/** This drawing on the graphics card (null: none here). */
export function realGL(): RealGL | null {
  if (failed) return null;
  if (shared === undefined || (shared && shared.lost)) {
    try { shared = RealGL.create(); } catch (e) { console.error(e); shared = null; }
    // (None at all here; but none just after one was lost: the next picture asks again.)
    if (shared) had = true; else if (had) { shared = undefined; return null; } else failed = true;
  }
  return shared;
}
