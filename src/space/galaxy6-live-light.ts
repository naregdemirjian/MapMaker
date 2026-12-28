// Look 6 while the camera moves (D3033): the programs by which each frame of a moving view is as the picture at rest has it,
// from nothing but the galaxy: no frame before it is asked. What makes a ray dear is the dust, fine as a pixel; the light
// about it is smooth. So the light is gathered by few rays, apart by how much of it lies before the dust's layer, within and
// behind it; and the dust, from above, is looked up for every pixel where its ray goes through that layer. From the side,
// where a ray lies long in the layer, it goes step by step, and the finer pieces are read from one flat map.
import { MET, THREADS, WITHIN } from './galaxy6-lifted.ts';
import { changed, KNOTS, NOUGHT } from './galaxy6-live-glsl.ts';
import { WISPS } from './galaxy6-wisps.ts';
import { PHOTO_HEAD, RAYS_FS, SHARES, SOONER, SPACE } from './galaxy6-photo-glsl.ts';

/** Steps so many times as long as a picture's at rest. */
export const LONGER: readonly [string, string] = ['return min(min(n / (abs(dz) + 0.05), 2.0), 0.1 + 6.0 * max(abs(e) - 0.25, 0.0));', 'return min(min(u_long * n / (abs(dz) + 0.05), 2.0), u_long * 0.1 + 6.0 * max(abs(e) - 0.25, 0.0));'];
/** How the finer pieces are looked up; and the whole view's gas. */
const PIECES = SPACE.slice(SPACE.indexOf('  vec2 q; uint n = charge(p, q);'), SPACE.indexOf('#endif\n  vec4 a = textureLod(u_gas, onMap(p), 0.0);')), GAS = '  vec4 a = textureLod(u_gas, onMap(p), 0.0); return Sheet(';
/** Both read from the one flat map (FLAT_FS). */
export const FLATLY: ReadonlyArray<readonly [string, string]> = [['uniform sampler2D u_gas;', 'uniform sampler2D u_flat;'], [PIECES, '  { vec4 a = textureLod(u_flat, onMap(p), 0.0); return Sheet(a.x, a.y * u_unit, a.z * u_unit, b.x, b.y, b.z AND(a.w, b.w)); }\n'], [GAS, GAS.replace('u_gas', 'u_flat')]];
/** That map: each cell is the mean of three by three places in it (column, height, depth, glow, as the gas of the whole view has them); what lies at several heights in one cell is as much deeper there. */
export const FLAT_FS = `${PHOTO_HEAD}
#define GLOWS
${SPACE}uniform float u_cells; out vec4 o;
void main() {
  float w = 0.0, high = 0.0; o = vec4(0.0);
  for (int k = 0; k < 9; k++) {
    vec2 p = (gl_FragCoord.xy - 0.5 + (vec2(k % 3, k / 3) + 0.5) / 3.0) * (2.0 * EXT / u_cells) - EXT; vec4 a = vec4(0.0);
#ifdef CLOSE
    vec2 q; uint n = charge(p, q); bool own = n > 0u; if (!own) n = below(p, q);
    if (n > 0u) { vec3 at = vec3((q * 1024.0 + 2.0) / 1028.0, float(n - 1u)); vec2 c = own ? textureLod(u_near, at, 0.0).xy : textureLod(u_under, at, 0.0).xy; a = vec4(c.x, own ? textureLod(u_stands, at, 0.0).xy : textureLod(u_underStands, at, 0.0).xy, c.y); } else
#endif
    a = textureLod(u_gas, onMap(p), 0.0);
    float v = abs(a.x) + abs(a.w) + 1e-4; o += vec4(a.x, v * a.y, v * a.z * a.z, a.w); high += v * a.y * a.y; w += v;
  }
  o.y /= w; o = vec4(o.x / 9.0, o.y, sqrt(max(o.z / w + max(high / w - o.y * o.y, 0.0), 1e-6)), o.w / 9.0);
}`;

/** The sheet without its dust: how high it lies and how deep it is (the broad part's). */
const BARE = `Sheet made(vec2 p, float h) {
  if (off(p)) return Sheet(0.0, 0.0, 0.04, 0.0, 0.0, 0.04 AND(0.0, 0.0));
#ifdef CLOSE
  vec2 b = textureLod(u_wide, onMap(p), 0.0).yz * u_unit;
#else
  vec2 b = textureLod(u_gas, onMap(p), 0.0).yz * u_unit;
#endif
  return Sheet(0.0, b.x, b.y, 0.0, b.x, b.y AND(0.0, 0.0));
}
Sheet dusty(vec2 p, float h) {`;
/** Seven places on a ray's way (as KNOTS has four), at so many heights over the plane and under it: by how much of its smooth light it has met at each, that light is known all along it. */
const PLACES = `
const float HIGH = 0.3; float g_at;          // (g_at: where it goes through the plane)
void places(vec3 o, vec3 d, out vec4 one, out vec3 two) {
  float a = max(dot(d.xy, d.xy), 1e-3), c = -dot(o.xy, d.xy) / a; vec2 p = o.xy + c * d.xy, ends = c + sqrt(max(361.0 - dot(p, p), 1.0) / a) * vec2(-1.0, 1.0);
  float z = (d.z < 0.0 ? -1.0 : 1.0) * max(abs(d.z), 1e-4), w = min(1.0 / abs(z), (ends.y - ends.x) / (2.0 * HIGH)), at = -o.z / z; float up = min(abs(d.z) * 16.0, 1.0); for (int i = 0; i < 2; i++) at = (up * plane(o.xy + clamp(at, ends.x, ends.y) * d.xy) - o.z) / z; at = clamp(at, ends.x + HIGH * w, ends.y - HIGH * w); one = at + w * vec4(-HIGH, -0.09, -0.028, 0.0); two = at + w * vec3(0.028, 0.09, HIGH); g_at = at;
  // (a flat ray that passes over the middle, or under it, meets most of its light there, far from the plane: two of the places stand about that one, or the dust before it would dim nothing of it)
  float over = (at - c) / w, s = smoothstep(0.1, HIGH, abs(over)) * (1.0 - smoothstep(0.2, 0.42, abs(d.z))); if (s <= 0.0) return; const vec2 mid = vec2(-1.0, 1.0);
  if (over > 0.0) { one = mix(one, vec4(c + mid, at + w * vec2(-0.12, -0.028)), s); two = mix(two, at + w * vec3(0.0, 0.028, 0.12), s); }
  else { one = mix(one, at + w * vec4(-0.12, -0.028, 0.0, 0.028), s); two = mix(two, vec3(at + w * 0.12, c + mid), s); }
}
`;
/**
 * The light that lies in a thin sheet (the young stars', those of middle age, thin hydrogen's), where a ray goes through the plane: its maps are finer than the smooth light's rays stand apart. By how much more or less of it
 * there is than between these rays (`had`: how bright it is there) it is told sharply.
 */
