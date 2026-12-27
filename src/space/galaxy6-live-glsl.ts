// Look 6 while the camera moves (D3031): the small programs by which each frame takes over from the one before what that has
// seen, each thing from where it lies in space (galaxy6-live.ts); and the galaxy's stars laid in lists, to be drawn by the
// million (galaxy6-live-stars.ts). What a picture at rest is made by is not touched: where a moving view needs one of those
// programs a little otherwise, it is that text with a few places changed.
import { THREADS } from './galaxy6-lifted.ts';
import { BEFORE_AND_PLACE, COUNT_FIELD_FS, COUNT_YOUNG_FS, FIELD_VS, FIND, LAY, LAY_FS, PHOTO_HEAD, RAYS_FS, SEEN, SPACE, YOUNG_VS } from './galaxy6-photo-glsl.ts';

const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';
/** A program with some places of its text changed. Each stands in it once: or the program is not the one these were written for. */
export const changed = (src: string, ...by: Array<readonly [string, string]>): string => by.reduce((s, [a, b]) => { const i = s.indexOf(a); if (i < 0 || s.indexOf(a, i + 1) >= 0) throw new Error(`galaxy, moving view: not once in its program: ${a.slice(0, 70)}`); return s.slice(0, i) + b + s.slice(i + a.length); }, src);

/** (THREADS: the raised gas is looked up thread by thread along each step, galaxy6-lifted.ts.) */
const SHEET = 'struct Sheet { float c, z, s, c2, z2, s2;', THREADED: readonly [string, string] = [SHEET, `uniform float u_long;\n#ifdef THREADS\n${THREADS}#endif\n${SHEET}`];
/** Steps so many times as long as a picture's at rest: each frame begins them elsewhere, and the frames together make up for it. */
const LONGER: readonly [string, string] = ['return min(min(n / (abs(dz) + 0.05), 2.0), 0.1 + 6.0 * max(abs(e) - 0.25, 0.0));', 'return min(min(u_long * n / (abs(dz) + 0.05), 2.0), u_long * 0.1 + 6.0 * max(abs(e) - 0.25, 0.0));'];
const met = (was: string, now: string): readonly [string, string] => [was, `\n#ifdef THREADS\n    rho += ${now};\n#else\n    ${was}\n#endif\n`];
/**
 * Seen from the side: four places on a ray's way through the disc (o: where it passes what the camera looks at; d: which way it goes), close together where it goes through the layer the dust lies in;
 * and where it comes in and goes out. How much dust a ray has met by each of them is all a star needs to know of what lies before it.
 */
