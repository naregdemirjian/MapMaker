// The default Milky Way's lots (the plan's step 4): layout (b)'s five courses with short pieces by one lot after another, each
// made and photographed by the app's own code, to choose one by eye. Bundled and driven by run.mjs (as b2's).
import '../b2/page.ts';
import { birthGround, birthsOf } from '../../../../src/space/galaxy6-births.ts';
import { slight } from '../../../../src/space/galaxy6-light.ts';
import { doJobs, guessMakeCosts, type MakeKind } from '../../../../src/space/galaxy6-card.ts';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import { lightJob } from '../../../../src/space/galaxy6-make.ts';
import { Making6 } from '../../../../src/space/galaxy6-making.ts';
import { RADIUS } from '../../../../src/space/galaxy6-settings.ts';
import type { Plan6 } from '../../../../src/space/galaxy6-plan.ts';
import { type Fine6, WHOLE } from '../../../../src/space/galaxy6-make.ts';
import { Soft6, SOFT, softLot } from '../../../../src/space/galaxy6-soft.ts';
import { GALAXY6_TASKS } from '../../../../src/space/galaxy6-view-work.ts';
import { coveredIn } from '../../../../src/space/galaxy6-touches.ts';
import { tintMap } from '../../../../src/space/galaxy6-touches-make.ts';
import { burstIn, exposureAt, measured, METERED } from '../../../../src/space/galaxy6-view-eye.ts';
import { DRAFT, galaxyLens, TINY } from '../../../../src/space/galaxy6-view-on.ts';
import { courseAt, strandsOf } from '../../../../src/space/galaxy-arms.ts';
import { unpush } from '../../../../src/space/galaxy-ride.ts';
import { studioShape } from '../../../../src/space/galaxy-shape.ts';
import { summaryOf } from '../../../../src/space/galaxy-design.ts';
import { appearanceOf } from '../../../../src/space/galaxy-look.ts';
import { GalaxyVolume } from '../../../../src/space/galaxy-volume.ts';
import { makeSpaceView, spaceCamera } from '../../../../src/space/space-view.ts';
import { milkyWayTrial, trialDesign, type Trial } from './trial.ts';

