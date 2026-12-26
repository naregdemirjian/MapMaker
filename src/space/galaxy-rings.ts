// The Galaxy Studio's rings (step 11a, D917; the plan D488, sections 2, 3 and 4: the Extras step's Ring card, L25): a
// ring of stars and gas round the middle, where the bar's pull gathers gas and new stars are born. Three places, as in
// real galaxies (Comerón 2010, 2014; the plan's L25):
// - a nuclear ring, round the heart, a quarter of the bar's length or less, small, bright and blue with new stars
//   (NGC 1097, NGC 1512, NGC 1433);
// - an inner ring, round the bar, about as wide as the bar is long: the bar's ends touch it and the arms leave it there;
//   old light with a string of young knots, a little drawn out along the bar;
// - an outer ring, far out, about 2.2 times the bar's length: broad, faint, drawn out across the bar.
// A ring is a part of the design (its own number, never reused), its values kept only where set; a galaxy without rings
// keeps no ring part and is drawn as before, its keys as before. A galaxy without a bar measures its rings by the bar it
// would have (17 % of its size, or the length a start gave it, D3025). Rings carry no star systems yet (the plan's carriers: not in 11a), so adding one moves
// no star system. Tilted, collision-like and Hoag-like rings are left out (the user's trim of 20 December).
// Pure arithmetic: the same in Node and the browser.
import type { GalaxyOption } from './galaxy-options.ts';
import type { GalaxyDesign, GalaxyPart } from './galaxy-design.ts';

/** The ring's places: nuclear, inner, outer. */
export const RING_KINDS = [
  // (Radius in bar half-lengths; width in radii; young and old light, strengths as an arm's; how much dimmer the disc
  // is just inside it (the gas and stars swept into it: the dark zones beside a bar within its inner ring); how drawn out (1 − minor
  // over major axis); how clumpy; dust; the knots' sizes, light-years.)
  { name: 'Nuclear ring', short: 'nuclear', word: 'round the heart', at: 0.2, width: 0.2, young: 1.6, old: 0.5, gap: 0, flat: 0.1, clumps: 0.8, dust: 1.4, knots: [70, 420] },
  { name: 'Inner ring', short: 'inner', word: 'round the bar', at: 1.02, width: 0.09, young: 2.0, old: 1.4, gap: 0.5, flat: 0.18, clumps: 0.55, dust: 1, knots: [250, 1600] },
  { name: 'Outer ring', short: 'outer', word: 'far out', at: 2.2, width: 0.12, young: 1.2, old: 1.8, gap: 0.25, flat: 0.2, clumps: 0.45, dust: 0.45, knots: [250, 2000] },
] as const;
/** The most rings a galaxy holds. */
export const MOST_RINGS = 4;
/** The bar's half-length as a share of the size (galaxy-shape.ts: `half`), by which rings are placed with or without a bar; the shortest and the longest a design may carry of its own. */
export const BAR_HALF = 0.17, BAR_HALVES = [0.05, 0.5] as const;
/** (D3025) A design's own: the length a start gave its bar (NGC 1300's is as long as three usual ones), else every bar's. No dial sets it. */
export const barHalfOf = (d: Pick<GalaxyDesign, 'dials'>): number => d.dials.barHalf ?? BAR_HALF;

