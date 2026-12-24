// Gas blown up out of the disc's layer (look 6, D3018): above the places where stars were born of late, clouds and threads
// of dust stand out of the lane, as every sharp photograph of a galaxy from the side shows them (25 to 100 parsecs wide,
// up to 800 and more high). It shows only from the side. A ray from there passes a thousand of its cells: so for a view at
// rest what each ray meets is first added up, once, in some shares of its way through the layer, which the rays and the
// stars' light then look up; in a moving view it is a smooth veil that holds as much.
import type { Card6, MakeJob, Pic, Value } from './galaxy6-card.ts';
import { quantile, soften } from './galaxy6-fields.ts';
import { FULL_VS, HEAD, NOISE } from './galaxy6-glsl.ts';
import { WEIGH } from './galaxy6-make.ts';
import type { Eye6 } from './galaxy6-photo.ts';
import { FLARE_FROM } from './galaxy-side.ts';
import { bendMost, type Side6 } from './galaxy6-own.ts';
import { EXT, type Make6, RADIUS } from './galaxy6-settings.ts';

/** Its body: so many cells of so many units a side, which begins again beside itself, and so many upwards; how high it reaches to each side (units); with its means over blocks of 2, 4, 8 .. cells, for rays that are further apart. */
export const LIFTED = { n: 320, high: 112, side: 5.12, reach: 0.95, levels: 5 } as const;
/** What a view's rays meet: in so many shares of their way, for so many of them at most (a larger picture's are looked up between them). `out`: how far from the galaxy's middle it is asked for; `up`: how high (the reach, and the plane's warp). */
const MET = { shares: 16, most: 1.05e6, out: 18, up: LIFTED.reach + 0.25 } as const;
/** The body, the map of how much is lifted over each place, what the rays of a view at rest meet (`key`: of which), and how high it stands. */
export interface Lifted6 { body: Pic; over: Pic; met: Pic | null; key: string; high: number; /** (A soft picture's galaxy has but the veil, laid from its gas: so much of that is lifted.) */ share?: number }
/** How a picture takes it: from what its rays meet, or (moving) as a smooth veil. */
export type Veil6 = 'still' | 'moving';

/**
 * The body's slices, one height each: numbers whose mean at a height is what so high a layer holds. Gas is pushed up in
 * walls about the places where many stars died, and where two walls cross runs a thread: so threads lie where two slow
 * numbers are both near nothing, thick ones and fine ones about them, bent by two eddies.
 * At the lane's edge they stand close, a net rooted in the lane; higher up only plumes here and there still have them.
 */
export const LIFT_FS = `${HEAD}${NOISE}
uniform float u_z, u_cell, u_side, u_reach, u_high; uniform uint u_seed; out vec4 o;
// the noise that begins again after so many cells across
float wave(vec3 p, float many, uint s) {
  p *= many / u_side; vec3 f0 = floor(p), f = p - f0; ivec3 c = ivec3(f0); int m = int(many); vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float r = 0.0;
  for (int a = 0; a < 8; a++) { ivec3 e = ivec3(a >> 2, (a >> 1) & 1, a & 1), k = c + e; vec3 fe = vec3(e), w = mix(1.0 - u, u, fe); k.xy = ((k.xy % m) + m) % m; r += w.x * w.y * w.z * dot(gc(hsh(k.x, k.y, k.z, s)), f - fe); }
  return r * PN;
}
vec3 eddy(vec3 p, float many, uint s) { return vec3(wave(p, many, s), wave(p, many, s + 1u), wave(p, many, s + 2u)); }
void main() {
  vec3 p = vec3(gl_FragCoord.xy * u_cell, u_z); float z = abs(p.z), a = 1.5 - 0.62 * z / u_high, plume = smoothstep(-0.5, 0.5, wave(vec3(p.xy, 0.4 * p.z), 7.0, u_seed) + a) * min(1.0 + exp(-1.7 * a), 4.0);
  p += 0.09 * eddy(p, 9.0, u_seed + 1u); p += 0.033 * eddy(p, 23.0, u_seed + 4u);
  // (the second number of each pair is another half a cell on: this noise is nothing at the corners of its cells)
  float b = u_side / 34.0, c = u_side / 86.0; vec2 one = vec2(wave(p, 17.0, u_seed + 7u), wave(p + b, 17.0, u_seed + 8u)), two = vec2(wave(p, 43.0, u_seed + 9u), wave(p + c, 43.0, u_seed + 10u)); float A = dot(one, one), B = dot(two, two);
  float threads = 0.4 * exp(-5.56 * A) / 0.0826 + 0.6 * exp(-4.59 * B) / 0.0982 * exp(-0.617 * A) / 0.4475;
  float n = (wave(p, 61.0, u_seed + 11u) + 0.8 * wave(p, 127.0, u_seed + 12u)) / 1.28; threads *= exp(1.1 * n - 0.6);          // (and knots along them)
  o = vec4(exp(-z / u_high) / (2.0 * u_high) * (1.0 - smoothstep(0.75, 1.0, z / u_reach)) * plume * threads, 0.0, 0.0, 1.0);
}`;

