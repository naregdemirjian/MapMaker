// Look 6 of the galaxies (D3020): the soft picture's galaxy, for the studio while a dial moves. It is the galaxy out of
// focus: from the same foundation, by the same laws, but nothing of it is worked out one by one. The gas is carried by the
// great flows alone and has broad lanes without threads; the young light is what is to be expected of the births (where
// they fall, how old they are, how far the turning has carried them since), without a single cluster. What comes out is a
// `Made6` as the draft's and the finished galaxy's, so that the same camera, lens and developing take its pictures.
import type { Card6, MakeJob, MakeKind, Pic, Value } from './galaxy6-card.ts';
import { AGES, freed, manyIn, mixedIn, ringOf, STAYED, usually } from './galaxy6-births.ts';
import { keptFields, several, soften } from './galaxy6-fields.ts';
import { flowsOf, SPIN } from './galaxy6-flow.ts';
import type { Foundation6 } from './galaxy6-foundation.ts';
import { FULL_VS, HEAD, LAID, NOISE, PAST_MAP, TOLD } from './galaxy6-glsl.ts';
import { AGES_LIT, along, clusterLight, faintestYoung, farther, LINE, lineSeen, slight, SUNS, thinFar, THIN_FULL } from './galaxy6-light.ts';
import * as M from './galaxy6-make.ts';
import { type Bare6, Staged6, type Maps6 } from './galaxy6-making.ts';
import { youngShare } from './galaxy6-photo-stars.ts';
import { EXT, type Make6 } from './galaxy6-settings.ts';
import { areaOf, bornIn, LEVEL6, type Laid6 } from './galaxy6-touches.ts';
import { LEFT_FS, STARRIEST, STARRY_FS, THICK_FS } from './galaxy6-touches-glsl.ts';
import { keptMap, lainMap, olderJobs, paintsOf, squaresJob, wantedValues } from './galaxy6-touches-make.ts';

/** How finely the soft galaxy is made: cells a side of its foundation, of its gas, of its light (a power of two). */
export interface Fine6Soft { ground: number; gas: number; lights: number }
export const SOFT: Fine6Soft = { ground: 256, gas: 384, lights: 256 };

/**
 * The gas stands in threads, which let more light through between them than the same gas spread out evenly would: how
 * unevenly (the square of its spread over its mean, within some hundred parsecs), as measured on finished galaxies.
 */
const THREADED = 0.4;
/** The middle of the thrown and the thin light's laws (galaxy6-make.ts, `hazeJobs`), as shares of what they are on the mean over the map: measured on finished galaxies. */
const FULL = 1.2, HALF = 2.2;
/** (D3024) The same of a small galaxy, whose births lie in few places and its gas in threads (the second: solar masses a square parsec), as measured on the ragged one and the compact dwarf. */
const FEW_FULL = 1.4, FEW_HALF = 9;
/** The thin glow's measure where nearly all stars are born in the middle, against its light's mean (hazeJobs in galaxy6-make.ts measures it). */
const crowded = (s: Make6): number => (M.CROWDED * THIN_FULL * s.births.born[0] ** 2 * (2 * EXT) ** 2) / (4 * Math.PI * (0.8 * s.births.core ** 2 + (0.5 / s.unit) ** 2));
/** Gas that glows half as strongly as it could (solar masses a square parsec). */
const DENSE = 10;
/** The mean mass of a cluster (their law: as many light ones as heavy ones for each doubling, from 1 to the heaviest). */
const meanMass = (heavy: number): number => Math.log(heavy) / (1 - 1 / heavy);

