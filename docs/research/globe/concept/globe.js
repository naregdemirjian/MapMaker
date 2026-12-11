// A planet seen from space, drawn by the graphics card (concept renderer for the globe plan, D400).
//
// One full-screen pass traces every pixel's ray against spheres: the planet (and its cloud shell and its
// atmosphere's shell), its moon and the Sun. Nothing is a mesh, so the edge of a world is exact at any distance and
// the cost depends on pixels, not on detail. The atmosphere is physically based (after S. Hillaire, "A Scalable and
// Production Ready Sky and Atmosphere Rendering Technique", 2020): two small tables made once per look (how much light
// gets through, and the light scattered many times), then a short march along each ray. Eclipses come from the overlap
// of the Sun's disc with the Moon's (or the Earth's) as seen from each point. Light is kept in floating point (HDR),
// then glow (bloom), exposure and a film curve (AgX) make the picture.
//
// Units: kilometres. Positions given to the card are relative to the camera, worked out in double precision first,
// so nothing shimmers at any scale.

const FULLSCREEN_VS = `#version 300 es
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
void medium(float h, out vec3 sR, out vec3 sM, out vec3 ext) {
  h = max(h, 0.0);
  float dR = exp(-h / u_rayleighH), dM = exp(-h / u_mieH);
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

const TRANS_LUT_W = 256, TRANS_LUT_H = 64, MS_LUT = 32;

const TRANSMITTANCE_FS = `#version 300 es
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

// Shared lookups of the two tables.
const LUTS = `
uniform sampler2D u_transLUT;
uniform sampler2D u_msLUT;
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
  uv = (uv * ${MS_LUT - 1}.0 + 0.5) / ${MS_LUT}.0;
  return texture(u_msLUT, uv).rgb;
}
// How much of the Sun's disc stands above the planet's horizon at radius r, Sun direction cosine mu (soft over the disc).
uniform float u_sunAng;
float aboveHorizon(float r, float mu) {
  float s = clamp(u_Rg / r, 0.0, 1.0);
  float muH = -sqrt(max(0.0, 1.0 - s * s));
  float elev = asin(clamp(mu, -1.0, 1.0)) - asin(clamp(muH, -1.0, 1.0));
  return smoothstep(-u_sunAng, u_sunAng, elev);
}
`;

const MULTISCAT_FS = `#version 300 es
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
  for (int i = 0; i < SQ; i++) for (int j = 0; j < SQ; j++) {
    float th = 2.0 * PI * (float(i) + 0.5) / float(SQ);
    float ph = acos(1.0 - 2.0 * (float(j) + 0.5) / float(SQ));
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
      vec3 sunT = transmittance(rr, muS) * aboveHorizon(rr, muS);
      vec3 st = exp(-ext * dt);
      vec3 S = sc * sunT / (4.0 * PI);
      L += T * (S - S * st) / max(ext, vec3(1e-9));
      F += T * (sc - sc * st) / max(ext, vec3(1e-9));
      T *= st;
    }
    if (tG > 0.0) {
      vec3 p = pos + dir * tG; vec3 n = normalize(p);
      float muS = dot(n, sun);
      L += T * transmittance(u_Rg, muS) * aboveHorizon(u_Rg + 0.01, muS) * max(muS, 0.0) * u_groundAlbedo / PI;
    }
    lum += L / float(SQ * SQ);
    fms += F / float(SQ * SQ);
  }
  o = vec4(lum / (1.0 - fms), 1.0);
}`;