const THIN = `vec3 thin(vec2 p, vec2 way) {
  if (off(p)) return vec3(0.0); vec3 o = vec3(0.0);
  for (int k = -1; k < 2; k++) {
    vec4 l = textureLod(u_light, onMap(p + 1.1 * float(k) * u_deep.x * way), 0.0); vec2 h = textureLod(u_haze, onMap(p + 1.1 * float(k) * u_deep.y * way), 0.0).xy; float few = sooner(l) * ${(SHARES - 1).toFixed(1)} / max(u_sooner.z, 1e-3); int i = min(int(few), ${SHARES - 2});
    o += l.w * u_aged * mix(u_less[i], u_less[i + 1], few - float(i)) + h.x * u_young + h.y * u_thin;
  }
  return o * 0.33333333;
}
`, THINLY = (deep = 'uniform vec4 u_deep; '): string => `uniform sampler2D u_light, u_haze; uniform vec3 u_aged, u_young, u_thin, u_less[${SHARES}]; ${deep}${SOONER}${THIN}
// (where there is far too much of it, it comes off in the colour of the light there (all): in that of the little that should be there it left a turquoise patch where a bright haze ends)
vec3 thinner(vec2 p, vec3 d, float had, vec3 all) {
  float one = 1.0 / max(abs(d.z), 0.05); vec3 x = thin(p, one * d.xy); float is = dot(x, vec3(1.0 / 3.0)), mean = max(dot(all, vec3(1.0 / 3.0)), 1e-9);
  float far = had / max(is, 1e-9), w = smoothstep(1.0, 2.0, far);
  return smoothstep(0.2, 0.5, abs(d.z)) * (one * x * (1.0 - min(far, 4.0)) * (1.0 - w) - w * min(one * max(had - is, 0.0) / mean, 0.75) * all);
}
`;
/** Where in the dust's layer a step lies (from 0, before it, to 1, behind it), and what light it brings, added up as it is, by that and by its square. */
const PLACED = (light: string, of: 'vec3' | 'vec4' = 'vec3'): string => `{ ${of} J = ${light}; float S = 0.70710678 / max(0.5 * (a.s2 + g.s2), 1e-3), c0 = 0.5 - 0.5 * on * area(e2 * S), c1 = 0.5 - 0.5 * on * area(f2 * S); m0 += J; m1 += J * (0.5 * (c0 + c1)); m2 += J * ((c0 * c0 + c0 * c1 + c1 * c1) / 3.0); }`;
/**
 * The smooth light alone, all the galaxy's but the pink clouds', as if there were no dust: how much of it a ray meets; that by where in the dust's layer it lies (from 0, before it, to 1, behind it: so much of
 * the layer's own dust is before it), and by the square of that.
 */
export const SMOOTH_FS = changed(RAYS_FS, ['layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;', 'layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_first; layout(location = 2) out vec4 o_second; uniform float u_long;\n' + NOUGHT], ['  float lot = fract(float(h & 0xffffu) / 65536.0 + u_shift);', '  const float lot = 0.5;'], ['Sheet made(vec2 p, float h) {', BARE], LONGER,
  ['o_light = vec4(0.0); o_through = vec4(1.0);', 'o_light = o_first = o_second = vec4(0.0); vec4 m0 = vec4(0.0), m1 = m0, m2 = m0;'], ['  float b = dot(o, d), c = b * b', '  float on = d.z < 0.0 ? 1.0 : -1.0, b = dot(o, d), c = b * b'],
  ['    L += W * j;', '    vec3 had = L + Y, young = Y; L += W * j;'],
  ['    T = k0; t += ds; p = q;', '    ' + PLACED('vec4(L + Y - had, dot(Y - young, vec3(1.0 / 3.0)))', 'vec4') + '\n    T = k0; t += ds; p = q;'],
  ['  L += T * ((0.5 - b0)', '  vec3 last = L; L += T * ((0.5 - b0)'], ['  Y += max(P, 0.0); o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); o_through = vec4(T, 1.0);', '#ifdef OWN\n  m1.rgb += L - last; m2.rgb += L - last;\n#endif\n  o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); o_first = m1; o_second = m2; if (nought(o_light) || nought(o_first) || nought(o_second)) o_light = o_first = o_second = vec4(0.0);'],
);

/**
 * From the smooth light's three numbers (m0: all, m1, m2) and the dust: what is seen of it. Taken as a part before the layer, one spread through it evenly and one behind it, which have the same three. x: the dust that is
 * spread through the layer as well; y: that of the threads, all in one thin sheet with so much (lies) of the layer before it: less than nothing between them, but in all no less than none.
 */
