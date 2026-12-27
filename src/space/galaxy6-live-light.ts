// Look 6 while the camera moves (D3032): the programs by which each frame of a moving view is as the picture at rest has it,
// from nothing but the galaxy: no frame before it is asked. What makes a ray dear is the dust, fine as a pixel; the light
// about it is smooth. So the light is gathered by few rays, apart by how much of it lies before the dust's layer, within and
// behind it; and the dust, from above, is looked up for every pixel where its ray goes through that layer. From the side,
// where a ray lies long in the layer, it goes step by step, and the finer pieces are read from one flat map.
import { THREADS } from './galaxy6-lifted.ts';
import { WISPS } from './galaxy6-wisps.ts';
import { PHOTO_HEAD, RAYS_FS, SPACE } from './galaxy6-photo-glsl.ts';

/** A program with some places of its text changed. Each stands in it once: or the program is not the one these were written for. */
export const changed = (src: string, ...by: Array<readonly [string, string]>): string => by.reduce((s, [a, b]) => { const i = s.indexOf(a); if (i < 0 || s.indexOf(a, i + 1) >= 0) throw new Error(`galaxy, moving view: not once in its program: ${a.slice(0, 70)}`); return s.slice(0, i) + b + s.slice(i + a.length); }, src);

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
/**
 * The smooth light alone, all the galaxy's but the pink clouds', as if there were no dust: how much of it a ray meets; that by where in the dust's layer it lies (from 0, before it, to 1, behind it: so much of
 * the layer's own dust is before it), and by the square of that.
 */
export const SMOOTH_FS = changed(RAYS_FS, ['layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;', 'layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_first; layout(location = 2) out vec4 o_second; uniform float u_long;'], ['Sheet made(vec2 p, float h) {', BARE], LONGER,
  ['o_light = vec4(0.0); o_through = vec4(1.0);', 'o_light = o_first = o_second = vec4(0.0); vec3 m1 = vec3(0.0), m2 = vec3(0.0);'], ['  float b = dot(o, d), c = b * b', '  float on = d.z < 0.0 ? 1.0 : -1.0, b = dot(o, d), c = b * b'],
  ['    L += W * j;', '    vec3 had = L + Y; L += W * j;'],
  ['    T = k0; t += ds; p = q;', '    { vec3 J = L + Y - had; float S = 0.70710678 / max(0.5 * (a.s2 + g.s2), 1e-3), c0 = 0.5 - 0.5 * on * area(e2 * S), c1 = 0.5 - 0.5 * on * area(f2 * S); m1 += J * (0.5 * (c0 + c1)); m2 += J * ((c0 * c0 + c0 * c1 + c1 * c1) / 3.0); }\n    T = k0; t += ds; p = q;'],
  ['  L += T * ((0.5 - b0)', '  vec3 last = L; L += T * ((0.5 - b0)'], ['  Y += max(P, 0.0); o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0))); o_through = vec4(T, 1.0);', '#ifdef OWN\n  m1 += L - last; m2 += L - last;\n#endif\n  o_light = vec4(L + Y, 1.0); o_first = vec4(m1, 1.0); o_second = vec4(m2, 1.0);'],
);

/** From the smooth light's three numbers (m0: all, m1, m2) and the dust's column: what is seen of it. Taken as a part before the layer, one spread through it evenly and one behind it, which have the same three. */
const SEEN = `
vec3 parts_(vec3 x) { return mix((1.0 - exp(-x)) / max(x, vec3(1e-4)), 1.0 - 0.5 * x, lessThan(x, vec3(1e-3))); }
vec3 seen(vec3 m0, vec3 m1, vec3 m2, vec3 x) { vec3 jm = 6.0 * (m1 - m2), jb = 3.0 * m2 - 2.0 * m1; return max(m0 - jm - jb + jm * parts_(x) + jb * exp(-x), 0.0); }
`;
/**
 * From above, every pixel: where its ray goes through the dust's layer, how much dust and glow it meets there (FINE: so many looks at the finer pieces along its way through them, BROAD: at the broad part's
 * wisps, at so many heights in the layer); and what the few rays saw of the smooth light, through that. u_few: the place of the first of them, how far apart they are.
 */
export const FACE_FS = (fine: 1 | 3, broad: 3 | 5): string => `${PHOTO_HEAD}
layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_through;
uniform vec2 u_middle; uniform vec3 u_right, u_up, u_forward, u_target, u_dust, u_rose, u_salmon; uniform float u_focal, u_scale; uniform sampler2D u_m0, u_m1, u_m2; uniform vec4 u_few;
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
void main() {
  vec2 px = gl_FragCoord.xy - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = normalize(u_forward * u_focal + v), s = u_target + v * u_scale;
  vec2 k = ((gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5) / vec2(textureSize(u_m0, 0)); vec3 m0 = textureLod(u_m0, k, 0.0).rgb; o = vec4(m0, 0.0); o_through = vec4(1.0);
  float z = 1.0 / d.z, t = -s.z * z, one = abs(z); vec2 p = s.xy + t * d.xy; t += plane(p) * z; p = s.xy + t * d.xy; if (off(p)) return;
  vec4 b = wideAt(p); t = (b.y - s.z) * z; p = s.xy + t * d.xy; vec2 way = one * d.xy; vec2 all = vec2(0.0);
#ifdef CLOSE
  { float up = d.z < 0.0 ? -1.0 : 1.0;
    ${broad === 3 ? 'for (int i = -1; i < 2; i++) { float u = float(i); vec2 q = p + b.z * u * way; all += wispAt(q, up * u); } all *= b.xw / 3.0;' : 'for (int i = -2; i < 3; i++) { float u = i == 0 ? 0.0 : i * i == 1 ? 0.5244 * float(i) : 0.65 * float(i); vec2 q = p + b.z * u * way; all += textureLod(u_wide, onMap(q), 0.0).xw * wispAt(q, up * u); } all *= 0.2;'} }
#endif
  { vec2 f = stands(p), q = s.xy + (f.x - s.z) * z * d.xy; ${fine === 1 ? 'all += finest(q);' : 'way *= 1.1 * f.y; all += (finest(q - way) + finest(q) + finest(q + way)) / 3.0;'} }
  float g = max(all.y, 0.0), dense = 0.395 * g / max(b.z, 1e-3); vec3 x = max(all.x * one, 0.0) * u_dust;
  o.rgb = seen(m0, textureLod(u_m1, k, 0.0).rgb, textureLod(u_m2, k, 0.0).rgb, x) + g * one * mix(u_rose, u_salmon, dense / (dense + 25.0)) * parts_(x); o_through = vec4(exp(-x), 1.0);
}`;

