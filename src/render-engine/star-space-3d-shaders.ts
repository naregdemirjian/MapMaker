// (D6013) The shaders of "Deep space" in 3D (star-space-3d.ts): the sums of star-look/space-3d-math.ts, done by the
// graphics card for every point. The dust is the flat map's own picture of it (FS_GROUND: what FS_COMPOSE shows at
// each place of the ground), standing in space as a thin wavy layer (FS_WAVE) that every line of sight is followed
// through (FS_SPACE3D). Nothing is taken from the screen but the line of sight itself: the layer, its slices and
// their fineness are of the ground, so nothing swims when the camera moves.
import { HEAD, NOISE } from './star-space-shaders.ts';

/**
 * The layer over the whole ground: how high its middle stands (red; light-years, for waves of full strength) and
 * how thick it is (green; as a share of the look's thickness), and how much dust lies there, smoothed (blue: thick
 * dust stands higher). That dust is the map's own without its smaller generations, so that the layer keeps its shape
 * at every zoom. Lattices: 0 the waves, 1 the thickness.
 */
export const FS_WAVE = HEAD + NOISE + `
uniform uvec2 uI[2]; uniform vec2 uF[2]; uniform uint uSeed[2];
uniform vec2 uStep;            // waves to a point of this picture
uniform sampler2D uDust;       // the dust over the same ground, as large
layout(location = 0) out vec4 o;
void main(){
  vec2 p = gl_FragCoord.xy * uStep;
  float z = 12.0 * fbm(uI[0], uF[0] + p, 3.0, uSeed[0]);
  float s = 0.50 + 0.80 * clamp(fbm(uI[1], uF[1] + p * (50.0 / 30.0), 3.0, uSeed[1]) + 0.5, 0.0, 1.0);
  o = vec4(z, s, texelFetch(uDust, ivec2(gl_FragCoord.xy), 0).b, 1.0);
}
`;

/** A picture copied point for point. */
export const FS_COPY = HEAD + `
uniform sampler2D uSrc; layout(location = 0) out vec4 o;
void main(){ o = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0); }
`;

/**
 * What the flat map shows at each place of a square of ground (the sums of FS_COMPOSE, point for point of the dust
 * map, without the far sky): out 0 the dust's own light (the galaxy's and the stars') and how much dust there is;
 * out 1 the nebulae's glow.
 */
