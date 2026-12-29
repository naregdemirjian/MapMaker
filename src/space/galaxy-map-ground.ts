// The ground of a galaxy's 2D map (D3041), drawn by the graphics card: the galaxy from its layers (galaxy-map-layers.ts), the
// way a design tells (galaxy-map-designs.ts), and the powers' grounds over it. Every edge and line in it is worked out where
// it is seen, from smooth curves through the cells: so it is sharp at any nearness, and in a picture of any size. How the
// map's view keeps it at speed: galaxy-map-view.ts.
import { LAYERS, type MapLayers } from './galaxy-map-layers.ts';
import type { PartKind } from './galaxy-map-parts.ts';

/** The window a map is seen through: `width` by `height` pixels, `at` (light-years) in its middle, `ly` light-years a pixel, turned by `turn` (radians, as the camera's); how many of its pixels one of a design's is, in which its lines are measured (`size`: 1 as on a plain screen, 2 on a sharp one). `sheet`: how the sheet is turned, where the window is drawn turned against it. */
export interface MapWindow { width: number; height: number; at: readonly [number, number]; ly: number; turn: number; size: number; sheet?: number }
/** A power's ground: its colour (0 to 1); how far each cell lies inside its border (in units of `by` light-years; less than 0: outside), the lower row first; `x`, `y`: where the first cell lies, `step`: from one cell to the next (light-years). (D3054) `bloc`: how far inside itself and its allies together: where that is more, its border is one towards an ally, or an open one. `part`: no ground, but what is drawn over it or beside it (galaxy-map-parts.ts): `inside` is then how far inside the part, `ground` how far inside the ground it is a part of (none: it is a shape of its own), `colour` whose that ground is, `other` whom it is with. */
export interface PowerField { colour: readonly [number, number, number]; nx: number; ny: number; x: number; y: number; step: number; inside: Float32Array; by: number; bloc?: Float32Array; part?: { kind: PartKind; other: readonly [number, number, number]; ground?: Float32Array } }
/** What a design writes for the card (GLSL). `galaxy`: the body of `vec3 paint(vec2 at, float px)`: its colour (0 to 1, as shown) where `at` is, `px` light-years a pixel of the design's. `power`: the bodies of `vec4 lay(float p, vec3 own)`, one after the other: what a power's ground lays there, `p` of those pixels inside its border, `own` its colour; the opacity is laid in already, so that light may be added by leaving it out; `place`: where that is (light-years); `alone`: 1, or less where the border is one towards an ally, or an open one. `times`: it is multiplied with what is below. `parts` (D3054): the body of `vec4 lay(int kind, float p, float q, vec3 own, vec3 other)`: what a part lays there (`PowerField.part`): `kind` OCCUPIED, DISPUTED, SPHERE, NEUTRAL or ALLIED, `p` pixels inside the border of the ground it is in, `q` inside the part itself; with `hatch`, `bands` and `dots` to do it with. `made`: what is worked out for a galaxy once (`MadeStep`); `paint` looks at the last of it by `made(at)`. `clear`: `paint` gives four numbers, its opacity laid in already: the paper beneath is seen through it. `helps`: functions that all may use. Without `galaxy` that is drawn by others, beneath. */
export interface GroundPaint { galaxy?: string; power: ReadonlyArray<{ lay: string; times?: boolean }>; parts?: string; made?: readonly MadeStep[]; clear?: boolean; helps?: string }
/** (D3045) A step of what a paint has made for a galaxy, once, as a picture of its layers' own measure: `n` cells a side, by the body of `vec4 make(vec2 at)`, that may look at the layers and at the steps before (`step0(at)`, `step1(at)` …; `ly(v)`: a length meant for a galaxy of the Milky Way's size); or the step before, smoothed over so many light-years. */
export type MadeStep = { n: number; make: string } | { blur: number };
/** What is painted: a design's paint; with the galaxy, or without it (it is being made, or drawn beneath by another); what is seen where there is none (0 to 255; null: what lies beneath). */
export interface GroundAsked { paint: GroundPaint; galaxy: boolean; sky: readonly [number, number, number] | null }

