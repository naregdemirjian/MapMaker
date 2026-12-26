// Look 6 of the galaxies (D3023): the graphics card's programs that lay what the user has painted by hand
// (galaxy6-touches.ts says where a stroke is, how much of it, and in which tiles of a map; galaxy6-touches-make.ts gives
// out the work). Lengths are in units of the plan.
import { BLOCK, FLOWN, FLOWS, HEAD, LAID, NOISE, TOLD } from './galaxy6-glsl.ts';
import { DRAWN, ENDS, FINE, HELD, PIECES_ROW, REACH, TILES_ROW, WANDER, WAVER, WILD } from './galaxy6-touches.ts';

/** A tile's numbers (galaxy6-touches.ts, `Tiles6`); the way from the nearest place of its stroke's course; how much of the stroke lies so far off. */
const COURSE = `
uniform highp sampler2D u_tiles, u_pieces;
vec4 told(int n, int k) { return texelFetch(u_tiles, ivec2(3 * (n % ${TILES_ROW}) + k, n / ${TILES_ROW}), 0); }
// (o.z: how far along its course that place is)
vec3 besides(vec2 p, vec4 t) {
  float best = 1e30; vec3 o = vec3(0.0); int from = int(t.z), to = from + int(t.w);
  for (int i = from; i < to; i++) {
    ivec2 at = ivec2(2 * (i % ${PIECES_ROW}), i / ${PIECES_ROW}); vec4 s = texelFetch(u_pieces, at, 0); vec2 u = s.zw - s.xy, a = p - s.xy; float l = dot(u, u), f = l > 0.0 ? clamp(dot(a, u) / l, 0.0, 1.0) : 0.0; a -= f * u;
    l = dot(a, a); if (l < best) { best = l; s = texelFetch(u_pieces, at + ivec2(1, 0), 0); o = vec3(a, mix(s.x, s.y, f)); }
  }
  return o;
}
// (galaxy6-touches.ts has the same: how fine a brush is; the place of the painted course that one of the wandering stroke belongs to; how its edge wavers)
float fineOf(float w) { w /= ${FINE.toFixed(3)}; return 1.0 / (1.0 + w * w); }
#ifdef GENTLE
// (a stream of old stars bends slowly: by short bends it was pinched to a cord here and there)
#define BENT 2.8
#else
#define BENT 1.0
#endif
vec2 wander(vec2 p, float w, uint lot) {
  vec2 k = p / (BENT * w), l = k / ${WANDER.long[0].toFixed(3)}, m = k / ${WANDER.long[1].toFixed(3)}, v = vec2(pn(vec3(l + vec2(2.3, 8.9), 0.5), lot + 51u), pn(vec3(l + vec2(9.1, 3.7), 0.5), lot + 53u)) + ${WANDER.less.toFixed(3)} * vec2(pn(vec3(m + vec2(6.7, 1.3), 0.5), lot + 52u), pn(vec3(m + vec2(1.9, 5.3), 0.5), lot + 54u));
  return p + w * (${WANDER.by[0].toFixed(3)} + ${WANDER.by[1].toFixed(3)} * fineOf(w)) * v / sqrt(1.0 + 0.25 * dot(v, v));
}
float waver(vec2 p, float w, float soft, uint lot) {
  vec2 k = p / w;
#ifdef GENTLE
  // (old stars have long since mixed: only slow waves are left)
  return w * 0.1 * pn(vec3(k / 3.2 + 3.7, 0.5), lot + 41u);
#endif
  float a = pn(vec3(k / ${WAVER.long[0].toFixed(3)} + 3.7, 0.5), lot + 41u) + ${WAVER.less[0].toFixed(3)} * pn(vec3(k / ${WAVER.long[1].toFixed(3)} + 1.9, 0.5), lot + 42u) + ${WAVER.less[1].toFixed(3)} * pn(vec3(k / ${WAVER.long[2].toFixed(3)} + 6.1, 0.5), lot + 43u);
  return w * (${WAVER.by[0].toFixed(3)} + ${WAVER.soft.toFixed(3)} * soft + ${WAVER.by[1].toFixed(3)} * fineOf(w)) * a / sqrt(1.0 + 0.25 * a * a);
}
float eased(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float cover(float off, float wide, float soft) {
  float q = off / (0.5 * wide); if (q >= ${REACH.toFixed(2)}) return 0.0;
  return (1.0 - soft) * (1.0 - eased((q - 0.86) / 0.28)) + soft * exp(-1.65 * q * q) * (1.0 - eased((q - 1.25) / 0.45));
}
#ifdef GENTLE
// (D3025: a stream of old stars, as the shells of real galaxies are: old stars turn back where their ways reach farthest, so it ends there on a clear line and fades far inward; along its course it thins out over a long way, as broad as it was. to: the way from its course; out_: which way is outward. Alike to both sides and narrowing to its ends, it was a pale sickle laid on)
float laid(vec2 to, vec2 out_, float along, vec4 t1, vec4 t2) {
  float far = 2.8 * t1.x, half_ = 0.5 * t1.x, soft = mix(t1.y, 1.0, 0.7 * fineOf(t2.y / 3.0)), x = dot(to, out_) / half_, y = length(to - x * half_ * out_) / half_, q = length(to) / half_;
  far = 1.0 - eased((t2.z / far - 1.2) / 2.0) * (1.0 - eased(min(along, t2.z - along) / far));
  return mix(0.04, 1.0, far) * (1.0 - eased((x - mix(0.55, 0.1, soft)) / mix(0.35, 1.3, soft))) * exp(-pow(max(mix(0.55, 0.1, soft) - x, 0.0) / 1.35, 1.4)) * (1.0 - eased((y - 0.1) / 1.35)) * (1.0 - eased((q - 1.15) / ${(REACH - 1.15).toFixed(2)}));
}
#endif
// how much of a stroke lies at a place (t1, t2: its tile's second and third four), its ends running out
float laid(float off, float along, vec4 t1, vec4 t2) {
  float t = (${ENDS.long[0].toFixed(3)} + ${(ENDS.long[1] - ENDS.long[0]).toFixed(3)} * t1.y) * t1.x, much = eased((t2.z / t - ${ENDS.from.toFixed(1)}) / ${(ENDS.whole - ENDS.from).toFixed(1)}), e = 1.0 - much * (1.0 - eased(min(along, t2.z - along) / t));
  return mix(${ENDS.much.toFixed(3)}, 1.0, e) * cover(off / mix(${ENDS.wide.toFixed(3)}, 1.0, e), t1.x, t1.y);
}
`;
/**
 * How much gas is to lie at a place, once its contrast is evened out (`even`), for a stroke's two amounts there: dust, as
 * dark wherever it is painted, however rich in dust the galaxy's own gas is there; and other gas. `u_whole`: of all the
 * gas's bells (a soft picture's), not of the cold sheet alone. (Two of the names here are the flows' too: others.)
 */
