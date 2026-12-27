// Look 6 while the camera moves (D3031): a moving view's light developed as a picture at rest is (galaxy6-photo-tone.ts: the
// same curve, glow, holding back, colours and grain), in six passes in place of sixteen. A card asks for some time for every
// pass however small it is; so the wide things are worked out at an eighth of the size and not at a quarter, two at a time,
// and the colour is softened in the last pass, from the light at half the size.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { changed } from './galaxy6-live-glsl.ts';
import { emptyOf, intoBoth, type Look6, type PhotoJob, type PhotoKind } from './galaxy6-photo.ts';
import { PHOTO_HEAD, WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { DEVELOP, LIGHT, type Printed6, SOFTLY, TONE_FS, toneValues } from './galaxy6-photo-tone.ts';

type Values = Record<string, Value>;
/** All the light is in one picture (u_smooth). */
const ONE: readonly [string, string] = ['vec3 x = max(texelFetch(u_smooth, c, 0).rgb + texelFetch(u_points, c, 0).rgb, 0.0) + u_back * texelFetch(u_sky, c, 0).rgb;', 'vec3 x = max(texelFetch(u_smooth, c, 0).rgb, 0.0);'], LIT = changed(LIGHT, ONE, ['uniform sampler2D u_smooth, u_points, u_sky, u_near, u_far; uniform float u_back;', 'uniform sampler2D u_smooth, u_near, u_far;']);
/** The light at half the size, and its logarithm (the lens's glow in it is that of its own place: it comes after). */
const HALF_FS = `${PHOTO_HEAD}uniform sampler2D u_smooth; uniform vec2 u_glow; uniform vec3 u_gain, u_dark; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_log;
void main() {
  ivec2 c = 2 * ivec2(gl_FragCoord.xy), m = textureSize(u_smooth, 0) - 1; vec4 v[4]; o = vec4(0.0); for (int k = 0; k < 4; k++) { v[k] = max(texelFetch(u_smooth, min(c + ivec2(k & 1, k >> 1), m), 0), 0.0); o += 0.25 * v[k]; }
  float g = u_glow.x + u_glow.y, l = 0.0; for (int k = 0; k < 4; k++) l += log(dot(((1.0 - g) * v[k].rgb + g * o.rgb) * u_gain + u_dark, vec3(1.0 / 3.0)) + 1e-9); o_log = vec4(0.25 * l);
}`;
/** Both at an eighth: the light; the logarithm, a little softly, and the mean of its square. */
const EIGHTH_FS = `${PHOTO_HEAD}uniform sampler2D u_half;${SOFTLY}layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_thin;
void main() {
  vec2 s = 1.0 / vec2(textureSize(u_half, 0)), c = 4.0 * floor(gl_FragCoord.xy); o = o_thin = vec4(0.0);
  for (int k = 0; k < 4; k++) { vec2 p = c + vec2(1.0) + 2.0 * vec2(k & 1, k >> 1); float l = softly(p); o += 0.25 * textureLod(u_half, p * s, 0.0); o_thin += 0.25 * vec4(l, l * l, 0.0, 0.0); }
}`;
/** (The wide things are as wide in the galaxy however large the picture is made: u_size, of the picture at rest.) */
const SIZED = 'uniform float u_size;\n';
/** Means over a square fifteen and a quarter cells wide (one look for two cells beside each other). */
const SQUARED = `
vec2 squared(sampler2D from) {
  vec2 s = 1.0 / vec2(textureSize(from, 0)), a = vec2(0.0); float n = 0.0;
  for (int y = -4; y < 5; y++) for (int x = -4; x < 5; x++) {
    vec2 i = vec2(x, y), k = abs(i), w = vec2(k.x < 0.5 ? 1.0 : k.x > 3.5 ? 1.125 : 2.0, k.y < 0.5 ? 1.0 : k.y > 3.5 ? 1.125 : 2.0), at = sign(i) * vec2(k.x < 0.5 ? 0.0 : k.x > 3.5 ? 7.1111 : 2.0 * k.x - 0.5, k.y < 0.5 ? 0.0 : k.y > 3.5 ? 7.1111 : 2.0 * k.y - 0.5);
    a += w.x * w.y * textureLod(from, (gl_FragCoord.xy + u_size * at) * s, 0.0).xy; n += w.x * w.y;
  }
  return a / n;
}
`;
/** A bell so wide (cells), one look for two cells beside each other: how far off these are, and how much each counts. */
const looks = (wide: number, most: number): Array<readonly [number, number]> => { const g = (k: number): number => Math.exp(-0.5 * (k / wide) ** 2), out: Array<readonly [number, number]> = [[0, 1]]; for (let k = 1; k <= most; k += 2) { const a = g(k), b = k < most ? g(k + 1) : 0, at = k + b / (a + b); out.push([at, a + b], [-at, a + b]); } const all = out.reduce((s, [, w]) => s + w, 0); return out.map(([at, w]) => [at, w / all]); };
const bell = (name: string, wide: number, most: number): string => { const l = looks(wide, most), n = l.length; return `const vec2 ${name}_AT[${n}] = vec2[${n}](${l.map(([at, w]) => `vec2(${at.toFixed(5)}, ${w.toFixed(6)})`).join(', ')});
vec4 ${name}(sampler2D from) { vec2 s = 1.0 / vec2(textureSize(from, 0)); vec4 a = vec4(0.0); for (int y = 0; y < ${n}; y++) for (int x = 0; x < ${n}; x++) a += ${name}_AT[x].y * ${name}_AT[y].y * textureLod(from, (gl_FragCoord.xy + u_size * vec2(${name}_AT[x].x, ${name}_AT[y].x)) * s, 0.0); return a; }
`; };
/** The far glow; and how the edge-keeping mean of the logarithm follows it. */
const WIDE_FS = `${PHOTO_HEAD}uniform sampler2D u_eighth, u_thin; uniform float u_edge;${SIZED}${SQUARED}${bell('far', 1.68, 5)}layout(location = 0) out vec4 o; layout(location = 1) out vec4 o_held;
void main() { o = far(u_eighth); vec2 s = squared(u_thin); float v = max(s.y - s.x * s.x, 0.0), a = v / (v + u_edge); o_held = vec4(a, s.x - a * s.x, 0.0, 0.0); }`;
const HELD_FS = `${PHOTO_HEAD}uniform sampler2D u_held;${SIZED}${SQUARED}out vec4 o; void main() { o = vec4(squared(u_held), 0.0, 0.0); }`;
const NEAR_FS = `${PHOTO_HEAD}uniform sampler2D u_half;${SIZED}${bell('near', 1.42, 4)}out vec4 o; void main() { o = near(u_half); }`;
/** The picture: its curve is laid a second time, over the light at half the size, whose colour it takes but for what stands out of the glow. */
const SWIFT_FS = changed(TONE_FS, [LIGHT, LIT], ['uniform sampler2D u_held;', 'uniform sampler2D u_held, u_half; uniform float u_vivid; uniform vec2 u_own;'], ['p / (4.0 * vec2(textureSize(u_held, 0)))', 'p / (8.0 * vec2(textureSize(u_held, 0)))'],
  ['  x *= exp(-held - ', '  vec3 z = (textureLod(u_half, p / (2.0 * vec2(textureSize(u_half, 0))), 0.0).rgb * (1.0 - u_glow.x - u_glow.y) + lens(p)) * u_gain + u_dark; float less = exp(-held - '], ['log(1.0 + exp((knot - u_knot) / u_knotSoft)));', 'log(1.0 + exp((knot - u_knot) / u_knotSoft))); x *= less; z *= less;'],
  ['  vec3 y = asinh(x / u_knee) / u_stretch; y = mix(y, 0.8 + 0.2 * tanh((y - 0.8) / 0.2), vec3(greaterThan(y, vec3(0.8))));', `  vec3 y = asinh(x / u_knee) / u_stretch, w = asinh(z / u_knee) / u_stretch; y = mix(y, 0.8 + 0.2 * tanh((y - 0.8) / 0.2), vec3(greaterThan(y, vec3(0.8)))); w = mix(w, 0.8 + 0.2 * tanh((w - 0.8) / 0.2), vec3(greaterThan(w, vec3(0.8))));`],
  ['o = vec4(clamp(y + u_noise * (n * sqrt(0.6 + y) + 0.5 * round_(s)), 0.0, 1.0), 1.0);', `y = clamp(y + u_noise * (n * sqrt(0.6 + y) + 0.5 * round_(s)), 0.0, 1.0);
  const vec3 Y = vec3(0.299, 0.587, 0.114); float l = dot(y, Y), m = dot(w, Y); vec2 a = u_vivid * mix(vec2(w.b - m, w.r - m), vec2(y.b - l, y.r - l), smoothstep(u_own.x, u_own.y, l - m)) / vec2(1.772, 1.402);
  o = vec4(clamp(vec3(l + 1.402 * a.y, l - 0.344136 * a.x - 0.714136 * a.y, l + 1.772 * a.x), 0.0, 1.0), 1.0);`]);

/** The programs of it, to be begun before they are asked for. */
export const swiftPrograms = (): Array<readonly [string, string]> => [HALF_FS, EIGHTH_FS, WIDE_FS, HELD_FS, NEAR_FS, SWIFT_FS].map((fs) => [WHOLE_VS, fs] as const);

/** The small pictures of a moving view's developing, for one size. */
export class Swift6 {
  readonly w: number; readonly h: number; private card: Card6; private half: Pic; private logs: Pic; private near: Pic; private eighth: Pic; private thin: Pic; private far: Pic; private how: Pic; private held: Pic;
  constructor(card: Card6, w: number, h: number) {
    const { gl } = card, of = (n: number, f: number): Pic => card.pic(Math.ceil(w / n), Math.ceil(h / n), f, true); this.card = card; this.w = w; this.h = h;
    this.half = of(2, gl.RGBA16F); this.logs = of(2, gl.R16F); this.near = of(2, gl.RGBA16F); this.eighth = of(8, gl.RGBA16F); this.thin = of(8, gl.RGBA16F); this.far = of(8, gl.RGBA16F); this.how = of(8, gl.RGBA16F); this.held = of(8, gl.RGBA16F);
  }
  /** `light`: all of a frame's, the sky's too; `level`, `share`: what the camera is set to; `size`: how large the picture is made, of the one at rest. */
  develop(light: Pic, look: Look6, of: Printed6, { level, share }: { level: number; share: number }, size: number, into: Pic): PhotoJob[] {
    const { card } = this, { gl } = card, v = toneValues({ near: this.near, far: this.far, logs: this.logs, held: this.held, level, share }, look, of), pass = (fs: string, values: Values, weight: number, a: Pic, b?: Pic): PhotoJob => ({ kind: 'tone' as PhotoKind, units: a.w * a.h, step: a.w * a.h, weight, ready: () => card.ahead(WHOLE_VS, fs), draw: () => { const p = card.program(WHOLE_VS, fs); intoBoth(card, a, ...(b ? [b] : [])); card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); } });
    return [
      pass(HALF_FS, { ...v, u_smooth: light }, 8, this.half, this.logs), pass(EIGHTH_FS, { u_half: this.half, u_logs: this.logs }, 20, this.eighth, this.thin),
      pass(WIDE_FS, { u_eighth: this.eighth, u_thin: this.thin, u_edge: DEVELOP.edge, u_size: size }, 130, this.far, this.how), pass(HELD_FS, { u_held: this.how, u_size: size }, 81, this.held), pass(NEAR_FS, { u_half: this.half, u_size: size }, 25, this.near),
      pass(SWIFT_FS, { ...v, u_smooth: light, u_half: this.half, u_vivid: of.print.vivid, u_own: DEVELOP.own }, 22, into),
    ];
  }
  free(): void { this.card.free(this.half, this.logs, this.near, this.eighth, this.thin, this.far, this.how, this.held); }
}
