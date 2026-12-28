// The globe's shaders (D443, D444): a planet seen from space, drawn by the graphics card. Ported from the concept
// renderer (docs/research/globe/concept/globe.js), then split for speed:
//
//   - the air's two tables, made once per look (after S. Hillaire, "A Scalable and Production Ready Sky and
//     Atmosphere Rendering Technique", 2020): how much light gets through, and the light scattered many times;
//   - the AIR pass: each ray's march through the air (what it scatters toward the camera, how much it lets through),
//     at half size while the camera moves (P3), with fewer steps where the path is short or high (P4);
//   - the COMPOSITE pass, at full size: what each ray meets (the ground, its clouds, the Moon, the Sun, the stars),
//     the air laid over it from the half-size picture, taken only from neighbours whose rays cross the air alike
//     (their lowest height and their length through it), and marched again for the pixel itself where none is
//     alike (the planet's rim, the horizon);
//   - glow (dual-filter bloom), exposure, the film curve (D1023: after NASA's own), vignette and grain.
//
// Nothing is a mesh: every pixel's ray is met with spheres, so a world's edge is exact at any distance and the cost
// follows the pixels, not the detail. Units are kilometres; every position given to the card is relative to the
// camera, worked out in double precision first (P10), so nothing shimmers at any scale.

import type { Slot } from './renderer.ts';
import { DAY_ROWS, GLOW_FROM, GLOW_HUE, GLOW_TERMS, SUN_FACE } from './heat.ts';
import { FILM_POWER, GLOW_READ, HAZE_LAYER, NIGHT_SHOWN, SUN_TEFF } from './light.ts';
import { FLOW_ROUND } from './weather.ts';

export const TRANS_LUT_W = 256, TRANS_LUT_H = 64, MS_LUT = 32;
/**
 * (D1087) Where the clouds have height: whole where a dot of the picture shown is so much of their height wide (0.22: 1.7 km
 * under the usual 7.7, some 2,600 km up at the user's map size), not at all from the second number on (some 3,800 km). Farther
 * out their picture as from afar looks the truer: of the clouds with height only the largest lumps show there, all of one
 * size, like foam.
 */
export const DEEP_ZONE: readonly [number, number] = [0.22, 0.32];
/**
 * (D1086) Clouds with height under a star at the level: how much of their own slopes and of other cloud's shade still tells,
 * how much of D1072's lean against the light (it comes through), how much more of the light their roughness catches.
 */
const LOW_SLOPES = 0.4, LOW_SHADE = 0.5, LOW_AGAINST = 0.25, LOW_ROUGH = 0.12;

export const FULLSCREEN_VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// ---------------------------------------------------------------- the atmosphere's medium, shared by every pass
const MEDIUM = `
#define PI 3.14159265358979
uniform float u_Rg, u_Rt;
uniform vec3 u_rayleigh; uniform float u_rayleighH;
uniform vec3 u_mieScat; uniform vec3 u_mieAbs; uniform float u_mieH, u_mieG;
uniform vec3 u_ozone; uniform float u_ozoneC, u_ozoneW;
// (D1024) The haze: most of it in the lowest kilometres (u_mieH), and a share of it (u_mieHigh) higher: the fine dust
// and ice of the high air, thinning out twice as fast as the air does, and a thin layer of droplets above the weather
// (the Earth's at 10 to 26 km; by the air's own height on other worlds). It throws light forward: seen toward a low
// star through the planet's rim it is the orange band and the white one under the blue.
float hazeHigh(float h, float dR) { return dR * dR + ${HAZE_LAYER.toFixed(3)} * max(0.0, 1.0 - abs(h / u_rayleighH - 2.2) / 1.1); }
uniform float u_mieHigh;
void medium(float h, out vec3 sR, out vec3 sM, out vec3 ext) {
  h = max(h, 0.0);
  float dR = exp(-h / u_rayleighH), dM = exp(-h / u_mieH) + u_mieHigh * hazeHigh(h, dR);
  float dO = max(0.0, 1.0 - abs(h - u_ozoneC) / u_ozoneW);
  sR = u_rayleigh * dR;
  sM = u_mieScat * dM;
  ext = sR + (u_mieScat + u_mieAbs) * dM + u_ozone * dO;
}
// Distance from radius r along direction cosine mu to the atmosphere's top.
float toTop(float r, float mu) {
  float disc = r * r * (mu * mu - 1.0) + u_Rt * u_Rt;
  return max(0.0, -r * mu + sqrt(max(disc, 0.0)));
}
float toGround(float r, float mu) {
  float disc = r * r * (mu * mu - 1.0) + u_Rg * u_Rg;
  return disc < 0.0 || mu > 0.0 ? -1.0 : -r * mu - sqrt(disc);
}
`;

export const TRANSMITTANCE_FS = `#version 300 es
precision highp float;
${MEDIUM}
out vec4 o;
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / vec2(${TRANS_LUT_W - 1}.0, ${TRANS_LUT_H - 1}.0);
  float H = sqrt(u_Rt * u_Rt - u_Rg * u_Rg);
  float rho = H * uv.y;
  float r = sqrt(rho * rho + u_Rg * u_Rg);
  float dMin = u_Rt - r, dMax = rho + H;
  float d = dMin + uv.x * (dMax - dMin);
  float mu = d == 0.0 ? 1.0 : clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0);
  float dist = toTop(r, mu);
  const int N = 48;
  float dt = dist / float(N);
  vec3 od = vec3(0.0);
  for (int i = 0; i < N; i++) {
    float t = (float(i) + 0.5) * dt;
    float rr = sqrt(r * r + t * t + 2.0 * r * mu * t);
    vec3 sR, sM, ext; medium(rr - u_Rg, sR, sM, ext);
    od += ext * dt;
  }
  o = vec4(exp(-od), 1.0);
}`;

/** (D1120) A light of any width over a horizon: how far that lies under the level (dip) and how far off (rho), how much of the light stands over it, and the height of the middle of that part. */
const WIDE_LIGHT = `float dipOf(float r) { float s = clamp(u_Rg / r, 0.0, 1.0); return asin(sqrt(max(0.0, 1.0 - s * s))); }
float rhoOf(float r) { r = clamp(r, u_Rg, u_Rt); return sqrt(max(0.0, r * r - u_Rg * u_Rg)); }
float aboveOf(float dip, float mu, float ang) { return smoothstep(-ang, ang, asin(clamp(mu, -1.0, 1.0)) + dip); }
float muOf(float dip, float mu, float ang) {
  if (ang < 0.05) return mu;
  float e = asin(clamp(mu, -1.0, 1.0)), lo = max(e - ang, -dip), hi = e + ang;
  return hi > lo ? sin(0.5 * (lo + hi)) : mu;
}`;

// Shared lookups of the two tables.
const LUTS = `
uniform sampler2D u_transLUT;
#ifdef ONE_TABLE
// (D1135: with several suns and neighbours the first sun's second table is read from the list of them all, its first: one picture less.)
uniform highp sampler2DArray u_msMore;
#else
uniform sampler2D u_msLUT;
#endif
vec3 transmittance(float r, float mu) {
  r = clamp(r, u_Rg, u_Rt);
  float H = sqrt(u_Rt * u_Rt - u_Rg * u_Rg);
  float rho = sqrt(max(0.0, r * r - u_Rg * u_Rg));
  float d = toTop(r, mu);
  float dMin = u_Rt - r, dMax = rho + H;
  vec2 uv = vec2((d - dMin) / max(dMax - dMin, 1e-6), rho / H);
  uv = (uv * vec2(${TRANS_LUT_W - 1}.0, ${TRANS_LUT_H - 1}.0) + 0.5) / vec2(${TRANS_LUT_W}.0, ${TRANS_LUT_H}.0);
  return texture(u_transLUT, uv).rgb;
}
vec3 multiScat(float r, float mu) {
  vec2 uv = vec2(mu * 0.5 + 0.5, clamp((r - u_Rg) / (u_Rt - u_Rg), 0.0, 1.0));
  uv = (uv * ${MS_LUT - 1}.0 + 0.5) / vec2(${MS_LUT}.0, ${MS_LUT + 1}.0);
#ifdef ONE_TABLE
  return textureLod(u_msMore, vec3(uv, 0.0), 0.0).rgb;
#else
  return texture(u_msLUT, uv).rgb;
#endif
}
// (D1020) The light the sky alone throws on level ground (the star's light before the air: 1), by the star's height:
// a row of its own on top of the same table.
vec3 skyOnGround(float mu) {
#ifdef ONE_TABLE
  return textureLod(u_msMore, vec3(((mu * 0.5 + 0.5) * ${MS_LUT - 1}.0 + 0.5) / ${MS_LUT}.0, ${MS_LUT}.5 / ${MS_LUT + 1}.0, 0.0), 0.0).rgb;
#else
  return texture(u_msLUT, vec2(((mu * 0.5 + 0.5) * ${MS_LUT - 1}.0 + 0.5) / ${MS_LUT}.0, ${MS_LUT}.5 / ${MS_LUT + 1}.0)).rgb;
#endif
}
// How much of the Sun's disc stands above the planet's horizon at radius r, Sun direction cosine mu (soft over the disc).
uniform float u_sunAng;
float aboveHorizon(float r, float mu) {
  float s = clamp(u_Rg / r, 0.0, 1.0);
  float muH = -sqrt(max(0.0, 1.0 - s * s));
  float elev = asin(clamp(mu, -1.0, 1.0)) - asin(clamp(muH, -1.0, 1.0));
  return smoothstep(-u_sunAng, u_sunAng, elev);
}
// (D1001) A star large in its world's sky (over about 6 degrees across; the Sun is half a degree): its light comes
// through the air, and falls on the ground, from the part of its disc above the horizon, not from its middle. The
// cosine toward that part's middle (the Sun's own: its middle, as before).
float sunMu(float r, float mu) {
  if (u_sunAng < 0.05) return mu;
  float eH = -acos(clamp(u_Rg / r, 0.0, 1.0));
  float e = asin(clamp(mu, -1.0, 1.0));
  float lo = max(e - u_sunAng, eH), hi = e + u_sunAng;
  return hi > lo ? sin(0.5 * (lo + hi)) : mu;
}
`;

export const MULTISCAT_FS = switched(`#version 300 es
precision highp float;
${MEDIUM}
${LUTS}
uniform float u_groundAlbedo;
out vec4 o;
void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5) / ${MS_LUT - 1}.0;
  float mu = uv.x * 2.0 - 1.0;
  float r = u_Rg + clamp(uv.y, 0.002, 1.0) * (u_Rt - u_Rg);
  vec3 pos = vec3(0.0, 0.0, r);
  vec3 sun = vec3(sqrt(max(0.0, 1.0 - mu * mu)), 0.0, mu);
  const int SQ = 8;
  const int STEPS = 20;
  vec3 lum = vec3(0.0), fms = vec3(0.0);
  // (D1020) The table's last row: the sky's light on level ground. From just over the ground, upward looks only,
  // weighted as level ground takes them in.
  bool level = gl_FragCoord.y > ${MS_LUT}.0;
  if (level) { r = u_Rg + 0.002 * (u_Rt - u_Rg); pos = vec3(0.0, 0.0, r); }
  for (int i = 0; i < SQ; i++) for (int j = 0; j < SQ; j++) {
    float th = 2.0 * PI * (float(i) + 0.5) / float(SQ);
    float ph = level ? acos(sqrt((float(j) + 0.5) / float(SQ))) : acos(1.0 - 2.0 * (float(j) + 0.5) / float(SQ));
    vec3 dir = vec3(cos(th) * sin(ph), sin(th) * sin(ph), cos(ph));
    float dmu = dir.z;
    float tG = toGround(r, dmu);
    float tMax = tG > 0.0 ? tG : toTop(r, dmu);
    float dt = tMax / float(STEPS);
    vec3 T = vec3(1.0), L = vec3(0.0), F = vec3(0.0);
    for (int k = 0; k < STEPS; k++) {
      float t = (float(k) + 0.5) * dt;
      vec3 p = pos + dir * t;
      float rr = length(p);
      vec3 sR, sM, ext; medium(rr - u_Rg, sR, sM, ext);
      vec3 sc = sR + sM;
      float muS = dot(p, sun) / rr;
      vec3 sunT = transmittance(rr, sunMu(rr, muS)) * aboveHorizon(rr, muS);
      vec3 st = exp(-ext * dt);
      vec3 S = sc * sunT / (4.0 * PI);
      L += T * (S - S * st) / max(ext, vec3(1e-9));
      F += T * (sc - sc * st) / max(ext, vec3(1e-9));
      T *= st;
    }
    if (tG > 0.0) {
      vec3 p = pos + dir * tG; vec3 n = normalize(p);
      float muS = dot(n, sun), muT = sunMu(u_Rg + 0.01, muS);
      L += T * transmittance(u_Rg, muT) * aboveHorizon(u_Rg + 0.01, muS) * max(muT, 0.0) * u_groundAlbedo / PI;
    }
    lum += L / float(SQ * SQ);
    fms += F / float(SQ * SQ);
  }
  if (level) {
    // (fms is here the share of an upward look that the air fills with scattered light; half of that goes back down.
    // E: the sky's light, scattered any number of times. Then what the ground sends up and the air sends back down
    // again, for ground as bright as the planet's is on the whole: the one share of the ground's light that belongs
    // to the sky's.)
    vec3 b = 0.5 * fms, E = PI * lum / (1.0 - b);
    vec3 down = transmittance(u_Rg, sunMu(u_Rg + 0.01, mu)) * aboveHorizon(u_Rg + 0.01, mu) * max(mu, 0.0) + E;
    o = vec4(E + down * u_groundAlbedo * b / (1.0 - u_groundAlbedo * b), 1.0);
    return;
  }
  o = vec4(lum / (1.0 - fms), 1.0);
}`, []);

// Normals for relief, from a height map (km) on a longitude/latitude grid: east and north slopes as a tangent-space
// normal, plus the water mask and the height for the atlas colours.
export const NORMALS_FS = `#version 300 es
precision highp float;
uniform sampler2D u_height;
uniform sampler2D u_water;
uniform vec2 u_size;
uniform float u_radius;
uniform float u_hasWater;
out vec4 o;
void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = px / u_size;
  float lat = (0.5 - uv.y) * 3.14159265;
  float h = texture(u_height, uv).r;
  float hE = texture(u_height, uv + vec2(1.0 / u_size.x, 0.0)).r;
  float hW = texture(u_height, uv - vec2(1.0 / u_size.x, 0.0)).r;
  float hN = texture(u_height, uv - vec2(0.0, 1.0 / u_size.y)).r;
  float hS = texture(u_height, uv + vec2(0.0, 1.0 / u_size.y)).r;
  float dx = 2.0 * 3.14159265 * u_radius * max(cos(lat), 0.02) / u_size.x;
  float dy = 3.14159265 * u_radius / u_size.y;
  vec2 slope = vec2((hE - hW) / (2.0 * dx), (hN - hS) / (2.0 * dy));
  float w = u_hasWater > 0.5 ? texture(u_water, uv).r : 0.0;
  // Slopes kept as they are (scaled to fit a byte); the shader exaggerates them as the look asks.
  o = vec4(clamp(slope * 4.0 * 0.5 + 0.5, 0.0, 1.0), w, clamp((h + 11.0) / 20.0, 0.0, 1.0));
}`;

// ---------------------------------------------------------------- the scene: what every scene pass shares
/** Where a ray (from the eye) meets a ball, and the ray of a dot of the picture: the same lines in every program that has to meet the ground in the same dots (SCENE_COMMON, SHADES_FS). */
const SPHERE = `vec2 sphere(vec3 c, vec3 rd, float R, out vec3 cpOut) {
  float b = dot(c, rd);
  vec3 cp = b * rd - c;          // from the centre to the ray's closest point
  cpOut = cp;
  float h = R * R - dot(cp, cp);
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(b - h, b + h);
}`;
const RAY = `vec3 rayOf(vec2 p) {
  vec2 ndc = (p + u_jit - 0.5 * u_res) / (0.5 * u_res.x);
  return normalize(u_fwd + ndc.x * u_tanHalf * u_right + ndc.y * u_tanHalf * u_up);
}`;

