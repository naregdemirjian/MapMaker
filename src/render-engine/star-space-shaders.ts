// (D6005) The shaders of "Deep space" (star-space.ts): the sums of docs/research/star-maps/looks/trial/space.py and
// flat.py, done by the graphics card for every point. All clouds come from whole-number hashes (`uint` arithmetic),
// so they are the same on every card and never repeat; a place in a grid of noise is handed over split into whole
// cells and the part of a cell (space-math.ts, `latticeAt`), so that zooming far in stays exact.

export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

/** Hashes and noise. */
export const NOISE = `
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
uint hash2(uvec2 c, uint seed){ return pcg(c.x + pcg(c.y + pcg(seed))); }
float unit(uint h){ return float(h >> 8u) * (1.0 / 16777216.0); }
const vec2 G[16] = vec2[16](
  vec2(1.0, 0.0), vec2(0.9238795, 0.3826834), vec2(0.7071068, 0.7071068), vec2(0.3826834, 0.9238795),
  vec2(0.0, 1.0), vec2(-0.3826834, 0.9238795), vec2(-0.7071068, 0.7071068), vec2(-0.9238795, 0.3826834),
  vec2(-1.0, 0.0), vec2(-0.9238795, -0.3826834), vec2(-0.7071068, -0.7071068), vec2(-0.3826834, -0.9238795),
  vec2(0.0, -1.0), vec2(0.3826834, -0.9238795), vec2(0.7071068, -0.7071068), vec2(0.9238795, -0.3826834));
float gnoise(uvec2 c, vec2 f, uint seed){
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(G[hash2(c, seed) & 15u], f);
  float b = dot(G[hash2(c + uvec2(1u, 0u), seed) & 15u], f - vec2(1.0, 0.0));
  float d = dot(G[hash2(c + uvec2(0u, 1u), seed) & 15u], f - vec2(0.0, 1.0));
  float e = dot(G[hash2(c + uvec2(1u, 1u), seed) & 15u], f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(d, e, u.x), u.y);
}
// Heaped noise, about -0.5 to 0.5. I: whole cells of the place; fr: the part of a cell; octs: how many layers (the last one fades in).
float fbm(uvec2 I, vec2 fr, float octs, uint seed){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 13; i++){
    float w = clamp(octs - float(i), 0.0, 1.0);
    if (w <= 0.0) break;
    vec2 p = fr * float(1 << i) + vec2(17.1, -9.7) * float(i);
    vec2 fl = floor(p);
    s += a * w * gnoise((I << uint(i)) + uvec2(ivec2(fl)), p - fl, seed + uint(i) * 101u);
    a *= 0.5;
  }
  return s;
}
// Ridged noise, 0 to about 1: fine threads.
float ridged(uvec2 I, vec2 fr, float octs, uint seed){
  float s = 0.0, a = 0.5, wt = 1.0;
  for (int i = 0; i < 13; i++){
    float w = clamp(octs - float(i), 0.0, 1.0);
    if (w <= 0.0) break;
    vec2 p = fr * float(1 << i) + vec2(5.3, 8.9) * float(i);
    vec2 fl = floor(p);
    float n = 1.0 - abs(gnoise((I << uint(i)) + uvec2(ivec2(fl)), p - fl, seed + uint(i) * 101u)) * 2.0;
    n = clamp(n, 0.0, 1.0); n = n * n * wt; wt = clamp(n * 1.6, 0.0, 1.0);
    s += a * w * n; a *= 0.55;
  }
  return s;
}
float smooth01(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
`;

/** A triangle over everything. */
export const VS_FULL = HEAD + `
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }
`;

/**
 * How much of the look's own dust lies at each place of the map: banks with clear space between, inside a bank
 * billows, combed threads and a few dark knots. Lattices: 0, 1 the bend; 2 where the banks are; 3 billows; 4, 5 the
 * threads' flow; 6 threads; 7 fine threads. Out: the dust, and nothing yet of the nebulae.
 */
