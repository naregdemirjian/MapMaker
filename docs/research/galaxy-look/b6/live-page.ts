// The page of the bench that stays open (live.mjs, step 6c): b4's, and galaxies as the app has them, with their finer pieces
// and the gas lifted out of the disc, each made once and kept; what is laid when a photograph is taken (the lifted gas, how
// it stands from the side, all that is `own`) is laid by the code as it is now.
import '../b4/page.ts';
import { askGround, birthsWork } from '../../../../src/space/galaxy6-view-work.ts';
import { doJobs, guessMakeCosts } from '../../../../src/space/galaxy6-card.ts';
import { Making6 } from '../../../../src/space/galaxy6-making.ts';
import { ALL, guessCosts6, Ready6 } from '../../../../src/space/galaxy6-ready.ts';
import { freeLifted, liftedOf, liftedRoom, liftJobs } from '../../../../src/space/galaxy6-lifted.ts';
import { RADIUS } from '../../../../src/space/galaxy6-settings.ts';
import { exposureAt } from '../../../../src/space/galaxy6-view-eye.ts';
import type { Plan6 } from '../../../../src/space/galaxy6-plan.ts';
import type { Fine6 } from '../../../../src/space/galaxy6-make.ts';
import { galaxyLens, setLook6 } from '../../../../src/space/galaxy6-view-on.ts';
import { galaxyModel } from '../../../../src/space/galaxy.ts';
import { appearanceOf } from '../../../../src/space/galaxy-look.ts';
import { summaryOf } from '../../../../src/space/galaxy-design.ts';
import { GalaxyVolume } from '../../../../src/space/galaxy-volume.ts';
import { makeSpaceView, spaceCamera } from '../../../../src/space/space-view.ts';
import { shrunk } from '../../../../src/space/galaxy6-view-eye.ts';
import { Near6 } from '../../../../src/space/galaxy6-near.ts';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import { trialDesign, type Trial } from '../b4/trial.ts';
import { variations } from '../../../../src/space/galaxy-starts.ts';

const w = window as any, B = w.B;
// (b2's runner knows the photograph's kinds of work alone)
for (const [k, v] of Object.entries(guessCosts6(true))) B.cost[k] ??= v;
const K = (w.KEPT.galaxies ??= {}) as Record<string, any>;
/** A galaxy made as the app makes it, and kept under its name. */
async function kept(name: string, plan: Plan6, fine: Fine6): Promise<any> {
  if (K[name]) return K[name];
  const { card } = B, { s, courses, ly } = plan, t0 = performance.now(), unit = guessCosts6(true), at = (k: any): number => unit[k as keyof typeof unit], cost = guessMakeCosts(true);
  const ground = await askGround(s, courses, fine.ground), m = new Making6(card, s, ground, birthsWork(s, Promise.resolve(ground)), { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * 1118), fine, close: !!fine.pieces });
  let was = '', from = t0; const told = (now: string): void => { if (now === was) return; const t = performance.now(); if (was) console.log(`${name}: ${was} ${Math.round(t - from)} ms`); was = now; from = t; };
  while (!m.made) { const n = m.paint(300, (k) => cost[k]).length; card.gl.finish(); told(m.at); if (!n) await new Promise((r) => setTimeout(r, 1)); } told('ready');
  const r = new Ready6(card, m, s, fine, true, ground, at); await B.run(r.jobs()); told('done'); return (K[name] = { plan, ready: r, making: m, ms: Math.round(performance.now() - t0) });
}
/** Its finer pieces for this view. */
async function pieces(g: any, e: any): Promise<void> { for (let n = 0; g.ready.near && g.ready.far(e) < ALL && n < 60000; n++) { const l = g.ready.nearer(e); if (!l) break; if (!doJobs(l.list, l.at, 300, (k: any) => guessCosts6(true)[k as 'rays']).length) await new Promise((r) => setTimeout(r, 1)); B.gl.finish(); } }
/** As a photograph takes it by the code as it is now: `s` its numbers (what of them the making has read does nothing any more). */
async function photographed(g: any, s: Plan6['s'], e: any, W: number, H: number, o: { lift?: boolean; meter?: any; look?: any; samples?: number } = {}): Promise<{ bytes: Uint8Array; level: number; ms: number }> {
  const { card, PHOTO } = B, t0 = performance.now(), took = (what: string): void => console.log(`  ${what} ${Math.round(performance.now() - t0)} ms`), m = g.making.made, own = g.ready.heldFor(e), held = { ...PHOTO.heldOf(m, s), gas: own.gas, near: own.near, haze: own.haze, faintest: own.faintest, tint: own.tint };
  if (o.lift !== false && PHOTO.showsLifted(e)) { const l = liftedRoom(card, s); await B.run(liftJobs(card, s, m.more, liftedOf(s, m), l)); held.lifted = l; took('lifted'); }
  const p = new PHOTO.Photo6(card, held, W, H), look = o.look ?? PHOTO.PLAIN_LOOK, meter = o.meter ?? await B.meterOf({ ...held, near: null, lifted: null }, undefined, undefined, s); took('metered'); await B.run(p.still(e, look)); took('light');
  const x = exposureAt(meter, e); p.tone.level = x.level; p.tone.share = x.share; await B.run(p.tone.develop({ smooth: p.smooth, points: p.points, sky: p.heaven }, look, held.facts)); const bytes = B.readBytes(p.picture); p.free(); freeLifted(card, held.lifted); return { bytes, level: x.level, ms: Math.round(performance.now() - t0) };
}
const png = async (name: string, bytes: Uint8Array, W: number, H: number): Promise<void> => { await B.save(`${name}.bin`, bytes); await fetch(`/png/${W}/${H}/${name}.bin`); };
/** The gas lifted out of the disc, laid for a view that shows it (else null). */
const liftedFor = async (s: Plan6['s'], m: any, e: any): Promise<any> => { if (!B.PHOTO.showsLifted(e)) return null; const l = liftedRoom(B.card, s); await B.run(liftJobs(B.card, s, m.more, liftedOf(s, m), l)); return l; };
/** (D3026) The app's own small picture of a studio galaxy, by its engine with the look on (GalaxyThumb.tsx, a map's card): `radius`: framed as a galaxy of this size. */
let app: GalaxyVolume | null = null;
const settingsOf = (o: Trial): any => { const d = trialDesign(o); return { ...summaryOf(d), kind: 'invented', v: 2, design: d }; };
const radiusOf = (o: Trial): number => galaxyModel(settingsOf(o)).radiusLy;
async function smallOf(o: Trial, lat: number, lon: number, zoom: number, W: number, H: number, radius?: number): Promise<Uint8Array> {
  setLook6(true); app ??= new GalaxyVolume(); const g = settingsOf(o);
  const c = await app.thumbSoon(g, appearanceOf(undefined), makeSpaceView({ ...spaceCamera(zoom), lat, lon }, W, H, radius ?? galaxyModel(g).radiusLy, false, galaxyLens(g))), a = c!.getContext('2d')!.getImageData(0, 0, W, H).data;
  return Uint8Array.from({ length: 3 * W * H }, (_, i) => a[4 * Math.floor(i / 3) + (i % 3)]);
}
/** Lets go of the app's engine (each asking brings the code anew, and with it another). */
const smallDone = (): void => { (app as any)?.gl.getExtension('WEBGL_lose_context')?.loseContext(); app = null; };
Object.assign(B, { Near6, foundation6, smallOf, smallDone, radiusOf, shrunk, trialDesign, variations, K, kept, pieces, photographed, png, liftedFor, freeLifted: (l: any) => freeLifted(B.card, l) });