const RING_AT = (key: string) => `ring.${key}` as const;
/** The Ring card's settings (the plan, section 3, "Step 5 · Extras": its first settings, then More settings). */
export const RING_OPTIONS: readonly GalaxyOption[] = [
  { key: 'ringWhere', name: 'Where', ends: ['round the heart', 'far out'], type: 'number', at: RING_AT('where'), min: 0, max: 2, whole: true, default: 1, past: 'three places, not an amount: round the heart, round the bar, far out (L25)', tiers: ['shape', 'systems'], step: 'extras', first: true, build: '11', tip: 'Where the ring lies, measured by the bar (L25): a nuclear ring round the heart, a quarter of the bar\'s length or less (one disc galaxy in five); an inner ring round the bar, its ends touching it (one in three); an outer ring far out, about twice the bar\'s length (one in six)' },
  { key: 'ringLight', name: 'Its light', ends: ['faint', 'bright'], type: 'number', at: RING_AT('light'), min: 0.2, max: 4, log: true, default: 1, band: [0.4, 2.5], past: [0.2, 4], tiers: ['shape', 'systems'], step: 'extras', first: true, build: '11', tip: 'How bright the ring is beside the disc round it' },
  { key: 'ringSize', name: 'Its size', ends: ['small', 'large'], type: 'number', at: RING_AT('size'), min: 0.5, max: 2, log: true, default: 1, band: [0.7, 1.4], past: [0.5, 2], tiers: ['shape', 'systems'], step: 'extras', first: false, build: '11', tip: 'How wide the ring is beside the usual for its place (set by the bar\'s length)' },
  { key: 'ringBirth', name: 'Its star birth', ends: ['old stars', 'new stars'], type: 'number', at: RING_AT('birth'), min: 0.1, max: 4, log: true, default: 1, band: [0.2, 2.5], past: [0.1, 4], tiers: ['shape', 'systems'], step: 'extras', first: false, build: '11', tip: 'How many new stars are born in the ring: blue knots and pink glowing gas, or a smooth ring of old yellow stars (as in lens-shaped galaxies)' },
  { key: 'ringWidth', name: 'Width', ends: ['thin', 'broad'], type: 'number', at: RING_AT('width'), min: 0.4, max: 2.5, log: true, default: 1, band: [0.6, 1.6], past: [0.4, 2.5], tiers: ['shape', 'systems'], step: 'extras', first: false, build: '11', tip: 'How broad the ring is across' },
  { key: 'ringClumps', name: 'Clumps', ends: ['smooth', 'clumpy'], type: 'number', at: RING_AT('clumps'), min: 0, max: 1, default: 0.5, past: 'a share, 0 to 1: smooth and clumpy rings are both common', tiers: ['shape', 'systems'], step: 'extras', first: false, build: '11', tip: 'An even ring, or a string of bright knots with gaps between' },
  { key: 'ringOval', name: 'Oval', ends: ['round', 'drawn out'], type: 'number', at: RING_AT('oval'), min: 0, max: 0.5, default: 0.18, band: [0, 0.4], past: [0, 0.5], tiers: ['shape', 'systems'], step: 'extras', first: false, build: '11', tip: 'How drawn out the ring is: inner rings lie along the bar, outer rings across it; few are rounder than 0.9 or flatter than 0.6 of their length' },
  { key: 'ringDust', name: 'Its dust', ends: ['none', 'much'], type: 'number', at: RING_AT('dust'), min: 0, max: 3, default: 1, past: 'an amount on the ring\'s own dust lane: no band', tiers: ['shape', 'systems'], step: 'extras', first: false, build: '11', tip: 'The dark lane along the ring\'s inner edge' },
];
/** A ring setting by its key. */
export const ringOption = (key: string): GalaxyOption | undefined => RING_OPTIONS.find((o) => o.key === key);
const valueKey = (o: GalaxyOption): string => o.at.slice(5);

/** A design's rings, in the order they were added. */
export const ringParts = (d: GalaxyDesign): GalaxyPart[] => d.parts.filter((p) => p.type === 'ring');
/** A ring's place (0 nuclear, 1 inner, 2 outer). */
export const ringWhere = (p: GalaxyPart): 0 | 1 | 2 => Math.max(0, Math.min(2, Math.round(p.values?.where ?? 1))) as 0 | 1 | 2;

/** A ring's value as its part holds it (its place's own where it holds none: its oval, its clumps). */
export function ringValue(p: GalaxyPart, o: GalaxyOption): number {
  const v = p.values?.[valueKey(o)];
  if (typeof v === 'number') return v;
  const k = RING_KINDS[ringWhere(p)];
  return o.key === 'ringOval' ? k.flat : o.key === 'ringClumps' ? k.clumps : o.default;
}

/** A ring's values as kept, checked: each held on its track, only those set. */
export function ringValuesOf(v: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of RING_OPTIONS) {
    const x = v[valueKey(o)];
    if (typeof x === 'number' && Number.isFinite(x)) { const c = Math.min(o.max, Math.max(o.min, x)); out[valueKey(o)] = o.whole ? Math.round(c) : c; }
  }
  if (out.where === undefined) out.where = 1;
  return out;
}

