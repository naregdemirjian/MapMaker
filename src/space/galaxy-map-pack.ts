// The layers of a galaxy's 2D map (galaxy-map-layers.ts) taken from the made galaxy on the graphics card (D3041): packed there
// into four bytes a cell, and brought back some rows at a time, in the engine's short slices.
import { BODIES, bodyValues } from './galaxy6-body.ts';
import type { Card6, MakeJob } from './galaxy6-card.ts';
import type { Made6 } from './galaxy6-making.ts';
import { done6, mark6 } from './galaxy6-marks.ts';
import type { Own6 } from './galaxy6-own.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { EXT } from './galaxy6-settings.ts';
import { LAYER_NAMES, LAYERS } from './galaxy-map-layers.ts';

const each = (f: (l: (typeof LAYERS)[keyof typeof LAYERS]) => number): string => LAYER_NAMES.map((n) => f(LAYERS[n]).toFixed(6)).join(', ');
/**
 * The old light: the disc's, the bar's and the bulge's, and that of the stars of middle age; the young light; the dust's column; the glow's.
 * OWN: a studio galaxy's body of old stars (all a round one has) and the wide glow round it, which lie in none of the made galaxy's maps but are laid
 * when it is photographed, here straight from above and thinning out before the maps end; and how faint it all is (galaxy6-own.ts).
 */
const packedBy = (own: boolean): string => `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D u_gas, u_light, u_haze; uniform float u_n; out vec4 o;
${own ? `${BODIES}uniform sampler2D u_ball, u_halo; uniform vec4 u_ballAxes, u_haloAxes; uniform vec2 u_ballWay, u_haloWay, u_dim; uniform float u_ballLight, u_haloLight;
float over(vec2 p, vec4 axes, vec2 way, sampler2D laws, float light) { return light > 0.0 ? ovalOf(bodyOf(axes, way, axes.w), laws, light, vec3(p, 0.0), vec3(0.0, 0.0, 1.0), ${(2 * EXT).toFixed(1)} / u_n).all : 0.0; }
` : ''}void main() {
  vec2 at = vec2(gl_FragCoord.x, u_n - gl_FragCoord.y) / u_n; vec4 l = texture(u_light, at), g = texture(u_gas, at); float young = texture(u_haze, at).r;
${own ? `  vec2 p = (2.0 * at - 1.0) * ${EXT.toFixed(1)}; float ends = 1.0 - smoothstep(${(0.8 * EXT).toFixed(1)}, ${(0.97 * EXT).toFixed(1)}, length(p));
  l.g += ends * (over(p, u_ballAxes, u_ballWay, u_ball, u_ballLight) + over(p, u_haloAxes, u_haloWay, u_halo, u_haloLight)); l *= u_dim.xyxx; young *= u_dim.x; g *= vec4(min(sqrt(u_dim.x), 1.0), 1.0, 1.0, u_dim.x);
` : ''}  o = log(1.0 + max(vec4(l.r + l.g + l.a, young, g.r, g.a), 0.0) * vec4(${each((l) => l.k)})) / vec4(${each((l) => Math.log1p(l.k * l.most))});
}`;
/** Rows brought back at a time. */
const ROWS = 256;

/** Packs a made galaxy's layers (`own`: what it has beside its maps), the upper row first, as many cells a side as its gas has: the jobs, what they fill, and what lets go of what they need on the card. */
export function packing(card: Card6, m: Made6, own: Own6 | null): { list: MakeJob[]; n: number; cells: Uint8Array; free(): void } {
  const gl = card.gl, n = m.gas.w, cells = new Uint8Array(n * n * 4), into = card.pic(n, n, gl.RGBA8, false);
  const rows = Array.from({ length: Math.ceil(n / ROWS) }, (_, i): MakeJob[] => {
    const from = i * ROWS, many = Math.min(ROWS, n - from); let buf: WebGLBuffer | null = null, mark: WebGLSync | null = null;
    return [
      card.once(() => {
        card.into(into); buf = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, n * many * 4, gl.STREAM_READ);
        gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.readPixels(0, from, n, many, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); mark = mark6(gl); gl.flush();
      }),
      {
        ...card.once(() => { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, cells, from * n * 4, many * n * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(buf); gl.deleteSync(mark); }),
        ready: () => done6(gl, mark),
      },
    ];
  });
  return { list: [card.pass<'cells'>('cells', into, WHOLE_VS, packedBy(!!own), () => ({ u_gas: m.gas, u_light: m.light, u_haze: m.haze, u_n: n, ...(own ? { ...bodyValues('ball', own.body, card), ...bodyValues('halo', own.glow, card), u_dim: [...own.dim] } : {}) })), ...rows.flat()], n, cells, free: () => card.free(into) };
}