export const FS_DUST = HEAD + NOISE + `
uniform uvec2 uI[9]; uniform vec2 uF[9]; uniform uint uSeed[9];
uniform vec2 uStep;            // cloud sizes to a point of the dust map
uniform float uOct[9];         // how many layers each lattice gets at this zoom
uniform float uAmount, uFrom, uTo, uWarp, uThreads, uKnots;
uniform float uGen;            // 0: the map's own dust. Above: a smaller generation of the same clouds, and how strongly it counts
uniform float uGenFloor, uGenMost, uGenMean;
layout(location = 0) out vec4 oDust; layout(location = 1) out vec4 oEmis;
void main(){
  vec2 p = gl_FragCoord.xy * uStep;
  vec2 w = vec2(fbm(uI[0], uF[0] + p * 0.5, uOct[0], uSeed[0]), fbm(uI[1], uF[1] + p * 0.5, uOct[1], uSeed[1])) * 2.0;
  vec2 q = p + uWarp * w;
  float env = fbm(uI[2], uF[2] + q * 0.40, uOct[2], uSeed[2]) + 0.5;
  float E = smooth01(uFrom, uTo, env);
  float Es = smooth01(uFrom - 0.10, uTo, env);
  float d = 0.0;
  if (Es > 0.0 && (uAmount > 0.0 || uGen > 0.0)) {
    float bil = fbm(uI[3], uF[3] + q * 1.25, uOct[3], uSeed[3]) + 0.5;
    float body = smooth01(0.42, 0.66, bil + 0.22 * (E - 0.5)) * E;
    vec2 f = p + 1.25 * uWarp * w;
    vec2 v = vec2(fbm(uI[4], uF[4] + f * 1.6, uOct[4], uSeed[4]), fbm(uI[5], uF[5] + f * 1.6, uOct[5], uSeed[5])) * 2.0;
    float fil = ridged(uI[6], uF[6] + f * 2.3 + 0.30 * v, uOct[6], uSeed[6]);
    float fine = ridged(uI[7], uF[7] + f * 6.1 + 0.45 * vec2(v.y, -v.x), uOct[7], uSeed[7]);
    d = body * (0.50 + uThreads * (0.85 * pow(fil, 1.7) + 0.30 * fine * fine * fil)) + Es * (0.05 + uThreads * (0.34 * pow(fil, 2.6) + 0.10 * fine * fine * fine));
    float knot = smooth01(0.68, 0.84, bil) * E * (0.7 + 0.6 * fil);
    d += 1.5 * knot * uKnots;
  }
  // (D6007) A smaller generation: what the dust and the glow in hand are multiplied by. Thin where these small clouds
  // have gaps, heaped where they have banks, about 1 on average.
  // (uGen 2 or more: the generation itself is handed over, to be counted in by FS_GENS at the weight the zoom gives it.)
  if (uGen > 0.0) { float g = min(uGenMost, uGenFloor + (1.0 - uGenFloor) * d / uGenMean); if (uGen < 1.5) g = 1.0 - uGen + uGen * g; oDust = vec4(g); oEmis = vec4(g); return; }
  // (The dust; none of it a rift's.)
  oDust = vec4(d * uAmount, 0.0, d * uAmount, 0.0);
  oEmis = vec4(0.0);
}
`;

/**
 * (D6007) The generations that are coming in or going out near this zoom (uGens: up to four, one a channel), counted
 * into the dust and the glow at their weights: what both are multiplied by.
 */
export const FS_GENS = HEAD + `
uniform sampler2D uGens; uniform vec4 uW;
layout(location = 0) out vec4 oDust; layout(location = 1) out vec4 oEmis;
void main(){
  vec4 f = 1.0 - uW + uW * texelFetch(uGens, ivec2(gl_FragCoord.xy), 0);
  float g = f.r * f.g * f.b * f.a;
  oDust = vec4(g); oEmis = vec4(g);
}
`;

/** One region's box on the dust map. */
export const VS_REGION = HEAD + `
uniform vec4 uBox;             // the region's box on the dust map (0 to 1: left, bottom, width, height)
out vec2 vUv;
void main(){ vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)); vUv = c; gl_Position = vec4((uBox.xy + c * uBox.zw) * 2.0 - 1.0, 0.0, 1.0); }
`;

/**
 * A nebula or a rift the user drew, as dust added to the dust map: the outline blurred (uMask), broken up by noise so
 * that no outline is left; a nebula bright in a few hearts with dark lanes, a rift thick all through.
 * Lattices: 0, 1 the bend; 2 the cloud's own shape; 3 billows; 4 threads; 5, 6 lanes.
 */
export const FS_REGION = HEAD + NOISE + `
uniform sampler2D uMask;
uniform uvec2 uI[7]; uniform vec2 uF[7]; uniform uint uSeed[7];
uniform vec2 uStep;            // region sizes to a point of the dust map
uniform vec2 uStart;           // the dust-map point at the box's corner
uniform float uOct[7];
uniform float uRift, uRagged, uRiftDepth;
uniform float uOwnDust, uOwnGlow;   // (D6012) this region's own: how thick its dust, how strong its glow (1: by the look)
uniform vec3 uColour, uWarm, uCool;
in vec2 vUv;
layout(location = 0) out vec4 oDust; layout(location = 1) out vec4 oEmis;
void main(){
  float wide = texture(uMask, vUv).r;
  if (wide <= 0.004) discard;
  vec2 p = (gl_FragCoord.xy - uStart) * uStep;
  vec2 w = vec2(fbm(uI[0], uF[0] + p * 0.6, uOct[0], uSeed[0]), fbm(uI[1], uF[1] + p * 0.6, uOct[1], uSeed[1])) * 2.0;
  vec2 u = p + 0.6 * w;
  float big = fbm(uI[2], uF[2] + u * 0.9, uOct[2], uSeed[2]) * 3.2 * uRagged;
  float bil = fbm(uI[3], uF[3] + u * 2.1, uOct[3], uSeed[3]) + 0.5;
  float body = smooth01(0.22, 0.95, wide * 1.65 + 0.38 * big + 0.45 * uRagged * (bil - 0.5) - 0.06) * smooth01(0.03, 0.30, wide);
  if (body <= 0.0) discard;
  // A rift: thick dust that takes hardly any light (the second number says how much of the dust here is a rift's).
  if (uRift > 0.5) { float rd = body * (0.8 + 1.6 * bil) * uRiftDepth * uOwnDust; oDust = vec4(rd, rd, rd, 0.0); oEmis = vec4(0.0); return; }
  float heart = smooth01(0.30, 1.0, wide * 1.4 + 0.60 * big);
  float thread = ridged(uI[4], uF[4] + u * 3.1 + 0.4 * vec2(w.y, -w.x), uOct[4], uSeed[4]);
  float lane = smooth01(0.52, 0.82, ridged(uI[5], uF[5] + u * 1.5, uOct[5], uSeed[5])) * smooth01(0.42, 0.66, fbm(uI[6], uF[6] + u, uOct[6], uSeed[6]) + 0.5);
  float dens = pow(body, 1.3) * (0.25 + 1.15 * pow(heart, 1.5)) * (0.70 + 0.45 * smooth01(0.3, 0.8, bil) + 0.30 * pow(thread, 2.4));
  float t = smooth01(0.2, 1.35, dens);
  vec3 col = mix(uColour * 0.62 + uCool * 0.38, uColour * 0.50 + uWarm * 0.16 + 0.34, t);
  float lanes = body * lane * uOwnDust;
  oDust = vec4(lanes * 1.5, 0.0, lanes * 1.5, 0.0);
  oEmis = vec4(col * dens * exp(-0.8 * lanes) * uOwnGlow, body);
}
`;

