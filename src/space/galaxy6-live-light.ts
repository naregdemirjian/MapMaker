// Look 6 while the camera moves (D3033): the programs by which each frame of a moving view is as the picture at rest has it,
// from nothing but the galaxy: no frame before it is asked. What makes a ray dear is the dust, fine as a pixel; the light
// about it is smooth. So the light is gathered by few rays, apart by how much of it lies before the dust's layer, within and
// behind it; and the dust, from above, is looked up for every pixel where its ray goes through that layer. From the side,
// where a ray lies long in the layer, it goes step by step, and the finer pieces are read from one flat map.
import { THREADS } from './galaxy6-lifted.ts';
import { changed, KNOTS, NOUGHT } from './galaxy6-live-glsl.ts';
import { WISPS } from './galaxy6-wisps.ts';
import { PHOTO_HEAD, RAYS_FS, SPACE } from './galaxy6-photo-glsl.ts';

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
/** Where in the dust's layer a step lies (from 0, before it, to 1, behind it), and what light it brings, added up as it is, by that and by its square. */
const PLACED = (light: string): string => `{ vec3 J = ${light}; float S = 0.70710678 / max(0.5 * (a.s2 + g.s2), 1e-3), c0 = 0.5 - 0.5 * on * area(e2 * S), c1 = 0.5 - 0.5 * on * area(f2 * S); m0 += J; m1 += J * (0.5 * (c0 + c1)); m2 += J * ((c0 * c0 + c0 * c1 + c1 * c1) / 3.0); }`;
/**
 * The smooth light alone, all the galaxy's but the pink clouds', as if there were no dust: how much of it a ray meets; that by where in the dust's layer it lies (from 0, before it, to 1, behind it: so much of
 * the layer's own dust is before it), and by the square of that.
 */
export const SMOOTH_FS = changed(RAYS_FS, ['layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;', 'layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_first; layout(location = 2) out vec4 o_second; uniform float u_long;\n' + NOUGHT], ['  float lot = fract(float(h & 0xffffu) / 65536.0 + u_shift);', '  const float lot = 0.5;'], ['Sheet made(vec2 p, float h) {', BARE], LONGER,
  ['o_light = vec4(0.0); o_through = vec4(1.0);', 'o_light = o_first = o_second = vec4(0.0); vec3 m0 = vec3(0.0), m1 = m0, m2 = m0;'], ['  float b = dot(o, d), c = b * b', '  float on = d.z < 0.0 ? 1.0 : -1.0, b = dot(o, d), c = b * b'],
  ['    L += W * j;', '    vec3 had = L + Y; L += W * j;'],
  ['    T = k0; t += ds; p = q;', '    ' + PLACED('L + Y - had') + '\n    T = k0; t += ds; p = q;'],
  ['  L += T * ((0.5 - b0)', '  vec3 last = L; L += T * ((0.5 - b0)'], ['  Y += max(P, 0.0); o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); o_through = vec4(T, 1.0);', '#ifdef OWN\n  m1 += L - last; m2 += L - last;\n#endif\n  o_light = vec4(L + Y, 1.0); o_first = vec4(m1, 1.0); o_second = vec4(m2, 1.0); if (nought(o_light) || nought(o_first) || nought(o_second)) o_light = o_first = o_second = vec4(0.0);'],
);

/**
 * From the smooth light's three numbers (m0: all, m1, m2) and the dust: what is seen of it. Taken as a part before the layer, one spread through it evenly and one behind it, which have the same three. x: the dust that is
 * spread through the layer as well; y: that of the threads, all in one thin sheet with so much (lies) of the layer before it: less than nothing between them, but in all no less than none.
 */
