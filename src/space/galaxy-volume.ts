// A galaxy drawn in three dimensions by the graphics card (D380). Its face-on maps (young stars, glowing gas, dust,
// the old disc's grain) are painted once on the card; then each picture of it is made of samples: for every pixel the
// ray from the camera through the galaxy, its light added up as the dust in front dims and reddens it, and its single
// stars as points. Each sample is taken a little differently (where in the pixel, where along the ray), and their mean
// grows smooth: the working view adds a sample a frame while the camera rests, and a render takes many, in tiles, for
// a picture as large as wanted. Close in, a finer map of the part of the disc in view is painted besides (D381), so
// that a close view is as sharp as a far one. Where WebGL2 or float targets are missing there is no volume (the
// caller draws the galaxy's flat picture instead).
import type { SpaceView, Vec3 } from './space-view.ts';
import { galaxyModel, type GalaxyModel, type GalaxySettings } from './galaxy.ts';
import * as GLSL from './galaxy-glsl.ts';
import { galaxyShapeKey } from './galaxy-look.ts';
import { armUniforms, cloudData, DEFAULT_APPEARANCE, innerOf, meterLight, noiseVolume, starData, streakWinding, volumeParams, type GalaxyAppearance, type VolumeParams } from './galaxy-content.ts';

/** How finely a galaxy is prepared: while working, or for a render. */
export type GalaxyDetail = 'work' | 'render';
/** The face-on maps' size (texels across); the steps along each ray; the samples a view takes before it rests. */
export const DETAIL = {
  work: { map: 2048, steps: 40, samples: 40 },
  render: { map: 4096, steps: 96, samples: 160 },
} as const;
/** How long after the last change a view counts as moving (ms): the map's, the Galaxy Studio's at least (D386). */
const MOVING_MS = 140, DESIGN_MOVING_MS = 300;
/**
 * The Galaxy Studio's picture (D386): the draft maps' texels across (painted at once when the shape changes, 0.16 s
 * without a graphics card); the 3D's pixels while moving on a card; the quick picture's most pixels; the 3D's samples
 * before it takes over from the draft, and how long that cross-fade takes (ms).
 */
const DRAFT_MAP = 512, LOW_PIXELS = 0.6e6, QUICK_PIXELS = 4.2e6, FADE_AT = 5, FADE_MS = 320;
/** The quick picture's sizes while moving (shares of the whole picture's each way), and its time for each picture (ms). */
const QUICK_SCALES = [1, 0.75, 0.6, 0.5, 0.4, 0.3], QUICK_BUDGET = 40;
/** A shot's camera and size, as a key. */
const shotKey = (s: GalaxyShot): string => `${s.width}x${s.height}|${s.eye.join(',')}|${s.fwd.join(',')}|${s.focal}|${s.rot.join(',')}|${s.ortho.join(',')}`;
/** What the light gathered depends on of a look: all but its brightness and glow, which act on the picture alone (D386). */
export const lightKey = (look: GalaxyAppearance): string => JSON.stringify({ ...look, exposure: 0, glow: 0 });

/** How much of the working view's resolution is used while resting: on cards fast enough for it, and on slower ones. */
const PACE_LEVELS = [1, 0.72, 0.5, 0.36];
/**
 * A close map (D381): texels across; how much finer than the whole galaxy's it must be to be worth painting; how much
 * further than the part in view it reaches while working (so that a little moving keeps it).
 */
const CLOSE_SIZE = 2048, CLOSE_GAIN = 1.6, CLOSE_ROOM = 1.3;
/** How many single stars a galaxy has (the same while working and in a render, so that both look alike). */
export const STAR_COUNT = 200000;
/**
 * A small copy of each picture gives its glow (worked out small, so that it spreads as far for any size) and its
 * exposure (as a photographer would set it, from its light): its longer side, px, and its samples.
 */
const SMALL_SIZE = 384, SMALL_SAMPLES = 24;

/** A view as the graphics card takes it: the picture's size and its camera, in device pixels. */
export interface GalaxyShot {
  width: number; height: number;
  eye: Vec3; right: Vec3; up: Vec3; fwd: Vec3;
  /** Pixels a radian spans at the middle of the picture; the middle; the picture's turn (cos, sin). */
  focal: number; centre: [number, number]; rot: [number, number];
  /** A flat chart: 1, the point in the middle (x, y), pixels per light-year. Else all 0. */
  ortho: [number, number, number, number];
}

/** A view (`k` device pixels to one of the view's) as the graphics card takes it. */
export function shotOf(view: SpaceView, k = 1): GalaxyShot {
  const r = (view.camera.rotation * Math.PI) / 180;
  return {
    width: Math.max(1, Math.ceil(view.width * k)), height: Math.max(1, Math.ceil(view.height * k)),
    eye: view.eye ?? [view.target[0], view.target[1], 1e7], right: view.right, up: view.up, fwd: view.forward,
    focal: (view.focal ?? 1) * k, centre: [(view.width * k) / 2, (view.height * k) / 2], rot: [Math.cos(r), Math.sin(r)],
    ortho: view.chart ? [1, view.target[0], view.target[1], view.scale * k] : [0, 0, 0, 0],
  };
}

/** The same shot, every length in pixels times `s` (a smaller or larger copy of the same picture). */
export function scaledShot(s: GalaxyShot, f: number): GalaxyShot {
  return {
    ...s, width: Math.max(1, Math.round(s.width * f)), height: Math.max(1, Math.round(s.height * f)),
    focal: s.focal * f, centre: [s.centre[0] * f, s.centre[1] * f], ortho: [s.ortho[0], s.ortho[1], s.ortho[2], s.ortho[3] * f],
  };
}

/** The ray through a point of a shot's picture (px, from the top left), as the shaders make it: where from and which way. */
export function rayAt(s: GalaxyShot, x: number, y: number): { ro: Vec3; rd: Vec3 } {
  const dx = x - s.centre[0], dy = y - s.centre[1];
  const cx = dx * s.rot[0] + dy * s.rot[1], cy = -dx * s.rot[1] + dy * s.rot[0];
  if (s.ortho[0] > 0.5) return { ro: [s.ortho[1] + cx / s.ortho[3], s.ortho[2] - cy / s.ortho[3], 1e6], rd: [0, 0, -1] };
  const a = cx / s.focal, b = cy / s.focal;
  const d: Vec3 = [s.fwd[0] + s.right[0] * a - s.up[0] * b, s.fwd[1] + s.right[1] * a - s.up[1] * b, s.fwd[2] + s.right[2] * a - s.up[2] * b];
  const n = Math.hypot(d[0], d[1], d[2]) || 1;
  return { ro: s.eye, rd: [d[0] / n, d[1] / n, d[2] / n] };
}

/**
 * The part of the disc a shot's tile (x0, y0, w by h px) shows (D381): the square round where its rays cross the disc
 * (within `zd` of the plane and `rMax` of the middle) and the fewest light-years a pixel spans there. Null when the
 * tile shows none of the disc.
 */
export function discFootprint(s: GalaxyShot, x0: number, y0: number, w: number, h: number, zd: number, rMax: number): { x: number; y: number; side: number; foot: number } | null {
  let xa = Infinity, ya = Infinity, xb = -Infinity, yb = -Infinity, foot = Infinity;
  const N = 10;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const { ro, rd } = rayAt(s, x0 + (w * i) / N, y0 + (h * j) / N);
    let t0 = 0, t1 = Infinity;
    if (Math.abs(rd[2]) > 1e-9) { const a = (-zd - ro[2]) / rd[2], b = (zd - ro[2]) / rd[2]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    else if (Math.abs(ro[2]) > zd) continue;
    const A = rd[0] * rd[0] + rd[1] * rd[1], B = ro[0] * rd[0] + ro[1] * rd[1], C = ro[0] * ro[0] + ro[1] * ro[1] - rMax * rMax;
    if (A > 1e-12) { const q = B * B - A * C; if (q < 0) continue; const r = Math.sqrt(q); t0 = Math.max(t0, (-B - r) / A); t1 = Math.min(t1, (-B + r) / A); }
    else if (C > 0) continue;
    if (!(t1 > t0)) continue;
    for (const t of [t0, t1]) {
      const x = ro[0] + rd[0] * t, y = ro[1] + rd[1] * t;
      xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y);
    }
    foot = Math.min(foot, s.ortho[0] > 0.5 ? 1 / s.ortho[3] : t0 / s.focal);
  }
  if (!Number.isFinite(xa)) return null;
  // (The rays sampled miss a little between them.)
  const side = Math.max(xb - xa, yb - ya) * 1.06 + 1;
  return { x: (xa + xb) / 2 - side / 2, y: (ya + yb) / 2 - side / 2, side, foot: Math.max(foot, 0.25) };
}

