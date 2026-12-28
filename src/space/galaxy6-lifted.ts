// Gas blown up out of the disc's layer (look 6, D3018, D3022): threads and clouds of dust stand out of the lane, as every
// sharp photograph of a galaxy from the side shows them (25 to 100 parsecs wide, up to 800 and more high). A low fringe lies
// all over the disc, here thicker, there next to nothing; and from some tens of places, where many stars were born of late,
// gas is thrown up higher, from each as much and as high as its lot is. It thins out with height by a law of its place, and
// has no end. It shows only from the side. A ray from there passes a thousand of its cells: so for a view at rest what each
// ray meets is first added up, once, in some shares of its way through the layer, which the rays and the stars' light then
// look up; in a moving view it is a smooth veil that holds as much.
import type { Card6, MakeJob, Pic, Value } from './galaxy6-card.ts';
import { quantile, soften } from './galaxy6-fields.ts';
import { gauss, pn, uni } from './galaxy6-lots.ts';
import { FULL_VS, HEAD, NOISE } from './galaxy6-glsl.ts';
import { WEIGH, type Born6 } from './galaxy6-make.ts';
import type { Eye6 } from './galaxy6-photo.ts';
import { FLARE_FROM } from './galaxy-side.ts';
import { bendMost, type Side6 } from './galaxy6-own.ts';
import { EXT, type Make6, RADIUS } from './galaxy6-settings.ts';

/**
 * Its body: so many cells of so many units a side, which begins again beside itself and over itself (`deep` units; larger by
 * `wide` for a galaxy whose threads are larger against it); no number in it is over `most`; with its means over blocks of 2,
 * 4, 8 .. cells, for rays that are further apart. How high over the plane it is looked for: it has thinned out to nothing before.
 */
export const LIFTED = { n: 320, high: 96, side: 5.12, deep: 1.536, most: 24, top: 2.4, levels: 5 } as const;
/** What a view's rays meet: in so many shares of their way, for so many of them at most (a larger picture's are looked up between them). `out`: how far from the galaxy's middle it is asked for; `up`: how high (the top, and the plane's warp). */
export const MET = { shares: 16, most: 1.05e6, out: 18, up: LIFTED.top + 0.25 } as const;
/** How high the fringe is for the galaxy's own number (`high`), least and most; how many places throw gas up in a galaxy whose unit is a kiloparsec, at least; how wide (units, for a `wide` of 1), how high (for `high`), how unevenly, at most; how much gas over the median place's usual column. */
const PLACES = { low: [0.25, 1.4], many: 90, least: 16, size: 0.42, high: 2, uneven: 0.45, most: 5, much: 1.15 } as const;
/**
 * (D3025) A great burst's wind. Its dust stood as a row of upright tufts, a hedge, from every side: the fringe rises by the
 * dust and the newborn under it, both at their most in a burst, each thread straight over its own place. But where so many
 * stars are born in one middle their winds are one: they drive the gas out of all of it into one deep layer of torn lanes,
 * which from low down cross the middle at a slant and branch (M82's); the disc about it is quiet. `reach`: how far out (of the
 * burst's own core); `wide`, `far`: how much of it lies farther out yet; `much`: how much gas, over the median place's
 * column; `high`: how deep, for the galaxy's own number; `few`: the lanes fill so little of the room (their mean, of 1).
 */
const WIND = { reach: 3.4, wide: 0.25, far: 0.06, much: 8.25, high: 1.93, few: 0.413 } as const;
/**
 * (D3025; `torn`) What is thrown up, over all the disc one torn layer, in place of a tuft over each place (seen
 * from the side a hedge). `of`: how much of the dust of a usual place it holds, `much`: a factor by eye; `high`: how high it
 * stands, for the galaxy's own number; `fringe`: how much is left of the fringe; `wide`: how much larger its threads are;
 * `soft`: how far each place's share is spread over those beside it (cells of the map: each its own, small pictures showed them as upright strokes); `wider`: how far its patches are where they are broad (units).
 */
