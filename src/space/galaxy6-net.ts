// Look 6 where a moving view cannot be a picture of its own in every frame (D3031): without a graphics card, while another
// picture has it, before the programs for it are there. The last picture follows the camera then as what it shows lies in
// space: laid over a net whose knots lie as deep as what one sees there, so that the bulge, the dust before it and the disc
// move against each other. What lies beyond its edges is told by a small picture of all the galaxy (galaxy6-view.ts, `wide`).
import type { Card6, Pic } from './galaxy6-card.ts';
import { type Eye6, type Held6, intoBoth, emptyOf, leftOf, type Look6, middleOf, perPixel, type PhotoJob, raysParts, rayValues, showsLifted, threaded, type V3, withParts } from './galaxy6-photo.ts';
import { RAYS_FS, WHOLE_VS } from './galaxy6-photo-glsl.ts';
import { threadValues } from './galaxy6-lifted.ts';
import { fewOf } from './galaxy6-live.ts';
import { changed } from './galaxy6-live-glsl.ts';
import { LONGER, THREADED, THREADILY } from './galaxy6-live-light.ts';
import { NONE } from './galaxy6-live-stars.ts';
import { RADIUS } from './galaxy6-settings.ts';
import { follows, placeIn } from './galaxy6-view-eye.ts';

const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';
/** The rays, which tell besides how deep it lies what the eye follows (the dust that dims, the clouds and young stars that shine): how much of it is on a ray's way, that by its depth, and by the square of its depth (from what the camera looks at on, the way it looks). */
const RAYS_DEEP_FS = changed(RAYS_FS, ['layout(location = 1) out vec4 o_through;', 'layout(location = 1) out vec4 o_through; layout(location = 2) out vec4 o_deep; uniform float u_long;'], ['o_light = vec4(0.0); o_through = vec4(1.0);', 'o_light = vec4(0.0); o_through = vec4(1.0); o_deep = vec4(0.0); vec3 deep = vec3(0.0);'],
  ['    T = k0; t += ds; p = q;', '    float seen = 0.5 * (T.g - k0.g) * (l.x + l.y) * u_in.g + dot(W * (pink * u_rose + hz.x * u.z * u_young + hz.y * u.w * u_thin + 0.02 * j), vec3(1.0 / 3.0)), lies = (t + 0.5 * ds) * u_focal / far; deep += max(seen, 0.0) * vec3(1.0, lies, lies * lies); T = k0; t += ds; p = q;'],
  ['o_through = vec4(T, 1.0);', 'o_through = vec4(T, 1.0); o_deep = vec4(deep, tau);'], THREADED, LONGER, THREADILY);
/**
 * How deep what the eye follows lies, for each ray (of the cell `c`, through the place `x`, the middle of its pixels): the mean
 * over those about it, by how much of it each has met, so that all that lies together moves together; where there is nothing of it,
 * the galaxy's plane. And how far from that it is spread; and how much there is of it.
 */
const DEEPLY = `uniform vec3 u_right, u_up, u_forward, u_target;
vec3 deeply(ivec2 c, vec2 x) {
  ivec2 n = textureSize(u_deep, 0) - 1; vec3 a = vec3(0.0); for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) a += exp(-0.4 * float(i * i + j * j)) * texelFetch(u_deep, clamp(c + ivec2(i, j), ivec2(0), n), 0).xyz;
  vec2 p = (x - u_middle) / u_focal; vec3 d = p.x * u_right + p.y * u_up; float z = d.z + u_forward.z, q = clamp(abs(z) > 1e-6 ? -(u_target.z + u_distance * d.z) / z : 0.0, -22.0, 22.0);
  a += 1e-4 * vec3(1.0, q, q * q); a.yz /= a.x; return vec3(a.y, sqrt(max(a.z - a.y * a.y, 0.0)), a.x);
}
`;
/**
 * How deep what one sees at each knot lies, those about it asked too. A ray meets the near face of the disc's dust, but the arms, clouds and stars one follows lie in its plane: so near it (u_plane.x: units), they are taken to lie in
 * it; but for a view along the plane, which tells no place in it (between u_plane.y and u_plane.z: how much a step along the view goes up or down). And how much there is of it: 0, the empty sky.
 */
