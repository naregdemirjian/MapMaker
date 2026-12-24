// Fields on the graphics card (Stage 9, D102). A field layer's picture is made in two steps. First
// every source in force is drawn as a rectangle around its reach (thousands in one call), and for
// each pixel there the shader finds the place it shows (undoing the projection, as for terrain), its
// distance and bearing from the source on the sphere, and the source's value there (domain/fields.ts
// is the reference); the values are added up in a picture of numbers. Then that picture is coloured
// by the field's ramp, see-through where there is little or nothing. The result is laid over the map
// like the terrain's pictures (TerrainFrame: the sheet's plane and where it lies on the picture).
import { INVERT_PLANE, PROJ, type TerrainFrame } from './terrain-gl.ts';
import { DRY_FLAT, FIELD_TYPES, HEAL_BAND, heals, PATH_STEPS, PATCH_SCALE, type FieldDress, type FieldType } from '../domain/fields.ts';
import type { SpreadRaster } from '../domain/spread.ts';
import { DRESS, Dresser, dressSums, type DressHeights, type DressPass } from './disaster-dress.ts';

/** One source as drawn: its rectangle on the picture and what the shader needs of it (see FieldGL). */
export interface FieldInstance {
  /** Picture pixels: left, top, right, bottom. */
  rect: [number, number, number, number];
  /** Longitude and latitude (radians, the longitude relative to nothing: the shader takes the sheet's meridian into account). */
  lon: number; lat: number;
  /** Radius (km, as grown), value at the middle (intensity × strength), how uneven its edge (0-1). */
  radius: number; value: number; noise: number;
  /** A plume: the direction the wind carries it (radians from north) and how far it has gone (km); null for a circle. */
  plume: { dir: number; length: number } | null;
  /** A ring (D364): how wide it is (km); `radius` is then how far out it is. */
  ring?: number;
  /** A line (D366: a fault): which way it runs (radians from north) and how long it is (km). */
  line?: { dir: number; length: number };
  /** The phases of its uneven edge (radians). */
  phases: [number, number, number];
  /**
   * The shapes of D362 (absent, or `v2` false: those before): its seed (below 2^24), where it lies (0 over land and sea, 1 on land
   * only, 2 at sea only), how far a plume's path bends, and the wind's speed (km a day).
   */
  form?: { v2: boolean; seed: number; ground: number; bend: number; wind: number };
  /** (D13004) Drawn as a quiet outline with a faint tint in this colour ('#rrggbb'), summed apart from the layer's colours. */
  outline?: string;
  /**
   * (D13005) Coming and going place by place (domain/fields.ts `waysAt`): its age and the days it grows, counted in
   * the time a place takes to come on; how far its leaving has got; how patchy its coming is. `radius` is then its
   * full size and `value` its strength at its height. Drawn by a program of its own.
   */
  ways?: [number, number, number, number];
  /**
   * (D13007) A circle whose places each live their own life (`FieldSource.lives`): how long a place holds and how fast it
   * goes, days. `ways` is then its age, the days it runs and those a place takes to come on, and -1.
   */
  life?: [number, number];
}

const FLOATS = 20;
/** (D13005) The numbers of one source of `ways: 4`: those of the others, and its four. */
const FLOATS_WAYS = 24;

/**
 * A source spreading over the terrain (D103) as drawn: its grid, its rectangle on the picture, and
 * its moment: its age and life (days), its value at the peak, and a flood's water level then (metres
 * above the ground at the source).
 */
/** The land of a picture (D362): opaque where there is land, over the whole picture (perhaps at a smaller scale); what it shows. */
export interface FieldMask { canvas: OffscreenCanvas | HTMLCanvasElement; key: string }

export interface FieldRaster {
  raster: SpreadRaster; rect: [number, number, number, number];
  age: number; rise: number; hold: number; decay: number; value: number; level: number;
  /** (D13004) As a source's: drawn as an outline in this colour. */
  outline?: string;
  /** (D13005) Of the new ways: its lot, the days it spreads, and where it lies (0 everywhere, 1 on land, 2 at sea). */
  ways?: { seed: number; grow: number; ground: number };
  /** (D13007) Dressed: the rectangles on the picture it has come to by now (`rect` round them all). */
  come?: Array<[number, number, number, number]>;
}

const RASTER_VERTEX = `#version 300 es
in vec2 a_corner;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_offset;
void main() {
  vec2 px = mix(u_rect.xy, u_rect.zw, a_corner) - u_offset;
  vec2 clip = px / u_size * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const RASTER = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_size;
uniform vec2 u_offset;
uniform mat3 u_inv;
uniform float u_S;
uniform vec2 u_origin;
uniform float u_lonRef;
uniform int u_proj;
uniform float u_scale;
uniform highp sampler2D u_r;
uniform ivec2 u_rsize;
uniform vec4 u_box;
uniform int u_flood;
uniform vec4 u_life;
uniform float u_value;
uniform float u_level;
uniform int u_soft;
out vec4 outV;
const float PI = 3.141592653589793;
${INVERT_PLANE}
// A source's strength at an age (domain/fields.ts strengthAt): rising, lasting, halving, gone once faded.
float strengthAt(float age) {
  if (age < 0.0) return 0.0;
  if (age < u_life.x) { float x = age / u_life.x; return x * x * (3.0 - 2.0 * x); }
  if (age <= u_life.x + u_life.y) return 1.0;
  if (u_life.z <= 0.0) return 0.0;
  float v = exp2(-(age - u_life.x - u_life.y) / u_life.z);
  return v < 0.004 ? 0.0 : v;
}
vec2 cell(ivec2 p) { return texelFetch(u_r, clamp(p, ivec2(0), u_rsize - 1), 0).rg; }
void main() {
  vec2 dev = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y) + u_offset;
  vec2 sheet = (u_inv * vec3(dev, 1.0)).xy;
  vec2 plane = sheet / u_S + u_origin;
  vec2 ll;
  if (!invertPlane(vec2(plane.x, -plane.y), ll)) discard;
  float dc = ll.x + u_lonRef - (u_box.x + 0.5 * u_box.z);
  dc -= 2.0 * PI * floor((dc + PI) / (2.0 * PI));
  vec2 uv = vec2(dc / u_box.z + 0.5, (u_box.y - ll.y) / u_box.w);
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) discard;
  // Between the four nearest cells' middles, of those it reaches; its edge fades out between cells.
  vec2 p = uv * vec2(u_rsize) - 0.5, f = p - floor(p);
  ivec2 i0 = ivec2(floor(p));
  vec2 c00 = cell(i0), c10 = cell(i0 + ivec2(1, 0)), c01 = cell(i0 + ivec2(0, 1)), c11 = cell(i0 + ivec2(1, 1));
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  w *= vec4(step(c00.x, 5.0e8), step(c10.x, 5.0e8), step(c01.x, 5.0e8), step(c11.x, 5.0e8));
  float reach = w.x + w.y + w.z + w.w;
  vec2 v = c00 * w.x + c10 * w.y + c01 * w.z + c11 * w.w;
  if (u_soft == 1) {
    // (D13004) For an outline: between the sixteen nearest cells, smoothly, so that the line round what the
    // spread reached is a rounded one and not the cells' steps.
    vec2 f2 = f * f, f3 = f2 * f;
    vec4 wx = vec4((1.0 - f.x) * (1.0 - f.x) * (1.0 - f.x), 3.0 * f3.x - 6.0 * f2.x + 4.0, -3.0 * f3.x + 3.0 * f2.x + 3.0 * f.x + 1.0, f3.x) / 6.0;
    vec4 wy = vec4((1.0 - f.y) * (1.0 - f.y) * (1.0 - f.y), 3.0 * f3.y - 6.0 * f2.y + 4.0, -3.0 * f3.y + 3.0 * f2.y + 3.0 * f.y + 1.0, f3.y) / 6.0;
    reach = 0.0; v = vec2(0.0);
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
      vec2 c = cell(i0 + ivec2(i - 1, j - 1));
      float ww = wx[i] * wy[j] * step(c.x, 5.0e8);
      reach += ww; v += c * ww;
    }
  }
  if (reach <= 0.0) discard;
  v /= reach;
  float val = 0.0;
  {
    // A flood: as deep as the water stands above the ground, where it has spilled to; a fire or lava:
    // the source's life counted from when it arrived.
    if (u_flood == 1) val = v.x <= u_level ? max(0.0, u_level - v.y) : 0.0;
    else val = u_value * strengthAt(u_life.w - v.x);
  }
  outV = vec4(val * (u_soft == 1 ? smoothstep(0.4, 0.6, reach) : smoothstep(0.2, 0.8, reach)) * u_scale, 0.0, 0.0, 1.0);
}`;

const VERTEX = `#version 300 es
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 a_rect;
layout(location = 2) in vec4 a_c;
layout(location = 3) in vec4 a_s;
layout(location = 4) in vec4 a_p;
layout(location = 5) in vec4 a_f;
uniform vec2 u_size;
uniform vec2 u_offset;
out vec4 v_c;
out vec4 v_s;
out vec4 v_p;
out vec4 v_f;
void main() {
  vec2 px = mix(a_rect.xy, a_rect.zw, a_corner) - u_offset;
  vec2 clip = px / u_size * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_c = a_c; v_s = a_s; v_p = a_p; v_f = a_f;
}`;

const VERTEX_WAYS = `#version 300 es
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 a_rect;
layout(location = 2) in vec4 a_c;
layout(location = 3) in vec4 a_s;
layout(location = 4) in vec4 a_p;
layout(location = 5) in vec4 a_f;
layout(location = 6) in vec4 a_g;
uniform vec2 u_size;
uniform vec2 u_offset;
uniform vec2 u_view;
out vec4 v_c;
out vec4 v_s;
out vec4 v_p;
out vec4 v_f;
out vec4 v_g;
void main() {
  vec2 px = mix(a_rect.xy, a_rect.zw, a_corner) - u_offset;
  // (u_view: the points the picture drawn into stands for, more than u_size by one where it is at half size.)
  gl_Position = vec4(px.x / u_view.x * 2.0 - 1.0, (u_size.y - px.y) / u_view.y * 2.0 - 1.0, 0.0, 1.0);
  v_c = a_c; v_s = a_s; v_p = a_p; v_f = a_f; v_g = a_g;
}`;

