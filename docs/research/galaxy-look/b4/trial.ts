// What a trial galaxy is made from: the default Milky Way (its arms as they are, everything short by another lot) or, with
// `of`, one of the study's other kinds (b1/designs.ts); `set`: other numbers of its making ({"glow.steep":0.16}). With
// `dials`: a galaxy of the studio's, that kind (or as the studio opens, "studio") with these dials turned (D3020). `start`:
// one of the studio's starting points; `little`: with the card Little galaxies, its values (D3021).
import { designSet, newDesign, type GalaxyDesign } from '../../../../src/space/galaxy-design.ts';
import { addLittle, setLittle } from '../../../../src/space/galaxy-around.ts';
import { applyStart, startById } from '../../../../src/space/galaxy-starts.ts';
import { followKind } from '../../../../src/space/galaxy-links.ts';
import { milkyWayPlan, studioPlan, type Plan6 } from '../../../../src/space/galaxy6-plan.ts';
import { MILKY_WAY_6 } from '../../../../src/space/galaxy6-settings.ts';
import { made } from '../b1/designs.ts';

export interface Trial { lot?: number; of?: string; set?: Record<string, number>; dials?: Record<string, number>; start?: string; little?: Record<string, number> }
/** The studio's galaxy of a trial. */
export function trialDesign(o: Trial): GalaxyDesign {
  let d = !o.of || o.of === 'studio' ? newDesign({ radiusLy: 50000, bar: true, arms: 4, pitch: 14, seed: 7, systems: 0 } as Parameters<typeof newDesign>[0], 1) : made(o.of);
  if (o.start) d = applyStart(d, startById(o.start)!);
  if (o.little) { d = addLittle(d); for (const [k, v] of Object.entries(o.little)) d = setLittle(d, k.startsWith('little') ? k : `little${k[0].toUpperCase()}${k.slice(1)}`, v); }
  for (const [k, v] of Object.entries(o.dials ?? {})) d = k === 'kind' ? followKind(d, v, (dd, key, x) => designSet(dd, key, x, false)) : designSet(d, k, v);
  return d;
}
export function milkyWayTrial(o: Trial): Plan6 {
  const p = (o.of && o.of !== 'milky-way') || o.dials || o.start || o.little ? studioPlan(trialDesign(o)) : milkyWayPlan({ ...MILKY_WAY_6, ...(o.lot ? { lot: o.lot } : {}) });
  for (const [k, v] of Object.entries(o.set ?? {})) { const way = k.split('.'), last = way.pop()!; (way.reduce((t: any, w) => t[w], p.s) as any)[last] = v; }
  return p;
}