const WANTED = `${(LAID + TOLD).replace(/\bu_share\b/g, 'u_warmShare').replace(/\bu_seed\b/g, 'u_sheetSeed')}
uniform vec3 u_whole;
float wanted(vec2 p, vec2 much) {
  vec4 mo = textureLod(u_more, (p + EXT) / (2.0 * EXT), 0.0); float R = length(p), q = diffuse(p, mo.y);
  return (much.x / max(richness(R, mo.x) * (1.0 - u_core * exp(-R * R / (u_coreR * u_coreR))), 0.05) + much.y) / (1.0 - q + q * dot(u_whole, vec3(1.0)));
}
`;
/**
 * Here thick, there thin, by the stroke's own lot (a mean of 1): in stretches as long as the brush is wide, but not so short
 * along a fine one that it would be a row of dashes, nor so long in a broad one that it would be a few great blots; and in
 * longer ones, or dark and pale would take turns like links of a chain. `breadth`: how broad a lane of dust is along its
 * course, for the brush's breadth, by waves of three lengths: here a dark cord, there a pale veil; a fine one thins out where
 * it narrows (`cord`: how much of it lies there; a mean of 1 for the whole lane); a very broad one keeps its breadth: it has
 * threads enough inside. `least`: no narrower than this. `torn`: in a galaxy with few metals (`u_torn`: how few) the gas is
 * soft and no lane holds together, as in the photographs of dwarfs: clouds and shreds of it are left, with gaps between them.
 */