/** The shapes of D362, as domain/fields.ts works them out (hashes, noise, a shape's settings, a plume's path). */
const SHAPES = `
uint hash32(uint x) { x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
uint seedHash(uint s, uint k) { return hash32(s * 747796405u + k * 2891336453u); }
float seedNumber(uint s, uint k) { return float(seedHash(s, k)) / 4294967296.0; }
float corner(uint ix, uint iy, uint sm) { return float(hash32((ix * 0x8da6b343u) ^ (iy * 0xd8163841u) ^ sm)) / 4294967295.0 * 2.0 - 1.0; }
float valueNoise(vec2 p, uint sm) {
  p += 4096.0;
  vec2 i = floor(p), f = p - i, s = f * f * (3.0 - 2.0 * f);
  uint ix = uint(i.x), iy = uint(i.y);
  float a = corner(ix, iy, sm), b = corner(ix + 1u, iy, sm), c = corner(ix, iy + 1u, sm), d = corner(ix + 1u, iy + 1u, sm);
  float ab = a + (b - a) * s.x, cd = c + (d - c) * s.x;
  return ab + (cd - ab) * s.y;
}
float shapeNoise(vec2 p, uint sm) {
  return 0.5 * valueNoise(p, sm) + 0.3 * valueNoise(2.0 * p + vec2(5.2, 1.3), sm ^ 0x68bc21ebu) + 0.2 * valueNoise(4.0 * p + vec2(9.7, 3.1), sm ^ 0x02e5be93u);
}
const int PATH_STEPS = ${PATH_STEPS};
// Along a plume's path and across it (km), from a place x km east and y north of its start.
vec2 alongAcross(float w, float bend, float v, uint n, float L, vec2 q) {
  if (bend <= 0.0 || L <= 1.0e-6 || v <= 0.0) return vec2(q.x * sin(w) + q.y * cos(w), q.x * cos(w) - q.y * sin(w));
  // (A changing wind's heading along the path, domain/fields.ts headingAt: its two swings worked out once.)
  float l1 = v * (0.6 + 0.8 * seedNumber(n, 7u)), l2 = v * (0.25 + 0.3 * seedNumber(n, 8u));
  float p1 = 2.0 * PI * seedNumber(n, 9u), p2 = 2.0 * PI * seedNumber(n, 10u), h0 = w - bend * 0.8 * (0.6 * sin(p1) + 0.4 * sin(p2));
  float ds = L / float(PATH_STEPS), best = 1.0e30;
  vec2 P = vec2(0.0), res = vec2(0.0);
  for (int j = 0; j < PATH_STEPS; j++) {
    float sj = (float(j) + 0.5) * ds, h = h0 + bend * 0.8 * (0.6 * sin(sj / l1 + p1) + 0.4 * sin(sj / l2 + p2));
    vec2 V = ds * vec2(sin(h), cos(h)), D = q - P;
    float t = dot(D, V) / (ds * ds);
    if (j > 0) t = max(0.0, t);
    if (j < PATH_STEPS - 1) t = min(1.0, t);
    vec2 E = D - t * V;
    float e = dot(E, E);
    if (e < best) { best = e; res = vec2((float(j) + t) * ds, (V.y * D.x - V.x * D.y) / ds); }
    P += V;
  }
  return res;
}
`;

/** The sum at a pixel of a source of the shapes of D362 (domain/fields.ts blobAt, plumeAt). */
const NEW_BODY = `
  // The shapes of D362 (domain/fields.ts blobAt, plumeAt); a ring (D364: a shock wave), as far out as \`r\`, \`v_s.w\` wide.
  uint n = uint(v_f.y + 0.5);
  if (v_s.y > 1.5 && v_s.y < 2.5) {
    // (Its crests, D366: \`v_p.z\` of them, \`v_p.y\` apart, each weaker; domain/fields.ts ringValue.)
    int crests = max(1, int(v_p.z + 0.5));
    for (int i = 0; i < 8; i++) {
      if (i >= crests) break;
      float e = (d - (r - float(i) * v_p.y)) / v_s.w;
      f += pow(0.75, float(i)) * exp(-2.0 * e * e);
    }
  } else {
  vec2 q = d * vec2(sin(b), cos(b));
  if (v_s.y > 2.5) {
    // A line (D366: a fault) running towards \`v_s.z\`, \`v_s.w\` long: the shape round it as round a place (domain/fields.ts offLine).
    float a = q.x * sin(v_s.z) + q.y * cos(v_s.z), c = q.x * cos(v_s.z) - q.y * sin(v_s.z), h = 0.5 * v_s.w;
    q = vec2(a - clamp(a, -h, h), c);
  }
  float noise = v_s.x, warp = 0.6 * noise, scale = 1.2 + 0.6 * seedNumber(n, 3u);
  if (v_s.y > 0.5 && v_s.y < 1.5) {
    float L = v_s.w;
    vec2 ac = alongAcross(v_s.z, v_f.w, v_p.w, n, L, q);
    float a = ac.x, c = ac.y;
    float along = clamp(a, 0.0, L), width = r + (v_p.y > 0.0 ? v_p.y : 0.375) * along, front = r + 0.3 * L;
    vec2 p = vec2(log(1.0 + max(0.0, a) / r) * 1.3 * scale, c / width * scale);
    float c2 = c + warp * width * (0.7 * shapeNoise(vec2(p.x, 0.5), seedHash(n, 4u)) + 0.5 * shapeNoise(p, seedHash(n, 5u)));
    float a2 = a + warp * (r + (front - r) * clamp(L > 0.0 ? a / L : 0.0, 0.0, 1.0)) * shapeNoise(vec2(0.5 * p.x + 3.3, p.y), seedHash(n, 6u));
    float ends = a2 < 0.0 ? exp(-2.0 * (a2 / r) * (a2 / r)) : a2 > L ? exp(-2.0 * ((a2 - L) / front) * ((a2 - L) / front)) : 1.0;
    f = exp(-2.0 * (c2 / width) * (c2 / width)) * ends * (r / width) * max(0.0, 1.0 + 0.35 * noise * shapeNoise(vec2(2.0 * p.x + 7.1, 2.0 * p.y), seedHash(n, 7u)));
    // (Patchy, D365: in \`v_p.x\`, unused by these shapes' edges; how fast it widens in \`v_p.y\`.)
    if (v_p.x > 0.0) f *= max(0.0, 1.0 + 1.8 * v_p.x * shapeNoise(vec2(2.3 * p.x + 1.7, 2.3 * p.y), seedHash(n, 8u)));
  } else {
    float turn = seedNumber(n, 1u) * PI, stretch = 1.0 + 0.8 * noise * seedNumber(n, 2u);
    warp = 0.8 * noise;
    float ct = cos(turn), st = sin(turn);
    vec2 qq = vec2((q.x * ct + q.y * st) / r / stretch, (-q.x * st + q.y * ct) / r * stretch);
    vec2 u = qq + warp * vec2(shapeNoise(qq * scale, seedHash(n, 4u)), shapeNoise(qq * scale + vec2(31.7, 11.3), seedHash(n, 5u)));
    float u2 = dot(u, u);
    f = u2 >= 1.0 ? 0.0 : (1.0 - u2) * (1.0 - u2) * max(0.0, 1.0 + 0.3 * noise * shapeNoise(qq * 2.7 * scale, seedHash(n, 6u)));
    // (In spots, D647: \`v_p.z\`, a bombardment's hits; domain/fields.ts spotsAt.)
    if (v_p.z > 0.0) { float e = clamp((shapeNoise(6.0 * qq * scale + vec2(1.7, 0.3), seedHash(n, 8u)) - 0.05) / 0.2, 0.0, 1.0); f = min(1.0, 4.0 * f) * (1.0 - v_p.z + v_p.z * e * e * (3.0 - 2.0 * e)); }
  }
  }`;
/** The sum at a pixel of a source of the shapes before (domain/fields.ts sourceValue). */
const OLD_BODY = `
  if (v_s.y > 0.5) {
    // A plume (domain/fields.ts sourceValue): along the wind and across it.
    float a = d * cos(b - v_s.z), c = d * sin(b - v_s.z), L = v_s.w;
    float along = clamp(a, 0.0, L), width = r + 0.375 * along;
    float front = r + 0.3 * L;
    float ends = a < 0.0 ? exp(-2.0 * (a / r) * (a / r)) : a > L ? exp(-2.0 * ((a - L) / front) * ((a - L) / front)) : 1.0;
    f = exp(-2.0 * (c / width) * (c / width)) * ends * (r / width);
  } else {
    float edge = v_s.x > 0.0 ? max(0.2, 1.0 + 0.45 * v_s.x * (0.5 * sin(3.0 * b + v_p.x) + 0.3 * sin(5.0 * b + v_p.y) + 0.2 * sin(11.0 * b + v_p.z))) : 1.0;
    float u = d / (r * edge);
    f = u >= 1.0 ? 0.0 : (1.0 - u * u) * (1.0 - u * u);
  }`;

/**
 * The sum of the sources at a pixel: the shapes before D362 (`shapes` false), or those of D362 (true). Two programs, not
 * one with both, so that thousands of the old shapes (disasters scattered by a brush) do not carry the new ones' code
 * (a graphics card drawn in software, as in the tests, may work through both sides of a choice).
 */
const accumulate = (shapes: boolean) => `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_size;
uniform vec2 u_offset;
uniform mat3 u_inv;
uniform float u_S;
uniform vec2 u_origin;
uniform float u_lonRef;
uniform int u_proj;
uniform float u_R;
uniform float u_scale;
in vec4 v_c;
in vec4 v_s;
in vec4 v_p;
in vec4 v_f;
uniform sampler2D u_mask;
uniform int u_masked;
uniform vec2 u_whole;
out vec4 outV;
const float PI = 3.141592653589793;
${INVERT_PLANE}
${shapes ? SHAPES : ''}
void main() {
  vec2 dev = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y) + u_offset;
  // On land only, or at sea only (D362): the land of the picture.
  float ground = 1.0;
  if (v_f.z > 0.5 && u_masked == 1) {
    float land = textureLod(u_mask, dev / u_whole, 0.0).a;
    ground = v_f.z < 1.5 ? land : 1.0 - land;
    if (ground <= 0.0) discard;
  }
  vec2 sheet = (u_inv * vec3(dev, 1.0)).xy;
  vec2 plane = sheet / u_S + u_origin;
  vec2 ll;
  if (!invertPlane(vec2(plane.x, -plane.y), ll)) discard;
  float lam = ll.x + u_lonRef, phi = ll.y, l0 = v_c.x, p0 = v_c.y;
  float dl = lam - l0;
  float sp = sin((phi - p0) * 0.5), sl = sin(dl * 0.5);
  float h = sp * sp + cos(p0) * cos(phi) * sl * sl;
  float d = 2.0 * u_R * asin(min(1.0, sqrt(h)));
  float b = atan(sin(dl) * cos(phi), cos(p0) * sin(phi) - sin(p0) * cos(phi) * cos(dl));
  float r = v_c.z, f = 0.0;
  ${shapes ? NEW_BODY : OLD_BODY}
  outV = vec4(v_c.w * f * ground * u_scale, 0.0, 0.0, 1.0);
}`;

/**
 * (D13005) A spread of the new ways (`domain/spread-ways.ts`): read smoothly between sixteen cells, cut by the coast the
 * map draws, and each place living its own life from when the fire or lava came to it: it comes on over its rise, and
 * goes place by place (the staying power by lot: embers, and burnt land that greens again in patches). A flood: as deep
 * as the source's water stands above the place's own number. The second number written is where it lies at all, for
 * an outline.
 */