export const KNOT_FS = `${HEAD}uniform sampler2D u_deep; uniform vec2 u_middle; uniform vec3 u_plane; uniform float u_focal, u_distance, u_by; out vec4 o;
${DEEPLY}void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 x = u_by * (vec2(c) + 0.5), p = (x - u_middle) / u_focal; vec3 a = deeply(c, x); float up = p.x * u_right.z + p.y * u_up.z, by = up + u_forward.z, z = u_target.z + u_distance * up + a.x * by, w = sign(z) * max(abs(z) - u_plane.x, 0.0);
  float much = smoothstep(u_plane.y, u_plane.z, abs(by)); if (much > 0.0) a.x = mix(a.x, clamp(a.x + (w - z) / by, -40.0, 40.0), much); o = vec4(a.x, a.y, clamp(a.z * u_most, 0.0, 1.0), 1.0);
}`.replace('uniform float u_focal', 'uniform float u_most, u_focal');
/** A picture's knots where the view of now has them: by their depth, or by the sheet the galaxy's disc is (u_safe; u_relief: from the one to the other). */
export const NET_VS = `${HEAD}uniform sampler2D u_net; uniform vec2 u_middle, u_size, u_wasMiddle, u_wasSize, u_at, u_window; uniform float u_by, u_focal, u_distance, u_wasFocal, u_wasDistance, u_relief; uniform vec2 u_part; uniform mat3 u_turn, u_safe; uniform vec3 u_moved; out vec3 v_at;
void main() {
  ivec2 n = textureSize(u_net, 0), c = ivec2(gl_VertexID % (n.x + 2), gl_VertexID / (n.x + 2)) - 1; vec2 x = clamp((vec2(c) + 0.5) * u_by, vec2(0.0), u_size); vec4 k = texelFetch(u_net, clamp(c, ivec2(0), n - 1), 0); float q = k.x;
  vec3 p = u_turn * vec3((u_distance + q) / u_focal * (x - u_middle), q) + u_moved, s = u_safe * vec3(x, 1.0); vec2 y = u_wasMiddle + u_wasFocal * p.xy / max(u_wasDistance + p.z, 1e-3);
  float z = u_relief > 0.0 ? 1.0 : max(s.z, 1e-6); y = mix(s.xy / max(s.z, 1e-6) * u_wasSize, y, u_relief); v_at = vec3(x / u_size, u_relief > 0.0 ? k.z : 1.0);
  // (a cell with nothing of this part in it lies out of sight: none of its pixels is asked)
  vec2 a = vec2(9.0, -9.0); if (u_relief > 0.0) for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { float v = texelFetch(u_net, clamp(c + ivec2(i, j), ivec2(0), n - 1), 0).z; a = vec2(min(a.x, v), max(a.y, v)); }
  gl_Position = vec4(((y - u_at) / u_window * 2.0 - 1.0) * z, u_relief > 0.0 && (a.y < u_part.x - 1e-3 || a.x > u_part.y + 1e-3) ? 2.0 * z : 0.0, z);
}`;
/** The picture on it, without the developing's own dark sky (galaxy6-view-glsl.ts, SHOW_FS): u_part: only what has so much of the galaxy in it (the empty sky is laid first, then the galaxy over it). u_much: how far it has come in; u_edge: how many times its edge's softness it is wide and high. */
export const NET_FS = `${HEAD}uniform sampler2D u_is; uniform vec3 u_dark; uniform float u_much; uniform vec2 u_edge, u_part; in vec3 v_at; out vec4 o;
void main() { if (v_at.z < u_part.x || v_at.z >= u_part.y) discard; vec2 a = min(v_at.xy, 1.0 - v_at.xy) * u_edge; o = vec4(clamp((textureLod(u_is, v_at.xy, 0.0).rgb - u_dark) / (1.0 - u_dark), 0.0, 1.0), 1.0) * (u_much * clamp(min(a.x, a.y), 0.0, 1.0)); }`;
export const netPrograms = (): Array<readonly [string, string]> => [[WHOLE_VS, KNOT_FS], [NET_VS, NET_FS]];

