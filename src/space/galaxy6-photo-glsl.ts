// Look 6 of the galaxies (D3010; docs/research/galaxy-look/PLAN.md, section 3): the graphics card's programs that photograph
// a made galaxy (galaxy6-photo.ts hands them out). Lengths are in units of the plan (20 to each side of the middle).
import { BODIES } from './galaxy6-body.ts';
import { CLUMPS, HELD } from './galaxy6-glsl.ts';
import { LIFTED_AT, WITHIN } from './galaxy6-lifted.ts';
import { WISPS } from './galaxy6-wisps.ts';

export const PHOTO_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp usampler2D; precision highp sampler2DArray;
`;
export const WHOLE_VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

/** Close in: which finer piece is in charge of a place (its picture's number and one more; 0: none), and where in the piece the place lies (0 to 1). u_page: the table's corner, one over a page's side. */
const CHARGE = `
uniform usampler2D u_pages; uniform vec3 u_page;
uint charge(vec2 p, out vec2 at) {
  vec2 q = (p - u_page.xy) * u_page.z; ivec2 t = ivec2(floor(q)); at = vec2(0.0); if (min(t.x, t.y) < 0 || max(t.x, t.y) > 31) return 0u;
  uvec2 n = texelFetch(u_pages, t, 0).xy; at = (vec2(uvec2(n.y >> 4, n.y >> 10) & 63u) + fract(q)) / float(1u << (n.y & 15u)); return n.x;
}
`;
/**
 * The gas as a ray meets it: a sheet with a column, a middle and a depth of its own at every place; and from the side the
 * gas lifted above it. Drawn from the finer pieces it is two (D3016): the broad part, as deep as the layer (c2, z2, s2), and
 * what the threads have more or less than that (c, under nothing between them), only as deep as a thread is wide; so that
 * aslant a small cloud is a cloud and no upright stroke, and from above all is as it was. The broad part is made of wisps: each
 * column's dust is shared out over the heights by them (D3017). The glow (g, g2) lies in the same
 * two. A step is as long as the ray is far from the sheet, and what it gathers is worked out exactly, so that some thirty
 * steps do for two hundred and fifty.
 */
export const SPACE = `
const float EXT = 20.0;
uniform sampler2D u_gas; uniform float u_unit, u_least;
#ifdef CLOSE
uniform sampler2DArray u_near, u_stands, u_under, u_underStands; uniform sampler2D u_wide; uniform sampler3D u_wisps; uniform vec4 u_wispsAt; uniform bool u_below;
${CHARGE}
#ifdef SWAYS
// (D3025) Quite from the side each patch of glow and of dust stood as an upright stroke, its layer the same at every height over a place: with the height the pattern drifts aside, to and fro in two slow waves (u_sway: how far, in the layer's depths; how close the waves lie), so that a patch is a torn cloud
uniform vec2 u_sway;
vec2 sway(vec2 p, float x) { vec4 a = sin(u_sway.y * vec4(dot(p, vec2(2.3, 1.1)), dot(p, vec2(-1.3, 2.5)), dot(p, vec2(-7.1, 5.3)), dot(p, vec2(4.9, 7.7))) + x * vec4(1.1, -1.3, 2.7, -3.1)); return u_sway.x * (a.xy + a.zw); }
#endif
// where no finer piece is in charge the whole view's is (u_below), if there is one: six rows of six without the corners
uint below(vec2 p, out vec2 at) {
  vec2 q = (p + EXT) * 0.15; ivec2 t = clamp(ivec2(q), 0, 5); at = q - vec2(t); if (!u_below || (t.x % 5 == 0 && t.y % 5 == 0)) return 0u;
  return uint(6 * t.y + t.x - (t.y > 0 ? 1 : 0) - (t.y > 4 ? 1 : 0));
}
#endif
${WITHIN}#ifdef LIFTED${LIFTED_AT}#endif
struct Sheet { float c, z, s, c2, z2, s2;
#ifdef GLOWS
  float g, g2;
#endif
};
#ifdef GLOWS
#define AND(a, b) , a, b
#else
#define AND(a, b)
#endif
vec2 onMap(vec2 p) { return p / (2.0 * EXT) + 0.5; }
bool off(vec2 p) { return max(abs(p.x), abs(p.y)) > EXT - 0.02; }
// (h: how high the place is: far from the sheet the finer pieces are not asked, where nothing of them is)
Sheet made(vec2 p, float h) {
  if (off(p)) return Sheet(0.0, 0.0, 0.04, 0.0, 0.0, 0.04 AND(0.0, 0.0));
#ifdef CLOSE
  vec4 b = textureLod(u_wide, onMap(p), 0.0); b.yz *= u_unit; if (abs(h - b.y) > 2.5 * b.z + 0.03) return Sheet(0.0, b.y, b.z, b.x, b.y, b.z AND(0.0, b.w));
#ifdef SWAYS
  if (u_sway.x > 0.0) { p += b.z * sway(p, (h - b.y) / max(b.z, 1e-3)); b.xw = textureLod(u_wide, onMap(p), 0.0).xw; }
#endif
  b.xw *= ${WISPS.most.toFixed(1)} * textureLod(u_wisps, vec3(u_wispsAt.x * p.x - u_wispsAt.y * p.y + u_wispsAt.z, u_wispsAt.y * p.x + u_wispsAt.x * p.y + u_wispsAt.w, (h - b.y) / (${(2 * WISPS.top).toFixed(1)} * b.z) + 0.5), 0.0).x;
  vec2 q; uint n = charge(p, q); bool own = n > 0u; if (!own) n = below(p, q);
  if (n > 0u) {
    vec3 k = vec3((q * 1024.0 + 2.0) / 1028.0, float(n - 1u)); vec2 c = own ? textureLod(u_near, k, 0.0).xy : textureLod(u_under, k, 0.0).xy, z = (own ? textureLod(u_stands, k, 0.0).xy : textureLod(u_underStands, k, 0.0).xy) * u_unit;
    return Sheet(c.x, z.x, z.y, b.x, b.y, b.z AND(c.y, b.w));
  }
#endif
  vec4 a = textureLod(u_gas, onMap(p), 0.0); return Sheet(a.x, a.y * u_unit, a.z * u_unit, 0.0, a.y * u_unit, a.z * u_unit AND(a.w, 0.0));
}
#ifdef OWN
float g_steep = 0.0;          // (how steeply the bent edges rise at most where the sheet was last asked: a ray along the disc meets it none the less)
Sheet ridden(vec2 p, float h) {
  if (u_bend.x == 0.0 && u_flare.x == 0.0) return made(p, h);
  float f = flareAt(p), b = bent(p), l = level(p), d = max(length(p) - u_bend.y, 0.0) / u_bend.y; g_steep = 2.5 * abs(u_bend.x) * d / u_bend.y; Sheet a = made(p, l + (h - b - l) / f);
  a.z = l + (a.z - l) * f + b; a.z2 = l + (a.z2 - l) * f + b; a.s *= f; a.s2 *= f; return a;
}
#else
#define ridden made
#endif
#ifdef LIFTED
Sheet sheet(vec2 p, float h) { float up = rise(p); Sheet a = ridden(p, h - up); a.z += up; a.z2 += up; return a; }
#else
#define sheet ridden
#endif
float stride(Sheet a, float e, float e2, float dz) {
#ifdef OWN
  dz = abs(dz) + g_steep;
#endif
  float n = 0.5 * abs(e) + 0.25 * max(a.s, u_least);
#ifdef CLOSE
  n = min(n, 0.5 * abs(e2) + 0.25 * max(a.s2, u_least));
#endif
  return min(min(n / (abs(dz) + 0.05), 2.0), 0.1 + 6.0 * max(abs(e) - 0.25, 0.0));
}
vec4 area(vec4 x) { vec4 q = x * x; return sign(x) * sqrt(1.0 - exp(-q * (1.2732395 + 0.147 * q) / (1.0 + 0.147 * q))); }
float area(float x) { float q = x * x; return sign(x) * sqrt(1.0 - exp(-q * (1.2732395 + 0.147 * q) / (1.0 + 0.147 * q))); }
// the mean of a bell (area one, this deep) between two heights
vec4 bell(vec4 a, vec4 b, vec4 s) { vec4 d = b - a, u = 0.5 * (a + b) / s; return mix(0.5 * (area(b / (1.4142136 * s)) - area(a / (1.4142136 * s))) / mix(d, vec4(1.0), equal(d, vec4(0.0))), exp(-0.5 * u * u) / (2.5066283 * s), lessThan(abs(d), 0.02 * s)); }
float bell(float a, float b, float s) { float d = b - a; if (abs(d) < 0.02 * s) { float u = 0.5 * (a + b) / s; return exp(-0.5 * u * u) / (2.5066283 * s); } return 0.5 * (area(b / (1.4142136 * s)) - area(a / (1.4142136 * s))) / d; }
#ifdef CLOSE
// What the gas's two parts come to in a step (u, u2: their bells). Between threads the thin part is less than nothing, so that from above a gap is a gap. But that nothing lies as thin as a thread: a ray aslant through
// a gap lost there the dust before and behind it as well. Nearly along the disc the galaxy's middle shone through as a bright slit, and in thick dust each gap was a hard white fleck (D3039). So a gap is as deep as the
// broad part, and nowhere is less than nothing (al.x: how much it is so told: all for a flat ray, and for any other the more, the more dust lies on its way: through thick dust hardly a gap goes from end to end);
// and quite from the side (al.y: 1) the threads, which all lie at one height and would stand in one row of dashes, are spread over the broad part's depth.
vec3 along(float dz) { float a = abs(dz); return vec3(1.0 - smoothstep(0.25, 0.6, a), 1.0 - smoothstep(0.035, 0.09, a), 0.5 / max(a, 0.02)); }
vec2 along(vec3 way, float c2) { return vec2(1.0 - (1.0 - way.x) * exp(-way.z * max(c2, 0.0)), way.y); }
float both(float c, float c2, float u, float u2, vec2 al) { return mix(c * u + c2 * u2, max(c, 0.0) * mix(u, u2, al.y) + max(c2 + min(c, 0.0), 0.0) * u2, al.x); }
#endif
`;

/**
 * (D3021, OWN: only a studio galaxy that has any of it, galaxy6-own.ts) Its bodies of old stars: the middle, or the whole of a
 * round galaxy (u_ball), and the glow round it (u_halo). Over the map (up to a little within its edge) a body's brighter stars are drawn one by one, as
 * the disc's are: `inBody` is what these are taken from, the body's column over a place.
 */
const OWN = `
#ifdef OWN
${BODIES}uniform sampler2D u_ball, u_halo; uniform vec4 u_ballAxes, u_haloAxes; uniform vec2 u_ballWay, u_haloWay; uniform float u_ballLight, u_haloLight;
Oval ballOn(vec3 o, vec3 d, float blur) { return ovalOf(bodyOf(u_ballAxes, u_ballWay, u_ballAxes.w), u_ball, u_ballLight, o, d, blur); }
float overMap(vec2 p) { float x = clamp((19.0 - length(p)) / 3.0, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
// (D3021, D3022) a middle that is boxy from the side: its stars stand in two layers, one over and one under the plane. Puffed up by a bar they are together at its middle, where the light is as deep as it is bright, and part farther out, most at three fifths of the bar: from the side one bright body with corners, a little pinched over its middle. Without a bar they lie close, for a flat top. How far apart, and how deep each is for the one there was
uniform vec4 u_boxy;          // (how much, half the bar's length, the way it lies)
vec2 puffed(vec2 p, float h) {
  if (u_boxy.x <= 0.0) return vec2(0.0, h); if (u_boxy.y <= 0.0) return vec2(0.75 * h * u_boxy.x * (1.0 - 0.35 * u_boxy.x), h * (1.0 - 0.35 * u_boxy.x));
  float a = dot(p, u_boxy.zw) / u_boxy.y, b = dot(p, vec2(-u_boxy.w, u_boxy.z)) / (0.6 * u_boxy.y), s = a * a / 0.36 * exp(1.0 - a * a / 0.36), side = exp(-b * b);
  return vec2(0.25 * u_boxy.y * u_boxy.x * s * side, length(vec2(h * (1.0 - 0.15 * u_boxy.x * s), 0.115 * u_boxy.y * u_boxy.x * sqrt(side) * exp(-0.5 * a * a))));
}
float inBody(vec2 p) { return u_ballLight > 0.0 ? overMap(p) * ballOn(vec3(p, 0.0), vec3(0.0, 0.0, 1.0), 0.0).all : 0.0; }
#endif
`;
/** How many steps the haze's shares are given in, from a dark place's to the brightest one's. */
export const SHARES = 16;
/**
 * How many bins (half magnitudes) sooner the old and the middle-aged stars of a place end that is so bright (the light's
 * cell): fainter ones would not show before it, and the haze keeps their light. u_sooner: bins for twice the light, one
 * over the light from which on, how many at most.
 */
export const SOONER = `
uniform vec3 u_sooner;
float sooner(vec4 l) { return min(u_sooner.x * log2(max((l.x + l.y + l.w) * u_sooner.y, 1.0)), u_sooner.z); }
`;
/**
 * (D3037) The middle's stars stand in two layers, a thin bar and the round body about it; its map tells only how deep they lie in the mean. How deep each of the two lies at a place, and how much of them is in the deep one
 * (u_layers: both; the thin one is thinner at the very middle, where the heart's own small round body outshines the bar: from the third on, not at all where there is none).
 */
const LAYERS = `
uniform vec3 u_layers;
vec3 layersOf(vec2 p, float h) { return vec3(min(max(0.6 * length(p), u_layers.z), min(h, u_layers.x)), max(h, u_layers.y), clamp((h - u_layers.x) / max(u_layers.y - u_layers.x, 1e-3), 0.0, 1.0)); }
// (of one star, by its lot: in which of them it stands; the rest of the lot tells where)
void layered(vec2 p, inout float h, inout float u) { vec3 two = layersOf(p, h); if (u < two.z) { h = two.y; u /= two.z; } else { h = two.x; u = (u - two.z) / (1.0 - two.z); } }
`;
/** The rays: for every pixel the smooth light on its way to the eye (and how much of it is young light: the camera sets itself by that), and what the dust leaves of what lies behind. */
export const RAYS_FS = `${PHOTO_HEAD}
layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;
uniform vec2 u_middle, u_part, u_picture; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_scale, u_high, u_shift;          // (u_middle: where the lens points; u_part: the corner of this part in the whole picture, u_high pixels high)
uniform sampler2D u_light, u_haze;
uniform vec3 u_dust, u_in, u_out, u_body, u_heart, u_aged, u_young, u_thin; uniform vec4 u_old, u_deep;
uniform vec3 u_left[${SHARES}], u_less[${SHARES}];          // what is left of the old light and of the middle-aged stars', their drawn stars taken off, by how much sooner these end
uniform vec3 u_rose, u_salmon;
#define GLOWS
${SPACE}${SOONER}${LAYERS}${OWN}#ifdef OWN
uniform vec3 u_ballIn, u_ballOut, u_haloLit, u_thickLit; uniform float u_thick, u_slab;
// what is left of the body's light over a place, its drawn stars taken off
vec3 leftOver(vec2 p) {
  float on = overMap(p); if (on <= 0.0) return vec3(1.0); float few = 0.0;
  if (u_sooner.z > 0.0) { vec4 l = textureLod(u_light, onMap(p), 0.0); l.y += inBody(p); few = sooner(l) * ${(SHARES - 1).toFixed(1)} / u_sooner.z; }
  int i = min(int(few), ${SHARES - 2}); return mix(vec3(1.0), mix(u_left[i], u_left[i + 1], few - float(i)), on);
}
#endif
#ifdef TINTED
// (D3023) a colour the user has laid over the light, not over the single stars: its brightness kept, as much as is painted; with the disc: fading out over and under it, or the glow round the galaxy would be tinted too (z: how near the plane the ray comes in this step)
uniform sampler2D u_tint;
vec3 tinted(vec2 p, float z, float h) {
  if (off(p)) return vec3(1.0); vec4 t = textureLod(u_tint, onMap(p), 0.0); if (t.a < 0.003) return vec3(1.0);
  vec3 c = t.rgb / t.a; return mix(vec3(1.0), min(c / max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.05), vec3(4.0)), t.a * (1.0 - smoothstep(3.0 * h, 9.0 * h, z)));
}
#endif
// the mean of the stars' law of height between two heights
vec3 layer(vec3 a, vec3 b, vec3 h) { vec3 d = b - a, c = 1.0 / cosh(clamp(0.5 * (a + b) / h, -20.0, 20.0)); return mix(0.5 * (tanh(clamp(b / h, -9.0, 9.0)) - tanh(clamp(a / h, -9.0, 9.0))) / mix(d, vec3(1.0), equal(d, vec3(0.0))), 0.5 * c * c / h, lessThan(abs(d), 0.02 * h)); }
// the heart's light from p to q (its mean): towards the middle stars stand ever closer, by one over the square of the way, up to one small cluster: four bells, each a third as wide as the one before it and as much less light; none narrower than a pixel
float cusp(vec3 p, vec3 q) {
  p.z /= 0.75; q.z /= 0.75; vec3 v = q - p; float l = max(length(v), 1e-6), n = -dot(p, v) / l, far = dot(p, p) - n * n; if (far > 16.0 * u_old.w * u_old.w) return 0.0;
  vec4 s = u_old.w * vec4(1.0, 0.3333, 0.1111, 0.037), w = s * s + 0.2 * u_least * u_least; return dot(vec4(0.675, 0.225, 0.075, 0.025) * exp(-0.5 * far / w) / (4.712389 * w), bell(vec4(-n), vec4(l - n), sqrt(w)));
}
void main() {
  o_light = vec4(0.0); o_through = vec4(1.0);
  vec2 px = gl_FragCoord.xy - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = u_forward * u_focal + v, o = u_target + v * u_scale; float far = length(d); d /= far;
#ifdef OWN
  // the bodies: what of each lies before the slab in which there is dust, step by step within it, and behind it
  Oval ball = ballOn(o, d, u_least), halo = ovalOf(bodyOf(u_haloAxes, u_haloWay, u_haloAxes.w), u_halo, u_haloLight, o, d, u_least); float x0 = ball.e / (1.0 + ball.e), b0 = partTo(ball, u_ball, -far * u_scale), h0 = partTo(halo, u_halo, -far * u_scale);
  vec3 ofBall = ball.all * mix(u_ballIn, u_ballOut, smoothstep(0.0, 0.9, x0)), ofHalo = halo.all * u_haloLit;
  o_light.rgb = (0.5 - b0) * ofBall * leftOver((o + max(ball.t, -far * u_scale) * d).xy) + (0.5 - h0) * ofHalo;
#endif
  float b = dot(o, d), c = b * b - dot(o, o) + 484.0; if (c <= 0.0) return;
  float t = max(-b - sqrt(c), -far * u_scale), t1 = -b + sqrt(c);
#ifdef OWN
  float slab = u_slab;
#else
  const float slab = 4.0;
#endif
  if (abs(d.z) > 1e-6) { vec2 q = (vec2(slab, -slab) - o.z) / d.z; t = max(t, min(q.x, q.y)); t1 = min(t1, max(q.x, q.y)); }          // only the slab in which there is light
  if (t >= t1) return;
  ivec2 at = ivec2(gl_FragCoord.xy + u_part); uint h = (uint(at.x) * 374761393u + uint(int(u_high) - 1 - at.y) * 668265263u) & 0x7fffffffu; h = ((h ^ (h >> 13)) * 1274126177u) & 0x7fffffffu;
  float lot = fract(float(h & 0xffffu) / 65536.0 + u_shift);
#ifdef OWN
  float b1 = partTo(ball, u_ball, t), h1 = partTo(halo, u_halo, t); vec3 L = (b1 - b0) * ofBall * leftOver((o + min(ball.t, t) * d).xy) + (h1 - h0) * ofHalo; b0 = b1; h0 = h1;
#else
  vec3 L = vec3(0.0);
#endif
  vec3 T = vec3(1.0), Y = vec3(0.0), P = vec3(0.0), p = o + t * d; float tau = 0.0, w = plane(p.xy); Sheet a = sheet(p.xy, p.z); float e = p.z - a.z, e2 = p.z - a.z2;
#ifdef LIFTED
  const int MOST = 420; vec2 over = within(o, d);
#else
  const int MOST = 240;
#endif
#ifdef CLOSE
  vec3 way = along(d.z);
#endif
  for (int n = 0; n < MOST; n++) {
    vec3 k = vec3(p.xy, p.z / 0.75); float ds = min(stride(a, e, e2, d.z), 0.25 * length(k) + 0.03);
#if defined(OWN) && defined(LIFTED)
    if (u_shown.y < 0.5 && t < over.y && t + ds > over.x) ds = min(ds, 0.5);          // (the veil is met in even steps: in long ones each ray meets other clouds of it than its neighbour, and it is all grain)
#endif
    if (n == 0) ds *= 0.3 + 0.7 * lot;
    vec3 q = p + ds * d, m = 0.5 * (p + q); Sheet g = sheet(q.xy, q.z); float wq = plane(q.xy), f = q.z - g.z, f2 = q.z - g.z2, A = p.z - w, B = q.z - wq, r = length(m.xy);
    // the light of this step: the old disc, the bar and the bulge, the heart
    vec4 l = off(m.xy) ? vec4(0.0) : textureLod(u_light, onMap(m.xy), 0.0), hz = off(m.xy) ? vec4(0.0) : textureLod(u_haze, onMap(m.xy), 0.0);
#ifdef OWN
    float body = u_sooner.z > 0.0 && !off(m.xy) ? inBody(m.xy) : 0.0; l.y += body;
#endif
    float few = sooner(l) * ${(SHARES - 1).toFixed(1)} / max(u_sooner.z, 1e-3); int i = min(int(few), ${SHARES - 2}); few -= float(i);
#ifdef OWN
    l.y -= body;
#endif
#ifdef OWN
    float fl = flareAt(m.xy), hm = max(l.z * u_unit, 0.02); vec3 two = layersOf(m.xy, hm); vec2 pf = puffed(m.xy, hm); vec3 y = layer(vec3(A, A, p.z), vec3(B, B, q.z), vec3(fl * u_old.x, fl * 0.9, two.x)), y2 = layer(vec3(p.z - pf.x, p.z + pf.x, p.z), vec3(q.z - pf.x, q.z + pf.x, q.z), vec3(pf.y, pf.y, two.y));
    y.z = mix(mix(y.z, y2.z, two.z), 0.5 * (y2.x + y2.y), u_boxy.x);
    vec3 j = (l.x * ((1.0 - u_thick) * y.x + u_thick * y.y * u_thickLit) * mix(u_in, u_out, clamp((r - u_old.y) / u_old.z, 0.0, 1.0)) + l.y * y.z * u_body) * mix(u_left[i], u_left[i + 1], few) + u_heart * cusp(p, q);
#else
    vec3 two = layersOf(m.xy, max(l.z * u_unit, 0.02)), y = layer(vec3(A, A, p.z), vec3(B, B, q.z), vec3(u_old.x, 0.9, two.x)); if (two.z > 0.0) y.z = mix(y.z, layer(vec3(p.z), vec3(q.z), vec3(two.y)).x, two.z);
    vec3 j = (l.x * (0.78 * y.x + 0.22 * y.y) * mix(u_in, u_out, clamp((r - u_old.y) / u_old.z, 0.0, 1.0)) + l.y * y.z * u_body) * mix(u_left[i], u_left[i + 1], few) + u_heart * cusp(p, q);
    const float fl = 1.0;
#endif
    // the bells: the dust, the stars of middle age, the young too faint to part, thin hydrogen
    float s = 0.5 * (a.s + g.s); vec4 u = bell(vec4(e, A, A, A), vec4(f, B, B, B), vec4(s, fl * u_deep.xyz)); float rho = 0.5 * (a.c + g.c) * u.x, G = 0.5 * (a.g + g.g), pink = G * u.x;
#ifdef CLOSE
    // (a knot of glowing gas is as deep as it is wide, wider than a thread of dust)
    float u2 = bell(e2, f2, 0.5 * (a.s2 + g.s2)), G2 = 0.5 * (a.g2 + g.g2), c2 = 0.5 * (a.c2 + g.c2); vec2 al = along(way, c2); rho = both(0.5 * (a.c + g.c), c2, u.x, u2, al); if (G != 0.0 || G2 != 0.0) { pink = both(G, G2, bell(e, f, max(s, fl * u_deep.w)), u2, al); G += G2; }
#endif
#ifdef LIFTED
    rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));
#endif
    tau += rho * ds; vec3 k0 = exp(-max(tau, 0.0) * u_dust), W = 0.5 * ds * (T + k0);
#ifdef TINTED
    vec3 PAINT = tinted(m.xy, A * B <= 0.0 ? 0.0 : min(abs(A), abs(B)), fl * u_old.x); W *= PAINT;
#else
#define PAINT 1.0
#endif
    L += W * j;
#ifdef OWN
    b1 = partTo(ball, u_ball, t + ds); h1 = partTo(halo, u_halo, t + ds); L += 0.5 * (T + k0) * PAINT * ((b1 - b0) * ofBall * mix(vec3(1.0), mix(u_left[i], u_left[i + 1], few), overMap(m.xy)) + (h1 - h0) * ofHalo); b0 = b1; h0 = h1;
#endif
    float dense = 0.395 * max(G, 0.0) / max(0.5 * (a.s2 + g.s2), 1e-3); P += W * pink * mix(u_rose, u_salmon, dense / (dense + 25.0)); Y += W * (l.w * u.y * u_aged * mix(u_less[i], u_less[i + 1], few) + hz.x * u.z * u_young + hz.y * u.w * u_thin);
    T = k0; t += ds; p = q; w = wq; a = g; e = f; e2 = f2;
    if (t >= t1 || max(T.r, T.g) < 1e-4) break;
  }
