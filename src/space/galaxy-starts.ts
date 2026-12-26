// The Galaxy Studio's starting points and variations (step 7b, D913; the plan D488, section 2, "Starting points", and
// section 6, "Variety"). Each changes what a start changes (the dials of the pages Whole to Around it: the kind and what it
// sets, the middle, the bar, the size, star birth, the arms, the pattern number, how far the arms reach) and never the
// Map page, the name or a view turned by hand; a locked dial is left alone. A start lets the kind set the dials it
// drives (none is left set by hand but what a start's own values set: M81's middle, D3025); a variation moves a dial as a
// hand would. (Surprise me, a galaxy by lot, went at the user's wish, D3027; a design begun with it still says so, `start`
// "surprise", and is read as any other.)
// Pure: the studio draws the pictures.
import { galaxyOption, type GalaxyOption } from './galaxy-options.ts';
import { armsPart, copyDesign, designSet, designValue, PATTERN_KEYS, setBarHalf, type GalaxyDesign } from './galaxy-design.ts';
import { followKind, handOf, kindBand, kindOf, KIND_LINKS, linked, workedOut } from './galaxy-links.ts';
import { SIDE_KEYS } from './galaxy-side.ts';
import { AROUND_KEYS } from './galaxy-around.ts';

/** The dials a start and a variation may change (the plan: Shape, Arms, Stars and dust). */
export const START_KEYS = ['kind', 'middle', 'birth', 'bar', 'size', 'arms', 'winding', 'seed', 'start', 'reach', 'round', 'sersic', 'fleece', 'branch', 'angular', 'corners', 'lop', 'where', 'boxy', 'thick', 'flare', 'warp', 'lifted', 'faint', 'halo', 'haloSize', 'clusters'] as const;
/** (D919) The side view's among them: kept by a design only where set, so a galaxy as before keeps none. */
const SIDE: readonly string[] = [...SIDE_KEYS, ...AROUND_KEYS];
// (D920: round the galaxy likewise.)
/** (D915) The arm pattern's shape among them: kept by a design only where set, so a spiral as before keeps none. */
const PATTERN: readonly string[] = PATTERN_KEYS;
export type StartKey = typeof START_KEYS[number];

/** A starting point: the real galaxy it is like, its values, and the view its picture is seen from. */
export interface GalaxyStart {
  id: string; name: string;
  /** The real galaxy it is like (the plan's table), and its kind in words. */
  like: string; about: string;
  values: { kind: number; bar: 0 | 1; arms: number; size: number; seed: number; winding?: number; start?: number; reach?: number; middle?: number; sersic?: number; round?: number; birth?: number; fleece?: number; branch?: number; angular?: number; corners?: number; lop?: number; where?: number; boxy?: number; thick?: number; flare?: number; warp?: number; lifted?: number; faint?: number; halo?: number; haloSize?: number; clusters?: number };
  /** (D3025) Half its bar's length, as a share of the size, where it is not every bar's (NGC 1300's). */
  barHalf?: number;
  /** Its picture is seen from the side (a start like NGC 5907); else tilted, as the studio opens. */
  side?: boolean;
  /** (D919) How far above the plane its side picture is seen (degrees; 0.5 where not said): the Sombrero's 6°, as M104's. */
  sideLat?: number;
}

/**
 * The spiral starts (the plan's group Spirals at step 7; Sombrero comes with step 8, Fleecy with step 9). Sizes are
 * half the width, as the real galaxies' (*estimates* from their distances); the pattern numbers chosen by eye, in the
 * look of D3025 beside each twin's photograph (so for every start below): they set its lot, and the colours, stars and
 * sky of its photograph. (D3025: M81's middle larger and its arms beginning farther out than its kind's; NGC 5907's disc
 * thin, with hardly any dust above it.)
 */
