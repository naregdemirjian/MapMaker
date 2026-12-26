// The Galaxy Studio's shape (shape 1, D902; the plan D488, sections 3 and 4): a studio galaxy's model from its design,
// in place of today's (D116, frozen in legacy/), for galaxies made after step 3b. What differs from today's:
// - the arms start at one radius: with a bar, two at its ends and the rest between them; without, evenly round the
//   middle at the radius "Where they start" says;
// - they reach as far out as "How far they reach" says, however tightly they are wound (today's arms ran over a fixed
//   angle, so their reach followed the winding, and with many arms the last ones began far out or not at all);
// - every part's random details come from the look seed, its own number and how many times New random details was
//   asked of it: the arms' wander from the arm pattern's, the bar's angle from the bar's, the clouds, dust and single
//   stars from the disc's (`noiseSeed`), so that one part changes alone;
// - no arms at all is a galaxy too (a smooth disc; the map and its pictures draw it).
// The model has today's form, so the 3D, the quick picture, the painter and the map draw it as they draw today's;
// `ride` adds what the star systems ride on (galaxy-ride.ts). Frozen with shape 1 once released: a change is shape 2.
import type { GalaxyArm, GalaxyModel } from './legacy/galaxy-v1.ts';
import { armsPart, type GalaxyDesign, type GalaxyPart } from './galaxy-design.ts';
import { galaxyOption } from './galaxy-options.ts';
import { MAX_ARMS } from './galaxy-glsl.ts';
import { kindFades, OLD_ROUND, OLD_SERSIC, type SmoothPart } from './galaxy-smooth.ts';
import type { ArmPattern } from './galaxy-arms.ts';
import { BAR_HALF, barHalfOf, ringsOfDesign, type RingModel } from './galaxy-rings.ts';
import { raggedFades, type RaggedPart } from './galaxy-ragged.ts';
import { sideOf, type SidePart } from './galaxy-side.ts';
import { aroundOf, littleOfDesign, type AroundPart, type LittleModel } from './galaxy-around.ts';
import type { Touch } from './galaxy-touches.ts';

const RAD = Math.PI / 180;

/** What an arm of shape 1 is beyond today's form: its carrier's key, where it starts and ends (light-years). */
export interface RideArm { key: string; r0: number; r1: number }
/** A studio galaxy's model (shape 1): today's form, and what its star systems ride on. */
export interface StudioModel extends GalaxyModel {
  ride: {
    /** The galaxy's size (half its width, light-years) and its winding (degrees). */
    size: number; winding: number;
    /** The arm pattern's own frame: the angle (degrees, as an arm's beta) it holds at `rA` (light-years), half way out. */
    base: number; rA: number;
    /** Each arm's carrier key and its course, in the order of `arms`. */
    arms: RideArm[];
    /** The parts' carrier keys (the disc, the middle, the bar if any). */
    disc: string; middle: string; bar: string | null;
    /** The seed of the clouds, dust, single stars and the arms' push (the disc's random details). */
    noise: number;
  };
  /** Star birth (step 7b, D913): a factor on the young stars' and glowing gas's light (none: 1, as before). */
  birth?: number;
  /** The smooth middle and a kind below the spirals (step 8a, D914; galaxy-smooth.ts): none, drawn as before. */
  smooth?: SmoothPart;
  /** The arm pattern's shape (step 9a, D915; galaxy-arms.ts): fleecy, branching, angular; none kept: tidy and curved. */
  pattern?: ArmPattern;
  /** The rings (step 11a, D917; galaxy-rings.ts): none kept, none drawn (as before). */
  rings?: RingModel[];
  /** Ragged and starbursts (step 12a, D918; galaxy-ragged.ts): none kept, drawn as before. */
  ragged?: RaggedPart;
  /** The side view's dials (step 13a, D919; galaxy-side.ts): none kept, their defaults. */
  side?: SidePart;
  /** Round the galaxy (step 14a, D920; galaxy-around.ts): the halo, clusters, how faint; none kept, as before. */
  around?: AroundPart;
  /** The little galaxies round it (D920): none kept, none drawn. */
  little?: LittleModel[];
  /** The strokes painted with the brushes (step 16a, D921; galaxy-touches.ts): none kept, none drawn. */
  touches?: Touch[];
}

/** The arm pattern's shape a design keeps (step 9a, D915): only where it is not tidy and curved, so a spiral as before keeps none. */
export function patternOfDesign(d: GalaxyDesign): ArmPattern | undefined {
  const part = armsPart(d), v = part?.values ?? {};
  const fleece = v.fleece ?? 0, branch = v.branch ?? 0, angular = v.angular ?? 0;
  if (!part || !(fleece > 0 || branch > 0 || angular > 0)) return undefined;
  return { fleece, branch, angular, corners: v.corners ?? galaxyOption('corners')!.default, seed: hash4(d.seeds.look, part.id, v.roll ?? 0, 9) };
}

