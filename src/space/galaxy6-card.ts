// Look 6 of the galaxies (D3009): the bench on the graphics card where a galaxy is made (galaxy6-make.ts): its pictures,
// its programs, and the work cut into jobs that can be done a slice at a time (D900: no long stretch on the card, or
// Windows resets it). Every slice sets all the state it needs, so that anything else may be drawn between two slices.

import { done6, lost6, mark6 } from './galaxy6-marks.ts';

/** The kinds of work, each with its own cost a unit: a parcel through one size of flow; a cell of a light pass; a cell of
 * the gas picture; a young cluster's spot; a cluster's undrawn light strewn; a cell of the maps read back and worked on
 * the processor. */
export type MakeKind = 'parcels' | 'cells' | 'gas' | 'spots' | 'strew' | 'births';
/** What a slice held, as the engine's slices tell it (galaxy-volume.ts). (`K`: the kinds of work; the photograph has others than the making.) */
export interface MakePart<K extends string = MakeKind> { kind: K; est: number; units: number }
/** One piece of work: `units` of a kind, done from `from` on, `step` at the least (a row of a picture); each unit `weight` times as dear as its kind's. */
export interface MakeJob<K extends string = MakeKind> {
  kind: K; units: number; step: number; weight: number; draw(from: number, n: number): void;
  /** Not yet: it waits for numbers on their way back from the card, or for the processor's own work. */
  ready?: () => boolean;
}

/** A cautious first guess of what a unit costs (ms), without a graphics card and with one: measured in the test browser (four processor cores), raised by half; a card's a tenth of that. */
export function guessMakeCosts(soft: boolean): Record<MakeKind, number> {
  const f = soft ? 1.5 : 0.15;
  return { parcels: 4.6e-5 * f, cells: 3.4e-5 * f, gas: 3e-4 * f, spots: 4e-3 * f, strew: 3.7e-3 * f, births: 1e-4 };
}

/** A picture on the card (`deep`: that many of them one on another, read as one body, or, `apart`, each for itself), with the frame to draw into it; `both`: a frame in which another is drawn beside it. */
export interface Pic { tex: WebGLTexture; fb: WebGLFramebuffer | null; both?: WebGLFramebuffer; w: number; h: number; bytes: number; deep: number; apart?: boolean; format: number; /** Read between its cells. */ smooth: boolean }
export type Value = number | boolean | readonly number[] | Float32Array | Pic;
interface Uniform { at: WebGLUniformLocation; type: number }
export interface Program { p: WebGLProgram; u: Map<string, Uniform> }

/** A program begun so long ago (ms) and still not told of as ready is asked for all the same, and waited for (D3033: nothing waits for ever). */
const MAKING_MS = 300e3;
/** From so many bytes on a picture is a large one. */
const LARGE = 4e6;
/** Bytes a cell of the formats used here. */
const bytesOf = (gl: WebGL2RenderingContext, f: number): number =>
  new Map<number, number>([[gl.R8, 1], [gl.RG8, 2], [gl.R16F, 2], [gl.RG16F, 4], [gl.RGBA16F, 8], [gl.R32F, 4], [gl.RGBA32F, 16], [gl.RG32UI, 8], [gl.RGBA16UI, 8], [gl.RGBA32UI, 16]]).get(f) ?? 4;