/**
 * (D6020) A dust cloud the user drew, as dust added to the dust map: the look's own kind of dust (FS_DUST: billows,
 * combed threads, a few dark knots), heaped where the outline says (uMask, blurred, broken up by noise so that no
 * outline is left) in place of where the look's banks lie. It glows by nothing: the stars and the galaxy light it as
 * they light all dust. Lattices: 0, 1 the bend; 2 the cloud's own shape; 3 billows; 4, 5 the threads' flow; 6 threads;
 * 7 fine threads. uTintOut: the second pass, into the picture of the dust's own colour: how far this cloud's colour
 * is from plain dust's, by its share of all the dust at the place (uAll: the dust map so far).
 */
export const FS_CLOUD = HEAD + NOISE + `
uniform sampler2D uMask, uAll;
uniform uvec2 uI[8]; uniform vec2 uF[8]; uniform uint uSeed[8];
uniform vec2 uStep;            // cloud sizes to a point of the dust map
uniform vec2 uStart;           // the dust-map point at the box's corner
uniform float uOct[8];
uniform float uShape;          // waves of the shape's noise to a cloud size
uniform float uRagged, uAmount, uWarp, uThreads, uKnots, uTintOut;
uniform vec2 uEdge;            // where along the blurred outline the cloud begins and where it is whole
uniform vec3 uTint;
in vec2 vUv;
layout(location = 0) out vec4 oDust; layout(location = 1) out vec4 oEmis;
void main(){
  float wide = texture(uMask, vUv).r;
  if (wide <= 0.004) discard;
  vec2 p = (gl_FragCoord.xy - uStart) * uStep;
  vec2 w = vec2(fbm(uI[0], uF[0] + p * 0.5, uOct[0], uSeed[0]), fbm(uI[1], uF[1] + p * 0.5, uOct[1], uSeed[1])) * 2.0;
  vec2 q = p + uWarp * w;
  float big = fbm(uI[2], uF[2] + q * uShape, uOct[2], uSeed[2]) * 3.2 * uRagged;
  float bil = fbm(uI[3], uF[3] + q * 1.25, uOct[3], uSeed[3]) + 0.5;
  float edge = wide * 1.65 + 0.38 * big + 0.30 * uRagged * (bil - 0.5) - 0.06;
  float E = smooth01(uEdge.x, uEdge.y, edge) * smooth01(0.03, 0.30, wide);
  float Es = smooth01(uEdge.x - 0.24, uEdge.y, edge) * smooth01(0.015, 0.24, wide);
  if (Es <= 0.0) discard;
  // (Whole in its heart, broken into billows towards its edge.)
  float body = smooth01(0.42, 0.66, bil + 0.34 * (E - 0.5) + 0.07) * E;
  vec2 f = p + 1.25 * uWarp * w;
  vec2 v = vec2(fbm(uI[4], uF[4] + f * 1.6, uOct[4], uSeed[4]), fbm(uI[5], uF[5] + f * 1.6, uOct[5], uSeed[5])) * 2.0;
  float fil = ridged(uI[6], uF[6] + f * 2.3 + 0.30 * v, uOct[6], uSeed[6]);
  float fine = ridged(uI[7], uF[7] + f * 6.1 + 0.45 * vec2(v.y, -v.x), uOct[7], uSeed[7]);
  float d = body * (0.50 + uThreads * (0.85 * pow(fil, 1.7) + 0.30 * fine * fine * fil)) + Es * (0.05 + uThreads * (0.34 * pow(fil, 2.6) + 0.10 * fine * fine * fine));
  d += 1.5 * smooth01(0.68, 0.84, bil) * E * (0.7 + 0.6 * fil) * uKnots;
  d *= uAmount;
  if (uTintOut > 0.5) { oDust = vec4(uTint * d / max(texelFetch(uAll, ivec2(gl_FragCoord.xy), 0).r, 1e-4), 0.0); oEmis = vec4(0.0); return; }
  oDust = vec4(d, 0.0, d, 0.0);
  oEmis = vec4(0.0);
}
`;

