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
 * u_tighter, u_denser: how much finer cells sharpen the gas, so that no nearness is darker or brighter than another.
 */
export const NEAR_FS = `${HEAD}${NOISE}${LAID}${TOLD}${CLOUD}
uniform sampler2D u_wings, u_mean, u_pmean, u_wide, u_broad, u_spots, u_lights; uniform vec3 u_spotsAt, u_lightsAt; uniform float u_wing, u_softly, u_meanBy, u_pow, u_tighter, u_denser; out vec4 o;
void main() {
  vec2 x = u_corner + gl_FragCoord.xy * u_d, k = x / 40.0 + 0.5, km = k * u_meanBy; float R = length(x);
  vec4 b = texelFetch(u_blurs, ivec2(gl_FragCoord.xy) + u_in, 0), mo = textureLod(u_more, k, 0.0), w = textureLod(u_wide, k, 0.0);
  float t = deepOf(b), a = mix(blurred(b, u_softly * t), textureLod(u_wings, k, 0.0).x, u_wing), m = textureLod(u_mean, km, 0.0).x;
  float c = m * pow(max(a, 0.0) / max(m, 1e-4), u_pow) / max(textureLod(u_pmean, km, 0.0).x * u_tighter, 1e-4) * (1.0 - diffuse(x, mo.y)); c *= step(1e-3, c); t *= u_tall;
  vec2 y = x + leaks(x), spots = textureLod(u_spots, (x - u_spotsAt.xy) * u_spotsAt.z, 0.0).xy;
  float hole = hollowed(spots.x, (c + w.w) / (textureLod(u_broad, k, 0.0).x + 0.5), R), rich = richness(R, mo.x), G = 0.0;
  float light = lit(textureLod(u_spots, (y - u_spotsAt.xy) * u_spotsAt.z, 0.0).y + textureLod(u_lights, (y - u_lightsAt.xy) * u_lightsAt.z, 0.0).x, x);
  if (light > 1e-5) {
    // the glow, added up over heights that lie the closer the thinner the sheet is
    float r1 = 0.3989423 * hole * rich / (max(rich, 0.05) * u_ref * u_denser), z2 = w.y / u_ly - middle(x, textureLod(u_sheet, k, 0.0)) - warped(x, R), s2 = max(w.z / u_ly, 1e-3), A = 1.2 * t, q = asinh(0.4 / A) / 12.0;
    for (int l = 0; l < 24; l++) { float h = (float(l) - 11.5) * q, z = A * sinh(h), e = z / t, f = (z - z2) / s2, r = r1 * (c / t * exp(-0.5 * e * e) + w.w / s2 * exp(-0.5 * f * f)); G += A * cosh(h) * q * r * r * exp(-r); }
    G = light * u_gain * (u_denser * G + 2.5066283 * u_ball * u_ballH);
  }
  o = vec4(c * hole * rich * u_kappa * left(G, t), G, 0.0, 1.0);
}`;
/** How uneven the whole galaxy's cold sheet is about the calm one (u_calm): the square of what lies between them. */
export const UNEVEN_FS = `${HEAD}${NOISE}${LAID}
uniform sampler2D u_calm; out vec4 o;
void main() { vec2 k = gl_FragCoord.xy / vec2(textureSize(u_sheet, 0)); float h = middle(k * 40.0 - 20.0, textureLod(u_sheet, k, 0.0)) - textureLod(u_calm, k, 0.0).x; o = vec4(h * h, 0.0, 0.0, 1.0); }`;
/**
 * How high a piece's cold sheet stands and how deep it is (both times u_ly), in cells four times as wide. u_spread: whether
 * what the calming took from the sheet's unevenness (u_uneven) is in its depth (whole views): so its dust lies as wide about
 * the plane as before, and hides as much of the stars' light.
 */
export const STANDS_FS = `${HEAD}${NOISE}${LAID}${TOLD}${CLOUD}
uniform sampler2D u_uneven; uniform float u_spread; out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy * 4.0, x = u_corner + p * u_d; vec4 b = textureLod(u_blurs, (p + vec2(u_in)) / vec2(textureSize(u_blurs, 0)), 0.0); float t = deepOf(b) * u_tall;
  o = vec4((middle(x, textureLod(u_sheet, x / 40.0 + 0.5, 0.0)) + warped(x, length(x))) * u_ly, sqrt(t * t + u_spread * textureLod(u_uneven, x / 40.0 + 0.5, 0.0).x) * u_ly, 0.0, 1.0);
}`;
/** A piece in cells twice as wide, for rays that stand further apart. */
export const HALF_FS = `${HEAD}
precision highp sampler2DArray; uniform sampler2DArray u_from; uniform int u_layer; out vec4 o;
void main() { ivec2 p = 2 * ivec2(gl_FragCoord.xy); o = 0.25 * (texelFetch(u_from, ivec3(p, u_layer), 0) + texelFetch(u_from, ivec3(p + ivec2(1, 0), u_layer), 0) + texelFetch(u_from, ivec3(p + ivec2(0, 1), u_layer), 0) + texelFetch(u_from, ivec3(p + 1, u_layer), 0)); }`;
