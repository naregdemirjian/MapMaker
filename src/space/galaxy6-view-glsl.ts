// Look 6 in the app's maps (D3011): the small programs of its working view (galaxy6-view.ts).
const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';

/** The gas in coarser cells, for the fewer rays of a moving picture: so much dust and glow, at the height and as deep as most of it lies. */
export const COARSER_FS = `${HEAD}uniform sampler2D u_from; out vec4 o;
void main() {
  ivec2 c = 2 * ivec2(gl_FragCoord.xy); vec4 s = vec4(0.0); float n = 0.0;
  for (int k = 0; k < 4; k++) { vec4 v = texelFetch(u_from, c + ivec2(k & 1, k >> 1), 0); float w = v.x + 0.02 * v.w + 1e-6; s += vec4(v.x, w * v.y, w * v.z, v.w); n += w; }
  o = vec4(0.25 * s.x, s.yz / n, 0.25 * s.w);
}`;
/** A smaller picture of the same view brought up to the size of this one. u_by: pixels of this one to one of it. */
export const GROWN_FS = `${HEAD}uniform sampler2D u_from; uniform vec2 u_size; uniform float u_by; out vec4 o;
void main() { o = textureLod(u_from, 0.5 + (gl_FragCoord.xy - 0.5 * u_size) / (u_by * vec2(textureSize(u_from, 0))), 0.0); }`;
/**
 * What the map shows: the last picture, or two of them passing into each other, each laid where the view of now has it
 * (galaxy6-view-eye.ts, \`follows\`). The developing's own dark sky is taken off again: the map lays this light over its own.
 * u_clear 1: the light as its own opacity (over a light sky, or on a transparent frame), and none where there is only the camera's noise: an empty sky is empty.
 */
export const SHOW_FS = `${HEAD}uniform sampler2D u_was, u_is; uniform mat3 u_wasAt, u_isAt; uniform float u_mix, u_clear; uniform vec3 u_dark; uniform vec2 u_at; out vec4 o;
vec3 of(sampler2D s, mat3 m) { vec3 q = m * vec3(gl_FragCoord.xy + u_at, 1.0); vec2 p = q.xy / q.z; return q.z > 0.0 && p.x >= 0.0 && p.y >= 0.0 && p.x <= 1.0 && p.y <= 1.0 ? textureLod(s, p, 0.0).rgb : u_dark; }
void main() {
  vec3 y = u_mix >= 1.0 ? of(u_is, u_isAt) : mix(of(u_was, u_wasAt), of(u_is, u_isAt), u_mix), c = clamp((y - u_dark) / (1.0 - u_dark), 0.0, 1.0);
  float a = max(c.r, max(c.g, c.b)), t = smoothstep(1.5, 6.0, 255.0 * a); o = u_clear > 0.5 ? t * vec4(c, a) : vec4(c, 1.0);
}`;
/** A finished picture's light without the developing's own dark sky, to be laid over another (as SHOW_FS does for the map). u_clear 1: with the light as its own opacity (the colour beside it, not multiplied by it: as pictures are kept), and nothing where there is only the camera's noise. */
export const TAKEN_FS = `${HEAD}uniform sampler2D u_from; uniform vec3 u_dark; uniform float u_clear; out vec4 o;
void main() { vec3 c = clamp((texelFetch(u_from, ivec2(gl_FragCoord.xy), 0).rgb - u_dark) / (1.0 - u_dark), 0.0, 1.0); float a = max(c.r, max(c.g, c.b)), t = smoothstep(1.5, 6.0, 255.0 * a); o = u_clear > 0.5 ? vec4(t > 0.0 ? c / a : vec3(0.0), t * a) : vec4(c, 1.0); }`;