/** One way of a two-way blur of the dust map: the dust itself, and the dust blurred narrowly and broadly (for its relief and its shadows). */
export const FS_DUST_BLUR = HEAD + `
uniform sampler2D uSrc; uniform vec2 uDir; uniform float uS1, uS2; uniform int uFirst;
layout(location = 0) out vec4 o;
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy), top = textureSize(uSrc, 0) - 1, d = ivec2(uDir);
  float a = 0.0, b = 0.0, wa = 0.0, wb = 0.0;
  int R = int(ceil(uS2 * 2.6));
  for (int i = -R; i <= R; i++){
    vec4 t = texelFetch(uSrc, clamp(at + d * i, ivec2(0), top), 0);
    float x = float(i), ka = exp(-x * x / (2.0 * uS1 * uS1)), kb = exp(-x * x / (2.0 * uS2 * uS2));
    float first = t.r;   // (D6007) the relief is taken from the whole dust, its smaller generations and all
    a += ka * (uFirst == 1 ? first : t.g); wa += ka;
    b += kb * (uFirst == 1 ? first : t.b); wb += kb;
  }
  vec4 here = texelFetch(uSrc, at, 0);
  o = vec4(here.r, a / wa, b / wb, uFirst == 1 ? here.g : here.a);   // the last: how much of the dust is a rift's
}
`;

/**
 * The hollow a star has blown clear round itself in the dust (drawn with VS_LIGHT; the star's fourth number is the
 * hollow's size in light-years): nearly no dust inside, a little heaped up at its rim. The dust is multiplied by it.
 */
export const FS_HOLLOW = HEAD + `
uniform float uRim, uLeft;
in vec2 vAt; flat in vec4 vStar; flat in vec4 vTone;
layout(location = 0) out vec4 oDust; layout(location = 1) out vec4 oEmis;
void main(){
  vec2 dv = vAt - vStar.xy; float hp = 0.45 * vStar.z, r = vStar.w, d = sqrt(dot(dv, dv) + hp * hp);
  float t = clamp((d - 0.15 * r) / (1.15 * r), 0.0, 1.0), open = t * t * (3.0 - 2.0 * t), q = (d - 1.35 * r) / (0.45 * r);
  float h = max(uLeft, open) * (1.0 + uRim * exp(-q * q));
  oDust = vec4(h); oEmis = vec4(mix(1.0, h, 0.6));
}
`;

/** One star's light on the dust map: a square as wide as its light reaches. */
export const VS_LIGHT = HEAD + `
layout(location = 0) in vec4 aStar;   // where it is (light-years), its height, how much light it throws
layout(location = 1) in vec4 aTone;   // its colour, and how far its light reaches (negative: it casts shadows)
uniform vec4 uRect;                   // the dust map: left, bottom, width, height (light-years)
out vec2 vAt; flat out vec4 vStar; flat out vec4 vTone;
void main(){
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  vAt = aStar.xy + c * abs(aTone.a);
  vStar = aStar; vTone = aTone;
  gl_Position = vec4((vAt - uRect.xy) / uRect.zw * 2.0 - 1.0, 0.0, 1.0);
}
`;

/**
 * The star light reaching each place of the dust: the inverse square, little right beside the star (it clears its
 * own surroundings), none beyond its reach. The brightest cast shadows: their light is dimmed by the dust it
 * crosses on the way (14 steps through the dust map). Out: the light, and which way it travels.
 */
export const FS_LIGHT = HEAD + NOISE + `
uniform sampler2D uDust; uniform vec4 uRect; uniform float uClear, uShadow, uSlab;
in vec2 vAt; flat in vec4 vStar; flat in vec4 vTone;
layout(location = 0) out vec4 oLight; layout(location = 1) out vec4 oWay;
void main(){
  vec2 dv = vAt - vStar.xy; float dg2 = dot(dv, dv), dist = sqrt(dg2), reach = abs(vTone.a);
  if (dist >= reach) discard;
  float r0 = uClear * uClear, hp = 0.45 * vStar.z, d2 = dg2 + hp * hp + r0;
  float e = vStar.w * (d2 - 0.72 * r0) / (d2 * d2) * (1.0 - smooth01(0.55 * reach, reach, dist));
  if (vTone.a < 0.0 && uShadow > 0.0) {
    float jit = unit(hash2(uvec2(gl_FragCoord.xy), 3u)), tau = 0.0;
    vec2 a = (vStar.xy - uRect.xy) / uRect.zw, b = (vAt - uRect.xy) / uRect.zw;
    for (int i = 0; i < 14; i++) tau += texture(uDust, mix(a, b, (float(i) + jit) / 14.0)).g;
    float inside = min(1.0, uSlab / (abs(vStar.z) + 1e-3));
    e *= exp(-uShadow * 0.16 * tau / 14.0 * dist * inside);
  }
  oLight = vec4(e * vTone.rgb, 1.0);
  oWay = vec4(e / sqrt(d2) * dv, 0.0, 1.0);
}
`;

