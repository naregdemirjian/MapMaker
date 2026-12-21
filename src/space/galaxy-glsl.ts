// The shaders of a galaxy seen in three dimensions (D434). A galaxy is a volume of light and dust: the graphics card
// first paints its face-on maps once (where its young stars, glowing gas and dust lie in the plane, from the same
// arms, bar and bulge its star systems follow), then for every pixel follows the ray from the camera through the
// galaxy, adding the light of its parts (bulge, bar, thin and thick discs, arms, gas, a faint halo) as the dust in
// front dims and reddens it. Single stars are points in space, dimmed by the dust between them and the camera.
import { MOST_LITTLE } from './galaxy-around.ts';
import { GATE_MEAN, THREADS_MEAN } from './galaxy-side.ts';

/** Hashing and gradient noise (Perlin's improved noise, from a seed), shared by the shaders. */
const NOISE = /* glsl */ `
uint hsh(uint x) { x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
uint hsh3(ivec3 c, uint s) { return hsh(uint(c.x) * 0x8da6b343u ^ hsh(uint(c.y) * 0xd8163841u ^ hsh(uint(c.z) * 0xcb1ab31fu ^ s))); }
uint hsh2(ivec2 c, uint s) { return hsh(uint(c.x) * 0x8da6b343u ^ hsh(uint(c.y) * 0xd8163841u ^ s)); }
float g3(uint h, vec3 f) {
  h &= 15u;
  float u = h < 8u ? f.x : f.y;
  float v = h < 4u ? f.y : (h == 12u || h == 14u ? f.x : f.z);
  return ((h & 1u) == 0u ? u : -u) + ((h & 2u) == 0u ? v : -v);
}
float g2(uint h, vec2 f) {
  h &= 7u;
  float u = h < 4u ? f.x : f.y, v = h < 4u ? f.y : f.x;
  return ((h & 1u) == 0u ? u : -u) + ((h & 2u) == 0u ? 0.5 * v : -0.5 * v);
}
float noise3(vec3 p, uint s) {
  vec3 i = floor(p), f = p - i;
  ivec3 c = ivec3(i);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a0 = g3(hsh3(c, s), f), a1 = g3(hsh3(c + ivec3(1, 0, 0), s), f - vec3(1, 0, 0));
  float a2 = g3(hsh3(c + ivec3(0, 1, 0), s), f - vec3(0, 1, 0)), a3 = g3(hsh3(c + ivec3(1, 1, 0), s), f - vec3(1, 1, 0));
  float b0 = g3(hsh3(c + ivec3(0, 0, 1), s), f - vec3(0, 0, 1)), b1 = g3(hsh3(c + ivec3(1, 0, 1), s), f - vec3(1, 0, 1));
  float b2 = g3(hsh3(c + ivec3(0, 1, 1), s), f - vec3(0, 1, 1)), b3 = g3(hsh3(c + ivec3(1, 1, 1), s), f - vec3(1, 1, 1));
  return mix(mix(mix(a0, a1, u.x), mix(a2, a3, u.x), u.y), mix(mix(b0, b1, u.x), mix(b2, b3, u.x), u.y), u.z);
}
float noise2(vec2 p, uint s) {
  vec2 i = floor(p), f = p - i;
  ivec2 c = ivec2(i);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = g2(hsh2(c, s), f), b = g2(hsh2(c + ivec2(1, 0), s), f - vec2(1, 0));
  float d = g2(hsh2(c + ivec2(0, 1), s), f - vec2(0, 1)), e = g2(hsh2(c + ivec2(1, 1), s), f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(d, e, u.x), u.y) * 1.2;
}
float rand(uvec3 v) { return float(hsh(v.x * 0x9e3779b9u ^ hsh(v.y * 0x85ebca6bu ^ hsh(v.z)))) / 4294967296.0; }
`;

/** A triangle covering the whole target: every pixel is drawn once. */
export const FULLSCREEN_VS = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

/** Most arms a galaxy can have in the shaders (its own and the ones only painted). */
export const MAX_ARMS = 12;

/**
 * The face-on maps (rendered once for a galaxy): red, its young stars' light; green, its glowing gas; blue, its dust
 * (how much it dims light seen straight through the disc); alpha, how its old disc's light varies from place to
 * place. All from the place in light-years: a map of any size is the same galaxy, with less or more of its detail.
 */
/** The face-on maps' program up to their light (both looks: D904). */
const MAP_HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform vec2 u_size;
uniform vec4 u_rect;        // the square of the disc painted: its corner (x, y) and side (ly)
uniform float u_E, u_R, u_S, u_px, u_bulge, u_disc, u_inner;
uniform int u_nArms;
uniform vec4 u_armA[${MAX_ARMS}];
uniform vec4 u_armB[${MAX_ARMS}];
uniform vec4 u_bar;
uniform vec2 u_cot;
uniform uint u_seed;
out vec4 o;
${NOISE}
const float PI = 3.14159265358979;
const float RAD = PI / 180.0;
float sm(float a, float b, float x) { return smoothstep(a, b, x); }
float streaks(uint seed, float c, float s, float lr, float around, float along, int oct, bool ridged) {
  float sum = 0.0, amp = 1.0, norm = 0.0, f = 1.0;
  for (int i = 0; i < 5; i++) {
    if (i >= oct) break;
    float fo = float(i);
    float v = noise3(vec3(c * around * f + fo * 17.3, s * around * f - fo * 9.1, lr * along * f + fo * 31.7), seed);
    sum += amp * (ridged ? 1.0 - abs(v) * 2.0 : v);
    norm += amp; amp *= 0.55; f *= 2.0;
  }
  return sum / norm;
}
float cloudy(uint seed, vec2 p, float len, int oct, bool ridged) {
  float sum = 0.0, amp = 1.0, norm = 0.0, l = len * u_S;
  for (int i = 0; i < 7; i++) {
    if (i >= oct || l <= u_px * 2.2) break;
    float fo = float(i);
    float v = noise2(p / l + vec2(fo * 13.7, -fo * 7.9), seed);
    sum += amp * (ridged ? 1.0 - abs(v) * 2.0 : v);
    norm += amp; amp *= 0.55; l *= 0.5;
  }
  return norm > 0.0 ? sum / norm : 0.0;
}
/**
 * Detail finer than the whole galaxy's maps hold (D435): octaves from "from" light-years down, each coming in as the
 * map gets fine enough for it (so only close maps have it), and nothing on average, so that a close map looks as the
 * whole map does from afar.
 */
float finer(uint seed, vec2 p, float from) {
  float sum = 0.0, amp = 1.0, norm = 0.0, l = from * u_S;
  for (int i = 0; i < 5; i++) {
    float vis = smoothstep(2.2, 4.5, l / u_px);
    norm += amp;
    if (vis > 0.0) sum += amp * vis * noise2(p / l + vec2(float(i) * 5.31, -float(i) * 3.17), seed) / 0.29;
    amp *= 0.62; l *= 0.5;
  }
  return sum / norm;
}
/**
 * Dark clouds finer than the whole map holds (D435): in each octave the soft lumps of a warped noise, multiplied in
 * (mean 1 each), so that the finer ones show inside the clouds and not in the gaps between; less 1, so nothing on
 * average. (Thin threads where the noise crosses nought looked like cracked mud.)
 */
float clumps(uint seed, vec2 p, float from) {
  float f = 1.0, amp = 1.0, l = from * u_S;
  for (int i = 0; i < 5; i++) {
    float vis = smoothstep(2.2, 4.5, l / u_px);
    if (vis <= 0.0) break;
    float fo = float(i);
    vec2 q = p / (l * 1.7);
    vec2 w = vec2(noise2(q + vec2(3.1 + fo, -1.3), seed + 101u), noise2(q + vec2(-7.7, 2.9 + fo), seed + 202u));
    float c = max(0.0, noise2(p / l + w * 1.6 + vec2(fo * 5.31, -fo * 3.17), seed) + 0.05);
    f *= 1.0 + amp * vis * (c * c / 0.0549 - 1.0);
    amp *= 0.4; l *= 0.5;
  }
  return f - 1.0;
}
void main() {
  vec2 q = gl_FragCoord.xy / u_size;
  float x = u_rect.x + q.x * u_rect.z, y = u_rect.y + q.y * u_rect.z;
  float S = u_S, R = u_R;
  uint sWarp = u_seed * 7u + 1u, sStreak = u_seed * 7u + 2u, sDust = u_seed * 7u + 3u, sFine = u_seed * 7u + 4u, sClose = u_seed * 7u + 5u;
  float r0 = length(vec2(x, y));
  if (r0 > R * 1.17) { o = vec4(0.0); return; }
  // The place, pushed about a little so that nothing is a perfect spiral.
  float w1x = noise2(vec2(x, y) / (13000.0 * S), sWarp), w1y = noise2(vec2(x, y) / (13000.0 * S) + vec2(37.7, -11.3), sWarp);
  float w2x = noise2(vec2(x, y) / (2600.0 * S) + vec2(5.1, 8.7), sWarp), w2y = noise2(vec2(x, y) / (2600.0 * S) + vec2(-21.4, 44.2), sWarp);
  float push = sm(0.05, 0.3, r0 / R);
  float wx = x + (w1x * 2300.0 + w2x * 260.0) * S * push, wy = y + (w1y * 2300.0 + w2y * 260.0) * S * push;
  float r = max(1.0, length(vec2(wx, wy))), lnr = log(r), rho = r / R, lr = lnr - log(R * 0.1);
  float betaRad = PI - atan(wy, wx), beta = betaRad / RAD;
  int octA = int(clamp(floor(log2(r * 0.11 / u_px)) + 1.0, 1.0, 5.0));
  int octF = int(clamp(floor(log2(r * 0.055 / u_px)) + 1.0, 1.0, 5.0));
  // The arms: how near each is, on its inner side (toward the middle) or its outer.
  float armLight = 0.0, armBroad = 0.0, lane = 0.0, glowBand = 0.0;
  for (int k = 0; k < ${MAX_ARMS}; k++) {
    if (k >= u_nArms) break;
    vec4 A = u_armA[k], B = u_armB[k];
    // (Six turns of the circle, D902: a studio galaxy's tightly wound arms go round up to four times; today's arms lie
    // within the last three, so the others add nothing to them.)
    for (int turn = -4; turn <= 1; turn++) {
      float b = beta + 360.0 * float(turn);
      if (b < B.x - 25.0 || b > B.y + 25.0) continue;
      float lnRa = A.x - (b - A.y) * RAD * A.z;
      float d = r * (lnr - lnRa) * A.w;
      float w = B.z * (0.6 + 0.5 * min(1.0, r / (R * 0.5))) * (0.8 + 0.55 * B.w);
      if (abs(d) > w * 5.0) continue;
      float strong = pow(B.w, 1.6);
      float ends = sm(B.x - 25.0, B.x + 45.0, b) * (1.0 - sm(B.y - 50.0, B.y + 25.0, b));
      float qq = d / w;
      float ridge = qq < 0.0 ? exp(-qq * qq / 0.85) : exp(-qq * qq / 3.4);
      armLight += strong * ends * ridge;
      armBroad += strong * ends * exp(-qq * qq / 7.0);
      float ql = (d + 0.8 * w) / (0.32 * w);
      lane += strong * ends * exp(-ql * ql);
      float qp = (d + 0.45 * w) / (0.5 * w);
      glowBand += strong * ends * exp(-qp * qp);
    }
  }
  float inner = u_inner;
  float insideBar = sm(inner * 0.55, inner * 1.7, r);
  armLight = min(1.5, armLight) * insideBar;
  armBroad = min(1.6, armBroad) * insideBar;
  lane = min(1.5, lane) * sm(inner * 0.45, inner * 1.2, r) * (0.15 + 0.85 * sm(-0.2, 0.3, cloudy(sWarp, vec2(wx + 31000.0 * S, wy), 6500.0, 2, false)));
  // Clouds: drawn out along the arms, feathers more open than they are, and round ones of every size.
  float phiA = lr * u_cot.x + betaRad, phiF = lr * u_cot.y + betaRad;
  float cA = cos(phiA), sA0 = sin(phiA), cF = cos(phiF), sF0 = sin(phiF);
  float calm = sm(0.03, 0.16, rho);
  float sA = streaks(sStreak, cA, sA0, lr, 2.6, 9.0, min(3, octA), false) * calm;
  float sF = streaks(sStreak, cF, sF0, lr + 3.1, 5.2, 5.0, min(3, octF), false) * calm;
  float puff = cloudy(sFine, vec2(wx, wy), 3200.0, 5, false);
  float mottle = cloudy(sFine, vec2(wx + 1234.0 * S, wy + 4321.0 * S), 420.0, 4, false);
  float wisps = cloudy(sDust, vec2(wx - 2345.0 * S, wy + 987.0 * S), 520.0, 4, false);
  float flock = max(0.0, 0.5 + 0.7 * sA + 0.3 * sF + 0.6 * puff);
  float clump = max(0.0, 0.5 + 0.45 * sA + 0.25 * sF + 0.8 * puff + 0.4 * mottle);
  // The edge of the disc: ragged, and further out where an arm reaches it.
  float edge = 1.0 - sm(0.84, 1.07, r0 / R * (1.0 + 0.035 * w2x) - 0.05 * min(1.0, armBroad));
  float mid = exp(-r / (u_disc * 3.5)) * edge;
  // Dust: lanes along the arms' inner edges, threads and blots between and across them, swirls into the middle.
  float dR = streaks(sDust, cF, sF0, lr, 6.5, 8.0, min(4, octF), true) * calm;
  float dA = streaks(sDust, cA, sA0, lr + 1.7, 4.2, 20.0, min(4, octA), true) * calm;
  float blot = cloudy(sDust, vec2(wx + 7000.0 * S, wy - 3000.0 * S), 2400.0, 5, true);
  float threads = pow(max(0.0, dR), 3.0) * 0.6 + pow(max(0.0, dA), 3.0) * 0.35 + pow(max(0.0, blot + 0.05), 4.0) * 0.4;
  // (The dust reaches as far out as the young stars, as in real galaxies: seen edge on, it darkens the plane to its ends
  // instead of the young stars of the outer disc, before it, shining along it as a bright line: D487.)
  float dustEnv = sm(0.02, 0.1, rho) * (1.0 - sm(0.88, 1.15, rho));
  float swirlN = streaks(sDust, cF, sF0, lr * 0.6 + 9.2, 2.2, 2.4, 3, true);
  float barLight = 0.0;
  if (u_bar.x > 0.0) {
    float bx = x * u_bar.z + y * u_bar.w, by = -x * u_bar.w + y * u_bar.z;
    float mm = pow(pow(abs(bx) / (u_bar.x * 0.78), 2.2) + pow(abs(by) / (u_bar.y * 0.95), 2.2), 1.0 / 2.2);
    barLight = exp(-mm * mm * 1.15);
  }
  float swirl = (1.0 - sm(inner * 0.5, inner * 1.5, r)) * sm(u_bulge * 0.2, u_bulge * 1.3, r0) * pow(max(0.0, swirlN * 0.8 + blot * 0.5 + 0.1), 2.0) * 2.4 * (1.0 - 0.85 * min(1.0, barLight * 1.6));
  float gap = max(0.0, 1.0 - armBroad * 1.3);
  float tau = dustEnv * (lane * (0.5 + 1.1 * max(0.0, dA) + 0.5 * max(0.0, dR) + 0.5 * max(0.0, blot)) * (1.5 + 1.3 * (1.0 - sm(0.25, 0.6, rho)))
    + threads * (0.3 + 0.8 * min(1.2, armBroad)) + gap * 0.5 * (0.75 - 0.5 * puff)
    + pow(max(0.0, wisps + 0.05), 2.0) * 1.6 * (0.12 + min(1.0, lane) + 0.25 * min(1.0, armBroad))) + swirl;
  // (Close in, D435: the dust gathered into dark clouds, in places most of it.)
  float patchy = sm(0.12, 0.45, cloudy(sClose + 3u, vec2(wx - 5100.0 * S, wy + 2300.0 * S), 900.0, 2, false));
  tau *= max(0.0, 1.0 + (0.1 + 0.5 * patchy) * clumps(sClose, vec2(wx, wy), 90.0) + 0.15 * finer(sClose + 11u, vec2(wx, wy) + vec2(77.0, -41.0) * S, 150.0));
`;
/** Look 1's light (today's galaxies and those made before step 4b, D904): young stars in clumps of noise, glowing gas in ragged patches. */
const MAP_LIGHT_1 = /* glsl */ `  // Light: young blue-white stars along the arms, in clumps; glowing gas along the arms' inner edges, in ragged patches.
  float young = (armLight * (0.3 + 0.9 * clump * clump) + armBroad * 0.05 * flock) * mid * 1.6 + mid * flock * flock * 0.03;
  young *= max(0.0, 1.0 + 0.35 * finer(sClose + 23u, vec2(wx, wy), 110.0));
  float pinkN = cloudy(sFine, vec2(wx - 9100.0 * S, wy + 4700.0 * S), 1700.0, 4, false);
  float pink = min(1.3, glowBand) * insideBar * pow(max(0.0, pinkN - 0.05), 3.0) * mid * 5.0;
`;
/** The rest: the old disc's grain, and what the maps hold. */
const MAP_TAIL = /* glsl */ `  // The old disc's own grain: brighter in its clouds and along the arms.
  float oldMod = (0.62 + 0.3 * puff + 0.2 * sA) * 0.95 + armBroad * 0.35;
  oldMod *= 1.0 + 0.06 * finer(sClose + 37u, vec2(wx, wy), 90.0);
  o = vec4(young, pink, tau, max(0.0, oldMod));
}`;
export const MAP_FS = MAP_HEAD + MAP_LIGHT_1 + MAP_TAIL;

/**
 * Look 2's numbers (D904; galaxy-clouds.ts lays its clouds by them): the share of the arms' young light the maps keep
 * smooth (the clouds carry the rest); how much brighter a glowing region's white-blue heart is at its middle than its glow
 * (a heart a quarter as wide holding a third of its light, a ring's a quarter); the faint even glow of gas along the arms'
 * inner edges, between its regions.
 */
export const LOOK2 = { smooth: 0.3, heart: { glow: 5.83, ring: 4.03 }, glowBand: 0.02 } as const;
/**
 * Look 2's light (galaxies made in the studio from step 4b on, D904): the young stars' smooth share alone, a little
 * clumpy (the star clouds laid on after carry the rest: galaxy-clouds.ts); the glowing gas a faint even glow along the
 * arms' inner edges (its regions are laid on in chains). (The clumps' mean is about 0.85 here against look 1's 0.58.)
 */
const MAP_LIGHT_2 = /* glsl */ `  // Light (look 2): the young stars' smooth share; the glowing gas a faint even glow along the arms' inner edges.
  float young = (armLight * (0.7 + 0.3 * clump) + armBroad * 0.05 * flock) * mid * 1.6 * ${(LOOK2.smooth * 0.68).toFixed(4)} + mid * flock * flock * 0.03;
  young *= max(0.0, 1.0 + 0.35 * finer(sClose + 23u, vec2(wx, wy), 110.0));
  float pinkN = cloudy(sFine, vec2(wx - 9100.0 * S, wy + 4700.0 * S), 1700.0, 2, false);
  float pink = min(1.3, glowBand) * insideBar * mid * ${LOOK2.glowBand.toFixed(4)} * max(0.0, 0.7 + 0.6 * pinkN);
