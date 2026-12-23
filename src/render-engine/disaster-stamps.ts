// Stamps on the graphics card (D13002, the overhaul's step 2): thousands of strikes drawn in a few calls. A strike's
// parts are small ready pictures (a sign, a glow, a cloud's top, a burn: made once into one sheet) and plain rings; each
// is one row of numbers (place, size and turn as a small matrix, which picture, tint), and a layer's rows are drawn in
// one call. Light adds up where it meets. What lies on the ground is first summed apart, then laid on once, cut by the
// map's land: burnt ground never darker than one burn however many lie over each other (and joined where they are
// dense), fires as light by how much burns there, fallout as a stain. The Rings look is summed as "how far inside the
// nearest ring" for each effect, so overlapping strikes give one outline and one tint, not a heap of circles. Smoke,
// when chosen, is summed small and laid on as one streaked pall. The whole is one picture with see-through, laid over
// the map by the caller (`disaster-draw.ts` fills the layers and knows what a strike looks like; this file only draws).

type Picture = OffscreenCanvas | HTMLCanvasElement;
type Ctx2 = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** A growing row of numbers. */
export class Rows {
  data: Float32Array; n = 0;
  readonly width: number;
  constructor(width: number, room = 256) { this.width = width; this.data = new Float32Array(width * room); }
  /** Room for one more row; returns where it starts. */
  next(): number {
    if ((this.n + 1) * this.width > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    return this.n++ * this.width;
  }
  clear(): void { this.n = 0; }
}

/** A ready picture's place on the sheet (texture coordinates). */
export interface Slot { u0: number; v0: number; u1: number; v1: number }

// (Places and sizes on a grid of 16 points with as much clear margin: the sheet's smaller copies of a picture, down to an
// eighth, are then made of that picture alone, wherever on the sheet it lies and whatever lies beside it.)
const SHEET = 2048, GUTTER = 16;
/** The sheet of ready pictures: each drawn once into its place, with a clear margin round it. */
export class Sheet {
  readonly canvas: Picture;
  private ctx: Ctx2;
  private slots = new Map<string, Slot>();
  private x = GUTTER; private y = GUTTER; private row = 0;
  version = 0;
  constructor() {
    this.canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(SHEET, SHEET) : Object.assign(document.createElement('canvas'), { width: SHEET, height: SHEET });
    this.ctx = this.canvas.getContext('2d') as Ctx2;
  }
  /** The place of picture `key`, `size` across, drawn by `draw` the first time (null: the sheet is full). */
  slot(key: string, size: number, draw: (ctx: Ctx2, size: number) => void): Slot | null {
    const kept = this.slots.get(key);
    if (kept) return kept;
    const room = Math.ceil(size / GUTTER) * GUTTER;
    if (this.x + room + GUTTER > SHEET) { this.x = GUTTER; this.y += this.row + GUTTER; this.row = 0; }
    if (this.y + room + GUTTER > SHEET) return null;
    const c = this.ctx;
    c.save(); c.beginPath(); c.rect(this.x, this.y, size, size); c.clip(); c.translate(this.x, this.y); draw(c, size); c.restore();
    const s: Slot = { u0: this.x / SHEET, v0: this.y / SHEET, u1: (this.x + size) / SHEET, v1: (this.y + size) / SHEET };
    this.slots.set(key, s);
    this.x += room + GUTTER; this.row = Math.max(this.row, room); this.version++;
    return s;
  }
}

/** The layers of a frame, in the order they are laid on. */
export class StampLayers {
  // Summed apart, then laid on once (the ground: cut by the land).
  burn = new Rows(14); fallout = new Rows(14); fire = new Rows(14);
  ringed = new Rows(11);
  /** (D13003) Strikes of the Rings look whose rings have colours, a line width or a tint of their own: summed and laid on apart, a batch for each such look. */
  ringSets = new Map<string, RingSet>();
  pall = new Rows(14);
  // Laid on one after another.
  shock = new Rows(12); shadow = new Rows(14); cloud = new Rows(14); light = new Rows(14); halo = new Rows(14); arrive = new Rows(12); sign = new Rows(14); point = new Rows(14); mark = new Rows(12);
  /** The Rings look's colours (light damage, burns, houses, heavy damage). */
  ringColours: Array<[number, number, number]> = [[127, 181, 230], [243, 156, 52], [201, 201, 201], [224, 69, 58]];
  /** The Rings look's line, as half its width in design points. */
  ringLine = 0.75;
  /** The wind the pall's streaks run with (radians from north), and how far the date has carried them (plane units). */
  pallWind = 1.05; pallDrift = 0;
  /** How strongly the Rings look tints each effect's reach (more far out, where the reaches are small). */
  ringFill = 0.15;
  clear(): void {
    for (const r of this.all()) r.clear();
    // (A batch not used by the frame before is let go.)
    for (const [k, b] of this.ringSets) { if (!b.used) this.ringSets.delete(k); b.used = false; }
  }
  all(): Rows[] { return [this.burn, this.fallout, this.fire, this.ringed, ...[...this.ringSets.values()].map((b) => b.rows), this.pall, this.shock, this.shadow, this.cloud, this.light, this.halo, this.arrive, this.sign, this.point, this.mark]; }
  /** The rows of the Rings look for rings of these colours (0 to 255 each), this line (half its width, design points) and this tint (times the usual): the usual ones' rows, or a batch of their own. */
  ringRows(key: string, colours: () => Array<[number, number, number]>, line: number, tint: number): Rows {
    if (!key) return this.ringed;
    let b = this.ringSets.get(key);
    if (!b) { b = { rows: new Rows(11), colours: colours(), line, tint, used: true }; this.ringSets.set(key, b); }
    b.used = true;
    return b.rows;
  }
  get empty(): boolean { return this.all().every((r) => r.n === 0); }
  get count(): number { return this.all().reduce((n, r) => n + r.n, 0); }