const SEEN = `
vec3 parts_(vec3 x) { return mix((1.0 - exp(-x)) / max(x, vec3(1e-4)), 1.0 - 0.5 * x, lessThan(x, vec3(1e-3))); }
// (what is seen of a light spread evenly through the layer; of one about the threads; of one behind it)
void past(vec3 x, vec3 y, float lies, out vec3 within_, out vec3 about, out vec3 behind) { vec3 a = lies * x, all = max(x + y, 0.0), b = min(x - a, all), t = exp(-max(a + y, 0.0)); within_ = lies * parts_(a) + (1.0 - lies) * t * parts_(b); about = 0.5 * (exp(-a) + t); behind = exp(-all); }
vec4 grey(vec3 x) { return vec4(x, dot(x, vec3(1.0 / 3.0))); }
vec4 seen(vec4 m0, vec4 m1, vec4 m2, vec3 within_, vec3 behind) { vec4 jm = 6.0 * (m1 - m2), jb = 3.0 * m2 - 2.0 * m1; return max(m0 - jm - jb + jm * grey(within_) + jb * grey(behind), 0.0); }
`;
/**
 * Where the ray of a pixel goes through the dust's layer, and how much dust and glow it meets there: three looks at the finer pieces along its way through them, five at the broad part's wisps, each at a height with
 * as much of the layer over it as the last had under it.
 */
const COLUMNS = (looks: 3 | 5): string => `
uniform vec2 u_middle; uniform vec3 u_right, u_up, u_forward, u_target, u_dust, u_rose, u_salmon; uniform float u_focal, u_scale;
#define GLOWS
${SPACE}${SEEN}
// a height and a depth as the bent edges have them
vec2 rides(vec2 p, vec2 z) {
#ifdef OWN
  float f = flareAt(p), l = level(p); return vec2(l + (z.x - l) * f + bent(p), z.y * f);
#else
  return z;
#endif
}
#ifdef CLOSE
vec4 wideAt(vec2 p) { vec4 b = textureLod(u_wide, onMap(p), 0.0); b.yz = rides(p, b.yz * u_unit); return b; }
float wispAt(vec2 p, float u) { return ${WISPS.most.toFixed(1)} * textureLod(u_wisps, vec3(u_wispsAt.x * p.x - u_wispsAt.y * p.y + u_wispsAt.z, u_wispsAt.y * p.x + u_wispsAt.x * p.y + u_wispsAt.w, u / ${(2 * WISPS.top).toFixed(1)} + 0.5), 0.0).x; }
vec2 finest(vec2 p) { vec2 q; uint n = charge(p, q); bool own = n > 0u; if (!own) n = below(p, q); if (n == 0u) return textureLod(u_gas, onMap(p), 0.0).xw; vec3 k = vec3((q * 1024.0 + 2.0) / 1028.0, float(n - 1u)); return own ? textureLod(u_near, k, 0.0).xy : textureLod(u_under, k, 0.0).xy; }
vec2 stands(vec2 p) { vec2 q; uint n = charge(p, q); bool own = n > 0u; if (!own) n = below(p, q); vec3 k = vec3((q * 1024.0 + 2.0) / 1028.0, float(max(n, 1u) - 1u)); return rides(p, u_unit * (n == 0u ? textureLod(u_gas, onMap(p), 0.0).yz : own ? textureLod(u_stands, k, 0.0).xy : textureLod(u_underStands, k, 0.0).xy)); }
#else
vec4 wideAt(vec2 p) { vec4 b = textureLod(u_gas, onMap(p), 0.0); b.yz = rides(p, b.yz * u_unit); return b; }
vec2 finest(vec2 p) { return textureLod(u_gas, onMap(p), 0.0).xw; }
#define stands(p) wideAt(p).yz
#endif
// (the threads' dust and glow, then the broad part's; nought: it goes past all of it); deep: how deep the layer is there; lies: how much of it is before the threads
vec4 columns(vec2 at, out float deep, out float lies, out vec2 over, out vec3 d) {
  vec2 px = at - u_middle; vec3 v = px.x * u_right + px.y * u_up; d = normalize(u_forward * u_focal + v); vec3 s = u_target + v * u_scale;
  float z = 1.0 / (abs(d.z) < 1e-4 ? 1e-4 : d.z), one = abs(z), t = -s.z * z; vec2 p = s.xy + t * d.xy; deep = 1.0; lies = 0.5; for (int i = 0; i < 2; i++) { t = (plane(p) - s.z) * z; p = s.xy + t * d.xy; } over = p; if (off(p)) return vec4(0.0);
  vec4 b = wideAt(p); t = (b.y - s.z) * z; over = p = s.xy + t * d.xy; vec2 way = one * d.xy, broad = vec2(0.0), more = broad, less = broad; deep = b.z;
#ifdef CLOSE
  { float up = d.z < 0.0 ? -1.0 : 1.0; for (int i = -2; i < 3; i++) { float u = i == 0 ? 0.0 : i * i == 1 ? 0.5244 * float(i) : 0.65 * float(i); vec2 q = p + b.z * u * way; broad += textureLod(u_wide, onMap(q), 0.0).xw * wispAt(q, up * u); } broad *= 0.2; }
#endif
  // (its looks lie as far apart as the ray is long in the threads' layer, and no less than one pixel reaches along the disc)
  { vec2 f = stands(p), q = s.xy + (f.x - s.z) * z * d.xy; way *= length(vec2(f.y, 0.38 * u_least)); for (int i = 0; i < ${looks}; i++) { vec2 v = finest(q + ${looks === 3 ? '1.1 * (float(i) - 1.0)' : '(i == 2 ? 0.0 : i < 2 ? -1.3 + 0.7756 * float(i) : 0.5244 + 0.7756 * float(i - 3))'} * way); more += max(v, 0.0); less += min(v, 0.0); } more *= ${(1 / looks).toFixed(6)}; less *= ${(1 / looks).toFixed(6)};
#ifdef CLOSE
    // (as both() has it: so much of a gap (on) a ray aslant has all through the broad part, and else the gaps as they are in the mean: measured, D3039)
    lies = 0.5 - (d.z < 0.0 ? 0.5 : -0.5) * area(0.70710678 * (f.x - b.y) / max(b.z, 1e-3)); vec2 al = along(along(d.z), broad.x); float a2 = d.z * d.z, on = 0.42 + 0.58 * a2 / (3.2 - 2.2 * a2);
    return one * vec4(mix(more + less, more * (1.0 - al.y), al.x), mix(broad, max(broad + on * less - (1.0 - on) * vec2(0.12, 0.27) * broad, 0.0) + more * al.y, al.x));
#else
    return one * vec4(0.0, 0.0, max(more + less, 0.0));
#endif
  }
}
// what is seen of the smooth light and of the glowing gas through so much dust (and of the young's alone)
vec4 faced(vec4 c, float deep, float lies, float high, vec4 m0, vec4 m1, vec4 m2, float slant, out vec3 behind) {
  vec3 within_, about; past((c.z + high) * u_dust, c.x * u_dust, lies, within_, about, behind); float dense = 0.395 * max(c.y + c.w, 0.0) * slant / max(deep, 1e-3);
  return seen(m0, m1, m2, within_, behind) + grey(max(c.y * about + c.w * within_, 0.0) * mix(u_rose, u_salmon, dense / (dense + 25.0)));
}
`;
/** From above, every pixel: what the few rays saw of the smooth light, through the dust it meets, and the glow. u_few: the place of the first of them, how far apart they are. */
export const FACE_FS = `${PHOTO_HEAD}
layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_through; uniform sampler2D u_m0, u_m1, u_m2; uniform vec4 u_few;${COLUMNS(3)}${NOUGHT}
void main() {
  vec2 k = ((gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_m0, 0)); float deep, lies; vec2 over; vec3 d; vec4 c = columns(gl_FragCoord.xy, deep, lies, over, d); vec3 behind;
  o = faced(c, deep, lies, 0.0, textureLod(u_m0, k, 0.0), textureLod(u_m1, k, 0.0), textureLod(u_m2, k, 0.0), abs(u_forward.z), behind); o_through = vec4(behind, 1.0); if (nought(o) || nought(o_through)) { o = textureLod(u_m0, k, 0.0); o_through = vec4(1.0); }
}`;
/**
 * From the side, and from above where a card has the time, the light is gathered by rays through the dust itself; what they are too far apart to show of the finest dust is told as from above, by what each pixel's ray
 * meets of it at the layer. First the smooth light's three numbers, from what it is by the seven places (THREE); then what each ray saw more than these tell of it (LESS; its last number: how much of it is told so,
 * u_much at the most, the less the more the two differ; and how much dust it met over the layer); then for every pixel that, read smoothly between them, and what its own dust tells (MORE), but no light far from all
 * the rays' about it.
 */
