// The city lights of a planet of the user's own (Map Studio, D4033), as they are seen on its night side.
//
// The real Earth's come from NASA's photograph, a picture whose dots are five kilometres wide. Here each town is drawn
// by itself, so its lights are sharp however close the eye comes: from afar a point of light, close by its streets,
// main roads and suburbs; and between the towns the roads that join them. They are drawn before the scene, into the
// picture that holds the stars as points: the scene reads that picture for the stars where it sees the sky, and for
// the lights where it sees the ground. (So its programs, which may read 16 pictures at most, D437, need none more.)
//
// Which towns shine, and how brightly, follows from how many people live round them: a picture of the planet (`people`)
// that the card reads for each town. While the user paints, that picture alone changes, and every town follows at once.

/** The towns a planet's land could have, and the roads between them (terrain/settle.ts Settled). */
export interface TownsOf {
  n: number; at: Float32Array; mass: Float32Array; from: Uint32Array; tile: Uint32Array;
  roads: number; ends: Uint32Array; roadFrom: Uint32Array; roadTile: Uint32Array;
}
/** How the towns are kept: tiles across and down, and how far apart each level's towns are (km) (terrain/settle.ts). */
export interface TownsBy { tiles: readonly [number, number]; km: readonly number[] }
/** Places that shine by themselves, whoever lives round them: each its direction, how many people, and whether it stands on the water. */
export interface OwnLights { n: number; at: Float32Array; people: Float32Array; afloat: Uint8Array }
/** The most people a km² the picture of them holds (its bytes are the roots of them). */
export const PEOPLE_MOST = 1600;

type Vec3 = [number, number, number];
/** What the lights need to know of a frame. */
export interface TownFrame {
  width: number;
  camera: { right: Vec3; up: Vec3; fwd: Vec3; fov: number };
  planet: { c: Vec3; frame: number[] };
  atmosphere: { Rg: number };
  sun: { p: Vec3 };
  suns?: unknown;
}

// ---------------------------------------------------------------- the programs
const EYE = `
uniform vec3 u_right, u_up, u_fwd, u_pC; uniform mat3 u_pFrame;
uniform vec2 u_res; uniform float u_tanHalf, u_Rg, u_pix;   // (u_pix: dots of this picture to one of the picture shown)
const float PI = 3.14159265358979;
vec3 rayOf(vec2 p) { vec2 ndc = (p - 0.5 * u_res) / (0.5 * u_res.x); return normalize(u_fwd + ndc.x * u_tanHalf * u_right + ndc.y * u_tanHalf * u_up); }
// Whether a ray meets the planet at all.
bool meets(vec3 rd) { float b = dot(u_pC, rd); return b > 0.0 && dot(u_pC, u_pC) - b * b < u_Rg * u_Rg; }`;
const PEOPLE = `
uniform sampler2D u_people;   // red: people painted here, green: those round the user's own cities (roots, of ${PEOPLE_MOST} a km2), blue: how close such a city is, alpha: how far it was rubbed out
vec3 peopleAt(vec3 b) {
  vec4 t = textureLod(u_people, vec2(atan(b.y, b.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(b.z, -1.0, 1.0)) / PI), 0.0);
  return vec3(t.rg * t.rg * ${PEOPLE_MOST.toFixed(1)} * (1.0 - t.a), t.b);
}
float lotOf(vec3 b, float k) { return fract(sin(dot(b, vec3(127.1, 311.7, 74.7)) * 3.1 + k * 17.3) * 43758.5453); }`;

/** How far a town's picture reaches, in radii of the town. */
const REACH = 3;

