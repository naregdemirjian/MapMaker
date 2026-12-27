// Look 6 of the galaxies (D3021): what stands round one: its star clusters, and little galaxies of their own (their places,
// sizes and kinds are the app's: galaxy-around.ts). A cluster is a small round light with a soft edge, as bright as so many
// Suns are in the photograph's own law for stars. A little galaxy is made of the same: a round one is a body of old stars,
// its light falling off without a rim, with its red giants; a ragged one is an uneven old disc and in it, along torn arcs,
// clouds of young blue stars, single bright ones and a few pink clouds. What stands behind the galaxy shines through its dust.
import { clusterData, HALO_FLAT, type LittleModel } from './galaxy-around.ts';
import type { Card6, MakeJob, Pic, Value } from './galaxy6-card.ts';
import { between } from './galaxy6-live-glsl.ts';
import { gauss, uni } from './galaxy6-lots.ts';
import type { Eye6 } from './galaxy6-photo.ts';
import { RADIUS } from './galaxy6-settings.ts';

/** How many clusters, how far their crowd reaches (in radii), by which lot; the little galaxies as they are drawn (light-years). */
export interface Around6 { clusters: number; reach: number; lot: number; little: readonly LittleModel[] }
/** Numbers for one thing: its middle (units), its size (a point's core, a body's scale; units); its light (a point's in all, in Suns; a body's over its middle, Suns a square parsec) in three colours, its kind (0 a point, 1 a body, 2 a cloud of stars, 3 of torn gas); a body's pole and its height for its width. */
export const AROUND_NUMBERS = 12;
type V3 = readonly [number, number, number];
/** Suns for one of the app's units of a cluster's light; Suns a square parsec for one of its units of a little galaxy's. */
const SUNS = 30, OVER = 190;
const smooth = (x: number): number => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };
const shown = (bv: number, vi: number): V3 => [10 ** (0.4 * (vi - 0.9)), 1, 10 ** (-0.4 * (bv - 0.55))];
const COLOURS = { old: shown(0.9, 1.13), giant: shown(1.35, 1.7), mixed: shown(0.64, 0.92), cloud: shown(-0.02, 0.08), blue: shown(-0.16, -0.12), pink: [1.15, 0.26, 0.32] as V3 };

