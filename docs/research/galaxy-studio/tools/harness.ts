import { GalaxyVolume, shotOf, DETAIL } from '/home/user/MapMaker/src/space/galaxy-volume.ts';
import { makeSpaceView } from '/home/user/MapMaker/src/space/space-view.ts';
import { DEFAULT_APPEARANCE, lastMeter } from '/home/user/MapMaker/src/space/galaxy-content.ts';
import * as GLSL from '/home/user/MapMaker/src/space/galaxy-glsl.ts';
import type { GalaxySettings } from '/home/user/MapMaker/src/space/galaxy.ts';

let vol: GalaxyVolume | null = null;
const own = (seed: number, arms: number, pitch = 14, bar = true): GalaxySettings => ({ kind: 'invented', seed, systems: 600, arms, pitch, radiusLy: 50000, bar });
const b64 = async (canvas: OffscreenCanvas) => { const blob = await canvas.convertToBlob({ type: 'image/png' }); const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return btoa(s); };

// Paints a galaxy's maps at `size` to the end and waits for the card; ms.
function paintAll(g: GalaxySettings, size: number): number {
  const v: any = vol, gl: WebGL2RenderingContext = v.gl;
  const t0 = performance.now();
  let p = null;
  for (let i = 0; i < 10000 && !p; i++) p = v.prepare(g, size, 64);
  gl.finish();
  const px = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return performance.now() - t0;
}

// A plan view: the face-on maps composited straight, no ray march.
const PLAN_FS = `#version 300 es
precision highp float;
uniform sampler2D u_map;
uniform vec2 u_size;
uniform float u_E, u_R, u_disc, u_bulge, u_exp;
out vec4 o;
float asinh_(float x) { return log(x + sqrt(x * x + 1.0)); }
void main() {
  vec2 q = gl_FragCoord.xy / u_size;
  float side = max(u_size.x, u_size.y);
  vec2 xy = (gl_FragCoord.xy - 0.5 * u_size) / side * 2.0 * u_E * 1.0;
  vec2 uv = xy / (2.0 * u_E) + 0.5;
  vec4 m = textureLod(u_map, uv, 0.0);
  float r = length(xy), rho = r / u_R;
  float edge = 1.0 - smoothstep(0.84, 1.07, rho);
  float old = exp(-r / u_disc) * edge * m.a;
  float bul = exp(-pow(r / (u_bulge * 0.8), 0.9)) * 3.0;
  float tau = m.b;
  vec3 kap = vec3(0.75, 1.0, 1.3) * tau * 1.4;
  vec3 slab = (1.0 - exp(-kap)) / max(kap, vec3(1e-4));
  vec3 L = vec3(1.0, 0.86, 0.68) * old * (0.3 + 0.7 * slab) * 2.0 + vec3(0.62, 0.76, 1.0) * m.r * exp(-kap * 0.5) * 2.0 + vec3(1.0, 0.34, 0.5) * m.g * exp(-kap * 0.5) * 2.0 + vec3(1.12, 1.0, 0.8) * bul;
  L *= u_exp;
  float l = dot(L, vec3(0.2126, 0.7152, 0.0722));
  float y = asinh_(l / 0.15) / asinh_(60.0 / 0.15);
  vec3 c = l > 1e-9 ? L * (y / l) : vec3(0.0);
  o = vec4(min(c, 1.0), 1.0);
}`;