const PATCHY = `uniform float u_torn;
float patchy(vec2 p, float wide, uint lot, bool dust) { float l = clamp(1.25 * wide, 0.4, 1.2), a = (1.0 + 0.5 * fineOf(wide)) * (dust ? 1.0 - 0.6 * u_torn : 1.0); return min(exp(a * (0.4 * pn(vec3(p / (2.9 * l) + vec2(7.9, 4.3), 0.5), lot + 36u) + 0.5 * pn(vec3(p / l + vec2(5.1, 1.7), 0.5), lot + 32u) + 0.4 * pn(vec3(p / (0.34 * l) + vec2(2.9, 7.3), 0.5), lot + 33u)) - 0.29 * a * a), 3.0); }
float breadth(vec2 on, float wide, uint lot) { float l = max(2.4 * wide, 0.5); return clamp(exp((0.36 * pn(vec3(on / (2.6 * l) + vec2(3.9, 9.7), 0.5), lot + 37u) + 0.36 * pn(vec3(on / l + vec2(8.7, 3.3), 0.5), lot + 34u) + 0.26 * pn(vec3(on / (0.37 * l) + vec2(1.1, 5.9), 0.5), lot + 35u) - 0.3) / (1.0 + 0.07 * wide * wide)), 0.36, 1.1); }
float cord(inout float b, float wide, float least) { float f = fineOf(0.5 * wide), n = max(b, least), c = pow(b, mix(-0.7, 0.9, f)) / mix(0.87, 0.66, f) * b / n; b = n; return c; }
float torn(float c, vec2 p, float wide, uint lot) {
  if (u_torn <= 0.0) return c; float l = clamp(3.4 * wide, 1.8, 4.0), h = u_torn * (0.6 + 0.8 * pn(vec3(p / l + vec2(6.3, 2.9), 0.5), lot + 61u) + 0.6 * pn(vec3(p / (0.42 * l) + vec2(1.7, 8.1), 0.5), lot + 62u) + 0.35 * pn(vec3(p / (0.18 * l) + vec2(9.2, 4.4), 0.5), lot + 63u));
  return max(c - h, 0.0) / max(1.0 - h, 0.3);
}
`;
/**
 * A parcel of what is painted (galaxy6-glsl.ts, `carried`): it takes what the brush has laid at its place; the flows
 * carry it, those alone that are smaller than the brush is wide; before the smallest it is drawn to the course, here a
 * dense lane, there none. Where it comes to lie it is told how much gas it is, so that with its contrast evened out as
 * all gas's there is as much of it as the brush says (`u_mean`, `u_pmean`, `u_meanBy`, `u_tighter`, `u_pow`: galaxy6-near-glsl.ts, `even`).
 */