/** All that stands round a galaxy, AROUND_NUMBERS each. `ly`: light-years a unit; `unit`: thousands of parsecs a unit. */
export function aroundData(a: Around6, ly: number, unit: number): Float32Array {
  const out: number[] = [], put = (x: number, y: number, z: number, size: number, light: number, c: V3, body: [V3, number] | null = null, cloud = 0): void => { out.push(x, y, z, size, light * c[0], light * c[1], light * c[2], cloud || (body ? 1 : 0), ...(body?.[0] ?? [0, 0, 1]), body?.[1] ?? 1); };
  const c = clusterData(a.clusters, (RADIUS * ly) / 1.2, a.reach, a.lot);
  // (half a cluster's light lies within some 3 parsecs, in a few of them up to 10)
  // (their places are the app's, a crowd that ends at its reach: where there are many, the outermost are fainter and fainter, or its end is seen as a line; a dwarf's few stay as they are)
  const end = Math.max(1, a.reach) * (0.5 / 1.2) * RADIUS * ly, crowd = smooth((a.clusters - 40) / 400);
  for (let i = 0; i < c.length / 6; i++) { const far = Math.hypot(c[6 * i], c[6 * i + 1], c[6 * i + 2] / (1.1 * HALO_FLAT)) / end, l = SUNS * c[6 * i + 3] * (1 - crowd * smooth((far - 0.35) / 0.65)); put(c[6 * i] / ly, c[6 * i + 1] / ly, c[6 * i + 2] / ly, (0.0032 * Math.exp(0.45 * gauss(i, 3, 0, a.lot))) / unit, l, [1, c[6 * i + 4] / c[6 * i + 3], (c[6 * i + 5] / c[6 * i + 3])] as V3); }
  for (const g of a.little) little(g, ly, unit, put);
  return new Float32Array(out);
}
/** One little galaxy. */
function little(g: LittleModel, ly: number, unit: number, put: (x: number, y: number, z: number, size: number, light: number, c: V3, body?: [V3, number] | null, cloud?: number) => void): void {
  const at: V3 = [g.x / ly, g.y / ly, g.z / ly], s = (0.5 * g.s) / ly, lot = g.seed % 1_000_003, u = (i: number, k: number): number => uni(i, k, 0, lot), n = (i: number, k: number): number => gauss(i, k, 1, lot), light = OVER * Math.max(...g.col);
  // the way it lies: its pole, and two ways in its plane
  const pz = 2 * u(0, 0) - 1, pa = 2 * Math.PI * u(0, 1), ph = Math.sqrt(1 - pz * pz), pole: V3 = [ph * Math.cos(pa), ph * Math.sin(pa), pz], e1: V3 = [-Math.sin(pa), Math.cos(pa), 0], e2: V3 = [-pz * Math.cos(pa), -pz * Math.sin(pa), ph];
  const place = (x: number, y: number, z: number): V3 => [0, 1, 2].map((k) => at[k] + x * e1[k] + y * e2[k] + z * pole[k]) as unknown as V3, rich = Math.min((s * unit) ** 2, 4);
  if (!g.ragged) {
    const flat = 0.55 + 0.4 * u(0, 2), giants = Math.round(60 + 260 * Math.min(rich, 1.6)); put(...at, 0.9 * s, 3.3 * light, COLOURS.old, [pole, flat]);
    // (its red giants, by the same fall of the light)
    for (let i = 1; i <= giants; i++) { const r = 0.9 * s * -Math.log(u(i, 3) * u(i, 4) * u(i, 5)) * 0.9, z = 2 * u(i, 6) - 1, a = 2 * Math.PI * u(i, 7), h = Math.sqrt(1 - z * z); put(...place(r * h * Math.cos(a), r * h * Math.sin(a), r * z * flat), 0, 700 * u(i, 8) ** -0.55, COLOURS.giant); }
    return;
  }
  // its old disc, uneven: a wide faint one, and a stumpy bar off its middle
  const flat = 0.28, off = 0.3 * s, ba = 2 * Math.PI * u(0, 3), bar = (t: number, w: number): V3 => place(off * Math.cos(ba + 1.9) + t * Math.cos(ba) - w * Math.sin(ba), off * Math.sin(ba + 1.9) + t * Math.sin(ba) + w * Math.cos(ba), 0);
  put(...at, 0.85 * s, 0.5 * light, COLOURS.mixed, [pole, flat]); for (let k = -2; k <= 2; k++) put(...bar(0.3 * k * s, 0.06 * s * n(3 + k, 9)), 0.2 * s, 0.2 * light * (1 - 0.15 * Math.abs(k)), COLOURS.mixed, [pole, 0.6]);
  for (let i = 1, many = Math.round(500 * Math.min(rich, 1.6)); i <= many; i++) { const r = 0.6 * s * -Math.log(u(i, 40) * u(i, 41)), a = 2 * Math.PI * u(i, 42); put(...place(r * Math.cos(a), r * Math.sin(a), 0.12 * s * n(i, 43)), 0, 900 * u(i, 44) ** -0.6, COLOURS.giant); }
  // its young stars: in places along torn arcs, each of clouds within clouds; the largest has the most pink
  const places = 5 + Math.floor(4 * u(0, 4)), sum = 2 * Math.PI * (0.85 * s * unit * 1000) ** 2 * 0.42 * light; let i = 20;
  for (let p = 0; p < places; p++) {
    const share = [0.3, 0.2, 0.15, 0.1, 0.08, 0.07, 0.06, 0.05, 0.05][p], a = 2 * Math.PI * u(p, 10), r = s * (0.25 + 1.25 * u(p, 11)), long = s * (0.45 + 0.8 * u(p, 12)), bow = (u(p, 13) - 0.5) * 2.4, way = a + Math.PI / 2 + 0.8 * n(p, 14), clouds = 12 + Math.floor(14 * u(p, 15));
    const on = (t: number, w: number): [number, number] => { const v = way + bow * t; return [r * Math.cos(a) + long * t * Math.cos(v) - w * Math.sin(v), r * Math.sin(a) + long * t * Math.sin(v) + w * Math.cos(v)]; };
    for (let k = 0; k < clouds; k++, i++) {
      const [x, y] = on(0.65 * n(i, 16), 0.17 * s * n(i, 17)), wide = s * (0.05 + 0.2 * u(i, 18) ** 2), z = 0.04 * s * n(i, 19), few = Math.round((14 + 110 * u(i, 20) ** 2) * Math.min(1, 0.3 * rich + 0.1));
      put(...place(x, y, z), wide, (0.22 * sum * share) / clouds * Math.exp(0.7 * n(i, 21) - 0.25), COLOURS.cloud, null, 2);
      for (let q = 0; q < few; q++) { const j = 1000 + 200 * i + q, b = 500_000 + 200 * i + (q % 7), w = (0.35 + 0.5 * (q % 2)) * wide; put(...place(x + 1.1 * wide * n(b, 22) + w * n(j, 22), y + 1.1 * wide * n(b, 23) + w * n(j, 23), z + 0.6 * w * n(j, 24)), 0, Math.min(1000 * u(j, 25) ** -1, 6e4) * Math.min(1, 0.3 + rich), u(j, 26) < 0.12 ? COLOURS.giant : COLOURS.blue); }
      // (a glowing cloud: a few blots about its stars)
      if (u(i, 27) < (p === 0 ? 0.4 : 0.14)) for (let q = 0; q < 3; q++) { const j = 90000 + 5 * i + q, w = 0.05 * s * (0.5 + 1.2 * u(j, 28)); put(...place(x + 1.2 * w * n(j, 29), y + 1.2 * w * n(j, 30), z), w, 0.006 * sum * share * (p === 0 ? 1.6 : 1), COLOURS.pink, null, 3); }
    }
  }
}