/** About so many knots across a picture, no nearer to each other than so many pixels; how soft its edge is where another lies behind it (pixels). */
const ACROSS = 60, LEAST = 8, EDGE = 28;
/** What lies so near the galaxy's plane (units) is taken to lie in it, for a view that goes down or up so much a step at least (none of it, all of it); how much of what the eye follows a ray must meet not to be empty sky. */
export const NET = { plane: [0.35, 0.03, 0.12], most: 8, sky: 0.1 };
/** Between these angles from where it was taken (degrees) a picture from near the disc's edge (`side`: the plane goes down or up so little a step) turns into a sheet that faces the eye: its depths tell of what it saw, not of what lay behind that. */
const FLATTENS = [16, 45] as const, SIDE = 0.12;
/** From one camera to another, as the programs take it. */
export function backTo(now: Eye6, was: Eye6): Record<string, number | readonly number[]> {
  const a = [was.right, was.up, was.forward], off = now.target.map((v, i) => v - was.target[i]) as unknown as V3;
  return { u_middle: middleOf(now), u_focal: now.focal, u_distance: now.distance, u_wasMiddle: middleOf(was), u_wasSize: [was.width, was.height], u_wasFocal: was.focal, u_wasDistance: was.distance, u_turn: [now.right, now.up, now.forward].flatMap((v) => a.map((r) => dot(r, v))), u_moved: a.map((r) => dot(r, off)) };
}
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], smooth = (a: number, b: number, x: number): number => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
/** How far apart two cameras look (degrees). */
export const between6 = (a: Eye6, b: Eye6): number => (Math.acos(Math.min(Math.max(dot(a.forward, b.forward), -1), 1)) * 180) / Math.PI;
/** Whether a camera has all of the galaxy in its picture. */
export const hasAll = (e: Eye6): boolean => Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).every((a) => { const [x, y] = placeIn(e, [RADIUS * Math.cos(a), RADIUS * Math.sin(a), 0]); return x >= 0 && y >= 0 && x <= e.width && y <= e.height; });
/** Whether a view of now (`w` by `h` pixels, beginning `at` in its own picture) lies within an older picture. */
export function within(then: Eye6, now: Eye6, at: readonly [number, number], w: number, h: number): boolean {
  const m = follows(now, then); return !!m && [[0, 0], [w, 0], [0, h], [w, h]].every(([x, y]) => { const [a, b, c] = [0, 1, 2].map((r) => m[r] * (x + at[0]) + m[3 + r] * (y + at[1]) + m[6 + r]); return c > 0 && a > 0.03 * c && a < 0.97 * c && b > 0.03 * c && b < 0.97 * c; });
}
/** Whether two cameras see the same, in more or fewer pixels. */
export const sameView = (a: Eye6, b: Eye6): boolean => { const of = (e: Eye6): readonly number[] => [e.distance, ...e.right, ...e.up, ...e.target], q = of(b); return of(a).every((v, i) => v === q[i]) && Math.abs(a.focal * b.width - b.focal * a.width) < 3e-3 * b.focal * a.width; };
/** The camera of a small picture of all of it, from the same side. */
export const allOf = (e: Eye6, size: number): Eye6 => ({ right: e.right, up: e.up, forward: e.forward, target: [0, 0, 0], distance: e.distance, focal: (size / (2.1 * RADIUS)) * e.distance, width: size, height: size, ...(e.chart ? { chart: e.chart } : {}) });