`;
/** The face-on maps of look 2 (D904). */
export const MAP2_FS = MAP_HEAD + MAP_LIGHT_2 + MAP_TAIL;

/**
 * Glowing clouds and young clusters laid onto the face-on maps (additively): each a soft ragged blob. Glowing gas
 * (kind 0) goes into the gas, its white-hot heart into the young stars; a cluster (kind 1) into the young stars.
 */
export const CLOUD_VS = /* glsl */ `#version 300 es
in vec2 a_corner;
in vec4 a_cloud;   // x, y, radius (ly), brightness
in vec2 a_more;    // kind, turn
uniform float u_E, u_px;
uniform vec4 u_rect;        // the square of the disc painted: its corner (x, y) and side (ly)
out vec2 v_d;
out float v_r, v_lum, v_kind, v_turn, v_keep;
void main() {
  float rr = max(a_cloud.z, u_px * 0.6), reach = max(a_cloud.z * 2.6, u_px * 1.5);
  vec2 p = a_cloud.xy + a_corner * reach;
  v_d = a_corner * reach;
  v_r = rr; v_lum = a_cloud.w; v_kind = a_more.x; v_turn = a_more.y;
  // (A cloud smaller than a texel keeps its light: as bright, spread over the texel.)
  v_keep = (a_cloud.z * a_cloud.z) / (rr * rr);
  gl_Position = vec4((p - u_rect.xy) / u_rect.z * 2.0 - 1.0, 0.0, 1.0);
}`;
export const CLOUD_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 v_d;
in float v_r, v_lum, v_kind, v_turn, v_keep;
uniform float u_px;
uniform uint u_seed;
out vec4 o;
${NOISE}
void main() {
  float rag = v_r > u_px * 1.5 ? 1.0 + 0.45 * noise2(v_d / v_r * 1.6 + vec2(v_turn, -v_turn), u_seed * 7u + 4u) : 1.0;
  float d2 = dot(v_d, v_d) / (v_r * v_r * rag * rag);
  if (d2 > 6.5) discard;
  float v = exp(-d2 * 1.1) * v_lum * v_keep, heart = exp(-d2 * 5.0) * v_lum * v_keep;
  // Inside, as far as the map can hold it (D435): knots and threads, the gas's brighter rims; nothing on average.
  float knots = 0.0, amp = 1.0, l = v_r * 0.55;
  for (int i = 0; i < 5; i++) {
    if (l < u_px * 2.2) break;
    knots += amp * noise2(v_d / l + vec2(v_turn * 1.7 + float(i) * 9.1, -v_turn * 0.9 + float(i) * 4.3), u_seed * 7u + 6u);
    amp *= 0.6; l *= 0.5;
  }
  v *= max(0.0, 1.0 + 1.6 * knots);
  heart *= max(0.0, 1.0 + 1.2 * knots);
  // (Young stars, glowing gas: as the face-on maps hold them.)
  o = v_kind < 0.5 ? vec4(heart * 0.8 + v * 0.1, v * 0.5 + heart * 0.25, 0.0, 0.0) : vec4(v * 0.85 + heart * 0.7, 0.0, 0.0, 0.0);
}`;

/**
 * Look 2's clouds (D904; galaxy-clouds.ts), laid onto the face-on maps additively: each an oval of young stars, a glowing
 * region of gas with its white-blue heart, or a ring of glowing gas round a cavity with its heart within. As bright in
 * all where it is smaller than a texel (its light spread over the texel), its heart too.
 */
export const CLOUD2_VS = /* glsl */ `#version 300 es
in vec2 a_corner;
in vec4 a_cloud;   // where (x, y, ly), its long and short half-axes (ly)
in vec4 a_more;    // its peak light, its kind (0 young stars, 1 glowing gas, 2 a ring of it), its long axis' angle (radians), the turn of its ragged edge
uniform float u_px;
uniform vec4 u_rect;        // the square of the disc painted: its corner (x, y) and side (ly)
out vec2 v_q, v_h;          // the place within it, in its half-axes and in its heart's
flat out float v_lum, v_heart, v_kind, v_turn, v_big;
void main() {
  vec2 ab = max(a_cloud.zw, vec2(u_px * 0.6)), hb = max(a_cloud.zw * 0.245, vec2(u_px * 0.6));
  vec2 local = a_corner * max(ab * 2.2, vec2(u_px * 1.5));
  float c = cos(a_more.z), s = sin(a_more.z);
  vec2 p = a_cloud.xy + vec2(local.x * c - local.y * s, local.x * s + local.y * c);
  v_q = local / ab; v_h = local / hb;
  float area = a_cloud.z * a_cloud.w;
  v_lum = a_more.x * area / (ab.x * ab.y);
  v_heart = a_more.x * (a_more.y < 0.5 ? 0.0 : a_more.y < 1.5 ? ${LOOK2.heart.glow.toFixed(3)} : ${LOOK2.heart.ring.toFixed(3)}) * area * 0.060025 / (hb.x * hb.y);
  v_kind = a_more.y; v_turn = a_more.w; v_big = min(ab.x, ab.y) / u_px;
  gl_Position = vec4((p - u_rect.xy) / u_rect.z * 2.0 - 1.0, 0.0, 1.0);
}`;
export const CLOUD2_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 v_q, v_h;
flat in float v_lum, v_heart, v_kind, v_turn, v_big;
uniform uint u_seed;
out vec4 o;
${NOISE}
void main() {
  // (Ragged: its edge pushed in and out, where it is wide enough to show it.)
  float rag = v_big > 1.5 ? 1.0 + 0.3 * noise2(v_q * 1.6 + vec2(v_turn, -v_turn), u_seed * 7u + 4u) : 1.0;
  float d2 = dot(v_q, v_q) / (rag * rag);
  if (d2 > 8.0) discard;
  if (v_kind < 0.5) { o = vec4(v_lum * exp(-2.0 * d2), 0.0, 0.0, 0.0); return; }
  // (Young stars, glowing gas: as the face-on maps hold them. A ring: its gas round a cavity, a little within; brighter on
  // one side, where it pushes into denser gas (as bright in all: 0.59 is the side's mean round it).)
  float ring = (sqrt(d2) - 0.72) / 0.16;
  float side = (0.3 + 0.7 * smoothstep(-0.4, 0.9, cos(atan(v_q.y, v_q.x) - v_turn * 2.39996))) / 0.59;
  float gas = v_kind < 1.5 ? exp(-2.0 * d2) : exp(-ring * ring) * side + 0.15 * exp(-2.0 * d2);
  o = vec4(v_heart * exp(-2.0 * dot(v_h, v_h)), v_lum * gas, 0.0, 0.0);
}`;

/** The camera's uniforms and how a pixel of the picture becomes a ray (the same as SpaceView's projection). */
const CAMERA = /* glsl */ `
uniform vec2 u_tile;        // this tile's size (px)
uniform vec2 u_offset;      // where it starts in the whole picture (px, from the top left)
uniform vec2 u_jitter;      // where in its pixel this sample is taken (0..1)
uniform vec3 u_eye, u_right, u_up, u_fwd;
uniform float u_focal;      // px
uniform vec2 u_centre;      // px
uniform vec2 u_rot;         // the picture's turn: cos, sin
uniform vec4 u_ortho;       // a chart (x > 0.5): rays straight down; yz the point in the middle, w px per light-year
void rayOf(vec2 s, out vec3 ro, out vec3 rd) {
  vec2 d = s - u_centre;
  vec2 c = vec2(d.x * u_rot.x + d.y * u_rot.y, -d.x * u_rot.y + d.y * u_rot.x);
  if (u_ortho.x > 0.5) { ro = vec3(u_ortho.y + c.x / u_ortho.w, u_ortho.z - c.y / u_ortho.w, 1.0e6); rd = vec3(0.0, 0.0, -1.0); }
  else { ro = u_eye; rd = normalize(u_fwd + u_right * (c.x / u_focal) - u_up * (c.y / u_focal)); }
}
`;

/** The galaxy's parts as they lie in space (shared by the volume and the stars' dimming). */
const GALAXY = /* glsl */ `
uniform sampler2D u_map;
uniform sampler2D u_close;
uniform highp sampler3D u_noise;
uniform float u_E, u_R, u_texel;
uniform vec4 u_closeAt;     // the close map (D435): its corner (x, y) and side (ly), its texel (ly; 0: none)
uniform vec4 u_h;           // scale heights: old thin disc, young stars, glowing gas, dust
uniform vec4 u_dust;        // amount, how clumpy, the clumps' size (ly), the share lifted above the plane
uniform vec3 u_kappa;       // how much dust dims red, green and blue
float sech2n(float z, float h) { float e = exp(-2.0 * abs(z) / h); return 4.0 * e / ((1.0 + e) * (1.0 + e)) / (2.0 * h); }
/** The face-on maps at a place, as finely as a patch "foot" light-years across wants: the close map where it has one. */
vec4 mapAt(vec2 xy, float foot) {
  vec2 uv = xy / (2.0 * u_E) + 0.5;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  vec4 m = textureLod(u_map, uv, max(0.0, log2(foot / u_texel)));
  if (u_closeAt.w > 0.0 && foot < u_texel * 1.4) {
    vec2 cv = (xy - u_closeAt.xy) / u_closeAt.z;
    float e = min(min(cv.x, cv.y), min(1.0 - cv.x, 1.0 - cv.y));
    // (Faded in from its edges, and as the patch gets finer than the whole map's texels.)
    float k = smoothstep(0.0, 0.06, e) * (1.0 - smoothstep(0.7, 1.4, foot / u_texel));
    if (k > 0.0) m = mix(m, textureLod(u_close, cv, max(0.0, log2(foot / u_closeAt.w))), k);
  }
  return m;
}
/**
 * The same, for a patch drawn out along a way across the plane (dir): "along" light-years that way, "across" the
 * other (the card's anisotropic filtering where it has it; else as smooth as the longer way).
 */
