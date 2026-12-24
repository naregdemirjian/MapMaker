// Conditions dressed as what they are, seen from above (D13007, the overhaul's step 5): the Realistic look of what
// spreads over the ground day by day. A flood's muddy water and the mud it leaves, a fire's burning edge and the burnt
// land behind it, lava and the rock it cools to, a volcano's ash, a drought's dried land.
//
// The values are the conditions' own (`fields-gl.ts` sums them as ever, place by place, cut by the coast). What is new
// is how a value looks: each dress reads what the map shows beneath at that place (its relief, its woods, its rivers)
// and changes it, as the thing itself does: dried land keeps its hills and its rivers, water hides the ground it
// covers, burnt land is dark and keeps its shape. The dresses are laid one over the other from the ground up
// (`DRESSES`), whichever layers their conditions are on.
//
// Their unevenness comes from one repeating picture of noise, anchored to the ground (never to the screen or the
// clock): some at a size on the ground, some at the size it has on the screen, which passes smoothly from one size to
// the next as the map is zoomed. The same place at the same date is the same picture.
import { INVERT_PLANE, PROJ, type TerrainFrame } from './terrain-gl.ts';
import { NOISE, noiseData } from './disaster-real-gl.ts';
import type { FieldDress } from '../domain/fields.ts';

/** The usual colour of each dress (what `FieldSource.tint` changes); how far round a place it is drawn, screen points (a glow, a wet rim); over how many it reads the values round a place blurred at most (`far`), and how many aside from it (`push`). */
export const DRESS: Record<FieldDress, { tint: string; margin: number; far?: number; push?: number }> = {
  dry: { tint: '#d6b476', margin: 0 }, ash: { tint: '#8f8b86', margin: 0 }, burnt: { tint: '#1c1613', margin: 0, far: 22 }, mud: { tint: '#8d7557', margin: 20, far: 34, push: 52 },
  water: { tint: '#62625c', margin: 20, far: 34, push: 52 }, crust: { tint: '#2b2624', margin: 0 }, lava: { tint: '#ff6a1e', margin: 24, far: 16 }, fire: { tint: '#ff8a1c', margin: 32, far: 20 },
};
/**
 * How the values are summed for a dress that reads them blurred: `beyond` pixels outside the part drawn, in squares of
 * `step` pixels that lie where the ground does and not where this part begins. So two parts of a poster read the same at
 * their join, and a shore stays as it is while the map is moved. One value for so many pixels each way (`res`): in a
 * picture with many pixels to a point of the screen, a poster, on a coarser grid.
 */
export function dressSums(dress: FieldDress, unit: number): { beyond: number; step: number; res: number } {
  const { far = 0, push = 0 } = DRESS[dress], res = far ? 2 ** Math.max(0, Math.floor(Math.log2(unit / 1.5))) : 1;
  return { res, beyond: Math.ceil((far + push) * unit), step: res * 2 ** Math.ceil(Math.log2(Math.max(1, (far * unit) / res))) };
}

