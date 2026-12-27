// (D3030) The page of a small bench: the flows' program as it was and as it is, over the same parcels: how long each takes, and whether the same comes out to the last bit.
import { Card6, doJobs, type Pic } from '../../../../src/space/galaxy6-card.ts';
import { flowsOf } from '../../../../src/space/galaxy6-flow.ts';
import { foundation6 } from '../../../../src/space/galaxy6-foundation.ts';
import * as GLSL from '../../../../src/space/galaxy6-glsl.ts';
import * as M from '../../../../src/space/galaxy6-make.ts';
import { milkyWayPlan } from '../../../../src/space/galaxy6-plan.ts';
import { EXT } from '../../../../src/space/galaxy6-settings.ts';
const w = window as any, canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2')!, card = new Card6(gl);
const finish = (p: Pic): void => { card.into(p); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); };
const read = (p: Pic): Float32Array => { card.into(p); const a = new Float32Array(p.w * p.h * 4); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.FLOAT, a); return a; };
let held: { s: any; plan: Pic; bends: Pic } | null = null;
function ground(): NonNullable<typeof held> {
  if (held) return held; const { s, courses } = milkyWayPlan(), f = foundation6(s, courses, 512), n = Math.round(Math.sqrt(f.plan.length / 4)), b = Math.round(Math.sqrt(f.bends.length / 2));
  return (held = { s, plan: card.pic(n, n, gl.RGBA16F, true, f.plan), bends: card.pic(b, b, gl.RG16F, true, f.bends) });
}
/** Lays `n` by `n` cells of the fine gas with this program (its text), `times` over; ms, and the numbers. */
w.lay = (vs: string, n: number, cell: number, times = 2): { ms: number[]; sum: number; a: Float32Array; sizes: number } => {
  const g = ground(), flows = flowsOf(g.s.flow, cell, g.s.lot), table = M.tablePic(card, flows), out = card.pic(n, n, gl.R16F, false), side = 2 * n, ms: number[] = [];
  const v = () => ({ ...M.carryValues(g.s.flow, flows, g.s.lot, { plan: g.plan, bends: g.bends, table }, (2 * EXT) / n), u_ns: side, u_N: n, u_land: [-EXT, -EXT], u_mask: [1, 0, 0, 0] });
  const j = card.points('parcels', out, vs, GLSL.PARCEL_FS, side * side, v); j.draw(0, 64); finish(out);
  for (let k = 0; k < times; k++) { const t = performance.now(); for (let at = 0; at < side * side; at += 1 << 19) j.draw(at, Math.min(1 << 19, side * side - at)); finish(out); ms.push(Math.round(performance.now() - t)); }
  const a = read(out); card.free(out, table); let sum = 0; for (let i = 0; i < a.length; i += 4) sum += a[i]; return { ms, sum, a, sizes: flows.L.length };
};
w.same = (a: Float32Array, b: Float32Array): { apart: number; most: number; of: number } => { let apart = 0, most = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i]) { apart++; most = Math.max(most, Math.abs(a[i] - b[i]) / Math.max(a[i], 1e-9)); } return { apart, most, of: a.length / 4 }; };
w.GLSL = GLSL; w.doJobs = doJobs;