const WEB = { of: 0.0936, much: 1.35, high: 2.6, fringe: 0.12, wide: 1.15, soft: 2.5, wider: 0.4 } as const;
/** The body, the map of how much is lifted over each place, what the rays of a view at rest meet (`key`: of which), and how high it stands. */
export interface Lifted6 { /** (D3025) Whether it is a great burst's wind; how far it is one torn layer, whose threads lie every way. */ blown?: boolean; web?: number; broad?: boolean; body: Pic; over: Pic; met: Pic | null; key: string; /** How high a soft picture's veil stands (0: as the map says); how large its threads are. */ high: number; wide: number; /** (A soft picture's galaxy has but the veil, laid from its gas: so much of that is lifted.) */ share?: number }
/** Of which kind it is, as a galaxy or its pictures say. */
interface Kind6 { blown?: number | boolean; web?: number; /** (D3030) Its layer's patches are no narrower than it is high. */ broad?: boolean }
/** (D3030) That of a galaxy. Where stars are put in by hand, a ring of them or with a brush, gas is thrown up from all along it: patches finer than the layer is high stood side by side there as a row of upright tufts, seen edge on. */
export const liftKind = (s: Make6): Kind6 => ({ ...(s.lifted.blown ? { blown: true } : {}), ...(s.lifted.web ? { web: s.lifted.web, ...(s.rings?.length || s.strokes?.list.some((k) => k.what === 'birth' || k.what === 'stars') ? { broad: true } : {}) } : {}) });
/** How a picture takes it: from what its rays meet, or (moving) as a smooth veil. */
export type Veil6 = 'still' | 'moving';

/**
 * The body's slices: two numbers, each 1 on the mean. Gas is pushed up in walls about the places where many stars died, and
 * where two walls cross runs a thread: so threads lie where two slow numbers are both near nothing, thick ones and fine ones
 * about them, bent by two eddies. First the fringe's: they stand close, a net rooted in the lane. Then the plumes': fewer,
 * thicker, in torn clouds with nothing between them.
 */
const body = (blown: boolean): string => `${HEAD}${NOISE}
uniform float u_z, u_cell; uniform uint u_seed; out vec4 o; const float SIDE = ${LIFTED.side}, UP = ${LIFTED.deep / LIFTED.side};
// the noise that begins again after so many cells across, and after ${LIFTED.deep / LIFTED.side} as many upwards (whole tens)
float wave(vec3 p, float many, uint s) {
  p *= many / SIDE; vec3 f0 = floor(p), f = p - f0; ivec3 c = ivec3(f0), m = ivec3(int(many), int(many), int(many * UP + 0.5)); vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float r = 0.0;
  for (int a = 0; a < 8; a++) { ivec3 e = ivec3(a >> 2, (a >> 1) & 1, a & 1), k = c + e; vec3 fe = vec3(e), w = mix(1.0 - u, u, fe); k = ((k % m) + m) % m; r += w.x * w.y * w.z * dot(gc(hsh(k.x, k.y, k.z, s)), f - fe); }
  return r * PN;
}
vec3 eddy(vec3 p, float many, uint s) { return vec3(wave(p, many, s), wave(p, many, s + 1u), wave(p, many, s + 2u)); }
void main() {
  vec3 p = vec3(gl_FragCoord.xy * u_cell, u_z); float cloud = wave(p, 10.0, u_seed) + 0.5 * wave(p + 0.11, 30.0, u_seed + 13u);
  p += 0.10 * eddy(p, 10.0, u_seed + 1u); p += 0.036 * eddy(p, 20.0, u_seed + 4u);
  // (the second number of each pair is another half a cell on: this noise is nothing at the corners of its cells)
  float b = SIDE / 40.0, c = SIDE / 80.0; vec2 one = vec2(wave(p, 20.0, u_seed + 7u), wave(p + b, 20.0, u_seed + 8u)), two = vec2(wave(p, 40.0, u_seed + 9u), wave(p + c, 40.0, u_seed + 10u)); float A = dot(one, one), B = dot(two, two);
  float thick = exp(-5.56 * A) / 0.0826, fine = exp(-4.59 * B) / 0.0982 * exp(-0.617 * A) / 0.4475;
  float n = (wave(p, 60.0, u_seed + 11u) + 0.8 * wave(p, 120.0, u_seed + 12u)) / 1.28;          // (and knots along them)
  vec2 v = vec2((0.4 * thick + 0.6 * fine) * exp(1.1 * n - 0.6), smoothstep(0.0, 0.9, cloud) * (0.25 + 0.55 * thick + 0.2 * fine) * exp(0.9 * n - 0.4)) * NORM;${blown ? `
  // (D3025) a wind's gas in place of the plumes: where a slow number passes through nothing lies a wall of it, seen along it a lane; from the great ones finer ones branch off, and finer yet from these; all torn
  vec3 e = eddy(p, 10.0, u_seed + 21u), f = eddy(p, 20.0, u_seed + 28u); vec4 w = vec4(wave(p + 0.16 * e, 10.0, u_seed + 24u), wave(p + c + 0.12 * f - 0.08 * e, 20.0, u_seed + 25u), wave(p - 0.07 * f + 0.05 * e.yzx, 40.0, u_seed + 26u), wave(p + b - 0.1 * e, 10.0, u_seed + 27u)); w.xyz *= w.xyz;
  float great = exp(-40.0 * w.x), less = exp(-30.0 * w.y) * (0.12 + 0.88 * exp(-1.5 * w.x)), least = exp(-16.0 * w.z) * (0.1 + 0.9 * exp(-1.5 * w.y));
  v.y = smoothstep(-0.3, 0.9, w.w) * (0.9 * great + 0.8 * less + 0.5 * least) * exp(0.8 * n - 0.32) * 5.2;` : ''}
  o = vec4(1.0 - exp(-v / ${LIFTED.most.toFixed(1)}), 0.0, 1.0);
}`.replace('NORM', 'vec2(1.0, 3.4)');
export const LIFT_FS = body(false), BLOWN_FS = body(true);