export const FS_GROUND = HEAD + NOISE + `
uniform sampler2D uDust, uEmis, uLight, uWay;
uniform vec3 uMx, uMy;                  // light-years on the map to a point of the picture seen from straight above
uniform vec4 uRect;                     // the dust map (light-years)
uniform float uGrad;                    // dust-map points to a design point
uniform vec3 uKappa, uBlue, uThin, uThick, uAmbient, uTintDust, uTintLight;
uniform float uMost, uRedden, uRiftDark; uniform float uDepth, uAlbedo, uRelief, uKeyRelief, uMeanDust, uNebGlow, uNebLit, uLod1, uLod2;
uniform vec2 uKey;
uniform float uGDust, uGLight, uGNeb;
uniform vec2 uSide, uMiddle, uHalf; uniform float uSideDust;
#ifdef TINT
uniform sampler2D uTintMap;   // (D6020) a dust cloud's own colour, as in FS_COMPOSE
#endif
layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
float facing(vec2 g, vec2 l){ return dot(g, l) / ((length(g) + 0.012 * (uMeanDust + 1e-3)) * (length(l) + 1e-12)); }
void main(){
  vec2 px = 1.0 / vec2(textureSize(uDust, 0)), uv = gl_FragCoord.xy * px;
  vec2 P = uRect.xy + uv * uRect.zw;
  float toSide = 0.0;
  if (uSideDust > 0.0) { vec2 o = vec2(dot(uMx, vec3(P, 1.0)), dot(uMy, vec3(P, 1.0))); toSide = clamp(dot((o - uMiddle) / uHalf, uSide) / (abs(uSide.x) + abs(uSide.y)), -1.0, 1.0); }
  vec4 dd = texture(uDust, uv);
  float D = dd.r, Db = dd.b, rift = clamp(dd.a / max(D, 1e-4), 0.0, 1.0) * uRiftDark;
  vec3 l = texture(uDust, uv - vec2(px.x, 0.0)).rgb, r = texture(uDust, uv + vec2(px.x, 0.0)).rgb, b = texture(uDust, uv - vec2(0.0, px.y)).rgb, t = texture(uDust, uv + vec2(0.0, px.y)).rgb;
  vec2 gs = vec2(r.g - l.g, t.g - b.g) * 0.5 * uGrad, gb = vec2(r.b - l.b, t.b - b.b) * 0.5 * uGrad;
  vec3 I = texture(uLight, uv).rgb; vec2 way = texture(uWay, uv).xy;
  float shade = clamp(1.0 + uRelief * (0.30 * facing(gs, way) + 0.70 * facing(gb, way)), 0.25, 2.1);
  float kshade = clamp(1.0 + uKeyRelief * (0.22 * facing(gs, uKey) + 0.78 * facing(gb, uKey)), 0.18, 2.2);
  float amount = 1.0 - exp(-uDepth * D);
  float Il = dot(I, LUMA), knee = 0.5 * uMost;
  if (Il > knee) I *= (knee + (uMost - knee) * (1.0 - exp(-(Il - knee) / (uMost - knee)))) / Il;
  vec3 deep = exp(-(uKappa - dot(uKappa, vec3(1.0 / 3.0))) * min(D, 3.0) * uRedden);
  vec3 scatter = I * uBlue * deep * (amount * exp(-0.20 * D - 0.04 * D * D) * shade) * uAlbedo * (1.0 - rift);
  float thick = smooth01(0.15, 1.6, Db);
  vec3 tone = mix(uThin, uThick, thick);
  float lit = (1.0 - exp(-D)) * exp(-0.50 * D), veil = (1.0 - exp(-0.8 * Db)) * exp(-0.35 * Db);
  vec3 ambient = uAmbient * tone * (0.72 * lit * kshade + 0.26 * veil) * (1.0 - 0.85 * rift) * max(0.0, 1.0 + uSideDust * toSide);
  vec4 e0 = texture(uEmis, uv);
  vec3 e1 = textureLod(uEmis, uv, uLod1).rgb, e2 = textureLod(uEmis, uv, uLod2).rgb;
  float glow = (uNebGlow + uNebLit * dot(I, LUMA)) * (0.7 + 0.3 * kshade);
  vec3 emis = ((0.58 * e0.rgb + 0.42 * e1) * glow + e2 * 0.30 * uNebGlow) * exp(-1.2 * dd.a * uRiftDark);
#ifdef TINT
  { vec3 own = max(1.0 + texture(uTintMap, uv).rgb, 0.0); ambient *= own; scatter *= own; }
#endif
  oA = vec4(ambient * uGDust * uTintDust + scatter * uGLight * uTintLight, D);
  oB = vec4(emis * uGNeb, Db);
}
`;

/**
 * The layer and the ground's pictures, for whoever follows a line through them: the fragment shader of space, and
 * the vertex shader of the stars (a star behind dust is dimmed).
 */