/**
 * The close map a shot's tile wants (D381): its square and texel, `room` times the part in view; or null when the
 * whole galaxy's map (of texel `whole`) is nearly as fine.
 */
export function closeWanted(s: GalaxyShot, x0: number, y0: number, w: number, h: number, q: VolumeParams, whole: number, room = 1): { rect: [number, number, number]; texel: number } | null {
  const f = discFootprint(s, x0, y0, w, h, q.h[0] * 3, q.rMax);
  if (!f) return null;
  const texel = Math.max(f.foot * 0.75, (f.side * room) / CLOSE_SIZE);
  if (texel * CLOSE_GAIN > whole) return null;
  const side = texel * CLOSE_SIZE, cx = f.x + f.side / 2, cy = f.y + f.side / 2;
  return { rect: [cx - side / 2, cy - side / 2, side], texel };
}

/** Whether a close map holds a wanted one: the same part of the disc or more, and nearly as fine. */
const closeHolds = (c: Painted, want: { rect: [number, number, number]; texel: number }): boolean =>
  c.texel <= want.texel * 1.5 && c.rect[0] <= want.rect[0] + want.texel && c.rect[1] <= want.rect[1] + want.texel
  && c.rect[0] + c.rect[2] >= want.rect[0] + want.rect[2] - want.texel && c.rect[1] + c.rect[2] >= want.rect[1] + want.rect[2] - want.texel;

/** What a galaxy's look in three dimensions depends on: its shape (not its star systems). */
export const volumeKey = (g: GalaxySettings): string => galaxyShapeKey(g);
/** The seed of a galaxy's clouds and stars (as its flat picture's). */
const seedOf = (g: GalaxySettings): number => (g.kind === 'milkyway' ? 11 : g.seed + 11);

interface Prog { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
/** A set of targets for taking samples of one picture (or one tile of it). */
interface Accumulator { sample: Target; acc: [Target, Target]; out: Target | null; n: number; cur: number; key: string }
/** A picture's small copy: its samples, its glow, and the exposure its light calls for (read back without waiting). */
interface Small { acc: Accumulator; glow: Target; tmp: Target; key: string; exposure: number; metered: number; fence: WebGLSync | null; pbo: WebGLBuffer | null; pending: string; blurred: number; got: number }

/**
 * A face-on map on the card: the whole galaxy's, or a close one of a square of its disc (D381): its texels across, the
 * square (corner x, y and side, light-years), its texel, and the rows painted so far (then its clouds laid on).
 */
interface Painted { tex: WebGLTexture; fb: WebGLFramebuffer; size: number; rect: [number, number, number]; texel: number; rows: number; done: boolean }
/** A close map, and which galaxy's it is. */
interface CloseMap extends Painted { key: string; id: number }
/** A galaxy made ready on the card: its maps (painted in strips, then its clouds laid on) and its stars. */
interface Prepared {
  key: string; size: number; tex: WebGLTexture; fb: WebGLFramebuffer; texel: number; rect: [number, number, number];
  model: GalaxyModel; params: VolumeParams; seed: number;
  /** Rows of the maps painted so far; then whether the clouds are laid on and the smaller copies made. */
  rows: number; done: boolean;
  stars: WebGLVertexArrayObject; starBuf: WebGLBuffer; starCount: number;
}

/** What the Galaxy Studio's picture shows (D386). */
export interface DesignFrame {
  canvas: OffscreenCanvas;
  /** The 3D's samples gathered (0 while moving); whether the picture rests, sharp. */
  samples: number; done: boolean;
  /** The draft shown while moving and until the 3D is cleaner, and how far the 3D has taken over from it (0 to 1). */
  draft: 'quick' | 'low'; shown: number;
  /** Whether the full maps are painted (else the draft maps); whether the canvas holds a new picture (else as before). */
  full: boolean; fresh: boolean;
}
/** The quick picture's parts: its light, its small copy's (its glow drawn from it), and the exposure that calls for. */
interface QuickParts {
  light: Target | null; small: Target | null; glow: Target | null; tmp: Target | null; exposure: number;
  /** What it shows (the studio's), the shot it was drawn in, whether at rest (full size, with the far galaxies); how many times drawn, and at which the glow was blurred. */
  for: string; shot: GalaxyShot | null; whole: boolean; drawn: number; blurred: number;
}
const quickParts = (): QuickParts => ({ light: null, small: null, glow: null, tmp: null, exposure: 1, for: '', shot: null, whole: false, drawn: 0, blurred: -1 });
/** Waits for the card to finish what it was given (reading one pixel of a float target). */
function waitFor(gl: WebGL2RenderingContext, fb: WebGLFramebuffer): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
/** The quick picture's steps along a ray near edge on (D386; the 3D's working view takes 40). */
const QUICK_STEPS = 16;
const thickShares = new WeakMap<VolumeParams, number>();
/**
 * The thick disc's light within the space the 3D's rays cross (it fades out before the top and bottom, D382), as a
 * share of all of it: the quick picture sums its layer through its whole height.
 */
export function thickShare(q: VolumeParams): number {
  let v = thickShares.get(q);
  if (v === undefined) {
    const h = q.thick[1], N = 400;
    v = 0;
    for (let i = 0; i < N; i++) {
      const z = ((i + 0.5) / N) * q.zMax, e = Math.exp((-2 * z) / h);
      const x = Math.min(1, Math.max(0, (z / q.zMax - 0.55) / 0.45)), fade = 1 - x * x * (3 - 2 * x);
      v += ((4 * e) / ((1 + e) * (1 + e)) / (2 * h)) * fade * (q.zMax / N) * 2;
    }
    thickShares.set(q, v);
  }
  return v;
}

const halton = (i: number, b: number): number => {
  let f = 1, r = 0;
  for (let n = i; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); }
  return r;
};

export class GalaxyVolume {
  readonly canvas: OffscreenCanvas;
  /** Whether the card is drawn by the processor (no graphics card): 2b's computer test will time it instead (D386). */
  readonly soft: boolean;
  private gl: WebGL2RenderingContext;
  private prog: Record<'map' | 'cloud' | 'volume' | 'stars' | 'accum' | 'down' | 'blur' | 'display', Prog>;
  private noise: WebGLTexture;
  private empty: WebGLVertexArrayObject;
  private cloudVao: WebGLVertexArrayObject;
  private cloudBuf: WebGLBuffer;
  private prepared: Prepared | null = null;
  /** Close maps (D381): the working view's (the one in use, and the next being painted), a render's, a still's. */
  private closes: { work: CloseMap | null; next: CloseMap | null; render: CloseMap | null; still: CloseMap | null } = { work: null, next: null, render: null, still: null };
  private closeIds = 0;
  private aniso: { key: number; most: number } | null;
  private lost = false;
  /** The working view: what it shows, when that last changed, its samples (at rest and moving), its small copy. */
  private work: { key: string; changed: number; accs: Accumulator[]; small: Small | null; last: number; busy: boolean; pace: number; slow: number; level: number } = { key: '', changed: 0, accs: [], small: null, last: 0, busy: false, pace: 0, slow: 0, level: 0 };
  /** Rows of the maps painted in one go (so that no draw keeps the card busy long). */
  private stripRows = 128;