vec4 mapAlong(vec2 xy, vec2 dir, float along, float across) {
  vec2 uv = xy / (2.0 * u_E) + 0.5;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  vec2 n = vec2(-dir.y, dir.x);
  vec4 m = textureGrad(u_map, uv, dir * (along / (2.0 * u_E)), n * (across / (2.0 * u_E)));
  if (u_closeAt.w > 0.0 && across < u_texel * 1.4) {
    vec2 cv = (xy - u_closeAt.xy) / u_closeAt.z;
    float e = min(min(cv.x, cv.y), min(1.0 - cv.x, 1.0 - cv.y));
    float k = smoothstep(0.0, 0.06, e) * (1.0 - smoothstep(0.7, 1.4, across / u_texel));
    if (k > 0.0) m = mix(m, textureGrad(u_close, cv, dir * (along / u_closeAt.z), n * (across / u_closeAt.z)), k);
  }
  return m;
}
/** The dust's density at a point (per light-year, as it dims green light), from the face-on map's dust there. */
float dustAt(vec3 p, float sigma, float detail) {
  if (sigma <= 0.0) return 0.0;
  float n = texture(u_noise, p / u_dust.z).r;
  if (detail > 0.5) n = n * 0.62 + texture(u_noise, p / (u_dust.z * 0.27) + 0.37).g * 0.38;
  float clump = mix(1.0, max(0.0, 0.25 + 1.5 * n), u_dust.y);
  float lifted = u_dust.w * sech2n(p.z, u_h.w * 3.5) * smoothstep(0.55, 0.85, texture(u_noise, p / (u_dust.z * 2.3) + 0.71).g);
  return u_dust.x * sigma * (sech2n(p.z, u_h.w) * clump + lifted);
}
`;

/** Far beyond the galaxy: a few faint stars and small distant galaxies, fixed to the sky (the volume's and the quick picture's). */
const DEEP_SKY = /* glsl */ `
vec3 deepSky(vec3 rd, float pix) {
  vec3 a = abs(rd);
  vec2 uv; float face;
  if (a.x >= a.y && a.x >= a.z) { uv = rd.yz / a.x; face = rd.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y >= a.z) { uv = rd.xz / a.y; face = rd.y > 0.0 ? 2.0 : 3.0; }
  else { uv = rd.xy / a.z; face = rd.z > 0.0 ? 4.0 : 5.0; }
  const float N = 420.0;
  vec2 g = (uv * 0.5 + 0.5) * N;
  vec2 cell = floor(g);
  vec3 sum = vec3(0.0);
  float px = pix * N * 0.5;  // a pixel, in cells
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(i, j);
    uvec3 key = uvec3(uvec2(ivec2(c) + 4096), uint(face) + 17u);
    float h = rand(key);
    vec2 at = c + vec2(rand(key + 11u), rand(key + 23u));
    vec2 d = g - at;
    if (h < 0.022) {
      // A distant galaxy: a small soft oval, yellowish, at any slant.
      float ang = rand(key + 31u) * 6.2832, ax = 0.25 + 0.75 * rand(key + 41u), size = 0.12 + 0.32 * pow(rand(key + 53u), 3.0);
      vec2 e = vec2(cos(ang) * d.x + sin(ang) * d.y, (-sin(ang) * d.x + cos(ang) * d.y) / ax);
      float s2 = size * size + px * px * 0.36;
      float b = 0.0016 * (0.3 + rand(key + 67u)) * size * size / s2;
      sum += b * exp(-dot(e, e) / s2) * mix(vec3(1.0, 0.86, 0.66), vec3(0.8, 0.85, 1.0), rand(key + 79u) * 0.5);
    } else if (h < 0.09) {
      // A faint star.
      float s2 = px * px * 0.36 + 0.0004;
      float b = 0.0009 * pow(rand(key + 97u), 6.0) * 0.0004 / s2 * 3.0;
      vec3 col = mix(vec3(1.0, 0.82, 0.62), vec3(0.75, 0.85, 1.0), rand(key + 101u));
      sum += b * exp(-dot(d, d) / s2) * col;
    }
  }
  return sum;
}
`;

/**
 * The volume: for each pixel, its ray through the galaxy, its light added up as the dust in front dims it. Writes
 * the light (linear) and how much of the background shows through.
 */
export const VOLUME_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
${CAMERA}
${GALAXY}
uniform float u_Zmax, u_Rmax;
uniform vec4 u_thick;       // thick disc's share and height; halo's brightness and size
uniform vec4 u_disc;        // old disc's scale length; the radius inside which the bar has swept it; the edge
uniform vec4 u_bulge;       // bulge: size, flattening, brightness, the core's size
uniform vec4 u_bar;         // half length, half width, cos, sin of its angle (0 length: none)
uniform vec4 u_barI;        // bar's brightness and height; the core's brightness
uniform vec3 u_cOld, u_cOldOut, u_cYoung, u_cHii, u_cBulge, u_cBar, u_cCore, u_cHalo;
uniform vec4 u_gain;        // young stars, glowing gas, old stars, the middle
uniform float u_detail;     // 1: the finer dust (renders)
uniform int u_steps;
uniform uint u_sample;
uniform float u_bg;         // the far galaxies and stars behind (0: none)
uniform vec4 u_plane;       // single stars in the plane (D435): each class's share of the light; the brightest class's cell (ly); the disc's brightness at the Sun's distance; how bright (0: none)
out vec4 o;
${NOISE}
float sm(float a, float b, float x) { return smoothstep(a, b, x); }
/** The old and young discs' light seen face on at a place (summed through its height), and how much of it is the young stars'. */
vec2 discLight(vec2 xy, float foot) {
  vec4 m = mapAt(xy, foot);
  float r = length(xy), rho = r / u_R;
  float sweep = u_bar.x > 0.0 ? 0.45 + 0.55 * sm(u_disc.y * 0.4, u_disc.y * 1.6, r) : 1.0;
  float old = exp(-r / u_disc.x) * (1.0 - sm(0.84, 1.07, rho)) * sweep * m.a * u_gain.z, young = m.r * u_gain.x;
  return vec2(old + young, old + young > 0.0 ? young / (old + young) : 0.0);
}
/**
 * Classes of single stars in the plane (D435), from the brightest (rare, on a grid of large cells) down, each class a
 * quarter as bright and four times as many: a class comes in as its cells grow from two to seven pixels apart as seen (the
 * fainter stay in the glow, which gives up as much light as they take). A cell has its star as often as the disc
 * there is bright against its brightness at the Sun's distance (and a brighter one where it is brighter still); young
 * stars blue-white or now and then red, old ones yellow and orange. How much of the light shows as stars here.
 */
float planeShare(float foot, float rz) {
  float share = 0.0, c = u_plane.y;
  for (int k = 0; k < 8; k++) { float vis = sm(2.0, 7.0, c * rz / foot); if (vis <= 0.0) break; share += u_plane.x * vis; c *= 0.5; }
  return share * u_plane.w;
}
/** Their light at a point P of the plane, for the ray rd seen with pixels foot light-years across there. */
vec3 planeStars(vec3 P, vec3 rd, float foot, float rz) {
  vec3 sum = vec3(0.0);
  float c = u_plane.y;
  for (int k = 0; k < 8; k++) {
    float vis = sm(2.0, 7.0, c * rz / foot);
    if (vis <= 0.0) break;
    ivec2 cell = ivec2(floor(P.xy / c));
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      ivec2 ci = cell + ivec2(i, j);
      uvec3 key = uvec3(uvec2(ci + 1048576), uint(k) * 7919u + 104729u);
      vec2 at = (vec2(ci) + vec2(rand(key + 1u), rand(key + 2u))) * c;
      vec2 dl = discLight(at, c);
      // (In clusters and loose groups, about as many on the whole.)
      float group = 0.5 + 1.4 * noise2(at / (c * 5.0) + vec2(float(k) * 3.7, -float(k) * 1.3), 104723u);
      float want = 0.35 * dl.x / u_plane.z * (0.25 + 1.8 * group * group);
      if (rand(key) >= want) continue;
      vec3 dq = vec3(at - P.xy, -P.z);
      vec3 perp = dq - rd * dot(dq, rd);
      float d2 = dot(perp, perp) / (foot * foot);
      if (d2 > 6.0) continue;
      float u = rand(key + 3u), kind = rand(key + 4u);
      vec3 col = kind < dl.y ? (u < 0.88 ? vec3(0.72, 0.82, 1.0) : vec3(1.0, 0.64, 0.46)) : (u < 0.78 ? vec3(1.0, 0.93, 0.8) : u < 0.96 ? vec3(1.0, 0.76, 0.56) : vec3(1.0, 0.58, 0.42));
      // (Its light: its class's share of the disc's at the Sun's distance over the cells that have a star, most a
      // little fainter and a few several times brighter; more where every cell has one and the disc is brighter still.)
      float b = rand(key + 5u);
      float lum = u_plane.x * u_plane.z * c * c / 0.35 * max(1.0, want) * (0.3 + 2.8 * b * b * b);
      sum += col * (lum * vis * exp(-d2 / 0.72) / (2.2619 * foot * foot));
    }
    c *= 0.5;
  }
  return sum * u_plane.w;
}
${DEEP_SKY}void main() {
  vec2 s = vec2(gl_FragCoord.x - 0.5, u_tile.y - gl_FragCoord.y - 0.5) + u_offset + u_jitter;
  vec3 ro, rd;
  rayOf(s, ro, rd);
  uvec3 pk = uvec3(uvec2(s * 7.0 + 1000.0), u_sample);
  float xi = rand(pk);
  float t0 = 0.0, t1 = 1.0e12;
  if (abs(rd.z) > 1.0e-7) { float a = (-u_Zmax - ro.z) / rd.z, b = (u_Zmax - ro.z) / rd.z; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); }
  else if (abs(ro.z) > u_Zmax) t1 = -1.0;
  float A = dot(rd.xy, rd.xy), B = dot(ro.xy, rd.xy), C = dot(ro.xy, ro.xy) - u_Rmax * u_Rmax;
  if (A > 1.0e-12) { float disc = B * B - A * C; if (disc < 0.0) t1 = -1.0; else { float q = sqrt(disc); t0 = max(t0, (-B - q) / A); t1 = min(t1, (-B + q) / A); } }
  else if (C > 0.0) t1 = -1.0;
  vec3 L = vec3(0.0), T = vec3(1.0);
  // (A pixel, in radians of the camera's view: for how much of the maps' detail a step can hold.)
  float pix = u_ortho.x > 0.5 ? 0.0 : 1.0 / u_focal;
  if (t1 > t0) {
    // Steps: as long as the part of the ray in the disc allows, and finer near the plane and near the middle.
    float zd = u_h.x * 3.0, s0 = t0, s1 = t1;
    if (abs(rd.z) > 1.0e-7) { float a = (-zd - ro.z) / rd.z, b = (zd - ro.z) / rd.z; s0 = max(t0, min(a, b)); s1 = min(t1, max(a, b)); }
    float inDisc = max(0.0, s1 - s0);
    float dtMax = max(inDisc / (0.7 * float(u_steps)), 12.0);
    // (Above and below the disc, steps long enough to cross the rest of the ray in the steps there are: a ray passing
    // just above the disc, seen near edge on, else ended after a few thousand light-years, and the light above the disc
    // stopped at a hard straight edge: D487.)
    float dtOut = max(dtMax, (t1 - t0 - inDisc) / float(u_steps));
    float rz = max(abs(rd.z), 1.0e-5), hz = length(rd.xy);
    float t = t0;
    vec3 cOld;
    // A thin sheet in the plane (D435): most of the young stars and the glowing gas lie in a sheet thinner than a
    // pixel, met once where the ray crosses the plane, with the single stars too faint for the points: as sharp seen at
    // a slant as from above. Most of the dust is drawn as it lies where the ray crosses the plane too, though spread up
    // and down as thick as ever (so it dims as much of the old stars' light as before). The rest lies in thick layers:
    // close in (a pixel finer than the whole map's texels) and at a slant, as smooth as their thickness shows them
    // there, else every speck of the maps, carried up through the layers, would show as a streak; from afar, as before.
    // Edge on, all of it in the layers.
    float tc = abs(rd.z) > 1.0e-6 ? -ro.z / rd.z : -1.0;
    bool meets = tc > t0 && tc < t1;
    float rzv = sm(0.1, 0.3, rz) * rz;
    float sheet = meets ? 0.7 * sm(0.1, 0.3, rz) : 0.0;
    float footC = u_ortho.x > 0.5 ? 1.0 / u_ortho.w : max(tc, 0.0) * pix;
    float share = u_plane.w > 0.0 && meets && footC > 0.0 ? planeShare(footC, rzv) : 0.0;
    vec3 Pc = ro + rd * tc;
    vec2 way = hz > 1.0e-6 ? rd.xy / hz : vec2(1.0, 0.0);
    vec4 mc = sheet > 0.0 ? mapAlong(Pc.xy, way, footC / rz, footC) : vec4(0.0);
    bool crossed = !meets;
    float slant = min(hz / rz, 1.5) * sm(0.1, 0.3, rz);
    for (int i = 0; i < 4096; i++) {
      if (i >= u_steps * 2 || t >= t1) break;
      vec3 p0 = ro + rd * t;
      float dt = min(abs(p0.z) > zd ? dtOut : dtMax, (u_h.w * 0.7 + abs(p0.z) * 0.35) / rz);
      dt = min(dt, max(0.22 * length(p0), 40.0));
      dt = clamp(dt, 6.0, t1 - t + 1.0e-3);
      float tm = t + dt * xi;
      vec3 p = ro + rd * tm;
      float foot = u_ortho.x > 0.5 ? 1.0 / u_ortho.w : tm * pix;
      // (As finely as the pixel's patch there, or the way the step moves across the plane, wants; close in, no finer
      // than the layers' thickness shows them at this slant.)
      float fine = max(foot, dt * hz * 0.25);
      float near = slant * (1.0 - sm(0.35, 1.0, foot / u_texel));
      float blurThin = max(fine, 2.0 * u_h.w * near), blurOld = max(fine, 2.0 * u_h.x * near);
      vec4 m = mapAt(p.xy, blurThin);
      float grain = blurOld > blurThin * 1.4 ? mapAt(p.xy, blurOld).a : m.a;
      float r = length(p.xy), rho = r / u_R;
      // The old stars: a thin disc and a thick one, swept clear inside the bar, bluer far out.
      float edge = 1.0 - sm(0.84, 1.07, rho);
      float sweep = u_bar.x > 0.0 ? 0.45 + 0.55 * sm(u_disc.y * 0.4, u_disc.y * 1.6, r) : 1.0;
      float discS = exp(-r / u_disc.x) * edge * sweep;
      // (The thick disc, the halo and the bulge fade out before the top and bottom of the space the rays cross, else
      // cut off there in a straight line: D487.)
      float fadeZ = 1.0 - sm(0.55, 1.0, abs(p.z) / u_Zmax);
      float oldD = discS * grain * ((1.0 - u_thick.x) * sech2n(p.z, u_h.x) + u_thick.x * sech2n(p.z, u_thick.y) * fadeZ);
      vec3 e = mix(u_cOld, u_cOldOut, sm(0.15, 0.6, rho)) * oldD * u_gain.z;
      // Young stars and glowing gas, in thin layers.
      e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * u_gain.x * (1.0 - sheet));
      e *= 1.0 - share;
      e += u_cHii * (m.g * sech2n(p.z, u_h.z) * u_gain.y * (1.0 - sheet));
      // A faint halo of old stars round it all.
      e += u_cHalo * (u_thick.z * exp(-length(vec3(p.xy, p.z * 1.6)) / u_thick.w) / (2.0 * u_thick.w)) * fadeZ;
      // The bulge, the bar and the bright middle.
      float pr = length(p);
      if (pr < u_bulge.x * 9.0 || (u_bar.x > 0.0 && r < u_bar.x * 1.6)) {
        vec2 b = vec2(p.x * u_bar.z + p.y * u_bar.w, -p.x * u_bar.w + p.y * u_bar.z);
        float mb = length(vec3(b.x * 0.8, b.y * 1.15, p.z / u_bulge.y));
        float bul = exp(-pow(mb / (u_bulge.x * 0.8), 0.9)) * u_bulge.z;
        float core = exp(-pr / u_bulge.w) * u_barI.z;
        float barL = 0.0;
        if (u_bar.x > 0.0) {
          float mm = pow(pow(abs(b.x) / (u_bar.x * 0.78), 2.2) + pow(abs(b.y) / (u_bar.y * 0.95), 2.2), 1.0 / 2.2);
          barL = exp(-mm * mm * 1.15) * exp(-(p.z * p.z) / (u_barI.y * u_barI.y)) * u_barI.x;
        }
        e += (u_cBulge * bul + u_cBar * barL + u_cCore * core) * (u_gain.w * fadeZ);
      }
      // Dust in front dims what is behind it, the blue most.
      float dd = dustAt(p, m.b * (1.0 - sheet) + mc.b * sheet, u_detail);
      vec3 ext = u_kappa * dd;
      vec3 tau = ext * dt;
      vec3 Ts = exp(-tau);
      vec3 w = vec3(tau.r > 1.0e-5 ? (1.0 - Ts.r) / ext.r : dt, tau.g > 1.0e-5 ? (1.0 - Ts.g) / ext.g : dt, tau.b > 1.0e-5 ? (1.0 - Ts.b) / ext.b : dt);
      L += T * e * w;
      if (!crossed && tc < t + dt) {
        // The sheet: its young stars, gas and single stars, behind the dust above the plane.
        crossed = true;
        vec3 eS = (u_cYoung * (mc.r * u_gain.x * (1.0 - share)) + u_cHii * (mc.g * u_gain.y)) * (sheet / rz);
        L += T * sqrt(Ts) * (eS + (share > 0.0 ? planeStars(Pc, rd, footC, rzv) : vec3(0.0)));
      }
      T *= Ts;
      t += dt;
      if (max(T.r, max(T.g, T.b)) < 0.002) break;
    }
  }
  if (u_bg > 0.0 && max(T.r, max(T.g, T.b)) > 0.01 && u_ortho.x < 0.5) L += T * deepSky(rd, pix) * u_bg;
  o = vec4(L, (T.r + T.g + T.b) / 3.0);
}`;

/**
 * The quick picture (D491; the Galaxy Studio's step 2a): the galaxy's light without the 3D's many steps along each ray,
 * for a computer without a graphics card while a dial or the view moves, and until the 3D is cleaner. A ray crossing
 * the plane at a slant: the face-on maps read once where it crosses; each layer of the disc (old stars thin and thick,
 * young stars, glowing gas) summed through its height, a few points of it, as the dust in front of each point dims it
 * (the layers' and the dust's profiles are known: their shares below a height are smooth steps); the thin sheet behind
 * half the dust; the middle (bulge and bar) and the halo along the ray at a few points crowded where it passes nearest
 * the middle; the bright core at once from its profile. A ray near edge on: a short march as the 3D's, without its single
 * stars. Writes what the 3D writes (the light, and how much of the background shows through), so that the same
 * metering and display make its picture.
 */
export const QUICK_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
${CAMERA}
${GALAXY}
uniform float u_Zmax, u_Rmax;
uniform vec4 u_thick, u_disc, u_bulge, u_bar, u_barI;
uniform vec3 u_cOld, u_cOldOut, u_cYoung, u_cHii, u_cBulge, u_cBar, u_cCore, u_cHalo;
uniform vec4 u_gain;
uniform float u_bg;
uniform vec4 u_quick;       // the thick disc's light within the space the rays cross; the march's steps near edge on; the 3D's steps
out vec4 o;
${NOISE}
${DEEP_SKY}
float sm(float a, float b, float x) { return smoothstep(a, b, x); }
/** The share of a sech² layer of height h below z (seen from the camera's side: beyond z). */
float below(float z, float h) { return 1.0 / (1.0 + exp(-2.0 * z / h)); }
/** Points of a sech² layer of equal shares of its light (in its heights, over its height): 6, 4 and 2 of them. */
const float A6[6] = float[6](-1.1989476, -0.5493061, -0.1682361, 0.1682361, 0.5493061, 1.1989476);
const float A4[4] = float[4](-0.9729551, -0.2554128, 0.2554128, 0.9729551);
const float A2[2] = float[2](-0.5493061, 0.5493061);
/** The old stars' light per area seen face on at a place (as the 3D's), before the layers. */
float oldAt(vec2 xy) {
  float r = length(xy), rho = r / u_R;
  float sweep = u_bar.x > 0.0 ? 0.45 + 0.55 * sm(u_disc.y * 0.4, u_disc.y * 1.6, r) : 1.0;
  return exp(-r / u_disc.x) * (1.0 - sm(0.84, 1.07, rho)) * sweep;
}
vec3 oldColour(vec2 xy) { return mix(u_cOld, u_cOldOut, sm(0.15, 0.6, length(xy) / u_R)); }
/** The bulge's and the bar's light at a point (the bright core apart), as the 3D's. */
vec3 middleAt(vec3 p) {
  float fadeZ = 1.0 - sm(0.55, 1.0, abs(p.z) / u_Zmax);
  vec2 b = vec2(p.x * u_bar.z + p.y * u_bar.w, -p.x * u_bar.w + p.y * u_bar.z);
  float mb = length(vec3(b.x * 0.8, b.y * 1.15, p.z / u_bulge.y));
  float bul = exp(-pow(mb / (u_bulge.x * 0.8), 0.9)) * u_bulge.z;
  float barL = 0.0;
  if (u_bar.x > 0.0) {
    float mm = pow(pow(abs(b.x) / (u_bar.x * 0.78), 2.2) + pow(abs(b.y) / (u_bar.y * 0.95), 2.2), 1.0 / 2.2);
    barL = exp(-mm * mm * 1.15) * exp(-(p.z * p.z) / (u_barI.y * u_barI.y)) * u_barI.x;
  }
  return (u_cBulge * bul + u_cBar * barL) * (u_gain.w * fadeZ);
}
vec3 haloAt(vec3 p) {
  float fadeZ = 1.0 - sm(0.55, 1.0, abs(p.z) / u_Zmax);
  return u_cHalo * (u_thick.z * exp(-length(vec3(p.xy, p.z * 1.6)) / u_thick.w) / (2.0 * u_thick.w)) * fadeZ;
}
/** The bright core's light along a whole ray passing b from the middle: its profile summed (b K1(b) in closed form). */
vec3 coreAlong(float b) {
  float c = u_bulge.w, beta = b / c, sum = 0.0;
  for (int k = 0; k < 8; k++) { float s = 0.25 + 0.5 * float(k), w = sinh(s); sum += exp(-sqrt(beta * beta + w * w)) * cosh(s) * 0.5; }
  return u_cCore * (u_barI.z * 2.0 * c * sum * u_gain.w);
}
/** The dust's depth in front of a point ζ beyond the plane (as seen), from the dust's two layers (dA thin, dB lifted). */
vec3 dustBefore(float zeta, vec3 dA, vec3 dB) { return dA * below(zeta, u_h.w) + dB * below(zeta, u_h.w * 3.5); }
/**
 * How the 3D dims the thin sheet a slanted ray crosses (its rules, D434 to D487): by the dust in front of the step that
 * crosses the plane, and by half that step's dust as found at a point in it. From most places that step begins just
 * above the plane (the steps from where the ray enters fall so), and the sheet is dimmed a few per cent more than by
 * the dust truly in front of it, up to a fifth in thick lanes; the quick picture dims it the same way, to look alike.
 */