/**
 * How gas is lifted over each place (WEIGH cells a side): of the fringe how much (of the dust's column) and by what height it
 * thins out; the same of what is thrown up. The places are chosen by lot where gas lies and stars were born of late (`recent`: their masses).
 * `mine`: the galaxy's own alone, where something is painted by hand (D3023): the places are chosen by that, so that no stroke
 * moves any of them; where dust was taken away less is lifted.
 */
export function liftedMap(s: Make6, dust: Float32Array, recent: Float32Array, mine?: { dust: Float32Array; recent: Float32Array }): Float32Array {
  const n = WEIGH, k = n / (2 * EXT), wide = s.lifted.high / 0.16, col = soften(dust, n, 0.3 * k), born = soften(recent, n, 0.22 * k), col0 = mine ? soften(mine.dust, n, 0.3 * k) : col, born0 = mine ? soften(mine.recent, n, 0.22 * k) : born, ring: number[] = [], gas: number[] = [], out = new Float32Array(4 * n * n), lot = s.lot * 1000 + 760;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2) / k; if (r > 4 && r < 9) { ring.push(born0[j * n + i]); gas.push(col0[j * n + i]); } }
  const usual = quantile(ring, 0.8) || 1, median = quantile(gas, 0.5), sum = new Float64Array(n * n); let all = 0;
  for (let c = 0; c < n * n; c++) {
    const young = born[c] / (usual + born[c]), x = (c % n) / k - EXT, y = Math.floor(c / n) / k - EXT, u = Math.min(Math.max(0.38 + 0.42 * pn(x / 2.3 + 0.37, y / 2.3 + 0.61, 0.5, lot) + 0.4 * pn(x / 0.8 + 0.21, y / 0.8 + 0.43, 0.5, lot + 1), 0), 1), v = u * u;
    out[4 * c] = s.lifted.share * col[c] * (0.2 + 0.8 * young) * (0.1 + 2.9 * v); out[4 * c + 1] = s.lifted.high * (PLACES.low[0] + (PLACES.low[1] - PLACES.low[0]) * v); out[4 * c + 3] = s.lifted.high;
    all += (Math.min(col0[c], median) * (mine ? born0[c] / (usual + born0[c]) : young) * (x * x + y * y)) / (x * x + y * y + 16 * (1 - 0.95 * (s.gas.taken ?? 0))); sum[c] = all;
  }
  if (!(all > 0)) return out;
  const P = PLACES, many = Math.max(Math.round(P.many * Math.min(s.unit, 1.4)), P.least), up = new Float32Array(n * n), tall = new Float32Array(n * n);
  for (let i = 0; i < many; i++) {
    const U = (m: number): number => uni(i, m, 0, lot + 2), want = U(0) * all; let a = 0, b = n * n - 1; while (a < b) { const m = (a + b) >> 1; if (sum[m] < want) a = m + 1; else b = m; }
    const cx = (a % n) + U(1), cy = Math.floor(a / n) + U(2), far = P.size * wide * (0.55 + 1.1 * U(3) ** 1.5) * k, flat = 0.5 + 0.5 * U(4), lie = Math.PI * U(5), c0 = Math.cos(lie), s0 = Math.sin(lie), much = P.much * s.lifted.share * median * Math.exp(0.8 * gauss(i, 6, 0, lot + 2) - 0.32) * (mine ? Math.min(col[a] / Math.max(col0[a], 1e-9), 1) : 1), high = s.lifted.high * Math.min(P.high * Math.exp(P.uneven * gauss(i, 8, 0, lot + 2)), P.most), R = Math.ceil(2.6 * far);
    for (let y = Math.max(Math.floor(cy) - R, 0); y <= Math.min(Math.floor(cy) + R, n - 1); y++) for (let x = Math.max(Math.floor(cx) - R, 0); x <= Math.min(Math.floor(cx) + R, n - 1); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, v = dx * c0 + dy * s0, w = (dy * c0 - dx * s0) / flat, q = (v * v + w * w) / far ** 2; if (q > 6) continue;
      const c = y * n + x, g = much * Math.exp(-0.5 * q * (1 + q)); up[c] += g; tall[c] += g * high;
    }
  }
  const blown = s.lifted.blown ?? 0, W = WIND, web = s.lifted.web ?? 0, L = WEB, usually = L.of * s.dust.kappa * Math.max(s.gas.atSun, s.gas.ring);
  if (web > 0) {
    const g = soften(Float32Array.from(up, (_, c) => { const v = (out[4 * c + 1] / s.lifted.high - P.low[0]) / (P.low[1] - P.low[0]); return web * L.much * Math.sqrt((usually * out[4 * c]) / (0.1 + 2.9 * v)) * (0.6 + 0.8 * v); }), n, L.soft);
    for (let c = 0; c < n * n; c++) { out[4 * c] *= 1 - web * (1 - L.fringe); up[c] = up[c] * (1 - web) + g[c]; tall[c] = tall[c] * (1 - web) + g[c] * L.high * s.lifted.high; }
  }
  if (blown > 0) for (let c = 0; c < n * n; c++) {
    const q = Math.hypot(((c % n) + 0.5) / k - EXT, (Math.floor(c / n) + 0.5) / k - EXT) / (W.reach * s.births.core), g = blown * W.much * s.lifted.share * median * (Math.exp(-(q ** 3)) + W.wide * Math.exp(-W.far * q ** 3)) * (mine ? Math.min(col[c] / Math.max(col0[c], 1e-9), 1) : 1);
    out[4 * c] *= 1 - blown; up[c] = up[c] * (1 - blown) + g; tall[c] = tall[c] * (1 - blown) + g * s.lifted.high * W.high * (0.55 + 0.45 * Math.exp(-q * q));
  }
  for (let c = 0; c < n * n; c++) if (up[c] > 1e-6) { out[4 * c + 2] = up[c]; out[4 * c + 3] = tall[c] / up[c]; }
  return out;
}
/** The map of a galaxy that is made. */
export const liftedOf = (s: Make6, m: { dust: Float32Array; mine?: Float32Array; births: Pick<Born6, 'recent' | 'mine'> }): Float32Array => liftedMap(s, m.dust, m.births.recent, m.births.mine ? { dust: m.mine ?? m.dust, recent: m.births.mine.recent } : undefined);
/** That map times how unevenly gas is lifted (the ground's fourth number). */
export const OVER_FS = `${HEAD}uniform sampler2D u_map, u_more; out vec4 o;
void main() { o = texelFetch(u_map, ivec2(gl_FragCoord.xy), 0); o.x *= textureLod(u_more, gl_FragCoord.xy / vec2(textureSize(u_map, 0)), 0.0).w; }`;
const OVER_WEB_FS = OVER_FS.replace('uniform sampler2D u_map', 'uniform float u_web; uniform sampler2D u_map').replace('.w; }', '.w; o.z *= mix(1.0, sqrt(textureLod(u_more, gl_FragCoord.xy / vec2(textureSize(u_map, 0)), 0.0).w), u_web); }');
// (D3030, `broad`: what rose so far has spread as far)
const OVER_BROAD_FS = OVER_FS.replace('uniform sampler2D u_map', 'uniform float u_web; uniform sampler2D u_map').replace('.w; }', `.w; if (u_web <= 0.0 || o.z <= 0.0) return;
  vec2 much = vec2(0.0); for (int i = 0; i < 49; i++) { vec2 a = vec2(i % 7 - 3, i / 7 - 3); float w = exp(-0.5 * dot(a, a) / 2.25); much += w * vec2(sqrt(textureLod(u_more, gl_FragCoord.xy / vec2(textureSize(u_map, 0)) + a * ${(WEB.wider / (2 * EXT) / 1.5).toExponential(4)}, 0.0).w), 1.0); }
  o.z *= mix(1.0, much.x / much.y, u_web); }`);