/** (D1221) How rough the sea is close by (the slopes of its waves at some 5 m a second of wind; from afar `glintRough`, 0.25). */
const SEA_NEAR = 0.16;
/** (D1223) How bright lit air is, as a share of white ground squarely lit, where half of a star's light behind it is lost to the eye. */
const STARS_LOST = 0.004;
const SCENE_COMMON = `
precision highp sampler2D;
${MEDIUM}
${LUTS}
uniform vec2 u_res; uniform vec2 u_jit;
uniform vec3 u_right, u_up, u_fwd; uniform float u_tanHalf;
uniform int u_steps, u_stepsMin;

// The planet (centre relative to the camera; frame: world to the planet's own axes; pole in the world).
uniform vec3 u_pC; uniform mat3 u_pFrame; uniform vec3 u_pole;
uniform int u_kind;            // 0 textures, 1 terrestrial (made up), 2 giant, 3 lava, 4 ice, 5 textures without water
uniform float u_atmo;          // 1: has an atmosphere
// The Sun: centre relative to camera, relative to the planet and to the moon; its light at the planet; its surface's light.
uniform vec3 u_sC, u_sP, u_sM; uniform float u_Rs; uniform vec3 u_sunE; uniform vec3 u_sunL;
// (D1001) The most its face is shown at, once the air before it has dimmed it (0: as bright as it is): held there,
// its shapes show; its true light (u_sunL) is in its glare and in what it lights.
uniform float u_sunCap;
// (D1001, D1006) A star's glow along its edge when it is large in the picture: the light it is reckoned from, and the star's radius as seen from here (radians).
uniform vec4 u_starHalo;
// (D1006) Beside an invented star large in the picture the sky's stars are lost in its light: this share of them at
// its edge (x; 0: none lost), all of them back this far from it (y, radians).
uniform vec2 u_starDrown;
// (D1001, D1006) An invented star's face, by rule: how dark its edge (x) and whether it is drawn so (w; else the Sun's
// photograph); its edge's colour; its grain (its skin's cells along its radius, their strength); where its noise is
// read; its spots. And for any star's face (y): its light and shade this much stronger (1: as they are). A face
// near or past white lies where the film curve flattens everything; stronger, its shapes show as on a face rightly exposed.
uniform vec4 u_starFace; uniform vec3 u_starLimb; uniform vec2 u_starGrain; uniform vec3 u_starOff;
uniform int u_starSpotN; uniform vec4 u_starSpots[6];
#ifdef SUNS
// (D1120, D1122) A world with two suns or more (suns.ts): all of them in lists, the one of the lines above (u_sP, u_sunE and
// on) the first of each, so that the same lines of code serve every sun. Those that light it (u_sunN): the way to each from
// the world and how wide it stands in its sky (radians); its light as shown and its share of all the light.
uniform int u_sunN, u_faceN;
uniform vec4 u_sunP[3], u_sunEs[3];
// How low each may stand (the sine of its height) and still light anything over a place (suns.ts duskOf): lower, nothing of
// it is reckoned. Last, how far off the horizon is from the air's top (km).
uniform vec4 u_sunDusk;
// Their faces (u_faceN, also of those that light nothing): from the camera and the radius drawn (km); its surface's light
// and the most it is shown at (0: as it is); its edge's colour and how dark its edge; its grain (cells along its radius,
// strength), its light and shade this much stronger, its radius as the camera sees it (radians); its glow along its
// edge, and the share of the sky's stars lost in its light there; where its noise is read, and how far off the stars are
// all back. The spots of the first three.
uniform vec4 u_faceC[5], u_faceL[5], u_faceT[5], u_faceK[5], u_faceH[5], u_faceO[5], u_faceSpots[18];
#ifndef ONE_TABLE
// The air's second table (u_msLUT) for each of those that light it, by its own width in the sky.
uniform highp sampler2DArray u_msMore;
#endif
#endif
#ifdef BALLS
// (D1135) The bodies round the world, made ready in bodies-frame.ts, in one block (its numbers do not count among a program's
// own). How many balls, shadows in all, on the world's globe (the first of them), on the globe or its rings (the next); how
// many neighbours light the night, how many suns a ball has, 1 where the rings' light is given.
layout(std140) uniform Bodies {
  ivec4 u_bodyN, u_bodyM;
  // The balls: from the camera (km) and the radius; colour times the light sent back, and 1 for bare rock; how high the thin
  // lit rim is (of the radius) and how much of the ball is there; from its middle each sun (km) with its radius, and that
  // sun's light there; the way to what lights its dark side and how wide that stands (radians), and its light.
#ifdef FACES
  vec4 u_ballC[16], u_ballCol[16], u_ballAir[16], u_ballSun[48], u_ballE[48], u_ballLamp[16], u_ballLampE[16];
#else
  vec4 u_ballC[8], u_ballCol[8], u_ballAir[8], u_ballSun[24], u_ballE[24], u_ballLamp[8], u_ballLampE[8];
#endif
  // The shadows: from the middle of what it falls on the star and the body in the way (km), with their radii; the way the
  // shadow points, and by how much its half shadow widens along it; which star, on what (-1 the world, else the ball), 1
  // where the body in the way has air (red light bent into its shadow).
  vec4 u_shadeS[8], u_shadeB[8], u_shadeU[8]; ivec4 u_shadeOn[8];
  // The neighbours that light the night: the way to each and how wide it stands; its light, and 1 where the air shows it too.
  vec4 u_lampTo[2], u_lampE[2];
  // The rings' light on the ground: 16 heights over their plane by 9 hours from the star's.
  vec4 u_ringLit[144];
  // The light of the corona round the first star, where a small ball hides it whole.
  vec4 u_corona;
#ifdef FACES
  // (D1168) What the balls wear, of worlds with maps of their own. Their faces: three rows that turn a way on the globe's axes
  // onto the world's own (last in each: its layer in the picture of faces; how much of it is there, 0: none; and how much of
  // the world's own small picture has come, 0: none); how deep the world's air is, straight down. That small picture: three
  // rows, how it looks (the right and up over half its width, straight on; last in each: its layer, the share of it used, how
  // high the air in it reaches, of the radius), and what its light is times here.
  vec4 u_ballTurn[48], u_ballDeep[16], u_ballTo[48];
  // (D1200) The rings round them: the way their plane faces, with their inner edge; their colour, with their outer edge (both of
  // the ball's radius). How dense they are is the last number of its u_ballAir (0: it has none).
  vec4 u_ballRing[16], u_ballRingCol[16];
#endif
};
#endif
#ifdef FACES
uniform highp sampler2DArray u_ballFace, u_ballPics;
#endif
// (D1001) The sky's own light in this pixel (the star map's glow and its stars): left out of the eye's meter.
vec3 g_sky = vec3(0.0);
// The moon; whether its shadow can fall on the planet now, or the planet's on it (worked out on the CPU: eclipses are rare).
uniform float u_hasMoon; uniform vec3 u_mC, u_mP, u_pM; uniform float u_Rm; uniform mat3 u_mFrame; uniform float u_moonAlbedo;
uniform float u_moonRelief, u_solarEcl, u_lunarEcl;

// (D1007) The pictures: each kind of world's program declares those its worlds draw (SCENE_PARTS), so that it reads
// no more of the 16 a program may read (D437) than it needs.
uniform sampler2D u_day, u_stars;
#ifdef LIGHTS
uniform sampler2D u_night;
#endif
#ifdef CLOUDS
// (D1080) The clouds' picture is a picture of layers: one, the Earth's photograph or an invented planet's weather.
uniform highp sampler2DArray u_clouds;
// (D1060) 1: the clouds' picture is an invented planet's weather (weather-gl.ts: how thick, and of what kind); 0: the Earth's photograph.
uniform float u_cloudMade;
// (D1061, D1062) Close in, the clouds have fine shapes (an invented planet's weather always; the Earth's photograph when asked): 1 whole, a half in a quick picture (their largest lumps alone), 0 none.
uniform float u_cloudFine;
#ifdef DEEP
// (D1081, D1087) Clouds with height, close in (each cloud's top at its own height, their shadows on the ground and on each
// other): the same weather's second picture, of two layers (weather-gl.ts says what is in them). And how many dots of the
// drawing make one of the picture shown (less than one on the move, two in a still), for where the height begins.
uniform highp sampler2DArray u_cloudsHigh;
uniform float u_cloudDots;
#endif
#endif
#ifdef RELIEF
uniform sampler2D u_nrm;
#endif
#ifdef OVERLAY
uniform sampler2D u_overlay;
#endif
#ifdef MOON
uniform sampler2D u_moonCol, u_moonNrm;
#endif
#ifdef SUN_PHOTO
uniform sampler2D u_sunTex;
#endif
#ifdef RINGS
uniform sampler2D u_ringTex;
#endif
#ifdef HEAT
// (D1008) Hot ground's own light. u_heat, by place: the part of the ground's temperature that its air evens out (red,
// K), how far its picture is painted with glow (green) and the shade of the dark rock under that paint (blue).
// u_heatDay, by the star's hour (across, from midnight) and latitude (down, from the north pole): the heat the ground
// stored by day (K). u_heatK: the ground in balance under its star overhead (K), the share its own day has, its
// star's face (K: no ground is hotter), 1 where the planet turns. u_heatGain: the camera's gain on the glow (with
// the look's strength). u_heatRock: what ground painted with glow reflects; how far all the planet's ground is bare
// rock without air (alpha). u_heatSeen: what the eye takes the glow toward. u_heatPower: the power its light is drawn
// by (1: as it is; less with everything visible).
uniform sampler2D u_heat, u_heatDay;
uniform vec4 u_heatK, u_heatRock; uniform vec3 u_heatGain; uniform float u_heatSeen, u_heatPower;
// The ground's glow in this pixel, as the camera takes it (for the eye's meter).
vec3 g_glow = vec3(0.0);
#endif
uniform float u_hasDay, u_hasNight, u_hasClouds, u_hasNrm, u_hasOverlay, u_hasMoonTex, u_hasStars, u_hasRingTex;
uniform vec3 u_airglow;          // the upper air's own faint light (green, about 95 km up)
// A sharper picture of one place (its box: west, south, east, north in radians), by day or of the lights at night.
#ifdef DETAIL
uniform sampler2D u_detail;
#endif
uniform vec4 u_detBox; uniform float u_hasDetail, u_detNight;
// The map's picture of what is in view, sharper than its whole-world one (D445): its box (radians: west, south, east, north).
#ifdef OVERLAY
uniform sampler2D u_ovDetail;
#endif
uniform vec4 u_ovBox; uniform float u_hasOvDet;

// The look.
uniform float u_relief, u_glintRough, u_glint, u_lights, u_cloudGain, u_cloudH, u_cloudShadow, u_albedoGain, u_saturation;
uniform vec3 u_lightTint;
// (D447) An invented planet's sea and land coloured over (rgb: linear; a: how strongly; 0: as made).
uniform vec4 u_oceanTint, u_landTint;
uniform int u_ovMode; uniform float u_ovOpacity;
uniform float u_starGain, u_coronaGain, u_fill, u_cloudCover, u_eclSky;
uniform mat3 u_celestial;
uniform vec4 u_ring; uniform vec3 u_ringCol;   // inner, outer (planet radii), opacity, on
uniform float u_ringTint;                        // (D447) the ring's picture coloured as u_ringCol (its light as its mean)
// A made-up world's palette and shape.
uniform float u_seed, u_sea, u_ice, u_moist, u_bands, u_glow;
uniform vec3 u_c0, u_c1, u_c2, u_c3, u_c4, u_c5, u_c6;

// ---- noise (gradient noise on an integer hash; seamless on the sphere because it is sampled in 3D)
uint hash(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
vec3 grad(ivec3 p) {
  uint h = hash(uint(p.x) * 73856093u ^ hash(uint(p.y) * 19349663u ^ hash(uint(p.z) * 83492791u + uint(u_seed))));
  vec3 g = vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) / 511.5 - 1.0;
  return normalize(g + 1e-4);
}
float gnoise(vec3 p) {
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n000 = dot(grad(i), f), n100 = dot(grad(i + ivec3(1,0,0)), f - vec3(1,0,0));
  float n010 = dot(grad(i + ivec3(0,1,0)), f - vec3(0,1,0)), n110 = dot(grad(i + ivec3(1,1,0)), f - vec3(1,1,0));
  float n001 = dot(grad(i + ivec3(0,0,1)), f - vec3(0,0,1)), n101 = dot(grad(i + ivec3(1,0,1)), f - vec3(1,0,1));
  float n011 = dot(grad(i + ivec3(0,1,1)), f - vec3(0,1,1)), n111 = dot(grad(i + ivec3(1,1,1)), f - vec3(1,1,1));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y), mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
float fbm(vec3 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 10; i++) { if (i >= oct) break; s += a * gnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
float ridged(vec3 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 10; i++) { if (i >= oct) break; float n = 1.0 - abs(gnoise(p)); s += a * n * n; p = p * 2.07 + vec3(4.1, 1.3, 7.7); a *= 0.5; }
  return s;
}

// ---- spheres
${SPHERE}

// Share of the Sun's disc (angular radius rs) hidden by a disc of angular radius rm whose centre is d away.
float discCover(float rs, float rm, float d) {
  if (d >= rs + rm) return 0.0;
  if (d <= abs(rm - rs)) return rm >= rs ? 1.0 : (rm * rm) / (rs * rs);
  float rs2 = rs * rs, rm2 = rm * rm, d2 = d * d;
  float a1 = rs2 * acos(clamp((d2 + rs2 - rm2) / (2.0 * d * rs), -1.0, 1.0));
  float a2 = rm2 * acos(clamp((d2 + rm2 - rs2) / (2.0 * d * rm), -1.0, 1.0));
  float a3 = 0.5 * sqrt(max(0.0, (-d + rs + rm) * (d + rs - rm) * (d - rs + rm) * (d + rs + rm)));
  return clamp((a1 + a2 - a3) / (PI * rs2), 0.0, 1.0);
}
float angleBetween(vec3 a, vec3 b) { return atan(length(cross(a, b)), dot(a, b)); }
#ifdef BALLS
// (D1135) How much of its star's light the shadow i leaves at a point y (km from the middle of what it falls on), as soft as the
// star is wide; and how wide the star and the body in the way stand there, and how far apart (radians). Out of the half shadow,
// a cone, all of it is left and nothing more is reckoned: so a shadow costs next to nothing where it does not fall.
float shadeAt(int i, vec3 y, out vec3 how) {
  vec4 B = u_shadeB[i], U = u_shadeU[i], S = u_shadeS[i];
  vec3 v = y - B.xyz, off; float along = dot(v, U.xyz), wide = B.w * sqrt(1.0 + U.w * U.w) + along * U.w;
  off = v - along * U.xyz;
  how = vec3(0.0);
  if (along <= 0.0 || dot(off, off) >= wide * wide) return 1.0;
  vec3 toS = S.xyz - y; float ds = length(toS), db = length(v);
  how = vec3(asin(min(S.w / ds, 1.0)), asin(min(B.w / db, 1.0)), angleBetween(toS / ds, -v / db));
  return 1.0 - discCover(how.x, how.y, how.z);
}
// What the first n shadows (those on the world, or on its rings too) leave of the light of each of up to three stars.
vec3 keptOn(vec3 y, int n) {
  vec3 k = vec3(1.0), how;
  for (int i = 0; i < n; i++) k *= mix(vec3(1.0), vec3(shadeAt(i, y, how)), vec3(equal(ivec3(u_shadeOn[i].x), ivec3(0, 1, 2))));
  return k;
}
float of3(vec3 v, int i) { return i == 0 ? v.x : i == 1 ? v.y : v.z; }
// What they leave where this pixel's ground is (or its cloud before the sky): said by lightOf.
vec3 g_kept = vec3(1.0);
#endif
// Sunlight left at a planet-centred point x with the moon in the way (a solar eclipse).
float moonEclipse(vec3 x) {
#ifdef MOON
  if (u_solarEcl < 0.5) return 1.0;
  vec3 toS = u_sP - x, toM = u_mP - x;
  if (dot(toS, toM) <= 0.0) return 1.0;
  float ds = length(toS), dm = length(toM);
  return 1.0 - discCover(u_Rs / ds, u_Rm / dm, angleBetween(toS / ds, toM / dm));
#else
  return 1.0;
#endif
}
// (D1071) The sky's own light in the Moon's shadow, where ecl of the sunlight is left: the air there is still lit
// by light scattered in from the air outside the shadow, u_eclSky of what it scatters about by day (ECLIPSE_SKY in
// light.ts: by measure in true light, written stronger in the look, as the night's other faint lights are). So the
// sky of a total eclipse is a deep twilight blue, not black, and brighter toward the horizon, where the eye's line
// leaves the shadow.
float eclipseSky(float ecl) { return ecl + (1.0 - ecl) * u_eclSky; }
#ifdef SUNS
// (D1120) The air for one sun of several: as for a world's one star (aboveHorizon, sunMu, transmittance, multiScat,
// skyOnGround), with its own width in the sky; the tables read at their one level (in a loop the card cannot tell a level
// by itself).
// What is the same for every sun at a place is reckoned once: how far its horizon lies under the level (dip: radians) and
// how far off it is (rho: km).
${WIDE_LIGHT}
vec3 transOf(float r, float rho, float mu) {
  r = clamp(r, u_Rg, u_Rt);
  float H = u_sunDusk.w, dMin = u_Rt - r, dMax = rho + H;
  vec2 uv = vec2((toTop(r, mu) - dMin) / max(dMax - dMin, 1e-6), rho / H);
  return textureLod(u_transLUT, (uv * vec2(${TRANS_LUT_W - 1}.0, ${TRANS_LUT_H - 1}.0) + 0.5) / vec2(${TRANS_LUT_W}.0, ${TRANS_LUT_H}.0), 0.0).rgb;
}
vec3 scatOf(int i, float r, float mu) {
  vec2 uv = vec2(mu * 0.5 + 0.5, clamp((r - u_Rg) / (u_Rt - u_Rg), 0.0, 1.0));
  return textureLod(u_msMore, vec3((uv * ${MS_LUT - 1}.0 + 0.5) / vec2(${MS_LUT}.0, ${MS_LUT + 1}.0), float(i)), 0.0).rgb;
}
vec3 skyOf(int i, float mu) {
  return textureLod(u_msMore, vec3(((mu * 0.5 + 0.5) * ${MS_LUT - 1}.0 + 0.5) / ${MS_LUT}.0, ${MS_LUT}.5 / ${MS_LUT + 1}.0, float(i)), 0.0).rgb;
}
#endif
#ifdef BALLS
// (D1135) The air for a neighbour's light: as for a sun's, of its own width; the tables read at their one level (as in SUNS).
#ifndef SUNS
${WIDE_LIGHT}
vec3 scatOf(int i, float r, float mu) {
  vec2 uv = vec2(mu * 0.5 + 0.5, clamp((r - u_Rg) / (u_Rt - u_Rg), 0.0, 1.0));
  return textureLod(u_msLUT, (uv * ${MS_LUT - 1}.0 + 0.5) / vec2(${MS_LUT}.0, ${MS_LUT + 1}.0), 0.0).rgb;
}
vec3 skyOf(int i, float mu) {
  return textureLod(u_msLUT, vec2(((mu * 0.5 + 0.5) * ${MS_LUT - 1}.0 + 0.5) / ${MS_LUT}.0, ${MS_LUT}.5 / ${MS_LUT + 1}.0), 0.0).rgb;
}
#endif
vec3 lampThrough(float r, float mu) {
  r = clamp(r, u_Rg, u_Rt);
  float H = sqrt(u_Rt * u_Rt - u_Rg * u_Rg), rho = sqrt(max(0.0, r * r - u_Rg * u_Rg)), dMin = u_Rt - r, dMax = rho + H;
  vec2 uv = vec2((toTop(r, mu) - dMin) / max(dMax - dMin, 1e-6), rho / H);
  return textureLod(u_transLUT, (uv * vec2(${TRANS_LUT_W - 1}.0, ${TRANS_LUT_H - 1}.0) + 0.5) / vec2(${TRANS_LUT_W}.0, ${TRANS_LUT_H}.0), 0.0).rgb;
}
// Whether a sun is up where it stands mu high (the sine): 0 well under the horizon, 1 well over it. Where one is, the
// neighbours' light is lost in its light.
float sunUp(float mu) { return smoothstep(-0.08, 0.1, mu); }
#endif
#ifdef MOON
// Sunlight left at a moon-centred point y with the planet in the way (a lunar eclipse); red light bent through the
// planet's air reaches into the shadow.
vec3 planetEclipse(vec3 y) {
  if (u_lunarEcl < 0.5) return vec3(1.0);
  vec3 toS = u_sM - y, toE = u_pM - y;
  if (dot(toS, toE) <= 0.0) return vec3(1.0);
  float ds = length(toS), de = length(toE);
  float rs = u_Rs / ds, re = (u_Rg + 40.0 * u_atmo) / de, d = angleBetween(toS / ds, toE / de);
  float vis = 1.0 - discCover(rs, re, d);
  vec3 red = vec3(0.0);
  if (u_atmo > 0.5 && d < re + rs) {
    float depth = clamp(1.0 - d / max(re - rs, 1e-6), 0.0, 1.0);
    red = vec3(1.0, 0.32, 0.09) * 6e-4 * (0.35 + 0.65 * (1.0 - depth * depth));
  }
  // (D446) The eye adapts as the Moon falls ten thousand times dimmer in the shadow: the light it gets is shown on a
  // squeezed scale (its fourth root; its colour kept), so the shadowed Moon is seen dark red, not black.
  vec3 light = vec3(vis) + red;
  float l = max(dot(light, vec3(0.2126, 0.7152, 0.0722)), 1e-7);
  return l < 1.0 ? light * (pow(l, 0.25) / l) : light;
}
#endif

vec2 lonlatUV(vec3 b) {
  return vec2(atan(b.y, b.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(b.z, -1.0, 1.0)) / PI);
}
// A texture on a longitude/latitude grid without a seam where it wraps (Tarini's two parameterisations).
vec4 sphereTex(sampler2D t, vec2 uv) {
  vec2 uv2 = vec2(fract(uv.x + 0.5) - 0.5, uv.y);
  vec2 dx1 = dFdx(uv), dy1 = dFdy(uv), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
  bool second = abs(dx2.x) + abs(dy2.x) < abs(dx1.x) + abs(dy1.x);
  return second ? textureGrad(t, uv2, dx2, dy2) : textureGrad(t, uv, dx1, dy1);
}

#ifdef CLOUDS
// (D1080) The same of a layer of the clouds' picture.
vec4 sphereLayer(highp sampler2DArray t, vec2 uv, float layer) {
  vec2 uv2 = vec2(fract(uv.x + 0.5) - 0.5, uv.y);
  vec2 dx1 = dFdx(uv), dy1 = dFdy(uv), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
  bool second = abs(dx2.x) + abs(dy2.x) < abs(dx1.x) + abs(dy1.x);
  return second ? textureGrad(t, vec3(uv2, layer), dx2, dy2) : textureGrad(t, vec3(uv, layer), dx1, dy1);
}
#endif

// A picture of a box of longitudes and latitudes (radians: west, south, east, north; west may be below -pi), and how far
// inside it a point is (0 outside, 1 well within: its sides fade). All the way round, without a seam where it wraps.
vec4 boxTex(sampler2D t, vec3 b, vec4 box, out float inside) {
  float lon = atan(b.y, b.x), lat = asin(clamp(b.z, -1.0, 1.0));
  float w = box.z - box.x;
  float dl = lon - box.x; dl -= 2.0 * PI * floor(dl / (2.0 * PI));
  vec2 p = vec2(dl / w, (box.w - lat) / (box.w - box.y));
  float fy = (box.w < 1.5707 ? smoothstep(0.0, 0.02, p.y) : step(0.0, p.y)) * (box.y > -1.5707 ? smoothstep(1.0, 0.98, p.y) : step(p.y, 1.0));
  if (w > 6.2831) {
    inside = fy;
    return sphereTex(t, p);
  }
  inside = smoothstep(0.0, 0.02, p.x) * smoothstep(1.0, 0.98, p.x) * fy;
  return textureGrad(t, p, dFdx(p), dFdy(p));
}

vec3 saturate3(vec3 c, float s) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return max(vec3(0.0), mix(vec3(l), c, s)); }
// (D447) A colour laid over the ground's, keeping its light and shade: snow and ice, the brightest, stay white.
// (D1021) The ground's picture is NASA's Blue Marble, made to be looked at: what the ground sends back of the light
// (times 255 / 1.1, as bytes) was brightened by straight pieces, 0, 30, 60, 120, 190, 255 to 0, 110, 160, 210, 240, 255
// (the stretch of NASA's true-colour pictures; an invented planet's colours are fitted to the same picture, D447).
// Read back here to what the ground sends back; nothing more than fresh snow does.
vec3 groundOf(vec3 a) {
  vec3 s = 255.0 * mix(a * 12.92, 1.055 * pow(max(a, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a));
  vec3 r = min(s, 110.0) * (30.0 / 110.0) + clamp(s - 110.0, 0.0, 50.0) * 0.6 + clamp(s - 160.0, 0.0, 50.0) * 1.2
         + clamp(s - 210.0, 0.0, 30.0) * (70.0 / 30.0) + max(s - 240.0, 0.0) * (65.0 / 15.0);
  return min(r * (1.1 / 255.0), vec3(0.94));
}
// (D1023) A picture made to be looked at (a planet's, sRGB bytes made linear by the card): read back by the film's
// power, so that shown through the film it is itself again, lit.
vec3 shownOf(vec3 a) {
  return pow(mix(a * 12.92, 1.055 * pow(max(a, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, a)), vec3(${(1 / FILM_POWER).toFixed(5)}));
}
vec3 colourOver(vec3 c, vec4 t) {
  if (t.a <= 0.0) return c;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), lt = max(1e-4, dot(t.rgb, vec3(0.2126, 0.7152, 0.0722)));
  return mix(c, t.rgb * (l / lt), t.a * (1.0 - smoothstep(0.55, 0.8, l)));
}

#ifdef MADE_UP
// ---- the surface of a made-up world, from its own noise (stands in for the planet generator's pictures)
float worldHeight(vec3 b) {
  vec3 w = b + 0.35 * vec3(fbm(b * 1.7 + 11.0, 4), fbm(b * 1.7 + 23.0, 4), fbm(b * 1.7 + 37.0, 4));
  return fbm(w * 1.6, 8) + 0.35 * ridged(w * 3.0, 6) - 0.17;
}
void madeUpSurface(vec3 b, vec3 n, vec3 east, vec3 north, out vec3 albedo, out vec3 nrm, out float water, out vec3 emit) {
  emit = vec3(0.0);
  float lat = asin(clamp(b.z, -1.0, 1.0));
  if (u_kind == 2) {                         // a giant: bands of cloud, stretched eddies, a great storm
    float wob = fbm(vec3(b.xy * 2.5, b.z * 9.0) + 3.0, 6);
    float y = b.z * u_bands + 1.3 * wob + 0.25 * fbm(b * vec3(14.0, 14.0, 40.0), 5);
    float band = 0.5 + 0.5 * sin(y * PI);
    vec3 col = mix(u_c0, u_c1, smoothstep(0.15, 0.85, band));
    col = mix(col, u_c2, smoothstep(0.55, 0.95, fbm(vec3(b.xy * 6.0, b.z * 30.0) + 9.0, 5) + 0.5));
    vec3 spot = normalize(vec3(0.8, 0.45, -0.38));
    float s = length((b - spot) * vec3(1.0, 1.0, 1.9));
    col = mix(col, u_c3, smoothstep(0.16, 0.08, s + 0.03 * fbm(b * 30.0, 4)));
    albedo = col; nrm = n; water = 0.0; return;
  }
  float h = worldHeight(b);
  float e = 0.004;
  float hx = worldHeight(normalize(b + e * (u_pFrame * east)));
  float hy = worldHeight(normalize(b + e * (u_pFrame * north)));
  float land = h - u_sea;
  water = land < 0.0 ? 1.0 : 0.0;
  vec2 slope = vec2(hx - h, hy - h) / e * 0.6 * step(0.0, land);
  nrm = normalize(n - u_relief * 0.5 * (slope.x * east + slope.y * north));
  float moist = fbm(b * 2.2 + 41.0, 5) * 1.2 + u_moist - 0.6 * abs(lat) + 0.2;
  float temp = cos(lat) - 1.6 * max(land, 0.0);
  if (u_kind == 3) {                         // lava: dark crust, glowing cracks and lakes
    float crack = pow(1.0 - abs(gnoise(b * 18.0) + 0.5 * gnoise(b * 37.0)), 14.0);
    albedo = mix(u_c0, u_c1, smoothstep(-0.2, 0.4, fbm(b * 6.0, 5)));
    emit = u_c3 * (crack * u_glow + (land < 0.0 ? 2.5 * u_glow * smoothstep(0.0, -0.06, land) : 0.0));
    water = 0.0; return;
  }
  if (u_kind == 4) {                         // ice: white plains, brown lines across them
    float lines = pow(1.0 - abs(gnoise(b * vec3(9.0, 9.0, 4.0) + 3.0)), 22.0) + 0.6 * pow(1.0 - abs(gnoise(b * 23.0 + 9.0)), 30.0);
    albedo = mix(u_c0, u_c1, smoothstep(-0.2, 0.3, fbm(b * 5.0, 5)));
    albedo = mix(albedo, u_c2, clamp(lines, 0.0, 1.0));
    water = 0.0; return;
  }
  if (water > 0.5) {
    albedo = mix(u_c1, u_c0, smoothstep(-0.0, -0.12, land));
  } else {
    vec3 low = mix(u_c3, u_c2, smoothstep(-0.1, 0.25, moist));         // dry ground to green
    vec3 rock = mix(low, u_c4, smoothstep(0.08, 0.25, land));
    albedo = mix(rock, u_c5, smoothstep(0.0, 0.015, land) * (1.0 - smoothstep(0.0, 0.03, land)) * 0.4);
  }
  float ice = smoothstep(u_ice + 0.04, u_ice - 0.04, temp + 0.04 * gnoise(b * 20.0));
  albedo = mix(albedo, u_c6, ice);
  if (ice > 0.5) water = 0.0;
}
// ---- clouds of a made-up world: banded by latitude, swirled
float madeUpClouds(vec3 b) {
  float lat = asin(clamp(b.z, -1.0, 1.0));
  vec3 q = b + 0.25 * vec3(fbm(b * 3.0 + 5.0, 4), fbm(b * 3.0 + 15.0, 4), 0.0);
  float c = fbm(q * vec3(5.0, 5.0, 9.0), 7) + 0.25 * cos(lat * 6.0) - 0.1;
  return smoothstep(0.55 - u_cloudCover, 0.95 - u_cloudCover, c + 0.45);
}
#endif

#ifdef CLOUDS
// The clouds' picture at a place: how thick the cloud is (the look's amount in it) and of what kind (x, y). An
// invented planet's weather says both (D1060). The Earth's photograph does not say the kind: thin cloud there is
// mostly heaps, thick cloud sheets.
vec2 cloudKindAt(vec3 b) {
  if (u_hasClouds < 0.5) return vec2(0.0);
  vec4 t = sphereLayer(u_clouds, lonlatUV(b), 0.0);
  if (u_cloudMade > 0.5) return vec2(t.r * u_cloudGain, t.g);
  // (The Earth's own photograph: a sheet everywhere, so close in thick and thin in soft lumps and no more.)
  return vec2(clamp((t.r - 0.06) * 1.15, 0.0, 1.0) * u_cloudGain, 0.0);
}
#endif
float cloudAt(vec3 b) {
#ifdef CLOUDS
  if (u_kind == 0 || u_kind == 5) {
    // (D1067: or an even layer, a hot planet's deck, where there is no picture of clouds.)
    if (u_hasClouds < 0.5) return u_cloudCover * u_cloudGain;
    vec4 t = sphereLayer(u_clouds, lonlatUV(b), 0.0);
    float c = t.r;
    if (u_cloudMade > 0.5) return c * u_cloudGain;
    return clamp((c - 0.06) * 1.15, 0.0, 1.0) * u_cloudGain;
  }
#endif
#ifdef MADE_UP
  if (u_cloudCover <= 0.0) return 0.0;
  return madeUpClouds(b) * u_cloudGain;
#else
  return 0.0;
#endif
}

#ifdef CLOUDS
// ---- (D1061) Clouds close in: what is finer than their picture's dots, by lot. Three sizes of single clouds, each a
// third of the size before, each shown once its clouds are some dots wide on the screen; until then it lies as an
// even veil of the same thickness, so that from afar the picture is as it is.
// A dot of the clouds' picture on the ground (km), the largest fine clouds' cell (a little over a dot), and how far
// the fine shapes show at a place whose screen dot is foot km wide (0: not at all, the picture alone).
float cloudTexel() { return 6.2832 * u_Rg / float(textureSize(u_clouds, 0).x); }
float cloudCell() { return 1.3 * cloudTexel(); }
float cloudNear(float foot) { return min(1.0, 2.0 * u_cloudFine) * (1.0 - smoothstep(0.12, 0.3, foot / cloudCell())); }
// (D1226) Each size of lumps stands in a lattice turned a sixth of a round from the size before (about one slanting line: after six
// turns it stands as at first), and the space it stands in is bent. With all the lattices along the planet's axes the clouds stood in
// rows and columns, woven where a field was seen from far; and unbent, every lump was a ball.
const mat3 CLOUD_TURN = mat3(0.5648, 0.7792203, -0.2716922, -0.6064203, 0.6152, 0.5037691, 0.5596922, -0.1197691, 0.82);
vec3 cloudBent(vec3 q) { return q + 0.26 * sin(q.yzx * 2.3 + vec3(0.0, 2.0, 4.0)) + 0.13 * sin(q.zxy * 5.3 + vec3(1.0, 3.0, 5.0)); }
// Points strewn through the planet's body, one to a cell of a lattice, each with a lot of its own: x the least, over
// the eight cells about a place, of a point's lot plus 2.6 times its distance squared (in cells). Under a level there is
// cloud: a ball about each point, the larger the smaller its lot; how far under, how thick (a dome). y: how much more the
// second least is (0 at a cell's wall); g: where the nearest point lies from the place (in cells: toward it the least falls).
vec2 cloudCells(vec3 p, out vec3 g) {
  vec3 c = floor(p - 0.5), f = p - c;
  ivec3 c0 = ivec3(c);
  float m = 9.0, m2 = 9.0;
  vec3 g2 = vec3(0.0);
  g = vec3(0.0);
  for (int k = 0; k < 8; k++) {
    ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2), ci = c0 + o;
    uint h = hash(uint(ci.x) * 73856093u ^ uint(ci.y) * 19349663u ^ uint(ci.z) * 83492791u);
    vec3 d = vec3(o) + 0.2 + 0.6 * vec3(float(h & 255u), float((h >> 8) & 255u), float((h >> 16) & 255u)) / 255.0 - f;
    float v = float(h >> 24) / 255.0 + 2.6 * dot(d, d);
    if (v < m) { m2 = m; g2 = g; m = v; g = d; } else if (v < m2) { m2 = v; g2 = d; }
  }
  // (Where two lumps meet they run into each other in a round hollow, not in a crease: the smooth least of the two.
  // A crease shows in thick cloud as a hairline. Measured so: mean 1.138, spread 0.439.)
  float hw = max(0.0, 1.0 - (m2 - m) / 0.5);
  g = mix(g, g2, 0.5 * hw);
  return vec2(m - 0.125 * hw * hw, m2 - m);
}
// How high a size's lumps stand at a place in its bent lattice (over all of them a mean of 0 and a spread of 1).
float cloudLump(vec3 q) { vec3 g; return (1.138 - cloudCells(cloudBent(q), g).x) / 0.439; }
// The level over which a share x of the fine shapes' sum lies (the sum set to a mean of 0 and a spread of 1: nearly
// the bell curve's).
float cloudLevel(float x) { return -0.62 * log(x / (1.0 - x)); }
// The cloud at a place with its fine shapes. c: how thick its picture says (the look's amount in it); kind: 0 a
// sheet, a half heaps, 1 a deck. Three sizes of cells summed, each 2.4 times smaller than the one before (lumps with
// smaller lumps on them), each showing once it is some dots wide on the screen; the largest a little over a dot of
// the picture. A sheet is thick and thin in soft lumps; a deck a pavement of soft cells with thin dark cracks; heaps
// stand as single clouds, soft at their edges, as much of the sky as the picture says. The mean stays the picture's.
float cloudFine(vec3 b, float c, float kind, float foot) {
  float s = cloudCell(), w1 = 1.0 - smoothstep(0.12, 0.3, foot / s);
  if (w1 <= 0.0) return c;
  float wS = clamp(1.0 - 2.0 * kind, 0.0, 1.0), wD = clamp(2.0 * kind - 1.0, 0.0, 1.0), wH = 1.0 - wS - wD;
  vec3 q = CLOUD_TURN * b * (u_Rg / s);
  float l1 = 0.0, z = 0.0, n = 0.0;
  // (In a quick picture, u_cloudFine a half: the largest lumps alone. One loop whose end is told: the card's compiler writes the lumps out once.)
  for (int i = 0, sizes = u_cloudFine > 0.75 ? 3 : 1; i < sizes; i++) {
    float w = i == 0 ? 1.0 : 1.0 - smoothstep(0.12, 0.3, foot / s), much = i == 0 ? 1.0 : i == 1 ? 0.62 : 0.4;
    if (w <= 0.0) break;
    float l = cloudLump(q);
    if (i == 0) l1 = l;
    z += much * w * l; n += much * much * w * w;
    s /= 2.4; q = CLOUD_TURN * q * 2.4 + 7.31;
  }
  z /= sqrt(n);
  // (The Earth's photograph, which is a blur close in: thick cloud keeps a lumpy top without deep cracks between its
  // lumps; thin cloud breaks into single lumps with clear sky between. D1226: a lump's top nears the thickest there is and is not
  // cut off at it: the flat pieces with an edge all round looked like torn paper.)
  float thin = 1.0 - smoothstep(0.08, 0.4, c), up = c * mix(0.28, 0.9, thin) * max(z, mix(-0.5, -3.0, thin)), room = 1.05 - c;
  float fS = u_cloudMade > 0.5 ? c * (1.0 + 0.2 * z) : c + (up > 0.0 ? room * (1.0 - exp(-up / room)) : up);
  float fD = c * (1.0 + 0.12 * z) * (1.0 - 0.6 * smoothstep(0.6, 1.3, -l1));
  float top = clamp(0.4 + 0.9 * c, 0.0, 1.0), over = z - cloudLevel(clamp(c / top, 0.01, 0.97));
  float fH = top * smoothstep(-0.5, 0.5, over) * (0.85 + 0.3 * clamp(over, 0.0, 1.0));
  return clamp(mix(c, wS * fS + wH * fH + wD * fD, w1), 0.0, 1.0);
}
#ifdef SUNS
// (D1120) How much cloud one of several suns' light meets on its way down (b: where, on the planet's own axes; foot: a dot
// of the screen there, km; footV: the same laid on the ground): as one star's shadow, its picture read at a level told.
float cloudShade(vec3 b, float foot, float footV) {
  if (u_hasClouds < 0.5) return u_cloudCover * u_cloudGain;
  vec4 t = textureLod(u_clouds, vec3(lonlatUV(b), 0.0), log2(max(footV / cloudTexel(), 1.0)));
  float c = t.r, kind = t.g;
  if (u_cloudMade < 0.5) { c = clamp((t.r - 0.06) * 1.15, 0.0, 1.0); kind = 0.0; }
  c *= u_cloudGain;
#ifndef DEEP
  if (u_cloudFine > 0.75 && c > 0.0 && cloudNear(foot) > 0.0) c = cloudFine(b, c, kind, foot);
#endif
  return c;
}
#endif
#ifdef DEEP

// ---- (D1081) Clouds with height, close in. Two layers: low cloud (heaps, decks, towers) from its base up to each
// cloud's own top, and a high sheet over it. The eye's line is followed down through the low cloud's heights to the
// top it meets (so a tower stands before what lies behind it, and its top is lit where it stands); what is between a
// place and its star is asked a few steps toward the star (the cloud's shadow on the ground lies where the star puts
// it, a sheet's on the cloud under it, a tower's long over the decks at the day's edge). From afar, the picture alone.
// The heights (km over the ground), by the look's height of the clouds: the low cloud's base, the high sheet.
float cloudBaseKm() { return 0.12 * u_cloudH; }
float cloudHighKm() { return 1.4 * u_cloudH; }
// How high the low cloud's top stands (km), by what the picture says of a place: where there is any cloud, over its base
// (the picture says less where a field thins out: there its clouds were cut off along a line, their shadows left lying
// on the ground, D1086).
float cloudTopKm(vec4 said) { return said.x > 0.003 ? max(said.w * cloudHighKm(), cloudBaseKm() + 0.05 * u_cloudH) : 0.0; }
// How far the clouds have height where a dot of the drawing is foot km wide (0: not at all, as from afar). (D1087: by a dot
// of the picture shown, for the move, the rest and a still alike.)
float cloudDeepAt(float foot) { return 1.0 - smoothstep(${DEEP_ZONE[0].toFixed(2)}, ${DEEP_ZONE[1].toFixed(2)}, foot * u_cloudDots / u_cloudH); }
// A dot of their picture on the ground (km), and the level of it to read for things so many km wide.
float highTexel() { return 6.2832 * u_Rg / float(textureSize(u_cloudsHigh, 0).x); }
float cloudLod(float km) { return log2(max(km / highTexel(), 1.0)); }
// What that picture says of a place (the one place where it is read: a later step blends two moments here): x how much
// low cloud, y its form (0 heaps, 1 a deck), z how thick the high sheet, w how high the low cloud's top stands (of the
// high sheet's height).
vec4 cloudSaid(vec2 uv, float lod) {
  vec4 t = textureLod(u_cloudsHigh, vec3(uv, 0.0), lod);
  return vec4(t.r * u_cloudGain, t.g, t.b * u_cloudGain, t.a);
}
// The wind there (the picture's second layer, read dot by dot and blended here, for the share of a round is no number to
// blend across its end): x where the place lies across the wind's lines (the share of a round), y 1 (there is a wind
// picture), z the wind's speed (m/s), w how far its heaps stand in open cells.
vec4 cloudWind(vec2 uv) {
  ivec2 size = textureSize(u_cloudsHigh, 0).xy;
  vec2 p = uv * vec2(size) - 0.5, f = p - floor(p);
  ivec2 i = ivec2(floor(p)), x = ivec2((i.x % size.x + size.x) % size.x, (i.x + 1) % size.x), y = clamp(ivec2(i.y, i.y + 1), 0, size.y - 1);
  vec4 a = texelFetch(u_cloudsHigh, ivec3(x.x, y.x, 1), 0), b = texelFetch(u_cloudsHigh, ivec3(x.y, y.x, 1), 0), c = texelFetch(u_cloudsHigh, ivec3(x.x, y.y, 1), 0), d = texelFetch(u_cloudsHigh, ivec3(x.y, y.y, 1), 0);
  float pa = (a.r * 65280.0 + a.g * 255.0) / 65536.0;
  vec3 step3 = vec3(b.r, c.r, d.r) * (65280.0 / 65536.0) + vec3(b.g, c.g, d.g) * (255.0 / 65536.0) - pa;
  step3 -= floor(step3 + 0.5);
  vec2 rest = mix(mix(a.ba, b.ba, f.x), mix(c.ba, d.ba, f.x), f.y);
  return vec4(pa + mix(step3.x * f.x, mix(step3.y, step3.z, f.x), f.y), 1.0, rest.x * 51.0, rest.y);
}
// (D1088) The same for the low cloud, of a form (0 heaps, 1 a deck), drawn in dots of foot km: across the wind's lines (four
// readings) only where dots so wide can show the rows along them (ROWS_FROM of the clouds' height; the rows' own rule in
// cloudLow has none from there on); nothing at all for a closed deck, which has neither rows nor open cells.
const float ROWS_FROM = 0.155;
vec4 cloudWindFor(vec2 uv, float form, float foot) {
  if (form > 0.986) return vec4(0.0);
  if (foot < ROWS_FROM * u_cloudH) return cloudWind(uv);
  return vec4(0.0, 1.0, textureLod(u_cloudsHigh, vec3(uv, 1.0), 0.0).ba * vec2(51.0, 1.0));
}
// Soft lots (gnoise's way, as strong on the whole, by one lot a corner in place of three: half its work).
float cloudSoft(vec3 p) {
  vec3 c = floor(p), f = p - c, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec3 c0 = ivec3(c);
  float n = 0.0;
  for (int k = 0; k < 8; k++) {
    ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2), ci = c0 + o;
    uint h = hash(uint(ci.x) * 73856093u ^ uint(ci.y) * 19349663u ^ uint(ci.z) * 83492791u);
    vec3 w = mix(1.0 - u, u, vec3(o));
    n += w.x * w.y * w.z * dot(vec3(float(h & 255u), float((h >> 8) & 255u), float((h >> 16) & 255u)) / 127.5 - 1.0, f - vec3(o));
  }
  return n;
}
// Lots along a line (one at each whole number, the same again after period), smooth between: -1 to 1.
float cloudStrand(float x, float period) {
  float i = floor(x), f = x - i;
  uint a = hash(uint(mod(i, period)) + uint(period) * 7919u), b = hash(uint(mod(i + 1.0, period)) + uint(period) * 7919u);
  return mix(float(a & 65535u), float(b & 65535u), f * f * (3.0 - 2.0 * f)) / 32767.5 - 1.0;
}
// The low cloud at a place with its fine shapes: x how much of the place it hides, y how high its top stands (km),
// z how bright (how thick). b: the place; said, wind: what the picture says there; foot: a dot of the screen there
// (km); most: how many sizes of lumps (a quick picture: the three largest); slope: how its top rises (km a km, in
// the planet's own directions). Five sizes of lumps, each 2.4 times smaller than the one before. There is cloud
// where their sum stands over a level, as much of the sky as the picture says; a size too small for the screen's
// dots is not drawn but counted as chance (a field too far to tell its clouds apart is a veil as bright as its share
// of the sky, and its clouds come out of the veil one size after the other on the way in: nothing is left out and
// nothing flickers). Heaps are mostly small clouds (two km and less), and the two largest sizes gather them: where
// those stand high, many clouds and larger ones, where low, clear sea (real fields of heaps are clusters and gaps,
// not an even sprinkle); a heap's edge is thin, half seen through and grey, its middle white. A deck's lumps are
// the stronger the larger. The farther over the level, the thicker the cloud: its top higher (a
// dome), and whiter. By the weather: in a wind rows along it (cloud streets, some four km apart); in cold air over
// a warmer sea open cells (cloud on the cells' walls, clear in their middles, some 40 km across); a deck closed, a soft
// quilt: its cloud a little thinner toward its cells' walls.
const float CLOUD_HEAPS[5] = float[5](0.45, 0.8, 1.0, 0.6, 0.35), CLOUD_DECK[5] = float[5](1.0, 0.75, 0.56, 0.42, 0.32);
vec3 cloudLow(vec3 b, vec4 said, vec4 wind, float foot, int most, out vec3 slope) {
  float L = said.x, form = said.y, zb = cloudBaseKm(), top = cloudTopKm(said);
  slope = vec3(0.0);
  if (L <= 0.003) return vec3(0.0, zb, 0.0);
  // (The largest lumps: by the clouds' height, some 13 km.)
  float s0 = 1.6 * u_cloudH, s = s0;
  vec3 q0 = CLOUD_TURN * b * (u_Rg / s0), q = q0, d, G = vec3(0.0);
  float z = 0.0, n = 0.0, all = 0.0, v0 = 0.0;
  for (int k = 0; k < 5; k++) {
    // (A size comes in slowly: whole once its lumps are some eight dots of the screen wide. And none stands far
    // under its middle: the deep hollows between three lumps would show in thick cloud as dark dots.)
    float a = mix(CLOUD_HEAPS[k], CLOUD_DECK[k], form), w = k < most ? 1.0 - smoothstep(0.12, 0.5, foot / s) : 0.0;
    if (w > 0.0) {
      float v = (1.138 - cloudCells(cloudBent(q), d).x) / 0.439;
      if (v > -1.5) G += (w * a * 11.85 / s) * d;
      v = max(v, -1.5);
      if (k == 0) v0 = v;
      z += w * a * v; n += w * w * a * a;
    }
    all += a * a;
    s /= 2.4; q = CLOUD_TURN * q * 2.4 + 7.31; G = CLOUD_TURN * G;
  }
  float cover = mix(L, smoothstep(0.02, 0.45, L), form), open = smoothstep(0.1, 0.45, wind.w) * (1.0 - form), thin = 0.0;
  // (D1086: where the picture's cloud ends its fields end: walls thinner and thinner, the last clouds soft. Half of the
  // walls clouded to the last, they were cut off there along straight lines.)
  float ends = smoothstep(0.003, 0.08, L);
  // Cells some 40 km across (their walls bent, so that none is a straight line). Open cells: cloud on the walls, as
  // wide as the clear middles whatever the field's share (the walls of a thin field are broken, not thin; wider
  // here, narrower there, by the largest lumps). (The measure grows by some five for a cell's width from a wall.)
  // (D1091) A closed deck's are smaller, and have no lines drawn round them: its cloud thins from their middles to
  // their walls, unevenly, by all its lumps. (Even grey seams, as before, stood from low orbit like cracked glaze.)
  bool deck = form > 0.5;
  open *= 1.0 - smoothstep(0.35, 0.5, form);
  if (open > 0.02 || deck) {
    float cell = deck ? 2.4 : 3.2, wc = 1.0 - smoothstep(0.25, 0.5, foot / (cell * s0));
    if (wc > 0.0) {
      float u = cloudCells((q0.zxy + 0.4 * sin(q0 * 0.9 + 1.3) + 0.25 * sin(q0.yzx * 2.1 + 4.1)) / cell + 3.1, d).y;
      cover = mix(cover, min(0.9, (0.5 + 1.6 * cover) * ends * (1.0 - smoothstep(0.3, 1.3, u + 0.3 * v0))), wc * open);
      thin = wc * smoothstep(0.5, 0.75, form) * (1.0 - smoothstep(0.0, 1.4, u + 0.35 * z / sqrt(all)));
    }
  }
  // Heaps gathered, in soft groups some 25 km across: their share of the sky two to three times the picture's in a
  // group's middle, a third between groups; the picture's on the whole. (Real fields of heaps are groups and gaps.)
  float loose = 0.9 * (1.0 - form) * (1.0 - 0.5 * open) * (1.0 - smoothstep(0.12, 0.5, foot / (1.8 * s0)));
  if (loose > 0.01) cover = min(0.97, cover * exp(loose * 3.6 * cloudSoft(q0 * 0.55 + 11.3) - 0.5 * loose * loose));
  // Rows along the wind: where the place lies across the wind's lines, counted so finely that the rows are some four
  // km apart (a whole number of rows to a round, so that they break nowhere; two counts blended between); uneven
  // (every second row stronger here, weaker there) and wandering a little with the largest lumps.
  float row = 0.0, wr = 0.0;
  float rows = 0.7 * wind.y * smoothstep(1.0, 3.0, wind.z) * (1.0 - form) * (1.0 - open) * (1.0 - smoothstep(0.45, 0.85, L)) * smoothstep(-0.8, 0.6, v0);
  if (rows > 0.01 && foot < ROWS_FROM * u_cloudH) {
    float round = ${FLOW_ROUND.toFixed(1)} * highTexel() / max(wind.z, 0.5), e = clamp(log2(round / (0.5 * u_cloudH)), 0.0, 10.0), k0 = floor(e), m0 = exp2(k0);
    float phase = 6.2831853 * wind.x, mixed = smoothstep(0.3, 0.7, e - k0);
    // (Rows come in where their heaps do: whole once a row is some ten dots of the screen apart, none under four.
    // Drawn at fewer, with the small heaps along them too small to show, they stood as bare lines hung from lump to
    // lump, like scales: the Windows check's own picture, D1083.)
    wr = 1.0 - smoothstep(0.1, 0.25, foot * m0 * (1.0 + mixed) / round);
    row = mix(0.8 * cos(m0 * phase + 1.6 * v0) + 0.6 * cos(0.5 * m0 * phase + 2.3 * v0 + 2.0), 0.8 * cos(2.0 * m0 * phase + 1.6 * v0) + 0.6 * cos(m0 * phase + 2.3 * v0 + 2.0), mixed);
  }
  // (What is drawn of the sum, in its spread; and the spread of what is too small to draw.)
  float whole = sqrt(all * (1.0 + 0.5 * rows * rows));
  float zv = (z + sqrt(all) * rows * wr * row) / whole;
  float hid = sqrt(max(all - n + 0.5 * all * rows * rows * (1.0 - wr * wr), 0.0)) / whole;
  G /= whole;
  // (How sharply a cloud ends: a heap's edge a little softer than a deck's. What the lumps lose in sharpness they lose
  // in strength, so that the share stays the picture's.)
  float least = mix(0.16, 0.07, form);
  if (hid < least) { zv *= sqrt((1.0 - least * least) / max(1.0 - hid * hid, 1e-3)); hid = least; }
  float over = zv - cloudLevel(clamp(cover, 0.01, 0.985));
  float P = smoothstep(-2.0, 2.0, over / hid), seen = 1.0 - hid * hid;
  P *= mix(1.0, 0.5 + 0.5 * smoothstep(0.0, 0.6, over), seen * (1.0 - form)) * smoothstep(0.003, 0.02, L);
  // Heaps: domes, white where thick. A deck: a flat top with soft lumps, darker where thin.
  float fall = exp(-max(over, 0.0) / 0.8), lump = clamp(0.5 * zv, -1.0, 1.0);
  float hH = mix(0.6, 1.0 - fall, seen), hD = 0.82 + 0.18 * lump;
  float cH = mix(0.72, 0.3 + 0.7 * smoothstep(0.0, 1.5, over), seen), cD = (0.5 + 0.5 * L) * (1.0 + 0.12 * lump) * (1.0 - 0.3 * thin);
  slope = (top - zb) * mix(seen * step(0.0, over) * fall / 0.8, 0.09, form) * G;
  return vec3(P, zb + (top - zb) * mix(hH, hD, form), clamp(mix(cH, cD, form), 0.0, 1.0));
}
// How far along the star's direction from a point r from the planet's middle (the star mu high there) a line has
// risen dz km.
float cloudReach(float r, float mu, float dz) { float a = r * mu; return -a + sqrt(a * a + dz * (2.0 * r + dz)); }
// How much of its star's light reaches a place x (from the planet's middle; h km up) past the clouds over it: the
// high sheet where the light comes through it, and taller cloud that stands toward the star (asked a third of the
// way up to the sheet: a tower's shadow over the heaps and decks about it, the longer the lower the star). The
// farther off what throws the shadow, the softer.
float cloudLit(vec3 x, vec3 l, float h, float foot) {
  float r = length(x), mu = dot(x, l) / r, zh = cloudHighKm();
  float t = cloudReach(r, mu, zh - h);
  vec4 hi = cloudSaid(lonlatUV(u_pFrame * normalize(x + l * t)), cloudLod(max(foot, 0.25 * t)));
  float dz = 0.3 * (zh - h);
  t = cloudReach(r, mu, dz);
  vec4 lo = cloudSaid(lonlatUV(u_pFrame * normalize(x + l * t)), cloudLod(max(foot, 0.25 * t)));
  return (1.0 - 0.8 * hi.z) * (1.0 - min(1.0, 1.4 * lo.x) * smoothstep(0.0, 0.1 * zh, lo.w * zh - (h + dz)));
}
#endif
#endif

#ifdef HEAT
// (D1008) A black body's light at T kelvin, before the camera (heat.ts glowLight and glowColour: the same numbers):
// its brightness as the eye weighs it against the Sun's face, its colour a black body's in the picture's colours.
vec3 glowOf(float T) {
  if (T <= ${GLOW_FROM[0].toFixed(1)}) return vec3(0.0);
  float l = ${GLOW_TERMS.map(([k, w]) => `${(w * (Math.exp(k / SUN_TEFF) - 1)).toFixed(5)} / (exp(${k.toFixed(1)} / T) - 1.0)`).join(' + ')};
  float u = ${(1 / SUN_TEFF).toExponential(8)} - 1.0 / T;
  vec3 c = vec3(1.0, max(vec2(0.0), vec2(${(1 + GLOW_HUE[0][0]).toFixed(4)}, ${(1 + GLOW_HUE[1][0]).toFixed(4)}) * exp(vec2(${GLOW_HUE[0][1].toFixed(1)}, ${GLOW_HUE[1][1].toFixed(1)}) * u) - vec2(${GLOW_HUE[0][0].toFixed(4)}, ${GLOW_HUE[1][0].toFixed(4)})));
  float y = l * ${SUN_FACE.toFixed(2)} * smoothstep(${GLOW_FROM[0].toFixed(1)}, ${GLOW_FROM[1].toFixed(1)}, T);
  // (With everything visible, so that all that glows is seen: heat.ts glowPower.)
  if (u_heatPower < 1.0) y = pow(y, u_heatPower);
  return c * (y / dot(c, vec3(0.2126, 0.7152, 0.0722)));
}
// The ground's temperature (K) at a place (b: on the planet's own axes), now (heat.ts groundK): the part its air evens
// out (the picture's), and of its own day what its star's light makes of it (taken: the share of the star overhead
// that lights it now) with the heat it stored (by the star's hour there and its latitude).
float groundHeat(vec3 b, vec3 l, float evened, float taken) {
  float stored = 0.0;
  if (u_heatK.w > 0.5) {
    vec3 lb = u_pFrame * l;
    float hour = atan(b.y * lb.x - b.x * lb.y, b.x * lb.x + b.y * lb.y + 1e-9);
    float v = (0.5 - asin(clamp(b.z, -1.0, 1.0)) / PI) * ${((DAY_ROWS - 1) / DAY_ROWS).toFixed(6)} + ${(0.5 / DAY_ROWS).toFixed(6)};
    stored = textureLod(u_heatDay, vec2(hour / (2.0 * PI) + 0.5, v), 0.0).r;
  }
  float n2 = u_heatK.x * u_heatK.x, s2 = stored * stored;
  return min(evened + u_heatK.y * sqrt(sqrt(n2 * n2 * max(taken, 0.0) + s2 * s2)), u_heatK.z);
}
// The ground's glow, as the camera takes it, straight under a point x (from the planet's middle): what lights the air
// above hot ground from below, and (step 3) the clouds over it.
vec3 glowUnder(vec3 x, vec3 l) {
  vec3 n = normalize(x), b = u_pFrame * n;
#ifdef SUNS
  float taken = 0.0, dip = dipOf(u_Rg + 0.01);
  for (int i = 0; i < u_sunN; i++) {
    float m = dot(n, u_sunP[i].xyz), ang = u_sunP[i].w;
    taken += u_sunEs[i].w * aboveOf(dip, m, ang) * max(muOf(dip, m, ang), 0.0);
  }
#else
  float muS = dot(n, l);
  float taken = aboveHorizon(u_Rg + 0.01, muS) * max(sunMu(u_Rg + 0.01, muS), 0.0);
#endif
  return glowOf(groundHeat(b, l, textureLod(u_heat, lonlatUV(b), 0.0).r, taken)) * u_heatGain;
}
#endif
float ggx(float NdotH, float a) { float a2 = a * a; float d = NdotH * NdotH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
#ifdef RELIEF
// (D1221) How a ground throws a star's light straight on, each kind in its own way. x: the share it throws where the light falls square on
// it, y: how rough it is, z: how much of the ground does it. Water: as rough as a sea under a fresh breeze (Cox and Munk 1954) close by, and from
// afar, where many winds are seen at once, as it was. Snow and ice, told by their colour: only toward a low star, as measured over
// Antarctica (Hudson and others 2006: two to four times as bright that way).
vec3 shineOf(float water, vec3 ground, float near) {
  if (water > 0.5) return vec3(0.02, mix(u_glintRough, ${SEA_NEAR.toFixed(3)}, near), 1.0);
  float low = min(min(ground.r, ground.g), ground.b), high = max(max(ground.r, ground.g), ground.b);
  float white = smoothstep(0.35, 0.6, low) * smoothstep(0.72, 0.86, low / max(high, 1e-3));
  return vec3(0.018, 0.5, white);
}
// ...how much of it shows at a height of the star (its sine): water's always, snow's only at a low star.
float shineAt(vec3 shine, float up) { return shine.y < 0.45 ? shine.z : shine.z * (1.0 - smoothstep(0.2, 0.45, up)); }
// ...and a star's width in the sky with it: its picture in the waves is as much wider (the Sun's is no wider for it).
float roughFor(float a, float ang) { return ang > 0.02 ? sqrt(a * a + 0.125 * ang * ang) : a; }
#endif
#ifdef RINGS
float ringShade(vec3 up, float r0, float r1, float dense, float R, vec3 x, vec3 l, float ang, float foot);
#endif

#ifdef BALLS
// (D1135) Kept of what is seen in this pixel for its neighbours' light (nightLight): the ground's colour and whether it is
// water, the way its slope faces; how much the clouds hide of it, and how thick they are.
vec4 g_skin = vec4(0.0); vec3 g_slope = vec3(0.0); vec2 g_veil = vec2(0.0);
#endif
#ifdef SHADES
// (D1220) What the land leaves of each sun's light in this dot (SHADES_FS), and how high the ground stands there, as far as
// that counts (km: at a low star, close enough): its last light comes past the planet's edge, higher up than the sea's.
vec3 g_shade = vec3(1.0); float g_high = 0.0;
#endif
#ifdef TOWNS
// (Map Studio, D4033) The lights of towns and roads in this dot: on the land (how much, how much of it white), over water too (the same).
vec4 g_towns = vec4(0.0);
uniform vec3 u_lightHeart;   // the colour of their bright middles (u_lightTint: of all round them)
uniform float u_landSeen;    // how far the land is seen by night, as by a full moon (0: not; while its lights are being set)
#endif
// The ground (or a giant's cloud tops) at planet-centred point x; also returns the cloud cover over it.
vec3 shadeGround(vec3 x, vec3 rd, vec3 l, out float cloudOver) {
  vec3 n = normalize(x);
  vec3 b = u_pFrame * n;
  vec3 east = normalize(cross(u_pole, n) + 1e-6);
  vec3 north = cross(n, east);
  vec2 uv = lonlatUV(b);
#ifdef DETAIL
  vec2 duv = vec2((atan(b.y, b.x) - u_detBox.x) / (u_detBox.z - u_detBox.x), (u_detBox.w - asin(clamp(b.z, -1.0, 1.0))) / (u_detBox.w - u_detBox.y));
  vec2 ddx = dFdx(duv), ddy = dFdy(duv);
  float inDet = u_hasDetail > 0.5 ? smoothstep(0.0, 0.04, duv.x) * smoothstep(1.0, 0.96, duv.x) * smoothstep(0.0, 0.04, duv.y) * smoothstep(1.0, 0.96, duv.y) : 0.0;
#endif
  vec3 albedo, nrm = n, emit = vec3(0.0);
  float water = 0.0, hNorm = 0.5, wRaw = 0.0;
  if (u_kind == 0 || u_kind == 5) {
    albedo = u_hasDay > 0.5 ? sphereTex(u_day, uv).rgb : vec3(0.3);
#ifdef DETAIL
    if (inDet > 0.0 && u_detNight < 0.5) albedo = mix(albedo, textureGrad(u_detail, duv, ddx, ddy).rgb, inDet);
#endif
#ifdef RELIEF
    if (u_hasNrm > 0.5) {
      vec4 nt = sphereTex(u_nrm, uv);
      vec2 slope = (nt.rg * 2.0 - 1.0) / 4.0;
      nrm = normalize(n - u_relief * (slope.x * east + slope.y * north));
      water = u_kind == 0 ? nt.b : 0.0;
      hNorm = nt.a;
    }
#endif
    wRaw = water;
    // (D1026: under the lamp, u_fill, the Earth's picture too is a picture to be looked at, shown as it is.)
    if (u_kind == 0 && u_fill <= 0.0) albedo = groundOf(albedo); else albedo = shownOf(albedo);
    albedo = saturate3(albedo * u_albedoGain, u_saturation);
    albedo = colourOver(albedo, water > 0.5 ? u_oceanTint : u_landTint);
  } else {
#ifdef MADE_UP
    madeUpSurface(b, n, east, north, albedo, nrm, water, emit);
#else
    albedo = vec3(0.3);
#endif
  }
#ifdef HEAT
  // (D1008) Ground whose picture is painted with its glow (the Planet Studio's colours for hot and molten rock)
  // reflects as the dark rock it is: its light is its own, added below. And the more of it is melt (the picture's
  // paint: from some 700 degrees, all of it at 1,100, the Studio's mark for molten rock), the less it has of rough
  // rock's matt reflection: a liquid, and its fresh glassy crust, takes in the light that falls on it. (Its mirror
  // glint of its star, some twentieth of the light in one bright patch, is not drawn.) Before the map is laid over
  // it: a map drawn on the globe stays lit.
  // (Without air all of its ground is bare grey rock. The globe's land colours are fitted to the Earth's soils and
  // painted it olive: it takes that rock's own hue here, as bright as it was.)
  vec4 heat = textureLod(u_heat, uv, 0.0);
  const vec3 heatLum = vec3(0.2126, 0.7152, 0.0722);
  albedo = mix(albedo, u_heatRock.rgb * (dot(albedo, heatLum) / max(dot(u_heatRock.rgb, heatLum), 1e-6)), u_heatRock.a);
  albedo = mix(albedo, u_heatRock.rgb * heat.b, smoothstep(0.0, 0.1, heat.g)) * (1.0 - smoothstep(0.1, 1.0, heat.g));
#endif
#ifdef RELIEF
  vec3 bareGround = albedo;
#endif
#ifdef OVERLAY
  vec2 wGrad = vec2(dFdx(wRaw), dFdy(wRaw));
  // The map laid over the ground (D445): its picture as drawn (sRGB bytes, their colours multiplied by how opaque
  // they are), made linear here. The coasts are drawn from where the water is, a pixel or so wide at any distance.
  if ((u_hasOverlay > 0.5 || u_hasOvDet > 0.5) && u_ovMode > 0) {
    vec4 ovS = u_hasOverlay > 0.5 ? sphereTex(u_overlay, uv) : vec4(0.0);
    if (u_hasOvDet > 0.5) {
      float inside;
      vec4 det = boxTex(u_ovDetail, b, u_ovBox, inside);
      ovS = mix(ovS, det, inside);
    }
    float ovA = ovS.a;
    // (D1023: read back by the film's power: the map's own colours come out of the film again.)
    vec3 ovC = pow(ovS.rgb / max(ovA, 1e-4), vec3(${(1 / FILM_POWER).toFixed(5)}));
    float coast = 1.0 - smoothstep(0.6, 1.6, abs(wRaw - 0.5) / max(length(wGrad), 1e-4));
    if (u_ovMode == 1) {                    // atlas: the map's colours on the land, the sea by its depth
      // (Its fills are drawn see-through over the land on the map: here they stand alone, so made solid. The colours
      // are albedos lit by the lamp: a deep sea as dark as the map's own.)
      float depth = clamp((0.55 - hNorm) / 0.25, 0.0, 1.0);
      // (D1026: the colours they had in the picture before, read back as the map's are, so that the lamp's film shows
      // them again: the curve before lifted dark colours, this one does not.)
      vec3 sea = pow(mix(vec3(0.48, 0.63, 0.80), vec3(0.21, 0.34, 0.50), pow(depth, 0.55)), vec3(${(1 / FILM_POWER).toFixed(5)}));
      vec3 bare = pow(vec3(0.74, 0.70, 0.62), vec3(${(1 / FILM_POWER).toFixed(5)}));
      albedo = mix(water > 0.5 ? sea : bare, ovC, min(ovA * 2.5, 1.0) * min(u_ovOpacity, 1.0));
      water = 0.0;
    } else if (u_ovMode == 2) {             // the photograph washed with the map's colours
      float lum = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
      albedo = mix(albedo, ovC * (0.35 + 1.6 * lum), ovA * u_ovOpacity);
    } else if (u_ovMode == 3) {             // night: the map's borders glowing on the dark side, the coasts faintly
      emit += (vec3(1.0, 0.62, 0.3) * ovA + vec3(0.45, 0.75, 1.0) * coast * 0.25) * u_ovOpacity * 0.01;
    } else if (u_ovMode == 4) {             // a glass globe: dark, the borders, the coasts and a grid glowing, its rim lit
      vec2 ll = vec2(atan(b.y, b.x), asin(clamp(b.z, -1.0, 1.0))) / (PI / 12.0);
      vec2 dl = abs(fract(ll + 0.5) - 0.5) / max(fwidth(ll), vec2(1e-5));
      float grid = max((1.0 - smoothstep(0.5, 1.5, dl.x)) * smoothstep(0.985, 0.95, abs(b.z)), (1.0 - smoothstep(0.5, 1.5, dl.y)) * step(abs(ll.y), 5.5));
      float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
      albedo = vec3(0.004, 0.012, 0.02);
      emit += (vec3(1.0, 0.72, 0.42) * ovA + vec3(0.55, 0.9, 1.0) * coast * 0.8 + vec3(0.3, 0.7, 1.0) * grid * 0.3) * u_ovOpacity * 0.03
            + vec3(0.1, 0.55, 0.8) * rim * 0.012;
      water = 0.0;
    } else if (u_ovMode == 5) {             // the map as drawn, over the photograph as much as it is opaque
      albedo = mix(albedo, ovC, ovA * min(u_ovOpacity, 1.0));
      water = 0.0;
    }
  }
#endif
  // (D1221) What of it shines, and how it lies: water level, snow by its slopes.
#ifdef RELIEF
  float near = 1.0 - smoothstep(0.3, 1.2, length(u_pC + x) / u_Rg);
  vec3 shine = shineOf(water, bareGround, near);
  vec3 level = shine.y < 0.45 ? n : nrm;
#else
  vec3 level = n;
#endif
#ifdef SUNS
  // (D1120, D1122) Several suns, each by the same lines, the first among them: from its own side, through the air in its own
  // colour, with its own shadows (the relief's, the clouds', the rings'), its own sky and its own mirror in the sea; all by
  // the rules one star has below. (With the first by one star's lines and the others by these, Direct3D took more than
  // three times as long to prepare the program as one star's.)
  float r = length(x), foot = length(u_pC + x) * 2.0 * u_tanHalf / u_res.y, footV = foot / sqrt(max(abs(dot(rd, n)), 0.05));
#ifdef SHADES
  r += g_high;
#endif
  float day = 0.0, taken = 0.0, NdotV = max(dot(level, -rd), 1e-3), dip = dipOf(r + 0.01), rho = rhoOf(r);
  vec3 straight = vec3(0.0), skyE = vec3(0.0), mirror = vec3(0.0);
#ifdef NIGHTS
  float dark = 1.0;
#endif
#ifdef DEEP
  // (Clouds with height, D1081, close in: the first sun's shadow as one star's; the others' by the picture, as from afar.)
  float deep = (u_kind == 0 || u_kind == 5) && u_hasClouds > 0.5 ? cloudDeepAt(foot) : 0.0, under = 1.0;
  cloudOver = deep < 1.0 ? cloudAt(b) : -1.0;
  if (deep > 0.0 && u_cloudFine > 0.75 && u_cloudShadow > 0.0 && dot(n, l) > -0.2) {
    vec3 x1 = x + l * cloudReach(r, dot(n, l), 0.2 * u_cloudH), n1 = normalize(x1), sl;
    vec2 uv1 = lonlatUV(u_pFrame * n1);
    vec4 said1 = cloudSaid(uv1, cloudLod(foot));
    float lit = (1.0 - cloudLow(u_pFrame * n1, said1, cloudWindFor(uv1, said1.y, footV), footV, 5, sl).x) * cloudLit(x, l, 0.0, footV);
    under = 1.0 - min(1.0, 1.7 * u_cloudShadow) * (1.0 - lit);
  } else deep = 0.0;
#else
  cloudOver = cloudAt(b);
#endif
  for (int i = 0; i < u_sunN; i++) {
    vec3 lm = u_sunP[i].xyz, Em = u_sunEs[i].rgb;
    float ang = u_sunP[i].w, m = dot(n, lm), mN = dot(nrm, lm);
    if (m < u_sunDusk[i]) continue;
#ifdef HEAT
    mN = mix(mN, m, smoothstep(0.9, 1.0, heat.g));
#endif
    float mT = muOf(dip, m, ang), vm = aboveOf(dip, m, ang), through = 1.0;
#ifdef BALLS
    float left = of3(g_kept, i);
    vm *= left;
#endif
#ifdef RINGS
    if (u_ring.w > 0.5) vm *= ringShade(u_pole, u_ring.x, u_ring.y, u_ring.z, u_Rg, x, lm, ang, foot);
#endif
    if (u_cloudShadow > 0.0 && m > -0.2) through = 1.0 - u_cloudShadow * cloudShade(u_pFrame * normalize(x + lm * (u_cloudH / max(m, 0.08))), foot, footV);
#ifdef DEEP
    if (i == 0) through = mix(through, under, deep);
#endif
#ifdef SHADES
    through *= i == 0 ? g_shade.x : i == 1 ? g_shade.y : g_shade.z;
#endif
    float squarely = max(mN + (mT - m), 0.0);
    vec3 Eg = Em * (u_atmo > 0.5 ? transOf(r, rho, mT) : vec3(1.0)) * (vm * through);
    straight += Eg * squarely;
#ifdef BALLS
    if (u_atmo > 0.5) skyE += Em * skyOf(i, m) * eclipseSky(left);
#else
    if (u_atmo > 0.5) skyE += Em * skyOf(i, m);
#endif
#ifdef RELIEF
    if (shine.z > 0.0) {
      vec3 h = normalize(lm - rd);
      float NdotL = max(dot(level, lm), 0.0), F = shine.x + (1.0 - shine.x) * pow(max(1.0 - max(dot(-rd, h), 0.0), 0.0), 5.0), a = roughFor(shine.y, ang), k = a * 0.5;
      float G = NdotL / (NdotL * (1.0 - k) + k) * NdotV / (NdotV * (1.0 - k) + k);
      mirror += Eg * (F * ggx(max(dot(level, h), 0.0), a) * G / (4.0 * NdotV) * shineAt(shine, m));
    }
#endif
    taken += u_sunEs[i].w * vm * squarely;
    day = max(day, smoothstep(-0.25, 0.35, m));
#ifdef NIGHTS
    // (D1187) The cities' lights are out where one of the suns is up; one that lights hardly more than a full moon leaves them on.
    dark *= 1.0 - smoothstep(-0.12, 0.03, m) * min(1.0, 200.0 * dot(Em, vec3(0.2126, 0.7152, 0.0722)) / max(dot(u_sunE, vec3(0.2126, 0.7152, 0.0722)), 1e-9));
#endif
  }
  vec3 col = albedo / PI * (straight + skyE + u_sunE * u_fill * (0.35 + 0.65 * max(dot(nrm, -rd), 0.0)));
#ifdef RELIEF
  col += u_glint * mirror;
  if (water > 0.5) g_sky += near * u_glint * mirror;
  if (water > 0.5) col += (0.02 + 0.98 * pow(max(1.0 - NdotV, 0.0), 5.0)) * 2.0 / PI * skyE;
#endif
#else
  float muS = dot(n, l), muN = dot(nrm, l);
#ifdef HEAT
  // (D1008) Molten ground is level: a sea of rock takes its star's light, and glows, without the land's slopes.
  muN = mix(muN, muS, smoothstep(0.9, 1.0, heat.g));
#endif
  float r = length(x);
#ifdef SHADES
  r += g_high;
#endif
  // (D1001) A star large in the sky lights from the part of it that is up (the Sun: muT is muS, as before).
  float muT = sunMu(r + 0.01, muS);
  vec3 sunT = u_atmo > 0.5 ? transmittance(r, muT) : vec3(1.0);
#ifdef BALLS
  float ecl = g_kept.x;
#else
  float ecl = moonEclipse(x);
#endif
  float vis = aboveHorizon(r + 0.01, muS) * ecl;
#ifdef RINGS
  // Ring shadow on the planet.
  if (u_ring.w > 0.5) vis *= ringShade(u_pole, u_ring.x, u_ring.y, u_ring.z, u_Rg, x, l, u_sunAng, length(u_pC + x) * 2.0 * u_tanHalf / u_res.y);
#endif
  // Cloud cover over this point, and its shadow (the cloud the sunlight passes through on its way down).
  float shadow = 1.0;
#ifdef CLOUDS
  float foot = length(u_pC + x) * 2.0 * u_tanHalf / u_res.y;
#ifdef DEEP
  // (D1082) Where the clouds have their height whole (close in), the clouds as from afar are not read: neither the
  // cover over the point (the night's lights ask for it themselves: under 0 here means not read) nor their shadow.
  float deep = (u_kind == 0 || u_kind == 5) && u_hasClouds > 0.5 ? cloudDeepAt(foot) : 0.0;
  cloudOver = deep < 1.0 ? cloudAt(b) : -1.0;
#else
  cloudOver = cloudAt(b);
#endif
  if (u_cloudShadow > 0.0 && muS > -0.2) {
    vec3 xs = x + l * (u_cloudH / max(muS, 0.08));
    vec3 bs = u_pFrame * normalize(xs);
#ifdef DEEP
    // (On the move the shadow is the picture's own everywhere, as from afar.)
    bool onMove = u_cloudFine < 0.75;
    if (deep < 1.0 || onMove) {
#endif
    float cs = cloudAt(bs);
#ifndef DEEP
    // (D1061) Close in, the shadows of the clouds as they are drawn there. (The picture is read outside the
    // branch and the fine shapes, which read no picture, inside it: so the card keeps it a branch, and a place seen
    // from afar pays nothing for them.)
    bool fine = (u_kind == 0 || u_kind == 5) && u_hasClouds > 0.5 && u_cloudFine > 0.75 && cloudNear(foot) > 0.0;
    vec2 ck = vec2(0.0);
    if (fine) ck = cloudKindAt(bs);
    if (fine && ck.x > 0.0) cs = cloudFine(bs, ck.x, ck.y, foot);
#endif
    shadow = 1.0 - u_cloudShadow * cs;
#ifdef DEEP
    }
    // (D1081) Close in, with height: the low cloud's shadow where the star puts it (asked a little over its base,
    // with its fine shapes), the high sheet's and a tower's from farther toward the star.
    if (deep > 0.0 && !onMove) {
      float footV = foot / sqrt(max(abs(dot(rd, n)), 0.05));
      vec3 x1 = x + l * cloudReach(r, muS, 0.2 * u_cloudH), n1 = normalize(x1), sl;
      vec2 uv1 = lonlatUV(u_pFrame * n1);
      vec4 said1 = cloudSaid(uv1, cloudLod(foot));
      float lit = (1.0 - cloudLow(u_pFrame * n1, said1, cloudWindFor(uv1, said1.y, footV), footV, 5, sl).x) * cloudLit(x, l, 0.0, footV);
      shadow = mix(shadow, 1.0 - min(1.0, 1.7 * u_cloudShadow) * (1.0 - lit), deep);
    }
#endif
  }
#else
  cloudOver = cloudAt(b);
#endif
#ifdef SHADES
  shadow *= g_shade.x;
#endif
  vec3 E = u_sunE * sunT * vis * shadow;
  vec3 diffuse = albedo / PI * E * max(muN + (muT - muS), 0.0);
  // The sky's light on the ground, and a fill for stylised looks. (D1020: the sky's alone. The table of the light
  // scattered many times, read at the ground, holds the ground's own light too, and the ground lit itself with it:
  // some 18 times too strongly in red, 4 in blue.)
  float day = smoothstep(-0.25, 0.35, muS);
  vec3 skyE = u_atmo > 0.5 ? skyOnGround(muS) * eclipseSky(ecl) : vec3(0.0);
  vec3 sky = albedo / PI * u_sunE * skyE;
  vec3 fill = albedo / PI * u_sunE * u_fill * (0.35 + 0.65 * max(dot(nrm, -rd), 0.0));
  vec3 col = diffuse + sky + fill;
#ifdef RELIEF
  // Water (the relief's picture says where it is), and what else shines (D1221): Fresnel and the star's glint.
  if (shine.z > 0.0) {
    vec3 v = -rd, h = normalize(l + v);
    float NdotL = max(dot(level, l), 0.0), NdotV = max(dot(level, v), 1e-3), NdotH = max(dot(level, h), 0.0), VdotH = max(dot(v, h), 0.0);
    float F = shine.x + (1.0 - shine.x) * pow(max(1.0 - VdotH, 0.0), 5.0);
    float a = roughFor(shine.y, u_sunAng);
    float k = a * 0.5, G = NdotL / (NdotL * (1.0 - k) + k) * NdotV / (NdotV * (1.0 - k) + k);
    vec3 mirror = u_glint * u_sunE * sunT * vis * shadow * F * ggx(NdotH, a) * G / (4.0 * NdotV) * shineAt(shine, muS);
    col += mirror;
    if (water > 0.5) g_sky += near * mirror;
    // (The sky mirrored in the water: its own light, as bright as it is at that height of the star.)
    if (water > 0.5) col += (0.02 + 0.98 * pow(max(1.0 - NdotV, 0.0), 5.0)) * 2.0 / PI * skyE * u_sunE;
  }
#endif
#endif
#ifdef BALLS
  g_skin = vec4(albedo, water); g_slope = nrm;
#endif
#ifdef LIGHTS
  // Lights on the night side.
#ifdef SUNS
  float night = dark;
#else
  float night = smoothstep(0.03, -0.12, muS);
#endif
  if (u_hasNight > 0.5 && u_lights > 0.0 && u_kind == 0 && night > 0.0) {
    // (One channel, its bytes sRGB-encoded as photographed: made linear here. The picture's moonlit land is left out.)
    vec3 lights = vec3(pow(sphereTex(u_night, uv).r, 2.2));
#ifdef DETAIL
    if (inDet > 0.0 && u_detNight > 0.5) lights = mix(lights, textureGrad(u_detail, duv, ddx, ddy).rgb, inDet);
#endif
    // (The picture's land and ice by moonlight stand up to about 43 of 255, a linear 0.021: taken away, and what
    // stands above kept whole, so that the small towns between the cities stay.)
    float city = max(lights.r - 0.022, 0.0) * smoothstep(0.022, 0.042, lights.r);
#ifdef DEEP
    if (cloudOver < 0.0) cloudOver = cloudAt(b);
#endif
    col += city * u_lightTint * u_lights * night * (1.0 - 0.7 * cloudOver);
  }
#endif
#ifdef TOWNS
  // (Map Studio, D4033) The lights of a planet of the user's own, on its night side: drawn before the scene, town by town
  // (towns.ts), and cut off here where the water begins; the glow over a great city, and lights set on the water, are not.
  if (g_towns.r + g_towns.b + u_landSeen > 0.0) {
#ifdef SUNS
    float night = dark;
#else
    float night = smoothstep(0.03, -0.12, muS);
#endif
    // (As blue as such pictures are shown; the sea darker still, so that the coasts are plain.)
    col += u_landSeen * night * (dot(albedo, vec3(0.3, 0.6, 0.1)) + 0.05) * (1.0 - 0.8 * water) * vec3(0.32, 0.52, 1.0);
    float land = 1.0 - smoothstep(0.35, 0.65, water), on = g_towns.r * land + g_towns.b;
#ifdef DEEP
    if (cloudOver < 0.0) cloudOver = cloudAt(b);
#endif
    if (on > 0.0) col += on * mix(u_lightTint, u_lightHeart, clamp((g_towns.g * land + g_towns.a) / on, 0.0, 1.0)) * u_lights * night * (1.0 - 0.7 * cloudOver);
  }
#endif
  col += emit * mix(1.0, 0.15, day);
#ifdef HEAT
  // (D1008) Its own light by its temperature: in balance with the light that falls on it here and now (as drawn: a
  // large star's half-light, a ring's shadow, and by its slope: ground that faces its star takes in more and is
  // hotter), with what its air evens out and what it stored by day.
#ifdef SUNS
  g_glow = glowOf(groundHeat(b, l, heat.r, taken)) * u_heatGain;
#else
  g_glow = glowOf(groundHeat(b, l, heat.r, vis * max(muN + (muT - muS), 0.0))) * u_heatGain;
#endif
  // (D1023) Faint glow, as the night's faint lights: written stronger by what the film's dark end takes (a hundredth
  // of white ground's light and less; none of it from a fifth on), so that dull red ground shows as it did.
  float glowL = dot(g_glow, vec3(0.2126, 0.7152, 0.0722));
  if (glowL > 0.0) g_glow *= pow(${NIGHT_SHOWN.toFixed(3)}, 1.0 - smoothstep(-5.8, -2.8, log(glowL)));
  col += g_glow;
#endif
  return col;
}

#ifdef RINGS
// (D1200) Rings from r0 to r1 of a world's radii: their colour, and how much they hide, r of them out, over a width of w there (a dot of the
// picture): soft at both edges however narrow they look, their bands no finer than the dots. One rule from afar and near, for every world's
// (D1225: Saturn's own among them; a colour under 0: their picture's own).
vec4 ringsOver(float r0, float r1, float dense, vec3 colour, float r, float w) {
  float a = max(r - 0.5 * w, r0), b = min(r + 0.5 * w, r1), light = 1.0;
  if (b <= a) return vec4(0.0);
  float t = (0.5 * (a + b) - r0) / (r1 - r0);
  if (u_hasRingTex > 0.5) {
    vec4 c = textureLod(u_ringTex, vec2(t, 0.5), log2(max((b - a) * float(textureSize(u_ringTex, 0).x) / (r1 - r0), 1.0)));
    if (colour.r < 0.0) colour = c.rgb; else light = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)) / 0.124;
    dense *= c.a;
  } else dense *= 0.55 * smoothstep(0.0, 0.04, t) * smoothstep(1.0, 0.93, t) * (1.0 - 0.9 * smoothstep(0.62, 0.635, t) * smoothstep(0.69, 0.675, t));
  return vec4(colour * light, clamp(dense, 0.0, 1.0) * min((b - a) / w, 1.0));
}
// (D1200) What the rings (from r0 to r1 of a world's radii, R, their axis up) leave of the light of a star, ang wide toward l, at x on its
// ground (km from its middle), over dots foot km wide: soft by the star's width and the dot's, so their shadow is a faint line, not a
// row of dots, while the star is in their plane.
float ringShade(vec3 up, float r0, float r1, float dense, float R, vec3 x, vec3 l, float ang, float foot) {
  float high = dot(l, up), on = -dot(x, up) / (abs(high) > 1e-6 ? high : 1e-6);
  return on > 0.0 ? 1.0 - ringsOver(r0, r1, dense, vec3(1.0), length(x + l * on) / R, max(foot, 2.0 * ang * on) / max(abs(high), 1e-4) / R).a : 1.0;
}
#endif

#ifdef BALLS
// (D1135) The rings' light where the way up is n (the first star along l): read between the table's rows (their heights:
// bodies-frame.ts rowHeight) and hours.
vec3 ringGlow(vec3 n, vec3 l) {
  float zr = dot(n, u_pole), k = pow(clamp((abs(zr) - 0.004) / 0.996, 0.0, 1.0), 0.625) * 7.0;
  vec3 fl = l - dot(l, u_pole) * u_pole, fn = n - zr * u_pole;
  float hr = acos(clamp(dot(fl, fn) / max(length(fl) * length(fn), 1e-6), -1.0, 1.0)) / PI * 8.0;
  int k0 = min(int(k), 6), h0 = min(int(hr), 7);
  float fk = k - float(k0), fh = hr - float(h0);
  int j0 = zr < 0.0 ? 7 - k0 : 8 + k0, j1 = zr < 0.0 ? 6 - k0 : 9 + k0;
  vec3 e0 = mix(u_ringLit[j0 * 9 + h0].rgb, u_ringLit[j0 * 9 + h0 + 1].rgb, fh), e1 = mix(u_ringLit[j1 * 9 + h0].rgb, u_ringLit[j1 * 9 + h0 + 1].rgb, fh);
  return u_ringCol * mix(e0, e1, fk);
}
// The light its neighbours (a moon, the planet it goes round) and its rings give the world's night, once for all that is
// seen here: the ground and the sea where no cloud hides them, and the cloud. n: the way up. Each neighbour as a sun is
// taken: through the air, by the slope, with its light in the sky and its mirror in the sea; none of it where a sun is up.
vec3 nightLight(vec3 n, vec3 rd) {
  float bare = 1.0 - g_veil.x, cloud = g_veil.x * 0.9 * (0.66 + 0.34 * g_veil.y), r = u_Rg, dip = dipOf(r + 0.01), dark = 1.0, NdotV = max(dot(n, -rd), 1e-3);
  vec3 l = normalize(u_sP), matt = bare * g_skin.rgb + vec3(cloud), sum = u_bodyM.z > 0 ? matt * ringGlow(n, l) : vec3(0.0);
#ifdef SUNS
  for (int i = 0; i < u_sunN; i++) dark *= 1.0 - sunUp(dot(n, u_sunP[i].xyz)) * smoothstep(0.0, 0.2, of3(g_kept, i)) * min(1.0, 30.0 * u_sunEs[i].w);
#else
  dark = 1.0 - sunUp(dot(n, l)) * smoothstep(0.0, 0.2, g_kept.x);
#endif
  if (dark > 0.0) for (int i = 0; i < u_bodyM.x; i++) {
    vec3 lm = u_lampTo[i].xyz, E = u_lampE[i].rgb * dark;
    float ang = u_lampTo[i].w, m = dot(n, lm);
    if (m < -0.32 - ang) continue;
    float mT = muOf(dip, m, ang);
    vec3 through = (u_atmo > 0.5 ? lampThrough(r, mT) : vec3(1.0)) * aboveOf(dip, m, ang), sky = u_atmo > 0.5 ? skyOf(0, m) : vec3(0.0);
    sum += E * (through * (bare * g_skin.rgb * max(dot(g_slope, lm) + (mT - m), 0.0) + vec3(cloud * clamp((m + 0.12) / 1.12, 0.0, 1.0))) + sky * matt);
#ifdef RELIEF
    if (g_skin.w > 0.5) {
      vec3 h = normalize(lm - rd);
      float NdotL = max(m, 0.0), F = 0.02 + 0.98 * pow(1.0 - clamp(dot(-rd, h), 0.0, 1.0), 5.0), a = sqrt(u_glintRough * u_glintRough + ang * ang), k = a * 0.5;
      float G = NdotL / (NdotL * (1.0 - k) + k) * NdotV / (NdotV * (1.0 - k) + k);
      sum += bare * E * (u_glint * PI * through * (F * ggx(max(dot(n, h), 0.0), a) * G / (4.0 * NdotV)) + (0.02 + 0.98 * pow(1.0 - min(NdotV, 1.0), 5.0)) * 2.0 * sky);
    }
#endif
  }
  return sum / PI;
}
#endif

#ifdef CLOUDS
// (tilt: how much more, or less, the cloud's own surface there faces the star than the ground under it does: its
// lit and its shaded side, D1061; 0 where it lies flat.)
// (D1081) high 1: xc is the cloud's own top, at its true height: nothing is lifted or leant by rule (D1072's stand-in
// for height is for the picture from afar alone); lit: how much of its star's light reaches it past other cloud.
#ifdef DEEP
// (D1086) But at a low star (all of it under 5 degrees, none from 14.5, as D1072's rule) clouds with height lean too: their
// lumps are drawn as slopes on a level cloud, none before another, so the sides they show the eye are D1072's (side: how
// much more, or less, those face the star). And light wanders in a cloud, comes round a lump and through what is thin: the
// lower the star, the less a cloud's own slopes and other cloud's shade tell, and its shaded sides against the light; and
// what stands up from a rough cloud catches more of a grazing light than a level one. As matt slopes they were crumpled
// foil in such a light, and grey.
float lowStar(float mu) { return 1.0 - smoothstep(0.08, 0.25, mu); }
float lowTilt(float tilt, float side, float mu, float high) {
  float own = lowStar(mu) * high;
  return tilt * (1.0 - ${(1 - LOW_SLOPES).toFixed(2)} * own) + lowStar(mu) * (1.0 - high) * side + own * (max(side, ${LOW_AGAINST.toFixed(2)} * side) + ${LOW_ROUGH.toFixed(2)});
}
#endif
vec3 shadeCloud(vec3 xc, vec3 rd, vec3 l, float c, float tilt, float high, float lit) {
  vec3 n = normalize(xc);
  float r = length(xc), mu = dot(n, l);
  // (D1072) At the day's edge a cloud is lit where its top stands: a thick cloud's high (to 1.8 times the clouds'
  // height), a thin one's low (from 0.4 times). The high top is in light that has come the long way through thinner
  // air (paler, pink where the low one's is deep orange) and keeps it after the low cloud's star has set: lit tops
  // over a deck in the sky's blue, as from orbit. Only where the star stands low (under some 14 degrees): by day a
  // cloud's light is as it was, to the last bit.
  float edge = (1.0 - smoothstep(0.08, 0.25, mu)) * (1.0 - high);
  float rt = r + edge * u_cloudH * (1.4 * c - 0.6);
  // (D1072) ...and a cloud layer is rough. Seen with the light (the star behind the eye) it shows the sides its
  // bumps turn to the star: lit squarely, where its level top is only grazed (the pink clouds of the day's edge
  // from orbit); seen against the light, their shaded sides. The side seen leans toward the eye by the bumps'
  // slope (a half, squared: 0.3) times the tangent of how flatly the eye looks, to 45 degrees at most. (Clouds
  // with shapes only: a hothouse's even deck of haze has no bumps, and its edge fades as Venus's does.)
  vec3 eh = -rd - dot(-rd, n) * n;
  float lean = min(1.0, 0.3 * length(eh) / max(dot(-rd, n), 0.05)) * step(0.5, u_hasClouds);
#ifdef DEEP
  tilt = lowTilt(tilt, (mu + lean * dot(eh, l) / max(length(eh), 1e-4)) / sqrt(1.0 + lean * lean) - mu, mu, high);
  lit = mix(lit, 1.0, ${(1 - LOW_SHADE).toFixed(2)} * lowStar(mu) * high);
#else
  tilt += edge * ((mu + lean * dot(eh, l) / max(length(eh), 1e-4)) / sqrt(1.0 + lean * lean) - mu);
#endif
  vec3 sunT = u_atmo > 0.5 ? transmittance(rt, sunMu(rt, mu)) : vec3(1.0);
#ifdef BALLS
  float ecl = g_kept.x;
#else
  float ecl = moonEclipse(xc);
#endif
  float vis = aboveHorizon(rt, mu) * ecl;
  float wrap = clamp((mu + tilt + 0.12) / 1.12, 0.0, 1.0);
  float fwd = pow(max(dot(rd, l), 0.0), 8.0) * 0.6;
  vec3 E = u_sunE * sunT * vis * lit;
  // (An invented planet's weather: its thin cloud greyer, its thickest as white as the Earth's.)
  // (D1081: with height, c says how thick the cloud is where it is seen: thin grey, thick white.)
  float body = high > 0.5 ? 0.45 + 0.55 * c : u_cloudMade > 0.5 ? 0.66 + 0.34 * c : 0.75 + 0.25 * c;
  vec3 col = E * 0.9 / PI * (wrap * body + fwd);
  // (D1071) The sky's light on the cloud: also once its star has set for it (the twilight's blue on clouds past the day's edge), and in the Moon's shadow.
  col += (u_atmo > 0.5 ? u_sunE * multiScat(r, mu) * PI * 0.5 * eclipseSky(ecl) : vec3(0.0));
  col += vec3(0.85) / PI * u_sunE * u_fill * 0.6;
  return col;
}
#ifdef SUNS
// (D1120) The same cloud by several suns (nc: the way its own surface there faces; high: as above; from: the first of them
// reckoned here, 1 where shadeCloud has lit it by the first already): each by shadeCloud's own rule, by its own height, so
// that at a low sun a cloud's lit side and its top are in that sun's colours.
vec3 cloudSuns(vec3 xc, vec3 rd, float c, vec3 nc, float high, int from) {
  vec3 n = normalize(xc), eh = -rd - dot(-rd, n) * n, sum = vec3(0.0);
  float r = length(xc), le = length(eh), lean = min(1.0, 0.3 * le / max(dot(-rd, n), 0.05)) * step(0.5, u_hasClouds);
  float body = high > 0.5 ? 0.45 + 0.55 * c : u_cloudMade > 0.5 ? 0.66 + 0.34 * c : 0.75 + 0.25 * c;
  for (int i = from; i < u_sunN; i++) {
    vec3 lm = u_sunP[i].xyz;
    float ang = u_sunP[i].w, mu = dot(n, lm);
    if (mu < u_sunDusk[i]) continue;
    float edge = (1.0 - smoothstep(0.08, 0.25, mu)) * (1.0 - high), rt = r + edge * u_cloudH * (1.4 * c - 0.6), dip = dipOf(rt);
#ifdef DEEP
    float tilt = lowTilt(dot(nc, lm) - mu, (mu + lean * dot(eh, lm) / max(le, 1e-4)) / sqrt(1.0 + lean * lean) - mu, mu, high);
#else
    float tilt = dot(nc, lm) - mu + edge * ((mu + lean * dot(eh, lm) / max(le, 1e-4)) / sqrt(1.0 + lean * lean) - mu);
#endif
    float wrap = clamp((mu + tilt + 0.12) / 1.12, 0.0, 1.0), fwd = pow(max(dot(rd, lm), 0.0), 8.0) * 0.6;
    vec3 sunT = u_atmo > 0.5 ? transOf(rt, rhoOf(rt), muOf(dip, mu, ang)) : vec3(1.0);
#ifdef BALLS
    float left = of3(g_kept, i);
    sum += u_sunEs[i].rgb * (sunT * (left * aboveOf(dip, mu, ang) * 0.9 / PI * (wrap * body + fwd)) + (u_atmo > 0.5 ? scatOf(i, r, mu) * (PI * 0.5 * eclipseSky(left)) : vec3(0.0)));
#else
    sum += u_sunEs[i].rgb * (sunT * (aboveOf(dip, mu, ang) * 0.9 / PI * (wrap * body + fwd)) + (u_atmo > 0.5 ? scatOf(i, r, mu) * PI * 0.5 : vec3(0.0)));
#endif
  }
  return sum;
}
#endif
#endif

#ifdef MOON
vec3 shadeMoon(vec3 y, vec3 rd) {
  vec3 n = normalize(y);
  vec3 b = u_mFrame * n;
  vec2 uv = lonlatUV(b);
  vec3 albedo = u_hasMoonTex > 0.5 ? sphereTex(u_moonCol, uv).rgb * u_moonAlbedo : vec3(0.12);
  vec3 nrm = n;
  if (u_hasMoonTex > 0.5 && u_moonRelief > 0.0) {
    vec3 east = normalize(cross(vec3(u_mFrame[0][2], u_mFrame[1][2], u_mFrame[2][2]), n) + 1e-6);
    vec3 north = cross(n, east);
    vec2 slope = (sphereTex(u_moonNrm, uv).rg * 2.0 - 1.0) / 4.0;
    nrm = normalize(n - u_moonRelief * (slope.x * east + slope.y * north));
  }
  vec3 l = normalize(u_sM - y);
  vec3 v = -rd;
  float mu0 = max(dot(nrm, l), 0.0), mu = max(dot(nrm, v), 1e-3);
  float phase = acos(clamp(dot(l, v), -1.0, 1.0));
  float Lw = clamp(1.0 - 0.9 * phase / PI, 0.0, 1.0);          // McEwen's lunar-Lambert weight
  float brdf = (2.0 * Lw * mu0 / (mu0 + mu) + (1.0 - Lw) * mu0) / PI;
  vec3 col = albedo * u_sunE * planetEclipse(y) * brdf;
  // Earthshine: the planet's day side lights the moon's night side.
  vec3 toE = u_pM - y; float dE = length(toE); vec3 e = toE / dE;
  float alpha = acos(clamp(dot(normalize(u_sP - u_pM), -e), -1.0, 1.0));   // the planet's phase angle seen from here
  float phi = (sin(alpha) + (PI - alpha) * cos(alpha)) / PI;
  col += albedo / PI * u_sunE * 0.3 * phi * (u_Rg * u_Rg) / (dE * dE) * max(dot(nrm, e), 0.0) * 2.0 / 3.0;
  return col;
}
#endif

#ifdef STAR_FACE
// (D1224) A star's skin at a place (n): x how much of the light is left, y how far the place is a spot's.
// Its spot (sp: where, and w how wide from its middle; none: 0): as on the Sun, where the star's field stands straight out of it no heat is carried up (the
// dark heart); round that the field leans outward and the gas lies along it in threads, which fray both edges. Threads finer than the picture's dots (px)
// are left out. Its grain (cell: how fine, fine: how strong): bright cells with darker lanes between them, as a boiling skin's. (off: the star's own lot.)
// (D1228: the noise is called at one place, in a loop: Direct3D's compiler writes it out in full at every call. Seven calls were a third of the program.)
vec2 skinOf(vec3 n, vec4 sp, float px, vec3 off, float cell, float fine) {
  vec3 q = (n - sp.xyz) / max(sp.w, 1e-6), p = n * cell + off;
  float r = length(q), dots = px / (max(sp.w, 1e-6) * max(r, 0.3)), uneven = 0.0, threads = 0.0, lanes = 0.0, wide = 0.0;
  vec3 e = q / max(r, 1e-4);
  for (int i = sp.w > 0.0 ? 0 : 5, all = fine > 0.0 ? 7 : 5; i < all; i++) {
    float v = gnoise(i == 0 ? q * 1.3 + off : i == 1 ? q.zxy * 2.9 + off.yzx : i == 2 ? q.yzx * 6.7 + off.zxy : i == 3 ? e * 17.0 + sp.xyz * (4.5 * r) + off : i == 4 ? e * 38.0 + sp.xyz * (8.0 * r) + off.zxy : i == 5 ? p : p * 0.41 + 7.0);
    if (i < 3) uneven += (i == 0 ? 0.34 : i == 1 ? 0.2 : 0.13) * v;
    else if (i < 5) threads += (i == 3 ? 1.0 : 0.8) * (1.0 - smoothstep(0.25, 0.6, (i == 3 ? 17.0 : 38.0) * dots)) * v;
    else if (i == 5) lanes = v;
    else wide = v;
  }
  float s = r + uneven, heart = 1.0 - smoothstep(0.42, 0.50, s + 0.05 * threads), whole = 1.0 - smoothstep(0.84, 0.97, s + 0.10 * threads);
  return vec2((1.0 + fine * (1.0 - whole) * (smoothstep(0.0, 0.35, abs(lanes)) - 0.7 + 0.5 * wide)) * mix(1.0 - whole * (0.37 - 0.13 * threads), 0.25, heart * whole), whole);
}

// (D1001, D1006) An invented star's face, drawn by rule: darker and redder toward its edge, the more the cooler it
// is; a cool star's skin boils: grain, its cells as wide as the star's gravity and temperature make them, drawn only
// where a cell is wider than a dot of the picture (on the largest cool giants; a dwarf's are a thousand across its
// face), and spots (which places is by lot, the same for a star always). A hot star is smooth.
vec3 shadeStar(vec3 s, vec3 rd) {
  vec3 n = normalize(s);
  float mu = max(dot(n, -rd), 0.0);
  float ld = 1.0 - u_starFace.x * (1.0 - mu);
  float px = max(length(dFdx(n)), length(dFdy(n))), near = 1.6;
  vec4 at = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    if (i >= u_starSpotN) break;
    vec4 sp = u_starSpots[i];
    float d = length(n - sp.xyz) / sp.w;
    if (d < near) { near = d; at = sp; }
  }
  vec2 skin = skinOf(n, at, px, u_starOff, u_starGrain.x, u_starGrain.y * (1.0 - smoothstep(0.3, 0.7, px * u_starGrain.x)));
  vec3 limb = mix(u_starLimb, vec3(1.0), pow(mu, 0.6) * (1.0 - 0.45 * skin.y));   // (a spot's gas is cooler, as its edge's is)
  float sh = ld * skin.x;
  if (u_starFace.y != 1.0) sh = pow(max(sh, 0.0), u_starFace.y);
  return u_sunL * sh * limb;
}
#endif

#ifdef SUNS
// (D1120) The face of one of several suns, by the same rule as shadeStar's (s: from its middle; how fine a dot of the
// picture is on it is reckoned, not asked of the card: this is read in a branch).
vec3 shadeFace(int i, vec3 s, vec3 rd) {
  vec3 n = normalize(s), off = u_faceO[i].xyz;
  vec4 K = u_faceK[i];
  float mu = max(dot(n, -rd), 0.0), f = 1.0 - u_faceT[i].w * (1.0 - mu), near = 1.6;
  float px = 2.0 * u_tanHalf / u_res.x * length(u_faceC[i].xyz) / u_faceC[i].w / max(mu, 0.05), fine = K.y * (1.0 - smoothstep(0.3, 0.7, px * K.x));
  vec4 at = vec4(0.0);
  if (i < 3) for (int j = 0; j < 6; j++) {
    vec4 sp = u_faceSpots[6 * i + j];
    if (sp.w <= 0.0) break;
    float d = length(n - sp.xyz) / sp.w;
    if (d < near) { near = d; at = sp; }
  }
  vec2 skin = skinOf(n, at, px, off, K.x, fine);
  return u_faceL[i].rgb * pow(max(f * skin.x, 0.0), K.z) * mix(u_faceT[i].rgb, vec3(1.0), pow(mu, 0.6) * (1.0 - 0.45 * skin.y));
}
#endif

// The star's face: the Sun's photograph, or an invented star's by rule (a program that holds both: as the frame says).
vec3 shadeSun(vec3 s, vec3 rd) {
#ifdef STAR_FACE
#ifdef SUN_PHOTO
  if (u_starFace.w > 0.5)
#endif
  return shadeStar(s, rd);
#endif
#ifdef SUN_PHOTO
  vec3 n = normalize(s);
  float mu = max(dot(n, -rd), 0.0);
  float ld = (1.0 - 0.6 * (1.0 - mu)) / 0.8;
  vec3 limb = mix(vec3(1.0, 0.78, 0.55), vec3(1.0), pow(mu, 0.4));
  float g = dot(texture(u_sunTex, lonlatUV(n)).rgb, vec3(0.333));
  if (u_starFace.y != 1.0) return u_sunL * limb * pow(ld * mix(0.82, 1.18, g), u_starFace.y);
  return u_sunL * ld * limb * mix(0.82, 1.18, g);
#endif
}

// The stars: the sky's picture where it has about a pixel a texel or more; zoomed in further, each texel's light is
// drawn as a small round dot at its middle, so that stars stay points (their light kept) instead of squares.
// The sky's glow (the Milky Way, the stars too faint to stand out); the stars themselves are points (STARS_VS), drawn
// before the scene and added where the sky is seen (lightOf).
vec3 starsAt(vec3 rd) {
  vec3 c = u_celestial * rd;
  float ra = atan(c.y, c.x), dec = asin(clamp(c.z, -1.0, 1.0));
  return sphereTex(u_stars, vec2(fract(0.5 - ra / (2.0 * PI)), 0.5 - dec / PI)).rgb;
}

#ifdef SUNS
// (D1120) How much of the sky's stars is not lost in the light beside the suns, here: said by background.
float g_seen = 1.0;
#else
float starsSeen(vec3 rd) {
  if (u_starDrown.x <= 0.0) return 1.0;
  return 1.0 - u_starDrown.x * (1.0 - smoothstep(0.0, u_starDrown.y, angleBetween(rd, normalize(u_sC)) - u_starHalo.a));
}
#endif

vec3 background(vec3 rd) {
  vec3 col = vec3(0.0);
#ifdef SUNS
  // (D1120) Beside each of the suns: the stars lost in its light, and its glow along its edge, by one star's rules (below).
  for (int i = 0; i < u_faceN; i++) {
    float e = angleBetween(rd, normalize(u_faceC[i].xyz)) - u_faceK[i].w, d = max(e, 0.0);
    g_seen *= 1.0 - u_faceH[i].w * (1.0 - smoothstep(0.0, u_faceO[i].w, e));
    if (e < 0.6) col += u_faceH[i].rgb * (0.1 * exp(-d / 0.012) + 0.03 * exp(-d / 0.06));
  }
  if (u_hasStars > 0.5 && u_starGain > 0.0) { vec3 st = starsAt(rd) * u_starGain * g_seen; col += st; g_sky += st; }
#else
  if (u_hasStars > 0.5 && u_starGain > 0.0) { vec3 st = starsAt(rd) * u_starGain * starsSeen(rd); col += st; g_sky += st; }
  // (D1001) A star large in the picture: the sky just past its edge glows with a tenth of the light it is reckoned
  // from, a thirtieth farther off. (D1006: an invented star's light spills through the glow's copies besides.)
  if (u_starHalo.r + u_starHalo.g + u_starHalo.b > 0.0) {
    float e = angleBetween(rd, normalize(u_sC)) - u_starHalo.a;
    if (e < 0.6) col += u_starHalo.rgb * (0.1 * exp(-max(e, 0.0) / 0.012) + 0.03 * exp(-max(e, 0.0) / 0.06));
  }
#endif
#ifdef BALLS
  // (D1135) The same corona (below) round the first star of a world whose moon hides it.
  if (u_corona.r + u_corona.g + u_corona.b > 0.0) {
    vec3 s = normalize(u_sC);
    float ang = angleBetween(rd, s) / asin(min(u_Rs / length(u_sC), 1.0));
    if (ang > 0.98 && ang < 30.0) {
      vec3 sx = normalize(cross(s, abs(s.z) < 0.9 ? vec3(0, 0, 1) : vec3(1, 0, 0))), sy = cross(s, sx);
      float phi = atan(dot(rd, sy), dot(rd, sx)), c4 = abs(cos(phi - 0.4));
      float str = 0.4 + 0.6 * c4 * c4 * c4 + 0.13 * sin(5.0 * phi + 1.3 + 0.35 * ang) + 0.1 * sin(9.0 * phi + 4.1 - 0.5 * ang) + 0.07 * sin(17.0 * phi + 0.7 + 0.8 * ang);
      col += u_corona.rgb * ${(4e-6 * NIGHT_SHOWN).toExponential(3)} * (pow(max(ang, 0.98), -3.2) * mix(1.0, max(str, 0.1), smoothstep(1.0, 1.8, ang)));
    }
  }
#endif
#ifdef MOON
  // (The Sun's corona: seen where the Moon hides the Sun.)
  if (u_coronaGain > 0.0) {
    vec3 s = normalize(u_sC);
    float ang = angleBetween(rd, s) / u_sunAng;
    if (ang > 0.98) {
      vec3 sx = normalize(cross(s, abs(s.z) < 0.9 ? vec3(0, 0, 1) : vec3(1, 0, 0))), sy = cross(s, sx);
      float phi = atan(dot(rd, sy), dot(rd, sx));
      float str = 0.35 + 0.65 * pow(abs(cos(phi - 0.4)), 3.0) + 0.4 * gnoise(vec3(cos(phi) * 7.0, sin(phi) * 7.0, ang * 0.4));
      // (D446) As the eye sees it at totality: bright at the rim, its streamers out to two or three of the Sun's radii;
      // and the pink prominences, small flames just over the rim.
      float k = pow(ang, -3.2) * mix(1.0, max(str, 0.1), smoothstep(1.0, 1.8, ang));
      col += u_sunL * ${(4e-6 * NIGHT_SHOWN).toExponential(3)} * u_coronaGain * k * vec3(1.0, 0.96, 0.9);
      float prom = smoothstep(1.09, 1.0, ang) * pow(max(gnoise(vec3(cos(phi) * 14.0, sin(phi) * 14.0, 3.0)) * 1.6 - 0.35, 0.0), 2.0);
      col += u_sunL * ${(3e-4 * NIGHT_SHOWN).toExponential(3)} * u_coronaGain * prom * vec3(1.0, 0.32, 0.45);
    }
  }
#endif
  return col;
}

// ---- a pixel's ray, and what it meets
// (Pixel coordinates are those of the full-size picture: the half-size air pass passes its own times two.)
${RAY}
const float FAR = 1e30;
struct Hit { float tO; int what; vec2 ta; vec3 cpA, cpG, cpM, cpS; };   // what: 0 nothing, 1 ground, 2 moon, 3 Sun
Hit trace(vec3 rd) {
  Hit h;
  h.cpA = vec3(0.0); h.cpM = vec3(0.0);
  vec2 tg = sphere(u_pC, rd, u_Rg, h.cpG);
  h.ta = u_atmo > 0.5 ? sphere(u_pC, rd, u_Rt, h.cpA) : vec2(-1.0);
#ifdef MOON
  vec2 tm = u_hasMoon > 0.5 ? sphere(u_mC, rd, u_Rm, h.cpM) : vec2(-1.0);
#else
  vec2 tm = vec2(-1.0);
#endif
#ifdef SUNS
  vec2 ts = vec2(-1.0);
#else
  vec2 ts = sphere(u_sC, rd, u_Rs, h.cpS);
#endif
  float tG = tg.x > 0.0 ? tg.x : FAR, tM = tm.x > 0.0 ? tm.x : FAR, tS = ts.x > 0.0 ? ts.x : FAR;
  h.tO = min(tG, min(tM, tS));
  h.what = h.tO >= FAR ? 0 : (h.tO == tG ? 1 : (h.tO == tM ? 2 : 3));
#ifdef SUNS
  // (D1120) Several suns: 3 and on. Of two that stand before each other the nearer is seen.
  h.cpS = vec3(0.0);
  for (int i = 0; i < u_faceN; i++) {
    vec3 cp; vec2 tf = sphere(u_faceC[i].xyz, rd, u_faceC[i].w, cp);
    if (tf.x > 0.0 && tf.x < h.tO) { h.tO = tf.x; h.what = 3 + i; h.cpS = cp; }
  }
#endif
  return h;
}
bool inAir(Hit h) { return u_atmo > 0.5 && h.ta.y > 0.0 && h.ta.x < h.tO; }

// The stretch of a ray in the air: from t0 to t1, its lowest point at tc (km above the ground: hmin).
void airSpan(Hit h, vec3 rd, out float t0, out float t1, out float tc, out float hmin) {
  float b = dot(u_pC, rd);
  t0 = max(h.ta.x, 0.0); t1 = min(h.ta.y, h.tO);
  tc = clamp(b, t0, t1);
  hmin = length(h.cpA + (tc - b) * rd) - u_Rg;
}
// Steps where they count (P4): long, low paths take them all; a short path (straight down from space) or one high in
// thin air fewer, crowded toward the lowest point.
int stepsFor(float len, float hmin) {
  float f = clamp(len / 600.0, 0.35, 1.0) * mix(1.0, 0.5, smoothstep(25.0, 60.0, hmin));
  return clamp(int(float(u_steps) * f + 0.5), u_stepsMin, u_steps);
}
// (D1247) Whether a sun stands clear of the ground all along the ray (the cosines of its way from straight up at the ray's two ends).
float sunClear(vec2 mu) { return smoothstep(0.02, 0.12, min(mu.x, mu.y)); }
// The air along a ray: the light it scatters toward the camera (times the Sun's light, plus the airglow) and how much
// of what lies behind it gets through.
void marchAir(Hit h, vec3 rd, vec2 pix, out vec3 inS, out vec3 T) {
  vec3 l = normalize(u_sP);
  float t0, t1, tc, hmin; airSpan(h, rd, t0, t1, tc, hmin);
  float b = dot(u_pC, rd);
  int N = stepsFor(t1 - t0, hmin);
  int NA = tc - t0 <= 1e-3 ? 0 : (t1 - tc <= 1e-3 ? N : N / 2);
  int NB = N - NA;
  float jitter = fract(52.9829189 * fract(dot(pix, vec2(0.06711056, 0.00583715))));
  // (D1247) The places along the ray are set apart from dot to dot only where the world's own shadow lies across the
  // air, whose edge would show as steps. By day the light changes evenly along the ray, and the middle of each step is
  // within a hundredth of the truth; set apart, neighbouring dots differed by 8 of 255: a weave over every open sea.
  vec3 xa = h.cpA + (t0 - b) * rd, xb = h.cpA + (t1 - b) * rd;
  vec2 rl = 1.0 / vec2(length(xa), length(xb));
  float calm = sunClear(vec2(dot(xa, l), dot(xb, l)) * rl);
#ifdef SUNS
  for (int k = 1; k < u_sunN; k++) { vec2 mu = vec2(dot(xa, u_sunP[k].xyz), dot(xb, u_sunP[k].xyz)) * rl; calm *= max(sunClear(mu), 1.0 - smoothstep(-0.45, -0.3, max(mu.x, mu.y))); }
#endif
  jitter = mix(jitter, 0.5, calm);
  float cosT = dot(rd, l);
  float pR = 3.0 / (16.0 * PI) * (1.0 + cosT * cosT);
  float g = u_mieG;
  float pM = 3.0 / (8.0 * PI) * (1.0 - g * g) * (1.0 + cosT * cosT) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * cosT, 1.5));
  T = vec3(1.0);
  vec3 S = vec3(0.0), E = vec3(0.0);
  bool glow = dot(u_airglow, u_airglow) > 0.0;
#ifdef SUNS
  // (D1120) How the gas and the haze scatter the light of the second and the third of several suns toward the eye.
  vec2 cM = vec2(dot(rd, u_sunP[1].xyz), dot(rd, u_sunP[2].xyz)), pRm = 3.0 / (16.0 * PI) * (1.0 + cM * cM);
  vec2 pMm = 3.0 / (8.0 * PI) * (1.0 - g * g) * (1.0 + cM * cM) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * cM, vec2(1.5)));
  vec3 wR = vec3(0.0), wM = vec3(0.0), wx = vec3(0.0); float wn = 0.0;
#endif
#ifdef BALLS
  // (D1135) A neighbour so bright that the air shows its light (the giant that fills a moon's sky): the strongest alone.
  bool lamp = u_bodyM.x > 0 && u_lampE[0].w > 0.5;
  float cL = dot(rd, u_lampTo[0].xyz), pRl = 3.0 / (16.0 * PI) * (1.0 + cL * cL), pMl = 3.0 / (8.0 * PI) * (1.0 - g * g) * (1.0 + cL * cL) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * cL, 1.5));
#ifdef SUNS
  vec3 wk = vec3(0.0);
#endif
#endif
#ifdef HEAT
  // (D1008) Hot ground lights the air over it from below. The ground's glow under the ray: where it enters the air,
  // at its lowest (or where it meets the ground) and where it leaves; between them by the way along the ray. All of
  // the air's depth, straight up (the gases and the dust; per colour).
  vec3 gA = glowUnder(h.cpA + (t0 - b) * rd, l), gC = glowUnder(h.cpA + (tc - b) * rd, l);
  vec3 gB = t1 - tc <= 1e-3 ? gC : glowUnder(h.cpA + (t1 - b) * rd, l);
  bool hot = dot(gA + gC + gB, vec3(1.0)) > 0.0;
  vec3 depthAll = u_rayleigh * u_rayleighH + (u_mieScat + u_mieAbs) * (u_mieH + u_mieHigh * 0.5 * u_rayleighH);
#endif
  for (int i = 0; i < 128; i++) {
    if (i >= N) break;
    float ta_, tb_;
    if (i < NA) {
      float s0 = 1.0 - float(i) / float(NA), s1 = 1.0 - float(i + 1) / float(NA);
      ta_ = t0 + (tc - t0) * (1.0 - s0 * s0); tb_ = t0 + (tc - t0) * (1.0 - s1 * s1);
    } else {
      float s0 = float(i - NA) / float(NB), s1 = float(i - NA + 1) / float(NB);
      ta_ = tc + (t1 - tc) * s0 * s0; tb_ = tc + (t1 - tc) * s1 * s1;
    }
    float dt = tb_ - ta_;
    float t = mix(ta_, tb_, jitter);
    vec3 x = h.cpA + (t - b) * rd;                 // planet-centred, precise
    float r = length(x);
    vec3 sR, sM, ext; medium(r - u_Rg, sR, sM, ext);
    float muS = dot(x, l) / r;
    vec3 sunT = transmittance(r, sunMu(r, muS)) * aboveHorizon(r, muS);
    vec3 ms = multiScat(r, muS);
#ifdef BALLS
    vec3 left = u_bodyN.z > 0 ? keptOn(x, u_bodyN.z) : vec3(1.0);
    float ecl = left.x;
#else
    float ecl = moonEclipse(x);
#endif
    vec3 inSc = (sR * pR + sM * pM) * sunT * ecl + (sR + sM) * ms * eclipseSky(ecl);
    vec3 st = exp(-ext * dt);
#ifdef SUNS
    vec3 w = T * (1.0 - st) / max(ext, vec3(1e-9));
    S += inSc * w;
#else
    S += T * (inSc - inSc * st) / max(ext, vec3(1e-9));
#endif
    if (glow) { float q = (r - u_Rg - 95.0) / 4.5; E += T * u_airglow * exp(-q * q) * dt; }
#ifdef SUNS
    // (How much the air scatters is summed at every step; how much of a further sun's light comes there is asked at
    // every second, between the two: it is the dearest part of a further sun, and changes slowly along the ray.)
    wR += w * sR; wM += w * sM; wx += x; wn += 1.0;
#ifdef BALLS
    wk += left;
#endif
    if (wn > 1.5 || i == N - 1) {
      vec3 y = wx / wn; float ry = length(y), dip = dipOf(ry), rho = rhoOf(ry);
      for (int k = 1; k < u_sunN; k++) {
        float ang = u_sunP[k].w, mk = dot(y, u_sunP[k].xyz) / ry;
        if (mk < u_sunDusk[k]) continue;
#ifdef BALLS
        float ek = of3(wk, k) / wn;
        E += u_sunEs[k].rgb * ((wR * (k == 1 ? pRm.x : pRm.y) + wM * (k == 1 ? pMm.x : pMm.y)) * transOf(ry, rho, muOf(dip, mk, ang)) * (ek * aboveOf(dip, mk, ang)) + (wR + wM) * scatOf(k, ry, mk) * eclipseSky(ek));
#else
        E += u_sunEs[k].rgb * ((wR * (k == 1 ? pRm.x : pRm.y) + wM * (k == 1 ? pMm.x : pMm.y)) * transOf(ry, rho, muOf(dip, mk, ang)) * aboveOf(dip, mk, ang) + (wR + wM) * scatOf(k, ry, mk));
#endif
      }
      wR = vec3(0.0); wM = vec3(0.0); wx = vec3(0.0); wn = 0.0;
#ifdef BALLS
      wk = vec3(0.0);
#endif
    }
#endif
#ifdef HEAT
    if (hot) {
      // The light about a point in air over a glowing floor, scattered any number of times (Eddington's two streams,
      // nothing lost on the way): the floor's glow times (2 + 3 d) / (4 + 3 D), d the air's depth above the point,
      // D all of it. Half the glow in thin air; under thick air the lower air is filled with it.
      vec3 under = t < tc ? mix(gA, gC, clamp((t - t0) / max(tc - t0, 1e-3), 0.0, 1.0)) : mix(gC, gB, clamp((t - tc) / max(t1 - tc, 1e-3), 0.0, 1.0));
      float hazeAbove = exp(-max(r - u_Rg, 0.0) / u_mieH) * u_mieH + u_mieHigh * exp(-2.0 * max(r - u_Rg, 0.0) / u_rayleighH) * 0.5 * u_rayleighH;
      vec3 above = sR * u_rayleighH + (u_mieScat + u_mieAbs) * hazeAbove;
      vec3 lit = (sR + sM) * under * (2.0 + 3.0 * above) / (4.0 + 3.0 * depthAll);
      E += T * (lit - lit * st) / max(ext, vec3(1e-9));
    }
#endif
#ifdef BALLS
    if (lamp) {
      // (Where no sun is up: as the ground has it.)
      float mk = dot(x, u_lampTo[0].xyz) / r, ang = u_lampTo[0].w, dip = dipOf(r), dk = 1.0 - sunUp(muS) * smoothstep(0.0, 0.2, ecl);
#ifdef SUNS
      if (u_sunN > 1) dk *= 1.0 - sunUp(dot(x, u_sunP[1].xyz) / r) * min(1.0, 30.0 * u_sunEs[1].w);
#endif
      if (dk > 0.0 && mk > -0.32 - ang) E += u_lampE[0].rgb * dk * T * (1.0 - st) / max(ext, vec3(1e-9)) * ((sR * pRl + sM * pMl) * lampThrough(r, muOf(dip, mk, ang)) * aboveOf(dip, mk, ang) + (sR + sM) * scatOf(0, r, mk));
    }
#endif
    T *= st;
  }
  inS = S * u_sunE + E;
}
// How alike two rays' air is: their lowest height (km) and the logarithm of their length through the air.
vec2 airKey(Hit h, vec3 rd) {
  if (!inAir(h)) return vec2(1e4, 0.0);
  float t0, t1, tc, hmin; airSpan(h, rd, t0, t1, tc, hmin);
  return vec2(hmin, log2(1.0 + t1 - t0));
}
`;