const TOWN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_dir;
layout(location = 1) in float a_mass;
${EYE}
${PEOPLE}
uniform float u_own, u_cell, u_most;   // the user's own places (a_mass: how many people, less than none: on the water); how far apart this level's towns are (km); the widest point the card draws (dots)
uniform float u_great;                 // 1: a level of great cities
uniform vec4 u_day;                    // the way to the star, on the world's axes; w 1: towns in broad day are left out
flat out vec3 v_x, v_n, v_e, v_s;      // the town from the eye (km), the way up there, and its own two axes along the ground
flat out vec4 v_town;                  // its radius (km), its light, how white that is, which picture it wears
flat out vec4 v_round;                 // the settled land round it: its radius (km), its villages' light; its glow in the air; 1: over water too
flat out vec4 v_at;                    // where it is in the picture (dots); how far it is drawn as its streets (0: a spot of light)
flat out vec4 v_spot;                  // as a spot: how wide along and across (dots), which way the planet's middle lies
flat out vec2 v_lod;                   // how far down its pictures are read
flat out vec3 v_lit;                   // the light of its spot; of the land round it as a spot; how far town runs into town there
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; }
void main() {
  vec3 b = normalize(a_dir), n = b * u_pFrame, x = u_pC + u_Rg * n;
  float z = dot(x, u_fwd), far = length(x), c = -dot(n, x) / far;
  if (z < 0.02 || c < 0.01 || (u_day.w > 0.5 && dot(n, u_day.xyz) > 0.06)) { gone(); return; }
  vec3 D = peopleAt(b);
  float afloat = 0.0, P;
  if (u_own > 0.5) { P = abs(a_mass); afloat = a_mass < 0.0 ? 1.0 : 0.0; }
  else {
    // (Round a city of the user's own stand smaller towns, no rival of it.)
    P = D.r * a_mass * (u_great > 0.5 ? 1.0 - 0.92 * D.b : 1.0) + (u_great > 0.5 ? 0.0 : min(D.g * a_mass, 45000.0));
    // (Where few live, fewer places are lived in, not all of them by fewer: settled land thins out toward its edge.)
    float lot = lotOf(b, 4.0);
    P *= smoothstep(lot - 0.12, lot + 0.12, 1.24 * pow(min((D.r + D.g) / 160.0, 1.0), 0.65) - 0.12);
  }
  float seen = smoothstep(200.0, 700.0, P);
  if (seen <= 0.0) { gone(); return; }
  float k = P / 1000.0, r = 0.55 * pow(k, 0.42), light = 0.33 * pow(k, 0.2) * seen;
  float km = z * 2.0 * u_tanHalf / u_res.x * u_pix;         // km to a dot of the picture shown
  // How wide it looks, never less than most of a dot: a town smaller than that shines the fainter, if less so than it truly would (as in the Earth's own night picture).
  // (The user's own places a little wider and less faint, so that each is found from afar.)
  float dot1 = u_own > 0.5 ? 1.05 : 0.78, rho = r / km, wide = max(rho, dot1), tall = max(rho * c, dot1), spot = light * pow(min(rho / dot1, 1.0), u_own > 0.5 ? 0.8 : 1.15) * pow(min(rho * c / dot1, 1.0), 0.35);
  // The settled land round it, where many live: villages and farms between the towns.
  float all = u_own > 0.5 || u_cell > 50.0 ? 0.0 : D.r + D.g, some = min(a_mass / (0.2 * u_cell * u_cell), 1.6), Rr = u_cell * 0.72, rr = Rr / km;
  float crowd = 0.085 * pow(min(max(all - 90.0, 0.0) / 500.0, 1.0), 0.9) * some, dense = smoothstep(420.0, 1500.0, all) * some;
  float wideR = max(rr, 0.78), round1 = (0.03 * crowd + 0.2 * dense) * min(rr / 0.78, 1.0);
  if (max(spot, round1) < 0.003) { gone(); return; }
  float streets = smoothstep(3.0, 7.0, rho * u_pix), lanes = smoothstep(3.0, 7.0, rr * u_pix);
  float half1 = max(mix(2.4 * wide, ${REACH.toFixed(1)} * rho, step(0.001, streets)), crowd + dense > 0.003 ? mix(1.9 * wideR, 1.05 * rr, step(0.999, lanes)) : 0.0) * u_pix + 1.0;
  vec2 at = (vec2(dot(x, u_right), dot(x, u_up)) / (z * u_tanHalf)) * 0.5 * u_res.x + 0.5 * u_res;
#ifdef QUADS
  if (2.0 * half1 <= u_most) { gone(); return; }
  vec2 to = at + (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0) * half1;
  gl_Position = vec4(to / u_res * 2.0 - 1.0, 0.0, 1.0);
#else
  if (2.0 * half1 > u_most) { gone(); return; }
  gl_Position = vec4(at / u_res * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 2.0 * half1;
#endif
  float turn = lotOf(b, 1.0) * 2.0 * PI, kind = k > 110.0 ? floor(lotOf(b, 2.0) * 3.999) : 4.0 + floor(lotOf(b, 2.0) * 1.999);
  vec3 e = normalize(cross(abs(n.z) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), n)), s = cross(n, e);
  v_x = x; v_n = n; v_e = cos(turn) * e + sin(turn) * s; v_s = cross(n, v_e);
  float white = clamp((log(max(k, 0.1)) / 2.302585 - 0.6) / 3.4, 0.0, 1.0) * 0.8 + 0.34 * (lotOf(b, 3.0) - 0.4);
  v_town = vec4(r, light, white, kind);
  v_round = vec4(Rr, crowd, smoothstep(120.0, 3000.0, k) * 0.03 * light, afloat);
  v_at = vec4(at, streets, lanes);
  vec2 in1 = vec2(dot(n, u_right), dot(n, u_up));
  v_spot = vec4(wide * u_pix, tall * u_pix, length(in1) > 1e-4 ? normalize(in1) : vec2(0.0, 1.0));
  // (Their pictures: ${'512'} dots across what they reach over.)
  v_lod = max(vec2(log2(512.0 * km / u_pix / (${(2 * REACH).toFixed(1)} * r)), log2(512.0 * km / u_pix / (2.1 * Rr))), 0.0);
  v_lit = vec3(spot, round1, dense);
}`;

const TOWN_FS = `#version 300 es
precision highp float;
${EYE}
uniform sampler2D u_city;              // eight pictures of settled land as seen by night: six towns, villages, suburbs (red: light, green: how much of it is white)
flat in vec3 v_x, v_n, v_e, v_s;
flat in vec4 v_town, v_round, v_at, v_spot;
flat in vec2 v_lod; flat in vec3 v_lit;
uniform float u_px;                    // km to a dot of this picture, at the place nearest the eye
out vec4 o;                            // red: light that lies on land, green: the white in it; blue, alpha: the same of light that is seen over water too
vec2 tile(float k, vec2 p, float lod) {
  float keep = exp2(min(lod, 7.0)) / 512.0;
  vec2 uv = clamp(p * 0.5 + 0.5, vec2(keep), vec2(1.0 - keep));
  return textureLod(u_city, (vec2(mod(k, 4.0), floor(k * 0.25)) + uv) * vec2(0.25, 0.5), lod).rg;
}
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
// The streets themselves where the eye is near: quarters, each with its own way of them; some laid out by rule, some grown;
// avenues, lanes between, each stretch lit by its own number; about one on the whole. (p: km; px: km to a dot.)
float streetsOf(vec2 p, float px) {
  vec2 bent = p + 0.5 * vec2(n2(p * 0.55 + 3.0), n2(p * 0.55 + 23.0)), c = bent / 1.9, i0 = floor(c), id = i0; float best = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = i0 + vec2(i, j), s = q + vec2(h2(q), h2(q + 71.3)) - c; float d = dot(s, s); if (d < best) { best = d; id = q; } }
  float t = h2(id + 3.0) * 0.5 * PI, lane = 0.11 + 0.07 * h2(id + 5.0), sum = 0.0;
  vec2 g = mat2(cos(t), -sin(t), sin(t), cos(t)) * bent + step(0.45, h2(id + 7.0)) * 0.16 * vec2(n2(p * 3.1 + 5.0), n2(p * 3.1 + 25.0));
  for (int o = 0; o < 2; o++) {
    float s = o == 0 ? 5.0 * lane : lane, w = max(o == 0 ? 0.026 : 0.011, 0.75 * px) / s;
    vec2 u = g / (s * vec2(1.0, 1.7)) + (o == 0 ? 0.0 : 0.5), a = 0.5 - abs(fract(u) - 0.5), on = floor(u + 0.5), in1 = floor(u); a.y *= 1.7;
    // (Each stretch between two crossings by its own number: some streets hardly lit.)
    vec2 l = vec2(exp(-a.x * a.x / (w * w)) * (o == 0 ? 0.7 + 0.6 * h2(vec2(on.x, 3.0) + id) : 1.9 * pow(h2(vec2(on.x, in1.y) + id * 7.0), 1.1)),
                  exp(-a.y * a.y / (w * w)) * (o == 0 ? 0.7 + 0.6 * h2(vec2(9.0, on.y) + id) : 1.9 * pow(h2(vec2(in1.x, on.y) + id * 11.0), 1.1)));
    // (And lamp by lamp, from very near.)
    if (px < 0.012) l *= mix(vec2(1.0), 0.25 + 2.6 * exp(-pow(abs(fract(g.yx / 0.034) - 0.5) / 0.2, vec2(2.0))), 1.0 - smoothstep(0.004, 0.012, px));
    sum += (o == 0 ? 0.36 : 0.46) * mix(1.0, max(l.x, l.y) / (1.7725 * w * 1.588), 1.0 - smoothstep(0.2, 0.42, w));
  }
  return 0.18 * (0.4 + 1.2 * n2(p * 9.0)) + sum;
}
void main() {
  vec3 rd = rayOf(gl_FragCoord.xy);
  if (!meets(rd)) discard;
  vec2 off = gl_FragCoord.xy - v_at.xy, q = vec2(dot(off, vec2(-v_spot.w, v_spot.z)) / v_spot.x, dot(off, v_spot.zw) / v_spot.y);
  float d2 = dot(q, q), light = 0.0, white = 0.0, glow = 0.0;
  if (v_at.z < 1.0) { float l = v_lit.x * exp(-1.15 * d2) * (1.0 - v_at.z); light += l; white += l * v_town.z * exp(-0.4 * d2); }
  if (v_at.w < 1.0 && v_lit.y > 0.0) { float f = max(v_round.x / v_town.x * min(v_town.x / v_round.x * v_spot.x, 1.0), 1.0); light += v_lit.y * exp(-1.3 * d2 / (f * f)) * (1.0 - v_at.w); }
  float down = dot(rd, v_n);
  if ((v_at.z > 0.0 || v_at.w > 0.0) && down < -1e-5) {
    // Where on the ground this dot lies, from the town's middle (km along its own axes).
    vec3 g = rd * (dot(v_x, v_n) / down) - v_x;
    vec2 p = vec2(dot(g, v_e), dot(g, v_s));
    if (v_at.z > 0.0) {
      vec2 u = p / (${REACH.toFixed(1)} * v_town.x);
      if (max(abs(u.x), abs(u.y)) < 1.0) { vec2 t = tile(v_town.w, u, v_lod.x) * v_town.y * v_at.z * 2.6;
        // (Nearer than its picture is fine: its streets one by one.)
        float fine = smoothstep(0.9, 2.4, v_town.x * ${(2 * REACH / 512).toFixed(6)} / u_px);
        if (fine > 0.0 && t.r > 0.002) t *= mix(1.0, streetsOf(p, u_px), fine);
        light += t.r; white += t.g * clamp(0.35 + v_town.z, 0.0, 1.0); }
      float a = length(p) / v_town.x;
      glow = v_round.z * exp(-0.55 * a * a) * v_at.z;
    }
    if (v_at.w > 0.0 && v_round.y + v_lit.z > 0.0) {
      vec2 u = p / (1.05 * v_round.x);
      if (max(abs(u.x), abs(u.y)) < 1.0) {
        light += tile(6.0, u, v_lod.y).r * v_round.y * v_at.w * 3.2;
        if (v_lit.z > 0.002) {
          vec2 t = tile(7.0, u, v_lod.y) * v_lit.z * v_at.w * 2.6; float fine = smoothstep(0.9, 2.4, v_round.x * ${(2.1 / 512).toFixed(6)} / u_px);
          if (fine > 0.0 && t.r > 0.002) t *= mix(1.0, streetsOf(p, u_px), fine);
          light += t.r; white += t.g;
        }
      }
    }
  }
  // (The nearer, the less light is let in, as a photographer would: else the streets drown in it.)
  float eye = mix(0.2, 1.0, smoothstep(-4.4, -1.2, log(u_px))); light *= eye; white = max(white * eye, 0.0); glow *= eye;
  o = v_round.w > 0.5 ? vec4(0.0, 0.0, light + glow, white) : vec4(light, white, glow, 0.0);
}`;

const ROAD_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a_from;
layout(location = 1) in vec4 a_to;
${EYE}
${PEOPLE}
uniform vec4 u_road;                   // its light, its width as it shines (km), from how many people a km2 on it is lit at all, and in full
uniform float u_wide;                  // its width as it is drawn (km)
uniform vec4 u_day;
out vec2 v_p;                          // along it (km from its start) and across (dots)
out float v_c;                         // how squarely the ground is seen
flat out vec4 v_r;                     // its light at both ends, how long it is (km), how wide it looks (dots)
flat out vec4 v_b;                     // its bends: two swings (dots); a number of its own; km to a dot
flat out float v_l;                    // how far its small bends may swing (dots, before their shares)
void gone() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
float litBy(float D) { return smoothstep(u_road.z, u_road.w, D) * pow(max(D, 0.01) / u_road.w, 0.45); }
void main() {
  vec3 a = normalize(a_from.xyz), b = normalize(a_to.xyz), na = a * u_pFrame, nb = b * u_pFrame, xa = u_pC + u_Rg * na, xb = u_pC + u_Rg * nb;
  float za = dot(xa, u_fwd), zb = dot(xb, u_fwd), ca = -dot(na, xa) / length(xa), cb = -dot(nb, xb) / length(xb);
  if (min(za, zb) < 0.02 || max(ca, cb) < 0.01 || (u_day.w > 0.5 && min(dot(na, u_day.xyz), dot(nb, u_day.xyz)) > 0.06)) { gone(); return; }
  vec3 Da = peopleAt(a), Db = peopleAt(b);
  float la = litBy(Da.r + Da.g), lb = litBy(Db.r + Db.g), l = min(la, lb);
  float km = 0.5 * (za + zb) * 2.0 * u_tanHalf / u_res.x * u_pix, w = u_wide * clamp(km / 0.07, 0.2, 1.0) / km, thin = min(u_road.y / km, 1.0);
  la = mix(la, l, 0.7) * u_road.x * pow(thin, 0.62); lb = mix(lb, l, 0.7) * u_road.x * pow(thin, 0.62);
  if (max(la, lb) < 0.0025) { gone(); return; }
  vec2 pa = (vec2(dot(xa, u_right), dot(xa, u_up)) / (za * u_tanHalf)) * 0.5 * u_res.x + 0.5 * u_res, pb = (vec2(dot(xb, u_right), dot(xb, u_up)) / (zb * u_tanHalf)) * 0.5 * u_res.x + 0.5 * u_res;
  vec2 way = pb - pa; float len = length(way);
  if (len < 0.3) { gone(); return; }
  way /= len;
  // (Seen aslant the ground is squeezed toward the horizon: a road that runs along it looks thinner there, and swings less.)
  vec3 n1 = na + nb; vec2 in1 = vec2(dot(n1, u_right), dot(n1, u_up)); in1 = length(in1) > 1e-4 ? normalize(in1) : vec2(0.0, 1.0);
  float c1 = clamp(0.5 * (ca + cb), 0.01, 1.0), out1 = dot(way, in1), over1 = 1.0 - out1 * out1, swing = min(c1 * over1 + out1 * out1 / c1, 1.0) * len;
  float wide = max(w * sqrt(c1 * c1 * over1 + out1 * out1), 0.5) * u_pix, own = lotOf(a + b, 5.0);
  vec2 bend = vec2(own - 0.5, lotOf(a + b, 6.0) - 0.5) * vec2(0.17, 0.12) * swing;
  float half1 = 2.2 * wide + abs(bend.x) + abs(bend.y) + 0.035 * swing + 1.0, s = float(gl_VertexID & 1), side = float(gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 to = mix(pa, pb, s) + way * (s * 2.0 - 1.0) * wide + vec2(-way.y, way.x) * side * half1;
  float along = length(xa - xb);
  gl_Position = vec4(to / u_res * 2.0 - 1.0, 0.0, 1.0);
  v_p = vec2(mix(0.0, along, s) + (s * 2.0 - 1.0) * wide / len * along, side * half1);
  v_c = mix(ca, cb, s);
  v_r = vec4(la, lb, along, wide); v_b = vec4(bend, own, km); v_l = swing;
}`;
const ROAD_FS = `#version 300 es
precision highp float;
${EYE}
in vec2 v_p; in float v_c;
flat in vec4 v_r, v_b; flat in float v_l;
out vec4 o;
float h(float x) { return fract(sin(x * 91.17 + v_b.z * 531.7) * 43758.5453); }
float beads(float x) { float i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
void main() {
  if (v_c < 0.005 || !meets(rayOf(gl_FragCoord.xy))) discard;
  float s = clamp(v_p.x / v_r.z, 0.0, 1.0), y = v_b.x * sin(PI * s) + v_b.y * sin(2.0 * PI * s) + v_l * sin(PI * s) * (0.022 * sin(s * 11.0 + v_b.z * 40.0) + 0.011 * sin(s * 27.0 + v_b.z * 90.0)), d = (v_p.y - y) / v_r.w, over = max(max(-v_p.x, v_p.x - v_r.z) / v_r.z, 0.0);
  float l = mix(v_r.x, v_r.y, s) * exp(-1.4 * d * d) * exp(-over * 400.0);
  // (Hamlets and crossings strung along it, as far as they can be told apart.)
  float b = beads(v_p.x / 5.5) * 0.65 + beads(v_p.x / 1.9 + 7.0) * 0.35;
  l *= mix(1.0, 0.4 + 2.6 * smoothstep(0.52, 0.86, b), 1.0 - smoothstep(1.2, 5.0, v_b.w));
  l *= mix(1.0, 0.3 + 1.7 * smoothstep(0.35, 0.8, beads(v_p.x / 0.42 + 3.0)), 1.0 - smoothstep(0.12, 0.4, v_b.w));
  o = vec4(l, 0.0, 0.0, 0.0);
}`;