/** Room for it. */
export const liftedRoom = (card: Card6, s: Make6): Lifted6 => ({ body: card.bodyDrawn(LIFTED.n, LIFTED.high, LIFTED.levels, !!s.lifted.web && !s.lifted.blown), over: card.pic(WEIGH, WEIGH, card.gl.RGBA16F, true), met: null, key: '', high: 0, wide: s.lifted.high / 0.16, ...(liftKind(s) as Pick<Lifted6, 'blown' | 'web' | 'broad'>) });
/** A soft picture's: the veil alone, as much over each place as its gas there has lifted on the whole (where stars are born, `liftedMap`, is not told apart). */
export const veilOf = (card: Card6, s: Make6, gas: Pic): Lifted6 => ({ body: card.bodyDrawn(2, 2, 1), over: gas, met: null, key: '', high: s.lifted.high * (1 + 1.2 * (s.lifted.web ?? 0)), wide: 1, share: 0.35 * s.lifted.share });
export const freeLifted = (card: Card6, l: Lifted6 | null): void => { if (l) card.free(l.body, l.over, l.met); };
/** The map made, and its body slice by slice. */
export function liftJobs(card: Card6, s: Make6, more: Pic, map: Float32Array, into: Lifted6): MakeJob[] {
  const L = LIFTED, m = card.pic(WEIGH, WEIGH, card.gl.RGBA16F, false, map);
  return [
    card.pass('gas', into.over, FULL_VS, into.broad ? OVER_BROAD_FS : into.web ? OVER_WEB_FS : OVER_FS, () => ({ u_map: m, u_more: more, ...(into.web ? { u_web: into.web } : {}) })), card.once(() => card.free(m)),
    ...Array.from({ length: L.high }, (_, i) => card.pass('gas', into.body, FULL_VS, into.blown ? BLOWN_FS : LIFT_FS, () => ({ u_z: ((i + 0.5) / L.high) * L.deep, u_cell: L.side / L.n, u_seed: s.lot * 1000 + 700 }), 3, i)),
    card.once(() => card.meaned(into.body)),
  ];
}