export const SPIRAL_STARTS: readonly GalaxyStart[] = [
  { id: 'milky-way', name: 'Like the Milky Way', like: 'the Milky Way', about: 'a barred spiral with four arms, about 100,000 light-years across (SBbc)', values: { kind: 3.25, bar: 1, arms: 4, size: 50000, seed: 41 } },
  { id: 'm51', name: 'Two bold arms', like: 'M51, the Whirlpool', about: 'two strong arms round a small middle, about 76,000 light-years across (Sbc)', values: { kind: 4, bar: 0, arms: 2, size: 38000, seed: 1014 } },
  { id: 'm101', name: 'Many arms', like: 'M101, the Pinwheel', about: 'many loose arms, about 170,000 light-years across (Scd)', values: { kind: 6, bar: 0, arms: 5, size: 85000, seed: 23, reach: 1.25 } },
  { id: 'ngc1300', name: 'Barred', like: 'NGC 1300', about: 'a long bar with two arms from its ends, about 110,000 light-years across (SBbc)', values: { kind: 3.6, bar: 1, arms: 2, size: 55000, seed: 262 }, barHalf: 0.46 },
  { id: 'm81', name: 'Big middle', like: 'M81', about: 'a big bright middle and tightly wound arms, about 90,000 light-years across (Sab)', values: { kind: 2, bar: 0, arms: 2, size: 45000, seed: 1251, middle: 2.55, start: 0.35, faint: 22.5 } },
  { id: 'ngc5907', name: 'Thin, from the side', like: 'NGC 5907', about: 'a thin disc seen edge on, about 150,000 light-years across (Sc)', values: { kind: 5.4, bar: 0, arms: 2, size: 75000, seed: 1611, thick: 0.05, lifted: 0.1 }, side: true },
];
/**
 * The round and lens-shaped starts (step 8a, D914; the plan's group Smooth, and the Sombrero among the spirals). Sizes
 * half the width (*estimates* from the real galaxies' distances); Roundness and the middle's light as their photographs
 * show them, by eye. (D920: the Sombrero's disc dimmer than its middle (How faint 23) and a bright, wide glow round it,
 * so that seen 6° above its plane its middle and halo stand above and below the lane, as M104's. D3025: its arms wound
 * nearly shut and begun far out, no dust above the plane, so that its dust is one dark line at the rim; the lens-shaped
 * one's lane torn and lifted, dark in a large soft middle and a thick disc, as NGC 5866's.)
 */
export const SOMBRERO_START: GalaxyStart = { id: 'sombrero', name: 'Sombrero', like: 'M104, the Sombrero', about: 'a huge round middle round a thin disc with a dark lane, seen nearly edge on, about 50,000 light-years across (Sa)', values: { kind: 1, bar: 0, arms: 2, size: 25000, seed: 81, middle: 3.6, sersic: 4, winding: 4, start: 0.6, lifted: 0, faint: 23, halo: 3, haloSize: 1.8 }, side: true, sideLat: 6 };
export const SMOOTH_STARTS: readonly GalaxyStart[] = [
  { id: 'smooth', name: 'Smooth and round', like: 'IC 2006', about: 'a smooth ball of old stars, nearly round, its light falling off from a bright heart, about 60,000 light-years across (E1)', values: { kind: -5, bar: 0, arms: 2, size: 30000, seed: 1257, round: 1 } },
  { id: 'lens', name: 'Lens-shaped', like: 'NGC 5866', about: 'a disc of old stars round a big middle, without arms, a thin dark lane along it, seen edge on, about 60,000 light-years across (S0)', values: { kind: -2, bar: 0, arms: 2, size: 30000, seed: 1195, middle: 3.6, round: 1, thick: 0.5, lifted: 1, faint: 22.8 }, side: true },
  { id: 'giant', name: 'Giant with a soft glow', like: 'NGC 1132', about: 'a huge smooth galaxy, a bright peak in a wide faint glow, about 240,000 light-years across (E)', values: { kind: -5, bar: 0, arms: 2, size: 120000, seed: 788, sersic: 6, round: 3 } },
];
/**
 * (Step 9a, D915) The fleecy spiral among the spirals (the plan's "Fleecy (NGC 4414)"), and the first start beyond real
 * galaxies, a square spiral (the plan's group "Beyond nature"). Sizes half the width (*estimate* for NGC 4414 from its
 * distance); the pattern numbers chosen by eye.
 */
export const FLEECY_START: GalaxyStart = { id: 'fleecy', name: 'Fleecy', like: 'NGC 4414', about: 'many short, patchy pieces of arm instead of two long ones, about 56,000 light-years across (Sc)', values: { kind: 5, bar: 0, arms: 3, size: 28000, seed: 512, fleece: 0.95, birth: 0.5 } };
export const BEYOND_STARTS: readonly GalaxyStart[] = [
  { id: 'square', name: 'Square spiral', like: 'no real galaxy', about: 'two arms straight between the corners of a square, turning in to the middle: not seen in nature', values: { kind: 4, bar: 0, arms: 2, size: 40000, seed: 5, angular: 1, corners: 4 } },
];
/**
 * (Step 12a, D918) The lively starts (the plan's group Lively): a ragged dwarf with its bar off centre and new stars
 * scattered in clumps; a starburst, its new stars and dust crowded in the middle; a blue compact
 * dwarf, a small galaxy lit by a burst in its middle. (The starburst is pictured tilted: fully edge on its own dust hides
 * the burst, as M82's hides most of it.) Sizes half the width (*estimates* from the real galaxies'
 * distances); star birth, Lopsided and the pattern numbers by eye.
 */
