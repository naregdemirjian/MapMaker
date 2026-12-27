// Look 6 of the galaxies (D3010; the study's `kit5/tone9.py`): the developing, a camera by statements of our own.
//   1 the arms' broad light shows at middle grey (18 % of white: 118 of 255), from any side and for any galaxy
//   2 there light and shade stand 1.35 times as strongly as in truth: between television's 1.2 and slide film's 1.5
//   3 the sky's own faint glow shows at 9 of 255, a little blue
//   4 broad light brighter than half as much again as the arms' is held back just so far that the middle's brightest
//     hundredth comes out at four fifths of white; what is brighter still is held back harder, so that a middle keeps its
//     shape (D3018): only its nucleus and the stars go white
//   5 the colours are true; each of the three goes through the one curve by itself, as in film: milder in the light, pale
//     near white, and dust is brown, not orange
//   6 last, the colour (never the light) is softened a little, as in every camera whose cells see one colour each; but what
//     stands out of the glow, a star, keeps its own (D3018): else every orange giant came out pale
// 1 and 2 give the curve's two numbers: y = asinh(I / k) / a, the stretch astronomers use (Lupton and others 2004), I in
// units of the arms' light. The wide things (the lens's glow, the holding back) are worked out in smaller pictures.
import type { Card6, Pic, Value } from './galaxy6-card.ts';
import { CHANCE, PHOTO_HEAD, WHOLE_VS } from './galaxy6-photo-glsl.ts';
import type { Facts6, Look6, PhotoJob } from './galaxy6-photo.ts';
import { slight, small6 } from './galaxy6-light.ts';
import { PLAIN_PRINT, type Print6 } from './galaxy6-print.ts';

export const DEVELOP = {
  /** Where the holding back begins (the arms' light 1), how softly, how wide its broad light is (pixels), what counts as an edge. */
  from: 1.5, soft: 0.35, wide: 61, edge: 0.25, top: 0.8, burnt: 0.01, least: 0.15,
  /** How fast broad light brighter still may rise (the middle of a galaxy is up to a hundred times as bright as its arms): so that it keeps its shape up to the small cluster in its very middle. */
  last: 0.18,
  /** A small cloud of stars brighter than the top is held back by its own mean light some pixels wide (as a photograph is worked over, D3020): so much of what is over it is left, so softly; the stars in it stand out of it. */
  knots: 0.3, knotSoft: 0.25,
  /** The lens's glow: how much of the light goes 3 pixels wide and 14 pixels wide. */
  glow: [0.07, 0.03] as const, noise: 0.006,
  /** How wide the colour is softened (pixels). (1: the grain of colour in the study's pictures as they were judged, as JPEGs; 2 washed out the small pink clouds.) */
  colour: 1,
  /** By how much a star is lighter than what lies about it (of 1) where it begins to keep its own colour, and where it has all of it. */
  own: [0.04, 0.14] as const,
};

/** The curve's numbers for a print: its knee k and its stretch a, and the light that shows as the sky's grey. */
export interface Curve6 { knee: number; stretch: number; dark: number }
export function curveOf({ grey, contrast, sky }: Pick<Print6, 'grey' | 'contrast' | 'sky'> = PLAIN_PRINT): Curve6 {
  let a = 0.05, b = 60;
  for (let i = 0; i < 60; i++) { const u = (a + b) / 2; if (u / Math.sqrt(1 + u * u) / Math.asinh(u) > contrast / 2.2) a = u; else b = u; }
  const u = (a + b) / 2, stretch = Math.asinh(u) / grey;
  return { knee: 1 / u, stretch, dark: Math.sinh(sky * stretch) / u };
}

/** (D3024) How much faster the light of a small galaxy's burst may rise. */
const BURNS = 0.4;
/** How much a burst in the middle counts at the most for the camera's setting, against all the rest. */
const BURST = 0.3;
/**
 * The arms' own broad light, by which the camera sets itself: the mean of the light's logarithm where the young stars'
 * light is (a galaxy with hardly any: where its light is, no part above the level half its light lies above). `blocks`:
 * the means of 16 by 16 pixels, four numbers each: the light's three colours and the young stars' light. `burst`: which
 * of them show a burst of stars in the middle, by which no camera is set (D3020): they count for less than the disc does.
 * `like` (D3024): how far it is a small galaxy (0 to 1), which has no disc worth the name beside its burst: there that is
 * what the camera is set by, and counts for all it is (by the faint skirts about it, all of it was burnt to one grey); and
 * how far all its births are one burst's. Such a galaxy is exposed longer (`longer`), as its photographs are.
 */