#ifdef OWN
  L += T * ((0.5 - b0) * ofBall * leftOver((o + max(ball.t, t) * d).xy) + (0.5 - h0) * ofHalo);
#endif
  Y += max(P, 0.0); o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); o_through = vec4(T, 1.0);
}`;

/** The numbers of chance: keys (galaxy6-lots.ts has the same), a star's own row of lots from one, and how many come where so many are expected. */
export const CHANCE = `
uint hsh(int i, int j, int k, uint s) { uint h = uint(i) * 374761393u; h += uint(j) * 668265263u; h += uint(k) * 83492791u; h += s * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 16)) * 1103515245u; return h ^ (h >> 15); }
float part(uint h) { return (float(h) + 0.5) / 4294967296.0; }
float lot(inout uint s) { s = s * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return part((w >> 22u) ^ w); }
float round_(inout uint s) { float a = lot(s); return sqrt(-2.0 * log(max(a, 1e-9))) * cos(6.2831853 * lot(s)); }          // (a bell's number)
// (a lot rounds to a whole 1 once in some thirty million: past the usual number, where nothing is left to add, it stops; or that place got ninety stars, an upright stroke from the side)
int many(float m, uint key) {
  uint s = key; float u = lot(s); if (m > 24.0) return max(int(m + sqrt(m) * round_(s) + 0.5), 0);
  float p = exp(-m), q = p; int n = 0; for (; n < 90 && u > q && (float(n) < m || p > 1e-7); ) { n++; p *= m / float(n); q += p; } return n;
}
// (the noise the making's flows are made of: galaxy6-lots.ts has the same)
float noise(vec3 p, uint s) {
  vec3 f0 = floor(p), f = p - f0; ivec3 c = ivec3(f0); vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float o = 0.0;
  for (int a = 0; a < 8; a++) { ivec3 e = ivec3(a >> 2, (a >> 1) & 1, a & 1); vec3 fe = vec3(e), w = mix(1.0 - u, u, fe); uint h = hsh(c.x + e.x, c.y + e.y, c.z + e.z, s); o += w.x * w.y * w.z * dot(vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) - 511.5, f - fe); }
  return o / (511.5 * 0.191);
}
`;
/** The view as the passes that count ask it: may what stands between these two ends of a column, so far spread, be in the picture? */
export const SEEN = `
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
  uvec4 v = texelFetch(u_from, u_off + c, 0); if (u_how == 0) return v.w; return v.x + v.y + v.z + v.w;
}
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 2; o.x = of(c); o.y = o.x + of(c + ivec2(1, 0)); o.z = o.y + of(c + ivec2(0, 1)); o.w = o.z + of(c + ivec2(1, 1)); }`;
export const MOST_SUMS = 14;
export const FIND = `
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
export const BEFORE_AND_PLACE = `
// where it stands (pixels, the first one's middle at nought) and one over the square of a unit there
bool inPicture(vec3 p, out vec3 at) { p -= u_target; float d = u_distance + dot(p, u_forward), s = u_focal / max(d, 1e-3); at = vec3(u_middle + s * vec2(dot(p, u_right), dot(p, u_up)) - 0.5, s * s); return d > 1.0 && at.x > -1.5 && at.y > -1.5 && at.x < 2.0 * u_half.x + 0.5 && at.y < 2.0 * u_half.y + 0.5; }
vec3 before(vec3 p) {
  vec3 d = normalize(u_target - u_forward * u_distance - p); float tau = 0.0; Sheet a = sheet(p.xy, p.z); float e = p.z - a.z, e2 = p.z - a.z2;
#ifdef LIFTED
  float A = p.z - plane(p.xy), far = dot(p - u_target, u_forward), t = -far / dot(d, u_forward); vec2 over = within(p + t * d, -d), k = (u_middle + u_focal / (u_distance + far) * vec2(dot(p - u_target, u_right), dot(p - u_target, u_up))) / (2.0 * u_half);
#endif
#ifdef CLOSE
  vec3 way = along(d.z);
#endif
  for (int n = 0; n < 200; n++) {
    if (dot(p.xy, p.xy) > 384.0 || (abs(p.z) > u_top && p.z * d.z > 0.0) || tau > 14.0) break;
    float ds = stride(a, e, e2, d.z); vec3 q = p + ds * d; Sheet g = sheet(q.xy, q.z); float f = q.z - g.z, f2 = q.z - g.z2, u = bell(e, f, 0.5 * (a.s + g.s)), rho = 0.5 * (a.c + g.c) * u;
#ifdef CLOSE
    float c2 = 0.5 * (a.c2 + g.c2); rho = both(0.5 * (a.c + g.c), c2, u, bell(e2, f2, 0.5 * (a.s2 + g.s2)), along(way, c2));
#endif
#ifdef LIFTED
    float B = q.z - plane(q.xy); rho += lifted(k, t - 0.5 * ds, over, 0.5 * (p + q), 0.5 * (A + B)); A = B; t -= ds;
#endif
    tau += rho * ds; p = q; a = g; e = f; e2 = f2;
  }
  return exp(-max(tau, 0.0) * u_dust);
}
`;
/**
 * A point of light in the picture: its place, how strongly it shines there, what the dust before it leaves of each colour.
 * It is laid over four by four pixels as a finer picture made smaller would show it, a little soft by the lens.
 */