const SEEN = `
vec3 parts_(vec3 x) { return mix((1.0 - exp(-x)) / max(x, vec3(1e-4)), 1.0 - 0.5 * x, lessThan(x, vec3(1e-3))); }
// (what is seen of a light spread evenly through the layer; of one about the threads; of one behind it)
void past(vec3 x, vec3 y, float lies, out vec3 within_, out vec3 about, out vec3 behind) { vec3 a = lies * x, all = max(x + y, 0.0), b = min(x - a, all), t = exp(-max(a + y, 0.0)); within_ = lies * parts_(a) + (1.0 - lies) * t * parts_(b); about = 0.5 * (exp(-a) + t); behind = exp(-all); }
vec3 seen(vec3 m0, vec3 m1, vec3 m2, vec3 within_, vec3 behind) { vec3 jm = 6.0 * (m1 - m2), jb = 3.0 * m2 - 2.0 * m1; return max(m0 - jm - jb + jm * within_ + jb * behind, 0.0); }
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
vec4 columns(vec2 at, out float deep, out float lies) {
  vec2 px = at - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = normalize(u_forward * u_focal + v), s = u_target + v * u_scale;
  float z = 1.0 / (abs(d.z) < 1e-4 ? 1e-4 : d.z), one = abs(z), t = -s.z * z; vec2 p = s.xy + t * d.xy; deep = 1.0; lies = 0.5; for (int i = 0; i < 2; i++) { t = (plane(p) - s.z) * z; p = s.xy + t * d.xy; } if (off(p)) return vec4(0.0);
  vec4 b = wideAt(p); t = (b.y - s.z) * z; p = s.xy + t * d.xy; vec2 way = one * d.xy, broad = vec2(0.0), more = broad, less = broad; deep = b.z;
#ifdef CLOSE
  { float up = d.z < 0.0 ? -1.0 : 1.0; for (int i = -2; i < 3; i++) { float u = i == 0 ? 0.0 : i * i == 1 ? 0.5244 * float(i) : 0.65 * float(i); vec2 q = p + b.z * u * way; broad += textureLod(u_wide, onMap(q), 0.0).xw * wispAt(q, up * u); } broad *= 0.2; }
#endif
  // (its looks lie as far apart as the ray is long in the threads' layer, and no less than one pixel reaches along the disc)
  { vec2 f = stands(p), q = s.xy + (f.x - s.z) * z * d.xy; way *= length(vec2(f.y, 0.38 * u_least)); for (int i = 0; i < ${looks}; i++) { vec2 v = finest(q + ${looks === 3 ? '1.1 * (float(i) - 1.0)' : '(i == 2 ? 0.0 : i < 2 ? -1.3 + 0.7756 * float(i) : 0.5244 + 0.7756 * float(i - 3))'} * way); more += max(v, 0.0); less += min(v, 0.0); } more *= ${(1 / looks).toFixed(6)}; less *= ${(1 / looks).toFixed(6)};
#ifdef CLOSE
    // (as both() has it for a ray nearly along the disc)
    lies = 0.5 - (d.z < 0.0 ? 0.5 : -0.5) * area(0.70710678 * (f.x - b.y) / max(b.z, 1e-3)); vec2 al = along(d.z); return one * vec4(mix(more + less, more * (1.0 - al.y), al.x), mix(broad, max(broad + less, 0.0) + more * al.y, al.x));
#else
    return one * vec4(0.0, 0.0, max(more + less, 0.0));
#endif
  }
}
// what is seen of the smooth light and of the glowing gas through so much dust
vec3 faced(vec4 c, float deep, float lies, float high, vec3 m0, vec3 m1, vec3 m2, float slant, out vec3 behind) {
  vec3 within_, about; past((c.z + high) * u_dust, c.x * u_dust, lies, within_, about, behind); float dense = 0.395 * max(c.y + c.w, 0.0) * slant / max(deep, 1e-3);
  return seen(m0, m1, m2, within_, behind) + max(c.y * about + c.w * within_, 0.0) * mix(u_rose, u_salmon, dense / (dense + 25.0));
}
`;
/** From above, every pixel: what the few rays saw of the smooth light, through the dust it meets, and the glow. u_few: the place of the first of them, how far apart they are. */
export const FACE_FS = `${PHOTO_HEAD}
layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_through; uniform sampler2D u_m0, u_m1, u_m2; uniform vec4 u_few;${COLUMNS(3)}${NOUGHT}
void main() {
  vec2 k = ((gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_m0, 0)); float deep, lies; vec4 c = columns(gl_FragCoord.xy, deep, lies); vec3 behind;
  o = vec4(faced(c, deep, lies, 0.0, textureLod(u_m0, k, 0.0).rgb, textureLod(u_m1, k, 0.0).rgb, textureLod(u_m2, k, 0.0).rgb, abs(u_forward.z), behind), 0.0); o_through = vec4(behind, 1.0); if (nought(o) || nought(o_through)) { o = vec4(textureLod(u_m0, k, 0.0).rgb, 0.0); o_through = vec4(1.0); }
}`;
/**
 * From aslant and the side the light is gathered by rays through the dust itself; what they are too far apart to show of the finest dust is told as from above, by what each pixel's ray meets of it at the layer. First what
 * each of the few rays saw more than that tells of it (LESS; its last number: how much of it is told so, u_much at the most, the less the more the two differ); then for every pixel that, read smoothly between them, and
 * what its own dust tells (MORE), but no light far from all the rays' about it.
 */