const LAYER = `
uniform sampler2D uWave; uniform vec4 uWaveRect;
uniform sampler2D uGA0, uGA1, uGA2, uGB0, uGB1, uGB2, uGG0, uGG1, uGG2;
uniform vec4 uLRect[3]; uniform float uLPpl[3]; uniform int uLevels;
uniform vec4 uLGenMade[3], uLGenNow[3]; uniform float uLGenOn[3];
uniform float uWaveAmt, uThick, uBump, uEndFrom, uEndTo, uGraze, uFold, uZr, uCover, uPart, uStrideMost, uThinTo;
uniform vec2 uNearFade;
uniform vec3 uKappa;
// How much of a bell curve lies below u widths from its middle.
float Phi(float u){
  float x = abs(u) * 0.70710678, t = 1.0 / (1.0 + 0.3275911 * x);
  float e = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x);
  return u < 0.0 ? 0.5 - 0.5 * e : 0.5 + 0.5 * e;
}
// The layer at a place: how high its middle stands, and how thick it is (light-years). px: how wide, there, one point
// of the picture is. Never thinner than a point; and never thicker than a few, or the dust would blur close in.
vec2 layerAt(vec2 P, float px){
  vec3 w = textureLod(uWave, (P - uWaveRect.xy) / uWaveRect.zw, 0.0).rgb;
  return vec2(w.r * uWaveAmt + uBump * 1.5 * (1.0 - exp(-w.b / 1.5)), max(min(w.g * uThick, uThinTo * px), 0.8 * px));
}
// The dust ends beyond the map.
float fadeAt(vec2 P){ float t = clamp((length(P) - uEndFrom) / max(uEndTo - uEndFrom, 1e-3), 0.0, 1.0); return 1.0 - t * t * (3.0 - 2.0 * t); }
// Close to the camera the dust thins out, as mist flown through (away: how far off, as a share of the way to the place circled).
float mistAt(float away){ float t = clamp((away - uNearFade.x) / (uNearFade.y - uNearFade.x), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
// How far the next step goes: long away from the layer, short in it (uPart: widths of the layer to a step), so that a
// line that only grazes a fold meets it as smoothly as one that passes through. Later steps grow a little.
float strideAt(float u, float sig, float vz, float vh, int i){
  float gap = max(abs(u) - 2.5, 0.0) * 0.8 + uPart;
  return clamp(gap * sig / (abs(vz) + 0.3 * vh), 0.0, uStrideMost) * (1.0 + 0.015 * float(i));
}
// Where in a step its dust is met: the middle of the part of the layer (two widths each way) the step passes.
float meetAt(float s0, float u0, float s1, float u1){
  float d = u1 - u0; if (abs(d) < 1e-4) return 0.5 * (s0 + s1);
  float m = 0.5 * (clamp(u0, -2.0, 2.0) + clamp(u1, -2.0, 2.0));
  return s0 + (s1 - s0) * clamp((m - u0) / d, 0.0, 1.0);
}
float lightShare(float q, float y){ return y < 1e-3 ? q : (1.0 - exp(-q * y)) / (1.0 - exp(-y)); }
void levelAt(int i, vec2 uv, float lod, out vec4 a, out vec4 b){
  if (i == 0) { a = textureLod(uGA0, uv, lod); b = textureLod(uGB0, uv, lod); }
  else if (i == 1) { a = textureLod(uGA1, uv, lod); b = textureLod(uGB1, uv, lod); }
  else { a = textureLod(uGA2, uv, lod); b = textureLod(uGB2, uv, lod); }
}
// While the zoom moves, the generations of clouds are brought to the weights of the zoom as it is now (as on the flat map).
float shiftAt(int i, vec2 uv, float lod){
  if (uLGenOn[i] < 0.5) return 1.0;
  vec4 g = i == 0 ? textureLod(uGG0, uv, lod) : i == 1 ? textureLod(uGG1, uv, lod) : textureLod(uGG2, uv, lod);
  vec4 f = (1.0 - uLGenNow[i] + uLGenNow[i] * g) / max(1.0 - uLGenMade[i] + uLGenMade[i] * g, vec4(1e-3));
  return f.r * f.g * f.b * f.a;
}
// What the flat map shows at a place of the ground, from the finest picture that holds the place.
// foot: how wide, in light-years, the place is that one point of the picture shows.
void groundAt(vec2 P, float foot, out vec4 A, out vec4 B){
  A = vec4(0.0); B = vec4(0.0);
  float left = 1.0;
  for (int i = 0; i < 3; i++){
    if (i >= uLevels) break;
    vec2 uv = (P - uLRect[i].xy) / uLRect[i].zw;
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    if (edge <= 0.0 && i < uLevels - 1) continue;
    float w = i == uLevels - 1 ? 1.0 : clamp(edge / 0.06, 0.0, 1.0);
    float lod = max(0.0, log2(max(foot * uLPpl[i], 1e-3)));
    vec4 a, b; levelAt(i, uv, lod, a, b);
    float s = shiftAt(i, uv, lod);
    if (s != 1.0) { float d0 = 0.9 * a.a; a.rgb *= d0 > 1e-3 ? (1.0 - exp(-d0 * s)) / (1.0 - exp(-d0)) : s; a.a *= s; b.rgb *= s; }
    A += left * w * a; B += left * w * b; left *= 1.0 - w;
    if (left <= 0.001) break;
  }
}
// The dust alone, smoothed over foot light-years.
float dustAt(vec2 P, float foot){
  float D = 0.0, left = 1.0;
  for (int i = 0; i < 3; i++){
    if (i >= uLevels) break;
    vec2 uv = (P - uLRect[i].xy) / uLRect[i].zw;
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    if (edge <= 0.0 && i < uLevels - 1) continue;
    float w = i == uLevels - 1 ? 1.0 : clamp(edge / 0.06, 0.0, 1.0);
    float lod = max(0.0, log2(max(foot * uLPpl[i], 1e-3)));
    float d = (i == 0 ? textureLod(uGA0, uv, lod).a : i == 1 ? textureLod(uGA1, uv, lod).a : textureLod(uGA2, uv, lod).a) * shiftAt(i, uv, lod);
    D += left * w * d; left *= 1.0 - w;
    if (left <= 0.001) break;
  }
  return D;
}
// The part of a line (a place O on it, its way v) that can meet dust: between the layer's highest and lowest, within the ground kept.
vec2 reachOf(vec3 O, vec3 v, float s0, float s1){
  if (abs(v.z) > 1e-5) { float ta = (uZr - O.z) / v.z, tb = (-uZr - O.z) / v.z; s0 = max(s0, min(ta, tb)); s1 = min(s1, max(ta, tb)); }
  else if (abs(O.z) > uZr) return vec2(0.0, -1.0);
  float a = dot(v.xy, v.xy), b = dot(O.xy, v.xy), c = dot(O.xy, O.xy) - uCover * uCover;
  if (a > 1e-9) { float disc = b * b - a * c; if (disc <= 0.0) return vec2(0.0, -1.0); float q = sqrt(disc); s0 = max(s0, (-b - q) / a); s1 = min(s1, (-b + q) / a); }
  else if (c > 0.0) return vec2(0.0, -1.0);
  return vec2(s0, s1);
}
`;