/**
 * Space, put together for each point of the picture, as light (not yet for the screen): the far sky dimmed and
 * reddened by the dust; dust lit by the galaxy from one side; star light scattered by the dust, bluer than the star;
 * the nebulae's glow. Out: all of it, and the far sky alone.
 */
export const FS_COMPOSE = HEAD + NOISE + `
uniform sampler2D uDust, uEmis, uLight, uWay, uGens;
uniform vec4 uGenMade, uGenNow;      // the weights the dust map was made with, and those of this frame's zoom
uniform float uGenOn;
uniform float uH;                       // the picture's height in points
uniform vec3 uMx, uMy;                  // a point of the picture to light-years on the map
uniform vec4 uRect;                     // the dust map (light-years)
uniform float uGrad;                    // dust-map points to a design point
uniform vec3 uKappa, uBlue, uThin, uThick, uAmbient, uTintDust, uTintLight, uSkyGlow;
uniform float uMost, uRedden, uRiftDark; uniform float uDepth, uAlbedo, uRelief, uKeyRelief, uMeanDust, uNebGlow, uNebLit, uLod1, uLod2;
uniform vec2 uKey;
uniform float uGSky, uGDust, uGLight, uGNeb;
uniform mat2 uSkyM; uniform uvec2 uSkyI[3]; uniform vec2 uSkyF[3]; uniform uint uSkySeed;
uniform float uSkyShare, uSkyGain, uSkySigma, uDustOn;
uniform vec2 uSide, uMiddle, uHalf; uniform float uSideSky, uSideDust;   // (D6012) the side the galaxy's light comes from, on the picture
#ifdef WIDE
// (D6016) A tile of a large picture: the whole picture's dust map (its dust blurred broadly), the nebulae's glow on it, where it lies, and its points to a design point.
uniform sampler2D uDustW, uEmisW; uniform vec4 uRectW; uniform float uGradW;
#endif
#ifdef TINT
// (D6020) A dust cloud with a colour of its own: how far the dust's colour is from plain dust's, at each place of the dust map.
uniform sampler2D uTintMap;
#endif
layout(location = 0) out vec4 oAll; layout(location = 1) out vec4 oSky;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
// While the zoom moves the dust map in hand is stretched: its generations are brought to the weights of the zoom
// as it is now, so that they come in smoothly and nothing jumps when the fine picture follows.
float genShift(vec2 uv){
  if (uGenOn < 0.5) return 1.0;
  vec4 g = texture(uGens, uv), f = (1.0 - uGenNow + uGenNow * g) / max(1.0 - uGenMade + uGenMade * g, vec4(1e-3));
  return f.r * f.g * f.b * f.a;
}
float facing(vec2 g, vec2 l){ return dot(g, l) / ((length(g) + 0.012 * (uMeanDust + 1e-3)) * (length(l) + 1e-12)); }
vec3 farSky(vec2 o){
  vec2 s = uSkyM * o;
  float crowd = smooth01(-0.16, 0.26, fbm(uSkyI[1], uSkyF[1] + s / 460.0, 4.0, uSkySeed + 7u));
  float haze = (0.35 + crowd) * (0.6 + 0.55 * (fbm(uSkyI[2], uSkyF[2] + s / 110.0, 4.0, uSkySeed + 9u) + 0.5));
  vec3 sky = haze * uSkyGlow;
  vec2 g = uSkyF[0] + s / 5.0, cell = floor(g), f = g - cell;
  uvec2 c0 = uSkyI[0] + uvec2(ivec2(cell));
  float keep = uSkyShare * (0.30 + 0.70 * crowd), norm = 1.0 / (6.2831853 * uSkySigma * uSkySigma);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    uvec2 c = c0 + uvec2(ivec2(i, j));
    uint h = hash2(c, uSkySeed);
    if (unit(h) >= keep) continue;
    uint h2 = pcg(h), h3 = pcg(h2), h4 = pcg(h3), h5 = pcg(h4);
    vec2 d = (vec2(float(i), float(j)) + vec2(unit(h2), unit(h3)) - f) * 5.0;
    float flux = min(1.6, 0.0095 * pow(max(unit(h4), 1e-5), -0.8695652));
    float t = unit(h5);
    vec3 col = t < 0.26 ? vec3(1.0, 0.7157, 0.4793) : t < 0.60 ? vec3(1.0, 0.9047, 0.7913) : t < 0.88 ? vec3(0.8879, 0.9131, 1.0) : vec3(0.5972, 0.6939, 1.0);
    sky += flux * uSkyGain * col * exp(-dot(d, d) / (2.0 * uSkySigma * uSkySigma)) * norm;
  }
  return sky;
}
void main(){
  vec2 o = vec2(gl_FragCoord.x, uH - gl_FragCoord.y);
  // (D6012) How far this point lies towards the side the galaxy's light comes from: -1 at the far edge, 1 at the near one.
  float toSide = clamp(dot((o - uMiddle) / uHalf, uSide) / (abs(uSide.x) + abs(uSide.y)), -1.0, 1.0);
  vec3 sky = farSky(o);
  if (uSideSky > 0.0) { float s = 0.5 + 0.5 * toSide; sky += uSkyGlow * uSideSky * (0.25 * s + 3.2 * s * s * s * s); }
  sky *= uGSky;
  oSky = vec4(sky, 1.0);
  if (uDustOn < 0.5) { oAll = vec4(sky, 1.0); return; }
  vec2 P = vec2(dot(uMx, vec3(o, 1.0)), dot(uMy, vec3(o, 1.0)));
  vec2 uv = (P - uRect.xy) / uRect.zw;
  vec2 px = 1.0 / vec2(textureSize(uDust, 0));
  float shift = genShift(uv);
  vec4 dd = texture(uDust, uv) * shift;
#ifdef WIDE
  vec2 uvW = (P - uRectW.xy) / uRectW.zw, pxW = 1.0 / vec2(textureSize(uDustW, 0));
  dd.b = texture(uDustW, uvW).b;
#endif
  float D = dd.r, Db = dd.b, rift = clamp(dd.a / max(D, 1e-4), 0.0, 1.0) * uRiftDark;
  vec3 l = texture(uDust, uv - vec2(px.x, 0.0)).rgb, r = texture(uDust, uv + vec2(px.x, 0.0)).rgb, b = texture(uDust, uv - vec2(0.0, px.y)).rgb, t = texture(uDust, uv + vec2(0.0, px.y)).rgb;
  if (uGenOn > 0.5) { l *= genShift(uv - vec2(px.x, 0.0)); r *= genShift(uv + vec2(px.x, 0.0)); b *= genShift(uv - vec2(0.0, px.y)); t *= genShift(uv + vec2(0.0, px.y)); }
  vec2 gs = vec2(r.g - l.g, t.g - b.g) * 0.5 * uGrad, gb = vec2(r.b - l.b, t.b - b.b) * 0.5 * uGrad;
#ifdef WIDE
  gb = vec2(texture(uDustW, uvW + vec2(pxW.x, 0.0)).b - texture(uDustW, uvW - vec2(pxW.x, 0.0)).b, texture(uDustW, uvW + vec2(0.0, pxW.y)).b - texture(uDustW, uvW - vec2(0.0, pxW.y)).b) * 0.5 * uGradW;
  vec3 I = texture(uLight, uvW).rgb; vec2 way = texture(uWay, uvW).xy;
#else
  vec3 I = texture(uLight, uv).rgb; vec2 way = texture(uWay, uv).xy;
#endif
  float shade = clamp(1.0 + uRelief * (0.30 * facing(gs, way) + 0.70 * facing(gb, way)), 0.25, 2.1);
  float kshade = clamp(1.0 + uKeyRelief * (0.22 * facing(gs, uKey) + 0.78 * facing(gb, uKey)), 0.18, 2.2);
  vec3 trans = exp(-D * uKappa);
  float amount = 1.0 - exp(-uDepth * D);
  // Many bright stars together must not wash the dust out: over half of uMost the light rolls off softly towards uMost.
  float Il = dot(I, LUMA), knee = 0.5 * uMost;
  if (Il > knee) I *= (knee + (uMost - knee) * (1.0 - exp(-(Il - knee) / (uMost - knee)))) / Il;
  // Light that comes back out of thick dust has lost its blue on the way: thin veils bluish, thick banks warm.
  vec3 deep = exp(-(uKappa - dot(uKappa, vec3(1.0 / 3.0))) * min(D, 3.0) * uRedden);
  vec3 scatter = I * uBlue * deep * (amount * exp(-0.20 * D - 0.04 * D * D) * shade) * uAlbedo * (1.0 - rift);
  float thick = smooth01(0.15, 1.6, Db);
  vec3 tone = mix(uThin, uThick, thick);
  float lit = (1.0 - exp(-D)) * exp(-0.50 * D), veil = (1.0 - exp(-0.8 * Db)) * exp(-0.35 * Db);
  vec3 ambient = uAmbient * tone * (0.72 * lit * kshade + 0.26 * veil) * (1.0 - 0.85 * rift) * max(0.0, 1.0 + uSideDust * toSide);
  vec4 e0 = texture(uEmis, uv);
#ifdef WIDE
  vec3 e1 = textureLod(uEmisW, uvW, uLod1).rgb, e2 = textureLod(uEmisW, uvW, uLod2).rgb;
#else
  vec3 e1 = textureLod(uEmis, uv, uLod1).rgb, e2 = textureLod(uEmis, uv, uLod2).rgb;
#endif
  float glow = (uNebGlow + uNebLit * dot(I, LUMA)) * (0.7 + 0.3 * kshade);
  vec3 emis = ((0.58 * e0.rgb + 0.42 * e1) * glow + e2 * 0.30 * uNebGlow) * shift * exp(-1.2 * dd.a * uRiftDark);
#ifdef TINT
  { vec3 own = max(1.0 + texture(uTintMap, uv).rgb, 0.0); ambient *= own; scatter *= own; }
#endif
  oAll = vec4(sky * trans + ambient * uGDust * uTintDust + scatter * uGLight * uTintLight + emis * uGNeb, 1.0);
}
`;