const KNOTS = `
vec4 knots(vec3 o, vec3 d, out vec2 ends) {
  float a = max(dot(d.xy, d.xy), 1e-3), c = -dot(o.xy, d.xy) / a; vec2 p = o.xy + c * d.xy; ends = c + sqrt(max(361.0 - dot(p, p), 1.0) / a) * vec2(-1.0, 1.0);
  float z = (d.z < 0.0 ? -1.0 : 1.0) * max(abs(d.z), 1e-4); vec2 q = (vec2(-2.5, 2.5) - o.z) / z; q = vec2(min(q.x, q.y), max(q.x, q.y)); ends.x = max(ends.x, min(q.x, ends.y - 1.0)); ends.y = min(ends.y, max(q.y, ends.x + 1.0));
  float w = min(0.3 / abs(z), 0.25 * (ends.y - ends.x)); return clamp(-o.z / z, ends.x + 1.2 * w, ends.y - 1.2 * w) + w * vec4(-1.2, -0.4, 0.4, 1.2);
}
`;
/** The rays, which tell besides how deep it lies what the eye follows (the dust that dims, the clouds and young stars that shine): how much of it is on a ray's way, that by its depth, and by the square of its depth (from what the camera looks at on, the way it looks); from the side, how much dust is before its four places (KNOTS), and on all of its way. */
export const RAYS_DEEP_FS = changed(RAYS_FS, ['void main() {', `\n#ifdef LIFTED\n${KNOTS}#endif\nvoid main() {`],
  ['layout(location = 1) out vec4 o_through;', 'layout(location = 1) out vec4 o_through; layout(location = 2) out vec4 o_deep;\n#ifdef LIFTED\nlayout(location = 3) out vec4 o_before;\n#endif\n'], ['o_light = vec4(0.0); o_through = vec4(1.0);', 'o_light = vec4(0.0); o_through = vec4(1.0); o_deep = vec4(0.0); vec3 deep = vec3(0.0);\n#ifdef LIFTED\n  vec4 before = vec4(0.0); o_before = before;\n#endif\n'],
  ['  for (int n = 0; n < MOST; n++) {', '#ifdef LIFTED\n  vec2 ends; vec4 four = knots(o, d, ends);\n#endif\n  for (int n = 0; n < MOST; n++) {'],
  ['    T = k0; t += ds; p = q;', '    float seen = 0.5 * (T.g - k0.g) * (l.x + l.y) * u_in.g + dot(W * (pink * u_rose + hz.x * u.z * u_young + hz.y * u.w * u_thin + 0.02 * j), vec3(1.0 / 3.0)), lies = (t + 0.5 * ds) * u_focal / far; deep += max(seen, 0.0) * vec3(1.0, lies, lies * lies);\n#ifdef LIFTED\n    before += rho * clamp(four - t, 0.0, ds);\n#endif\n    T = k0; t += ds; p = q;'],
  ['o_through = vec4(T, 1.0);', 'o_through = vec4(T, 1.0); o_deep = vec4(deep, tau);\n#ifdef LIFTED\n  o_before = before;\n#endif\n'],
  THREADED, LONGER, met('rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));', 'threads(p, q - p, ds, t, over, A, B, fract(lot + 0.618034 * float(n)))'),
);

/**
 * Where a pixel of the view of now (x: pixels from its corner) lay in the frame before: by how deep what one sees there lies
 * (q, units along the camera's way from what it looks at). u_turn, u_moved: from the camera of now to that one's.
 */
const BACK = `
uniform sampler2D u_deep, u_was; uniform vec2 u_middle, u_off, u_by, u_wasMiddle, u_wasSize; uniform float u_focal, u_distance, u_wasFocal, u_wasDistance, u_loose; uniform vec2 u_within; uniform mat3 u_turn; uniform vec3 u_moved;
vec2 back(vec2 x, float q) { vec3 p = u_turn * vec3((u_distance + q) / u_focal * (x - u_middle), q) + u_moved; return u_wasMiddle + u_wasFocal * p.xy / (u_wasDistance + p.z); }
// whether that frame had it (1), or it lies over its edge; less where what lies there moved apart since then (its two ends as they were, against as they are)
float there(vec2 x, vec2 y, vec2 q) { vec2 a = min(y, u_wasSize - y), b = (back(x, q.x + q.y) - y) / u_loose; return clamp(0.25 * min(a.x, a.y), 0.0, 1.0) / (1.0 + dot(b, b)); }
// read crisply between its pixels (Catmull and Rom's curve through four by four of them, by five looks)
vec4 was(vec2 y) {
  vec2 c = floor(y - 0.5) + 0.5, f = y - c, a = f * (f * (1.0 - 0.5 * f) - 0.5), d = f * f * (0.5 * f - 0.5), b = f * (0.5 + f * (2.0 - 1.5 * f)), m = 1.0 - a - d, s = 1.0 / u_wasSize, p = (c - 1.0) * s, q = (c + 2.0) * s, n = (c + b / m) * s;
  vec4 o = m.x * m.y * textureLod(u_was, n, 0.0) + m.x * a.y * textureLod(u_was, vec2(n.x, p.y), 0.0) + a.x * m.y * textureLod(u_was, vec2(p.x, n.y), 0.0) + d.x * m.y * textureLod(u_was, vec2(q.x, n.y), 0.0) + m.x * d.y * textureLod(u_was, vec2(n.x, q.y), 0.0);
  return o / (m.x * m.y + m.x * (a.y + d.y) + m.y * (a.x + d.x));
}
`;
/**
 * How deep what the eye follows lies, for each of the new rays (of the cell `c`, through the place `x`, the middle of one pixel of u_by.x by u_by.y): the mean
 * over those about it, by how much of it each has met, so that all that lies together moves together; where there is nothing of it,
 * the galaxy's plane. And how far from that it is spread; and how much there is of it.
 */