  constructor() {
    this.canvas = new OffscreenCanvas(1, 1);
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are not available');
    gl.getExtension('OES_texture_float_linear');
    // (Maps read at a slant: sharp across the way the ray goes, smooth along it, D381. Not where the card is drawn by
    // the processor, for which it is many times slower.)
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    // (Drawn by the processor, D386: the Galaxy Studio shows the quick picture while things move.)
    this.soft = /swiftshader|llvmpipe|software/i.test(renderer);
    this.aniso = aniso && !this.soft ? { key: aniso.TEXTURE_MAX_ANISOTROPY_EXT, most: Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) } : null;
    this.gl = gl;
    this.canvas.addEventListener?.('webglcontextlost', () => { this.lost = true; });
    const make = (vs: string, fs: string, name: string): Prog => this.program(vs, fs, name);
    this.prog = {
      map: make(GLSL.FULLSCREEN_VS, GLSL.MAP_FS, 'map'),
      cloud: make(GLSL.CLOUD_VS, GLSL.CLOUD_FS, 'cloud'),
      volume: make(GLSL.FULLSCREEN_VS, GLSL.VOLUME_FS, 'volume'),
      stars: make(GLSL.STARS_VS, GLSL.STARS_FS, 'stars'),
      accum: make(GLSL.FULLSCREEN_VS, GLSL.ACCUM_FS, 'accum'),
      down: make(GLSL.FULLSCREEN_VS, GLSL.DOWN_FS, 'down'),
      blur: make(GLSL.FULLSCREEN_VS, GLSL.BLUR_FS, 'blur'),
      display: make(GLSL.FULLSCREEN_VS, GLSL.DISPLAY_FS, 'display'),
    };
    this.empty = gl.createVertexArray()!;
    // The block of noise that makes the dust clumpy (tiling in every direction).
    const N = 64;
    this.noise = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, N, N, N, 0, gl.RG, gl.UNSIGNED_BYTE, noiseVolume(N, 5));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    // The clouds: a quad drawn once for each.
    this.cloudVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.cloudVao);
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const cp = this.prog.cloud.p;
    const aCorner = gl.getAttribLocation(cp, 'a_corner');
    gl.enableVertexAttribArray(aCorner);
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 8, 0);
    this.cloudBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuf);
    const aCloud = gl.getAttribLocation(cp, 'a_cloud'), aMore = gl.getAttribLocation(cp, 'a_more');
    gl.enableVertexAttribArray(aCloud);
    gl.vertexAttribPointer(aCloud, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(aCloud, 1);
    gl.enableVertexAttribArray(aMore);
    gl.vertexAttribPointer(aMore, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(aMore, 1);
    gl.bindVertexArray(null);
  }

  /** A program of the card's, from its two shaders (an error says which failed). */
  private program(vs: string, fs: string, name: string): Prog {
    const gl = this.gl;
    const shader = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`galaxy ${name} shader: ${gl.getShaderInfoLog(sh)}`);
      return sh;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`galaxy ${name} program: ${gl.getProgramInfoLog(p)}`);
    const locs = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n)); return locs.get(n)!; } };
  }
  /** The quick picture's program and the one laying a picture over another (D386), made when first wanted. */
  private extra: { quick: Prog; copy: Prog } | null = null;
  private extras(): { quick: Prog; copy: Prog } {
    return this.extra ??= { quick: this.program(GLSL.FULLSCREEN_VS, GLSL.QUICK_FS, 'quick'), copy: this.program(GLSL.FULLSCREEN_VS, GLSL.COPY_FS, 'copy') };
  }

  /** Whether the card can still draw (it can lose its context, for instance when the computer sleeps). */
  get ok(): boolean { return !this.lost && !this.gl.isContextLost(); }

  private target(w: number, h: number, format: number, filter: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('galaxy target incomplete');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w, h };
  }
  private free(t: Target | null): void {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fb);
  }
  private accumulator(w: number, h: number, out: boolean): Accumulator {
    const gl = this.gl;
    return {
      sample: this.target(w, h, gl.RGBA16F, gl.NEAREST),
      acc: [this.target(w, h, gl.RGBA32F, gl.NEAREST), this.target(w, h, gl.RGBA32F, gl.NEAREST)],
      out: out ? this.target(w, h, gl.RGBA8, gl.NEAREST) : null,
      n: 0, cur: 0, key: '',
    };
  }
  private freeAccumulator(a: Accumulator | null): void {
    if (!a) return;
    this.free(a.sample); this.free(a.acc[0]); this.free(a.acc[1]); this.free(a.out);
  }
  /** The mean of an accumulator's samples so far. */
  private mean(a: Accumulator): Target { return a.acc[a.cur]; }

  /**
   * Makes a galaxy ready on the card, a strip of its maps at a time: true once it is. `size`: its maps' texels across
   * (a larger one made before serves too).
   */
  private prepare(g: GalaxySettings, size: number, strips = 1): Prepared | null {
    const key = volumeKey(g);
    let p = this.prepared;
    if (p && (p.key !== key || p.size < size)) {
      // (Another galaxy, or finer maps wanted: the card holds one galaxy's at a time.)
      this.freePrepared(p);
      // (Close maps are of one galaxy too: D381.)
      if (p.key !== key) this.freeCloses();
      p = this.prepared = null;
    }
    if (!p) {
      p = this.prepared = this.makePrepared(g, size, STAR_COUNT);
      if (!p) return null;
    }
    if (p.done) return p;
    this.paint(p, p, strips * this.stripRows);
    return p.done ? p : null;
  }

  /** A galaxy's maps on the card, to paint (`size` texels across), and its single stars (`stars` of them; none: 0). */
  private makePrepared(g: GalaxySettings, size: number, stars: number): Prepared | null {
    const gl = this.gl, key = volumeKey(g);
    const model = galaxyModel(g), seed = seedOf(g), params = volumeParams(model, DEFAULT_APPEARANCE);
    const levels = Math.floor(Math.log2(size)) + 1;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.key, this.aniso.most);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // The single stars.
    const data = stars > 0 ? starData(model, seed, stars) : new Float32Array(6);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const starBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const sp = this.prog.stars.p, aPos = gl.getAttribLocation(sp, 'a_pos'), aCol = gl.getAttribLocation(sp, 'a_col');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);
    if (gl.getError() !== gl.NO_ERROR) { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); gl.deleteBuffer(starBuf); gl.deleteVertexArray(vao); return null; }
    return { key, size, tex, fb, texel: (2 * params.E) / size, rect: [-params.E, -params.E, 2 * params.E], model, params, seed, rows: 0, done: false, stars: vao, starBuf, starCount: stars };
  }
  private freePrepared(p: Prepared | null): void {
    if (!p) return;
    const gl = this.gl;
    gl.deleteTexture(p.tex); gl.deleteFramebuffer(p.fb); gl.deleteBuffer(p.starBuf); gl.deleteVertexArray(p.stars);
  }

  /** Paints up to `rows` rows more of a face-on map (the whole galaxy's or a close one), a strip at most in one go; then lays its clouds on. */
  private paint(p: Prepared, into: Painted, rows: number): void {
    const gl = this.gl, end = Math.min(into.size, into.rows + rows);
    while (into.rows < end) {
      const y1 = Math.min(end, into.rows + this.stripRows);
      this.paintStrip(p, into, into.rows, y1);
      into.rows = y1;
    }
    if (into.rows >= into.size && !into.done) {
      this.layClouds(p, into);
      gl.bindTexture(gl.TEXTURE_2D, into.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      into.done = true;
    }
  }

  /** A close map of a square of a galaxy's disc (D381), to paint. */
  private closeMap(p: Prepared, rect: [number, number, number], size: number): CloseMap | null {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(size)) + 1, gl.RGBA16F, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.key, this.aniso.most);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (gl.getError() !== gl.NO_ERROR) { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); return null; }
    return { tex, fb, size, rect, texel: rect[2] / size, rows: 0, done: false, key: p.key, id: ++this.closeIds };
  }
  private freeClose(c: CloseMap | null): void {
    if (!c) return;
    this.gl.deleteTexture(c.tex);
    this.gl.deleteFramebuffer(c.fb);
  }
  private freeCloses(): void {
    for (const c of Object.values(this.closes)) this.freeClose(c);
    this.closes = { work: null, next: null, render: null, still: null };
  }

  /**
   * The working view's close map (D381): the one to draw with now (painted), if any. While the view rests, one for what
   * it shows now is painted a few strips a frame when the one in use does not hold it (fewer rows on a card too slow
   * for the view's size, `level`); then it is used instead.
   */
  private workClose(p: Prepared, s: GalaxyShot, moving: boolean, level: number): CloseMap | null {
    const c = this.closes;
    const want = closeWanted(s, 0, 0, s.width, s.height, p.params, p.texel, CLOSE_ROOM);
    if (!want || (c.work && closeHolds(c.work, want))) {
      // (One being painted for a view left before it was done: let go, or the view would never rest.)
      if (c.next) { this.freeClose(c.next); c.next = null; }
      return want ? c.work : null;
    }
    if (!moving) {
      if (c.next && !closeHolds(c.next, want)) { this.freeClose(c.next); c.next = null; }
      c.next ??= this.closeMap(p, want.rect, CLOSE_SIZE);
      if (c.next) {
        this.paint(p, c.next, (2 * this.stripRows) >> level);
        if (c.next.done) { this.freeClose(c.work); c.work = c.next; c.next = null; return c.work; }
      }
    }
    // (Until then the one before, where it reaches.)
    return c.work;
  }

  /** A render's close map for a tile (D381), painted at once (with pauses): null where the whole galaxy's map will do. */
  private async renderClose(p: Prepared, s: GalaxyShot, x0: number, y0: number, w: number, h: number, pause: () => Promise<void>, check: () => void): Promise<CloseMap | null> {
    const want = closeWanted(s, x0, y0, w, h, p.params, p.texel);
    if (!want) return null;
    const c = this.closes;
    if (c.render && c.render.done && closeHolds(c.render, want)) return c.render;
    this.freeClose(c.render);
    c.render = this.closeMap(p, want.rect, CLOSE_SIZE);
    if (!c.render) return null;
    while (!c.render.done) { check(); this.paint(p, c.render, 2 * this.stripRows); await pause(); }
    return c.render;
  }

  /** Paints rows y0..y1 of a galaxy's face-on maps (the whole galaxy's or a close one's). */
  private paintStrip(p: Prepared, into: Painted, y0: number, y1: number): void {
    const gl = this.gl, P = this.prog.map, m = p.model, q = p.params;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.size, into.size);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, y0, into.size, y1 - y0);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    const arms = armUniforms(m), cot = streakWinding(m);
    gl.uniform2f(P.u('u_size'), into.size, into.size);
    gl.uniform4f(P.u('u_rect'), into.rect[0], into.rect[1], into.rect[2], 0);
    gl.uniform1f(P.u('u_E'), q.E); gl.uniform1f(P.u('u_R'), q.R); gl.uniform1f(P.u('u_S'), q.S); gl.uniform1f(P.u('u_px'), into.texel);
    gl.uniform1f(P.u('u_bulge'), m.bulge); gl.uniform1f(P.u('u_disc'), m.disc); gl.uniform1f(P.u('u_inner'), innerOf(m));
    gl.uniform1i(P.u('u_nArms'), arms.n);
    gl.uniform4fv(P.u('u_armA[0]'), arms.a); gl.uniform4fv(P.u('u_armB[0]'), arms.b);
    gl.uniform4f(P.u('u_bar'), q.bar[0], q.bar[1], q.bar[2], q.bar[3]);
    gl.uniform2f(P.u('u_cot'), cot[0], cot[1]);
    gl.uniform1ui(P.u('u_seed'), p.seed);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Lays a galaxy's glowing clouds and young clusters onto its maps (the whole galaxy's or a close one's). */
  private layClouds(p: Prepared, into: Painted): void {
    const gl = this.gl, P = this.prog.cloud;
    const data = cloudData(p.model, p.seed);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.size, into.size);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.blendEquation(gl.FUNC_ADD);
    gl.useProgram(P.p);
    gl.uniform1f(P.u('u_E'), p.params.E); gl.uniform1f(P.u('u_px'), into.texel);
    gl.uniform4f(P.u('u_rect'), into.rect[0], into.rect[1], into.rect[2], 0);
    gl.uniform1ui(P.u('u_seed'), p.seed);
    gl.bindVertexArray(this.cloudVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / 6);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** The camera's uniforms, for a tile at (x0, y0) of w by h of the shot. */
  private camera(P: Prog, s: GalaxyShot, x0: number, y0: number, w: number, h: number, jitter: [number, number]): void {
    const gl = this.gl;
    gl.uniform2f(P.u('u_tile'), w, h);
    gl.uniform2f(P.u('u_offset'), x0, y0);
    gl.uniform2f(P.u('u_jitter'), jitter[0], jitter[1]);
    gl.uniform3fv(P.u('u_eye'), s.eye); gl.uniform3fv(P.u('u_right'), s.right); gl.uniform3fv(P.u('u_up'), s.up); gl.uniform3fv(P.u('u_fwd'), s.fwd);
    gl.uniform1f(P.u('u_focal'), s.focal);
    gl.uniform2f(P.u('u_centre'), s.centre[0], s.centre[1]);
    gl.uniform2f(P.u('u_rot'), s.rot[0], s.rot[1]);
    gl.uniform4fv(P.u('u_ortho'), s.ortho);
  }
  /** The galaxy's uniforms shared by the volume and the stars. */
  private galaxy(P: Prog, p: Prepared, look: GalaxyAppearance, close: Painted | null = null): void {
    const gl = this.gl, q = p.params;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, close?.done ? close.tex : p.tex);
    gl.uniform1i(P.u('u_map'), 0); gl.uniform1i(P.u('u_noise'), 1); gl.uniform1i(P.u('u_close'), 2);
    if (close?.done) gl.uniform4f(P.u('u_closeAt'), close.rect[0], close.rect[1], close.rect[2], close.texel);
    else gl.uniform4f(P.u('u_closeAt'), 0, 0, 0, 0);
    gl.uniform1f(P.u('u_E'), q.E); gl.uniform1f(P.u('u_R'), q.R); gl.uniform1f(P.u('u_texel'), p.texel);
    gl.uniform4fv(P.u('u_h'), q.h);
    gl.uniform4f(P.u('u_dust'), q.dust[0] * look.dust, q.dust[1], q.dust[2], q.dust[3]);
    gl.uniform3fv(P.u('u_kappa'), q.kappa);
  }

  /** The galaxy's parts as the volume and the quick picture take them: its middle, discs, halo, colours and gains. */
  private body(P: Prog, q: VolumeParams, look: GalaxyAppearance): void {
    const gl = this.gl;
    gl.uniform1f(P.u('u_Zmax'), q.zMax); gl.uniform1f(P.u('u_Rmax'), q.rMax);
    gl.uniform4fv(P.u('u_thick'), [q.thick[0], q.thick[1], q.thick[2] * look.core, q.thick[3]]);
    gl.uniform4fv(P.u('u_disc'), q.disc);
    gl.uniform4fv(P.u('u_bulge'), q.bulge);
    gl.uniform4fv(P.u('u_bar'), q.bar);
    gl.uniform4fv(P.u('u_barI'), q.barI);
    const c = q.colours;
    gl.uniform3fv(P.u('u_cOld'), c.old); gl.uniform3fv(P.u('u_cOldOut'), c.oldOut); gl.uniform3fv(P.u('u_cYoung'), c.young); gl.uniform3fv(P.u('u_cHii'), c.hii);
    gl.uniform3fv(P.u('u_cBulge'), c.bulge); gl.uniform3fv(P.u('u_cBar'), c.bar); gl.uniform3fv(P.u('u_cCore'), c.core); gl.uniform3fv(P.u('u_cHalo'), c.halo);
    gl.uniform4f(P.u('u_gain'), look.young, look.gas, 1, look.core);
  }

  /**
   * One sample of a shot's tile (x0, y0, w by h) into an accumulator: the volume, then the stars over it, then into
   * the running mean.
   */
  private sample(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, a: Accumulator, x0: number, y0: number, detail: GalaxyDetail, background: boolean, close: Painted | null = null): void {
    const gl = this.gl, q = p.params, w = a.sample.w, h = a.sample.h;
    const i = a.n + 1, jitter: [number, number] = [halton(i, 2), halton(i, 3)];
    // The volume.
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.sample.fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    let P = this.prog.volume;
    gl.useProgram(P.p);
    this.camera(P, s, x0, y0, w, h, jitter);
    this.galaxy(P, p, look, close);
    this.body(P, q, look);
    gl.uniform1f(P.u('u_detail'), detail === 'render' ? 1 : 0);
    gl.uniform1i(P.u('u_steps'), DETAIL[detail].steps);
    gl.uniform1ui(P.u('u_sample'), i);
    gl.uniform1f(P.u('u_bg'), background ? look.background : 0);
    // (Single stars in the plane, D381: each class a 4.5 % share of the disc's light, the brightest a star to 400
    // light-years' cell; the disc's brightness at the Sun's distance.)
    gl.uniform4f(P.u('u_plane'), 0.045, 400 * q.S, Math.exp((-0.43 * q.R) / q.disc[0]), look.stars);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // The stars, added over it.
    if (look.stars > 0 && p.starCount > 0) {
      P = this.prog.stars;
      gl.useProgram(P.p);
      this.camera(P, s, x0, y0, w, h, jitter);
      this.galaxy(P, p, look);
      gl.uniform1f(P.u('u_psf'), 0.62);
      gl.uniform1f(P.u('u_flux'), look.stars);
      gl.uniform1f(P.u('u_detail'), detail === 'render' ? 1 : 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(p.stars);
      gl.drawArrays(gl.POINTS, 0, p.starCount);
      gl.disable(gl.BLEND);
    }
    // Into the running mean.
    const src = a.acc[a.cur], dst = a.acc[1 - a.cur];
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    P = this.prog.accum;
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, a.sample.tex);
    gl.uniform1i(P.u('u_prev'), 0); gl.uniform1i(P.u('u_sample'), 1);
    gl.uniform1f(P.u('u_n'), i);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    a.cur = 1 - a.cur;
    a.n = i;
  }

  /** The glow round bright parts, from the small picture's light: blurred twice each way. */
  private blurGlow(src: Target, out: Target, tmp: Target): void {
    const gl = this.gl, P = this.prog.blur;
    gl.useProgram(P.p);
    gl.bindVertexArray(this.empty);
    gl.disable(gl.BLEND);
    gl.uniform1i(P.u('u_src'), 0);
    gl.activeTexture(gl.TEXTURE0);
    let from = src;
    for (let pass = 0; pass < 2; pass++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb); gl.viewport(0, 0, tmp.w, tmp.h);
      gl.bindTexture(gl.TEXTURE_2D, from.tex);
      gl.uniform2f(P.u('u_dir'), (pass + 1) / from.w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h);
      gl.bindTexture(gl.TEXTURE_2D, tmp.tex);
      gl.uniform2f(P.u('u_dir'), 0, (pass + 1) / tmp.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      from = out;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** From an accumulator's light to a picture, into `fb` (null: the canvas). */
  private display(src: Target, glow: Target | null, look: GalaxyAppearance, exposure: number, s: GalaxyShot, x0: number, y0: number, alpha: boolean, fb: WebGLFramebuffer | null, seed: number): void {
    const gl = this.gl, P = this.prog.display, w = src.w, h = src.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glow ? glow.tex : src.tex);
    gl.uniform1i(P.u('u_acc'), 0); gl.uniform1i(P.u('u_glow'), 1);
    gl.uniform2f(P.u('u_tile'), w, h); gl.uniform2f(P.u('u_offset'), x0, y0); gl.uniform2f(P.u('u_size'), s.width, s.height);
    gl.uniform1f(P.u('u_exposure'), look.exposure * exposure);
    gl.uniform1f(P.u('u_glowAmount'), glow ? look.glow * GLOW : 0);
    gl.uniform1f(P.u('u_grain'), GRAIN);
    gl.uniform1f(P.u('u_sat'), SATURATION);
    gl.uniform2f(P.u('u_stretch'), STRETCH[0], STRETCH[1]);
    gl.uniform1i(P.u('u_alpha'), alpha ? 1 : 0);
    gl.uniform1ui(P.u('u_seed'), seed);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** A small copy of a shot (for its glow and its exposure). */
  private small(s: GalaxyShot): GalaxyShot { return scaledShot(s, SMALL_SIZE / Math.max(s.width, s.height)); }
  private smallCopy(w: number, h: number): Small {
    const gl = this.gl;
    return { acc: this.accumulator(w, h, false), glow: this.target(w, h, gl.RGBA16F, gl.LINEAR), tmp: this.target(w, h, gl.RGBA16F, gl.LINEAR), key: '', exposure: 1, metered: 0, fence: null, pbo: null, pending: '', blurred: -1, got: 0 };
  }
  private freeSmall(sm: Small | null): void {
    if (!sm) return;
    this.freeAccumulator(sm.acc); this.free(sm.glow); this.free(sm.tmp);
    if (sm.fence) this.gl.deleteSync(sm.fence);
    if (sm.pbo) this.gl.deleteBuffer(sm.pbo);
  }
  /** Asks the card for the small copy's light, to read once it is there (without waiting for it). */
  private meterStart(sm: Small): void {
    const gl = this.gl, t = this.mean(sm.acc);
    sm.pbo ??= gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, sm.pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, t.w * t.h * 16, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    sm.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    sm.pending = sm.key;
    gl.flush();
  }
  /** The small copy's light, once the card has it: the exposure it calls for. */
  private meterPoll(sm: Small): void {
    const gl = this.gl;
    if (!sm.fence) return;
    const st = gl.clientWaitSync(sm.fence, 0, 0);
    if (st === gl.TIMEOUT_EXPIRED) return;
    gl.deleteSync(sm.fence);
    sm.fence = null;
    if (st === gl.WAIT_FAILED || sm.pending !== sm.key) return;
    const t = this.mean(sm.acc), data = new Float32Array(t.w * t.h * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, sm.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    sm.exposure = meterLight(data);
    sm.got++;
  }

  /**
   * The galaxy seen in a view while working, on this object's canvas (until the next call), or null while it is not
   * ready yet. Each call adds a sample while the view is still (and paints a strip of the maps first, while they are
   * being made); `done` once it has enough. Moving, it is drawn at half the pixels, for speed. `k`: device pixels to
   * one of the view's; `alpha`: its light as its opacity.
   */
  view(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, alpha: boolean, now = performance.now()): { canvas: OffscreenCanvas; samples: number; done: boolean; close: number } | null {
    if (!this.ok) return null;
    const wk = this.work;
    const p = this.prepare(g, DETAIL.work.map, 2);
    if (!p) { wk.busy = false; return null; }
    // (The key of what its light shows: any change starts the samples again. Brightness and glow act on the picture
    // alone, so the light gathered is kept: D386.)
    const full = shotOf(view, k);
    const key = `${p.key}|${p.size}|${shotKey(full)}|${lightKey(look)}|${alpha ? 1 : 0}`;
    const moving = this.pace(key, now);
    const cap = Math.min(1, Math.sqrt(4.2e6 / (full.width * full.height)));
    const shot = scaledShot(full, moving ? cap * 0.5 * Math.min(1, PACE_LEVELS[wk.level] * 1.4) : cap * PACE_LEVELS[wk.level]);
    // Close in, a close map (D381): a new one starts the samples again.
    const close = this.workClose(p, full, moving, wk.level);
    const acc = this.workAcc(shot, `${key}|${close?.id ?? 0}`);
    const max = DETAIL.work.samples;
    if (acc.n < (moving ? 1 : max)) this.sample(p, look, shot, acc, 0, 0, 'work', !alpha, close);
    const sm = this.smallStep(p, look, full, key);
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(this.mean(acc), look.glow > 0 ? sm.glow : null, look, sm.exposure, shot, 0, 0, alpha, null, 7);
    const done = !moving && acc.n >= max && this.smallDone(sm) && !this.closes.next;
    wk.busy = !done;
    return { canvas: this.canvas, samples: acc.n, done, close: close?.texel ?? 0 };
  }

  /**
   * The working view's pace (D381): whether it is moving (what it shows changed within the last moment, `key` naming
   * that) and, on a card too slow for its size (frames far apart three times running while resting), the resting view
   * made with fewer pixels, so that the map still answers at once. Only frames asked for at once count, while the view
   * is still being drawn, however far apart: without a graphics card they are seconds apart. A pause after it was done
   * is not the card's.
   */
  private pace(key: string, now: number, hold = MOVING_MS): boolean {
    const wk = this.work;
    if (key !== wk.key) {
      // (A new view after a card too slow for the last: one level finer again, to see whether it keeps up now.)
      if (now - wk.changed > hold && wk.level > 0 && wk.pace < 45) wk.level--;
      wk.key = key; wk.changed = now;
    }
    const moving = now - wk.changed < hold;
    const gap = now - wk.last;
    wk.last = now;
    if (wk.busy) wk.pace = wk.pace * 0.7 + Math.min(gap, 2000) * 0.3;
    if (!moving && wk.busy) {
      wk.slow = gap > 150 ? wk.slow + 1 : 0;
      if (wk.slow >= 3 && wk.level < PACE_LEVELS.length - 1) { wk.level++; wk.slow = 0; }
    }
    return moving;
  }
  /** The working view's samples for a shot's size (two sizes kept: resting and moving), started again for a new `key`. */
  private workAcc(shot: GalaxyShot, key: string): Accumulator {
    const wk = this.work;
    let acc = wk.accs.find((a) => a.sample.w === shot.width && a.sample.h === shot.height);
    if (!acc) {
      acc = this.accumulator(shot.width, shot.height, false);
      wk.accs.unshift(acc);
      for (const old of wk.accs.splice(2)) this.freeAccumulator(old);
    }
    if (acc.key !== key) { acc.key = key; acc.n = 0; }
    return acc;
  }
  /**
   * The working view's small copy, a sample more: its glow (blurred again whenever it has more light, or the glow is
   * turned on: D386), and the exposure it calls for (read back a frame or two later). `key`: what its light shows.
   */
  private smallStep(p: Prepared, look: GalaxyAppearance, full: GalaxyShot, key: string, more = true): Small {
    const wk = this.work;
    const ss = this.small(full);
    if (!wk.small || wk.small.acc.sample.w !== ss.width || wk.small.acc.sample.h !== ss.height) { this.freeSmall(wk.small); wk.small = this.smallCopy(ss.width, ss.height); }
    const sm = wk.small;
    this.meterPoll(sm);
    if (sm.key !== key) { sm.key = key; sm.acc.n = 0; sm.metered = 0; sm.blurred = -1; sm.got = 0; }
    if (more && sm.acc.n < SMALL_SAMPLES) this.sample(p, look, ss, sm.acc, 0, 0, 'work', false);
    if (look.glow > 0 && sm.blurred !== sm.acc.n) { this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp); sm.blurred = sm.acc.n; }
    const want = sm.acc.n >= 8 ? 8 : 1;
    if (!sm.fence && sm.metered < want) { this.meterStart(sm); sm.metered = want; }
    return sm;
  }
  private smallDone(sm: Small): boolean { return sm.acc.n >= SMALL_SAMPLES && sm.metered >= 8 && !sm.fence; }

  /**
   * The Galaxy Studio's picture (D386; the plan's step 2a), on this object's canvas until the next call, or null while
   * nothing can be shown yet. While a dial or the view moves, and until the 3D is cleaner, a draft: without a graphics
   * card the quick picture (`quick`: the face-on maps laid through the camera, the middle and the halo along each ray),
   * on a card the 3D at low detail (`low`: about 0.6 million pixels, scaled up). A new shape is drawn first from draft
   * maps of 512² (painted at once); at rest the full maps are painted a strip or two a frame, then the 3D gathers its
   * samples as the working view's, the draft staying until the 3D has five, then one cross-fade. Brightness and glow act
   * on the picture alone: nothing starts again. `draft` chooses the draft (tests; else by the card); `again`: the
   * picture is wanted even if it is what the last frame showed (a new canvas to copy it to).
   */
  design(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, now = performance.now(), o: { draft?: 'quick' | 'low'; again?: boolean } = {}): DesignFrame | null {
    if (!this.ok) return null;
    const gl = this.gl, wk = this.work, st = this.studio;
    if (o.again) st.drawn = '';
    const draft = o.draft ?? (this.soft ? 'quick' : 'low');
    const full = shotOf(view, k), shape = volumeKey(g);
    const key = `${shape}|${shotKey(full)}|${lightKey(look)}`;
    // (Moving until 0.3 s after the last change, or two and a half frames where frames are slower: a dial dragged on
    // a computer without a graphics card is not taken for one at rest between two of its frames.)
    if (now - st.last < 2000 && now - wk.changed < 2000) st.gap = st.gap * 0.6 + (now - st.last) * 0.4;
    st.last = now;
    const moving = this.pace(key, now, Math.max(DESIGN_MOVING_MS, Math.min(1500, st.gap * 2.5)));
    // (Without a graphics card the resting 3D is drawn with its fewest pixels: each of its samples keeps the studio
    // waiting for it, and a dial taken then answers only after it, until the next part draws in short slices. The quick
    // picture is drawn at full size at rest.)
    if (draft === 'quick') wk.level = PACE_LEVELS.length - 1;
    const cap = Math.min(1, Math.sqrt(QUICK_PIXELS / (full.width * full.height)));
    const whole = scaledShot(full, cap);
    // The draft's size: the quick picture while moving as large as it can be drawn in about 40 ms (from how long it took
    // before), at rest the whole picture's; the low 3D about 0.6 million pixels.
    const f = draft === 'low' ? Math.min(1, Math.sqrt(LOW_PIXELS / (whole.width * whole.height)))
      : !moving ? 1 : QUICK_SCALES.find((x) => (whole.width * whole.height * x * x * 1.1) / 1e6 * st.quickMs <= QUICK_BUDGET) ?? QUICK_SCALES[QUICK_SCALES.length - 1];
    // The maps: the full ones once painted (at rest, a strip or two a frame); until then, and while the shape moves, the
    // draft maps (for the quick picture, drawn small while moving, 256², a quarter of the time of 512²).
    let big = this.prepared && this.prepared.key === shape && this.prepared.done ? this.prepared : null;
    if (!big && !moving) big = this.prepare(g, DETAIL.work.map, draft === 'quick' ? 1 : 2);
    let dShot = scaledShot(whole, f);
    const maps = big ?? this.prepareDraft(g, draft === 'quick' ? DRAFT_MAP / 2 : DRAFT_MAP);
    if (!maps) { wk.busy = false; return null; }
    // Close in, a close map (D381), the quick picture's too: painted at rest, a new one starting the 3D again.
    const close = big ? this.workClose(big, full, moving, wk.level) : null;
    // The draft, drawn again only when what it shows changes (moving, at the size chosen then; at rest, at full size).
    const dKey = `${key}|${maps.size}|${draft === 'quick' ? close?.id ?? 0 : 0}`;
    let draftLight: Target, draftGlow: Target | null, draftExposure: number, drawnDraft: string;
    if (draft === 'quick') {
      const q = st.quick;
      if (q.for === dKey && (moving || q.whole) && q.light) dShot = q.shot!;
      else {
        const t0 = performance.now();
        this.quickPicture(maps, look, dShot, q, !moving, close);
        // (Its time per million pixels, the small copy's included: the read-back waits for both, the maps being painted before.)
        st.quickMs = st.quickMs * 0.6 + ((performance.now() - t0) / ((dShot.width * dShot.height * 1.1) / 1e6)) * 0.4;
        q.for = dKey; q.shot = dShot; q.whole = !moving; q.drawn++;
      }
      if (look.glow > 0 && q.blurred !== q.drawn) { this.blurGlow(q.small!, q.glow!, q.tmp!); q.blurred = q.drawn; }
      draftLight = q.light!; draftGlow = look.glow > 0 ? q.glow : null; draftExposure = q.exposure; drawnDraft = `q${q.drawn}`;
    } else {
      if (!st.low || st.low.sample.w !== dShot.width || st.low.sample.h !== dShot.height) { this.freeAccumulator(st.low); st.low = this.accumulator(dShot.width, dShot.height, false); }
      const low = st.low;
      if (low.key !== dKey) { low.key = dKey; low.n = 0; }
      if (low.n < 1) { this.sample(maps, look, dShot, low, 0, 0, 'work', true, null); st.lowDrawn++; }
      if (moving || !big) {
        // (Its exposure and glow from the small copy of what it shows; kept at rest, when the small copy is the 3D's.)
        const sm = this.smallStep(maps, look, full, dKey);
        st.lowExposure = sm.exposure;
      }
      draftLight = this.mean(low); draftGlow = look.glow > 0 && wk.small ? wk.small.glow : null; draftExposure = st.lowExposure;
      drawnDraft = `l${st.lowDrawn}|${wk.small?.blurred}`;
    }
    /** What a frame shows: when it is what the canvas holds already, the canvas is left as it is (`fresh` false). */
    const shows = (what: string): boolean => {
      const d = `${what}|${look.exposure}|${look.glow}`;
      if (d === st.drawn) return false;
      st.drawn = d;
      return true;
    };
    const fit = (s: GalaxyShot) => { if (this.canvas.width !== s.width || this.canvas.height !== s.height) { this.canvas.width = s.width; this.canvas.height = s.height; } };
    if (moving || !big) {
      const fresh = shows(`d|${drawnDraft}|${draftExposure}`);
      if (fresh) { fit(dShot); this.display(draftLight, draftGlow, look, draftExposure, dShot, 0, 0, false, null, 7); }
      wk.busy = true;
      return { canvas: this.canvas, samples: 0, done: false, draft, shown: 0, full: !!big, fresh };
    }
    // At rest: the 3D gathers light; the draft stays until it is cleaner, then one cross-fade (no samples meanwhile, so
    // that the fade is seen without a graphics card too).
    const shot = scaledShot(full, cap * PACE_LEVELS[wk.level]);
    const acc = this.workAcc(shot, `${key}|${close?.id ?? 0}`);
    const max = DETAIL.work.samples;
    // (Once a view has faded to the 3D, a close map painted later starts its samples again without the draft coming back.)
    if (st.fadeKey !== key && acc.n >= FADE_AT && wk.small?.key === `${key}|full` && wk.small.got > 0) { st.fadeKey = key; st.fadeFrom = now; }
    // (From the frame it starts in: no sample is taken in that one either, or without a graphics card the fade would be
    // over before the next frame.)
    const fade = st.fadeKey === key && acc.n >= Math.min(FADE_AT, max) ? Math.min(1, Math.max(0.02, (now - st.fadeFrom) / FADE_MS)) : 0;
    const fading = fade > 0 && fade < 1;
    if (!fading && acc.n < max) this.sample(big, look, shot, acc, 0, 0, 'work', true, close);
    const sm = this.smallStep(big, look, full, `${key}|full`, !fading);
    let fresh: boolean;
    if (fade >= 1) {
      fresh = shows(`s|${acc.key}|${acc.n}|${sm.exposure}|${sm.blurred}`);
      if (fresh) { fit(shot); this.display(this.mean(acc), look.glow > 0 ? sm.glow : null, look, sm.exposure, shot, 0, 0, false, null, 7); }
    } else if (fade > 0) {
      fresh = shows(`f|${fade}`);
      fit(whole);
      const t = st.sharp = this.sized(st.sharp, shot.width, shot.height, gl.RGBA8, gl.LINEAR);
      this.display(this.mean(acc), look.glow > 0 ? sm.glow : null, look, sm.exposure, shot, 0, 0, false, t.fb, 7);
      this.lay(t, whole, 1);
      const u = st.shown = this.sized(st.shown, dShot.width, dShot.height, gl.RGBA8, gl.LINEAR);
      this.display(draftLight, draftGlow, look, draftExposure, dShot, 0, 0, false, u.fb, 7);
      this.lay(u, whole, 1 - fade);
    } else {
      fresh = shows(`d|${drawnDraft}|${draftExposure}`);
      if (fresh) { fit(dShot); this.display(draftLight, draftGlow, look, draftExposure, dShot, 0, 0, false, null, 7); }
    }
    const done = fade >= 1 && acc.n >= max && this.smallDone(sm) && !this.closes.next;
    wk.busy = !done;
    return { canvas: this.canvas, samples: acc.n, done, draft, shown: fade, full: true, fresh };
  }
  /** The Galaxy Studio's own parts (D386): its draft maps, its quick picture, its low picture, its cross-fade. */
  private studio: {
    draftMaps: Prepared | null;
    quick: QuickParts; quickMs: number;
    low: Accumulator | null; lowExposure: number; lowDrawn: number;
    shown: Target | null; sharp: Target | null; fadeKey: string; fadeFrom: number; drawn: string;
    /** When the last frame was asked for, and the time between frames (ms). */
    last: number; gap: number;
  } = { draftMaps: null, quick: quickParts(), quickMs: 120, low: null, lowExposure: 1, lowDrawn: 0, shown: null, sharp: null, fadeKey: '', fadeFrom: 0, drawn: '', last: 0, gap: 16 };

  /** A target of this size kept (or made again at another). */
  private sized(t: Target | null, w: number, h: number, format: number, filter: number): Target {
    if (t && t.w === w && t.h === h) return t;
    this.free(t);
    return this.target(w, h, format, filter);
  }
  /** A picture laid over the canvas (the whole shot's size), scaled, as `share` of what is seen there. */
  private lay(src: Target, whole: GalaxyShot, share: number): void {
    const gl = this.gl, P = this.extras().copy;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, whole.width, whole.height);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(P.u('u_src'), 0);
    gl.uniform2f(P.u('u_size'), whole.width, whole.height);
    if (share < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, share); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
    else gl.disable(gl.BLEND);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  /**
   * A galaxy's draft maps (D386): `size`² (or finer ones made before), no single stars, painted at once; null if the
   * card cannot hold them. Without a graphics card it waits for them, so that the quick picture's time is its own.
   */
  private prepareDraft(g: GalaxySettings, size: number): Prepared | null {
    const st = this.studio, key = volumeKey(g);
    if (st.draftMaps && (st.draftMaps.key !== key || st.draftMaps.size < size)) { this.freePrepared(st.draftMaps); st.draftMaps = null; }
    st.draftMaps ??= this.makePrepared(g, size, 0);
    const d = st.draftMaps;
    if (!d) return null;
    if (!d.done) {
      this.paint(d, d, d.size);
      if (this.soft) waitFor(this.gl, d.fb);
    }
    return d.done ? d : null;
  }

  /** The quick picture's light in a shot (D386), into a target of its size; `background`: the far galaxies behind. */
  private drawQuick(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, into: Target, background: boolean, close: Painted | null): void {
    const gl = this.gl, P = this.extras().quick, q = p.params;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.w, into.h);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    this.camera(P, s, 0, 0, into.w, into.h, [0.5, 0.5]);
    this.galaxy(P, p, look, close);
    this.body(P, q, look);
    gl.uniform1f(P.u('u_bg'), background ? look.background : 0);
    gl.uniform4f(P.u('u_quick'), thickShare(q), QUICK_STEPS, DETAIL.work.steps, 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /**
   * The quick picture of a shot into its parts: its light, and its small copy's (for its glow and the exposure its light
   * calls for, read back at once: it is small and quick).
   */
  private quickPicture(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, qp: QuickParts, background = true, close: Painted | null = null): void {
    const gl = this.gl;
    qp.light = this.sized(qp.light, s.width, s.height, gl.RGBA16F, gl.NEAREST);
    this.drawQuick(p, look, s, qp.light, background, close);
    // (Its small copy as the 3D's; while moving (drawn without the far galaxies), smaller: its glow a little softer.)
    const ss = scaledShot(s, (background ? SMALL_SIZE : SMALL_SIZE * 0.66) / Math.max(s.width, s.height));
    qp.small = this.sized(qp.small, ss.width, ss.height, gl.RGBA16F, gl.LINEAR);
    qp.glow = this.sized(qp.glow, ss.width, ss.height, gl.RGBA16F, gl.LINEAR);
    qp.tmp = this.sized(qp.tmp, ss.width, ss.height, gl.RGBA16F, gl.LINEAR);
    this.drawQuick(p, look, ss, qp.small, false, close);
    const light = new Float32Array(ss.width * ss.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, qp.small.fb);
    gl.readPixels(0, 0, ss.width, ss.height, gl.RGBA, gl.FLOAT, light);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    qp.exposure = meterLight(light);
  }

  /**
   * The quick picture of a view at once (D386: for the tests, beside `still`), with the full maps: on this object's
   * canvas until the next call; null if the card cannot draw it.
   */
  quick(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number): OffscreenCanvas | null {
    if (!this.ok) return null;
    let p: Prepared | null = null;
    for (let i = 0; i < 4096 && !p; i++) { p = this.prepare(g, DETAIL.work.map, 8); if (!p && !this.prepared) return null; }
    if (!p) return null;
    const shot = shotOf(view, k), qp = this.quickOwn;
    this.quickPicture(p, look, shot, qp, true, this.closeAtOnce(p, shot));
    if (look.glow > 0) this.blurGlow(qp.small!, qp.glow!, qp.tmp!);
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(qp.light!, look.glow > 0 ? qp.glow : null, look, qp.exposure, shot, 0, 0, false, null, 7);
    return this.canvas;
  }
  private quickOwn: QuickParts = quickParts();

  /**
   * The galaxy in a view at once, with `samples` samples (an export's frame, a poster): on this object's canvas until
   * the next call; null if the card cannot draw it. The maps are made first if need be (which takes a moment once).
   */
  still(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, alpha: boolean, samples = 24): OffscreenCanvas | null {
    if (!this.ok) return null;
    const gl = this.gl;
    let p: Prepared | null = null;
    for (let i = 0; i < 4096 && !p; i++) { p = this.prepare(g, DETAIL.work.map, 8); if (!p && !this.prepared) return null; }
    if (!p) return null;
    const shot = shotOf(view, k);
    // (Its own targets, so that the working view's samples are kept.)
    const st = this.stillParts;
    if (!st.acc || st.acc.sample.w !== shot.width || st.acc.sample.h !== shot.height) { this.freeAccumulator(st.acc); st.acc = this.accumulator(shot.width, shot.height, false); }
    const ss = this.small(shot);
    if (!st.small || st.small.acc.sample.w !== ss.width || st.small.acc.sample.h !== ss.height) { this.freeSmall(st.small); st.small = this.smallCopy(ss.width, ss.height); }
    const a = st.acc, sm = st.small;
    a.n = 0; sm.acc.n = 0;
    for (let i = 0; i < Math.max(1, Math.min(samples, 12)); i++) this.sample(p, look, ss, sm.acc, 0, 0, 'work', false);
    if (look.glow > 0) this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp);
    const t = this.mean(sm.acc), light = new Float32Array(t.w * t.h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, light);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const exposure = meterLight(light);
    // (Close in, a close map, painted at once: D381.)
    const close = this.closeAtOnce(p, shot);
    for (let i = 0; i < Math.max(1, samples); i++) this.sample(p, look, shot, a, 0, 0, 'work', !alpha, close);
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(this.mean(a), look.glow > 0 ? sm.glow : null, look, exposure, shot, 0, 0, alpha, null, 7);
    return this.canvas;
  }
  private stillParts: { acc: Accumulator | null; small: Small | null } = { acc: null, small: null };
  /** A still's close map for a shot (D381), painted at once; null where the whole galaxy's map will do. */
  private closeAtOnce(p: Prepared, shot: GalaxyShot): CloseMap | null {
    const want = closeWanted(shot, 0, 0, shot.width, shot.height, p.params, p.texel);
    if (!want) return null;
    if (!(this.closes.still?.done && closeHolds(this.closes.still, want))) {
      this.freeClose(this.closes.still);
      this.closes.still = this.closeMap(p, want.rect, CLOSE_SIZE);
      if (this.closes.still) this.paint(p, this.closes.still, CLOSE_SIZE);
    }
    return this.closes.still;
  }

  /**
   * A render: the galaxy in a shot, at full detail, `samples` samples a pixel, in tiles (each told to `onTile` as it is
   * done, with how far the whole has come). Resolves to the picture, or rejects when `signal` aborts it.
   */
  async render(g: GalaxySettings, look: GalaxyAppearance, shot: GalaxyShot, o: { samples?: number; tile?: number; alpha?: boolean; map?: number; signal?: AbortSignal; onTile?: (x: number, y: number, pixels: ImageData, progress: number) => void; onCanvas?: (c: OffscreenCanvas) => void; pause?: () => Promise<void> } = {}): Promise<{ canvas: OffscreenCanvas; exposure: number }> {
    const gl = this.gl, samples = o.samples ?? DETAIL.render.samples, T = o.tile ?? 512, alpha = !!o.alpha;
    const pause = o.pause ?? (() => new Promise<void>((r) => setTimeout(r, 0)));
    const check = (): void => { if (o.signal?.aborted) throw new DOMException('The render was stopped', 'AbortError'); if (!this.ok) throw new Error('The graphics card was lost'); };
    // The maps at full detail.
    let p: Prepared | null = null;
    for (;;) {
      check();
      p = this.prepare(g, o.map ?? DETAIL.render.map, 1);
      if (p) break;
      if (!this.prepared) throw new Error('The graphics card could not hold the galaxy');
      await pause();
    }
    let sm: Small | null = null, a: Accumulator | null = null;
    try {
      // The small copy of the whole picture: its glow, and the exposure it calls for.
      const ss = this.small(shot);
      sm = this.smallCopy(ss.width, ss.height);
      for (let i = 0; i < SMALL_SAMPLES * 2; i++) { check(); this.sample(p, look, ss, sm.acc, 0, 0, 'render', false); if (i % 4 === 3) await pause(); }
      if (look.glow > 0) this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp);
      const t = this.mean(sm.acc), light = new Float32Array(t.w * t.h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.readPixels(0, 0, t.w, t.h, gl.RGBA, gl.FLOAT, light);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const exposure = meterLight(light);
      const out = new OffscreenCanvas(shot.width, shot.height);
      const ctx = out.getContext('2d')!;
      o.onCanvas?.(out);
      const cols = Math.ceil(shot.width / T), rows = Math.ceil(shot.height / T), tiles = cols * rows;
      let done = 0;
      // (Tiles from the middle outward, so the part that matters most shows first.)
      const order: Array<[number, number]> = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) order.push([i, j]);
      const mid = [(cols - 1) / 2, (rows - 1) / 2];
      order.sort((u, v) => Math.hypot(u[0] - mid[0], u[1] - mid[1]) - Math.hypot(v[0] - mid[0], v[1] - mid[1]));
      for (const [i, j] of order) {
        const x0 = i * T, y0 = j * T, w = Math.min(T, shot.width - x0), h = Math.min(T, shot.height - y0);
        if (!a || a.sample.w !== w || a.sample.h !== h) { this.freeAccumulator(a); a = this.accumulator(w, h, true); }
        a.n = 0;
        // (Close in, the tile's own close map: D381.)
        const close = await this.renderClose(p, shot, x0, y0, w, h, pause, check);
        for (let sIdx = 0; sIdx < samples; sIdx++) {
          check();
          this.sample(p, look, shot, a, x0, y0, 'render', !alpha, close);
          if (sIdx % 2 === 1) await pause();
        }
        this.display(this.mean(a), look.glow > 0 ? sm.glow : null, look, exposure, shot, x0, y0, alpha, a.out!.fb, 7);
        const px = new Uint8ClampedArray(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, a.out!.fb);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // (Rows come bottom first.)
        const img = new ImageData(w, h);
        for (let r = 0; r < h; r++) img.data.set(px.subarray((h - 1 - r) * w * 4, (h - r) * w * 4), r * w * 4);
        ctx.putImageData(img, x0, y0);
        done++;
        o.onTile?.(x0, y0, img, done / tiles);
      }
      return { canvas: out, exposure };
    } finally {
      this.freeAccumulator(a);
      this.freeSmall(sm);
      this.freeClose(this.closes.render);
      this.closes.render = null;
    }
  }
}