/**
 * (D6016) The same for one tile of a picture too large for one go (star-space-out.ts): the fine dust is the tile's
 * own; what is broad is read from the whole picture's dust map, so that neighbouring tiles agree.
 */
export const FS_COMPOSE_WIDE = FS_COMPOSE.replace('#version 300 es', '#version 300 es\n#define WIDE 1');
/** (D6020) The same programs where a dust cloud has a colour of its own (and so for FS_GROUND, star-space-3d-shaders.ts). */
export const tinted = (fs: string): string => fs.replace('#version 300 es', '#version 300 es\n#define TINT 1');

/** One of the map's stars as a light: a square as wide as its image reaches. */
export const VS_STAR = HEAD + `
layout(location = 0) in vec4 aStar;   // where it is on the picture (points, y down), how bright, how much of the dust lies before it
layout(location = 1) in vec4 aTone;   // its colour; how strong
layout(location = 2) in vec2 aUv;     // where it is on the dust map
layout(location = 3) in vec4 aOwn;    // (D6012) its own look: how much wider its image, how much more halo, its rays (-1 never, 0 by the rule, 1 always)
uniform sampler2D uDust; uniform vec2 uSize; uniform float uUnit, uDustOn; uniform vec3 uKappa;
out vec2 vD; out vec2 vC; flat out vec4 vStar; flat out vec3 vCol; flat out vec3 vOwn;
void main(){
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  float reach = min(260.0, 10.0 + 46.0 * sqrt(max(aStar.z, 0.0)));
  vD = c * reach; vC = c; vStar = aStar; vOwn = aOwn.xyz;
  vec3 att = uDustOn > 0.5 ? exp(-textureLod(uDust, aUv, 0.0).r * uKappa * aStar.w * 0.8) : vec3(1.0);
  vCol = aTone.rgb * att * aTone.a;
  vec2 at = aStar.xy + vD * uUnit * aOwn.x;
  gl_Position = vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, 0.0, 1.0);
}
`;