// Normals for relief, from a height map (km) on a longitude/latitude grid: east and north slopes as a tangent-space
// normal, plus the water mask and the height for the atlas colours.
const NORMALS_FS = `#version 300 es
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

// ---------------------------------------------------------------- the scene
const SCENE_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
${MEDIUM}
${LUTS}
out vec4 o;
uniform vec2 u_res; uniform vec2 u_jit;
uniform vec3 u_right, u_up, u_fwd; uniform float u_tanHalf;
uniform int u_steps;

// The planet (centre relative to the camera; frame: world to the planet's own axes; pole in the world).
uniform vec3 u_pC; uniform mat3 u_pFrame; uniform vec3 u_pole;
uniform int u_kind;            // 0 textures, 1 terrestrial (made up), 2 giant, 3 lava, 4 ice, 5 textures without water
uniform float u_atmo;          // 1: has an atmosphere
// The Sun: centre relative to camera, relative to the planet and to the moon; its light at the planet; its surface's light.
uniform vec3 u_sC, u_sP, u_sM; uniform float u_Rs; uniform vec3 u_sunE; uniform vec3 u_sunL;
// The moon.
uniform float u_hasMoon; uniform vec3 u_mC, u_mP, u_pM; uniform float u_Rm; uniform mat3 u_mFrame; uniform float u_moonAlbedo;
uniform float u_moonRelief;

uniform sampler2D u_day, u_night, u_clouds, u_nrm, u_overlay, u_moonCol, u_moonNrm, u_stars, u_sunTex, u_ringTex;
uniform float u_hasDay, u_hasNight, u_hasClouds, u_hasNrm, u_hasOverlay, u_hasMoonTex, u_hasStars, u_hasRingTex;
uniform vec3 u_airglow;          // the upper air's own faint light (green, about 95 km up)
// A sharper picture of one place (its box: west, south, east, north in radians), by day or of the lights at night.
uniform sampler2D u_detail; uniform vec4 u_detBox; uniform float u_hasDetail, u_detNight;

// The look.
uniform float u_relief, u_glintRough, u_lights, u_cloudGain, u_cloudH, u_cloudShadow, u_albedoGain, u_saturation;
uniform vec3 u_lightTint, u_oceanTint, u_landTint;
uniform int u_ovMode; uniform float u_ovOpacity;
uniform float u_starGain, u_coronaGain, u_fill, u_cloudCover, u_cloudSpin;
uniform mat3 u_celestial;
uniform vec4 u_ring; uniform vec3 u_ringCol;   // inner, outer (planet radii), opacity, on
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
vec2 sphere(vec3 c, vec3 rd, float R, out vec3 cpOut) {
  float b = dot(c, rd);
  vec3 cp = b * rd - c;          // from the centre to the ray's closest point
  cpOut = cp;
  float h = R * R - dot(cp, cp);
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(b - h, b + h);
}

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
// Sunlight left at a planet-centred point x with the moon in the way (a solar eclipse).
float moonEclipse(vec3 x) {
  if (u_hasMoon < 0.5) return 1.0;
  vec3 toS = u_sP - x, toM = u_mP - x;
  if (dot(toS, toM) <= 0.0) return 1.0;
  float ds = length(toS), dm = length(toM);
  return 1.0 - discCover(u_Rs / ds, u_Rm / dm, angleBetween(toS / ds, toM / dm));
}
// Sunlight left at a moon-centred point y with the planet in the way (a lunar eclipse); red light bent through the
// planet's air reaches into the shadow.
vec3 planetEclipse(vec3 y) {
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
  return vec3(vis) + red;
}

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

vec3 saturate3(vec3 c, float s) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return max(vec3(0.0), mix(vec3(l), c, s)); }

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
  float k = u_relief * 0.9 * max(land, 0.0) / max(abs(land) + 0.0001, 0.0001);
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

float cloudAt(vec3 b) {
  if (u_kind == 0 || u_kind == 5) {
    if (u_hasClouds < 0.5) return 0.0;
    float c = sphereTex(u_clouds, lonlatUV(b)).r;
    return clamp((c - 0.06) * 1.15, 0.0, 1.0) * u_cloudGain;
  }
  if (u_cloudCover <= 0.0) return 0.0;
  return madeUpClouds(b) * u_cloudGain;
}

float ggx(float NdotH, float a) { float a2 = a * a; float d = NdotH * NdotH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float ringDensity(float r);

// The ground (or a giant's cloud tops) at planet-centred point x; also returns the cloud cover over it.
vec3 shadeGround(vec3 x, vec3 rd, vec3 l, out float cloudOver) {
  vec3 n = normalize(x);
  vec3 b = u_pFrame * n;
  vec3 east = normalize(cross(u_pole, n) + 1e-6);
  vec3 north = cross(n, east);
  vec2 uv = lonlatUV(b);
  vec2 duv = vec2((atan(b.y, b.x) - u_detBox.x) / (u_detBox.z - u_detBox.x), (u_detBox.w - asin(clamp(b.z, -1.0, 1.0))) / (u_detBox.w - u_detBox.y));
  vec2 ddx = dFdx(duv), ddy = dFdy(duv);
  float inDet = u_hasDetail > 0.5 ? smoothstep(0.0, 0.04, duv.x) * smoothstep(1.0, 0.96, duv.x) * smoothstep(0.0, 0.04, duv.y) * smoothstep(1.0, 0.96, duv.y) : 0.0;
  vec3 albedo, nrm = n, emit = vec3(0.0);
  float water = 0.0, hNorm = 0.5;
  if (u_kind == 0 || u_kind == 5) {
    albedo = u_hasDay > 0.5 ? sphereTex(u_day, uv).rgb : vec3(0.3);
    if (inDet > 0.0 && u_detNight < 0.5) albedo = mix(albedo, textureGrad(u_detail, duv, ddx, ddy).rgb, inDet);
    if (u_hasNrm > 0.5) {
      vec4 nt = sphereTex(u_nrm, uv);
      vec2 slope = (nt.rg * 2.0 - 1.0) / 4.0;
      nrm = normalize(n - u_relief * (slope.x * east + slope.y * north));
      water = u_kind == 0 ? nt.b : 0.0;
      hNorm = nt.a;
    }
    albedo = saturate3(albedo * u_albedoGain, u_saturation);
    albedo *= water > 0.5 ? u_oceanTint : u_landTint;
  } else {
    madeUpSurface(b, n, east, north, albedo, nrm, water, emit);
  }
  // The map laid over the ground.
  if (u_hasOverlay > 0.5 && u_ovMode > 0) {
    vec4 ov = sphereTex(u_overlay, uv);     // premultiplied, linear
    if (u_ovMode == 1) {                    // atlas globe: the map's colours, the sea by its depth
      float depth = clamp((0.55 - hNorm) / 0.25, 0.0, 1.0);
      vec3 sea = mix(vec3(0.42, 0.62, 0.78), vec3(0.06, 0.16, 0.36), pow(depth, 0.6));
      vec3 bare = vec3(0.62, 0.6, 0.52);
      albedo = water > 0.5 ? sea : mix(bare, ov.rgb / max(ov.a, 1e-4), ov.a);
      water = 0.0;
    } else if (u_ovMode == 2) {             // the photograph washed with the map's colours
      vec3 tint = ov.rgb / max(ov.a, 1e-4);
      float lum = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
      albedo = mix(albedo, tint * (0.35 + 1.6 * lum), ov.a * u_ovOpacity);
    } else if (u_ovMode == 3) {             // night: the map's colours glow faintly on the dark side
      emit += ov.rgb * u_ovOpacity * 0.01;
    } else if (u_ovMode == 4) {             // a glass globe: dark, the map's lines glowing, its rim lit
      float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
      albedo = vec3(0.004, 0.012, 0.02);
      emit += ov.rgb * u_ovOpacity * 0.03 + vec3(0.1, 0.55, 0.8) * rim * 0.012;
      water = 0.0;
    }
  }
  float muS = dot(n, l), muN = dot(nrm, l);
  float r = length(x);
  vec3 sunT = u_atmo > 0.5 ? transmittance(r, muS) : vec3(1.0);
  float vis = aboveHorizon(r + 0.01, muS) * moonEclipse(x);
  // Ring shadow on the planet.
  if (u_ring.w > 0.5) {
    float tr = -dot(x, u_pole) / dot(l, u_pole);
    if (tr > 0.0) { float rr = length(x + l * tr) / u_Rg; if (rr > u_ring.x && rr < u_ring.y) vis *= 1.0 - u_ring.z * ringDensity(rr); }
  }
  // Cloud cover over this point, and its shadow (the cloud the sunlight passes through on its way down).
  cloudOver = cloudAt(b);
  float shadow = 1.0;
  if (u_cloudShadow > 0.0) {
    vec3 xs = x + l * (u_cloudH / max(muS, 0.08));
    shadow = 1.0 - u_cloudShadow * cloudAt(u_pFrame * normalize(xs));
  }
  vec3 E = u_sunE * sunT * vis * shadow;
  vec3 diffuse = albedo / PI * E * max(muN, 0.0);
  // Sky light (a share of the scattered light) and a fill for stylised looks.
  float day = smoothstep(-0.25, 0.35, muS);
  vec3 sky = u_atmo > 0.5 ? albedo * u_sunE * multiScat(r, muS) * 4.0 * PI * 0.25 * vis : vec3(0.0);
  vec3 fill = albedo / PI * u_sunE * u_fill * (0.35 + 0.65 * max(dot(nrm, -rd), 0.0));
  vec3 col = diffuse + sky + fill;
  // Water: Fresnel and the Sun's glint.
  if (water > 0.5) {
    vec3 v = -rd; vec3 h = normalize(l + v);
    float NdotL = max(dot(n, l), 0.0), NdotV = max(dot(n, v), 1e-3), NdotH = max(dot(n, h), 0.0), VdotH = max(dot(v, h), 0.0);
    float F = 0.02 + 0.98 * pow(1.0 - VdotH, 5.0);
    float a = u_glintRough;
    float k = a * 0.5, G = NdotL / (NdotL * (1.0 - k) + k) * NdotV / (NdotV * (1.0 - k) + k);
    col += u_sunE * sunT * vis * shadow * F * ggx(NdotH, a) * G / (4.0 * NdotV) ;
    col += (0.02 + 0.98 * pow(1.0 - NdotV, 5.0)) * vec3(0.05, 0.09, 0.16) * u_sunE * day * vis;
  }
  // Lights on the night side.
  float night = smoothstep(0.03, -0.12, muS);
  if (u_hasNight > 0.5 && u_lights > 0.0 && (u_kind == 0)) {
    vec3 lights = sphereTex(u_night, uv).rgb;               // (the picture's moonlit land is left out)
    if (inDet > 0.0 && u_detNight > 0.5) lights = mix(lights, textureGrad(u_detail, duv, ddx, ddy).rgb, inDet);
    float city = lights.r * smoothstep(0.03, 0.25, lights.r);
    col += city * u_lightTint * u_lights * night * (1.0 - 0.7 * cloudOver);
  }
  col += emit * mix(1.0, 0.15, day);
  return col;
}

// Ring particles' density at r (planet radii): bands and gaps.
float ringDensity(float r) {
  float t = (r - u_ring.x) / (u_ring.y - u_ring.x);
  if (u_hasRingTex > 0.5) return texture(u_ringTex, vec2(t, 0.5)).a;
  float d = 0.55 + 0.25 * sin(t * 61.0) + 0.2 * sin(t * 173.0 + 1.0) + 0.15 * gnoise(vec3(t * 90.0, 0.5, 0.5));
  d *= smoothstep(0.0, 0.04, t) * smoothstep(1.0, 0.93, t);
  d *= 1.0 - 0.9 * smoothstep(0.62, 0.635, t) * smoothstep(0.69, 0.675, t);   // a dark gap
  return clamp(d, 0.0, 1.0);
}

vec3 shadeCloud(vec3 xc, vec3 rd, vec3 l, float c) {
  vec3 n = normalize(xc);
  float r = length(xc), mu = dot(n, l);
  vec3 sunT = u_atmo > 0.5 ? transmittance(r, mu) : vec3(1.0);
  float vis = aboveHorizon(r, mu) * moonEclipse(xc);
  float wrap = clamp((mu + 0.12) / 1.12, 0.0, 1.0);
  float fwd = pow(max(dot(rd, l), 0.0), 8.0) * 0.6;
  vec3 E = u_sunE * sunT * vis;
  vec3 col = E * 0.82 / PI * (wrap * (0.75 + 0.25 * c) + fwd);
  col += (u_atmo > 0.5 ? u_sunE * multiScat(r, mu) * PI * 0.5 * vis : vec3(0.0));
  col += vec3(0.85) / PI * u_sunE * u_fill * 0.6;
  return col;
}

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

vec3 shadeSun(vec3 s, vec3 rd) {
  vec3 n = normalize(s);
  float mu = max(dot(n, -rd), 0.0);
  float ld = (1.0 - 0.6 * (1.0 - mu)) / 0.8;
  vec3 limb = mix(vec3(1.0, 0.78, 0.55), vec3(1.0), pow(mu, 0.4));
  float g = dot(texture(u_sunTex, lonlatUV(n)).rgb, vec3(0.333));
  return u_sunL * ld * limb * mix(0.82, 1.18, g);
}

// The stars: the sky's picture where it has about a pixel a texel or more; zoomed in further, each texel's light is
// drawn as a small round dot at its middle, so that stars stay points (their light kept) instead of squares.
vec3 starsAt(vec3 rd) {
  vec3 c = u_celestial * rd;
  float ra = atan(c.y, c.x), dec = asin(clamp(c.z, -1.0, 1.0));
  vec2 uv = vec2(fract(0.5 - ra / (2.0 * PI)), 0.5 - dec / PI);
  vec2 size = vec2(textureSize(u_stars, 0));
  vec2 uv2 = vec2(fract(uv.x + 0.5) - 0.5, uv.y);
  float tpp = min(max(length(dFdx(uv) * size), length(dFdy(uv) * size)), max(length(dFdx(uv2) * size), length(dFdy(uv2) * size)));
  if (tpp > 0.5) return sphereTex(u_stars, uv).rgb;
  // (The sky's smooth glow, from a coarser level of the picture, is drawn smooth; only what stands above it is a star.)
  vec2 tc = uv * size, base = floor(tc - 0.5);
  float ppt = 1.0 / max(tpp, 1e-4), sig = 0.75;
  vec3 sum = textureLod(u_stars, uv, 3.0).rgb;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 cell = base + vec2(float(i), float(j));
    vec3 v = texelFetch(u_stars, ivec2(int(mod(cell.x, size.x)), int(clamp(cell.y, 0.0, size.y - 1.0))), 0).rgb;
    v = max(v - 1.6 * textureLod(u_stars, (cell + 0.5) / size, 3.0).rgb - 0.004, 0.0);
    float dp = length(tc - cell - 0.5) * ppt;
    sum += v * exp(-dp * dp / (2.0 * sig * sig)) * (ppt * ppt) / (2.0 * PI * sig * sig);
  }
  return sum;
}

vec3 background(vec3 rd) {
  vec3 col = vec3(0.0);
  if (u_hasStars > 0.5 && u_starGain > 0.0) col += starsAt(rd) * u_starGain;
  if (u_coronaGain > 0.0) {
    vec3 s = normalize(u_sC);
    float ang = angleBetween(rd, s) / u_sunAng;
    if (ang > 0.98) {
      vec3 sx = normalize(cross(s, abs(s.z) < 0.9 ? vec3(0, 0, 1) : vec3(1, 0, 0))), sy = cross(s, sx);
      float phi = atan(dot(rd, sy), dot(rd, sx));
      float str = 0.55 + 0.45 * pow(abs(cos(phi - 0.4)), 3.0) + 0.25 * gnoise(vec3(cos(phi) * 6.0, sin(phi) * 6.0, ang * 0.4));
      float k = pow(ang, -4.2) * mix(1.0, str, smoothstep(1.0, 2.5, ang));
      col += u_sunL * 1.6e-6 * u_coronaGain * k * vec3(1.0, 0.96, 0.9);
    }
  }
  return col;
}

void main() {
  vec2 ndc = (gl_FragCoord.xy + u_jit - 0.5 * u_res) / (0.5 * u_res.x);
  vec3 rd = normalize(u_fwd + ndc.x * u_tanHalf * u_right + ndc.y * u_tanHalf * u_up);
  vec3 l = normalize(u_sP);                       // the Sun's direction at the planet
  vec3 cpG, cpA, cpC, cpM, cpS;
  vec2 tg = sphere(u_pC, rd, u_Rg, cpG);
  vec2 ta = u_atmo > 0.5 ? sphere(u_pC, rd, u_Rt, cpA) : vec2(-1.0);
  vec2 tm = u_hasMoon > 0.5 ? sphere(u_mC, rd, u_Rm, cpM) : vec2(-1.0);
  vec2 ts = sphere(u_sC, rd, u_Rs, cpS);
  const float FAR = 1e30;
  float tG = tg.x > 0.0 ? tg.x : FAR, tM = tm.x > 0.0 ? tm.x : FAR, tS = ts.x > 0.0 ? ts.x : FAR;
  float tO = min(tG, min(tM, tS));
  vec3 Lb;
  float cloudOver = 0.0;
  vec3 gx = cpG - sqrt(max(0.0, u_Rg * u_Rg - dot(cpG, cpG))) * rd;      // planet-centred ground hit
  if (tO == tG && tG < FAR) Lb = shadeGround(gx, rd, l, cloudOver);
  else if (tO == tM && tM < FAR) Lb = shadeMoon(cpM - sqrt(max(0.0, u_Rm * u_Rm - dot(cpM, cpM))) * rd, rd);
  else if (tO == tS && tS < FAR) Lb = shadeSun(cpS - sqrt(max(0.0, u_Rs * u_Rs - dot(cpS, cpS))) * rd, rd);
  else Lb = background(rd);
  // Rings (between the camera and whatever is behind them).
  if (u_ring.w > 0.5) {
    float den = dot(rd, u_pole);
    float tr = abs(den) > 1e-6 ? dot(u_pC, u_pole) / den : -1.0;
    if (tr > 0.0 && tr < tO) {
      vec3 xr = tr * rd - u_pC; float rr = length(xr) / u_Rg;
      if (rr > u_ring.x && rr < u_ring.y) {
        float a = clamp(u_ring.z * ringDensity(rr), 0.0, 1.0);
        vec3 cp; vec2 sh = sphere(-xr, l, u_Rg, cp);           // the planet's shadow on the rings
        float lit = sh.x > 0.0 ? 0.0 : 1.0;
        float back = pow(max(dot(rd, l), 0.0), 6.0);
        vec3 ringCol = u_hasRingTex > 0.5 ? texture(u_ringTex, vec2((rr - u_ring.x) / (u_ring.y - u_ring.x), 0.5)).rgb : u_ringCol;
        float mu0 = abs(dot(l, u_pole)), muV = abs(den);
        vec3 rc = ringCol * u_sunE * lit * (2.0 * mu0 / (mu0 + muV + 1e-3) + 1.5 * back) / PI;   // (Lommel-Seeliger: a layer of particles)
        rc += ringCol / PI * u_sunE * u_fill * 0.5;
        Lb = mix(Lb, rc, a);
      }
    }
  }
  // Clouds over the ground (and over space, at the limb).
  if (u_atmo > 0.5 && (u_cloudGain > 0.0)) {
    vec3 cpC2; vec2 tc = sphere(u_pC, rd, u_Rg + u_cloudH, cpC2);
    if (tc.x > 0.0 && tc.x < tO) {
      vec3 xc = cpC2 - sqrt(max(0.0, (u_Rg + u_cloudH) * (u_Rg + u_cloudH) - dot(cpC2, cpC2))) * rd;
      float c = tO == tG ? cloudOver : cloudAt(u_pFrame * normalize(xc));
      float cosv = abs(dot(rd, normalize(xc)));
      float a = 1.0 - pow(1.0 - clamp(c, 0.0, 0.999), 1.0 / max(cosv, 0.12));
      Lb = mix(Lb, shadeCloud(xc, rd, l, c), a);
    }
  }
  vec3 L = Lb;
  if (u_atmo > 0.5 && ta.y > 0.0 && ta.x < tO) {
    float b = dot(u_pC, rd);
    float t0 = max(ta.x, 0.0), t1 = min(ta.y, tO);
    // The samples crowd toward the ray's lowest point, where the air is densest: the stretch before it (ending
    // there, or at the ground) and the stretch after it, each spaced quadratically.
    float tc = clamp(b, t0, t1);
    int N = u_steps;
    int NA = tc - t0 <= 1e-3 ? 0 : (t1 - tc <= 1e-3 ? N : N / 2);
    int NB = N - NA;
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float cosT = dot(rd, l);
    float pR = 3.0 / (16.0 * PI) * (1.0 + cosT * cosT);
    float g = u_mieG;
    float pM = 3.0 / (8.0 * PI) * (1.0 - g * g) * (1.0 + cosT * cosT) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * cosT, 1.5));
    vec3 T = vec3(1.0), S = vec3(0.0), E = vec3(0.0);
    bool glow = dot(u_airglow, u_airglow) > 0.0;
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
      vec3 x = cpA + (t - b) * rd;                 // planet-centred, precise
      float r = length(x);
      vec3 sR, sM, ext; medium(r - u_Rg, sR, sM, ext);
      float muS = dot(x, l) / r;
      float ecl = moonEclipse(x);
      vec3 sunT = transmittance(r, muS) * aboveHorizon(r, muS);
      vec3 ms = multiScat(r, muS);
      vec3 inS = ((sR * pR + sM * pM) * sunT + (sR + sM) * ms) * ecl;
      vec3 st = exp(-ext * dt);
      S += T * (inS - inS * st) / max(ext, vec3(1e-9));
      if (glow) { float q = (r - u_Rg - 95.0) / 4.5; E += T * u_airglow * exp(-q * q) * dt; }
      T *= st;
    }
    L = S * u_sunE + E + T * Lb;
  }
  o = vec4(L, 1.0);
}`;