/** What the soft light asks of the processor beside the foundation: how unevenly births fall (ten groups' fields, that hang on the lot alone; four to a map, half numbers or whole), and what counts as many of them. */
export interface SoftLot6 { lot: number; uneven: Array<Float32Array | Uint16Array> }
const FIELDS = 256;
/** The ten groups' fields of a lot. */
export function softLot(lot: number): Float32Array[] {
  const l = lot * 1000, wave = several([0.45, 0.3], [0.6, 1], [0.66, 3]), out = [0, 1, 2].map(() => new Float32Array(FIELDS * FIELDS * 4));
  for (let g = 0; g < AGES.length - 1; g++) { const a = keptFields(FIELDS, l + 2003 + 10 * (g >> 1), wave, wave)[g & 1], b = out[g >> 2]; for (let c = 0; c < a.length; c++) b[c * 4 + (g & 3)] = a[c]; }
  return out;
}
/** Where births hold themselves in (galaxy6-births.ts, `expected`), from the foundation's own gas. */
export function softTop(s: Make6, f: Pick<Foundation6, 'plan' | 'more'>): number {
  const n = Math.round(Math.sqrt(f.plan.length / 4)), few = Math.min(256, n), k = n / few, w = new Float32Array(few * few);
  for (let j = 0; j < few; j++) for (let i = 0; i < few; i++) { let v = 0; for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) { const c = 4 * ((j * k + y) * n + i * k + x); if (f.plan[c] > 0 && f.more[c + 2] > 0) v += f.plan[c] ** s.births.power * f.more[c + 2]; } w[j * few + i] = v / (k * k); }
  return s.births.hold * usually(soften(w, few, (0.45 * few) / (2 * EXT)));
}

/** The most ages at which the births' light is added up. */
const TIMES = 28;
/** How freely births are to be expected, four groups of ages at a time. */
const EXPECT_FS = `${HEAD}
uniform sampler2D u_col, u_more, u_uneven, u_broad; uniform float u_power, u_top; uniform vec2 u_freed; uniform vec4 u_apart, u_mixed; out vec4 o;
void main() {
  vec2 k = gl_FragCoord.xy / vec2(textureSize(u_uneven, 0)), x = k * 40.0 - 20.0; float p = pow(max(textureLod(u_col, k, 0.0).x, 0.0), u_power) * max(textureLod(u_more, k, 0.0).z, 0.0) / u_top, b = textureLod(u_broad, k, 0.0).x / (1.0 + u_freed.x * exp(-dot(x, x) / u_freed.y));
  vec4 v = u_apart * texelFetch(u_uneven, ivec2(gl_FragCoord.xy), 0);          // (how much chance alone heaps up; of the older no more than so much: galaxy6-births.ts, mixedIn)
  o = p / sqrt(1.0 + b * b) * exp(mix(v, 2.0 - 1.0 / max(v, vec4(1.0)), u_mixed * step(1.0, v)));
}`;
/** That before anything holds it in: to be blurred. */
const FREE_FS = `${HEAD}
uniform sampler2D u_col, u_more; uniform vec2 u_size; uniform float u_power, u_top; out vec4 o;
void main() { vec2 k = gl_FragCoord.xy / u_size; o = vec4(pow(max(textureLod(u_col, k, 0.0).x, 0.0), u_power) * max(textureLod(u_more, k, 0.0).z, 0.0) / u_top); }`;
/**
 * The young as they are to be expected: their light; the newborn, by how much they make the gas glow (only where, not how
 * much; and again, thinning out as their light does); the holes the young blow. Every age's births are looked up where they were born: the turning and the arms' pattern
 * have carried them on since (as galaxy6-births.ts, `groupBorn`), some further than others, and apart (a coarser level of the map).
 */
