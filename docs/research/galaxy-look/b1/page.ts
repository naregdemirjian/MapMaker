// The making's test page (D3009): each stage of src/space/galaxy6-*.ts run in the test browser on given inputs. Bundled and
// driven by run.mjs; what it makes is kept in the scratch folder beside its inputs, never in the repository.
import { Card6, doJobs, guessMakeCosts, type MakeJob, type MakeKind, type Pic } from '../../../../src/space/galaxy6-card.ts';
import * as MAKE from '../../../../src/space/galaxy6-make.ts';
import * as LAWS from '../../../../src/space/galaxy6-light.ts';
import * as FLOW from '../../../../src/space/galaxy6-flow.ts';
import * as SETTINGS from '../../../../src/space/galaxy6-settings.ts';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import { milkyWayCourses } from '../../../../src/space/galaxy6-milky-way.ts';
import { birthGround, birthsOf, type Clusters6 } from '../../../../src/space/galaxy6-births.ts';
import { Making6 } from '../../../../src/space/galaxy6-making.ts';
import { designOf, modelOf, studioCourses } from './designs.ts';

const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2')!, card = new Card6(gl);
const bin = async (n: string): Promise<Float32Array> => new Float32Array(await (await fetch(n)).arrayBuffer());
const json = async (n: string): Promise<any> => (await fetch(n)).json();
/** Runs jobs a slice at a time, each waited for; how long they took, the slowest slice, by kind. */
async function run(jobs: MakeJob[], slice = 200): Promise<{ ms: number; slowest: number; slices: number; by: Record<string, number> }> {
  const cost = guessMakeCosts(true), at = { n: 0 }, px = new Float32Array(4), by: Record<string, number> = {}, t0 = performance.now();
  let slowest = 0, slices = 0;
  while (jobs.length) {
    const t = performance.now(), parts = doJobs(jobs, at, slice, (k: MakeKind) => cost[k]);
    if (!parts.length) { await new Promise((r) => setTimeout(r, 1)); continue; }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px);
    const ms = performance.now() - t, est = parts.reduce((a, p) => a + p.est, 0);
    for (const p of parts) { by[p.kind] = (by[p.kind] ?? 0) + (ms * p.est) / est; if (p.est > slice / 3) cost[p.kind] = cost[p.kind] * 0.7 + (0.3 * ms * p.est) / est / p.units; }
    slowest = Math.max(slowest, ms); slices++;
    const e = gl.getError(); if (e) throw new Error(`gl ${e}`);
  }
  return { ms: Math.round(performance.now() - t0), slowest: Math.round(slowest), slices, by };
}
/** A picture's numbers, `of` of its four a cell. */
function read(p: Pic, of: number): Float32Array {
  card.into(p);
  const all = new Float32Array(p.w * p.h * 4); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.FLOAT, all);
  if (of === 4) return all;
  const out = new Float32Array(p.w * p.h * of); for (let i = 0; i < p.w * p.h; i++) for (let c = 0; c < of; c++) out[i * of + c] = all[i * 4 + c];
  return out;
}
/** Numbers given back to the driver, which writes them down, in pieces (one long message stops the driver). */
async function save(name: string, a: Float32Array | Uint32Array): Promise<void> {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), step = 1 << 24;
  for (let at = 0; at < b.length; at += step) await fetch(`/save/${at ? 'on' : 'new'}/${name}`, { method: 'POST', body: b.slice(at, at + step) });
}
/** The kit's tables of its flows (export_gas.py's meta.json) as the app's own. */
function flowsFrom(T: any): FLOW.Flows {
  const n = T.Ls.length, table = new Float32Array(n * FLOW.TABLE_N * 4);
  for (let o = 0; o < n; o++) for (let i = 0; i < FLOW.TABLE_N; i++) table.set([T.tabs[o][i], T.stab[o][i], T.amps[o][i], 0], (o * FLOW.TABLE_N + i) * 4);
  return { L: T.Ls, zsc: T.zsc, rot: T.Ls.map((_: number, o: number) => Float64Array.from(T.rots.slice(o * 9, o * 9 + 9))), off: T.Ls.map((_: number, o: number) => T.offs.slice(o * 3, o * 3 + 3)), table, lane: T.lane_o, lane2: T.lane2_o };
}
const lawFrom = (T: any): any => ({ wand: T.wand, swirl: T.swirl, width: T.wid, clump: T.clump, clumpL: T.clL, lane2: T.lane2 });
/** The kit's own maps of the foundation on the card. */
async function ground(M: any): Promise<{ plan: Pic; bends: Pic }> {
  return { plan: card.pic(M.plan, M.plan, gl.RGBA16F, true, await bin('plan.bin')), bends: card.pic(M.bends, M.bends, gl.RG16F, true, await bin('bends.bin')) };
}
/** The kit's sheets, its ragged radius and where its gas is cold, on the card. */
async function sheets(M: any): Promise<{ sheet: Pic; more: Pic }> {
  const n = M.plan, rr = await bin('Rr.bin'), c = await bin('coldat.bin'), m = M.coldat, more = new Float32Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = Math.min(Math.max(((i + 0.5) / n) * m - 0.5, 0), m - 1.001), v = Math.min(Math.max(((j + 0.5) / n) * m - 0.5, 0), m - 1.001), a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b, k = (j * n + i) * 4;
    more[k] = rr[j * n + i]; more[k + 1] = (c[b * m + a] * (1 - fu) + c[b * m + a + 1] * fu) * (1 - fv) + (c[(b + 1) * m + a] * (1 - fu) + c[(b + 1) * m + a + 1] * fu) * fv;
  }
  return { sheet: card.pic(n, n, gl.RGBA16F, true, await bin('sheet.bin')), more: card.pic(n, n, gl.RGBA16F, true, more) };
}
/** The kit's clusters on the card: its list and its second picture. */
async function clusters(M: any): Promise<{ list: Pic; keys: Pic; n: number; wide: number; c: Float32Array }> {
  const c = await bin('clusters.bin'), n = M.n, wide = 1024, high = Math.ceil(n / wide), list = new Float32Array(wide * high * 4), keys = new Uint32Array(wide * high * 2), age = new Float32Array(keys.buffer);
  for (let i = 0; i < n; i++) { list.set([c[i * 5], c[i * 5 + 1], c[i * 5 + 2], c[i * 5 + 3]], i * 4); age[i * 2] = c[i * 5 + 4]; keys[i * 2 + 1] = i; }
  return { list: card.pic(wide, high, gl.RGBA32F, false, list), keys: card.pic(wide, high, gl.RG32UI, false, keys), n, wide, c };
}
/** A whole galaxy by the app's own making (the default Milky Way, or one of the studio's designs), a slice at a time: what each stage took, and what it held at most. */
async function whole(name: string, o: { pc?: number; lifted?: boolean; cells?: number; clear?: number; slice?: number; lot?: number } = {}): Promise<any> {
  const slice = o.slice ?? 200, times: Record<string, number> = {}, held: Record<string, number> = {}, t0 = performance.now(), own = name === 'milky-way', s = SETTINGS.settings6(own ? SETTINGS.MILKY_WAY_6 : designOf(name)); if (o.clear !== undefined) s.dust.clear = o.clear; if (o.lot) s.lot = o.lot;
  const ly = own ? 60000 / SETTINGS.RADIUS : modelOf(name).radiusLy / SETTINGS.RADIUS, f = foundation6(s, own ? milkyWayCourses() : studioCourses(name, s)); times.foundation = performance.now() - t0;
  let c: Clusters6 | null = null; const ground = birthGround(s, f), work = { births: (now: any, past: any) => { const t = performance.now(); c = birthsOf(s, ground, now, past); times['births (processor)'] = performance.now() - t; return c; } };
  // (parsecs a pixel in the first view: the galaxy's radius over 0.46 of the picture's height)
  const m = new Making6(card, s, f, work, { ly, pc: o.pc ?? (1000 * s.unit * SETTINGS.RADIUS) / (0.46 * 1118), lifted: o.lifted ?? true, cells: o.cells }), cost = guessMakeCosts(true), px = new Float32Array(4), by: Record<string, { ms: number; est: number; units: number }> = {}; let slowest = 0, slices = 0; card.most = card.held;
  while (!m.made) {
    const t = performance.now(), parts = m.paint(slice, (k: MakeKind) => cost[k]), at = m.at; if (!parts.length) { await new Promise((r) => setTimeout(r, 1)); times[at] = (times[at] ?? 0) + performance.now() - t; continue; }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px);
    const ms = performance.now() - t, est = parts.reduce((a, p) => a + p.est, 0); times[at] = (times[at] ?? 0) + ms; held[at] = Math.round(card.held / 1e6);
    for (const p of parts) { const b = by[p.kind] ??= { ms: 0, est: 0, units: 0 }; b.ms += (ms * p.est) / est; b.est += p.est; b.units += p.units; if (p.est > slice / 3) cost[p.kind] = cost[p.kind] * 0.7 + (0.3 * ms * p.est) / est / p.units; }
    if (ms > slowest) { slowest = ms; (times as any).slowestAt = at; } slices++;
    const e = gl.getError(); if (e) throw new Error(`gl ${e} in ${at}`);
  }
  return { s, m, made: m.made, clusters: c, f, times: Object.fromEntries(Object.entries(times).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v])), held, most: Math.round(card.most / 1e6), slowest: Math.round(slowest), slices, all: Math.round(performance.now() - t0), costs: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.ms / v.units])) };
}
Object.assign(window as any, { B: { whole, flowsFrom, lawFrom, ground, sheets, clusters, gl, card, bin, json, run, read, save, MAKE, FLOW, SETTINGS, LAWS } });