const RASTER_WAYS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_size;
uniform vec2 u_offset;
uniform mat3 u_inv;
uniform float u_S;
uniform vec2 u_origin;
uniform float u_lonRef;
uniform int u_proj;
uniform float u_scale;
uniform highp sampler2D u_r;
uniform ivec2 u_rsize;
uniform vec4 u_box;
uniform int u_flood;
uniform vec4 u_life;
uniform float u_value;
uniform float u_level;
uniform vec3 u_ways;
uniform float u_line;
uniform sampler2D u_mask;
uniform int u_masked;
uniform vec2 u_whole;
out vec4 outV;
const float PI = 3.141592653589793;
const float BAND = 0.3;
// (D13007: what greens over by degrees where it lies, domain/fields.ts HEAL_BAND: its second number says how much of it there was.)
const float WAS = 1.0e6;
float bandOf(float line) { return line > WAS ? ${HEAL_BAND.toFixed(1)} : BAND; }
${INVERT_PLANE}
${SHAPES}
float sm(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float stayShare(float gone, float g, float band) { if (gone <= 0.0) return 1.0; float l = band + (1.0 - band) * g; return (1.0 - sm((gone - (l - band)) / band)) * (1.0 - 0.5 * gone); }
float stayShare(float gone, float g) { return stayShare(gone, g, BAND); }
float stayEdge(float gone, float g) { if (gone <= 0.0) return 1.0; float l = BAND + (1.0 - BAND) * g; return 1.0 - sm((gone - (l - 0.5 * BAND)) / (0.5 * BAND)); }
vec2 cell(ivec2 p) { return texelFetch(u_r, clamp(p, ivec2(0), u_rsize - 1), 0).rg; }
void main() {
  vec2 dev = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y) + u_offset;
  float ground = 1.0;
  if (u_ways.z > 0.5 && u_masked == 1) {
    float land = textureLod(u_mask, dev / u_whole, 0.0).a;
    ground = u_ways.z < 1.5 ? land : 1.0 - land;
    if (ground <= 0.0) discard;
  }
  vec2 sheet = (u_inv * vec3(dev, 1.0)).xy;
  vec2 plane = sheet / u_S + u_origin;
  vec2 ll;
  if (!invertPlane(vec2(plane.x, -plane.y), ll)) discard;
  float dc = ll.x + u_lonRef - (u_box.x + 0.5 * u_box.z);
  dc -= 2.0 * PI * floor((dc + PI) / (2.0 * PI));
  vec2 uv = vec2(dc / u_box.z + 0.5, (u_box.y - ll.y) / u_box.w);
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) discard;
  vec2 pc = uv * vec2(u_rsize), p = pc - 0.5, f = p - floor(p);
  ivec2 i0 = ivec2(floor(p));
  vec2 f2 = f * f, f3 = f2 * f;
  vec4 wx = vec4((1.0 - f.x) * (1.0 - f.x) * (1.0 - f.x), 3.0 * f3.x - 6.0 * f2.x + 4.0, -3.0 * f3.x + 3.0 * f2.x + 3.0 * f.x + 1.0, f3.x) / 6.0;
  vec4 wy = vec4((1.0 - f.y) * (1.0 - f.y) * (1.0 - f.y), 3.0 * f3.y - 6.0 * f2.y + 4.0, -3.0 * f3.y + 3.0 * f2.y + 3.0 * f.y + 1.0, f3.y) / 6.0;
  float reach = 0.0; vec2 v = vec2(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    vec2 c = cell(i0 + ivec2(i - 1, j - 1));
    float ww = wx[i] * wy[j] * step(c.x, 5.0e8);
    reach += ww; v += c * ww;
  }
  if (reach <= 0.0) discard;
  v /= reach;
  uint n = uint(u_ways.x + 0.5);
  float edge = smoothstep(0.38, 0.62, reach), val = 0.0, ext = 0.0;
  if (u_flood == 1) {
    // (Its shore a little ragged below the cells, by lot.)
    float rag = 0.04 * u_level * shapeNoise(pc * 0.7, seedHash(n, 21u));
    // (D13008: dressed, its shore also bends in the large, by lot, on squares turned off the grid's: over even ground the
    // grid's eight ways show else as straight sides and corners. Where the land rises it stays the land's.)
    if (u_line > 0.0) {
      // (And close in, where a cell is many points of the screen, less ragged by the cells: its dress frays it finer.)
      rag *= clamp(5.0 * length(vec2(dFdx(pc.x), dFdy(pc.x))), 0.15, 1.0);
      float turn = 0.3 + 0.9 * seedNumber(n, 28u);
      vec2 q = vec2(pc.x * cos(turn) + pc.y * sin(turn), pc.y * cos(turn) - pc.x * sin(turn));
      rag += u_level * (0.10 * shapeNoise(q * 0.035 + 5.1, seedHash(n, 26u)) + 0.045 * shapeNoise(q * 0.12 + 1.7, seedHash(n, 29u)));
    }
    val = v.x <= u_level + rag ? max(0.0, u_level + rag - v.y) : 0.0;
    ext = val;
    float past = u_life.w - u_life.x - u_life.y;
    if (u_line > WAS && past > 0.0) {
      float k = u_life.z > 0.0 ? exp2(-past / u_life.z) : 0.0, g = clamp(0.5 + 0.8 * shapeNoise(pc * 0.11 + 3.7, seedHash(n, 23u)) + 0.55 * shapeNoise(pc * 0.5 + 9.1, seedHash(n, 24u)), 0.0, 1.0);
      val *= stayShare(k < 0.004 ? 1.0 : (1.0 - sqrt(k)) / (1.0 - sqrt(0.004)), g, bandOf(u_line));
    }
  } else {
    // The days since it came here: its front ragged below the cells, by lot.
    float per = 4.0 * u_ways.y / float(u_rsize.x);
    float la = u_life.w - v.x - per * (0.9 * shapeNoise(pc * 0.45, seedHash(n, 21u)) + 0.5 * shapeNoise(pc * 1.7, seedHash(n, 22u)));
    float px = length(vec2(dFdx(v.x), dFdy(v.x)));
    // (D13007: dressed, its front also bends in the large, by lot: over even ground the grid's own ways show else.)
    if (u_flood == 2) {
      // (Lava in tongues: its side cut sharp at any zoom, a little ragged below the cells, by lot.)
      float cells = length(vec2(dFdx(pc.x), dFdy(pc.x)));
      edge = clamp(0.5 + (v.y + 0.75 * shapeNoise(pc * 0.33 + 2.9, seedHash(n, 27u))) / max(cells, 1e-6), 0.0, 1.0);
    } else if (u_line > 0.0) {
      // (The bends lie on squares turned by lot, at least a sixth of a right angle off the map's axes: no straight sides along it.)
      float turn = 0.3 + 0.9 * seedNumber(n, 28u);
      vec2 q = vec2(pc.x * cos(turn) + pc.y * sin(turn), pc.y * cos(turn) - pc.x * sin(turn));
      la -= u_ways.y * (0.13 * shapeNoise(q * 0.06 + 5.1, seedHash(n, 26u)) + 0.03 * shapeNoise(q * 0.21 + 1.7, seedHash(n, 29u))) * min(1.0, v.x / (0.12 * u_ways.y));
      // (It ends as ragged as it ran: where the front itself, so bent, would come after its days; the cells it has reached
      // end in round arcs.)
      edge *= smoothstep(0.0, max(px, 1e-6), 0.95 * u_ways.y - (u_life.w - la));
    }
    if (la > 0.0) {
      // (Seen from far, a front still a few points of the screen wide: it holds at least as long as that takes it.)
      float end = u_life.x + max(u_life.y, min(0.1 * u_ways.y, 2.5 * px));
      float k = la <= end ? 1.0 : u_life.z > 0.0 ? exp2(-(la - end) / u_life.z) : 0.0;
      float gone = k >= 1.0 ? 0.0 : k < 0.004 ? 1.0 : (1.0 - sqrt(k)) / (1.0 - sqrt(0.004));
      // How long a place stays: by lot, in patches, and in smaller ones within them.
      float g = clamp(0.5 + 0.8 * shapeNoise(pc * 0.11 + 3.7, seedHash(n, 23u)) + 0.55 * shapeNoise(pc * 0.5 + 9.1, seedHash(n, 24u)), 0.0, 1.0);
      float come = u_life.x > 0.0 ? sm(la / u_life.x) : 1.0;
      come *= come;
      float mottle = 1.0 + 0.3 * shapeNoise(pc * 0.9 + 1.3, seedHash(n, 25u));
      val = u_value * come * stayShare(gone, g, bandOf(u_line)) * mottle;
      // (Dressed: the second number is how near behind its leading edge a place is, on the screen: 1 at it, a third six
      // points in, at any zoom.)
      ext = u_line > 0.0 ? u_value * exp(-la / max(u_line * px, 1e-6)) * min(1.0, la / max(px, 1e-6)) : u_value * sm(8.0 * la / max(per, 1e-6)) * stayEdge(gone, g);
    }
  }
  outV = vec4(val * edge * ground * u_scale, ext * edge * ground * u_scale, 0.0, 1.0);
}`;

/**
 * (D13005) The sum at a pixel of a source that comes and goes place by place (domain/fields.ts `placeAt`, `comeShare`,
 * `stayShare`, `plumeStay`): its value in the first number, and in the second where it lies at all (what an outline
 * goes by: there as soon as a place has come, until it has gone).
 */
const ACCUMULATE_WAYS = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_size;
uniform vec2 u_offset;
uniform mat3 u_inv;
uniform float u_S;
uniform vec2 u_origin;
uniform float u_lonRef;
uniform int u_proj;
uniform float u_R;
uniform float u_scale;
in vec4 v_c;
in vec4 v_s;
in vec4 v_p;
in vec4 v_f;
in vec4 v_g;
uniform sampler2D u_mask;
uniform int u_masked;
uniform vec2 u_whole;
uniform float u_res;
uniform float u_line;
out vec4 outV;
const float PI = 3.141592653589793;
const float BAND = 0.3;
// (D13007: what greens over by degrees where it lies, domain/fields.ts HEAL_BAND: its second number says how much of it there was.)
const float WAS = 1.0e6;
float bandOf(float line) { return line > WAS ? ${HEAL_BAND.toFixed(1)} : BAND; }
${INVERT_PLANE}
${SHAPES}
float sm(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float stayShare(float gone, float g, float band) { if (gone <= 0.0) return 1.0; float l = band + (1.0 - band) * g; return (1.0 - sm((gone - (l - band)) / band)) * (1.0 - 0.5 * gone); }
float stayShare(float gone, float g) { return stayShare(gone, g, BAND); }
float stayEdge(float gone, float g) { if (gone <= 0.0) return 1.0; float l = BAND + (1.0 - BAND) * g; return 1.0 - sm((gone - (l - 0.5 * BAND)) / (0.5 * BAND)); }
void main() {
  vec2 dev = vec2(gl_FragCoord.x * u_res, u_size.y - gl_FragCoord.y * u_res) + u_offset;
  float ground = 1.0;
  if (v_f.z > 0.5 && u_masked == 1) {
    float land = textureLod(u_mask, dev / u_whole, 0.0).a;
    if (u_res > 1.5) {
      // (At half size the coast is cut afterwards, at full size (LIFT): here only what is wholly off its ground is left out.)
      float lo = land, hi = land;
      for (int k = 0; k < 4; k++) { float l = textureLod(u_mask, (dev + 2.5 * vec2(k < 2 ? -1.0 : 1.0, k == 0 || k == 2 ? -1.0 : 1.0)) / u_whole, 0.0).a; lo = min(lo, l); hi = max(hi, l); }
      if ((v_f.z < 1.5 ? hi : 1.0 - lo) <= 0.0) discard;
    } else {
      ground = v_f.z < 1.5 ? land : 1.0 - land;
      if (ground <= 0.0) discard;
    }
  }
  vec2 sheet = (u_inv * vec3(dev, 1.0)).xy;
  vec2 plane = sheet / u_S + u_origin;
  vec2 ll;
  if (!invertPlane(vec2(plane.x, -plane.y), ll)) discard;
  float lam = ll.x + u_lonRef, phi = ll.y, l0 = v_c.x, p0 = v_c.y;
  float dl = lam - l0;
  float sp = sin((phi - p0) * 0.5), sl = sin(dl * 0.5);
  float h = sp * sp + cos(p0) * cos(phi) * sl * sl;
  float d = 2.0 * u_R * asin(min(1.0, sqrt(h)));
  float b = atan(sin(dl) * cos(phi), cos(p0) * sin(phi) - sin(p0) * cos(phi) * cos(dl));
  float r = v_c.z, f = 0.0, ext = 0.0, gone = v_g.z;
  uint n = uint(v_f.y + 0.5);
  vec2 q = d * vec2(sin(b), cos(b));
  float kmPx = max(length(dFdx(q)), length(dFdy(q)));
  if (v_s.y > 2.5) {
    float a = q.x * sin(v_s.z) + q.y * cos(v_s.z), c = q.x * cos(v_s.z) - q.y * sin(v_s.z), hl = 0.5 * v_s.w;
    q = vec2(a - clamp(a, -hl, hl), c);
  }
  float noise = v_s.x, warp = 0.6 * noise, scale = 1.2 + 0.6 * seedNumber(n, 3u);
  if (v_s.y > 0.5 && v_s.y < 1.5) {
    // A plume as ever (domain/fields.ts plumeAt); it leaves from its far end, its thin places first (plumeStay).
    float L = v_s.w;
    vec2 ac = alongAcross(v_s.z, v_f.w, v_p.w, n, L, q);
    float a = ac.x, c = ac.y;
    float along = clamp(a, 0.0, L), width = r + (v_p.y > 0.0 ? v_p.y : 0.375) * along, front = r + 0.3 * L;
    vec2 p = vec2(log(1.0 + max(0.0, a) / r) * 1.3 * scale, c / width * scale);
    float c2 = c + warp * width * (0.7 * shapeNoise(vec2(p.x, 0.5), seedHash(n, 4u)) + 0.5 * shapeNoise(p, seedHash(n, 5u)));
    float a2 = a + warp * (r + (front - r) * clamp(L > 0.0 ? a / L : 0.0, 0.0, 1.0)) * shapeNoise(vec2(0.5 * p.x + 3.3, p.y), seedHash(n, 6u));
    float ends = a2 < 0.0 ? exp(-2.0 * (a2 / r) * (a2 / r)) : a2 > L ? exp(-2.0 * ((a2 - L) / front) * ((a2 - L) / front)) : 1.0;
    float nz = shapeNoise(vec2(2.0 * p.x + 7.1, 2.0 * p.y), seedHash(n, 7u));
    f = exp(-2.0 * (c2 / width) * (c2 / width)) * ends * (r / width) * max(0.0, 1.0 + 0.35 * noise * nz);
    if (v_p.x > 0.0) f *= max(0.0, 1.0 + 1.8 * v_p.x * shapeNoise(vec2(2.3 * p.x + 1.7, 2.3 * p.y), seedHash(n, 8u)));
    float g = clamp(0.75 * pow(1.0 - clamp(L > 0.0 ? a / L : 0.0, 0.0, 1.0), 0.8) + 0.25 * clamp(0.5 + 0.9 * nz, 0.0, 1.0), 0.0, 1.0);
    ext = f * stayEdge(gone, g);
    f *= stayShare(gone, g);
  } else if (v_g.w < -1.5 && v_g.w > -2.5) {
    // (D13007) Lava in a set: tongues out of the vent (domain/fields.ts tonguesAt), each place its own life.
    vec2 at = q / r; float turn = 2.0 * PI * seedNumber(n, 20u), inside = 0.1 - length(at), a1 = 0.0;
    for (int i = 0; i < 5; i++) {
      uint k = uint(i);
      float h = turn + 0.4 * PI * (float(i) + 0.8 * (seedNumber(n, 21u + k) - 0.5)), far = i == 0 ? 1.0 : 0.35 + 0.6 * seedNumber(n, 26u + k), p = 2.0 * PI * seedNumber(n, 31u + k);
      float along = at.x * sin(h) + at.y * cos(h);
      if (along <= 0.0 || along >= far) continue;
      float across = at.x * cos(h) - at.y * sin(h) - along * (0.24 * sin(4.3 * along + p) + 0.07 * sin(13.0 * along + 2.3 * p)), e = along / far, end = max(0.0, (e - 0.8) / 0.2);
      float d1 = (0.055 + 0.045 * seedNumber(n, 36u + k)) * (0.75 + 0.8 * e) * sqrt(max(0.0, 1.0 - end * end)) - abs(across);
      if (d1 > inside) { inside = d1; a1 = pow(e, 1.6); }
    }
    float rim = sm(inside / max(0.02, 1.3 * kmPx / r) + 0.5), la = v_g.x - v_g.y * a1;
    if (la > 0.0 && rim > 0.0) {
      float last = v_g.z + max(v_s.z, min(0.1 * v_g.y, 2.5 * v_g.y * kmPx / r)), kk = la <= last ? 1.0 : v_s.w > 0.0 ? exp2(-(la - last) / v_s.w) : 0.0;
      float gone1 = kk >= 1.0 ? 0.0 : kk < 0.004 ? 1.0 : (1.0 - sqrt(kk)) / (1.0 - sqrt(0.004)), g1 = clamp(0.5 + 1.1 * shapeNoise(at * 6.0 + vec2(2.9, 23.7), seedHash(n, 12u)), 0.0, 1.0);
      float come = v_g.z > 0.0 ? sm(la / v_g.z) : 1.0;
      ext = rim * exp(-la / max(u_line * v_g.y * kmPx / r, 1e-6));
      f = rim * come * come * stayShare(gone1, g1, bandOf(u_line));
    }
  } else {
    // A circle at its full size (placeAt): each place comes at its own moment and leaves at its own.
    float turn = seedNumber(n, 1u) * PI, stretch = 1.0 + 0.8 * noise * seedNumber(n, 2u);
    warp = 0.8 * noise;
    float ct = cos(turn), st = sin(turn);
    vec2 qq = vec2((q.x * ct + q.y * st) / r / stretch, (-q.x * st + q.y * ct) / r * stretch);
    float pt = max(0.0, v_g.w), u2;
    // (D13007: one area from first to last: its shape goes by the direction from its middle, as uneven, and as finely, as it is far out.)
    // (D13008: dried land, the same one area: how hard the drought bears on each place of it, domain/fields.ts dries.)
    bool dry = v_g.w < -3.5, one = dry || (pt > 0.0 && pt < 0.5);
    if (one) {
      float d = max(length(qq), 1e-9), h = d / (1.0 + warp * clamp(1.6 * shapeNoise(qq * (1.15 * scale * (0.25 + 0.75 * sqrt(d)) / d) + vec2(5.3, 8.1), seedHash(n, 4u)), -1.0, 1.0));
      u2 = h * h;
    } else {
      vec2 u = qq + warp * vec2(shapeNoise(qq * scale, seedHash(n, 4u)), shapeNoise(qq * scale + vec2(31.7, 11.3), seedHash(n, 5u)));
      u2 = dot(u, u);
    }
    if (u2 < 1.0) {
      if (v_g.w < -0.5 && v_g.w > -2.5) {
        // (D13007) One that stands for a fire that spread (domain/fields.ts livesAt, placeLife): each place its
        // own life from when it came there; seen from far its front still a few points of the screen wide.
        float u1 = sqrt(u2), a1 = clamp(u1 * (1.0 + 0.24 * shapeNoise(qq * 5.0 * scale + vec2(8.3, 1.9), seedHash(n, 13u))), 0.0, 1.0);
        float la = v_g.x - v_g.y * a1, rim = sm((1.0 - u2) / 0.12);
        if (la > 0.0) {
          float end = v_g.z + max(v_s.z, min(0.1 * v_g.y, 2.5 * v_g.y * kmPx / r));
          float kk = la <= end ? 1.0 : v_s.w > 0.0 ? exp2(-(la - end) / v_s.w) : 0.0;
          float gone1 = kk >= 1.0 ? 0.0 : kk < 0.004 ? 1.0 : (1.0 - sqrt(kk)) / (1.0 - sqrt(0.004));
          float g1 = clamp(0.5 + 1.1 * shapeNoise(qq * 6.0 * scale + vec2(2.9, 23.7), seedHash(n, 12u)), 0.0, 1.0);
          float come = v_g.z > 0.0 ? sm(la / v_g.z) : 1.0;
          ext = rim * exp(-la / max(u_line * v_g.y * kmPx / r, 1e-6));
          f = rim * come * come * stayShare(gone1, g1, bandOf(u_line));
        }
        outV = vec4(v_c.w * f * ground * u_scale, v_c.w * ext * ground * u_scale, 0.0, 1.0);
        return;
      }
      f = (1.0 - u2) * (1.0 - u2) * max(0.0, 1.0 + 0.3 * noise * shapeNoise(qq * 2.7 * scale, seedHash(n, 6u)));
      if (dry) {
        f = (1.0 - pow(u2, ${DRY_FLAT.toFixed(2)})) * max(0.0, 1.0 + 0.3 * noise * shapeNoise(qq * 2.7 * scale, seedHash(n, 6u)));
        outV = vec4(v_c.w * f * v_g.x * ground * u_scale, v_c.w * f * ground * u_scale, 0.0, 1.0);
        return;
      }
      if (v_p.z > 0.0) { float e = clamp((shapeNoise(6.0 * qq * scale + vec2(1.7, 0.3), seedHash(n, 8u)) - 0.05) / 0.2, 0.0, 1.0); f = min(1.0, 4.0 * f) * (1.0 - v_p.z + v_p.z * e * e * (3.0 - 2.0 * e)); }
      if (v_g.w < -2.5) {
        // (D13007) One that stands for a flood that ran over the ground: arms along winding valleys (domain/fields.ts armsAt).
        vec2 at = qq * scale; float wd = 0.22 * shapeNoise(2.6 * at + vec2(4.4, 8.8), seedHash(n, 16u)); at += vec2(wd, -wd);
        float big = 1.0 - min(1.0, 3.2 * abs(shapeNoise(1.5 * at + vec2(3.1, -3.1), seedHash(n, 14u)))), small = 1.0 - min(1.0, 3.2 * abs(shapeNoise(3.7 * at + vec2(7.7, -7.7), seedHash(n, 15u))));
        f = sm((1.5 * (1.0 - sqrt(u2)) + 0.85 * big + 0.4 * small - 1.1) / 0.55);
      }
      float n1 = pt > 0.0 ? clamp(0.5 + 1.25 * shapeNoise(qq * ${PATCH_SCALE.toFixed(2)} * scale + vec2(17.3, 4.1), seedHash(n, 11u)), 0.0, 1.0) : 0.0;
      float a = clamp(one ? u2 * (1.0 + 2.0 * pt * (n1 - 0.5)) : (1.0 - pt) * u2 + pt * (0.2 * u2 + 0.8 * n1), 0.0, 1.0);
      float g = gone > 0.0 ? clamp(0.6 * (1.0 - u2) + 0.4 * clamp(0.5 + 1.25 * shapeNoise(qq * 3.1 * scale + vec2(2.9, 23.7), seedHash(n, 12u)), 0.0, 1.0), 0.0, 1.0) : 1.0;
      // (It leaves from its edge inwards.)
      if (gone > 0.0 && one) g = clamp(1.0 - u2 * (1.0 + 0.12 * (clamp(0.5 + 1.25 * shapeNoise(qq * 3.1 * scale + vec2(2.9, 23.7), seedHash(n, 12u)), 0.0, 1.0) - 0.5)), 0.0, 1.0);
      float tl = v_g.x - v_g.y * a;
      // (D13007: dressed, its heart comes on sooner: a first pale tint within the month.)
      if (u_line > 0.0 && pt > 0.0) tl *= 1.0 + 0.8 * (1.0 - min(1.0, a / 0.12));
      ext = u_line > WAS ? f * sm(tl) : f * sm(8.0 * tl) * stayEdge(gone, g);
      f *= sm(tl) * stayShare(gone, g, bandOf(u_line));
    }
  }
  outV = vec4(v_c.w * f * ground * u_scale, v_c.w * ext * ground * u_scale, 0.0, 1.0);
}`;

