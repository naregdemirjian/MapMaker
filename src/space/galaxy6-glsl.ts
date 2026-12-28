// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, B to E): the graphics card's programs that
// make a galaxy. They draw nothing anyone sees: they fill the pictures a made galaxy holds (galaxy6-make.ts), which the
// camera's programs read. Lengths are in units of the plan (20 to each side of the middle).

/** The numbers of chance (galaxy6-lots.ts has the same) and the noise with its slope. */
export const NOISE = `
const float EXT = 20.0;
// (what a corner's number is stirred from is a sum: worked out once for a cell, it takes one addition a corner, D3030)
const uint HI = 374761393u, HJ = 668265263u, HK = 83492791u, HS = 1274126177u;
uint stirred(uint h) { h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 16)) * 1103515245u; return h ^ (h >> 15); }
uint hsh(int i, int j, int k, uint s) { return stirred(uint(i) * HI + uint(j) * HJ + uint(k) * HK + s * HS); }
vec3 gc(uint h) { return vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) - 511.5; }
const float PN = 1.0 / (511.5 * 0.191);
// (one, but no program is to know it beforehand: the corners' shares are then rounded as they always were, and every galaxy stays what it is to the last bit)
float one(uint s) { return float(min(s | 1u, 1u)); }
void corner(uint h, vec3 at, float w, vec3 dw, inout vec4 o) { vec3 g = gc(stirred(h)); float d = dot(g, at); o.x += w * d; o.yzw += w * g + dw * d; }
// (the noise, and its slope)
vec4 pnd(vec3 p, uint s) {
  vec3 f0 = floor(p), f = p - f0, k = f - 1.0; ivec3 c = ivec3(f0); uint h = uint(c.x) * HI + uint(c.y) * HJ + uint(c.z) * HK + s * HS;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), e = 30.0 * f * f * (f - 1.0) * (f - 1.0), v = 1.0 - u, w = mix(v, u, one(s)); vec4 o = vec4(0.0);
  float a = v.x * v.y, x = -e.x * v.y, y = v.x * -e.y; corner(h, f, a * v.z, vec3(x * v.z, y * v.z, a * -e.z), o); corner(h + HK, vec3(f.xy, k.z), a * w.z, vec3(x * w.z, y * w.z, a * e.z), o);
  a = v.x * w.y; x = -e.x * w.y; y = v.x * e.y; corner(h + HJ, vec3(f.x, k.y, f.z), a * v.z, vec3(x * v.z, y * v.z, a * -e.z), o); corner(h + HJ + HK, vec3(f.x, k.yz), a * w.z, vec3(x * w.z, y * w.z, a * e.z), o);
  a = w.x * v.y; x = e.x * v.y; y = w.x * -e.y; corner(h + HI, vec3(k.x, f.yz), a * v.z, vec3(x * v.z, y * v.z, a * -e.z), o); corner(h + HI + HK, vec3(k.x, f.y, k.z), a * w.z, vec3(x * w.z, y * w.z, a * e.z), o);
  a = w.x * w.y; x = e.x * w.y; y = w.x * e.y; corner(h + HI + HJ, vec3(k.xy, f.z), a * v.z, vec3(x * v.z, y * v.z, a * -e.z), o); corner(h + HI + HJ + HK, k, a * w.z, vec3(x * w.z, y * w.z, a * e.z), o);
  return o * PN;
}
// (the noise alone)
float pn(vec3 p, uint s) {
  vec3 f0 = floor(p), f = p - f0, k = f - 1.0; ivec3 c = ivec3(f0); uint h = uint(c.x) * HI + uint(c.y) * HJ + uint(c.z) * HK + s * HS;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), v = 1.0 - u, w = mix(v, u, one(s)); float a = v.x * v.y, o = a * v.z * dot(gc(stirred(h)), f); o += a * w.z * dot(gc(stirred(h + HK)), vec3(f.xy, k.z));
  a = v.x * w.y; o += a * v.z * dot(gc(stirred(h + HJ)), vec3(f.x, k.y, f.z)); o += a * w.z * dot(gc(stirred(h + HJ + HK)), vec3(f.x, k.yz));
  a = w.x * v.y; o += a * v.z * dot(gc(stirred(h + HI)), vec3(k.x, f.yz)); o += a * w.z * dot(gc(stirred(h + HI + HK)), vec3(k.x, f.y, k.z));
  a = w.x * w.y; o += a * v.z * dot(gc(stirred(h + HI + HJ)), vec3(k.xy, f.z)); o += a * w.z * dot(gc(stirred(h + HI + HJ + HK)), k);
  return o * PN;
}
`;

export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
/** What is left of the dust where gas glows (its stars' light and wind have cleared most of it), by the glow's column and the sheet's depth (units of the plan): added up over the sheet (the kit's \`flat8.cleared\`). */
const LEFT = `
uniform float u_clear;
float left(float glow, float deep) {
  float p = glow / (2.5066 * 0.70711 * deep); vec3 q = p * exp(-vec3(2.25, 0.5625, 0.0)); return 1.0 - u_clear * dot(vec3(0.24, 0.46, 0.30), q / (q + 6.0));
}
`;

/** The most sizes of flow a parcel is carried by. */
export const MOST_SIZES = 20;