const VS = `#version 300 es
precision highp float; uniform vec4 uBox; void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(mix(uBox.xy, uBox.zw, q), 0.0, 1.0); }`;
/** A smooth curve through a picture's cells (a B-spline: neither steps nor corners at any nearness), read by four looks. */
const SMOOTH = `
vec4 smooth4(sampler2D t, vec2 uv, float lod) {
  vec2 n = vec2(textureSize(t, int(lod))), p = uv * n - 0.5, i = floor(p), f = p - i, g = 1.0 - f;
  vec2 w0 = g * g * g / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3, h = (w1 / a - 0.5 + i) / n, k = (w3 / b + 1.5 + i) / n;
  return a.y * (a.x * textureLod(t, h, lod) + b.x * textureLod(t, vec2(k.x, h.y), lod)) + b.y * (a.x * textureLod(t, vec2(h.x, k.y), lod) + b.x * textureLod(t, k, lod));
}`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 uSize; uniform vec2 uAt; uniform vec2 uTurn, uSheet; uniform float uLy, uOne; uniform vec2 uOff;
out vec4 shown;
vec2 here() { vec2 q = (gl_FragCoord.xy + uOff - 0.5 * uSize) * uLy; return uAt + vec2(q.x * uTurn.x - q.y * uTurn.y, q.y * uTurn.x + q.x * uTurn.y); }
${SMOOTH}`;
/** What a layer's byte stands for (`LAYERS`). */
const TOLD = `
const vec4 K = vec4(${(['old', 'young', 'dust', 'glow'] as const).map((k) => LAYERS[k].k.toFixed(4)).join(', ')}), LN = vec4(${(['old', 'young', 'dust', 'glow'] as const).map((k) => Math.log1p(LAYERS[k].k * LAYERS[k].most).toFixed(6)).join(', ')});
vec4 told(vec4 b) { return (exp(b * LN) - 1.0) / K; }`;
/** The half-width that lengths given for a galaxy of the Milky Way's size are meant for (its maps'). */
const MEANT = 65231.57;
/** What a design's galaxy is painted with. All in the galaxy's own measure (`uNorm`): 1 is much of it, for this galaxy. x: old light, y: young light, z: dust, w: glowing gas. */
const GALAXY = `${HEAD}${TOLD}
#define MEANT ${MEANT.toFixed(2)}
uniform sampler2D uFine, uNear, uWide, uFar, uFace; uniform float uHalf, uCell, uFaceHalf; uniform vec4 uNorm; uniform float uRadius; uniform vec3 uSky;
vec2 spot(vec2 at) { return vec2(0.5 + at.x / (2.0 * uHalf), 0.5 - at.y / (2.0 * uHalf)); }
/** The layers as fine as they are (or as the pixel is). */
vec4 fine(vec2 at) { float l = clamp(log2(uLy / uCell), 0.0, 6.0), i = floor(l); vec2 s = spot(at); vec4 a = smooth4(uFine, s, i); if (l > i) a = mix(a, smooth4(uFine, s, i + 1.0), l - i); return told(a) / uNorm; }
/** The same, calm: smoothed over some 250, 800 and 2,600 light-years. */
vec4 near(vec2 at) { return smooth4(uNear, spot(at), 0.0); }
vec4 wide(vec2 at) { return smooth4(uWide, spot(at), 0.0); }
vec4 far(vec2 at) { return smooth4(uFar, spot(at), 0.0); }
/** The galaxy's own picture from above (as light). */
vec3 face(vec2 at) { vec2 s = vec2(0.5 + at.x / (2.0 * uFaceHalf), 0.5 - at.y / (2.0 * uFaceHalf)); if (min(s.x, s.y) < 0.0 || max(s.x, s.y) > 1.0) return vec3(0.0); float l = clamp(log2(uLy * float(textureSize(uFace, 0).x) / (2.0 * uFaceHalf)), 0.0, 6.0); return l > 0.0 ? textureLod(uFace, s, l).rgb : smooth4(uFace, s, 0.0).rgb; }
/** A colour as it is shown, from 0 to 255. */
vec3 rgb(float r, float g, float b) { return vec3(r, g, b) / 255.0; }
/** The line where a value passes a level, \`w\` of the design's pixels wide; how far it is past it, with a sharp edge. (\`f\`: a smooth value; \`g\`: how much it changes from pixel to pixel.) */
float line(float f, float level, float g, float w) { return clamp(w * 0.5 * uOne + 0.5 - abs(f - level) / max(g, 1e-7), 0.0, 1.0); }
float past(float f, float level, float g) { return clamp((f - level) / max(g, 1e-7) + 0.5, 0.0, 1.0); }
float slope(float f) { return length(vec2(dFdx(f), dFdy(f))); }
/** A length meant for a galaxy of the Milky Way's size; what is worked out once for the paint, as fine as the pixel is. */
float ly(float v) { return v * uHalf / MEANT; }
uniform sampler2D uMade; vec4 made(vec2 at) { float l = clamp(log2(uLy * float(textureSize(uMade, 0).x) / (2.0 * uHalf)), 0.0, 5.0), i = floor(l); vec2 s = spot(at); vec4 a = smooth4(uMade, s, i); if (l > i) a = mix(a, smooth4(uMade, s, i + 1.0), l - i); return a; }`;
const POWER = `${HEAD}
uniform sampler2D uField; uniform vec4 uGrid; uniform vec3 uOwn; uniform float uBy, uBloc; vec2 place; float alone;
/** How much of a pixel lies inside the border (\`p\`: as a design is told); a line \`w\` pixels wide, its middle so many inside the border. */
float within(float p) { return clamp(p * uOne + 0.5, 0.0, 1.0); }
float line(float p, float at, float w) { return clamp((0.5 * w - abs(p - at)) * uOne + 0.5, 0.0, 1.0); }`;
/** What a part is drawn with beside that: all of it stands still on the galaxy, and more of it comes in between as it is brought nearer. */
export const PART_KINDS: readonly PartKind[] = ['occupied', 'disputed', 'sphere', 'neutral', 'allied'];
const PART = `
uniform sampler2D uGround; uniform vec3 uOther; uniform int uKind;
${PART_KINDS.map((k, i) => `#define ${k.toUpperCase()} ${i}`).join('\n')}
#define SLANT vec2(0.70710678, -0.70710678)
#define OTHER_SLANT vec2(0.70710678, 0.70710678)
vec3 rgb(float r, float g, float b) { return vec3(r, g, b) / 255.0; }
vec4 ink(vec3 c, float a) { return vec4(c * a, a); }
vec4 over(vec4 under, vec4 on) { return under * (1.0 - on.a) + on; }
/** Lines across \`way\`, from \`every\` pixels apart to twice that, \`w\` wide. */
float hatch(vec2 way, float every, float w) {
  float px = uLy * uOne, l = log2(px * every), i = ceil(l), big = exp2(i), q = dot(place, way) / big, a = abs(fract(q + 0.5) - 0.5) * big / px, b = abs(fract(q) - 0.5) * big / px;
  return max(clamp((0.5 * w - a) * uOne + 0.5, 0.0, 1.0), smoothstep(0.3, 1.0, i - l) * clamp((0.5 * w - b) * uOne + 0.5, 0.0, 1.0));
}
/** Broad stripes across \`way\`: 1 in every other one; one and the next from \`every\` pixels to twice that together. */
float band(vec2 way, float big, float px) { return clamp((0.25 - abs(fract(dot(place, way) / big) - 0.5)) * big / px * uOne + 0.5, 0.0, 1.0); }
float bands(vec2 way, float every) { float px = uLy * uOne, l = log2(px * every), i = ceil(l); return mix(band(way, exp2(i), px), band(way, exp2(i - 1.0), px), smoothstep(0.82, 1.0, i - l)); }
/** Dots of \`r\` pixels in slanting rows, from \`every\` apart to twice that. */
float dots(float every, float r) {
  float px = uLy * uOne, l = log2(px * every), i = ceil(l), big = exp2(i), s = smoothstep(0.3, 1.0, i - l); vec2 q = vec2(place.x + place.y, place.y - place.x) * 0.70710678 / big, a = (fract(q + 0.5) - 0.5) * big / px, b = (fract(2.0 * q + 0.5) - 0.5) * 0.5 * big / px;
  return max(clamp((r - length(a)) * uOne + 0.5, 0.0, 1.0), s * clamp((r * (0.4 + 0.6 * s) - length(b)) * uOne + 0.5, 0.0, 1.0));
}`;
/** A picture blurred along one direction (a bell curve), or made from the bytes, a mean of 3 by 3 cells in true strength. */
const BLUR = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uSigma; out vec4 o;
void main() { ivec2 n = textureSize(uFrom, 0); vec2 at = gl_FragCoord.xy / vec2(textureSize(uFrom, 0)) ; vec4 s = vec4(0.0); float w = 0.0; int r = int(ceil(3.0 * uSigma));
  for (int i = -r; i <= r; i++) { float k = exp(-0.5 * float(i * i) / (uSigma * uSigma)); s += k * textureLod(uFrom, at + float(i) * uStep / vec2(n), 0.0); w += k; } o = s / w; }`;
