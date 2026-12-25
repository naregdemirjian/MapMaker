// The picture of an invented planet's clouds, drawn by the card from its weather (step 3 of the overhaul, D1060;
// weather.ts has the numbers). One picture, two numbers a place:
//   red    how thick the cloud is there, as what it sends back of the light (0 none, 1 the thickest tower);
//   green  what kind it is (0 a smooth sheet high up: a front's, a storm's veil; a half heaps: small ones low, thick
//          ones towering; 1 a low deck): the scene's program draws each kind's fine shapes by it, close in.
// (D1081) For clouds with height (`deep`) the picture has two layers of four numbers a place:
//   layer 0   red: how much low cloud (heaps: the share of the sky they fill; a deck or a tower: how thick);
//             green: the low cloud's form (0 heaps, single clouds with clear air between; 1 a deck, closed);
//             blue: how thick the high sheet over it (a front's shield, a storm's veil, a tower's anvil);
//             alpha: how high the low cloud's top stands, as a share of the high sheet's height;
//   layer 1   red, green: where the place lies across the wind's lines (the winds' stream function counted in
//             rounds of FLOW_ROUND dots of the picture at 1 m/s: the share of a round, in 65,536 parts, red the
//             coarse byte and green the fine: the scene draws rows and strands along the wind from it, of any
//             spacing, without a break; it is read dot by dot, not blended); blue: the wind's speed (of 51 m/s);
//             alpha: how far the low cloud stands in open cells (cold air over a warmer sea).
// The plain picture stands in the Earth's cloud photograph's place among the 16 pictures a program may read (D437). The one
// with layers is a second picture beside it (D1087), made once the eye comes close and read by the scene's twins alone.
// Made in three goes: each kind of weather's own measure (so that they can be laid together on one scale), the order
// of all places by it (so that the share of sky asked for is the share drawn), the picture.
import { FIELD_H, FIELD_W, FLOW_ROUND, type WeatherFields } from './weather.ts';

const VS = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

/**
 * (D1081) The picture with layers is evened once more when it is whole: every dot the weighted mean of the five by
 * five about it (weights 1, 4, 6, 4, 1 each way, in nine reads between the dots). An edge as sharp as a dot of the
 * picture shows close in as steps; after this no edge is narrower than some three dots, and what is finer than that
 * the scene draws by its own rules.
 */
const SOFT_FS = `#version 300 es
precision highp float;
uniform sampler2D u_raw;
uniform vec2 u_size;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  vec4 s = vec4(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
    s += (x == 0 ? 0.375 : 0.3125) * (y == 0 ? 0.375 : 0.3125) * textureLod(u_raw, uv + 1.2 * vec2(float(x), float(y)) / u_size, 0.0);
  o = s;
}`;

/** The noise the shapes are made of, kept as a block of numbers (128 a side, 32 of its cells: it repeats beyond). */
const NOISE_N = 128, NOISE_CELLS = 32;
const NOISE_FS = `#version 300 es
precision highp float;
uniform float u_z;
out vec4 o;
const float CELLS = ${NOISE_CELLS.toFixed(1)}, N = ${NOISE_N.toFixed(1)};
uint hash(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
uint cell(ivec3 p, uint salt) { ivec3 q = ivec3(mod(vec3(p), CELLS)); return hash(uint(q.x) * 73856093u ^ hash(uint(q.y) * 19349663u ^ hash(uint(q.z) * 83492791u + salt))); }
vec3 grad(ivec3 p, uint salt) { uint h = cell(p, salt); vec3 g = vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) / 511.5 - 1.0; return normalize(g + 1e-4); }
float gnoise(vec3 p, uint salt) {
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n000 = dot(grad(i, salt), f), n100 = dot(grad(i + ivec3(1,0,0), salt), f - vec3(1,0,0));
  float n010 = dot(grad(i + ivec3(0,1,0), salt), f - vec3(0,1,0)), n110 = dot(grad(i + ivec3(1,1,0), salt), f - vec3(1,1,0));
  float n001 = dot(grad(i + ivec3(0,0,1), salt), f - vec3(0,0,1)), n101 = dot(grad(i + ivec3(1,0,1), salt), f - vec3(1,0,1));
  float n011 = dot(grad(i + ivec3(0,1,1), salt), f - vec3(0,1,1)), n111 = dot(grad(i + ivec3(1,1,1), salt), f - vec3(1,1,1));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y), mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
vec3 point(ivec3 p) { uint h = cell(p, 77u); return vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) / 1023.0; }
void main() {
  vec3 p = vec3(gl_FragCoord.xy, u_z + 0.5) / N * CELLS;
  // (The nearest and the second nearest of the points strewn one to a cell: cells and their walls.)
  ivec3 i = ivec3(floor(p)); float f1 = 9.0, f2 = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec3 c = i + ivec3(x, y, z); vec3 d = vec3(c) + point(c) - p; float dd = dot(d, d);
    if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
  }
  o = vec4(gnoise(p, 1u) * 1.5, sqrt(f1), sqrt(f2) - sqrt(f1), gnoise(p, 2u) * 1.5);
}`;