/** (D13005) Many large circles summed at half size, laid back at full size: the coast is cut here, as fine as ever. */
const LIFT = `#version 300 es
precision highp float;
uniform sampler2D u_half;
uniform vec2 u_hsize;
uniform vec2 u_size;
uniform vec2 u_offset;
uniform vec2 u_whole;
uniform sampler2D u_mask;
uniform int u_ground;
out vec4 outV;
void main() {
  vec2 v = texture(u_half, gl_FragCoord.xy / (2.0 * u_hsize)).rg;
  float ground = 1.0;
  if (u_ground > 0) {
    float land = textureLod(u_mask, (vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y) + u_offset) / u_whole, 0.0).a;
    ground = u_ground == 1 ? land : 1.0 - land;
  }
  outV = vec4(v * ground, 0.0, 1.0);
}`;
/** Half size is taken when the circles of the new ways cover the picture more than this many times over; a circle smaller than this many points stays at full size. */
const HALF_OVER = 2.5, HALF_LEAST = 48;

const COLOUR_VERTEX = `#version 300 es
in vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const COLOUR = `#version 300 es
precision highp float;
uniform sampler2D u_acc;
uniform float u_full;
uniform float u_opacity;
uniform vec4 u_stopC[8];
uniform float u_stopT[8];
uniform int u_stops;
out vec4 outColor;
void main() {
  float v = texelFetch(u_acc, ivec2(gl_FragCoord.xy), 0).r / u_full;
  vec4 c = u_stopC[0];
  if (v > u_stopT[0]) {
    c = u_stopC[u_stops - 1];
    for (int i = 1; i < 8; i++) {
      if (i >= u_stops) break;
      if (v <= u_stopT[i]) { c = mix(u_stopC[i - 1], u_stopC[i], (v - u_stopT[i - 1]) / (u_stopT[i] - u_stopT[i - 1])); break; }
    }
  }
  float a = c.a * u_opacity;
  outColor = vec4(c.rgb * a, a);
}`;

/**
 * (D13004) An area as a quiet outline: where the summed values pass `u_level` of the full value, a thin line in one
 * colour with a dark edge under it (so that it reads on light and dark ground), and inside it a faint tint with faint
 * hatching. Where sources of one colour overlap they are one area with one outline. How far a pixel is from the line is
 * read from the values round it, so the line is as thin where the values fall off slowly as where they are cut (by
 * the coast).
 */
const OUTLINE = `#version 300 es
precision highp float;
uniform sampler2D u_acc;
uniform float u_full;
uniform float u_level;
uniform float u_unit;
uniform float u_opacity;
uniform vec3 u_colour;
uniform sampler2D u_mask;
uniform int u_masked;
uniform vec2 u_whole;
uniform vec2 u_size;
uniform vec2 u_offset;
// (D13010) Where this drawing lies in a larger picture (a poster's piece), and the height its lines are counted from.
uniform vec3 u_shift;
uniform int u_dash;
out vec4 outColor;
// (D13005: the second number says where a source of the new ways lies at all; the first, of every source, how strong.)
vec2 both(ivec2 p) { ivec2 s = textureSize(u_acc, 0); return texelFetch(u_acc, clamp(p, ivec2(0), s - 1), 0).rg / u_full; }
float at(ivec2 p) { vec2 v = both(p); return max(v.r, v.g); }
float land(vec2 o) { return textureLod(u_mask, (vec2(gl_FragCoord.x + o.x, u_size.y - gl_FragCoord.y - o.y) + u_offset) / u_whole, 0.0).a; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 here = both(p);
  if (u_dash == 2) {
    // (D13006) Where it burns now: a soft band in the colour, warmer to white where it burns hardest; no line, no tint.
    float b = smoothstep(0.02, 0.7, here.r);
    float s = 0.85 * b * b * u_opacity;
    outColor = vec4(mix(u_colour, vec3(1.0, 0.93, 0.74), 0.45 * b * b) * s, s);
    return;
  }
  if (u_dash == 3) {
    // (D13007: those placed since: fainter, so that the ground shows through it and the outline stays the first thing seen.)
    float b = smoothstep(0.03, 1.05, here.r);
    float s = 0.56 * b * u_opacity;
    outColor = vec4(mix(u_colour, vec3(1.0, 0.93, 0.74), 0.22 * b) * s, s);
    return;
  }
  float v = max(here.r, here.g);
  // (D13010) This pixel in the whole picture, counted as the screen counts (drawn whole: gl_FragCoord itself).
  vec2 spot = vec2(gl_FragCoord.x + u_offset.x + u_shift.x, gl_FragCoord.y + u_shift.z - u_size.y - u_offset.y - u_shift.y);
  float l = at(p - ivec2(2, 0)), r = at(p + ivec2(2, 0)), d = at(p - ivec2(0, 2)), t = at(p + ivec2(0, 2));
  float most = max(max(l, r), max(d, t)), least = min(min(l, r), min(d, t));
  if (max(v, most) < u_level * 0.5) { outColor = vec4(0.0); return; }
  vec2 grad = vec2(r - l, t - d);
  float g = length(grad) / 4.0;
  // (Pixels from the line: inside positive. Where the values are cut sharply, the line lies between the two sides.)
  float dist = (v - u_level) / max(g, 1e-5);
  if (min(v, least) < u_level && max(v, most) >= u_level) dist = clamp(dist, -2.0, 2.0);
  float lw = 0.8 * u_unit, inside = smoothstep(-0.6, 0.6, dist);
  float line = 1.0 - smoothstep(lw - 0.5, lw + 0.6, abs(dist));
  float edge = (1.0 - smoothstep(lw + 0.6, lw + 1.9, abs(dist))) * 0.42;
  if (line + edge > 0.0) {
    // (No line round a speck of water inside the area, a pond or a reservoir: only where the area truly ends.)
    int q = int(7.0 * u_unit), q2 = int(5.0 * u_unit), n = 0;
    n += int(at(p + ivec2(q, 0)) >= u_level) + int(at(p - ivec2(q, 0)) >= u_level) + int(at(p + ivec2(0, q)) >= u_level) + int(at(p - ivec2(0, q)) >= u_level);
    n += int(at(p + ivec2(q2, q2)) >= u_level) + int(at(p - ivec2(q2, q2)) >= u_level) + int(at(p + ivec2(q2, -q2)) >= u_level) + int(at(p + ivec2(-q2, q2)) >= u_level);
    if (n >= 7) { line = 0.0; edge = 0.0; inside = 1.0; }
  }
  if (line + edge > 0.0 && u_masked == 1) {
    // (D13005) No line along the coast: there the coast itself is the area's edge, and a line along every shore and
    // round every island was louder than the area. The line runs where the area ends on the land.
    float k = 3.5 * u_unit, k2 = 2.5 * u_unit;
    float sea = min(min(min(land(vec2(k, 0.0)), land(vec2(-k, 0.0))), min(land(vec2(0.0, k)), land(vec2(0.0, -k)))), min(min(land(vec2(k2, k2)), land(vec2(-k2, -k2))), min(land(vec2(k2, -k2)), land(vec2(-k2, k2)))));
    float keep = smoothstep(0.35, 0.75, sea);
    line *= keep; edge *= keep;
  }
  if (u_dash == 1 && line > 0.0) {
    // (Dashes along the line, counted across the screen the way the line mostly runs.)
    vec2 tg = vec2(-grad.y, grad.x);
    float along = abs(tg.x) > abs(tg.y) ? spot.x : spot.y;
    float on = step(mod(along, 9.0 * u_unit), 5.5 * u_unit);
    line *= on; edge *= on;
  }
  float hatch = 1.0 - smoothstep(0.5, 1.1, abs(mod(spot.x + spot.y, 9.0 * u_unit) - 4.5 * u_unit) / u_unit);
  // (D13005) Fainter where it is weak, fuller where it is strong: an area that deepens is seen to.
  float deep = smoothstep(0.0, 0.55, here.r);
  float tint = inside * (0.04 + 0.09 * deep + (0.06 + 0.08 * deep) * hatch);
  float a = max(line, tint);
  vec3 c = u_colour;
  float dark = edge * (1.0 - a);
  outColor = vec4(c * a, a + dark) * u_opacity;
}`;

class FieldGL {
  readonly canvas: OffscreenCanvas;
  readonly gl: WebGL2RenderingContext;
  readonly max: number;
  /** Whether sums are kept as floats (else as bytes, the value as a share of the field's full value). */
  readonly floats: boolean;
  private acc: WebGLProgram; private acc2: WebGLProgram; private colour: WebGLProgram; private raster: WebGLProgram; private rasterWays: WebGLProgram; private urw: Record<string, WebGLUniformLocation | null> = {}; private outline: WebGLProgram;
  /** (D13005) The program of sources that come and go place by place, its own rows of numbers. */
  private acc3: WebGLProgram; private ua3: Record<string, WebGLUniformLocation | null> = {}; private vaoWays: WebGLVertexArrayObject; private instWays: WebGLBuffer;
  private uo: Record<string, WebGLUniformLocation | null> = {};
  private vaoRaster: WebGLVertexArrayObject;
  private ur: Record<string, WebGLUniformLocation | null> = {};
  private rasterTextures = new WeakMap<SpreadRaster, WebGLTexture>();
  private quad: WebGLBuffer; private inst: WebGLBuffer; private tri: WebGLBuffer;
  private vaoAcc: WebGLVertexArrayObject; private vaoColour: WebGLVertexArrayObject;
  private fbo: WebGLFramebuffer; private tex: WebGLTexture; private size = [0, 0];
  private lift: WebGLProgram; private ul: Record<string, WebGLUniformLocation | null> = {}; private fboHalf: WebGLFramebuffer; private texHalf: WebGLTexture; private sizeHalf = [0, 0];
  /** How many sources the last sum drew at half size (for tests and measuring). */
  lastHalf = 0;
  private ua: Record<string, WebGLUniformLocation | null> = {};
  private ua2: Record<string, WebGLUniformLocation | null> = {};
  private uc: Record<string, WebGLUniformLocation | null> = {};

  private constructor(canvas: OffscreenCanvas, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    this.floats = !!gl.getExtension('EXT_color_buffer_float');
    this.max = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, (gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array)[0], gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number);
    const program = (vs: string, fs: string) => {
      const sh = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Field shader: ${gl.getShaderInfoLog(s)}`);
        return s;
      };
      const p = gl.createProgram()!;
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Field shader: ${gl.getProgramInfoLog(p)}`);
      return p;
    };
    this.acc = program(VERTEX, accumulate(false));
    this.acc2 = program(VERTEX, accumulate(true));
    this.colour = program(COLOUR_VERTEX, COLOUR);
    this.raster = program(RASTER_VERTEX, RASTER);
    for (const n of ['u_rect', 'u_size', 'u_offset', 'u_inv', 'u_S', 'u_origin', 'u_lonRef', 'u_proj', 'u_scale', 'u_r', 'u_rsize', 'u_box', 'u_flood', 'u_life', 'u_value', 'u_level', 'u_soft']) this.ur[n] = gl.getUniformLocation(this.raster, n);
    this.rasterWays = program(RASTER_VERTEX, RASTER_WAYS);
    gl.bindAttribLocation(this.rasterWays, gl.getAttribLocation(this.raster, 'a_corner'), 'a_corner');
    gl.linkProgram(this.rasterWays);
    for (const n of ['u_rect', 'u_size', 'u_offset', 'u_inv', 'u_S', 'u_origin', 'u_lonRef', 'u_proj', 'u_scale', 'u_r', 'u_rsize', 'u_box', 'u_flood', 'u_life', 'u_value', 'u_level', 'u_ways', 'u_line', 'u_mask', 'u_masked', 'u_whole']) this.urw[n] = gl.getUniformLocation(this.rasterWays, n);
    for (const n of ['u_size', 'u_offset', 'u_inv', 'u_S', 'u_origin', 'u_lonRef', 'u_proj', 'u_R', 'u_scale', 'u_mask', 'u_masked', 'u_whole']) { this.ua[n] = gl.getUniformLocation(this.acc, n); this.ua2[n] = gl.getUniformLocation(this.acc2, n); }
    for (const n of ['u_acc', 'u_full', 'u_opacity', 'u_stopC', 'u_stopT', 'u_stops']) this.uc[n] = gl.getUniformLocation(this.colour, n);
    this.outline = program(COLOUR_VERTEX, OUTLINE);
    for (const n of ['u_acc', 'u_full', 'u_level', 'u_unit', 'u_opacity', 'u_colour', 'u_mask', 'u_masked', 'u_whole', 'u_size', 'u_offset', 'u_shift', 'u_dash']) this.uo[n] = gl.getUniformLocation(this.outline, n);
    this.acc3 = program(VERTEX_WAYS, ACCUMULATE_WAYS);
    for (const n of ['u_size', 'u_offset', 'u_inv', 'u_S', 'u_origin', 'u_lonRef', 'u_proj', 'u_R', 'u_scale', 'u_mask', 'u_masked', 'u_whole', 'u_view', 'u_res', 'u_line']) this.ua3[n] = gl.getUniformLocation(this.acc3, n);
    this.lift = program(COLOUR_VERTEX, LIFT);
    for (const n of ['u_half', 'u_hsize', 'u_size', 'u_offset', 'u_whole', 'u_mask', 'u_ground']) this.ul[n] = gl.getUniformLocation(this.lift, n);
    // The sources: a unit square, drawn once for each (its rectangle and settings per instance).
    this.vaoAcc = gl.createVertexArray()!;
    gl.bindVertexArray(this.vaoAcc);
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    // (Both programs' attributes at the places their shader names: one layout for both.)
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.inst = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    ['a_rect', 'a_c', 'a_s', 'a_p', 'a_f'].forEach((_n, i) => {
      const loc = i + 1;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(loc, 1);
    });
    // (D13005) Those of the new ways: the same square, their rows longer by four numbers.
    this.vaoWays = gl.createVertexArray()!;
    gl.bindVertexArray(this.vaoWays);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.instWays = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instWays);
    for (let i = 0; i < 6; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS_WAYS * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    // The spreads: the same unit square, its rectangle given for each.
    this.vaoRaster = gl.createVertexArray()!;
    gl.bindVertexArray(this.vaoRaster);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    const rc = gl.getAttribLocation(this.raster, 'a_corner');
    gl.enableVertexAttribArray(rc);
    gl.vertexAttribPointer(rc, 2, gl.FLOAT, false, 0, 0);
    // The colouring: one triangle over the whole picture.
    this.vaoColour = gl.createVertexArray()!;
    gl.bindVertexArray(this.vaoColour);
    this.tri = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tri);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(this.colour, 'a_pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.fbo = gl.createFramebuffer()!;
    this.tex = gl.createTexture()!;
    this.fboHalf = gl.createFramebuffer()!;
    this.texHalf = gl.createTexture()!;
  }

  static create(): FieldGL | null {
    if (typeof OffscreenCanvas === 'undefined') return null;
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    if (!gl) return null;
    return new FieldGL(canvas, gl);
  }

  get lost(): boolean { return this.gl.isContextLost(); }

  /** The picture of numbers the sums go into, as large as the part drawn. */
  private target(w: number, h: number): void {
    const gl = this.gl;
    if (this.size[0] === w && this.size[1] === h) return;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    // (Two numbers a pixel since D13005: the sum, and where the sources of the new ways lie at all.)
    if (this.floats) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.size = [w, h];
  }

  /** Draws a field layer's picture (or the part at `offset`, `w` × `h` pixels) on the context's canvas. */
  /** A spread's grid as a texture (two floats a cell, read cell by cell). */
  private rasterTexture(r: SpreadRaster): WebGLTexture {
    let t = this.rasterTextures.get(r);
    if (t) return t;
    const gl = this.gl;
    t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, r.width, r.height, 0, gl.RG, gl.FLOAT, r.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.rasterTextures.set(r, t);
    return t;
  }

  /** The land of the picture (D362) as a texture: kept while it shows the same. */
  private maskTexture(mask: FieldMask): WebGLTexture {
    const gl = this.gl;
    if (!this.mask) this.mask = { tex: gl.createTexture()!, key: '' };
    gl.bindTexture(gl.TEXTURE_2D, this.mask.tex);
    if (this.mask.key !== mask.key) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask.canvas as TexImageSource);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.mask.key = mask.key;
    }
    return this.mask.tex;
  }
  private mask: { tex: WebGLTexture; key: string } | null = null;

  draw(type: FieldType, opacity: number, allSources: FieldInstance[], f: TerrainFrame, offset: [number, number], w: number, h: number, radiusKm: number, allRasters: FieldRaster[] = [], fullAt: number | null = null, mask: FieldMask | null = null, whole: [number, number] = [w, h], unit = 1, shift: [number, number] | null = null): void {
    const gl = this.gl, def = { ...FIELD_TYPES[type], full: fullAt ?? FIELD_TYPES[type].full };
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.target(w, h);
    // (D13004) What is drawn as outlines is summed apart, colour by colour, and laid over the layer's colours.
    const colours = new Set<string>();
    for (const x of allSources) if (x.outline) colours.add(x.outline);
    for (const x of allRasters) if (x.outline) colours.add(x.outline);
    const plain = colours.size ? allSources.filter((x) => !x.outline) : allSources, plainRasters = colours.size ? allRasters.filter((x) => !x.outline) : allRasters;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (plain.length || plainRasters.length || !colours.size) {
      this.sum(def.full, plain, plainRasters, f, offset, w, h, radiusKm, mask, whole);
      // Coloured by the ramp.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.colour);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(this.uc.u_acc, 0);
      gl.uniform1f(this.uc.u_full, this.floats ? def.full : 1);
      gl.uniform1f(this.uc.u_opacity, opacity);
      const stops = def.ramp.slice(0, 8);
      gl.uniform4fv(this.uc.u_stopC, Float32Array.from(Array.from({ length: 8 }, (_, i) => { const s = stops[Math.min(i, stops.length - 1)]; return [s[1] / 255, s[2] / 255, s[3] / 255, s[4]]; }).flat()));
      gl.uniform1fv(this.uc.u_stopT, Float32Array.from(Array.from({ length: 8 }, (_, i) => stops[Math.min(i, stops.length - 1)][0])));
      gl.uniform1i(this.uc.u_stops, stops.length);
      gl.bindVertexArray(this.vaoColour);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    for (const colour of colours) {
      this.sum(def.full, allSources.filter((x) => x.outline === colour), allRasters.filter((x) => x.outline === colour), f, offset, w, h, radiusKm, mask, whole);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.outline);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(this.uo.u_acc, 0);
      gl.uniform1f(this.uo.u_full, this.floats ? def.full : 1);
      gl.uniform1f(this.uo.u_level, OUTLINE_LEVEL);
      gl.uniform1f(this.uo.u_unit, unit);
      gl.uniform1f(this.uo.u_opacity, opacity);
      gl.uniform3f(this.uo.u_colour, parseInt(colour.slice(1, 3), 16) / 255, parseInt(colour.slice(3, 5), 16) / 255, parseInt(colour.slice(5, 7), 16) / 255);
      // (D13005) The land of the picture: no line along the coast.
      gl.uniform1i(this.uo.u_masked, mask ? 1 : 0);
      gl.uniform2f(this.uo.u_whole, whole[0], whole[1]);
      gl.uniform2f(this.uo.u_size, w, h);
      gl.uniform2f(this.uo.u_offset, offset[0], offset[1]);
      // (D13010: hatching and dashes are counted from the whole picture's corner, so a poster's pieces and a large
      // picture's parts meet; one drawn whole is as before, to the pixel.)
      gl.uniform3f(this.uo.u_shift, shift?.[0] ?? 0, shift?.[1] ?? 0, shift ? 0 : whole[1]);
      // (D13006: a colour with a mark behind it: a fire's burning front.)
      gl.uniform1i(this.uo.u_dash, colour.endsWith('!!') ? 3 : colour.endsWith('!') ? 2 : OUTLINE_DASHED ? 1 : 0);
      gl.uniform1i(this.uo.u_mask, 2);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, mask ? this.maskTexture(mask) : null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.bindVertexArray(this.vaoColour);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  // ---- (D13007) Conditions dressed as what they are (`disaster-dress.ts`).
  private dresser: Dresser | null = null;
  /**
   * The conditions of `groups` laid into the part of the map at `offset` (`w` × `h`, what it shows now in `under`), from
   * the ground up, on the context's canvas. Their sums are kept in `kept` and used again while they stay the same.
   */
  dress(groups: DressGroup[], under: TexImageSource, f: TerrainFrame, offset: [number, number], w: number, h: number, radiusKm: number, mask: FieldMask | null, whole: [number, number], unit: number, kept: DressSums, heights: DressHeights | null = null): void {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    if (kept.gl !== this) { kept.sums.clear(); kept.gl = this; }
    const passes: DressPass[] = [];
    // Where the planet's middle lies on the picture: the squares a sum is made in are counted from there (`dressSums`).
    const ground = [f.m.e - (f.m.a * f.ox + f.m.c * f.oy) * f.S, f.m.f - (f.m.b * f.ox + f.m.d * f.oy) * f.S].map(Math.floor);
    for (const g of groups) {
      const tiles = tilesOf(g, offset, w, h, DRESS[g.dress].margin * unit);
      if (!tiles) continue;
      const far = !!DRESS[g.dress].far, { beyond, step, res } = dressSums(g.dress, unit), at = (v: number, i: 0 | 1, round: (n: number) => number) => ground[i] + step * round((v - ground[i]) / step);
      const x0 = far ? at(offset[0] - beyond, 0, Math.floor) : offset[0], y0 = far ? at(offset[1] - beyond, 1, Math.floor) : offset[1];
      const x1 = far ? at(offset[0] + w + beyond, 0, Math.ceil) : x0 + w, y1 = far ? at(offset[1] + h + beyond, 1, Math.ceil) : y0 + h, sw = (x1 - x0) / res, sh = (y1 - y0) / res;
      const name = `${g.word}@${offset[0]},${offset[1]}`, key = `${g.key}|${sw}x${sh}|${mask?.key ?? ''}`;
      let k = kept.sums.get(name);
      if (!k || k.key !== key) {
        this.target(sw, sh);
        // (On a coarser grid everything is that much smaller: the frame, where each lies, the whole picture.)
        const small = <T extends { rect: [number, number, number, number] }>(list: T[]): T[] => (res === 1 ? list : list.map((s) => ({ ...s, rect: [s.rect[0] / res, s.rect[1] / res, s.rect[2] / res, s.rect[3] / res] as [number, number, number, number] })));
        const fr = res === 1 ? f : { ...f, m: { a: f.m.a / res, b: f.m.b / res, c: f.m.c / res, d: f.m.d / res, e: f.m.e / res, f: f.m.f / res } as DOMMatrix };
        this.sum(g.full, small(g.sources), small(g.rasters), fr, [x0 / res, y0 / res], sw, sh, radiusKm, mask, [whole[0] / res, whole[1] / res], heals(g.dress) ? 1e9 : (6 * unit) / res);
        // (The picture of numbers goes to the group; the one it had serves for the next sum.)
        if (DRESS[g.dress].far) { gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.generateMipmap(gl.TEXTURE_2D); }
        const mine = this.tex, spare = k && k.w === sw && k.h === sh ? k.tex : null;
        if (k && !spare) gl.deleteTexture(k.tex);
        k = { key, tex: mine, w: sw, h: sh };
        kept.sums.set(name, k);
        if (spare) {
          this.tex = spare;
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, spare, 0);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        } else { this.tex = gl.createTexture()!; this.size = [0, 0]; }
      }
      passes.push({ dress: g.dress, tint: g.tint, much: g.much, opacity: g.opacity, sum: k.tex, full: this.floats ? 1 : g.full, sums: [sw, sh], res, pad: [offset[0] - x0, y1 - offset[1] - h], ...tiles });
    }
    this.dresser ??= new Dresser(gl);
    this.dresser.draw(passes, under, f, offset, w, h, radiusKm, unit, heights);
  }
  /** Lets sums go that are used no more. */
  forget(kept: DressSums, still: (name: string) => boolean): void { for (const [n, k] of kept.sums) if (!still(n)) { if (kept.gl === this) this.gl.deleteTexture(k.tex); kept.sums.delete(n); } }

  /** The values of sources and spreads added up in the picture of numbers; `line` (D13007, dressed ones): the second number says how near behind the leading edge of a fire or lava a place is, a third of the whole so many points of the screen in (0: as an outline needs it; past a million, what greens over where it lies, `heals`: how much of it there was). */
  private sum(full: number, sources: FieldInstance[], rasters: FieldRaster[], f: TerrainFrame, offset: [number, number], w: number, h: number, radiusKm: number, mask: FieldMask | null, whole: [number, number], line = 0): void {
    const gl = this.gl, def = { full };
    // The sums.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const { a, b, c, d, e, f: ty } = f.m, det = a * d - b * c;
    const ia = d / det, ib = -b / det, ic = -c / det, id = a / det, ie = (c * ty - d * e) / det, iff = (b * e - a * ty) / det;
    gl.bindVertexArray(this.vaoAcc);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    // The shapes before D362, then those of D362: each with its own program.
    for (const shaped of [false, true]) {
      const group = sources.filter((s) => !s.ways && !!s.form?.v2 === shaped);
      if (!group.length) continue;
      const ua = shaped ? this.ua2 : this.ua;
      gl.useProgram(shaped ? this.acc2 : this.acc);
      gl.uniform2f(ua.u_size, w, h);
      gl.uniform2f(ua.u_offset, offset[0], offset[1]);
      gl.uniformMatrix3fv(ua.u_inv, false, [ia, ib, 0, ic, id, 0, ie, iff, 1]);
      gl.uniform1f(ua.u_S, f.S);
      gl.uniform2f(ua.u_origin, f.ox, f.oy);
      gl.uniform1f(ua.u_lonRef, (f.lonRef * Math.PI) / 180);
      gl.uniform1i(ua.u_proj, PROJ[f.kind] ?? 0);
      gl.uniform1f(ua.u_R, radiusKm);
      gl.uniform1f(ua.u_scale, this.floats ? 1 : 1 / def.full);
      // The land of the picture (D362), for sources on land only or at sea only.
      gl.uniform1i(ua.u_masked, mask ? 1 : 0);
      gl.uniform2f(ua.u_whole, whole[0], whole[1]);
      gl.uniform1i(ua.u_mask, 2);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, mask ? this.maskTexture(mask) : null);
      gl.activeTexture(gl.TEXTURE0);
      const data = new Float32Array(group.length * FLOATS);
      group.forEach((s, i) => {
        const fm = s.form;
        data.set([...s.rect, s.lon, s.lat, s.radius, s.value, s.noise, s.line ? 3 : s.ring ? 2 : s.plume ? 1 : 0, s.line?.dir ?? s.plume?.dir ?? 0, s.line?.length ?? s.ring ?? s.plume?.length ?? 0, ...s.phases, fm?.wind ?? 0, fm?.v2 ? 1 : 0, fm?.seed ?? 0, fm?.ground ?? 0, fm?.bend ?? 0], i * FLOATS);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, group.length);
    }
    // (D13005) Those that come and go place by place, with their program.
    const ways = sources.filter((s) => !!s.ways);
    if (ways.length) {
      const ua = this.ua3;
      gl.bindVertexArray(this.vaoWays);
      gl.useProgram(this.acc3);
      gl.uniform2f(ua.u_size, w, h);
      gl.uniform2f(ua.u_offset, offset[0], offset[1]);
      gl.uniformMatrix3fv(ua.u_inv, false, [ia, ib, 0, ic, id, 0, ie, iff, 1]);
      gl.uniform1f(ua.u_S, f.S);
      gl.uniform2f(ua.u_origin, f.ox, f.oy);
      gl.uniform1f(ua.u_lonRef, (f.lonRef * Math.PI) / 180);
      gl.uniform1i(ua.u_proj, PROJ[f.kind] ?? 0);
      gl.uniform1f(ua.u_R, radiusKm);
      gl.uniform1f(ua.u_scale, this.floats ? 1 : 1 / def.full);
      gl.uniform1i(ua.u_masked, mask ? 1 : 0);
      gl.uniform2f(ua.u_whole, whole[0], whole[1]);
      gl.uniform1i(ua.u_mask, 2);
      gl.uniform1f(ua.u_line, line);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, mask ? this.maskTexture(mask) : null);
      gl.activeTexture(gl.TEXTURE0);
      const data = new Float32Array(ways.length * FLOATS_WAYS);
      const rowOf = (s: FieldInstance): number[] => { const fm = s.form; return [...s.rect, s.lon, s.lat, s.radius, s.value, s.noise, s.line ? 3 : s.plume ? 1 : 0, s.life ? s.life[0] : s.line?.dir ?? s.plume?.dir ?? 0, s.life ? s.life[1] : s.line?.length ?? s.plume?.length ?? 0, ...s.phases, fm?.wind ?? 0, 1, fm?.seed ?? 0, fm?.ground ?? 0, fm?.bend ?? 0, ...s.ways!]; };
      ways.forEach((s, i) => data.set(rowOf(s), i * FLOATS_WAYS));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instWays);
      // (Many large circles over one another, hundreds of droughts: summed at half size, a quarter of the work, and
      // laid back with the coast cut at full size. Smooth things; the difference is not seen.)
      const side = (s: FieldInstance, k: 0 | 1): number => Math.max(0, Math.min(s.rect[k + 2], offset[k] + (k ? h : w)) - Math.max(s.rect[k], offset[k]));
      const large = (s: FieldInstance): boolean => !s.line && !s.plume && Math.min(s.rect[2] - s.rect[0], s.rect[3] - s.rect[1]) >= HALF_LEAST;
      let over = 0;
      if (this.floats) for (const s of ways) if (large(s)) over += side(s, 0) * side(s, 1);
      const half = over > HALF_OVER * w * h, fine = half ? ways.filter((s) => !large(s)) : ways;
      this.lastHalf = half ? ways.length - fine.length : 0;
      const draw = (from: number, n: number, res: 1 | 2, cw: number, ch: number): void => {
        gl.uniform2f(ua.u_view, cw * res, ch * res);
        gl.uniform1f(ua.u_res, res);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(from * FLOATS_WAYS, (from + n) * FLOATS_WAYS), gl.STREAM_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
      };
      if (!half) draw(0, ways.length, 1, w, h);
      else {
        // (In order: those at full size, then those at half size, ground by ground.)
        const order = [...fine, ...[0, 1, 2].flatMap((g) => ways.filter((s) => large(s) && (mask ? s.form?.ground ?? 0 : 0) === g))];
        order.forEach((s, i) => data.set(rowOf(s), i * FLOATS_WAYS));
        if (fine.length) draw(0, fine.length, 1, w, h);
        const cw = Math.ceil(w / 2), ch = Math.ceil(h / 2);
        if (this.sizeHalf[0] !== cw || this.sizeHalf[1] !== ch) {
          gl.bindTexture(gl.TEXTURE_2D, this.texHalf);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, cw, ch, 0, gl.RG, gl.HALF_FLOAT, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalf);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texHalf, 0);
          this.sizeHalf = [cw, ch];
        }
        let from = fine.length;
        for (const g of [0, 1, 2]) {
          let n = 0;
          while (from + n < order.length && (mask ? order[from + n].form?.ground ?? 0 : 0) === g) n++;
          if (!n) continue;
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboHalf);
          gl.viewport(0, 0, cw, ch);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bindVertexArray(this.vaoWays);
          gl.useProgram(this.acc3);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.instWays);
          draw(from, n, 2, cw, ch);
          from += n;
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
          gl.viewport(0, 0, w, h);
          gl.bindVertexArray(this.vaoColour);
          gl.useProgram(this.lift);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, this.texHalf);
          gl.uniform1i(this.ul.u_half, 0);
          gl.uniform1i(this.ul.u_mask, 2);
          gl.uniform2f(this.ul.u_hsize, cw, ch);
          gl.uniform2f(this.ul.u_size, w, h);
          gl.uniform2f(this.ul.u_offset, offset[0], offset[1]);
          gl.uniform2f(this.ul.u_whole, whole[0], whole[1]);
          gl.uniform1i(this.ul.u_ground, g);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindTexture(gl.TEXTURE_2D, null);
        }
      }
    }
    // The spreads (D103), one at a time, each with its grid.
    // (D13005: those of the new ways with their own program, after the others.)
    for (const mine of [false, true]) {
      const group = rasters.filter((r) => !!r.ways === mine);
      if (!group.length) continue;
      gl.useProgram(mine ? this.rasterWays : this.raster);
      const u = mine ? this.urw : this.ur, rad = Math.PI / 180;
      gl.uniform2f(u.u_size, w, h);
      gl.uniform2f(u.u_offset, offset[0], offset[1]);
      gl.uniformMatrix3fv(u.u_inv, false, [ia, ib, 0, ic, id, 0, ie, iff, 1]);
      gl.uniform1f(u.u_S, f.S);
      gl.uniform2f(u.u_origin, f.ox, f.oy);
      gl.uniform1f(u.u_lonRef, f.lonRef * rad);
      gl.uniform1i(u.u_proj, PROJ[f.kind] ?? 0);
      gl.uniform1f(u.u_scale, this.floats ? 1 : 1 / def.full);
      gl.uniform1i(u.u_r, 1);
      if (mine) {
        gl.uniform1i(u.u_masked, mask ? 1 : 0);
        gl.uniform2f(u.u_whole, whole[0], whole[1]);
        gl.uniform1i(u.u_mask, 2);
        gl.uniform1f(u.u_line, line);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, mask ? this.maskTexture(mask) : null);
      }
      gl.bindVertexArray(this.vaoRaster);
      gl.activeTexture(gl.TEXTURE1);
      for (const r of group) {
        const g = r.raster;
        gl.bindTexture(gl.TEXTURE_2D, this.rasterTexture(g));
        gl.uniform4f(u.u_rect, ...r.rect);
        gl.uniform2i(u.u_rsize, g.width, g.height);
        gl.uniform4f(u.u_box, g.west * rad, g.north * rad, g.width * g.dLon * rad, g.height * g.dLat * rad);
        gl.uniform1i(u.u_flood, g.kind === 'flood' ? 1 : g.sides ? 2 : 0);
        if (r.ways) gl.uniform3f(u.u_ways, r.ways.seed, r.ways.grow, r.ways.ground); else gl.uniform1i(u.u_soft, r.outline ? 1 : 0);
        gl.uniform4f(u.u_life, r.rise, r.hold, r.decay, r.age);
        gl.uniform1f(u.u_value, r.value);
        gl.uniform1f(u.u_level, r.level);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.disable(gl.BLEND);
  }
}
/** (D13004) Where an area's outline runs: at this share of the condition's full value (about where its colours begin to show). */
export const OUTLINE_LEVEL = 0.05;
/** (D13005) Whether an area's outline is dashed (the design's) or a plain line: judged by eye in the app, see the entry. */
export const OUTLINE_DASHED = false;
/** (D13005) A short name for what the sources of the new ways are given beyond the others (for a picture's key). */
export function waysKey(inst: FieldInstance[]): string {
  let h = 0x811c9dc5, n = 0;
  const f = new Float32Array(6), u = new Uint32Array(f.buffer);
  for (let i = 0; i < inst.length; i++) {
    const w = inst[i].ways, l = inst[i].life;
    if (!w) continue;
    f.set(w); if (l) f.set(l, 4); n++;
    h = Math.imul(h ^ i, 0x01000193) >>> 0;
    for (let j = 0; j < (l ? 6 : 4); j++) h = Math.imul(h ^ u[j], 0x01000193) >>> 0;
  }
  return n ? `${n}:${h.toString(36)}` : '';
}

// ---- (D13007) Conditions dressed as what they are.
/** Conditions of one dress, colour, strength and see-through, whichever layers they are on; `word` names the group, `key` what its sum shows. */
export interface DressGroup { word: string; dress: FieldDress; tint: string | null; much: number[]; opacity: number; full: number; sources: FieldInstance[]; rasters: FieldRaster[]; key: string }
/** A renderer's sums of its dressed conditions, on the shared context. */
export interface DressSums { gl: unknown; sums: Map<string, { key: string; tex: WebGLTexture; w: number; h: number }> }
/** The squares of a part of the picture (at `offset`) a group reaches, `margin` points round them: only there is it drawn (null: nowhere). */
const DRESS_TILE = 64;
function tilesOf(g: DressGroup, offset: [number, number], w: number, h: number, margin: number): { tiles: Float32Array; n: number; box: [number, number, number, number] } | null {
  const T = DRESS_TILE, cols = Math.ceil(w / T), lines = Math.ceil(h / T), marked = new Uint8Array(cols * lines);
  let bx0 = cols, by0 = lines, bx1 = -1, by1 = -1;
  const add = ([l, t, r, b]: [number, number, number, number]) => {
    const x0 = Math.max(0, Math.floor((l - offset[0] - margin) / T)), x1 = Math.min(cols - 1, Math.floor((r - offset[0] + margin) / T)), y0 = Math.max(0, Math.floor((t - offset[1] - margin) / T)), y1 = Math.min(lines - 1, Math.floor((b - offset[1] + margin) / T));
    if (x1 < x0 || y1 < y0) return;
    for (let y = y0; y <= y1; y++) marked.fill(1, y * cols + x0, y * cols + x1 + 1);
    if (x0 < bx0) bx0 = x0; if (y0 < by0) by0 = y0; if (x1 > bx1) bx1 = x1; if (y1 > by1) by1 = y1;
  };
  for (const s of g.sources) add(s.rect);
  for (const r of g.rasters) if (r.come) for (const c of r.come) add(c); else add(r.rect);
  if (bx1 < 0) return null;
  const out: number[] = [];
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    if (!marked[y * cols + x]) continue;
    let e = x; while (e < bx1 && marked[y * cols + e + 1]) e++;
    out.push(x * T, y * T, Math.min(w, (e + 1) * T) - x * T, Math.min(h, (y + 1) * T) - y * T);
    x = e;
  }
  return { tiles: Float32Array.from(out), n: out.length / 4, box: [bx0 * T, by0 * T, Math.min(w, (bx1 + 1) * T), Math.min(h, (by1 + 1) * T)] };
}
/** The most points across of one part of a picture dressed at once (a larger one, a poster, in parts that overlap). */
const DRESS_PART = 4096;

let shared: FieldGL | null | undefined;
let failed = false, had = false;
function fieldGL(): FieldGL | null {
  if (failed) return null;
  if (shared === undefined || (shared && shared.lost)) {
    try { shared = FieldGL.create(); } catch (e) { console.error(e); shared = null; }
    // (None at all here; but none just after one was lost: the next picture asks again.)
    if (shared) had = true; else if (had) { shared = undefined; return null; } else failed = true;
  }
  return shared;
}

/** Can fields be drawn here (WebGL2)? */
export function fieldsDrawable(): boolean { return !!fieldGL(); }

/** The phases of a source's uneven edge, from its seed (as domain/fields.ts edgeAt). */
export function edgePhases(seed: number): [number, number, number] {
  const p = (k: number) => (((seed * 9301 + k * 49297) % 233280) / 233280) * 2 * Math.PI;
  return [p(1), p(2), p(3)];
}

/** A renderer's last picture of each field layer, kept until what it shows changes. */
export class FieldPictures {
  private kept = new Map<string, { key: string; image: ImageBitmap | OffscreenCanvas }>();

  /** The picture of a field layer for a frame (all of it), or null without WebGL2. `key`: what the picture shows. */
  image(layerId: string, key: string, type: FieldType, opacity: number, sources: FieldInstance[], f: TerrainFrame, radiusKm: number, rasters: FieldRaster[] = [], fullAt: number | null = null, mask: FieldMask | null = null, unit = 1, again = false, shift: [number, number] | null = null): ImageBitmap | OffscreenCanvas | null {
    const W = Math.max(1, Math.round(f.width)), H = Math.max(1, Math.round(f.height));
    const k = this.kept.get(layerId);
    // (D13004: which are outlines, and in what colour, is part of what the picture shows.)
    let lined = '';
    for (let i = 0; i < sources.length; i++) if (sources[i].outline) lined += `${i}${sources[i].outline}`;
    for (let i = 0; i < rasters.length; i++) if (rasters[i].outline) lined += `r${i}${rasters[i].outline}`;
    const full = `${key}|${W}x${H}|${mask?.key ?? ''}${lined ? `|${lined}|${unit}${shift ? `|${shift}` : ''}` : ''}`;
    if (k && k.key === full) return k.image;
    const gl = fieldGL();
    if (!gl) return null;
    let image: ImageBitmap | OffscreenCanvas | null = null;
    if (W <= gl.max && H <= gl.max) {
      gl.draw(type, opacity, sources, f, [0, 0], W, H, radiusKm, rasters, fullAt, mask, [W, H], unit, shift);
      if (!gl.lost) image = gl.canvas.transferToImageBitmap();
    } else {
      const out = new OffscreenCanvas(W, H), ctx = out.getContext('2d')!;
      for (let y = 0; y < H; y += gl.max) for (let x = 0; x < W; x += gl.max) {
        const tw = Math.min(gl.max, W - x), th = Math.min(gl.max, H - y);
        gl.draw(type, opacity, sources, f, [x, y], tw, th, radiusKm, rasters, fullAt, mask, [W, H], unit, shift);
        ctx.drawImage(gl.canvas, x, y);
      }
      if (!gl.lost) image = out;
    }
    // (D13007: the graphics card let everything go in the middle, a driver's reset: once more; a blank picture is never kept.)
    if (!image) return again ? null : this.image(layerId, key, type, opacity, sources, f, radiusKm, rasters, fullAt, mask, unit, true, shift);
    if (k && 'close' in k.image) k.image.close();
    this.kept.set(layerId, { key: full, image });
    return image;
  }

  // ---- (D13007) Conditions dressed as what they are, seen from above.
  private sums: DressSums = { gl: null, sums: new Map() };
  private beneath: { canvas: OffscreenCanvas; ctx: OffscreenCanvasRenderingContext2D } | null = null;
  /** Whether sums of dressed conditions are still kept (to be let go when none is left on the map). */
  get dressing(): boolean { return this.sums.sums.size > 0; }
  /** (For tests and measuring: how many groups the last frame dressed, and how long it took, ms.) */
  lastDress = { groups: 0, ms: 0 };
  /**
   * The conditions of `groups` laid into the map as it stands on `ctx`'s canvas, one dress over the other as given
   * (from the ground up): each reads what is there and changes it. What the picture shows elsewhere is not touched.
   */
  dressed(ctx: CanvasRenderingContext2D, groups: DressGroup[], f: TerrainFrame, radiusKm: number, mask: FieldMask | null, unit = 1, again = false, heights: DressHeights | null = null): void {
    this.lastDress = { groups: groups.length, ms: 0 };
    if (!groups.length) { if (this.sums.sums.size && shared) shared.forget(this.sums, () => false); return; }
    const gl = fieldGL();
    if (!gl) return;
    const t0 = performance.now(), W = Math.max(1, Math.round(f.width)), H = Math.max(1, Math.round(f.height)), round = 24 * Math.ceil(unit);
    // The part of the picture any of them reaches.
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const g of groups) for (const s of [...g.sources, ...g.rasters]) { const [l, t, r, b] = s.rect; if (l < x0) x0 = l; if (t < y0) y0 = t; if (r > x1) x1 = r; if (b > y1) y1 = b; }
    x0 = Math.max(0, Math.floor(x0 - round)); y0 = Math.max(0, Math.floor(y0 - round)); x1 = Math.min(W, Math.ceil(x1 + round)); y1 = Math.min(H, Math.ceil(y1 + round));
    if (x1 <= x0 || y1 <= y0) return;
    const most = Math.min(gl.max, DRESS_PART), names = new Set<string>();
    // (In parts where it is larger than a picture may be: each read with its surroundings, so that nothing shows where they join.)
    const inner = most - 2 * round, parts: Array<[number, number, number, number]> = [];
    if (x1 - x0 <= most && y1 - y0 <= most) parts.push([x0, y0, x1, y1]);
    else for (let y = y0; y < y1; y += inner) for (let x = x0; x < x1; x += inner) parts.push([x, y, Math.min(x1, x + inner), Math.min(y1, y + inner)]);
    // (Every part is read as the map was before any of them was laid.)
    const done: Array<{ image: ImageBitmap; from: [number, number, number, number]; at: [number, number] }> = [];
    for (const [px0, py0, px1, py1] of parts) {
      const whole = parts.length === 1, ox = whole ? px0 : Math.max(0, px0 - round), oy = whole ? py0 : Math.max(0, py0 - round), w = (whole ? px1 : Math.min(W, px1 + round)) - ox, h = (whole ? py1 : Math.min(H, py1 + round)) - oy;
      let b = this.beneath;
      if (!b) { const canvas = new OffscreenCanvas(w, h); b = this.beneath = { canvas, ctx: canvas.getContext('2d')! }; }
      if (b.canvas.width !== w || b.canvas.height !== h) { b.canvas.width = w; b.canvas.height = h; } else b.ctx.clearRect(0, 0, w, h);
      b.ctx.drawImage(ctx.canvas, ox, oy, w, h, 0, 0, w, h);
      gl.dress(groups, b.canvas, f, [ox, oy], w, h, radiusKm, mask, [W, H], unit, this.sums, heights);
      // (The graphics card let everything go in the middle: nothing is laid yet, so once more, or the map stays as it is.)
      if (gl.lost) { for (const d of done) d.image.close(); return again ? undefined : this.dressed(ctx, groups, f, radiusKm, mask, unit, true, heights); }
      for (const g of groups) names.add(`${g.word}@${ox},${oy}`);
      if (whole) { this.lay(ctx, gl.canvas, [0, 0, w, h], [ox, oy]); break; }
      done.push({ image: gl.canvas.transferToImageBitmap(), from: [px0 - ox, py0 - oy, px1 - px0, py1 - py0], at: [px0, py0] });
    }
    for (const d of done) { this.lay(ctx, d.image, d.from, d.at); d.image.close(); }
    gl.forget(this.sums, (n) => names.has(n));
    this.lastDress.ms = performance.now() - t0;
  }
  /** A part of the map as it now is, in place of what was there. */
  private lay(ctx: CanvasRenderingContext2D, image: CanvasImageSource, [sx, sy, w, h]: [number, number, number, number], [x, y]: [number, number]): void {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(x, y, w, h);
    ctx.drawImage(image, sx, sy, w, h, x, y, w, h);
    ctx.restore();
  }

  /** Lets the pictures go. */
  clear(): void {
    for (const k of this.kept.values()) if ('close' in k.image) k.image.close();
    this.kept.clear();
    if (shared) shared.forget(this.sums, () => false); else this.sums.sums.clear();
  }
}