export const LIVELY_STARTS: readonly GalaxyStart[] = [
  { id: 'ragged', name: 'Ragged dwarf', like: 'NGC 4449', about: 'a small ragged galaxy, its bar off centre, new stars and pink glowing gas scattered in clumps, about 20,000 light-years across (IBm)', values: { kind: 10, bar: 1, arms: 2, size: 10000, seed: 31 } },
  { id: 'starburst', name: 'Starburst', like: 'M82', about: 'new stars born many times faster than in the Milky Way, crowded in its middle with their dust (fully edge on the dust hides them), about 37,000 light-years across (I0)', values: { kind: 8, bar: 1, arms: 2, size: 18500, seed: 479, where: 0.08, birth: 3.2, lop: 0.1 } },
  { id: 'bcd', name: 'Blue compact dwarf', like: 'I Zwicky 18', about: 'a tiny galaxy lit by a blaze of new stars in its middle, in a faint glow of older ones, about 5,000 light-years across', values: { kind: 10, bar: 0, arms: 2, size: 2500, seed: 43, where: 0.06, birth: 3.6, lop: 0.2 } },
];
/**
 * (Step 13a, D919) The starts seen from the side: a dusty disc with threads of dust above the plane and a thick disc round
 * it (NGC 891); a barred spiral whose middle is a peanut and whose edges bend (NGC 4013). Sizes half the width
 * (*estimates* from the real galaxies' distances); the side dials and the pattern numbers by eye.
 */
export const SIDE_STARTS: readonly GalaxyStart[] = [
  { id: 'ngc891', name: 'Dusty, from the side', like: 'NGC 891', about: 'a spiral seen edge on, its dark lane ragged with threads of dust rising thousands of light-years above it, in a thick soft disc, about 120,000 light-years across (Sb)', values: { kind: 3, bar: 0, arms: 4, size: 60000, seed: 421, birth: 1.3, lifted: 1, thick: 0.45 }, side: true },
  { id: 'ngc4013', name: 'Peanut middle, bent edges', like: 'NGC 4013', about: 'a barred spiral seen edge on: its middle puffed into a peanut by the bar, its disc\'s edges bent up on one side and down on the other, about 80,000 light-years across (SBb)', values: { kind: 3, bar: 1, arms: 2, size: 40000, seed: 820, boxy: 1, warp: 4, thick: 0.25, lifted: 0.6 }, side: true },
];
/**
 * (Step 14a, D920) The faint starts (the plan's group Faint): a small smooth dwarf, faint and scattered with a few star
 * clusters (the Fornax dwarf); a faint wide smooth galaxy with bright clusters (NGC 1052-DF2); a ghostly giant, a bright
 * middle in a huge faint disc with faint wide arms (Malin 1). Sizes half the width (*estimates* from the real galaxies'
 * distances); How faint from their measured brightness per area (Fornax about 23.4, DF2 about 24.4 in V; Malin 1's disc
 * about 25.5), and by eye to where their photographs show as much (D3025); the rest by eye. (D3025: Malin 1 is classed
 * SB0/a by its small bright middle; what is seen in its deep photographs is a little middle in a faint disc of thin arms,
 * so its kind here is a spiral's.)
 */