/** The index's scale in the order's table: from LO to HI in BINS steps; the table's rows of latitude. */
const LO = -7, HI = 7, BINS = 1024, BANDS = 128;
/** The sizes of the two goes before the picture. */
const MEASURE_W = 512, MEASURE_H = 256, ORDER_W = 1024, ORDER_H = 512;

const WEATHER_FS = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D u_path, u_noise;
uniform sampler2D u_a, u_b, u_c, u_rank, u_flow;
uniform float u_deep;                // (D1081) 1: the picture with layers, for clouds with height
uniform vec2 u_size;                 // the picture drawn now (dots)
uniform float u_texelKm;             // a dot of the finished picture at the equator (km)
uniform float u_radius, u_layers, u_stepHours, u_grow, u_bright, u_seed;
uniform int u_pass;                  // 0: each kind's own measure; 1: the index; 2: the picture
uniform vec4 u_mean, u_dev;          // each kind's measure: its mean and its spread
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 o1;
const float PI = 3.14159265358979;

// Where the air over p was so many hours ago.
vec3 ago(vec3 p, vec2 uv, float hours) {
  float k = clamp(hours / u_stepHours, 0.0, u_layers - 1.0);
  return normalize(p - textureLod(u_path, vec3(uv, (k + 0.5) / u_layers), 0.0).xyz);
}
vec4 noise4(vec3 q) { return textureLod(u_noise, q / ${NOISE_CELLS.toFixed(1)}, 0.0); }
// (Each size's noise turned against the last, so that the block's own grid shows nowhere.)
const mat3 TURN = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);

// Lumps by lot: sizes halved from the largest (km), each stretched by the wind for as long as clouds of its size
// live (hours: how long one of 1,000 km), the smaller ones weaker by a power. kind 0: plain; 1: heaps; 2: rings.
float lumps(vec3 p, vec2 uv, float largest, int count, float hours, float power, float k0, int kind, bool same) {
  float n = 0.0, s = 0.0;
  mat3 turn = mat3(1.0);
  for (int k = 0; k < 9; k++) {
    if (k >= count) break;
    float L = largest / exp2(float(k));
    turn = TURN * turn;
    if (L < (u_deep > 0.5 ? 3.0 : 1.7) * u_texelKm) continue;
    float h = same ? hours : hours * pow(L / (1000.0 * u_grow), 0.6667);
    vec3 q = turn * (ago(p, uv, h * u_grow) * (u_radius / L)) + 7.3 * (k0 + float(k)) + u_seed;
    float a = noise4(q).r, w = pow(L / largest, power);
    n += w * (kind == 0 ? a * 2.2 : kind == 1 ? abs(a) * 4.4 - 1.0 : 1.0 - abs(a) * 4.4);
    s += w * w;
  }
  return n / sqrt(max(s, 1e-6));
}

// Billows by lot: round lumps with smaller lumps on them, about the points strewn through the block of noise; sizes
// from the largest (km), each 2.2 times smaller; the air carried so many hours. About -0.3 between lumps to 1 at
// their middles.
float billows(vec3 p, vec2 uv, float largest, int count, float hours, float k0) {
  float n = 0.0, s = 0.0, a = 1.0, L = largest;
  mat3 turn = mat3(1.0);
  vec3 at = ago(p, uv, hours * u_grow);
  for (int k = 0; k < 6; k++) {
    if (k >= count || L < (u_deep > 0.5 ? 3.0 : 2.2) * u_texelKm) break;
    turn = TURN * turn;
    n += a * (1.0 - 2.4 * noise4(turn * (at * (u_radius / L)) + 5.7 * (k0 + float(k)) + u_seed).g);
    s += a; a *= 0.55; L /= 2.2;
  }
  return n / max(s, 1e-6);
}

// (D1081) The winds' lines and speed at a place, read smoothly between the weather's places (a cubic through the
// sixteen about it: rows of cloud drawn by it bend without corners).
vec2 flowAt(vec2 uv) {
  vec2 size = vec2(textureSize(u_flow, 0)), p = uv * size - 0.5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
  vec2 w[4] = vec2[4]((1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, (3.0 * f3 - 6.0 * f2 + 4.0) / 6.0, (-3.0 * f3 + 3.0 * f2 + 3.0 * f + 1.0) / 6.0, f3 / 6.0);
  vec2 sum = vec2(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    ivec2 c = ivec2(int(mod(i.x + float(x) - 1.0, size.x)), clamp(int(i.y) + y - 1, 0, int(size.y) - 1));
    sum += w[x].x * w[y].y * texelFetch(u_flow, c, 0).rg;
  }
  return sum;
}

// (D1081) The weather at a place, read smoothly between its places (a cubic through the sixteen about it, in four
// reads): a field of cloud drawn by it ends in no straight edge.
vec4 fieldAt(sampler2D t, vec2 uv) {
  if (u_deep < 0.5) return textureLod(t, uv, 0.0);
  vec2 size = vec2(textureSize(t, 0)), p = uv * size - 0.5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (3.0 * f3 - 6.0 * f2 + 4.0) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - 0.5 + w1 / g0) / size, h1 = (i + 1.5 + w3 / g1) / size;
  return g0.y * (g0.x * textureLod(t, vec2(h0.x, h0.y), 0.0) + g1.x * textureLod(t, vec2(h1.x, h0.y), 0.0))
       + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), 0.0) + g1.x * textureLod(t, vec2(h1.x, h1.y), 0.0));
}