export function armsLight(blocks: Float32Array, burst?: (k: number) => boolean, ringed?: ArrayLike<number>, like: Like6 = USUAL): number {
  if (ringed) return besidesRings(blocks, ringed, burst, like);
  const n = blocks.length >> 2, I = new Float64Array(n);
  let all = 0;
  for (let k = 0; k < n; k++) { I[k] = Math.max((blocks[4 * k] + blocks[4 * k + 1] + blocks[4 * k + 2]) / 3, 0) + 1e-6; all += I[k]; }
  const s = Float64Array.from(I).sort();
  let half = s[n - 1], sum = 0;
  for (let k = n - 1; k >= 0; k--) { sum += s[k]; if (sum >= 0.5 * all) { half = s[k]; break; } }
  let a = 0, b = 0, inA = 0, inB = 0;
  for (let k = 0; k < n; k++) { const y = Math.max(blocks[4 * k + 3], 0) + (0.05 * I[k]) / (1 + I[k] / half); if (burst?.(k)) { inA += y * Math.log(I[k]); inB += y; } else { a += y * Math.log(I[k]); b += y; } }
  if (inB > 0) { const f = Math.min((BURST * b) / inB, 1), g = f + (1 - f) * like.few; a += g * inA; b += g * inB; a -= longer(like, (g * inB) / b) * b; }
  return Math.exp(a / b);
}
/** (D3024) How much longer (its logarithm) a galaxy is exposed, so much of whose young light is a burst's: for the disc about it, or in a small one for its threads of gas; the burst itself burns white. */
const longer = ({ few, blaze }: Like6, burst: number): number => (2.1 * few + 4.4 * (1 - few) * blaze) * burst;
export interface Like6 { few: number; blaze: number }
const USUAL: Like6 = { few: 0, blaze: 0 };

/**
 * The same of a galaxy with rings (D3023; `ringed`: how much of each block they light, 0 to 1): they do not set the
 * exposure, so that by no ring the rest of the galaxy grows darker or brighter; unless there is little else to see.
 */
function besidesRings(blocks: Float32Array, ringed: ArrayLike<number>, burst?: (k: number) => boolean, like: Like6 = USUAL): number {
  const n = blocks.length >> 2, I = Float64Array.from({ length: n }, (_, k) => Math.max((blocks[4 * k] + blocks[4 * k + 1] + blocks[4 * k + 2]) / 3, 0) + 1e-6); let all = 0, on = 0; for (let k = 0; k < n; k++) { all += I[k]; on += ringed[k] * I[k]; }
  const t = Math.min(Math.max((on / all - 0.5) / 0.4, 0), 1), much = 1 - t * t * (3 - 2 * t), w = I.map((_, k) => 1 - much * (1 - (1 - ringed[k]) ** 3)), order = Array.from(I.keys()).sort((a, b) => I[b] - I[a]); let left = 0, sum = 0, half = I[order[0]]; for (let k = 0; k < n; k++) left += w[k] * I[k];
  for (const k of order) { sum += w[k] * I[k]; if (sum >= 0.5 * left) { half = I[k]; break; } }
  let a = 0, b = 0, inA = 0, inB = 0;
  for (let k = 0; k < n; k++) { const y = w[k] * (Math.max(blocks[4 * k + 3], 0) + (0.05 * I[k]) / (1 + I[k] / half)); if (burst?.(k)) { inA += y * Math.log(I[k]); inB += y; } else { a += y * Math.log(I[k]); b += y; } }
  if (inB > 0) { const f = Math.min((BURST * b) / inB, 1), g = f + (1 - f) * like.few; a += g * inA; b += g * inB; a -= longer(like, (g * inB) / b) * b; }
  return Math.exp(a / b);
}