/** What the planet looks like where its ray meets it, with its clouds and rings: the light before the air. */
const SHADE_HIT = `
uniform sampler2D u_starPts; uniform float u_hasStarPts;
#ifdef TOWNS
uniform float u_towns;   // 1: where the planet stands that picture holds the lights of its towns
#endif
#ifdef SHADES
uniform vec3 u_shades;   // (D1220) the land's shadows in that picture: how wide and high they are there (dots), the row they begin at (0: none)
#endif
#ifdef RINGS
// Rings where the ray crosses them before what it meets (a 0: not crossed): their light and how much they hide; tr,
// how far along the ray.
#ifdef RING_ONCE
vec4 g_ring = vec4(0.0); float g_ringAt = -1.0;   // (D1122) The rings here, as lightOf found them: asked for once.
#endif
// (D1225) How many times as far a step of one dot on the picture goes in the rings' plane along to (den: how squarely the plane is seen).
float ringSlant(vec3 to, vec3 rd, float den) { return length(to - u_pole * (dot(to, rd) / den)); }
// (D1135) How much of a sun's light reaches the rings at xr (km from the planet's middle) past the planet: its shadow's edge as
// soft as the sun is wide there, and at least a dot of the picture (dot1: km). (The planet's edge is straight across so small a sun: discCover
// loses its count of digits there, and the shadow had stairs.)
float ringLitBy(vec3 xr, vec3 l, float ang, float dot1, vec3 rd, float den) {
  float along = dot(xr, l), d = length(xr);
  if (along >= 0.0) return 1.0;
  vec3 off = xr - along * l;
  float soft = max(ang, min(0.7 * dot1 * ringSlant(off / max(length(off), 1e-6), rd, den) / d, 0.5));
  float t = clamp((angleBetween(l, -xr / d) - asin(min(u_Rg / d, 1.0))) / soft, -1.0, 1.0);
  return 0.5 + (t * sqrt(max(1.0 - t * t, 0.0)) + asin(t)) / PI;
}
#ifdef FACES
// (D1201) The rings of the user's own worlds are seen in every season: lit as by a star that stands at least 10 degrees over their
// plane, and while it is near it on both sides alike. (Saturn's own go dark then; the real planets' keep to that.) up: how high
// the star stands over it (its sine), den: the ray's, a: how much they hide; that height, and the share of the light on the side seen.
vec2 ringSun(float up, float den, float a) { return vec2(max(abs(up), 0.17), up * den < 0.0 ? 1.0 : mix(1.0, 0.8 * (1.0 - a), smoothstep(0.08, 0.25, abs(up)))); }
#endif
vec4 ringAt(Hit h, vec3 rd, vec3 l, out float tr) {
  tr = -1.0;
#ifdef FACES
  // (D1200: a world's own small picture: they are drawn with its ball.)
  if (u_ring.w > 1.5) return vec4(0.0);
#endif
  if (u_ring.w < 0.5) return vec4(0.0);
  float den = dot(rd, u_pole);
  tr = abs(den) > 1e-6 ? dot(u_pC, u_pole) / den : -1.0;
  if (!(tr > 0.0 && tr < h.tO)) return vec4(0.0);
  vec3 xr = tr * rd - u_pC; float rr = length(xr) / u_Rg;
  float dot1 = tr * 2.0 * u_tanHalf / u_res.x;
  // (Their picture in its own colours, or, D447, as another colour: its light and shade, 0.124 its mean, in the colour chosen.)
  vec4 own1 = ringsOver(u_ring.x, u_ring.y, u_ring.z, u_hasRingTex > 0.5 && u_ringTint < 0.5 ? vec3(-1.0) : u_ringCol, rr, dot1 * ringSlant(xr / max(length(xr), 1e-6), rd, den) / u_Rg);
  float a = own1.a;
  if (a <= 0.0) return vec4(0.0);
  vec3 ringCol = own1.rgb;
#ifndef SUNS
  float lit = ringLitBy(xr, l, u_sunAng, dot1, rd, den);
#ifdef BALLS
  if (u_bodyN.w > 0) lit *= keptOn(xr, u_bodyN.w).x;
#endif
  float back = pow(max(dot(rd, l), 0.0), 6.0);
#endif
#ifdef SUNS
  // (D1120) Several suns, each by one star's rule (below), with the planet's shadow it casts.
  vec3 rc = ringCol / PI * u_sunE * u_fill * 0.5;
  float muV = abs(den);
#ifdef BALLS
  vec3 left = u_bodyN.w > 0 ? keptOn(xr, u_bodyN.w) : vec3(1.0);
#endif
  for (int i = 0; i < u_sunN; i++) {
    vec3 lm = u_sunP[i].xyz;
    float lit = ringLitBy(xr, lm, u_sunP[i].w, dot1, rd, den);
#ifdef BALLS
    lit *= of3(left, i);
#endif
#ifdef FACES
    vec2 on1 = ringSun(dot(lm, u_pole), den, a); float m0 = on1.x, side = on1.y;
#else
    float m0 = abs(dot(lm, u_pole)), side = dot(lm, u_pole) * den < 0.0 ? 1.0 : 0.8 * (1.0 - a);
#endif
    rc += ringCol * u_sunEs[i].rgb * (lit * side) * (2.0 * m0 / (m0 + muV + 1e-3) + 1.5 * pow(max(dot(rd, lm), 0.0), 6.0)) / PI;
  }
#else
  float mu0 = abs(dot(l, u_pole)), muV = abs(den);
  // (D447) Seen from the side the Sun does not light, the rings show only the light that comes through them: the
  // thin parts glow, the dense ones are dark, as in Cassini's pictures.
  float face = dot(l, u_pole) * den < 0.0 ? 1.0 : 0.8 * (1.0 - a);
#ifdef FACES
  vec2 on1 = ringSun(dot(l, u_pole), den, a); mu0 = on1.x; face = on1.y;
#endif
  vec3 rc = ringCol * u_sunE * lit * face * (2.0 * mu0 / (mu0 + muV + 1e-3) + 1.5 * back) / PI;   // (Lommel-Seeliger: a layer of particles)
  rc += ringCol / PI * u_sunE * u_fill * 0.5;
#endif
  return vec4(rc, a);
}
#endif
#ifdef BALLS
// (D1135) The balls in this pixel: beyond the world's middle (behind its air and its rings) and before it (over them): their
// light, and how much they hide of what is behind.
vec4 g_far = vec4(0.0), g_near = vec4(0.0);
// What a ball's skin (n its way up) sends toward v of a light from l that stands ang wide: bare rock by the Moon's law
// (A. McEwen's of 1991), a ball with air or cloud over it as a matt globe whose light fades past its day's edge.
float ballLaw(vec3 n, vec3 v, vec3 l, float ang, bool rock) {
  float m0 = dot(n, l), mv = max(dot(n, v), 1e-3), w = rock ? max(ang, 0.003) : max(ang, 0.07);
  float m = m0 >= w ? m0 : m0 <= -w ? 0.0 : (m0 + w) * (m0 + w) / (4.0 * w);
  float Lw = rock ? clamp(1.0 - 0.9 * acos(clamp(dot(l, v), -1.0, 1.0)) / PI, 0.0, 1.0) : 0.0;
  return (rock ? 2.0 * Lw * m / (m + mv) + (1.0 - Lw) * m : 1.5 * m) / PI;
}
#ifdef FACES
// (D1168) A ball that wears its world's map: what its ground sends back there, read from its face (wide: the ball's radius, in
// dots of the picture).
vec3 ballSkin(int i, vec3 n, float wide) {
  vec3 o = vec3(dot(u_ballTurn[3 * i].xyz, n), dot(u_ballTurn[3 * i + 1].xyz, n), dot(u_ballTurn[3 * i + 2].xyz, n));
  float lod = max(log2(float(textureSize(u_ballFace, 0).x) / (2.0 * PI * max(wide, 0.25))), 0.0);
  return textureLod(u_ballFace, vec3(lonlatUV(o), u_ballTurn[3 * i].w), lod).rgb;
}
// ...and how it is lit: matt ground under its air. What the air lets through on both ways (half of what it scatters goes on
// down, or up), and what it sends back itself: gas's law, once scattered and, where it is deep, more often.
vec3 airyLaw(vec3 ground, vec3 depth, vec3 n, vec3 v, vec3 l, float ang) {
  float m0 = dot(n, l), mv = max(dot(n, v), 0.03), w = max(ang, 0.07), c = dot(l, v);
  float m = m0 >= w ? m0 : m0 <= -w ? 0.0 : (m0 + w) * (m0 + w) / (4.0 * w), md = max(m, 0.03);
  vec3 down = exp(-depth / md), up = exp(-depth / mv);
  vec3 once = (3.0 / (16.0 * PI)) * (1.0 + c * c) * (md / (md + mv)) * (1.0 - down * up) * min(m / 0.03, 1.0);
  return ground * (m / PI) * 0.25 * (1.0 + down) * (1.0 + up) + once * (1.0 + 1.6 * depth);
}
// Its world drawn in full, by itself and small (renderer.ts ownPicture), along a ray: light, black where there is none.
vec3 ballPicture(int i, vec3 rd) {
  vec3 q = vec3(dot(rd, u_ballTo[3 * i].xyz), dot(rd, u_ballTo[3 * i + 1].xyz), dot(rd, u_ballTo[3 * i + 2].xyz));
  return textureLod(u_ballPics, vec3((0.5 + 0.5 * q.xy / q.z) * u_ballTo[3 * i + 1].w, u_ballTo[3 * i].w), 0.0).rgb * u_ballDeep[i].w;
}
// (D1200) Rings round a ball, r of its radii out, over a width of w there.
vec4 ballRings(int i, float r, float w) { return ringsOver(u_ballRing[i].w, u_ballRingCol[i].w, u_ballAir[i].w, u_ballRingCol[i].rgb, r, w); }
// Where a ray meets their plane (km along it; under 0: nowhere before the eye), and how wide a dot of the picture is there along their radius (km).
float ringsAlong(int i, vec3 rd, float dotAng, out vec3 x, out float w) {
  vec3 up = u_ballRing[i].xyz, c = u_ballC[i].xyz; float den = dot(rd, up);
  x = vec3(0.0); w = 1.0;
  if (abs(den) < 1e-6) return -1.0;
  float t = dot(c, up) / den;
  if (t <= 0.0) return -1.0;
  x = t * rd - c;
  vec3 out1 = x / max(length(x), 1e-6);
  w = t * dotAng * length(out1 - up * (dot(out1, rd) / den));
  return t;
}
// ...and their light there, by the rule of ringAt: each of its suns, the ball's shadow on them, their far side dim.
vec4 ringsSeen(int i, vec3 rd, float dotAng) {
  vec3 x; float w, t = ringsAlong(i, rd, dotAng, x, w), R = u_ballC[i].w, d = length(x);
  vec4 c = ballRings(i, d / R, w / R);
  if (c.a <= 0.0) return vec4(0.0);
  vec3 up = u_ballRing[i].xyz, sum = vec3(0.0); float den = dot(rd, up);
  for (int s = 0; s < u_bodyM.y; s++) {
    vec4 st = u_ballSun[i * 3 + s]; vec3 to = st.xyz - x; float ds = length(to); vec3 l = to / ds;
    vec2 on1 = ringSun(dot(l, up), den, c.a); float m0 = on1.x, side = on1.y;
    float lit = dot(x, l) >= 0.0 ? 1.0 : 1.0 - discCover(max(asin(min(st.w / ds, 1.0)), 0.7 * t * dotAng / d), asin(min(R / d, 1.0)), angleBetween(l, -x / d));
    sum += u_ballE[i * 3 + s].rgb * (lit * side) * (2.0 * m0 / (m0 + abs(den) + 1e-3) + 1.5 * pow(max(dot(rd, l), 0.0), 6.0)) / PI;
  }
  c.a *= u_ballAir[i].y;
  return vec4(c.rgb * sum * c.a, c.a);
}
#endif
// The light of a ball at a point y of its skin (km from its middle); edge: how much of the thin lit rim of its air is there.
#ifdef FACES
vec3 shadeBall(int i, vec3 y, vec3 rd, float edge, float wide) {
#else
vec3 shadeBall(int i, vec3 y, vec3 rd, float edge) {
#endif
  vec3 n = normalize(y), v = -rd, sum = vec3(0.0), rim = vec3(0.0), left = vec3(1.0), red = vec3(0.0), how;
  bool rock = u_ballCol[i].w > 0.5;
#ifdef FACES
  float worn = u_ballTurn[3 * i + 1].w;
  vec3 skin = worn > 0.0 ? ballSkin(i, n, wide) : vec3(0.0), airy = vec3(0.0);
#endif
  // The shadows on it, of all its suns at once; and the red light that a larger world's air bends into its own (as the Earth's
  // on the Moon, planetEclipse: bent through some two degrees at most, so into the shadow as far as that reaches).
  for (int k = u_bodyN.w; k < u_bodyN.y; k++) {
    if (u_shadeOn[k].y != i) continue;
    float s = shadeAt(k, y, how), depth = clamp(1.0 - how.z / max(how.y - how.x, 1e-6), 0.0, 1.0);
    vec3 mine = vec3(equal(ivec3(u_shadeOn[k].x), ivec3(0, 1, 2)));
    left *= mix(vec3(1.0), vec3(s), mine);
    red += mine * (float(u_shadeOn[k].z) * 6e-4 * (0.35 + 0.65 * (1.0 - depth * depth)) * exp(-max(how.y - 0.035, 0.0) / 0.01) * (1.0 - s));
  }
  for (int s = 0; s < u_bodyM.y; s++) {
    vec4 st = u_ballSun[i * 3 + s];
    vec3 to = st.xyz - y, E = u_ballE[i * 3 + s].rgb; float d = length(to); vec3 l = to / d;
#ifdef FACES
    // (D1200) The shadow of its rings.
    if (u_ballAir[i].w > 0.0) E *= ringShade(u_ballRing[i].xyz, u_ballRing[i].w, u_ballRingCol[i].w, u_ballAir[i].w, u_ballC[i].w, y, l, asin(min(st.w / d, 1.0)), u_ballC[i].w / wide);
#endif
    // (The red light alone on the eye's squeezed scale, its fourth root, D446.)
    sum += E * (vec3(of3(left, s)) + vec3(2.232, 0.714, 0.201) * sqrt(sqrt(0.448 * max(of3(red, s), 0.0)))) * ballLaw(n, v, l, asin(min(st.w / d, 1.0)), rock);
#ifdef FACES
    if (worn > 0.0) airy += E * (vec3(of3(left, s)) + vec3(2.232, 0.714, 0.201) * sqrt(sqrt(0.448 * max(of3(red, s), 0.0)))) * airyLaw(skin, u_ballDeep[i].rgb, n, v, l, asin(min(st.w / d, 1.0)));
#endif
    // (The air at its edge with the star behind it: light scattered on, nearly straight. Past its day's edge only air so high
    // that the star still shines there: half the square of the way past, in radii, against the haze's height, 0.0008 of them.)
    float c = dot(rd, l), past = max(-dot(n, l), 0.0);
    rim += E * (edge * 0.3916 / (4.0 * PI * pow(max(1.6084 - 1.56 * c, 0.01), 1.5)) * exp(-past * past / 0.0016));
  }
#ifdef FACES
  vec3 dark = u_ballLampE[i].rgb * ballLaw(n, v, u_ballLamp[i].xyz, u_ballLamp[i].w, rock);
  sum = (sum + dark) * u_ballCol[i].rgb;
  // (On the matt ground of a map by the plain law of a matt ball: two thirds of a cloudy one's.)
  if (worn > 0.0) sum = mix(sum, airy + dark * skin * 0.667, worn);
  return sum + rim * vec3(1.0, 0.86, 0.7);
#else
  sum += u_ballLampE[i].rgb * ballLaw(n, v, u_ballLamp[i].xyz, u_ballLamp[i].w, rock);
  return sum * u_ballCol[i].rgb + rim * vec3(1.0, 0.86, 0.7);
#endif
}
#ifdef FACES
void lay(vec4 seen, bool before) { if (before) g_near += (1.0 - g_near.a) * seen; else g_far += (1.0 - g_far.a) * seen; }
#endif
// The balls a ray meets, before what else it meets (h): the nearest two, found first and shaded after; their edges soft over a dot.
void ballsAt(Hit h, vec3 rd) {
  float dotAng = 2.0 * u_tanHalf / u_res.x, mid = dot(u_pC, rd), b1 = FAR, b2 = FAR;
  int i1 = -1, i2 = -1;
#ifdef FACES
  // (D1200) ...and the nearest two crossings of rings round balls: each laid where it lies among the balls.
  float r1 = FAR, r2 = FAR; int j1 = -1, j2 = -1;
#endif
  for (int i = 0; i < u_bodyN.x; i++) {
#ifdef FACES
    if (u_ballAir[i].w > 0.0) {
      vec3 x; float w, t = ringsAlong(i, rd, dotAng, x, w), d = length(x), R1 = u_ballC[i].w;
      if (t > 0.0 && t < h.tO && d + 0.5 * w > u_ballRing[i].w * R1 && d - 0.5 * w < u_ballRingCol[i].w * R1) {
        if (t < r1) { r2 = r1; j2 = j1; r1 = t; j1 = i; } else if (t < r2) { r2 = t; j2 = i; }
      }
    }
    vec3 c = u_ballC[i].xyz; float R = u_ballC[i].w, b = dot(c, rd), reach = R * (1.0 + u_ballTo[3 * i + 2].w) + dotAng * b;
#else
    vec3 c = u_ballC[i].xyz; float R = u_ballC[i].w, b = dot(c, rd), reach = R + dotAng * b;
#endif
    vec3 q = b * rd - c;
    if (b <= 0.0 || b - R > h.tO || dot(q, q) > reach * reach) continue;
    if (b < b1) { b2 = b1; i2 = i1; b1 = b; i1 = i; } else if (b < b2) { b2 = b; i2 = i; }
  }
#ifdef FACES
  vec4 s1 = j1 < 0 ? vec4(0.0) : ringsSeen(j1, rd, dotAng), s2 = j2 < 0 ? vec4(0.0) : ringsSeen(j2, rd, dotAng);
#endif
  for (int k = 0; k < 2; k++) {
    int i = k == 0 ? i1 : i2;
    if (i < 0) break;
    vec3 c = u_ballC[i].xyz; float R = u_ballC[i].w, b = dot(c, rd), px = dotAng * b;
#ifdef FACES
    if (r1 < b) { lay(s1, r1 < mid); r1 = FAR; }
    if (r2 < b) { lay(s2, r2 < mid); r2 = FAR; }
#endif
    vec3 q = b * rd - c; float miss = length(q), high = u_ballAir[i].x * R, over = max(high, px);
    float a = clamp((R - miss) / px + 0.5, 0.0, 1.0) * u_ballAir[i].y;
    // (On the last dot of its edge its skin is read at the edge. The rim, thinner than a dot mostly, is spread over it, its light kept.)
    vec3 y = miss >= R ? q * (R / miss) : q - sqrt(R * R - miss * miss) * rd;
#ifdef FACES
    // (D1168) Its world's own picture in its place, as much of it as has come: on the last dot of its edge read at the edge; and
    // past the edge its air, light alone.
    float own = u_ballTurn[3 * i + 2].w;
    vec3 L = own < 1.0 ? shadeBall(i, y, rd, high > 0.0 ? exp(-max(R - miss, 0.0) / over) * min(high / over, 1.0) : 0.0, R / px) : vec3(0.0);
    if (own > 0.0) L = mix(L, ballPicture(i, miss > R - 0.5 * px ? normalize(c + q * ((R - 0.5 * px) / miss)) : rd), own);
    vec4 seen = vec4(L * a, a);
    if (own > 0.0 && miss > R - 0.5 * px && miss < R * (1.0 + u_ballTo[3 * i + 2].w)) seen.rgb += own * u_ballAir[i].y * clamp((miss - R) / px + 0.5, 0.0, 1.0) * ballPicture(i, rd);
#else
    vec4 seen = vec4(shadeBall(i, y, rd, high > 0.0 ? exp(-max(R - miss, 0.0) / over) * min(high / over, 1.0) : 0.0) * a, a);
#endif
    if (b < mid) g_near += (1.0 - g_near.a) * seen; else g_far += (1.0 - g_far.a) * seen;
    if (a > 0.999) break;
  }
#ifdef FACES
  if (r1 < FAR) lay(s1, r1 < mid);
  if (r2 < FAR) lay(s2, r2 < mid);
#endif
}
#endif
#ifdef DEEP
#ifdef BALLS
vec2 g_deep = vec2(0.0);   // (D1135) How much the clouds with height hide here, and how thick they are.
#endif
// (D1081) What is seen along the eye's line through clouds with height, over Lb (what lies behind them). tcH, cpH:
// where the line meets the high sheet's height (sphere's answers); foot: a dot of the screen there (km). On the move
// (a quick picture) the cloud is not lit here but handed back, to be lit once with the cloud as from afar: xQ where
// it stands, inQ how much it hides, how thick it is, how its top leans toward the star. (D1088: its shapes are those of
// the picture at rest but for the two smallest lumps, so that nothing changes its form when the eye comes to rest.)
vec3 cloudsDeep(Hit h, vec3 rd, vec3 l, vec3 Lb, vec2 tcH, vec3 cpH, float foot, out vec3 xQ, out vec3 inQ) {
  float zh = cloudHighKm(), zb = cloudBaseKm(), Rh = u_Rg + zh;
  bool sharp = u_cloudFine > 0.75;
  xQ = vec3(0.0); inQ = vec3(0.0);
  // From where the line enters the clouds' heights (xa) to where it leaves them: at the low cloud's base, or out
  // through the top again (at the planet's edge), or at what it meets.
  vec3 xa = cpH - sqrt(max(0.0, Rh * Rh - dot(cpH, cpH))) * rd, na = normalize(xa);
  vec3 cpB; vec2 tb = sphere(u_pC, rd, u_Rg + zb, cpB);
  vec3 d = (min(tb.x > 0.0 ? tb.x : tcH.y, h.tO) - tcH.x) * rd;
  // (The picture's place along the line: between its ends'. The line is short against the planet.)
  vec2 uva = lonlatUV(u_pFrame * na), uvz = lonlatUV(u_pFrame * normalize(xa + d));
  uvz.x -= floor(uvz.x - uva.x + 0.5);
  // (On the move the picture is read at whole levels of its fineness, which costs the card less.)
  float cosv = abs(dot(rd, na)), footV = foot / sqrt(max(cosv, 0.05)), lodS = sharp ? cloudLod(foot) : floor(cloudLod(foot) + 0.5);
  // The high sheet, where the line entered (read a little softly: a sheet's edge is no step): thick and thin in soft
  // lumps of three sizes, and drawn out in strands along the wind (by lot across the wind's lines, of three widths,
  // some five km the widest), which also fray its thin edge; a veil one sees through where it is thin. (Counted from
  // the picture's last trace: cut off there, a veil ended over open sea in a faint line. D1089.)
  float sheet = max(0.0, cloudSaid(uva, sharp ? lodS + 0.7 : lodS + 1.0).z - 0.003);
  vec4 wa = vec4(0.0, 0.0, -1.0, 0.0);
  if (sheet > 0.0) {
    float sF = 2.5 * u_cloudH, w = 1.0 - smoothstep(0.3, 0.6, footV / sF);
    if (w > 0.0) {
      vec3 bq = u_pFrame * na * (u_Rg / sF);
      float soft = 2.4 * cloudSoft(bq + 3.7), strand = 0.0, wander = 0.5 * soft;
      if (3.1 * footV < 0.5 * sF) soft += 1.4 * (1.0 - smoothstep(0.25, 0.5, 3.1 * footV / sF)) * cloudSoft(bq.yzx * 3.1 + 9.1);
      if (9.6 * footV < 0.5 * sF) soft += 0.9 * (1.0 - smoothstep(0.25, 0.5, 9.6 * footV / sF)) * cloudSoft(bq.zxy * 9.6 + 5.3);
      // (On the move the strands are given up sooner, while they are still some dots wide: reading the wind's lines costs more
      // than all else of the sheet.)
      float shown = sharp ? step(footV, 0.42 * u_cloudH) : 1.0 - smoothstep(0.1, 0.2, footV / u_cloudH);
      if (shown > 0.0) wa = cloudWind(uva);
      float along = shown * smoothstep(1.0, 3.0, wa.z);
      if (along > 0.01) {
        float round = ${FLOW_ROUND.toFixed(1)} * highTexel() / max(wa.z, 0.5), e = clamp(log2(round / (0.6 * u_cloudH)), 0.0, 9.0), k0 = floor(e), m0 = exp2(k0), f = e - k0;
        // (A strand shows once it is some dots wide, wanders with the largest soft lumps, and comes and goes along its
        // length. Each width wanders by itself as far: else the strands do not meet where their count doubles with the
        // wind's speed, and a thick sheet had a crack along that line. Wandering with the small lumps too, their edges
        // were torn like foil. D1086.)
        float u = wa.x * m0, fw = footV * m0 / round;
        if (fw < 0.35) strand = (1.0 - f) * (1.0 - smoothstep(0.15, 0.35, fw)) * cloudStrand(u + wander, m0);
        if (fw < 0.175) strand += (0.6 * (1.0 - f) + f) * (1.0 - smoothstep(0.15, 0.35, 2.0 * fw)) * cloudStrand(2.0 * u + wander, 2.0 * m0);
        if (fw < 0.0875) strand += 0.6 * f * (1.0 - smoothstep(0.15, 0.35, 4.0 * fw)) * cloudStrand(4.0 * u + wander, 4.0 * m0);
        strand *= along * smoothstep(-1.2, 0.6, soft);
      }
      // (A thin sheet is patchy, a thick one even.)
      sheet = max(0.0, sheet * (1.0 + w * (mix(0.6, 0.2, min(1.0, sheet)) * soft + 0.45 * strand)));
    }
  }
  float gsx = dFdx(sheet), gsy = dFdy(sheet);
  // (How much the sheet hides. A thick one hides all that is under it, a storm's shield, an anvil: nothing under it is
  // reckoned. A thin one is a veil.)
  float c = clamp(sheet, 0.0, 0.999), aS = sheet > 0.0 ? min(1.0, (1.0 - pow(1.0 - c, 2.2 / max(cosv, 0.12))) / 0.985) : 0.0;
  // How high the low cloud's top stands where the line goes under it. Looking down: where the line leaves. Looking
  // along: eight steps down the line, each asking the picture (as coarsely as the steps are long) how high the top
  // stands under it; where the line first goes under a top, the place between the two steps (so a tower stands
  // before what lies behind it).
  float ra2 = dot(xa, xa), xd = dot(xa, d), dd = max(dot(d, d), 1e-9), run = sqrt(dd * max(1.0 - cosv * cosv, 0.0));
  float sHit = -1.0;
  vec4 saidZ = vec4(0.0);
  if (aS < 1.0) {
    if (sharp && run > 1.5 * highTexel()) {
      float lodM = ceil(max(lodS, cloudLod(run / 8.0))), sPrev = 0.0, dPrev = zh - cloudTopKm(cloudSaid(uva, lodM));
      for (int i = 1; i <= 8; i++) {
        float sI = float(i) / 8.0;
        float dv = sqrt(ra2 + 2.0 * sI * xd + sI * sI * dd) - u_Rg - cloudTopKm(cloudSaid(mix(uva, uvz, sI), lodM));
        if (sHit < 0.0 && dv <= 0.0) sHit = mix(sPrev, sI, clamp(dPrev / max(dPrev - dv, 1e-6), 0.0, 1.0));
        sPrev = sI; dPrev = dv;
      }
    } else {
      saidZ = cloudSaid(uvz, lodS);
      if (saidZ.x > 0.003) sHit = 1.0;
    }
  }
  // The low cloud there. (Its lumps stand at their own heights under the top the picture says: read where the line
  // is at the height of their middle.)
  vec3 low = vec3(0.0, zb, 0.0), slope = vec3(0.0), nh = na;
  float topH = zb;
  if (sHit >= 0.0) {
    float rTop = sqrt(ra2 + 2.0 * sHit * xd + sHit * sHit * dd), rMid = u_Rg + zb + 0.6 * max(rTop - u_Rg - zb, 0.0);
    float disc = xd * xd - dd * (ra2 - rMid * rMid), sAt = clamp(disc > 0.0 ? (-xd - sqrt(disc)) / dd : -xd / dd, sHit, 1.0);
    vec2 uvh = mix(uva, uvz, sAt);
    nh = normalize(xa + sAt * d);
    // (On the move: what the picture said where the line leaves, read once; and the wind the sheet over it has read.)
    vec4 saidH = sharp ? cloudSaid(uvh, lodS) : saidZ;
    if (sharp || wa.z < 0.0) wa = cloudWindFor(uvh, saidH.y, footV);
    low = cloudLow(u_pFrame * nh, saidH, wa, footV, sharp ? 5 : 3, slope);
    topH = saidH.w * zh;
  }
  vec3 col = Lb, xt = nh * (u_Rg + low.y);
  float tiltL = 0.0;
  if (low.x > 0.0) {
    // (Lit by its own slope: toward the star its bright side, away from it its shaded side.)
    vec3 sl = slope * u_pFrame;
    sl -= dot(sl, nh) * nh;
    sl *= min(1.0, 2.5 / max(length(sl), 1e-6));
    tiltL = dot(normalize(nh - sl), l) - dot(nh, l);
    // (In the shadow of the high sheet and of taller cloud toward the star: taller than the picture says the cloud
    // stands here, so that no lump is shaded by the top of its own cloud; its own shape shades it by its slope.)
    if (sharp) {
      float lit = u_cloudShadow > 0.0 ? mix(1.0, cloudLit(xt, l, max(low.y, topH), footV), min(1.0, 2.0 * u_cloudShadow)) : 1.0;
      col = mix(col, shadeCloud(xt, rd, l, low.z, tiltL, 1.0, lit), low.x);
#ifdef SUNS
      col += low.x * cloudSuns(xt, rd, low.z, normalize(nh - sl), 1.0, 1);
#endif
#ifdef BALLS
      g_deep = vec2(low.x, low.z);
#endif
    }
  }
  float tilt = 0.0;
  if (aS > 0.0) {
    vec3 px = dFdx(xa), py = dFdy(xa), ax = cross(py, na), ay = cross(na, px);
    float det = dot(px, ax);
    if (abs(det) > 1e-9) {
      // (The thicker, the flatter its top.)
      vec3 sl = (gsx * ax + gsy * ay) / det * (0.35 * u_cloudH * mix(1.0, 0.3, smoothstep(0.3, 1.0, sheet)));
      sl *= min(1.0, 1.5 / max(length(sl), 1e-6));
      tilt = dot(normalize(na - sl), l) - dot(na, l);
    }
  }
  if (!sharp) {
    // (On the move the low cloud and the sheet are one cloud, where the more of the two stands.)
    float aL = low.x * (1.0 - aS), a = aS + aL;
    if (a > 0.0) { xQ = aS > aL ? xa : xt; inQ = vec3(a, (aS * (0.6 + 0.4 * c) + aL * low.z) / a, (aS * tilt + aL * tiltL) / a); }
  } else if (aS > 0.0) {
    col = mix(col, shadeCloud(xa, rd, l, 0.6 + 0.4 * c, tilt, 1.0, 1.0), aS);
#ifdef SUNS
    col += aS * cloudSuns(xa, rd, 0.6 + 0.4 * c, na, 1.0, 1);
#endif
#ifdef BALLS
    g_deep = vec2(aS + g_deep.x * (1.0 - aS), mix(g_deep.y, 0.6 + 0.4 * c, aS));
#endif
  }
  return col;
}
#endif
vec3 lightOf(Hit h, vec3 rd) {
  vec3 l = normalize(u_sP);
  vec3 Lb;
  float cloudOver = 0.0;
#ifdef BALLS
  // (D1135) What the neighbours' shadows leave of each sun's light here: on the ground, or on the cloud before the sky.
  if (u_bodyN.z > 0) {
    float Rk = u_Rg + (h.what == 1 ? 0.0 : u_cloudH), k2 = Rk * Rk - dot(h.cpG, h.cpG);
    if (k2 > 0.0) g_kept = keptOn(h.cpG - sqrt(k2) * rd, u_bodyN.z);
  }
#endif
#ifdef SHADES
  // (D1220) The land's shadows: a picture of half the size that stands under the stars' own in theirs.
  if (u_shades.z > 0.5 && h.what == 1) {
    vec4 s = textureLod(u_starPts, (clamp(gl_FragCoord.xy * 0.5, vec2(0.5), u_shades.xy - 0.5) + vec2(0.0, u_shades.z)) / vec2(textureSize(u_starPts, 0)), 0.0);
    g_shade = s.rgb; g_high = s.a;
  }
#endif
#ifdef TOWNS
  if (u_towns > 0.5 && h.what == 1) g_towns = texelFetch(u_starPts, ivec2(gl_FragCoord.xy), 0);
#endif
  if (h.what == 1) Lb = shadeGround(h.cpG - sqrt(max(0.0, u_Rg * u_Rg - dot(h.cpG, h.cpG))) * rd, rd, l, cloudOver);
#ifdef MOON
  else if (h.what == 2) Lb = shadeMoon(h.cpM - sqrt(max(0.0, u_Rm * u_Rm - dot(h.cpM, h.cpM))) * rd, rd);
#endif
#ifdef SUNS
  else if (h.what >= 3) { float Rf = u_faceC[h.what - 3].w; Lb = shadeFace(h.what - 3, h.cpS - sqrt(max(0.0, Rf * Rf - dot(h.cpS, h.cpS))) * rd, rd); }
#else
  else if (h.what == 3) Lb = shadeSun(h.cpS - sqrt(max(0.0, u_Rs * u_Rs - dot(h.cpS, h.cpS))) * rd, rd);
#endif
  else {
    Lb = background(rd);
    // (The stars as points, where nothing stands before the sky.)
#ifdef SUNS
    if (u_hasStarPts > 0.5) { vec3 pts = texelFetch(u_starPts, ivec2(gl_FragCoord.xy), 0).rgb * u_starGain * g_seen; Lb += pts; g_sky += pts; }
#else
    if (u_hasStarPts > 0.5) { vec3 pts = texelFetch(u_starPts, ivec2(gl_FragCoord.xy), 0).rgb * u_starGain * starsSeen(rd); Lb += pts; g_sky += pts; }
#endif
#ifdef BALLS
    // (D1135) The balls farther off than the world is, before the sky.
    Lb = g_far.rgb + (1.0 - g_far.a) * Lb; g_sky *= 1.0 - g_far.a;
#endif
  }
#ifdef RINGS
  // Rings (between the camera and whatever is behind them): here those seen through the air (at the limb); those in
  // front of it are laid over the air after (D447: else the haze of the limb hid them where they cross the planet).
  float tr; vec4 ring = ringAt(h, rd, l, tr);
#ifdef RING_ONCE
  g_ring = ring; g_ringAt = tr;
#endif
  if (ring.a > 0.0 && !(inAir(h) && tr < h.ta.x)) { Lb = mix(Lb, ring.rgb, ring.a); g_sky *= 1.0 - ring.a; }
#endif
#ifdef CLOUDS
  // Clouds over the ground (and over space, at the limb). (D1060: none where a world with pictures has no clouds'
  // picture: an invented planet without weather, a look without clouds.)
  if (u_atmo > 0.5 && u_cloudGain > 0.0 && (u_hasClouds > 0.5 || u_cloudCover > 0.0 || !(u_kind == 0 || u_kind == 5))) {
#ifdef DEEP
    // (D1081) How far the clouds have height here: by a dot of the screen where the eye's line enters their heights.
    vec3 Lb0 = Lb, cpH = vec3(0.0); vec2 tcH = vec2(-1.0);
    float deep = 0.0, footH = 0.0;
    if ((u_kind == 0 || u_kind == 5) && u_hasClouds > 0.5) {
      tcH = sphere(u_pC, rd, u_Rg + cloudHighKm(), cpH);
      footH = tcH.x * 2.0 * u_tanHalf / u_res.y;
      if (tcH.x > 0.0 && tcH.x < h.tO) deep = cloudDeepAt(footH);
    }
    // (D1082) On the move, where the cloud as from afar and the cloud with height meet, the two are blended before
    // they are lit, each by how much it hides, and lit once (xO, inO: the cloud as from afar, as cloudsDeep hands its
    // own back).
    bool one = deep > 0.0 && u_cloudFine < 0.75;
    vec3 xO = vec3(0.0), inO = vec3(0.0);
#endif
    vec3 cpC2; vec2 tc = sphere(u_pC, rd, u_Rg + u_cloudH, cpC2);
    float hides = 0.0;
#ifdef DEEP
    if (deep < 1.0) {
#endif
    if (tc.x > 0.0 && tc.x < h.tO) {
      vec3 xc = cpC2 - sqrt(max(0.0, (u_Rg + u_cloudH) * (u_Rg + u_cloudH) - dot(cpC2, cpC2))) * rd;
      float c = h.what == 1 && cloudOver >= 0.0 ? cloudOver : cloudAt(u_pFrame * normalize(xc));
      float tilt = 0.0, foot = tc.x * 2.0 * u_tanHalf / u_res.y;
      // (D1060, D1061) An invented planet's weather, and any cloud close in: read where the eye's line meets the
      // clouds' height (they stand over the ground), with their fine shapes, and lit by their own slopes (the
      // thicker the cloud the higher its top: toward the star its lit side, away from it its shaded side).
      // (The fine shapes read no picture and are alone in their branch, as for the shadow.) (D1081, D1087: not where the
      // clouds close in have height, below: the two do not go together.)
      bool own = (u_kind == 0 || u_kind == 5) && u_hasClouds > 0.5 && (u_cloudMade > 0.5 || cloudNear(foot) > 0.0);
      vec3 bc = u_pFrame * normalize(xc);
      vec2 ck = vec2(0.0);
      if (own) ck = cloudKindAt(bc);
      float cf = ck.x;
#ifndef DEEP
      if (own && cf > 0.0 && cloudNear(foot) > 0.0) cf = cloudFine(bc, cf, ck.y, foot);
#endif
      vec3 nc = normalize(xc), px = dFdx(xc), py = dFdy(xc), ax = cross(py, nc), ay = cross(nc, px);
      float gx = dFdx(cf), gy = dFdy(cf), det = dot(px, ax);
#ifdef SUNS
      vec3 nm = nc;
#endif
      if (own) {
        c = cf;
        if (abs(det) > 1e-9) {
          vec3 slope = (gx * ax + gy * ay) / det * mix(mix(3.0, 7.0, min(1.0, ck.y * 2.0)), 1.2, max(0.0, ck.y * 2.0 - 1.0));
          slope *= min(1.0, 1.5 / max(length(slope), 1e-6)) * (u_cloudMade > 0.5 ? 1.0 : cloudNear(foot));
          tilt = dot(normalize(nc - slope), l) - dot(nc, l);
#ifdef SUNS
          nm = normalize(nc - slope);
#endif
        }
      }
      float cosv = abs(dot(rd, normalize(xc)));
      float a = 1.0 - pow(1.0 - clamp(c, 0.0, 0.999), 1.0 / max(cosv, 0.12));
#ifdef BALLS
      g_veil = vec2(a, c);
#endif
#ifdef DEEP
      if (one) { xO = xc; inO = vec3(a, c, tilt); } else
#endif
#ifdef SUNS
      Lb = mix(Lb, cloudSuns(xc, rd, c, nm, 0.0, 0) + vec3(0.85) / PI * u_sunE * u_fill * 0.6, a);
#else
      Lb = mix(Lb, shadeCloud(xc, rd, l, c, tilt, 0.0, 1.0), a);
#endif
      hides = a;
    }
#ifdef DEEP
    }
    // (D1081) Close in: clouds with height.
    if (deep > 0.0) {
      vec3 xQ, inQ;
      vec3 Ld = cloudsDeep(h, rd, l, Lb0, tcH, cpH, footH, xQ, inQ);
      if (one) {
        float wO = inO.x * (1.0 - deep), wN = inQ.x * deep, a1 = wO + wN;
        hides = a1;
        if (a1 > 0.0) Lb = mix(Lb0, shadeCloud((wO * xO + wN * xQ) / a1, rd, l, (wO * inO.y + wN * inQ.y) / a1, (wO * inO.z + wN * inQ.z) / a1, wN / a1, 1.0), a1);
#ifdef SUNS
        if (a1 > 0.0) { vec3 xm = (wO * xO + wN * xQ) / a1; Lb += a1 * cloudSuns(xm, rd, (wO * inO.y + wN * inQ.y) / a1, normalize(xm), wN / a1, 1); }
#endif
#ifdef BALLS
        g_deep = inQ.xy;
#endif
      } else { Lb = mix(Lb, Ld, deep); hides = mix(hides, inQ.x, deep); }
#ifdef BALLS
      g_veil = vec2(mix(g_veil.x, g_deep.x, deep), (g_veil.x * g_veil.y * (1.0 - deep) + g_deep.x * g_deep.y * deep) / max(mix(g_veil.x, g_deep.x, deep), 1e-6));
#endif
    }
#endif
    g_sky *= 1.0 - hides;
  }
#endif
#ifdef BALLS
  // (D1135) The light of its neighbours and its rings, on all that is seen of the world here.
  if ((u_bodyM.x > 0 || u_bodyM.z > 0) && (h.what == 1 || g_veil.x > 0.0)) {
    float Rk = u_Rg + (h.what == 1 ? 0.0 : u_cloudH);
    Lb += nightLight(normalize(h.cpG - sqrt(max(Rk * Rk - dot(h.cpG, h.cpG), 0.0)) * rd), rd);
  }
#endif
  return Lb;
}
`;

