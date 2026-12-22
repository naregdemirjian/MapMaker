// (D6000) A star map seen in 3D. What lies on the map (grid, regions, territory, borders) is drawn as ever, seen
// from straight above, on sheets of its own; each sheet is then laid in space and seen in perspective, by the graphics
// card where there is one. The sheets are kept while nothing on them changes, so that turning the map redraws only
// the stars. What stands in space (stars, routes, names) is drawn over them point by point, as on the flat map.
import { geoGnomonic } from 'd3-geo';
import { deepFloor, deepPoint, lonLatToScreen, lightYearsPerPixel, type View } from './camera.ts';
import { LY_PER_UNIT, planeToLonLat } from '../world-model/star-map.ts';

/** Something written on the map: in 3D it stands upright at its place instead of lying on the sheet. `draw` draws it round (0, 0), in the sheet's own pixels. */
export interface Written { x: number; y: number; draw: (ctx: CanvasRenderingContext2D) => void }

/** The part of the map a sheet holds: its left and top edge (light-years), its size and how many pixels a light-year has on it. */
export interface Sheet { x: number; y: number; w: number; h: number; px: number }

/** The view a sheet is drawn with: from straight above, with lines and letters as wide as they are on the picture. */
export function sheetView(view: View, s: Sheet): View {
  const px = 1 / lightYearsPerPixel(view), unit = (view.unit * s.px) / px;
  const projection = geoGnomonic().precision(0.25).clipAngle(20).rotate([0, 0]).scale(s.px * LY_PER_UNIT).translate([-s.x * s.px, s.y * s.px]);
  const [lon, lat] = planeToLonLat(s.x + s.w / s.px / 2, s.y - s.h / s.px / 2);
  return {
    projection, width: s.w, height: s.h, rotation: 0, tilt: 0, squash: 1, rise: 0, unit, cx: s.w / 2, cy: s.h / 2, own: { x: 0, y: 0, w: s.w, h: s.h },
    camera: { projection: 'starPlane', lon, lat, zoom: view.camera.zoom, rotation: 0 }, key: `sheet|${s.x}|${s.y}|${s.px}|${unit}|${s.w}x${s.h}`,
  };
}

/** The part of the map in sight (light-years: left, bottom, right, top), out to `reach` from its middle; null when none is. */
export function groundInSight(view: View, reach: number): [number, number, number, number] | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, off = 0;
  const add = (x: number, y: number): void => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  // The ground under points spread over the picture, and points spread over the ground that show on the picture.
  for (let i = 0; i <= 32; i++) for (let j = 0; j <= 20; j++) {
    const g = deepFloor(view, (view.width * i) / 32, (view.height * j) / 20);
    if (g && Math.hypot(g[0], g[1]) <= reach) add(g[0], g[1]); else off++;
  }
  if (off) for (let r = 1; r <= 24; r++) for (let a = 0; a < 48; a++) {
    const x = (Math.cos((a * Math.PI) / 24) * reach * r) / 24, y = (Math.sin((a * Math.PI) / 24) * reach * r) / 24, p = deepPoint(view, x, y, 0);
    if (p && p[0] >= 0 && p[1] >= 0 && p[0] <= view.width && p[1] <= view.height) add(x, y);
  }
  return x1 >= x0 ? [x0, y0, x1, y1] : null;
}

/** The sheet a view needs, `fine` pixels of the canvas to one of the view: the whole map where that is sharp enough, else the part in sight with some room round it. */
export function sheetFor(view: View, reach: number, fine: number, most: number): Sheet | null {
  const seen = groundInSight(view, reach);
  if (!seen) return null;
  // As many pixels to a light-year as the nearest ground in sight has on the picture (in steps, so that a small move keeps the sheet).
  let near = 1;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 1], [0.5, 0]]) { const g = deepFloor(view, view.width * i, view.height * j); if (g) near = Math.max(near, deepPoint(view, Math.max(-reach, Math.min(reach, g[0])), Math.max(-reach, Math.min(reach, g[1])), 0)?.[2] ?? 1); }
  const want = 2 ** (Math.ceil(Math.log2((fine / lightYearsPerPixel(view)) * Math.min(1.5, near)) * 3) / 3);
  const whole = 2 * reach;
  if (whole * want <= 4096 && (whole * want) ** 2 <= most) { const n = Math.ceil(whole * want); return { x: -reach, y: reach, w: n, h: n, px: want }; }
  // The part in sight, a sixth more on every side, set to a coarse net so that small moves keep it.
  const size = Math.max(seen[2] - seen[0], seen[3] - seen[1]), net = 2 ** Math.round(Math.log2(size / 8)), room = size / 6;
  const a = Math.max(-reach, Math.floor((seen[0] - room) / net) * net), b = Math.max(-reach, Math.floor((seen[1] - room) / net) * net);
  const c = Math.min(reach, Math.ceil((seen[2] + room) / net) * net), d = Math.min(reach, Math.ceil((seen[3] + room) / net) * net);
  const w = Math.max(1e-3, c - a), h = Math.max(1e-3, d - b);
  const px = Math.min(want, 4096 / Math.max(w, h), Math.sqrt(most / (w * h)));
  return { x: a, y: d, w: Math.ceil(w * px), h: Math.ceil(h * px), px };
}

