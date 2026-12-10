// A galaxy drawn in three dimensions by the graphics card (D380). Its face-on maps (young stars, glowing gas, dust,
// the old disc's grain) are painted once on the card; then each picture of it is made of samples: for every pixel the
// ray from the camera through the galaxy, its light added up as the dust in front dims and reddens it, and its single
// stars as points. Each sample is taken a little differently (where in the pixel, where along the ray), and their mean
// grows smooth: the working view adds a sample a frame while the camera rests, and a render takes many, in tiles, for
// a picture as large as wanted. Where WebGL2 or float targets are missing there is no volume (the caller draws the
// galaxy's flat picture instead).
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
/** How much of the working view's resolution is used while resting: on cards fast enough for it, and on slower ones. */
const PACE_LEVELS = [1, 0.72, 0.5, 0.36];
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

/** What a galaxy's look in three dimensions depends on: its shape (not its star systems). */
export const volumeKey = (g: GalaxySettings): string => galaxyShapeKey(g);
/** The seed of a galaxy's clouds and stars (as its flat picture's). */
const seedOf = (g: GalaxySettings): number => (g.kind === 'milkyway' ? 11 : g.seed + 11);

interface Prog { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
/** A set of targets for taking samples of one picture (or one tile of it). */
interface Accumulator { sample: Target; acc: [Target, Target]; out: Target | null; n: number; cur: number; key: string }
/** A picture's small copy: its samples, its glow, and the exposure its light calls for (read back without waiting). */
interface Small { acc: Accumulator; glow: Target; tmp: Target; key: string; exposure: number; metered: number; fence: WebGLSync | null; pbo: WebGLBuffer | null; pending: string }

/** A galaxy made ready on the card: its maps (painted in strips, then its clouds laid on) and its stars. */
interface Prepared {
  key: string; size: number; tex: WebGLTexture; fb: WebGLFramebuffer; texel: number;
  model: GalaxyModel; params: VolumeParams; seed: number;
  /** Rows of the maps painted so far; then whether the clouds are laid on and the smaller copies made. */
  rows: number; done: boolean;
  stars: WebGLVertexArrayObject; starBuf: WebGLBuffer; starCount: number;
}

const halton = (i: number, b: number): number => {
  let f = 1, r = 0;
  for (let n = i; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); }
  return r;
};

export class GalaxyVolume {
  readonly canvas: OffscreenCanvas;
  private gl: WebGL2RenderingContext;
  private prog: Record<'map' | 'cloud' | 'volume' | 'stars' | 'accum' | 'down' | 'blur' | 'display', Prog>;
  private noise: WebGLTexture;
  private empty: WebGLVertexArrayObject;
  private cloudVao: WebGLVertexArrayObject;
  private cloudBuf: WebGLBuffer;
  private prepared: Prepared | null = null;
  private lost = false;
  /** The working view: what it shows, when that last changed, its samples (at rest and moving), its small copy. */
  private work: { key: string; changed: number; accs: Accumulator[]; small: Small | null; last: number; pace: number; slow: number; level: number } = { key: '', changed: 0, accs: [], small: null, last: 0, pace: 0, slow: 0, level: 0 };
  /** Rows of the maps painted in one go (so that no draw keeps the card busy long). */
  private stripRows = 128;