export const THREE_FS = `${PHOTO_HEAD}
layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_first; layout(location = 2) out vec4 o_second; uniform vec2 u_middle; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_scale; uniform mediump sampler2DArray u_lit;
#define GLOWS
${SPACE}${PLACES}
void main() {
  vec2 px = gl_FragCoord.xy - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = normalize(u_forward * u_focal + v), o = u_target + v * u_scale; ivec2 i = ivec2(gl_FragCoord.xy);
  vec4 k1; vec3 k2; places(o, d, k1, k2); vec2 p = o.xy + g_at * d.xy, b = off(p) ? vec2(0.0, 0.1) :
#ifdef CLOSE
    textureLod(u_wide, onMap(p), 0.0).yz * u_unit;
#else
    textureLod(u_gas, onMap(p), 0.0).yz * u_unit;
#endif
#ifdef OWN
  { float f = flareAt(p), l = level(p); b = vec2(l + (b.x - l) * f + bent(p), b.y * f); }
#endif
  float on = d.z < 0.0 ? 1.0 : -1.0, s = 0.70710678 / max(b.y, 1e-3), had = 0.0, thin = 0.0, at[7] = float[7](k1.x, k1.y, k1.z, k1.w, k2.x, k2.y, k2.z); vec4 all = texelFetch(u_lit, ivec3(i, 7), 0), l = vec4(0.0); o_light = all; o_first = o_second = vec4(0.0);
  for (int k = 0; k < 8; k++) { float c = k < 7 ? 0.5 - 0.5 * on * area((o.z + at[k] * d.z - b.x) * s) : 1.0; vec4 now = k < 7 ? texelFetch(u_lit, ivec3(i, k), 0) : all; if (k == 0) { thin = now.a; now.a = 0.0; } vec4 j = now - l; o_first += j * (0.5 * (had + c)); o_second += j * ((had * had + had * c + c * c) / 3.0); had = c; l = now; }
  o_second.a = thin;
}`;
/** What a pixel's own ray meets of the dust and of the thin light, by the formula (k: where it lies among the smooth light's rays). */
const TELLS = `${COLUMNS(5)}${THINLY()}uniform sampler2D u_m0, u_m1, u_m2;
vec3 tells(vec4 c, float deep, float lies, float high, vec2 over, vec3 d, vec2 k) {
  vec4 a = textureLod(u_m0, k, 0.0), b = textureLod(u_m1, k, 0.0), g = textureLod(u_m2, k, 0.0); vec3 behind, x = thinner(over, d, g.a, a.rgb); a.rgb += x; b.rgb += 0.5 * x; g.rgb += x / 3.0; return faced(c, deep, lies, high, a, b, g, abs(u_forward.z), behind).rgb;
}
`;
export const LESS_FS = `${PHOTO_HEAD}
layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_high; uniform sampler2D u_rays, u_through; uniform vec4 u_lay; uniform float u_much;${TELLS}${NOUGHT}
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy); vec2 k = gl_FragCoord.xy * u_lay.xy + u_lay.zw; vec4 l = texelFetch(u_rays, i, 0); float deep, lies, all = texelFetch(u_through, i, 0).a; vec2 over; vec3 d; vec4 c = columns(gl_FragCoord.xy, deep, lies, over, d); o_high = vec4(max(all - c.x - c.z, 0.0));
  vec3 f = tells(c, deep, lies, o_high.x, over, d, k), a = min(f, l.rgb) + 1e-5, b = max(f, l.rgb) + 1e-5; float much = min(a.r / b.r, min(a.g / b.g, a.b / b.b)); much *= u_much; o = vec4(l.rgb - much * f, much); if (nought(o) || nought(o_high)) { o = vec4(l.rgb, 0.0); o_high = vec4(0.0); }
}`;
/** (Catmull and Rom's curve through four by four of them, by five looks.) */
const SMOOTHLY = `
vec4 smoothly(sampler2D from, vec2 y) {
  vec2 s = 1.0 / vec2(textureSize(from, 0)), c = floor(y - 0.5) + 0.5, f = y - c, a = f * (f * (1.0 - 0.5 * f) - 0.5), d = f * f * (0.5 * f - 0.5), b = f * (0.5 + f * (2.0 - 1.5 * f)), m = 1.0 - a - d, p = (c - 1.0) * s, q = (c + 2.0) * s, n = (c + b / m) * s;
  vec4 v = m.x * m.y * textureLod(from, n, 0.0) + m.x * a.y * textureLod(from, vec2(n.x, p.y), 0.0) + a.x * m.y * textureLod(from, vec2(p.x, n.y), 0.0) + d.x * m.y * textureLod(from, vec2(q.x, n.y), 0.0) + m.x * d.y * textureLod(from, vec2(n.x, q.y), 0.0);
  return v / (m.x * m.y + m.x * (a.y + d.y) + m.y * (a.x + d.x));
}
`;
export const MORE_FS = `${PHOTO_HEAD}
out vec4 o; uniform sampler2D u_rays, u_told, u_high; uniform vec4 u_few, u_lay;${TELLS}${SMOOTHLY}${NOUGHT}
void main() {
  vec2 y = (gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5, n = vec2(textureSize(u_rays, 0)), k = y * u_lay.xy + u_lay.zw; float deep, lies; vec2 over; vec3 d; vec4 c = columns(gl_FragCoord.xy, deep, lies, over, d);
  ivec2 i = ivec2(floor(y - 0.5)); vec4 a = vec4(1e6), b = vec4(0.0); for (int q = 0; q < 4; q++) { vec4 l = texelFetch(u_rays, clamp(i + ivec2(q & 1, q >> 1), ivec2(0), ivec2(n) - 1), 0); a = min(a, l); b = max(b, l); }
  vec4 l = smoothly(u_told, y); vec3 f = tells(c, deep, lies, textureLod(u_high, y / n, 0.0).x, over, d, k);
  o = vec4(clamp(l.rgb + clamp(l.a, 0.0, 1.0) * f, 0.5 * a.rgb, 1.6 * b.rgb), 0.5 * (a.a + b.a)); if (nought(o)) o = a;
}`;
/** The light of the few rays alone, read smoothly between them. */
export const BETWEEN_FS = `${PHOTO_HEAD}
out vec4 o; uniform sampler2D u_light; uniform vec4 u_few;${SMOOTHLY}
void main() { o = max(smoothly(u_light, (gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5), 0.0); }`;