/** Whether a kept sheet still does while the view is moving: it holds all that is in sight, and is not much too coarse, nor its lines much too wide or fine. */
export function sheetDoes(kept: Sheet, unit: number, view: View, reach: number, fine: number): boolean {
  const seen = groundInSight(view, reach);
  if (!seen) return true;
  const now = 1 / lightYearsPerPixel(view), then = (kept.px * view.unit) / unit, e = 1e-6;
  return seen[0] >= kept.x - e && seen[3] <= kept.y + e && seen[2] <= kept.x + kept.w / kept.px + e && seen[1] >= kept.y - kept.h / kept.px - e
    && Math.abs(Math.log2(now / then)) < 0.3 && kept.px > now * fine * 0.55;
}

// ---------------------------------------------------------------- laying a sheet in space

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(float((gl_VertexID & 1) * 4 - 1), float((gl_VertexID >> 1) * 4 - 1), 0., 1.); }`;
// The line of sight through each pixel to the map's plane (as deepFloor in camera.ts), and the sheet's colour there.
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D sheet;
uniform float tall, near, high;
uniform vec4 toView; // the picture's place on the canvas: 1 / scale, its left and top edge, 1 / pixels to a light-year
uniform vec2 middle, start, size;
uniform vec3 right, up, toward;
out vec4 colour;
void main() {
  vec2 p = (vec2(gl_FragCoord.x, tall - gl_FragCoord.y) - toView.yz) * toView.x - middle;
  float a = p.x * toView.w, b = -p.y * toView.w;
  float t = -(high + up.z * b) / (toward.z - up.z * b * near), w = 1. - t * near;
  vec2 q = start + (right.xy * a + up.xy * b) * w + toward.xy * t;
  vec2 uv = vec2(q.x, -q.y) / size;
  vec4 c = texture(sheet, uv);
  colour = w > .05 && uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1. ? c : vec4(0.);
}`;

class Card {
  readonly canvas = new OffscreenCanvas(4, 4);
  readonly gl: WebGL2RenderingContext;
  private at: Record<string, WebGLUniformLocation | null> = {};
  /** The sheets on the card, by the canvas they come from (the last few used). */
  private sheets = new Map<OffscreenCanvas, { texture: WebGLTexture; stamp: number }>();
  private blur = 0;
  /** The largest picture the card takes, in pixels a side. */
  readonly most: number;
  constructor() {
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('no WebGL2');
    this.gl = gl;
    this.most = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const program = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'the 3D view could not be made');
    gl.useProgram(program);
    for (const n of ['tall', 'near', 'high', 'toView', 'middle', 'start', 'size', 'right', 'up', 'toward']) this.at[n] = gl.getUniformLocation(program, n);
    gl.bindVertexArray(gl.createVertexArray());
    const many = gl.getExtension('EXT_texture_filter_anisotropic');
    if (many) this.blur = Math.min(8, gl.getParameter(many.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number);
  }

  private bind(sheet: OffscreenCanvas, stamp: number): void {
    const gl = this.gl;
    let kept = this.sheets.get(sheet);
    if (kept) this.sheets.delete(sheet); else kept = { texture: gl.createTexture()!, stamp: -1 };
    this.sheets.set(sheet, kept);
    gl.bindTexture(gl.TEXTURE_2D, kept.texture);
    if (kept.stamp !== stamp) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (this.blur > 1) gl.texParameterf(gl.TEXTURE_2D, 0x84fe, this.blur);
      kept.stamp = stamp;
    }
    if (this.sheets.size > 8) { const [old, { texture }] = this.sheets.entries().next().value!; gl.deleteTexture(texture); this.sheets.delete(old); }
  }

  /** The sheet in space, as a picture the size of the canvas it goes on; only the part `box` (left, top, width, height) is drawn. */
  lay(view: View, frame: DOMMatrix, sheet: OffscreenCanvas, stamp: number, s: Sheet, w: number, h: number, box: [number, number, number, number]): OffscreenCanvas {
    const gl = this.gl, d = view.deep!, at = this.at;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(box[0], h - box[1] - box[3], box[2], box[3]);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    this.bind(sheet, stamp);
    gl.uniform1f(at.tall, h); gl.uniform1f(at.near, d.near); gl.uniform1f(at.high, d.target[2]);
    gl.uniform4f(at.toView, 1 / frame.a, frame.e, frame.f, 1 / d.scale);
    gl.uniform2f(at.middle, view.cx, view.cy);
    gl.uniform2f(at.start, d.target[0] - s.x, d.target[1] - s.y);
    gl.uniform2f(at.size, s.w / s.px, s.h / s.px);
    gl.uniform3f(at.right, ...d.right); gl.uniform3f(at.up, ...d.up); gl.uniform3f(at.toward, ...d.toward);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.canvas;
  }
}