/** A star as a telescope shows a point of light: a hot core, a wide soft halo, and fine rays on the brightest. Out: all of it, and the core alone. */
export const FS_STAR = HEAD + `
uniform float uCore, uHalo, uHaloSize, uRays, uRaysFrom; uniform vec2 uTurn;
in vec2 vD; in vec2 vC; flat in vec4 vStar; flat in vec3 vCol; flat in vec3 vOwn;
layout(location = 0) out vec4 oAll; layout(location = 1) out vec4 oCore;
void main(){
  // (vD: the place within the image, in the design's points of a star of the usual size.)
  float r2 = dot(vD, vD), flux = vStar.z;
  float edge = 1.0 - smoothstep(0.78, 1.0, length(vC));
  float core = exp(-r2 / (2.0 * uCore * uCore)) / (6.2831853 * uCore * uCore);
  float halo = pow(1.0 + r2 / (uHaloSize * uHaloSize), -1.55) * 0.030 * uHalo * vOwn.y;
  float wide = pow(1.0 + r2 / 676.0, -1.5) * 0.00022 * uHalo * vOwn.y;
  float hot = min(1.0, core * 6.0);
  vec3 c = vCol * (1.0 - hot * 0.55) + hot * 0.55 * max(max(vCol.r, vCol.g), vCol.b);
  vec3 all = flux * (core + (halo + wide) * edge) * c;
  // (D6012) A star told always to have light spikes has them however faint it is, and whatever the look's rays are set to.
  float over = vOwn.z > 0.5 ? max(flux - uRaysFrom, 5.0) : flux - uRaysFrom, rays = vOwn.z > 0.5 ? max(uRays, 1.0) : uRays;
  if (over > 0.0 && rays > 0.0 && vOwn.z > -0.5) {
    float k = over * 0.0042 * rays, L = 7.0 + 9.5 * sqrt(max(flux, vOwn.z > 0.5 ? 2.0 : 0.0));
    float u = vD.x * uTurn.x + vD.y * uTurn.y, w = -vD.x * uTurn.y + vD.y * uTurn.x;
    float sp = exp(-(w / 0.72) * (w / 0.72)) * exp(-abs(u) / L) / (1.0 + abs(u) / 6.0) + exp(-(u / 0.72) * (u / 0.72)) * exp(-abs(w) / L) / (1.0 + abs(w) / 6.0);
    all += k * sp * edge * (vCol * 0.7 + 0.3 * max(max(vCol.r, vCol.g), vCol.b));
  }
  oAll = vec4(all, 1.0);
  oCore = vec4(flux * core * c, 1.0);
}
`;

/** A picture at half its size. */
export const FS_HALF = HEAD + `
uniform sampler2D uSrc; layout(location = 0) out vec4 o;
void main(){ o = texture(uSrc, gl_FragCoord.xy * 2.0 / vec2(textureSize(uSrc, 0))); }
`;