/**
 * The stars too faint to be drawn one by one (galaxy6-live-stars.ts, Faint6): what they are more or less than the haze has of them, where the disc lies under each pixel (u_of, u_from: to that picture, shares of its sides), what is
 * behind the dust through as much of it as the frame has there. u_much: how much of it, as the view's pixels grow or shrink.
 */
export const FAINT_FS = (side: boolean): string => `${PHOTO_HEAD}${WITHIN}
out vec4 o; uniform sampler2D u_faint, u_mean; uniform vec3 u_right, u_up, u_forward, u_target, u_from; uniform vec2 u_middle; uniform float u_focal, u_distance; uniform mat3 u_of; uniform float u_much; uniform bool u_below;${side ? ' uniform sampler2D u_light; uniform vec4 u_few; uniform vec3 u_dust;' : ' uniform sampler2D u_through;'}${SMOOTHLY}
vec3 whole(vec2 a) { return vec3(a.x, sqrt(max(a.x, 0.0) * max(a.y, 0.0)), a.y); }
void main() {
  vec3 o_ = u_target - u_distance * u_forward, d = u_focal * u_forward + (gl_FragCoord.x - u_middle.x) * u_right + (gl_FragCoord.y - u_middle.y) * u_up; if (o_.z * d.z >= 0.0) discard;
  vec2 p = o_.xy - o_.z / d.z * d.xy; for (int i = 0; i < 2; i++) p = o_.xy + (plane(p) - o_.z) / d.z * d.xy; if (dot(p, p) > 400.0) discard;
  vec3 m = u_of * vec3(p, flat_(p)) + u_from; vec2 n = vec2(textureSize(u_faint, 0)), k = m.xy / m.z, y = min(k, 1.0 - k) * n; float in_ = clamp(min(y.x, y.y) / 24.0, 0.0, 1.0); if (!(in_ > 0.0)) discard;
  vec4 s = smoothly(u_faint, k * n), a = textureLod(u_mean, k, 0.0); if (u_below) { s = s.zwxy; a = a.zwxy; }
  vec3 T = ${side ? 'exp(-textureLod(u_light, ((gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_light, 0)), 0.0).a * u_dust)' : 'texelFetch(u_through, ivec2(gl_FragCoord.xy), 0).rgb'}; o = vec4((u_much * in_) * (whole(s.xy) - whole(a.xy) + T * (whole(s.zw) - whole(a.zw))), 0.0);
}`;