const B = (window as any).B;
/** A galaxy made from a plan, as the photograph's programs take it. */
async function fromPlan({ s, courses, ly }: Plan6, slice = 200, fine?: Fine6) {
  const { gl, card, PHOTO } = B, t0 = performance.now(), f = foundation6(s, courses, fine?.ground), ground = birthGround(s, f), costs = guessMakeCosts(true), px = new Uint8Array(4), tiny = card.pic(1, 1, gl.RGBA8, false);
  const m = new Making6(card, s, f, { births: (now: any, past: any) => birthsOf(s, ground, now, past) }, { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * 1118), fine });
  while (!m.made) {
    const t = performance.now(), parts = m.paint(slice, (k: MakeKind) => costs[k]); if (!parts.length) { await new Promise((r) => setTimeout(r, 1)); continue; }
    card.into(tiny); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - t, est = parts.reduce((a, p) => a + p.est, 0);
    for (const p of parts) if (p.est > slice / 3) costs[p.kind] = costs[p.kind] * 0.7 + (0.3 * ms * p.est) / est / p.units;
  }
  card.free(tiny);
  return { held: PHOTO.heldOf(m.made, s), ms: Math.round(performance.now() - t0), making: m, lights: f.lights };
}
/** A made galaxy's smooth lights laid anew from other numbers (`set`: {"light.bar":300}); all else of it stays: a second in place of a galaxy's eighty. */
async function lightAgain(g: any, plan: Plan6, set: Record<string, unknown>) {
  const { gl, card, PHOTO } = B, s = structuredClone(plan.s) as any, n = Math.round(Math.sqrt(g.lights.length / 4)), pic = card.pic(n, n, gl.RGBA16F, true, g.lights);
  for (const [k, v] of Object.entries(set)) { const way = k.split('.'), last = way.pop()!; way.reduce((t, w) => t[w], s)[last] = v; }
  const jobs = [lightJob(card, s, pic, g.making.made.light, plan.ly)], at = { n: 0 }; while (jobs.length) { doJobs(jobs, at, 1e9, () => 1e-9); await new Promise((r) => setTimeout(r, 1)); }
  card.free(pic); return PHOTO.heldOf(g.making.made, s);
}
/** The soft picture's galaxy (step 6a). */
async function softOf({ s, courses, ly }: Plan6) {
  const { gl, card, PHOTO } = B, t0 = performance.now(), f = GALAXY6_TASKS.galaxy6Soft({ s, courses, cells: SOFT.ground }), t1 = performance.now(), uneven = softLot(s.lot), t2 = performance.now(), px = new Uint8Array(4), tiny = card.pic(1, 1, gl.RGBA8, false), by: Record<string, number> = {};
  const m = new Soft6(card, s, { ...f, uneven }, { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * 1118) });
  for (const [name, , make] of (m as any).stages) { const t = performance.now(), jobs = make(); for (const j of jobs) { while (j.ready && !j.ready()) await new Promise((r) => setTimeout(r, 1)); const t1 = performance.now(); j.draw(0, j.units); card.into(tiny); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - t1; if (ms > 15) by[`${name} ${jobs.indexOf(j)} ${j.kind}`] = Math.round(ms); } by[name] = Math.round(performance.now() - t); const e = gl.getError(); if (e) throw new Error(`gl ${e} ${name}`); }
  const tint = tintMap(card, s, 1024); if (tint) await B.run(tint.jobs); card.free(tiny); return { held: { ...PHOTO.heldOf(m.made, s), tint: tint?.pic }, making: m, times: { ground: t1 - t0, lot: t2 - t1, ...by } };
}
/** A galaxy's exposure from every height, as the app measures it. */
async function meterOf(held: any, w = 479, h = 280, s: any = {}) {
  const { gl, card, PHOTO } = B, light = card.pic(w, h, gl.RGBA16F, false), through = card.pic(w, h, gl.RGBA8, false), out = { level: [] as number[], share: [] as number[] }, a = new Float32Array(w * h * 4), plane = coveredIn(s);
  const taken = async (of: any, lat: number, set?: number) => {
    await B.run([PHOTO.raysJob(card, of, PHOTO.longLens(lat, -60, 0, w, h), PHOTO.PLAIN_LOOK, PHOTO.leftOf({ old: 9, aged: 9, young: held.faintest }, 0, held.facts.thrown), { light, through })]);
    card.into(light); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); return measured(a, w, h, held.facts.print, 1, burstIn(held.facts.burst, lat, h), plane && { plane, lat }, set, slight(held.facts.unit));
  };
  for (const lat of METERED) { const m = await taken(PHOTO.atUsual(held), lat); out.level.push(m.level); out.share.push(held.bare ? Math.min(m.share, (await taken(PHOTO.atUsual({ ...held, bare: undefined }), lat, m.level)).share) : m.share); }
  card.free(light, through); return out;
}
/** Where a studio galaxy's shape says its arms, branches and bar lie (units of the plan), to draw over a picture of it: x, y, strength. */
function shapeOf(o: Trial): number[][][] {
  const m = studioShape(trialDesign(o)), f = RADIUS / m.radiusLy, at = (x: number, y: number): number[] => { const q = unpush(m, [x, y, 0]); return [q[0] * f, q[1] * f]; };
  const lines = strandsOf(m).map((s) => Array.from({ length: 80 }, (_, i) => [...at(...courseAt(s, s.to + ((s.from - s.to) * i) / 79)), s.weight]));
  if (m.bar) { const a = Math.PI - (m.bar.angle * Math.PI) / 180, h = m.bar.half * f; lines.push([[-h * Math.cos(a), -h * Math.sin(a), 2], [h * Math.cos(a), h * Math.sin(a), 2]]); }
  return lines;
}
/** The same studio galaxy in the look before this one (5), as the studio draws it: a picture's bytes (`best`: its photograph at rest, at its sharpest; else as soon as it is whole). */
let old: GalaxyVolume | null = null;
async function oldOf(o: Trial, lat: number, lon: number, zoom: number, W: number, H: number, best = false): Promise<Uint8Array> {
  const d = trialDesign(o), g = { ...summaryOf(d), kind: 'invented', v: 2, design: d } as any, v = makeSpaceView({ ...spaceCamera(zoom), lat, lon }, W, H, d.dials.size * 1.2, false, galaxyLens(g)); old ??= new GalaxyVolume();
  for (let n = 0; ; n++) {
    const r = old.design(g, appearanceOf(undefined), v, 1, performance.now(), best ? {} : { draft: 'quick', again: !n }); if (n % 300 === 299) console.log(JSON.stringify({ ...r, canvas: 0 }));
    if (r && (r.done || (!best && r.full && r.samples >= 3)) && (r.shown ?? 1) >= 1) { const c = new OffscreenCanvas(W, H), x = c.getContext('2d')!; x.drawImage(r.canvas as any, 0, 0, W, H); const a = x.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 3); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = a[i * 4 + k]; return out; }
    await new Promise((q) => setTimeout(q, 5));
  }
}
Object.assign(B, { TINY, oldOf, shapeOf, fromPlan, lightAgain, milkyWayTrial, softOf, meterOf, DRAFT, WHOLE, exposureAt });