const YOUNG = (extra: boolean): string => `${HEAD}
precision highp sampler2DArray;
uniform sampler2DArray u_expect; uniform sampler2D u_col; uniform float u_dense; uniform int u_times; uniform vec4 u_time[${TIMES}]; uniform vec3 u_give[${TIMES}]; uniform float u_cross, u_last; uniform vec3 u_counts; uniform vec2 u_size;${extra ? ` uniform vec3 u_extra[${TIMES}];` : ''} out vec4 o;
void main() {
  vec2 x = gl_FragCoord.xy / u_size * 40.0 - 20.0; float r = length(x); vec3 s = vec3(0.0)${extra ? ', hand = vec3(0.0)' : ''}; o = vec4(0.0); if (r > 20.0) return;
  // (u_time: the group, the age, the level of the map, how much further on the pattern has gone; u_give: what a map's mean of it gives of each)
  for (int n = 0; n < u_times; n++) {
    int g = int(u_time[n].x); float a = -(u_cross / max(r, 2.0) * u_time[n].y + u_time[n].w), c = cos(a), q = sin(a);
    vec3 at = vec3((vec2(c * x.x - q * x.y, q * x.x + c * x.y) + 20.0) / 40.0, float(g >> 2));
    s += u_give[n] * textureLod(u_expect, at, u_time[n].z)[g & 3] / max(textureLod(u_expect, at, u_last)[g & 3], 1e-9);${extra ? `
    // (what is born by an amount of its own, and stays where it was born: in the rings; in what is painted by hand: D3023)
    vec3 k = vec3(gl_FragCoord.xy / u_size, 3.0); s += u_give[n] * u_extra[n].x * textureLod(u_expect, k, u_time[n].z).x; hand += u_give[n] * dot(u_extra[n].yz, textureLod(u_expect, k, 0.0).yz);` : ''}
  }
  // (thin gas hardly glows: its glow goes as its density squared)
  float d = textureLod(u_col, gl_FragCoord.xy / u_size, 0.0).x / u_dense; s.y *= d * d / (1.0 + d * d);
  float e = clamp((u_counts.x - r) / u_counts.y, 0.0, 1.0), w = e * e * (3.0 - 2.0 * e) * u_counts.z; o = vec4(s.xyz * vec3(w, 1.0, 1.0), s.y * w);${extra ? `
  // (what is painted shines as far out as the map goes)
  hand *= 1.0 - smoothstep(${PAST_MAP[0].toFixed(1)}, ${PAST_MAP[1].toFixed(1)}, r); hand.y *= d * d / (1.0 + d * d); o = min(o + vec4(hand.x * u_counts.z, hand.yz, hand.y * u_counts.z), 6e4);` : ''}
}`;
const YOUNG_FS = YOUNG(false), YOUNG_MORE_FS = YOUNG(true);
/** The births of a galaxy's rings, as they are to be expected. */
const RINGED_FS = `${HEAD}
uniform sampler2D u_born; uniform vec2 u_size; out vec4 o;
void main() { o = vec4(textureLod(u_born, gl_FragCoord.xy / u_size, 0.0).x, 0.0, 0.0, 1.0); }`;
/**
 * The gas picture: the dust's column with the holes the young have blown, and as threads would let the light through; the
 * height and the depth of the four bells it stands in (the cold sheet, the three leaves of the diffuse gas: GAS_FS adds
 * them up over many heights, here their means do); the newborn's glow.
 */
const DUST_FS = `${HEAD}${NOISE}${LAID}${TOLD}
precision highp sampler2DArray;
uniform sampler2D u_col; uniform sampler2DArray u_young; uniform vec3 u_leaf, u_leaves; uniform vec2 u_size; uniform float u_deep, u_threaded, u_glow, u_last; out vec4 o;
void main() {
  vec2 k = gl_FragCoord.xy / u_size, x = k * 40.0 - 20.0; float R = length(x); o = vec4(0.0, 0.0, 0.05 * u_ly, 0.0); if (R > 20.0) return;
  vec4 sh = textureLod(u_sheet, k, 0.0), mo = textureLod(u_more, k, 0.0), y = textureLod(u_young, vec3(k, 0.0), 0.0), m = textureLod(u_young, vec3(k, 0.0), u_last); float q = diffuse(x, mo.y);
  vec4 c = vec4(1.0 - q, q * u_leaves), z = vec4(0.0, sh.z + sh.w * u_leaf - sh.x), t = vec4(u_deep, vec3(max(0.42 * sh.w, 0.008))); float all = dot(c, vec4(1.0)), mid = dot(c, z) / all;
  float C = textureLod(u_col, k, 0.0).x * all * u_kappa * richness(R, mo.x) * hollowed(y.z / max(u_hole, 1e-6), 1.0, R);
  o = vec4(log(1.0 + u_threaded * C) / u_threaded, (sh.x + mid + warped(x, R)) * u_ly, sqrt(max(dot(c, t * t + z * z) / all - mid * mid, 1e-5)) * u_ly, u_glow * y.y * m.w / max(m.y * m.y, 1e-12));
}`;
/**
 * Hydrogen's thin glow before it is brought to its amount (beside the young light): by the light of the newborn round about
 * and the dust. `KEPT`: with less of it where dust is painted in a galaxy with few metals (galaxy6-touches-glsl.ts, KEPT_FS);
 * `LAIN`: measured, where Star birth is painted, against the gas laid there too, the galaxy's own by itself (galaxy6-glsl.ts); `HAND`: by as much of the
 * newborn as is put in by hand only where their light comes from near (galaxy6-make.ts, `hazeJobs`); `SLIGHT`: in a small galaxy
 * by the law of its threads (galaxy6-glsl.ts, `alight`: D3024).
 */