export const LESS_FS = `${PHOTO_HEAD}
out vec4 o; uniform sampler2D u_light, u_m0, u_m1, u_m2; uniform float u_much;${COLUMNS(5)}${NOUGHT}
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy); vec4 l = texelFetch(u_light, i, 0), m = texelFetch(u_m0, i, 0); if (nought(l) || nought(m)) { o = vec4(0.0); return; } float deep, lies; vec3 behind; vec4 c = columns(gl_FragCoord.xy, deep, lies);
  vec3 f = faced(c, deep, lies, m.a, m.rgb, texelFetch(u_m1, i, 0).rgb, texelFetch(u_m2, i, 0).rgb, abs(u_forward.z), behind), a = min(f, l.rgb) + 1e-5, b = max(f, l.rgb) + 1e-5; float k = min(a.r / b.r, min(a.g / b.g, a.b / b.b)); k *= u_much * k; o = vec4(l.rgb - k * f, k);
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
out vec4 o; uniform sampler2D u_light, u_less, u_m0, u_m1, u_m2; uniform vec4 u_few;${COLUMNS(5)}${SMOOTHLY}${NOUGHT}
void main() {
  vec2 y = (gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5, k = y / vec2(textureSize(u_m0, 0)); vec4 m = textureLod(u_m0, k, 0.0); float deep, lies; vec3 behind; vec4 c = columns(gl_FragCoord.xy, deep, lies);
  ivec2 n = textureSize(u_light, 0) - 1, i = ivec2(floor(y - 0.5)); vec3 a = vec3(1e6), b = vec3(0.0); for (int q = 0; q < 4; q++) { vec3 l = texelFetch(u_light, clamp(i + ivec2(q & 1, q >> 1), ivec2(0), n), 0).rgb; a = min(a, l); b = max(b, l); }
  vec4 l = smoothly(u_less, y); o = vec4(clamp(l.rgb + clamp(l.a, 0.0, 1.0) * faced(c, deep, lies, m.a, m.rgb, textureLod(u_m1, k, 0.0).rgb, textureLod(u_m2, k, 0.0).rgb, abs(u_forward.z), behind), 0.5 * a, 1.6 * b), 0.0); if (nought(o)) o = vec4(a, 0.0);
}`;
/** The light of the few rays alone, read smoothly between them. */
export const BETWEEN_FS = `${PHOTO_HEAD}
out vec4 o; uniform sampler2D u_light; uniform vec4 u_few;${SMOOTHLY}
void main() { o = max(smoothly(u_light, (gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5), 0.0); }`;

/**
 * The stars too faint to be drawn one by one (galaxy6-live-stars.ts, Faint6): what they are more or less than the haze has of them, where the disc lies under each pixel (u_to: to that picture, shares of its sides), what is
 * behind the dust through as much of it as the frame has there. u_much: how much of it, as the view's pixels grow or shrink.
 */
