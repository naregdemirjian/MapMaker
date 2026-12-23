// Look 6 of the galaxies (D3009): the bench on the graphics card where a galaxy is made (galaxy6-make.ts): its pictures,
// its programs, and the work cut into jobs that can be done a slice at a time (D900: no long stretch on the card, or
// Windows resets it). Every slice sets all the state it needs, so that anything else may be drawn between two slices.

/** The kinds of work, each with its own cost a unit: a parcel through one size of flow; a cell of a light pass; a cell of
 * the gas picture; a young cluster's spot; a cluster's undrawn light strewn; a cell of the maps read back and worked on
 * the processor. */
export type MakeKind = 'parcels' | 'cells' | 'gas' | 'spots' | 'strew' | 'births';
/** What a slice held, as the engine's slices tell it (galaxy-volume.ts). */
export interface MakePart { kind: MakeKind; est: number; units: number }
/** One piece of work: `units` of a kind, done from `from` on, `step` at the least (a row of a picture); each unit `weight` times as dear as its kind's. */
export interface MakeJob { kind: MakeKind; units: number; step: number; weight: number; draw(from: number, n: number): void }

/** A cautious first guess of what a unit costs (ms), without a graphics card and with one: measured in the test browser (four processor cores), raised by half; a card's a tenth of that. */
export function guessMakeCosts(soft: boolean): Record<MakeKind, number> {
  const f = soft ? 1.5 : 0.15;
  return { parcels: 4e-5 * f, cells: 6e-5 * f, gas: 1.4e-3 * f, spots: 2.5e-3 * f, strew: 1e-3 * f, births: 1e-4 };
}

/** A picture on the card (or an array of layers), with the frame to draw into it. */
export interface Pic { tex: WebGLTexture; fb: WebGLFramebuffer | null; w: number; h: number; bytes: number }
type Value = number | boolean | readonly number[] | Float32Array | Pic;
interface Uniform { at: WebGLUniformLocation; type: number }
interface Program { p: WebGLProgram; u: Map<string, Uniform> }

/** Bytes a cell of the formats used here. */
const bytesOf = (gl: WebGL2RenderingContext, f: number): number =>
  new Map<number, number>([[gl.R16F, 2], [gl.RG16F, 4], [gl.RGBA16F, 8], [gl.R32F, 4], [gl.RGBA32F, 16], [gl.RG32UI, 8]]).get(f) ?? 4;

