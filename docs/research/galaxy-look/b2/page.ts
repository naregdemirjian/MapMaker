// The photograph's test page (D3010): each stage of src/space/galaxy6-photo*.ts run in the test browser on the kit's own
// galaxies (export.py). Bundled and driven by run.mjs; what it makes is kept in the scratch folder, never in the repository.
import { Card6, doJobs, type MakeJob, type MakeKind, type Pic } from '../../../../src/space/galaxy6-card.ts';
import * as PHOTO from '../../../../src/space/galaxy6-photo.ts';
import * as SKY6 from '../../../../src/space/galaxy6-photo-sky.ts';
import * as PRINT6 from '../../../../src/space/galaxy6-print.ts';
import * as TONE6 from '../../../../src/space/galaxy6-photo-tone.ts';
import * as STARS from '../../../../src/space/galaxy6-photo-stars.ts';
import { birthGround, birthsOf, type Clusters6 } from '../../../../src/space/galaxy6-births.ts';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import { guessMakeCosts } from '../../../../src/space/galaxy6-card.ts';
import { Making6 } from '../../../../src/space/galaxy6-making.ts';
import { RADIUS } from '../../../../src/space/galaxy6-settings.ts';
import { planOf } from '../b1/designs.ts';

// (a bench that stays open, b6/live.mjs, runs this anew after each change of the code: the card, and what is on it, stays)
const KEPT = ((window as any).KEPT ??= {}), gl: WebGL2RenderingContext = (KEPT.gl ??= document.createElement('canvas').getContext('webgl2')!), card: Card6 = Object.setPrototypeOf((KEPT.card ??= new Card6(gl)), Card6.prototype) as Card6;
const bin = async (n: string): Promise<Float32Array> => new Float32Array(await (await fetch(n)).arrayBuffer());
const json = async (n: string): Promise<any> => (await fetch(n)).json();
const cost: Record<string, number> = { rays: 1e-2, count: 2e-4, stars: 2e-2, sky: 1e-3, tone: 1e-3 };
/** Runs jobs a slice at a time, each waited for; how long they took, the slowest slice, by kind. */
async function run(jobs: PHOTO.PhotoJob[], slice = 400): Promise<{ ms: number; slowest: number; slices: number; by: Record<string, number>; unit: Record<string, number> }> {
  const at = { n: 0 }, px = new Uint8Array(4), by: Record<string, number> = {}, units: Record<string, number> = {}, t0 = performance.now(), look = gl.createFramebuffer(), tiny = card.pic(1, 1, gl.RGBA8, false);
  let slowest = 0, slices = 0; void look;
  while (jobs.length) {
    const t = performance.now(), parts = doJobs(jobs as unknown as MakeJob[], at, slice, (k: MakeKind) => cost[k]);
    if (!parts.length) { await new Promise((r) => setTimeout(r, 1)); continue; }
    card.into(tiny); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.finish();
    const ms = performance.now() - t, est = parts.reduce((a, p) => a + p.est, 0);
    for (const p of parts) { by[p.kind] = (by[p.kind] ?? 0) + (ms * p.est) / est; units[p.kind] = (units[p.kind] ?? 0) + p.units; if (p.est > slice / 3) cost[p.kind] = cost[p.kind] * 0.6 + (0.4 * ms * p.est) / est / p.units; }
    slowest = Math.max(slowest, ms); slices++;
    const e = gl.getError(); if (e) throw new Error(`gl ${e}`);
  }
  card.free(tiny); gl.deleteFramebuffer(look);
  return { ms: Math.round(performance.now() - t0), slowest: Math.round(slowest), slices, by, unit: Object.fromEntries(Object.keys(by).map((k) => [k, by[k] / units[k]])) };
}
/** A picture's numbers, the uppermost row first. */
function read(p: Pic, of = 4): Float32Array {
  card.into(p);
  const all = new Float32Array(p.w * p.h * 4), out = new Float32Array(p.w * p.h * of); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.FLOAT, all);
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) for (let c = 0; c < of; c++) out[(j * p.w + i) * of + c] = all[((p.h - 1 - j) * p.w + i) * 4 + c];
  return out;
}
/** A finished picture's bytes, the uppermost row first. */
function readBytes(p: Pic): Uint8Array {
  card.into(p);
  const all = new Uint8Array(p.w * p.h * 4), out = new Uint8Array(p.w * p.h * 3); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.UNSIGNED_BYTE, all);
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) for (let c = 0; c < 3; c++) out[(j * p.w + i) * 3 + c] = all[((p.h - 1 - j) * p.w + i) * 4 + c];
  return out;
}
async function save(name: string, a: Float32Array | Uint8Array): Promise<void> {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), step = 1 << 24;
  for (let at = 0; at < b.length; at += step) await fetch(`/save/${at ? 'on' : 'new'}/${name}`, { method: 'POST', body: b.slice(at, at + step) });
}
/** A square of numbers as a picture; `by`: each of the four numbers times so much. */
async function square(name: string, side: number, format: number, by: number[] | null = null): Promise<Pic> {
  const a = await bin(name); if (by) for (let i = 0; i < a.length; i++) a[i] *= by[i & 3];
  return card.pic(side, side, format, true, a);
}
/** The kit's clusters on the card: their list and their second picture. */
async function clusters(M: any): Promise<PHOTO.Held6['young']> {
  const c = await bin('clusters.bin'), z0 = M.risen ? null : await bin('clusters-z0.bin'), n = M.clusters, wide = 1024, high = Math.ceil(n / wide), list = new Float32Array(wide * high * 4), keys = new Uint32Array(wide * high * 2), age = new Float32Array(keys.buffer);
  for (let i = 0; i < n; i++) { list.set([c[i * 5], c[i * 5 + 1], z0 ? z0[i] : c[i * 5 + 2], c[i * 5 + 3]], i * 4); age[i * 2] = c[i * 5 + 4]; keys[i * 2 + 1] = i; }
  return { list: card.pic(wide, high, gl.RGBA32F, false, list), keys: card.pic(wide, high, gl.RG32UI, false, keys), n, wide };
}
/** The kit's galaxy on the card, as the app will hold it. `near`: a close view's finer piece with it. */
async function galaxy(view: string): Promise<{ held: PHOTO.Held6; M: any; V: any; left: PHOTO.Left6 }> {
  const M = await json('meta.json'), V = M.views[view], ly = M.ly ?? 3261.56, long = [1, ly, ly, 1];
  const thick = await bin('lifted.bin'), deep = thick.length / 1024 / 1024, lifted = card.pic(1024, 1024, gl.R16F, true, null, deep);
  gl.bindTexture(gl.TEXTURE_3D, lifted.tex); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 1024, 1024, deep, gl.RED, gl.FLOAT, thick);
  const held: PHOTO.Held6 = {
    gas: await square('gas.bin', 3072, gl.RGBA16F, long), light: await square('light.bin', 1536, gl.RGBA16F, [1, 1, ly, 1]), haze: await square(`haze-${V.haze}.bin`, 1536, gl.RGBA16F), clouds: await square('clouds.bin', 768, gl.R16F, [ly, ly, ly, ly]), lifted,
    near: V.box ? { gas: await square(`${view}-gas.bin`, 2048, gl.RGBA16F, long), wide: await square(`${view}-warm.bin`, 512, gl.RGBA16F, long), box: V.box } : null,
    young: await clusters(M), faintest: M.faintest?.[V.haze] ?? V.deep[2],
    facts: { young: [...M.young_out, M.w_young] as any, thrown: M.scat, ly, unit: M.unit, lot: M.seed, oldDeep: M.hz_old, length: M.hR, heart: M.heart, warp: M.warp, thinDeep: M.thin_h, knotDeep: 0.006 / M.unit, glow: M.glow_suns },
  };
  const [old, , aged] = M.left[V.haze]; return { held, M, V, left: { old, aged } };          // (the bulge's: the old disc's)
}
/** The kit's camera as the app's numbers. */
function eye(V: any): PHOTO.Eye6 {
  const c = V.cam as number[], far = Math.hypot(c[0] - (V.target?.[0] ?? 0), c[1] - (V.target?.[1] ?? 0), c[2] - (V.target?.[2] ?? 0));
  return { right: [c[3], c[4], c[5]], up: [c[6], c[7], c[8]], forward: [c[9], c[10], c[11]], target: (V.target ?? [0, 0, 0]) as PHOTO.V3, distance: far, focal: c[12], width: V.W, height: V.H };
}
/** A galaxy by the app's own making (step 1: milky-way, m51, fleecy, lens or ragged), as the photograph's programs take it. */
async function made(name: string, slice = 200): Promise<{ held: PHOTO.Held6; ms: number; slices: number; most: number }> {
  const t0 = performance.now(), { s, courses, ly } = planOf(name), f = foundation6(s, courses), ground = birthGround(s, f), costs = guessMakeCosts(true), px = new Float32Array(4); let slices = 0;
  const m = new Making6(card, s, f, { births: (now: any, past: any): Clusters6 => birthsOf(s, ground, now, past) }, { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * 1118), lifted: true }); card.most = card.held;
  while (!m.made) {
    const t = performance.now(), parts = m.paint(slice, (k: MakeKind) => costs[k]); if (!parts.length) { await new Promise((r) => setTimeout(r, 1)); continue; }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); const ms = performance.now() - t, est = parts.reduce((a, p) => a + p.est, 0); slices++;
    for (const p of parts) if (p.est > slice / 3) costs[p.kind] = costs[p.kind] * 0.7 + (0.3 * ms * p.est) / est / p.units;
  }
  return { held: PHOTO.heldOf(m.made, s), ms: Math.round(performance.now() - t0), slices, most: card.most / 1e6 };
}
Object.assign(window as any, { B: { made, gl, card, bin, json, run, read, readBytes, save, square, galaxy, eye, PHOTO, STARS, SKY6, TONE6, PRINT6, cost } });