const VERTEX = `#version 300 es
in vec2 a_corner; in vec4 i_rect; uniform vec2 u_size;
void main() { vec2 p = i_rect.xy + a_corner * i_rect.zw; gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0); }`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_acc; uniform highp sampler2D u_far; uniform sampler2D u_under; uniform sampler2D u_noise;
uniform vec2 u_size; uniform vec2 u_offset; uniform mat3 u_inv; uniform float u_S; uniform vec2 u_origin; uniform float u_lonRef; uniform int u_proj;
uniform float u_round; uniform float u_full; uniform float u_opacity; uniform float u_unit; uniform vec3 u_tint; uniform float u_usual; uniform vec2 u_much;
// (The values' picture: how large, how many pixels of this one each of its is, and how far this one's corner lies in it.)
uniform vec2 u_sums; uniform float u_res; uniform vec2 u_pad;
// (D13008: the planet's heights, metres, once round it and from pole to pole; 0: none are known.)
uniform highp sampler2D u_hts; uniform float u_hasHts;
out vec4 outColor;
const float PI = 3.141592653589793;
${INVERT_PLANE}
// The pixel; its place (once round the planet: 1; as wide as it is high everywhere); how much of that a pixel is; how many km.
ivec2 P, S = ivec2(0); vec2 Q; float PX; float KM; float N1 = 0.5, AFAR = 0.0, PHI = 0.0;
// The height of the ground so far east and north of the place (radians).
float hts(vec2 d) { return textureLod(u_hts, vec2(Q.x + d.x / (2.0 * PI) + 0.5, 0.5 - (PHI + d.y) / PI), 0.0).r; }
float sm(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
// The values there (read so many points aside, S, where a dress frays its edge), and blurred over so many points of the screen.
vec2 far(float px) { return textureLod(u_far, (vec2(P + S) + 0.5 + u_pad) / (u_sums * u_res), log2(max(1.0, px * u_unit / u_res))).rg * u_full; }
vec2 val(ivec2 o) {
  if (u_res > 1.5) return textureLod(u_far, (vec2(P + S + o) + 0.5 + u_pad) / (u_sums * u_res), 0.0).rg * u_full;
  return texelFetch(u_acc, clamp(P + S + o + ivec2(u_pad), ivec2(0), ivec2(u_sums) - 1), 0).rg * u_full;
}
// (Where nothing lies beneath, an export of the conditions alone, BARE is 1 and land of a middling colour stands in.)
const vec3 LAND = vec3(0.42, 0.44, 0.34); float BARE = 0.0;
vec3 seen(ivec2 o) { vec4 u = texelFetch(u_under, clamp(P + o, ivec2(0), ivec2(u_size) - 1), 0); return u.a > 0.004 ? u.rgb / u.a : LAND; }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// Unevenness: a picture of it repeated on the ground, looked up twice, the second time turned and a little larger, so that
// no repeat is seen. Its lumps are a quarter of a tile wide and finer; the finest a sixtieth.
const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
float grain(vec2 p, float l) { return textureLod(u_noise, p, max(0.0, l)).r; }
float uneven(float n, vec2 s) { float l = 8.0 + log2(PX * n); return 0.5 + 0.68 * (grain(Q * n + s, l) + grain(TURN * Q * n * 1.31 + s.yx, l + 0.39) - 1.0); }
// So many km of the ground a tile.
float ground(float km, vec2 s) { return uneven(max(1.0, u_round / km), s); }
// About so many points of the screen a tile, whatever the zoom: between two sizes of the ground, passing from one to the next.
float near(float px, vec2 s) { float l = max(0.0, -log2(px * u_unit * PX)), k = floor(l); return mix(uneven(exp2(k), s + k * vec2(0.37, 0.71)), uneven(exp2(k + 1.0), s + (k + 1.0) * vec2(0.37, 0.71)), l - k); }
// The finest of it alone (the picture's second number): specks about so many points of the screen wide (0 to 1, a half the middle).
float speck(float n, vec2 s) { float l = 8.0 + log2(PX * n); return textureLod(u_noise, Q * n + s, max(0.0, l)).g + textureLod(u_noise, TURN * Q * n * 1.31 + s.yx, max(0.0, l + 0.39)).g - 1.0; }
float fine(float px, vec2 s) { float l = max(0.0, -log2(46.0 * px * u_unit * PX)), k = floor(l); return clamp(0.5 + mix(speck(exp2(k), s + k * vec2(0.37, 0.71)), speck(exp2(k + 1.0), s + (k + 1.0) * vec2(0.37, 0.71)), l - k), 0.0, 1.0); }
// The same at half the reading, where it only gives a surface some life.
float speckle(float px, vec2 s) { float l = max(0.0, -log2(46.0 * px * u_unit * PX)), k = floor(l), w = 8.0 + log2(PX) + k; return clamp(0.5 + 1.41 * (mix(textureLod(u_noise, Q * exp2(k) + s + k * vec2(0.37, 0.71), max(0.0, w)).g, textureLod(u_noise, Q * exp2(k + 1.0) + s + (k + 1.0) * vec2(0.37, 0.71), max(0.0, w + 1.0)).g, l - k) - 0.5), 0.0, 1.0); }
// Small points scattered by lot, about so many points of the screen apart, each lit where its lot is under 'share' (0 to 1):
// how bright one is here.
uint lots(uint x) { x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; return x ^ (x >> 16u); }
float points(float px, float share, uint of) {
  if (share <= 0.0) return 0.0;
  float l = max(0.0, -log2(px * u_unit * PX)), k = floor(l), sum = 0.0;
  for (int i = 0; i < 2; i++) {
    float n = exp2(k + float(i)); vec2 q = Q * n, c = floor(q); ivec2 j = ivec2(c);
    uint h = lots(uint(j.x) * 0x8da6b343u ^ uint(j.y) * 0xd8163841u ^ (of + uint(k + float(i)) * 977u)), g = lots(h + 0x9e3779b9u);
    vec2 at = 0.2 + 0.6 * vec2(float(h & 0xffffu), float(h >> 16u)) / 65535.0;
    float size = 0.8 + 0.8 * float(g & 0xffu) / 255.0, d = length(q - c - at) / (PX * n * u_unit * size);
    if (float(g >> 16u) / 65535.0 < share) sum += (i == 0 ? 1.0 - (l - k) : l - k) * (1.0 - sm(0.35, 1.25, d)) * (0.45 + 0.55 * float((g >> 8u) & 0xffu) / 255.0);
  }
  return sum;
}
// How like water a place beneath is; and whether that is a river: water with none six points off on some side.
float wet(ivec2 o) { vec3 c = seen(o); return sm(0.015, 0.09, c.b - max(c.r, 0.98 * c.g)); }
float river() { float w = wet(ivec2(0)); if (w <= 0.0) return 0.0; int e = int(6.0 * u_unit + 0.5); return clamp(w - min(min(wet(ivec2(e, 0)), wet(ivec2(-e, 0))), min(wet(ivec2(0, e)), wet(ivec2(0, -e)))), 0.0, 1.0); }
// How steep the ground is there, by how the map lights it (none beside water, whose shores are no slopes).
float wetOf(vec3 c) { return sm(0.015, 0.09, c.b - max(c.r, 0.98 * c.g)); }
float steep() {
  ivec2 e = ivec2(int(2.0 * u_unit + 0.5), 0); vec3 a = seen(e), b = seen(-e), c = seen(e.yx), d = seen(-e.yx);
  return length(vec2(lum(a) - lum(b), lum(c) - lum(d))) * (1.0 - min(1.0, 2.0 * max(max(wetOf(a), wetOf(b)), max(wetOf(c), wetOf(d)))));
}
// How deep the water is, as the ground really takes it: a wide sheet has bays and spits along its shore (the heights it
// was reckoned by are coarser than the map), islands stand in its shallows, and it is not on slopes. ('of': which of the
// two numbers says how deep.)
float flooded(vec2 of) {
  float wide = dot(far(34.0), of), thin = dot(far(5.0), of);
  float n1 = near(420.0, vec2(0.51, 0.27)), n2 = near(130.0, vec2(0.17, 0.71)), n3 = near(44.0, vec2(0.83, 0.09)), n = 0.45 * n1 + 0.33 * n2 + 0.22 * n3 - 0.5;
  N1 = n1;
  // (D13008: also in wide bends, a hundred points and more long: the straight sides and corners the coarse heights give its
  // shore over even ground do not show.)
  float n0 = near(420.0, vec2(0.13, 0.59));
  S = ivec2(u_unit * 104.0 * sm(0.2, 0.6, wide / max(thin, 0.05)) * vec2(0.50 * n0 + 0.30 * n2 + 0.20 * n3 - 0.5, 0.52 * n1 - 0.26 * n2 + 0.22 * n3 - 0.24));
  // (Seen from far its shore, finer than the screen's points, is read blurred over two of them, or it is a line of specks.)
  float d = dot(mix(val(ivec2(0)), far(2.4), AFAR), of);
  return max(0.0, d + 5.0 * n * (1.0 - 0.6 * AFAR) * sm(0.0, 1.2, d) * (1.0 - 0.8 * sm(1.0, 5.0, d)) - 11.0 * max(0.0, steep() - 0.035) * (1.0 - 0.6 * sm(3.0, 12.0, d)));
}
`;
// What each dress makes of a place: its colour there, how much of it (0: the map as it was), and the light it gives.
const MAIN = `
bool placeAt(vec2 dev, out vec2 q, out float phi) {
  vec2 plane = (u_inv * vec3(dev, 1.0)).xy / u_S + u_origin, ll;
  bool on = invertPlane(vec2(plane.x, -plane.y), ll);
  phi = clamp(ll.y, -1.55, 1.55);
  q = vec2(ll.x + u_lonRef, log(tan(PI / 4.0 + phi / 2.0))) / (2.0 * PI);
  return on;
}
void main() {
  P = ivec2(gl_FragCoord.xy);
  vec2 dev = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y) + u_offset, wide; float phi, unused;
  bool on = placeAt(dev, Q, phi); PHI = phi;
  // (How much of the planet a pixel is, from places sixty-four pixels apart: zoomed in close, those of two pixels side by
  // side are the same but for their last figure, and what is told by them jumps from pixel to pixel.)
  placeAt(dev + 63.0 * vec2(P & 1) * vec2(1.0, -1.0), wide, unused);
  PX = max(max(length(dFdx(wide)), length(dFdy(wide))) / 64.0, 1e-12); KM = PX * u_round * cos(phi); AFAR = sm(0.7, 2.8, KM * u_unit);
  vec4 under = texelFetch(u_under, P, 0);
  outColor = under;
  if (!on) return;
  BARE = 1.0 - under.a;
  vec3 base = under.a > 0.004 ? under.rgb / under.a : LAND, col = base, light = vec3(0.0); float a = 0.0;
  dress(base, col, a, light);
  a = clamp(a, 0.0, 1.0) * u_opacity; light = max(light, 0.0) * u_opacity;
  if (a <= 0.002 && max(light.r, light.g) <= 0.004) return;
  // (Laid as one picture over another: where nothing lies beneath, an export of the conditions alone, the dress by itself.)
  light = min(light, 1.0);
  vec3 c = under.rgb * (1.0 - a) + clamp(col, 0.0, 1.0) * a; float k = under.a * (1.0 - a) + a;
  outColor = vec4(c + light * (1.0 - c), k + (1.0 - k) * max(light.r, max(light.g, light.b)));
}`;

const BODY: Record<FieldDress, string> = {
  // Dried land (D13008): the map's own ground losing its green, place by place, by what the land is. The value is how hard
  // the drought bears there; a place dries when that passes what it withstands: low plains and slopes turned to the sun
  // first, then hills, last the valley floors, the banks of rivers and lakes and the high ground; and by lot besides, in
  // patches of all sizes anchored to the ground. So it comes in patches that join and leaves the same way backwards, its
  // edge is the land's and no circle, and no two droughts are alike. What has dried longest is barest. Hills, rivers and
  // lakes stay; ground that had no green to lose (desert, rock, snow) hardly changes.
  dry: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  float D = val(ivec2(0)).r / 0.8;
  if (D <= 0.04) return;
  float high = 0.3, hollow = 0.0, shade = 0.5;
  if (u_hasHts > 0.5) {
    // (Its slopes read over thirty points of the screen, at least over the heights' own squares.)
    float e = max(24.0, 30.0 * u_unit * KM) * PI / u_round; vec2 ex = vec2(e / max(0.2, cos(PHI)), 0.0), ey = vec2(0.0, e);
    float h0 = hts(vec2(0.0)), hn = hts(ey), hs = hts(-ey), he = hts(ex), hw = hts(-ex), about = 0.25 * (hn + hs + he + hw);
    high = sm(150.0, 2200.0, h0); hollow = sm(10.0, 180.0, about - h0);
    // (The ground falling towards the equator faces the sun.)
    shade = clamp(0.5 - (PHI >= 0.0 ? hn - hs : hs - hn) / (0.03 * e * u_round / PI * 1000.0), 0.0, 1.0);
  }
  // How near water is: rivers and lakes keep their banks green. (Sixteen places round it, each a little: no steps.)
  float L = lum(base), w0 = wet(ivec2(0)), bank = 0.0, lit = 0.0, least = 1.0;
  for (int i = 0; i < 16; i++) {
    float t = 0.7854 * float(i) + (i >= 8 ? 0.3927 : 0.0), r = (i >= 8 ? 6.0 : 2.6) * u_unit; vec3 c = seen(ivec2(r * vec2(cos(t), sin(t)) + 0.5)); float w = wetOf(c);
    bank += (i >= 8 ? 0.045 : 0.085) * w; lit += lum(c) / 16.0; if (i >= 8) least = min(least, w);
  }
  bank = min(1.0, bank + 0.6 * w0);
  // (A slope the map shows dark is turned away from its light in the north-west: to the sun.)
  float turned = clamp(5.0 * (L - lit), -0.3, 0.3) * (1.0 - min(1.0, 3.0 * bank));
  float n1 = ground(1500.0, vec2(0.13, 0.57)), n2 = ground(420.0, vec2(0.71, 0.29)), n3 = near(300.0, vec2(0.41, 0.83)), n4 = near(110.0, vec2(0.37, 0.91)), n5 = near(40.0, vec2(0.67, 0.31)), f = fine(6.0, vec2(0.23, 0.11));
  float wide = sm(0.3, 0.7, 0.55 * n1 + 0.45 * n2), lot = sm(0.33, 0.67, 0.27 * n3 + 0.25 * n4 + 0.25 * n5 + 0.23 * f);
  float T = 0.22 * high + 0.11 * hollow + 0.09 * shade + 0.16 * wide + 0.42 * lot + 0.5 * bank + 0.5 * turned;
  float over = D - 0.06 - 0.62 * T;
  if (over <= 0.0) return;
  float green = sm(-0.01, 0.07, base.g - max(base.r, base.b));
  float pale = sm(0.0, 0.04, over), dried = sm(0.03, 0.8, over + 0.10 * (f - 0.5)), bare = sm(0.5, 0.95, over + 0.25 * (n4 - 0.5) + 0.12 * (f - 0.5));
  // What is there, dried: its green gone to yellow and brown, half its own colours still, half straw as light as it was.
  vec3 straw = u_tint * (0.20 + 0.86 * L) / max(0.05, lum(u_tint));
  straw = mix(straw, vec3(base.r * 1.30 + 0.03, base.g * 1.10, base.b * 0.88), 0.5);
  // (Pale highland is bleached by it, not gilded.)
  straw = mix(straw, vec3(lum(straw)), 0.45 * sm(0.35, 0.8, L));
  // (Dry grass and stubble on the plains, pale; dry brush and woods on hills and shaded slopes, browner and darker.)
  straw *= mix(vec3(1.04, 1.03, 1.0), vec3(0.90, 0.84, 0.76), sm(0.15, 0.85, 0.55 * high + 0.35 * shade + 0.35 * (n2 - 0.5) + 0.3 * (n4 - 0.5)));
  // Green going yellow; then straw; then, where it has been dry longest, bare earth, browner here and bleached there.
  col = mix(mix(base, straw, 0.5) * vec3(1.03, 1.02, 0.90), straw, dried);
  col = mix(col, straw * mix(vec3(0.92, 0.85, 0.76), vec3(1.07, 1.05, 1.02), sm(0.3, 0.7, 0.4 * n2 + 0.3 * n3 + 0.3 * n5)), 0.7 * bare);
  a = pale * (0.34 + 0.58 * dried) * mix(0.35, 1.0, green) * (1.0 - sm(0.72, 0.9, L) * (1.0 - green));
  // (A river itself stays: water with none six points off on some side.)
  a *= u_much.x * (1.0 - 0.85 * clamp(w0 - least, 0.0, 1.0)) * (1.0 - 0.3 * BARE);
  // Dust, a thin warm veil in drifts where it is driest.
  float veil = 0.09 * u_much.y * sm(0.5, 0.9, over) * sm(0.45, 0.85, 0.7 * (1.0 - n1) + 0.3 * n3);
  col = mix(col, vec3(0.86, 0.75, 0.55), veil); a = a + veil * (1.0 - a);
}`,
  // Ash lying on the land: grey over everything, thick by the volcano, in thinning wisps downwind; the hills show through.
  ash: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  float v = val(ivec2(0)).r / 9.0;
  if (v <= 0.002) return;
  float n1 = ground(420.0, vec2(0.31, 0.77)), n2 = near(380.0, vec2(0.63, 0.19)), f = fine(4.0, vec2(0.07, 0.49));
  float t = v * (0.35 + 1.3 * (0.5 * n1 + 0.5 * n2));
  a = 0.95 * (1.0 - exp(-2.6 * t)) * sm(0.004, 0.09, t);
  float L = lum(base);
  col = u_tint * (0.60 + 0.66 * L + 0.10 * (n2 - 0.5) + 0.05 * (f - 0.5));
  a *= u_much.x * (1.0 - 0.45 * river());
}`,
  // Burnt land: dark, its hills still seen, pale ash where it burnt hottest, islands the fire left, a scorched and frayed
  // rim. It greens again by degrees: brown, then like dry grass, flecked with green, longest on steep slopes; its edge stays
  // where it was (the sums' second number: how burnt it was).
  burnt: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  vec2 V = val(ivec2(0)) / 55.0; float v = V.r, was = V.g;
  if (was <= 0.01 || v <= 0.002) return;
  // (How burnt it was just beside: the last of the whole, cut by its edge, is no thin line of its own.)
  int e = int(2.0 * u_res);
  float most = max(was, max(max(val(ivec2(e, 0)).g, val(ivec2(-e, 0)).g), max(val(ivec2(0, e)).g, val(ivec2(0, -e)).g)) / 55.0); most = mix(was, most, sm(0.12, 0.4, 1.0 - was / most));
  float n1 = near(300.0, vec2(0.17, 0.43)), n2 = near(80.0, vec2(0.67, 0.11)), g = ground(34.0, vec2(0.83, 0.21)), f = speckle(3.0, vec2(0.37, 0.05)), f2 = fine(8.0, vec2(0.59, 0.87));
  float lot = 0.45 * n1 + 0.25 * g + 0.3 * f2;
  // (How far inside its rim a place is, a half at the rim; the smaller the whole of it, the less it frays.)
  float large = sm(0.12, 0.42, far(22.0).g / (55.0 * most)), in_ = far(3.0 + 6.0 * large).g / (55.0 * most), fray = sm(0.34, 0.64, 0.4 * n1 + 0.35 * n2 + 0.25 * f2);
  float cut = sm(-0.05, 0.07, in_ - 0.48 - 0.46 * large * fray), rim = (1.0 - sm(0.70, 1.04, in_ - 0.2 * fray)) * large;
  float isle = 0.88 * sm(0.60, 0.645, 0.38 * n1 + 0.34 * n2 + 0.28 * f2) * large;
  // (What is left of it.)
  float left = min(1.0, 1.4 * v / was), mid = 4.0 * left * (1.0 - left);
  left = clamp(left + mid * (0.5 * (lot - 0.5) + 0.2 * sm(0.02, 0.1, steep())), 0.0, 1.0);
  a = sm(0.04, 0.42, was * (0.8 + 0.5 * lot)) * sm(0.0, 0.85, left) * (1.0 - 0.4 * mid * sm(0.52, 0.75, f2)) * (1.0 - isle) * cut;
  float L = lum(base), old = 1.0 - sm(0.35, 0.95, v + 0.25 * (n1 - 0.5)), hill = sm(0.0, 0.85, L);
  vec3 black = mix(u_tint * 0.7, u_tint * 1.5 + vec3(0.25, 0.225, 0.205), hill) * (0.86 + 0.28 * f + 0.2 * (n1 - 0.5));
  vec3 brown = mix(vec3(0.27, 0.20, 0.13), vec3(0.38, 0.30, 0.20), f2) * (0.6 + 0.9 * L);
  col = mix(mix(black, brown, max(old, 0.75 * rim)), mix(vec3(0.35, 0.32, 0.18), vec3(0.47, 0.42, 0.26), f2) * (0.55 + 0.9 * L), sm(0.3, 0.9, 1.0 - left));
  // (Ash, pale grey, in flecks and drifts; rain takes it.)
  col = mix(col, vec3(0.47, 0.455, 0.44) * (0.7 + 0.7 * L), 0.5 * (1.0 - old) * (1.0 - rim) * sm(0.50, 0.8, 0.5 * n1 + 0.5 * f) * sm(0.45, 0.6, g));
  a *= 0.94 * u_much.x * (1.0 - 0.7 * river()) * (1.0 - 0.25 * rim);
}`,
  // The mud water leaves: a brown skin over everything, paler where it has dried; as wide as the water was (the sums'
  // second number), greening over by degrees, the thin of it first.
  mud: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  float d = flooded(vec2(0.0, 1.0)); vec2 V = val(ivec2(0));
  if (d <= 0.01 || V.r <= 0.002) return;
  float f = speckle(3.0, vec2(0.49, 0.93)), f2 = speckle(9.0, vec2(0.21, 0.67)), n1 = 0.75 * N1 + 0.25 * f2;
  float lot = 0.5 * n1 + 0.3 * f2 + 0.2 * f;
  float left = min(1.0, 1.4 * V.r / max(V.g, 1e-4)), mid = 4.0 * left * (1.0 - left);
  left = clamp(left + mid * (0.5 * (lot - 0.5) + 0.2 * (sm(0.0, 4.0, d) - 0.5)), 0.0, 1.0);
  a = 0.8 * sm(0.0, 0.6, d) * (0.42 + 0.7 * sm(0.28, 0.7, lot + 0.05 * min(d, 4.0))) * sm(0.0, 0.85, left);
  col = mix(u_tint * 0.80, u_tint * 1.14 + 0.02, sm(0.3, 0.75, 0.65 * n1 + 0.35 * f)) * (0.74 + 0.62 * lum(base));
  col = mix(col, vec3(0.41, 0.41, 0.25) * (0.6 + 0.85 * lum(base)), 0.75 * sm(0.2, 0.9, 1.0 - left));
  a *= u_much.x * (1.0 - 0.8 * river());
}`,
  // Floodwater: brown with mud where it is shallow, its own brown-grey where it is deep, streaked by its flow; the ground
  // stands out of its shallows here and there, and is dark with wet at its edge.
  water: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  float d = flooded(vec2(1.0, 0.0));
  if (d <= 0.004) {
    a = 0.34 * sm(0.0, 0.35, far(3.0).r) * min(1.0, u_much.x) * (1.0 - wet(ivec2(0))); col = base * vec3(0.50, 0.46, 0.42);
    return;
  }
  float n1 = N1, n2 = near(230.0, vec2(0.91, 0.63)), f = speckle(5.0, vec2(0.33, 0.79));
  // (Streaks of silt: a line drawn where a slowly bending unevenness passes its middle.)
  float l = max(0.0, -log2(620.0 * u_unit * PX)), k = floor(l), wide = 8.0 + log2(PX) + k;
  vec2 bend = 0.16 * vec2(n1 - 0.5, n2 - 0.5);
  float s0 = grain(Q * exp2(k) + bend + 0.19, wide + 1.5), s1 = grain(Q * exp2(k + 1.0) + bend + 0.61, wide + 2.5), run = mix(s0, s1, l - k), silty = 1.0 - sm(0.0, 0.10, abs(run - 0.5));
  float deep = sm(0.2, mix(2.8, 1.2, AFAR), d + 0.7 * (n1 - 0.5));
  vec3 silt = vec3(0.50, 0.425, 0.315), body = mix(silt, mix(silt * 0.85, u_tint, 0.8), deep);
  body = mix(body, silt * 1.06, (0.10 + 0.30 * silty) * deep * sm(0.3, 0.7, n2));
  // (D13008: the sky on its still water, pale and grey, in a few broad smooth reaches, more so from far: what tells it at
  // a glance from the land about it and from the lakes' and rivers' blue, which it never takes.)
  float sheen = sm(0.35, 0.75, n1) * sm(0.1, 0.7, deep);
  body = mix(body, vec3(0.64, 0.66, 0.65), (0.16 + 0.08 * AFAR) * sheen);
  body = mix(body, body * 1.14 + 0.03, 0.6 * AFAR);
  body *= 0.97 + 0.07 * (n2 - 0.5) + 0.04 * (f - 0.5);
  float dry_ = sm(0.6, 0.78, 0.55 * f + 0.45 * n2) * (1.0 - sm(0.2, 1.2, d));
  a = 0.94 * sm(0.0, 0.28, d) * (1.0 - 0.7 * dry_);
  col = body;
  a *= u_much.x;
}`,
  // The rock lava cools to: black, rough, its banks lit from the north-west as the hills are. In tens of years lichen and
  // grass take it by degrees, brown, then green (the sums' second number: how much of it there was).
  crust: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  vec2 V = min(val(ivec2(0)), 1.0); float v = V.g;
  if (v <= 0.02 || V.r <= 0.002) return;
  int e = int(1.5 * u_unit + 0.5);
  float n1 = near(300.0, vec2(0.27, 0.61)), f = fine(3.0, vec2(0.67, 0.13)), f2 = fine(7.0, vec2(0.27, 0.93));
  float bank = min(1.0, val(ivec2(e, -e)).g) - min(1.0, val(ivec2(-e, e)).g);
  float left = min(1.0, 1.4 * V.r / v), mid = 4.0 * left * (1.0 - left); left = clamp(left + 0.55 * mid * (0.5 * n1 + 0.5 * f2 - 0.5), 0.0, 1.0);
  a = sm(0.05, 0.5, v) * sm(0.0, 0.8, left);
  col = u_tint * (0.72 + 0.5 * (n1 - 0.5) + 0.55 * f * f2) + 0.10 * base + vec3(0.30, 0.28, 0.26) * clamp(bank, -0.35, 0.8);
  col = mix(col, mix(vec3(0.30, 0.25, 0.17), vec3(0.34, 0.35, 0.21), f2) * (0.55 + 0.9 * lum(base)), 0.85 * sm(0.15, 0.85, 1.0 - left));
  a *= 0.97 * u_much.x;
}`,
  // Running lava: glowing down its middle and at its front, a black skin closing over it; its light on the ground beside it.
  lava: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  vec2 h = val(ivec2(0)); float v = min(1.0, h.r), inside = min(1.0, far(5.0).r), around = 0.6 * inside + 0.4 * min(1.0, far(16.0).r);
  if (v <= 0.01 && around <= 0.004) return;
  float n1 = near(200.0, vec2(0.83, 0.47)), f = fine(3.0, vec2(0.19, 0.31));
  // (Hotter down its middle, where it is newest and at its front; the skin on it in plates.)
  float heat = v * clamp(0.25 + 0.55 * inside + 0.5 * min(1.0, h.g) + 1.1 * (f - 0.5) + 0.9 * (n1 - 0.5), 0.0, 1.4);
  col = heat < 0.5 ? mix(u_tint * vec3(0.42, 0.13, 0.08), u_tint * vec3(1.0, 0.86, 0.8), heat / 0.5) : mix(u_tint * vec3(1.0, 0.86, 0.8), mix(u_tint, vec3(1.0, 0.95, 0.68), 0.75), clamp((heat - 0.5) / 0.7, 0.0, 1.0));
  a = sm(0.1, 0.42, heat) * min(1.0, u_much.x);
  light = u_tint * vec3(1.0, 0.75, 0.6) * 0.42 * around * u_much.x * (1.0 - 0.7 * a);
}`,
  // Where it burns: a thin bright edge, flaring here and dying down there, its glow on the ground about it, and behind it
  // the ground still hot, then scattered embers going out.
  fire: `
void dress(vec3 base, inout vec3 col, inout float a, inout vec3 light) {
  vec2 h = min(val(ivec2(0)) / 0.9, 1.0);
  float line = sm(0.58, 0.80, h.g), glow = (0.42 * far(4.0).g + 0.36 * far(9.0).g + 0.30 * far(20.0).g) / 0.9;
  if (h.r <= 0.004 && glow <= 0.002) return;
  float n1 = near(260.0, vec2(0.61, 0.39)), n2 = near(90.0, vec2(0.29, 0.07)), f2 = fine(6.0, vec2(0.13, 0.89));
  float alive = 0.34 + 0.86 * sm(0.36, 0.62, 0.6 * n1 + 0.4 * n2);
  float e = line * alive * u_much.x;
  vec3 flame = e < 0.45 ? mix(u_tint * vec3(0.85, 0.36, 0.14), u_tint, e / 0.45) : mix(u_tint, mix(u_tint, vec3(1.0, 0.97, 0.80), 0.9), clamp((e - 0.45) / 0.5, 0.0, 1.0));
  // Just behind it, a bed of heat; farther in, embers, fewer and fewer.
  float bed = h.g * (1.0 - line) * alive * (0.25 + 0.85 * f2);
  float spot = points(8.0, (0.03 + 0.55 * h.r * h.r) * sm(0.02, 0.2, h.r) * (0.35 + 1.1 * f2), 7u) * (1.0 - line);
  float coal = min(1.0, (0.95 * bed + 1.1 * spot) * u_much.y);
  vec3 ember = mix(u_tint * vec3(0.78, 0.26, 0.10), mix(u_tint, vec3(1.0, 0.80, 0.45), 0.25), clamp(0.7 * spot + 0.8 * bed, 0.0, 1.0));
  a = max(sm(0.05, 0.4, e), coal); col = mix(ember, flame, e / max(0.001, e + 0.6 * coal));
  light = u_tint * vec3(1.0, 0.72, 0.6) * (min(0.6, glow) * alive * u_much.x + 0.07 * h.r * u_much.y);
}`,
};

