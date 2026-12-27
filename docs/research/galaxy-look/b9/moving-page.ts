// (D3031) The page of moving.ts: the map's own view of a galaxy (View6) played frame by frame by a clock of ours, on a card of a speed of ours, so that a
// drag looks here, where there is no graphics card, as it does on one. Each frame can be kept, and the finished picture of that very camera taken after.
import { DEFAULT_GALAXY, galaxyModel } from '../../../../src/space/galaxy.ts';
import { summaryOf } from '../../../../src/space/galaxy-design.ts';
import { DEFAULT_APPEARANCE } from '../../../../src/space/galaxy-look.ts';
import { Card6 } from '../../../../src/space/galaxy6-card.ts';
import { guessPhotoCosts } from '../../../../src/space/galaxy6-photo.ts';
import { CARRY, Live6, livePrograms } from '../../../../src/space/galaxy6-live.ts';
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
  look = { ...DEFAULT_APPEARANCE, ...(sky ? {} : { background: 0 }), ...(stars ? {} : { stars: 0 }) }; setLook6(size, quick); w.pace = (k: number): void => setLook6(size, -1 - k); W = width; { const l = w.LIVE; if (l) Object.assign(CARRY, l.carry); if (l) for (const p of PACES as any[]) { if (l.by) p.above = p.side = l.by; if (l.stars) p.stars = l.stars; if (l.scale) p.scale = l.scale; } } H = height; g = settings(o); canvas = new OffscreenCanvas(1, 1); gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext;
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  // (as if on a card: `soft` false, or the pictures at rest would come beside the page, by buffers, by the real clock)
  view = new View6(new Card6(gl), canvas, { allow: () => (free ? 1e4 : given), sent: (parts) => { for (const p of parts) { given = Math.max(given - p.est, 0); spent[p.kind] = (spent[p.kind] ?? 0) + p.units; } }, pump: (f) => { pumps.push(f); }, unit }, false);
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
/** The card waited for: a picture of one pixel asked back. */
let one: { tex: WebGLTexture; fb: WebGLFramebuffer; to: Uint8Array } | null = null;
const away = (ask: boolean): void => {
  if (!one) { one = { tex: gl.createTexture()!, fb: gl.createFramebuffer()!, to: new Uint8Array(4) }; const b = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindTexture(gl.TEXTURE_2D, one.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, one.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, one.tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, b); }
  const b = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, one.fb); gl.clear(gl.COLOR_BUFFER_BIT); if (ask) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one.to); gl.bindFramebuffer(gl.FRAMEBUFFER, b);
};
const mid = (t: number[]): number => [...t].sort((a, b) => a - b)[t.length >> 1];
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
  for (const [kind, h] of Object.entries(KINDS)) for (const lifted of ['moving', null] as const) livePrograms(h, lifted).forEach(([vs, fs], i) => { if (!all.has(vs + fs)) all.set(vs + fs, [vs, fs, `${kind}${lifted ? ', from the side' : ''} ${i}`]); });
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
/** Which card it is. */
w.card = (): string => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : 'not told'; };
