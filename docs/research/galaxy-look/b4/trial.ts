// What a trial galaxy is made from: the default Milky Way (its arms as they are, everything short by another lot) or, with
// `of`, one of the study's other kinds (b1/designs.ts); `set`: other numbers of its making ({"glow.steep":0.16}).
import { milkyWayPlan, type Plan6 } from '../../../../src/space/galaxy6-plan.ts';
import { MILKY_WAY_6 } from '../../../../src/space/galaxy6-settings.ts';
import { planOf } from '../b1/designs.ts';

export function milkyWayTrial(o: { lot?: number; of?: string; set?: Record<string, number> }): Plan6 {
  const p = o.of ? planOf(o.of) : milkyWayPlan({ ...MILKY_WAY_6, ...(o.lot ? { lot: o.lot } : {}) });
  for (const [k, v] of Object.entries(o.set ?? {})) { const way = k.split('.'), last = way.pop()!; (way.reduce((t: any, w) => t[w], p.s) as any)[last] = v; }
  return p;
}