export const FAINT_STARTS: readonly GalaxyStart[] = [
  { id: 'fornax', name: 'Faint dwarf', like: 'the Fornax dwarf', about: 'a small, faint smooth galaxy of old stars round a bigger one, a few star clusters in it, about 14,000 light-years across (dE)', values: { kind: -5, bar: 0, arms: 2, size: 7000, seed: 1483, sersic: 0.7, round: 3, faint: 25, clusters: 6 } },
  { id: 'df2', name: 'Faint and wide', like: 'NGC 1052-DF2', about: 'a smooth galaxy about twenty times fainter than most for its size, nearly see-through, with a dozen bright star clusters, about 30,000 light-years across', values: { kind: -5, bar: 0, arms: 2, size: 15000, seed: 734, sersic: 0.6, round: 1.5, faint: 25, clusters: 12 } },
  { id: 'malin1', name: 'Ghostly giant', like: 'Malin 1', about: 'a bright middle in a huge, ghostly disc with faint wide arms, one of the largest galaxies known, about 650,000 light-years across', values: { kind: 4, bar: 0, arms: 2, size: 325000, seed: 1187, middle: 0.3, start: 0.1, winding: 18, birth: 3, faint: 25, reach: 1.3 } },
];
/** Every start, in the studio's groups: the spirals (the Sombrero last), the smooth ones, the lively ones, then those beyond real galaxies. */
export const START_GROUPS: ReadonlyArray<{ name: string; starts: readonly GalaxyStart[] }> = [
  { name: 'Spirals', starts: [...SPIRAL_STARTS, FLEECY_START, SOMBRERO_START] },
  { name: 'Smooth and lens-shaped', starts: SMOOTH_STARTS },
  { name: 'Lively', starts: LIVELY_STARTS },
  { name: 'From the side', starts: SIDE_STARTS },
  { name: 'Faint', starts: FAINT_STARTS },
  { name: 'Beyond real galaxies', starts: BEYOND_STARTS },
];
export const startById = (id: string): GalaxyStart | undefined => [...SPIRAL_STARTS, FLEECY_START, SOMBRERO_START, ...SMOOTH_STARTS, ...LIVELY_STARTS, ...SIDE_STARTS, ...FAINT_STARTS, ...BEYOND_STARTS].find((s) => s.id === id);

const opt = (k: string): GalaxyOption => galaxyOption(k)!;
const worked = (d: GalaxyDesign, k: string, v: number) => designSet(d, k, v, false);

/**
 * Values set on a design as a start sets them: locked dials left alone; every dial it may change no longer set by hand
 * (a start replaces your own changes, on purpose: Bring back and undo restore them); the kind's links then set what it
 * drives; the rest as given (`values`: any of START_KEYS; the kind's linked dials only if given beside it). Its bar gets the
 * start's own length, or every bar's (`barHalf`, D3025; the Bar dial locked: it stays as it is).
 */
export function setAsStart(d: GalaxyDesign, values: Partial<Record<StartKey, number>>, startId?: string, barHalf?: number): GalaxyDesign {
  const locked = new Set(d.locked);
  // (A galaxy without the studio's shape keeps its own: starts are for the studio's galaxies.)
  if (d.gen.shape < 1) return d;
  let n = copyDesign(d);
  // (Counted as set by hand before, without a kind of its own: the kind given first, so that none stays so.)
  // (And star birth kept as drawn, 1 where none is kept: a galaxy given its kind before star birth followed it counts it
  // as set by hand, and a start replaces that too, D913.)
  if (n.dials.kind === undefined || n.dials.birth === undefined) n = { ...n, dials: { ...n.dials, kind: n.dials.kind ?? kindOf(n), birth: n.dials.birth ?? 1 } };
  n = { ...n, hand: n.hand.filter((k) => locked.has(k) || !(START_KEYS as readonly string[]).includes(k)) };
  const kind = values.kind !== undefined && !locked.has('kind') ? values.kind : kindOf(n);
  n = followKind(n, kind, worked);
  for (const k of START_KEYS) {
    const v = values[k];
    if (k === 'kind' || v === undefined || locked.has(k)) continue;
    // (D914: the middle's Roundness and light as before keep no value of their own, so a spiral's design stays as it was;
    // D915: the arm pattern's shape likewise.)
    if ((k === 'round' || k === 'sersic') && n.dials[k] === undefined && v === opt(k).default) continue;
    if (PATTERN.includes(k) && armsPart(n)?.values?.[k] === undefined && v === opt(k).default) continue;
    // (D919: the side view's likewise.)
    if (SIDE.includes(k) && n.dials[k as keyof GalaxyDesign['dials']] === undefined && v === opt(k).default) continue;
    // (A dial the kind drives given another value, the Sombrero's huge middle: set by hand, as it differs from the kind's.)
    n = linked(k) && Math.abs(v - workedOut(k, kindOf(n))) > 1e-9 * Math.max(1, Math.abs(v)) ? designSet(n, k, v) : worked(n, k, v);
  }
  if (!locked.has('bar') && n.dials.barHalf !== barHalf) { n = copyDesign(n); setBarHalf(n.dials, barHalf); }
  if (startId) n = { ...n, start: startId };
  return n;
}