export const DEEPLY = `uniform vec3 u_right, u_up, u_forward, u_target;
vec3 deeply(ivec2 c, vec2 x) {
  ivec2 n = textureSize(u_deep, 0) - 1; vec3 a = vec3(0.0); for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) a += exp(-0.4 * float(i * i + j * j)) * texelFetch(u_deep, clamp(c + ivec2(i, j), ivec2(0), n), 0).xyz;
  vec2 p = (x - u_middle) / u_focal; vec3 d = p.x * u_right + p.y * u_up; float z = d.z + u_forward.z, q = clamp(abs(z) > 1e-6 ? -(u_target.z + u_distance * d.z) / z : 0.0, -22.0, 22.0);
  a += 1e-4 * vec3(1.0, q, q * q); a.yz /= a.x; return vec3(a.y, sqrt(max(a.z - a.y * a.y, 0.0)), a.x);
}
`;
/** That for each of them; then what the ray sees more than the frame before told. */
export const MORE_FS = `${HEAD}${BACK}${DEEPLY}uniform sampler2D u_light; layout(location = 0) out vec4 o_deep; layout(location = 1) out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 x = u_by * vec2(c) + u_off; o_deep = vec4(deeply(c, x), 1.0);
  vec2 y = back(x, o_deep.x); float v = there(x, y, o_deep.xy); o = v > 0.0 ? v * (texelFetch(u_light, c, 0) - was(y)) : vec4(0.0);
}`;
/** That, as the rays about each see it together: one that met a bright knot, or missed it, is no measure for the places beside it. */
export const EVEN_FS = `${HEAD}
uniform sampler2D u_more; uniform float u_even; out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), n = textureSize(u_more, 0) - 1; vec4 v[9]; float g[9], all = 0.0, much = 0.0; int i = 0;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++, i++) { v[i] = texelFetch(u_more, clamp(c + ivec2(x, y), ivec2(0), n), 0); g[i] = exp(-u_even * float(x * x + y * y)); all += g[i]; much += g[i] * dot(abs(v[i].rgb), vec3(1.0 / 3.0)); }
  much = 1.5 * much / all + 1e-5; o = vec4(0.0); all = 0.0; for (i = 0; i < 9; i++) { float w = g[i] / (1.0 + dot(v[i].rgb, v[i].rgb) / (much * much)); o += w * v[i]; all += w; } o /= all;
}`;
/** The light of this frame: what the one before saw, from where it lies now, and what the new rays about it see more; where that frame had nothing, the new rays alone. (Twice: for the next frame, and for the stars to be laid over.) */
export const CARRIED_FS = `${HEAD}${BACK}uniform sampler2D u_light, u_more, u_even; uniform float u_own; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_too;
void main() {
  vec2 x = gl_FragCoord.xy, k = ((x - u_off) / u_by + 0.5) / vec2(textureSize(u_deep, 0)), q = textureLod(u_deep, k, 0.0).xy, y = back(x, q.x); float v = there(x, y, q);
  vec4 l = textureLod(u_light, k, 0.0); o = textureLod(u_even, k, 0.0) + (1.0 - v) * l; if (v > 0.0) o += v * was(y);
  vec2 r = (x - u_off) / u_by; if (all(lessThan(abs(r - round(r)), vec2(0.01)))) o += u_own * (texelFetch(u_more, ivec2(round(r)), 0) - texelFetch(u_even, ivec2(round(r)), 0));          // (a ray's own pixel is nearer to what it sees)
  o = clamp(o, u_within.x * l, u_within.y * l + 0.01); o_too = o;          // (never far from what the rays about it see: at a sharp edge the light of the one side is no measure for the other's)
}`;

