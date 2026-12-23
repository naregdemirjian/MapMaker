// Look 6 in the engine (D3011): the test page of steps 1 and 2 with what step 3a measures. Bundled and driven by run.mjs.
import '../b2/page.ts';
import { doJobs, guessMakeCosts, type MakeKind } from '../../../../src/space/galaxy6-card.ts';
import { birthGround, birthsOf } from '../../../../src/space/galaxy6-births.ts';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import { Making6 } from '../../../../src/space/galaxy6-making.ts';
import { RADIUS } from '../../../../src/space/galaxy6-settings.ts';
import { heldOf } from '../../../../src/space/galaxy6-photo.ts';
import { planOf } from '../b1/designs.ts';

const B = (window as any).B, { gl, card } = B;
/** A galaxy made (`o`: Making6's own), with what each stage took in all, and of it on the interface's thread (all of it, and its longest stretch). */
async function making(name: string, o: Record<string, unknown> = {}, slice = 200, size?: number): Promise<any> {
  const t0 = performance.now(), { s, courses, ly } = planOf(name), f = (foundation6 as any)(s, courses, size), t1 = performance.now(), ground = birthGround(s, f), costs = guessMakeCosts(true), px = new Uint8Array(4), tiny = card.pic(1, 1, gl.RGBA8, false), at: Record<string, [number, number, number]> = {};
  const m = new Making6(card, s, f, { births: (now: any, past: any) => birthsOf(s, ground, now, past) }, { ly, pc: (1000 * s.unit * RADIUS) / (0.46 * 1118), lifted: false, ...o } as any); card.most = card.held;
  while (!m.made) {
    const t = performance.now(), parts = m.paint(slice, (k: MakeKind) => costs[k]), js = performance.now() - t, a = (at[m.at] ??= [0, 0, 0]);
    if (!parts.length) { await new Promise((r) => setTimeout(r, 1)); a[0] += performance.now() - t; continue; }
    card.into(tiny); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - t, est = parts.reduce((q, p) => q + p.est, 0); a[0] += ms; a[1] += js; a[2] = Math.max(a[2], js);
    for (const p of parts) if (p.est > slice / 3) costs[p.kind] = costs[p.kind] * 0.7 + (0.3 * ms * p.est) / est / p.units;
  }
  card.free(tiny);
  return { held: heldOf(m.made, s), s, made: m.made, making: m, foundation: Math.round(t1 - t0), ms: Math.round(performance.now() - t0), most: Math.round(card.most / 1e6), now: Math.round(card.held / 1e6), at: Object.fromEntries(Object.entries(at).map(([k, v]) => [k, v.map(Math.round)])) };
}
Object.assign(B, { making, doJobs });