const AROUND_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a_at; layout(location = 1) in vec4 a_light; layout(location = 2) in vec4 a_pole;
uniform vec2 u_middle, u_half; uniform vec3 u_right, u_up, u_forward, u_target; uniform float u_focal, u_distance, u_scale, u_pc, u_points;
flat out vec4 v_light; flat out vec4 v_shape; flat out vec3 v_oval; flat out vec3 v_torn; out vec2 v_p; out vec3 v_in;
void main() {
  vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; vec3 p = a_at.xyz - u_target; float d = u_distance + dot(p, u_forward), s = u_focal / max(d, 1e-3), r;
  vec2 at = u_middle + s * vec2(dot(p, u_right), dot(p, u_up)); vec3 eye = normalize(u_target - u_forward * u_distance - a_at.xyz);
  // does it stand behind the galaxy's sheet? (on its way to the eye it crosses that)
  bool behind = abs(eye.z) < 0.02 ? dot(a_at.xy, eye.xy) < 0.0 : a_at.z * eye.z < 0.0; float size = a_at.w * s, most = max(a_light.x, max(a_light.y, a_light.z));
  v_torn = vec3(0.0); if (a_light.w != 1.0) {          // a point: as wide as the lens makes it, or as it is
    float w = size * size + 0.62; v_shape = vec4(w, 0.0, 0.0, behind ? 1.0 : 0.0); s *= u_pc; v_light = a_light * vec4(vec3((a_light.w < 0.5 ? u_points : 1.0) * s * s / (3.14159265 * w)), 1.0); v_oval = vec3(0.0); r = sqrt(w * max(sqrt(most * s * s * u_scale / (3.14159265 * w * 5e-4)) - 1.0, 0.0));
  } else {                        // a body: an oval of light, by the way it lies
    float q = a_pole.w, n = dot(a_pole.xyz, eye), low = sqrt(q * q * (1.0 - n * n) + n * n); vec2 way = vec2(dot(a_pole.xyz, u_right), dot(a_pole.xyz, u_up)); way = length(way) > 1e-4 ? normalize(way) : vec2(1.0, 0.0);
    v_oval = vec3(way, low); v_shape = vec4(size, 0.62, 1.0, behind ? 1.0 : 0.0); v_light = a_light * vec4(vec3(min(1.0 / low, 2.5)), 1.0); r = min(9.0, pow(log(max(most * u_scale * 2.5 / 5e-4, 1.01)) / 1.4, 1.25)) * size + 2.0;
  }
  if (a_light.w > 1.5) v_torn = vec3(a_light.w - 1.0, 1.0 / max(size, 1.0), size); v_p = c * r; v_in = a_at.xyz * 7.0 + (v_p.x * u_right + v_p.y * u_up) / max(size, 1e-3); gl_Position = d > 1.0 && most > 0.0 && r > 0.4 ? vec4((at + v_p) / u_half - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const AROUND_FS = `#version 300 es
precision highp float;
flat in vec4 v_light; flat in vec4 v_shape; flat in vec3 v_oval; flat in vec3 v_torn; in vec2 v_p; in vec3 v_in; uniform sampler2D u_through; uniform float u_scale; out vec4 o;
float lot(vec3 c) { uvec3 k = uvec3(ivec3(c)); uint h = k.x * 374761393u + k.y * 668265263u + k.z * 83492791u; h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 16)) * 1103515245u; return float((h ^ (h >> 15)) & 0xffffu) / 65535.0; }
float wave(vec3 p) { vec3 a = floor(p), f = p - a; f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0); return mix(mix(mix(lot(a), lot(a + e.yxx), f.x), mix(lot(a + e.xyx), lot(a + e.yyx), f.x), f.y), mix(mix(lot(a + e.xxy), lot(a + e.yxy), f.x), mix(lot(a + e.xyy), lot(a + e.yyy), f.x), f.y), f.z) - 0.5; }
// gas torn into threads and hollows (v_torn.x 2), a crowd of stars uneven (1), as finely as their pixels show
float torn(vec3 p) {
  vec3 q = p + 0.9 * vec3(wave(1.3 * p + 5.0), wave(1.3 * p + 17.0), wave(1.3 * p + 29.0)); float s = 0.0, a = 1.0, f = 1.6;
  bool gas = v_torn.x > 1.5; if (!gas) a = 0.8;
  for (int i = 0; i < 6; i++) { float w = wave(f * q + float(7 * i)); s += a * smoothstep(1.0, 0.3, f * v_torn.y) * (gas ? 0.45 - 2.0 * abs(w) : 1.6 * w); a *= gas ? 0.6 : 0.9; f *= 2.1; } return exp((gas ? 1.8 : 1.2) * s - (gas ? 0.3 : 0.45));
}
void main() {
  float l; if (v_shape.z < 0.5) { l = 1.0 + dot(v_p, v_p) / v_shape.x; l = 1.0 / (l * l); if (v_torn.x > 0.0 && v_torn.z > 1.5) l = l * l * 1.5 * mix(1.0, torn(v_in), smoothstep(1.5, 5.0, v_torn.z)); }
  else { vec2 q = vec2(dot(v_p, vec2(-v_oval.y, v_oval.x)), dot(v_p, v_oval.xy) / v_oval.z); l = exp(-1.4 * pow((dot(q, q) + v_shape.y) / (v_shape.x * v_shape.x), 0.4)); }
  vec3 c = v_light.rgb * l * u_scale; if (v_shape.w > 0.5) c *= texelFetch(u_through, ivec2(gl_FragCoord.xy), 0).rgb; o = vec4(c, 0.0);
}`;
export const AROUND_PROGRAM = [AROUND_VS, AROUND_FS] as const;
/** (D3031) The same before a moving view's few rays. */
export const AROUND_FEW_FS = between(AROUND_FS);

/** The last galaxy's things, kept on a card. */
const sets = new WeakMap<Card6, { key: string; box: WebGLBuffer; hand: WebGLVertexArrayObject; many: number }>();
function setOf(card: Card6, a: Around6, ly: number, unit: number): { hand: WebGLVertexArrayObject; many: number } {
  const gl = card.gl, key = `${a.clusters}|${a.reach}|${a.lot}|${ly}|${unit}|${JSON.stringify(a.little)}`; let s = sets.get(card);
  if (!s) {
    s = { key: '', box: gl.createBuffer()!, hand: gl.createVertexArray()!, many: 0 }; sets.set(card, s); gl.bindVertexArray(s.hand); gl.bindBuffer(gl.ARRAY_BUFFER, s.box);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 4 * AROUND_NUMBERS, 16 * k); gl.vertexAttribDivisor(k, 1); }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  if (s.key !== key) { const d = aroundData(a, ly, unit); gl.bindBuffer(gl.ARRAY_BUFFER, s.box); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, null); s.key = key; s.many = d.length / AROUND_NUMBERS; }
  return s;
}
/** Draws them into a picture, added to what is there. `points`: its stars and clusters so many times as bright (a picture drawn small and shown large spreads each over more of it, and they would look dimmer). `through`: what the galaxy's dust leaves of what lies behind it; `full`: Suns a square parsec for a light of one; `few`: `through` is that of rays so far apart (Sky6.draw). */
export function aroundJob(card: Card6, a: Around6, ly: number, unit: number, e: Eye6, eye: Record<string, Value>, through: Pic, into: Pic, full: number, points = 1, few: readonly [number, number, number, number] | null = null): MakeJob<'sky'> {
  const gl = card.gl, fs = few ? AROUND_FEW_FS : AROUND_FS;
  return {
    kind: 'sky', units: 1, step: 1, weight: 1, ready: () => card.ahead(AROUND_VS, fs),
    draw: () => {
      const s = setOf(card, a, ly, unit); if (!s.many || e.chart) return; const p = card.program(AROUND_VS, fs);
      card.into(into); card.use(p, { ...eye, u_through: through, u_scale: 1 / full, u_pc: 1 / (1000 * unit), u_points: points, ...(few ? { u_few: few } : {}) }); gl.bindVertexArray(s.hand);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.many); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
  };
}