const PAINTED = `${HEAD}${NOISE}${COURSE}${WANTED}${PATCHY}
${FLOWS}uniform sampler2D u_mean, u_pmean; uniform float u_meanBy, u_tighter, u_pow;
bool painted(int n, int a, out vec2 p, out float w, out float zj) {
  vec4 t0 = told(n, 0), t1 = told(n, 1), t2 = told(n, 2); int ii = int(t0.x) * ${BLOCK} + a % ${BLOCK}, jj = int(t0.y) * ${BLOCK} + a / ${BLOCK}; uint h = hsh(ii, jj, u_l, u_seed + 77u), lot = uint(t2.x + 0.5); w = zj = 0.0;
  p = vec2(u_x0, u_y0) + (vec2(ii, jj) + vec2(float(h & 1023u), float((h >> 10) & 1023u)) / 1023.0) * u_q; if (dot(p, p) > 395.0) return false;
  float wide = t2.y, b = 1.0, c = 1.0; vec2 on = wander(p, wide, lot); vec3 to = besides(on, t0); if (t1.z > 0.0) { b = breadth(on - to.xy, wide, lot); c = cord(b, wide, 4.0 * u_q / t1.x); }
  c *= laid(max(length(to.xy) + waver(p, wide, t1.y, lot), 0.0) / b, to.z, t1, t2); if (t1.z > 0.0) c = torn(c, p, wide, lot); if (c <= 0.002) return false;
  c *= patchy(p, wide, lot, t1.z > 0.0); bool drawn = false;
  for (int o = 0; o <= u_no; o++) {
    if (!drawn && (o == u_no || u_L[o] < 0.5 * wide)) { drawn = true; p -= ${DRAWN.toFixed(3)} * clamp(0.5 + 0.8 * pn(vec3(p / (1.4 * wide) + vec2(2.7, 8.3), 0.5), lot + 31u), 0.0, 1.0) * besides(wander(p, wide, lot), t0).xy; }
    if (o == u_no) break;
    float st = u_L[o] / (${HELD.toFixed(3)} * wide); st = 1.0 / (1.0 + st * st); if (st < 0.02) continue;
${FLOWN('u_wid * st')}  }
  vec2 k = (p + EXT) / (2.0 * EXT) * u_meanBy; float m = max(textureLod(u_mean, k, 0.0).x, 1e-4), pm = max(textureLod(u_pmean, k, 0.0).x * u_tighter, 1e-4);
  w = u_share * m * pow(wanted(p, c * t1.zw) * pm / m, 1.0 / u_pow); return true;
}
`;
/** Every painted parcel a point without data (${BLOCK} by ${BLOCK} a tile), added into the four cells about it, as the galaxy's own (galaxy6-glsl.ts, PARCELS; PARCEL_FS). */
export const PAINTED_VS = `${PAINTED}
uniform float u_d, u_N, u_clump, u_clL; uniform vec2 u_land; flat out ivec2 v_c; flat out vec3 v_w;
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_c = ivec2(0); v_w = vec3(0.0); }
void main() {
  vec2 p; float w, zj; if (!painted(gl_VertexID / ${BLOCK * BLOCK}, gl_VertexID % ${BLOCK * BLOCK}, p, w, zj)) { gone(); return; }
  vec2 u = (p - u_land) / u_d - 0.5;
  if (u.x < 0.0 || u.y < 0.0 || u.x >= u_N - 1.0 || u.y >= u_N - 1.0) { gone(); return; }
  if (u_clump > 0.0) { float c1 = pn(vec3(p.x / u_clL + 5.7, p.y / u_clL + 2.3, 0.0), u_seed + 920u), c2 = pn(vec3(p.x / (0.45 * u_clL) + 1.9, p.y / (0.45 * u_clL) + 7.1, 0.0), u_seed + 921u); w *= exp(u_clump * (0.8 * c1 + 0.6 * c2) - 0.5 * u_clump * u_clump); }
  vec2 i0 = floor(u); v_c = ivec2(i0); v_w = vec3(u - i0, w); gl_PointSize = 2.0; gl_Position = vec4((i0 + 1.0) / u_N * 2.0 - 1.0, 0.0, 1.0);
}`;
/** No cell of the gas holds more than this once strokes are laid: where the contrast is hardest (dwarfs) many parcels in one cell were more than the picture can hold, and the blur made a black square of it. */
export const HELD_FS = `${HEAD}out vec4 o; void main() { o = vec4(30000.0); }`;
/** Where a tile's parcels come to lie: the corners of the box that nine of them span (nothing: the first number over the second), a cell for each tile. */
export const REACHED_FS = `${PAINTED}
uniform int u_many; out vec4 o;
void main() {
  int n = int(gl_FragCoord.y) * ${TILES_ROW} + int(gl_FragCoord.x); vec2 lo = vec2(1e9), hi = vec2(-1e9);
  if (n < u_many) for (int k = 0; k < 9; k++) { vec2 p; float w, z; if (painted(n, min((k % 3) * ${BLOCK / 2}, ${BLOCK - 1}) + ${BLOCK} * min((k / 3) * ${BLOCK / 2}, ${BLOCK - 1}), p, w, z)) { lo = min(lo, p); hi = max(hi, p); } }
  o = vec4(lo, hi);
}`;