/** Dressed conditions of one kind, colour, strength and see-through on a picture: the summed values are `sum` (a texture), and where they lie `tiles` (left, top, width, height each). */
export interface DressPass { dress: FieldDress; tint: string | null; much: readonly number[]; opacity: number; sum: WebGLTexture; full: number; tiles: Float32Array; n: number; box: [number, number, number, number]; /** The sum's own size, how many pixels each of its is, and how far the part drawn lies in it from its left and its lower edge. */ sums: [number, number]; res: number; pad: [number, number] }

/** (D13008) The planet's heights for what reads them (dried land): a grid once round it and from pole to pole, and what names it. */
export interface DressHeights { grid: { width: number; height: number; step: number; data: Int16Array }; key: string }

const rgb = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255];
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
const UNIFORMS = ['u_size', 'u_acc', 'u_far', 'u_under', 'u_noise', 'u_offset', 'u_inv', 'u_S', 'u_origin', 'u_lonRef', 'u_proj', 'u_round', 'u_full', 'u_opacity', 'u_unit', 'u_tint', 'u_usual', 'u_much', 'u_sums', 'u_res', 'u_pad', 'u_hts', 'u_hasHts'];

/** The dresses on a graphics context (the conditions' own, `fields-gl.ts`): each program made when first needed. */
export class Dresser {
  private gl: WebGL2RenderingContext;
  private made = new Map<FieldDress, Prog>();
  private vao: WebGLVertexArrayObject; private quad: WebGLBuffer; private inst: WebGLBuffer;
  private noise: WebGLTexture; private under: WebGLTexture; private underFbo: WebGLFramebuffer; private blur: WebGLSampler;
  private hts: { tex: WebGLTexture; key: string } | null = null;