/** (D3022, D3033) By how much gas and stars of the disc rise and sink from place to place, seen from the side: the rays, the stars at rest and those of a moving view share it. */
export const RISE = `uniform float u_rise;
float rise(vec2 p) { vec2 k = p + 0.9 * vec2(sin(0.53 * p.y + 1.3), sin(0.61 * p.x + 4.4)); return u_rise * (0.5 + 0.06 * length(p)) * dot(sin(vec4(1.31 * k.x + 0.52 * k.y, 1.17 * k.y - 0.71 * k.x + 2.1, 2.3 * k.x - 1.9 * k.y + 0.6, 2.7 * k.y + 1.6 * k.x + 3.3)), vec4(0.06, 0.06, 0.022, 0.022)); }
`;
/** The plane's own warp, and from where to where a ray (o + t d) is over the disc and no higher than the lifted gas. */
export const WITHIN = `
uniform vec4 u_warp;
// how high the plane itself stands here: its slow warp
float level(vec2 p) { float r = length(p), k = clamp((r - u_warp.y) / u_warp.z, 0.0, 1.0); k *= k * (3.0 - 2.0 * k); return u_warp.x * k * k * (p.y * cos(u_warp.w) - p.x * sin(u_warp.w)) / max(r, 1e-3); }
#ifdef OWN
// (D3021) a studio galaxy's bent edges and its flare (galaxy-side.ts: warpZ, flareAt): all that lies in the disc rides them
uniform vec4 u_bend; uniform vec3 u_flare; uniform vec4 u_lifts;          // (u_lifts: how high the lifted gas may stand in all; how much taller its fringe is; how much more is thrown up, and how much taller)
float flareAt(vec2 p) { float t = clamp((length(p) - u_flare.y) / u_flare.z, 0.0, 1.0); return 1.0 + u_flare.x * t * t * (3.0 - 2.0 * t); }
float bent(vec2 p) { float r = length(p), d = max(min(r, 2.5 * u_bend.y) - u_bend.y, 0.0) / u_bend.y; return u_bend.x * d * d * dot(p, u_bend.zw) / max(r, 1e-3); }
float flat_(vec2 p) { return level(p) + bent(p); }
#define UP_TO u_lifts.x
#define LIFTS u_lifts.yzw
#else
#define flat_ level
#define UP_TO ${MET.up.toFixed(2)}
#define LIFTS vec3(1.0)
#endif
#ifdef LIFTED
// (D3022, from the side) no disc is an even slab: gas and young stars rise and sink by some fifty parsecs over a few thousand light-years, the more the farther out
${RISE}float plane(vec2 p) { return flat_(p) + rise(p); }
#else
#define plane flat_
#endif
// how much of the lifted gas over a place (c: the map there) lies at this height over the plane: the fringe's, what is thrown up (here more to the one side, there to the other)
vec2 heldAt(vec4 c, vec2 p, float z0) {
  vec2 h = max(c.yw, 0.02) * LIFTS.xz; float z = abs(z0), one = sin(1.3 * p.x + 2.2 * sin(0.8 * p.y)) * sin(1.1 * p.y + 1.7 * sin(0.9 * p.x) + 1.0), to = clamp(z0 / 0.12, -1.0, 1.0), top = 1.0 - smoothstep(0.55, 1.0, z / ${LIFTED.top.toFixed(2)});
  return c.xz * vec2(1.0, LIFTS.y * (1.0 + 0.8 * one * to)) * exp(-z / h) / (2.0 * h) * top;
}
vec2 within(vec3 o, vec3 d) {
  float a = max(dot(d.xy, d.xy), 1e-6), b = -dot(o.xy, d.xy) / a, c = b * b - (dot(o.xy, o.xy) - ${(MET.out ** 2).toFixed(1)}) / a; if (c <= 0.0) return vec2(0.0, -1.0);
  c = sqrt(c); vec2 q = (vec2(UP_TO, -UP_TO) - o.z) / (abs(d.z) < 1e-5 ? 1e-5 : d.z); return vec2(max(b - c, min(q.x, q.y)), min(b + c, max(q.x, q.y)));
}
`;
/** What the rays meet in one share of their way: the mean there. (Where hardly anything is about, a look at a block of cells is enough.) */
export const MET_FS = `${HEAD}precision highp sampler3D;
uniform sampler3D u_body; uniform sampler2D u_over; uniform vec2 u_middle; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_scale, u_which, u_wide; uniform vec4 u_size; out vec4 o;
${WITHIN}
#ifdef LAIN
uniform float u_web;
#endif
// (the body lies turned and slowly bent, so that its beginning again is in step nowhere)
#ifdef LAIN
// (D3025: that layer fills the whole disc. Its threads lie every way, longest along the disc: the body once more, leaning; the fringe is looked up only where it counts, else taken at its mean, 1. b: a place in the body)
vec3 laid(vec3 p) { p.z -= plane(p.xy); vec2 q = vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y); return vec3(q + 1.1 * vec2(sin(0.23 * p.y + 0.7) + 0.4 * sin(0.41 * p.x + 2.1), sin(0.21 * p.x + 4.0) + 0.4 * sin(0.37 * p.y + 5.2)), p.z); }
vec2 at(vec3 b, float lod, float fringe) {
  vec2 m = fringe > 0.01 || u_web < 1.0 ? ${LIFTED.most.toFixed(1)} * textureLod(u_body, vec3(b.xy / ${LIFTED.side}, 0.75 * b.z / ${LIFTED.deep}) / u_wide, lod).xy : vec2(1.0);
  b = vec3(dot(b, vec3(-0.32, 0.947, 0.0)), dot(b, vec3(-0.549, -0.186, 0.812)), dot(b, vec3(0.77, 0.26, 0.58))); m.y = mix(m.y, ${LIFTED.most.toFixed(1)} * textureLod(u_body, vec3(b.xy / ${LIFTED.side}, 0.75 * b.z / ${LIFTED.deep}) / (${WEB.wide.toFixed(2)} * u_wide), max(lod - ${Math.log2(WEB.wide).toFixed(2)}, 0.0)).y, u_web); return m;
}
#else
vec2 at(vec3 p, float lod) { p.z -= plane(p.xy); vec2 q = vec2(0.8 * p.x - 0.6 * p.y, 0.6 * p.x + 0.8 * p.y); q += 1.1 * vec2(sin(0.23 * p.y + 0.7) + 0.4 * sin(0.41 * p.x + 2.1), sin(0.21 * p.x + 4.0) + 0.4 * sin(0.37 * p.y + 5.2)); vec2 m = ${LIFTED.most.toFixed(1)} * textureLod(u_body, vec3(q / ${LIFTED.side}, 0.75 * p.z / ${LIFTED.deep}) / u_wide, lod).xy;
  return m;
}
#endif
void main() {
  o = vec4(0.0, 0.0, 0.0, 1.0); vec2 px = gl_FragCoord.xy / u_size.xy * u_size.zw - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = normalize(u_forward * u_focal + v), s = u_target + v * u_scale; vec2 w = within(s, d); if (w.y <= w.x) return;
  float l = (w.y - w.x) / ${MET.shares}.0, fine = max(1.2 * u_scale, 0.03), n = clamp(ceil(l / (4.0 * fine)), 1.0, 20.0), dt = l / n, sum = 0.0, lod = max(log2(0.25 * dt / (u_wide * ${(LIFTED.side / LIFTED.n).toFixed(4)})) - 0.4, 0.0);
#ifdef LAIN
  // (each look reads the nearest level of the body alone, half the work: the same for every ray, or a line would show where it changes. Where a step lies in the body: found at its two ends, straight between them)
  lod = max(log2(fine / (u_wide * ${(LIFTED.side / LIFTED.n).toFixed(4)})) - 0.4, 0.0); vec3 b1 = laid(s + (w.x + l * u_which) * d);
#endif
  for (float i = 0.5; i < n; i += 1.0) {
    vec3 p = s + (w.x + l * u_which + dt * i) * d;
#ifdef LAIN
    vec3 b0 = b1; b1 = laid(p + 0.5 * dt * d); float z = 0.5 * (b0.z + b1.z);
#else
    float z = p.z - plane(p.xy);
#endif
    vec2 c = heldAt(textureLod(u_over, p.xy / ${(2 * EXT).toFixed(1)} + 0.5, 0.0), p.xy, z);
#ifdef BLOWN
    // (D3025: a burst's wind is one layer, here farther out, there less far, thickest about the plane)
    float e = 1.0 + 0.2 * sin(1.1 * p.x + 1.7 * sin(0.8 * p.y + 0.5) + 0.9 * z) + 0.15 * sin(1.4 * p.y + 1.5 * sin(0.9 * p.x + 2.0) - 1.2 * z + 1.0);
    vec4 b = textureLod(u_over, e * p.xy / ${(2 * EXT).toFixed(1)} + 0.5, 0.0); float h = max(b.w, 0.02) * LIFTS.z; c.y = b.z * LIFTS.y * exp(-z * z / (h * h)) / (${(1.77245 * WIND.few).toFixed(4)} * h);
#endif
    if (c.x + c.y < 2e-4) continue;
#ifdef LAIN
    vec2 m = at(0.5 * (b0 + b1), lod + 2.0, c.x); if (dot(m, c) * dt > 0.003) m = (at(mix(b0, b1, 0.1667), lod, c.x) + at(0.5 * (b0 + b1), lod, c.x) + at(mix(b0, b1, 0.8333), lod, c.x)) / 3.0; sum += dot(c, m);
#else
    vec2 m = at(p, lod + 2.0); if (dot(m, c) * dt > 0.003) m = 0.25 * (at(p - 0.375 * dt * d, lod) + at(p - 0.125 * dt * d, lod) + at(p + 0.125 * dt * d, lod) + at(p + 0.375 * dt * d, lod)); sum += dot(c, m);
#endif
  }
  o.x = sum / n;
}`;
/** How a studio galaxy stands from the side, as the programs take it; how high its lifted gas may stand. */
export const upTo = (s: Side6): number => MET.up + bendMost(s);
export const sideValues = (s: Side6): Record<string, Value> => ({ u_bend: s.bend, u_flare: [s.flare - 1, FLARE_FROM * RADIUS, (1.05 - FLARE_FROM) * RADIUS], u_lifts: [upTo(s), Math.sqrt(s.tall), s.thrown, s.tall] });
/** What the rays of a view at rest meet, made ready (nothing for a view whose it is already: `key`). */
export function metJobs(card: Card6, l: Lifted6, e: Eye6, eye: Record<string, Value>, warp: readonly number[], key = '', side: Side6 | null = null): MakeJob<'rays'>[] {
  if (key && side) key += `|${JSON.stringify(side)}`;
  if (key && l.key === key) return [];
  const by = Math.min(1, Math.sqrt(MET.most / (e.width * e.height))), w = Math.ceil(by * e.width), h = Math.ceil(by * e.height), said = (k: string): MakeJob<'rays'> => ({ kind: 'rays', units: 1, step: 1, weight: 1, draw: () => { l.key = k; } });
  if (!l.met || l.met.w !== w || l.met.h !== h) { card.free(l.met); l.met = card.pic(w, h, card.gl.R16F, true, null, MET.shares); }
  const met = l.met, fs = metFs(!!side, l), v: Record<string, Value> = { ...(side ? sideValues(side) : {}), ...eye, u_warp: warp, u_body: l.body, u_over: l.over, u_wide: l.wide, u_size: [w, h, e.width, e.height], ...(lain(l) ? { u_web: l.web } : {}) };
  return [said(''), ...Array.from({ length: MET.shares }, (_, i) => card.pass<'rays'>('rays', met, FULL_VS, fs, () => ({ ...v, u_which: i }), 0.4, i)), said(key)];
}
/** What the rays and the stars' light ask for it: the lifted gas on a ray (o + t d) at t, a place so high over the plane; `k`: where in the picture the ray ends (0 to 1). */
export const LIFTED_AT = `
uniform sampler3D u_lifted; uniform sampler2D u_over; uniform vec3 u_shown;          // (how much of it shows; whether as the rays meet it; how high a soft picture's veil stands, laid from its gas: 0, as the map says)
float lifted(vec2 k, float t, vec2 w, vec3 p, float z) {
  if (t < w.x || t > w.y) return 0.0; if (u_shown.y > 0.5) return u_shown.x * textureLod(u_lifted, vec3(k, (t - w.x) / (w.y - w.x)), 0.0).x;
  vec4 c = textureLod(u_over, p.xy / ${(2 * EXT).toFixed(1)} + 0.5, 0.0); if (u_shown.z > 0.0) c = vec4(c.x, u_shown.z, 0.0, 1.0); return u_shown.x * dot(heldAt(c, p.xy, z), vec2(1.0));
}
`;
export const liftedValues = (l: Lifted6, veil: Veil6, shown: number): Record<string, Value> => ({ u_lifted: veil === 'still' && l.met ? l.met : l.body, u_over: l.over, u_shown: [shown, veil === 'still' ? 1 : 0, l.high] });
/**
 * (D3031) The same in a moving view: no time there to add up beforehand what a thousand of its cells come to, and a veil would be
 * another galaxy. So the body itself is looked up along each step of the way (from p by v, this high over the plane at its two
 * ends), a few times at places by lot (x), every ray and frame others: the frames together come to what a view at rest has.
 */