/** (THREADS: the raised gas is looked up thread by thread along each step, galaxy6-lifted.ts.) */
const SHEET = 'struct Sheet { float c, z, s, c2, z2, s2;';
export const THREADED: readonly [string, string] = [SHEET, `#ifdef THREADS\n${THREADS}#endif\n${SHEET}`];
export const THREADILY: readonly [string, string] = ['rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));', '\n#ifdef THREADS\n    rho += threads(p, q - p, ds, t, over, A, B, fract(lot + 0.618034 * float(n)));\n#else\n    rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));\n#endif\n'];
/**
 * The raised gas, seen from the side (galaxy6-lifted.ts): how much of it a ray meets in each of sixteen shares of its way (four pictures of four), as a picture at rest has it, added up by fewer rays than go through the
 * dust; its looks lie close together near the plane, where the most of it is (u_look: how close, units).
 */
const THERE = THREADS.slice(THREADS.indexOf('vec2 c = heldAt('), THREADS.indexOf('    if (c.x + c.y < 2e-4) continue;')), LOOKED = THREADS.slice(THREADS.indexOf('#ifdef LAIN\n    sum += dot(c, '), THREADS.indexOf('  }\n  return u_shown.x')).replaceAll('sum += ', 'much = ');
export const RAISED_FS = `${PHOTO_HEAD}
layout(location = 0) out vec4 o_met[4];
uniform vec2 u_middle; uniform vec3 u_right, u_up, u_forward, u_target, u_shown; uniform float u_focal, u_scale, u_look; uniform sampler3D u_lifted; uniform sampler2D u_over;
${NOUGHT}${WITHIN}${THREADS.slice(0, THREADS.indexOf('float threads('))}void main() {
  o_met[0] = o_met[1] = o_met[2] = o_met[3] = vec4(0.0); vec2 px = gl_FragCoord.xy - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = normalize(u_forward * u_focal + v), o = u_target + v * u_scale; vec2 w = within(o, d); if (w.y <= w.x) return;
  float l = (w.y - w.x) / ${MET.shares}.0, t = w.x, z = o.z + t * d.z - plane(o.xy + t * d.xy), least = max(u_look, (w.y - w.x) / 230.0); const vec4 one = vec4(0.0, 1.0, 2.0, 3.0); mat4 sum = mat4(0.0);
  for (int n = 0; n < 240; n++) {
    float dt = min(clamp(0.3 * abs(z) / (abs(d.z) + 0.05), least, max(8.0 * u_look, 0.64)), w.y - t); vec3 s = o + (t + 0.5 * dt) * d; z = s.z - plane(s.xy); ${THERE}    if (c.x + c.y > 2e-4) {
      float much;
${LOOKED}      vec4 a = vec4((t - w.x) / l), b = a + dt / l; for (int i = 0; i < 4; i++) { vec4 k = one + 4.0 * float(i); sum[i] += much * (clamp(b - k, 0.0, 1.0) - clamp(a - k, 0.0, 1.0)); }
    }
    t += dt; if (t >= w.y - 1e-4) break;
  }
  sum *= u_shown.x; if (nought(sum[0] + sum[1]) || nought(sum[2] + sum[3])) return; o_met[0] = sum[0]; o_met[1] = sum[1]; o_met[2] = sum[2]; o_met[3] = sum[3];
}`;
/** How a ray through the dust reads it: at once at its beginning (u_raisedAt: where among those rays it lies); so much of it is about as far on its way as t. */
const RAISED = `
#ifdef THREADS
uniform mediump sampler2DArray u_raised; uniform vec4 u_raisedAt; mat4 g_raised;
void raise(vec2 at) { vec2 k = at * u_raisedAt.xy + u_raisedAt.zw; for (int i = 0; i < 4; i++) g_raised[i] = textureLod(u_raised, vec3(k, float(i)), 0.0); }
float raised(float t, vec2 w) { if (t < w.x || t > w.y) return 0.0; float x = clamp((t - w.x) / (w.y - w.x) * ${MET.shares}.0 - 0.5, 0.0, ${MET.shares - 1}.0); int i = min(int(x), ${MET.shares - 2}), j = i + 1; return mix(g_raised[i >> 2][i & 3], g_raised[j >> 2][j & 3], x - float(i)); }
#endif
`;
/** The part of a program's text from here on up to there. */
const cut = (src: string, from: string, to: string): string => { const i = src.indexOf(from), j = src.indexOf(to, i); if (i < 0 || j < 0) throw new Error(`galaxy, moving view: not in its program: ${from.slice(0, 70)}`); return src.slice(i, j); };
/** The smooth light alone, as if there were no dust, but for the heart's: how much of it a ray has met by each of the seven places, and in all (eight pictures one on another). */
export const LIT_FS = changed(RAYS_FS, ['layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;', `layout(location = 0) out vec4 o_lit[8]; uniform float u_long;\n${NOUGHT}`], ['void main() {\n  o_light = vec4(0.0);', `${PLACES}${THIN}void main() {\n  o_light = vec4(0.0);`], ['  float lot = fract(float(h & 0xffffu) / 65536.0 + u_shift);', '  const float lot = 0.5;'], ['Sheet made(vec2 p, float h) {', BARE], LONGER, ['float cusp(vec3 p, vec3 q) {', 'float cusp(vec3 p, vec3 q) { return 0.0; }\nfloat cusp_(vec3 p, vec3 q) {'], ['    rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));\n', ''],
  ['  o_light = vec4(0.0); o_through = vec4(1.0);', '  vec4 o_light = vec4(0.0);'], ['  float b = dot(o, d), c = b * b', `  ${Array.from({ length: 8 }, (_, i) => `o_lit[${i}] = `).join('')}o_light;\n  float b = dot(o, d), c = b * b`],
  ['  vec3 T = vec3(1.0), Y = vec3(0.0),', '  vec4 met1; vec3 met2; places(o, d, met1, met2); mat4 A1 = mat4(0.0); mat3x4 A2 = mat3x4(0.0);\n  vec3 T = vec3(1.0), Y = vec3(0.0),'], ['    L += W * j;', '    vec3 had = L + Y, young = Y; L += W * j;'],
  ['    T = k0; t += ds; p = q;', '    { vec4 J = vec4(L + Y - had, dot(Y - young, vec3(1.0 / 3.0))); A1 += outerProduct(J, clamp((met1 - t) / ds, 0.0, 1.0)); A2 += outerProduct(J, clamp((met2 - t) / ds, 0.0, 1.0)); } T = k0; t += ds; p = q;'],
  ['  Y += max(P, 0.0); o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); o_through = vec4(T, 1.0);', `  vec4 all = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); if (nought(all) || nought(A1[0] + A1[1]) || nought(A1[2] + A1[3]) || nought(A2[0] + A2[1]) || nought(A2[2])) return;\n  ${[0, 1, 2, 3].map((i) => `o_lit[${i}] = A1[${i}];`).join(' ')} ${[0, 1, 2].map((i) => `o_lit[${i + 4}] = A2[${i}];`).join(' ')} o_lit[7] = all; { vec2 x = o.xy + g_at * d.xy; o_lit[0].a = dot(thin(x, d.xy / max(abs(d.z), 0.05)), vec3(1.0 / 3.0)); if (nought(o_lit[0])) o_lit[0].a = 0.0; }`]);