/** How fast the broad light may still rise above the holding back's beginning, for its brightest hundredth to come out right. `broad`: its logarithm all over the picture (every `step`-th number of the list from `first` on). */
export function heldShare(broad: Float32Array, first = 0, step = 1, { knee, stretch }: Curve6 = curveOf(), least: number = DEVELOP.least): number {
  const low = Math.log(0.5), on: number[] = [];
  for (let k = first; k < broad.length; k += step) if (broad[k] > low) on.push(broad[k]);
  if (!on.length) return 1;
  const s = Float32Array.from(on).sort(), at = (s.length - 1) * (1 - DEVELOP.burnt), i = Math.floor(at), most = s[i] + (at - i) * (s[Math.min(i + 1, s.length - 1)] - s[i]);
  const from = Math.log(DEVELOP.from), top = Math.log(knee * Math.sinh(DEVELOP.top * stretch));
  return most > top ? Math.min(Math.max((top - from) / Math.max(most - from, 1e-3), least), 1) : 1;
}

/** The broad light (its logarithm) that comes out at `top` when it is so held back. */
const highest = (share: number, { knee, stretch }: Curve6): number => { const from = Math.log(DEVELOP.from); return from + (Math.log(knee * Math.sinh(DEVELOP.top * stretch)) - from) / share; };