export class Card6 {
  readonly gl: WebGL2RenderingContext;
  /** What its pictures take on the card now, and the most they have taken (bytes). */
  held = 0; most = 0;
  private programs = new Map<string, Program>();
  /** (D3030) How many programs were used for the first time: a card without speed takes long over that drawing. */
  firsts = 0;
  private none: WebGLVertexArrayObject;
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are not available');
    this.none = gl.createVertexArray()!;
    this.beside = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  }

  /** Programs begun and not yet asked for: the browser makes them ready beside us. */
  private begun = new Map<string, { p: WebGLProgram; parts: WebGLShader[]; /** Since when (ms). */ at: number }>();
  private beside: { COMPLETION_STATUS_KHR: number } | null;
  /** Begins a program (a card takes up to a second over one), and tells whether it can be used without waiting. */
  ahead(vs: string, fs: string): boolean {
    const gl = this.gl, key = vs + fs;
    if (this.programs.has(key)) return true;
    let b = this.begun.get(key);
    if (!b) {
      const p = gl.createProgram()!, parts = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([type, src]) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
      gl.linkProgram(p); this.begun.set(key, b = { p, parts, at: performance.now() });
    }
    return !this.beside || gl.isContextLost() || !!gl.getProgramParameter(b.p, this.beside.COMPLETION_STATUS_KHR) || performance.now() - b.at > MAKING_MS;
  }
  /** (D3030) Whether any program begun is not ready yet: asked by the computer test, once a frame. */
  get making(): boolean { return !!this.beside && !this.gl.isContextLost() && [...this.begun.values()].some((b) => !this.gl.getProgramParameter(b.p, this.beside!.COMPLETION_STATUS_KHR)); }
  /** A program from its two shaders, made once (an error says which failed). */
  program(vs: string, fs: string): Program {
    const kept = this.programs.get(vs + fs);
    if (kept) return kept;
    this.ahead(vs, fs);
    const gl = this.gl, { p, parts } = this.begun.get(vs + fs)!;
    this.begun.delete(vs + fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      for (const s of parts) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`galaxy making, shader: ${gl.getShaderInfoLog(s)}`);
      throw new Error(`galaxy making, program: ${gl.getProgramInfoLog(p)}`);
    }
    for (const s of parts) gl.deleteShader(s);
    const u = new Map<string, Uniform>();
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number; i < n; i++) {
      const a = gl.getActiveUniform(p, i)!;
      u.set(a.name.replace(/\[0\]$/, ''), { at: gl.getUniformLocation(p, a.name)!, type: a.type });
    }
    const made = { p, u };
    this.programs.set(vs + fs, made); this.firsts++;
    return made;
  }
  /** Uses a program with these values (a picture goes to a reading place of its own). */
  use(prog: Program, values: Record<string, Value>): void {
    const gl = this.gl;
    let unit = 0;
    gl.useProgram(prog.p);
    for (const [name, v] of Object.entries(values)) {
      const u = prog.u.get(name);
      if (!u) continue;
      if (typeof v === 'object' && 'tex' in v) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(v.apart ? gl.TEXTURE_2D_ARRAY : v.deep ? gl.TEXTURE_3D : gl.TEXTURE_2D, v.tex); gl.uniform1i(u.at, unit++); continue; }
      const a = typeof v === 'object' ? v : [Number(v)];
      switch (u.type) {
        case gl.FLOAT: gl.uniform1fv(u.at, a); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.at, a); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.at, a); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.at, a); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.at, false, a); break;
        case gl.UNSIGNED_INT: gl.uniform1uiv(u.at, a); break;
        case gl.INT_VEC2: gl.uniform2iv(u.at, a); break;
        case gl.INT_VEC4: gl.uniform4iv(u.at, a); break;
        default: gl.uniform1iv(u.at, a);
      }
    }
  }

  /** A picture of w by h cells; `data`: its numbers at once, whole or of half the length (`halves`; else it is to be drawn into). `smooth`: read between cells. `deep`: so many one on another (`apart`: each for itself). */
  pic(w: number, h: number, format: number, smooth: boolean, data: Float32Array | Uint32Array | Uint16Array | null = null, deep = 0, apart = false, levels = 1): Pic {
    const gl = this.gl, tex = gl.createTexture()!, bytes = w * h * Math.max(deep, 1) * bytesOf(gl, format), on = apart ? gl.TEXTURE_2D_ARRAY : deep ? gl.TEXTURE_3D : gl.TEXTURE_2D, f = smooth ? gl.LINEAR : gl.NEAREST;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(on, tex);
    if (deep) gl.texStorage3D(on, levels, format, w, h, deep); else gl.texStorage2D(on, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(on, k, v);
    this.held += bytes; this.most = Math.max(this.most, this.held); if (bytes >= LARGE) this.check();
    const p: Pic = { tex, fb: null, w, h, bytes, deep, ...(apart ? { apart } : {}), format, smooth };
    if (data) this.fill(p, data);
    return p;
  }
  /** A body of bytes, n by n by `high` of them, read between them (0 to 1), that begins again beside itself in its first two directions. */
  body(n: number, high: number, data: Uint8Array): Pic {
    const gl = this.gl, on = gl.TEXTURE_3D, p = this.pic(n, n, gl.R8, true, null, high);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(on, 0, 0, 0, 0, n, n, high, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(on, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(on, gl.TEXTURE_WRAP_T, gl.REPEAT); return p;
  }
  /** A body like that, two numbers a cell (0 to 1), that begins again upwards too, to be drawn slice by slice and then `meaned`: with its means over blocks of 2, 4, 8 .. cells. `one`: a look reads the nearest of these levels alone, not two of them blended (half the work). */
  bodyDrawn(n: number, high: number, levels: number, one = false): Pic {
    const gl = this.gl, on = gl.TEXTURE_3D, p = this.pic(n, n, gl.RG8, true, null, high, false, levels);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(on, k, gl.REPEAT); gl.texParameteri(on, gl.TEXTURE_MIN_FILTER, one ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR); return p;
  }
  /** Maps of n by n cells (a power of two), so many beside one another, to be drawn and then `meaned`: with their means over blocks of 2, 4, 8 .. cells. */
  layers(n: number, many: number, levels: number): Pic {
    const gl = this.gl, p = this.pic(n, n, gl.RGBA16F, true, null, many, true, levels);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return p;
  }
  meaned(p: Pic): void { const gl = this.gl, on = p.apart ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_3D; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(on, p.tex); gl.generateMipmap(on); }
  /** Lays numbers in the first rows of a picture. */
  fill(p: Pic, data: Float32Array | Uint32Array | Uint16Array, rows = p.h): void {
    const gl = this.gl, n = data.length / (p.w * rows), whole = data instanceof Uint32Array;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, p.w, rows, whole ? gl.RG_INTEGER : n === 1 ? gl.RED : n === 2 ? gl.RG : gl.RGBA, whole ? gl.UNSIGNED_INT : data instanceof Uint16Array ? gl.HALF_FLOAT : gl.FLOAT, data);
  }
  /** (D3030) Lays some rows of numbers of half the length in a picture (or in one of several). */
  rows(p: Pic, data: Uint16Array, from: number, layer = 0): void {
    const gl = this.gl, n = this.few(p), many = data.length / (p.w * n), kind = n === 1 ? gl.RED : n === 2 ? gl.RG : gl.RGBA, on = p.apart ? gl.TEXTURE_2D_ARRAY : p.deep ? gl.TEXTURE_3D : gl.TEXTURE_2D;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(on, p.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    if (p.deep) gl.texSubImage3D(on, 0, 0, from, layer, p.w, many, 1, kind, gl.HALF_FLOAT, data); else gl.texSubImage2D(on, 0, 0, from, p.w, many, kind, gl.HALF_FLOAT, data);
  }
  /** (D3030) How many numbers a cell of a picture of halves has; 0: it is another kind. */
  few(p: Pick<Pic, 'format'>): number { const { gl } = this; return p.format === gl.RGBA16F ? 4 : p.format === gl.RG16F ? 2 : p.format === gl.R16F ? 1 : 0; }
  /** It is being asked whether it had room; it had not. */
  private asking = false; private short = false;
  /** After large pictures: whether the card had room for them. It says so only when asked, and the page stands still until it has come that far: asked once it has (D3030); `stop` tells. */
  private check(): void {
    const gl = this.gl; if (this.asking || gl.isContextLost()) return;
    const sync = mark6(gl), look = (): void => {
      if (gl.isContextLost()) { this.asking = false; return; }
      if (sync && !lost6(sync) && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) { setTimeout(look, 8); return; }
      gl.deleteSync(sync); this.asking = false; if (gl.getError() === gl.OUT_OF_MEMORY) this.short = true;
    };
    this.asking = true; gl.flush(); setTimeout(look, 8);
  }
  /** Stops where the card was found to have had no room for what was asked of it. */
  stop(): void { if (this.short) { this.short = false; throw new Error('The graphics card has no room for this galaxy'); } }
  /** Lets go of a picture. */
  free(...pics: Array<Pic | null | undefined>): void {
    for (const p of pics) {
      if (!p || !p.bytes) continue;
      this.gl.deleteTexture(p.tex);
      if (p.fb) this.gl.deleteFramebuffer(p.fb);
      if (p.both) this.gl.deleteFramebuffer(p.both);
      this.held -= p.bytes; p.bytes = 0;
    }
  }
  /** The kinds of pictures this card was seen to draw into: asked once for each, for the page stands still until it has answered (D3030). */
  private sound = new Set<string>();
  /** Makes a picture (`layer`: that one of several) the one drawn into. */
  into(p: Pic, layer = 0): void {
    const gl = this.gl, made = !p.fb, kind = `${p.format} ${p.deep ? 1 : 0} ${p.apart ? 1 : 0}`;
    if (!p.fb) p.fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.fb);
    if (p.deep) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, p.tex, 0, layer);
    else if (made) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.tex, 0);
    const is = made && !this.sound.has(kind) ? gl.checkFramebufferStatus(gl.FRAMEBUFFER) : gl.FRAMEBUFFER_COMPLETE;
    if (is === gl.FRAMEBUFFER_COMPLETE) this.sound.add(kind); else throw new Error(`galaxy making: a picture that cannot be drawn into (${p.w} x ${p.h}, ${is}${gl.isContextLost() ? ', the card is lost' : ''})`);
    gl.viewport(0, 0, p.w, p.h);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
  }

  /** Points without data added up in a picture (`units` of them, beginning with the `first`-th, `each` for one unit), emptied first unless `on`. */
  points<K extends string = MakeKind>(kind: K, target: Pic, vs: string, fs: string, units: number, values: () => Record<string, Value>, o: { each?: number; weight?: number; first?: number; on?: boolean; mask?: readonly [boolean, boolean, boolean, boolean] } = {}): MakeJob<K> {
    const gl = this.gl, each = o.each ?? 1, first = o.first ?? 0;
    return {
      kind, units, step: 1, weight: o.weight ?? 1, ready: () => this.ahead(vs, fs),
      draw: (from, n) => {
        const prog = this.program(vs, fs);
        this.into(target);
        if (from === 0 && !o.on) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        this.use(prog, values());
        gl.bindVertexArray(this.none);
        gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
        if (o.mask) gl.colorMask(...o.mask);
        gl.drawArrays(gl.POINTS, (first + from) * each, n * each);
        gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
      },
    };
  }
  /**
   * Squares without data laid over a picture (`units` of them, two triangles each; what the picture holds stays): added to
   * it, or it times them, or over it as much as their fourth number says.
   */
  squares<K extends string = MakeKind>(kind: K, target: Pic, vs: string, fs: string, units: number, values: () => Record<string, Value>, how: 'add' | 'times' | 'over' = 'add', weight = 1, layer = 0): MakeJob<K> {
    const gl = this.gl;
    return {
      kind, units, step: 1, weight, ready: () => this.ahead(vs, fs),
      draw: (from, n) => {
        if (!n) return;
        const prog = this.program(vs, fs);
        this.into(target, layer);
        this.use(prog, values());
        gl.bindVertexArray(this.none);
        gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); if (how === 'times') gl.blendFunc(gl.ZERO, gl.SRC_COLOR); else gl.blendFunc(gl.ONE, how === 'over' ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
        gl.drawArrays(gl.TRIANGLES, from * 6, n * 6);
        gl.disable(gl.BLEND);
      },
    };
  }
  /** A program over a whole picture, some rows at a time (`least`: only where it gives less than the picture holds; `times`: so many times what that holds). */
  pass<K extends string = MakeKind>(kind: K, target: Pic, vs: string, fs: string, values: () => Record<string, Value>, weight = 1, layer = 0, how?: 'least' | 'times'): MakeJob<K> {
    const gl = this.gl;
    return {
      kind, units: target.w * target.h, step: target.w, weight, ready: () => this.ahead(vs, fs),
      draw: (from, n) => {
        const prog = this.program(vs, fs);
        this.into(target, layer);
        this.use(prog, values());
        gl.bindVertexArray(this.none);
        if (how) { gl.enable(gl.BLEND); gl.blendEquation(how === 'least' ? gl.MIN : gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); } else gl.disable(gl.BLEND);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from / target.w, target.w, n / target.w);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST); if (how) { gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); }
      },
    };
  }
  /** Something done at once, that costs next to nothing (or whose cost is not the card's). */
  once(f: () => void): MakeJob<'cells'> { return { kind: 'cells', units: 1, step: 1, weight: 1, draw: f }; }

  /** Brings a picture back to the processor, four numbers a cell, without holding the card up: one job asks, the next waits until it has come and hands it on. (`from`, `rows`: some of its rows alone; `layer`: of one of several.) */
  back(p: Pic, then: (a: Float32Array) => void, from = 0, rows = p.h, layer = 0): MakeJob<'cells'>[] {
    const gl = this.gl;
    let buf: WebGLBuffer | null = null, sync: WebGLSync | null = null;
    return [
      this.once(() => {
        this.into(p, layer);
        buf = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, p.w * rows * 16, gl.STREAM_READ);
        gl.readPixels(0, from, p.w, rows, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        sync = mark6(gl); gl.flush();
      }),
      {
        ...this.once(() => {
          const a = new Float32Array(p.w * rows * 4);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
          gl.deleteBuffer(buf); gl.deleteSync(sync);
          then(a);
        }),
        ready: () => done6(gl, sync),
      },
    ];
  }
  /** (D3030) Room for large pictures taken (`make`), and then told whether the card had it, once it has come that far. */
  room(make: () => void, then: (had: boolean) => void): MakeJob<'cells'>[] {
    const gl = this.gl; let sync: WebGLSync | null = null;
    return [
      this.once(() => { make(); sync = mark6(gl); gl.flush(); }),
      { ...this.once(() => { gl.deleteSync(sync); const no = this.short; this.short = false; then(gl.isContextLost() || (gl.getError() !== gl.OUT_OF_MEMORY && !no)); }), ready: () => done6(gl, sync) },
    ];
  }
  /** Something the processor does meanwhile (in a worker): the jobs after it wait for what it brings. */
  meanwhile<T>(start: () => Promise<T> | T, then: (v: T) => void): MakeJob<'cells'>[] {
    let got: { v: T } | null = null, bad: unknown = null;
    return [
      this.once(() => { Promise.resolve().then(start).then((v) => { got = { v }; }, (e: unknown) => { bad = e ?? new Error('galaxy making'); }); }),
      { ...this.once(() => { if (bad) throw bad; then(got!.v); }), ready: () => !!got || !!bad },
    ];
  }

  /** Lets go of the programs. */
  dispose(): void {
    for (const p of [...this.programs.values(), ...this.begun.values()]) this.gl.deleteProgram(p.p);
    this.programs.clear(); this.begun.clear();
    this.gl.deleteVertexArray(this.none);
  }
}

/**
 * Does as much of the jobs as fits `ms` (at least one step of the first), and takes what is finished off the list. The
 * engine sends these with its own fences and learns each kind's cost (`unit`: ms a unit of a kind, as known now). Nothing
 * done though there are jobs left: the first waits for something; ask again in a while.
 */
export function doJobs<K extends string = MakeKind>(jobs: MakeJob<K>[], at: { n: number }, ms: number, unit: (k: K) => number): MakePart<K>[] {
  const parts: MakePart<K>[] = [];
  let left = ms;
  while (jobs.length) {
    const j = jobs[0];
    if (j.ready && !j.ready()) break;
    const per = unit(j.kind) * j.weight, room = Math.floor(left / Math.max(per, 1e-12) / j.step) * j.step;
    if (parts.length && room < Math.min(j.step, j.units - at.n)) break;
    const n = Math.min(j.units - at.n, Math.max(room, j.step));
    j.draw(at.n, n);
    parts.push({ kind: j.kind, est: n * per, units: n * j.weight });
    left -= n * per; at.n += n;
    if (at.n >= j.units) { jobs.shift(); at.n = 0; }
    if (left <= 0) break;
  }
  return parts;
}