/**
 * Space seen in 3D, put together for each point of the picture, as light (not yet for the screen): the far sky all
 * round, dimmed and reddened by the dust before it; and the dust layer, each line of sight followed through it over
 * the ground. Out: all of it, and the far sky alone (as FS_COMPOSE: the lens and the layers are the flat map's).
 */
export const FS_SPACE3D = HEAD + NOISE + LAYER + `
uniform vec3 uTarget, uRight, uUp, uToward; uniform float uNear, uScale; uniform vec2 uCentre; uniform float uH;
uniform int uMaxSteps;
uniform float uGSky, uDustOn;
// The far sky: its own lens (points of the picture to a radian), and the flat map's sky sheet.
uniform float uSkyLens, uSkyFd; uniform uvec2 uSkyI[3]; uniform vec2 uSkyF[3]; uniform uint uSkySeed;
uniform float uSkyShare, uSkyGain, uSkySigma; uniform vec3 uSkyGlow;
uniform vec2 uSide, uMiddle, uHalf; uniform float uSideSky;
layout(location = 0) out vec4 oAll; layout(location = 1) out vec4 oSky;
// The far sky at a place of its sheet (points of the design). ang: how far from the sheet's middle that is on the
// sky (radians): out there the sheet is stretched sideways, and a star is drawn round all the same.
vec3 farSky(vec2 s, float ang, uint seed){
  float squeeze = ang > 1e-3 ? sin(ang) / ang : 1.0;
  vec2 rad = length(s) > 1e-3 ? normalize(s) : vec2(1.0, 0.0), tan_ = vec2(-rad.y, rad.x);
  float crowd = smooth01(-0.16, 0.26, fbm(uSkyI[1], uSkyF[1] + s / 460.0, 4.0, seed + 7u));
  float haze = (0.35 + crowd) * (0.6 + 0.55 * (fbm(uSkyI[2], uSkyF[2] + s / 110.0, 4.0, seed + 9u) + 0.5));
  vec3 sky = haze * uSkyGlow;
  vec2 g = uSkyF[0] + s / 5.0, cell = floor(g), f = g - cell;
  uvec2 c0 = uSkyI[0] + uvec2(ivec2(cell));
  float keep = uSkyShare * (0.30 + 0.70 * crowd) * min(1.0 / max(squeeze, 0.3), 2.5), norm = 1.0 / (6.2831853 * uSkySigma * uSkySigma);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    uvec2 c = c0 + uvec2(ivec2(i, j));
    uint h = hash2(c, seed);
    if (unit(h) >= keep) continue;
    uint h2 = pcg(h), h3 = pcg(h2), h4 = pcg(h3), h5 = pcg(h4);
    vec2 d = (vec2(float(i), float(j)) + vec2(unit(h2), unit(h3)) - f) * 5.0;
    d = rad * dot(d, rad) + tan_ * dot(d, tan_) * squeeze;
    float flux = min(1.6, 0.0095 * pow(max(unit(h4), 1e-5), -0.8695652));
    float t = unit(h5);
    vec3 col = t < 0.26 ? vec3(1.0, 0.7157, 0.4793) : t < 0.60 ? vec3(1.0, 0.9047, 0.7913) : t < 0.88 ? vec3(0.8879, 0.9131, 1.0) : vec3(0.5972, 0.6939, 1.0);
    sky += flux * uSkyGain * col * exp(-dot(d, d) / (2.0 * uSkySigma * uSkySigma)) * norm;
  }
  return sky;
}
void main(){
  vec2 o = vec2(gl_FragCoord.x, uH - gl_FragCoord.y);
  // ---- the far sky, all round
  vec2 q = vec2(o.x - uCentre.x, uCentre.y - o.y); float qr = length(q), al = qr / uSkyLens;
  vec3 dir = -uToward * cos(al) + (qr > 1e-6 ? (uRight * q.x + uUp * q.y) / qr * sin(al) : vec3(0.0));
  float ang = acos(clamp(-dir.z, -1.0, 1.0)), hl = length(dir.xy);
  vec2 e = hl > 1e-6 ? dir.xy / hl : vec2(0.0);
  float tb = clamp((ang - 1.3962634) / 0.3490659, 0.0, 1.0), below = 1.0 - tb * tb * (3.0 - 2.0 * tb);
  vec3 sky = vec3(0.0);
  if (below > 0.0) sky += below * farSky(uSkyFd * ang * vec2(e.x, -e.y), ang, uSkySeed);
  if (below < 1.0) sky += (1.0 - below) * farSky(uSkyFd * (3.1415927 - ang) * vec2(e.x, -e.y), 3.1415927 - ang, uSkySeed + 977u);
  if (uSideSky > 0.0) {
    float toSide = clamp(dot((o - uMiddle) / uHalf, uSide) / (abs(uSide.x) + abs(uSide.y)), -1.0, 1.0), s = 0.5 + 0.5 * toSide;
    sky += uSkyGlow * uSideSky * (0.25 * s + 3.2 * s * s * s * s);
  }
  sky *= uGSky;
  oSky = vec4(sky, 1.0);
  if (uDustOn < 0.5) { oAll = vec4(sky, 1.0); return; }
  // ---- the line of sight through this point (as deepFloor in camera.ts)
  float a = q.x / uScale, b = q.y / uScale;
  vec3 O = uTarget + uRight * a + uUp * b, Dc = uToward - (uRight * a + uUp * b) * uNear;
  float lenDc = length(Dc); vec3 v = -Dc / lenDc;
  vec2 se = reachOf(O, v, uNear > 0.0 ? -0.95 * lenDc / uNear : -1e6, 1e6);
  vec3 col = vec3(0.0), Tc = vec3(1.0); float Tb = 1.0;
  if (se.y > se.x) {
    float sa = se.x, kbar = dot(uKappa, vec3(1.0 / 3.0)), vh = length(v.xy);
    float plain = 1.0 / max(abs(v.z), uGraze), lean = vh / max(abs(v.z), uGraze), wide = sqrt(1.0 / max(abs(v.z), 0.2));
    vec3 pa = O + v * sa; vec2 la = layerAt(pa.xy, (1.0 + sa * uNear / lenDc) / uScale); float ua = (pa.z - la.x) / la.y;
    for (int i = 0; i < 160; i++) {
      if (i >= uMaxSteps || sa >= se.y || Tb < 0.004) break;
      float ds = strideAt(ua, la.y, v.z, vh, i), sb = min(sa + ds, se.y);
      float px = (1.0 + sb * uNear / lenDc) / uScale;   // how wide, here, one point of the picture is
      vec3 pb = O + v * sb; vec2 lb = layerAt(pb.xy, px); float ub = (pb.z - lb.x) / lb.y;
      float share = abs(Phi(ub) - Phi(ua));
      if (share > 0.0008) {
        float sig = 0.5 * (la.y + lb.y), sj = meetAt(sa, ua, sb, ub);
        vec2 P = O.xy + v.xy * sj;
        float fade = fadeAt(P) * mistAt(1.0 + sj * uNear / lenDc);
        if (fade > 0.0) {
          float path = mix(plain, min((sb - sa) / (sig * max(abs(ub - ua), 1e-4)), 1.0 / uGraze), uFold);
          float foot = max(px * wide, 0.5 * sig * min(abs(clamp(ub, -2.0, 2.0) - clamp(ua, -2.0, 2.0)), 2.0) * lean);
          vec4 GA, GB; groundAt(P, foot, GA, GB);
          float tbar = kbar * GA.a, qd = fade * share * path, qe = fade * share * min(path, 2.0);
          col += Tb * (GA.rgb * lightShare(qd, tbar) + GB.rgb * lightShare(qe, tbar));
          Tb *= exp(-tbar * qd); Tc *= exp(-uKappa * GA.a * qd);
        }
      }
      sa = sb; ua = ub; la = lb;
    }
  }
  oAll = vec4(sky * Tc + col, 1.0);
}
`;