/** Only the stars that stand over a square of the plane (u_region: its middle, half its side), whoever looks. */
const OVER = 'uniform vec3 u_region; bool seen(vec3 a, vec3 b, float wide) { vec2 d = abs(a.xy - u_region.xy); return max(d.x, d.y) < u_region.z + wide; }\n';
/** A list has the stars of one class of brightness alone: of each bin those from here (u_above: in bins from each kind's brightest on) to there. */
const CLASS: ReadonlyArray<readonly [string, string]> = [
  ['int bright(ivec2 c, int kind, int b,', `uniform vec4 u_above, u_below; int g_before;
int upToHere(float x, int all, uint key) { if (x <= 0.0) return 0; x *= float(all); int k = int(x); return x >= float(all) ? all : k + (standing(key, k) < x - float(k) ? 1 : 0); }
int bright(ivec2 c, int kind, int b,`],
  ['float x = (u_deepest[kind] - g_sooner - float(b)) * float(all); int k = int(x);\n  return x >= float(all) ? all : k + (standing(key, k) < x - float(k) ? 1 : 0);', 'float most = u_deepest[kind] - g_sooner; g_before = upToHere(min(u_above[kind], most) - float(b), all, key); return upToHere(min(u_below[kind], most) - float(b), all, key) - g_before;'],
];
/** Each star laid in its place of the list: where it stands, how bright it is (its magnitude, by which a list is drawn as far as that) and what (100 more: a star of the middle; YOUNG more: a young one; the one point of a cluster that holds together: BRIGHTEST); its light (a 256th of its Suns) and whether it counts as young light. */
export const YOUNG = 1000, BRIGHTEST = -20;
const LISTED = (kind: string): string => `
uniform ivec2 u_wide; flat out vec4 v_star, v_shine; float g_kind = ${kind};
void lies(vec4 star, vec4 shine) { v_star = star; v_shine = shine; gl_PointSize = 1.0; gl_Position = vec4((vec2(gl_VertexID % u_wide.x, gl_VertexID / u_wide.x) + 0.5) / (0.5 * vec2(u_wide)) - 1.0, 0.0, 1.0); }
void gone() { lies(vec4(0.0), vec4(0.0)); }
bool inPicture(vec3 p, out vec3 at) { at = vec3(0.0); return true; }
void lay(vec3 p, vec3 at, vec3 light, float young) { lies(vec4(p, g_kind), vec4(light / 256.0, young)); }
`;
export const LISTED_FIELD_FS = changed(COUNT_FIELD_FS, [SEEN, OVER], ...CLASS), LISTED_YOUNG_FS = changed(COUNT_YOUNG_FS, [SEEN, OVER]);
export const LIST_FIELD_VS = (parts: string): string => changed(FIELD_VS(parts), [LAY, LISTED('0.0')], ...CLASS, ['if (!found) { gone(); return; }', 'if (!found) { gone(); return; }\n  n += g_before; if (kind == 2) g_kind = 100.0;'], ['  vec3 as = vec3(', '  g_kind += M; vec3 as = vec3(']);
export const LIST_YOUNG_VS = (parts: string): string => changed(YOUNG_VS(parts), [LAY, LISTED((YOUNG + BRIGHTEST).toFixed(1))], ['if (V.x > u_faintest) { gone(); return; }', `if (V.x > u_faintest) { gone(); return; } g_kind = ${YOUNG.toFixed(1)} + V.x;`]);
/** The young of a list sifted by how bright they are (they are found cluster by cluster): how many there are from one magnitude down to another (u_range), and those laid one behind the other. */
export const SIFT_FS = `${PHOTO_HEAD}uniform sampler2D u_stars; uniform vec2 u_range; out uvec4 o;
uint of(ivec2 c) { ivec2 n = textureSize(u_stars, 0); if (c.x >= n.x || c.y >= n.y) return 0u; float m = texelFetch(u_stars, c, 0).w; return m > u_range.x && m <= u_range.y ? 1u : 0u; }
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 2; o.x = of(c); o.y = o.x + of(c + ivec2(1, 0)); o.z = o.y + of(c + ivec2(0, 1)); o.w = o.z + of(c + ivec2(1, 1)); }`;
export const SIFTED_FS = `${PHOTO_HEAD}${changed(FIND, ['uint mine() { return uint(gl_VertexID) * uint(u_shares) + uint(u_share); }', ''])}uniform sampler2D u_stars, u_shine; uniform int u_many; layout(location = 0) out vec4 o_star; layout(location = 1) out vec4 o_shine;
void main() { int n = int(gl_FragCoord.y) * textureSize(u_stars, 0).x + int(gl_FragCoord.x); o_star = o_shine = vec4(0.0); if (n >= u_many) return; ivec2 c = ivec2(find(uint(n)).xy); o_star = texelFetch(u_stars, c, 0); o_shine = texelFetch(u_shine, c, 0); }`;
export const LIST_FS = `${PHOTO_HEAD}flat in vec4 v_star, v_shine; layout(location = 0) out vec4 o_star; layout(location = 1) out vec4 o_shine; void main() { o_star = v_star; o_shine = v_shine; }`;
/** By how much more dust is before a star, the flatter the eye looks over the disc. */
const SLANT = 'float slant(float dz) { return inversesqrt(dz * dz + 0.0225); }\n';
const VEILING = changed(`${SPACE}${BEFORE_AND_PLACE}`, THREADED, met('rho += lifted(k, t - 0.5 * ds, over, 0.5 * (p + q), 0.5 * (A + B));', 'threads(p, q - p, ds, t - ds, over, A, B, fract(0.754878 * gl_FragCoord.x + 0.569840 * gl_FragCoord.y + 0.618034 * float(n) + u_lot))'), LONGER, ['float ds = stride(a, e, e2, d.z);', 'float ds = stride(a, e, e2, d.z); if (n == 0) ds *= 0.3 + 0.7 * fract(0.754878 * gl_FragCoord.x + 0.569840 * gl_FragCoord.y + u_lot);']);
/** How much dust lies between each star of a list and the eye (as if it looked straight down): this is what a picture at rest works out for every star, here for some of them in every frame, in turns. */
export const VEIL_FS = (parts: string): string => `${PHOTO_HEAD}${parts}uniform vec2 u_middle, u_half; uniform vec3 u_right, u_up, u_forward, u_target, u_dust; uniform float u_focal, u_distance, u_top, u_lot;${VEILING}${SLANT}uniform sampler2D u_stars; out vec4 o;
void main() { vec4 s = texelFetch(u_stars, ivec2(gl_FragCoord.xy), 0); o = vec4(-log(max(before(s.xyz).x, 1e-30)) / slant(u_forward.z), 0.0, 0.0, 1.0); }`;
/** Whether something read from a picture is no number (infinite, or none at all), by its bits: a card may leave any other question for that out. */
const NOUGHT = 'bool nought(vec4 v) { return any(equal(floatBitsToUint(v) & 0x7f800000u, uvec4(0x7f800000u))); }\n';
/**
 * The same from the side, where a star's own way through the dust is a long one: told by the rays that pass about it (KNOTS; u_met: how much dust is on all of a ray's way). A star outside the picture keeps what it had; so does
 * one whose rays bring no number: with that it would stand black in every frame until the view rests.
 */
