// The layers of a galaxy's 2D map (galaxy-map-layers.ts) taken from the made galaxy on the graphics card (D3041): packed there
// into four bytes a cell, and brought back some rows at a time, in the engine's short slices.
import type { Card6, MakeJob } from './galaxy6-card.ts';
import type { Made6 } from './galaxy6-making.ts';
import { done6, mark6 } from './galaxy6-marks.ts';
import { WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { LAYER_NAMES, LAYERS } from './galaxy-map-layers.ts';

const each = (f: (l: (typeof LAYERS)[keyof typeof LAYERS]) => number): string => LAYER_NAMES.map((n) => f(LAYERS[n]).toFixed(6)).join(', ');
/** The old light: the disc's, the bar's and the bulge's, and that of the stars of middle age; the young light; the dust's column; the glow's. */
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D u_gas, u_light, u_haze; uniform float u_n; out vec4 o;
void main() {
  vec2 at = vec2(gl_FragCoord.x, u_n - gl_FragCoord.y) / u_n; vec4 l = texture(u_light, at), g = texture(u_gas, at);
  o = log(1.0 + max(vec4(l.r + l.g + l.a, texture(u_haze, at).r, g.r, g.a), 0.0) * vec4(${each((l) => l.k)})) / vec4(${each((l) => Math.log1p(l.k * l.most))});
}`;
/** Rows brought back at a time. */
const ROWS = 256;

/** Packs a made galaxy's layers, the upper row first, as many cells a side as its gas has: the jobs, what they fill, and what lets go of what they need on the card. */
export function packing(card: Card6, m: Made6): { list: MakeJob[]; n: number; cells: Uint8Array; free(): void } {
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
  return { list: [card.pass<'cells'>('cells', into, WHOLE_VS, FS, () => ({ u_gas: m.gas, u_light: m.light, u_haze: m.haze, u_n: n })), ...rows.flat()], n, cells, free: () => card.free(into) };
}