export const FAINT_FS = (side: boolean): string => `${PHOTO_HEAD}
out vec4 o; uniform sampler2D u_faint, u_mean; uniform mat3 u_to; uniform float u_much; uniform bool u_below;${side ? ' uniform sampler2D u_light; uniform vec4 u_few; uniform vec3 u_dust;' : ' uniform sampler2D u_through;'}${SMOOTHLY}
vec3 whole(vec2 a) { return vec3(a.x, sqrt(max(a.x, 0.0) * max(a.y, 0.0)), a.y); }
void main() {
  vec3 m = u_to * vec3(gl_FragCoord.xy, 1.0); vec2 n = vec2(textureSize(u_faint, 0)), k = m.xy / m.z, y = min(k, 1.0 - k) * n; float in_ = clamp(min(y.x, y.y) / 24.0, 0.0, 1.0); if (!(in_ > 0.0)) discard;
  vec4 s = smoothly(u_faint, k * n), a = textureLod(u_mean, k, 0.0); if (u_below) { s = s.zwxy; a = a.zwxy; }
  vec3 T = ${side ? 'exp(-textureLod(u_light, ((gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_light, 0)), 0.0).a * u_dust)' : 'texelFetch(u_through, ivec2(gl_FragCoord.xy), 0).rgb'}; o = vec4((u_much * in_) * (whole(s.xy) - whole(a.xy) + T * (whole(s.zw) - whole(a.zw))), 0.0);
}`;

/** (THREADS: the raised gas is looked up thread by thread along each step, galaxy6-lifted.ts.) */
const SHEET = 'struct Sheet { float c, z, s, c2, z2, s2;';
export const THREADED: readonly [string, string] = [SHEET, `#ifdef THREADS\n${THREADS}#endif\n${SHEET}`];
export const THREADILY: readonly [string, string] = ['rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));', '\n#ifdef THREADS\n    rho += threads(p, q - p, ds, t, over, A, B, fract(lot + 0.618034 * float(n)));\n#else\n    rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));\n#endif\n'];
/**
 * (Apple's cards bring no number for a step of the raised gas now and then, D3031: it is left out, or a patch about that ray would be black.)
 * From the side: a ray's light (its last number: all the dust on its way), what is left of the light behind it all, how much dust it had met by four places (KNOTS); and the smooth light as SMOOTH_FS tells it (its last
 * number: the dust above the layer). It goes as a picture's at rest does, but begins with every ray and in every frame alike, and reads the finer pieces from the flat map.
 */
export const LOW_FS = (flat: boolean): string => changed(RAYS_FS, ['layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;', `layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through; layout(location = 2) out vec4 o_before; layout(location = 3) out vec4 o_m0; layout(location = 4) out vec4 o_m1; layout(location = 5) out vec4 o_m2; uniform float u_long;\n${NOUGHT}${KNOTS}`],
  ['o_light = vec4(0.0); o_through = vec4(1.0);', 'o_light = vec4(0.0); o_through = vec4(1.0); vec4 before = vec4(0.0); o_before = o_m0 = o_m1 = o_m2 = before; vec3 m0 = vec3(0.0), m1 = m0, m2 = m0; float high = 0.0;'], ['  for (int n = 0; n < MOST; n++) {', '  float on = d.z < 0.0 ? 1.0 : -1.0; vec2 ends; vec4 four = knots(o, d, ends);\n  for (int n = 0; n < MOST; n++) {'],
  ['    L += W * j;', '    vec3 had = L + Y; L += W * j;'],
  ['    T = k0; t += ds; p = q;', `    before += rho * clamp(four - t, 0.0, ds); ${PLACED('(L + Y - had) / max(0.5 * (T + k0), 1e-3)')} T = k0; t += ds; p = q;`], ['  L += T * ((0.5 - b0)', '  vec3 last = L; L += T * ((0.5 - b0)'],
  ['  Y += max(P, 0.0); o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0)));', '#ifdef OWN\n  { vec3 J = (L - last) / max(T, 1e-3); m0 += J; m1 += J; m2 += J; }\n#endif\n  Y += max(P, 0.0); o_before = before; o_light = vec4(L + Y, tau); o_m0 = vec4(m0, high); o_m1 = vec4(m1, 1.0); o_m2 = vec4(m2, 1.0);\n  if (nought(o_light) || nought(before) || nought(o_m0) || nought(o_m1) || nought(o_m2)) { o_light = o_before = o_m0 = o_m1 = o_m2 = vec4(0.0); o_through = vec4(1.0); }'],
  THREADED, LONGER, [THREADILY[0], `float bare = rho;${THREADILY[1]}if (nought(vec4(rho))) rho = bare; high += (rho - bare) * ds;`],
  ['  float lot = fract(float(h & 0xffffu) / 65536.0 + u_shift);', '  const float lot = 0.5;'], ...(flat ? FLATLY : []));