export interface SceneOptions {
  /** The made-up worlds' surfaces (G4): every frame is drawn by the program that holds everything (`all`). */
  madeUp?: boolean;
}

/**
 * (D1007) The scene's two programs are made by kind of world, from this one source with its switches: each holds the
 * parts its worlds draw and no others. So each reads fewer of the 16 pictures a program may read (D437), the card
 * prepares it sooner, and a part added for one kind of world costs the others nothing.
 *
 *   earth     the Earth: its Moon (and the Sun's corona where the Moon hides it), city lights, clouds, relief and
 *             seas, the map laid over it, the Sun's photograph;
 *   planet    a real planet: its one picture, its ring, the Sun's photograph;
 *   invented  a project's invented planet: its relief and seas, the map laid over it, rings, its star's face by rule;
 *   hot       (D1008) an invented planet whose ground is hot enough to glow: the same, with its heat's two pictures;
 *   all       everything at once (with the made-up worlds of G4 and the sharper picture of one place, which nothing
 *             else holds): for a frame that asks for one of those.
 * (D1083) And three twins, each its kind with the clouds' height (the part `DEEP`): `inventedDeep`, `hotDeep`,
 * `allDeep`. That part takes the card long to prepare (Direct3D: three times a kind's own programs), so no kind holds
 * it: a twin is given to the card when a frame first comes close enough to want it, and draws once the card has it.
 * (D1087: and once its own picture of the clouds is made. `allDeep`, the kit's alone, is without the sharper picture of one
 * place: with it, it would read a 17th.)
 * (D1120) And `inventedSuns`, `hotSuns` (with their twins): an invented planet with two suns or more (the part `SUNS`: the
 * light of up to three and the faces of up to five, each by the same lines, in place of the one star's). Made only for a
 * world that has them: a world of one star is drawn by its kind's own programs, which hold none of it.
 * (D1135) And each with the bodies round its worlds (the part `BALLS`: moons, the planet a moon goes round, sister worlds; the
 * shadows between them, the light they and the rings give a night): `planetBalls`, `inventedBalls` and on. Made only for a
 * world that has neighbours or rings. (D1168) Those of invented planets hold the part `FACES` too: a neighbour with a map of
 * its own wears it (its face, or that world drawn in full and small): with two pictures more, the last that were free.
 * (D1187) And `cities` with its like: a world of the user's own system that wears the real Earth, an invented planet's
 * drawing with the lights of its cities at night. (Its clouds are the Earth's photograph: no twin with their height.)
 */