/** What the flows' programs ask. */
export const FLOWS = `uniform int u_no, u_laneO, u_lane2O, u_nt, u_l;
uniform float u_x0, u_y0, u_q, u_share, u_dr, u_wand, u_swirl, u_wid, u_lane2, u_zc, u_dz, u_soft; uniform uint u_seed;
uniform sampler2D u_plan, u_bends, u_tab;
uniform float u_L[${MOST_SIZES}], u_zsc[${MOST_SIZES}]; uniform mat3 u_R[${MOST_SIZES}]; uniform vec3 u_off[${MOST_SIZES}];
`;
/** One size of flow (the `o`-th) carries a parcel on, `st` times as strongly as it does the gas in an arm (`wide`: how wide each strand is). */
export const FLOWN = (wide: string): string => `    // where the flow is looked up is bent by a slow field and wound by the turning
    vec2 b = textureLod(u_bends, (p + EXT) / (2.0 * EXT), 0.0).xy;
    float L = u_L[o], r = length(p) + 1e-6, t = r / u_dr; int it = min(int(t), u_nt - 2); float ft = t - float(it);
    vec4 t0 = texelFetch(u_tab, ivec2(it, o), 0), t1 = texelFetch(u_tab, ivec2(it + 1, o), 0); float ph = mix(t0.x, t1.x, ft), s = t0.y, am = mix(t0.z, t1.z, ft);
    float c = cos(ph), sn = sin(ph); vec2 pb = p + b, q = vec2(c * pb.x + sn * pb.y, -sn * pb.x + c * pb.y); mat3 R = u_R[o];
    vec4 n = pnd(R * vec3(q / L, zj * u_zsc[o]) + u_off[o], u_seed + uint(o));
    float lw = max(5.0 * L, 0.35), mm = st * max(0.0, 1.0 + u_wand * pn(vec3(q / lw + u_off[o].yz, 0.5 + u_off[o].x), u_seed + 500u + uint(o)));
    vec2 g = (n.yzw * R).xy;                                   // the slope in the turned-back place
    float tx = (g.x * q.y - g.y * q.x) * s / (r * r); vec2 e = vec2(c * g.x - sn * g.y, sn * g.x + c * g.y), dd = e + tx * p; float k = am * L * mm / (1.0 + s * s), w3 = (o & 1) == 1 ? u_swirl : -u_swirl;
    p += k * (dd + w3 * vec2(-dd.y, dd.x));
    if (u_wid > 0.0) {
      uint h2 = hsh(ii + 7919 * o, jj, u_l, u_seed + 78u), h3 = hsh(jj, ii + 7919 * o, u_l, u_seed + 79u);
      p += ${wide} * L * 2.0 * (vec2(float((h2 & 1023u) + ((h2 >> 10) & 1023u)), float((h3 & 1023u) + ((h3 >> 10) & 1023u))) / 1023.0 - 1.0);
    }
`;
/**
 * A parcel's way (plan, B). From its number it finds its place, takes the gas laid there, and is carried a short way by
 * each size of flow, the largest first, and twice by the arms' own pull to their lanes. (The kit's `flow7.carry`; the
 * test of it: kit5/card/.) `carried`: false where there is no gas; else where it comes to lie, how much gas it brings, its height.
 */
const CARRY = `
${FLOWS}vec4 plan(vec2 p) { return textureLod(u_plan, (p + EXT) / (2.0 * EXT), 0.0); }
bool carried(int ii, int jj, out vec2 p, out float w, out float zj) {
  uint h = hsh(ii, jj, u_l, u_seed + 77u); w = zj = 0.0;
  p = vec2(u_x0, u_y0) + (vec2(ii, jj) + vec2(float(h & 1023u), float((h >> 10) & 1023u)) / 1023.0) * u_q;
  if (dot(p, p) > 380.0) return false;
  vec4 m0 = plan(p); w = m0.x * u_share; if (w < 2.5e-5) return false;
  float st = m0.y; zj = u_zc + (float((h >> 20) & 1023u) / 1023.0 - 0.5) * u_dz;
  for (int o = 0; o <= u_no; o++) {
    // the lanes gather their gas once more before the smallest flows net them, here a crisp lane, there a feathered one
    if (o == u_lane2O && u_lane2 > 0.0) { float q1 = pn(vec3(p.x / 1.3 + 13.7, p.y / 1.3 + 4.9, 0.5), u_seed + 905u); p += u_lane2 * clamp(0.55 + 0.7 * q1, 0.1, 1.0) * plan(p).zw; }
    if (o == u_laneO) p += plan(p).zw;
    if (o == u_no) break;
${FLOWN('u_wid')}  }
  if (u_soft > 0.0) {
    // gas leaves a line on the side it is carried to by the turning: that side is soft, the other sharp
    float f = (float((ii & 1) + 2 * (jj & 1) + 4 * (u_l & 1)) + float((h >> 5) & 1023u) / 1024.0) / 8.0;
    float w2 = u_soft * exp(0.8 * pn(vec3(p.x / 0.45 + 17.3, p.y / 0.45 + 5.1, 0.5), u_seed + 900u)) * -log(1.0 - 0.98 * f);
    p += (0.6 * p + 0.8 * vec2(p.y, -p.x)) / (length(p) + 1e-6) * w2;
  }
  return true;
}
`;
/** Parcels to a side of a block, in which a close piece's are drawn (galaxy6-near.ts). */
export const BLOCK = 64;
/**
 * Every parcel a point without data, carried, then added into the four cells about it. A whole galaxy's stand in rows of
 * u_ns; a close piece's in blocks (u_blocks: their numbers, u_row to a row), those alone that can come to lie in it: the
 * same parcels whichever piece asks for them, so that two pieces side by side are one. u_land: the picture's corner.
 */
const PARCELS = (piece: boolean): string => `${HEAD}${NOISE}${CARRY}
uniform int u_ns; uniform float u_d, u_N, u_clump, u_clL; uniform vec2 u_land; flat out ivec2 v_c; flat out vec3 v_w;
${piece ? 'uniform highp usampler2D u_blocks; uniform int u_row;' : ''}
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_c = ivec2(0); v_w = vec3(0.0); }
void main() {
  ${piece ? `int n = gl_VertexID / ${BLOCK * BLOCK}, a = gl_VertexID % ${BLOCK * BLOCK}; ivec2 at = ivec2(texelFetch(u_blocks, ivec2(n % u_row, n / u_row), 0).xy) * ${BLOCK}; int ii = at.x + a % ${BLOCK}, jj = at.y + a / ${BLOCK};` : 'int ii = gl_VertexID % u_ns, jj = gl_VertexID / u_ns;'}
  vec2 p; float w, zj; if (!carried(ii, jj, p, w, zj)) { gone(); return; }
  vec2 u = (p - u_land) / u_d - 0.5;
  if (u.x < 0.0 || u.y < 0.0 || u.x >= u_N - 1.0 || u.y >= u_N - 1.0) { gone(); return; }
  if (u_clump > 0.0) { float c1 = pn(vec3(p.x / u_clL + 5.7, p.y / u_clL + 2.3, zj / u_clL), u_seed + 920u), c2 = pn(vec3(p.x / (0.45 * u_clL) + 1.9, p.y / (0.45 * u_clL) + 7.1, zj / (0.45 * u_clL)), u_seed + 921u); w *= exp(u_clump * (0.8 * c1 + 0.6 * c2) - 0.5 * u_clump * u_clump); }
  vec2 i0 = floor(u); v_c = ivec2(i0); v_w = vec3(u - i0, w); gl_PointSize = 2.0; gl_Position = vec4((i0 + 1.0) / u_N * 2.0 - 1.0, 0.0, 1.0);
}`;
export const PARCEL_VS = PARCELS(false), PIECE_VS = PARCELS(true);
/** Where a block's parcels come to lie: the corners of the box that nine of them span (nothing: the first number over the second). u_first: the picture's first block. */
export const PROBE_FS = `${HEAD}${NOISE}${CARRY}
uniform ivec2 u_first; out vec4 o;
void main() {
  ivec2 b = (u_first + ivec2(gl_FragCoord.xy)) * ${BLOCK}; vec2 lo = vec2(1e9), hi = vec2(-1e9);
  for (int k = 0; k < 9; k++) { vec2 p; float w, z; if (carried(b.x + min((k % 3) * ${BLOCK / 2}, ${BLOCK - 1}), b.y + min((k / 3) * ${BLOCK / 2}, ${BLOCK - 1}), p, w, z)) { lo = min(lo, p); hi = max(hi, p); } }
  o = vec4(lo, hi);
}`;
export const PARCEL_FS = `${HEAD}
flat in ivec2 v_c; flat in vec3 v_w; uniform vec4 u_mask; out vec4 o;
void main() { ivec2 d = ivec2(floor(gl_FragCoord.xy)) - v_c; if (d.x < 0 || d.x > 1 || d.y < 0 || d.y > 1) discard; o = u_mask * (v_w.z * (d.x == 0 ? 1.0 - v_w.x : v_w.x) * (d.y == 0 ? 1.0 - v_w.y : v_w.y)); }`;