/** A start's values on a design (what its picture shows), keeping locked dials. */
export const applyStart = (d: GalaxyDesign, s: GalaxyStart): GalaxyDesign => setAsStart(d, {
  ...s.values, reach: s.values.reach ?? opt('reach').default, round: s.values.round ?? opt('round').default,
  // (D915: a start's arms as its picture shows them: tidy and curved unless it says otherwise.)
  fleece: s.values.fleece ?? opt('fleece').default, branch: s.values.branch ?? opt('branch').default, angular: s.values.angular ?? opt('angular').default, corners: s.values.corners ?? opt('corners').default,
  // (D919: its side view as its picture shows it: as before unless it says otherwise.)
  ...Object.fromEntries(SIDE_KEYS.map((k) => [k, s.values[k] ?? opt(k).default])),
  // (D920: what lies round it likewise.)
  // (The glow round it, which the kind works out, only where the start gives it: else the kind's, D920.)
  ...Object.fromEntries(AROUND_KEYS.filter((k) => !linked(k) || s.values[k] !== undefined).map((k) => [k, s.values[k] ?? opt(k).default])),
}, s.id, s.barHalf);

/** The values of a design a start or a variation sets (for "Bring back your own changes"). */
export function startValues(d: GalaxyDesign): Record<StartKey, number> {
  const out = {} as Record<StartKey, number>;
  for (const k of START_KEYS) out[k] = k === 'kind' ? kindOf(d) : designValue(d, opt(k));
  return out;
}

/**
 * Your own changes a start replaced (the plan: "Bring back your own changes: Dust, Bar…"): the dials set by hand before
 * whose values the start changed, by name, and the design with them brought back (set by hand again).
 */
export function ownChanges(before: GalaxyDesign, after: GalaxyDesign): { names: string[]; keys: StartKey[] } {
  const hand = handOf(before), a = startValues(before), b = startValues(after), keys: StartKey[] = [];
  // (D914: a value a start set by hand itself, the Sombrero's huge middle, is the start's, not your own change.)
  const st = startById(before.start), fromStart = (k: StartKey) => { const v = st?.values[k as keyof GalaxyStart['values']]; return v !== undefined && Math.abs(a[k] - v) < 1e-9 * Math.max(1, Math.abs(v)); };
  for (const k of START_KEYS) if (hand.has(k) && !before.locked.includes(k) && !fromStart(k) && Math.abs(a[k] - b[k]) > 1e-9 * Math.max(1, Math.abs(a[k]))) keys.push(k);
  return { keys, names: keys.map((k) => opt(k).name) };
}
export function bringBack(before: GalaxyDesign, now: GalaxyDesign, keys: readonly StartKey[]): GalaxyDesign {
  const a = startValues(before);
  let n = now;
  for (const k of keys) n = k === 'kind' ? followKind(n, a.kind, worked) : designSet(n, k, a[k]);
  if (keys.includes('bar') && n.dials.barHalf !== before.dials.barHalf) { n = copyDesign(n); setBarHalf(n.dials, before.dials.barHalf); }          // (D3025: your own bar, as long as it was)
  return n;
}

/** A seeded random number (mulberry32). */
export function rng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Variations ----------

/**
 * How different the variations are (the plan: "a little", a tenth of each range, to "a lot", four tenths); (D3026) but no
 * less than so many of the least steps one sees (`LEAST`), and the kind of a spiral by so many stages.
 */
export const HOW_DIFFERENT = [{ id: 'little', name: 'a little', share: 0.1, steps: 1, stages: 1 }, { id: 'some', name: 'some', share: 0.22, steps: 1.5, stages: 2 }, { id: 'lot', name: 'a lot', share: 0.4, steps: 2.2, stages: 3.5 }] as const;
export type HowDifferent = typeof HOW_DIFFERENT[number]['id'];

/** What a variation moves, with its word each way. */
const MOVES: ReadonlyArray<{ key: StartKey; up: string; down: string }> = [
  { key: 'kind', up: 'looser arms', down: 'tighter arms' },
  { key: 'middle', up: 'a bigger middle', down: 'a smaller middle' },
  { key: 'arms', up: 'more arms', down: 'fewer arms' },
  { key: 'size', up: 'larger', down: 'smaller' },
  { key: 'reach', up: 'longer arms', down: 'shorter arms' },
  { key: 'birth', up: 'more young stars', down: 'fewer young stars' },
  { key: 'winding', up: 'wound more openly', down: 'wound more tightly' },
  { key: 'start', up: 'arms begin further out', down: 'arms begin nearer the middle' },
  { key: 'bar', up: 'a bar', down: 'no bar' },
  { key: 'seed', up: 'other arms', down: 'other arms' },
  // (D914: a smooth galaxy's own, last, so that a spiral's variations are as before.)
  { key: 'round', up: 'flatter', down: 'rounder' },
  { key: 'sersic', up: 'a more peaked middle', down: 'a softer middle' },
  // (D915: the arm pattern's shape, last.)
  { key: 'fleece', up: 'fleecier arms', down: 'tidier arms' },
  // (D918: a ragged galaxy's own, last of all.)
  { key: 'where', up: 'new stars more scattered', down: 'new stars more in the middle' },
  { key: 'lop', up: 'more lopsided', down: 'more even' },
];