vec3 sheetDim(vec3 ro, vec3 rd, float t0, float t1, float rz, vec3 dA, vec3 dB) {
  float zd = u_h.x * 3.0, steps = u_quick.z;
  float a = (-zd - ro.z) / rd.z, b = (zd - ro.z) / rd.z;
  float inDisc = max(0.0, min(t1, max(a, b)) - max(t0, min(a, b)));
  float dtMax = max(inDisc / (0.7 * steps), 12.0), dtOut = max(dtMax, (t1 - t0 - inDisc) / steps);
  // (Heights along the ray, falling to the plane: where it enters, the steps above the disc, then those in it.)
  float hE = (ro.z + rd.z * t0) * (rd.z < 0.0 ? 1.0 : -1.0);
  float dOut = dtOut * rz, dIn = min(dtMax * rz, u_h.w * 0.7);
  float h1 = hE > zd ? hE - ceil((hE - zd) / dOut) * dOut : hE, ha, d;
  if (h1 < 0.0) { ha = h1 + dOut; d = dOut; } else { d = dIn; ha = h1 - floor(h1 / d) * d; }
  vec3 f = vec3(0.0);
  for (int k = 0; k < 4; k++) { float z = -ha + (float(k) + 0.5) * 0.25 * d; f += exp(-0.5 * d * (dA * sech2n(z, u_h.w) + dB * sech2n(z, u_h.w * 3.5))); }
  return exp(-dustBefore(-ha, dA, dB)) * f * 0.25;
}
void main() {
  vec2 s = vec2(gl_FragCoord.x - 0.5, u_tile.y - gl_FragCoord.y - 0.5) + u_offset + 0.5;
  vec3 ro, rd;
  rayOf(s, ro, rd);
  float t0 = 0.0, t1 = 1.0e12;
  if (abs(rd.z) > 1.0e-7) { float a = (-u_Zmax - ro.z) / rd.z, b = (u_Zmax - ro.z) / rd.z; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); }
  else if (abs(ro.z) > u_Zmax) t1 = -1.0;
  float A = dot(rd.xy, rd.xy), B = dot(ro.xy, rd.xy), C = dot(ro.xy, ro.xy) - u_Rmax * u_Rmax;
  if (A > 1.0e-12) { float disc = B * B - A * C; if (disc < 0.0) t1 = -1.0; else { float q = sqrt(disc); t0 = max(t0, (-B - q) / A); t1 = min(t1, (-B + q) / A); } }
  else if (C > 0.0) t1 = -1.0;
  vec3 L = vec3(0.0), T = vec3(1.0);
  float pix = u_ortho.x > 0.5 ? 0.0 : 1.0 / u_focal;
  if (t1 > t0) {
    float rz = max(abs(rd.z), 1.0e-5), hz = length(rd.xy);
    float tc = abs(rd.z) > 1.0e-6 ? -ro.z / rd.z : -1.0;
    bool meets = tc > t0 && tc < t1;
    // (Where the ray passes nearest the middle.)
    float tN = clamp(-dot(ro, rd), t0, t1);
    float bN = length(ro + rd * tN);
    // How much of the picture is the slanted way and how much the march (near edge on, where a ray crosses much of the disc).
    float slanted = sm(0.15, 0.3, rz);
    vec3 Lc = vec3(0.0), Tc = vec3(1.0), Lm = vec3(0.0), Tm = vec3(1.0);
    if (slanted > 0.0) {
      vec3 dA = vec3(0.0), dB = vec3(0.0);
      if (meets) {
        vec3 Pc = ro + rd * tc;
        float footC = u_ortho.x > 0.5 ? 1.0 / u_ortho.w : max(tc, 0.0) * pix;
        vec2 way = hz > 1.0e-6 ? rd.xy / hz : vec2(1.0, 0.0);
        vec4 m = mapAlong(Pc.xy, way, footC / rz, footC);
        float sheet = 0.7 * sm(0.1, 0.3, rz);
        // (Close in and at a slant, the layers as smooth as their thickness shows them, as the 3D's: the sheet sharp.)
        float near = min(hz / rz, 1.5) * sm(0.1, 0.3, rz) * (1.0 - sm(0.35, 1.0, footC / u_texel));
        vec4 mL = near > 0.0 ? mapAt(Pc.xy, max(footC, 2.0 * u_h.w * near)) : m;
        float grain = near > 0.0 ? mapAt(Pc.xy, max(footC, 2.0 * u_h.x * near)).a : m.a;
        // The dust the ray crosses, summed as the 3D sums it along the ray's way through its layer: at three heights of
        // equal shares of it, its clumps and (the part not in the sheet) its map where the ray is there; the part lifted
        // above the plane where the ray crosses.
        float sigma = mL.b * (1.0 - sheet) + m.b * sheet, dust = 0.0;
        float apart = 0.8047190 * u_h.w / rz;
        bool along = apart * hz > footC;
        for (int k = -1; k <= 1; k++) {
          vec3 Pk = Pc + rd * (float(k) * apart);
          float sk = k != 0 && along ? mapAt(Pk.xy, max(footC, 2.0 * u_h.w * near)).b * (1.0 - sheet) + m.b * sheet : sigma;
          float n = texture(u_noise, Pk / u_dust.z).r;
          dust += sk * mix(1.0, max(0.0, 0.25 + 1.5 * n), u_dust.y) / 3.0;
        }
        float lifted = u_dust.w * sm(0.55, 0.85, texture(u_noise, Pc / (u_dust.z * 2.3) + 0.71).g);
        dA = u_kappa * (u_dust.x * dust / rz);
        dB = u_kappa * (u_dust.x * sigma * lifted / rz);
        vec2 shift = rd.xy / rz;
        // The old stars, thin and thick: each point at its own place along the ray.
        vec3 oldL = vec3(0.0);
        for (int k = 0; k < 6; k++) {
          float z = A6[k] * u_h.x;
          oldL += oldAt(Pc.xy + shift * z) * exp(-dustBefore(z, dA, dB)) * ((1.0 - u_thick.x) / 6.0);
        }
        for (int k = 0; k < 2; k++) {
          float z = A2[k] * u_thick.y;
          oldL += oldAt(Pc.xy + shift * z) * exp(-dustBefore(z, dA, dB)) * (u_thick.x * u_quick.x / 2.0);
        }
        Lc += oldColour(Pc.xy) * oldL * (grain * u_gain.z / rz);
        // Young stars and glowing gas (layers nearly as thin: one set of points), and the thin sheet behind half the dust.
        vec3 yL = vec3(0.0);
        for (int k = 0; k < 4; k++) yL += exp(-dustBefore(A4[k] * (u_h.y + u_h.z) * 0.5, dA, dB)) * 0.25;
        Lc += (u_cYoung * (mL.r * u_gain.x) + u_cHii * (mL.g * u_gain.y)) * yL * ((1.0 - sheet) / rz);
        Lc += (u_cYoung * (m.r * u_gain.x) + u_cHii * (m.g * u_gain.y)) * (sheet / rz) * sheetDim(ro, rd, t0, t1, rz, dA, dB);
        Tc = exp(-(dA + dB));
      }
      // The middle and the halo along the ray, each point behind the dust in front of it. The bulge and the bar are
      // flat: points crowded where the ray crosses the plane (else where it passes nearest the middle).
      float reach = max(u_bulge.x * 9.0, u_bar.x * 1.7);
      if (bN < reach) {
        float half_ = sqrt(reach * reach - bN * bN);
        float tM = meets ? tc : tN, span = meets ? min(reach / rz, max(tc - t0, t1 - tc)) : half_;
        float sH = sinh(4.0);
        for (int k = 0; k < 16; k++) {
          float v = -1.0 + (2.0 * float(k) + 1.0) / 16.0;
          float t = tM + span * sinh(4.0 * v) / sH;
          if (t < t0 || t > t1) continue;
          float dt = span * 4.0 * cosh(4.0 * v) / sH * (2.0 / 16.0);
          vec3 p = ro + rd * t;
          Lc += middleAt(p) * exp(-dustBefore(meets ? (t - tc) * rz : -1.0e9, dA, dB)) * dt;
        }
      }
      Lc += coreAlong(bN) * exp(-dustBefore(meets ? (tN - tc) * rz : -1.0e9, dA, dB));
      for (int k = 0; k < 4; k++) {
        float v = -1.0 + (2.0 * float(k) + 1.0) / 4.0;
        float span = max(tN - t0, t1 - tN);
        float t = tN + span * sinh(3.0 * v) / sinh(3.0);
        if (t < t0 || t > t1) continue;
        float dt = span * 3.0 * cosh(3.0 * v) / sinh(3.0) * (2.0 / 4.0);
        Lc += haloAt(ro + rd * t) * exp(-dustBefore(meets ? (t - tc) * rz : -1.0e9, dA, dB)) * dt;
      }
    }
    if (slanted < 1.0) {
      // Near edge on: a short march through the galaxy, as the 3D's (without its single stars, the core at once).
      int steps = int(u_quick.y);
      float zd = u_h.x * 3.0, s0 = t0, s1 = t1;
      if (abs(rd.z) > 1.0e-7) { float a = (-zd - ro.z) / rd.z, b = (zd - ro.z) / rd.z; s0 = max(t0, min(a, b)); s1 = min(t1, max(a, b)); }
      float inDisc = max(0.0, s1 - s0);
      float dtMax = max(inDisc / (0.7 * float(steps)), 12.0);
      float dtOut = max(dtMax, (t1 - t0 - inDisc) / float(steps));
      float sheet = meets ? 0.7 * sm(0.1, 0.3, rz) : 0.0;
      float footC = u_ortho.x > 0.5 ? 1.0 / u_ortho.w : max(tc, 0.0) * pix;
      vec3 Pc = ro + rd * tc;
      vec2 way = hz > 1.0e-6 ? rd.xy / hz : vec2(1.0, 0.0);
      vec4 mc = sheet > 0.0 ? mapAlong(Pc.xy, way, footC / rz, footC) : vec4(0.0);
      bool crossed = !meets, passed = false;
      float t = t0;
      for (int i = 0; i < 256; i++) {
        if (i >= steps * 2 || t >= t1) break;
        vec3 p0 = ro + rd * t;
        float dt = min(abs(p0.z) > zd ? dtOut : dtMax, (u_h.w * 0.7 + abs(p0.z) * 0.35) / rz);
        dt = min(dt, max(0.3 * length(p0), 40.0));
        dt = clamp(dt, 6.0, t1 - t + 1.0e-3);
        float tm = t + dt * 0.5;
        vec3 p = ro + rd * tm;
        float foot = u_ortho.x > 0.5 ? 1.0 / u_ortho.w : tm * pix;
        vec4 m = mapAt(p.xy, max(foot, dt * hz * 0.5));
        float r = length(p.xy);
        float fadeZ = 1.0 - sm(0.55, 1.0, abs(p.z) / u_Zmax);
        float oldD = oldAt(p.xy) * m.a * ((1.0 - u_thick.x) * sech2n(p.z, u_h.x) + u_thick.x * sech2n(p.z, u_thick.y) * fadeZ);
        vec3 e = oldColour(p.xy) * oldD * u_gain.z;
        // (Above and below the disc no young stars, gas or dust to speak of: not looked up there.)
        bool inDisc = abs(p.z) < zd;
        if (inDisc) {
          e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * u_gain.x * (1.0 - sheet));
          e += u_cHii * (m.g * sech2n(p.z, u_h.z) * u_gain.y * (1.0 - sheet));
        }
        e += haloAt(p);
        float pr = length(p);
        if (pr < u_bulge.x * 9.0 || (u_bar.x > 0.0 && r < u_bar.x * 1.6)) e += middleAt(p);
        float dd = inDisc ? dustAt(p, m.b * (1.0 - sheet) + mc.b * sheet, 0.0) : 0.0;
        vec3 ext = u_kappa * dd, tau = ext * dt, Ts = exp(-tau);
        vec3 w = vec3(tau.r > 1.0e-5 ? (1.0 - Ts.r) / ext.r : dt, tau.g > 1.0e-5 ? (1.0 - Ts.g) / ext.g : dt, tau.b > 1.0e-5 ? (1.0 - Ts.b) / ext.b : dt);
        Lm += Tm * e * w;
        if (!passed && tN < t + dt) { passed = true; Lm += Tm * sqrt(Ts) * coreAlong(bN); }
        if (!crossed && tc < t + dt) {
          crossed = true;
          Lm += Tm * sqrt(Ts) * (u_cYoung * (mc.r * u_gain.x) + u_cHii * (mc.g * u_gain.y)) * (sheet / rz);
        }
        Tm *= Ts;
        t += dt;
        if (max(Tm.r, max(Tm.g, Tm.b)) < 0.002) break;
      }
      if (!passed) Lm += Tm * coreAlong(bN);
    }
    L = mix(Lm, Lc, slanted);
    T = mix(Tm, Tc, slanted);
  }
  if (u_bg > 0.0 && max(T.r, max(T.g, T.b)) > 0.01 && u_ortho.x < 0.5) L += T * deepSky(rd, pix) * u_bg;
  o = vec4(L, (T.r + T.g + T.b) / 3.0);
}`;

/** A picture laid over another, scaled to fit (its share as the blend's constant). */
export const COPY_FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D u_src;
uniform vec2 u_size;        // the target's size (px)
out vec4 o;
void main() { o = texture(u_src, gl_FragCoord.xy / u_size); }`;

/**
 * A program of look 2's made from look 1's (D904): each change made exactly where it is meant (an error at once if
 * look 1's text has moved), so that look 1's programs stay as they are, to the letter.
 */
function lookTwo(src: string, edits: ReadonlyArray<readonly [string, string]>): string {
  let out = src;
  for (const [was, now] of edits) {
    if (out.split(was).length !== 2) throw new Error(`galaxy look 2: not found once: ${was.trim().slice(0, 60)}`);
    out = out.replace(was, now);
  }
  return out;
}
/**
 * (Look 2's, D904.) The dust between heights `za` and `zb` (as `dustAt`'s, summed along the height: its profile's own
 * share between them, its clumps as at `p`): the thin sheet dimmed by the dust truly in front of it, however the steps
 * fall (look 1's sheet, dimmed by the dust before the step that crosses the plane and half that step's, is dimmed a
 * little more at the working detail's longer steps than at a render's).
 */
const DUST_COLUMN = /* glsl */ `
float dustColumn(vec3 p, float sigma, float detail, float za, float zb) {
  if (sigma <= 0.0) return 0.0;
  float n = texture(u_noise, p / u_dust.z).r;
  if (detail > 0.5) n = n * 0.62 + texture(u_noise, p / (u_dust.z * 0.27) + 0.37).g * 0.38;
  float clump = mix(1.0, max(0.0, 0.25 + 1.5 * n), u_dust.y);
  float lifted = u_dust.w * smoothstep(0.55, 0.85, texture(u_noise, p / (u_dust.z * 2.3) + 0.71).g);
  float h = u_h.w, H = u_h.w * 3.5;
  float thin = abs(1.0 / (1.0 + exp(-2.0 * zb / h)) - 1.0 / (1.0 + exp(-2.0 * za / h)));
  float lift = abs(1.0 / (1.0 + exp(-2.0 * zb / H)) - 1.0 / (1.0 + exp(-2.0 * za / H)));
  return u_dust.x * sigma * (thin * clump + lift * lifted);
}
`;
const DUST_AT_END = '  return u_dust.x * sigma * (sech2n(p.z, u_h.w) * clump + lifted);\n}\n';
/**
 * Look 2's 3D (D904): its young stars' and glowing gas's light all in the thin sheet where a slanted ray crosses the
 * plane (look 1 keeps 0.7 of it there and the rest in layers read along the ray: a compact star cloud read so streaks
 * along it, which the quick picture does not), the sheet dimmed by the dust truly in front of it (`DUST_COLUMN`: as
 * much at any steps, so the quick picture, the working view and a render agree); the dust as look 1's.
 */
export const VOLUME2_FS = lookTwo(VOLUME_FS, [
  [DUST_AT_END, DUST_AT_END + DUST_COLUMN],
  ['    float sheet = meets ? 0.7 * sm(0.1, 0.3, rz) : 0.0;\n', '    float sheet = meets ? 0.7 * sm(0.1, 0.3, rz) : 0.0, sheetL = meets ? sm(0.1, 0.3, rz) : 0.0;\n'],
  ['      e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * u_gain.x * (1.0 - sheet));', '      e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * u_gain.x * (1.0 - sheetL));'],
  ['      e += u_cHii * (m.g * sech2n(p.z, u_h.z) * u_gain.y * (1.0 - sheet));', '      e += u_cHii * (m.g * sech2n(p.z, u_h.z) * u_gain.y * (1.0 - sheetL));'],
  ['u_cHii * (mc.g * u_gain.y)) * (sheet / rz);', 'u_cHii * (mc.g * u_gain.y)) * (sheetL / rz);'],
  ['        L += T * sqrt(Ts) * (eS', '        L += T * exp(-u_kappa * (dustColumn(p, m.b * (1.0 - sheet) + mc.b * sheet, u_detail, p0.z, 0.0) / rz)) * (eS'],
]);
/** Look 2's quick picture (D904): its young light and gas in the sheet as look 2's 3D has them, dimmed as its 3D dims them. */
export const QUICK2_FS = lookTwo(QUICK_FS, [
  [DUST_AT_END, DUST_AT_END + DUST_COLUMN],
  ['        float sheet = 0.7 * sm(0.1, 0.3, rz);', '        float sheet = 0.7 * sm(0.1, 0.3, rz), sheetL = sm(0.1, 0.3, rz);'],
  ['* yL * ((1.0 - sheet) / rz);', '* yL * ((1.0 - sheetL) / rz);'],
  ['* (sheet / rz) * sheetDim(ro, rd, t0, t1, rz, dA, dB);', '* (sheetL / rz) * exp(-dustBefore(0.0, dA, dB));'],
  ['      float sheet = meets ? 0.7 * sm(0.1, 0.3, rz) : 0.0;\n      float footC', '      float sheet = meets ? 0.7 * sm(0.1, 0.3, rz) : 0.0, sheetL = meets ? sm(0.1, 0.3, rz) : 0.0;\n      float footC'],
  ['          e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * u_gain.x * (1.0 - sheet));', '          e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * u_gain.x * (1.0 - sheetL));'],
  ['          e += u_cHii * (m.g * sech2n(p.z, u_h.z) * u_gain.y * (1.0 - sheet));', '          e += u_cHii * (m.g * sech2n(p.z, u_h.z) * u_gain.y * (1.0 - sheetL));'],
  ['          Lm += Tm * sqrt(Ts) * (u_cYoung', '          Lm += Tm * exp(-u_kappa * (dustColumn(p, m.b * (1.0 - sheet) + mc.b * sheet, 0.0, p0.z, 0.0) / rz)) * (u_cYoung'],
  ['u_cHii * (mc.g * u_gain.y)) * (sheet / rz);\n        }', 'u_cHii * (mc.g * u_gain.y)) * (sheetL / rz);\n        }'],
]);

/**
 * Look 3's maps (D905; galaxy-dust.ts lays its dust): look 2's, but for the dust they paint themselves: only the disc's
 * own faint dust, a little more along the arms, a faint haze between them and its soft wisps; no lanes of noise, no swirl
 * into the middle, no threads (the lanes, feathers, dark clouds, the web into the middle, a bar's lanes and the middle's
 * spiral are laid on after, placed by the star clouds). The close maps' dark clouds within as before.
 */