/** A tile as a square of the picture (`u_side`: how wide it is; `u_land`, `u_d`, `u_N`: the picture's corner, the width of its cells, how many a side). */
export const TILE_VS = `${HEAD}
uniform highp sampler2D u_tiles; uniform float u_side, u_d, u_N; uniform vec2 u_land; flat out int v_n;
void main() {
  int n = gl_VertexID / 6, k = gl_VertexID % 6; vec4 t = texelFetch(u_tiles, ivec2(3 * (n % ${TILES_ROW}), n / ${TILES_ROW}), 0); v_n = n;
  vec2 at = t.xy + vec2(k == 1 || k == 2 || k == 4 ? 1.0 : 0.0, k == 2 || k == 4 || k == 5 ? 1.0 : 0.0); gl_Position = vec4((at * u_side - 20.0 - u_land) / (u_d * u_N) * 2.0 - 1.0, 0.0, 1.0);
}`;
/** A place in a tile's square, and how much of its stroke lies there; `WAVY`: the edge wavers, as gas's does. */
const PLACE = `${HEAD}${NOISE}${COURSE}
uniform float u_d; uniform vec2 u_land; flat in int v_n; out vec4 o;
float here(out vec2 p, out vec4 t) {
  vec4 t0 = told(v_n, 0), t2 = told(v_n, 2); t = told(v_n, 1); p = u_land + gl_FragCoord.xy * u_d; uint lot = uint(t2.x + 0.5); vec3 to = besides(wander(p, t2.y, lot), t0); float off = length(to.xy);
#ifdef WAVY
  off += waver(p, t2.y, t.y, lot);
#endif
#ifdef GENTLE
  return laid(to.xy * max(off, 0.0) / max(length(to.xy), 1e-6), p / max(length(p), 1e-6), to.z, t, t2);
#endif
  return laid(max(off, 0.0), to.z, t, t2);
}
`;
const wavy = (t: string): string => t.replace(HEAD, `${HEAD}#define WAVY\n`), gentle = (t: string): string => t.replace(HEAD, `${HEAD}#define GENTLE\n`);
/** What Clear dust leaves of the gas (its exponent the stroke's first amount). */
export const LEFT_FS = wavy(`${PLACE}void main() { vec2 p; vec4 t; float c = here(p, t); o = vec4(exp(-c * t.z)); }`);
/** So many times the old disc's light (the picture's first number alone), as a stream of old stars has it: even a hard brush's edge is a slope, for they have long since mixed; here a little more of them, there a little less; a fine stream, or it would be a line drawn on the galaxy, is paler, and all but gone here and there. `FADED_OLDER_FS`: on a smooth galaxy, which has next to no disc, it is added: so much of the light a whole one would have there (`u_before`: what there is). */
export const OLDER_FS = gentle(wavy(`${PLACE}
#ifdef FADED
uniform sampler2D u_before;
#endif
void main() { vec2 p; vec4 t; float c = here(p, t); vec4 t2 = told(v_n, 2); uint lot = uint(t2.x + 0.5); float f = fineOf(t2.y / 3.0), l = max(4.6 * t2.y, 0.9 * f);
  c *= (1.0 - 0.3 * f) * exp((0.2 + 0.66 * f) * pn(vec3(p / l + vec2(4.4, 0.6), 0.5), lot + 32u) + (0.08 + 0.27 * f) * pn(vec3(p / (0.37 * l) + vec2(2.9, 7.3), 0.5), lot + 33u) - 0.07 - 0.3 * f); o = vec4(1.0 + c * t.z, 1.0, 1.0, 1.0);
#ifdef FADED
  o = vec4(c * t.z * texelFetch(u_before, ivec2(gl_FragCoord.xy), 0).x, 0.0, 0.0, 0.0);
#endif
}`)), FADED_OLDER_FS = OLDER_FS.replace(HEAD, `${HEAD}#define FADED\n`);
/** A picture's first number as it is. */
export const BEFORE_FS = `${HEAD}uniform sampler2D u_src; out vec4 o; void main() { o = vec4(texelFetch(u_src, ivec2(gl_FragCoord.xy), 0).x, 0.0, 0.0, 1.0); }`;
/** A tint: its colour by how much of it lies there, and how much (up to all). */
export const TINT_FS = wavy(`${PLACE}
void main() {
  // (at half strength more than half: over light of a colour of its own a tint tells little)
  vec2 p; vec4 t; float c = 1.0 - pow(1.0 - min(here(p, t) * t.z, 1.0), 2.8), n = told(v_n, 2).w; if (c <= 0.0) discard;
  o = vec4(vec3(mod(n, 256.0), mod(floor(n / 256.0), 256.0), floor(n / 65536.0)) / 255.0 * c, c);
}`);
/** How much gas a stroke asks for, spread out evenly (`wanted`), times `u_much`. */
export const WANTED_FS = `${PLACE}${WANTED}uniform float u_much; void main() { vec2 p; vec4 t; float c = here(p, t); o = vec4(u_much * wanted(p, c * t.zw), 0.0, 0.0, 0.0); }`;
/**
 * Dust painted in a galaxy with few metals (`u_lost`: how few): as much of it as makes a lane dark is many times the gas,
 * which would shine in the light of the young stars round about; and where these are born nearly everywhere, their holes
 * would sweep it all away. So there it has less of all that, and it stays dark (`u_want`: what is painted, against the
 * galaxy's own gas): how much is kept of the light the gas throws about, of its glow, and of the holes.
 */
