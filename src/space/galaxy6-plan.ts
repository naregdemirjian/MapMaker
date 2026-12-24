// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, A): from what the app keeps of a galaxy to
// what its making needs: its numbers and the courses of its arms. The default Milky Way's are kept as data; a studio
// galaxy's come from its design, its great arms being the app's own, on which its star systems ride.
import { courseAt, strandsOf } from './galaxy-arms.ts';
import type { GalaxyDesign } from './galaxy-design.ts';
import { workedOut } from './galaxy-links.ts';
import { studioShape } from './galaxy-shape.ts';
import { startValues } from './galaxy-starts.ts';
import { armsOf, courses6, type Course6 } from './galaxy6-courses.ts';
import { milkyWayArms } from './galaxy6-milky-way.ts';
import { PLAIN_PRINT } from './galaxy6-print.ts';
import { type Design6, type Make6, MILKY_WAY_6, RADIUS, birthOf, settings6 } from './galaxy6-settings.ts';

/** All the making starts from (foundation6, Making6). `ly`: light-years a unit of the plan. */
export interface Plan6 { s: Make6; courses: Course6[]; ly: number }

/** The default Milky Way's radius (light-years). */
const MILKY_WAY_LY = 60000;
/** How much gas the spur by the Sun carries at most (the study's: 0.08, too little to be seen at all). */
const SPUR = 0.5;
/** The default Milky Way (D3012): its five arms where the user chose them, and everything short beside them by its lot, chosen by eye among nineteen (docs/research/galaxy-look/b4). */
export function milkyWayPlan(design: Design6 = MILKY_WAY_6): Plan6 {
  const s = settings6(design), five = milkyWayArms(), spur = five[4], f = SPUR / Math.max(...spur.gas);
  // (its great arms given as they lie, without the sway a studio's get, so that the spurs leave them where they are)
  const great = five.slice(0, 2).map((c) => ({ x: Array.from(c.x), y: Array.from(c.y), strong: true })), short = courses6({ ...s, arms: { ...s.arms, sway: 0 } }, great).slice(great.length);
  if (design === MILKY_WAY_6) s.print = PLAIN_PRINT;
  return { s, courses: [...five.slice(0, 4), { ...spur, gas: spur.gas.map((v) => v * f), old: spur.old.map((v) => v * f) }, ...short], ly: MILKY_WAY_LY / RADIUS };
}

/** The dials of a studio design that the making reads now (the others: the plan's step 6). The star birth dial counts against what the kind works out for it, whose own law here goes on below the dial's end. */
export function dials6(d: GalaxyDesign): Design6 {
  const v = startValues(d);
  return { kind: v.kind, bar: v.bar > 0, arms: Math.round(v.arms), size: v.size, lot: v.seed, fleece: v.fleece, birth: (birthOf(v.kind) * v.birth) / workedOut('birth', v.kind) };
}
export function studioPlan(d: GalaxyDesign): Plan6 {
  const s = settings6(dials6(d)), m = studioShape(d);
  return { s, courses: courses6(s, armsOf(m, strandsOf(m), courseAt)), ly: m.radiusLy / RADIUS };
}
