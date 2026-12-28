// Look 6 while the camera moves (D3031, D3033): the galaxy's stars laid in lists, to be drawn by the million, each with the
// dust before it as the same frame has it (galaxy6-live-stars.ts). What a picture at rest is made by is not touched: where a
// moving view needs one of those programs a little otherwise, it is that text with a few places changed.
import { RISE } from './galaxy6-lifted.ts';
import { BEFORE_AND_PLACE, COUNT_FIELD_FS, COUNT_YOUNG_FS, FIELD_VS, FIND, LAY, LAY_FS, PHOTO_HEAD, SEEN, SPACE, YOUNG_VS } from './galaxy6-photo-glsl.ts';

/** A program with some places of its text changed. Each stands in it once: or the program is not the one these were written for. */
export const changed = (src: string, ...by: Array<readonly [string, string]>): string => by.reduce((s, [a, b]) => { const i = s.indexOf(a); if (i < 0 || s.indexOf(a, i + 1) >= 0) throw new Error(`galaxy, moving view: not once in its program: ${a.slice(0, 70)}`); return s.slice(0, i) + b + s.slice(i + a.length); }, src);

/**
 * Seen from the side: four places on a ray's way through the disc (o: where it passes what the camera looks at; d: which way it goes), close together where it goes through the layer the dust lies in;
 * and where it comes in and goes out; and four more between the middle two (`closer`), where it goes through the thick of that layer, for the stars that stand in it. How much dust a ray has met by each of them is all a
 * star needs to know of what lies before it.
 */
export const KNOTS = `
vec4 knots(vec3 o, vec3 d, out vec2 ends) {
  float a = max(dot(d.xy, d.xy), 1e-3), c = -dot(o.xy, d.xy) / a; vec2 p = o.xy + c * d.xy; ends = c + sqrt(max(361.0 - dot(p, p), 1.0) / a) * vec2(-1.0, 1.0);
  float z = (d.z < 0.0 ? -1.0 : 1.0) * max(abs(d.z), 1e-4); vec2 q = (vec2(-2.5, 2.5) - o.z) / z; q = vec2(min(q.x, q.y), max(q.x, q.y)); ends.x = max(ends.x, min(q.x, ends.y - 1.0)); ends.y = min(ends.y, max(q.y, ends.x + 1.0));
  float w = min(0.3 / abs(z), 0.25 * (ends.y - ends.x)); return clamp(-o.z / z, ends.x + 1.2 * w, ends.y - 1.2 * w) + w * vec4(-1.2, -0.4, 0.4, 1.2);
}
vec4 closer(vec4 k) { return 0.5 * (k.y + k.z) + (k.z - k.y) * vec4(-0.2, -0.0667, 0.0667, 0.2); }
`;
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
/** Whether something read from a picture is no number (infinite, or none at all), by its bits: a card may leave any other question for that out. */
export const NOUGHT = 'bool nought(vec4 v) { return any(equal(floatBitsToUint(v) & 0x7f800000u, uvec4(0x7f800000u))); }\n';
/** How much of the dust's layer lies over a star (of 1). */
const OVER_IT = `
float over(vec3 p) {
  Sheet a = sheet(p.xy, p.z); float v = 0.5 - 0.5 * area(0.70710678 * (p.z - a.z) / max(a.s, 1e-4));
#ifdef CLOSE
  float c = max(a.c, 0.0), c2 = off(p.xy) ? 0.0 : max(textureLod(u_wide, onMap(p.xy), 0.0).x, 0.0); v = (c * v + c2 * (0.5 - 0.5 * area(0.70710678 * (p.z - a.z2) / max(a.s2, 1e-4)))) / max(c + c2, 1e-6);
#endif
  return clamp(v, 0.0, 1.0);
}
`;
/** That of each star of a list: with what the star's ray meets of it in all that is what a view from above needs to know of what is before the star. */
export const OVER_FS = (parts: string): string => `${PHOTO_HEAD}${parts}${SPACE}${OVER_IT}uniform sampler2D u_stars; out vec4 o;
void main() { o = vec4(over(texelFetch(u_stars, ivec2(gl_FragCoord.xy), 0).xyz), 0.0, 0.0, 1.0); }`;
/**
 * What is left of a star's light behind the dust before it, as the light of the same frame tells it. From above (u_through: what is left of what lies behind all of it, for every pixel): by how much of the layer
 * lies over the star. From the side (KNOTS; u_before, u_between: how much of it a ray has met by the four places, and by the closer ones; u_met: how much dust is on all of a ray's way; u_few: the place of the first ray, how far apart they are): by how far the ray has come at the star.
 */
