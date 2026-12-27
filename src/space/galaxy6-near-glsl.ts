// Look 6 of the galaxies, close in (D3014): the graphics card's programs that lay the pieces of finer gas (galaxy6-near.ts).
// The parcels' own are the whole galaxy's (galaxy6-glsl.ts, PIECE_VS and PROBE_FS). Lengths are in units of the plan.
import { HEAD, LAID, NOISE, TOLD } from './galaxy6-glsl.ts';

/** The cold gas blurred by up to four widths, each twice the one before (u_first: the first), and what follows from it: how deep a cloud is, by how much gas lies about it. */
const CLOUD = `
uniform sampler2D u_blurs; uniform ivec2 u_in; uniform vec2 u_corner; uniform float u_d, u_first, u_many, u_low, u_most, u_deepBy, u_about, u_tall;
float blurred(vec4 b, float wide) { float i = clamp(log2(wide / u_first), 0.0, u_many - 1.0); int n = min(int(i), int(u_many) - 2); return mix(b[n], b[n + 1], i - float(n)); }
float deepOf(vec4 b) { return clamp(u_deepBy * blurred(b, u_about), u_low, max(u_most, u_low)); }
`;

/**
 * A piece's gas (the study's `dust9`, `rounded` and `pink7`): the cold sheet's column of dust, cleared where gas glows, and
 * the glow's column. A cloud is as soft at its edge as it is deep, with thin wide wings; the gas's contrast is evened out
 * against the whole galaxy's smooth pictures, its broad amount kept. The diffuse gas (u_wide, the whole galaxy's own sheet
 * of it) counts where the gas is measured: for the holes, and for the light, that shines through what is not too dense.
 * Written is only what differs from the broad part of it all (u_deep, D3016), which the photograph has beside it.
 * u_tighter, u_denser: how much finer cells sharpen the gas, so that no nearness is darker or brighter than another.
 *
 * The glow (D3017): the clusters' light is used up on its way by the gas it makes glow (u_lit.x, looked for as far as
 * u_lit.y), so what stands behind a dense cloud lies in its shadow, and a cloud shines on the side that is lit; its light
 * sinks where it is dense (u_lit.z); gas swept out of a hole stands about it, a brighter rim (u_lit.w). A part of the gas
 * glows as a soft even veil (u_veil: what part, how deep), the rest as fine as its threads; u_veil.z: how much of all this
 * is shown, so that a piece glows as the whole galaxy's own cells do. In one of the smallest galaxies (u_calm, D3022) only the
 * broad part of it is shown: its thin gas is filled evenly, and lit edges as fine as a pixel are a crust on it.
 */