/** A ring added (the Extras step's Ring card): at `where` (0 nuclear, 1 inner, 2 outer), with a new part's number. Shape 1 alone. */
export function addRing(d: GalaxyDesign, where: 0 | 1 | 2): GalaxyDesign {
  if (d.gen.shape < 1 || ringParts(d).length >= MOST_RINGS) return d;
  return { ...d, parts: [...d.parts.map((p) => ({ ...p })), { id: d.nextId, type: 'ring', values: { where } }], nextId: d.nextId + 1 };
}
/** A ring taken away. */
export const removeRing = (d: GalaxyDesign, id: number): GalaxyDesign => ({ ...d, parts: d.parts.filter((p) => !(p.id === id && p.type === 'ring')) });
/** A ring's setting set (held on its track). */
export function setRing(d: GalaxyDesign, id: number, key: string, v: number): GalaxyDesign {
  const o = ringOption(key);
  if (!o || !Number.isFinite(v)) return d;
  const x = Math.min(o.max, Math.max(o.min, v)), val = o.whole ? Math.round(x) : x;
  return { ...d, parts: d.parts.map((p) => (p.id === id && p.type === 'ring' ? { ...p, values: { ...p.values, [valueKey(o)]: val } } : p)) };
}

/** A ring as the model draws it (light-years; its long axis' angle in radians, in the plane; strengths as an arm's). */
export interface RingModel {
  key: string; kind: 0 | 1 | 2;
  /** Its radius along its long axis, its short axis over its long, the long axis' angle (radians, as x = cos, y = sin). */
  r: number; axis: number; angle: number;
  /** Its width across (as an arm's `width`), its young light and glowing gas, its old light, how clumpy, its dust. */
  width: number; young: number; old: number; clumps: number; dust: number;
  /** How much dimmer the disc is just inside it (0: not at all). */
  gap: number;
  /** Its own random numbers' seed; its knots' sizes (light-years: smallest, largest). */
  seed: number; knots: [number, number];
}

/** A whole number from four (a ring's own random numbers: the look seed, its number, a stream, an index). */
export function ringHash(a: number, b: number, c: number, d: number): number {
  let h = Math.imul((a >>> 0) ^ 0x2545f491, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (b >>> 0) ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (c >>> 0) ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = Math.imul(h ^ (d >>> 0) ^ (h >>> 16), 0x27d4eb2f) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/**
 * A design's rings as drawn (galaxy-shape.ts): each placed by the bar (its half-length, or the one it would have) and
 * turned by it (an inner ring along it, an outer one across it, a nuclear one at a slant of its own), faded with the disc
 * (a smooth galaxy keeps little of a ring). `galaxyBirth`: the galaxy's star birth. `barTheta`: the bar's angle in the plane (radians), or null without a bar.
 */
export function ringsOfDesign(d: GalaxyDesign, R: number, barTheta: number | null, discFade = 1, galaxyBirth = 1): RingModel[] {
  // (The galaxy's star birth dims all its young light as it is drawn (its gain): a ring keeps a share of its own, so that
  // a lens-shaped galaxy's ring, where few stars are born, still shows a few new ones.)
  const own = (0.2 + 0.8 * Math.min(1, galaxyBirth)) / Math.max(1e-3, galaxyBirth);
  const half = R * barHalfOf(d), out: RingModel[] = [];
  for (const p of ringParts(d)) {
    const k = ringWhere(p), K = RING_KINDS[k], v = (key: string) => ringValue(p, ringOption(key)!);
    const u = (i: number) => (ringHash(d.seeds.look, p.id, 0x5a, i) + 0.5) / 4294967296;
    const r = half * K.at * v('ringSize') * (0.96 + 0.08 * u(0));
    const base = barTheta ?? u(1) * Math.PI * 2;
    const angle = k === 1 ? base : k === 2 ? base + Math.PI / 2 + (u(2) - 0.5) * 0.3 : base + (u(2) - 0.5) * 2.2;
    const light = v('ringLight'), birth = v('ringBirth');
    out.push({
      key: `r${p.id}`, kind: k, r, axis: 1 - v('ringOval'), angle,
      width: r * K.width * v('ringWidth'),
      young: K.young * light * Math.pow(birth, 0.85) * discFade * own, old: K.old * light * Math.pow(birth, -0.25) * discFade,
      clumps: v('ringClumps'), gap: K.gap * Math.min(1, Math.sqrt(light)), dust: K.dust * v('ringDust') * Math.min(1.5, Math.pow(birth, 0.5)) * discFade,
      seed: ringHash(d.seeds.look, p.id, 0x5b, 0), knots: [K.knots[0], K.knots[1]],
    });
  }
  return out;
}

/** The rings' letters in a galaxy's kind (de Vaucouleurs): "(R)" before for an outer ring, "(r)" or "(nr)" in it. */
export function ringLetters(d: GalaxyDesign | null): { before: string; inner: string } {
  const w = d ? ringParts(d).map(ringWhere) : [];
  return { before: w.includes(2) ? '(R)' : '', inner: w.includes(1) ? '(r)' : w.includes(0) ? '(nr)' : '' };
}