// ---------------------------------------------------------------- glow, exposure and the film curve
const DOWN_FS = `#version 300 es
precision highp float;
uniform sampler2D u_src; uniform vec2 u_texel; uniform float u_clampMax;
out vec4 o;
vec3 s(vec2 uv) { return min(texture(u_src, uv).rgb, vec3(u_clampMax)); }
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * u_texel;
  vec2 t = u_texel;
  vec3 a = s(uv + t * vec2(-2, -2)), b = s(uv + t * vec2(0, -2)), c = s(uv + t * vec2(2, -2));
  vec3 d = s(uv + t * vec2(-1, -1)), e = s(uv + t * vec2(1, -1));
  vec3 f = s(uv + t * vec2(-2, 0)), g = s(uv), h = s(uv + t * vec2(2, 0));
  vec3 i = s(uv + t * vec2(-1, 1)), j = s(uv + t * vec2(1, 1));
  vec3 k = s(uv + t * vec2(-2, 2)), l = s(uv + t * vec2(0, 2)), m = s(uv + t * vec2(2, 2));
  vec3 r = (d + e + i + j) * 0.125 + (a + c + k + m) * 0.03125 + (b + f + h + l) * 0.0625 + g * 0.125;
  o = vec4(r, 1.0);
}`;
const UP_FS = `#version 300 es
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
const FINAL_FS = `#version 300 es
precision highp float;
uniform sampler2D u_hdr; uniform sampler2D u_bloom;
uniform vec2 u_outRes; uniform float u_ss;
uniform float u_exposure, u_bloomK, u_vignette, u_grain;
uniform int u_curve;
uniform vec3 u_sunScreen; uniform float u_spikes;
uniform float u_lookPower, u_lookSat;   // AgX's 'look' (Punchy: 1.35, 1.4)
out vec4 o;
// AgX (T. Sobotka's display transform, in the widely used polynomial form).
vec3 agx(vec3 c) {
  const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                          0.0784335999999992, 0.878468636469772, 0.0784336,
                          0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                           -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                           -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = inset * max(c, vec3(1e-10));
  c = clamp((log2(c) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = pow(max(c, vec3(0.0)), vec3(u_lookPower));
  c = luma + u_lookSat * (c - luma);
  c = outset * c;
  return clamp(pow(max(c, vec3(0.0)), vec3(2.2)), 0.0, 1.0);   // to linear, for the sRGB encoding below
}
vec3 punchy(vec3 x) {   // a contrasty filmic curve (Narkowicz's fit of the ACES curve)
  x *= 0.6;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 inRes = u_outRes * u_ss;
  vec3 acc = vec3(0.0);
  vec3 bl = texture(u_bloom, p / u_outRes).rgb;
  // Spikes of a camera's aperture round the Sun (only where it shows).
  vec3 spike = vec3(0.0);
  if (u_spikes > 0.0 && u_sunScreen.z > 0.0) {
    vec2 d = p - u_sunScreen.xy; float r = length(d) / u_outRes.x + 1e-4;
    float a = atan(d.y, d.x);
    float s6 = pow(abs(cos(3.0 * a + 0.3)), 400.0) + 0.5 * pow(abs(cos(3.0 * a + 0.3 + 1.5708)), 900.0);
    spike = vec3(1.0, 0.95, 0.88) * u_spikes * u_sunScreen.z * s6 * 0.002 / (r * r * 60.0 + r);
  }
  int n = int(u_ss);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    if (i >= n || j >= n) continue;
    vec2 q = (floor(p) * u_ss + vec2(float(i), float(j)) + 0.5) / inRes;
    vec3 c = texture(u_hdr, q).rgb + bl * u_bloomK + spike;
    c *= u_exposure;
    acc += u_curve == 1 ? punchy(c) : agx(c);
  }
  vec3 c = acc / float(n * n);
  vec2 v = p / u_outRes - 0.5;
  c *= 1.0 - u_vignette * dot(v, v) * 1.6;
  vec3 s = toSRGB(c);
  s += (ign(p) - 0.5) / 255.0 + u_grain * (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5);
  o = vec4(s, 1.0);
}`;

// ---------------------------------------------------------------- the renderer
export class Globe {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, depth: false, stencil: false });
    if (!gl) throw new Error('WebGL2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are not available');
    gl.getExtension('OES_texture_float_linear');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.gl = gl; this.canvas = canvas;
    this.vao = gl.createVertexArray();
    this.progs = {
      trans: this.program(TRANSMITTANCE_FS), ms: this.program(MULTISCAT_FS), normals: this.program(NORMALS_FS),
      scene: this.program(SCENE_FS), down: this.program(DOWN_FS), up: this.program(UP_FS), final: this.program(FINAL_FS),
    };
    this.tex = {};
    this.lutKey = '';
    this.blank = this.texture2D(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 0, 128]), false);
  }

  program(fs) {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        const lines = src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n');
        throw new Error(`shader: ${log}\n${lines.slice(0, 200)}`);
      }
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, FULLSCREEN_VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`program: ${gl.getProgramInfoLog(p)}`);
    const locs = new Map();
    return { p, u: (n) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n)); return locs.get(n); } };
  }

  texture2D(w, h, internal, format, type, data, mips = true, wrapS = null) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS ?? gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) { gl.generateMipmap(gl.TEXTURE_2D); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    return t;
  }

  /** A picture (ImageBitmap or canvas) as a texture; `srgb`: its colours are sRGB-encoded. */
  imageTexture(name, img, srgb = true, premultiply = false, wrap = null) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ?? gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    if (this.tex[name]) gl.deleteTexture(this.tex[name]);
    this.tex[name] = t;
    return t;
  }

  /** Half-float RGB data (Uint16Array, w × h × 3) as a texture (with its smaller levels). */
  halfTexture(name, w, h, data) {
    const gl = this.gl, rgba = new Uint16Array(w * h * 4);
    for (let i = 0, j = 0; i < w * h; i++, j += 3) { rgba[4 * i] = data[j]; rgba[4 * i + 1] = data[j + 1]; rgba[4 * i + 2] = data[j + 2]; rgba[4 * i + 3] = 0x3c00; }
    this.tex[name] = this.texture2D(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, rgba, true);
  }

  /** A height map (km, Float32Array w × h, rows from the north) and an optional water mask picture → normals. */
  heightNormals(name, w, h, heightsKm, radiusKm, water = null) {
    const gl = this.gl;
    const hTex = this.texture2D(w, h, gl.R32F, gl.RED, gl.FLOAT, heightsKm, false);
    gl.bindTexture(gl.TEXTURE_2D, hTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const out = this.texture2D(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, false);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
    gl.viewport(0, 0, w, h);
    const P = this.progs.normals;
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hTex); gl.uniform1i(P.u('u_height'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, water ?? this.blank); gl.uniform1i(P.u('u_water'), 1);
    gl.uniform2f(P.u('u_size'), w, h); gl.uniform1f(P.u('u_radius'), radiusKm); gl.uniform1f(P.u('u_hasWater'), water ? 1 : 0);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb); gl.deleteTexture(hTex);
    gl.bindTexture(gl.TEXTURE_2D, out);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    if (this.tex[name]) gl.deleteTexture(this.tex[name]);
    this.tex[name] = out;
  }

  target(w, h, internal = this.gl.RGBA16F) {
    const gl = this.gl;
    const tex = this.texture2D(w, h, internal, gl.RGBA, internal === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.HALF_FLOAT, null, false, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  }
  freeTarget(t) { if (!t) return; this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb); }

  setAtmosphere(prog, a) {
    const gl = this.gl, u = prog.u;
    gl.uniform1f(u('u_Rg'), a.Rg); gl.uniform1f(u('u_Rt'), a.Rt);
    gl.uniform3fv(u('u_rayleigh'), a.rayleigh); gl.uniform1f(u('u_rayleighH'), a.rayleighH);
    gl.uniform3fv(u('u_mieScat'), a.mieScat); gl.uniform3fv(u('u_mieAbs'), a.mieAbs);
    gl.uniform1f(u('u_mieH'), a.mieH); gl.uniform1f(u('u_mieG'), a.mieG);
    gl.uniform3fv(u('u_ozone'), a.ozone); gl.uniform1f(u('u_ozoneC'), a.ozoneC); gl.uniform1f(u('u_ozoneW'), a.ozoneW);
    gl.uniform1f(u('u_sunAng'), a.sunAng ?? 0.00465);
  }

  /** The two tables of an atmosphere (made again only when it changes). Returns their cost in ms. */
  prepareAtmosphere(a) {
    const key = JSON.stringify(a);
    if (key === this.lutKey) return 0;
    const t0 = performance.now();
    const gl = this.gl;
    this.freeTarget(this.trans); this.freeTarget(this.msT);
    this.trans = this.target(TRANS_LUT_W, TRANS_LUT_H);
    this.msT = this.target(MS_LUT, MS_LUT);
    gl.bindVertexArray(this.vao);
    let P = this.progs.trans;
    gl.useProgram(P.p); this.setAtmosphere(P, a);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.trans.fb); gl.viewport(0, 0, TRANS_LUT_W, TRANS_LUT_H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    P = this.progs.ms;
    gl.useProgram(P.p); this.setAtmosphere(P, a);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.trans.tex); gl.uniform1i(P.u('u_transLUT'), 0);
    gl.uniform1f(P.u('u_groundAlbedo'), a.groundAlbedo ?? 0.3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msT.fb); gl.viewport(0, 0, MS_LUT, MS_LUT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    syncFloat(gl);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.lutKey = key;
    return performance.now() - t0;
  }

  /**
   * Draws a frame. `f` is a frame description (see scenes.js): size, supersampling, camera, bodies, look, exposure.
   * Returns how long each part took (ms, with the card waited for: in software these are relative costs only).
   */
  render(f) {
    const gl = this.gl, times = {};
    const W = f.width, H = f.height, ss = f.ss ?? 1, IW = W * ss, IH = H * ss;
    let t = performance.now();
    times.tables = this.prepareAtmosphere(f.atmosphere);
    if (!this.hdr || this.hdr.w !== IW || this.hdr.h !== IH) {
      this.freeTarget(this.hdr); this.hdr = this.target(IW, IH);
      (this.blooms ?? []).forEach((b) => this.freeTarget(b));
      this.blooms = [];
      let w = IW, h = IH;
      for (let i = 0; i < 7 && w > 8 && h > 8; i++) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); this.blooms.push(this.target(w, h)); }
      this.bloomUp = this.blooms.map((b) => this.target(b.w, b.h));
    }
    // ---- the scene
    const P = this.progs.scene, u = P.u;
    gl.useProgram(P.p);
    this.setAtmosphere(P, f.atmosphere);
    const units = ['u_transLUT', 'u_msLUT', 'u_day', 'u_night', 'u_clouds', 'u_nrm', 'u_overlay', 'u_moonCol', 'u_moonNrm', 'u_stars', 'u_sunTex', 'u_ringTex', 'u_detail'];
    const texOf = { u_transLUT: this.trans.tex, u_msLUT: this.msT.tex, ...f.textures };
    units.forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texOf[name] ?? this.blank);
      gl.uniform1i(u(name), i);
    });
    const has = (n) => (f.textures[n] ? 1 : 0);
    gl.uniform1f(u('u_hasDay'), has('u_day')); gl.uniform1f(u('u_hasNight'), has('u_night'));
    gl.uniform1f(u('u_hasClouds'), has('u_clouds')); gl.uniform1f(u('u_hasNrm'), has('u_nrm'));
    gl.uniform1f(u('u_hasOverlay'), has('u_overlay')); gl.uniform1f(u('u_hasMoonTex'), has('u_moonCol'));
    gl.uniform1f(u('u_hasStars'), has('u_stars')); gl.uniform1f(u('u_hasRingTex'), has('u_ringTex'));
    gl.uniform3fv(u('u_airglow'), f.look.airglow ?? [0, 0, 0]);
    const db = f.detail?.box ?? [0, 0, 1, 1];
    gl.uniform1f(u('u_hasDetail'), has('u_detail')); gl.uniform1f(u('u_detNight'), f.detail?.night ? 1 : 0);
    gl.uniform4f(u('u_detBox'), db[0] * Math.PI / 180, db[1] * Math.PI / 180, db[2] * Math.PI / 180, db[3] * Math.PI / 180);
    gl.uniform2f(u('u_res'), IW, IH); gl.uniform2f(u('u_jit'), 0, 0);
    const c = f.camera;
    gl.uniform3fv(u('u_right'), c.right); gl.uniform3fv(u('u_up'), c.up); gl.uniform3fv(u('u_fwd'), c.fwd);
    gl.uniform1f(u('u_tanHalf'), Math.tan((c.fov * Math.PI) / 360));
    gl.uniform1i(u('u_steps'), f.steps ?? 32);
    const p = f.planet;
    gl.uniform3fv(u('u_pC'), p.c); gl.uniformMatrix3fv(u('u_pFrame'), false, colMajor(p.frame)); gl.uniform3fv(u('u_pole'), p.pole);
    gl.uniform1i(u('u_kind'), p.kind); gl.uniform1f(u('u_atmo'), f.atmosphere.on ? 1 : 0);
    gl.uniform3fv(u('u_sC'), f.sun.c); gl.uniform3fv(u('u_sP'), f.sun.p); gl.uniform3fv(u('u_sM'), f.sun.m ?? [0, 0, 0]);
    gl.uniform1f(u('u_Rs'), f.sun.R); gl.uniform3fv(u('u_sunE'), f.sun.E); gl.uniform3fv(u('u_sunL'), f.sun.L);
    const m = f.moon;
    gl.uniform1f(u('u_hasMoon'), m ? 1 : 0);
    if (m) {
      gl.uniform3fv(u('u_mC'), m.c); gl.uniform3fv(u('u_mP'), m.p); gl.uniform3fv(u('u_pM'), m.pm);
      gl.uniform1f(u('u_Rm'), m.R); gl.uniformMatrix3fv(u('u_mFrame'), false, colMajor(m.frame));
      gl.uniform1f(u('u_moonAlbedo'), m.albedo ?? 1); gl.uniform1f(u('u_moonRelief'), m.relief ?? 1);
    }
    const L = f.look;
    for (const [k, v] of Object.entries({
      u_relief: L.relief ?? 3, u_glintRough: L.glintRough ?? 0.2, u_lights: L.lights ?? 0, u_cloudGain: L.cloudGain ?? 1,
      u_cloudH: L.cloudH ?? 6, u_cloudShadow: L.cloudShadow ?? 0.6, u_albedoGain: L.albedoGain ?? 1, u_saturation: L.saturation ?? 1,
      u_ovOpacity: L.ovOpacity ?? 0.5, u_starGain: L.starGain ?? 0, u_coronaGain: L.coronaGain ?? 0, u_fill: L.fill ?? 0,
      u_cloudCover: L.cloudCover ?? 0, u_seed: L.seed ?? 1, u_sea: L.sea ?? 0, u_ice: L.ice ?? 0.25, u_moist: L.moist ?? 0,
      u_bands: L.bands ?? 14, u_glow: L.glow ?? 0,
    })) gl.uniform1f(u(k), v);
    gl.uniform3fv(u('u_lightTint'), L.lightTint ?? [1.0, 0.72, 0.42]); gl.uniform3fv(u('u_oceanTint'), L.oceanTint ?? [1, 1, 1]); gl.uniform3fv(u('u_landTint'), L.landTint ?? [1, 1, 1]);
    gl.uniform1i(u('u_ovMode'), L.ovMode ?? 0);
    const pal = L.palette ?? [];
    for (let i = 0; i < 7; i++) gl.uniform3fv(u(`u_c${i}`), pal[i] ?? [0.5, 0.5, 0.5]);
    gl.uniform4fv(u('u_ring'), L.ring ? [L.ring.inner, L.ring.outer, L.ring.opacity, 1] : [0, 0, 0, 0]);
    gl.uniform3fv(u('u_ringCol'), L.ring?.color ?? [0.8, 0.75, 0.65]);
    gl.uniformMatrix3fv(u('u_celestial'), false, colMajor(f.celestial ?? [1, 0, 0, 0, 1, 0, 0, 0, 1]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.fb);
    gl.viewport(0, 0, IW, IH);
    gl.bindVertexArray(this.vao);
    const bands = f.bands ?? 1;
    if (bands > 1) gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < bands; i++) {
      const y0 = Math.floor((IH * i) / bands), y1 = Math.floor((IH * (i + 1)) / bands);
      gl.scissor(0, y0, IW, y1 - y0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (bands > 1) gl.flush();
    }
    gl.disable(gl.SCISSOR_TEST);
    syncFloat(gl);
    times.scene = performance.now() - t; t = performance.now();
    // ---- glow: down the chain, then back up adding each level
    const D = this.progs.down;
    gl.useProgram(D.p);
    let src = this.hdr;
    for (const b of this.blooms) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(D.u('u_src'), 0); gl.uniform2f(D.u('u_texel'), 1 / src.w, 1 / src.h);
      gl.uniform1f(D.u('u_clampMax'), src === this.hdr ? (f.bloomClamp ?? 60000) : 65000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      src = b;
    }
    const U = this.progs.up;
    gl.useProgram(U.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.blooms.length - 1; i > 0; i--) {
      const from = this.blooms[i], to = this.blooms[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, to.w, to.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from.tex);
      gl.uniform1i(U.u('u_src'), 0); gl.uniform2f(U.u('u_texel'), 1 / from.w, 1 / from.h); gl.uniform1f(U.u('u_radius'), 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    syncFloat(gl);
    times.glow = performance.now() - t; t = performance.now();
    // ---- exposure, film curve, back to the output size
    const F = this.progs.final;
    gl.useProgram(F.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.hdr.tex); gl.uniform1i(F.u('u_hdr'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.blooms[0].tex); gl.uniform1i(F.u('u_bloom'), 1);
    gl.uniform2f(F.u('u_outRes'), W, H); gl.uniform1f(F.u('u_ss'), ss);
    gl.uniform1f(F.u('u_exposure'), f.exposure); gl.uniform1f(F.u('u_bloomK'), f.bloom ?? 0.02);
    gl.uniform1f(F.u('u_vignette'), f.vignette ?? 0.25); gl.uniform1f(F.u('u_grain'), f.grain ?? 0);
    gl.uniform1i(F.u('u_curve'), f.curve === 'punchy' ? 1 : 0);
    gl.uniform3fv(F.u('u_sunScreen'), f.sunScreen ?? [0, 0, 0]); gl.uniform1f(F.u('u_spikes'), f.spikes ?? 0);
    gl.uniform1f(F.u('u_lookPower'), f.look?.power ?? 1); gl.uniform1f(F.u('u_lookSat'), f.look?.sat ?? 1);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    sync(gl);
    times.finish = performance.now() - t;
    return times;
  }
}

/** Waits until the card has done all it was given (gl.finish does not wait in a browser; a read does). */
function sync(gl) { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
function syncFloat(gl) { const px = new Float32Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); }

/** A row-major 3 × 3 matrix (array of 9) in the column-major order WebGL takes. */
function colMajor(m) { return new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]); }