/** How finely a variation's values are kept (as the dials step). */
const ROUND: Record<string, number> = { winding: 0.25, middle: 0.01, birth: 0.01, size: 500, reach: 0.01, start: 0.005, round: 0.1, sersic: 0.05, fleece: 0.01, where: 0.01, lop: 0.01 };
/**
 * (D3026) The least step of a dial that one sees in a small picture beside the galaxy's own, in a spiral or ragged one and
 * (second) in one of old stars, the first spirals too, whose middle is most of its light and whose arms are faint: so many
 * times as much where the dial grows by factors, else so much more. Measured in the new look (`docs/research/galaxy-look/`,
 * D3026): a photograph sets itself by its galaxy's light, so a fifth more new stars is not brighter; the share of a range
 * alone gave the same picture again and again.
 */
const LEAST: Partial<Record<StartKey, readonly [number, number]>> = {
  middle: [3, 2.2], birth: [1.8, 2.6], winding: [3, 5], start: [0.08, 0.15], reach: [0.25, 0.25], fleece: [0.2, 0.3], round: [3, 3], sersic: [1.7, 1.7], where: [0.2, 0.2], lop: [0.2, 0.2],
};
/** (New stars drawn in from all over the disc are crowded only once they are well inside half of it: twice the step that scatters a burst.) */
export const leastStep = (k: StartKey, kind: number, up: boolean): number | undefined => { const s = LEAST[k]?.[kind < 2 ? 1 : 0]; return s && k === 'where' && !up ? 2 * s : s; };
/**
 * A value moved by a share of its range in nature (in log where the setting grows by factors), but by no less than so
 * many of the least steps one sees; held within nature's band (a value already past it is not pulled back): variations
 * stay real unless you went beyond. (D3026) Null where nature leaves no room for a step one sees.
 */
function moved(o: GalaxyOption, v: number, share: number, t: number, steps: number): number | null {
  // (The range: the pale band of this kind where there is one, else nature's band; held within nature's.)
  const lo = Math.min(o.band?.[0] ?? o.min, v), hi = Math.max(o.band?.[1] ?? o.max, v), pale = kindBand(o.key, t);
  const a = pale?.[0] ?? o.band?.[0] ?? o.min, b = pale?.[1] ?? o.band?.[1] ?? o.max;
  const up = Math.sign(share), least = leastStep(o.key as StartKey, t, up > 0), far = o.log ? Math.max(Math.abs(share) * Math.log(b / a), steps * Math.log(least ?? 1)) : Math.max(Math.abs(share) * (b - a), steps * (least ?? 0));
  // (A size past twice or half yours is a speck in its frame, or the same picture framed anew.)
  const x = o.log ? v * Math.exp(up * (o.key === 'size' ? Math.min(far, Math.LN2) : far)) : v + up * far;
  const y = Math.min(hi, Math.max(lo, x)), step = ROUND[o.key];
  if (least && (o.log ? Math.abs(Math.log(y / v)) < 0.9 * Math.log(least) : Math.abs(y - v) < 0.9 * least)) return null;
  return o.whole && !step ? Math.round(y) : step ? Math.min(hi, Math.max(lo, Math.round(y / step) * step)) : y;
}

export interface GalaxyVariation { design: GalaxyDesign; word: string }
/** (D3026) The last stage whose arms a variation moves; a burst: a late galaxy whose new stars are crowded in its middle (Where stars are born). */
const ARMS_TO = 8.5;
const isBurst = (d: GalaxyDesign): boolean => kindOf(d) > 7.5 && designValue(d, opt('where')) < 0.3;
/** A galaxy whose arms one sees: not a smooth or lens-shaped one (D914), nor a ragged one or a burst (D918, D3026). */
const armsSeen = (d: GalaxyDesign): boolean => kindOf(d) >= 0.5 && kindOf(d) <= ARMS_TO && !isBurst(d);
/** (D3026) What one would not see beside the galaxy's own picture, however far its dial goes this way (measured as `LEAST` was), or what no such galaxy has. */
function unseen(d: GalaxyDesign, k: StartKey, up: boolean): boolean {
  const t = kindOf(d), v = k === 'kind' ? t : designValue(d, opt(k)), burst = isBurst(d);
  switch (k) {
    case 'reach': return (up && v > 0.85) || t <= 2 || t > 7.5 || designValue(d, opt('fleece')) > 0.5;   // arms past the edge of the disc; the ends of faint or patchy ones
    case 'seed': return t < 0.5;                                                 // the pattern of a smooth galaxy
    case 'middle': return t > ARMS_TO || burst || (t >= 0.5 && !up);             // next to nothing in a ragged one, twice as large too; a spiral's made smaller, the Sombrero's too
    case 'sersic': return up && v >= 3;                                          // a middle more peaked that is so already
    case 'lop': return t > ARMS_TO && burst;                                     // how a small burst lies
    case 'bar': return t < -3.5 || burst;                                        // no round galaxy of old stars has one; hidden under a burst
    case 'birth': return t < -3.5;                                               // (nor a disc where new stars would show)
    default: return false;
  }
}