/** A triangle over the whole picture. */
export const FULL_VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0), 0.0, 1.0); }`;

/** The most cells to each side a blur reaches. */
export const MOST_REACH = 40;
/** The most a picture's numbers hold. Where flows fold, gas can pile up beyond it in one cell (seen in a burst, whose gas is dense; by lot); blurred, that cell became a wide square of what is no number, and the whole picture black (D3024). */
const HOLDS = '65504.0';
/**
 * Up to four blurs of different widths at once, along one side of the picture. u_from: each blur's own number of the
 * source (0 to 3); u_w: their shares at 0, 1, 2 … cells off. u_sum: the four are added with these weights into one (the
 * second way round), else kept apart.
 */
export const BLUR_FS = `${HEAD}
uniform sampler2D u_src; uniform ivec2 u_dir; uniform int u_reach; uniform vec4 u_w[${MOST_REACH + 1}], u_sum; uniform ivec4 u_from; uniform bool u_one; out vec4 o;
vec4 at(ivec2 p) { vec4 v = min(texelFetch(u_src, clamp(p, ivec2(0), textureSize(u_src, 0) - 1), 0), ${HOLDS}); return vec4(v[u_from.x], v[u_from.y], v[u_from.z], v[u_from.w]); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = u_w[0] * at(p);
  for (int k = 1; k <= u_reach; k++) s += u_w[k] * (at(p + k * u_dir) + at(p - k * u_dir));
  o = min(u_one ? vec4(dot(s, u_sum), 0.0, 0.0, 1.0) : s, ${HOLDS});
}`;

/** The mean of blocks of cells; u_pow > 0: of (a cell over the smooth picture u_mean) raised to that power (the kit's `even`). */
export const BLOCK_FS = `${HEAD}
uniform sampler2D u_src, u_mean; uniform int u_n; uniform float u_pow; out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) * u_n, S = textureSize(u_src, 0); float s = 0.0, c = 0.0; vec2 k = 1.0 / (float(u_n) * vec2(textureSize(u_mean, 0)));
  for (int j = 0; j < u_n; j++) for (int i = 0; i < u_n; i++) {
    ivec2 q = p + ivec2(i, j); if (q.x >= S.x || q.y >= S.y) continue;
    float a = texelFetch(u_src, q, 0).x; if (u_pow > 0.0) a = pow(max(a, 0.0) / max(textureLod(u_mean, (vec2(q) + 0.5) * k, 0.0).x, 1e-4), u_pow);
    s += a; c += 1.0;
  }
  o = vec4(s / max(c, 1.0), 0.0, 0.0, 1.0);
}`;

/** Where the gas of a place stands and how it is lit, the same for the whole galaxy's cells and the close pieces' (x: units of the plan, k: the same as a share of the map). */
export const LAID = `
uniform sampler2D u_sheet, u_more; uniform float u_wave[3], u_share, u_shareIn, u_shareOut, u_r0, u_rw; uniform uint u_seed, u_lot;
float smooth01(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
// (what part of the gas here is diffuse: less in the inner disc's threads, more where little cold gas is)
float diffuse(vec2 x, float cold) { float q = mix(u_shareIn, u_share, smooth01((length(x) - u_r0) / u_rw)); return q + (max(u_shareOut, q) - q) * (1.0 - cold); }
// the middle of the cold sheet, that waves up and down
float middle(vec2 x, vec4 sh) { return sh.x + 0.85 * sh.y * (u_wave[0] * pn(vec3(x / 0.30, 0.5), u_seed + 41u) + u_wave[1] * pn(vec3(x / 0.13, 0.5), u_seed + 42u) + u_wave[2] * pn(vec3(x / 0.055, 0.5), u_seed + 43u)); }
`;
/** The holes young clusters blow; how rich in dust the gas is; the newborn stars' light on it; the disc's warp. */
export const TOLD = `${LEFT}
uniform vec2 u_fed; uniform float u_hole, u_core, u_coreR, u_zgrad, u_dustOut, u_dustFade, u_kappa, u_ref, u_gain, u_ball, u_ballH, u_cap, u_rag, u_ragL, u_lwarp, u_leak, u_ly; uniform vec4 u_disc;
// (dense gas gives way last, so that the holes' edges follow the threads: \`rel\`, the column against the broad one)
// (a burst in the middle is fed as fast as it blows: dust lies across it, \`u_fed\`)
float hollowed(float holes, float rel, float R) { holes *= 1.0 - u_fed.x * exp(-R * R / u_fed.y); return exp(-u_hole * holes / (1.0 + u_fed.x * u_fed.x * holes / 12.0) / pow(max(rel, 0.15), 0.7)) * (1.0 - u_core * exp(-R * R / (u_coreR * u_coreR))); }
float richness(float R, float rim) { return clamp(pow(10.0, -u_zgrad * (R - 8.0)), 0.25, 2.2) * smooth01((u_dustOut - rim) / u_dustFade); }
// the light leaks out unevenly, so that no knot is round: how far off it is looked up (units; the waves as much wider in a smaller galaxy as the way is: else its light falls into dots, D3020), and how strong it comes
vec2 leaks(vec2 x) { x *= 0.06 / u_lwarp; return u_leak * u_lwarp * vec2(0.8 * pn(vec3(x / 0.16 + vec2(3.3, 6.1), 0.5), u_lot + 931u) + 0.5 * pn(vec3(x / 0.07 + vec2(3.3, 6.1), 0.5), u_lot + 933u), 0.8 * pn(vec3(x / 0.16 + vec2(3.3, 6.1), 0.5), u_lot + 930u) + 0.5 * pn(vec3(x / 0.07 + vec2(3.3, 6.1), 0.5), u_lot + 932u)); }
float lit(float light, vec2 x) {
  float rg = u_rag * (0.7 * (1.2 - 2.4 * abs(pn(vec3(x / u_ragL + vec2(3.3, 6.1), 0.5), u_lot + 934u))) + 0.6 * pn(vec3(x / (0.5 * u_ragL) + vec2(3.3, 6.1), 0.5), u_lot + 935u));
  return u_cap * (1.0 - exp(-max(light * exp(rg - 0.5 * u_rag * u_rag), 0.0) / u_cap));
}
// the disc's slow warp, which stars and gas share
// (D3032: the very middle has no angle, and Apple's cards make no number of one asked for there: white dots in the heart from the side)
float warped(vec2 x, float R) { float wa = smooth01((R - u_disc.y) / u_disc.z); return u_disc.x * wa * wa * sin(atan(x.y, x == vec2(0.0) ? 1.0 : x.x) - u_disc.w); }
`;
/**
 * What the gas's last two programs share: the gas of a cell as four bells standing one on another (the kit's `stack`):
 * the cold sheet, thin, waving up and down; the diffuse gas as three soft leaves about its own middle.
 */
const STACK = `${LAID}
uniform sampler2D u_gas, u_mean, u_pmean, u_warm; uniform float u_block, u_pow; uniform vec3 u_leaf;
// (the cold gas's contrast evened out within a few hundred parsecs, its broad amount kept: the kit's 'even')
float even(ivec2 p) {
  float a = texelFetch(u_gas, p, 0).x; if (u_pow >= 1.0) return a;
  vec2 k = (vec2(p) + 0.5) / (u_block * vec2(textureSize(u_mean, 0))); float m = textureLod(u_mean, k, 0.0).x;
  return m * pow(max(a, 0.0) / max(m, 1e-4), u_pow) / max(textureLod(u_pmean, k, 0.0).x, 1e-4);
}
`;

/** The gas's column alone (solar masses a square parsec), before any hole: where stars are born, and what holes and glow are measured by. */
export const COLUMN_FS = `${HEAD}${NOISE}${STACK}
uniform float u_d; uniform int u_n; out vec4 o;
void main() {
  float s = 0.0;
  for (int j = 0; j < u_n; j++) for (int i = 0; i < u_n; i++) {
    ivec2 p = ivec2(gl_FragCoord.xy) * u_n + ivec2(i, j); vec2 x = (vec2(p) + 0.5) * u_d - 20.0, k = (x + 20.0) / 40.0; float q = diffuse(x, textureLod(u_more, k, 0.0).y);
    s += even(p) * (1.0 - q) + q * dot(textureLod(u_warm, k, 0.0).xyz, vec3(1.0));
  }
  o = vec4(s / float(u_n * u_n), 0.0, 0.0, 1.0);
}`;

/** The heights at which a column of gas is added up: 24, thin in the middle of the sheet, wider outward (the kit's `slices`). */
export const HEIGHTS = 24;
/**
 * The gas picture (plan, C): the dust's column, the height of its middle (the disc's warp in it), its depth, the glow's
 * column. The holes young clusters blow, how rich in dust the gas is, and the hydrogen that glows in it, added up over
 * HEIGHTS heights: the glow goes as the density squared, but gas past a certain density is not lit through and stays dark.
 * u_only: which of the four bells count as dust: all, or the diffuse gas alone (close in it has a picture of its own: its
 * column before any hole then takes the glow's place).
 */
export const GAS_FS = `${HEAD}${NOISE}${STACK}${TOLD}
uniform sampler2D u_holes, u_broad, u_light; uniform vec2 u_size; uniform vec4 u_only; uniform float u_zs[${HEIGHTS}], u_ws[${HEIGHTS}], u_deep; out vec4 o;
void main() {
  vec2 k = gl_FragCoord.xy / u_size, x = k * 40.0 - 20.0; ivec2 p = ivec2(k * vec2(textureSize(u_gas, 0))); float R = length(x);
  vec4 sh = textureLod(u_sheet, k, 0.0), mo = textureLod(u_more, k, 0.0); float q = diffuse(x, mo.y);
  float mid = middle(x, sh), tw = max(0.42 * sh.w, 0.008);
  vec4 c = vec4(even(p) * (1.0 - q), q * textureLod(u_warm, k, 0.0).xyz), z = vec4(0.0), t = vec4(u_deep, vec3(tw));
  for (int n = 0; n < 3; n++) z[n + 1] = sh.z + sh.w * (u_leaf[n] + 0.35 * pn(vec3(x / 0.5, 3.7 * float(n)), u_seed + 51u)) - mid;
  c *= step(vec4(1e-3), c); vec4 s = vec4(0.0);
  for (int l = 0; l < ${HEIGHTS}; l++) { vec4 e = (vec4(u_zs[l]) - z) / t; s += u_ws[l] * exp(-0.5 * e * e); }
  vec4 a = c / max(s, 1e-9) * step(vec4(1e-9), s);
  float col = dot(c, vec4(1.0)), hole = hollowed(texelFetch(u_holes, p, 0).x, col / (textureLod(u_broad, k, 0.0).x + 0.5), R), rich = richness(R, mo.x), g = hole * rich * u_kappa, r1 = hole * rich / (max(rich, 0.05) * u_ref);
  float light = u_gain > 0.0 ? lit(textureLod(u_light, k + leaks(x) / 40.0, 0.0).x, x) : 0.0;
  float C = 0.0, m = 0.0, v = 0.0, G = 0.0;
  for (int l = 0; l < ${HEIGHTS}; l++) {
    vec4 e = (vec4(u_zs[l]) - z) / t, b = a * exp(-0.5 * e * e); float r = dot(b, vec4(1.0)) * r1, y = u_zs[l] / u_ballH, rho = dot(b, u_only);
    C += u_ws[l] * rho; m += u_ws[l] * u_zs[l] * rho; v += u_ws[l] * u_zs[l] * u_zs[l] * rho; G += u_ws[l] * light * (r * r * exp(-r) + u_ball * exp(-0.5 * y * y));
  }
  float n = max(C, 1e-6); m /= n;
  float deep = sqrt(max(v / n - m * m, 1e-5)); G *= u_gain;
  o = vec4(C * g * left(G, deep), (mid + m + warped(x, R)) * u_ly, deep * u_ly, u_only.x > 0.0 ? G : C);
}`;

/** A picture in the cells of a coarser one, all four numbers. */
export const COARSE_FS = `${HEAD}
uniform sampler2D u_src; uniform vec2 u_size; out vec4 o;
void main() { o = textureLod(u_src, gl_FragCoord.xy / u_size, 0.0); }`;

/**
 * A sheet made calm (D3017): the sheet's depth as the mean of its heights' squares, so that both can be blurred, and back:
 * the waves its height had are in its depth then. The disc's slow warp stands aside meanwhile. Lengths times u_ly.
 */
export const CALMER_FS = `${HEAD}
uniform sampler2D u_src; uniform vec2 u_size; uniform vec4 u_disc; uniform float u_ly; uniform bool u_back; out vec4 o;
void main() {
  vec2 k = gl_FragCoord.xy / u_size, x = k * 40.0 - 20.0; vec4 a = textureLod(u_src, k, 0.0); float R = length(x), wa = smoothstep(0.0, 1.0, (R - u_disc.y) / u_disc.z), slow = u_disc.x * wa * wa * (x.y * cos(u_disc.w) - x.x * sin(u_disc.w)) / max(R, 1e-3);
  if (u_back) { o = vec4(a.x, (a.y + slow) * u_ly, sqrt(max(a.z - a.y * a.y, 1e-5)) * u_ly, a.w); return; }
  vec2 z = a.yz / u_ly - vec2(slow, 0.0); o = vec4(a.x, z.x, dot(z, z), a.w);
}`;

/** Where the map ends for what is painted by hand: from here to there (units) its haze and its glow go. */
export const PAST_MAP = [18.6, 19.8] as const;
/** A cluster's age as it is kept (million years): a thousand more for each eighth of a halving of how far (units) its stars may stray at most (D3023: those a brush has painted stay under it; galaxy6-touches.ts, `heldBy`). */
export const HELD = `float ageIn(float a) { return a < 1000.0 ? a : a - 1000.0 * floor(a / 1000.0); }
float strayIn(float a) { return a < 1000.0 ? 1e9 : exp2(-0.125 * floor(a / 1000.0)); }
// (D3023: how much of a cluster's light is seen so far out: a galaxy's young light ends with its disc (\`ends\`: where, over how much), what a brush has painted shines wherever it is; and how near the map's end, or past it, a painted one is: there no haze can hold what is not drawn of it as stars, and it shines as a point)
float shinesAt(float a, vec2 p, vec2 ends) { float e = clamp((ends.x - length(p)) / ends.y, 0.0, 1.0); return a < 1000.0 ? e * e * (3.0 - 2.0 * e) : 1.0; }
float pastMap(float a, vec2 p) { return a < 1000.0 ? 0.0 : smoothstep(${PAST_MAP[0].toFixed(1)}, ${PAST_MAP[1].toFixed(1)}, max(abs(p.x), abs(p.y))); }
`;
/** The clusters' list: their places (x, y, height, mass) and, in a second picture, their ages (million years) and keys. */
const LIST = `
uniform highp sampler2D u_list; uniform highp usampler2D u_keys; uniform int u_wide;
vec4 cluster(int n) { return texelFetch(u_list, ivec2(n % u_wide, n / u_wide), 0); }
uvec2 more(int n) { return texelFetch(u_keys, ivec2(n % u_wide, n / u_wide), 0).xy; }
${HELD}float ageOf(int n) { return ageIn(uintBitsToFloat(more(n).x)); }
`;
/** The widest glow of one cluster (units): a card draws no spot of more than some 1,020 dots, and a wider one would end in a square. Only the great clusters of the smallest galaxies come to it (D3022). */
const WIDEST = 0.89;
/**
 * A round soft spot for each young cluster. u_what 0: the hole its winds and blasts have blown (larger with age and mass);
 * 1: the light it throws on the gas about it (a bright small heart, hollow in the middle once it is some million years old);
 * 2: that light, and beside it the way from a place to the cluster (units), as often as it is bright there.
 * u_corner, u_px: where the picture begins, how many of its cells a unit is; u_between: only lights so wide (units).
 */
export const SPOT_VS = `${HEAD}${NOISE}${LIST}
uniform int u_what; uniform uint u_seed; uniform vec2 u_corner, u_between, u_fades; uniform float u_N, u_px, u_size, u_age, u_least, u_hollow, u_core, u_burst, u_burstL, u_norm, u_steep; flat out vec2 v_c; flat out vec4 v_s; flat out float v_k;
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_c = vec2(0.0); v_s = vec4(1.0); v_k = 0.0; }
void main() {
  vec4 c = cluster(gl_VertexID); float a = ageOf(gl_VertexID), px = u_px, r, k; if (a >= u_age || c.w <= u_least) { gone(); return; }
  if (u_what == 0) { r = u_size * pow(c.w, 0.3) * sqrt(max(a, 1.0) / 5.0) * px; k = clamp((a - 2.0) / 8.0, 0.0, 1.3) * pow(c.w, 0.25); v_s = vec4(1.0, 0.0, 0.0, 0.0); r = max(r, 0.6); }
  else {
    // (births come in bursts, stretch by stretch of an arm)
    float bu = exp(u_burst * (0.85 * pn(vec3(c.xy / u_burstL + vec2(3.3, 6.1), 0.5), u_seed + 960u) + 0.55 * pn(vec3(c.xy / (0.4 * u_burstL) + vec2(3.3, 6.1), 0.5), u_seed + 961u)) - 0.5 * u_burst * u_burst);
    r = u_size * pow(c.w, 0.42) * (0.5 + a / 8.0) * pow(bu, 0.2) * px; r = min(r, ${WIDEST} * px); k = pow(1.0 - a / u_age, 0.6) * pow(c.w / 60.0, u_steep) * bu * u_norm;
    // (far out, where a cluster's stars fade from the map, its cloud goes with them)
    float kept = uintBitsToFloat(more(gl_VertexID).x); k *= kept < 1000.0 ? min(3.0 * smoothstep(0.0, 1.0, (u_fades.x - length(c.xy)) / u_fades.y), 1.0) : 1.0 - pastMap(kept, c.xy);
    if (r < u_between.x * px || r >= u_between.y * px) { gone(); return; }
    // three spots in one: each no narrower than half a cell, its light kept
    vec3 w = max(vec3(1.0, 0.55, 0.33) * r, 0.5), q = vec3(1.0, 0.55, 0.33) * r / w; v_s = vec4(q.x * q.x, -clamp(a / 4.0, 0.0, 1.0) * u_hollow * q.y * q.y, u_core * q.z * q.z, 0.0);
  }
  if (k <= 0.0) { gone(); return; }
  v_c = (c.xy - u_corner) * px; v_k = k; v_s.w = r; gl_PointSize = 2.0 * ceil(3.7 * max(r, 0.5)) + 1.0; gl_Position = vec4(v_c / u_N * 2.0 - 1.0, 0.0, 1.0);
}`;
export const SPOT_FS = `${HEAD}
uniform int u_what; uniform vec4 u_mask; uniform float u_px; flat in vec2 v_c; flat in vec4 v_s; flat in float v_k; out vec4 o;
void main() {
  vec2 d = gl_FragCoord.xy - v_c; float q = dot(d, d);
  if (u_what == 0) { o = u_mask * (v_k * exp(-0.5 * q / (v_s.w * v_s.w))); return; }
  vec3 w = max(vec3(1.0, 0.55, 0.33) * v_s.w, 0.5); float k = v_k * dot(v_s.xyz, exp(-0.5 * q / (w * w))); o = u_what == 2 ? k * vec4(1.0, -d / u_px, 0.0) : u_mask * k;
}`;

/**
 * The smooth lights (plan, E; the kit's `light8`), Suns a square parsec seen from above before any dust: the old disc,
 * breaking to a steeper one near its rim, a weak wave on the arms, thinner beside a bar; the bar and the bulge about it,
 * a round body, wide faint wings, and how high these stand; the stars of 0.3 to 1 billion years, mottled as star birth
 * left them. u_plan: the arms' wave, how unevenly far the rim reaches, the mottling.
 */
export const LIGHT_FS = LIGHTS(false), RINGED_LIGHT_FS = LIGHTS(true);
function LIGHTS(ringed: boolean): string {
  return `${HEAD}