/** The knots of a picture: how deep they lie, for which camera, how many of its pixels apart. */
interface Net6 { pic: Pic; eye: Eye6; by: number }
/**
 * Which of a net's cells are to be laid first, where it folds: what lies nearer comes over what lies farther. Near things move one way across the older picture as the camera moves (over what lies there), so the cells
 * are laid against that way (McMillan). 1: from the last column on; 2: from the last row on; 4: column by column, where that way goes more across than up (seen aslant, the lesser part of it is another in another place).
 */
export function orderOf(then: Eye6, now: Eye6): number {
  const px = perPixel(then), at = (x: number, y: number, q: number): readonly number[] => placeIn(now, then.target.map((v, i) => v + px * (x * then.right[i] + y * then.up[i]) + q * then.forward[i]) as unknown as V3);
  const o = at(0, 0, 0), a = at(1, 0, 0), b = at(0, 1, 0), n = at(0, 0, -1), f = at(0, 0, 1), [ax, ay, bx, by, x, y] = [a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], n[0] - f[0], n[1] - f[1]], d = ax * by - ay * bx || 1e-9;
  const over = (x * by - y * bx) / d, up = (y * ax - x * ay) / d; return (over > 0 ? 1 : 0) + (up > 0 ? 2 : 0) + (Math.abs(over) > Math.abs(up) ? 4 : 0);
}
/** The corners of the cells' triangles, in each of these eight orders one after another. */
export function cellsOf(w: number, h: number): Uint32Array {
  const out = new Uint32Array(48 * (w + 1) * (h + 1)), at = (x: number, y: number): number => y * (w + 2) + x; let n = 0;
  for (let k = 0; k < 8; k++) for (let c = 0; c < (w + 1) * (h + 1); c++) { const [i, j] = k & 4 ? [Math.floor(c / (h + 1)), c % (h + 1)] : [c % (w + 1), Math.floor(c / (w + 1))], x = k & 1 ? w - i : i, y = k & 2 ? h - j : j; for (const v of [at(x, y), at(x + 1, y), at(x, y + 1), at(x, y + 1), at(x + 1, y), at(x + 1, y + 1)]) out[n++] = v; }
  return out;
}