/** One way of a two-way blur (the lens's glow). */
export const FS_BLUR = HEAD + `
uniform sampler2D uSrc; uniform vec2 uDir; uniform float uSigma; layout(location = 0) out vec4 o;
void main(){
  vec2 px = 1.0 / vec2(textureSize(uSrc, 0)), uv = gl_FragCoord.xy * px;
  vec3 s = vec3(0.0); float w = 0.0;
  for (int i = -6; i <= 6; i++){ float x = float(i), k = exp(-x * x / (2.0 * uSigma * uSigma)); s += k * texture(uSrc, uv + uDir * px * x).rgb; w += k; }
  o = vec4(s / w, 1.0);
}
`;

/**
 * Lens and film, and the picture handed over as the layers an export stacks (uWhich): 0 the far sky alone; 1 the
 * layer that makes it space (dust, its light, nebulae, grain); 2 the layer that adds the stars' halos; 3 the layer
 * that adds their cores. Each layer, laid the ordinary way over what is under it, gives the next picture exactly.
 */
export const FS_LENS = HEAD + NOISE + `
uniform sampler2D uAll, uSky, uB0, uB1, uB2, uB3, uStars, uCores, uS0, uS1, uS2, uS3, uMean;
uniform float uAuto, uAutoLevel;   // a view that is mostly lit dust is exposed lower, as a camera would
float expose;
uniform int uWhich; uniform vec2 uSize; uniform vec4 uBloomW;
uniform float uBloom, uExposure, uSaturation, uCorners, uGrain, uStarsOn, uGStars;
uniform vec3 uMoodDark, uMoodLight; uniform vec2 uMiddle, uHalf;
// (D6016) A tile of a large picture: where it lies in the whole (from the bottom left), the whole's size (its glow and mean light are the whole's), and the grain's corner (from the top left).
uniform vec2 uPartAt, uWhole, uGrainAt;
layout(location = 0) out vec4 o;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
vec3 toScreen(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 lens(vec3 hdr, vec2 at){
  vec3 x = hdr * expose;
  float lum = dot(x, LUMA);
  x = max(lum + (x - lum) * uSaturation, 0.0);
  vec3 y = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  float t = smooth01(0.0, 0.5, dot(y, LUMA));
  y = clamp(y * mix(uMoodDark, uMoodLight, t), 0.0, 1.0);
  vec2 q = (at - uMiddle) / uHalf;
  return toScreen(y * (1.0 - uCorners * smooth01(0.35, 1.9, dot(q, q))));
}
vec4 layer(vec3 before, vec3 after){
  vec3 up = (after - before) / max(1.0 - before, 1e-6), dn = (before - after) / max(before, 1e-6);
  float a = clamp(max(max(max(up.r, up.g), up.b), max(max(dn.r, dn.g), dn.b)), 0.0, 1.0);
  if (a < 0.5 / 255.0) return vec4(0.0);
  vec3 c = clamp((after - before * (1.0 - a)) / max(a, 1e-6), 0.0, 1.0);
  return vec4(c * a, a);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uSize, at = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), uvB = (gl_FragCoord.xy + uPartAt) / uWhole;
  float mean = dot(texture(uMean, vec2(0.5)).rgb, LUMA);
  expose = uExposure * (uAuto > 0.0 && mean > uAutoLevel ? pow(uAutoLevel / mean, uAuto) : 1.0);
  vec3 sky = lens(texture(uSky, uv).rgb, at);
  if (uWhich == 0) { o = vec4(sky, 1.0); return; }
  uvec2 cell = uvec2(at + uGrainAt);
  uint h = hash2(cell, 11u), h2 = pcg(h), h3 = pcg(h2), h4 = pcg(h3);
  float grain = (unit(h) + unit(h2) + unit(h3) + unit(h4) - 2.0) * 1.7320508 * uGrain;
  vec3 B0 = texture(uAll, uv).rgb + uBloom * (uBloomW.x * texture(uB0, uvB).rgb + uBloomW.y * texture(uB1, uvB).rgb + uBloomW.z * texture(uB2, uvB).rgb + uBloomW.w * texture(uB3, uvB).rgb);
  vec3 F0 = clamp(lens(B0, at) + grain, 0.0, 1.0);
  if (uWhich == 1) { o = layer(sky, F0); return; }
  vec3 S = (texture(uStars, uv).rgb + uBloom * (uBloomW.x * texture(uS0, uvB).rgb + uBloomW.y * texture(uS1, uvB).rgb + uBloomW.z * texture(uS2, uvB).rgb + uBloomW.w * texture(uS3, uvB).rgb)) * uGStars;
  vec3 cores = texture(uCores, uv).rgb * uGStars;
  vec3 Fh = clamp(lens(B0 + max(S - cores, 0.0), at) + grain, 0.0, 1.0);
  if (uWhich == 2) { o = layer(F0, Fh); return; }
  vec3 F1 = clamp(lens(B0 + S, at) + grain, 0.0, 1.0);
  o = layer(Fh, F1);
}
`;
