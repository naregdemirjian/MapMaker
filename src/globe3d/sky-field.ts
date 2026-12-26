// (D1186) What a solar system of the user's own sees in place of the app's own sky, on the card: the sky of its place in a
// galaxy (made or read elsewhere, sky-worker.ts, and laid here piece by piece as it comes), and the stars of the user's own
// star map about it (sky-near.ts). The app's own sky stays on the card beside it (renderer.ts `starField`): it is what is
// seen until the other is whole, and wherever no link leads out. The two pass into each other softly: the glow as one
// picture mixed of both, so that the globe's programs read one as before; the stars each as far as they show.
export const FLOATS = 6;
/** Room for this many stars as points (sky-place.ts makes 600,000 at most, and the young ones' clusters). */
const ROOM = 720000;

const MIX_VS = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
/** (The new sky's light is kept as its logarithm, as the app's own is: renderer.ts.) */
const MIX_FS = `#version 300 es
precision highp float;
uniform sampler2D u_new, u_was;
uniform vec2 u_size;
uniform float u_share;
out vec4 o;
void main() {
  vec3 v = exp2(16.0 * texelFetch(u_new, ivec2(gl_FragCoord.xy), 0).rgb - 16.0);
  o = vec4(u_share < 1.0 ? mix(textureLod(u_was, gl_FragCoord.xy / u_size, 0.0).rgb, v, u_share) : v, 1.0);
}`;

interface Points { vao: WebGLVertexArrayObject; buf: WebGLBuffer; count: number; texelSr: number }

export class SkyField {
  private gl: WebGL2RenderingContext;
  private aniso: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null;
  /** The place's sky: its picture as it comes, the picture the globe reads, its stars. */
  private place: { key: string; W: number; H: number; raw: WebGLTexture | null; glow: WebGLTexture | null; stars: Points; whole: boolean } | null = null;
  /** How much of it shows (0 the app's own sky, 1 this one), and what the glow is mixed for now. */
  share = 0; private mixed = -1;
  private near: Points | null = null;
  /** Which of the app's own bright stars a system of the user's own sees: invented ones as before; the real ones (it stands where the Sun does); or none (the near ones hold all of them). */
  bright: 'invented' | 'real' | 'none' = 'invented';
  private prog: { p: WebGLProgram; at: Record<'u_new' | 'u_was' | 'u_size' | 'u_share', WebGLUniformLocation | null>; vao: WebGLVertexArrayObject } | null = null;

  constructor(gl: WebGL2RenderingContext, aniso: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null) { this.gl = gl; this.aniso = aniso; }

  /** The place's sky that is here or on its way (null: none), and whether all of it has come. */
  get key(): string | null { return this.place?.key ?? null; }
  get whole(): boolean { return !!this.place?.whole; }
  /** The glow the globe reads now (null: the app's own). */
  get glow(): WebGLTexture | null { return this.share > 0 ? this.place?.glow ?? null : null; }
  /** How many stars it draws, and how much of the card's memory it takes (bytes). */
  get counts(): { stars: number; near: number; bytes: number } {
    const p = this.place, dots = p ? p.W * p.H : 0;
    return { stars: p?.stars.count ?? 0, near: this.near?.count ?? 0, bytes: (p?.raw ? 4 * dots : 0) + (p?.glow ? (4 * dots * 4) / 3 : 0) + (p ? 4 * FLOATS * ROOM : 0) + (this.near ? 4 * FLOATS * this.near.count : 0) };
  }