/** The light of a pixel, the camera set: what came in, spread a little by the lens, over the sky's own faint glow. */
export const LIGHT = `
uniform sampler2D u_smooth, u_points, u_sky, u_near, u_far; uniform float u_back; uniform vec2 u_glow; uniform vec3 u_gain, u_dark;
vec3 lens(vec2 p) { return u_glow.x * textureLod(u_near, p / (2.0 * vec2(textureSize(u_near, 0))), 0.0).rgb + u_glow.y * textureLod(u_far, p / (8.0 * vec2(textureSize(u_far, 0))), 0.0).rgb; }
vec3 light(ivec2 c, vec3 spread) { vec3 x = max(texelFetch(u_smooth, c, 0).rgb + texelFetch(u_points, c, 0).rgb, 0.0) + u_back * texelFetch(u_sky, c, 0).rgb; return ((1.0 - u_glow.x - u_glow.y) * x + spread) * u_gain + u_dark; }
`;
/** The logarithm of the light, a little softly (1.5 pixels), from its picture at half the size; p: a place in that picture. */
export const SOFTLY = `
uniform sampler2D u_logs;
float softly(vec2 p) { vec2 s = 1.0 / vec2(textureSize(u_logs, 0)); float o = 0.577; return 0.25 * (textureLod(u_logs, (p + vec2(o, o)) * s, 0.0).x + textureLod(u_logs, (p + vec2(-o, o)) * s, 0.0).x + textureLod(u_logs, (p + vec2(o, -o)) * s, 0.0).x + textureLod(u_logs, (p - vec2(o, o)) * s, 0.0).x); }
`;
const OUT = 'out vec4 o;\n';
/** The means of 16 by 16 pixels of the light (without the sky), and of the young stars' share of it. */
const BLOCKS_FS = `${PHOTO_HEAD}uniform sampler2D u_smooth, u_points; ${OUT}
void main() { vec2 s = 1.0 / vec2(textureSize(u_smooth, 0)), c = 16.0 * floor(gl_FragCoord.xy); o = vec4(0.0); for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) { vec2 p = (c + 2.0 * vec2(i, j) + 1.0) * s; o += textureLod(u_smooth, p, 0.0) + textureLod(u_points, p, 0.0); } o /= 64.0; }`;
/** All the light at half the size; the young stars' part of it. */
const HALF_FS = `${PHOTO_HEAD}uniform sampler2D u_smooth, u_points, u_sky; uniform float u_back; ${OUT}
void main() { vec2 p = 2.0 * gl_FragCoord.xy / vec2(textureSize(u_smooth, 0)); vec4 a = textureLod(u_smooth, p, 0.0) + textureLod(u_points, p, 0.0); o = max(a, 0.0) + vec4(u_back * textureLod(u_sky, p, 0.0).rgb, 0.0); }`;
/** A picture at a quarter of its size. */
const QUARTER_FS = `${PHOTO_HEAD}uniform sampler2D u_from; ${OUT}
void main() { vec2 s = 1.0 / vec2(textureSize(u_from, 0)), c = 4.0 * floor(gl_FragCoord.xy); o = 0.25 * (textureLod(u_from, (c + 1.0) * s, 0.0) + textureLod(u_from, (c + vec2(3.0, 1.0)) * s, 0.0) + textureLod(u_from, (c + vec2(1.0, 3.0)) * s, 0.0) + textureLod(u_from, (c + 3.0) * s, 0.0)); }`;
/** Softened by a bell (u_wide: its width), along one way. */
const BELL_FS = `${PHOTO_HEAD}uniform sampler2D u_from; uniform ivec2 u_way; uniform float u_wide; ${OUT}
void main() { ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(u_from, 0) - 1; float n = 0.0; o = vec4(0.0); for (int k = -5; k < 6; k++) { float w = exp(-0.5 * float(k * k) / (u_wide * u_wide)); o += w * texelFetch(u_from, clamp(c + k * u_way, ivec2(0), m), 0); n += w; } o /= n; }`;
/** The logarithm of the light at half the size. */
const LOGS_FS = `${PHOTO_HEAD}${LIGHT}${OUT}
void main() { ivec2 c = 2 * ivec2(gl_FragCoord.xy), m = textureSize(u_smooth, 0) - 1; vec3 s = lens(vec2(c) + 1.0); float l = 0.0; for (int k = 0; k < 4; k++) l += log(dot(light(min(c + ivec2(k & 1, k >> 1), m), s), vec3(1.0 / 3.0)) + 1e-9); o = vec4(0.25 * l); }`;
/** Every second one of those along both ways, softly. */
const THIN_FS = `${PHOTO_HEAD}${SOFTLY}${OUT}
void main() { float l = softly(2.0 * gl_FragCoord.xy - 0.5); o = vec4(l, l * l, 0.0, 0.0); }`;
/** Means over a square 61 cells of the half picture wide, along one way. u_what 1: of the first two numbers; 2: and from them how the edge-keeping mean follows the light (the guided filter: He and others 2010); 3: and the broad light itself. */
const SQUARE_FS = `${PHOTO_HEAD}uniform sampler2D u_from, u_thin; uniform ivec2 u_way; uniform int u_what; uniform float u_edge; ${OUT}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(u_from, 0) - 1; vec2 s = vec2(0.0); for (int k = -15; k < 16; k++) s += (abs(k) == 15 ? 0.75 : 1.0) * texelFetch(u_from, clamp(c + k * u_way, ivec2(0), m), 0).xy; s /= 30.5;
  if (u_what == 2) { float v = max(s.y - s.x * s.x, 0.0), a = v / (v + u_edge); s = vec2(a, s.x - a * s.x); }
  o = vec4(s, u_what == 3 ? s.x * texelFetch(u_thin, c, 0).x + s.y : 0.0, 0.0);
}`;
/** The picture. */
export const TONE_FS = `${PHOTO_HEAD}${CHANCE}${LIGHT}${SOFTLY}
uniform sampler2D u_held; uniform float u_knot, u_knots, u_knotSoft, u_share, u_from, u_high, u_last, u_softly, u_knee, u_stretch, u_noise; uniform vec2 u_part; uniform vec3 u_to; uniform uint u_lot; ${OUT}
void main() {
  // (u_part: the corner of this part in the whole picture; u_to: from here to the picture the wide things were worked out in)
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 p = gl_FragCoord.xy * u_to.x + u_to.yz; vec3 x = light(c, lens(p)); vec2 h = textureLod(u_held, p / (4.0 * vec2(textureSize(u_held, 0))), 0.0).xy;
  // (no pixel is held back for more light than twice its own: one that only lies beside a star stood out black)
  float broad = min(h.x * softly(0.5 * p) + h.y, log(dot(x, vec3(1.0 / 3.0)) + 1e-9) + 0.7);
  float held = u_softly * ((1.0 - u_share) * log(1.0 + exp((broad - u_from) / u_softly)) + max(u_share - u_last, 0.0) * log(1.0 + exp((broad - u_high) / u_softly)));
  // (clouds of the young alone: neither the galaxy's middle nor a star before it)
  vec4 about = textureLod(u_near, p / (2.0 * vec2(textureSize(u_near, 0))), 0.0); float young = smoothstep(0.25, 0.65, 3.0 * about.a / max(dot(about.rgb, vec3(1.0)), 1e-12));
  float knot = min(log(dot(about.rgb * u_gain + u_dark, vec3(1.0 / 3.0)) + 1e-9), log(dot(x, vec3(1.0 / 3.0)) + 1e-9) + 0.5) - held;
  x *= exp(-held - (1.0 - u_knots) * young * u_knotSoft * log(1.0 + exp((knot - u_knot) / u_knotSoft)));
  vec3 y = asinh(x / u_knee) / u_stretch; y = mix(y, 0.8 + 0.2 * tanh((y - 0.8) / 0.2), vec3(greaterThan(y, vec3(0.8))));
  c += ivec2(u_part); uint s = hsh(c.x, c.y, 5, u_lot); vec3 n = vec3(round_(s), round_(s), round_(s)); o = vec4(clamp(y + u_noise * (n * sqrt(0.6 + y) + 0.5 * round_(s)), 0.0, 1.0), 1.0);
}`;
/** Its colour alone, at half the size: how much bluer and how much redder than its light; and the light. */
const COLOUR_FS = `${PHOTO_HEAD}uniform sampler2D u_from; ${OUT}
void main() { vec3 c = textureLod(u_from, 2.0 * gl_FragCoord.xy / vec2(textureSize(u_from, 0)), 0.0).rgb; float y = dot(c, vec3(0.299, 0.587, 0.114)); o = vec4((c.b - y) / 1.772, (c.r - y) / 1.402, y, 0.0); }`;
/** The picture's light with its softened colour. */
const SOFTENED_FS = `${PHOTO_HEAD}uniform sampler2D u_from, u_colour; uniform float u_wide, u_vivid; uniform vec2 u_own; ${OUT}
void main() {
  vec3 x = texelFetch(u_from, ivec2(gl_FragCoord.xy), 0).rgb; float y = dot(x, vec3(0.299, 0.587, 0.114)); vec2 p = 0.5 * gl_FragCoord.xy, s = 1.0 / vec2(textureSize(u_colour, 0));
  vec3 m = 0.25 * (textureLod(u_colour, (p + u_wide) * s, 0.0).xyz + textureLod(u_colour, (p - u_wide) * s, 0.0).xyz + textureLod(u_colour, (p + vec2(u_wide, -u_wide)) * s, 0.0).xyz + textureLod(u_colour, (p + vec2(-u_wide, u_wide)) * s, 0.0).xyz);
  vec2 c = u_vivid * mix(m.xy, vec2(x.b - y, x.r - y) / vec2(1.772, 1.402), smoothstep(u_own.x, u_own.y, y - m.z));
  o = vec4(clamp(vec3(y + 1.402 * c.y, y - 0.344136 * c.x - 0.714136 * c.y, y + 1.772 * c.x), 0.0, 1.0), 1.0);
}`;