/** Empties the picture where the planet stands: the stars behind it. */
const CLEAR_FS = `#version 300 es
precision highp float;
${EYE}
out vec4 o;
void main() { if (!meets(rayOf(gl_FragCoord.xy))) discard; o = vec4(0.0); }`;
const FULL_VS = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

/**
 * Settled land as it is seen by night, drawn once into a picture that all towns wear, each turned its own way: four great
 * cities (a bright middle, main roads out of it, a ring road, quarters each with its own streets, dark parks, a river, suburbs
 * that break up toward their edge and small places round them), two towns, a stretch of villages, and one where town runs into town.
 */
const CITY_FS = `#version 300 es
precision highp float;
out vec4 o;
const float PI = 3.14159265358979;
float h1(float x) { return fract(sin(x * 127.1 + 11.7) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 h22(vec2 p) { return vec2(h2(p), h2(p + 71.3)); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + 17.1; a *= 0.5; } return s / 0.97; }
float line(float x, float w) { float d = 0.5 - abs(fract(x) - 0.5); return exp(-d * d / (w * w)); }
/** Streets: quarters, each with its own way of them; its lamps, dot by dot; (x) the light, (y) a number of the quarter's own. */
vec2 streets(vec2 p, float pitch, float cells, float k) {
  vec2 c = p * cells + k * 5.0 + 0.5 * vec2(noise(p * cells * 1.3), noise(p * cells * 1.3 + 9.0)), ci = floor(c), id = vec2(0.0); float best = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = ci + vec2(i, j), s = q + h22(q) - c; float d = dot(s, s); if (d < best) { best = d; id = q; } }
  float t = h2(id) * PI * 0.5; vec2 g = mat2(cos(t), -sin(t), sin(t), cos(t)) * p / (pitch * (0.8 + 0.6 * h2(id + 5.0)));
  g += 0.22 * vec2(noise(p * 40.0 + k), noise(p * 40.0 + 30.0));
  float lamp = 0.35 + 1.3 * pow(h2(floor(gl_FragCoord.xy) + k), 2.0);
  return vec2((0.42 * lamp + 0.75 * max(line(g.x, 0.13), 0.7 * line(g.y * 0.62, 0.1)) * (0.6 + 0.6 * lamp)) * (0.55 + 0.75 * h2(id + 9.0)), h2(id + 3.0));
}
vec2 city(vec2 p, float k) {
  float r0 = length(p);
  vec2 w = p + 0.5 * (vec2(fbm(p * 1.3 + k * 7.1), fbm(p * 1.3 + k * 3.7 + 40.0)) - 0.5) * min(1.0, r0 * 1.6);
  w *= mat2(1.0 + 0.22 * (h1(k + 0.3) - 0.5), 0.0, 0.0, 1.0 - 0.22 * (h1(k + 0.3) - 0.5));
  float r = length(w), th = atan(w.y, w.x), n = 5.0 + floor(h1(k + 3.0) * 3.0), roads = 0.0, arms = 0.0;
  for (int i = 0; i < 8; i++) {
    if (float(i) >= n) break;
    float f = float(i), a = 2.0 * PI * (f + 0.8 * (h1(k * 1.9 + f * 1.7) - 0.5)) / n + 0.5 * (fbm(vec2(r * 1.7 + f * 3.0, k)) - 0.5), d = mod(th - a + 3.0 * PI, 2.0 * PI) - PI;
    float side = r * sin(d), on = smoothstep(0.0, 0.25, cos(d)), far = 0.6 + 0.6 * h1(k * 1.3 + f * 2.9);
    roads = max(roads, on * (0.5 + 0.5 * h1(f + k * 9.0)) * exp(-side * side / 0.00018) * exp(-pow(r / far, 2.0)));
    arms = max(arms, on * exp(-pow(side / (0.09 + 0.05 * r), 2.0)) * exp(-pow(r / (1.25 * far), 2.4)));
  }
  // How closely it is built, and what of the land is, by that: all of it in the middle, a patch here and there at the edge.
  float close1 = exp(-pow(r / 0.62, 2.1)) + 0.5 * arms;
  for (int i = 0; i < 18; i++) {
    float f = float(i), a = 2.0 * PI * h1(f * 3.3 + k * 5.0), d = 0.75 + 1.75 * h1(f * 1.9 + k * 2.0), s = 0.05 + 0.17 * pow(h1(f + k * 6.0), 3.0);
    close1 += (0.35 + 0.45 * h1(f * 7.7 + k)) * exp(-pow(length(p - d * vec2(cos(a), sin(a))) / s, 2.0));
  }
  float land = fbm(p * 5.2 + k * 5.0), built = smoothstep(0.02, 0.3, close1 - 0.95 * (land - 0.22));
  float ring = exp(-pow((r - 0.40 * (1.0 + 0.25 * (noise(vec2(cos(th), sin(th)) * 1.6 + k) - 0.5))) / 0.011, 2.0));
  float across = abs(dot(p, vec2(cos(k * 2.4), sin(k * 2.4))) + 0.22 * (fbm(p * 1.4 + k * 9.0) - 0.45) * 2.0 + 0.1);
  float river = mix(1.0, smoothstep(0.012, 0.03, across), step(0.35, h1(k + 8.0)));
  float parks = mix(0.12, 1.0, smoothstep(0.24, 0.32, noise(p * 6.3 + k * 2.3) + 0.4 * exp(-9.0 * r * r)));
  float works = smoothstep(0.7, 0.76, noise(p * 7.7 + k * 8.0)) * built;
  vec2 st = streets(p, 0.052, 4.2, k);
  float heart = exp(-pow(r / 0.17, 2.0)), inner = exp(-pow(r / 0.42, 1.5));
  float light = built * parks * river * st.x * (0.34 + 0.85 * inner) * (0.55 + 0.9 * land) + 0.4 * works * river * (0.4 + 0.9 * st.x);
  light += roads * (0.42 + 0.45 * inner) * (0.1 + 0.9 * built) + ring * 0.42 * (0.2 + 0.8 * built) + heart * river * (0.55 + 0.4 * st.x);
  light *= smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.8).toFixed(1)}, r0);
  return vec2(light, light * clamp(0.9 * heart + 0.35 * inner + 0.35 * works + 0.5 * (st.y - 0.55), 0.0, 1.0));
}
vec2 town(vec2 p, float k) {
  float r0 = length(p);
  vec2 w = p + 0.55 * (vec2(fbm(p * 1.7 + k * 7.1), fbm(p * 1.7 + k * 3.7 + 40.0)) - 0.5) * min(1.0, r0 * 2.0);
  float r = length(w), close1 = exp(-pow(r / 0.6, 1.8)), ways = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i), a = PI * (f + 0.7 * h1(k + f)) / 3.0; vec2 d = vec2(cos(a), sin(a)), q = p + 0.3 * (vec2(noise(p * 1.1 + f * 7.0), noise(p * 1.1 + f * 9.0 + 5.0)) - 0.5);
    float side = dot(q, vec2(-d.y, d.x)) + 0.12 * (h1(f + k * 3.0) - 0.5), along = dot(q, d);
    ways = max(ways, exp(-side * side / 0.00022) * exp(-pow(abs(along) / (0.5 + 0.35 * h1(f * 3.0 + k)), 3.0)));
    close1 += 0.3 * exp(-side * side / 0.02) * exp(-pow(abs(along) / 0.95, 3.0));
  }
  for (int i = 0; i < 16; i++) { float f = float(i), a = 2.0 * PI * h1(f * 3.3 + k * 5.0), d = 0.8 + 1.9 * h1(f * 1.9 + k * 2.0), s = 0.035 + 0.07 * h1(f + k * 6.0); close1 += (0.3 + 0.4 * h1(f * 7.7 + k)) * exp(-pow(length(p - d * vec2(cos(a), sin(a))) / s, 2.0)); }
  float land = fbm(p * 4.6 + k * 5.0), built = smoothstep(0.05, 0.42, close1 - 1.25 * (land - 0.28));
  vec2 st = streets(p, 0.11, 2.2, k);
  float heart = exp(-pow(r / 0.24, 2.0)), light = built * st.x * (0.4 + 0.75 * exp(-1.6 * r)) * (0.6 + 0.8 * land) + 0.34 * ways * built + heart * (0.4 + 0.5 * st.x);
  light *= smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.8).toFixed(1)}, r0);
  return vec2(light, light * clamp(0.55 * heart + 0.4 * (st.y - 0.5), 0.0, 1.0));
}
float villages(vec2 p, float k) {
  float s = 0.0, f = 6.0;
  for (int o = 0; o < 3; o++) {
    vec2 c = p * f + k * 13.0, ci = floor(c);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 q = ci + vec2(i, j), at = q + h22(q) - c; float big = pow(h2(q + 21.0), 3.0);
      at *= 0.75 + 0.7 * noise(c * 3.0 + q);
      if (h2(q + 33.0) < 0.6) s += (0.3 + 0.7 * big) * exp(-dot(at, at) / (0.0025 + 0.022 * big)) * (0.45 + 1.1 * h2(floor(gl_FragCoord.xy)));
    }
    f *= 1.8;
  }
  float land = smoothstep(0.34, 0.6, fbm(p * 2.6 + k * 3.0));
  return s * 0.8 * (0.2 + land) * smoothstep(1.0, 0.3, length(p) + 0.5 * (fbm(p * 2.5 + k) - 0.5));
}
/** Land where town runs into town: quarters and works, fields and woods left dark between them, main roads through all of it. */
vec2 suburbs(vec2 p, float k) {
  float land = fbm(p * 3.1 + k * 3.0) + 0.5 * (fbm(p * 11.0 + k * 7.0) - 0.5), built = smoothstep(0.46, 0.60, land), ways = 0.0;
  for (int i = 0; i < 7; i++) { float t = PI * (float(i) + h1(k * 3.0 + float(i))) / 7.0, x = dot(p, vec2(cos(t), sin(t))) - 1.2 * (h1(k + float(i) * 5.0) - 0.5) + 0.3 * (fbm(p * 1.9 + float(i) * 3.0) - 0.5); ways = max(ways, exp(-x * x / 0.00003) * (0.4 + 0.6 * h1(float(i) + k))); }
  vec2 st = streets(p, 0.034, 6.5, k);
  float light = built * st.x * (0.35 + 0.9 * smoothstep(0.5, 0.8, land)) + 0.4 * ways * (0.35 + 0.65 * built);
  light *= smoothstep(1.0, 0.45, length(p) + 0.6 * (fbm(p * 2.5 + k) - 0.5));
  return vec2(light, light * clamp(0.7 * (st.y - 0.45), 0.0, 1.0));
}
void main() {
  vec2 c = gl_FragCoord.xy / 512.0, t = floor(c), p = (c - t) * 2.0 - 1.0; float k = t.x + 4.0 * t.y;
  vec2 l = k < 4.0 ? city(p * ${REACH.toFixed(1)}, k + 1.0) : k < 6.0 ? town(p * ${REACH.toFixed(1)}, k + 1.0) : k < 7.0 ? vec2(villages(p, k), 0.0) : suburbs(p, k);
  o = vec4(clamp(l * 0.62, 0.0, 1.0), 0.0, 1.0);
}`;
/** The programs' texts, for the tests. */
export const TOWN_SHADERS = { town: [TOWN_VS, TOWN_FS], road: [ROAD_VS, ROAD_FS], clear: [FULL_VS, CLEAR_FS], city: [FULL_VS, CITY_FS] } as const;