export const MAP3_FS = lookTwo(MAP2_FS, [[
  `  float tau = dustEnv * (lane * (0.5 + 1.1 * max(0.0, dA) + 0.5 * max(0.0, dR) + 0.5 * max(0.0, blot)) * (1.5 + 1.3 * (1.0 - sm(0.25, 0.6, rho)))
    + threads * (0.3 + 0.8 * min(1.2, armBroad)) + gap * 0.5 * (0.75 - 0.5 * puff)
    + pow(max(0.0, wisps + 0.05), 2.0) * 1.6 * (0.12 + min(1.0, lane) + 0.25 * min(1.0, armBroad))) + swirl;
`,
  `  float tau = dustEnv * (0.06 + 0.22 * min(1.0, armBroad) + gap * 0.25 * (0.75 - 0.5 * puff) + pow(max(0.0, wisps + 0.05), 2.0) * 0.6 * (0.3 + min(1.0, armBroad))) * (0.6 + 0.8 * (1.0 - sm(0.2, 0.7, rho)));
`]]);
/** Look 3's clouds (D905): look 2's, and its dust (kinds 3 and 4: galaxy-dust.ts) into the maps' dust. */
export const CLOUD3_VS = lookTwo(CLOUD2_VS, [
  ['out vec2 v_q, v_h;', 'out vec2 v_q, v_h, v_w;'],
  ['flat out float v_lum, v_heart, v_kind, v_turn, v_big;', 'flat out float v_lum, v_heart, v_kind, v_turn, v_big, v_b;'],
  ['  v_kind = a_more.y; v_turn = a_more.w; v_big = min(ab.x, ab.y) / u_px;', '  v_kind = a_more.y; v_turn = a_more.w; v_big = min(ab.x, ab.y) / u_px; v_w = p; v_b = ab.y;'],
]);
export const CLOUD3_FS = lookTwo(CLOUD2_FS, [
  ['in vec2 v_q, v_h;', 'in vec2 v_q, v_h, v_w;'],
  ['flat in float v_lum, v_heart, v_kind, v_turn, v_big;', 'flat in float v_lum, v_heart, v_kind, v_turn, v_big, v_b;'],
  ['uniform uint u_seed;', 'uniform uint u_seed;\nuniform float u_px;'],
  ['  if (d2 > 8.0) discard;\n', `  if (d2 > 8.0) discard;
  if (v_kind > 2.5) {
    // Dust (look 3): a piece of a lane or filament (kind 3), long, and flat across with sharp edges; a dark cloud (kind 4),
    // round and soft; a piece of a soft filament (kind 5). Its edges ragged and its depth lumpy as finely as the map holds
    // (nothing on average), from where it lies, so that a lane's pieces share them.
    float lumps = 0.0, amp = 1.0, l = 2.0 * v_b, edgeN = 0.0;
    for (int i = 0; i < 5; i++) {
      if (l < u_px * 2.2) break;
      float n = noise2(v_w / l + vec2(float(i) * 7.7, float(i) * 3.1), u_seed * 7u + 9u);
      lumps += amp * n;
      if (i < 3) edgeN += amp * noise2(v_w / l + vec2(41.3 - float(i) * 5.1, 17.9), u_seed * 7u + 10u);
      amp *= 0.6; l *= 0.5;
    }
    float across = v_q.y / (1.0 + 0.45 * edgeN), shape = v_kind < 3.5 ? exp(-v_q.x * v_q.x) * exp(-across * across * across * across) : v_kind < 4.5 ? exp(-2.0 * d2) : exp(-v_q.x * v_q.x) * exp(-2.0 * across * across);
    o = vec4(0.0, 0.0, v_lum * shape * max(0.0, 1.0 + 1.1 * lumps), 0.0);
    return;
  }
`],
]);

/**
 * Single stars: points in space, each as bright as its light at the camera's distance spread over a pixel's patch
 * of the galaxy, dimmed by the dust between it and the camera; a soft round spot a little over a pixel wide.
 */
export const STARS_VS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec3 a_pos;
in vec3 a_col;
${CAMERA}
${GALAXY}
uniform float u_psf;        // the spot's width (px)
uniform float u_flux;       // how bright the stars are, all told
uniform float u_detail;
out vec3 v_col;
out float v_size;
void main() {
  vec3 v = a_pos - u_eye;
  float depth = u_ortho.x > 0.5 ? 1.0 : dot(v, u_fwd);
  vec2 c;
  float scale;
  if (u_ortho.x > 0.5) { c = vec2(a_pos.x - u_ortho.y, -(a_pos.y - u_ortho.z)) * u_ortho.w; scale = u_ortho.w; }
  else { if (depth < 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; v_col = vec3(0.0); v_size = 1.0; return; } c = vec2(dot(v, u_right), -dot(v, u_up)) * (u_focal / depth); scale = u_focal / depth; }
  vec2 s = u_centre + vec2(c.x * u_rot.x - c.y * u_rot.y, c.x * u_rot.y + c.y * u_rot.x) - u_offset;
  float size = ceil(u_psf * 7.0) + 1.0;
  if (s.x < -size || s.y < -size || s.x > u_tile.x + size || s.y > u_tile.y + size) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; v_col = vec3(0.0); v_size = 1.0; return; }
  gl_Position = vec4(s.x / u_tile.x * 2.0 - 1.0, 1.0 - s.y / u_tile.y * 2.0, 0.0, 1.0);
  gl_PointSize = size;
  v_size = size;
  // The dust between the star and the camera.
  vec3 to = u_ortho.x > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(-v);
  float zd = u_h.w * 4.0;
  float a0 = 0.0, a1 = u_ortho.x > 0.5 ? zd * 2.0 : length(v);
  if (abs(to.z) > 1.0e-6) { float ta = (-zd - a_pos.z) / to.z, tb = (zd - a_pos.z) / to.z; a0 = max(a0, min(ta, tb)); a1 = min(a1, max(ta, tb)); }
  a1 = min(a1, a0 + u_R * 2.5);
  vec3 tau = vec3(0.0);
  if (a1 > a0) {
    float ds = (a1 - a0) / 10.0;
    for (int i = 0; i < 10; i++) {
      vec3 p = a_pos + to * (a0 + (float(i) + 0.5) * ds);
      tau += u_kappa * dustAt(p, mapAt(p.xy, u_texel * 2.0).b, u_detail) * ds;
    }
  }
  // (Light per pixel: the star's light over the patch of the galaxy a pixel covers there.)
  v_col = a_col * u_flux * scale * scale * exp(-tau);
}`;
export const STARS_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 v_col;
in float v_size;
uniform float u_psf;
out vec4 o;
void main() {
  vec2 d = (gl_PointCoord - 0.5) * v_size;
  float s2 = u_psf * u_psf;
  float g = exp(-dot(d, d) / (2.0 * s2)) / (6.2831853 * s2);
  o = vec4(v_col * g, 0.0);
}`;

/** One sample more into the running mean of a view's light. */
export const ACCUM_FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D u_prev, u_sample;
uniform float u_n;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 a = texelFetch(u_prev, p, 0), s = texelFetch(u_sample, p, 0);
  o = u_n <= 1.0 ? s : a + (s - a) / u_n;
}`;

/** Halving a picture of light (for the glow round bright parts). */
export const DOWN_FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D u_src;
uniform vec2 u_texel;   // the source's texel
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * u_texel;
  vec4 c = texture(u_src, uv) * 0.5;
  c += texture(u_src, uv + vec2(-1.0, -1.0) * u_texel) * 0.125;
  c += texture(u_src, uv + vec2(1.0, -1.0) * u_texel) * 0.125;
  c += texture(u_src, uv + vec2(-1.0, 1.0) * u_texel) * 0.125;
  c += texture(u_src, uv + vec2(1.0, 1.0) * u_texel) * 0.125;
  o = c;
}`;

/** A soft blur one way (for the glow). */
export const BLUR_FS = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D u_src;
uniform vec2 u_dir;     // a texel along the way blurred
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(u_src, 0));
  vec4 c = texture(u_src, uv) * 0.2270270;
  c += (texture(u_src, uv + u_dir * 1.3846154) + texture(u_src, uv - u_dir * 1.3846154)) * 0.3162162;
  c += (texture(u_src, uv + u_dir * 3.2307692) + texture(u_src, uv - u_dir * 3.2307692)) * 0.0702703;
  o = c;
}`;

/**
 * From light to a picture, as an astronomer stretches a photograph of a galaxy: the exposure (the galaxy's middle tone
 * at 1); the glow of the bright parts added, as a camera's optics spread it; then a stretch that keeps faint parts in
 * view and lets bright ones roll off (the inverse hyperbolic sine of the brightness, its colour kept), the brightest
 * turning white as film does; a little more colour; and a fine grain against banding. With `u_alpha` the light is the
 * opacity (as bright over black, clear where there is none).
 */
export const DISPLAY_FS = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D u_acc;
uniform sampler2D u_glow;
uniform vec2 u_tile, u_offset, u_size;
uniform float u_exposure, u_glowAmount, u_grain, u_sat;
uniform vec2 u_stretch;     // the softening (where the stretch turns from straight to logarithmic) and the white
uniform int u_alpha;
uniform uint u_seed;
out vec4 o;
${NOISE}
float asinh_(float x) { return log(x + sqrt(x * x + 1.0)); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 v = texelFetch(u_acc, p, 0).rgb;
  if (u_glowAmount > 0.0) {
    vec2 s = vec2(gl_FragCoord.x, u_tile.y - gl_FragCoord.y) + u_offset;
    v += texture(u_glow, vec2(s.x / u_size.x, 1.0 - s.y / u_size.y)).rgb * u_glowAmount;
  }
  v = max(v * u_exposure, 0.0);
  float L = dot(v, vec3(0.2126, 0.7152, 0.0722));
  float y = asinh_(L / u_stretch.x) / asinh_(u_stretch.y / u_stretch.x);
  vec3 c = L > 1.0e-9 ? v * (y / L) : vec3(0.0);
  // (More colour, then the brightest parts whiter, and nothing beyond white.)
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, u_sat), 0.0);
  c = mix(c, vec3(l), smoothstep(0.7, 1.05, l) * 0.55);
  float top = max(c.r, max(c.g, c.b));
  if (top > 1.0) c = mix(c / top, vec3(1.0), clamp((top - 1.0) * 0.6, 0.0, 1.0));
  if (u_grain > 0.0) {
    vec2 s = vec2(gl_FragCoord.x, u_tile.y - gl_FragCoord.y) + u_offset;
    float n = rand(uvec3(uvec2(s), u_seed)) + rand(uvec3(uvec2(s), u_seed + 1u)) - 1.0;
    c = clamp(c + n * u_grain * (0.35 + 0.65 * sqrt(l)), 0.0, 1.0);
  }
  o = u_alpha == 1 ? vec4(c, max(c.r, max(c.g, c.b))) : vec4(c, 1.0);
}`;

// ---------- Look 4 (D906; the Galaxy Studio's step 5b): look 3 through a Hubble-like camera ----------

/**
 * (Look 4's dust, D906.) The dust's clumps at a point, never repeating: look 1's block of noise tiles every 4,200
 * light-years at the Milky Way's size (its clumps' size), and at the working detail its clumps were that one lookup
 * alone. Here two lookups at every detail (the second turned and scaled by amounts unrelated to the first's), the first
 * bent along the plane by the slow noise that lifts dust above it, so that neither lattice lines up again anywhere: the
 * same mix of the two as a render's before (0.62, 0.38). The second number: the lifted dust's noise, as before.
 */
const DUST_NOISE4 = /* glsl */ `
const mat3 TURN_A = mat3(0.8775826, 0.4794255, 0.0, -0.4794255, 0.8775826, 0.0, 0.0, 0.0, 1.0);
const mat3 TURN_B = mat3(-0.3232896, 0.9463001, 0.0, -0.9463001, -0.3232896, 0.0, 0.0, 0.0, 1.0);
vec2 dustNoise(vec3 p) {
  vec2 big = texture(u_noise, p / (u_dust.z * 2.3) + 0.71).rg;
  vec3 q = p / u_dust.z;
  q.xy += vec2(0.8506508, 0.5257311) * ((big.x - 0.5) * 1.8);
  return vec2(texture(u_noise, TURN_A * q).r * 0.62 + texture(u_noise, TURN_B * q * 3.41 + 0.37).g * 0.38, big.y);
}
`;
/** Look 4's dust where look 1's reads its noise (its density at a point: `dustAt`), each edit once. */
const DUST_AT4: ReadonlyArray<readonly [string, string]> = [[
  `float dustAt(vec3 p, float sigma, float detail) {
  if (sigma <= 0.0) return 0.0;
  float n = texture(u_noise, p / u_dust.z).r;
  if (detail > 0.5) n = n * 0.62 + texture(u_noise, p / (u_dust.z * 0.27) + 0.37).g * 0.38;
  float clump = mix(1.0, max(0.0, 0.25 + 1.5 * n), u_dust.y);
  float lifted = u_dust.w * sech2n(p.z, u_h.w * 3.5) * smoothstep(0.55, 0.85, texture(u_noise, p / (u_dust.z * 2.3) + 0.71).g);`,
  `${DUST_NOISE4}float dustAt(vec3 p, float sigma, float detail) {
  if (sigma <= 0.0) return 0.0;
  vec2 nb = dustNoise(p);
  float clump = mix(1.0, max(0.0, 0.25 + 1.5 * nb.x), u_dust.y);
  float lifted = u_dust.w * sech2n(p.z, u_h.w * 3.5) * smoothstep(0.55, 0.85, nb.y);`,
]];
/** And where look 2's column of dust in front of the thin sheet reads it (`dustColumn`). */
const DUST_COLUMN4: ReadonlyArray<readonly [string, string]> = [[
  `float dustColumn(vec3 p, float sigma, float detail, float za, float zb) {
  if (sigma <= 0.0) return 0.0;
  float n = texture(u_noise, p / u_dust.z).r;
  if (detail > 0.5) n = n * 0.62 + texture(u_noise, p / (u_dust.z * 0.27) + 0.37).g * 0.38;
  float clump = mix(1.0, max(0.0, 0.25 + 1.5 * n), u_dust.y);
  float lifted = u_dust.w * smoothstep(0.55, 0.85, texture(u_noise, p / (u_dust.z * 2.3) + 0.71).g);`,
  `float dustColumn(vec3 p, float sigma, float detail, float za, float zb) {
  if (sigma <= 0.0) return 0.0;
  vec2 nb = dustNoise(p);
  float clump = mix(1.0, max(0.0, 0.25 + 1.5 * nb.x), u_dust.y);
  float lifted = u_dust.w * smoothstep(0.55, 0.85, nb.y);`,
]];
/**
 * (Look 4's dust, D906.) The dust lies in flat clouds along the plane: thin seen from above, opaque seen from the side.
 * Seen straight down its dimming is look 3's in every colour (its law: the near-infrared 0.6 of the visual, the blue
 * 1.34); toward edge on each cloud the ray crosses grows opaque (its depth seen from above, \`u_flat\`, over the ray's share
 * along the plane's normal, less one), so the light that passes goes between them and is dimmed nearly alike in every
 * colour, the visual as before: a lane seen edge on dark and grey, as Hubble's NGC 891 and NGC 4013 show it (their lanes'
 * floor as blue over red as the disc beside them, 0.94 to 1.04), where a smooth dust's is a bright orange band.
 */
const FLAT4 = /* glsl */ `
uniform vec2 u_flat;        // (look 4) the dust's flat clouds: one's depth seen straight down; the young stars' and glowing gas's birth clouds' (0: none)
/** The dust's dimming in each colour, the visual's 1, for a ray whose share along the plane's normal is rz. */
vec3 kappaAt(float rz) {
  float t = u_flat.x * (1.0 / max(rz, 1.0e-4) - 1.0);
  return t > 1.0e-4 ? (1.0 - exp(-u_kappa * t)) / (1.0 - exp(-t)) : u_kappa;
}
/** How much of the young stars' and glowing gas's light leaves the flat clouds they were born in along a ray whose share along the plane's normal is rz (all of it seen straight down). */
float bornIn(float rz) { return exp(-u_flat.y * (1.0 / max(rz, 1.0e-4) - 1.0)); }
`;
/**
 * A program of look 4's with its dust's dimming from its flat clouds (every use of the law), and (`young`: the uses of the
 * young stars' and glowing gas's gains in its main part, each counted) their light leaving their birth clouds, worked out
 * after the line that finds the ray's slant (`after`).
 */
function flatClouds(src: string, before: string, after: string, rz: string, uses: number, young = 0): string {
  const n = src.split('u_kappa * ').length - 1;
  if (n !== uses) throw new Error(`galaxy look 4: the dust's law used ${n} times, not ${uses}`);
  let out = src.split('u_kappa * ').join('kap * ');
  let add = `    vec3 kap = kappaAt(${rz});\n`;
  if (young) {
    const at = out.indexOf('void main() {'), head = out.slice(0, at), body = out.slice(at);
    const m = body.split('u_gain.x').length - 1, g = body.split('u_gain.y').length - 1;
    if (m !== young || g !== young) throw new Error(`galaxy look 4: the young light's gains used ${m} and ${g} times, not ${young}`);
    out = head + body.split('u_gain.x').join('gain.x').split('u_gain.y').join('gain.y');
    add += `    vec4 gain = vec4(u_gain.xy * bornIn(${rz}), u_gain.zw);\n`;
  }
  return lookTwo(out, [[before, FLAT4 + before], [after, after + add]]);
}

/**
 * (Step 16a, D921) Tint: the strokes' colour, in a map of its own over the galaxy's square (its numbers the colours times
 * their weight, and the weight: galaxy-touches.ts, TOUCH5_FS), laid over the light where painted, its brightness kept
 * (the colour over its own brightness, at most 4 times in any colour), as much as its weight says (all at 1). None
 * (\`u_tintAt.w\` 0, a galaxy without Tint): the light as before, untouched.
 */
