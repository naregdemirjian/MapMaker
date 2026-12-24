// The default Milky Way's lots (the plan's step 4): layout (b)'s five courses with short pieces by one lot after another, each
// made and photographed by the app's own code, to choose one by eye. Bundled and driven by run.mjs (as b2's).
import '../b2/page.ts';
import { birthGround, birthsOf } from '../../../../src/space/galaxy6-births.ts';
import { doJobs, guessMakeCosts, type MakeKind } from '../../../../src/space/galaxy6-card.ts';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import { lightJob } from '../../../../src/space/galaxy6-make.ts';
import { Making6 } from '../../../../src/space/galaxy6-making.ts';
import { RADIUS } from '../../../../src/space/galaxy6-settings.ts';
import type { Plan6 } from '../../../../src/space/galaxy6-plan.ts';
import { milkyWayTrial } from './trial.ts';

const B = (window as any).B;
/** A galaxy made from a plan, as the photograph's programs take it. */
async function fromPlan({ s, courses, ly }: Plan6, slice = 200) {
  const { gl, card, PHOTO } = B, t0 = performance.now(), f = foundation6(s, courses), ground = birthGround(s, f), costs = guessMakeCosts(true), px = new Uint8Array(4), tiny = card.pic(1, 1, gl.RGBA8, false);
  const m = new Making6(card, s, f, { births: (now: any, past: any) => birthsOf(s, ground, now, past) }, { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * 1118), lifted: false });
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
Object.assign(B, { fromPlan, lightAgain, milkyWayTrial });