  constructor() {
    this.canvas = new OffscreenCanvas(1, 1);
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error('WebGL2 is not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are not available');
    gl.getExtension('OES_texture_float_linear');
    this.gl = gl;
    this.canvas.addEventListener?.('webglcontextlost', () => { this.lost = true; });
    const make = (vs: string, fs: string, name: string): Prog => {
      const shader = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`galaxy ${name} shader: ${gl.getShaderInfoLog(s)}`);
        return s;
      };
      const p = gl.createProgram()!;
      gl.attachShader(p, shader(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`galaxy ${name} program: ${gl.getProgramInfoLog(p)}`);
      const locs = new Map<string, WebGLUniformLocation | null>();
      return { p, u: (n) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n)); return locs.get(n)!; } };
    };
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
    const gl = this.gl, key = volumeKey(g);
    let p = this.prepared;
    if (p && (p.key !== key || p.size < size)) {
      // (Another galaxy, or finer maps wanted: the card holds one galaxy's at a time.)
      gl.deleteTexture(p.tex); gl.deleteFramebuffer(p.fb); gl.deleteBuffer(p.starBuf); gl.deleteVertexArray(p.stars);
      p = this.prepared = null;
    }
    if (!p) {
      const model = galaxyModel(g), seed = seedOf(g), params = volumeParams(model, DEFAULT_APPEARANCE);
      const levels = Math.floor(Math.log2(size)) + 1;
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // The single stars.
      const data = starData(model, seed, STAR_COUNT);
      const stars = gl.createVertexArray()!;
      gl.bindVertexArray(stars);
      const starBuf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const sp = this.prog.stars.p, aPos = gl.getAttribLocation(sp, 'a_pos'), aCol = gl.getAttribLocation(sp, 'a_col');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(aCol);
      gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 12);
      gl.bindVertexArray(null);
      if (gl.getError() !== gl.NO_ERROR) { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); gl.deleteBuffer(starBuf); gl.deleteVertexArray(stars); return null; }
      p = this.prepared = { key, size, tex, fb, texel: (2 * params.E) / size, model, params, seed, rows: 0, done: false, stars, starBuf, starCount: STAR_COUNT };
    }
    if (p.done) return p;
    for (let s = 0; s < strips && p.rows < p.size; s++) {
      this.paintStrip(p, p.rows, Math.min(p.size, p.rows + this.stripRows));
      p.rows = Math.min(p.size, p.rows + this.stripRows);
    }
    if (p.rows >= p.size) {
      this.layClouds(p);
      gl.bindTexture(gl.TEXTURE_2D, p.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      p.done = true;
    }
    return p.done ? p : null;
  }

  /** Paints rows y0..y1 of a galaxy's face-on maps. */
  private paintStrip(p: Prepared, y0: number, y1: number): void {
    const gl = this.gl, P = this.prog.map, m = p.model, q = p.params;
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.fb);
    gl.viewport(0, 0, p.size, p.size);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, y0, p.size, y1 - y0);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    const arms = armUniforms(m), cot = streakWinding(m);
    gl.uniform2f(P.u('u_size'), p.size, p.size);
    gl.uniform1f(P.u('u_E'), q.E); gl.uniform1f(P.u('u_R'), q.R); gl.uniform1f(P.u('u_S'), q.S); gl.uniform1f(P.u('u_px'), p.texel);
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

  /** Lays a galaxy's glowing clouds and young clusters onto its maps. */
  private layClouds(p: Prepared): void {
    const gl = this.gl, P = this.prog.cloud;
    const data = cloudData(p.model, p.seed);
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.fb);
    gl.viewport(0, 0, p.size, p.size);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.blendEquation(gl.FUNC_ADD);
    gl.useProgram(P.p);
    gl.uniform1f(P.u('u_E'), p.params.E); gl.uniform1f(P.u('u_px'), p.texel);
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
  private galaxy(P: Prog, p: Prepared, look: GalaxyAppearance): void {
    const gl = this.gl, q = p.params;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.uniform1i(P.u('u_map'), 0); gl.uniform1i(P.u('u_noise'), 1);
    gl.uniform1f(P.u('u_E'), q.E); gl.uniform1f(P.u('u_R'), q.R); gl.uniform1f(P.u('u_texel'), p.texel);
    gl.uniform4fv(P.u('u_h'), q.h);
    gl.uniform4f(P.u('u_dust'), q.dust[0] * look.dust, q.dust[1], q.dust[2], q.dust[3]);
    gl.uniform3fv(P.u('u_kappa'), q.kappa);
  }

  /**
   * One sample of a shot's tile (x0, y0, w by h) into an accumulator: the volume, then the stars over it, then into
   * the running mean.
   */
  private sample(p: Prepared, look: GalaxyAppearance, s: GalaxyShot, a: Accumulator, x0: number, y0: number, detail: GalaxyDetail, background: boolean): void {
    const gl = this.gl, q = p.params, w = a.sample.w, h = a.sample.h;
    const i = a.n + 1, jitter: [number, number] = [halton(i, 2), halton(i, 3)];
    // The volume.
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.sample.fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    let P = this.prog.volume;
    gl.useProgram(P.p);
    this.camera(P, s, x0, y0, w, h, jitter);
    this.galaxy(P, p, look);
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
    gl.uniform1f(P.u('u_detail'), detail === 'render' ? 1 : 0);
    gl.uniform1i(P.u('u_steps'), DETAIL[detail].steps);
    gl.uniform1ui(P.u('u_sample'), i);
    gl.uniform1f(P.u('u_bg'), background ? look.background : 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // The stars, added over it.
    if (look.stars > 0) {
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
  private display(a: Accumulator, glow: Target | null, look: GalaxyAppearance, exposure: number, s: GalaxyShot, x0: number, y0: number, alpha: boolean, fb: WebGLFramebuffer | null, seed: number): void {
    const gl = this.gl, P = this.prog.display, w = a.sample.w, h = a.sample.h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mean(a).tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glow ? glow.tex : this.mean(a).tex);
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
    return { acc: this.accumulator(w, h, false), glow: this.target(w, h, gl.RGBA16F, gl.LINEAR), tmp: this.target(w, h, gl.RGBA16F, gl.LINEAR), key: '', exposure: 1, metered: 0, fence: null, pbo: null, pending: '' };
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
  }

  /**
   * The galaxy seen in a view while working, on this object's canvas (until the next call), or null while it is not
   * ready yet. Each call adds a sample while the view is still (and paints a strip of the maps first, while they are
   * being made); `done` once it has enough. Moving, it is drawn at half the pixels, for speed. `k`: device pixels to
   * one of the view's; `alpha`: its light as its opacity.
   */
  view(g: GalaxySettings, look: GalaxyAppearance, view: SpaceView, k: number, alpha: boolean, now = performance.now()): { canvas: OffscreenCanvas; samples: number; done: boolean } | null {
    if (!this.ok) return null;
    const wk = this.work;
    const p = this.prepare(g, DETAIL.work.map, 2);
    if (!p) return null;
    // (The key of what is seen: any change starts the samples again.)
    const full = shotOf(view, k);
    const key = `${p.key}|${p.size}|${full.width}x${full.height}|${full.eye.join(',')}|${full.fwd.join(',')}|${full.focal}|${full.rot.join(',')}|${full.ortho.join(',')}|${JSON.stringify(look)}|${alpha ? 1 : 0}`;
    if (key !== wk.key) {
      // (A new view after a card too slow for the last: one level finer again, to see whether it keeps up now.)
      if (now - wk.changed > 140 && wk.level > 0 && wk.pace < 45) wk.level--;
      wk.key = key; wk.changed = now;
    }
    // Moving (changed within the last moment): half the pixels each way. (At most about four million pixels at all.)
    const moving = now - wk.changed < 140;
    // (A card too slow for this size: frames far apart three times running while resting, and the resting view is
    // made with fewer pixels, so that the map still answers at once.)
    const gap = now - wk.last;
    wk.last = now;
    if (gap < 2000) wk.pace = wk.pace * 0.7 + gap * 0.3;
    if (!moving && gap < 2000) {
      wk.slow = gap > 150 ? wk.slow + 1 : 0;
      if (wk.slow >= 3 && wk.level < PACE_LEVELS.length - 1) { wk.level++; wk.slow = 0; }
    }
    const cap = Math.min(1, Math.sqrt(4.2e6 / (full.width * full.height)));
    const shot = scaledShot(full, moving ? cap * 0.5 * Math.min(1, PACE_LEVELS[wk.level] * 1.4) : cap * PACE_LEVELS[wk.level]);
    let acc = wk.accs.find((a) => a.sample.w === shot.width && a.sample.h === shot.height);
    if (!acc) {
      acc = this.accumulator(shot.width, shot.height, false);
      wk.accs.unshift(acc);
      for (const old of wk.accs.splice(2)) this.freeAccumulator(old);
    }
    if (acc.key !== key) { acc.key = key; acc.n = 0; }
    const max = DETAIL.work.samples;
    if (acc.n < (moving ? 1 : max)) this.sample(p, look, shot, acc, 0, 0, 'work', !alpha);
    // The small copy: its glow, and the exposure it calls for (read back a frame or two later).
    const ss = this.small(full);
    if (!wk.small || wk.small.acc.sample.w !== ss.width || wk.small.acc.sample.h !== ss.height) { this.freeSmall(wk.small); wk.small = this.smallCopy(ss.width, ss.height); }
    const sm = wk.small;
    this.meterPoll(sm);
    if (sm.key !== key) { sm.key = key; sm.acc.n = 0; sm.metered = 0; }
    if (sm.acc.n < SMALL_SAMPLES) {
      this.sample(p, look, ss, sm.acc, 0, 0, 'work', false);
      if (look.glow > 0) this.blurGlow(this.mean(sm.acc), sm.glow, sm.tmp);
    }
    const want = sm.acc.n >= 8 ? 8 : 1;
    if (!sm.fence && sm.metered < want) { this.meterStart(sm); sm.metered = want; }
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(acc, look.glow > 0 ? sm.glow : null, look, sm.exposure, shot, 0, 0, alpha, null, 7);
    return { canvas: this.canvas, samples: acc.n, done: !moving && acc.n >= max && sm.acc.n >= SMALL_SAMPLES && sm.metered >= 8 && !sm.fence };
  }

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
    for (let i = 0; i < Math.max(1, samples); i++) this.sample(p, look, shot, a, 0, 0, 'work', !alpha);
    if (this.canvas.width !== shot.width || this.canvas.height !== shot.height) { this.canvas.width = shot.width; this.canvas.height = shot.height; }
    this.display(a, look.glow > 0 ? sm.glow : null, look, exposure, shot, 0, 0, alpha, null, 7);
    return this.canvas;
  }
  private stillParts: { acc: Accumulator | null; small: Small | null } = { acc: null, small: null };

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
        for (let sIdx = 0; sIdx < samples; sIdx++) {
          check();
          this.sample(p, look, shot, a, x0, y0, 'render', !alpha);
          if (sIdx % 2 === 1) await pause();
        }
        this.display(a, look.glow > 0 ? sm.glow : null, look, exposure, shot, x0, y0, alpha, a.out!.fb, 7);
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