/** How much gas is lifted over each place (WEIGH cells a side): a share of the dust's column, more where stars were born of late (`recent`: their masses; the kit's `make8.wisps`). */
export function liftedMap(s: Make6, dust: Float32Array, recent: Float32Array): Float32Array {
  const n = WEIGH, k = n / (2 * EXT), col = soften(dust, n, 0.3 * k), ring: number[] = [], born = soften(recent, n, 0.22 * k);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2) / k; if (r > 4 && r < 9) ring.push(born[j * n + i]); }
  const usual = quantile(ring, 0.8) || 1;
  return col.map((v, i) => s.lifted.share * v * (0.25 + (1.5 * born[i]) / (usual + born[i])));
}
/** That map times how unevenly gas is lifted (the ground's fourth number). */
export const OVER_FS = `${HEAD}uniform sampler2D u_map, u_more; out vec4 o;
void main() { o = vec4(texelFetch(u_map, ivec2(gl_FragCoord.xy), 0).x * textureLod(u_more, gl_FragCoord.xy / vec2(textureSize(u_map, 0)), 0.0).w, 0.0, 0.0, 1.0); }`;
/** Room for it. */
export const liftedRoom = (card: Card6, s: Make6): Lifted6 => ({ body: card.bodyDrawn(LIFTED.n, LIFTED.high, LIFTED.levels), over: card.pic(WEIGH, WEIGH, card.gl.R16F, true), met: null, key: '', high: s.lifted.high });
/** A soft picture's: the veil alone, as much over each place as its gas there has lifted on the whole (where stars are born, `liftedMap`, is not told apart). */
export const veilOf = (card: Card6, s: Make6, gas: Pic): Lifted6 => ({ body: card.bodyDrawn(2, 2, 1), over: gas, met: null, key: '', high: s.lifted.high, share: 0.6 * s.lifted.share });
export const freeLifted = (card: Card6, l: Lifted6 | null): void => { if (l) card.free(l.body, l.over, l.met); };
/** The map made, and its body slice by slice. */
export function liftJobs(card: Card6, s: Make6, more: Pic, map: Float32Array, into: Lifted6): MakeJob[] {
  const l = s.lifted, L = LIFTED, m = card.pic(WEIGH, WEIGH, card.gl.R16F, false, map);
  return [
    card.pass('gas', into.over, FULL_VS, OVER_FS, () => ({ u_map: m, u_more: more })), card.once(() => card.free(m)),
    ...Array.from({ length: L.high }, (_, i) => card.pass('gas', into.body, FULL_VS, LIFT_FS, () => ({
      u_z: ((2 * i + 1) / L.high - 1) * L.reach, u_cell: L.side / L.n, u_side: L.side, u_reach: L.reach, u_high: l.high, u_seed: s.lot * 1000 + 700,
    }), 3, i)),
    card.once(() => card.meaned(into.body)),
  ];
}