/**
 * Six variations of a design, each with a word ("bolder arms"): each moves one dial by `how` of its track, up or down,
 * as a hand would (the kind moves what it drives); "a lot" also moves a second. Locked dials and moves that change
 * nothing are left out, (D3026) and those one would not see; where too few dials are left, one of them goes the other way
 * too. `round` gives another six. The same design, round and how give the same six.
 */
export function variations(d: GalaxyDesign, round: number, how: HowDifferent = 'some', count = 6): GalaxyVariation[] {
  if (d.gen.shape < 1) return [];
  const { share, steps, stages } = HOW_DIFFERENT.find((h) => h.id === how)!, r = rng(0x9e3779b9 ^ (round * 7919 + d.seeds.look));
  const locked = new Set(d.locked);
  const one = (n: GalaxyDesign, m: typeof MOVES[number], up: boolean): GalaxyDesign | null => {
    if (locked.has(m.key)) return null;
    const o = opt(m.key), v = m.key === 'kind' ? kindOf(n) : designValue(n, o);
    // (Where the arms begin counts only without a bar; with one they begin at its ends.)
    if (m.key === 'start' && n.dials.bar > 0) return null;
    if (!armsPart(n) && (m.key === 'arms' || m.key === 'reach' || m.key === 'winding' || m.key === 'start')) return null;
    // (D914: a galaxy whose arms the kind has faded away has none to vary; a spiral's middle as before keeps its shape.)
    const t = kindOf(n);
    if (!armsSeen(n) && (m.key === 'arms' || m.key === 'reach' || m.key === 'winding' || m.key === 'start' || m.key === 'fleece')) return null;
    if (unseen(n, m.key, up)) return null;
    // (The kind of a spiral is said by its arms: not where their winding is kept by hand.)
    if (m.key === 'kind' && t >= 1 && t <= 7.5 && handOf(n).has('winding')) return null;
    if ((m.key === 'round' || m.key === 'sersic') && t >= 1 && n.dials[m.key] === undefined) return null;
    // (D918: where stars are born and how lopsided vary a ragged galaxy, or one where they were set.)
    if ((m.key === 'where' || m.key === 'lop') && t <= 7.5 && n.dials[m.key] === undefined) return null;
    let x: number;
    if (m.key === 'bar') { if ((v > 0) === up) return null; x = up ? 1 : 0; }
    else if (m.key === 'seed') x = 1 + Math.floor(r() * 999_999);
    else if (m.key === 'arms') x = Math.min(o.max, Math.max(o.min, v + (up ? 1 : -1) * Math.max(1, Math.round(share * 5))));
    // (D3026: a spiral stays one: a quarter of the whole track, the smooth and the ragged kinds in it, made it a disc without arms.)
    else if (m.key === 'kind' && t >= 1 && t <= 7.5) x = Math.min(7, Math.max(1, t + (up ? stages : -stages)));
    else x = moved(o, v, up ? share : -share, t, steps) ?? v;
    if (Math.abs(x - v) < 1e-9 * Math.max(1, Math.abs(v))) return null;
    return m.key === 'kind' ? followKind(n, x, worked) : designSet(n, m.key, x);
  };
  // (The moves in an order of their own for this round, each way at random; the seed's "other arms" last, at most once.)
  const order = MOVES.map((m) => ({ m, up: r() < 0.5, k: m.key === 'seed' ? 2 : r() })).sort((a, b) => a.k - b.k);
  // (D914: below the spirals the kind moves towards a spiral or a smoother galaxy, not looser or tighter arms.)
  // (D918: past Sd towards a spiral or more ragged. D3026: a ragged galaxy has no arms to be others.)
  const said = (m: typeof MOVES[number], up: boolean) => (m.key === 'kind' && kindOf(d) < 1 ? (up ? 'nearer a spiral' : 'smoother') : m.key === 'kind' && kindOf(d) > 7.5 ? (up ? 'more ragged' : 'nearer a spiral') : m.key === 'seed' && !armsSeen(d) ? 'another pattern' : up ? m.up : m.down);
  const out: GalaxyVariation[] = [], seen = new Set<string>(), twice = new Map<string, number>(), pairs = new Set<string>();
  const same = (n: GalaxyDesign) => JSON.stringify([n.dials, n.parts, n.seeds.look]);
  seen.add(same(d));
  // (A second move, of another dial, said too: D3026, of one that was a second as seldom as any and not with this one
  // before, so that the six differ; the kind says how the arms are wound, so not the two together; and what is said of it
  // is true beside the galaxy as it was, also where the first moved it the other way.)
  const second = (n: GalaxyDesign, m: typeof MOVES[number]): { n: GalaxyDesign; word: string } | null => {
    const pair = (k: string) => [m.key, k].sort().join(' '), at = (x: GalaxyDesign, k: StartKey) => (k === 'kind' ? kindOf(x) : designValue(x, opt(k)));
    const others = order.filter((x) => x.m.key !== m.key && x.m.key !== 'seed' && !pairs.has(pair(x.m.key)) && pair(x.m.key) !== 'kind winding')
      .map((x, i) => ({ ...x, i: (twice.get(x.m.key) ?? 0) * 100 + (i + order.length - out.length) % order.length })).sort((a, b) => a.i - b.i);
    for (const o2 of others) for (const up of [o2.up, !o2.up]) {
      const n2 = one(n, o2.m, up), k = o2.m.key;
      if (!n2 || (at(n2, k) > at(d, k)) !== up) continue;
      twice.set(k, (twice.get(k) ?? 0) + 1); pairs.add(pair(k)); return { n: n2, word: said(o2.m, up) };
    }
    return null;
  };
  // (D3026: then, where these are too few, the dials that went one way go the other.)
  for (const { m, up, again } of [...order.map((x) => ({ ...x, again: false })), ...order.filter((x) => x.m.key !== 'seed').map((x) => ({ ...x, up: !x.up, again: true }))]) {
    if (out.length >= count) break;
    let n = one(d, m, up), word = said(m, up);
    if (!n && !again) { n = one(d, m, !up); word = said(m, !up); }
    if (!n) continue;
    if (how === 'lot') { const two = second(n, m); if (two) { n = two.n; word = `${word}, ${two.word}`; } }
    if (seen.has(same(n))) continue;
    seen.add(same(n));
    out.push({ design: n, word });
  }
  return out;
}