const THIN_FS = `${HEAD}
precision highp sampler2DArray;
uniform sampler2D u_gas; uniform sampler2DArray u_young; uniform vec2 u_far; uniform float u_last, u_full, u_half; out vec4 o;
#ifdef KEPT
uniform sampler2D u_kept;
#define HELD_BACK * pow(textureLod(u_kept, k, 0.0).x, 3.0)
#else
#define HELD_BACK
#endif
#ifdef LAIN
${NOISE}${LAID}${TOLD}uniform sampler2D u_lain, u_own;
#endif
#ifdef HAND
uniform float u_hand;
#endif
#ifdef SLIGHT
uniform float u_slight;
float shines(float g, float d) { float q = g / u_full, n = d / u_half; n *= n; return mix(g / (g + u_full) * d / (d + u_half), q * n / (q + n + 1e-9), u_slight); }
#endif
void main() {
  vec2 k = gl_FragCoord.xy / vec2(textureSize(u_young, 0).xy); vec3 p = vec3(k, 0.0); float m = max(textureLod(u_young, p, u_last).y, 1e-12), n = textureLod(u_young, p, u_far.x).y, f = textureLod(u_young, p, u_far.y).y, g = 0.5 * (n + f) / m, d = textureLod(u_gas, k, 0.0).x, w = 1.0;
#ifdef LAIN
  float own = min(textureLod(u_own, k, 0.0).x, d);
  w = (d + u_half) * max(1.0 / (d + u_half + textureLod(u_lain, k, 0.0).x * u_kappa * richness(length(k * 40.0 - 20.0), textureLod(u_more, k, 0.0).x)), 0.5 * own / ((own + u_half) * (d + 1e-9)));
#endif
#ifdef HAND
  n = min(2.0 * n / (n + f + 1e-12), 1.0); w *= 1.0 - u_hand * (1.0 - n * n * (3.0 - 2.0 * n));
#endif
#ifdef SLIGHT
  o = vec4(textureLod(u_young, p, 0.0).x, shines(g, d) HELD_BACK, textureLod(u_young, p, u_last).w / m, w);
#else
  o = vec4(textureLod(u_young, p, 0.0).x, g / (g + u_full) HELD_BACK * d / (d + u_half), textureLod(u_young, p, u_last).w / m, w);
#endif
}`;
const thinBy = (o: { kept: boolean; lain: boolean; hand: boolean; few: boolean }): string => THIN_FS.replace(HEAD, `${HEAD}${o.kept ? '#define KEPT\n' : ''}${o.lain ? '#define LAIN\n' : ''}${o.hand ? '#define HAND\n' : ''}${o.few ? '#define SLIGHT\n' : ''}`);
const HAZE_FS = `${HEAD}
precision highp sampler2DArray;
uniform sampler2DArray u_src; uniform float u_last, u_thin, u_kept; out vec4 o;
void main() { ivec3 p = ivec3(ivec2(gl_FragCoord.xy), 0); vec4 a = texelFetch(u_src, p, 0); o = vec4(a.x * u_kept, u_thin * a.y * a.z * a.w / max(textureLod(u_src, vec3(0.5, 0.5, 0.0), u_last).y, 1e-12), 0.0, 1.0); }`;