const TINT_AT = /* glsl */ `uniform sampler2D u_tint;
uniform vec4 u_tintAt;      // (D921) the tint's map: its square's corner (x, y) and side (ly); w 1 where there is one
vec3 tintAt(vec2 xy, float z) {
  if (u_tintAt.w < 0.5) return vec3(1.0);
  vec2 uv = (xy - u_tintAt.xy) / u_tintAt.z;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec3(1.0);
  vec4 t = textureLod(u_tint, uv, 0.0);
  if (t.a <= 1.0e-4) return vec3(1.0);
  vec3 c = max(t.rgb / t.a, vec3(0.0));
  c = min(c / max(0.05, dot(c, vec3(0.2126, 0.7152, 0.0722))), vec3(4.0));
  // (With the disc: fading out above and below it, so that the glow round the galaxy is not tinted.)
  return mix(vec3(1.0), c, min(1.0, t.a) * (1.0 - smoothstep(2.0 * u_h.x, 6.0 * u_h.x, abs(z))));
}
`;
/** (D921) Where Tint's uniforms and function go: after the galaxy's uniforms (it reads the discs' heights). */
const GALAXY_KAPPA = 'uniform vec3 u_kappa;       // how much dust dims red, green and blue\n';
/** (D921) A 3D or quick program of look 4's with Tint: the light the disc gives at a place (and the middle there) times the tint there. */
function tinted(src: string, quick: boolean): string {
  return lookTwo(src, quick ? [
    [GALAXY_KAPPA, GALAXY_KAPPA + TINT_AT],
    ['        Lm += Tm * e * w;\n', '        Lm += Tm * (e * tintAt(p.xy, p.z)) * w;\n'],
    ['    L = mix(Lm, Lc, slanted);\n', '    if (meets) Lc *= tintAt((ro + rd * tc).xy, 0.0);\n    L = mix(Lm, Lc, slanted);\n'],
  ] : [
    [GALAXY_KAPPA, GALAXY_KAPPA + TINT_AT],
    ['      L += T * e * w;\n', '      L += T * (e * tintAt(p.xy, p.z)) * w;\n'],
    ['        vec3 eS = ', '        vec3 eS = tintAt(Pc.xy, 0.0) * '],
  ]);
}

/**
 * Look 4's 3D (D906): look 2's (look 3's), its dust's clumps never repeating, read alike at the working detail and in a
 * render (look 2's working view read only the first, coarser lookup).
 */
export const VOLUME4_FS = tinted(flatClouds(lookTwo(VOLUME2_FS, [...DUST_AT4, ...DUST_COLUMN4]), 'uniform vec4 u_plane;', '    float rz = max(abs(rd.z), 1.0e-5), hz = length(rd.xy);\n', 'rz', 2, 2), false);
/** Look 4's quick picture (D906): look 2's (look 3's), its dust's clumps as look 4's 3D reads them. */
export const QUICK4_FS = tinted(flatClouds(lookTwo(QUICK2_FS, [...DUST_AT4, ...DUST_COLUMN4,
  ['          float n = texture(u_noise, Pk / u_dust.z).r;\n', '          float n = dustNoise(Pk).x;\n'],
  ['        float lifted = u_dust.w * sm(0.55, 0.85, texture(u_noise, Pc / (u_dust.z * 2.3) + 0.71).g);', '        float lifted = u_dust.w * sm(0.55, 0.85, dustNoise(Pc).y);'],
]), 'uniform vec4 u_quick;', '    float rz = max(abs(rd.z), 1.0e-5), hz = length(rd.xy);\n', 'rz', 4, 4), true);
/** Look 4's single stars (D906): dimmed by the dust in front of them as look 4's 3D has it. */
export const STARS4_VS = flatClouds(lookTwo(STARS_VS, DUST_AT4), 'uniform float u_psf;', '  float zd = u_h.w * 4.0;\n', 'abs(to.z)', 1);

/**
 * Look 4's stars in front (D906; galaxy-camera.ts): the stars of our own galaxy between the camera and the one
 * photographed, fixed on the sky, each a quad round the place its way falls in the picture (none on a flat chart, which
 * has no sky), as far as its light reaches; its light spread as the camera spreads a point: a core in the picture's own
 * pixels, a halo and four spikes growing with the picture, its light (given at the reference size) as the picture's size
 * squared. Added into a target of the picture's light (after its exposure: the developing adds them).
 */
export const FRONT_VS = /* glsl */ `#version 300 es
precision highp float;
in vec2 a_corner;
in vec4 a_star;             // its way on the sky (a unit vector), its light
in vec3 a_col;              // its colour
${CAMERA}
uniform vec4 u_front;       // the core's spread (px); the halo's share and size (px at the reference size); the picture's size over the reference's
uniform vec4 u_spikes;      // the spikes' share, width (px), length (px at the reference size, for a light of 20; growing as the light's 0.35th power), turn (radians)
out vec2 v_d;
flat out vec3 v_light;
flat out float v_len, v_reach;
void main() {
  float depth = dot(a_star.xyz, u_fwd);
  float k = u_front.w, len = u_spikes.z * k * pow(a_star.w / 20.0, 0.35), light = a_star.w * k * k, hs = u_front.z * k;
  // (As far as it shows, half a level in 255: the core; the halo while brighter than that; the spikes likewise, four of
  // their lengths at most, faded out before the quad's edge.)
  float halo = hs * log(max(1.0, light * u_front.y / (6.2831853 * hs * hs * 0.002)));
  float spikes = min(len * log(max(1.0, light * u_spikes.x / (10.0265 * u_spikes.y * max(len, 1.0) * 0.002))), len * 4.0);
  float reach = max(max(1.0 + u_front.x * 3.5, halo), spikes);
  if (u_ortho.x > 0.5 || depth < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); v_d = vec2(0.0); v_light = vec3(0.0); v_len = 1.0; v_reach = 1.0; return; }
  vec2 c = vec2(dot(a_star.xyz, u_right), -dot(a_star.xyz, u_up)) * (u_focal / depth);
  vec2 s = u_centre + vec2(c.x * u_rot.x - c.y * u_rot.y, c.x * u_rot.y + c.y * u_rot.x) - u_offset;
  if (s.x < -reach || s.y < -reach || s.x > u_tile.x + reach || s.y > u_tile.y + reach) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); v_d = vec2(0.0); v_light = vec3(0.0); v_len = 1.0; v_reach = 1.0; return; }
  vec2 q = s + a_corner * reach;
  gl_Position = vec4(q.x / u_tile.x * 2.0 - 1.0, 1.0 - q.y / u_tile.y * 2.0, 0.0, 1.0);
  v_d = a_corner * reach;
  // (Its light per pixel as the picture's size squared over the reference's: a picture a quarter the size shows it as a
  // sixteenth, as it does the galaxy's light, so that a small picture does not fill with stars.)
  v_light = a_col * light;
  v_len = max(len, 1.0);
  v_reach = reach;
}`;
export const FRONT_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_d;
flat in vec3 v_light;
flat in float v_len, v_reach;
uniform vec4 u_front, u_spikes;
out vec4 o;
void main() {
  // (The picture's rows run down; the spikes' turn from its axes.)
  vec2 d = v_d;
  float r2 = dot(d, d), sc = u_front.x, hs = u_front.z * u_front.w, w = u_spikes.y;
  float core = exp(-r2 / (2.0 * sc * sc)) / (6.2831853 * sc * sc);
  float halo = exp(-sqrt(r2) / hs) / (6.2831853 * hs * hs);
  vec2 u1 = vec2(cos(u_spikes.w), sin(u_spikes.w)), u2 = vec2(-u1.y, u1.x);
  float a = dot(d, u1), b = dot(d, u2);
  float spikes = (exp(-b * b / (2.0 * w * w)) * exp(-abs(a) / v_len) + exp(-a * a / (2.0 * w * w)) * exp(-abs(b) / v_len)) / (4.0 * 2.5066283 * w * v_len);
  float fade = 1.0 - smoothstep(0.75 * v_reach, v_reach, max(abs(d.x), abs(d.y)));
  o = vec4(v_light * ((1.0 - u_front.y - u_spikes.x) * core + (u_front.y * halo + u_spikes.x * spikes) * fade), 0.0);
}`;

/**
 * Look 4's developing (D906): look 1's, with the camera's sky (galaxy-camera.ts) before the stretch: the stars in front
 * added to the light after its exposure, then the sky's level and the grain, the light's own noise (photon noise from
 * the light and the sky together, and a floor), each colour apart, neighbouring pixels sharing half of it (a lattice of
 * numbers at the pixels' corners, four to a pixel), from the whole picture's pixels, so that tiles meet without a seam.
 * The grain after the stretch (look 1's, against banding) goes: the camera's grain does its work.
 */
export const DISPLAY4_FS = lookTwo(DISPLAY_FS, [
  ['uniform sampler2D u_glow;\n', 'uniform sampler2D u_glow;\nuniform sampler2D u_front;\nuniform vec4 u_sky;         // the sky\'s level, its photon noise, the floor; 1: the camera\'s sky (0: none)\nuniform float u_frontGain;  // the stars in front: how bright (0: none)\n'],
  ['float asinh_(float x) { return log(x + sqrt(x * x + 1.0)); }\n', `float asinh_(float x) { return log(x + sqrt(x * x + 1.0)); }
uvec3 pcg3(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
/** The camera's grain at a pixel of the whole picture (each colour apart; mean 0, spread 1). */
vec3 grainAt(vec2 s) {
  ivec2 c = ivec2(floor(s)) + 16;
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) sum += vec3(pcg3(uvec3(uvec2(c + ivec2(i, j)), u_seed)) >> 8u) / 16777216.0 - 0.5;
  return sum * 1.7320508;
}
`],
  ['  v = max(v * u_exposure, 0.0);\n', `  v = max(v * u_exposure, 0.0);
  if (u_sky.w > 0.5) {
    v += texelFetch(u_front, p, 0).rgb * u_frontGain;
    vec2 s = vec2(gl_FragCoord.x, u_tile.y - gl_FragCoord.y) + u_offset;
    v = max(v + u_sky.x + grainAt(s) * sqrt(u_sky.y * (v + u_sky.x) + u_sky.z * u_sky.z), 0.0);
  }
`],
]);

// ---------- Step 8a (D914): round and lens-shaped galaxies ----------

/** (D914) The smooth middle's uniforms (galaxy-smooth.ts: SmoothParams). */
const SMOOTH_UNIFORMS = `uniform vec4 u_mid;         // (D914) the smooth middle: 1 over its axes face on, 1/nu, its half-light radius
uniform vec4 u_mid2;        // its beta, its core, how far it reaches, the 3D's shortest step near the middle
`;
/** (D914) The smooth middle's light at a point, in the bar's frame (b) and its height (as galaxy-smooth.ts: smoothLight). */
const SMOOTH_MIDDLE = `/** (D914) The smooth middle's light at a point, in the bar's frame and its height: Sersic's law seen in three dimensions. */
float smoothMiddle(vec2 b, float z) {
  float mb = length(vec3(b.x * u_mid.x, b.y * u_mid.y, z / u_bulge.y));
  float m = sqrt(mb * mb + u_mid2.y * u_mid2.y);
  return exp(-u_mid2.x * pow(m / u_mid.w, u_mid.z)) * u_bulge.z * (1.0 - sm(0.6 * u_mid2.z, u_mid2.z, mb / u_mid.x));
}
`;
/**
 * Look 4's 3D for a smooth middle (D914): look 4's, its middle the smooth one (reaching as far as it does, the march's
 * steps near the middle as fine as its core, room for the steps a big round body takes). Used only for designs that keep
 * a smooth middle or a kind below the spirals; every other galaxy keeps look 4's own program.
 */
export const VOLUME4S_FS = lookTwo(VOLUME4_FS, [
  ['uniform vec4 u_bulge;       // bulge: size, flattening, brightness, the core\'s size\n', 'uniform vec4 u_bulge;       // bulge: size, flattening, brightness, the core\'s size\n' + SMOOTH_UNIFORMS],
  ['float sm(float a, float b, float x) { return smoothstep(a, b, x); }\n', 'float sm(float a, float b, float x) { return smoothstep(a, b, x); }\n' + SMOOTH_MIDDLE],
  ['if (i >= u_steps * 2 || t >= t1) break;', 'if (i >= u_steps * 2 + 96 || t >= t1) break;'],
  ['dt = min(dt, max(0.22 * length(p0), 40.0));', 'dt = min(dt, max(0.22 * length(p0), u_mid2.w));'],
  ['if (pr < u_bulge.x * 9.0 || (u_bar.x > 0.0 && r < u_bar.x * 1.6)) {', 'if (pr < u_mid2.z || (u_bar.x > 0.0 && r < u_bar.x * 1.6)) {'],
  ['        float mb = length(vec3(b.x * 0.8, b.y * 1.15, p.z / u_bulge.y));\n        float bul = exp(-pow(mb / (u_bulge.x * 0.8), 0.9)) * u_bulge.z;\n', '        float bul = smoothMiddle(b, p.z);\n'],
]);

/** Look 4's quick picture's middle, the bulge and the bar apart (D914): the bulge smooth. */
const MIDDLE_AT = QUICK4_FS.slice(QUICK4_FS.indexOf('/** The bulge\'s and the bar\'s light at a point (the bright core apart), as the 3D\'s. */\nvec3 middleAt('), QUICK4_FS.indexOf('vec3 haloAt('));
const MIDDLE_AT_S = `${SMOOTH_MIDDLE}/** (D914) The smooth middle's light at a point. */
vec3 bulgeAt(vec3 p) {
  float fadeZ = 1.0 - sm(0.55, 1.0, abs(p.z) / u_Zmax);
  vec2 b = vec2(p.x * u_bar.z + p.y * u_bar.w, -p.x * u_bar.w + p.y * u_bar.z);
  return u_cBulge * (smoothMiddle(b, p.z) * u_gain.w * fadeZ);
}
/** The bar's light at a point, as the 3D's. */
vec3 barAt(vec3 p) {
  if (u_bar.x <= 0.0) return vec3(0.0);
  float fadeZ = 1.0 - sm(0.55, 1.0, abs(p.z) / u_Zmax);
  vec2 b = vec2(p.x * u_bar.z + p.y * u_bar.w, -p.x * u_bar.w + p.y * u_bar.z);
  float mm = pow(pow(abs(b.x) / (u_bar.x * 0.78), 2.2) + pow(abs(b.y) / (u_bar.y * 0.95), 2.2), 1.0 / 2.2);
  return u_cBar * (exp(-mm * mm * 1.15) * exp(-(p.z * p.z) / (u_barI.y * u_barI.y)) * u_barI.x * u_gain.w * fadeZ);
}
vec3 middleAt(vec3 p) { return bulgeAt(p) + barAt(p); }
`;
/**
 * Look 4's quick picture for a smooth middle (D914): the bar as before (points crowded where the ray crosses the plane),
 * the smooth middle along the ray at points crowded where it passes nearest the middle, as finely as it passes it (a
 * pixel near the heart sums its light as finely as one far out), so that the bright heart has no ring or blotch; near
 * edge on, the march's steps as fine as its core, with room for them.
 */
export const QUICK4S_FS = lookTwo(QUICK4_FS, [
  ['uniform vec4 u_thick, u_disc, u_bulge, u_bar, u_barI;\n', 'uniform vec4 u_thick, u_disc, u_bulge, u_bar, u_barI;\n' + SMOOTH_UNIFORMS],
  [MIDDLE_AT, MIDDLE_AT_S],
  ['float reach = max(u_bulge.x * 9.0, u_bar.x * 1.7);', 'float reach = u_bar.x * 1.7;'],
  ['          Lc += middleAt(p) * exp(-dustBefore(meets ? (t - tc) * rz : -1.0e9, dA, dB)) * dt;\n', '          Lc += barAt(p) * exp(-dustBefore(meets ? (t - tc) * rz : -1.0e9, dA, dB)) * dt;\n'],
  ['      Lc += coreAlong(bN) * exp(-dustBefore(meets ? (tN - tc) * rz : -1.0e9, dA, dB));\n', `      if (bN < u_mid2.z) {
        float sc = max(bN, u_mid2.y), U = asinh(sqrt(u_mid2.z * u_mid2.z - bN * bN) / sc);
        for (int k = 0; k < 40; k++) {
          float v = U * (-1.0 + (2.0 * float(k) + 1.0) / 40.0);
          float t = tN + sc * sinh(v);
          if (t < t0 || t > t1) continue;
          Lc += bulgeAt(ro + rd * t) * exp(-dustBefore(meets ? (t - tc) * rz : -1.0e9, dA, dB)) * (sc * cosh(v) * U / 20.0);
        }
      }
      Lc += coreAlong(bN) * exp(-dustBefore(meets ? (tN - tc) * rz : -1.0e9, dA, dB));
`],
  ['if (i >= steps * 2 || t >= t1) break;', 'if (i >= steps * 2 + 64 || t >= t1) break;'],
  ['dt = min(dt, max(0.3 * length(p0), 40.0));', 'dt = min(dt, max(0.3 * length(p0), u_mid2.w));'],
  ['if (pr < u_bulge.x * 9.0 || (u_bar.x > 0.0 && r < u_bar.x * 1.6)) e += middleAt(p);', 'if (pr < u_mid2.z || (u_bar.x > 0.0 && r < u_bar.x * 1.6)) e += middleAt(p);'],
]);

// ---------- Look 5 (D915; the Galaxy Studio's step 9a): the new way of drawing arms ----------

/** Look 4's arms, worked out per texel from each arm's spiral (MAP_HEAD): look 5 reads its arms' field instead. */
const ARM_LOOP = MAP_HEAD.slice(MAP_HEAD.indexOf('  float armLight = 0.0, armBroad = 0.0, lane = 0.0, glowBand = 0.0;\n'), MAP_HEAD.indexOf('  float inner = u_inner;\n'));
/**
 * Look 5's maps (D915): look 4's (look 3's maps), but the arms come from their field (`ARMS5_*`: each strand laid as
 * pieces, galaxy-arms.ts), read where the push takes the texel as the formula was; the arms' smooth share of young light
 * and their old light given (the kind's star birth and the pattern set them: galaxy-clouds.ts `cloudShare`).
 */
export const MAP5_FS = lookTwo(MAP3_FS, [
  ['uniform uint u_seed;\nout vec4 o;\n', 'uniform uint u_seed;\nuniform sampler2D u_arms;\nuniform vec4 u_armsRect;   // the arms\' field\'s square: its corner (x, y) and side (ly)\nuniform float u_smooth, u_oldArms;\nout vec4 o;\n'],
  [ARM_LOOP, `  // The arms (look 5, D915): from their field, laid as pieces along each strand (galaxy-arms.ts).
  vec4 af = texture(u_arms, (vec2(wx, wy) - u_armsRect.xy) / u_armsRect.z);
  float armLight = af.r, armBroad = af.g, lane = af.a, glowBand = af.b;