/** The plane's own warp, and from where to where a ray (o + t d) is over the disc and no higher than the lifted gas. */
export const WITHIN = `
uniform vec4 u_warp;
// how high the plane itself stands here: its slow warp
float level(vec2 p) { float r = length(p), k = clamp((r - u_warp.y) / u_warp.z, 0.0, 1.0); k *= k * (3.0 - 2.0 * k); return u_warp.x * k * k * (p.y * cos(u_warp.w) - p.x * sin(u_warp.w)) / max(r, 1e-3); }
#ifdef OWN
// (D3021) a studio galaxy's bent edges and its flare (galaxy-side.ts: warpZ, flareAt): all that lies in the disc rides them
uniform vec4 u_bend; uniform vec3 u_flare; uniform vec2 u_lifts;          // (u_lifts: how high the lifted gas may stand in all; how much more slowly it thins with height, over how high it stands: the threads are the same, not drawn out)
float flareAt(vec2 p) { float t = clamp((length(p) - u_flare.y) / u_flare.z, 0.0, 1.0); return 1.0 + u_flare.x * t * t * (3.0 - 2.0 * t); }
float bent(vec2 p) { float r = length(p), d = max(min(r, 2.5 * u_bend.y) - u_bend.y, 0.0) / u_bend.y; return u_bend.x * d * d * dot(p, u_bend.zw) / max(r, 1e-3); }
float plane(vec2 p) { return level(p) + bent(p); }
#define UP_TO u_lifts.x
#define SLOWER(z) exp(min(abs(z) * u_lifts.y, 2.0))
#else
#define plane level
#define UP_TO ${MET.up.toFixed(2)}
#define SLOWER(z) 1.0
#endif
vec2 within(vec3 o, vec3 d) {
  float a = max(dot(d.xy, d.xy), 1e-6), b = -dot(o.xy, d.xy) / a, c = b * b - (dot(o.xy, o.xy) - ${(MET.out ** 2).toFixed(1)}) / a; if (c <= 0.0) return vec2(0.0, -1.0);
  c = sqrt(c); vec2 q = (vec2(UP_TO, -UP_TO) - o.z) / (abs(d.z) < 1e-5 ? 1e-5 : d.z); return vec2(max(b - c, min(q.x, q.y)), min(b + c, max(q.x, q.y)));
}
`;
/** What the rays meet in one share of their way: the mean there. (Where hardly anything is about, a look at a block of cells is enough.) */
export const MET_FS = `${HEAD}precision highp sampler3D;
uniform sampler3D u_body; uniform sampler2D u_over; uniform vec2 u_middle; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_scale, u_which; uniform vec4 u_size; out vec4 o;
${WITHIN}
float at(vec3 p, float lod) { return textureLod(u_body, vec3(p.xy / ${LIFTED.side}, (p.z - plane(p.xy)) / ${(2 * LIFTED.reach).toFixed(2)} + 0.5), lod).x; }
void main() {
  o = vec4(0.0, 0.0, 0.0, 1.0); vec2 px = gl_FragCoord.xy / u_size.xy * u_size.zw - u_middle; vec3 v = px.x * u_right + px.y * u_up, d = normalize(u_forward * u_focal + v), s = u_target + v * u_scale; vec2 w = within(s, d); if (w.y <= w.x) return;
  float l = (w.y - w.x) / ${MET.shares}.0, fine = max(1.2 * u_scale, 0.03), n = clamp(ceil(l / (4.0 * fine)), 1.0, 20.0), dt = l / n, sum = 0.0, lod = max(log2(0.25 * dt / ${(LIFTED.side / LIFTED.n).toFixed(4)}) - 0.4, 0.0);
  for (float i = 0.5; i < n; i += 1.0) {
    vec3 p = s + (w.x + l * u_which + dt * i) * d; float c = textureLod(u_over, p.xy / ${(2 * EXT).toFixed(1)} + 0.5, 0.0).x; if (c < 1e-4 || abs(p.z - plane(p.xy)) > ${LIFTED.reach.toFixed(2)}) continue;
    float m = at(p, lod + 2.0); if (m * c * dt > 0.004) m = 0.25 * (at(p - 0.375 * dt * d, lod) + at(p - 0.125 * dt * d, lod) + at(p + 0.125 * dt * d, lod) + at(p + 0.375 * dt * d, lod)); sum += c * m * SLOWER(p.z - plane(p.xy));
  }
  o.x = sum / n;
}`;
/** How a studio galaxy stands from the side, as the programs take it; how high its lifted gas may stand. */
export const upTo = (s: Side6): number => LIFTED.reach + 0.25 + bendMost(s);
export const sideValues = (s: Side6, high = 1): Record<string, Value> => ({ u_bend: s.bend, u_flare: [s.flare - 1, FLARE_FROM * RADIUS, (1.05 - FLARE_FROM) * RADIUS], u_lifts: [upTo(s), (1 - 1 / s.tall) / high] });
/** What the rays of a view at rest meet, made ready (nothing for a view whose it is already: `key`). */
export function metJobs(card: Card6, l: Lifted6, e: Eye6, eye: Record<string, Value>, warp: readonly number[], key = '', side: Side6 | null = null): MakeJob<'rays'>[] {
  if (key && side) key += `|${JSON.stringify(side)}`;
  if (key && l.key === key) return [];
  const by = Math.min(1, Math.sqrt(MET.most / (e.width * e.height))), w = Math.ceil(by * e.width), h = Math.ceil(by * e.height), said = (k: string): MakeJob<'rays'> => ({ kind: 'rays', units: 1, step: 1, weight: 1, draw: () => { l.key = k; } });
  if (!l.met || l.met.w !== w || l.met.h !== h) { card.free(l.met); l.met = card.pic(w, h, card.gl.R16F, true, null, MET.shares); }
  const met = l.met, fs = side ? metOwn() : MET_FS, v: Record<string, Value> = { ...(side ? sideValues(side, l.high) : {}), ...eye, u_warp: warp, u_body: l.body, u_over: l.over, u_size: [w, h, e.width, e.height] };
  return [said(''), ...Array.from({ length: MET.shares }, (_, i) => card.pass<'rays'>('rays', met, FULL_VS, fs, () => ({ ...v, u_which: i }), 0.4, i)), said(key)];
}
/** What the rays and the stars' light ask for it: the lifted gas on a ray (o + t d) at t, a place so high over the plane; `k`: where in the picture the ray ends (0 to 1). */
export const LIFTED_AT = `
uniform sampler3D u_lifted; uniform sampler2D u_over; uniform vec3 u_shown;          // (how much of it shows; whether as the rays meet it; how high the veil stands)
#ifdef OWN
// (a studio galaxy's may hold much more, and stand higher: its veil fades out before it ends, or its end shows as a line close in)
#define TO_NOTHING(z) (1.0 - smoothstep(0.45, 0.95, abs(z) / ${LIFTED.reach.toFixed(2)}))
#else
#define TO_NOTHING(z) 1.0
#endif
float lifted(vec2 k, float t, vec2 w, vec3 p, float z) {
  if (t < w.x || t > w.y) return 0.0;
  return u_shown.x * (u_shown.y > 0.5 ? textureLod(u_lifted, vec3(k, (t - w.x) / (w.y - w.x)), 0.0).x : textureLod(u_over, p.xy / ${(2 * EXT).toFixed(1)} + 0.5, 0.0).x * exp(-abs(z) / u_shown.z) / (2.0 * u_shown.z) * TO_NOTHING(z));
}
`;
export const liftedValues = (l: Lifted6, veil: Veil6, shown: number, tall = 1): Record<string, Value> => ({ u_lifted: veil === 'still' && l.met ? l.met : l.body, u_over: l.over, u_shown: [shown, veil === 'still' ? 1 : 0, l.high * tall] });
/** The programs of it, to be begun before they are asked for. */
export const liftPrograms = (own = false): Array<readonly [string, string]> => (own ? [metOwn()] : [LIFT_FS, OVER_FS, MET_FS]).map((fs) => [FULL_VS, fs] as const);
const metOwn = (): string => MET_FS.replace(HEAD, `${HEAD}#define OWN\n`);