uniform sampler2D u_plan; uniform float u_d, u_ly, u_scale, u_on, u_sun, u_h, u_rb, u_ho, u_rag, u_dip, u_dipR, u_bar, u_barW, u_barH, u_taper, u_turn, u_box, u_boxH, u_boxWaist, u_boxAt, u_wing, u_wingR, u_wingH, u_ball, u_ballR, u_ballQ, u_ballN, u_ballB, u_mid, u_mottle, u_mottleIn; uniform vec2 u_boxR, u_off, u_at; uniform vec3 u_dipQ, u_barAt, u_soft; uniform vec2 u_oval; uniform float u_cut; out vec4 o;
float smooth01(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
void main() {
  // (u_at: a lopsided disc's own middle; u_oval: the middle drawn out along the bar's line)
  vec2 x = gl_FragCoord.xy * u_d - 20.0; float R = length(x - u_at) + 1e-3; vec4 pl = textureLod(u_plan, (x + 20.0) / 40.0, 0.0);
  float Rr = R * (1.0 - 0.12 * u_rag * pl.y * smooth01((R - 7.0) / 6.0)), rim = smooth01((19.6 - max(R, length(x))) / (2.5 + 1.5 * length(u_at))), past = max(Rr - u_rb, 0.0);
  float disc = u_sun * exp(-(min(Rr, u_rb) - 8.18) / u_h - past / u_ho) * rim * pl.x;${ringed ? `
  // (a ring's own old stars: what empties the disc beside a bar leaves them)
  float ring = u_sun * exp(-(min(R, u_rb) - 8.18) / u_h) * rim * pl.w;` : ''}
  float mot = exp(-(Rr - 8.18) / (1.15 * u_h) - past * (1.0 / (1.4 * u_ho) - 1.0 / (1.15 * u_h))) * rim * u_mid * 5.0 * max(1.0 + mix(u_mottleIn, u_mottle, smooth01((R - 1.1 * u_scale) / (0.8 * u_scale))) * (clamp(pl.z, 0.2, 3.0) - 1.0), 0.1);
  vec2 y = x - u_off; float B = u_barAt.x; R = length(y) + 1e-3;
  // the bar: brightest at the heart, narrower and fainter outward, its ends turning over into the arms that trail from them
  float turn = u_turn * u_on * smooth01((R / B - 0.5) / 0.75), ct = cos(turn), st = sin(turn); vec2 yb = vec2(ct * y.x - st * y.y, st * y.x + ct * y.y);
  vec2 b = abs(vec2(dot(yb, u_barAt.yz), dot(yb, vec2(-u_barAt.z, u_barAt.y))));
  float s, wide = u_barW * B * (1.0 - u_taper * min(pow(b.x / B, 2.0), 1.0)), bar = u_bar * u_on * exp(-pow(b.x / (u_soft.x * B), u_soft.y) - pow(b.y / wide, u_soft.z)), in7 = smooth01((u_cut - R) / 2.0);
  // (a bar is made of the disc's own stars, old and of middle age: beside it few are left, in an oval drawn out along it, unevenly)
  float gone = u_dip * u_on * exp(-pow(length(vec2(b.x, b.y / u_dipQ.x)) * (1.0 + u_dipQ.y * pl.y) / (u_dipR * B), 4.0)); disc *= 1.0 - gone; mot *= 1.0 - u_dipQ.z * gone;${ringed ? ' disc += ring;' : ''}
  if (u_oval.x < 1.0) R = length(vec2(dot(y, u_barAt.yz), dot(y, vec2(-u_barAt.z, u_barAt.y))) * vec2(sqrt(u_oval.x), 1.0 / sqrt(u_oval.x))) + 1e-3;
  s = length((u_oval.y == 1.0 ? b : b * vec2(sqrt(u_oval.y), 1.0 / sqrt(u_oval.y))) / u_boxR); float box = u_box * exp(-s), bh = (b.x - u_boxAt * B) / (0.13 * B), hb = u_boxH * (1.0 + u_boxWaist * u_on * (exp(-bh * bh) - 0.5)) * (1.0 - 0.4 * smooth01((s - 3.0) / 3.0));
  float wing = u_wing * exp(-R / u_wingR) * in7, ball = u_ball * exp(-u_ballB * pow(max(R / u_ballR, 0.012), 1.0 / u_ballN)) * in7, hq = u_ballQ * length(vec2(0.7 * R, 0.04)), mid = bar + box + wing + ball;
  o = vec4(disc, mid, max((bar * u_barH + box * hb + wing * u_wingH + ball * max(hq, u_barH)) / max(mid, 1e-6), 0.1) * u_ly, mot);
}`;
}

/** The ages (million years) at which a cluster's light is known (galaxy6-light.ts). */
export const LIGHT_AGES = 15;
/** The most parcels a cluster's undrawn light is strewn in. */
export const STREW = 24;
/**
 * Lots of a cluster's own (from its key): whether it holds together (then `one(age)` of what is not drawn of it as stars
 * shines as one point, if that is over ONE_LEAST Suns); where its loose stars stand, in clumps within clumps. The camera
 * draws by the same lots.
 */
export const CLUMPS = `
float un(uint k, int n) { return (float(hsh(int(k), n, 0, 7300u)) + 0.5) / 4294967296.0; }
float bell(uint k, int n) { return sqrt(-2.0 * log(max(un(k, n), 1e-9))) * cos(6.2831853 * un(k, n + 1)); }
const float ONE_LEAST = 300.0;
float one(float age) { return 0.5 * exp(-age / 250.0); }
bool holds(uint key) { return un(hsh(int(key), 0, 7050, 7300u), 0) < 0.12; }
vec2 strewn(uint key, uint k) { uint a = hsh(int(key), int(6.0 * un(k, 0)), 7100, 7300u), b = hsh(int(key), int(24.0 * un(k, 1)), 7200, 7300u); return vec2(0.75 * bell(a, 0) + 0.45 * bell(b, 0) + 0.40 * bell(k, 2), 0.75 * bell(a, 2) + 0.45 * bell(b, 2) + 0.40 * bell(k, 4)); }
`;
/**
 * The young light (plan, E; the kit's `stars8._rest`): each cluster's light in a few parcels, strewn as its stars are. The
 * first number: what is not drawn as stars (nor as the one point a cluster that holds together shines as); the second:
 * what is, for the light the dust throws about.
 */
export const STREW_VS = `${HEAD}${NOISE}${LIST}${CLUMPS}
uniform float u_N, u_ages[${LIGHT_AGES}], u_total[${LIGHT_AGES}], u_drawn[${LIGHT_AGES}], u_unit, u_gain, u_apart; uniform vec3 u_young; flat out ivec2 v_c; flat out vec4 v_w;
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_c = ivec2(0); v_w = vec4(0.0); }
void main() {
  int n = gl_VertexID / ${STREW}, a = gl_VertexID % ${STREW}; vec4 c = cluster(n); int many = min(${STREW}, 3 + int(2.0 * sqrt(c.w))); if (a >= many) { gone(); return; }
  uvec2 m = more(n); float kept = uintBitsToFloat(m.x), age = ageIn(kept), w = shinesAt(kept, c.xy, u_young.xy) * u_young.z * c.w * 64.0; if (w <= 0.0) { gone(); return; }
  int i = 1; while (i < ${LIGHT_AGES - 1} && age >= u_ages[i]) i++; float t = clamp((age - u_ages[i - 1]) / (u_ages[i] - u_ages[i - 1]), 0.0, 1.0), all = mix(u_total[i - 1], u_total[i], t) * w, on = mix(u_drawn[i - 1], u_drawn[i], t) * w, off = all - on;
  if (holds(m.y)) { float f = one(age); if (off * f > ONE_LEAST) off *= 1.0 - f; }
  // (u_apart, D3024: about a small galaxy's burst such light is made more, painted groups' is not)
  if (kept >= 1000.0) off *= u_apart * (1.0 - pastMap(kept, c.xy));
  // (the youngest still shine through the dust they were born in)
  float veil = 0.35 + 0.65 * min(age / 4.0, 1.0); vec2 p = c.xy + min(min(0.026 + 0.0015 * age, 0.30) / u_unit, strayIn(kept)) * strewn(m.y, hsh(int(m.y), a, 7301, 7300u)), u = (p + 20.0) / 40.0 * u_N - 0.5, i0 = floor(u);
  if (u.x < 0.0 || u.y < 0.0 || u.x >= u_N - 1.0 || u.y >= u_N - 1.0) { gone(); return; }
  v_c = ivec2(i0); v_w = vec4(u - i0, vec2(off, on) * veil * u_gain / float(many)); gl_PointSize = 2.0; gl_Position = vec4((i0 + 1.0) / u_N * 2.0 - 1.0, 0.0, 1.0);
}`;
export const STREW_FS = `${HEAD}
flat in ivec2 v_c; flat in vec4 v_w; out vec4 o;
void main() { ivec2 d = ivec2(floor(gl_FragCoord.xy)) - v_c; if (d.x < 0 || d.x > 1 || d.y < 0 || d.y > 1) discard; o = vec4(v_w.zw * (d.x == 0 ? 1.0 - v_w.x : v_w.x) * (d.y == 0 ? 1.0 - v_w.y : v_w.y), 0.0, 1.0); }`;

/** How rich in dust the gas is: from its radius (metals), and its ragged rim (u_more's first number). */
const RICH = `${LEFT}
uniform float u_ly;
// (the dust before the glow cleared it)
float dustAt(vec4 g) { return g.x / left(g.w, max(g.z, 1e-3) / u_ly); }
uniform float u_zgrad, u_dustOut, u_dustFade, u_kappa;
float smooth01(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float richAt(sampler2D more, vec2 k) { float R = length(k * 40.0 - 20.0); return clamp(pow(10.0, -u_zgrad * (R - 8.0)), 0.25, 2.2) * smooth01((u_dustOut - textureLod(more, k, 0.0).x) / u_dustFade); }
// (from the light of the drawn stars' surroundings and the gas: what the dust throws about; from the glow round about and the dust: hydrogen's thin glow; neither yet brought to its amount)
uniform float u_half, u_full, u_half2, u_over;
float thrown(vec4 s, float d) { return 0.5 * (s.y + s.z) * d / (d + u_half + 1e-9); }
// (it stands high over the layer: in a small galaxy it closes over the holes, \`u_over\`)
float thin(float g, float d) { return g / (g + u_full + 1e-12) * mix(d / (d + u_half2 + 1e-9), 0.5, u_over); }
// (SLIGHT, D3024: in a small galaxy hardly any dust stops the light of its young on the way, and it goes far out through the holes. What gas it comes upon shines as its density squared, or, where that is much, as the light that comes: threads and torn shells, and dark between them; and where a cloud has more than its light is enough for, its threads still stand out from it: by the gas for that beside it, so far off: u_thread, on the two sides where there is least)
#ifdef SLIGHT
uniform float u_slight, u_thread;
float threaded(sampler2D gas, vec2 k, float d) { float s = 1e9; for (int i = 0; i < 6; i++) { float a = 0.5235988 * float(i); vec2 v = u_thread * vec2(cos(a), sin(a)); s = min(s, dustAt(textureLod(gas, k + v, 0.0)) + dustAt(textureLod(gas, k - v, 0.0))); } s = d / (0.5 * s + 0.25 * d + 1e-9); return min(s * s, 3.0); }
float alight(float g, float d) { float q = g / (u_full + 1e-12), n = d / (u_half2 + 1e-9); n *= n; return q * n / (q + n + 1e-9); }
#endif
// (KEPT: less of both where dust is painted in a galaxy with few metals: galaxy6-touches-glsl.ts, D3023)
#ifdef KEPT
uniform sampler2D u_kept;
float keptAt(vec2 k) { float v = textureLod(u_kept, k, 0.0).x; return v * v * v; }
#define THROWN(s, d, k) (keptAt(k) * thrown(s, d))
float thinly(float g, float d, float kept) { return g / (g + u_full + 1e-12) * mix(kept * d / (d + u_half2 + 1e-9), 0.5, u_over); }
#ifdef SLIGHT
#define THIN(g, d, k) mix(thinly(g, d, keptAt(k)), keptAt(k) * alight(g, d) * threaded(u_gas, k, d), u_slight)
#else
#define THIN(g, d, k) thinly(g, d, keptAt(k))
#endif
#else
#define THROWN(s, d, k) thrown(s, d)
#ifdef SLIGHT
#define THIN(g, d, k) mix(thin(g, d), alight(g, d) * threaded(u_gas, k, d), u_slight)
#else
#define THIN(g, d, k) thin(g, d)
#endif
#endif
// (LAIN: where Star birth is painted, the gas is measured against what was laid there as well, as a galaxy's own is against its own: else any of it shone as much as all, and the veil was flat up to a hard edge; but the galaxy's own gas, \`m\` of it, shines half as strongly as by its own measure all the same, or a stroke had a dark seam about it, D3023)
#ifdef LAIN
uniform sampler2D u_lain, u_own;
#define LAIN_OF(d, half, p, m) ((d + half + 1e-9) * max(1.0 / (d + half + p + 1e-9), 0.5 * min(m, d) / ((min(m, d) + half + 1e-9) * (d + 1e-9))))
#endif
`;
/**
 * What must be measured over a whole galaxy before its haze can be laid, each cell the mean of a block of u_n by u_n
 * cells of the haze. u_what 0: the drawn stars' light about them, the gas, the glow, the dust; 1: the light thrown about
 * and the thin glow, before they are brought to their amounts.
 */
export const GLEAN_FS = `${HEAD}${RICH}
uniform sampler2D u_soft, u_gas, u_glow, u_more; uniform int u_n, u_what; out vec4 o;
void main() {
  vec4 s = vec4(0.0); vec2 S = vec2(textureSize(u_soft, 0)); ivec2 p = ivec2(gl_FragCoord.xy) * u_n;
  for (int j = 0; j < u_n; j++) for (int i = 0; i < u_n; i++) {
    ivec2 q = p + ivec2(i, j); vec2 k = (vec2(q) + 0.5) / S; vec4 a = texelFetch(u_soft, q, 0), g = textureLod(u_gas, k, 0.0); g.x = dustAt(g); float gas = g.x / (max(richAt(u_more, k), 0.02) * u_kappa);
    s += u_what == 0 ? vec4(0.5 * (a.y + a.z), gas, g.w, g.x) : vec4(THROWN(a, gas, k), THIN(dot(textureLod(u_glow, k, 0.0).xy, vec2(0.5)), g.x, k), a.x, 0.0);
  }
  o = s / float(u_n * u_n);
}`;
/** The haze: the young light left over with what the dust throws about; hydrogen's thin glow along the arms; both Suns a square parsec. */
export const HAZE_FS = `${HEAD}${RICH}
uniform sampler2D u_soft, u_gas, u_glow, u_more; uniform float u_thrown, u_thin; out vec4 o;
void main() {
  vec2 k = gl_FragCoord.xy / vec2(textureSize(u_soft, 0)); vec4 s = texelFetch(u_soft, ivec2(gl_FragCoord.xy), 0); float d = dustAt(textureLod(u_gas, k, 0.0));
  o = vec4(s.x + u_thrown * THROWN(s, d / (max(richAt(u_more, k), 0.02) * u_kappa), k), u_thin * THIN(dot(textureLod(u_glow, k, 0.0).xy, vec2(0.5)), d, k), 0.0, 1.0);
#ifdef LAIN
  float metal = max(richAt(u_more, k), 0.02) * u_kappa, p = textureLod(u_lain, k, 0.0).x, m = dustAt(textureLod(u_own, k, 0.0));
  o.xy = vec2(s.x + (o.x - s.x) * LAIN_OF(d / metal, u_half, p, m / metal), o.y * LAIN_OF(d, u_half2, p * metal, m));
#endif
}`;

/** (D3024) One of these programs for a small galaxy. */
export const slightly = (fs: string): string => fs.replace(HEAD, `${HEAD}#define SLIGHT\n`);
export const KEPT_GLEAN_FS = GLEAN_FS.replace(HEAD, `${HEAD}#define KEPT\n`), KEPT_HAZE_FS = HAZE_FS.replace(HEAD, `${HEAD}#define KEPT\n`), LAIN_HAZE_FS = HAZE_FS.replace(HEAD, `${HEAD}#define LAIN\n`), KEPT_LAIN_HAZE_FS = HAZE_FS.replace(HEAD, `${HEAD}#define KEPT\n#define LAIN\n`);

/** Four cells of a picture of one number as the four numbers of one cell, to be brought back at a quarter of the cost. */
export const PACK_FS = `${HEAD}
uniform sampler2D u_src; out vec4 o;
void main() { ivec2 p = 2 * ivec2(gl_FragCoord.xy); o = vec4(texelFetch(u_src, p, 0).x, texelFetch(u_src, p + ivec2(1, 0), 0).x, texelFetch(u_src, p + ivec2(0, 1), 0).x, texelFetch(u_src, p + 1, 0).x); }`;
/** The mean of blocks of u_n by u_n cells: the picture's u_of-th number. */
export const MEAN_FS = `${HEAD}
uniform sampler2D u_src; uniform int u_n, u_of; out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy) * u_n; float s = 0.0; for (int j = 0; j < u_n; j++) for (int i = 0; i < u_n; i++) s += min(texelFetch(u_src, p + ivec2(i, j), 0)[u_of], ${HOLDS}); o = vec4(s / float(u_n * u_n), 0.0, 0.0, 1.0); }`;