// The quick look: the face-on maps laid on the disc's plane through the camera (no ray march), with the bulge as its light along the ray.
const TILT_FS = `#version 300 es
precision highp float;
uniform vec2 u_tile, u_offset, u_jitter, u_centre, u_rot;
uniform vec3 u_eye, u_right, u_up, u_fwd;
uniform float u_focal;
uniform vec4 u_ortho;
uniform sampler2D u_map;
uniform float u_E, u_R, u_disc, u_bulge, u_exp, u_th;
out vec4 o;
float asinh_(float x) { return log(x + sqrt(x * x + 1.0)); }
void rayOf(vec2 s, out vec3 ro, out vec3 rd) {
  vec2 d = s - u_centre;
  vec2 c = vec2(d.x * u_rot.x + d.y * u_rot.y, -d.x * u_rot.y + d.y * u_rot.x);
  ro = u_eye; rd = normalize(u_fwd + u_right * (c.x / u_focal) - u_up * (c.y / u_focal));
}
void main() {
  vec2 s = vec2(gl_FragCoord.x - 0.5, u_tile.y - gl_FragCoord.y - 0.5) + u_offset + 0.5;
  vec3 ro, rd; rayOf(s, ro, rd);
  vec3 L = vec3(0.0);
  float rz = max(abs(rd.z), 1e-4);
  if (abs(rd.z) > 1e-6) {
    float tc = -ro.z / rd.z;
    if (tc > 0.0) {
      vec2 xy = (ro + rd * tc).xy;
      vec2 uv = xy / (2.0 * u_E) + 0.5;
      float foot = tc / u_focal / rz;
      vec4 m = textureLod(u_map, uv, max(0.0, log2(foot / (2.0 * u_E / 2048.0))));
      if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) m = vec4(0.0);
      float r = length(xy), rho = r / u_R;
      float edge = 1.0 - smoothstep(0.84, 1.07, rho);
      float old = exp(-r / u_disc) * edge * m.a;
      // (Seen at a slant, the dust is crossed further: tau over the cosine.)
      vec3 kap = vec3(0.75, 1.0, 1.3) * m.b * 1.4 / rz;
      vec3 slab = (1.0 - exp(-kap)) / max(kap, vec3(1e-4));
      L += (vec3(1.0, 0.86, 0.68) * old * (0.3 + 0.7 * slab) * 2.0 + vec3(0.62, 0.76, 1.0) * m.r * exp(-kap * 0.5) * 2.0 + vec3(1.0, 0.34, 0.5) * m.g * exp(-kap * 0.5) * 2.0) / rz * 0.5;
    }
  }
  // The bulge: its light along the ray, from the ray's nearest approach to the middle (flattened 0.58).
  vec3 q = vec3(1.0, 1.0, 1.0 / 0.58);
  vec3 o2 = ro * q, d2 = normalize(rd * q);
  float tN = -dot(o2, d2);
  float dmin = length(o2 + d2 * max(tN, 0.0));
  L += vec3(1.12, 1.0, 0.8) * exp(-pow(dmin / (u_bulge * 0.8), 0.9)) * 3.0;
  L *= u_exp;
  float l = dot(L, vec3(0.2126, 0.7152, 0.0722));
  float y = asinh_(l / 0.15) / asinh_(60.0 / 0.15);
  vec3 c = l > 1e-9 ? L * (y / l) : vec3(0.0);
  o = vec4(min(c, 1.0), 1.0);
}`;