/**
 * One of the map's stars as a light, where it stands in space (the fragment shader is the flat map's FS_STAR). A
 * star behind dust on the camera's line of sight is dimmer and redder: the line from the star to the camera is
 * followed through the layer. Seen from nearly straight above the flat map's own rule counts instead (uStar3),
 * so that the glide between the views does not jump.
 */
export const VS_STAR3D = HEAD + LAYER + `
layout(location = 0) in vec4 aStar;   // where it is on the picture (points, y down), how bright, how much of the dust lies before it by the flat map's rule
layout(location = 1) in vec4 aTone;   // its colour; how strong
layout(location = 2) in vec2 aUv;     // where it is on the map (light-years)
layout(location = 3) in vec4 aOwn;    // its own look (as VS_STAR); the last: its height (light-years)
uniform vec2 uSize; uniform float uUnit, uDustOn;
uniform vec3 uCam, uToward; uniform float uNear, uStar3, uStarDim, uStarMost, uPx;
out vec2 vD; out vec2 vC; flat out vec4 vStar; flat out vec3 vCol; flat out vec3 vOwn;
void main(){
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
  float reach = min(260.0, 10.0 + 46.0 * sqrt(max(aStar.z, 0.0)));
  vD = c * reach; vC = c; vStar = aStar; vOwn = aOwn.xyz;
  vec3 att = vec3(1.0);
  if (uDustOn > 0.5) {
    vec3 S = vec3(aUv, aOwn.w);
    float flat_ = dustAt(S.xy, 0.3) * fadeAt(S.xy) * aStar.w * 0.8, deep = 0.0;
    if (uStar3 > 0.0) {
      vec3 dir = uNear > 0.0 ? uCam - S : uToward; float off = length(dir), far = uNear > 0.0 ? off - 0.05 / uNear : 1e5; dir /= off;
      vec2 se = reachOf(S, dir, 0.0, far);
      if (se.y > se.x) {
        float sa = se.x, vh = length(dir.xy), plain = 1.0 / max(abs(dir.z), uGraze);
        vec3 pa = S + dir * sa; vec2 la = layerAt(pa.xy, uPx); float ua = (pa.z - la.x) / la.y;
        for (int i = 0; i < 120; i++) {
          if (sa >= se.y) break;
          float sb = min(sa + strideAt(ua, la.y, dir.z, vh, i), se.y); vec3 pb = S + dir * sb; vec2 lb = layerAt(pb.xy, uPx); float ub = (pb.z - lb.x) / lb.y;
          float share = abs(Phi(ub) - Phi(ua));
          if (share > 0.0008) {
            float sj = meetAt(sa, ua, sb, ub); vec2 P = S.xy + dir.xy * sj;
            float path = mix(plain, min((sb - sa) / (0.5 * (la.y + lb.y) * max(abs(ub - ua), 1e-4)), 1.0 / uGraze), uFold);
            deep += dustAt(P, 0.3) * fadeAt(P) * mistAt(uNear > 0.0 ? dot(uCam - (S + dir * sj), uToward) * uNear : 1.0) * share * path;
          }
          sa = sb; ua = ub; la = lb;
        }
      }
    }
    // (Thick dust counts no more than so much: a bright star behind it is a faint red ember, not gone.)
    att = exp(-uKappa * mix(flat_, uStarMost * (1.0 - exp(-deep / uStarMost)) * uStarDim, uStar3));
  }
  vCol = aTone.rgb * att * aTone.a;
  vec2 at = aStar.xy + vD * uUnit * aOwn.x;
  gl_Position = vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, 0.0, 1.0);
}
`;