  /** A ready picture at a place: the matrix [a, b, c, d] takes the picture's square (-1 to 1 each way) to screen points round it; tinted, see-through. */
  put(rows: Rows, slot: Slot | null, x: number, y: number, a: number, b: number, c: number, d: number, alpha: number, r = 1, g = 1, bl = 1): void {
    if (!slot || !(alpha > 0.004)) return;
    const o = rows.next(), f = rows.data;
    f[o] = x; f[o + 1] = y; f[o + 2] = a; f[o + 3] = b; f[o + 4] = c; f[o + 5] = d; f[o + 6] = slot.u0; f[o + 7] = slot.v0; f[o + 8] = slot.u1; f[o + 9] = slot.v1; f[o + 10] = r; f[o + 11] = g; f[o + 12] = bl; f[o + 13] = Math.min(1, alpha);
  }
  /** A ready picture `size` across, upright and round. */
  dot(rows: Rows, slot: Slot | null, x: number, y: number, size: number, alpha: number, r = 1, g = 1, bl = 1): void { this.put(rows, slot, x, y, size / 2, 0, 0, size / 2, alpha, r, g, bl); }
  /** A ready picture `size` across, laid as `shape` says (a matrix of area 1: [1, 0, 0, 1] upright and round). */
  spot(rows: Rows, slot: Slot | null, x: number, y: number, size: number, alpha: number, shape: ArrayLike<number>, r = 1, g = 1, bl = 1): void { const h = size / 2; this.put(rows, slot, x, y, shape[0] * h, shape[1] * h, shape[2] * h, shape[3] * h, alpha, r, g, bl); }
  /** A ring `radius` out and `width` wide, stretched as the map stretches the ground there (`shape`: a matrix of area 1). A ring half as far out as it is wide is a filled disc. */
  ring(rows: Rows, x: number, y: number, shape: readonly number[], radius: number, width: number, r: number, g: number, b: number, alpha: number): void {
    if (!(alpha > 0.004) || !(radius > 0)) return;
    const o = rows.next(), f = rows.data;
    f[o] = x; f[o + 1] = y; f[o + 2] = shape[0]; f[o + 3] = shape[1]; f[o + 4] = shape[2]; f[o + 5] = shape[3]; f[o + 6] = radius; f[o + 7] = width; f[o + 8] = r; f[o + 9] = g; f[o + 10] = b; f[o + 11] = Math.min(1, alpha);
  }
  /** A strike of the Rings look: its four reaches (screen points), and how much of it is there (1; less while it leaves). */
  rings(x: number, y: number, shape: readonly number[], r0: number, r1: number, r2: number, r3: number, share: number, rows: Rows = this.ringed): void {
    const o = rows.next(), f = rows.data;
    f[o] = x; f[o + 1] = y; f[o + 2] = shape[0]; f[o + 3] = shape[1]; f[o + 4] = shape[2]; f[o + 5] = shape[3]; f[o + 6] = r0; f[o + 7] = r1; f[o + 8] = r2; f[o + 9] = r3; f[o + 10] = share;
  }
}

/** A batch of the Rings look with settings of its own. */
export interface RingSet { rows: Rows; colours: Array<[number, number, number]>; line: number; tint: number; used: boolean }
/** How far (screen points) the Rings look's sums reach either side of a ring's line. */
const RANGE = 6;
/** The pall is summed at a share of the picture's size. */
const PALL_SCALE = 4;

const VS_SPRITE = `#version 300 es
in vec2 a_corner; in vec2 i_pos; in vec4 i_m; in vec4 i_uv; in vec4 i_tint;
uniform vec2 u_size; uniform float u_scale;
out vec2 v_uv; out vec4 v_tint;
void main() {
  vec2 p = (i_pos + vec2(i_m.x * a_corner.x + i_m.z * a_corner.y, i_m.y * a_corner.x + i_m.w * a_corner.y)) * u_scale;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0);
  v_uv = mix(i_uv.xy, i_uv.zw, a_corner * 0.5 + 0.5); v_tint = i_tint;
}`;
const FS_SPRITE = `#version 300 es
precision highp float;
in vec2 v_uv; in vec4 v_tint; uniform sampler2D u_sheet; uniform int u_mode; out vec4 o;
void main() {
  vec4 t = texture(u_sheet, v_uv);
  o = u_mode == 1 ? vec4(t.a * v_tint.a) : vec4(t.rgb * v_tint.rgb, t.a) * v_tint.a;
}`;
const VS_RING = `#version 300 es
in vec2 a_corner; in vec2 i_pos; in vec4 i_m; in vec2 i_rw; in vec4 i_col;
uniform vec2 u_size; uniform float u_scale;
out vec2 v_local; out vec2 v_rw; out vec4 v_col;
void main() {
  vec2 local = a_corner * (i_rw.x + 0.5 * i_rw.y + 2.0);
  vec2 p = (i_pos + vec2(i_m.x * local.x + i_m.z * local.y, i_m.y * local.x + i_m.w * local.y)) * u_scale;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0);
  v_local = local; v_rw = i_rw; v_col = i_col;
}`;
const FS_RING = `#version 300 es
precision highp float;
in vec2 v_local; in vec2 v_rw; in vec4 v_col; uniform float u_scale; out vec4 o;
void main() {
  float d = abs(length(v_local) - v_rw.x), soft = 0.6 / u_scale;
  float a = 1.0 - smoothstep(0.5 * v_rw.y - soft, 0.5 * v_rw.y + soft, d);
  o = vec4(v_col.rgb, 1.0) * (v_col.a * a);
}`;
const VS_RINGED = `#version 300 es
in vec2 a_corner; in vec2 i_pos; in vec4 i_m; in vec4 i_r; in float i_share;
uniform vec2 u_size; uniform float u_scale;
out vec2 v_local; out vec4 v_r; out float v_share;
void main() {
  vec2 local = a_corner * (max(max(i_r.x, i_r.y), max(i_r.z, i_r.w)) + ${RANGE.toFixed(1)} + 1.0);
  vec2 p = (i_pos + vec2(i_m.x * local.x + i_m.z * local.y, i_m.y * local.x + i_m.w * local.y)) * u_scale;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0);
  v_local = local; v_r = i_r; v_share = i_share;
}`;
const FS_RINGED = `#version 300 es
precision highp float;
in vec2 v_local; in vec4 v_r; in float v_share; out vec4 o;
void main() {
  float d = length(v_local);
  o = clamp(0.5 + (v_r - d) / ${(2 * RANGE).toFixed(1)}, 0.0, 1.0) * step(0.35, v_r) * v_share;
}`;
/** What was summed apart is laid on square by square, only where something was summed (most of a picture is empty). */
const VS_TILE = `#version 300 es
in vec2 a_corner; in vec4 i_rect; uniform highp vec2 u_size;
void main() {
  vec2 p = i_rect.xy + (a_corner * 0.5 + 0.5) * i_rect.zw;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0);
}`;
const TILE = 64;
/** The ground, laid on: fallout as a stain, burnt ground over it, fires as light by how much burns there; all cut by the land. */
const FS_GROUND = `#version 300 es
precision highp float;
uniform sampler2D u_acc; uniform sampler2D u_land; uniform bool u_masked; uniform vec2 u_size; out vec4 o;
void main() {
  vec4 g = texelFetch(u_acc, ivec2(gl_FragCoord.xy), 0);
  float land = u_masked ? texture(u_land, vec2(gl_FragCoord.x / u_size.x, 1.0 - gl_FragCoord.y / u_size.y)).a : 1.0;
  float fa = 0.46 * g.g * land, burn = min(0.93, g.r) * land;
  vec3 rgb = vec3(0.79, 0.72, 0.33) * fa; float a = fa;
  rgb = vec3(0.078, 0.063, 0.055) * burn + rgb * (1.0 - burn); a = burn + a * (1.0 - burn);
  float f = g.b * land;
  vec3 fire = f < 0.3 ? mix(vec3(0.0), vec3(0.80, 0.16, 0.03), f / 0.3) : f < 0.62 ? mix(vec3(0.80, 0.16, 0.03), vec3(1.0, 0.52, 0.10), (f - 0.3) / 0.32) : mix(vec3(1.0, 0.52, 0.10), vec3(1.0, 0.93, 0.66), (f - 0.62) / 0.38);
  rgb = min(vec3(1.0), rgb + fire); a = min(1.0, a + max(fire.r, max(fire.g, fire.b)));
  o = vec4(rgb, a);
}`;
/** The Rings look, laid on: for each effect one tint (on the land) and one outline round all the strikes together. */
const FS_RINGS = `#version 300 es
precision highp float;
uniform sampler2D u_acc; uniform sampler2D u_land; uniform bool u_masked; uniform vec2 u_size; uniform vec3 u_col[4]; uniform float u_unit; uniform float u_scale; uniform float u_fill; uniform float u_line; out vec4 o;
void main() {
  vec4 s = texelFetch(u_acc, ivec2(gl_FragCoord.xy), 0);
  if (max(max(s.x, s.y), max(s.z, s.w)) <= 0.0) discard;
  float land = u_masked ? texture(u_land, vec2(gl_FragCoord.x / u_size.x, 1.0 - gl_FragCoord.y / u_size.y)).a : 1.0;
  float soft = 0.55 / u_scale, lw = u_line * u_unit, cw = (u_line + 0.75) * u_unit;
  // (All four effects at once: how far inside its reach, then its tint, its line's dark casing and its line.)
  vec4 d = (s - 0.5) * ${(2 * RANGE).toFixed(1)}, ad = abs(d), on = step(0.004, s);
  vec4 fill = clamp((d + soft) / (2.0 * soft), 0.0, 1.0) * (u_fill * land);
  vec4 casing = clamp((cw + soft - ad) / (2.0 * soft), 0.0, 1.0) * 0.36 * on;
  vec4 line = clamp((lw + soft - ad) / (2.0 * soft), 0.0, 1.0) * on;
  vec3 rgb = u_col[0] * fill.x; float a = fill.x;
  rgb = u_col[1] * fill.y + rgb * (1.0 - fill.y); a = fill.y + a * (1.0 - fill.y);
  rgb = u_col[2] * fill.z + rgb * (1.0 - fill.z); a = fill.z + a * (1.0 - fill.z);
  rgb = u_col[3] * fill.w + rgb * (1.0 - fill.w); a = fill.w + a * (1.0 - fill.w);
  for (int l = 0; l < 4; l++) {
    float keep = (1.0 - casing[l]) * (1.0 - line[l]);
    rgb = rgb * keep + u_col[l] * line[l]; a = 1.0 - (1.0 - a) * keep;
  }
  o = vec4(rgb, a);
}`;
/** The pall, laid on: thin where little burns, never solid, streaked along the wind; it keeps to the map, not the screen. */
const FS_PALL = `#version 300 es
precision highp float;
uniform sampler2D u_acc; uniform sampler2D u_noise; uniform vec2 u_size; uniform mat3 u_plane; uniform vec2 u_wind; uniform float u_drift; out vec4 o;
void main() {
  float d = texture(u_acc, gl_FragCoord.xy / u_size).r;
  if (d <= 0.002) discard;
  vec2 px = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y);
  vec2 q = (u_plane * vec3(px, 1.0)).xy;
  // (Along the wind and across it; stretched five times along, so that it is streaks.)
  vec2 w = vec2(dot(q, u_wind), dot(q, vec2(-u_wind.y, u_wind.x)));
  float n = texture(u_noise, vec2((w.x - u_drift) * 2.2, w.y * 11.0)).r * 0.6 + texture(u_noise, vec2((w.x - u_drift) * 7.0 + 0.37, w.y * 31.0 + 0.11)).r * 0.4;
  float big = texture(u_noise, q * 1.3 + 0.21).r;
  float a = 0.62 * (1.0 - exp(-2.4 * d)) * clamp(0.38 + 1.05 * n, 0.0, 1.3) * (0.7 + 0.5 * big);
  a = min(a, 0.66);
  vec3 c = mix(vec3(0.66, 0.62, 0.57), vec3(0.50, 0.46, 0.42), clamp(d * 0.5, 0.0, 1.0));
  o = vec4(c * a, a);
}`;

function program(gl: WebGL2RenderingContext, vs: string, fs: string, attribs: string[]): WebGLProgram {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`disaster stamps: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
  }
  attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`disaster stamps: ${gl.getProgramInfoLog(p)}`);
  return p;
}

/** What a frame needs beside its layers. */
export interface StampFrame {
  /** The picture's size (its own points), and how many of them a design point is. */
  width: number; height: number; unit: number;
  /** The map's land over the whole picture (null: none; nothing is cut), and a word that changes when it does. */
  land: { canvas: TexImageSource; key: string } | null;
  /** From a point of the picture to the map's own plane (for what must keep to the map): a, b, c, d, e, f. */
  plane: [number, number, number, number, number, number];
}

class StampGL {
  private sprite: WebGLProgram; private ringP: WebGLProgram; private ringedP: WebGLProgram; private groundP: WebGLProgram; private ringsP: WebGLProgram; private pallP: WebGLProgram;
  private u: Record<string, Record<string, WebGLUniformLocation | null>> = {};
  private quad: WebGLBuffer; private inst: WebGLBuffer;
  private vaoSprite: WebGLVertexArrayObject; private vaoRing: WebGLVertexArrayObject; private vaoRinged: WebGLVertexArrayObject; private vaoTile: WebGLVertexArrayObject;
  private tiles = new Rows(4); private marked = new Uint8Array(0);
  private sheetTex: WebGLTexture; private sheetVersion = -1;
  private landTex: WebGLTexture; private landKey = '';
  private noiseTex: WebGLTexture;
  private targets = new Map<string, { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }>();
  private floats: boolean;
  readonly max: number;

  readonly canvas: OffscreenCanvas; private gl: WebGL2RenderingContext;
  constructor(canvas: OffscreenCanvas, gl: WebGL2RenderingContext) {
    this.canvas = canvas; this.gl = gl;
    this.floats = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
    this.sprite = program(gl, VS_SPRITE, FS_SPRITE, ['a_corner', 'i_pos', 'i_m', 'i_uv', 'i_tint']);
    this.ringP = program(gl, VS_RING, FS_RING, ['a_corner', 'i_pos', 'i_m', 'i_rw', 'i_col']);
    this.ringedP = program(gl, VS_RINGED, FS_RINGED, ['a_corner', 'i_pos', 'i_m', 'i_r', 'i_share']);
    this.groundP = program(gl, VS_TILE, FS_GROUND, ['a_corner', 'i_rect']);
    this.ringsP = program(gl, VS_TILE, FS_RINGS, ['a_corner', 'i_rect']);
    this.pallP = program(gl, VS_TILE, FS_PALL, ['a_corner', 'i_rect']);
    const names: Record<string, [WebGLProgram, string[]]> = {
      sprite: [this.sprite, ['u_size', 'u_scale', 'u_sheet', 'u_mode']], ring: [this.ringP, ['u_size', 'u_scale']], ringed: [this.ringedP, ['u_size', 'u_scale']],
      ground: [this.groundP, ['u_acc', 'u_land', 'u_masked', 'u_size']], rings: [this.ringsP, ['u_acc', 'u_land', 'u_masked', 'u_size', 'u_col', 'u_unit', 'u_scale', 'u_fill', 'u_line']],
      pall: [this.pallP, ['u_acc', 'u_noise', 'u_size', 'u_plane', 'u_wind', 'u_drift']],
    };
    for (const [k, [p, list]] of Object.entries(names)) { this.u[k] = {}; for (const n of list) this.u[k][n] = gl.getUniformLocation(p, n); }
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    this.inst = gl.createBuffer()!;
    const vao = (sizes: number[]) => {
      const v = gl.createVertexArray()!, stride = 4 * sizes.reduce((a, b) => a + b, 0);
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      let off = 0;
      sizes.forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i + 1, 1); off += 4 * n; });
      return v;
    };
    this.vaoSprite = vao([2, 4, 4, 4]); this.vaoRing = vao([2, 4, 2, 4]); this.vaoRinged = vao([2, 4, 4, 1]);
    this.vaoTile = vao([4]);
    gl.bindVertexArray(null);
    this.sheetTex = gl.createTexture()!; this.landTex = gl.createTexture()!; this.noiseTex = gl.createTexture()!;
    // Smooth unevenness that repeats without a seam, for the pall's streaks: made from whole numbers, the same everywhere.
    const N = 256, data = new Uint8Array(N * N);
    const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, amp = 0.5, tot = 0;
      for (let o = 0; o < 5; o++) {
        const cells = 4 << o, fx = (x / N) * cells, fy = (y / N) * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
        const at = (i: number, j: number) => hash(((x0 + i) % cells + cells) % cells, ((y0 + j) % cells + cells) % cells, o + 1);
        v += amp * ((at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty); tot += amp; amp *= 0.5;
      }
      data[y * N + x] = Math.round(255 * Math.max(0, Math.min(1, (v / tot - 0.5) * 1.9 + 0.5)));
    }
    gl.bindTexture(gl.TEXTURE_2D, this.noiseTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  static create(): StampGL | null {
    if (typeof OffscreenCanvas === 'undefined') return null;
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    return gl ? new StampGL(canvas, gl) : null;
  }
  get lost(): boolean { return this.gl.isContextLost(); }

  private target(name: string, w: number, h: number, format: 'rgba' | 'float', linear: boolean): { fbo: WebGLFramebuffer; tex: WebGLTexture } {
    const gl = this.gl;
    let t = this.targets.get(name);
    if (!t) { t = { fbo: gl.createFramebuffer()!, tex: gl.createTexture()!, w: 0, h: 0 }; this.targets.set(name, t); }
    if (t.w !== w || t.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      if (format === 'float' && this.floats) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const f = linear ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      t.w = w; t.h = h;
    }
    return t;
  }

  /** The frame's layers drawn on the context's canvas (as large as the picture, or smaller by `scale` where that is too large). Returns the scale. */
  draw(layers: StampLayers, sheet: Sheet, f: StampFrame): number {
    const gl = this.gl;
    const scale = Math.min(1, this.max / Math.max(f.width, f.height)), w = Math.max(1, Math.round(f.width * scale)), h = Math.max(1, Math.round(f.height * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    // (What is summed apart gets its room first: making room binds a texture, and the sheet must be the one bound after.)
    const pw = Math.max(1, Math.ceil(w / PALL_SCALE)), ph = Math.max(1, Math.ceil(h / PALL_SCALE));
    gl.activeTexture(gl.TEXTURE0);
    const ground = layers.burn.n + layers.fallout.n + layers.fire.n > 0 ? this.target('ground', w, h, 'rgba', false) : null;
    const ringSets = [...layers.ringSets.values()].filter((b) => b.rows.n > 0);
    const ringed = layers.ringed.n || ringSets.length ? this.target('ringed', w, h, 'rgba', false) : null;
    const pall = layers.pall.n ? this.target('pall', pw, ph, 'float', true) : null;
    gl.bindTexture(gl.TEXTURE_2D, this.sheetTex);
    if (this.sheetVersion !== sheet.version) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.canvas as TexImageSource);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.sheetVersion = sheet.version;
    }
    const masked = !!f.land && (layers.burn.n + layers.fallout.n + layers.fire.n + layers.ringed.n + ringSets.length > 0);
    if (masked && f.land) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.landTex);
      if (this.landKey !== f.land.key) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.land.canvas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.landKey = f.land.key;
      }
      gl.activeTexture(gl.TEXTURE0);
    }
    const rows = (r: Rows, vao: WebGLVertexArrayObject) => {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
      gl.bufferData(gl.ARRAY_BUFFER, r.data.subarray(0, r.n * r.width), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, r.n);
    };
    const sprites = (r: Rows, mode: 0 | 1, tw: number, th: number, sc: number) => {
      if (!r.n) return;
      gl.useProgram(this.sprite);
      gl.uniform2f(this.u.sprite.u_size, tw, th); gl.uniform1f(this.u.sprite.u_scale, sc); gl.uniform1i(this.u.sprite.u_sheet, 0); gl.uniform1i(this.u.sprite.u_mode, mode);
      rows(r, this.vaoSprite);
    };
    const ringsOf = (r: Rows) => {
      if (!r.n) return;
      gl.useProgram(this.ringP);
      gl.uniform2f(this.u.ring.u_size, w, h); gl.uniform1f(this.u.ring.u_scale, scale);
      rows(r, this.vaoRing);
    };
    // The squares of the picture that stamps of these rows reach (`reach`: how far a row's stamp reaches from its place, each way), as rows of rectangles.
    const cols = Math.ceil(w / TILE), lines = Math.ceil(h / TILE);
    const cover = (list: Array<[Rows, (f: Float32Array, o: number) => number]>, grow = 0): boolean => {
      if (this.marked.length < cols * lines) this.marked = new Uint8Array(cols * lines); else this.marked.fill(0, 0, cols * lines);
      const mk = this.marked;
      for (const [r, reach] of list) for (let i = 0, o = 0; i < r.n; i++, o += r.width) {
        const f = r.data, far = reach(f, o) * scale + grow, x = f[o] * scale, y = f[o + 1] * scale;
        const x0 = Math.max(0, Math.floor((x - far) / TILE)), x1 = Math.min(cols - 1, Math.floor((x + far) / TILE)), y0 = Math.max(0, Math.floor((y - far) / TILE)), y1 = Math.min(lines - 1, Math.floor((y + far) / TILE));
        for (let ty = y0; ty <= y1; ty++) mk.fill(1, ty * cols + x0, ty * cols + x1 + 1);
      }
      const t = this.tiles; t.clear();
      for (let ty = 0; ty < lines; ty++) for (let tx = 0; tx < cols; tx++) {
        if (!mk[ty * cols + tx]) continue;
        let x1 = tx; while (x1 + 1 < cols && mk[ty * cols + x1 + 1]) x1++;
        const o = t.next(); t.data[o] = tx * TILE; t.data[o + 1] = ty * TILE; t.data[o + 2] = (x1 - tx + 1) * TILE; t.data[o + 3] = TILE;
        tx = x1;
      }
      return t.n > 0;
    };
    const spriteReach = (f: Float32Array, o: number) => Math.max(Math.abs(f[o + 2]) + Math.abs(f[o + 4]), Math.abs(f[o + 3]) + Math.abs(f[o + 5]));
    const ringedReach = (f: Float32Array, o: number) => (Math.max(f[o + 6], f[o + 7], f[o + 8], f[o + 9]) + RANGE + 1) * Math.max(Math.abs(f[o + 2]) + Math.abs(f[o + 4]), Math.abs(f[o + 3]) + Math.abs(f[o + 5]));
    const full = () => rows(this.tiles, this.vaoTile);
    const over = () => { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }, add = () => { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); };
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);

    // What is summed apart first.
    if (ground) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ground.fbo); gl.viewport(0, 0, w, h); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT);
      // (Burnt ground and fallout: over each other they come nearer to full, never past it. Fires: they add.)
      gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      gl.colorMask(true, false, false, false); sprites(layers.burn, 1, w, h, scale);
      gl.colorMask(false, true, false, false); sprites(layers.fallout, 1, w, h, scale);
      add(); gl.colorMask(false, false, true, false); sprites(layers.fire, 1, w, h, scale);
      gl.colorMask(true, true, true, true);
    }
    // (The Rings look: each batch summed as "how far inside the nearest ring" for each effect, then laid on.)
    const sumRings = (r: Rows) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, ringed!.fbo); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.ringedP);
      gl.uniform2f(this.u.ringed.u_size, w, h); gl.uniform1f(this.u.ringed.u_scale, scale);
      rows(r, this.vaoRinged);
    };
    if (ringed && layers.ringed.n) sumRings(layers.ringed);
    if (pall) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pall.fbo); gl.viewport(0, 0, pw, ph); gl.clear(gl.COLOR_BUFFER_BIT);
      add();
      // (As large as the picture is, a share smaller: places by the same share.)
      sprites(layers.pall, 1, w / PALL_SCALE, h / PALL_SCALE, scale / PALL_SCALE);
    }

    // The picture itself.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
    over();
    if (ground && cover([[layers.burn, spriteReach], [layers.fallout, spriteReach], [layers.fire, spriteReach]], 1)) {
      gl.useProgram(this.groundP);
      gl.bindTexture(gl.TEXTURE_2D, ground.tex);
      gl.uniform1i(this.u.ground.u_acc, 0); gl.uniform1i(this.u.ground.u_land, 1); gl.uniform1i(this.u.ground.u_masked, masked ? 1 : 0); gl.uniform2f(this.u.ground.u_size, w, h);
      full();
    }
    const layRings = (r: Rows, colours: Array<[number, number, number]>, line: number, fill: number) => {
      if (!cover([[r, ringedReach]], 1)) return;
      gl.useProgram(this.ringsP);
      gl.bindTexture(gl.TEXTURE_2D, ringed!.tex);
      gl.uniform1i(this.u.rings.u_acc, 0); gl.uniform1i(this.u.rings.u_land, 1); gl.uniform1i(this.u.rings.u_masked, masked ? 1 : 0); gl.uniform2f(this.u.rings.u_size, w, h);
      gl.uniform3fv(this.u.rings.u_col, Float32Array.from(colours.flat().map((v) => v / 255)));
      gl.uniform1f(this.u.rings.u_unit, f.unit * scale); gl.uniform1f(this.u.rings.u_scale, 1); gl.uniform1f(this.u.rings.u_fill, fill); gl.uniform1f(this.u.rings.u_line, line);
      full();
    };
    if (ringed && layers.ringed.n) layRings(layers.ringed, layers.ringColours, layers.ringLine, layers.ringFill);
    // (Rings with settings of their own: each batch summed where the usual ones were, then laid on over them.)
    for (const b of ringSets) {
      sumRings(b.rows);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); over();
      layRings(b.rows, b.colours, b.line, Math.min(0.9, layers.ringFill * b.tint));
    }
    if (pall && cover([[layers.pall, spriteReach]], 2 * PALL_SCALE)) {
      gl.useProgram(this.pallP);
      gl.bindTexture(gl.TEXTURE_2D, pall.tex);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); gl.activeTexture(gl.TEXTURE0);
      const [a, b, c, d, e, ff] = f.plane, k = 1 / scale;
      gl.uniform1i(this.u.pall.u_acc, 0); gl.uniform1i(this.u.pall.u_noise, 2); gl.uniform2f(this.u.pall.u_size, w, h);
      gl.uniformMatrix3fv(this.u.pall.u_plane, false, [a * k, b * k, 0, c * k, d * k, 0, e, ff, 1]);
      gl.uniform2f(this.u.pall.u_wind, Math.sin(layers.pallWind), -Math.cos(layers.pallWind)); gl.uniform1f(this.u.pall.u_drift, layers.pallDrift);
      full();
    }
    gl.bindTexture(gl.TEXTURE_2D, this.sheetTex);
    add(); ringsOf(layers.shock);
    over(); sprites(layers.shadow, 0, w, h, scale); sprites(layers.cloud, 0, w, h, scale);
    add(); sprites(layers.light, 0, w, h, scale); sprites(layers.halo, 0, w, h, scale);
    over(); ringsOf(layers.arrive); sprites(layers.sign, 0, w, h, scale);
    add(); sprites(layers.point, 0, w, h, scale);
    over(); ringsOf(layers.mark);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    return scale;
  }
}

let shared: StampGL | null | undefined;
let failed = false, had = false;
/** The stamps' own drawing on the graphics card (null: none here). */
export function stampGL(): StampGL | null {
  if (failed) return null;
  if (shared === undefined || (shared && shared.lost)) {
    try { shared = StampGL.create(); } catch (e) { console.error(e); shared = null; }
    // (None at all here; but none just after one was lost: the next picture asks again.)
    if (shared) had = true; else if (had) { shared = undefined; return null; } else failed = true;
  }
  return shared;
}