/**
 * From the side: a ray through the dust alone, many of them, close to one another: step by step as one at rest goes, the smooth light looked up between the few of LIT_FS (u_lay: where among them a pixel lies). Its light (its last
 * number: the young stars' share), what is left of the light behind it all (its last: all the dust on its way), how much dust it had met by four places and by four more between them (KNOTS). u_pixel: how wide a pixel of the view is.
 * (No `isnan` in it: on Apple's cards a program with one leaves out every short cut, and these rays took five to ten times as long.)
 */
export const VEIL_FS = (flat: boolean): string => changed(`${PHOTO_HEAD}
layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through; layout(location = 2) out vec4 o_before; layout(location = 3) out vec4 o_between;
uniform vec2 u_middle, u_picture; uniform vec3 u_right, u_up, u_forward, u_target, u_dust, u_heart, u_rose, u_salmon; uniform float u_focal, u_scale, u_long, u_pixel; uniform vec4 u_old, u_deep, u_lay; uniform mediump sampler2DArray u_lit;
#define GLOWS
${SPACE}${cut(RAYS_FS, '#ifdef TINTED\n// (D3023)', '// the mean of the stars\' law of height')}${NOUGHT}${KNOTS}${PLACES}${THINLY('')}${RAISED}
#ifdef OWN
uniform float u_slab;
#endif
vec4 grey(vec3 x) { return vec4(x, dot(x, vec3(1.0 / 3.0))); }
// (how much of the light between two places a ray has met by so far between them: not evenly much all the way, but the more, the nearer to where it stands closer)
vec4 lean(vec4 r, vec4 k) { return r + k * r * (1.0 - r); }
vec2 lean(vec2 r, vec2 k) { return r + k * r * (1.0 - r); }
void main() {
  vec2 px = gl_FragCoord.xy - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = u_forward * u_focal + v, o = u_target + v * u_scale; float far = length(d); d /= far;
  vec2 lay = gl_FragCoord.xy * u_lay.xy + u_lay.zw;
#define lit(i) textureLod(u_lit, vec3(lay, float(i)), 0.0)
  vec4 all = lit(7); o_light = all; o_through = vec4(1.0, 1.0, 1.0, 0.0); o_before = o_between = vec4(0.0);
  float b = dot(o, d), c = b * b - dot(o, o) + 484.0; if (c <= 0.0) return;
  float t = max(-b - sqrt(c), -far * u_scale), t1 = -b + sqrt(c);
#ifdef OWN
  float slab = u_slab;
#elif defined(LIFTED)
  const float slab = UP_TO;
#else
  const float slab = 1.2;
#endif
  if (abs(d.z) > 1e-6) { vec2 q = (vec2(slab, -slab) - o.z) / d.z; t = max(t, min(q.x, q.y)); t1 = min(t1, max(q.x, q.y)); }          // only the slab in which there is dust
  // the light all along the ray, and the heart's, which stands at one place of it
  vec4 k1; vec3 k2; places(o, d, k1, k2); vec4 c0 = lit(0); float had = c0.a; c0.a = 0.0; vec4 c1 = lit(1), c2 = lit(2), c3 = lit(3), c4 = lit(4), c5 = lit(5), c6 = lit(6); mat4 D1 = mat4(c1 - c0, c2 - c1, c3 - c2, c4 - c3); mat2x4 D2 = mat2x4(c5 - c4, c6 - c5); vec4 n1 = 1.0 / max(vec4(k1.yzw, k2.x) - k1, 1e-3); vec2 n2 = 1.0 / max(k2.yz - k2.xy, 1e-3);
  vec3 eo = vec3(o.xy, o.z / 0.75), ed = vec3(d.xy, d.z / 0.75); float el = length(ed), te = -dot(eo, ed) / (el * el), ef = dot(eo, eo) - te * te * el * el; bool heart = ef < 16.0 * u_old.w * u_old.w; vec4 es = u_old.w * vec4(1.0, 0.3333, 0.1111, 0.037), ew = es * es + 0.2 * u_pixel * u_pixel, eh = vec4(0.675, 0.225, 0.075, 0.025) * exp(-0.5 * ef / ew) / (4.712389 * ew * el), en = 0.70710678 * el / sqrt(ew);
  if (t >= t1) { if (heart) o_light.rgb += dot(eh, vec4(1.0)) * u_heart; return; }
  vec3 thinly = thinner(o.xy + g_at * d.xy, d, had, all.rgb) / max(all.a, 1e-9);
#ifdef TINTED
  thinly *= tinted(o.xy + g_at * d.xy, 0.0, 1.0);
#endif
  mat4 M = mat4(1.0); M[3] = vec4(thinly, 1.0 + dot(thinly, vec3(1.0 / 3.0))); all = M * all; c0 = M * c0; c6 = M * c6; D1 = M * D1; D2[0] = M * D2[0]; D2[1] = M * D2[1]; o_light = all;
  const vec4 sum = vec4(1.0, 1.0, 1.0, 0.0); vec4 m1 = max((sum * D1) * n1, 1e-12); vec2 m2 = max((sum * D2) * n2, 1e-12); vec4 g0 = sqrt(m1 * vec4(max(dot(sum, c0) * n1.x, 1e-12), m1.xyz)); vec3 g1 = sqrt(vec3(m1.w, m2) * vec3(m2, max(dot(sum, all - c6) * n2.y, 1e-12)));
  vec4 e1 = vec4(g0.yzw, g1.x), K1 = (g0 - e1) / (g0 + e1); vec2 K2 = (g1.xy - g1.yz) / (g1.xy + g1.yz);
  vec4 r1 = lean(clamp((t - k1) * n1, 0.0, 1.0), K1), x1 = 0.5 * area((t - te) * en); vec2 r2 = lean(clamp((t - k2.xy) * n2, 0.0, 1.0), K2); vec4 L = c0 + D1 * r1 + D2 * r2; if (heart) L.rgb += dot(eh, 0.5 + x1) * u_heart;
  // (each pixel's steps a little longer or shorter, by a lot spread evenly over its neighbours: with all alike a row of level rays has light and dark streaks)
  float lot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 T = vec3(1.0), P = vec3(0.0), p = o + t * d; float tau = 0.0, w = plane(p.xy); vec4 before = vec4(0.0), between = before; vec2 ends; vec4 four = knots(o, d, ends), near = closer(four); Sheet a = sheet(p.xy, p.z); float e = p.z - a.z, e2 = p.z - a.z2;
#ifdef LIFTED
  vec2 over = within(o, d);
#ifdef THREADS
  raise(gl_FragCoord.xy);
#endif
#endif
#ifdef CLOSE
  vec3 way = along(d.z);
#endif
  for (int n = 0; n < 160; n++) {
    float ds = min(min(stride(a, e, e2, d.z), 0.25 * length(vec3(p.xy, p.z / 0.75)) + 0.03) * (n == 0 ? 0.3 + 0.7 * lot : 0.8 + 0.4 * fract(lot + 0.61803399 * float(n))), t1 - t + 1e-3);
    // (a steep ray goes straight to the dust's layer, and no farther than through it)
    if (abs(d.z) > 0.25) {
      float gap = abs(e) - 3.2 * a.s, to = e * d.z;
#ifdef CLOSE
      gap = min(gap, abs(e2) - 3.2 * a.s2); if (e * e2 < 0.0) to = 0.0;
#endif
      if (gap > 0.0) { if (to > 0.0) break; if (to < 0.0) ds = min(max(ds, 0.9 * gap / abs(d.z)), t1 - t + 1e-3); }
    }
#if defined(OWN) && defined(LIFTED)
    if (t < over.y && t + ds > over.x) ds = min(ds, 0.5);
#endif
    vec3 q = p + ds * d, m = 0.5 * (p + q); Sheet g = sheet(q.xy, q.z); float wq = plane(q.xy), f = q.z - g.z, f2 = q.z - g.z2, A = p.z - w, B = q.z - wq;
#ifdef OWN
    float fl = flareAt(m.xy);
#else
    const float fl = 1.0;
#endif
${changed(cut(RAYS_FS, '    float s = 0.5 * (a.s + g.s); vec4 u = bell(', '    tau += rho * ds;'), ['vec4 u = bell(vec4(e, A, A, A), vec4(f, B, B, B), vec4(s, fl * u_deep.xyz));', 'vec4 u = vec4(bell(e, f, s));'], [THREADILY[0], '\n#ifdef THREADS\n    rho += raised(t + 0.5 * ds, over);\n#else\n    rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));\n#endif\n'])}
    tau += rho * ds; before += rho * clamp(four - t, 0.0, ds); between += rho * clamp(near - t, 0.0, ds); vec3 k0 = exp(-max(tau, 0.0) * u_dust), W = 0.5 * (T + k0); t += ds; vec4 r = lean(clamp((t - k1) * n1, 0.0, 1.0), K1); vec2 r_ = lean(clamp((t - k2.xy) * n2, 0.0, 1.0), K2); L += grey(W) * (D1 * (r - r1) + D2 * (r_ - r2)); r1 = r; r2 = r_;
    if (heart) { vec4 x = 0.5 * area((t - te) * en); L.rgb += W * dot(eh, x - x1) * u_heart; x1 = x; }
#ifdef TINTED
    W *= tinted(m.xy, A * B <= 0.0 ? 0.0 : min(abs(A), abs(B)), fl * u_old.x);
#endif
    float dense = 0.395 * max(G, 0.0) / max(0.5 * (a.s2 + g.s2), 1e-3); P += ds * W * pink * mix(u_rose, u_salmon, dense / (dense + 25.0));
    T = k0; p = q; w = wq; a = g; e = f; e2 = f2; if (t >= t1 || max(T.r, T.g) < 1e-4) break;
  }
  L += grey(T) * (all - c6 + D1 * (1.0 - r1) + D2 * (1.0 - r2)); if (heart) L.rgb += T * dot(eh, 0.5 - x1) * u_heart; L += grey(max(P, 0.0));
  if (nought(L) || nought(vec4(T, tau)) || nought(before) || nought(between)) return; o_light = L; o_through = vec4(T, tau); o_before = before; o_between = between;
}`, LONGER, ...(flat ? FLATLY : []));