/** The light of rays some pixels apart, read smoothly between them (Catmull and Rom's curve through four by four of them, by five looks). */
export const BETWEEN_FS = `${PHOTO_HEAD}
uniform sampler2D u_light; uniform vec4 u_few; out vec4 o;
void main() {
  vec2 z = vec2(textureSize(u_light, 0)), y = (gl_FragCoord.xy - u_few.xy) / u_few.zw + 0.5, c = floor(y - 0.5) + 0.5, f = y - c, a = f * (f * (1.0 - 0.5 * f) - 0.5), d = f * f * (0.5 * f - 0.5), b = f * (0.5 + f * (2.0 - 1.5 * f)), m = 1.0 - a - d, s = 1.0 / z, p = (c - 1.0) * s, q = (c + 2.0) * s, n = (c + b / m) * s;
  vec4 v = m.x * m.y * textureLod(u_light, n, 0.0) + m.x * a.y * textureLod(u_light, vec2(n.x, p.y), 0.0) + a.x * m.y * textureLod(u_light, vec2(p.x, n.y), 0.0) + d.x * m.y * textureLod(u_light, vec2(q.x, n.y), 0.0) + m.x * d.y * textureLod(u_light, vec2(n.x, q.y), 0.0);
  o = max(v / (m.x * m.y + m.x * (a.y + d.y) + m.y * (a.x + d.x)), 0.0);
}`;

/** (THREADS: the raised gas is looked up thread by thread along each step, galaxy6-lifted.ts.) */
const SHEET = 'struct Sheet { float c, z, s, c2, z2, s2;', THREADED: readonly [string, string] = [SHEET, `#ifdef THREADS\n${THREADS}#endif\n${SHEET}`];
/**
 * Seen from the side: four places on a ray's way through the disc (o: where it passes what the camera looks at; d: which way it goes), close together where it goes through the layer the dust lies in;
 * and where it comes in and goes out. How much dust a ray has met by each of them is all a star needs to know of what lies before it.
 */
export const KNOTS = `
vec4 knots(vec3 o, vec3 d, out vec2 ends) {
  float a = max(dot(d.xy, d.xy), 1e-3), c = -dot(o.xy, d.xy) / a; vec2 p = o.xy + c * d.xy; ends = c + sqrt(max(361.0 - dot(p, p), 1.0) / a) * vec2(-1.0, 1.0);
  float z = (d.z < 0.0 ? -1.0 : 1.0) * max(abs(d.z), 1e-4); vec2 q = (vec2(-2.5, 2.5) - o.z) / z; q = vec2(min(q.x, q.y), max(q.x, q.y)); ends.x = max(ends.x, min(q.x, ends.y - 1.0)); ends.y = min(ends.y, max(q.y, ends.x + 1.0));
  float w = min(0.3 / abs(z), 0.25 * (ends.y - ends.x)); return clamp(-o.z / z, ends.x + 1.2 * w, ends.y - 1.2 * w) + w * vec4(-1.2, -0.4, 0.4, 1.2);
}
`;
/** From the side: a ray's light (its last number: all the dust on its way), what is left of the light behind it all, and how much dust it had met by four places (KNOTS). It goes as a picture's at rest does, but begins with every ray and in every frame alike, and reads the finer pieces from the flat map. */
export const LOW_FS = (flat: boolean): string => changed(RAYS_FS, ['layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through;', `layout(location = 0) out vec4 o_light; layout(location = 1) out vec4 o_through; layout(location = 2) out vec4 o_before; uniform float u_long;\n${KNOTS}`],
  ['o_light = vec4(0.0); o_through = vec4(1.0);', 'o_light = vec4(0.0); o_through = vec4(1.0); vec4 before = vec4(0.0); o_before = before;'], ['  for (int n = 0; n < MOST; n++) {', '  vec2 ends; vec4 four = knots(o, d, ends);\n  for (int n = 0; n < MOST; n++) {'],
  ['    T = k0; t += ds; p = q;', '    before += rho * clamp(four - t, 0.0, ds); T = k0; t += ds; p = q;'], ['  Y += max(P, 0.0); o_light = vec4(L + Y, dot(Y, vec3(1.0 / 3.0)));', '  Y += max(P, 0.0); o_before = before; o_light = vec4(L + Y, tau);'],
  THREADED, LONGER, ['rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));', '\n#ifdef THREADS\n    rho += threads(p, q - p, ds, t, over, A, B, fract(lot + 0.618034 * float(n)));\n#else\n    rho += lifted(gl_FragCoord.xy / u_picture, t + 0.5 * ds, over, m, 0.5 * (A + B));\n#endif\n'],
  ['  float lot = fract(float(h & 0xffffu) / 65536.0 + u_shift);', '  const float lot = 0.5;'], ...(flat ? FLATLY : []));