/** A whole number from up to four (frozen with shape 1: do not change). */
export function hash4(a: number, b: number, c: number, d: number): number {
  let h = Math.imul((a >>> 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (b >>> 0) ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = Math.imul(h ^ (c >>> 0) ^ (h >>> 16), 0x27d4eb2f) >>> 0;
  h = Math.imul(h ^ (d >>> 0) ^ (h >>> 15), 0x165667b1) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
/** A part's random number `k` in [0, 1): from the look seed, its number and its New random details. */
export const partRandom = (look: number, p: GalaxyPart, k: number): number => (hash4(look, p.id, p.values?.roll ?? 0, k) + 0.5) / 4294967296;

/** How far round an arm may wind in all (the 3D draws arms over six turns of the circle; 3.9 of them, with room for its ends). */
const MOST_TURN = 1390;

/**
 * The angles (degrees) the arms start at, from the pattern's own angle: with a bar, the first two at its ends and the
 * rest between them, alternately in each half (so that one more arm moves the others little); without, evenly round.
 */
export function armStarts(n: number, bar: boolean): number[] {
  // (Without a bar, an odd count evenly round; an even one is that too, in the order a bar would give, so that the bar
  // coming or going moves no arm.)
  if (!bar && n % 2) return Array.from({ length: n }, (_, k) => (360 * k) / n);
  if (n < 3) return Array.from({ length: n }, (_, k) => 180 * k);
  const m = n - 2, inA = Math.ceil(m / 2), inB = Math.floor(m / 2), out = [0, 180];
  for (let j = 0; j < m; j++) {
    const gap = j % 2, slot = Math.floor(j / 2), c = gap ? inB : inA;
    out.push(gap * 180 + (180 * (slot + 1)) / (c + 1));
  }
  return out;
}

/**
 * A shape 1 galaxy's model from its design (home is placed by its star systems: galaxy-ride.ts). The arms hold their
 * angles half way out (at `rRef`) and wind in and out from there, so that a change of winding twists the galaxy about
 * its middle radius rather than swinging its outskirts round; a bar turns to meet the first two arms' inner ends.
 */
export function studioShape(d: GalaxyDesign): StudioModel {
  const R = d.dials.size, p = d.dials.winding, look = d.seeds.look;
  const barPart = d.parts.find((x) => x.type === 'bar'), disc = d.parts.find((x) => x.type === 'disc'), middle = d.parts.find((x) => x.type === 'middle');
  const part = armsPart(d), n = part ? Math.max(0, Math.min(MAX_ARMS, Math.round(part.values?.count ?? 0))) : 0;
  const hasBar = !!barPart && d.dials.bar > 0;
  // (The arm pattern's own angle, from the look seed and its number alone, not its New random details.)
  const base = ((hash4(look, part?.id ?? barPart?.id ?? 0, 0, 2) + 0.5) / 4294967296) * 360;
  const start = part?.values?.start ?? galaxyOption('start')!.default, reach = part?.values?.reach ?? galaxyOption('reach')!.default;
  const long = barHalfOf(d), half = R * long, r0 = hasBar ? half : R * start, r1 = Math.max(r0 * 1.25, R * reach), rRef = R * 0.45;
  const starts = armStarts(n, hasBar);
  const arms: GalaxyArm[] = [], ride: RideArm[] = [];
  // (D914: below the spirals the kind fades the arms (gone by S0), the disc and the dust; the star systems keep riding
  // the arms' carriers, which are kept whole.)
  const t = d.dials.kind ?? 3.25, fades = kindFades(t), pattern = patternOfDesign(d);
  // (D918: past Sd the arms fade but one, then that one too; the disc grows thicker. As before up to Sd.)
  const rag = raggedFades(t);
  let barAngle = base;
  for (let k = 0; k < n; k++) {
    const u = (j: number) => partRandom(look, part!, 100 + k * 8 + j);
    // (Not every arm alike: a little wander in its angle and winding (none for the two from the bar's ends, which must
    // meet them) and its strength; less with many arms, so that neighbours never cross.)
    const fixed = hasBar ? k < 2 : k === 0, few = Math.min(1, 3 / Math.max(1, n));
    const betaRef = base + starts[k] + (fixed ? 0 : (u(0) * 2 - 1) * 7 * few);
    const pitch = Math.max(0.5, Math.min(80, p * (1 + (fixed && hasBar ? 0 : (u(1) * 2 - 1) * 0.08 * few))));
    const strong = n <= 2 || k < 2;
    const weight = strong ? 1 : 0.8 + 0.15 * u(2);
    const tan = Math.tan(pitch * RAD);
    // (The angle at a radius: beta(r) = betaRef - ln(r / rRef) / tan(pitch).)
    const betaOf = (r: number) => betaRef - Math.log(r / rRef) / tan / RAD;
    if (k === 0) barAngle = betaOf(r0);
    // (Its ends a little past where it starts and ends, so that the drawing's fades leave it half bright there.)
    let to = betaOf(r0) + 12.5, from = betaOf(r1) - 10;
    if (to - from > MOST_TURN) from = to - MOST_TURN;
    // (Turned by whole circles so that it starts within the first: the same arm, as the 3D reads it.)
    const shift = 360 * Math.floor(to / 360);
    const fade = fades.arms * (k === 0 ? rag.main : rag.arms);
    if (fade > 0.02) arms.push({ name: '', rRef, betaRef: betaRef - shift, pitch, from: from - shift, to: to - shift, width: R * (strong ? 0.042 : 0.036), weight: fade < 1 ? weight * fade : weight });
    ride.push({ key: `a${part!.id}.${k}`, r0, r1: Math.min(r1, rRef * Math.exp((betaRef - shift - (from - shift + 10)) * RAD * tan)) });
  }
  const side = sideOf(d.dials);
  // (D920: round the galaxy, and its little galaxies, only where the design keeps them.)
  const around = aroundOf(d.dials), little = littleOfDesign(d, R);
  // (D918: the ragged part, with how much of the arms the kind leaves: each drawn arm's fade, on average.)
  const ragged = raggedOf(d, t, disc, n ? (fades.arms * (rag.main + (n - 1) * rag.arms)) / n : 0);
  // (Without arms, a bar lies at the pattern's own angle.)
  // (D3025: a longer one is broader too, though not as much.)
  const bar = hasBar ? { half, width: long === BAR_HALF ? R * 0.05 : R * 0.05 * Math.sqrt(long / BAR_HALF), angle: barAngle - 360 * Math.floor(barAngle / 360) } : null;
  // (D917: the rings, placed and turned by the bar (or the one it would have), only where the design keeps any.)
  const rings = d.parts.some((x) => x.type === 'ring') ? ringsOfDesign(d, R, bar ? Math.PI - bar.angle * RAD : null, fades.disc, d.dials.birth ?? 1) : [];
  return {
    name: 'A galaxy of your own', radiusLy: R * 1.2, arms, bar,
    // (D912: the middle's light as its dial says, its size growing as the square root, so its light grows as the dial.)
    bulge: R * 0.045 * Math.sqrt(d.dials.middle ?? 1), disc: R * 0.17, thickness: rag.thick !== 1 ? R * 0.02 * rag.thick : R * 0.02, home: [0, 0, 0],
    // (D913: star birth as its dial says, the kind's worked-out value unless set by hand; none kept: as before.)
    ...(d.dials.birth !== undefined && d.dials.birth !== 1 ? { birth: d.dials.birth } : {}),
    // (D914: the smooth middle and the kind's fades, only where the design keeps them: a spiral as before has none.)
    ...(t < 1 || (d.dials.round !== undefined && d.dials.round !== OLD_ROUND) || (d.dials.sersic !== undefined && d.dials.sersic !== OLD_SERSIC)
      ? { smooth: { sersic: d.dials.sersic ?? OLD_SERSIC, round: d.dials.round ?? OLD_ROUND, t, disc: fades.disc, dust: fades.dust } } : {}),
    // (D915: the arm pattern's shape, only where the design keeps one.)
    ...(pattern ? { pattern } : {}),
    ...(rings.length ? { rings } : {}),
    // (D918: ragged, lopsided or with its new stars born elsewhere than on the arms, only where the design keeps it.)
    ...(ragged ? { ragged } : {}),
    // (D919: the side view's dials, only where the design keeps one not as before.)
    ...(side ? { side } : {}),
    ...(around ? { around } : {}),
    ...(little.length ? { little } : {}),
    ...(d.touches?.length ? { touches: d.touches } : {}),
    ride: {
      size: R, winding: p, base, rA: rRef, arms: ride,
      disc: `d${disc?.id ?? 2}`, middle: `m${middle?.id ?? 1}`, bar: bar && barPart ? `b${barPart.id}` : null,
      noise: disc ? (disc.values?.roll ? hash4(look, disc.id, disc.values.roll, 7) % 999_999_937 : look) : look,
    },
  };
}

/**
 * (Step 12a, D918) A design's ragged part: past Sd, or lopsided, or with its new stars born elsewhere than on the arms;
 * none otherwise (drawn as before). Its ways and its clumps from the look seed and the disc's number and New random
 * details (the disc's), so that new random details for the disc move them.
 */
export function raggedOf(d: GalaxyDesign, t: number, disc: GalaxyPart | undefined, armsLeft: number): RaggedPart | undefined {
  const lop = d.dials.lop ?? 0, where = d.dials.where ?? 0.5;
  if (!(t > 7) && !(lop > 0) && where === 0.5) return undefined;
  const look = d.seeds.look, p: GalaxyPart = disc ?? { id: 2, type: 'disc' }, u = (k: number) => partRandom(look, p, 300 + k);
  const oldAngle = u(0) * 2 * Math.PI;
  return {
    t, lop, where, oldAngle,
    // (The young light to another side: between a third and two thirds of the way round.)
    youngAngle: oldAngle + (2 / 3 + (2 / 3) * u(1)) * Math.PI,
    axisAngle: u(2) * Math.PI, axis: 0.5 + 0.35 * u(3),
    seed: hash4(look, p.id, p.values?.roll ?? 0, 12), armsLeft,
  };
}