`],
  [` * mid * 1.6 * ${(LOOK2.smooth * 0.68).toFixed(4)} + mid * flock * flock * 0.03;`, ' * mid * 1.6 * u_smooth + mid * flock * flock * 0.03;'],
  ['+ armBroad * 0.35;', '+ armBroad * u_oldArms;'],
]);
/**
 * (Step 11a, D917) Look 5's maps with rings: look 5's, and the rings' own field (galaxy-ring-light.ts `ringPieces`,
 * laid with the arms' program into a map of their own) read beside the arms': its young light added to the arms' (not
 * faded inside the bar, so a nuclear ring shows), its glowing band to theirs, its old light to the old disc's. Used only
 * for a galaxy with rings: every other is drawn by MAP5_FS, unchanged.
 */
/** (D917) The most rings a galaxy holds (galaxy-rings.ts MOST_RINGS). */
export const MAX_RINGS = 4;
export const MAP5R_FS = lookTwo(MAP5_FS, [
  ['uniform float u_smooth, u_oldArms;\n', `uniform float u_smooth, u_oldArms;\nuniform sampler2D u_rings;\nuniform int u_nRings;\nuniform vec4 u_ringA[${MAX_RINGS}];   // each ring: its radius (ly), short axis over long, its long axis' cos and sin\nuniform float u_ringGap[${MAX_RINGS}];\n`],
  ['  armLight = min(1.5, armLight) * insideBar;\n', `  // (D917) The rings: their field; the dimmer zone just inside an inner ring (the disc beside the bar swept into it).
  vec4 rf = texture(u_rings, (vec2(wx, wy) - u_armsRect.xy) / u_armsRect.z);
  float ringGap = 1.0;
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    if (i >= u_nRings) break;
    vec4 A = u_ringA[i];
    float ru = wx * A.z + wy * A.w, rv = -wx * A.w + wy * A.z, re = length(vec2(ru / A.x, rv / (A.x * A.y)));
    ringGap *= 1.0 - u_ringGap[i] * sm(0.4, 0.8, re) * (1.0 - sm(0.86, 0.98, re));
  }
  armLight = min(1.5, armLight) * insideBar * ringGap + rf.r;
`],
  ['float pink = min(1.3, glowBand) * insideBar * mid', 'float pink = (min(1.3, glowBand) * insideBar + rf.b) * mid'],
  ['+ armBroad * u_oldArms;', '+ armBroad * u_oldArms;\n  oldMod = oldMod * ringGap + rf.g;'],
]);
/**
 * (Step 12a, D918) Look 5's maps for a ragged galaxy or a starburst (galaxy-ragged.ts): the arms' young light and glowing
 * gas times their share; the young light scattered in clumps about its own centre (off the middle by Lopsided, drawn out
 * along its axis) and crowded in the middle (a starburst), with the dust and glowing gas that come with it (L20); the old
 * disc's light moved off the middle by Lopsided (its fall the 3D's, so that the bar and the middle lie off its centre: L9).
 * Used only for a galaxy with a ragged part (with or without rings): every other is drawn by MAP5_FS or MAP5R_FS, unchanged.
 */
const raggedMap = (src: string): string => lookTwo(src, [
  ['uniform float u_smooth, u_oldArms;\n', `uniform float u_smooth, u_oldArms;
uniform vec4 u_ragOld;      // (D918) the old disc's centre (ly), 1 over its scale length (ly), how wide for its length (along the young light's axis)
uniform float u_ragRag;     // how ragged the kind makes it (0 up to Sd, 1 at Im)
uniform vec4 u_ragYoung;    // the scattered young light's centre (ly), its scale length (ly), how wide for its length
uniform vec2 u_ragAxis;     // its long axis' cos and sin
uniform vec4 u_ragShare;    // the arms' share; the burst's radius (ly); how bright the scattered light is at its centre, and the burst's at the middle
uniform vec2 u_ragDust;     // the dust that comes with the scattered light, and with the burst
`],
  [' * mid * 1.6 * u_smooth + mid * flock * flock * 0.03;', ` * mid * 1.6 * u_smooth * u_ragShare.x + mid * flock * flock * 0.03;
  // (D918) Ragged: the young light scattered in clumps about its own centre, drawn out along its axis; crowded in the
  // middle, a starburst. Clumps in light-years (not in the galaxy's size): a dwarf's are as large as a spiral's.
  vec2 yq = vec2(wx, wy) - u_ragYoung.xy;
  float spread = exp(-length(vec2(dot(yq, u_ragAxis), (-yq.x * u_ragAxis.y + yq.y * u_ragAxis.x) / u_ragYoung.w)) / u_ragYoung.z) * edge;
  float patchN = cloudy(sFine + 41u, vec2(wx + 2711.0 * S, wy - 1913.0 * S), min(2400.0, 0.25 * R) / S, 4, false);
  float pat = 0.2 + pow(max(0.0, 0.3 + 1.4 * patchN), 2.0);
  float rb = r0 / u_ragShare.y, burst = exp(-rb * rb);
  float burstN = cloudy(sFine + 43u, vec2(wx, wy), u_ragShare.y * 0.45 / S, 3, false);
  young += u_ragShare.z * spread * pat + u_ragShare.w * burst * max(0.0, 0.6 + 0.9 * burstN);`],
  [' * max(0.0, 0.7 + 0.6 * pinkN);\n', ` * max(0.0, 0.7 + 0.6 * pinkN);
  pink = pink * u_ragShare.x + 0.05 * (u_ragShare.z * spread * pow(max(0.0, 0.2 + 1.6 * patchN), 3.0) + u_ragShare.w * burst * max(0.0, 0.4 + burstN));
`],
  ['(0.62 + 0.3 * puff + 0.2 * sA)', '(0.62 + 0.3 * puff + 0.2 * mix(sA, 1.6 * mottle, u_ragRag))'],
  ['  o = vec4(young, pink, tau, max(0.0, oldMod));', `  // (D918) Lopsided: the old disc's light moved off the middle (its fall the 3D's: the bar and the middle stay put).
  // Past Sd drawn out along the young light's axis and lumpy, its grain no longer laid along spiral lines.
  vec2 oq = vec2(x, y) - u_ragOld.xy;
  oldMod *= exp((r0 - length(vec2(dot(oq, u_ragAxis), (-oq.x * u_ragAxis.y + oq.y * u_ragAxis.x) / u_ragOld.w))) * u_ragOld.z);
  oldMod *= max(0.0, 1.0 + 0.7 * u_ragRag * cloudy(sFine + 47u, vec2(wx - 4321.0 * S, wy + 1234.0 * S), 0.35 * R / S, 3, false));
  // The dust that comes with the new stars (L20): in clumps among the scattered light; across the burst, in threads.
  tau += u_ragDust.x * spread * pow(max(0.0, blot + 0.2 + 0.5 * patchN), 2.0) + u_ragDust.y * exp(-rb * rb * 0.3) * (0.4 + 2.2 * pow(max(0.0, wisps + 0.15), 2.0));
  o = vec4(young, pink, tau, max(0.0, oldMod));`],
]);
/** (D918) The dust that comes with the scattered new stars and with a starburst (the maps' units), chosen by eye. */
export const RAGGED = { dust: 0.35, burstDust: 3.0 } as const;
export const MAP5G_FS = raggedMap(MAP5_FS);
export const MAP5GR_FS = raggedMap(MAP5R_FS);
/** Look 5's smooth share of the arms' young light at the default (look 4's), and the arms' old light (look 4's 0.35). */
export const LOOK5 = { smooth: LOOK2.smooth * 0.68, oldArms: 0.35 } as const;

/**
 * The arms' field (look 5, D915): each piece of a strand (galaxy-arms.ts `armPieces`, ARM_PIECE_FLOATS each) added in,
 * as look 4's formula has an arm across it (its young light's ridge, sharper on the inner side; its broad band; the
 * glowing band just inside the ridge; the old lane's place), along it a tent from the piece before to the one after (so
 * that the pieces of a straight stretch add up to one), its strength the strand's there.
 */