export class Card6 {
  readonly gl: WebGL2RenderingContext;
  /** What its pictures take on the card now, and the most they have taken (bytes). */
  held = 0; most = 0;
  private programs = new Map<string, Program>();
  private none: WebGLVertexArrayObject;
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('float targets are not available');
    this.none = gl.createVertexArray()!;
  }

  /** A program from its two shaders, made once (an error says which failed). */
  private program(vs: string, fs: string): Program {
    const kept = this.programs.get(vs + fs);
    if (kept) return kept;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`galaxy making, shader: ${gl.getShaderInfoLog(s)}`);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`galaxy making, program: ${gl.getProgramInfoLog(p)}`);
    const u = new Map<string, Uniform>();
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number; i < n; i++) {
      const a = gl.getActiveUniform(p, i)!;
      u.set(a.name.replace(/\[0\]$/, ''), { at: gl.getUniformLocation(p, a.name)!, type: a.type });
    }
    const made = { p, u };
    this.programs.set(vs + fs, made);
    return made;
  }
  /** Uses a program with these values (a picture goes to a reading place of its own). */
  private use(prog: Program, values: Record<string, Value>): void {
    const gl = this.gl;
    let unit = 0;
    gl.useProgram(prog.p);
    for (const [name, v] of Object.entries(values)) {
      const u = prog.u.get(name);
      if (!u) continue;
      if (typeof v === 'object' && 'tex' in v) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(u.at, unit++); continue; }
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

  /** A picture of w by h cells; `data`: its numbers at once (else it is to be drawn into). `smooth`: read between cells. */
  pic(w: number, h: number, format: number, smooth: boolean, data: Float32Array | Uint32Array | null = null): Pic {
    const gl = this.gl, tex = gl.createTexture()!, bytes = w * h * bytesOf(gl, format);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    const f = smooth ? gl.LINEAR : gl.NEAREST;
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (data) {
      const n = data.length / (w * h), whole = data instanceof Uint32Array;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, whole ? gl.RG_INTEGER : n === 1 ? gl.RED : n === 2 ? gl.RG : gl.RGBA, whole ? gl.UNSIGNED_INT : gl.FLOAT, data);
    }
    this.held += bytes; this.most = Math.max(this.most, this.held);
    return { tex, fb: null, w, h, bytes };
  }
  /** Lets go of a picture. */
  free(...pics: Array<Pic | null | undefined>): void {
    for (const p of pics) {
      if (!p || !p.bytes) continue;
      this.gl.deleteTexture(p.tex);
      if (p.fb) this.gl.deleteFramebuffer(p.fb);
      this.held -= p.bytes; p.bytes = 0;
    }
  }
  /** Makes a picture the one drawn into. */
  into(p: Pic): void {
    const gl = this.gl;
    if (!p.fb) {
      p.fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, p.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.tex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('galaxy making: a picture that cannot be drawn into');
    } else gl.bindFramebuffer(gl.FRAMEBUFFER, p.fb);
    gl.viewport(0, 0, p.w, p.h);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
  }

  /** Points without data added up in a picture (`units` of them, `each` for one unit), emptied first unless `on`. */
  points(kind: MakeKind, target: Pic, vs: string, fs: string, units: number, values: () => Record<string, Value>, o: { each?: number; weight?: number; on?: boolean; mask?: readonly [boolean, boolean, boolean, boolean] } = {}): MakeJob {
    const gl = this.gl, each = o.each ?? 1;
    return {
      kind, units, step: 1, weight: o.weight ?? 1,
      draw: (from, n) => {
        const prog = this.program(vs, fs);
        this.into(target);
        if (from === 0 && !o.on) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        this.use(prog, values());
        gl.bindVertexArray(this.none);
        gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
        if (o.mask) gl.colorMask(...o.mask);
        gl.drawArrays(gl.POINTS, from * each, n * each);
        gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
      },
    };
  }
  /** A program over a whole picture, some rows at a time. */
  pass(kind: MakeKind, target: Pic, vs: string, fs: string, values: () => Record<string, Value>, weight = 1): MakeJob {
    const gl = this.gl;
    return {
      kind, units: target.w * target.h, step: target.w, weight,
      draw: (from, n) => {
        const prog = this.program(vs, fs);
        this.into(target);
        this.use(prog, values());
        gl.bindVertexArray(this.none);
        gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, from / target.w, target.w, n / target.w);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
      },
    };
  }
  /** Something done at once, that costs next to nothing (or whose cost is not the card's). */
  once(f: () => void): MakeJob { return { kind: 'cells', units: 1, step: 1, weight: 1, draw: f }; }

  /** Lets go of the programs. */
  dispose(): void {
    for (const p of this.programs.values()) this.gl.deleteProgram(p.p);
    this.programs.clear();
    this.gl.deleteVertexArray(this.none);
  }
}

/**
 * Does as much of the jobs as fits `ms` (at least one step of the first), and takes what is finished off the list. The
 * engine sends these with its own fences and learns each kind's cost (`unit`: ms a unit of a kind, as known now).
 */
export function doJobs(jobs: MakeJob[], at: { n: number }, ms: number, unit: (k: MakeKind) => number): MakePart[] {
  const parts: MakePart[] = [];
  let left = ms;
  while (jobs.length) {
    const j = jobs[0], per = unit(j.kind) * j.weight, room = Math.floor(left / Math.max(per, 1e-12) / j.step) * j.step;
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
