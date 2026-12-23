// What a trial of the default Milky Way is made from: layout (b)'s arms where the user chose them, everything short by lot.
import { courses6, type Course6 } from '../../../../src/space/galaxy6-courses.ts';
import { milkyWayCourses } from '../../../../src/space/galaxy6-milky-way.ts';
import type { Plan6 } from '../../../../src/space/galaxy6-plan.ts';
import { MILKY_WAY_6, settings6 } from '../../../../src/space/galaxy6-settings.ts';

/** `most`: how much gas a short piece may carry at any place; `spur`: how much the one by the Sun carries (0.08 in the study's). */
export function milkyWayTrial(o: { lot: number; most?: number; spur?: number }): Plan6 {
  const s = settings6({ ...MILKY_WAY_6, lot: o.lot }), five = milkyWayCourses().slice(0, 5), most = o.most ?? 1e9;
  const line = (c: Course6) => ({ x: Array.from(c.x), y: Array.from(c.y), strong: true });
  // (the great arms given as they lie, without the sway a studio's get, so that their spurs leave them where they are)
  const short = courses6({ ...s, arms: { ...s.arms, sway: 0 } }, [line(five[0]), line(five[1])]).slice(2);
  for (const c of short) { const top = Math.max(...c.gas); if (top > most) { const f = most / top; for (let i = 0; i < c.n; i++) { c.gas[i] *= f; c.old[i] *= f; } } }
  if (o.spur) { const c = five[4], top = Math.max(...c.gas), f = o.spur / top; for (let i = 0; i < c.n; i++) { c.gas[i] *= f; c.old[i] *= f; } }
  return { s, courses: [...five, ...short], ly: 60000 / 18.396 };
}