  /** (D13008) The planet's heights as a picture the dried land reads (metres; at most 4,096 across), made when they change. Whether there are any. */
  private heights(h: DressHeights | null): boolean {
    if (!h) return false;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE5);
    if (this.hts?.key === h.key) { gl.bindTexture(gl.TEXTURE_2D, this.hts.tex); return true; }
    const { width: W, height: H, data, step } = h.grid, k = Math.max(1, Math.ceil(W / 4096)), w = Math.floor(W / k), hh = Math.floor(H / k), out = new Float32Array(w * hh);
    if (k === 1) for (let i = 0; i < out.length; i++) out[i] = data[i] * step;
    else for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { let v = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) v += data[(y * k + j) * W + x * k + i]; out[y * w + x] = (v * step) / (k * k); }
    const tex = this.hts?.tex ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, hh, 0, gl.RED, gl.FLOAT, out);
    for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, n, v);
    this.hts = { tex, key: h.key };
    return true;
  }

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.vao = gl.createVertexArray()!; this.quad = gl.createBuffer()!; this.inst = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    this.noise = gl.createTexture()!; this.under = gl.createTexture()!; this.underFbo = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, NOISE, NOISE, 0, gl.RG, gl.UNSIGNED_BYTE, twoNoises());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.blur = gl.createSampler()!;
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.samplerParameteri(this.blur, k, v);
    gl.bindTexture(gl.TEXTURE_2D, this.under);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }

  private prog(d: FieldDress): Prog {
    let m = this.made.get(d);
    if (m) return m;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, HEAD + BODY[d] + MAIN]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`conditions dressed (${d}): ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a_corner'); gl.bindAttribLocation(p, 1, 'i_rect');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`conditions dressed (${d}): ${gl.getProgramInfoLog(p)}`);
    m = { p, u: Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(p, n)])) };
    this.made.set(d, m);
    return m;
  }

  /**
   * The dresses laid one after another into what the map shows beneath (`under`, a picture `w` × `h`, the part of the
   * frame at `offset`), on the context's own canvas: that part of the map as it then is, whole.
   */
  draw(passes: DressPass[], under: TexImageSource, f: TerrainFrame, offset: [number, number], w: number, h: number, radiusKm: number, unit: number, heights: DressHeights | null = null): void {
    const gl = this.gl, known = passes.some((s) => s.n && s.dress === 'dry') && this.heights(heights);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.under);
    // (As the canvas holds it: its colours already times how opaque it is; its first row at the top.)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, under);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    // The part of the map as it is, onto the canvas.
    // (D13010: cleared first. A browser empties a canvas that has been shown before the first thing drawn on it after,
    // and does not count the copy below as drawing: where the sums were kept from the picture before, the copy came
    // first, was emptied by the first tile drawn, and the map between the tiles was left a hole. Seen on the globe.)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.underFbo);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.under, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    const { a, b, c, d, e, f: ty } = f.m, det = a * d - b * c;
    const inv = [d / det, -b / det, 0, -c / det, a / det, 0, (c * ty - d * e) / det, (b * e - a * ty) / det, 1];
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    passes.forEach((s, i) => {
      if (!s.n) return;
      const m = this.prog(s.dress), u = m.u;
      gl.useProgram(m.p);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, DRESS[s.dress].far ? s.sum : null); gl.bindSampler(4, this.blur);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.sum);
      gl.uniform1i(u.u_acc, 0); gl.uniform1i(u.u_far, 4); gl.uniform1i(u.u_under, 1); gl.uniform1i(u.u_noise, 3);
      if (s.dress === 'dry') { gl.uniform1i(u.u_hts, known ? 5 : 3); gl.uniform1f(u.u_hasHts, known ? 1 : 0); }
      gl.uniform2f(u.u_size, w, h); gl.uniform2f(u.u_offset, offset[0], offset[1]);
      gl.uniform2f(u.u_sums, ...s.sums); gl.uniform1f(u.u_res, s.res); gl.uniform2f(u.u_pad, ...s.pad);
      gl.uniformMatrix3fv(u.u_inv, false, inv);
      gl.uniform1f(u.u_S, f.S); gl.uniform2f(u.u_origin, f.ox, f.oy); gl.uniform1f(u.u_lonRef, (f.lonRef * Math.PI) / 180); gl.uniform1i(u.u_proj, PROJ[f.kind] ?? 0);
      gl.uniform1f(u.u_round, 2 * Math.PI * radiusKm); gl.uniform1f(u.u_full, s.full); gl.uniform1f(u.u_opacity, s.opacity); gl.uniform1f(u.u_unit, unit);
      gl.uniform3f(u.u_tint, ...rgb(s.tint ?? DRESS[s.dress].tint)); gl.uniform1f(u.u_usual, s.tint ? 0 : 1); gl.uniform2f(u.u_much, s.much[0] ?? 1, s.much[1] ?? 1);
      gl.bufferData(gl.ARRAY_BUFFER, s.tiles.subarray(0, 4 * s.n), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, s.n);
      if (i === passes.length - 1) return;
      // The next one is laid on this one: what it reads beneath is the map with this one on it.
      const [x0, y0, x1, y1] = s.box;
      gl.activeTexture(gl.TEXTURE1);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, h - y1, x0, h - y1, x1 - x0, y1 - y0);
    });
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindSampler(4, null);
    if (known) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
  }
}

/** The picture of noise (the first number of each place), and its finest part alone (the second: what is over the mean of the sixteen by sixteen about it, more than twice as strong, a half the middle). */
function twoNoises(): Uint8Array {
  const a = noiseData(), N = NOISE, out = new Uint8Array(2 * N * N), over = new Float32Array(N * N);
  for (let y = 0; y < N; y++) { let v = 0; for (let x = -8; x < 8; x++) v += a[y * N + ((x + N) % N)]; for (let x = 0; x < N; x++) { over[y * N + x] = v / 16; v += a[y * N + ((x + 8) % N)] - a[y * N + ((x - 8 + N) % N)]; } }
  for (let x = 0; x < N; x++) { let v = 0; for (let y = -8; y < 8; y++) v += over[((y + N) % N) * N + x]; for (let y = 0; y < N; y++) { const k = y * N + x; out[2 * k] = a[k]; out[2 * k + 1] = Math.max(0, Math.min(255, Math.round(127.5 + 2.4 * (a[k] - v / 16)))); v += over[((y + 8) % N) * N + x] - over[((y - 8 + N) % N) * N + x]; } }
  return out;
}