export const KEPT_FS = `${HEAD}
uniform sampler2D u_mean, u_want; uniform float u_lost; out vec4 o;
void main() { vec2 k = gl_FragCoord.xy / vec2(textureSize(u_want, 0)); float w = textureLod(u_want, k, 0.0).x; o = vec4(1.0 - u_lost * w / (w + textureLod(u_mean, k, 0.0).x + 1e-9), 0.0, 0.0, 1.0); }`;
/** So much of the holes, and of the young stars' light on the gas, is kept (`u_part`: where the picture begins on the map, as a share of it, and how wide a cell is). */
export const KEPT_AT_FS = `${HEAD}uniform sampler2D u_kept; uniform vec3 u_part; uniform float u_by; out vec4 o; void main() { o = vec4(pow(textureLod(u_kept, u_part.xy + gl_FragCoord.xy * u_part.z, 0.0).x, u_by)); }`;
/** The same, here thick, there thin: a soft picture's. */
export const THICK_FS = `${PLACE}${WANTED}${PATCHY}
void main() {
  vec4 t0 = told(v_n, 0), t = told(v_n, 1), t2 = told(v_n, 2); vec2 p = u_land + gl_FragCoord.xy * u_d; uint lot = uint(t2.x + 0.5); vec2 on = wander(p, t2.y, lot); vec3 to = besides(on, t0); float b = 1.0, c = 1.0;
  if (t.z > 0.0) { b = breadth(on - to.xy, t2.y, lot); c = cord(b, t2.y, 2.5 * u_d / t.x); }
  c *= laid(length(to.xy) / b, to.z, t, t2); if (t.z > 0.0) c = torn(c, p, t2.y, lot);
  o = vec4(wanted(p, c * patchy(p, t2.y, lot, t.z > 0.0) * t.zw), 0.0, 0.0, 0.0);
}`;
/** The most a stretch of a stroke shines, against the mean of them all. */
export const STARRIEST = 6;
/** How much of its stars: its two amounts (Star birth's, Stars') as the picture's second and third number; some of its stretches shine, others are quiet, as galaxy6-touches.ts (`paintedClusters`) has it. */
export const STARRY_FS = wavy(`${PLACE}
void main() {
  vec2 p; vec4 t; float c = here(p, t); vec4 t2 = told(v_n, 2); uint lot = uint(t2.x + 0.5); vec2 k = p / (t2.y * t2.w);
  float un = 0.75 * pn(vec3(k + vec2(1.3, 4.1), 0.5), lot + 11u) + 0.65 * pn(vec3(2.7 * k + vec2(7.7, 2.9), 0.5), lot + 12u) + 0.35 * pn(vec3(7.0 * k + vec2(3.1, 9.3), 0.5), lot + 13u); vec2 a = vec2(${(0.9 * WILD.birth).toFixed(3)}, ${(0.6 * WILD.stars).toFixed(3)});          // (the older, the more evenly)
  o = vec4(0.0, c * t.zw * min(exp(a * un - 0.55 * a * a), ${STARRIEST.toFixed(1)}), 0.0);
}`);
/**
 * The smooth pictures the gas's contrast is evened out against, where something is painted: where the galaxy has little gas
 * of its own (`u_want`: what is painted there, so much of it as leaves the numbers small) they go by that; else they stay.
 */
export const EVENED_FS = `${HEAD}
uniform sampler2D u_mean, u_pmean, u_want; uniform bool u_second; out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); float m = texelFetch(u_mean, p, 0).x, all = max(m, texelFetch(u_want, p, 0).x);
  o = vec4(u_second ? mix(0.85, texelFetch(u_pmean, p, 0).x, m / max(all, 1e-6)) : all, 0.0, 0.0, 1.0);
}`;