/** The programs of the developing, to be begun before they are asked for. */
export const tonePrograms = (): Array<readonly [string, string]> => [HALF_FS, QUARTER_FS, BELL_FS, LOGS_FS, THIN_FS, SQUARE_FS, TONE_FS, COLOUR_FS, SOFTENED_FS].map((fs) => [WHOLE_VS, fs] as const);

/** The pictures a developing begins with: the smooth light and the points (both with the young stars' light as the fourth number), and the sky. */
export interface Exposed6 { smooth: Pic; points: Pic; sky: Pic }
type Values = Record<string, Value>;
/** The wide things of a picture, worked out from all of it: the lens's glow, the light's logarithm, how the broad light follows it; and what the camera set itself to. */
export interface Wide6 { near: Pic; far: Pic; logs: Pic; held: Pic; level: number; share: number }
/** The light as the camera takes it. */
export type Printed6 = Pick<Facts6, 'lot' | 'print' | 'unit' | 'blaze'>;
/** How fast light may rise at the least above where it is held back: (D3024) faster where the camera is set for the thin gas about a small galaxy's burst, whose body burns white. */
const leastOf = ({ unit, blaze = 0 }: Printed6): number => DEVELOP.least + BURNS * slight(unit) * blaze;
/** (D3024) The sky about a small faint galaxy is no brighter than about any other, however long it is exposed: it came out as a crowd of great burnt stars, its galaxy lost among them. */
export const skyOf = (look: Look6, level: number, unit: number): number => { const s = small6(unit); return s > 0 ? look.background * Math.min(level, 1) ** s : look.background; };
const lensValues = (w: Wide6, look: Look6, { print, unit }: Printed6): Values => { const [r, g, b] = print.skyColour, dark = (3 * curveOf(print).dark) / (r + g + b); return { u_near: w.near, u_far: w.far, u_back: skyOf(look, w.level, unit), u_gain: print.balance.map((c) => (c * look.exposure) / w.level), u_glow: DEVELOP.glow.map((v) => v * look.glow), u_dark: [r * dark, g * dark, b * dark] }; };
const lightValues = (x: Exposed6, w: Wide6, look: Look6, of: Printed6): Values => ({ u_smooth: x.smooth, u_points: x.points, u_sky: x.sky, ...lensValues(w, look, of) });
/** How a picture is finished: how wide its colour is softened (pixels; under 1: not at all), how much of the camera's noise it has; a part of a larger one: its corner there, and where its pixels lie in the picture of the wide things (so many of that one's to one of its own, and its corner there). */
export interface Finish6 { colour?: number; grain?: number; part?: readonly [number, number]; to?: readonly [number, number, number] }
/** What the curve and the noise go by. */
export const toneValues = (w: Wide6, look: Look6, of: Printed6, o: Finish6 = {}): Values => { const D = DEVELOP, film = curveOf(of.print); return { ...lensValues(w, look, of), u_logs: w.logs, u_held: w.held, u_share: w.share, u_from: Math.log(D.from), u_high: highest(w.share, film), u_last: D.last, u_knot: Math.log(film.knee * Math.sinh(D.top * film.stretch)), u_knots: D.knots + (1 - D.knots) * 0.8 * slight(of.unit) * (of.blaze ?? 0), u_knotSoft: D.knotSoft, u_softly: D.soft, u_knee: film.knee, u_stretch: film.stretch, u_noise: D.noise * (o.grain ?? 1), u_part: o.part ?? [0, 0], u_to: o.to ?? [1, 0, 0], u_lot: 1000 * of.lot + 820 }; };
/** The last of the developing, which each part of a large picture has for itself: the curve and the noise, then the colour softened. */
function finishJobs(card: Card6, x: Exposed6, wide: () => Wide6, into: { picture: Pic; plain: Pic; colour: Pic }, look: Look6, of: Printed6, o: Finish6): PhotoJob[] {
  const D = DEVELOP, soft = o.colour ?? D.colour, pass = (to: Pic, fs: string, values: () => Values, weight: number): PhotoJob => card.pass('tone', to, WHOLE_VS, fs, values, weight);
  return [
    pass(soft >= 1 ? into.plain : into.picture, TONE_FS, () => { const w = wide(); return { ...lightValues(x, w, look, of), ...toneValues(w, look, of, o) }; }, 14),
    ...(soft >= 1 ? [pass(into.colour, COLOUR_FS, () => ({ u_from: into.plain }), 2), pass(into.picture, SOFTENED_FS, () => ({ u_from: into.plain, u_colour: into.colour, u_wide: Math.sqrt(Math.max((soft * soft - 0.25) / 4 - 1 / 6, 0)), u_vivid: of.print.vivid, u_own: D.own }), 4)] : []),
  ];
}
/** A part of a large picture developed: by the wide things of the whole. */
export class Part6 {
  readonly picture: Pic; readonly plain: Pic; readonly colour: Pic; private card: Card6;
  constructor(card: Card6, w: number, h: number) { const gl = card.gl; this.card = card; this.picture = card.pic(w, h, gl.RGBA8, false); this.plain = card.pic(w, h, gl.RGBA8, true); this.colour = card.pic(Math.ceil(w / 2), Math.ceil(h / 2), gl.RGBA16F, true); }
  develop(x: Exposed6, wide: Wide6, look: Look6, of: Printed6, o: Finish6): PhotoJob[] { return finishJobs(this.card, x, () => wide, this, look, of, o); }
  free(): void { this.card.free(this.picture, this.plain, this.colour); }
}
/** One picture's developing: its small pictures, and what the camera set itself to. */
export class Tone6 {
  /** The arms' broad light in the last picture measured, and how fast light rises above where it is held back. */
  level = 0; share = 1;
  /** The finished picture (8 bits a colour). */
  readonly picture: Pic;
  private card: Card6; private plain: Pic; private blocks: Pic; readonly near: Pic; private near2: Pic; readonly far: Pic; private far2: Pic; readonly logs: Pic; private thin: Pic; private square: Pic; readonly held: Pic; private colour: Pic;
  constructor(card: Card6, w: number, h: number) {
    const gl = card.gl, of = (n: number, f: number, smooth: boolean): Pic => card.pic(Math.ceil(w / n), Math.ceil(h / n), f, smooth);
    this.card = card; this.picture = of(1, gl.RGBA8, false); this.plain = of(1, gl.RGBA8, true);
    this.blocks = card.pic(Math.max(Math.floor(w / 16), 1), Math.max(Math.floor(h / 16), 1), gl.RGBA32F, false);
    this.near = of(2, gl.RGBA16F, true); this.near2 = of(2, gl.RGBA16F, false); this.far = of(8, gl.RGBA16F, true); this.far2 = of(8, gl.RGBA16F, false);
    this.logs = of(2, gl.R16F, true); this.thin = of(4, gl.RGBA32F, false); this.square = of(4, gl.RGBA32F, false); this.held = of(4, gl.RGBA16F, true); this.colour = of(2, gl.RGBA16F, true);
  }
  private pass(into: Pic, fs: string, values: () => Record<string, Value>, weight: number): PhotoJob { return this.card.pass('tone', into, WHOLE_VS, fs, values, weight); }
  /** Brings a small picture's numbers back without holding the card up. */
  private back(p: Pic, then: (a: Float32Array) => void): PhotoJob[] { return this.card.back(p, then).map((j) => ({ ...j, kind: 'tone' })); }