/** The strokes' births as they are laid: how much of each brush's. */
const starsOf = (s: Make6): Laid6[] => (s.strokes?.list ?? []).flatMap((stroke): Laid6[] => (stroke.what === 'birth' ? [{ stroke, much: [LEVEL6.birth * stroke.strong, 0] }] : stroke.what === 'stars' ? [{ stroke, much: [0, LEVEL6.stars * stroke.strong] }] : []));

/** What each age gives: `time` and `give` of YOUNG_FS, for a map whose mean is brought to 1; `more`: how much is born in the rings, in Star birth's strokes and in those of Stars, against that mean. `mean`: how much of each lies on the map on the mean; `most`: on one place at most. */
export function givenBy(s: Make6, cell: number, mean: readonly [number, number, number] = [0, 0, 0], most: readonly [number, number, number] = [0, 0, 0]): { n: number; time: Float32Array; give: Float32Array; more: Float32Array; born: number } {
  const b = s.births, light = clusterLight(-2), time = new Float32Array(TIMES * 4), give = new Float32Array(TIMES * 3), more = new Float32Array(TIMES * 3), pc = (1000 * s.unit * 2 * EXT) ** 2, map = (2 * EXT) ** 2, fade = s.faded ?? 1; let n = 0, born = 0;
  for (let g = 0; g < AGES.length - 1; g++) {
    const a0 = AGES[g], a1 = AGES[g + 1], each = g < 5 ? 2 : 3, clusters = (manyIn(s, g) / each) * fade, own = [(STAYED[g] * ringOf(s) * map) / b.clusters, ...(mean[1] || mean[2] ? [bornIn(s, 'birth', g, manyIn(s, g)), bornIn(s, 'stars', g, manyIn(s, g))] : [0, 0])].map((v) => v / fade);
    for (let i = 0; i < each; i++, n++) {
      // (of a bell cut in three equal parts the outer two lie at 1.09 of its spread)
      const a = a0 + ((a1 - a0) * (i + 0.5)) / each, veil = 0.35 + 0.65 * Math.min(a / 4, 1), suns = clusters * meanMass(b.heavy) * SUNS, on = each > 2 ? [1.09, -1.09, 0][(i + g) % 3] : 0;
      const wide = Math.min(Math.hypot(b.own * a, a < 15 ? b.size : 0, (each > 2 ? 0.5 : 1) * b.pattern * a * 9, 0.02), 1.2); time.set([g, a, Math.max(Math.log2((1.5 * wide) / cell), 0), on * b.pattern * a], n * 4);
      // (a cluster's glow: how strong it is, and how wide)
      const glow = a < s.glow.age ? (1 - a / s.glow.age) ** 0.6 * (0.5 + a / 8) ** 2 : 0;
      give.set([(suns * along(a, AGES_LIT, light.total) * veil) / pc, (glow * (a1 - a0)) / each, a < s.dust.holeAge ? (clusters / map) * holeOf(s, a) : 0], n * 3);
      more.set(own, n * 3); if (a < 10) born += (suns * (1 + own.reduce((t, v, i) => t + v * mean[i], 0))) / 1e7;
    }
  }
  // (only where it glows counts, not how much: so all of that is less where what is put in by hand would be more than a picture's numbers hold, in a galaxy with hardly any births of its own)
  let high = 0; for (let i = 0; i < n; i++) high += give[3 * i + 1] * most.reduce((t, v, k) => t + v * more[3 * i + k], 0); if (high > 3e4) for (let i = 0; i < n; i++) give[3 * i + 1] *= 3e4 / high;
  return { n, time, give, more, born };
}
/** How much gas a young cluster of an age takes away, as an area (units squared) empty of it: the mean over their masses. */
function holeOf(s: Make6, a: number): number {
  const ein = (k: number): number => { let v = 0, t = 1; for (let n = 1; n < 12; n++) { t *= -k / n; v -= t / n; } return v; }, reach = s.dust.holeR ** 2 * (Math.max(a, 1) / 5), fades = Math.min(Math.max((a - 2) / 8, 0), 1.3); let sum = 0;
  for (let i = 0; i < 40; i++) { const m = 1 / (1 - ((i + 0.5) / 40) * (1 - 1 / s.births.heavy)); sum += (2 * Math.PI * reach * m ** 0.6 * ein(s.dust.hole * fades * m ** 0.25)) / 40; }
  return sum;
}