export const LAY = `
uniform vec2 u_middle, u_half; uniform vec3 u_right, u_up, u_forward, u_target, u_dust; uniform float u_focal, u_distance, u_sun, u_top, u_round;
flat out vec2 v_at; flat out vec4 v_light, v_x, v_y;
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_at = vec2(0.0); v_light = v_x = v_y = vec4(0.0); }
${BEFORE_AND_PLACE}float cub(float t) { t = abs(t); return t < 1.0 ? 1.0 + t * t * (1.5 * t - 2.5) : t < 2.0 ? 2.0 + t * (-4.0 + t * (2.5 - 0.5 * t)) : 0.0; }
// how a star's light falls on four pixels in a row: crisp, a little under nothing beside its middle; one that outshines its place (alone) without that, or the pixels beside it would be black; close in (u_round) the soft round image of a lens
vec4 spot(float f, float alone) {
  vec4 o, t = f + vec4(1.0, 0.0, -1.0, -2.0), g = exp(-0.78125 * t * t); for (int q = 0; q < 4; q++) o[q] = 0.855 * cub(t[q]) + 0.0725 * (cub(t[q] - 1.0) + cub(t[q] + 1.0));
  o = mix(o, max(o, 0.0), alone); return mix(o / dot(o, vec4(1.0)), g / dot(g, vec4(1.0)), u_round);
}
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
 * its light; u_deepest: how many bins deep, less by g_sooner where it is bright. Among those of middle age stand the young
 * that strayed from their groups (D3017), g_strays times as many as their law says; u_strays: from where on, over what
 * distance they begin, how many.
 */
const FIELD = `${SOONER}${OWN}
float g_sooner, g_strays;
uniform sampler2D u_light; uniform uint u_lot; uniform vec4 u_have, u_deepest; uniform vec3 u_strays;
#ifdef OWN
float bodyOver(ivec2 c) { return inBody((vec2(c) + 0.5) / vec2(textureSize(u_light, 0)) * 40.0 - 20.0); }
vec4 lightOver(ivec2 c) { vec4 l = texelFetch(u_light, c, 0); l.y += bodyOver(c); return l; }
#else
vec4 lightOver(ivec2 c) { return texelFetch(u_light, c, 0); }
#endif
vec4 suns(ivec2 c) { return lightOver(c).xxyw * u_have; }
float standing(uint key, int k) { return part(hsh(int(key), k, 1, 4001u)); }
// how many strayed ones a place has: where groups fell apart they stand in loose crowds
float crowd(ivec2 c) {
  vec2 p = (vec2(c) + 0.5) / vec2(textureSize(u_light, 0)) * 40.0 - 20.0; float x = clamp((length(p) - u_strays.x) / u_strays.y, 0.0, 1.0); if (x * u_strays.z <= 0.0) return 0.0;
  return u_strays.z * x * x * (3.0 - 2.0 * x) * exp(0.65 * noise(vec3(p / 0.75, 0.5), u_lot + 4010u) + 0.55 * noise(vec3(p / 0.3, 0.5), u_lot + 4011u) - 0.3625);
}
int bright(ivec2 c, int kind, int b, float light, out int all, out uint key) {
  key = hsh(c.x, c.y, b + 32 * kind, u_lot + 4000u); all = many(light * (kind == 3 ? law(1, b).x + g_strays * law(6, b).x : law(0, b).x), key); float x = (u_deepest[kind] - g_sooner - float(b)) * float(all); int k = int(x);
  return x >= float(all) ? all : k + (standing(key, k) < x - float(k) ? 1 : 0);
}
`;
export const COUNT_FIELD_FS = `${PHOTO_HEAD}${CHANCE}${LAWS}${FIELD}${SEEN}
uniform float u_unit; out uvec4 o;
${LAYERS}#ifdef OWN
uniform vec2 u_seenTo;          // (how much deeper its layers are at most, how far the bent edges reach)
#endif
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 n = vec2(textureSize(u_light, 0)); vec3 p = vec3(gl_FragCoord.xy / n * 40.0 - 20.0, 0.0); vec4 s = suns(c); uvec4 has = uvec4(0u); g_sooner = sooner(lightOver(c));
  vec4 high = vec4(1.2, 2.4, 3.0 * texelFetch(u_light, c, 0).z * u_unit, 0.7);
  vec3 two = layersOf(p.xy, max(high.z / 3.0, 0.02)); float deep = 3.0 * (two.z > 0.0 ? two.y : two.x);