(window as any).run = async (o: any) => {
  vol ??= new GalaxyVolume();
  const v: any = vol, gl: WebGL2RenderingContext = v.gl;
  const out: any = {};
  if (o.what === 'ext') {
    const names = ['KHR_parallel_shader_compile', 'EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_texture_norm16', 'EXT_disjoint_timer_query_webgl2', 'WEBGL_multi_draw', 'EXT_float_blend', 'OVR_multiview2'];
    for (const n of names) out[n] = !!gl.getExtension(n);
    out.MAX_DRAW_BUFFERS = gl.getParameter(gl.MAX_DRAW_BUFFERS);
    out.MAX_UNIFORM_BLOCK_SIZE = gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE);
    out.MAX_3D_TEXTURE_SIZE = gl.getParameter(gl.MAX_3D_TEXTURE_SIZE);
    out.MAX_ARRAY_TEXTURE_LAYERS = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS);
    return out;
  }
  if (o.what === 'maps') {
    // Warm up the map shader (first draw builds it).
    out.warm = paintAll(own(901, 4), 256);
    for (const size of [256, 512, 1024, 2048]) out['size' + size] = Math.round(paintAll(own(910 + size, 4), size));
    for (const arms of [1, 2, 4, 8]) out['arms' + arms + '@1024'] = Math.round(paintAll(own(950 + arms, arms), 1024));
    for (const arms of [1, 8]) out['arms' + arms + '@2048'] = Math.round(paintAll(own(970 + arms, arms), 2048));
    return out;
  }
  if (o.what === 'plan') {
    // The plan view: compile, then draw at the studio's preview size.
    const g = own(21, 2, 22, true);
    paintAll(g, o.map ?? 1024);
    const t0 = performance.now();
    const mk = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)!); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, GLSL.FULLSCREEN_VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, PLAN_FS)); gl.linkProgram(prog);
    const W = o.W, H = o.H;
    const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    const fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const draw = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.useProgram(prog);
      const p = v.prepared;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex);
      const u = (n: string) => gl.getUniformLocation(prog, n);
      gl.uniform1i(u('u_map'), 0); gl.uniform2f(u('u_size'), W, H); gl.uniform1f(u('u_E'), p.params.E); gl.uniform1f(u('u_R'), p.params.R);
      gl.uniform1f(u('u_disc'), p.params.disc[0]); gl.uniform1f(u('u_bulge'), p.params.bulgeSize); gl.uniform1f(u('u_exp'), o.exp ?? 12);
      gl.bindVertexArray(v.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    };
    draw();
    out.planFirstMs = Math.round(performance.now() - t0);
    const t1 = performance.now();
    for (let i = 0; i < 5; i++) draw();
    out.planMs = Math.round((performance.now() - t1) / 5);
    const px = new Uint8ClampedArray(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const img = new ImageData(W, H); for (let r = 0; r < H; r++) img.data.set(px.subarray((H - 1 - r) * W * 4, (H - r) * W * 4), r * W * 4);
    const c = new OffscreenCanvas(W, H); c.getContext('2d')!.putImageData(img, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    out.png = await b64(c);
    return out;
  }

  if (o.what === 'tilt') {
    const g = own(21, 2, 22, true);
    paintAll(g, 2048);
    const view = makeSpaceView(o.cam, o.W, o.H, 60000, false);
    const shot = shotOf(view, 1);
    const mk = (type: number, src: string) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)!); return sh; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, GLSL.FULLSCREEN_VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, TILT_FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)!);
    const P = { p: prog, u: (n: string) => gl.getUniformLocation(prog, n) };
    const W = o.W, H = o.H;
    const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    const fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const draw = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H); gl.useProgram(prog);
      v.camera(P, shot, 0, 0, W, H, [0.5, 0.5]);
      const p = v.prepared;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex);
      gl.uniform1i(P.u('u_map'), 0); gl.uniform1f(P.u('u_E'), p.params.E); gl.uniform1f(P.u('u_R'), p.params.R);
      gl.uniform1f(P.u('u_disc'), p.params.disc[0]); gl.uniform1f(P.u('u_bulge'), p.params.bulgeSize); gl.uniform1f(P.u('u_exp'), o.exp ?? 12);
      gl.bindVertexArray(v.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    };
    const t0 = performance.now(); draw(); out.firstMs = Math.round(performance.now() - t0);
    const t1 = performance.now(); for (let i = 0; i < 5; i++) draw(); out.ms = Math.round((performance.now() - t1) / 5);
    const px = new Uint8ClampedArray(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const img = new ImageData(W, H); for (let r = 0; r < H; r++) img.data.set(px.subarray((H - 1 - r) * W * 4, (H - r) * W * 4), r * W * 4);
    const c = new OffscreenCanvas(W, H); c.getContext('2d')!.putImageData(img, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    out.png = await b64(c);
    return out;
  }
  if (o.what === 'sample') {
    // One 3D sample (working detail) at a preview size, by steps, through still() with 1 sample (the still's small copy at 1 sample too).
    const g = own(21, 2, 22, true);
    paintAll(g, 2048);
    const view = makeSpaceView(o.cam, o.W, o.H, 60000, false);
    (DETAIL as any).work = { ...DETAIL.work, steps: o.steps ?? 40 };
    vol.still(g, DEFAULT_APPEARANCE, view, 1, false, 1); // warm
    const t0 = performance.now();
    const c = vol.still(g, DEFAULT_APPEARANCE, view, 1, false, o.n ?? 2)!;
    const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    out.ms = Math.round(performance.now() - t0);
    out.exposure = lastMeter.exposure;
    if (o.png) { const copy = new OffscreenCanvas(c.width, c.height); copy.getContext('2d')!.drawImage(c, 0, 0); out.png = await b64(copy); }
    (DETAIL as any).work = { ...DETAIL.work, steps: 40 };
    return out;
  }
  if (o.what === 'compile') {
    // A variant of the volume program: compile and link, then the first draw (what the card defers), with and without the parallel-compile extension's polling.
    const ext = gl.getExtension('KHR_parallel_shader_compile');
    const res: any = {};
    for (const tag of ['a', 'b']) {
      const src = GLSL.VOLUME_FS.replace('< 0.002) break;', tag === 'a' ? '< 0.0021) break;' : '< 0.0023) break;');
      const t0 = performance.now();
      const mk = (type: number, s: string) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
      const prog = gl.createProgram()!;
      gl.attachShader(prog, mk(gl.VERTEX_SHADER, GLSL.FULLSCREEN_VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, src)); gl.linkProgram(prog);
      const tLink = performance.now() - t0;
      let polls = 0;
      if (ext) { while (!gl.getProgramParameter(prog, (ext as any).COMPLETION_STATUS_KHR)) { polls++; await new Promise((r) => setTimeout(r, 5)); } }
      const tReady = performance.now() - t0;
      const ok = gl.getProgramParameter(prog, gl.LINK_STATUS);
      // first draw at 8x8
      const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 8, 8);
      const fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, 8, 8); gl.useProgram(prog); gl.bindVertexArray(v.empty);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_steps'), 4);
      const t1 = performance.now();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint16Array(4 * 64); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4));
      const tDraw = performance.now() - t1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      res[tag] = { linkCallMs: Math.round(tLink), readyMs: Math.round(tReady), polls, ok, firstDrawMs: Math.round(tDraw) };
    }
    return res;
  }
  return out;
};
(window as any).ready = true;