export const NEAR_FS = `${HEAD}${NOISE}${LAID}${TOLD}${CLOUD}
uniform sampler2D u_wings, u_mean, u_pmean, u_wide, u_deep, u_broad, u_spots, u_aims, u_lights; uniform vec3 u_spotsAt, u_lightsAt, u_veil; uniform vec4 u_lit; uniform float u_calm, u_wing, u_softly, u_meanBy, u_pow, u_tighter, u_denser; out vec4 o;
float swept(float hole) { return hole * (1.0 - u_lit.w * log(max(hole, 1e-6))); }
void main() {
  vec2 x = u_corner + gl_FragCoord.xy * u_d, k = x / 40.0 + 0.5, km = k * u_meanBy; float R = length(x);
  vec4 b = texelFetch(u_blurs, ivec2(gl_FragCoord.xy) + u_in, 0), mo = textureLod(u_more, k, 0.0), w = textureLod(u_wide, k, 0.0);
  float t = deepOf(b), wings = textureLod(u_wings, k, 0.0).x, m = textureLod(u_mean, km, 0.0).x, about = textureLod(u_broad, k, 0.0).x + 0.5;
  // (a column whose contrast is evened out: this much times its power)
  float even = m * pow(max(m, 1e-4), -u_pow) / max(textureLod(u_pmean, km, 0.0).x * u_tighter, 1e-4) * (1.0 - diffuse(x, mo.y));
#define EVENED(blurs, wide) (even * pow(max(mix(blurred(blurs, wide), wings, u_wing), 0.0), u_pow))
  float c = EVENED(b, u_softly * t); c *= step(1e-3, c); t *= u_tall;
  vec2 y = x + leaks(x); float hole = hollowed(textureLod(u_spots, (x - u_spotsAt.xy) * u_spotsAt.z, 0.0).x, (c + w.w) / about, R), rich = richness(R, mo.x), G = 0.0;
  vec3 aim = textureLod(u_aims, (y - u_spotsAt.xy) * u_spotsAt.z, 0.0).xyz + textureLod(u_lights, (y - u_lightsAt.xy) * u_lightsAt.z, 0.0).xyz; float light = lit(aim.x, x);
  if (light > 1e-5) {
    float dense = 0.3989423 * rich / (max(rich, 0.05) * u_ref * u_denser), used = 0.0;
    if (light > 1e-3) {
      // the way to the clusters that shine here (to the middle of their light), in steps the longer the farther off
      vec2 way = aim.yz / max(aim.x, 1e-9); float off = length(way), far = min(off, u_lit.y), s0 = 0.0; way *= far / max(off, 1e-9);
      for (int n = 1; n <= 12; n++) {
        float s1 = float(n * n) / 144.0; vec2 p = 0.5 * (s0 + s1) * way; vec4 q = textureLod(u_blurs, (gl_FragCoord.xy + vec2(u_in) + p / u_d) / vec2(textureSize(u_blurs, 0)), 0.0);
        float tq = deepOf(q), cq = EVENED(q, u_softly * tq), r = dense * swept(hollowed(textureLod(u_spots, (x + p - u_spotsAt.xy) * u_spotsAt.z, 0.0).x, (cq + w.w) / about, R)) * cq / (tq * u_tall);
        used += min(r * r, 9.0) * (s1 - s0) * far; s0 = s1;
      }
    }
    // the glow, added up over heights that lie the closer the thinner the sheet is
    float r1 = dense * swept(hole), cv = EVENED(b, u_veil.y), tv = max(t, u_veil.y * u_tall), z2 = w.y / u_ly - middle(x, textureLod(u_sheet, k, 0.0)) - warped(x, R), s2 = max(w.z / u_ly, 1e-3), A = 1.2 * t, q = asinh(0.4 / A) / 12.0;
    for (int l = 0; l < 24; l++) {
      float h = (float(l) - 11.5) * q, z = A * sinh(h), e = z / t, v = z / tv, f = (z - z2) / s2, r = r1 * (mix(c / t * exp(-0.5 * e * e), cv / tv * exp(-0.5 * v * v), u_veil.x) + w.w / s2 * exp(-0.5 * f * f));
      G += A * cosh(h) * q * r * r * exp(-u_lit.z * r);
    }
    G = u_veil.z * exp(-u_lit.x * used) * light * u_gain * (u_denser * G + 2.5066283 * u_ball * u_ballH);
  }
  // (what is broader than a thread lies in a sheet of its own, the whole galaxy's: here is what there is more or less than that)
  vec4 deep = textureLod(u_deep, k, 0.0); o = vec4(c * hole * rich * u_kappa * left(G, t) + w.x - deep.x, (G - deep.w) * (1.0 - u_calm), 0.0, 1.0);
}`;
/**
 * How high a piece's threads stand and how deep they are (both times u_ly), in cells four times as wide: a thread is as
 * deep as it is wide. What is broader than a thread lies deeper, in the whole galaxy's own sheet (BROAD_FS, D3016).
 */
export const STANDS_FS = `${HEAD}${NOISE}${LAID}${TOLD}${CLOUD}
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy * 4.0, x = u_corner + p * u_d; vec4 b = textureLod(u_blurs, (p + vec2(u_in)) / vec2(textureSize(u_blurs, 0)), 0.0);
  o = vec4((middle(x, textureLod(u_sheet, x / 40.0 + 0.5, 0.0)) + warped(x, length(x))) * u_ly, deepOf(b) * u_ly, 0.0, 1.0);
}`;
/** A piece in cells twice as wide, for rays that stand further apart. */
/** (D3030) A piece's gas cut out of that of all the whole view's pieces. */
export const CUT_FS = `${HEAD}uniform sampler2D u_from; uniform ivec2 u_at; out vec4 o; void main() { o = vec4(texelFetch(u_from, ivec2(gl_FragCoord.xy) + u_at, 0).x, 0.0, 0.0, 0.0); }`;
export const HALF_FS = `${HEAD}
precision highp sampler2DArray; uniform sampler2DArray u_from; uniform int u_layer; out vec4 o;
void main() { ivec2 p = 2 * ivec2(gl_FragCoord.xy); o = 0.25 * (texelFetch(u_from, ivec3(p, u_layer), 0) + texelFetch(u_from, ivec3(p + ivec2(1, 0), u_layer), 0) + texelFetch(u_from, ivec3(p + ivec2(0, 1), u_layer), 0) + texelFetch(u_from, ivec3(p + 1, u_layer), 0)); }`;
