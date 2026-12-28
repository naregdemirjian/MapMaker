// (D3031) The page of moving.ts: the map's own view of a galaxy (View6) played frame by frame by a clock of ours, on a card of a speed of ours, so that a
// drag looks here, where there is no graphics card, as it does on one. Each frame can be kept, and the finished picture of that very camera taken after.
import { DEFAULT_GALAXY, galaxyModel } from '../../../../src/space/galaxy.ts';
import { summaryOf } from '../../../../src/space/galaxy-design.ts';
import { DEFAULT_APPEARANCE } from '../../../../src/space/galaxy-look.ts';
import { Card6 } from '../../../../src/space/galaxy6-card.ts';
import { guessPhotoCosts } from '../../../../src/space/galaxy6-photo.ts';
import { finePrograms, Live6 } from '../../../../src/space/galaxy6-live.ts';
import { PACES } from '../../../../src/space/galaxy6-live-pace.ts';
import type { Kind6 } from '../../../../src/space/galaxy6-ready.ts';
import { View6 } from '../../../../src/space/galaxy6-view.ts';
import { finesOf, galaxyLens, newMilkyWay, plan6Key, plan6Of, setLook6 } from '../../../../src/space/galaxy6-view-on.ts';
import { makeSpaceView, spaceCamera } from '../../../../src/space/space-view.ts';
import { trialDesign, type Trial } from '../b4/trial.ts';
import { netPrograms } from '../../../../src/space/galaxy6-net.ts';

const w = window as any;
/** A camera: latitude, longitude, zoom, what it looks at (light-years), its turn. */
export type Cam = readonly [number, number, number, number?, number?, number?, number?];
/** The clock the view sees: it stands still but for `tick`. */
let clock = 0; const real = performance.now.bind(performance); performance.now = () => clock;
/** A card so many times as fast as the first guess for one (galaxy6-photo.ts), whose slices are done by the next frame; 0: as many as asked for, at once. */
let speed = 1; const guess = guessPhotoCosts(false) as Record<string, number>, spent: Record<string, number> = {};
const unit = (k: Kind6): number => (guess[k] ?? 1e-6) / speed;
let given = 0;
const settings = (o: Trial | null): any => { if (!o) return { ...DEFAULT_GALAXY, ...newMilkyWay() }; const d = trialDesign(o); return { ...summaryOf(d), kind: 'invented', v: 2, design: d }; };
let view: View6, canvas: OffscreenCanvas, gl: WebGL2RenderingContext, g: any, W = 0, H = 0, at: Cam = [50, -60, 0], pumps: Array<() => void> = [], free = false;
const spaceOf = (c: Cam): any => makeSpaceView({ ...spaceCamera(c[2]), lat: c[0], lon: c[1], rotation: c[6] ?? 0, target: [c[3] ?? 0, c[4] ?? 0, c[5] ?? 0] } as any, W, H, galaxyModel(g).radiusLy, false, galaxyLens(g));
/** (The far sky slides past and is dimmed while the view turns: left out, unless it is asked for, so that the galaxy alone is compared.) */
let look = { ...DEFAULT_APPEARANCE, background: 0 };
const seen = (): any => view.view(plan6Key(g), () => plan6Of(g), finesOf(g), look, spaceOf(at), 1, false, clock, false);
const text = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const taken = (c: OffscreenCanvas | ImageBitmap): string => { const d = new OffscreenCanvas(W, H), t = d.getContext('2d')!; t.drawImage(c, 0, 0, W, H); const a = t.getImageData(0, 0, W, H).data, b = new Uint8Array(3 * W * H); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) b[3 * i + k] = a[4 * i + k]; return text(b); };
/** The card done with all it was given. */
const wait = async (): Promise<void> => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush(); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((r) => setTimeout(r, 1)); gl.deleteSync(f); };