  /** The camera sets itself: by the arms' broad light. */
  measure(x: Exposed6): PhotoJob[] {
    return [this.pass(this.blocks, BLOCKS_FS, () => ({ u_smooth: x.smooth, u_points: x.points }), 100), ...this.back(this.blocks, (a) => { this.level = armsLight(a); })];
  }
  /** Develops (`into`: the finished picture there and not into its own, D3031). */
  develop(x: Exposed6, look: Look6, of: Printed6, o: Finish6 = {}, into = this.picture): PhotoJob[] {
    const D = DEVELOP;
    const bell = (from: Pic, into: Pic, way: readonly [number, number], width: number): PhotoJob => this.pass(into, BELL_FS, () => ({ u_from: from, u_way: way, u_wide: width }), 6);
    const square = (from: Pic, into: Pic, way: readonly [number, number], what: number): PhotoJob => this.pass(into, SQUARE_FS, () => ({ u_from: from, u_thin: this.thin, u_way: way, u_what: what, u_edge: D.edge }), 14);
    return [
      // the lens's glow, 3 and 14 pixels wide: what the cells of the smaller pictures do not soften already is done by a bell
      this.pass(this.near, HALF_FS, () => ({ u_smooth: x.smooth, u_points: x.points, u_sky: x.sky, u_back: skyOf(look, this.level, of.unit) }), 3), this.pass(this.far, QUARTER_FS, () => ({ u_from: this.near }), 3),
      bell(this.near, this.near2, [1, 0], 1.42), bell(this.near2, this.near, [0, 1], 1.42), bell(this.far, this.far2, [1, 0], 1.68), bell(this.far2, this.far, [0, 1], 1.68),
      // the broad light, edges kept
      this.pass(this.logs, LOGS_FS, () => lightValues(x, this, look, of), 8), this.pass(this.thin, THIN_FS, () => ({ u_logs: this.logs }), 3),
      square(this.thin, this.square, [1, 0], 1), square(this.square, this.held, [0, 1], 2), square(this.held, this.square, [1, 0], 1), square(this.square, this.held, [0, 1], 3),
      ...this.back(this.held, (a) => { this.share = heldShare(a, 2, 4, curveOf(of.print), leastOf(of)); }),
      ...finishJobs(this.card, x, () => this, { picture: into, plain: this.plain, colour: this.colour }, look, of, o),
    ];
  }
  free(): void { this.card.free(this.picture, this.plain, this.blocks, this.near, this.near2, this.far, this.far2, this.logs, this.thin, this.square, this.held, this.colour); }
}