/** How strong the glow is, the grain and the colours (the appearance's 1); the stretch's softening and white (of the middle tone, 1). */
const GLOW = 0.12, GRAIN = 0.012, SATURATION = 0.9, STRETCH: [number, number] = [0.15, 60];

let shared: GalaxyVolume | null | undefined;
let off = false;
/** The galaxy in three dimensions on the graphics card (null where it cannot be, or while switched off for a test). */
export function galaxyVolume(): GalaxyVolume | null {
  if (off || typeof OffscreenCanvas === 'undefined') return null;
  if (shared === undefined || (shared && !shared.ok)) {
    // (A card that keeps losing what it drew: after a few times, the galaxy is drawn flat instead.)
    if (shared && ++losses > 3) { shared = null; return null; }
    try { shared = new GalaxyVolume(); } catch (e) { console.warn('The galaxy in three dimensions is not available:', e); shared = null; }
  }
  return shared;
}
let losses = 0;
/** Draw galaxies without the volume (for tests of that way). */
export function setGalaxyVolume(on: boolean): void { off = !on; }
let draftChoice: 'quick' | 'low' | undefined;
/** The Galaxy Studio's draft chosen for the tests (D386: the low 3D tried without a graphics card too); else by the card. */
export function setDesignDraft(d: 'quick' | 'low' | null): void { draftChoice = d ?? undefined; }
export const designDraft = (): 'quick' | 'low' | undefined => draftChoice;