/** A galaxy (none: the Milky Way of new maps), `size` true: as the app makes it. `card`: the way of making a moving view's pictures (galaxy6-view-on.ts, `quick`). */
w.begin = async (o: Trial | null, size: boolean | 'tiny', width: number, height: number, quick?: number, sky = false, stars = true): Promise<void> => {
  look = { ...DEFAULT_APPEARANCE, ...(sky ? {} : { background: 0 }), ...(stars ? {} : { stars: 0 }) }; setLook6(size, quick); w.pace = (k: number): void => { setLook6(size, -1 - k); (view as any).pacer.at = k; }; W = width; { const l = w.LIVE; if (l) for (const p of PACES as any[]) { if (l.by) p.above = p.side = l.by; if (l.stars) p.stars = l.stars; if (l.scale) p.scale = l.scale; if (l.long) p.long = l.long; } } H = height; g = settings(o); canvas = new OffscreenCanvas(1, 1); gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext;
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  // (as if on a card: `soft` false, or the pictures at rest would come beside the page, by buffers, by the real clock)
  view = new View6(new Card6(gl), canvas, { allow: () => (free ? 1e4 : given), sent: (parts) => { for (const p of parts) { given = Math.max(given - p.est, 0); spent[p.kind] = (spent[p.kind] ?? 0) + p.units; } }, pump: (f) => { pumps.push(f); }, unit }, false);
  // (the faint stars are laid for the pace the page itself stands at, which is the coarsest here: it is held at the one asked for, as the light's is)
  if (quick !== undefined && quick < 0) (view as any).pacer.at = -1 - quick;
};
/** The camera at rest there until the finished picture is seen. */
w.rest = async (c: Cam): Promise<{ rgb: string; ms: number }> => {
  const t0 = real(); at = c; free = true; let r: any = null;
  for (let n = 0; ; n++) { clock += 50; pumps = []; r = seen(); if (r?.done) break; const s = view.state; if (s?.error) throw new Error(s.error); for (const f of pumps) f(); await wait(); await new Promise((q) => setTimeout(q, r ? 0 : 20)); if (real() - t0 > 1.5e6) throw new Error(`not done: ${JSON.stringify(view.state)}`); }
  free = false; return { rgb: taken(r.canvas), ms: real() - t0 };
};
/** One frame after another, a 60th of a second apart: the camera of each; the pictures of those named are kept, with what the card was given since the last. */
w.frames = async (cams: Cam[], keep: number[], fast: number, step = 1000 / 60): Promise<Array<{ n: number; rgb: string; of: string }>> => {
  speed = fast; const out: Array<{ n: number; rgb: string; of: string }> = []; for (const k of Object.keys(spent)) spent[k] = 0;
  for (let n = 0; n < cams.length; n++) {
    clock += step; at = cams[n]; pumps = []; given = 40; const r = seen(), s = view.state; if (s?.error) throw new Error(s.error);
    await wait(); if (keep.includes(n)) out.push({ n, rgb: taken(r?.canvas ?? canvas), of: JSON.stringify({ pictures: s?.pictures, spent }) });
  }
  return out;
};
/** The finished galaxy is laid away in the browser, for the next run (no longer than a minute is waited for that). */
w.laid = async (): Promise<boolean> => { free = true; for (const t0 = real(); real() - t0 < 6e4 && !view.state!.kept;) { clock += 50; pumps = []; seen(); for (const f of pumps) f(); await wait(); await new Promise((q) => setTimeout(q, 10)); } free = false; return view.state!.kept; };
/** How many stars the pictures of the view last seen have: at rest, and while it moves. */
w.many = (): unknown => { const r = (view as any).galaxy.now, e = (view as any).wish.eye; return { rest: r.resting.stars.many, moving: r.moving.stars.many, deep: r.resting.deep, few: r.moving.deep, px: e.distance / e.focal }; };
w.now = () => ({ clock, state: view.state });
w.VIEW = (): View6 => view;
/** What a frame of a moving view is asked for, for a camera: nothing is drawn. */
w.caught = (c: Cam): unknown => { const was = Live6.prototype.frame; let got: unknown = null; Live6.prototype.frame = function (r, w) { got = { r, ...w }; return []; }; try { clock += 400; seen(); at = [c[0] + 0.01, ...c.slice(1)] as unknown as Cam; clock += 16; seen(); at = c; clock += 16; seen(); } finally { Live6.prototype.frame = was; } return got; };
/** The card waited for: a picture of one pixel asked back. */
let one: { tex: WebGLTexture; fb: WebGLFramebuffer; to: Uint8Array } | null = null;
const away = (ask: boolean): void => {
  if (!one) { one = { tex: gl.createTexture()!, fb: gl.createFramebuffer()!, to: new Uint8Array(4) }; const b = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindTexture(gl.TEXTURE_2D, one.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, one.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, one.tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, b); }
  const b = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, one.fb); gl.clear(gl.COLOR_BUFFER_BIT); if (ask) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one.to); gl.bindFramebuffer(gl.FRAMEBUFFER, b);
};
const mid = (t: number[]): number => [...t].sort((a, b) => a - b)[t.length >> 1];
w.AWAY = away; w.REAL = real;
/** What each part of a moving view's frame costs on this card: the middle of so many frames after the first ones, in ms (each part drawn `times` over, then the card waited for). */
w.parts = async (cams: Cam[], times = 1, skip = 4): Promise<Array<{ part: string; ms: number }>> => {
  const was = Live6.prototype.frame, all: number[][] = [], names: string[] = [], idle: number[] = []; let n = -1;
  // (what asking and changing to and fro cost by themselves)
  for (let i = 0; i < 40; i++) { away(true); const t = real(); for (let k = 0; k < times; k++) away(false); away(true); idle.push(real() - t); }
  Live6.prototype.frame = function (this: Live6, ...a: Parameters<Live6['frame']>) { return was.apply(this, a).map((j, i) => ({ ...j, units: j.units, step: j.step, draw: (from: number, m: number) => { away(true); const t = real(); for (let k = 0; k < times; k++) { j.draw(from, m); away(false); } away(true); names[i] = `${j.kind} ${j.units}`; if (n >= skip) (all[i] ??= []).push((real() - t - mid(idle)) / times); } })); };
  try { for (n = 0; n < cams.length; n++) { clock += 1000 / 60; at = cams[n]; pumps = []; given = 40; seen(); await wait(); } } finally { Live6.prototype.frame = was; }
  return all.map((t, i) => ({ part: names[i], ms: mid(t) }));
};
/** What the picture at rest of the view last seen costs, kind by kind: how many units, how long they took in all (ms), each job given whole and waited for. */
w.still = async (): Promise<Array<{ kind: string; units: number; ms: number }>> => {
  const v = view as any, all = new Map<string, { units: number; ms: number }>(), idle: number[] = []; for (let i = 0; i < 20; i++) { away(true); const t = real(); away(true); idle.push(real() - t); }
  const list = [...v.restJob(v.galaxy.now, v.wish, 0).list, ...v.finerJob(v.galaxy.now, v.wish).list] as Array<{ kind: string; units: number; step: number; draw(from: number, n: number): void; ready?: () => boolean }>;
  for (const j of list) { const { units } = j; away(true); const t = real(); for (let a = 0; a < units; ) { const n = Math.min(units - a, Math.max(j.step, Math.floor(units / 4 / j.step + 1) * j.step)); j.draw(a, n); a += n; } away(true); const s = all.get(j.kind) ?? { units: 0, ms: 0 }; s.units += units * ((j as any).weight ?? 1); s.ms += Math.max(real() - t - mid(idle), 0); all.set(j.kind, s); }
  return [...all].map(([kind, s]) => ({ kind, ...s }));
};
/** Frames without a part of them, for what it adds: 'light' (the rays and what is made of them), 'stars', 'veils' (the dust looked up before them), 'develop', 'show' (laid on the canvas); 'before': the dust before the stars of the same frame; '': whole ones again. */
const FRAME = Live6.prototype.frame, LAY = (View6.prototype as any).lay; type Job = ReturnType<Live6['frame']>[number];
const partOf = (j: Job, i: number, all: Job[]): string => (j.kind === 'stars' ? (j.step === 1 ? 'stars' : 'veils') : i < 4 ? 'light' : j.kind === 'sky' ? 'sky' : all.slice(0, i).some((x) => x.kind === 'stars') || i > 4 ? 'develop' : 'light');
w.without = (what: string): void => {
  Live6.prototype.frame = what && what !== 'show' ? function (this: Live6, ...a: Parameters<Live6['frame']>) { const all = FRAME.apply(this, a); if (what !== 'before') return all.filter((j, i) => partOf(j, i, all) !== what); const v = all.filter((j, i) => partOf(j, i, all) === 'veils'); return [...all.slice(0, 4), ...v, ...all.slice(4).filter((j) => !v.includes(j))]; } : FRAME;
  (View6.prototype as any).lay = what === 'show' ? () => {} : LAY;
};
/** Whole frames one after another, as fast as the card takes them: how long each (ms; the middle of some runs of ten), and how long the page was busy with handing one over. */
w.fast = async (cams: Cam[], runs = 5): Promise<{ ms: number; page: number }> => {
  const t: number[] = []; let n = 0, page = 0, m = 0; const step = (): void => { clock += 1000 / 60; at = cams[n++ % cams.length]; pumps = []; given = 40; seen(); };
  for (let i = 0; i < 6; i++) { step(); away(true); await new Promise((r) => setTimeout(r, 0)); }
  for (let r = 0; r < runs; r++) { away(true); const t0 = real(); for (let i = 0; i < 10; i++) { const a = real(); step(); page += real() - a; m++; } away(true); t.push((real() - t0) / 10); await new Promise((q) => setTimeout(q, 0)); }
  return { ms: mid(t), page: page / m };
};
/** Every program of a moving view, for every kind of galaxy: made anew on this card; how long that takes, how many pictures it reads, what is wrong with it. */
w.programs = async (width = 64, height = 64): Promise<Array<{ of: string; reads: number; ms: number; wrong: string }>> => {
  canvas ??= new OffscreenCanvas(width, height); gl ??= canvas.getContext('webgl2') as WebGL2RenderingContext; const all = new Map<string, readonly [string, string, string]>();
  for (const [kind, h] of Object.entries(KINDS)) for (const side of [true, false]) finePrograms(h, side, side ? 'moving' : null).forEach(([vs, fs], i) => { if (!all.has(vs + fs)) all.set(vs + fs, [vs, fs, `${kind}${side ? ', from the side' : ''} ${i}`]); });
  netPrograms().forEach(([vs, fs], i) => all.set(vs + fs, [vs, fs, `the net ${i}`]));
  const out: Array<{ of: string; reads: number; ms: number; wrong: string }> = [], SAMPLERS = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_2D_ARRAY, gl.UNSIGNED_INT_SAMPLER_2D, gl.INT_SAMPLER_2D]);
  for (const [vs, fs, of] of all.values()) {
    const t = real(), p = gl.createProgram()!, made = [vs, fs].map((s, i) => { const x = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!; gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p); const ok = gl.getProgramParameter(p, gl.LINK_STATUS); let reads = 0;
    if (ok) for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(p, i)!; if (SAMPLERS.has(u.type)) reads += u.size; }
    out.push({ of, reads, ms: real() - t, wrong: ok ? '' : `${made.map((x) => gl.getShaderInfoLog(x)).join(' ')} ${gl.getProgramInfoLog(p)}`.trim().slice(0, 600) }); for (const x of made) gl.deleteShader(x); gl.deleteProgram(p); await new Promise((r) => setTimeout(r, 0));
  }
  return out;
};
const kindOf = (facts: object, more: object): any => ({ facts: { unit: 1, ...facts }, near: null, lifted: { body: 1, high: 0, wide: 1 }, tint: null, ...more });
/** (As galaxy6-photo.ts tells them apart: with its finer pieces, with something of its own, small, painted, and by the three kinds of raised gas.) */
const KINDS: Record<string, any> = {
  plain: kindOf({}, {}), finer: kindOf({}, { near: {} }), 'finer, one torn layer': kindOf({ sway: 1 }, { near: {}, lifted: { high: 0, web: 0.5 } }), 'finer, a burst': kindOf({ sway: 1 }, { near: {}, lifted: { high: 0, blown: true } }),
  own: kindOf({ own: { around: {} } }, { near: {} }), 'own, one torn layer': kindOf({ sway: 1, own: { around: {} } }, { near: {}, lifted: { high: 0, web: 1 } }), 'own, painted': kindOf({ sway: 1, own: {} }, { near: {}, tint: {} }), 'own, painted, coarse': kindOf({ own: {} }, { tint: {} }), small: kindOf({ unit: 0.05, own: {} }, { near: {} }), soft: kindOf({ own: {} }, { lifted: { high: 0.3 } }),
};
/** The numbers in a picture that are none (infinite, or no number at all), by their bits: a card may leave a question for them out. For each block of sixteen by sixteen: how many places have one, the largest of the others, where the last one is, which of its four numbers. */
const HOLES = (kind: string): string => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D; uniform ${kind} u_p; uniform int u_layer; out vec4 o;
void main() {
  ivec2 c = 16 * ivec2(gl_FragCoord.xy), n = textureSize(u_p, 0).xy; o = vec4(0.0);
  for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) { ivec2 k = c + ivec2(x, y); if (k.x >= n.x || k.y >= n.y) continue; vec4 v = texelFetch(u_p, ${kind === 'sampler2D' ? 'k' : 'ivec3(k, u_layer)'}, 0); uvec4 b = uvec4(equal(floatBitsToUint(v) & 0x7f800000u, uvec4(0x7f800000u)));
    if (b.x + b.y + b.z + b.w > 0u) { o.x += 1.0; o.z = float(k.x + 4096 * k.y); o.w = float(b.x + 2u * b.y + 4u * b.z + 8u * b.w); } else o.y = max(o.y, max(max(abs(v.x), abs(v.y)), max(abs(v.z), abs(v.w)))); }
}`;
type Hole = { of: string; many: number; most: number; at: [number, number, number]; which: number };
const scans = new Map<string, WebGLProgram>(); let scanTo: { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number } | null = null;
const FLOATS = (): Set<number> => new Set([gl.RGBA16F, gl.R16F, gl.RG16F, gl.RGBA32F, gl.R32F, gl.RG32F]);
/** A picture looked through (all its layers). */
const holesIn = (of: string, p: any): Hole => {
  const flat = !p.deep, target = flat ? gl.TEXTURE_2D : p.apart ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_3D, kind = flat ? 'sampler2D' : p.apart ? 'sampler2DArray' : 'sampler3D', out: Hole = { of, many: 0, most: 0, at: [-1, -1, -1], which: 0 };
  let q = scans.get(kind); if (!q) { q = gl.createProgram()!; for (const [t, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, HOLES(kind)]] as const) { const x = gl.createShader(t)!; gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(q, x); } gl.linkProgram(q); if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(q) ?? ''); scans.set(kind, q); }
  const W0 = Math.ceil(p.w / 16), H0 = Math.ceil(p.h / 16), b = gl.getParameter(gl.FRAMEBUFFER_BINDING), had = gl.getParameter(gl.CURRENT_PROGRAM), unit = gl.getParameter(gl.ACTIVE_TEXTURE), port = gl.getParameter(gl.VIEWPORT); gl.activeTexture(gl.TEXTURE0); const on2 = gl.getParameter(gl.TEXTURE_BINDING_2D), on = flat ? on2 : gl.getParameter(p.apart ? gl.TEXTURE_BINDING_2D_ARRAY : gl.TEXTURE_BINDING_3D);
  if (!scanTo || scanTo.w < W0 || scanTo.h < H0) { if (scanTo) { gl.deleteTexture(scanTo.tex); gl.deleteFramebuffer(scanTo.fb); } const w1 = Math.max(W0, scanTo?.w ?? 0), h1 = Math.max(H0, scanTo?.h ?? 0), tex = gl.createTexture()!, fb = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w1, h1); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); scanTo = { tex, fb, w: w1, h: h1 }; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, scanTo.fb); gl.viewport(0, 0, W0, H0); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.useProgram(q); gl.bindTexture(gl.TEXTURE_2D, on2); gl.bindTexture(target, p.tex); gl.uniform1i(gl.getUniformLocation(q, 'u_p'), 0); const d = new Float32Array(4 * W0 * H0);
  for (let l = 0; l < Math.max(p.deep, 1); l++) { gl.uniform1i(gl.getUniformLocation(q, 'u_layer'), l); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, W0, H0, gl.RGBA, gl.FLOAT, d); for (let i = 0; i < d.length; i += 4) { if (d[i]) { out.many += d[i]; out.at = [d[i + 2] % 4096, Math.floor(d[i + 2] / 4096), l]; out.which |= d[i + 3]; } if (d[i + 1] > out.most) out.most = d[i + 1]; } }
  gl.bindTexture(target, on); gl.bindTexture(gl.TEXTURE_2D, on2); gl.activeTexture(unit); gl.useProgram(had); gl.viewport(port[0], port[1], port[2], port[3]); gl.bindFramebuffer(gl.FRAMEBUFFER, b); return out;
};
/** Every picture of numbers something has. */
const picturesOf = (from: Record<string, unknown>): Array<[string, any]> => {
  const out: Array<[string, any]> = [], had = new Set<unknown>(), kinds = FLOATS();
  const walk = (of: string, o: any, deep: number): void => { if (!o || typeof o !== 'object' || had.has(o) || deep > 7 || o instanceof WebGL2RenderingContext || o instanceof Card6 || ArrayBuffer.isView(o)) return; had.add(o); if (o.tex) { if (kinds.has(o.format) && o.w > 1) out.push([of, o]); return; } for (const [k, v] of o instanceof Map ? o.entries() : Object.entries(o)) walk(`${of}.${String(k).slice(0, 24)}`, v, deep + 1); };
  for (const [k, v] of Object.entries(from)) walk(k, v, 0); return out;
};
/** One place of a picture. */
const placeOf = (p: any, x: number, y: number): number[] => { const b = gl.getParameter(gl.FRAMEBUFFER_BINDING), f = gl.createFramebuffer(), d = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.tex, 0); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, d); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.deleteFramebuffer(f); return [...d]; };
const said = (l: number[]): string => l.map((x) => (Number.isFinite(x) ? x.toPrecision(4) : String(x))).join(' ');
/** The rays' program with some places of it otherwise; what it held at the first step whose dust is no number (in the pictures of the light, the depth, the dust before), written out in three parts. */
const at1 = (s: string, a: string, b: string): string => { const i = s.indexOf(a); if (i < 0) return s; return s.slice(0, i) + b + s.slice(i + a.length); }, STEP = 'tau += rho * ds;';
const toldAs = (s: string, light: string, deep: string, before: string): string => at1(at1(at1(s, 'void main() {\n  o_light', '\n#ifdef CLOSE\n#define TWO u2, al.x\n#else\n#define TWO 0.0, 0.0\n#endif\nbool none_(float x) { return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u; }\nvoid main() {\n  bool found = false; vec4 d0 = vec4(-1.0), d1 = d0, d2 = d0;\n  o_light'), STEP, `if (!found && (none_(rho) || none_(ds) || none_(tau + rho * ds))) { found = true; d0 = vec4(${light}); d1 = vec4(${deep}); d2 = vec4(${before}); } ${STEP}`), 'o_before = before;\n#endif\n', 'o_before = d2;\n#endif\n o_light = d0; o_deep = d1;\n').replace(/o_light = vec4\(L \+ Y, dot\(Y, vec3\(1\.0 \/ 3\.0\)\)\);/, '');
const OTHERWISE: Record<string, (s: string) => string> = {
  'as it is': (s) => s,
  'no root of less than nothing': (s) => s.replaceAll('sqrt(1.0 - exp(-q * (1.2732395 + 0.147 * q) / (1.0 + 0.147 * q)))', 'sqrt(max(1.0 - exp(-q * (1.2732395 + 0.147 * q) / (1.0 + 0.147 * q)), 0.0))'),
  'without its threads': (s) => at1(s, 'rho += threads(', 'rho += 0.0 * threads('),
  'without the heart': (s) => s.replaceAll('u_heart * cusp(p, q)', 'vec3(0.0)'),
  'without the finer pieces\' two parts': (s) => at1(s, 'rho = both(0.5 * (a.c + g.c), 0.5 * (a.c2 + g.c2), u.x, u2, al);', 'rho = 0.5 * (a.c + g.c) * u.x + 0.5 * (a.c2 + g.c2) * u2;'),
  'each of its sums by the book (isnan)': (s) => at1(s, STEP, `if (isnan(rho)) rho = 0.0; ${STEP}`),
};
/**
 * Whether every number of a moving view is one, frame after frame: a number that is none is kept by the pictures the next frames are made from, and shows black where a star has it (Apple's cards; others hide some). `most`: the largest numbers of all
 * frames, picture by picture (a half-float holds 65,504 at the most). At the first frames whose rays bring one: where, what the program held there, and which of some changes of it is without.
 */
w.holes = async (cams: Cam[], tellings = 3, broken = false): Promise<string[]> => {
  const out: string[] = [], most = new Map<string, number>(), many = new Map<string, [number, number]>(), v = view as any, light = (Live6.prototype as any).light; let rays: any = null, left = tellings;
  (Live6.prototype as any).light = function (this: any, ...a: any[]) { const l = light.apply(this, a); rays = { job: l[0], few: this.few, eye: a[1], by: a[4], turn: a[5] }; return l; };
  const all = picturesOf({ view: v }), bad = all.map(([of, p]) => holesIn(of, p)).filter((h) => h.many); out.push(`at rest: ${all.length} pictures; with numbers that are none: ${bad.map((h) => `${h.of} ${h.many} (at ${h.at}, ${h.which})`).join(', ') || 'none of them'}`);
  const card0 = v.card, own = card0.program, spoil = (s: string): string => (broken ? at1(s, STEP, `if (length(px) < 1.0 && u_shift > 0.5) rho = sqrt(-1.0 - abs(rho)); ${STEP}`) : s), deep = (fs: string): boolean => fs.includes('o_before') || fs.includes('o_deep = vec4(0.0)'), whole = (): void => { if (broken) card0.program = function (this: any, vs: string, fs: string) { return own.call(this, vs, deep(fs) ? spoil(fs) : fs); }; else delete card0.program; };
  whole();
  try {
    for (const [n, c] of cams.entries()) {
      clock += 1000 / 60; at = c; pumps = []; given = 40; rays = null; seen(); await wait(); const lists = v.galaxy?.now?.lists ?? v.galaxy?.lists;
      const found = picturesOf({ live: v.live, lists }).filter(([of]) => !/\.(star|shine)$/.test(of)).map(([of, p]) => [holesIn(of, p), p] as const);
      for (const [h] of found) { most.set(h.of, Math.max(most.get(h.of) ?? 0, h.most)); if (h.many) { const [f, m] = many.get(h.of) ?? [n, 0]; many.set(h.of, [f, Math.max(m, h.many)]); } }
      const h = found.map((x) => x[0]).find((x) => x.many && /few\.(before|met|light)$/.test(x.of)); if (!h || !rays || left-- <= 0) continue;
      const [x, y] = h.at, f = rays.few, eye = rays.eye, px = [rays.by[0] * x + rays.turn[0] + 0.5 - eye.width / 2, rays.by[1] * y + rays.turn[1] + 0.5 - eye.height / 2];
      out.push(`frame ${n}: ${h.of} has ${h.many} that are none, the last at ${x}, ${y} (${said(px)} pixels from the middle of ${eye.width} x ${eye.height}): its light ${said(placeOf(f.light, x, y))}; how deep ${said(placeOf(f.met, x, y))}; the dust before ${f.before ? said(placeOf(f.before, x, y)) : '-'}`);
      const with_ = (change: (s: string) => string): void => { card0.program = function (this: any, vs: string, fs: string) { return own.call(this, vs, deep(fs) ? change(spoil(fs)) : fs); }; try { rays.job.draw(0, rays.job.units); } catch (e) { out.push(`   ${String(e).slice(0, 300)}`); } finally { whole(); } };
      for (const [what, l, d, b] of [['the steps\' ends over the sheet, over the plane', 'e, f, A, B', 'a.s, g.s, a.c, g.c', 'u.x, ds, t, float(n)'], ['the broad part; where', 'e2, f2, TWO', 'a.s2, g.s2, a.c2, g.c2', 'p.xyz, rho']] as const) { with_((s) => toldAs(s, l, d, b)); out.push(`   ${what}: ${l} = ${said(placeOf(f.light, x, y))}; ${d} = ${said(placeOf(f.met, x, y))}; ${b} = ${f.before ? said(placeOf(f.before, x, y)) : '-'}`); }
      for (const [what, change] of Object.entries(OTHERWISE)) { with_(change); const a = holesIn('', f.met), b = f.before ? holesIn('', f.before) : null, l0 = holesIn('', f.light); out.push(`   ${what}: ${a.many} of the depth, ${b?.many ?? '-'} of the dust before, ${l0.many} of the light`); }
      with_((s) => s);
    }
  } finally { (Live6.prototype as any).light = light; delete card0.program; }
  out.push(`${cams.length} frames; numbers that are none: ${[...many].map(([k, [f, m]]) => `${k} at most ${m}, first in frame ${f}`).join('; ') || 'nowhere'}`, `the largest: ${[...most].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, x]) => `${k} ${x.toFixed(0)}`).join(', ')}`); return out;
};
/** Which card it is. */
w.card = (): string => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'not told'; };