#ifndef OWN
  high.z = deep;
#else
  high.xyw = high.xyw * u_seenTo.x + u_seenTo.y; { vec2 pf = puffed(p.xy, high.z / 3.0); high.z = max(pf.x + 3.0 * pf.y, deep); }
  if (u_ballLight > 0.0) high.z = max(high.z, min(4.0 * sqrt(dot(p, p) + 0.1 / (u_ballAxes.x * u_ballAxes.y)) * u_ballAxes.x / u_ballAxes.z, 16.0));
#endif
  for (int kind = 0; kind < 4; kind++) {
    if (s[kind] <= 0.0 || u_deepest[kind] <= 0.0 || !seen(p - vec3(0.0, 0.0, high[kind]), p + vec3(0.0, 0.0, high[kind]), 40.0 / n.x)) continue;
    if (kind == 3) g_strays = crowd(c);
    int sum = 0, all; uint key; for (int b = 0; b < 28 && float(b) < u_deepest[kind] - g_sooner; b++) sum += bright(c, kind, b, s[kind], all, key); has[kind] = uint(min(sum, 65535));
  }
  o = has;
}`;
export const FIELD_VS = (parts: string): string => `${PHOTO_HEAD}${parts}${CHANCE}${LAWS}${FIELD}${FIND}${SPACE}${LAY}${LAYERS}
uniform usampler2D u_cells; uniform vec3 u_in, u_out, u_body, u_aged; uniform vec4 u_old, u_deep;
// (PALE, D3024: a small galaxy's young stars have few metals, and are paler both ways: by this)
#ifdef PALE
uniform float u_pale;
#endif
void main() {
  uvec3 f = find(mine()); ivec2 c = ivec2(f.xy); int n = int(f.z), kind = 0, b = 0, all = 0, k; uint key = 0u; uvec4 has = texelFetch(u_cells, c, 0); g_sooner = sooner(lightOver(c));
  for (; kind < 3 && n >= int(has[kind]); kind++) n -= int(has[kind]);
  if (kind == 3) g_strays = crowd(c);
  float light = suns(c)[kind]; bool found = false; for (; b < 28 && float(b) < u_deepest[kind] - g_sooner; b++) { k = bright(c, kind, b, light, all, key); if (n < k) { found = true; break; } n -= k; }
  if (!found) { gone(); return; }
  uint s = hsh(int(key), n, 2, 4002u); float t = (float(n) + standing(key, n)) / float(all), wide = 40.0 / float(textureSize(u_light, 0).x);
  // its place: spread to the next cell's middle, so that no cell shows; its height by the law of its kind
  vec3 p = vec3((vec2(c) + vec2(lot(s) + lot(s), lot(s) + lot(s)) - 0.5) * wide - 20.0, 0.0); float u = lot(s), h = kind == 0 ? u_old.x : kind == 1 ? 0.9 : max(texelFetch(u_light, c, 0).z * u_unit, 0.02);
#ifdef OWN
  float fl = flareAt(p.xy), boxed = u_boxy.x; vec2 pf = vec2(0.0); if (kind != 2) h *= fl; else if (u < boxed) { pf = puffed(p.xy, h); h = pf.y; u /= boxed; } else u = (u - boxed) / (1.0 - boxed);
  if (kind == 2 && pf.y == 0.0) layered(p.xy, h, u);
#else
  if (kind == 2) layered(p.xy, h, u);
  const float fl = 1.0;
#endif
  if (kind == 3) p.z = fl * u_deep.x * round_(s); else { u = clamp(u, 1e-6, 0.999999); p.z = 0.5 * h * log(u / (1.0 - u)); }
  if (kind != 2) p.z += plane(p.xy);
#ifdef OWN
  if (pf.x > 0.0) p.z += lot(s) < 0.5 ? pf.x : -pf.x;
  // (one of the body's own stars stands where its law says)
  if (kind == 2 && u_ballLight > 0.0) { float of = bodyOver(c); if (lot(s) * (of + texelFetch(u_light, c, 0).y) < of) p.z = standsAt(ballOn(vec3(p.xy, 0.0), vec3(0.0, 0.0, 1.0), 0.0), u_ball, lot(s)); }
#endif
  vec3 at; if (!inPicture(p, at)) { gone(); return; }
  int row = kind == 3 ? 1 : 0; float M = (kind == 3 ? -9.0 : -4.05) + 0.5 * (float(b) + t), g = round_(s) * (kind == 3 ? 0.25 : 0.22); vec2 col = mix(law(row, b).yz, law(row, b + 1).yz, t), own = kind == 3 ? vec2(0.55, 0.35) : vec2(1.05, 0.86);
  if (kind == 3) { vec4 w = law(6, b); float a = g_strays * w.x; if (lot(s) * (law(1, b).x + a) < a) { bool red = lot(s) < w.y; col = red ? vec2(2.0, 1.7) : w.zw; g *= red ? 1.2 : 0.4;
#ifdef PALE
    col = own + u_pale * (col - own); g *= u_pale;
#endif
  } }
  vec3 as = vec3(0.4 * (col.x + g - own.x), -0.14 * g, -0.4 * (col.y + 1.1 * g - own.y)) - 0.4 * (M + col.x - 4.83);
  lay(p, at, exp(2.3025851 * as) * (kind == 2 ? u_body : kind == 3 ? u_aged : mix(u_in, u_out, clamp((length(p.xy) - u_old.y) / u_old.z, 0.0, 1.0))), 0.0);
}`;

/**
 * The young stars, cluster by cluster. A cluster's stars come in bins of mass (the usual law of masses), as many in each
 * as its key says, one behind the other by mass: so the ones still to be seen, neither gone nor too faint, are a stretch
 * of that row, and only these are counted. One cluster in eight holds together: what of its light is not drawn star by
 * star shines, by a half and less with age, as one point at its place.
 */
const YOUNG = `${HELD}
#ifdef OWN
uniform float u_fewer; uniform vec2 u_seenTo;
#define HIGH (0.4 * u_seenTo.x + u_seenTo.y)
#else
#define HIGH 0.4
#endif
uniform highp sampler2D u_list; uniform highp usampler2D u_keys; uniform ivec2 u_row; uniform vec3 u_young; uniform float u_size, u_loose;
struct Group { vec4 c; uint key; float age, suns, off, stray; vec2 seen; };
bool group(ivec2 at, out Group g) {
  if (at.x >= u_row.x || at.y * u_row.x + at.x >= u_row.y) return false;
  g.c = texelFetch(u_list, at, 0); uvec2 m = texelFetch(u_keys, at, 0).xy; g.stray = uintBitsToFloat(m.x); g.age = ageIn(g.stray); g.stray = strayIn(g.stray); g.key = m.y;
#ifdef OWN
  if (part(hsh(int(g.key), 5, 9, 5005u)) > u_fewer) return false;          // (a faint galaxy has fewer of them)
#endif
  float kept = uintBitsToFloat(m.x), past = pastMap(kept, g.c.xy); g.suns = shinesAt(kept, g.c.xy, u_young.xy) * u_young.z * g.c.w * 64.0; if (g.suns <= 0.0) return false;
  vec4 l = lawAt(4, log(g.age), LN_AGE); g.seen = l.xy; g.off = l.z * g.suns; float whole = g.off; g.off = holds(g.key) ? g.off * one(g.age) : 0.0; if (g.off <= ONE_LEAST) g.off = 0.0; if (past > 0.0) g.off = mix(g.off, whole, past); return true;
}
float wideOf(Group g) { return min(min(0.026 + 0.0015 * g.age, 0.30) / u_loose, g.stray); }          // how far a loose group's stars stand from its middle: some 80 pc across when born; they drift apart until nothing of the group is left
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
  Group g; if (!group(at, g)) return 0u; if (!seen(g.c.xyz - vec3(0.0, 0.0, HIGH), g.c.xyz + vec3(0.0, 0.0, HIGH), 3.0 * wideOf(g))) return 0u;
  int n = g.off > 0.0 ? 1 : 0, from, all; uint key; for (int b = 14; b >= 0; b--) n += shining(g, b, from, all, key); return uint(n);
}
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 2; o.x = of(c); o.y = o.x + of(c + ivec2(1, 0)); o.z = o.y + of(c + ivec2(0, 1)); o.w = o.z + of(c + ivec2(1, 1)); }`;
export const YOUNG_VS = (parts: string): string => `${PHOTO_HEAD}${parts}${CHANCE}${CLUMPS}${LAWS}${YOUNG}${FIND}${SPACE}${LAY}
uniform float u_faintest, u_kept; uniform vec3 u_glare;
#ifdef PALE
uniform float u_pale;
#endif
// a star of so many Suns (their logarithm) in a cluster of this age: its magnitude and colours (V, V-I, B-V)
vec3 star(float lm, float age, float u, float g) {
  vec2 k = lawAt(3, lm, LN_MASS).xy; float T = exp(k.x), m = exp(lm), q = age / T;
  if (q < 1.0) { float bv = -0.31 + 0.1 * max(2.3 - lm, 0.0) + 0.12 * max(1.2 - lm, 0.0); return vec3(k.y - 0.9 * q * q * q, bv * 1.05 + 0.02, bv); }
  if (q > 1.1) return vec3(99.0, 0.0, 0.0);
  if (m > 25.0 && u > 0.35) return vec3(-4.6 + 0.5 * g, -0.1, -0.1);
  if (m > 25.0 || u < (m > 8.0 ? 0.55 : 0.35)) return vec3(max(k.y - 1.2 - 1.1 * min(m, 20.0) / 12.0 + 0.5 * g, -9.3), 0.05 + 0.12 * g, 0.03 + 0.1 * g);
  return vec3(-1.0 - 2.9 * log(min(m, 22.0) / 3.5) + 0.45 * g, 2.0 + 0.3 * g, 1.7 + 0.12 * g);
}
void main() {
  uvec3 f = find(mine()); Group g; if (!group(ivec2(f.xy), g)) { gone(); return; }
  int n = int(f.z), b = 14, from, all, k; uint key; bool found = false; for (; b >= 0; b--) { k = shining(g, b, from, all, key); if (n < k) { found = true; break; } n -= k; }
  vec3 at, p = g.c.xyz;
#ifdef OWN
  p.z *= flareAt(p.xy); g.c.z = p.z;
#endif
  p.z += plane(p.xy);
  if (!found) {          // the one point of a cluster that holds together
    if (n > 0 || g.off <= 0.0 || !inPicture(p, at)) { gone(); return; }
    vec2 c = lawAt(5, log(g.age), LN_AGE).xy; lay(p, at, g.off * vec3(c.x, 1.0, c.y) * u_glare, 0.0); return;
  }
  n += from; vec2 lo = law(2, b).xy, hi = law(2, b + 1).xy; float lm = log(hi.x + (lo.x - hi.x) * (float(n) + standing(key, n)) / float(all)) / -1.35; uint s = hsh(int(key), n, 2, 5002u), own = s;
  vec3 V = star(lm, g.age, lot(s), clamp(round_(s), -2.0, 2.0)); if (V.x > u_faintest) { gone(); return; }
#ifdef PALE
  V.yz = vec2(0.9, 0.55) + u_pale * (V.yz - vec2(0.9, 0.55));
#endif
  // half of a cluster that holds stands close together; the others have spread, in clumps within clumps, more with age
  if (lot(s) < (holds(g.key) ? 0.6 : 0.04) * exp(-g.age / 60.0)) { float r = 0.0022 / u_size * (0.6 + 0.12 * sqrt(min(g.c.w, 60.0))) * exp(0.5 * round_(s)); p += r * vec3(round_(s), round_(s), round_(s)); }
  else {
    float w = wideOf(g); p.xy += w * strewn(g.key, own); p.z = g.c.z + plane(p.xy) + 0.5 * min(w, 0.05 / u_size) * (bell(hsh(int(g.key), int(6.0 * un(own, 0)), 7100, 7300u), 4) + round_(s));
  }
  if (!inPicture(p, at)) { gone(); return; }
  lay(p, at, exp(2.3025851 * (vec3(0.4 * (V.y - 0.9), 0.0, -0.4 * (V.z - 0.55)) - 0.4 * (V.x - 4.83))) * (u_kept * (0.35 + 0.65 * min(g.age / 4.0, 1.0))) * u_glare, 1.0);
}`;

/** A picture as it is (laid over another as one more sample of the same view). */
export const SAME_FS = `${PHOTO_HEAD}uniform sampler2D u_from; out vec4 o;
void main() { o = texelFetch(u_from, ivec2(gl_FragCoord.xy), 0); }`;