const DUSTY = {
  above: `uniform sampler2D u_over, u_through; uniform bool u_below;
vec3 dusty(ivec2 c, vec3 s, vec2 at) { ivec2 n = textureSize(u_through, 0) - 1; float over = texelFetch(u_over, c, 0).x; return pow(max(texelFetch(u_through, clamp(ivec2(floor(at + 0.5)), ivec2(0), n), 0).rgb, 2e-3), vec3(u_below ? 1.0 - over : over)); }
`,
  side: `uniform sampler2D u_before, u_between, u_met; uniform vec4 u_few;${KNOTS}${NOUGHT}
vec3 dusty(ivec2 c, vec3 s, vec2 at) {
  vec3 p = s - u_target; float f = dot(p, u_forward); vec2 k = ((at + 0.5 - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_before, 0)); vec4 b = textureLod(u_before, k, 0.0), c_ = textureLod(u_between, k, 0.0); float all = textureLod(u_met, k, 0.0).w; if (nought(b) || nought(c_) || nought(vec4(all))) return vec3(0.0);
  vec3 d = normalize(p + u_forward * u_distance); float t = f / dot(d, u_forward); vec2 ends; vec4 k4 = knots(u_target + p - t * d, d, ends), q = closer(k4);
  float met = dot(clamp((t - vec4(ends.x, k4.xzw)) / (vec4(k4.xyw, ends.y) - vec4(ends.x, k4.xzw)), 0.0, 1.0), vec4(b.x, b.y - b.x, b.w - b.z, max(all - b.w, 0.0))) + dot(clamp((t - vec4(k4.y, q.xyz)) / (q - vec4(k4.y, q.xyz)), 0.0, 1.0), c_ - vec4(b.y, c_.xyz)) + clamp((t - q.w) / (k4.z - q.w), 0.0, 1.0) * (b.z - c_.w);
  return exp(-max(met, 0.0) * u_dust);
}
`,
};
/** A list's stars in the picture (u_by: how strongly each kind of them shines; u_until: how faint the old ones go, and the young: a star there comes in or goes softly as that moves): as those of a picture at rest, but for how the dust before them is told. */
export const STARS_VS = (side: boolean): string => `${PHOTO_HEAD}${changed(LAY, ['flat out vec4 v_light, v_x, v_y;', 'flat out vec4 v_light; flat out mediump vec4 v_x, v_y;'], [BEFORE_AND_PLACE, `${BEFORE_AND_PLACE.slice(0, BEFORE_AND_PLACE.indexOf('vec3 before(vec3 p) {'))}vec3 g_veil;\n`], ['before(p)', 'g_veil'])}${DUSTY[side ? 'side' : 'above']}${side ? RISE : ''}
uniform sampler2D u_stars, u_shine; uniform vec3 u_by; uniform vec2 u_until;
void main() {
  int w = textureSize(u_stars, 0).x; ivec2 c = ivec2(gl_VertexID % w, gl_VertexID / w); vec4 s = texelFetch(u_stars, c, 0); vec3 at; int kind = s.w > 500.0 ? 2 : s.w > 50.0 ? 1 : 0;${side ? ' if (kind != 1) s.z += rise(s.xy);' : ''}
  float much = u_by[kind] * clamp((kind == 2 ? u_until.y - s.w + 1000.0 : u_until.x - s.w + (kind == 1 ? 100.0 : 0.0)) * 10.0 + 0.5, 0.0, 1.0); if (much <= 0.0 || !inPicture(s.xyz, at)) { gone(); return; }
  vec4 l = texelFetch(u_shine, c, 0); if (l.g <= 0.0) { gone(); return; }
  g_veil = dusty(c, s.xyz, at.xy); lay(s.xyz, at, l.rgb * (256.0 * much), l.a);
}`;
export const STARS_FS = changed(LAY_FS, ['flat in vec4 v_light, v_x, v_y;', 'flat in vec4 v_light; flat in mediump vec4 v_x, v_y;']);

/**
 * The stars too faint for a frame to draw one by one (D3033): found and laid as a picture at rest finds and lays them, for one camera, but without the dust, in two parts: their light before the dust's layer and behind it
 * (red and blue of the one, then of the other; their green lies between the two). u_lean: those so high over the disc that they would drift far off it as the galaxy turns stay in the haze.
 */
const FAINTLY = changed(LAY, [BEFORE_AND_PLACE, `${BEFORE_AND_PLACE.slice(0, BEFORE_AND_PLACE.indexOf('vec3 before(vec3 p) {'))}uniform float u_lean;${OVER_IT}`], ['  light *= u_sun * at.z * before(p);', '  if (abs(p.z) * u_lean > 1.0) { gone(); return; } light *= u_sun * at.z;'], ['v_light = vec4(light, young * dot(light, vec3(1.0 / 3.0)));', 'float of = over(p); v_light = vec4(light.rb * (1.0 - of), light.rb * of);']);
export const FAINT_COUNT_FS = changed(COUNT_FIELD_FS, ...CLASS), FAINT_FIELD_VS = (parts: string): string => changed(FIELD_VS(parts), [LAY, FAINTLY], ...CLASS, ['if (!found) { gone(); return; }', 'if (!found) { gone(); return; }\n  n += g_before;']);
export const FAINT_YOUNG_VS = (parts: string): string => changed(YOUNG_VS(parts), [LAY, FAINTLY], ['if (n > 0 || g.off <= 0.0 || !inPicture(p, at)) { gone(); return; }', 'if (true) { gone(); return; }'], ['uniform float u_faintest, u_kept;', 'uniform float u_faintest, u_kept, u_brighter;'], ['if (V.x > u_faintest) { gone(); return; }', 'if (V.x > u_faintest || V.x <= u_brighter) { gone(); return; }']);
/** The mean of eight by eight of its pixels: what is in the haze of it. */
export const MEAN_FS = `${PHOTO_HEAD}uniform sampler2D u_from; out vec4 o;
void main() { vec2 n = vec2(textureSize(u_from, 0)), c = floor(gl_FragCoord.xy) * 8.0; o = vec4(0.0); for (int k = 0; k < 16; k++) o += textureLod(u_from, (c + 2.0 * vec2(k & 3, k >> 2) + 1.0) / n, 0.0) / 16.0; }`;
/** A program whose light the galaxy's dust dims pixel by pixel (u_through), before a moving view's few rays: looked up between them (u_few: the place of the first, how far apart they are). */
export const between = (fs: string): string => changed(fs, ['uniform sampler2D u_through;', 'uniform sampler2D u_through; uniform vec4 u_few;'], ['texelFetch(u_through, ivec2(gl_FragCoord.xy), 0)', 'textureLod(u_through, ((gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_through, 0)), 0.0)']);