  /** Another place's sky is on its way (null: none): what was here is let go, and the app's own is seen until this one is whole. */
  begin(key: string | null, W = 0, H = 0): void {
    if (key === this.key) return;
    const gl = this.gl;
    this.letGo();
    if (!key) return;
    const raw = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, raw);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    this.plain(gl.NEAREST);
    this.place = { key, W, H, raw, glow: null, stars: this.points(ROOM, (((2 * Math.PI) / W) * Math.PI) / H), whole: false };
  }
  private plain(filter: number): void {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  private points(room: number, texelSr: number, data: Float32Array | null = null): Points {
    const gl = this.gl, vao = gl.createVertexArray()!, buf = gl.createBuffer()!, was = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); else gl.bufferData(gl.ARRAY_BUFFER, 4 * FLOATS * room, gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 4 * FLOATS, 12 * i); }
    gl.bindVertexArray(was);
    return { vao, buf, count: data ? data.length / FLOATS : 0, texelSr };
  }

  /** A piece of the place's picture, and some of its stars, as they come (in any order). */
  lay(key: string, at: { x: number; y: number; w: number; h: number; rgba: Uint8Array } | null, stars: Float32Array | null): void {
    const p = this.place, gl = this.gl;
    if (!p || p.key !== key || p.whole) return;
    if (at && p.raw) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.bindTexture(gl.TEXTURE_2D, p.raw);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, at.x, at.y, at.w, at.h, gl.RGBA, gl.UNSIGNED_BYTE, at.rgba);
    }
    const n = stars ? Math.min(stars.length / FLOATS, ROOM - p.stars.count) : 0;
    if (stars && n > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, p.stars.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 4 * FLOATS * p.stars.count, stars, 0, n * FLOATS);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      p.stars.count += n;
    }
  }
  /** All of it has come: from now on it may show. */
  finish(key: string): void { if (this.place?.key === key) this.place.whole = true; }

  /** As much of it shown as said: the glow mixed anew of the app's own (`was`) and this one, on the card. True when it changed. */
  show(share: number, was: WebGLTexture | undefined): boolean {
    const p = this.place, gl = this.gl;
    this.share = p?.whole && was ? Math.max(0, Math.min(1, share)) : 0;
    if (!p || this.share === 0 || this.share === this.mixed) { if (this.share === 0) this.mixed = -1; return false; }
    if (!p.raw || !was) return false;
    const own = (this.prog ??= this.program());
    if (!p.glow) {
      p.glow = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, p.glow);
      // (Half the bytes of the app's own: its steps of 1 to 3 % are finer than those the light is kept in, 4 %.)
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(p.W, p.H))) + 1, gl.R11F_G11F_B10F, p.W, p.H);
      this.plain(gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    const fb = gl.createFramebuffer()!, bound = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.glow, 0);
    gl.viewport(0, 0, p.W, p.H);
    gl.disable(gl.BLEND);
    gl.useProgram(own.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, was); gl.uniform1i(own.at.u_was, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.raw); gl.uniform1i(own.at.u_new, 0);
    gl.uniform2f(own.at.u_size, p.W, p.H); gl.uniform1f(own.at.u_share, this.share);
    gl.bindVertexArray(own.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(bound);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.bindTexture(gl.TEXTURE_2D, p.glow);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.mixed = this.share;
    // (All of it shown: the picture as it came is needed no more.)
    if (this.share === 1) { gl.deleteTexture(p.raw); p.raw = null; }
    return true;
  }
  private program(): NonNullable<SkyField['prog']> {
    const gl = this.gl, sh = (type: number, src: string): WebGLShader => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram()!, v = sh(gl.VERTEX_SHADER, MIX_VS), f = sh(gl.FRAGMENT_SHADER, MIX_FS);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`The globe’s sky: ${gl.getProgramInfoLog(p)} ${gl.getShaderInfoLog(f)}`);
    gl.deleteShader(v); gl.deleteShader(f);
    const at = Object.fromEntries((['u_new', 'u_was', 'u_size', 'u_share'] as const).map((n) => [n, gl.getUniformLocation(p, n)])) as NonNullable<SkyField['prog']>['at'];
    return { p, at, vao: gl.createVertexArray()! };
  }

  /** The stars of the user's own star map as this system sees them (six numbers each, as sky-place.ts `starPoints`; null: none), and which of the app's own bright stars show beside them. */
  setNear(stars: Float32Array | null, texelSr: number, bright: SkyField['bright']): void {
    if (this.near) { this.gl.deleteVertexArray(this.near.vao); this.gl.deleteBuffer(this.near.buf); this.near = null; }
    if (stars?.length) this.near = this.points(0, texelSr, stars);
    this.bright = bright;
  }

  /** Its stars drawn with the globe's own program for them (renderer.ts `drawStars`, which has set all but what is told here): the place's as far as it shows, the near ones all. */
  draw(pts: number, texel: (sr: number) => void): void {
    const gl = this.gl;
    for (const [s, k] of [[this.share > 0 ? this.place?.stars : null, pts * this.share], [this.near, pts]] as const) {
      if (!s?.count || k <= 0) continue;
      texel(s.texelSr);
      gl.blendColor(k, k, k, k); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
      gl.bindVertexArray(s.vao);
      gl.drawArrays(gl.POINTS, 0, s.count);
    }
  }

  private letGo(): void {
    const gl = this.gl, p = this.place;
    this.share = 0; this.mixed = -1; this.place = null;
    if (!p) return;
    gl.deleteTexture(p.raw); gl.deleteTexture(p.glow); gl.deleteVertexArray(p.stars.vao); gl.deleteBuffer(p.stars.buf);
  }
  dispose(): void { this.letGo(); this.setNear(null, 1, 'invented'); if (this.prog) { this.gl.deleteProgram(this.prog.p); this.gl.deleteVertexArray(this.prog.vao); this.prog = null; } }
}