const LOOKS = { far: 0.16, most: 6 } as const, LAIN_AT = MET_FS.slice(MET_FS.indexOf('#ifdef LAIN\nuniform float u_web;'), MET_FS.indexOf('void main() {')).replaceAll('u_body', 'u_lifted').replaceAll('u_wide', 'u_threads');
export const THREADS = `
uniform float u_threads, u_fine;          // (how large its threads are; how finely it is looked up: which of its levels)
${LAIN_AT}float threads(vec3 p, vec3 v, float ds, float t, vec2 w, float A, float B, float x) {
  if (t > w.y || t + ds < w.x) return 0.0; float n = clamp(ceil(ds / ${LOOKS.far.toFixed(2)}), 1.0, ${LOOKS.most.toFixed(1)}), sum = 0.0;
  for (float i = 0.0; i < n; i += 1.0) {
    float k = (i + x) / n, z = mix(A, B, k); vec3 s = p + k * v; vec2 c = heldAt(textureLod(u_over, s.xy / ${(2 * EXT).toFixed(1)} + 0.5, 0.0), s.xy, z);
#ifdef BLOWN
${MET_FS.slice(MET_FS.indexOf('    float e = 1.0 + 0.2 * sin(1.1 * p.x'), MET_FS.indexOf('#endif\n    if (c.x + c.y < 2e-4) continue;')).replaceAll('p.', 's.')}#endif
    if (c.x + c.y < 2e-4) continue;
#ifdef LAIN
    sum += dot(c, at(laid(s), u_fine, c.x));
#else
    sum += dot(c, at(s, u_fine));
#endif
  }
  return u_shown.x * sum / n;
}
`;
/** What those ask for besides; the parts of the programs this kind of raised gas has. `wide`: how wide a ray is (units). */
export const threadValues = (l: Lifted6, wide: number): Record<string, Value> => ({ u_lifted: l.body, u_over: l.over, u_threads: l.wide, u_fine: Math.max(Math.log2(Math.max(1.2 * wide, 0.03) / (l.wide * (LIFTED.side / LIFTED.n))) - 0.4, 0), ...(lain(l) ? { u_web: l.web } : {}) });
export const threadParts = (l: Lifted6): string => `${l.blown ? '#define BLOWN\n' : ''}${lain(l) ? '#define LAIN\n' : ''}`;
/** The programs of it, to be begun before they are asked for. */
export const liftPrograms = (own = false, l: Kind6 = {}): Array<readonly [string, string]> => [...(l.blown ? [BLOWN_FS] : l.web ? [l.broad ? OVER_BROAD_FS : OVER_WEB_FS] : own ? [] : [LIFT_FS, OVER_FS]), metFs(own, l)].map((fs) => [FULL_VS, fs] as const);
/** (A burst's wind has lanes of its own.) */
const lain = (l: Kind6): boolean => !!l.web && !l.blown;
const metFs = (own: boolean, l: Kind6): string => (own || l.blown || lain(l) ? MET_FS.replace(HEAD, `${HEAD}${own ? '#define OWN\n' : ''}${l.blown ? '#define BLOWN\n' : ''}${lain(l) ? '#define LAIN\n' : ''}`) : MET_FS);