export type SceneKind = 'earth' | 'planet' | 'invented' | 'hot' | 'all' | 'inventedDeep' | 'hotDeep' | 'allDeep'
  | 'inventedSuns' | 'hotSuns' | 'inventedSunsDeep' | 'hotSunsDeep'
  | 'planetBalls' | 'inventedBalls' | 'hotBalls' | 'inventedSunsBalls' | 'hotSunsBalls' | 'inventedBallsDeep' | 'hotBallsDeep' | 'inventedSunsBallsDeep' | 'hotSunsBallsDeep'
  | 'cities' | 'citiesSuns' | 'citiesBalls' | 'citiesSunsBalls';
export type ScenePart = 'MOON' | 'LIGHTS' | 'TOWNS' | 'CLOUDS' | 'DEEP' | 'RELIEF' | 'OVERLAY' | 'RINGS' | 'SUN_PHOTO' | 'STAR_FACE' | 'SUNS' | 'DETAIL' | 'MADE_UP' | 'HEAT' | 'BALLS' | 'FACES' | 'SHADES';
export const SCENE_PARTS: Record<SceneKind, ScenePart[]> = {
  earth: ['MOON', 'LIGHTS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'SUN_PHOTO'],
  planet: ['RINGS', 'SUN_PHOTO'],
  invented: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE'],
  hot: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'HEAT'],
  all: ['MOON', 'LIGHTS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'SUN_PHOTO', 'STAR_FACE', 'DETAIL', 'MADE_UP'],
  inventedDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE'],
  hotDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'HEAT'],
  allDeep: ['MOON', 'LIGHTS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'SUN_PHOTO', 'STAR_FACE', 'MADE_UP'],
  inventedSuns: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS'],
  hotSuns: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS', 'HEAT'],
  inventedSunsDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS'],
  hotSunsDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS', 'HEAT'],
  planetBalls: ['RINGS', 'SUN_PHOTO', 'BALLS'],
  inventedBalls: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'BALLS', 'FACES'],
  hotBalls: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'HEAT', 'BALLS', 'FACES'],
  inventedSunsBalls: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS', 'BALLS', 'FACES'],
  hotSunsBalls: ['TOWNS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS', 'HEAT', 'BALLS', 'FACES'],
  inventedBallsDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'BALLS', 'FACES'],
  hotBallsDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'HEAT', 'BALLS', 'FACES'],
  inventedSunsBallsDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS', 'BALLS', 'FACES'],
  hotSunsBallsDeep: ['TOWNS', 'CLOUDS', 'DEEP', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS', 'HEAT', 'BALLS', 'FACES'],
  cities: ['LIGHTS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE'],
  citiesSuns: ['LIGHTS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS'],
  citiesBalls: ['LIGHTS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'BALLS', 'FACES'],
  citiesSunsBalls: ['LIGHTS', 'CLOUDS', 'RELIEF', 'SHADES', 'OVERLAY', 'RINGS', 'STAR_FACE', 'SUNS', 'BALLS', 'FACES'],
};
/** (D1135) A kind with the bodies round its worlds (the part `BALLS`): for a world that has neighbours, or rings that light its night. */
export const BALLS_TWIN: Partial<Record<SceneKind, SceneKind>> = { planet: 'planetBalls', invented: 'inventedBalls', hot: 'hotBalls', inventedSuns: 'inventedSunsBalls', hotSuns: 'hotSunsBalls',
  cities: 'citiesBalls', citiesSuns: 'citiesSunsBalls' };
/** (D1135) ...and the other way: the kind without them, which draws until the card has prepared the kind with them. */
export const PLAIN_OF: Partial<Record<SceneKind, SceneKind>> = Object.fromEntries(Object.entries(BALLS_TWIN).map(([plain, balls]) => [balls, plain]));
/** What follows from a kind's parts: the rings asked for once; the first sun's second table read from the list of them all. */
const settled = (kind: SceneKind): string[] => {
  const p = SCENE_PARTS[kind], suns = p.includes('SUNS'), balls = p.includes('BALLS');
  return [...p, ...(p.includes('LIGHTS') || p.includes('TOWNS') ? ['NIGHTS'] : []), ...(p.includes('RINGS') ? ['RING_ONCE'] : []), ...(suns && balls ? ['ONE_TABLE'] : [])];
};
/** (D1083) A kind's twin with the clouds' height (none: the kind's clouds have none). */
export const DEEP_TWIN: Partial<Record<SceneKind, SceneKind>> = { invented: 'inventedDeep', hot: 'hotDeep', all: 'allDeep', inventedSuns: 'inventedSunsDeep', hotSuns: 'hotSunsDeep',
  inventedBalls: 'inventedBallsDeep', hotBalls: 'hotBallsDeep', inventedSunsBalls: 'inventedSunsBallsDeep', hotSunsBalls: 'hotSunsBallsDeep' };
/** The pictures each part reads (the shader's names for them). */
const PART_PICTURES: Record<ScenePart, Slot[]> = {
  MOON: ['u_moonCol', 'u_moonNrm'], LIGHTS: ['u_night'], TOWNS: [], CLOUDS: ['u_clouds'], DEEP: ['u_cloudsHigh'], RELIEF: ['u_nrm'], OVERLAY: ['u_overlay', 'u_ovDetail'],
  RINGS: ['u_ringTex'], SUN_PHOTO: ['u_sunTex'], STAR_FACE: [], SUNS: ['u_msMore'], DETAIL: ['u_detail'], MADE_UP: [], HEAT: ['u_heat', 'u_heatDay'], BALLS: [], FACES: ['u_ballFace', 'u_ballPics'], SHADES: [],
};
/**
 * The pictures a kind of world's programs read, besides the air's two tables, the air's own picture and the stars as
 * points (four more): the renderer binds these, and no others.
 */
export const scenePictures = (kind: SceneKind): Slot[] => ['u_day', 'u_stars', ...SCENE_PARTS[kind].flatMap((p) => PART_PICTURES[p])];

/**
 * A source with its switches settled: the lines between `#ifdef X` (or `#ifndef X`), `#else` and `#endif` are kept or
 * left out by whether X is among `on`. Done here and not by the card, so that the card is given only what it draws,
 * and a program's pictures can be counted from its source (test/globe3d-shaders.test.ts).
 */
export function switched(src: string, on: readonly string[]): string {
  const out: string[] = [], open: boolean[] = [];
  for (const line of src.split('\n')) {
    const m = /^\s*#\s*(ifdef|ifndef|else|endif)\b\s*(\w*)/.exec(line);
    if (!m) { if (open.every(Boolean)) out.push(line); continue; }
    if (m[1] === 'ifdef' || m[1] === 'ifndef') open.push(on.includes(m[2]) === (m[1] === 'ifdef'));
    else if (!open.length) throw new Error(`The globe's shader: #${m[1]} without #ifdef`);
    else if (m[1] === 'else') open[open.length - 1] = !open[open.length - 1];
    else open.pop();
  }
  if (open.length) throw new Error('The globe\'s shader: #ifdef without #endif');
  return out.join('\n');
}

/**
 * The air pass: each pixel's ray through the air, into two pictures (half size while moving): the light the air
 * scatters toward the camera with the ray's lowest height, and how much light gets through with the logarithm of
 * its length in the air. Pixels whose ray misses the air get none and a key that matches no ray in it.
 */
export function airShader(kind: SceneKind = 'all'): string {
  return switched(`#version 300 es
precision highp float;
${SCENE_COMMON}
uniform float u_airScale;
layout(location = 0) out vec4 oS;
layout(location = 1) out vec4 oT;
void main() {
  vec2 p = gl_FragCoord.xy * u_airScale;
  vec3 rd = rayOf(p);
  Hit h = trace(rd);
  vec3 S = vec3(0.0), T = vec3(1.0);
  vec2 key = airKey(h, rd);
  if (inAir(h)) marchAir(h, rd, gl_FragCoord.xy, S, T);
  oS = vec4(S, key.x);
  oT = vec4(T, key.y);
}`, settled(kind));
}

/**
 * The composite pass, at full size: the light of what each ray meets, then the air over it, from the air picture
 * (u_airMode 0: neighbours alike in their keys, weighted as a bilinear lookup; where none is alike, marched for the
 * pixel itself) or marched for every pixel (u_airMode 1: the sharp frame and the reference).
 */
export function compositeShader(kind: SceneKind = 'all'): string {
  return switched(`#version 300 es
precision highp float;
${SCENE_COMMON}
${SHADE_HIT}
uniform highp sampler2DArray u_air;
uniform float u_airScale; uniform int u_airMode;
uniform vec2 u_airSize;
uniform float u_keyH, u_keyL, u_keyMin;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy;
  vec3 rd = rayOf(p);
  Hit h = trace(rd);
#ifdef BALLS
  if (u_bodyN.x > 0) ballsAt(h, rd);
#endif
  vec3 Lb = lightOf(h, rd);
  vec3 S = vec3(0.0), T = vec3(1.0);
  if (inAir(h)) {
    bool march = u_airMode == 1;
    if (!march) {
      vec2 key = airKey(h, rd);
      vec2 q = p / u_airScale - 0.5;
      vec2 base = floor(q), f = q - base;
      ivec2 hi = ivec2(u_airSize) - 1;
      vec3 sS = vec3(0.0), sT = vec3(0.0);
      float sw = 0.0;
      for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
        ivec2 c = clamp(ivec2(base) + ivec2(i, j), ivec2(0), hi);
        vec4 a = texelFetch(u_air, ivec3(c, 0), 0), t = texelFetch(u_air, ivec3(c, 1), 0);
        float wb = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y);
        float dh = (a.a - key.x) / u_keyH, dl = (t.a - key.y) / u_keyL;
        float w = wb * exp(-(dh * dh + dl * dl));
        sS += a.rgb * w; sT += t.rgb * w; sw += w;
      }
      if (sw >= u_keyMin) { S = sS / sw; T = sT / sw; } else march = true;
    }
    if (march) marchAir(h, rd, p, S, T);
  }
#ifdef SUNS
  // (D1120) The face of one of several suns, held as one star's (below). And the glow along a large sun's edge
  // (background: a tenth and three hundredths of its face's light just past it) lies over the face too: its rim, the
  // darkest of it, is no darker than the sky beside it.
  if (h.what >= 3) {
    int k = h.what - 3;
    vec3 lv = u_faceL[k].rgb * T;
    float level = max(lv.r, max(lv.g, lv.b)), most = u_faceL[k].w;
    if (most > 0.0 && level > most) Lb *= most / level;
    Lb += 0.13 * u_faceH[k].rgb;
  }
#else
  // (D1001) The star's face, held where its shapes show: by how bright it is here through the air.
  if (h.what == 3 && u_sunCap > 0.0) {
    vec3 lv = u_sunL * T;
    float level = max(lv.r, max(lv.g, lv.b));
    if (level > u_sunCap) Lb *= u_sunCap / level;
  }
#endif
#ifdef BALLS
  // (D1135) A ball before a sun's face; and those nearer than the world, over it, its air and its rings.
  if (h.what >= 3) Lb = g_far.rgb + (1.0 - g_far.a) * Lb;
#endif
  vec3 col = S + T * Lb;
  // (D1223) No star is seen through lit air: they fade where the air before them is as bright as some thousandths of white ground under the star, and are gone in the day's
  // blue edge (near the ground they stood in it). The upper air's own faint light (at most some 560 km of it lie on a line of sight, on the Earth) hides none.
  if (h.what == 0 && inAir(h)) {
    const vec3 seen = vec3(0.2126, 0.7152, 0.0722);
    float veil = max(dot(S - u_airglow * 9.0 * sqrt(u_Rg), seen), 0.0) * PI / max(dot(u_sunE, seen) * ${STARS_LOST.toFixed(4)}, 1e-9), lost = veil * veil / (1.0 + veil * veil);
    col -= lost * T * g_sky; g_sky *= 1.0 - lost;
  }
#ifdef RINGS
  // (D447) Rings in front of the air, over it.
#ifdef RING_ONCE
  if (inAir(h) && g_ring.a > 0.0 && g_ringAt < h.ta.x) col = mix(col, g_ring.rgb, g_ring.a);
#else
  if (inAir(h)) { float tr; vec4 ring = ringAt(h, rd, normalize(u_sP), tr); if (ring.a > 0.0 && tr < h.ta.x) col = mix(col, ring.rgb, ring.a); }
#endif
#endif
#ifdef BALLS
  col = g_near.rgb + (1.0 - g_near.a) * col; g_sky *= 1.0 - g_near.a;
#endif
  // (D1001) Held within what the picture's numbers hold (half floats, to 65,504), its colour kept.
  float top = max(col.r, max(col.g, col.b));
  if (top > 60000.0) col *= 60000.0 / top;
  // (D1001) Beside the colour, for the eye's meter: how bright what is lit here is (the sky's own stars left out),
  // 1,024 times over so that the dark keeps its figures.
  float lit = max(dot(col - T * g_sky, vec3(0.2126, 0.7152, 0.0722)), 0.0);
#ifdef HEAT
  // (D1008) The eye before glowing ground takes its light as a day's, not as the dark's (light.ts glowSeen): the
  // meter is told less of a dot's light by the glow's share of it (the glow through the air, and about half of what
  // the air took of it, scattered on).
  float glowShare = clamp(dot(g_glow * (T + 0.5 * (1.0 - T)), vec3(0.2126, 0.7152, 0.0722)) / max(lit, 1e-30), 0.0, 1.0);
  lit *= ${GLOW_READ.toFixed(4)} / mix(${GLOW_READ.toFixed(4)}, max(u_heatSeen, ${GLOW_READ.toFixed(4)}), glowShare);
#endif
  o = vec4(col, min(lit * 1024.0, 60000.0));
}`, settled(kind));
}

// ---------------------------------------------------------------- the shadows the land throws (D1220)
/**
 * How much of each sun's light the land in between leaves the ground (one number a sun, three at most), from the planet's own
 * heights: from the place a dot shows toward the sun, over a circle round the planet, how high the land stands against it.
 * Drawn at half the picture's size beside the stars' picture (`starLayer`: under it), for the scene to read there: so the scene's
 * programs, which are full, need no picture more. The fourth number: how high the ground stands (km), as far as that counts.
 * Only at a low star (u_low: how high it stands, the sine, where the shadows begin to go, and are gone) and where a dot is no
 * wider than the land's shapes (u_far, km): nothing of it at noon nor from far off.
 */
export const SHADES_FS = `#version 300 es
precision highp float;
uniform highp sampler2D u_high;            // the heights over the sea (km), with their smaller copies
uniform vec3 u_right, u_up, u_fwd, u_pC; uniform mat3 u_pFrame;
uniform vec2 u_res, u_jit, u_low, u_far; uniform float u_tanHalf, u_Rg, u_top;   // (u_top: the row this picture begins at)
uniform int u_sunN, u_paces, u_looks;
uniform vec4 u_sunP[3];                    // to each sun, and how wide it is (its radius, radians)
uniform vec4 u_land;                       // one dot of the heights (km), the highest land (km), how much steeper it is drawn: close by, far off
uniform vec3 u_pace;                       // the first stride (in dots of the heights), and at least which share of the way come so far; how many times as high the land stands
out vec4 o;
const float PI = 3.14159265358979;
${SPHERE}
${RAY}
float highAt(vec3 b, float lod) { return textureLod(u_high, vec2(atan(b.y, b.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(b.z, -1.0, 1.0)) / PI), lod).r; }
// How high the land d km on toward a sun stands against a place (as a slope: b0 where it is, to the way there, h0 how high it lies), and how high any land there could.
float steeper(float d) { return mix(u_land.w, u_land.z, exp(-d / (4.0 * u_land.x))); }
float against(vec3 b0, vec3 to, float h0, float d, float lod) { float a = d / u_Rg; return (highAt(b0 * cos(a) + to * sin(a), lod) - h0) * steeper(d) / d - 0.5 * a; }
void main() {
  vec3 rd = rayOf((gl_FragCoord.xy - vec2(0.0, u_top)) * 2.0), cp;
  vec2 t = sphere(u_pC, rd, u_Rg, cp);
  o = vec4(1.0, 1.0, 1.0, 0.0);
  if (t.x <= 0.0) return;
  float foot = t.x * 2.0 * u_tanHalf / u_res.x, seen = 1.0 - smoothstep(u_far.x, u_far.y, foot);
  if (seen <= 0.0) return;
  vec3 n = normalize(cp - sqrt(max(0.0, u_Rg * u_Rg - dot(cp, cp))) * rd), b0 = u_pFrame * n;
  float lod0 = log2(max(2.0 * foot / u_land.x, 1.0)), h0 = highAt(b0, lod0), counts = 0.0;
  for (int s = 0; s < u_sunN; s++) {
    vec3 l = u_sunP[s].xyz;
    float m = dot(n, l), low = seen * (1.0 - smoothstep(u_low.x, u_low.y, m));
    if (low <= 0.0 || m < -0.07) continue;
    counts = max(counts, low);
    // The sun's height and the land's, as slopes.
    float flat2 = sqrt(max(1.0 - m * m, 1e-6)), sun = m / flat2, wide = max(u_sunP[s].w, 0.005) / (flat2 * flat2), most = -1.0, by = 1.0;
    vec3 to = u_pFrame * ((l - m * n) / flat2);
    // Strides of a dot of the heights, farther out longer, until nothing beyond can stand higher.
    float stride = u_pace.x * max(u_land.x, 2.0 * foot), d = stride, round = stride;
    for (int i = 0; i < u_paces; i++) {
      float high = against(b0, to, h0, d, max(log2(0.7 * stride / u_land.x), lod0));
      if (high > most) { most = high; by = d; round = stride; }
      if ((u_land.y - h0) * steeper(d) / d - 0.5 * d / u_Rg < max(most, sun - max(wide, 0.5 * sun * u_land.x / d))) break;
      stride = max(stride, u_pace.y * d); d += stride;
    }
    // The edge as soft as the star is wide, and at least as the heights are: half a dot of them to either side. Where it may lie, a closer look round
    // the highest place, for the crest that lies between two strides (without it a shadow's end was bitten in steps).
    wide = max(wide, 0.5 * max(sun, 0.0) * u_land.x / by);
    if (most < sun + wide && most > sun - 0.4 * abs(sun) - wide) for (int i = 0; i < u_looks; i++) {
      round *= 0.5;
      float lod = max(log2(1.4 * round / u_land.x), lod0), back = by - round, on = by + round, hb = against(b0, to, h0, back, lod), ho = against(b0, to, h0, on, lod);
      if (hb > most) { most = hb; by = back; }
      if (ho > most) { most = ho; by = on; }
    }
    float left = 1.0 - low * (1.0 - smoothstep(-wide, wide, sun - most));
    if (s == 0) o.r = left; else if (s == 1) o.g = left; else o.b = left;
  }
  o.a = h0 * u_pace.z * counts;
}`;

// ---------------------------------------------------------------- the stars as points (D444)
/**
 * Each star a point of light where it is on the screen (as rayOf places the rays), its light spread over a small round
 * spot whose sum is the star's: its light on the star map (the map's units, summed over the texels it was drawn over)
 * times a texel's share of the sky there over a pixel's. Drawn added, into a picture of the scene's size.
 */
export const STARS_VS = `#version 300 es
layout(location = 0) in vec3 a_dir;
layout(location = 1) in vec3 a_light;
uniform mat3 u_celestial;
uniform vec3 u_right, u_up, u_fwd;
uniform float u_tanHalf, u_sigma, u_size, u_texelSr;
uniform vec4 u_starTrue;   // (D1001) in true light: k, 1 / at, power, the least (x 0: as the map has them)
uniform vec2 u_res;
out vec3 v_light; out vec2 v_at;
const float PI = 3.14159265358979;
void main() {
  vec3 d = a_dir * u_celestial;                    // (the sky's axes to the scene's: c = u_celestial * rd, turned back)
  float z = dot(d, u_fwd);
  if (z < 1e-3) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; v_light = vec3(0.0); v_at = vec2(0.0); return; }
  vec2 ndc = vec2(dot(d, u_right), dot(d, u_up)) / (z * u_tanHalf);
  vec2 p = ndc * 0.5 * u_res.x + 0.5 * u_res;
  float k = 2.0 * u_tanHalf / u_res.x;
  float pixelSr = k * k * z * z * z;               // (a pixel's share of the sky, smaller away from the middle)
  float texelSr = u_texelSr * max(sqrt(max(0.0, 1.0 - a_dir.z * a_dir.z)), 1e-3);
  v_light = a_light * (texelSr / pixelSr) / (2.0 * PI * u_sigma * u_sigma);
  // (D1001) In true light: the map draws the faint stars brighter against the bright ones than they are.
  if (u_starTrue.x > 0.0) {
    float e = dot(a_light, vec3(0.2126, 0.7152, 0.0722)) * texelSr;
    v_light *= max(u_starTrue.w, u_starTrue.x * pow(e * u_starTrue.y, u_starTrue.z));
  }
  v_at = p;
  gl_Position = vec4(p / u_res * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = u_size;
}`;
export const STARS_FS = `#version 300 es
precision highp float;
in vec3 v_light; in vec2 v_at;
uniform float u_sigma;
out vec4 o;
void main() {
  vec2 d = gl_FragCoord.xy - v_at;
  o = vec4(v_light * exp(-dot(d, d) / (2.0 * u_sigma * u_sigma)), 1.0);
}`;

// ---------------------------------------------------------------- glow, exposure and the film curve
export const DOWN_FS = `#version 300 es
precision highp float;
uniform sampler2D u_src; uniform vec2 u_texel; uniform float u_clampMax;
// (D1001) The eye's meter, carried down beside the glow: the brightest lit thing in each pixel's patch (0: not kept;
// 1: from the scene, the taps' own; 2: from a level before, each of its four pixels as it is).
uniform int u_meter;
out vec4 o;
float mx = 0.0;
vec3 s(vec2 uv) { vec4 t = texture(u_src, uv); mx = max(mx, t.a); return min(t.rgb, vec3(u_clampMax)); }
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * u_texel;
  vec2 t = u_texel;
  vec3 a = s(uv + t * vec2(-2, -2)), b = s(uv + t * vec2(0, -2)), c = s(uv + t * vec2(2, -2));
  vec3 d = s(uv + t * vec2(-1, -1)), e = s(uv + t * vec2(1, -1));
  vec3 f = s(uv + t * vec2(-2, 0)), g = s(uv), h = s(uv + t * vec2(2, 0));
  vec3 i = s(uv + t * vec2(-1, 1)), j = s(uv + t * vec2(1, 1));
  vec3 k = s(uv + t * vec2(-2, 2)), l = s(uv + t * vec2(0, 2)), m = s(uv + t * vec2(2, 2));
  vec3 r = (d + e + i + j) * 0.125 + (a + c + k + m) * 0.03125 + (b + f + h + l) * 0.0625 + g * 0.125;
  float top = 1.0;
  if (u_meter == 1) top = mx;
  else if (u_meter == 2) {
    ivec2 q = 2 * ivec2(gl_FragCoord.xy), hi = textureSize(u_src, 0) - 1;
    top = max(max(texelFetch(u_src, min(q, hi), 0).a, texelFetch(u_src, min(q + ivec2(1, 0), hi), 0).a),
              max(texelFetch(u_src, min(q + ivec2(0, 1), hi), 0).a, texelFetch(u_src, min(q + ivec2(1, 1), hi), 0).a));
  }
  o = vec4(r, top);
}`;
/**
 * (D1014) A plain grey ball where a world stands, by the light of its star (or the lamp's), straight on the page: what is
 * seen while the card prepares the drawing of its kind. (Its light as shown is that of the grey ball drawn in full: 0.68 at
 * its brightest, by the fourth root of how squarely the light falls, as measured.)
 */
export const BALL_FS = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform vec3 u_right, u_up, u_fwd, u_centre, u_light;
uniform float u_tanHalf, u_radius;
out vec4 o;
void main() {
  vec2 ndc = (gl_FragCoord.xy * 2.0 - u_res) / u_res.x;
  vec3 d = normalize(u_fwd + ndc.x * u_tanHalf * u_right + ndc.y * u_tanHalf * u_up);
  float along = dot(d, u_centre);
  vec3 off = u_centre - along * d;                                  // from the line of sight to the ball's middle
  float miss = length(off), dot1 = 2.0 * u_tanHalf / u_res.x * max(along, 0.0);
  float on = along > 0.0 ? clamp((u_radius - miss) / max(dot1, 1e-9) + 0.5, 0.0, 1.0) : 0.0;
  vec3 n = (-off - d * sqrt(max(u_radius * u_radius - miss * miss, 0.0))) / u_radius;
  o = vec4(vec3(on * 0.68 * pow(max(dot(normalize(n), u_light), 0.0), 0.24)), 1.0);
}`;

/**
 * (D1001) The eye's meter, for reading back: the smallest picture's brightest lit thing, each pixel's as the
 * logarithm of its light (2^-40 to 2^24) in two bytes.
 */
export const METER_FS = `#version 300 es
precision highp float;
uniform sampler2D u_src;
out vec4 o;
void main() {
  float a = texelFetch(u_src, ivec2(gl_FragCoord.xy), 0).a / 1024.0;
  float v = clamp((log2(max(a, 1e-12)) + 40.0) / 64.0, 0.0, 1.0) * 255.0;
  o = vec4(floor(v) / 255.0, fract(v), 0.0, 1.0);
}`;
export const UP_FS = `#version 300 es
precision highp float;
uniform sampler2D u_src; uniform vec2 u_texel; uniform float u_radius;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * u_texel * 0.5;
  vec2 t = u_texel * u_radius;
  vec3 r = texture(u_src, uv).rgb * 4.0;
  r += (texture(u_src, uv + vec2(t.x, 0)).rgb + texture(u_src, uv - vec2(t.x, 0)).rgb + texture(u_src, uv + vec2(0, t.y)).rgb + texture(u_src, uv - vec2(0, t.y)).rgb) * 2.0;
  r += texture(u_src, uv + t).rgb + texture(u_src, uv - t).rgb + texture(u_src, uv + vec2(t.x, -t.y)).rgb + texture(u_src, uv + vec2(-t.x, t.y)).rgb;
  o = vec4(r / 16.0, 1.0);
}`;
/**
 * Exposure, glow, the film curve, back to the screen's size: `u_ss` whole pixels of the scene per screen pixel
 * (2: four to a pixel, for stills), or below 1.5 one bilinear look (the same size, or a smaller picture scaled up
 * while it gives way, P6).
 */
const FINAL = `#version 300 es
precision highp float;
uniform sampler2D u_hdr; uniform sampler2D u_bloom;
uniform vec2 u_outRes; uniform float u_ss;
uniform float u_exposure, u_bloomK, u_vignette, u_grain;
// (D1023) The film: how much light is white, where the dark falls to black, how softly the brightest is held, how strong the colours.
uniform vec4 u_film;
uniform vec3 u_sunScreen; uniform float u_spikes;
// (D1001) The star's glare: where it is (pixels), its light as shown (0: none), a pixel's angle (radians) and the
// square of its disc's radius (radians).
uniform vec2 u_glareAt; uniform vec3 u_glareE; uniform vec2 u_glareK;
#ifdef SUNS
// (D1120) The further suns' glares: where each is (pixels) and the square of its disc's radius (radians); its light as shown.
// How soft each is over its disc, the first star's the fifth (the square of an angle; 0: burnt out there, as one star is).
uniform int u_glareN; uniform vec3 u_glareP[4], u_glareL[4]; uniform float u_glareS[5];
#endif
out vec4 o;
// (D1023) The film (light.ts FILM): the light as the picture's colours. After NASA's own way with its pictures of the
// whole Earth: the 0.7th power of the light, white ground squarely lit times u_film.x at 1; the brightest held softly
// (u_film.z), the dark falling to black (u_film.y), the colours a little apart first (the mixing of T. Sobotka's AgX,
// kept from the curve before: a light too strong for one colour turns pale, not harsh) and as strong as asked after.
vec3 film(vec3 c) {
  const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                          0.0784335999999992, 0.878468636469772, 0.0784336,
                          0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                           -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                           -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = max(inset * c, vec3(1e-10));
  vec3 u = pow(c * u_film.x, vec3(${FILM_POWER.toFixed(2)}));
  u *= c / (c + u_film.y) / pow(1.0 + pow(u, vec3(u_film.z)), vec3(1.0 / u_film.z));
  float luma = dot(u, vec3(0.2126, 0.7152, 0.0722));
  u = clamp(outset * (luma + u_film.w * (u - luma)), 0.0, 1.0);
  return mix(u / 12.92, pow((u + 0.055) / 1.055, vec3(2.4)), step(0.04045, u));   // to linear, for the sRGB encoding below
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 graded(vec3 c) { return film(c * u_exposure); }
// (D1001) What a lens, or the eye, makes of a light far brighter than the picture holds, in proportion to the star's
// light as shown: a burnt-out core round its disc that falls off fast, a soft veil far around it, and six thin streaks.
#ifdef SUNS
float glareBy(vec2 p, vec2 at, float disc2, float soft) {
  vec2 d = (p - at) * u_glareK.x;
  float r2 = dot(d, d), rc = max(r2 - disc2, 0.0) + 1.6e-5 + soft, inner = r2 / max(disc2, 1e-9);
  r2 += soft;
#else
vec3 glare(vec2 p) {
  vec2 d = (p - u_glareAt) * u_glareK.x;
  float r2 = dot(d, d), rc = max(r2 - u_glareK.y, 0.0) + 1.6e-5, inner = r2 / max(u_glareK.y, 1e-9);
#endif
  float g = 1.2e-5 / (rc * sqrt(rc)) + 3.0e-4 / (r2 + 9.0e-4);
  float w = 0.0007 * u_outRes.x * u_glareK.x, r = sqrt(r2) + 2e-4, st = 0.0;
  for (int i = 0; i < 3; i++) {
    float a = 0.3 + float(i) * 1.0471976;
    float x = dot(d, vec2(-sin(a), cos(a))) / w;
    st += exp(-0.5 * x * x);
  }
  // (D1246) The streaks go out from the disc's edge: from its middle they were a small spark on the dark moon before it, in an eclipse that leaves a ring.
  g += st * smoothstep(0.3, 1.0, inner) * 2.6e-3 / (r * sqrt(r)) * exp(-r / 0.16);
#ifdef SUNS
  return g;
}
vec3 glare(vec2 p) { return u_glareE * glareBy(p, u_glareAt, u_glareK.y, u_glareS[4]); }
#else
  return u_glareE * g;
}
#endif
void main() {
  vec2 p = gl_FragCoord.xy;
  vec3 bl = texture(u_bloom, p / u_outRes).rgb;
  // Spikes of a camera's aperture round the Sun (only where it shows).
  vec3 spike = vec3(0.0);
  if (u_spikes > 0.0 && u_sunScreen.z > 0.0) {
    vec2 d = p - u_sunScreen.xy; float r = length(d) / u_outRes.x + 1e-4;
    float a = atan(d.y, d.x);
    float s6 = pow(abs(cos(3.0 * a + 0.3)), 400.0) + 0.5 * pow(abs(cos(3.0 * a + 0.3 + 1.5708)), 900.0);
    spike = vec3(1.0, 0.95, 0.88) * u_spikes * u_sunScreen.z * s6 * 0.002 / (r * r * 60.0 + r);
  }
  if (u_glareE.r + u_glareE.g + u_glareE.b > 0.0) spike += glare(p);
#ifdef SUNS
  for (int i = 0; i < 4; i++) { if (i >= u_glareN) break; spike += u_glareL[i] * glareBy(p, u_glareP[i].xy, u_glareP[i].z, u_glareS[i]); }
#endif
  vec3 c;
  if (u_ss < 1.5) {
    c = graded(texture(u_hdr, p / u_outRes).rgb + bl * u_bloomK + spike);
  } else {
    vec2 inRes = u_outRes * u_ss;
    vec3 acc = vec3(0.0);
    int n = int(u_ss);
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
      if (i >= n || j >= n) continue;
      vec2 q = (floor(p) * u_ss + vec2(float(i), float(j)) + 0.5) / inRes;
      acc += graded(texture(u_hdr, q).rgb + bl * u_bloomK + spike);
    }
    c = acc / float(n * n);
  }
  vec2 v = p / u_outRes - 0.5;
  c *= 1.0 - u_vignette * dot(v, v) * 1.6;
  vec3 s = toSRGB(c);
  s += (ign(p) - 0.5) / 255.0 + u_grain * (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5);
  o = vec4(s, 1.0);
}`;
export const FINAL_FS = switched(FINAL, []);
/** (D1120) The same for a world of several suns: each with its glare. */
export const FINAL_SUNS_FS = switched(FINAL, ['SUNS']);