/** One card's worth of 3D for the whole program (a program has few to spend); null where there is none. */
let card: Card | null | undefined;
function theCard(): Card | null {
  if (card?.gl.isContextLost()) card = undefined;
  if (card === undefined) { try { card = new Card(); } catch (e) { console.warn('The 3D view is drawn without the graphics card', e); card = null; } }
  return card;
}

/** The part of a canvas a sheet laid in space falls in (left, top, width, height): all of it where some of the sheet lies behind the eye. */
function sheetBox(view: View, frame: DOMMatrix, s: Sheet, w: number, h: number): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const p = deepPoint(view, s.x + (i * s.w) / s.px, s.y - (j * s.h) / s.px, 0);
    if (!p) return [0, 0, w, h];
    const x = p[0] * frame.a + frame.e, y = p[1] * frame.d + frame.f;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const l = Math.max(0, Math.floor(x0) - 1), t = Math.max(0, Math.floor(y0) - 1);
  return [l, t, Math.max(0, Math.min(w, Math.ceil(x1) + 1) - l), Math.max(0, Math.min(h, Math.ceil(y1) + 1) - t)];
}

/**
 * Lays a sheet in space on a canvas whose picture lies at `frame` (moved and scaled, never turned). `stamp` changes
 * when what is on the sheet does. The canvas's own settings (its strength, blur and way of mixing) count.
 */
export function laySheet(ctx: CanvasRenderingContext2D, view: View, frame: DOMMatrix, sheet: OffscreenCanvas, stamp: number, s: Sheet, byHand = false): void {
  const w = ctx.canvas.width, h = ctx.canvas.height, gpu = byHand ? null : theCard();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const box = sheetBox(view, frame, s, w, h);
  if (box[2] < 1 || box[3] < 1) { ctx.restore(); return; }
  if (gpu && Math.max(w, h, s.w, s.h) <= gpu.most) ctx.drawImage(gpu.lay(view, frame, sheet, stamp, s, w, h, box) as CanvasImageSource, ...box, ...box);
  else layByRows(ctx, view, frame, sheet, s);
  ctx.restore();
}

/**
 * The same without a graphics card: the camera never leans to a side, so along one row of the picture the whole
 * ground is equally far away, and the row is the sheet merely moved, turned and scaled.
 */
function layByRows(ctx: CanvasRenderingContext2D, view: View, frame: DOMMatrix, sheet: OffscreenCanvas, s: Sheet): void {
  const d = view.deep!, h = ctx.canvas.height, w = ctx.canvas.width, step = 2;
  const cos = d.right[0], sin = d.right[1];
  /** The ground under a row (view pixels): how far off it is, across the map from the point circled, and how near it looks. */
  const row = (y: number): { off: number; k: number } | null => {
    const g = deepFloor(view, view.cx, y);
    if (!g) return null;
    const off = -(g[0] - d.target[0]) * sin + (g[1] - d.target[1]) * cos, p = deepPoint(view, g[0], g[1], 0);
    return p ? { off, k: p[2] } : null;
  };
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';
  for (let y = 0; y < h; y += step) {
    const v0 = (y - frame.f) / frame.a, v1 = (y + step - frame.f) / frame.a, r0 = row(v0), r1 = row(v1), m = row((v0 + v1) / 2);
    if (!r0 || !r1 || !m || Math.abs(m.off) > 1e4 || r0.off === r1.off) continue;
    // Canvas pixels to a light-year along the row and across it; then the sheet's own pixels to the canvas.
    const along = d.scale * m.k * frame.a, across = step / (r1.off - r0.off), p = 1 / s.px;
    const x0 = s.x - d.target[0], y0 = s.y - d.target[1];
    const a = cos * along * p, c = -sin * along * p, b = -sin * across * p, e = -cos * across * p;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, y, w, step); ctx.clip();
    ctx.setTransform(a, b, c, e, frame.e + view.cx * frame.a + (x0 * cos + y0 * sin) * along, y + step / 2 + (-x0 * sin + y0 * cos - m.off) * across);
    ctx.drawImage(sheet as CanvasImageSource, 0, 0);
    ctx.restore();
  }
}

/** What is written on a sheet, upright at its place in space (`ctx` as the picture was handed over). */
export function drawWritten(ctx: CanvasRenderingContext2D, view: View, s: Sheet, written: Written[]): void {
  const across = (1 / lightYearsPerPixel(view)) / s.px;
  for (const t of written) {
    const at = planeToLonLat(s.x + t.x / s.px, s.y - t.y / s.px), p = lonLatToScreen(view, ...at);
    if (!p || p[0] < -200 || p[1] < -200 || p[0] > view.width + 200 || p[1] > view.height + 200) continue;
    const k = deepPoint(view, s.x + t.x / s.px, s.y - t.y / s.px, 0)![2];
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.scale(across * Math.max(0.7, Math.min(1.8, k)), across * Math.max(0.7, Math.min(1.8, k)));
    t.draw(ctx);
    ctx.restore();
  }
}