export const TOLD_FS = `${PHOTO_HEAD}uniform vec2 u_middle; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_distance; uniform vec4 u_few; uniform sampler2D u_stars, u_before, u_met; out vec4 o;${KNOTS}${SLANT}${NOUGHT}
void main() {
  vec3 p = texelFetch(u_stars, ivec2(gl_FragCoord.xy), 0).xyz - u_target; float f = dot(p, u_forward); vec2 k = ((u_middle + u_focal / (u_distance + f) * vec2(dot(p, u_right), dot(p, u_up)) - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_before, 0));
  if (u_distance + f < 1.0 || any(lessThan(k, vec2(0.0))) || any(greaterThan(k, vec2(1.0)))) discard;
  vec4 b = textureLod(u_before, k, 0.0), m = textureLod(u_met, k, 0.0); if (nought(b) || nought(m)) discard;
  vec3 d = normalize(p + u_forward * u_distance); float t = f / dot(d, u_forward), all = m.w; vec2 ends; vec4 at = knots(u_target + p - t * d, d, ends), a = vec4(ends.x, at.xyz);
  o = vec4((dot(clamp((t - a) / (at - a), 0.0, 1.0), b - vec4(0.0, b.xyz)) + clamp((t - at.w) / (ends.y - at.w), 0.0, 1.0) * max(all - b.w, 0.0)) / slant(u_forward.z), 0.0, 0.0, 1.0);
}`;
/** A list's stars in the picture (u_by: how strongly each kind of them shines; u_until: how faint the old ones go, and the young: a star there comes in or goes softly as that moves): as those of a picture at rest, but for the dust before them, which is as when last looked at (one whose dust is no number is not drawn). */
export const STARS_VS = `${PHOTO_HEAD}${changed(LAY, ['flat out vec4 v_light, v_x, v_y;', 'flat out vec4 v_light; flat out mediump vec4 v_x, v_y;'], [BEFORE_AND_PLACE, `${BEFORE_AND_PLACE.slice(0, BEFORE_AND_PLACE.indexOf('vec3 before(vec3 p) {'))}vec3 g_veil;\n`], ['before(p)', 'g_veil'])}${SLANT}${NOUGHT}
uniform sampler2D u_stars, u_shine, u_veils; uniform vec3 u_by; uniform vec2 u_until;
void main() {
  int w = textureSize(u_stars, 0).x; ivec2 c = ivec2(gl_VertexID % w, gl_VertexID / w); vec4 s = texelFetch(u_stars, c, 0); vec3 at; int kind = s.w > 500.0 ? 2 : s.w > 50.0 ? 1 : 0;
  float much = u_by[kind] * clamp((kind == 2 ? u_until.y - s.w + 1000.0 : u_until.x - s.w + (kind == 1 ? 100.0 : 0.0)) * 10.0 + 0.5, 0.0, 1.0); if (much <= 0.0 || !inPicture(s.xyz, at)) { gone(); return; }
  vec4 l = texelFetch(u_shine, c, 0); if (l.g <= 0.0) { gone(); return; }
  float dust = texelFetch(u_veils, c, 0).x; if (nought(vec4(dust))) { gone(); return; }
  g_veil = exp(-slant(u_forward.z) * dust * u_dust); lay(s.xyz, at, l.rgb * (256.0 * much), l.a);
}`;
export const STARS_FS = changed(LAY_FS, ['flat in vec4 v_light, v_x, v_y;', 'flat in vec4 v_light; flat in mediump vec4 v_x, v_y;']);

/** A program whose light the galaxy's dust dims pixel by pixel (u_through), before a moving view's few rays: looked up between them (u_few: the place of the first, how far apart they are). */
export const between = (fs: string): string => changed(fs, ['uniform sampler2D u_through;', 'uniform sampler2D u_through; uniform vec4 u_few;'], ['texelFetch(u_through, ivec2(gl_FragCoord.xy), 0)', 'textureLod(u_through, ((gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_through, 0)), 0.0)']);