/** The maps the soft galaxy starts from: its foundation's, and of its lot. */
export interface SoftMaps6 extends Maps6 { top: number; uneven: ReadonlyArray<Float32Array | Uint16Array>; /** What is born in its rings (D3023), and the mean and the most of it. */ born?: { map: Float32Array | Uint16Array; mean: number; most: number } }

export class Soft6 extends Staged6 {
  constructor(card: Card6, s: Make6, f: SoftMaps6, o: { ly: number; pc: number; fine?: Fine6Soft }) {
    super(card);
    const gl = card.gl, { gas: N, lights: L } = o.fine ?? SOFT, D = (2 * EXT) / N, last = Math.log2(L), faintest = faintestYoung(o.pc * farther(s.unit), s.unit, s.gas.blaze), pc2 = (1000 * s.unit * 2 * EXT) ** 2;
    // (births by an amount of their own: the rings'; what is painted by hand, D3023)
    const starry = starsOf(s), painted = paintsOf(s), extra = !!f.born || starry.length > 0, over = (k: 0 | 1): number => starry.reduce((t, l) => t + l.much[k] * areaOf(l.stroke), 0) / (2 * EXT) ** 2, high = (k: 0 | 1): number => starry.reduce((t, l) => t + l.much[k] * STARRIEST, 0), given = givenBy(s, (2 * EXT) / L, [f.born?.mean ?? 0, over(0), over(1)], [f.born?.most ?? 0, high(0), high(1)]);
    const pass = (into: Pic, fs: string, values: Parameters<Card6['pass']>[4], weight = 1, layer = 0): MakeJob<MakeKind> => card.pass('cells', into, FULL_VS, fs, values, weight, layer), one = (p: Pic): Pic => this.keep(p), cellOf = (n: number): number => (2 * EXT) / n;
    let plan: Pic, sheet: Pic, more: Pic, lights: Pic, bends: Pic, column: Pic, young: Pic, gas: Pic, haze: Pic, light: Pic; const bare: Bare6 | null = s.strokes || s.older ? {} : null;
    this.stages = [
      ['soft gas', 0.4, () => {
        plan = this.four(f.plan); sheet = this.four(f.sheet); more = this.four(f.more); lights = this.four(f.lights); const b = Math.round(Math.sqrt(f.bends.length / 2)); bends = one(card.pic(b, b, gl.RG16F, true, f.bends));
        const cold = card.pic(N, N, gl.R16F, false), tmp = card.pic(N, N, gl.R16F, false), calm = card.pic(sheet.w, sheet.w, gl.RGBA16F, false), flows = flowsOf(s.flow, D, s.lot), table = M.tablePic(card, flows), c = (0.7 * M.CALM * sheet.w) / (2 * EXT); column = one(card.pic(N, N, gl.R16F, true));
        return [
          // (one parcel a cell: what that leaves uneven, the blur takes away)
          M.carryJob(card, cold, s.flow, flows, s.lot, { plan, bends, table }, { sub: 1 }), ...M.blurJobs(card, cold, tmp, column, [1, 0, 0, 0], [0, 0, 0, 0], [1, 0, 0, 0]),
          // (small waves of its sheet would fold over themselves in cells so coarse)
          ...M.blurJobs(card, sheet, calm, sheet, [c, c, c, c]), card.once(() => card.free(cold, tmp, table, calm)),
        ];
      }],
      ['soft light', 0.6, () => {
        const few = L / 2, uneven = f.uneven.map((v) => this.four(v)), expect = one(card.layers(L, extra ? 4 : 3, last + 1)), free = card.pic(few, few, gl.R16F, false), tmp = card.pic(few, few, gl.R16F, false), broad = one(card.pic(few, few, gl.R16F, true)), thin = one(card.layers(L, 1, last + 1));
        young = one(card.layers(L, 1, last + 1)); gas = one(card.pic(N, N, gl.RGBA16F, true)); haze = one(card.pic(L, L, gl.RGBA16F, true)); light = one(card.pic(L, L, gl.RGBA16F, true));
        const m = f.born ? Math.round(Math.sqrt(f.born.map.length)) : 0, born = f.born ? card.pic(m, m, gl.R16F, true, f.born.map) : null;
        // (D3023: the galaxy as it was before anything was painted, small, by which the camera sets itself)
        const l = L / 2, n = N / 2, alone = s.strokes ? { young: one(card.layers(l, 1, last)), thin: one(card.layers(l, 1, last)), given: givenBy(s, (2 * EXT) / L, [f.born?.mean ?? 0, 0, 0], [f.born?.most ?? 0, 0, 0]) } : null; if (alone) { bare!.gas = one(card.pic(n, n, gl.RGBA16F, true)); bare!.haze = one(card.pic(l, l, gl.RGBA16F, true)); } if (s.older) bare!.light = one(card.pic(l, l, gl.RGBA16F, true));
        const births = { u_col: column, u_more: more, u_power: s.births.power, u_top: f.top }, apart = (g: number): number => s.births.uneven * Math.max(1 - (AGES[Math.min(g, 9)] + AGES[Math.min(g + 1, 10)]) / 500, 0.6), loose = M.looseIn(s), wanted = (): Record<string, Value> => wantedValues(s, { sheet, more }, o.ly, LEAVES), kept = keptMap(card, s, painted, few, () => column, wanted), lain = lainMap(card, painted, few, () => wantedValues(s, { sheet, more }, o.ly, [1, 0, 0]));
        // (the young stars' light, the dust and its glow, hydrogen's thin glow, the haze, from the gas as it lies when they are drawn)
        const shine = (to: { young: Pic; gas: Pic; thin: Pic; haze: Pic }, by: typeof given, more_: boolean, hand: number, kept?: Pic, lain?: Pic): MakeJob<MakeKind>[] => {
          const wide = to.young.w, end = Math.log2(wide), little = slight(s.unit), sum = (LINE * lineSeen(s.unit) * by.born) / pc2;
          return [
            pass(to.young, more_ ? YOUNG_MORE_FS : YOUNG_FS, () => ({ ...(more_ ? { u_extra: by.more } : {}), u_expect: expect, u_col: column, u_dense: DENSE, u_times: by.n, u_time: by.time, u_give: by.give, u_cross: (SPIN * s.births.cross) / 0.2, u_last: last, u_counts: [...s.births.lightOut, s.births.light], u_size: [wide, wide] }), 24), card.once(() => card.meaned(to.young)),
            pass(to.gas, DUST_FS, () => ({ ...M.laidValues(s, { sheet, more }), ...M.toldValues(s, o.ly), u_col: column, u_young: to.young, u_leaf: M.LEAVES, u_leaves: LEAVES, u_deep: M.threads(s, cellOf(M.FINE)).deep, u_threaded: THREADED, u_glow: (1 - loose) * sum, u_last: end, u_size: [to.gas.w, to.gas.w] }), 4),
            pass(to.thin, thinBy({ kept: !!kept, lain: !!lain, hand: hand > 0, few: little > 0 }), () => ({ ...(little > 0 ? { u_slight: little } : {}), ...(hand > 0 ? { u_hand: hand } : {}), ...(kept ? { u_kept: kept } : {}), ...(lain ? { ...M.toldValues(s, o.ly), u_lain: lain, u_own: bare!.gas!, u_more: more } : {}), u_gas: to.gas, u_young: to.young, u_far: thinFar(s.unit).map((v) => Math.log2((1.5 * v) / cellOf(wide))), u_last: end, u_full: Math.max(little > 0 ? FULL + (FEW_FULL - FULL) * little : FULL, crowded(s)), u_half: little > 0 ? (HALF * 0.1) ** (1 - little) * (FEW_HALF * s.dust.kappa) ** little : HALF * 0.1 }), 3), card.once(() => card.meaned(to.thin)),
            pass(to.haze, HAZE_FS, () => ({ u_src: to.thin, u_last: end, u_thin: loose * sum, u_kept: 1 - (1 - s.thrown.share) * youngShare(faintest) }), 2),
          ];
        };
        return [
          pass(free, FREE_FS, () => ({ ...births, u_size: [few, few] })), ...M.blurJobs(card, free, tmp, broad, [0.45 / cellOf(few), 0, 0, 0]),
          ...[0, 1, 2].map((l) => pass(expect, EXPECT_FS, () => ({ ...births, u_freed: freed(s), u_uneven: uneven[l], u_broad: broad, u_apart: [0, 1, 2, 3].map((c) => apart(l * 4 + c)), u_mixed: [0, 1, 2, 3].map((c) => Number(mixedIn(s, l * 4 + c))) }), 2, l)), ...(born ? [pass(expect, RINGED_FS, () => ({ u_born: born, u_size: [L, L] }), 1, 3)] : []),
          ...squaresJob(card, expect, STARRY_FS, starry, 'add', undefined, 3), card.once(() => { card.meaned(expect); card.free(free, tmp, born); }),
          ...(alone ? [...shine({ ...alone, gas: bare!.gas!, haze: bare!.haze! }, alone.given, !!f.born, M.handIn(s)), card.once(() => this.letGo(alone.young, alone.thin))] : []),
          // (what is painted of gas, once the galaxy's own births have been told from its own)
          ...(kept?.jobs ?? []), ...(lain?.jobs ?? []), ...painted.flatMap(({ clear, list }) => (clear ? squaresJob(card, column, LEFT_FS, list, 'times') : squaresJob(card, column, THICK_FS, list, 'add', wanted))),
          ...shine({ young, gas, thin, haze }, given, extra, M.handIn(s, alone ? 1 - alone.given.born / given.born : 0), kept?.pic, lain?.pic), card.once(() => card.free(kept?.pic, lain?.pic)),
          M.lightJob(card, s, lights, light, o.ly), ...(bare?.light ? [M.lightJob(card, s, lights, bare.light, o.ly)] : []), ...olderJobs(card, s, light),
        ];
      }],
      ['made', 0, () => {
        const none = (): Pic => one(card.pic(1, 1, gl.RGBA32F, false)), clouds = one(card.pic(1, 1, gl.R16F, true, new Float32Array([(0.06 / s.unit) * o.ly])));
        this.letGo(plan, sheet, bends, lights, column);
        this.made = { ly: o.ly, half: EXT * o.ly, unit: s.unit, gas, clouds, light, haze, faintest, list: { list: none(), keys: one(card.pic(1, 1, gl.RG32UI, false)), wide: 1, n: 0, young: 0 }, glow: 1, born: given.born, warp: M.discWarp(s), more, dust: new Float32Array(0), ...(bare ? { bare } : {}), births: NOTHING, close: null };
        return [];
      }],
    ];
  }
}
const NOTHING: M.Born6 = { n: 0, young: 0, list: new Float32Array(0), keys: new Uint32Array(0), born: 0, norm: 1, recent: new Float32Array(0) };
/** How much of the diffuse gas each leaf has (as the making's parcels, galaxy6-make.ts, `carryValues`). */
const LEAVES = M.LEAVES.map((z) => Math.exp(-0.5 * z * z) / M.LEAVES.length);
/** The programs of the soft galaxy, to be begun before they are asked for. */
export const softPrograms = (): Array<readonly [string, string]> => [FREE_FS, EXPECT_FS, YOUNG_FS, DUST_FS, THIN_FS, HAZE_FS].map((fs) => [FULL_VS, fs] as const);