const FEWER = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uFrom; uniform float uBytes; uniform vec4 uNorm; uniform vec2 uTo; out vec4 o;${TOLD}
void main() { vec2 n = vec2(textureSize(uFrom, 0)), by = n / uTo; vec2 at = floor(gl_FragCoord.xy) * by; ivec2 m = ivec2(ceil(by - 0.001)); vec4 s = vec4(0.0); float w = 0.0;
  for (int j = 0; j < m.y; j++) for (int i = 0; i < m.x; i++) { vec4 v = texelFetch(uFrom, min(ivec2(at) + ivec2(i, j), ivec2(n) - 1), 0); s += uBytes > 0.5 ? told(v) / uNorm : v; w += 1.0; } o = s / w; }`;

const galaxyOf = (p: GroundPaint): string => `${GALAXY}${p.helps ?? ''}\n${p.clear ? 'vec4' : 'vec3'} paint(vec2 at, float px) {${p.galaxy ?? 'return vec3(0.0);'}}\nvoid main() { shown = ${p.clear ? 'paint(here(), uLy * uOne)' : 'vec4(paint(here(), uLy * uOne), 1.0)'}; }`;
const stepName = (i: number): string => `uStep${i}`;
/** A step of what a paint has made: it may look at those before it. */
const makeOf = (make: string, before: number): string => `${GALAXY}\n${Array.from({ length: before }, (_, i) => `uniform sampler2D ${stepName(i)}; vec4 step${i}(vec2 at) { return smooth4(${stepName(i)}, spot(at), 0.0); }`).join('\n')}\nvec4 make(vec2 at) {${make}}\nvoid main() { vec2 q = gl_FragCoord.xy * uLy; shown = make(vec2(q.x - uHalf, uHalf - q.y)); }`;
const AT = 'vec2 at = here(), uv = (at - uGrid.xy) / uGrid.zw; if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) discard; place = at;';
// (`uBloc`: from how much farther in, in the field's own units, a border is one towards an ally)
const powerOf = (lay: string, helps = ''): string => `${POWER}${helps}\nvec4 lay(float p, vec3 own) {${lay}}\nvoid main() { ${AT} vec2 f = smooth4(uField, uv, 0.0).xy; alone = uBloc > 0.0 ? 1.0 - smoothstep(uBloc, 2.2 * uBloc, f.y - f.x) : 1.0; shown = lay(f.x * uBy / (uLy * uOne), uOwn); }`;
const partOf = (lay: string, helps = ''): string => `${POWER}${helps}${PART}\nvec4 lay(int kind, float p, float q, vec3 own, vec3 other) {${lay}}\nvoid main() { ${AT} float by = uBy / (uLy * uOne); alone = 1.0; shown = lay(uKind, smooth4(uGround, uv, 0.0).x * by, smooth4(uField, uv, 0.0).x * by, uOwn, uOther); }`;
interface Begun { p: WebGLProgram; parts: WebGLShader[] }
interface Prog { p: WebGLProgram; at: Map<string, WebGLUniformLocation | null> }
interface Soft { tex: WebGLTexture; n: number }
const ONE = new Uint8Array(4);
/** How far the calm pictures of the layers are smoothed (light-years for a galaxy of the Milky Way's size), and their cells across. */
const CALM = [{ n: 1024, ly: 250 }, { n: 512, ly: 800 }, { n: 256, ly: 2600 }] as const;

export class MapGround {
  readonly canvas: OffscreenCanvas; private gl: WebGL2RenderingContext;
  /** Whether it is no card at all: the processor draws in its place. */
  readonly soft: boolean;
  private programs = new Map<string, Prog>(); private none: WebGLVertexArrayObject | null = null;
  private fine: { key: string; tex: WebGLTexture; n: number; half: number; norm: readonly number[]; radius: number } | null = null; private calm: Soft[] = [];
  private face: { key: unknown; tex: WebGLTexture; half: number } | null = null;
  private fields = new Map<Float32Array, WebGLTexture>();
  /** What the paints have made for this galaxy: the steps so far, then the last alone. */
  private worked = new Map<readonly MadeStep[], { steps: Soft[]; done: boolean }>();
  /** Programs being made beside the page, by what they are made of. */
  private begun = new Map<string, Begun>(); private beside: { COMPLETION_STATUS_KHR: number } | null;
  /** What the canvas shows, so that the same is not drawn again; how long a million pixels of a paint take here, without the galaxy and with it (ms, the last few). */
  private shows: { w: MapWindow; o: GroundAsked; of: unknown[] } | null = null; private paces = new WeakMap<GroundPaint, ReadonlyArray<{ n: number; took: number[] }>>();
  /** `gone`: told when the card lets go of everything (another is to be made then). */
  constructor(gone?: () => void) {
    this.canvas = new OffscreenCanvas(16, 16);
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('No graphics card for the map');
    this.gl = gl; this.none = gl.createVertexArray(); this.beside = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    const info = gl.getExtension('WEBGL_debug_renderer_info'); this.soft = /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''));
    if (gone) this.canvas.addEventListener('webglcontextlost', gone);
  }
  /** Whether the card has let go of everything (another is to be made). */
  get lost(): boolean { return this.gl.isContextLost(); }
  /** A program begun: the card's own threads make it, where they can. */
  private begin(fs: string): Begun {
    let q = this.begun.get(fs); if (q) return q;
    const gl = this.gl, p = gl.createProgram()!, parts = ([[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const).map(([kind, src]) => { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); this.begun.set(fs, q = { p, parts }); return q;
  }
  private program(fs: string): Prog {
    const kept = this.programs.get(fs); if (kept) return kept;
    const gl = this.gl, { p, parts } = this.begin(fs); this.begun.delete(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`The map's ground: ${parts.map((s) => gl.getShaderInfoLog(s)).join(' ')} ${gl.getProgramInfoLog(p)}`);
    for (const s of parts) gl.deleteShader(s);
    const made: Prog = { p, at: new Map() }; this.programs.set(fs, made); return made;
  }
  /** Whether all that a paint is drawn with is made (`parts`: also what draws the parts); it is begun, if it is not (so that the page does not stand still for it). */
  ready(paint: GroundPaint, parts = false): boolean {
    const all = [...(paint.galaxy === undefined ? [] : [FEWER, BLUR, galaxyOf(paint)]), ...(paint.made ?? []).flatMap((s, i) => ('make' in s ? [makeOf(s.make, i)] : [])), ...paint.power.map((p) => powerOf(p.lay, paint.helps)), ...(parts && paint.parts ? [partOf(paint.parts, paint.helps)] : [])].filter((fs) => !this.programs.has(fs)).map((fs) => this.begin(fs)), done = this.beside?.COMPLETION_STATUS_KHR;
    return !done || all.every((q) => this.gl.getProgramParameter(q.p, done) !== false);
  }
  private set(g: Prog, name: string, v: number | readonly number[]): void {
    const gl = this.gl; let at = g.at.get(name); if (at === undefined) g.at.set(name, at = gl.getUniformLocation(g.p, name)); if (!at) return;
    if (typeof v === 'number') gl.uniform1f(at, v); else if (v.length === 2) gl.uniform2f(at, v[0], v[1]); else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]); else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
  }
  private whole(g: Prog, name: string, v: number): void { const gl = this.gl; let at = g.at.get(name); if (at === undefined) g.at.set(name, at = gl.getUniformLocation(g.p, name)); if (at) gl.uniform1i(at, v); }
  private look(g: Prog, name: string, tex: WebGLTexture, unit: number): void {
    const gl = this.gl; let at = g.at.get(name); if (at === undefined) g.at.set(name, at = gl.getUniformLocation(g.p, name));
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); if (at) gl.uniform1i(at, unit);
  }
  private texture(smooth: number, min = smooth): WebGLTexture {
    const gl = this.gl, t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  /** Draws a whole picture's cells into one of n cells a side. */
  private into(tex: WebGLTexture, n: number, fs: string, values: (g: Prog) => void): void {
    const gl = this.gl, g = this.program(fs), fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, n, n); gl.disable(gl.BLEND); gl.useProgram(g.p); gl.bindVertexArray(this.none); this.set(g, 'uBox', [-1, -1, 1, 1]); values(g); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
  }
  private half4(n: number, small = false): WebGLTexture { const gl = this.gl, t = this.texture(gl.LINEAR, small ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, small ? Math.floor(Math.log2(n)) + 1 : 1, gl.RGBA16F, n, n); return t; }

  /** The galaxy's layers, laid on the card, and calm ones made of them (once for a galaxy; none: those it has are let go of). */
  layers(l: MapLayers | null): void {
    if (this.fine?.key === l?.key) return; this.drop(); if (!l) return;
    const gl = this.gl, tex = this.texture(gl.LINEAR, gl.LINEAR_MIPMAP_NEAREST), levels = Math.floor(Math.log2(l.n)) + 1;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, l.n, l.n); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, l.n, l.n, gl.RGBA, gl.UNSIGNED_BYTE, l.cells); gl.generateMipmap(gl.TEXTURE_2D);
    this.fine = { key: l.key, tex, n: l.n, half: l.half, norm: l.norm, radius: l.radius };
    let from = tex, first = true;
    for (const c of CALM) {
      const n = Math.min(c.n, l.n), a = this.half4(n), b = this.half4(n), sigma = Math.max((c.ly / MEANT) * n * 0.5, 0.6);
      this.into(a, n, FEWER, (g) => { this.look(g, 'uFrom', from, 0); this.set(g, 'uBytes', first ? 1 : 0); this.set(g, 'uNorm', l.norm); this.set(g, 'uTo', [n, n]); });
      this.into(b, n, BLUR, (g) => { this.look(g, 'uFrom', a, 0); this.set(g, 'uStep', [1, 0]); this.set(g, 'uSigma', sigma); });
      this.into(a, n, BLUR, (g) => { this.look(g, 'uFrom', b, 0); this.set(g, 'uStep', [0, 1]); this.set(g, 'uSigma', sigma); });
      gl.deleteTexture(b); this.calm.push({ tex: a, n }); from = a; first = false;
    }
  }
  /** Works out what a paint needs made of this galaxy, a step at a time, so that the page does not stand still for it; true: all of it is there. */
  make(paint: GroundPaint): boolean {
    const steps = paint.made, f = this.fine; if (!steps) return true; if (!f) return false; let w = this.worked.get(steps); if (!w) this.worked.set(steps, w = { steps: [], done: false }); if (w.done) return true;
    const gl = this.gl, i = w.steps.length, step = steps[i], last = i === steps.length - 1;
    if ('blur' in step) {
      const { tex, n } = w.steps[i - 1], a = this.half4(n), b = this.half4(n, last), sigma = Math.max((step.blur / MEANT) * n * 0.5, 0.3);
      this.into(a, n, BLUR, (g) => { this.look(g, 'uFrom', tex, 0); this.set(g, 'uStep', [1, 0]); this.set(g, 'uSigma', sigma); }); this.into(b, n, BLUR, (g) => { this.look(g, 'uFrom', a, 0); this.set(g, 'uStep', [0, 1]); this.set(g, 'uSigma', sigma); }); gl.deleteTexture(a); w.steps.push({ tex: b, n });
    } else {
      const tex = this.half4(step.n, last); this.into(tex, step.n, makeOf(step.make, i), (g) => { this.galaxy(g); this.set(g, 'uLy', (2 * f.half) / step.n); this.set(g, 'uOne', 1); w!.steps.forEach((s, k) => this.look(g, stepName(k), s.tex, 6 + k)); }); w.steps.push({ tex, n: step.n });
    }
    if (last) { for (const s of w.steps.splice(0, i)) gl.deleteTexture(s.tex); gl.bindTexture(gl.TEXTURE_2D, w.steps[0].tex); gl.generateMipmap(gl.TEXTURE_2D); w.done = true; } gl.flush(); return w.done;
  }
  /** What every look at the galaxy needs: its layers. */
  private galaxy(g: Prog): void { const f = this.fine; if (!f) return; this.look(g, 'uFine', f.tex, 0); this.calm.forEach((s, i) => this.look(g, ['uNear', 'uWide', 'uFar'][i], s.tex, i + 1)); this.set(g, 'uHalf', f.half); this.set(g, 'uCell', (2 * f.half) / f.n); this.set(g, 'uNorm', f.norm); this.set(g, 'uRadius', f.radius); }
  /** Which picture of the galaxy from above it has. */
  get pictured(): unknown { return this.face?.key; }
  /** The galaxy's picture from straight above, `half` light-years from its middle to its edge (Photograph). */
  picture(key: unknown, image: TexImageSource, half: number): void {
    if (this.face?.key === key) return; const gl = this.gl; if (this.face) gl.deleteTexture(this.face.tex);
    const tex = this.texture(gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); this.face = { key, tex, half };
  }
  private drop(): void { const gl = this.gl; if (this.fine) gl.deleteTexture(this.fine.tex); for (const c of this.calm) gl.deleteTexture(c.tex); for (const w of this.worked.values()) for (const s of w.steps) gl.deleteTexture(s.tex); this.fine = null; this.calm = []; this.worked.clear(); }
  private field(f: PowerField, inside = f.inside): WebGLTexture {
    let t = this.fields.get(inside); if (t) return t; const gl = this.gl, { bloc } = f; t = this.texture(gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    if (bloc) { const both = new Float32Array(2 * inside.length); for (let k = 0; k < inside.length; k++) { both[2 * k] = inside[k]; both[2 * k + 1] = bloc[k]; } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, f.nx, f.ny, 0, gl.RG, gl.FLOAT, both); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, f.nx, f.ny, 0, gl.RED, gl.FLOAT, inside);
    this.fields.set(inside, t); return t;
  }

  /** How long a million pixels of a paint take here, with the galaxy or without it (ms; null: not known yet). */
  pace(paint: GroundPaint, galaxy: boolean): number | null { const p = this.paces.get(paint)?.[galaxy ? 1 : 0]; return p?.took.length ? Math.min(...p.took) : null; }
  /** Draws the ground for a window (`part`: only this box of it, for a picture made in pieces: its lower left corner and size, pixels from the lower left; `room`: the canvas is so large, the box in its lower left corner, for many small ones one after the other: another measure each time costs more than they do). What is returned is its own canvas, good until the next. */
  draw(w: MapWindow, o: GroundAsked, powers: readonly PowerField[], part?: readonly [number, number, number, number], room?: readonly [number, number]): OffscreenCanvas {
    const gl = this.gl, [ox, oy, pw, ph] = part ?? [0, 0, w.width, w.height], c = this.canvas, [cw, ch] = room ?? [pw, ph], { paint } = o, of = [paint, o.galaxy, o.sky, this.fine, this.face?.key, ox, oy, pw, ph, cw, ch, w.width, w.height, w.at[0], w.at[1], w.ly, w.turn, w.size, w.sheet, ...powers.flatMap((p) => [p.inside, ...p.colour, ...(p.part?.other ?? [])])], was = this.shows;
    if (was && was.of.length === of.length && was.of.every((v, i) => v === of[i])) return c;
    this.shows = { w, o, of }; if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    // (the first two of a kind are timed, and now and then two more: read back, or the card would only have been asked)
    let known = this.paces.get(paint); if (!known) this.paces.set(paint, known = [{ n: 0, took: [] }, { n: 0, took: [] }]); const kind = known[o.galaxy ? 1 : 0], timed = pw * ph > 2e5 && kind.n++ % 24 < 2, from = performance.now();
    const cos = Math.cos(w.turn), sin = Math.sin(w.turn), sheet = w.sheet ?? w.turn;
    const window = (g: Prog): void => { gl.useProgram(g.p); this.set(g, 'uSize', [w.width, w.height]); this.set(g, 'uAt', w.at); this.set(g, 'uTurn', [cos, sin]); this.set(g, 'uSheet', [Math.cos(sheet), Math.sin(sheet)]); this.set(g, 'uLy', w.ly); this.set(g, 'uOne', w.size); this.set(g, 'uOff', [ox, oy]); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph); gl.bindVertexArray(this.none); gl.disable(gl.BLEND);
    if (o.galaxy) {
      const g = this.program(galaxyOf(paint)); window(g); this.set(g, 'uBox', [-1, -1, 1, 1]); this.set(g, 'uSky', (o.sky ?? [0, 0, 0]).map((v) => v / 255)); this.galaxy(g); const own = paint.made && this.worked.get(paint.made); if (own?.done) this.look(g, 'uMade', own.steps[0].tex, 5);
      if (this.face) { this.look(g, 'uFace', this.face.tex, 4); this.set(g, 'uFaceHalf', this.face.half); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else { const [r, g, b] = o.sky ?? [0, 0, 0]; gl.clearColor(r / 255, g / 255, b / 255, o.sky ? 1 : 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    for (const [q, t] of this.fields) if (!powers.some((f) => f.inside === q || f.part?.ground === q)) { gl.deleteTexture(t); this.fields.delete(q); }
    gl.enable(gl.BLEND); const grounds = powers.filter((f) => !f.part), parts = paint.parts ? powers.filter((f) => f.part) : [];
    // (the grounds first, so that a ground's own picture with its allies is laid on the card and not a part's of it)
    for (const p of [...paint.power.map((q) => ({ fs: powerOf(q.lay, paint.helps), times: q.times, of: grounds })), ...(parts.length ? [{ fs: partOf(paint.parts!, paint.helps), times: false, of: parts }] : [])]) {
      const prog = this.program(p.fs); window(prog);
      if (p.times) gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const f of p.of) {
        // (the box of the window its cells lie in, so that nothing else is touched)
        const x0 = f.x - f.step / 2, y0 = f.y - f.step / 2, x1 = x0 + f.nx * f.step, y1 = y0 + f.ny * f.step; let l = Infinity, b = Infinity, r = -Infinity, u = -Infinity;
        for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const dx = (x - w.at[0]) / w.ly, dy = (y - w.at[1]) / w.ly, sx = dx * cos + dy * sin + w.width / 2 - ox, sy = dy * cos - dx * sin + w.height / 2 - oy; l = Math.min(l, sx); r = Math.max(r, sx); b = Math.min(b, sy); u = Math.max(u, sy); }
        if (r < 0 || l > pw || u < 0 || b > ph) continue;
        this.set(prog, 'uBox', [Math.max(-1, (2 * l) / pw - 1), Math.max(-1, (2 * b) / ph - 1), Math.min(1, (2 * r) / pw - 1), Math.min(1, (2 * u) / ph - 1)]);
        this.look(prog, 'uField', this.field(f), 0); this.set(prog, 'uGrid', [x0, y0, x1 - x0, y1 - y0]); this.set(prog, 'uOwn', f.colour); this.set(prog, 'uBy', f.by);
        if (f.part) { this.look(prog, 'uGround', f.part.ground ? this.field(f, f.part.ground) : this.field(f), 1); this.set(prog, 'uOther', f.part.other); this.whole(prog, 'uKind', PART_KINDS.indexOf(f.part.kind)); } else this.set(prog, 'uBloc', f.bloc ? 0.7 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    gl.disable(gl.BLEND);
    if (timed) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ONE); kind.took = [...kind.took, ((performance.now() - from) * 1e6) / (pw * ph)].slice(-3); }
    return c;
  }
  free(): void { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