// How thick, by how far a place stands above the least that is cloud there (0: the thickest; 1: the thin edge): the
// curve of the Earth's own cloud picture.
// (D1085) Never under nothing. A card may reckon the last piece's end, where the sky is clear, a hair below 0 (Direct3D
// does), and a power of a number below 0 is no number at all; what came of it was a full high sheet over every clear place.
float thick(float t) {
  const float X[9] = float[9](0.0, 0.0046, 0.083, 0.25, 0.48, 0.62, 0.80, 0.91, 1.0);
  const float Y[9] = float[9](1.0, 0.9, 0.7, 0.5, 0.3, 0.2, 0.1, 0.05, 0.0);
  float y = 0.0;
  for (int i = 0; i < 8; i++) if (t >= X[i] && t <= X[i + 1]) y = mix(Y[i], Y[i + 1], (t - X[i]) / (X[i + 1] - X[i]));
  return max(y, 0.0);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  float lat = (0.5 - uv.y) * PI, lon = (uv.x - 0.5) * 2.0 * PI;
  vec3 p = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat));
  vec4 A = fieldAt(u_a, uv), B = fieldAt(u_b, uv), C = fieldAt(u_c, uv);
  float rise = A.r, front = A.g, cover = A.b, sea = A.a;
  float belt = B.r, towers = B.g, deckHere = B.b;
  float height = C.r, cold = C.a;
  float g = u_grow;
  // ---- what the shapes are made of
  float wide = lumps(p, uv, 2600.0 * g, 8, 30.0, 0.36, 0.0, 0, false);
  float fine = lumps(p, uv, 330.0 * g, 5, 7.0, 0.22, 20.0, 0, false);
  float streaks = lumps(p, uv, 420.0 * g, 6, 15.0, 0.16, 100.0, 0, true);
  float patches = lumps(p, uv, 3600.0 * g, 4, 20.0, 0.55, 120.0, 0, false);
  float clump = lumps(p, uv, 1300.0, 7, 16.0, 0.3, 80.0, 0, false);
  float groups = lumps(p, uv, 700.0, 4, 10.0, 0.5, 140.0, 0, false);
  // (The rain's line wanders: read a little north or south of the place.)
  float near = fieldAt(u_b, uv + vec2(0.0, 0.013 * clamp(patches + 0.5 * groups, -1.6, 1.6))).a;
  // (Cells: the air carried a few hours, so that they stand in rows along the wind.)
  vec3 pa = ago(p, uv, 5.0);
  vec4 c0 = noise4(TURN * (pa * (u_radius / 170.0)) + 51.3 + u_seed);
  vec4 c1 = noise4(TURN * TURN * (pa * (u_radius / 85.0)) + 31.7 + u_seed);
  vec4 c2 = noise4(pa * (u_radius / 34.0) + 11.3 + u_seed);
  float blobs = (1.0 - 2.4 * c2.g) + 0.6 * (1.0 - 2.4 * c1.g);          // heaps: about the cells' middles
  float rings = 1.0 - 6.0 * c1.b + 0.4 * (1.0 - 2.4 * c2.g);            // open cells: cloud on the cells' walls
  float closed = min(1.0, 5.0 * c1.b);                                    // closed cells: cloud within, cracks between
  // Towers: groups of thunder clouds, lumpy; and what the wind has carried off them since, their anvils: the same
  // groups where the air here was some hours ago, the fainter the longer ago.
  float cores = billows(p, uv, 230.0, 4, 3.0, 220.0);
  float trail = max(max(0.92 * billows(p, uv, 230.0, 2, 5.5, 220.0), 0.84 * billows(p, uv, 230.0, 2, 8.0, 220.0)), 0.76 * billows(p, uv, 230.0, 2, 11.0, 220.0));
  float puffy = billows(p, uv, 62.0, 3, 4.0, 240.0);                      // heaps' own lumps
  // ---- each kind of weather's own measure: sheets (storms), heaps (the trade seas, cold air over sea, warm land), towers, decks
  float coldAir = clamp(-rise, 0.0, 1.0) * sea, T = C.b * 50.0;
  float storm = 1.6 * rise + 1.2 * front * clamp(rise + 0.4, 0.0, 1.0) + 0.3 * wide + 0.1 * fine + 0.25 * streaks + 0.25 * (puffy - 0.2);
  // (Heaps in wide fields with wide clear seas between; towers in great clusters, lumpy at their edges.)
  float heaps = 0.9 * patches + 0.55 * wide + 0.5 * groups + 0.25 * blobs + 0.15 * streaks + 0.45 * (puffy - 0.2);
  float line = 1.0 * clump + 0.3 * wide + 0.5 * patches + 0.7 * max(cores, trail);
  float deck = 0.8 * wide + 0.3 * fine + 0.15 * closed;
  vec4 kinds = vec4(storm, heaps, line, deck);
  if (u_pass == 0) { o = kinds; return; }
  // ---- laid together: each where it belongs, the strongest showing
  vec4 z = (kinds - u_mean) / u_dev;
  // Towers: over the sea along the rain's line, and scattered where the sea is warmest; over land wherever it is warm and rains.
  float byBelt = sqrt(belt), rainSea = max(near, 0.65 * smoothstep(27.0, 29.5, T) * towers) * sea, rainLand = towers * (1.0 - sea);
  // (Where it freezes, flat grey sheets and decks; hardly heaps.)
  z.x += -2.2 * (1.0 - byBelt) * (1.0 - 0.7 * cold) + 0.35 * cold;
  z.y += -0.8 * max(rainSea, rainLand) - 2.0 * deckHere - 1.6 * cold - 1.2 * smoothstep(2.0, 4.5, height);
  z.z = 1.5 * z.z + 2.4 * rainSea + 1.6 * rainLand - 2.4;
  z.w += 3.2 * deckHere - 1.6 + 1.0 * cold * sea;
  const float K = 3.0;
  float m = max(max(z.x, z.y), max(z.z, z.w));
  vec4 e = exp(K * (z - m));
  float all = e.x + e.y + e.z + e.w, index = m + log(all) / K;
  vec4 w = e / all;
  if (u_pass == 1) { o = vec4(index, 0.0, 0.0, 1.0); return; }
  // ---- the picture: cloud where the place's rank is over 1 - cover
  float above = textureLod(u_rank, vec2(((clamp(index, ${LO.toFixed(1)}, ${HI.toFixed(1)}) - ${LO.toFixed(1)}) / ${(HI - LO).toFixed(1)} * ${BINS.toFixed(1)} + 0.5) / ${BINS.toFixed(1)}, uv.y), 0.0).r;
  float t = clamp(above / max(cover, 1e-3), 0.0, 1.0), base = thick(t);
  // Heaps stand in fields: mostly a fine mottle (clouds too small for a dot of the picture, more here, fewer there);
  // in places round groups with clear air about each; in cold air over sea, open cells: cloud on the cells' walls.
  float mottle = (0.55 + 0.65 * smoothstep(-0.25, 0.75, puffy)) * (1.0 + 0.35 * clamp(groups, -1.0, 1.0));
  float flowers = 0.08 + 1.5 * smoothstep(0.55, 0.25, c0.g) * (0.55 + 0.45 * smoothstep(-0.2, 0.5, puffy));
  float open = 0.12 + 1.35 * (1.0 - smoothstep(0.03, 0.2, c1.b)) * (0.6 + 0.4 * smoothstep(-0.2, 0.5, puffy));
  float pick = 0.5 + 0.5 * clamp(groups * 0.8, -1.0, 1.0);
  float pattern = mix(mix(mottle, flowers, smoothstep(0.6, 0.9, pick)), open, coldAir);
  // (Not everywhere alike: in places many, in places few.)
  pattern *= mix(0.6, 1.4, smoothstep(-0.5, 0.7, fine)) * mix(0.75, 1.3, smoothstep(-0.6, 0.4, clump));
  // How thick, by kind, each about the Earth's own share of thick and thin: sheets thick over most of their width and
  // fibrous (drawn out along the air's way, thick and thin in strands); heaps by their fields (thicker over warm wet
  // land); towers bright to their edge; decks flat, cracked between their cells.
  float cS = pow(base, 0.6) * clamp(1.0 + 0.26 * streaks + 0.16 * fine + 0.2 * front + 0.3 * (puffy - 0.25), 0.2, 1.6);
  float cH = (1.0 + 0.4 * rainLand) * pow(base, 0.85) * pattern;
  // (A tower is bright to its edge and lumpy; its anvil a thin veil.)
  float anvil = 1.0 - smoothstep(-0.15, 0.1, cores - trail);
  float cT = pow(base, 0.4) * clamp(0.78 + 0.5 * cores, 0.45, 1.3) * mix(1.0, 0.5, anvil);
  float cD = 0.8 * pow(base, 0.35) * (0.86 + 0.14 * closed) * (0.85 + 0.15 * clamp(fine, -1.0, 1.0));
  float c = clamp(dot(w, vec4(cS, cH, cT, cD)), 0.0, 1.0) * min(u_bright, 1.0);
  // (The kind: 0 a sheet, a half heaps, 1 a deck; a tower's thin rim is a sheet, its anvil.)
  float kind = clamp(0.5 * w.y + 0.5 * w.z * (1.0 - anvil) + w.w, 0.0, 1.0);
  o = vec4(c, kind, 0.0, 1.0);
  o1 = vec4(0.0);
  if (u_deep > 0.5) {
    // (D1081) Two layers: low cloud (heaps, decks, towers' bodies, the thick cloud under a storm's shield) and the
    // high sheet (the storms' shields, the towers' anvils). What is smaller than a few dots of the picture the scene
    // draws: here only what stands where, how much and how high. A field of low cloud ends within a little of its
    // measure, a high sheet thins out over more of it; and the whole first layer is evened when it is made (SOFT_FS):
    // an edge as sharp as a dot of the picture shows close in as steps.
    float bright = min(u_bright, 1.0);
    float edge = smoothstep(0.0, 0.08, 1.0 - t), wide = smoothstep(0.0, 0.3, 1.0 - t);
    // Heaps, as the share of the sky they fill: mostly few and small; in places gathered thick; in places round
    // groups with clear air about each; in cold air over sea about half the sky (in open cells: the scene's). A
    // field of heaps is as full at its edge as within: it ends, it does not thin out.
    float gather = 1.1 * (puffy - 0.2) + 0.4 * clamp(groups, -1.5, 1.5) + 0.25 * clamp(fine, -1.5, 1.5);
    float scattered = 0.04 + 0.8 * smoothstep(0.5, 1.5, gather);
    float share = mix(mix(scattered, min(0.95, flowers), smoothstep(0.6, 0.9, pick)), 0.4 + 0.2 * smoothstep(-0.2, 0.5, puffy), coldAir);
    share *= mix(0.7, 1.3, smoothstep(-0.6, 0.4, clump));
    float lowH = clamp((1.0 + 0.4 * rainLand) * edge * share, 0.0, 0.97);
    // A tower: its body thick and lumpy; over and about it its anvil, drawn out where the wind has carried it.
    float lowT = pow(base, 0.4) * edge * clamp(0.55 + 0.9 * cores, 0.0, 1.0) * (1.0 - 0.8 * anvil);
    float highT = pow(base, 0.4) * wide * clamp(0.45 + 0.5 * max(cores, trail) + 0.25 * anvil, 0.0, 0.95);
    // A storm: its shield high up (cS), reaching farther than the thick layered cloud under it, which stands only
    // where the band is thick (a front's forward side is high cloud alone, thinning out). A deck: as it was (cD).
    float lowS = 0.85 * smoothstep(0.2, 0.7, base) * edge, highS = min(1.25 * cS, 1.0) * wide;
    vec4 lows = w * vec4(lowS, lowH, lowT, cD * edge);
    float low = lows.x + lows.y + lows.z + lows.w;
    // (Its form, by the kind of weather that has the place: heaps and towers single clouds; a deck and a storm's
    // cloud closed. Its top, of the high sheet's height: heaps low, the taller the thicker their field; a tower by
    // its core; a deck flat.)
    float form = 0.85 * w.x + 0.1 * w.z + w.w;
    float tH = 0.2 + 0.2 * smoothstep(0.15, 0.9, lowH), tT = 0.6 + 0.38 * clamp(0.5 + cores, 0.0, 1.0);
    float top = dot(w, vec4(0.5, tH, tT, 0.17)) * edge;
    // (An anvil only where towers stand: hardly any of its veil where another kind of weather has the place.)
    o = vec4(clamp(low, 0.0, 1.0) * bright, form, clamp(w.x * highS + w.z * min(1.0, 2.0 * w.z) * highT, 0.0, 1.0) * bright, top);
    vec2 flow = flowAt(uv);
    float parts = floor(fract(flow.x / (${FLOW_ROUND.toFixed(1)} * u_texelKm)) * 65536.0);
    o1 = vec4(floor(parts / 256.0) / 255.0, mod(parts, 256.0) / 255.0, clamp(flow.y / 51.0, 0.0, 1.0), clamp(coldAir * w.y, 0.0, 1.0));
  }
}`;

interface Program { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }

/**
 * How large a cloud picture a card makes: 8,192 across (as the Earth's own, a dot 5 km) where the card holds
 * pictures of twice that (the able cards of these years), else 4,096 where it can, else 2,048.
 */
export function cloudPictureWidth(gl: WebGL2RenderingContext, deep = false): number {
  const most = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, (gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array)[0]);
  // (D1081) With height the picture has two layers of four numbers a place: 4,096 across (90 MB on the card, as the
  // one of 8,192 before), and 2,048 on the lesser cards; what is finer than its dots the scene draws by rule.
  if (deep) return most >= 16384 ? 4096 : 2048;
  return most >= 16384 ? 8192 : most >= 4096 ? 4096 : 2048;
}

/**
 * A cloud picture in the making: `step` draws its next strip (of so many rows; a sixteenth of the picture if not
 * said) and says whether it is finished; `texture` is the picture (its smaller levels made at the end); the share of
 * the sky asked for and drawn.
 */
export interface CloudJob { texture: WebGLTexture; width: number; height: number; step: (rows?: number) => boolean; done: boolean; asked: number; drawn: number; deep: boolean; /** Lets go of the picture, given up on the way. */ drop(): void }

/** Makes cloud pictures from weather on a card. Its programs and its noise are made when first needed, and kept. */
export class WeatherMaker {
  private gl: WebGL2RenderingContext;
  private progs: { noise: Program; weather: Program; soft: Program } | null = null;
  private noise: WebGLTexture | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private fields: { path: WebGLTexture; a: WebGLTexture; b: WebGLTexture; c: WebGLTexture; rank: WebGLTexture; flow: WebGLTexture } | null = null;

  constructor(gl: WebGL2RenderingContext) { this.gl = gl; }

  private program(vs: string, fs: string, name: string): Program {
    const gl = this.gl, sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs), p = gl.createProgram()!;
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    const locs = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n)); return locs.get(n)!; }, ...({ v, f, name } as object) } as Program;
  }

  /** Gives the card the weather's programs to prepare (it does so on its own threads where it can). */
  prepare(): void {
    if (!this.progs) this.progs = { noise: this.program(VS, NOISE_FS, 'weather noise'), weather: this.program(VS, WEATHER_FS, 'weather'), soft: this.program(VS, SOFT_FS, 'weather evened') };
  }

  /** Whether its programs are prepared (asks without waiting where the card can say; with `wait`, waits). */
  ready(wait = false): boolean {
    this.prepare();
    const gl = this.gl, par = gl.getExtension('KHR_parallel_shader_compile');
    for (const P of Object.values(this.progs!)) {
      if (!wait && par && !gl.getProgramParameter(P.p, par.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) {
        const q = P as unknown as { v: WebGLShader; f: WebGLShader; name: string };
        throw new Error(`The globe's ${q.name} shader: ${gl.getShaderInfoLog(q.f) || gl.getShaderInfoLog(q.v) || gl.getProgramInfoLog(P.p)}`);
      }
    }
    return true;
  }

  private tex2D(w: number, h: number, internal: number, format: number, type: number, data: ArrayBufferView | null, filter: number, wrapT: number): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
    return t;
  }

  /** The block of noise: made once. */
  private stock(): void {
    const gl = this.gl;
    if (!this.vao) this.vao = gl.createVertexArray();
    if (!this.noise) {
      const t = gl.createTexture()!, N = NOISE_N;
      gl.bindTexture(gl.TEXTURE_3D, t);
      gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, N, N, N);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
      const fb = gl.createFramebuffer()!, P = this.progs!.noise;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, N, N); gl.useProgram(P.p); gl.bindVertexArray(this.vao);
      for (let z = 0; z < N; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); gl.uniform1f(P.u('u_z'), z); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
      this.noise = t;
    }
  }

  /** The weather's own pictures, given to the card (those of the weather before let go). */
  private give(f: WeatherFields, deep = false): void {
    const gl = this.gl;
    this.drop();
    const path = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, path);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, f.W, f.H, f.steps + 1, 0, gl.RGBA, gl.FLOAT, f.paths);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    const field = (d: Float32Array) => this.tex2D(f.W, f.H, gl.RGBA16F, gl.RGBA, gl.FLOAT, d, gl.LINEAR, gl.CLAMP_TO_EDGE);
    // (D1081: the winds' lines as whole numbers of 32 bits, read dot by dot: their rounds are counted from them.)
    const flow = this.tex2D(f.W, f.H, gl.RG32F, gl.RG, gl.FLOAT, f.flow, gl.NEAREST, gl.CLAMP_TO_EDGE);
    const from = deep ? f.soft : f;
    this.fields = { path, a: field(from.a), b: field(from.b), c: field(from.c), rank: this.tex2D(BINS, BANDS, gl.R16F, gl.RED, gl.FLOAT, new Float32Array(BINS * BANDS), gl.LINEAR, gl.CLAMP_TO_EDGE), flow };
  }

  private drop(): void {
    if (this.fields) for (const t of Object.values(this.fields)) this.gl.deleteTexture(t);
    this.fields = null;
  }

  /** One go of the weather's program into a picture w by h (rows y0 to y1 of it). */
  private draw(f: WeatherFields, pass: number, w: number, h: number, width: number, stats: { mean: number[]; dev: number[] }, y0 = 0, y1 = h, x0 = 0, x1 = w, deep = false): void {
    const gl = this.gl, P = this.progs!.weather, F = this.fields!;
    gl.useProgram(P.p); gl.bindVertexArray(this.vao);
    const bind = (unit: number, target: number, t: WebGLTexture, name: string) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); gl.uniform1i(P.u(name), unit); };
    bind(0, gl.TEXTURE_3D, F.path, 'u_path'); bind(1, gl.TEXTURE_3D, this.noise!, 'u_noise');
    bind(2, gl.TEXTURE_2D, F.a, 'u_a'); bind(3, gl.TEXTURE_2D, F.b, 'u_b'); bind(4, gl.TEXTURE_2D, F.c, 'u_c'); bind(5, gl.TEXTURE_2D, F.rank, 'u_rank');
    bind(6, gl.TEXTURE_2D, F.flow, 'u_flow'); gl.uniform1f(P.u('u_deep'), deep ? 1 : 0);
    gl.uniform2f(P.u('u_size'), w, h);
    gl.uniform1f(P.u('u_texelKm'), (2 * Math.PI * f.radiusKm) / width);
    gl.uniform1f(P.u('u_radius'), f.radiusKm); gl.uniform1f(P.u('u_layers'), f.steps + 1); gl.uniform1f(P.u('u_stepHours'), f.stepHours);
    gl.uniform1f(P.u('u_grow'), f.size); gl.uniform1f(P.u('u_bright'), f.bright); gl.uniform1f(P.u('u_seed'), (f.seed % 97) * 0.37);
    gl.uniform1i(P.u('u_pass'), pass);
    gl.uniform4fv(P.u('u_mean'), stats.mean); gl.uniform4fv(P.u('u_dev'), stats.dev);
    // (Whatever the globe's own drawing left switched on stays out of this, and is as it was after. D1171: but for the part of the
    // picture last cut out, which the drawing says anew each time: to ask the card for it is to wait for it.)
    const blend = gl.isEnabled(gl.BLEND), cut = gl.isEnabled(gl.SCISSOR_TEST);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!cut) gl.disable(gl.SCISSOR_TEST);
    if (blend) gl.enable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** A go into a picture of numbers, read back: at once (`wait`: the page stands until the card is done with all it was given), or a step for every look whether it is there (D1171). */
  private *measure(f: WeatherFields, pass: number, w: number, h: number, width: number, stats: { mean: number[]; dev: number[] }, deep: boolean, wait: boolean): Generator<void, Float32Array, void> {
    const gl = this.gl, t = this.tex2D(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.NEAREST, gl.CLAMP_TO_EDGE), fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    this.draw(f, pass, w, h, width, stats, 0, h, 0, w, deep);
    const px = new Float32Array(w * h * 4), buf = wait ? null : gl.createBuffer(), PACK = gl.PIXEL_PACK_BUFFER;
    if (buf) { gl.bindBuffer(PACK, buf); gl.bufferData(PACK, px.byteLength, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(PACK, null); }
    else gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
    if (!buf) return px;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    try {
      do yield; while (sync && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED);
      gl.bindBuffer(PACK, buf); gl.getBufferSubData(PACK, 0, px); gl.bindBuffer(PACK, null);
    } finally { gl.deleteSync(sync); gl.deleteBuffer(buf); }
    return px;
  }

  /**
   * Begins a cloud picture of a weather, `width` dots across (half as many down). What comes before the picture
   * itself is done at once (two small goes, read back); the picture is then drawn strip by strip, one each call of
   * the job's `step` (the caller spreads them over frames), `strips` in all. (`only`: a part of the picture alone,
   * its dots from the west and the north: for the kit, which tries a recipe on one region of a large picture.)
   */
  begin(f: WeatherFields, width: number, strips = 16, only?: [x0: number, y0: number, x1: number, y1: number], deep = false): CloudJob { return this.beginSteps(f, width, strips, only, deep, true).next().value!; }
  /** (D1171) The same in steps, the page never waiting for the card (with `wait`: in one). Given up on the way: its `return`. */
  *beginSteps(f: WeatherFields, width: number, strips = 16, only?: [x0: number, y0: number, x1: number, y1: number], deep = false, wait = false): Generator<void, CloudJob | null, void> {
    const gl = this.gl;
    this.ready(true); this.stock(); this.give(f, deep);
    if (!wait) yield;
    const height = width >> 1, one = { mean: [0, 0, 0, 0], dev: [1, 1, 1, 1] };
    // 1. Each kind of weather's own measure: its mean and spread where it holds (by area).
    const m = yield* this.measure(f, 0, MEASURE_W, MEASURE_H, width, one, deep, wait), stats = { mean: [0, 0, 0, 0], dev: [1, 1, 1, 1] };
    const share = (p: number, k: number) => { const b = f.b, i = 4 * p; return k === 0 ? Math.sqrt(b[i]) : k === 1 ? 1 : k === 2 ? Math.max(b[i + 3], 0.5 * b[i + 1]) : b[i + 2]; };
    for (let k = 0; k < 4; k++) {
      let s0 = 0, s1 = 0, s2 = 0;
      for (let j = 0; j < MEASURE_H; j++) {
        const cw = Math.cos(((90 - ((j + 0.5) * 180) / MEASURE_H) * Math.PI) / 180), fj = Math.min(FIELD_H - 1, Math.floor(((j + 0.5) * FIELD_H) / MEASURE_H));
        for (let i = 0; i < MEASURE_W; i++) {
          const fi = Math.min(FIELD_W - 1, Math.floor(((i + 0.5) * FIELD_W) / MEASURE_W)), w = cw * (share(fj * FIELD_W + fi, k) + 1e-4), v = m[4 * (j * MEASURE_W + i) + k];
          s0 += w; s1 += w * v; s2 += w * v * v;
        }
      }
      stats.mean[k] = s1 / s0; stats.dev[k] = Math.sqrt(Math.max(s2 / s0 - (s1 / s0) ** 2, 1e-6));
    }
    // 2. The order of all places by the index, by latitude: for each band, the share of its places (five degrees
    //    either side) that stand above each value.
    const ix = yield* this.measure(f, 1, ORDER_W, ORDER_H, width, stats, deep, wait), rows = new Float32Array(ORDER_H * BINS), table = new Float32Array(BINS * BANDS);
    for (let j = 0; j < ORDER_H; j++) for (let i = 0; i < ORDER_W; i += 2) {
      const b = Math.max(0, Math.min(BINS - 1, Math.floor(((ix[4 * (j * ORDER_W + i)] - LO) / (HI - LO)) * BINS)));
      rows[j * BINS + b]++;
    }
    const per = ORDER_H / BANDS, reach = Math.round((5 / 180) * ORDER_H), sum = new Float64Array(BINS);
    for (let b = 0; b < BANDS; b++) {
      sum.fill(0);
      let total = 0;
      for (let j = Math.max(0, Math.round(b * per) - reach); j < Math.min(ORDER_H, Math.round((b + 1) * per) + reach); j++) for (let k = 0; k < BINS; k++) { sum[k] += rows[j * BINS + k]; total += rows[j * BINS + k]; }
      let above = total;
      for (let k = 0; k < BINS; k++) { table[b * BINS + k] = above / Math.max(total, 1); above -= sum[k]; }
    }
    gl.bindTexture(gl.TEXTURE_2D, this.fields!.rank);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, BANDS, gl.RED, gl.FLOAT, table);
    // (What is asked and what will be drawn, from the same numbers: for the records.)
    let asked = 0, drawn = 0, weight = 0;
    for (let j = 0; j < ORDER_H; j++) {
      const cw = Math.cos(((90 - ((j + 0.5) * 180) / ORDER_H) * Math.PI) / 180), fj = Math.min(FIELD_H - 1, Math.floor(((j + 0.5) * FIELD_H) / ORDER_H)), b = Math.min(BANDS - 1, Math.floor(j / per));
      for (let i = 0; i < ORDER_W; i += 4) {
        const cover = f.a[4 * (fj * FIELD_W + Math.min(FIELD_W - 1, Math.floor(((i + 0.5) * FIELD_W) / ORDER_W))) + 2];
        const k = Math.max(0, Math.min(BINS - 1, Math.floor(((ix[4 * (j * ORDER_W + i)] - LO) / (HI - LO)) * BINS)));
        asked += cw * cover; drawn += cw * (table[b * BINS + k] < cover ? 1 : 0); weight += cw;
      }
    }
    // 3. The picture.
    // (D1080: a picture of layers, as the scene reads the clouds; one layer here.)
    const texture = gl.createTexture()!, LAYERS = gl.TEXTURE_2D_ARRAY;
    gl.bindTexture(LAYERS, texture);
    gl.texStorage3D(LAYERS, Math.floor(Math.log2(width)) + 1, deep ? gl.RGBA8 : gl.RG8, width, height, deep ? 2 : 1);
    gl.texParameteri(LAYERS, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(LAYERS, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(LAYERS, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(LAYERS, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // (D1081) With layers: the first is drawn into a picture of its own, and evened from there into its place when
    // it is whole (SOFT_FS); the second, the wind's, goes straight to its place (its numbers are not to be blended).
    const raw = deep ? this.tex2D(width, height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, gl.CLAMP_TO_EDGE) : null;
    let row = 0;
    const job: CloudJob = {
      texture, width, height, done: false, asked: asked / weight, drawn: drawn / weight, deep,
      drop: () => { gl.deleteTexture(texture); if (raw) gl.deleteTexture(raw); },
      step: (rows = Math.ceil(height / strips)) => {
        if (job.done) return true;
        const fb = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        if (raw) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, raw, 0); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, texture, 0, 1); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
        else gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, 0);
        const r0 = row, r1 = Math.min(height, row + Math.max(1, Math.round(rows)));
        if (only) this.draw(f, 2, width, height, width, stats, Math.max(r0, only[1]), Math.min(r1, only[3]), only[0], only[2], deep);
        else this.draw(f, 2, width, height, width, stats, r0, r1, 0, width, deep);
        row = r1;
        if (row >= height && raw) {
          const P = this.progs!.soft, blend = gl.isEnabled(gl.BLEND), cut = gl.isEnabled(gl.SCISSOR_TEST);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, null, 0);
          gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
          gl.useProgram(P.p); gl.bindVertexArray(this.vao);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.uniform1i(P.u('u_raw'), 0); gl.uniform2f(P.u('u_size'), width, height);
          gl.viewport(0, 0, width, height); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (blend) gl.enable(gl.BLEND);
          if (cut) gl.enable(gl.SCISSOR_TEST);
          gl.bindVertexArray(null);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
        if (row < height) return false;
        if (raw) gl.deleteTexture(raw);
        gl.bindTexture(LAYERS, texture);
        gl.texParameteri(LAYERS, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(LAYERS);
        const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
        if (aniso) gl.texParameterf(LAYERS, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        job.done = true;
        return true;
      },
    };
    return job;
  }

  /** Lets go of what a picture was made from (35 MB on the card): the next is made from anew. */
  rest(): void {
    this.drop();
    if (this.noise) this.gl.deleteTexture(this.noise);
    this.noise = null;
  }

  dispose(): void {
    const gl = this.gl;
    this.drop();
    if (this.noise) gl.deleteTexture(this.noise);
    if (this.progs) for (const P of Object.values(this.progs)) gl.deleteProgram(P.p);
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.noise = this.vao = null; this.progs = null;
  }
}