// ---------------------------------------------------------------- the drawing
interface Prog { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }
/** The roads by their greatness (0: between great cities, to 3: between villages): their light, their width as they shine (km), from how many people a km² on they are lit, and in full; and how wide they are drawn (km). */
const ROADS: ReadonlyArray<readonly [number, number, number, number, number]> = [[0.42, 0.35, 2, 90, 0.2], [0.34, 0.2, 5, 130, 0.16], [0.27, 0.1, 14, 190, 0.13], [0.2, 0.05, 30, 260, 0.1]];

/** One planet's lights on the card: its towns and roads, the places that shine by themselves, how many people live where. */
export class TownLights {
  private readonly gl: WebGL2RenderingContext;
  private towns: { vao: WebGLVertexArrayObject; quads: WebGLVertexArrayObject; at: WebGLBuffer; mass: WebGLBuffer; n: number; from: Uint32Array; tile: Uint32Array } | null = null;
  private roads: { vao: WebGLVertexArrayObject; ends: WebGLBuffer; from: Uint32Array; tile: Uint32Array } | null = null;
  private own: { vao: WebGLVertexArrayObject; quads: WebGLVertexArrayObject; at: WebGLBuffer; mass: WebGLBuffer; n: number } | null = null;
  private people: { tex: WebGLTexture; w: number; h: number } | null = null;
  private by: TownsBy = { tiles: [1, 1], km: [] };
  /** Whether anyone lives anywhere by the picture of the people (else its towns are not looked at). */
  settled = false;
  /** The colour of the lights, and of the bright middles of the towns (as light). */
  tint: Vec3 = [1, 0.62, 0.25]; heart: Vec3 = [1, 0.86, 0.68];
  /** How far the land round them is seen by night (0: dark, 1: as by a full moon). */
  land = 0;
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; }

  /** Whether there is anything to light. */
  get any(): boolean { return !!this.own?.n || (this.settled && !!this.towns && !!this.people); }

  private points(at: Int16Array, mass: Float32Array) {
    const gl = this.gl, bAt = gl.createBuffer()!, bMass = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, bAt); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bMass); gl.bufferData(gl.ARRAY_BUFFER, mass, gl.STATIC_DRAW);
    const of = (each: number) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bAt); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 8, 0); gl.vertexAttribDivisor(0, each);
      gl.bindBuffer(gl.ARRAY_BUFFER, bMass); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, each);
      return vao;
    };
    const vao = of(0), quads = of(1);
    gl.bindVertexArray(null);
    return { vao, quads, at: bAt, mass: bMass };
  }
  private static short(at: Float32Array, n: number): Int16Array {
    const s = new Int16Array(4 * n);
    for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) s[4 * k + c] = Math.max(-32767, Math.min(32767, Math.round(at[3 * k + c] * 32767)));
    return s;
  }

  /** The towns and roads the planet's land could have (null: none known yet). */
  setTowns(t: TownsOf | null, by: TownsBy = this.by): void {
    const gl = this.gl;
    if (this.towns) { gl.deleteVertexArray(this.towns.vao); gl.deleteVertexArray(this.towns.quads); gl.deleteBuffer(this.towns.at); gl.deleteBuffer(this.towns.mass); this.towns = null; }
    if (this.roads) { gl.deleteVertexArray(this.roads.vao); gl.deleteBuffer(this.roads.ends); this.roads = null; }
    if (!t) return;
    this.by = by;
    const at = TownLights.short(t.at, t.n);
    this.towns = { ...this.points(at, t.mass), n: t.n, from: t.from, tile: t.tile };
    const ends = new Int16Array(8 * t.roads);
    for (let r = 0; r < t.roads; r++) for (let e = 0; e < 2; e++) { const q = t.ends[2 * r + e]; for (let c = 0; c < 3; c++) ends[8 * r + 4 * e + c] = at[4 * q + c]; }
    const vao = gl.createVertexArray()!, buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, ends, gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.SHORT, true, 16, 8 * i); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    this.roads = { vao, ends: buffer, from: t.roadFrom, tile: t.roadTile };
  }

  /** The places that shine by themselves: the user's own cities and the towns set one by one. */
  setOwn(o: OwnLights | null): void {
    const gl = this.gl;
    if (this.own) { gl.deleteVertexArray(this.own.vao); gl.deleteVertexArray(this.own.quads); gl.deleteBuffer(this.own.at); gl.deleteBuffer(this.own.mass); this.own = null; }
    if (!o?.n) return;
    const mass = new Float32Array(o.n);
    for (let k = 0; k < o.n; k++) mass[k] = o.afloat[k] ? -o.people[k] : o.people[k];
    this.own = { ...this.points(TownLights.short(o.at, o.n), mass), n: o.n };
  }

  /** How many people live where (a picture of the planet, four bytes a dot: painted, round the own cities, how close those are, rubbed out), or some rows of it anew. */
  setPeople(w: number, h: number, bytes: Uint8Array, rows: readonly [number, number] | null = null, settled = true): void {
    const gl = this.gl;
    this.settled = settled;
    if (this.people && (this.people.w !== w || this.people.h !== h)) { gl.deleteTexture(this.people.tex); this.people = null; }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.activeTexture(gl.TEXTURE0);
    if (!this.people) {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.people = { tex, w, h };
      rows = null;
    } else gl.bindTexture(gl.TEXTURE_2D, this.people.tex);
    const [y0, y1] = rows ? [Math.max(0, rows[0]), Math.min(h, rows[1])] : [0, h];
    if (y1 > y0) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, w, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, bytes, y0 * w * 4);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** Runs of a level's (or a greatness's) tiles that may be seen: those within `reach` (radians) of the place under the eye. */
  private static runs(tile: Uint32Array, l: number, tiles: readonly [number, number], under: Vec3, reach: number): Array<[number, number]> {
    const [TX, TY] = tiles, T = TX * TY, out: Array<[number, number]> = [], first = tile[l * T], end = tile[(l + 1) * T];
    if (reach > 1.2) return end > first ? [[first, end - first]] : out;
    for (let y = 0; y < TY; y++) {
      const la = (0.5 - (y + 0.5) / TY) * Math.PI, half = Math.hypot(Math.PI / TY, (2 * Math.PI * Math.cos(la)) / TX) / 2 + 0.03;
      for (let x = 0; x < TX; x++) {
        const lo = ((x + 0.5) / TX) * 2 * Math.PI - Math.PI, c = Math.cos(la) * (Math.cos(lo) * under[0] + Math.sin(lo) * under[1]) + Math.sin(la) * under[2];
        if (Math.acos(Math.max(-1, Math.min(1, c))) > reach + half) continue;
        const a = tile[l * T + y * TX + x], b = tile[l * T + y * TX + x + 1], last = out[out.length - 1];
        if (b <= a) continue;
        if (last && last[0] + last[1] === a) last[1] += b - a; else out.push([a, b - a]);
      }
    }
    return out;
  }

  /** Draws them into the picture of the stars (its rows from 0 to `h`), by the pass's programs. */
  draw(pass: TownPass, f: TownFrame, w: number, h: number): void {
    const gl = this.gl, c = f.planet.c, d = Math.hypot(c[0], c[1], c[2]), { Rg } = f.atmosphere;
    // How far round the planet the eye sees (radians, from the place under it), and which place that is, on the planet's own axes.
    const reach = Math.acos(Math.min(1, Rg / d)), m = f.planet.frame, under: Vec3 = [0, 1, 2].map((i) => -(m[3 * i] * c[0] + m[3 * i + 1] * c[1] + m[3 * i + 2] * c[2]) / d) as Vec3;
    const tan = Math.tan((f.camera.fov * Math.PI) / 360), pix = w / f.width, dotKm = (Math.max(d - Rg, 0.05) * 2 * tan) / w;
    const s = f.sun.p, sd = Math.hypot(s[0], s[1], s[2]) || 1, day = [s[0] / sd, s[1] / sd, s[2] / sd, f.suns ? 0 : 1];
    const set = (P: Prog) => {
      gl.useProgram(P.p);
      gl.uniform3fv(P.u('u_right'), f.camera.right); gl.uniform3fv(P.u('u_up'), f.camera.up); gl.uniform3fv(P.u('u_fwd'), f.camera.fwd); gl.uniform3fv(P.u('u_pC'), c);
      gl.uniformMatrix3fv(P.u('u_pFrame'), false, [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
      gl.uniform2f(P.u('u_res'), w, h); gl.uniform1f(P.u('u_tanHalf'), tan); gl.uniform1f(P.u('u_Rg'), Rg); gl.uniform1f(P.u('u_pix'), pix);
      gl.uniform1f(P.u('u_px'), dotKm);
      gl.uniform4fv(P.u('u_day'), day); gl.uniform1i(P.u('u_people'), 0); gl.uniform1i(P.u('u_city'), 1);
    };
    // Where the planet stands, the stars behind it go.
    gl.disable(gl.BLEND);
    set(pass.clear); gl.bindVertexArray(pass.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pass.city);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.people?.tex ?? pass.nobody);
    const { roads, towns, own } = this, live = this.settled && !!this.people;
    if (roads && live) {
      set(pass.road);
      gl.bindVertexArray(roads.vao); gl.bindBuffer(gl.ARRAY_BUFFER, roads.ends);
      for (let r = 0; r < ROADS.length; r++) {
        // (From afar the small roads are far narrower than a dot, and are left out.)
        if (ROADS[r][0] * Math.pow(Math.min(1, ROADS[r][1] / (dotKm * pix)), 0.62) < 0.012) continue;
        gl.uniform4f(pass.road.u('u_road'), ROADS[r][0], ROADS[r][1], ROADS[r][2], ROADS[r][3]); gl.uniform1f(pass.road.u('u_wide'), ROADS[r][4]);
        for (const [a, n] of TownLights.runs(roads.tile, r, this.by.tiles, under, reach)) {
          for (const i of [0, 1]) gl.vertexAttribPointer(i, 4, gl.SHORT, true, 16, 16 * a + 8 * i);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        }
      }
    }
    // The towns, as points; and those larger in the picture than the card draws a point, as squares.
    const large = (2 * REACH * 60) / dotKm > pass.most;
    for (const P of large ? [pass.town, pass.wide] : [pass.town]) {
      const quads = P === pass.wide;
      set(P);
      gl.uniform1f(P.u('u_most'), pass.most);
      const level = (o: { vao: WebGLVertexArrayObject; quads: WebGLVertexArrayObject; at: WebGLBuffer; mass: WebGLBuffer }, runs: ReadonlyArray<readonly [number, number]>) => {
        gl.bindVertexArray(quads ? o.quads : o.vao);
        for (const [a, n] of runs) {
          if (!quads) { gl.drawArrays(gl.POINTS, a, n); continue; }
          gl.bindBuffer(gl.ARRAY_BUFFER, o.at); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 8, 8 * a);
          gl.bindBuffer(gl.ARRAY_BUFFER, o.mass); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 4 * a);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        }
      };
      if (towns && live) for (let l = 0; l < this.by.km.length; l++) {
        gl.uniform1f(P.u('u_own'), 0); gl.uniform1f(P.u('u_cell'), this.by.km[l]); gl.uniform1f(P.u('u_great'), l < 2 ? 1 : 0);
        level(towns, TownLights.runs(towns.tile, l, this.by.tiles, under, reach));
      }
      if (own) { gl.uniform1f(P.u('u_own'), 1); gl.uniform1f(P.u('u_cell'), 1); gl.uniform1f(P.u('u_great'), 0); level(own, [[0, own.n]]); }
    }
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    this.setTowns(null); this.setOwn(null);
    if (this.people) this.gl.deleteTexture(this.people.tex);
    this.people = null; this.settled = false;
  }
}