export const ARMS5_VS = /* glsl */ `#version 300 es
in vec2 a_corner;
in vec4 a_p;   // where (x, y, ly), its way (radians), its reach back along it (ly)
in vec4 a_q;   // its reach on along it (ly), its width (ly; its sign the side its outer edge is on), its strength, how it bends (1/ly, round the middle positive)
uniform vec4 u_rect;        // the field's square: its corner (x, y) and side (ly)
out vec2 v_l;               // along it (ly) and across it (widths, outward)
flat out float v_back, v_fwd, v_s, v_k;
void main() {
  float wide = abs(a_q.y), bend = abs(a_q.w) * wide * 5.0;
  // (Its quad wider along on its outer side, where its tent reaches further.)
  float along = (a_corner.x < 0.0 ? -a_p.w : a_q.x) * (1.0 + bend), across = a_corner.y * 5.0 * wide;
  float c = cos(a_p.z), s = sin(a_p.z);
  vec2 p = a_p.xy + vec2(c, s) * along + vec2(-s, c) * across;
  v_l = vec2(along, a_corner.y * 5.0 * sign(a_q.y));
  v_back = a_p.w; v_fwd = a_q.x; v_s = a_q.z; v_k = a_q.w * wide;
  gl_Position = vec4((p - u_rect.xy) / u_rect.z * 2.0 - 1.0, 0.0, 1.0);
}`;
export const ARMS5_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_l;
flat in float v_back, v_fwd, v_s, v_k;
out vec4 o;
void main() {
  float qq = v_l.y, at = v_l.x / max(0.2, 1.0 + qq * v_k);
  float tent = at < 0.0 ? 1.0 + at / max(v_back, 1.0e-3) : 1.0 - at / max(v_fwd, 1.0e-3);
  if (tent <= 0.0) discard;
  float ridge = qq < 0.0 ? exp(-qq * qq / 0.85) : exp(-qq * qq / 3.4);
  float ql = (qq + 0.8) / 0.32, qp = (qq + 0.45) / 0.5;
  o = v_s * tent * vec4(ridge, exp(-qq * qq / 7.0), exp(-qp * qp), exp(-ql * ql));
}`;

/**
 * Look 5's clouds and dust (D915): look 3's, but each filament of dust (a lane's, a feather's, the web's pieces: kinds 3
 * and 5) drawn where a gentle noise of the whole galaxy moves its place (the same for every piece, so a filament's
 * pieces bend together; from about 450 light-years down as far as the map holds, the larger meander in the courses), its
 * depth lumpier at a few times its width (so that close in it breaks into patches); its quad wide enough for the bending.
 */
export const CLOUD5_VS = lookTwo(CLOUD3_VS, [
  ['uniform float u_px;\n', 'uniform float u_px;\nuniform vec4 u_warp;        // (D915) the dust\'s bending: its reach in all, its longest wave, its reach at that wave (ly)\n'],
  ['flat out float v_lum, v_heart, v_kind, v_turn, v_big, v_b;', 'flat out float v_lum, v_heart, v_kind, v_turn, v_big, v_b, v_ang;\nflat out vec2 v_ab;'],
  ['  vec2 local = a_corner * max(ab * 2.2, vec2(u_px * 1.5));', '  float bend = (a_more.y > 2.5 && a_more.y < 3.5) || a_more.y > 4.5 ? u_warp.x : 0.0;\n  vec2 local = a_corner * max(ab * 2.2 + bend, vec2(u_px * 1.5));'],
  ['v_w = p; v_b = ab.y;', 'v_w = p; v_b = ab.y; v_ang = a_more.z; v_ab = ab;'],
]);
export const CLOUD5_FS = lookTwo(CLOUD3_FS, [
  ['flat in float v_lum, v_heart, v_kind, v_turn, v_big, v_b;', 'flat in float v_lum, v_heart, v_kind, v_turn, v_big, v_b, v_ang;\nflat in vec2 v_ab;\nuniform vec4 u_warp;'],
  ['void main() {\n', `void main() {
  if (v_kind > 2.5) {
    // (D915) Dust: a filament's place moved by the galaxy's own gentle noise (a dark cloud, kind 4, as it lies).
    vec2 wv = vec2(0.0);
    if (v_kind < 3.5 || v_kind > 4.5) {
      float wl = u_warp.y, wa = u_warp.z;
      for (int i = 0; i < 4; i++) {
        if (wl < u_px * 3.0) break;
        wv += wa * vec2(noise2(v_w / wl + vec2(3.7 + float(i) * 11.1, -8.3), u_seed * 7u + 12u), noise2(v_w / wl + vec2(-5.9, 2.3 + float(i) * 7.7), u_seed * 7u + 13u));
        wl *= 0.33; wa *= 0.4;
      }
    }
    float c = cos(v_ang), s = sin(v_ang);
    vec2 q = v_q + vec2(c * wv.x + s * wv.y, -s * wv.x + c * wv.y) / v_ab;
    float d2 = dot(q, q);
    if (d2 > 8.0) discard;
    float lumps = 0.0, amp = 1.0, l = 2.0 * v_b, edgeN = 0.0;
    for (int i = 0; i < 5; i++) {
      if (l < u_px * 2.2) break;
      float n = noise2(v_w / l + vec2(float(i) * 7.7, float(i) * 3.1), u_seed * 7u + 9u);
      lumps += amp * n;
      if (i < 3) edgeN += amp * noise2(v_w / l + vec2(41.3 - float(i) * 5.1, 17.9), u_seed * 7u + 10u);
      amp *= 0.6; l *= 0.5;
    }
    // (Lumpier at a few times its width, where the map holds it: close in a filament breaks into patches.)
    float coarse = 6.0 * v_b > u_px * 2.2 ? noise2(v_w / (6.0 * v_b) + vec2(19.1, -4.7), u_seed * 7u + 14u) : 0.0;
    float across = q.y / (1.0 + 0.45 * edgeN), shape = v_kind < 3.5 ? exp(-q.x * q.x) * exp(-across * across * across * across) : v_kind < 4.5 ? exp(-2.0 * d2) : exp(-q.x * q.x) * exp(-2.0 * across * across);
    o = vec4(0.0, 0.0, v_lum * shape * max(0.0, 1.0 + 1.1 * lumps + 1.0 * coarse), 0.0);
    return;
  }
`],
]);

/**
 * (Step 16a, D921) The brushes' strokes (galaxy-touches.ts), laid as look 5's clouds and dust are, and two kinds more:
 * old light (kind 6) into the old disc's grain, and a dab of tint (kind 7: its colour packed in its turn, r + 256 g +
 * 65,536 b) into the tint's map as its colour times its weight, and its weight. Soft and round, as bright in all where
 * smaller than a texel.
 */
export const TOUCH5_FS = lookTwo(CLOUD5_FS, [['void main() {\n', `void main() {
  if (v_kind > 5.5) {
    float d2 = dot(v_q, v_q);
    if (d2 > 8.0) discard;
    float w = v_lum * exp(-2.0 * d2);
    if (v_kind < 6.5) { o = vec4(0.0, 0.0, 0.0, w); return; }
    float c = floor(v_turn + 0.5);
    o = vec4(vec3(mod(c, 256.0), mod(floor(c / 256.0), 256.0), floor(c / 65536.0)) / 255.0 * w, w);
    return;
  }
`]]);

// ---------- The side view (D919; the Galaxy Studio's step 13a) ----------

/**
 * (D919) The side view's uniforms and its parts' shapes (galaxy-side.ts): the bent edges (the disc's middle plane above the
 * plane at a place), the flare (how many times thicker at a radius), the threads of dust rising from the lane, the peanut.
 */
const SIDE_HEAD = /* glsl */ `uniform vec4 u_side;        // (D919) the bent edges: their height at the edge (ly), where they begin (ly), the way they rise (cos, sin)
uniform vec4 u_side2;       // (D919) the flare: how many times thicker at the edge, where it begins (ly); how boxy the middle; the share of the dust lifted in threads
/** (D919) How far the disc's middle plane lies above the plane at a place (galaxy-side.ts: warpZ). */
float warpAt(vec2 xy) {
  if (u_side.x <= 0.0) return 0.0;
  float r = length(xy), d = max(0.0, min(r, u_R * 1.25) - u_side.y) / max(1.0, u_R - u_side.y);
  return u_side.x * d * d * (dot(xy, u_side.zw) / max(r, 1.0));
}
/** (D919) How many times thicker the disc is at a radius (galaxy-side.ts: flareAt). */
float flareAt(float r) { return 1.0 + (u_side2.x - 1.0) * smoothstep(u_side2.y, u_R * 1.05, r); }
/**
 * (D919) Threads of dust rising from the lane (L23; NGC 891's): the noise's narrow ridges, about 900 light-years across
 * and three times as tall at the Milky Way's size, where a gate of large patches lets them be (few), most near the lane;
 * 1 on average over a column (galaxy-side.ts: THREADS_MEAN).
 */
float threadsAt(vec3 p) {
  // (Each patch's threads lean their own way, up to about 40°.)
  vec2 lean = (texture(u_noise, vec3(p.xy / (u_dust.z * 9.0), 0.71)).rg - 0.5) * 1.6;
  vec2 xy = p.xy + lean * p.z;
  float n = texture(u_noise, vec3(xy / (u_dust.z * 2.0), p.z / (u_dust.z * 4.5)) + vec3(0.31, 0.57, 0.11)).r;
  float ridge = max(0.0, 1.0 - abs(2.0 * n - 1.0) * 2.5);
  float gate = smoothstep(0.5, 0.75, texture(u_noise, vec3(p.xy / (u_dust.z * 7.0), 0.37)).r);
  // (Each thread broken along its way, in pieces about as long as it is wide: wisps, not a comb of lines.)
  float bits = smoothstep(0.3, 0.7, texture(u_noise, vec3(xy / (u_dust.z * 9.0), p.z / (u_dust.z * 7.0)) + vec3(0.13, 0.71, 0.29)).g);
  return ridge * ridge * gate * bits * sech2n(p.z, u_h.w * 3.5) * (1.0 / ${THREADS_MEAN.toFixed(4)});
}
/** (D919) The threads' dust in a column at a place, over the share given (the quick picture's: their large patches, 1 on average). */
float threadsColumn(vec2 xy) { return smoothstep(0.5, 0.75, texture(u_noise, vec3(xy / (u_dust.z * 7.0), 0.37)).r) * (1.0 / ${GATE_MEAN.toFixed(4)}); }
`;
/**
 * (D919) The peanut (L16): within 0.42 of the bar's length from the middle its stars lifted into two lobes above and below,
 * rising as the way along it (seen from the side an X); `lobeZ` their fall above the plane (its sum up through it 1),
 * `peanut` the bar's own light's (1 in the plane: its thin fall, or as boxy, as much light puffed into the lobes).
 */
const PEANUT = /* glsl */ `float puffAt(float bx) { return 1.0 - smoothstep(0.55, 1.15, abs(bx) / (u_bar.x * 0.84)); }
float lobeZ(float bx, float z) {
  float H = u_barI.y, L = u_bar.x * 0.84, s = abs(bx) / L;
  float zp = 0.55 * abs(bx) * (1.0 - smoothstep(0.7, 1.3, s)), w = max(H, 0.2 * L), x = zp / w, d = abs(z) - zp;
  return exp(-d * d / (w * w)) / (1.7724539 * w * (1.0 + tanh(1.128 * x + 0.0895 * x * x * x)));
}
float peanut(float bx, float z) {
  float H = u_barI.y, g = exp(-(z * z) / (H * H));
  return u_side2.z > 0.0 ? mix(g, lobeZ(bx, z) * 1.7724539 * H, u_side2.z * puffAt(bx)) : g;
}
`;
// ---------- Round the galaxy (D920; the Galaxy Studio's step 14a) ----------

/**
 * (D920) Round the galaxy (galaxy-around.ts): the wide halo, a soft power law of old stars out to its reach, summed along
 * the whole ray (past the space the rays cross too) at points crowded where the ray passes nearest the middle; the little
 * galaxies, each a soft glow (a ragged one with knots of new stars and pink gas) whose light along a ray is known in
 * closed form. What lies beyond the plane is seen through the disc's dust (the ray's light let through, T). Nothing
 * drawn where none is kept (u_halo.x 0, u_litN 0): a galaxy as before is drawn as before.
 */
const AROUND_HEAD = /* glsl */ `uniform vec4 u_halo;        // (D920) the wide halo: its brightness at the heart (per ly), its core, its reach (ly), its flattening (0: none)
uniform vec4 u_lit[${MOST_LITTLE * 2}];  // (D920) the little galaxies: their middle and spread (ly); their colour times light, and ragged (1) with their own number
uniform int u_litN;
/** (D920) A soft glow's light along a ray passing b² from its middle, spread s (ly), seen with pixels foot ly across there. */
float glowAlong(float b2, float s, float foot) {
  float se2 = s * s + 0.25 * foot * foot;
  return s * s / se2 * exp(-0.5 * b2 / se2);
}
vec3 aroundAlong(vec3 ro, vec3 rd, vec3 T, float pix, float xi) {
  vec3 sum = vec3(0.0);
  float tp = abs(rd.z) > 1.0e-6 ? -ro.z / rd.z : -1.0; // (where the ray crosses the plane)
  if (u_halo.x > 0.0) {
    float tN = -dot(ro, rd), bN = length(ro + rd * tN), Rh = u_halo.z;
    if (bN < Rh) {
      float half_ = sqrt(Rh * Rh - bN * bN), sH = sinh(4.0);
      vec3 h = vec3(0.0);
      for (int k = 0; k < 24; k++) {
        float v = -1.0 + (2.0 * float(k) + 0.5 + xi) / 24.0;
        float t = tN + half_ * sinh(4.0 * v) / sH;
        if (t <= 0.0) continue;
        float dt = half_ * 4.0 * cosh(4.0 * v) / sH * (2.0 / 24.0);
        vec3 p = ro + rd * t;
        float m = length(vec3(p.xy, p.z / u_halo.w));
        float rho = pow(1.0 + (m * m) / (u_halo.y * u_halo.y), -1.75) * (1.0 - smoothstep(0.6 * Rh, Rh, m));
        h += (tp > 0.0 && t > tp ? T : vec3(1.0)) * (rho * dt);
      }
      sum += u_cHalo * h * u_halo.x;
    }
  }
  for (int i = 0; i < ${MOST_LITTLE}; i++) {
    if (i >= u_litN) break;
    vec4 a = u_lit[2 * i], c = u_lit[2 * i + 1];
    vec3 v = a.xyz - ro;
    float t = dot(v, rd);
    if (t <= 0.0) continue;
    float b2 = max(0.0, dot(v, v) - t * t), foot = u_ortho.x > 0.5 ? 1.0 / u_ortho.w : t * pix;
    if (b2 > 36.0 * (a.w * a.w + 0.25 * foot * foot) * 9.0) continue;
    vec3 seen = tp > 0.0 && t > tp ? T : vec3(1.0);
    if (c.w < 1.0) { sum += seen * c.rgb * glowAlong(b2, a.w, foot); continue; }
    // (A ragged one: a dimmer body drawn out along its own way, and knots of new stars and pink gas in it.)
    uint id = uint(i) * 977u + uint(fract(c.w) * 2000.0);
    vec3 ax = normalize(vec3(rand(uvec3(id, 1u, 7u)) - 0.5, rand(uvec3(id, 2u, 7u)) - 0.5, rand(uvec3(id, 3u, 7u)) - 0.5));
    vec3 g = vec3(0.0);
    for (int k = -1; k <= 1; k++) {
      vec3 q = a.xyz + ax * (float(k) * a.w * 0.9) - ro;
      float tq = dot(q, rd);
      g += c.rgb * (k == 0 ? 0.5 : 0.3) * glowAlong(max(0.0, dot(q, q) - tq * tq), a.w * 0.8, foot);
    }
    for (int k = 0; k < 6; k++) {
      uvec3 key = uvec3(id, uint(k) + 10u, 11u);
      vec3 o = (vec3(rand(key), rand(key + 1u), rand(key + 2u)) - 0.5) * a.w * 1.6 + ax * ((rand(key + 3u) - 0.5) * a.w * 2.4);
      vec3 q = a.xyz + o - ro;
      float tq = dot(q, rd), pink = rand(key + 4u);
      vec3 col = pink < 0.35 ? vec3(1.0, 0.45, 0.62) : vec3(0.62, 0.76, 1.0);
      g += col * (length(c.rgb) * (0.5 + rand(key + 5u))) * glowAlong(max(0.0, dot(q, q) - tq * tq), a.w * 0.16, foot);
    }
    sum += seen * g;
  }
  return sum;
}
`;
/**
 * (D919) A program's side view: the disc's layers (old stars thin and thick, young stars, glowing gas, dust) read in the
 * disc's own frame (its middle plane bent where it is, its heights grown by the flare, its light per area kept), the thin
 * sheet met where the ray crosses the bent plane, a share of the dust in threads above it, the bar a peanut where boxy
 * (and, with today's middle, the middle boxy). `march`: the 3D's main loop (else the quick picture's, whose slanted way
 * keeps its flat plane and reads the threads' dust as the lifted layer's).
 */
function sideOf(src: string, opts: { quick: boolean; smooth: boolean }): string {
  const edits: Array<[string, string]> = [
    ['float dustAt(vec3 p, float sigma, float detail) {', SIDE_HEAD + 'float dustAt(vec3 p, float sigma, float detail) {'],
    ['  return u_dust.x * sigma * (sech2n(p.z, u_h.w) * clump + lifted);\n', '  return u_dust.x * sigma * (sech2n(p.z, u_h.w) * clump * (1.0 - u_side2.w) + lifted + u_side2.w * threadsAt(p));\n'],
    ['float sm(float a, float b, float x) { return smoothstep(a, b, x); }\n', 'float sm(float a, float b, float x) { return smoothstep(a, b, x); }\n' + PEANUT],
    // (D920: round the galaxy, added before the far galaxies behind.)
    ['void main() {\n', AROUND_HEAD + 'void main() {\n'],
    ['  if (u_bg > 0.0 && max(T.r, max(T.g, T.b)) > 0.01 && u_ortho.x < 0.5) L += T * deepSky(rd, pix) * u_bg;\n', `  L += aroundAlong(ro, rd, T, pix, ${opts.quick ? '0.5' : 'xi'});\n  if (u_bg > 0.0 && max(T.r, max(T.g, T.b)) > 0.01 && u_ortho.x < 0.5) L += T * deepSky(rd, pix) * u_bg;\n`],
    // (The bar puffed into a peanut, with the light the middle gives it as boxy: u_barI.w, galaxy-side.ts `peanutShare`.)
    ['exp(-(p.z * p.z) / (u_barI.y * u_barI.y)) * u_barI.x', '(peanut(b.x, p.z) * u_barI.x + u_barI.w * puffAt(b.x) * lobeZ(b.x, p.z))'],
    // (The space the rays cross reaches as high as the bent edges: u_Zmax grown so; the disc's slab likewise.)
    ['float tc = abs(rd.z) > 1.0e-6 ? -ro.z / rd.z : -1.0;', `float tc = abs(rd.z) > 1.0e-6 ? -ro.z / rd.z : -1.0;
    if (u_side.x > 0.0 && tc > 0.0) {
      // (Where the ray crosses the bent plane: a few steps toward it; none where they do not settle, the layers then carry the sheet's light.)
      for (int k = 0; k < 6; k++) tc = (warpAt(ro.xy + rd.xy * tc) - ro.z) / rd.z;
      vec3 Pw = ro + rd * tc;
      if (abs(Pw.z - warpAt(Pw.xy)) > u_h.w * 0.5) tc = -1.0;
    }`],
  ];
  if (!opts.quick) {
    edits.push(
      ['    float zd = u_h.x * 3.0, s0 = t0, s1 = t1;\n', '    float zd = u_h.x * 3.0 * u_side2.x + u_side.x * 2.25, s0 = t0, s1 = t1;\n'],
      ['(u_h.w * 0.7 + abs(p0.z) * 0.35) / rz', '(u_h.w * 0.7 + abs(p0.z - warpAt(p0.xy)) * 0.35) / rz'],
      ['      float r = length(p.xy), rho = r / u_R;\n', '      float r = length(p.xy), rho = r / u_R;\n      float fl = flareAt(r);\n      vec3 q = vec3(p.xy, (p.z - warpAt(p.xy)) / fl);\n'],
      ['((1.0 - u_thick.x) * sech2n(p.z, u_h.x) + u_thick.x * sech2n(p.z, u_thick.y) * fadeZ);', '((1.0 - u_thick.x) * sech2n(q.z, u_h.x) + u_thick.x * sech2n(q.z, u_thick.y) * fadeZ) / fl;'],
      ['e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * gain.x * (1.0 - sheetL));', 'e += u_cYoung * (m.r * sech2n(q.z, u_h.y) / fl * gain.x * (1.0 - sheetL));'],
      ['e += u_cHii * (m.g * sech2n(p.z, u_h.z) * gain.y * (1.0 - sheetL));', 'e += u_cHii * (m.g * sech2n(q.z, u_h.z) / fl * gain.y * (1.0 - sheetL));'],
      ['float dd = dustAt(p, m.b * (1.0 - sheet) + mc.b * sheet, u_detail);', 'float dd = dustAt(q, m.b * (1.0 - sheet) + mc.b * sheet, u_detail) / fl;'],
      ['u_detail, p0.z, 0.0)', 'u_detail, (p0.z - warpAt(p0.xy)) / flareAt(length(p0.xy)), 0.0)'],
      ['vec3 dq = vec3(at - P.xy, -P.z);', 'vec3 dq = vec3(at - P.xy, warpAt(at) - P.z);'],
      ['dustColumn(p, m.b', 'dustColumn(q, m.b'],
    );
  } else {
    edits.push(
      ['      float zd = u_h.x * 3.0, s0 = t0, s1 = t1;\n', '      float zd = u_h.x * 3.0 * u_side2.x + u_side.x * 2.25, s0 = t0, s1 = t1;\n'],
      ['(u_h.w * 0.7 + abs(p0.z) * 0.35) / rz', '(u_h.w * 0.7 + abs(p0.z - warpAt(p0.xy)) * 0.35) / rz'],
      ['        float r = length(p.xy);\n', '        float r = length(p.xy);\n        float fl = flareAt(r);\n        vec3 q = vec3(p.xy, (p.z - warpAt(p.xy)) / fl);\n'],
      ['((1.0 - u_thick.x) * sech2n(p.z, u_h.x) + u_thick.x * sech2n(p.z, u_thick.y) * fadeZ);', '((1.0 - u_thick.x) * sech2n(q.z, u_h.x) + u_thick.x * sech2n(q.z, u_thick.y) * fadeZ) / fl;'],
      ['bool inDisc = abs(p.z) < zd;', 'bool inDisc = abs(q.z) * fl < zd;'],
      ['e += u_cYoung * (m.r * sech2n(p.z, u_h.y) * gain.x * (1.0 - sheetL));', 'e += u_cYoung * (m.r * sech2n(q.z, u_h.y) / fl * gain.x * (1.0 - sheetL));'],
      ['e += u_cHii * (m.g * sech2n(p.z, u_h.z) * gain.y * (1.0 - sheetL));', 'e += u_cHii * (m.g * sech2n(q.z, u_h.z) / fl * gain.y * (1.0 - sheetL));'],
      ['dustAt(p, m.b * (1.0 - sheet) + mc.b * sheet, 0.0) : 0.0;', 'dustAt(q, m.b * (1.0 - sheet) + mc.b * sheet, 0.0) / fl : 0.0;'],
      // (The slanted way: the threads' dust as the lifted layer's, in their large patches; the lane's the rest.)
      ['dA = kap * (u_dust.x * dust / rz);', 'dA = kap * (u_dust.x * dust * (1.0 - u_side2.w) / rz);'],
      ['dB = kap * (u_dust.x * sigma * lifted / rz);', 'dB = kap * (u_dust.x * sigma * (lifted + u_side2.w * threadsColumn(Pc.xy)) / rz);'],
      ['0.0, p0.z, 0.0)', '0.0, (p0.z - warpAt(p0.xy)) / flareAt(length(p0.xy)), 0.0)'],
      ['dustColumn(p, m.b', 'dustColumn(q, m.b'],
    );
  }
  // (The sheet's dimming by the dust in front: the threads' as the lifted layer's, in their large patches.)
  edits.push(['  return u_dust.x * sigma * (thin * clump + lift * lifted);\n', '  return u_dust.x * sigma * (thin * clump * (1.0 - u_side2.w) + lift * (lifted + u_side2.w * threadsColumn(p.xy)));\n']);
  // (Today's middle boxy from the side: its shape's measure a rounded box; the smooth middle keeps its own.)
  if (!opts.smooth) edits.push(['float mb = length(vec3(b.x * 0.8, b.y * 1.15, p.z / u_bulge.y));', 'vec3 bq = abs(vec3(b.x * 0.8, b.y * 1.15, p.z / u_bulge.y)); float bn = 2.0 + 2.0 * u_side2.z; float mb = u_side2.z > 0.0 ? pow(pow(bq.x, bn) + pow(bq.y, bn) + pow(bq.z, bn), 1.0 / bn) : length(bq);']);
  return lookTwo(src, edits);
}
/** (D919) Look 5's side view: look 4's 3D and quick picture with the side view's parts (every galaxy drawn as look 5). */
export const VOLUME5W_FS = sideOf(VOLUME4_FS, { quick: false, smooth: false });
export const QUICK5W_FS = sideOf(QUICK4_FS, { quick: true, smooth: false });
/** (D919) The same for a smooth middle (look 4's smooth programs, D914). */
export const VOLUME5WS_FS = sideOf(VOLUME4S_FS, { quick: false, smooth: true });
export const QUICK5WS_FS = sideOf(QUICK4S_FS, { quick: true, smooth: true });
/**
 * (D919) Look 5's single stars in the side view: each lifted with the bent plane and spread up with the flare where it
 * lies, dimmed by the dust in front as the side 3D has it (its threads too).
 */
export const STARS5W_VS = (() => {
  const body = STARS4_VS.slice(STARS4_VS.indexOf('void main() {')).split('a_pos').join('pos');
  const head = STARS4_VS.slice(0, STARS4_VS.indexOf('void main() {'));
  return lookTwo(head + body, [
    ['float dustAt(vec3 p, float sigma, float detail) {', SIDE_HEAD + 'float dustAt(vec3 p, float sigma, float detail) {'],
    ['  return u_dust.x * sigma * (sech2n(p.z, u_h.w) * clump + lifted);\n', '  return u_dust.x * sigma * (sech2n(p.z, u_h.w) * clump * (1.0 - u_side2.w) + lifted + u_side2.w * threadsAt(p));\n'],
    ['void main() {\n', 'void main() {\n  vec3 pos = vec3(a_pos.xy, a_pos.z * flareAt(length(a_pos.xy)) + warpAt(a_pos.xy));\n'],
    ['  float zd = u_h.w * 4.0;\n', '  float zd = u_h.w * 4.0 * u_side2.x + u_side.x * 2.25;\n'],
    ['tau += kap * dustAt(p, mapAt(p.xy, u_texel * 2.0).b, u_detail) * ds;', 'float fl = flareAt(length(p.xy));\n      tau += kap * dustAt(vec3(p.xy, (p.z - warpAt(p.xy)) / fl), mapAt(p.xy, u_texel * 2.0).b, u_detail) / fl * ds;'],
  ]);
})();
