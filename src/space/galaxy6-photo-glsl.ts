// Look 6 of the galaxies (D3010; docs/research/galaxy-look/PLAN.md, section 3): the graphics card's programs that photograph
// a made galaxy (galaxy6-photo.ts hands them out). Lengths are in units of the plan (20 to each side of the middle).
import { CLUMPS } from './galaxy6-glsl.ts';

export const PHOTO_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp usampler2D; precision highp sampler2DArray;
`;
export const WHOLE_VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

/** The most finer pieces a view is taken with (galaxy6-near.ts). */
export const MOST_PIECES = 32;
/** Close in: which finer piece is in charge of a place (its picture's number and one more; 0: none), and where in the piece the place lies (0 to 1). u_page: the table's corner, one over a page's side. */
const CHARGE = `
uniform usampler2D u_pages; uniform vec3 u_page;
uint charge(vec2 p, out vec2 at) {
  vec2 q = (p - u_page.xy) * u_page.z; ivec2 t = ivec2(floor(q)); at = vec2(0.0); if (min(t.x, t.y) < 0 || max(t.x, t.y) > 31) return 0u;
  uvec2 n = texelFetch(u_pages, t, 0).xy; at = (vec2(uvec2(n.y >> 4, n.y >> 10) & 63u) + fract(q)) / float(1u << (n.y & 15u)); return n.x;
}
`;
/**
 * The gas as a ray meets it: a sheet (close in two: the cold threads and the diffuse gas) with a column, a middle that waves
 * and a depth of its own at every place; and from the side the gas lifted above it. A step is as long as the ray is far
 * from the sheet, and what it gathers is worked out exactly, so that some thirty steps do for two hundred and fifty.
 */
export const SPACE = `
const float EXT = 20.0;
uniform sampler2D u_gas; uniform vec4 u_warp; uniform float u_unit, u_least;
#ifdef CLOSE
uniform sampler2DArray u_near, u_stands, u_under, u_underStands; uniform sampler2D u_wide; uniform bool u_below;
${CHARGE}
// where no finer piece is in charge the whole view's is (u_below), if there is one: six rows of six without the corners
uint below(vec2 p, out vec2 at) {
  vec2 q = (p + EXT) * 0.15; ivec2 t = clamp(ivec2(q), 0, 5); at = q - vec2(t); if (!u_below || (t.x % 5 == 0 && t.y % 5 == 0)) return 0u;
  return uint(6 * t.y + t.x - (t.y > 0 ? 1 : 0) - (t.y > 4 ? 1 : 0));
}
#endif
#ifdef LIFTED
uniform sampler3D u_lifted;
#endif
struct Sheet { float c, z, s, c2, z2, s2; };
vec2 onMap(vec2 p) { return p / (2.0 * EXT) + 0.5; }
bool off(vec2 p) { return max(abs(p.x), abs(p.y)) > EXT - 0.02; }
Sheet sheet(vec2 p) {
  if (off(p)) return Sheet(0.0, 0.0, 0.04, 0.0, 0.0, 0.04);
#ifdef CLOSE
  vec2 q; uint n = charge(p, q); bool own = n > 0u; if (!own) n = below(p, q);
  if (n > 0u) {
    vec3 k = vec3((q * 1024.0 + 2.0) / 1028.0, float(n - 1u)); vec4 b = textureLod(u_wide, onMap(p), 0.0);
    float c = own ? textureLod(u_near, k, 0.0).x : textureLod(u_under, k, 0.0).x; vec2 z = (own ? textureLod(u_stands, k, 0.0).xy : textureLod(u_underStands, k, 0.0).xy) * u_unit;
    return Sheet(c, z.x, z.y, b.x, b.y * u_unit, b.z * u_unit);
  }
#endif
  vec4 a = textureLod(u_gas, onMap(p), 0.0); return Sheet(a.x, a.y * u_unit, a.z * u_unit, 0.0, a.y * u_unit, a.z * u_unit);
}
// how high the plane itself stands here: its slow warp
float plane(vec2 p) { float r = length(p), k = clamp((r - u_warp.y) / u_warp.z, 0.0, 1.0); k *= k * (3.0 - 2.0 * k); return u_warp.x * k * k * (p.y * cos(u_warp.w) - p.x * sin(u_warp.w)) / max(r, 1e-3); }
float stride(Sheet a, float e, float e2, float dz) {
  float n = 0.35 * abs(e) + 0.25 * max(a.s, u_least);
#ifdef CLOSE
  n = min(n, 0.35 * abs(e2) + 0.25 * max(a.s2, u_least));
#endif
  return min(min(n / (abs(dz) + 0.05), 2.0), 0.1 + 6.0 * max(abs(e) - 0.25, 0.0));
}
vec4 area(vec4 x) { vec4 q = x * x; return sign(x) * sqrt(1.0 - exp(-q * (1.2732395 + 0.147 * q) / (1.0 + 0.147 * q))); }
float area(float x) { float q = x * x; return sign(x) * sqrt(1.0 - exp(-q * (1.2732395 + 0.147 * q) / (1.0 + 0.147 * q))); }
// the mean of a bell (area one, this deep) between two heights
vec4 bell(vec4 a, vec4 b, vec4 s) { vec4 d = b - a, u = 0.5 * (a + b) / s; return mix(0.5 * (area(b / (1.4142136 * s)) - area(a / (1.4142136 * s))) / mix(d, vec4(1.0), equal(d, vec4(0.0))), exp(-0.5 * u * u) / (2.5066283 * s), lessThan(abs(d), 0.02 * s)); }
float bell(float a, float b, float s) { float d = b - a; if (abs(d) < 0.02 * s) { float u = 0.5 * (a + b) / s; return exp(-0.5 * u * u) / (2.5066283 * s); } return 0.5 * (area(b / (1.4142136 * s)) - area(a / (1.4142136 * s))) / d; }
#ifdef LIFTED
float lifted(vec2 p, float z) { return abs(z) < 0.95 && !off(p) ? textureLod(u_lifted, vec3(onMap(p), (z + 0.96) / 1.92), 0.0).x : 0.0; }
#endif
`;

/** How many steps the haze's shares are given in, from a dark place's to the brightest one's. */
export const SHARES = 16;
/**
 * How many bins (half magnitudes) sooner the old and the middle-aged stars of a place end that is so bright (the light's
 * cell): fainter ones would not show before it, and the haze keeps their light. u_sooner: bins for twice the light, one
 * over the light from which on, how many at most.
 */
const SOONER = `
uniform vec3 u_sooner;
float sooner(vec4 l) { return min(u_sooner.x * log2(max((l.x + l.y + l.w) * u_sooner.y, 1.0)), u_sooner.z); }
`;
/** The rays: for every pixel the smooth light on its way to the eye (and how much of it is young light: the camera sets itself by that), and what the dust leaves of what lies behind. */
export const RAYS_FS = `${PHOTO_HEAD}
layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;
uniform vec2 u_middle, u_part; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_scale, u_high, u_shift;          // (u_middle: where the lens points; u_part: the corner of this part in the whole picture, u_high pixels high)
uniform sampler2D u_light, u_haze;
uniform vec3 u_dust, u_in, u_out, u_body, u_heart, u_aged, u_young, u_thin; uniform vec4 u_old, u_deep;
uniform vec3 u_left[${SHARES}], u_less[${SHARES}];          // what is left of the old light and of the middle-aged stars', their drawn stars taken off, by how much sooner these end
${SPACE}${SOONER}
// the mean of the stars' law of height between two heights
vec3 layer(vec3 a, vec3 b, vec3 h) { vec3 d = b - a, c = 1.0 / cosh(clamp(0.5 * (a + b) / h, -20.0, 20.0)); return mix(0.5 * (tanh(clamp(b / h, -9.0, 9.0)) - tanh(clamp(a / h, -9.0, 9.0))) / mix(d, vec3(1.0), equal(d, vec3(0.0))), 0.5 * c * c / h, lessThan(abs(d), 0.02 * h)); }
void main() {
  o_light = vec4(0.0); o_through = vec4(1.0);
  vec2 px = gl_FragCoord.xy - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = u_forward * u_focal + v, o = u_target + v * u_scale; float far = length(d); d /= far;
  float b = dot(o, d), c = b * b - dot(o, o) + 484.0; if (c <= 0.0) return;
  float t = max(-b - sqrt(c), -far * u_scale), t1 = -b + sqrt(c);
  if (abs(d.z) > 1e-6) { vec2 q = (vec2(4.0, -4.0) - o.z) / d.z; t = max(t, min(q.x, q.y)); t1 = min(t1, max(q.x, q.y)); }          // only the slab in which there is light
  if (t >= t1) return;
  ivec2 at = ivec2(gl_FragCoord.xy + u_part); uint h = (uint(at.x) * 374761393u + uint(int(u_high) - 1 - at.y) * 668265263u) & 0x7fffffffu; h = ((h ^ (h >> 13)) * 1274126177u) & 0x7fffffffu;
  float lot = fract(float(h & 0xffffu) / 65536.0 + u_shift);
  vec3 T = vec3(1.0), L = vec3(0.0), Y = vec3(0.0), p = o + t * d; float w = plane(p.xy); Sheet a = sheet(p.xy); float e = p.z - a.z, e2 = p.z - a.z2;
  for (int n = 0; n < 240; n++) {
    vec3 k = vec3(p.xy, p.z / 0.75); float ds = min(stride(a, e, e2, d.z), 0.25 * length(k) + 0.03); if (n == 0) ds *= 0.3 + 0.7 * lot;
    vec3 q = p + ds * d, m = 0.5 * (p + q); Sheet g = sheet(q.xy); float wq = plane(q.xy), f = q.z - g.z, f2 = q.z - g.z2, A = p.z - w, B = q.z - wq, r = length(m.xy);
    // the light of this step: the old disc, the bar and the bulge, the heart
    vec4 l = off(m.xy) ? vec4(0.0) : textureLod(u_light, onMap(m.xy), 0.0), hz = off(m.xy) ? vec4(0.0) : textureLod(u_haze, onMap(m.xy), 0.0);
    float few = sooner(l) * ${(SHARES - 1).toFixed(1)} / max(u_sooner.z, 1e-3); int i = min(int(few), ${SHARES - 2}); few -= float(i);
    vec3 y = layer(vec3(A, A, p.z), vec3(B, B, q.z), vec3(u_old.x, 0.9, max(l.z * u_unit, 0.02)));
    vec3 j = (l.x * (0.78 * y.x + 0.22 * y.y) * mix(u_in, u_out, clamp((r - u_old.y) / u_old.z, 0.0, 1.0)) + l.y * y.z * u_body) * mix(u_left[i], u_left[i + 1], few) + u_heart * exp(-min(length(vec3(m.xy, m.z / 0.75)) / u_old.w, 60.0));
    // the bells: the dust, the stars of middle age, the young too faint to part, thin hydrogen
    float s = 0.5 * (a.s + g.s); vec4 u = bell(vec4(e, A, A, A), vec4(f, B, B, B), vec4(s, u_deep.xyz)); float rho = 0.5 * (a.c + g.c) * u.x;
#ifdef CLOSE
    rho += 0.5 * (a.c2 + g.c2) * bell(e2, f2, 0.5 * (a.s2 + g.s2));
#endif
#ifdef LIFTED
    rho += lifted(m.xy, 0.5 * (A + B));
#endif
    vec3 k0 = exp(-rho * ds * u_dust), W = T * ds * (0.5 + 0.5 * k0); L += W * j; Y += W * (l.w * u.y * u_aged * mix(u_less[i], u_less[i + 1], few) + hz.x * u.z * u_young + hz.y * u.w * u_thin);
    T *= k0; t += ds; p = q; w = wq; a = g; e = f; e2 = f2;
    if (t >= t1 || max(T.r, T.g) < 1e-4) break;
  }
  o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); o_through = vec4(T, 1.0);
}`;

/** The numbers of chance: keys (galaxy6-lots.ts has the same), a star's own row of lots from one, and how many come where so many are expected. */
export const CHANCE = `
uint hsh(int i, int j, int k, uint s) { uint h = uint(i) * 374761393u; h += uint(j) * 668265263u; h += uint(k) * 83492791u; h += s * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 16)) * 1103515245u; return h ^ (h >> 15); }
float part(uint h) { return (float(h) + 0.5) / 4294967296.0; }
float lot(inout uint s) { s = s * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return part((w >> 22u) ^ w); }
float round_(inout uint s) { float a = lot(s); return sqrt(-2.0 * log(max(a, 1e-9))) * cos(6.2831853 * lot(s)); }          // (a bell's number)
int many(float m, uint key) {
  uint s = key; float u = lot(s); if (m > 24.0) return max(int(m + sqrt(m) * round_(s) + 0.5), 0);
  float p = exp(-m), q = p; int n = 0; for (; n < 90 && u > q; ) { n++; p *= m / float(n); q += p; } return n;
}
// (the noise the making's flows are made of: galaxy6-lots.ts has the same)
float noise(vec3 p, uint s) {
  vec3 f0 = floor(p), f = p - f0; ivec3 c = ivec3(f0); vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float o = 0.0;
  for (int a = 0; a < 8; a++) { ivec3 e = ivec3(a >> 2, (a >> 1) & 1, a & 1); vec3 fe = vec3(e), w = mix(1.0 - u, u, fe); uint h = hsh(c.x + e.x, c.y + e.y, c.z + e.z, s); o += w.x * w.y * w.z * dot(vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) - 511.5, f - fe); }
  return o / (511.5 * 0.191);
}
`;
/** The view as the passes that count ask it: may what stands between these two ends of a column, so far spread, be in the picture? */
const SEEN = `
uniform vec2 u_middle, u_half; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_distance;
bool seen(vec3 a, vec3 b, float wide) {
  a -= u_target; b -= u_target; float da = u_distance + dot(a, u_forward), db = u_distance + dot(b, u_forward), d = min(da, db); if (d < 1.0 + wide) return true;
  vec2 p = vec2(dot(a, u_right), dot(a, u_up)) * u_focal / da, q = vec2(dot(b, u_right), dot(b, u_up)) * u_focal / db, w = vec2(wide * u_focal / d) + 2.0;
  return all(lessThan(min(p, q) - w, 2.0 * u_half - u_middle)) && all(greaterThan(max(p, q) + w, -u_middle));
}
`;
/** Sums two by two cells up (a cell: how many lie in the first of its four, in the first two, the first three, all), and a point's way down them again. */
export const SUMS_FS = `${PHOTO_HEAD}
uniform usampler2D u_from; uniform ivec2 u_off, u_size; uniform int u_how; out uvec4 o;
uint of(ivec2 c) {
  if (c.x >= u_size.x || c.y >= u_size.y) return 0u;
  uvec4 v = texelFetch(u_from, u_off + c, 0); if (u_how == 0) return v.w; if (u_how == 1) return v.x + v.y + v.z + v.w;
  uint b = v.x; b = b - ((b >> 1) & 0x55555555u); b = (b & 0x33333333u) + ((b >> 2) & 0x33333333u); return (((b + (b >> 4)) & 0x0f0f0f0fu) * 0x01010101u) >> 24;          // (how many bits are set)
}
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 2; o.x = of(c); o.y = o.x + of(c + ivec2(1, 0)); o.z = o.y + of(c + ivec2(0, 1)); o.w = o.z + of(c + ivec2(1, 1)); }`;
export const MOST_SUMS = 14;
const FIND = `
uniform usampler2D u_sums; uniform ivec2 u_at[${MOST_SUMS}]; uniform int u_tops, u_share, u_shares;
uvec3 find(uint n) {
  uvec2 c = uvec2(0u);
  for (int k = u_tops - 1; k >= 0; k--) {
    uvec4 v = texelFetch(u_sums, u_at[k] + ivec2(c), 0); c *= 2u;
    if (n >= v.y) { c.y++; if (n >= v.z) { c.x++; n -= v.z; } else n -= v.y; } else if (n >= v.x) { c.x++; n -= v.x; }
  }
  return uvec3(c, n);
}
uint mine() { return uint(gl_VertexID) * uint(u_shares) + uint(u_share); }
`;
/** The tables of the stars' laws (galaxy6-photo-stars.ts, lawTables). */
const LAWS = `
uniform sampler2D u_laws; const vec2 LN_MASS = vec2(0.6931472, 4.7004804), LN_AGE = vec2(-2.9957323, 5.9914645);
vec4 law(int row, int i) { return texelFetch(u_laws, ivec2(i, row), 0); }
vec4 lawAt(int row, float x, vec2 span) { float k = clamp((x - span.x) / (span.y - span.x), 0.0, 1.0) * 255.0; int i = min(int(k), 254); return mix(law(row, i), law(row, i + 1), k - float(i)); }
`;

/** Where a point of light stands in the picture, and what the dust between it and the eye leaves of each colour. */
const BEFORE_AND_PLACE = `
// where it stands (pixels, the first one's middle at nought) and one over the square of a unit there
bool inPicture(vec3 p, out vec3 at) { p -= u_target; float d = u_distance + dot(p, u_forward), s = u_focal / max(d, 1e-3); at = vec3(u_middle + s * vec2(dot(p, u_right), dot(p, u_up)) - 0.5, s * s); return d > 1.0 && at.x > -1.5 && at.y > -1.5 && at.x < 2.0 * u_half.x + 0.5 && at.y < 2.0 * u_half.y + 0.5; }
vec3 before(vec3 p) {
  vec3 d = normalize(u_target - u_forward * u_distance - p); float tau = 0.0; Sheet a = sheet(p.xy); float e = p.z - a.z, e2 = p.z - a.z2;
#ifdef LIFTED
  float A = p.z - plane(p.xy);
#endif
  for (int n = 0; n < 200; n++) {
    if (dot(p.xy, p.xy) > 384.0 || (abs(p.z) > u_top && p.z * d.z > 0.0) || tau > 14.0) break;
    float ds = stride(a, e, e2, d.z); vec3 q = p + ds * d; Sheet g = sheet(q.xy); float f = q.z - g.z, f2 = q.z - g.z2, rho = 0.5 * (a.c + g.c) * bell(e, f, 0.5 * (a.s + g.s));
#ifdef CLOSE
    rho += 0.5 * (a.c2 + g.c2) * bell(e2, f2, 0.5 * (a.s2 + g.s2));
#endif
#ifdef LIFTED
    float B = q.z - plane(q.xy); rho += lifted(0.5 * (p.xy + q.xy), 0.5 * (A + B)); A = B;
#endif
    tau += rho * ds; p = q; a = g; e = f; e2 = f2;
  }
  return exp(-tau * u_dust);
}
`;
/**
 * A point of light in the picture: its place, how strongly it shines there, what the dust before it leaves of each colour.
 * It is laid over four by four pixels as a finer picture made smaller would show it, a little soft by the lens.
 */
const LAY = `
uniform vec2 u_middle, u_half; uniform vec3 u_right, u_up, u_forward, u_target, u_dust; uniform float u_focal, u_distance, u_sun, u_top;
flat out vec2 v_at; flat out vec4 v_light, v_x, v_y;
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_at = vec2(0.0); v_light = v_x = v_y = vec4(0.0); }
${BEFORE_AND_PLACE}float cub(float t) { t = abs(t); return t < 1.0 ? 1.0 + t * t * (1.5 * t - 2.5) : t < 2.0 ? 2.0 + t * (-4.0 + t * (2.5 - 0.5 * t)) : 0.0; }
// how a star's light falls on four pixels in a row: crisp, a little under nothing beside its middle; one that outshines its place (alone) without that, or the pixels beside it would be black
vec4 spot(float f, float alone) { vec4 o; for (int q = 0; q < 4; q++) { float t = f + 1.0 - float(q); o[q] = 0.855 * cub(t) + 0.0725 * (cub(t - 1.0) + cub(t + 1.0)); } o = mix(o, max(o, 0.0), alone); return o / dot(o, vec4(1.0)); }
// young: how much of it counts as the young stars' light, by which the camera sets itself
void lay(vec3 p, vec3 at, vec3 light, float young) {
  light *= u_sun * at.z * before(p); vec2 i = floor(at.xy), f = at.xy - i; v_at = i - 1.0; float alone = smoothstep(1.0, 5.0, max(light.r, max(light.g, light.b))); v_x = spot(f.x, alone); v_y = spot(f.y, alone); v_light = vec4(light, young * dot(light, vec3(1.0 / 3.0)));
  gl_PointSize = 4.0; gl_Position = vec4((i + 1.0) / u_half - 1.0, 0.0, 1.0);
}
`;
export const LAY_FS = `${PHOTO_HEAD}
flat in vec2 v_at; flat in vec4 v_light, v_x, v_y; out vec4 o;
void main() { ivec2 k = ivec2(gl_FragCoord.xy - v_at); if (k.x < 0 || k.x > 3 || k.y < 0 || k.y > 3) discard; o = v_light * (v_x[k.x] * v_y[k.y]); }`;

/**
 * The stars of the smooth lights. A cell of the light holds four kinds: the old disc's (nearly eight in ten in a thin
 * layer, the rest in a thick one), the bar's and bulge's, those of middle age. Each kind comes in bins of half a
 * magnitude: how many are in a bin goes by the cell's key; they stand in it one behind the other by brightness, so that
 * a view that sees a little fainter only adds stars at its faint end. u_have: the Suns of a cell of each kind for one of
 * its light; u_deepest: how many bins deep, less by g_sooner where it is bright.
 */
const FIELD = `${SOONER}
float g_sooner;
uniform sampler2D u_light; uniform uint u_lot; uniform vec4 u_have, u_deepest;
vec4 suns(ivec2 c) { return texelFetch(u_light, c, 0).xxyw * u_have; }
float standing(uint key, int k) { return part(hsh(int(key), k, 1, 4001u)); }
int bright(ivec2 c, int kind, int b, float light, out int all, out uint key) {
  key = hsh(c.x, c.y, b + 32 * kind, u_lot + 4000u); all = many(light * law(kind == 3 ? 1 : 0, b).x, key); float x = (u_deepest[kind] - g_sooner - float(b)) * float(all); int k = int(x);
  return x >= float(all) ? all : k + (standing(key, k) < x - float(k) ? 1 : 0);
}
`;
export const COUNT_FIELD_FS = `${PHOTO_HEAD}${CHANCE}${LAWS}${FIELD}${SEEN}
uniform float u_unit; out uvec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 n = vec2(textureSize(u_light, 0)); vec3 p = vec3(gl_FragCoord.xy / n * 40.0 - 20.0, 0.0); vec4 s = suns(c); uvec4 has = uvec4(0u); g_sooner = sooner(texelFetch(u_light, c, 0));
  vec4 high = vec4(1.2, 2.4, 3.0 * texelFetch(u_light, c, 0).z * u_unit, 0.7);
  for (int kind = 0; kind < 4; kind++) {
    if (s[kind] <= 0.0 || u_deepest[kind] <= 0.0 || !seen(p - vec3(0.0, 0.0, high[kind]), p + vec3(0.0, 0.0, high[kind]), 40.0 / n.x)) continue;
    int sum = 0, all; uint key; for (int b = 0; b < 20 && float(b) < u_deepest[kind] - g_sooner; b++) sum += bright(c, kind, b, s[kind], all, key); has[kind] = uint(min(sum, 65535));
  }
  o = has;
}`;
export const FIELD_VS = (parts: string): string => `${PHOTO_HEAD}${parts}${CHANCE}${LAWS}${FIELD}${FIND}${SPACE}${LAY}
uniform usampler2D u_cells; uniform vec3 u_in, u_out, u_body, u_aged; uniform vec4 u_old, u_deep;
void main() {
  uvec3 f = find(mine()); ivec2 c = ivec2(f.xy); int n = int(f.z), kind = 0, b = 0, all = 0, k; uint key = 0u; uvec4 has = texelFetch(u_cells, c, 0); g_sooner = sooner(texelFetch(u_light, c, 0));
  for (; kind < 3 && n >= int(has[kind]); kind++) n -= int(has[kind]);
  float light = suns(c)[kind]; bool found = false; for (; b < 20 && float(b) < u_deepest[kind] - g_sooner; b++) { k = bright(c, kind, b, light, all, key); if (n < k) { found = true; break; } n -= k; }
  if (!found) { gone(); return; }
  uint s = hsh(int(key), n, 2, 4002u); float t = (float(n) + standing(key, n)) / float(all), wide = 40.0 / float(textureSize(u_light, 0).x);
  // its place: spread to the next cell's middle, so that no cell shows; its height by the law of its kind
  vec3 p = vec3((vec2(c) + vec2(lot(s) + lot(s), lot(s) + lot(s)) - 0.5) * wide - 20.0, 0.0); float u = lot(s), h = kind == 0 ? u_old.x : kind == 1 ? 0.9 : max(texelFetch(u_light, c, 0).z * u_unit, 0.02);
  if (kind == 3) p.z = u_deep.x * round_(s); else { u = clamp(u, 1e-6, 0.999999); p.z = 0.5 * h * log(u / (1.0 - u)); }
  if (kind != 2) p.z += plane(p.xy);
  vec3 at; if (!inPicture(p, at)) { gone(); return; }
  int row = kind == 3 ? 1 : 0; float M = (kind == 3 ? -5.0 : -4.05) + 0.5 * (float(b) + t), g = round_(s) * (kind == 3 ? 0.25 : 0.22); vec2 col = mix(law(row, b).yz, law(row, b + 1).yz, t), own = kind == 3 ? vec2(0.55, 0.35) : vec2(1.05, 0.86);
  vec3 as = vec3(0.4 * (col.x + g - own.x), -0.14 * g, -0.4 * (col.y + 1.1 * g - own.y)) - 0.4 * (M + col.x - 4.83);
  lay(p, at, exp(2.3025851 * as) * (kind == 2 ? u_body : kind == 3 ? u_aged : mix(u_in, u_out, clamp((length(p.xy) - u_old.y) / u_old.z, 0.0, 1.0))), 0.0);
}`;

/**
 * The young stars, cluster by cluster. A cluster's stars come in bins of mass (the usual law of masses), as many in each
 * as its key says, one behind the other by mass: so the ones still to be seen, neither gone nor too faint, are a stretch
 * of that row, and only these are counted. One cluster in eight holds together: what of its light is not drawn star by
 * star shines, by a half and less with age, as one point at its place.
 */
const YOUNG = `
uniform highp sampler2D u_list, u_rise; uniform highp usampler2D u_keys; uniform ivec2 u_row; uniform vec3 u_young; uniform float u_size;
struct Group { vec4 c; uint key; float age, suns, off; vec2 seen; };
bool group(ivec2 at, out Group g) {
  if (at.x >= u_row.x || at.y * u_row.x + at.x >= u_row.y) return false;
  g.c = texelFetch(u_list, at, 0); uvec2 m = texelFetch(u_keys, at, 0).xy; g.age = uintBitsToFloat(m.x); g.key = m.y;
  float e = clamp((u_young.x - length(g.c.xy)) / u_young.y, 0.0, 1.0); g.suns = e * e * (3.0 - 2.0 * e) * u_young.z * g.c.w * 64.0; if (g.suns <= 0.0) return false;
  vec4 l = lawAt(4, log(g.age), LN_AGE); g.seen = l.xy; g.off = l.z * g.suns; g.off = holds(g.key) ? g.off * one(g.age) : 0.0; if (g.off <= ONE_LEAST) g.off = 0.0; g.c.z += texelFetch(u_rise, at, 0).x; return true;
}
float wideOf(float age) { return min(0.026 + 0.0015 * age, 0.30) / u_size; }          // how far a loose group's stars stand from its middle: some 80 pc across when born; they drift apart until nothing of the group is left
float standing(uint key, int k) { return part(hsh(int(key), k, 1, 5001u)); }
int upTo(float x, int all, uint key) { x = clamp(x, 0.0, 1.0) * float(all); int k = int(x); return k >= all ? all : k + (standing(key, k) < x - float(k) ? 1 : 0); }
// of a bin's stars, the heaviest first: how many are to be seen, from which on
int shining(Group g, int b, out int from, out int all, out uint key) {
  vec2 lo = law(2, b).xy, hi = law(2, b + 1).xy; from = all = 0; key = 0u; if (g.seen.x >= hi.y || g.seen.y <= lo.y) return 0;
  key = hsh(int(g.key), b, 7000, 7300u); all = many(g.suns * 0.165642 * (lo.x - hi.x), key); if (all == 0) return 0;
  float w = 1.0 / (lo.x - hi.x); from = g.seen.y >= hi.y ? 0 : upTo((exp(-1.35 * g.seen.y) - hi.x) * w, all, key); return (g.seen.x <= lo.y ? all : upTo((exp(-1.35 * g.seen.x) - hi.x) * w, all, key)) - from;
}
`;
export const COUNT_YOUNG_FS = `${PHOTO_HEAD}${CHANCE}${CLUMPS}${LAWS}${YOUNG}${SEEN}
out uvec4 o;
uint of(ivec2 at) {
  Group g; if (!group(at, g)) return 0u; if (!seen(g.c.xyz - vec3(0.0, 0.0, 0.4), g.c.xyz + vec3(0.0, 0.0, 0.4), 3.0 * wideOf(g.age))) return 0u;
  int n = g.off > 0.0 ? 1 : 0, from, all; uint key; for (int b = 14; b >= 0; b--) n += shining(g, b, from, all, key); return uint(n);
}
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 2; o.x = of(c); o.y = o.x + of(c + ivec2(1, 0)); o.z = o.y + of(c + ivec2(0, 1)); o.w = o.z + of(c + ivec2(1, 1)); }`;
export const YOUNG_VS = (parts: string): string => `${PHOTO_HEAD}${parts}${CHANCE}${CLUMPS}${LAWS}${YOUNG}${FIND}${SPACE}${LAY}
uniform float u_faintest, u_kept; uniform vec3 u_glare;
// a star of so many Suns (their logarithm) in a cluster of this age: its magnitude and colours (V, V-I, B-V)
vec3 star(float lm, float age, float u, float g) {
  vec2 k = lawAt(3, lm, LN_MASS).xy; float T = exp(k.x), m = exp(lm), q = age / T;
  if (q < 1.0) { float bv = -0.31 + 0.1 * max(2.3 - lm, 0.0) + 0.12 * max(1.2 - lm, 0.0); return vec3(k.y - 0.9 * q * q * q, bv * 1.05 + 0.02, bv); }
  if (q > 1.1) return vec3(99.0, 0.0, 0.0);
  if (m > 25.0 && u > 0.35) return vec3(-4.6 + 0.5 * g, -0.1, -0.1);
  if (m > 25.0 || u < (m > 8.0 ? 0.55 : 0.35)) return vec3(max(k.y - 1.2 - 1.1 * min(m, 20.0) / 12.0 + 0.5 * g, -9.3), 0.05 + 0.12 * g, 0.03 + 0.1 * g);
  return vec3(-1.0 - 3.6 * log(min(m, 22.0) / 3.3) / 1.7917595 + 0.45 * g, 2.0 + 0.3 * g, 1.7 + 0.12 * g);
}
void main() {
  uvec3 f = find(mine()); Group g; if (!group(ivec2(f.xy), g)) { gone(); return; }
  int n = int(f.z), b = 14, from, all, k; uint key; bool found = false; for (; b >= 0; b--) { k = shining(g, b, from, all, key); if (n < k) { found = true; break; } n -= k; }
  vec3 at, p = g.c.xyz; p.z += plane(p.xy);
  if (!found) {          // the one point of a cluster that holds together
    if (n > 0 || g.off <= 0.0 || !inPicture(p, at)) { gone(); return; }
    vec2 c = lawAt(5, log(g.age), LN_AGE).xy; lay(p, at, g.off * vec3(c.x, 1.0, c.y) * u_glare, 0.0); return;
  }
  n += from; vec2 lo = law(2, b).xy, hi = law(2, b + 1).xy; float lm = log(hi.x + (lo.x - hi.x) * (float(n) + standing(key, n)) / float(all)) / -1.35; uint s = hsh(int(key), n, 2, 5002u), own = s;
  vec3 V = star(lm, g.age, lot(s), clamp(round_(s), -2.0, 2.0)); if (V.x > u_faintest) { gone(); return; }
  // half of a cluster that holds stands close together; the others have spread, in clumps within clumps, more with age
  if (lot(s) < (holds(g.key) ? 0.6 : 0.04) * exp(-g.age / 60.0)) { float r = 0.0022 / u_size * (0.6 + 0.12 * sqrt(min(g.c.w, 60.0))) * exp(0.5 * round_(s)); p += r * vec3(round_(s), round_(s), round_(s)); }
  else {
    float w = wideOf(g.age); p.xy += w * strewn(g.key, own); p.z = g.c.z + plane(p.xy) + 0.5 * min(w, 0.05 / u_size) * (bell(hsh(int(g.key), int(6.0 * un(own, 0)), 7100, 7300u), 4) + round_(s));
  }
  if (!inPicture(p, at)) { gone(); return; }
  lay(p, at, exp(2.3025851 * (vec3(0.4 * (V.y - 0.9), 0.0, -0.4 * (V.z - 0.55)) - 0.4 * (V.x - 4.83))) * (u_kept * (0.35 + 0.65 * min(g.age / 4.0, 1.0))) * u_glare, 1.0);
}`;

/**
 * The pink clouds as soft points. A cell of the gas that glows stands at a height of its own over the sheet: a noise as
 * wide as its cloud, crumpled by smaller ones (each half as wide as the one before; u_rises: how high, how much of it the
 * smaller folds keep, the widest fold, how many), in four sheets, each with folds of its own. The young clusters rise and
 * sink with their cloud.
 */
const RISE = `
uniform sampler2D u_clouds; uniform vec4 u_rises; uniform uint u_lot;
float rise(vec2 p, float unit, int leaf) {
  if (off(p)) return 0.0; float r = textureLod(u_clouds, onMap(p), 0.0).x * unit, z = 0.0, L = u_rises.z; if (r < 1e-4) return 0.0;
  for (int o = 0; o < int(u_rises.w); o++) { float q = L / (1.8 * r), a = r * (q <= 1.0 ? pow(q, u_rises.y) : exp(-2.0 * (q - 1.0))); if (a > 1e-4) z += a * noise(vec3(p / L + float(o) * vec2(3.1, 7.3), 0.5 + 3.0 * float(leaf)), u_lot + 700u + uint(o)); L *= 0.5; }
  return u_rises.x * z;
}
`;
/** How far each young cluster rises with its cloud. */
export const RISE_FS = `${PHOTO_HEAD}${CHANCE}
const float EXT = 20.0; vec2 onMap(vec2 p) { return p / (2.0 * EXT) + 0.5; } bool off(vec2 p) { return max(abs(p.x), abs(p.y)) > EXT - 0.02; }
${RISE}
uniform highp sampler2D u_list; uniform highp usampler2D u_keys; uniform float u_unit; out vec4 o;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); uvec2 m = texelFetch(u_keys, c, 0).xy; float k = clamp((14.0 - uintBitsToFloat(m.x)) / 6.0, 0.0, 1.0); o = vec4(k > 0.0 ? k * rise(texelFetch(u_list, c, 0).xy, u_unit, int(m.y & 3u)) : 0.0); }`;
/** The glow's column in one picture of the gas at sixteen levels (four times u_n cells wide, a part for each four levels): how much of it lies in cells above each, block by block. */
export const LEVELS = 16;
export const LEVELS_FS = `${PHOTO_HEAD}
uniform sampler2D u_from; uniform int u_n; uniform vec4 u_levels[4]; out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int side = textureSize(u_from, 0).x / u_n, q = c.x / side; c.x -= q * side; o = vec4(0.0);
  for (int j = 0; j < u_n; j++) for (int i = 0; i < u_n; i++) { float g = texelFetch(u_from, c * u_n + ivec2(i, j), 0).w; o += g * vec4(greaterThan(vec4(g), u_levels[q])); }
}`;
/** The finer pieces side by side, as numbers of thirty-two cells: which piece a number is of, and its first cell (`n`: a piece's cells to a side, fewer where u_near is its coarser picture; `edge`: how many it has beyond). u_pieces: a piece's place in its level's rows, its level, its picture. */
const PIECES = `
uniform sampler2DArray u_near, u_stands; uniform ivec4 u_pieces[${MOST_PIECES}]; uniform int u_piecesN;
void cellsOf(out int n, out int edge) { int wide = textureSize(u_near, 0).x; n = wide - wide / 257; edge = wide / 514; }
int pieceOf(ivec2 at, int n, out ivec2 c) { ivec2 t = ivec2(n / 8, n / 4), s = at / t; c = (at - s * t) * ivec2(8, 4); return s.x + 8192 / n * s.y; }
float sideOf(ivec4 p) { return 40.0 / 3.0 * exp2(-float(p.z)); }
`;
/** Which cells glow strongly enough to be drawn (u_glows) and may be in the picture: thirty-two of them, eight by four, as the bits of a number. The whole galaxy's (`near`: those no finer piece is in charge of), or (`pieces`) the finer pieces' own. */
export const GLOWING_FS = (what: '' | 'near' | 'pieces'): string => `${PHOTO_HEAD}${SEEN}${what ? CHARGE : ''}${what === 'pieces' ? PIECES : ''}
uniform sampler2D u_from; uniform float u_glows; out uvec4 o;
void main() {
  o = uvec4(0u); uint b = 0u;
  ${what === 'pieces' ? `ivec2 c; int wide, edge; cellsOf(wide, edge); int n = pieceOf(ivec2(gl_FragCoord.xy), wide, c); if (n >= u_piecesN) return;
  ivec4 P = u_pieces[n]; float side = sideOf(P), cell = side / float(wide); vec2 a = vec2(P.xy) * side - 20.0 + vec2(c) * cell;` : `ivec2 c = ivec2(gl_FragCoord.xy) * ivec2(8, 4); float cell = 40.0 / float(textureSize(u_from, 0).x); vec2 a = vec2(c) * cell - 20.0;`}
  vec2 m = a + vec2(4.0, 2.0) * cell; if (!seen(vec3(m, -0.6), vec3(m, 0.6), 4.5 * cell)) return;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 8; i++) {
    ${what ? `vec2 q; uint by = charge(a + (vec2(i, j) + 0.5) * cell, q); if (by != ${what === 'near' ? '0u' : 'uint(P.w) + 1u'}) continue;` : ''}
    if (${what === 'pieces' ? 'texelFetch(u_near, ivec3(c + ivec2(i, j) + edge, P.w), 0).y' : 'texelFetch(u_from, c + ivec2(i, j), 0).w'} > u_glows) b |= 1u << uint(8 * j + i);
  }
  o.x = b;
}`;
/** The glowing cells as points (`parts`: the programs' parts; `pieces`: the finer pieces' cells): where the point stands, its light, its width. */
export const GLOW_VS = (parts: string, pieces = false): string => `${PHOTO_HEAD}${parts}${CHANCE}${FIND}${SPACE}${RISE}${pieces ? PIECES.replace('uniform sampler2DArray u_near, u_stands; ', '') : ''}
uniform vec2 u_middle, u_half; uniform vec3 u_right, u_up, u_forward, u_target, u_dust; uniform float u_focal, u_distance, u_sun, u_top, u_soft;
uniform usampler2D u_cells; uniform sampler2D u_from; uniform vec3 u_rose, u_salmon; uniform int u_each; uniform float u_deepCell;
flat out vec3 v_c; flat out vec4 v_light;
${BEFORE_AND_PLACE}
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_c = vec3(0.0, 0.0, 1.0); v_light = vec4(0.0); }
void main() {
  uint n = mine(), each = uint(u_each * u_each); int sub = int(n % each); uvec3 f = find(n / each); uint b = texelFetch(u_cells, ivec2(f.xy), 0).x; int bit = 0; for (int k = int(f.z); bit < 32; bit++) { if (((b >> uint(bit)) & 1u) == 1u) { if (k == 0) break; k--; } }
  if (bit > 31) { gone(); return; }
  ${pieces ? `ivec2 c; int wide, edge; cellsOf(wide, edge); ivec4 P = u_pieces[pieceOf(ivec2(f.xy), wide, c)]; c += ivec2(bit & 7, bit >> 3); float side = sideOf(P), cell = side / float(wide); vec2 a = vec2(P.xy) * side - 20.0; uint s = hsh(P.x * wide + c.x, P.y * wide + c.y, sub, u_lot + 77u + 1000u * uint(P.z));
  vec3 k = vec3((vec2(c + edge) + 0.5) / float(wide + 2 * edge), float(P.w)); vec2 own = texelFetch(u_near, ivec3(c + edge, P.w), 0).xy; vec4 g = vec4(own.x, textureLod(u_stands, k, 0.0).xy, own.y);` : `ivec2 c = ivec2(f.xy) * ivec2(8, 4) + ivec2(bit & 7, bit >> 3); vec4 g = texelFetch(u_from, c, 0); float cell = 40.0 / float(textureSize(u_from, 0).x); vec2 a = vec2(-20.0); uint s = hsh(c.x, c.y, sub, u_lot + 77u);`}
  vec3 p = vec3(a + (vec2(c) + (vec2(sub / u_each, sub % u_each) + vec2(lot(s), lot(s))) / float(u_each)) * cell, 0.0); p.z = g.y * u_unit + rise(p.xy, u_unit, (sub + c.x + 2 * c.y) % 4) + (u_deepCell + 0.3 * cell) * round_(s);
  vec3 at; if (!inPicture(p, at)) { gone(); return; }
  // thin glow is rose, dense glow salmon
  float q = 0.7 * g.w / (2.5066 * 0.70711 * max(g.z * u_unit, 1e-3)); vec3 light = mix(u_rose, u_salmon, q / (q + 25.0)) * (g.w * cell * cell / float(each) * u_sun * at.z) * before(p);
  // as soft as a cell is wide (softer where one point stands for a whole cell), never harder than a pixel shows
  float w = sqrt((u_each > 1 ? 0.2025 : 0.64) * cell * cell * at.z + u_soft * u_soft), e = w < 0.8 ? 2.0 : ceil(2.7 * w); vec2 i = floor(at.xy), t = at.xy - i, sum = vec2(0.0); for (int l = -2; l < 4; l++) sum += exp(-0.5 * (t - float(l)) * (t - float(l)) / (w * w)); if (w >= 0.8) sum = vec2(2.5066283 * w);
  v_c = vec3(at.xy + 0.5, -0.5 / (w * w)); v_light = vec4(light, dot(light, vec3(1.0 / 3.0))) / (sum.x * sum.y); gl_PointSize = 2.0 * e; gl_Position = vec4((i + 1.0) / u_half - 1.0, 0.0, 1.0);
}`;
export const GLOW_FS = `${PHOTO_HEAD}
flat in vec3 v_c; flat in vec4 v_light; out vec4 o;
void main() { vec2 d = gl_FragCoord.xy - v_c.xy; o = v_light * exp(v_c.z * dot(d, d)); }`;
/** A picture as it is (laid over another as one more sample of the same view). */
export const SAME_FS = `${PHOTO_HEAD}uniform sampler2D u_from; out vec4 o;
void main() { o = texelFetch(u_from, ivec2(gl_FragCoord.xy), 0); }`;