/** The lights' programs and the picture their towns wear: one for every planet, made when first asked for. */
export class TownPass {
  private readonly gl: WebGL2RenderingContext;
  readonly town: Prog; readonly wide: Prog; readonly road: Prog; readonly clear: Prog;
  private readonly draws: Prog;
  readonly none: WebGLVertexArrayObject; readonly nobody: WebGLTexture;
  city: WebGLTexture | null = null;
  /** The widest point the card draws (dots). */
  readonly most: number;
  private linked = false;
  broken = false;
  constructor(gl: WebGL2RenderingContext, most: number) {
    this.gl = gl;
    this.most = Math.min(most, 512);
    const program = (vs: string, fs: string): Prog => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      const at = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (n) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)!; } };
    };
    this.town = program(TOWN_VS.replace(/#ifdef QUADS[\s\S]*?#else\n([\s\S]*?)#endif/, '$1'), TOWN_FS);
    this.wide = program(TOWN_VS.replace(/#ifdef QUADS\n([\s\S]*?)#else[\s\S]*?#endif/, '$1'), TOWN_FS);
    this.road = program(ROAD_VS, ROAD_FS);
    this.clear = program(FULL_VS, CLEAR_FS);
    this.draws = program(FULL_VS, CITY_FS);
    this.none = gl.createVertexArray()!;
    this.nobody = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.nobody); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** Whether the card has them (asked without waiting where it can say, unless `wait`). Refused: the lights are left out for good. */
  ready(parallel: { COMPLETION_STATUS_KHR: number } | null, wait: boolean): boolean {
    if (this.linked || this.broken) return this.linked;
    const gl = this.gl, all = [this.town, this.wide, this.road, this.clear, this.draws];
    if (!wait && parallel && !all.every((P) => gl.getProgramParameter(P.p, parallel.COMPLETION_STATUS_KHR))) return false;
    for (const P of all) if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) {
      this.broken = true;
      const words = (gl.getAttachedShaders(P.p) ?? []).map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join('\n');
      console.warn(`The globe's city lights are left out: ${words || gl.getProgramInfoLog(P.p)}`);
      return false;
    }
    // The picture the towns wear, drawn once.
    const tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, 2048, 1024);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, 2048, 1024);
    gl.disable(gl.BLEND);
    gl.useProgram(this.draws.p); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
    gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null);
    this.city = tex;
    return (this.linked = true);
  }

  dispose(): void {
    const gl = this.gl;
    for (const P of [this.town, this.wide, this.road, this.clear, this.draws]) gl.deleteProgram(P.p);
    gl.deleteVertexArray(this.none); gl.deleteTexture(this.nobody); if (this.city) gl.deleteTexture(this.city);
  }
}
