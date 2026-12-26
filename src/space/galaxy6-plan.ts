// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, A): from what the app keeps of a galaxy to
// what its making needs: its numbers and the courses of its arms. The default Milky Way's are kept as data; a studio
// galaxy's come from its design, its great arms being the app's own, on which its star systems ride.
import { courseAt, strandsOf } from './galaxy-arms.ts';
import { armsPart, type GalaxyDesign } from './galaxy-design.ts';
import { workedOut } from './galaxy-links.ts';
import { smoothParams } from './galaxy-smooth.ts';
import { burstRadius, raggedNumbers, raggedShares } from './galaxy-ragged.ts';
import { unpush } from './galaxy-ride.ts';
import { studioShape, type StudioModel } from './galaxy-shape.ts';
import { startValues } from './galaxy-starts.ts';
import { armsOf, courses6, type Course6 } from './galaxy6-courses.ts';
import { milkyWayArms } from './galaxy6-milky-way.ts';
import { ownOf } from './galaxy6-own.ts';
import { PLAIN_PRINT } from './galaxy6-print.ts';
import { ringed, ringsOf } from './galaxy6-rings.ts';
import { byHand, type Design6, discLeft, type Make6, MILKY_WAY_6, RADIUS, birthOf, settings6, torn } from './galaxy6-settings.ts';
import { strokesOf } from './galaxy6-touches.ts';

/** All the making starts from (foundation6, Making6). `ly`: light-years a unit of the plan. */
export interface Plan6 { s: Make6; courses: Course6[]; ly: number }

/** Of the smooth lights' numbers those that change nothing but the smooth lights: the middle's (what the studio's dials The middle, Roundness and Middle's light turn). */
const LIGHTS_ALONE = ['bulge', 'boxA', 'boxB', 'bulgeR', 'wingR', 'ballR', 'ball', 'box', 'wing', 'ballN', 'dip', 'oval', 'boxOval', 'cut'] as const;
/** What a plan's gas and births hang on, as a short name: two galaxies with the same one differ in their smooth lights alone, if at all (D3020). */
export function groundKey({ s, courses, ly }: Plan6): string {
  const light = Object.fromEntries(Object.entries(s.light).filter(([k]) => !(LIGHTS_ALONE as readonly string[]).includes(k))); let h = 0x811c9dc5;
  const bits = new Uint32Array(new Float64Array(courses.flatMap((c) => [c.x, c.y, c.old, c.gas, c.lane].flatMap((a) => Array.from({ length: Math.min(8, a.length) }, (_, i) => a[Math.floor(((i + 0.5) * a.length) / 8)]))).concat(courses.map((c) => c.wide))).buffer);
  for (const v of bits) h = Math.imul(h ^ v, 0x01000193) >>> 0;
  return `${courses.length}|${h}|${ly}|${JSON.stringify({ ...s, light, print: 0, own: undefined, body: undefined, older: undefined, tints: undefined, ...(s.strokes ? { strokes: s.strokes.key } : {}) })}`;
}

/** (D3023) The same but for what is painted by hand: what its foundation and its own births hang on. */
export const landKey = (p: Plan6): string => groundKey(p.s.strokes ? { ...p, s: { ...p.s, strokes: undefined } } : p);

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
  torn(s);
  return { s, courses: [...five.slice(0, 4), { ...spur, gas: spur.gas.map((v) => v * f), old: spur.old.map((v) => v * f) }, ...short], ly: MILKY_WAY_LY / RADIUS };
}

/** How drawn out the middle is, breadth to length, by the dial Roundness: as it says to 0.45; turned further it nears a third, as real middles do (a fifth is a stripe, D3020). */
const ovalOf = (round: number): number => { const v = 1 - round / 10; return v > 0.45 ? v : 0.45 - 0.12 * (1 - Math.exp((v - 0.45) / 0.12)); };
/**
 * What the making reads of a studio design: its numbers by its dials (the star birth dial counts against what the kind
 * works out for it, whose own law here goes on below the dial's end), and from its shape where everything lies (D3020).
 */
export function dials6(d: GalaxyDesign, m: StudioModel = studioShape(d)): Design6 {
  const v = startValues(d), f = RADIUS / m.radiusLy, r = m.ragged, n = r && raggedNumbers(r, d.dials.size, m.disc), share = r && raggedShares(r), start = d.dials.size * (armsPart(d)?.values?.start ?? workedOut('start', v.kind));
  const q = m.smooth && smoothParams(m.smooth, m.bulge, m.radiusLy, 1);
  return {
    kind: v.kind, bar: !!m.bar, arms: m.arms.length, size: v.size, lot: m.ride.noise, print: d.seeds.look, fleece: v.fleece, birth: (birthOf(v.kind) * v.birth) / workedOut('birth', v.kind),
    shape: {
      half: (m.bar?.half ?? 0) * f, angle: Math.PI - ((m.bar?.angle ?? m.ride.base) * Math.PI) / 180, from: Math.max(start * f, 0.4), winding: v.winding,
      middle: v.middle, oval: ovalOf(v.round), sersic: v.sersic, peaked: v.sersic / workedOut('sersic', v.kind),
      born: share ? [share.middle, share.scattered, share.arms] : [0, 0, 1], burst: burstRadius(d.dials.size) * f,
      old: n ? [n.old[0] * f, n.old[1] * f] : [0, 0], young: n ? [n.young[0] * f, n.young[1] * f] : [0, 0], axis: r ? [r.axisAngle, r.axis] : [0, 1],
      ...(armsPart(d)?.values?.count === 1 ? { lone: true } : {}),
      ...(q ? { body: { axes: q.axes, size: q.rh * f, beta: q.mid2[0], nu: q.nu, core: q.mid2[1] / q.rh }, boxy: Math.min(Math.max(m.side?.boxy ?? 0, 0), 1) } : {}),
    },
  };
}
export function studioPlan(d: GalaxyDesign): Plan6 {
  const m = studioShape(d), by = dials6(d, m), s = settings6(by), rings = ringsOf(m); if (rings) ringed(s, rings); s.own = ownOf(m, s);
  const strokes = strokesOf(m, s.unit, (w) => w !== 'tint' && w !== 'old'), older = strokesOf(m, s.unit, (w) => w === 'old'), tints = strokesOf(m, s.unit, (w) => w === 'tint'); if (strokes) s.strokes = strokes; if (older) s.older = { ...older, ...(discLeft(by.kind) < 1 ? { faded: discLeft(by.kind) } : {}) }; if (tints) s.tints = tints;
  if (rings || strokes) byHand(s, by.kind);
  return { s, courses: courses6(s, armsOf(m, strandsOf(m), courseAt, (x, y) => { const q = unpush(m, [x, y, 0]); return [q[0], q[1]]; })), ly: m.radiusLy / RADIUS };
}