/** Whether a dial is one the kind drives and the design leaves to it (for the studio's words). */
export const followsKind = (d: GalaxyDesign, key: string): boolean => linked(key) && !handOf(d).has(key);
/** The kind's linked dials at their worked-out values (a start's design keeps them so: a test's check). */
export const allWorkedOut = (d: GalaxyDesign): boolean => KIND_LINKS.every((k) => handOf(d).has(k) || Math.abs(designValue(d, opt(k)) - workedOut(k, kindOf(d))) < 1e-6 * Math.max(1, workedOut(k, kindOf(d))));

/**
 * Another design taken as a start (My galaxies, this project's galaxies): what a start changes, exactly as that design
 * has it (its dials set by hand stay so; its arms' and disc's New random details too), locked dials kept.
 */
export function fromDesign(d: GalaxyDesign, src: GalaxyDesign, startId = 'yours'): GalaxyDesign {
  if (d.gen.shape < 1 || src.gen.shape < 1) return d;
  const v = startValues(src), hand = handOf(src), values: Partial<Record<StartKey, number>> = {};
  for (const k of START_KEYS) if (!linked(k)) values[k] = v[k];
  let n = setAsStart(d, values, startId, src.dials.barHalf);
  for (const k of KIND_LINKS) if (hand.has(k) && !d.locked.includes(k)) n = designSet(n, k, v[k]);
  // (The random details asked of its arms and its disc: the picture you click is what you get.)
  const roll = (type: 'arms' | 'disc') => src.parts.find((p) => p.type === type)?.values?.roll;
  n = { ...n, parts: n.parts.map((p) => {
    if ((p.type !== 'arms' && p.type !== 'disc') || d.locked.includes('seed')) return p;
    const r = roll(p.type), { roll: _old, ...rest } = p.values ?? {};
    return { ...p, values: r ? { ...rest, roll: r } : rest };
  }) };
  return n;
}