export class Nets6 {
  private card: Card6; private all = new Map<string, Net6>(); private few: { light: Pic; through: Pic; met: Pic } | null = null; private none: Pic | null = null;
  private cells = new Map<string, { vao: WebGLVertexArrayObject; b: WebGLBuffer; n: number }>();
  constructor(card: Card6) { this.card = card; }
  has(key: string): boolean { return this.all.has(key); }
  /** The net of a picture of this view (`key`): some two thousand rays. */
  jobs(key: string, h: Held6, e: Eye6, look: Look6, soft: boolean): PhotoJob[] {
    const { card } = this, { gl } = card, by = Math.max(LEAST, Math.round(e.width / ACROSS)), few = fewOf(e, [by, by], [(by - 1) / 2, (by - 1) / 2]), { width: w, height: n } = few; let f = this.few;
    if (f?.light.w !== w || f.light.h !== n) { this.letFew(); f = this.few = { light: card.pic(w, n, gl.RGBA16F, true), through: card.pic(w, n, gl.RGBA8, true), met: card.pic(w, n, gl.RGBA16F, true) }; }
    const { light, through, met } = f!, left = leftOf({ old: NONE, aged: NONE, young: h.faintest }, 0, h.facts.thrown);
    const lifted = showsLifted(e) && h.lifted ? 'moving' as const : null, wide = 0.25 * perPixel(few), fs = withParts(RAYS_DEEP_FS, raysParts(h, lifted, true)), values = { ...rayValues(card, h, few, look, left, { lifted, wide }), u_long: lifted ? 2 : 1.4, ...(lifted && threaded(h) ? threadValues(h.lifted!, wide) : {}) };
    return [{ kind: soft ? 'soft' : 'rays', units: w * n, step: w * n, weight: 1, ready: () => card.ahead(WHOLE_VS, fs), draw: () => { const p = card.program(WHOLE_VS, fs); intoBoth(card, light, through, met); card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3); } }, {
      kind: 'tone', units: w * n, step: w * n, weight: 10, ready: () => card.ahead(WHOLE_VS, KNOT_FS),
      draw: () => {
        const p = card.program(WHOLE_VS, KNOT_FS), pic = card.pic(w, n, gl.RGBA16F, false); card.free(this.all.get(key)?.pic); this.all.set(key, { pic, eye: e, by });
        intoBoth(card, pic); card.use(p, { u_deep: met, u_middle: middleOf(e), u_focal: e.focal, u_distance: e.distance, u_by: by, u_right: e.right, u_up: e.up, u_forward: e.forward, u_target: e.target, u_plane: NET.plane, u_most: NET.most }); gl.bindVertexArray(emptyOf(card)); gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    }];
  }
  /** Lets go of all but these. */
  keep(...keys: Array<string | undefined>): void { for (const [k, n] of this.all) if (!keys.includes(k)) { this.card.free(n.pic); this.all.delete(k); } }
  /** Lays a picture into what is bound (`w` by `h` pixels, the view of now beginning `at` in its own), over what lies there: `much` of it; `edge`: softly at its edges. */
  draw(x: { key: string; pic: Pic; eye: Eye6 }, now: Eye6, at: readonly [number, number], w: number, h: number, dark: readonly number[], much: number, edge: boolean): void {
    const { card } = this, { gl } = card, net = this.all.get(x.key), e = net?.eye ?? x.eye, pic = net?.pic ?? (this.none ??= card.pic(1, 1, gl.RGBA16F, false)), side = Math.abs(e.forward[2]) <= SIDE;
    const safe = follows(e, now), relief = net ? (safe && side ? 1 - smooth(...FLATTENS, between6(e, now)) : 1) : 0, c = this.cellsFor(pic.w, pic.h), size = [e.width, e.height], p = card.program(NET_VS, NET_FS);
    const values = { ...backTo(e, now), u_net: pic, u_is: x.pic, u_size: size, u_by: net?.by ?? Math.max(...size), u_safe: safe ?? [1 / e.width, 0, 0, 0, 1 / e.height, 0, 0, 0, 1], u_relief: relief, u_at: at, u_window: [w, h], u_dark: dark, u_much: much, u_edge: edge ? size.map((v) => v / (EDGE * (e.width / now.width))) : [1e6, 1e6] };
    if (much < 1 || edge) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
    for (const part of relief > 0 ? [[-1, NET.sky], [NET.sky, 9]] : [[-1, 9]]) { card.use(p, { ...values, u_part: part }); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 4 * c.n * orderOf(e, now)); }
    gl.bindVertexArray(null); gl.disable(gl.BLEND);
  }
  private cellsFor(w: number, h: number): { vao: WebGLVertexArrayObject; n: number } {
    const { gl } = this.card, key = `${w} ${h}`; let c = this.cells.get(key);
    if (!c) { if (this.cells.size > 5) this.letCells(); const b = gl.createBuffer()!, vao = gl.createVertexArray()!, list = cellsOf(w, h); gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW); gl.bindVertexArray(null); this.cells.set(key, (c = { vao, b, n: list.length / 8 })); }
    return c;
  }
  private letCells(): void { const { gl } = this.card; for (const c of this.cells.values()) { gl.deleteVertexArray(c.vao); gl.deleteBuffer(c.b); } this.cells.clear(); }
  private letFew(): void { const f = this.few; if (f) this.card.free(f.light, f.through, f.met); this.few = null; }
  free(): void { this.keep(); this.letFew(); this.letCells(); this.card.free(this.none); this.none = null; }
}
