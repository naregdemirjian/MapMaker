// A studio galaxy's own record (D901; the plan D488, sections 4, 5 and 9): `v: 2` and its design beside the six fields a
// galaxy map has always kept (which stay, worked out from the design, for older readers). A galaxy without `v` is
// today's, read to the bit as before. The design holds the versions of the generators it was made with (recorded when
// made, never changed by an edit: a later generator makes only galaxies made after it), its settings where the settings
// list (galaxy-options.ts) says they are kept, its parts (each with a number never reused), its three seeds (look, star
// systems, names), which settings were set by hand or locked, and its face-on picture (for computers without 3D).
//
// The generators so far:
// - shape 0, systems 0: today's (D116, frozen in legacy/), from the six fields: the look seed is today's pattern
//   number, and the star systems are placed from it too (their own seed is used from systems 1 on, step 3b);
// - names 0: today's arm names (from the pattern number), kept by older galaxies brought into the studio;
// - names 1: each arm named from the names seed and its arm pattern's number (`armNames`), so that a new pattern number,
//   size, bar or winding renames nothing, and more or fewer arms keep the others' names;
// - shape 1, systems 1, names 2 (step 3b, D902; galaxy-shape.ts, galaxy-ride.ts): arms from the bar's ends reaching as
//   far whatever their winding, every part's random details its own; star systems riding the galaxy, each from its own
//   number and the star systems' seed, held ones kept whole realm by realm; each star system named from its own number
//   and the names seed (arms as names 1).
// - look 1: the look of today's galaxies (D434 to D487), for every galaxy made before step 4b, and today's; look 2 (step
//   4b, D904; galaxy-clouds.ts, the maps' MAP2_FS): star clouds of every size in light-years, glowing regions in chains,
//   the arms drawn as chains of clouds; for studio galaxies of shape 1 made from step 4b to 5a. A design that does not say
//   is look 1.
// - look 3 (step 5a, D905; galaxy-dust.ts, galaxy-ages.ts, the maps' MAP3_FS): look 2's clouds, the dust placed by them
//   (lanes on the arms' inner edges, feathers, dark clouds, a web into the middle, a bar's lanes, the middle's spiral),
//   colours from star ages; for studio galaxies of shape 1 made from step 5a to 5b.
// - look 4 (step 5b, D906; galaxy-camera.ts, the programs' look 4 edits): look 3's maps, clouds, dust and colours, seen
//   through a Hubble-like camera (stars in front with their spikes, the sky's level and its grain in the light before
//   it is stretched), one exposure for the design metered face on from its spread-out light whatever the view, the dust
//   in flat clouds (dark and grey seen edge on), the young stars inside them, its clumps never repeating; for studio
//   galaxies of shape 1 made from step 5b to 9a.
// - look 5 (step 9a, D915; galaxy-arms.ts): look 4 with its arms drawn in strands; for those made from step 9a until the
//   26th of December 2026.
// - look 6 (D3011 to D3029; galaxy6-*.ts): made from its gas and the births of its star clusters, and photographed; for
//   every studio galaxy made since. Those made before keep the look they have for ever (the user): a new look is for new
//   galaxies alone, so a map's galaxy never gets another number (`setGalaxy`, commands.ts).
import { seeded, nameMaker } from './legacy/frozen.ts';
import { SYSTEM_ID_BASE } from './legacy/galaxy-v1.ts';
import { clampOption, galaxyOption, GALAXY_OPTIONS, legacyShapeKey, LOOK_OPTIONS, SUMMARY_OPTIONS, summaryClamped, type GalaxyOption, type GalaxySummary } from './galaxy-options.ts';
import { keyOf } from '../planet/state/hash.ts';
import { BAR_HALF, BAR_HALVES, MOST_RINGS, ringValuesOf } from './galaxy-rings.ts';
import { SIDE_DEFAULTS, SIDE_KEYS } from './galaxy-side.ts';
import { AROUND_DEFAULTS, AROUND_KEYS, littleValuesOf } from './galaxy-around.ts';
import { touchesKey, touchesOf, type Touch } from './galaxy-touches.ts';

/** The generators a new design is made with now. */
export const DESIGN_GEN = { look: 6, shape: 1, systems: 1, names: 2 } as const;
/** The generators of each version a design can be made with (`newDesign`): 0 an older galaxy brought in, 1 step 3a's, 2 now. */
const GENS = [{ look: 1, shape: 0, systems: 0, names: 0 }, { look: 1, shape: 0, systems: 0, names: 1 }, DESIGN_GEN] as const;
/** The generators known to this version of the app (a design made by a newer one is drawn from its six fields). */
const KNOWN = { look: [1, 2, 3, 4, 5, 6], shape: [0, 1], systems: [0, 1], names: [0, 1, 2] } as const;
/**
 * The look the face-on pictures are drawn with now (the plan's decision 1: looks follow the app; a face drawn with an
 * older one is made again at Apply). 2 from step 9a (D915): spirals drawn with the new way of drawing arms; 3 from
 * step 9c (D916): the studio's galaxies made at steps 4b and 5a drawn so too.
 */
export const FACE_LOOK = 3;

export type GalaxyPartType = 'middle' | 'disc' | 'bar' | 'arms' | 'ring' | 'little';
/** (Step 11a, D917: rings, galaxy-rings.ts; shape 1 alone, at most MOST_RINGS.) */
const PART_TYPES: readonly GalaxyPartType[] = ['middle', 'disc', 'bar', 'arms', 'ring', 'little'];
/**
 * A part of a design: its number (never reused), its kind, its own values and, for an arm pattern, its arms' names as
 * renamed (by arm, from 0). With shape 1 an arm pattern's values are its count, where its arms start and how far they
 * reach; any part's `roll` is how many times New random details was asked of it (none: 0).
 */
export interface GalaxyPart { id: number; type: GalaxyPartType; values?: Record<string, number>; names?: Record<string, string> }

/**
 * Where a held star system (or home) rides (systems 1, D902): its carrier's key ("d2" the disc, "a3.1" the arm pattern
 * 3's second arm, "b4" a bar, "m1" the middle) alone, where its own random numbers place it on that carrier; the key
 * with its place on it (along, across, up); or, in a realm of several, the realm's number (in `map.realms`) and where it
 * lies from the realm's anchor, along and across the anchor's carrier (in the galaxy's size) and up (in the disc's
 * thickness), so that a realm rides its carrier as one piece.
 */
export type PinEntry = string | [string, number, number, number] | [number, number, number, number];
/** A realm's anchor: its carrier's key and its place on it. */
export type RealmAnchor = [string, number, number, number];
/** A carrier's key, as kept. */
export const CARRIER_KEY = /^[admb]\d{1,9}(\.\d{1,2})?$/;

/**
 * The face-on picture (the plan, section 4, "What is stored"): the galaxy seen straight down, drawn by the graphics card
 * at Use or Apply, kept among the project's files, and laid on the galactic plane on computers without 3D. `extent`:
 * half its width, light-years; `shape`: the shape it shows (another is not shown); `look`: the look it was drawn with.
 */
export interface GalaxyFace { file: string; size: number; extent: number; shape: string; look: number; at: string }

export interface GalaxyDesign {
  gen: { look: number; shape: number; systems: number; names: number };
  /** Where it began ('spiral': the New map page's kind of galaxy; the starting points come with step 7b). */
  start: string;
  /**
   * The big dials: the bar (none 0 or a bar 1, until its strength comes), the size (half the width, light-years), the
   * winding (degrees); from step 7a (D912, shape 1 alone) the kind (stage 1 Sa to 7 Sd: it only sets worked-out values of
   * others, galaxy-links.ts; none: the kind its winding gives) and the middle (a factor on its light, 1 as before).
   */
  dials: { bar: number; size: number; winding: number; kind?: number; middle?: number; birth?: number; round?: number; sersic?: number; lop?: number; where?: number; boxy?: number; thick?: number; flare?: number; warp?: number; lifted?: number; halo?: number; haloSize?: number; clusters?: number; faint?: number; /** (D3025) Half its bar's length, as a share of the size, where a start gave it one of its own (galaxy-rings.ts, `barHalfOf`; none kept: as every bar). No dial sets it; it stays while the bar is off. */ barHalf?: number };
  parts: GalaxyPart[];
  seeds: { look: number; systems: number; names: number };
  /**
   * The Map step: how many star systems; with systems 1 also where they lie (0 on the arms, 1 everywhere), how clear of
   * the middle, the first one's number (numbers are never reused: Other star systems starts past every number used),
   * home's place if moved, and held systems' places (`pins`, by number), kept whole when the galaxy changes.
   */
  map: { systems: number; lie?: number; clear?: number; first?: number; home?: PinEntry; pins?: Record<string, PinEntry>; realms?: RealmAnchor[] };
  /** Settings set by hand (links, step 7a, never move them) and locked. */
  hand: string[]; locked: string[];
  face?: GalaxyFace;
  /**
   * (Step 16a, D921; galaxy-touches.ts) The strokes painted with the brushes, in light-years in the galaxy's frame;
   * none kept: drawn as before. Shape 1 alone.
   */
  touches?: Touch[];
  /** The next part's number. */
  nextId: number;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const opt = (key: string) => galaxyOption(key)!;
/** The dials kept in the design's own `dials` beside the six (steps 7a, 7b and 8a). */
type DesignDial = 'kind' | 'middle' | 'birth' | 'round' | 'sersic' | 'lop' | 'where' | 'boxy' | 'thick' | 'flare' | 'warp' | 'lifted' | 'halo' | 'haloSize' | 'clusters' | 'faint';
const DESIGN_DIALS: readonly string[] = ['dials.kind', 'dials.middle', 'dials.birth', 'dials.round', 'dials.sersic', 'dials.lop', 'dials.where', 'dials.boxy', 'dials.thick', 'dials.flare', 'dials.warp', 'dials.lifted', 'dials.halo', 'dials.haloSize', 'dials.clusters', 'dials.faint'];
/** The arm pattern's values a design keeps (its course, step 3b; its shape, step 9a: D915). */
const ARM_VALUES: readonly string[] = ['arms.start', 'arms.reach', 'arms.fleece', 'arms.branch', 'arms.angular', 'arms.corners'];
/** The arm pattern's shape (step 9a, D915), kept only where set. */
export const PATTERN_KEYS = ['fleece', 'branch', 'angular', 'corners'] as const;

/** A design's six fields (for older readers, and today's generators). */
export function summaryOf(d: GalaxyDesign): GalaxySummary {
  return { seed: d.seeds.look, systems: d.map.systems, arms: armsPart(d)?.values?.count ?? 0, pitch: d.dials.winding, radiusLy: d.dials.size, bar: d.dials.bar > 0 };
}
/** Its arm pattern, if it has one (a smooth galaxy has none). */
export const armsPart = (d: GalaxyDesign): GalaxyPart | undefined => d.parts.find((p) => p.type === 'arms');

/**
 * A new design from the six fields (the studio's new galaxy), its names from `namesSeed`. `version`: 2, today's
 * generators (D902); 1, step 3a's (today's shape and star systems, arms named from the names seed); 0, an older galaxy
 * brought into the studio (everything as it was, today's arm names too).
 */
export function newDesign(g: GalaxySummary, namesSeed: number, version: 0 | 1 | 2 = 2): GalaxyDesign {
  const gen = { ...GENS[version] };
  const arms: Record<string, number> = { count: clampOption(opt('arms'), g.arms) };
  if (gen.shape >= 1) { arms.start = opt('start').default; arms.reach = opt('reach').default; }
  const parts: GalaxyPart[] = [{ id: 1, type: 'middle' }, { id: 2, type: 'disc' }, { id: 3, type: 'arms', values: arms }];
  if (g.bar) parts.push({ id: 4, type: 'bar' });
  const seed = clampOption(opt('seed'), g.seed), names = Math.max(1, Math.round(namesSeed) >>> 0 || 1);
  return {
    gen, start: 'spiral',
    dials: { bar: g.bar ? 1 : 0, size: clampOption(opt('size'), g.radiusLy), winding: clampOption(opt('winding'), g.pitch) },
    parts, seeds: { look: seed, systems: gen.systems === 0 ? seed : systemsSeedFrom(names), names },
    map: gen.systems === 0 ? { systems: clampOption(opt('systems'), g.systems) } : { systems: clampOption(opt('systems'), g.systems), lie: opt('lie').default, clear: opt('clear').default, first: SYSTEM_ID_BASE },
    hand: [], locked: [], nextId: g.bar ? 5 : 4,
  };
}

/** A star systems' seed of its own for a new design (from its names seed: both drawn at random when it is made). */
const systemsSeedFrom = (names: number): number => 1 + (Math.imul((names ^ 0x5bd1e995) >>> 0, 0x2c1b3c6d) >>> 0) % 999_999;

/**
 * The six fields set on a design (the studio's controls; a command given only the six): what moved is marked as set by
 * hand; the bar's part comes and goes with the bar (a new one takes a new number); the star systems' seed follows the
 * pattern number while today's generators place them from it.
 */
export function designWith(d: GalaxyDesign, g: GalaxySummary): GalaxyDesign {
  const was = summaryOf(d), hand = new Set(d.hand);
  const next = copyDesign(d);
  for (const o of SUMMARY_OPTIONS) if (was[o.summary] !== g[o.summary]) hand.add(o.key);
  next.dials.bar = g.bar ? 1 : 0;
  next.dials.size = clampOption(opt('size'), g.radiusLy);
  next.dials.winding = clampOption(opt('winding'), g.pitch);
  next.seeds.look = clampOption(opt('seed'), g.seed);
  if (next.gen.systems === 0) next.seeds.systems = next.seeds.look;
  next.map.systems = clampOption(opt('systems'), g.systems);
  const arms = armsPart(next);
  if (arms) arms.values = { ...arms.values, count: clampOption(opt('arms'), g.arms) };
  next.hand = [...hand];
  return withBar(next);
}

/** (D3025) A bar's own length set among a design's dials, within what can be drawn; every bar's (or none given): none kept. */
export function setBarHalf(dials: GalaxyDesign['dials'], v: number | undefined): void {
  if (v === undefined || v === BAR_HALF) delete dials.barHalf; else dials.barHalf = Math.min(Math.max(v, BAR_HALVES[0]), BAR_HALVES[1]);
}

/** The bar's part as the bar dial says: one while there is a bar (a new number when it comes back), none without. */
function withBar(d: GalaxyDesign): GalaxyDesign {
  const has = d.parts.some((p) => p.type === 'bar');
  if (d.dials.bar > 0 && !has) return { ...d, parts: [...d.parts, { id: d.nextId, type: 'bar' }], nextId: d.nextId + 1 };
  if (d.dials.bar <= 0 && has) return { ...d, parts: d.parts.filter((p) => p.type !== 'bar') };
  return d;
}

/**
 * A design as kept, checked and filled (the plan's `designOf`): every setting held on its track, the parts' numbers
 * unique and below the next, one middle, one disc, an arm pattern while today's shape is drawn (it has at least one
 * arm), the bar's part as its dial says, names as text, the face-on picture whole or none. `g`: the six fields kept
 * beside it, for what the design lacks.
 */
export function designOf(o: unknown, g: GalaxySummary): GalaxyDesign {
  const x = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>;
  const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
  const gen0 = obj(x.gen), whole = (v: unknown, d: number) => (fin(v) && v >= 0 ? Math.floor(v) : d);
  // (A design that does not say which look made it is look 1, the look before looks had versions: D904.)
  const gen = { look: whole(gen0.look, 1), shape: whole(gen0.shape, DESIGN_GEN.shape), systems: whole(gen0.systems, DESIGN_GEN.systems), names: whole(gen0.names, DESIGN_GEN.names) };
  const dials0 = obj(x.dials), seeds0 = obj(x.seeds), map0 = obj(x.map);
  const dials: GalaxyDesign['dials'] = { bar: clampOption(opt('bar'), dials0.bar, g.bar ? 1 : 0), size: clampOption(opt('size'), dials0.size, clampOption(opt('size'), g.radiusLy)), winding: clampOption(opt('winding'), dials0.winding, clampOption(opt('winding'), g.pitch)) };
  // (Step 7a, D912: the kind and the middle, kept only where set, and drawn by the studio's shape alone.)
  // (Step 8a, D914: the middle's Roundness and light, likewise.)
  // (Step 12a, D918: Lopsided and where stars are born, likewise.)
  // (Step 14a, D920: round the galaxy, likewise.)
  if (gen.shape >= 1) for (const k of ['kind', 'middle', 'birth', 'round', 'sersic', 'lop', 'where', 'boxy', 'thick', 'flare', 'warp', 'lifted', 'halo', 'haloSize', 'clusters', 'faint'] as const) if (fin(dials0[k])) dials[k] = clampOption(opt(k), dials0[k]);
  // (D3025: a bar's own length, only where it is not every bar's.)
  if (gen.shape >= 1 && fin(dials0.barHalf)) setBarHalf(dials, dials0.barHalf);
  const look = clampOption(opt('seed'), seeds0.look, clampOption(opt('seed'), g.seed));
  const seeds = { look, systems: gen.systems === 0 ? look : clampOption(opt('seed'), seeds0.systems, look), names: fin(seeds0.names) && seeds0.names >= 1 ? Math.floor(seeds0.names) >>> 0 || 1 : 1 };
  const map: GalaxyDesign['map'] = { systems: clampOption(opt('systems'), map0.systems, clampOption(opt('systems'), g.systems)) };
  if (gen.systems >= 1) {
    // (Systems 1, D902: where they lie, the first number, home and the held systems' places.)
    map.lie = clampOption(opt('lie'), map0.lie);
    map.clear = clampOption(opt('clear'), map0.clear);
    map.first = fin(map0.first) && map0.first >= SYSTEM_ID_BASE && map0.first < 2e9 ? Math.floor(map0.first) : SYSTEM_ID_BASE;
    const realms: RealmAnchor[] = [];
    for (const r of Array.isArray(map0.realms) ? map0.realms.slice(0, 50000) : []) { const a = pinOf(r); realms.push(a && Array.isArray(a) && typeof a[0] === 'string' ? a as RealmAnchor : ['d2', 0.5, 0, 0]); }
    const inRealm = (p: PinEntry | null) => !p || !Array.isArray(p) || typeof p[0] === 'string' || (Number.isInteger(p[0]) && p[0] >= 0 && p[0] < realms.length) ? p : null;
    const home = inRealm(pinOf(map0.home));
    if (home && typeof home !== 'string') map.home = home;
    const pins: Record<string, PinEntry> = {};
    let n = 0;
    for (const [k, v] of Object.entries(obj(map0.pins))) {
      const p = inRealm(pinOf(v));
      if (p && /^\d{4,10}$/.test(k) && Number(k) >= SYSTEM_ID_BASE && n++ < 50000) pins[String(Number(k))] = p;
    }
    if (Object.keys(pins).length) map.pins = pins;
    if (realms.length) map.realms = realms;
  }
  // The parts: known kinds, numbers unique.
  const seen = new Set<number>(), parts: GalaxyPart[] = [];
  for (const p0 of Array.isArray(x.parts) ? x.parts : []) {
    const p = obj(p0), id = fin(p.id) ? Math.floor(p.id) : 0, type = p.type as GalaxyPartType;
    if (id < 1 || seen.has(id) || !PART_TYPES.includes(type)) continue;
    if ((type === 'middle' || type === 'disc' || type === 'arms') && parts.some((q) => q.type === type)) continue;
    if (type === 'bar' && parts.filter((q) => q.type === 'bar').length >= 2) continue;
    if (type === 'ring' && (gen.shape < 1 || parts.filter((q) => q.type === 'ring').length >= MOST_RINGS)) continue;
    // (Step 14a, D920: one Little galaxies card, shape 1 alone.)
    if (type === 'little' && (gen.shape < 1 || parts.some((q) => q.type === 'little'))) continue;
    seen.add(id);
    const part: GalaxyPart = { id, type };
    const vals = obj(p.values);
    // (Step 11a, D917: a ring's values, each held on its track, only those set.)
    if (type === 'ring') part.values = ringValuesOf(vals);
    if (type === 'little') part.values = littleValuesOf(vals);
    if (type === 'arms') part.values = { count: clampOption(opt('arms'), vals.count, clampOption(opt('arms'), g.arms)) };
    if (type === 'arms' && gen.shape >= 1) Object.assign(part.values!, { start: clampOption(opt('start'), vals.start), reach: clampOption(opt('reach'), vals.reach) });
    // (Step 9a, D915: the pattern's shape, only where one is kept: a spiral as before keeps none.)
    if (type === 'arms' && gen.shape >= 1) for (const k of PATTERN_KEYS) if (fin(vals[k])) part.values![k] = clampOption(opt(k), vals[k]);
    // (New random details asked of it: shape 1's arm patterns and discs.)
    if (gen.shape >= 1 && (type === 'arms' || type === 'disc') && fin(vals.roll) && vals.roll >= 1) part.values = { ...part.values, roll: Math.min(1e9, Math.floor(vals.roll)) };
    const names = obj(p.names), kept: Record<string, string> = {};
    for (const [k, v] of Object.entries(names)) if (/^\d{1,2}$/.test(k) && typeof v === 'string' && v.trim()) kept[k] = v.trim().slice(0, 80);
    if (type === 'arms' && Object.keys(kept).length) part.names = kept;
    parts.push(part);
  }
  let nextId = Math.max(fin(x.nextId) ? Math.floor(x.nextId) : 1, ...parts.map((p) => p.id + 1), 1);
  const add = (type: GalaxyPartType, values?: Record<string, number>) => { parts.push({ id: nextId++, type, ...(values ? { values } : {}) }); };
  if (!parts.some((p) => p.type === 'middle')) add('middle');
  if (!parts.some((p) => p.type === 'disc')) add('disc');
  // (Today's shape has one to eight arms: its arm pattern is always there. Shape 1 draws a galaxy without one too, but
  // a design with no parts at all is made from the six.)
  if ((gen.shape === 0 || !Array.isArray(x.parts)) && !parts.some((p) => p.type === 'arms') && g.arms > 0) add('arms', { count: clampOption(opt('arms'), g.arms), ...(gen.shape >= 1 ? { start: opt('start').default, reach: opt('reach').default } : {}) });
  // (Any setting's key: from step 7a the kind's links leave every dial set by hand, D912.)
  const options = new Set(GALAXY_OPTIONS.filter((o) => !o.at.startsWith('look.')).map((s) => s.key));
  const keys = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).filter((k): k is string => typeof k === 'string' && options.has(k)))];
  const face = faceOf(x.face);
  // (Step 16a, D921: the strokes, shape 1 alone, only where there are any.)
  const touches = gen.shape >= 1 ? touchesOf(x.touches) : [];
  const d: GalaxyDesign = { gen, start: typeof x.start === 'string' && x.start ? x.start.slice(0, 40) : 'spiral', dials, parts, seeds, map, hand: keys(x.hand), locked: keys(x.locked), ...(face ? { face } : {}), ...(touches.length ? { touches } : {}), nextId };
  return withBar(d);
}

/** A held system's place as kept, checked (null if it is not one). */
export function pinOf(v: unknown): PinEntry | null {
  if (typeof v === 'string') return CARRIER_KEY.test(v) ? v : null;
  if (!Array.isArray(v) || v.length !== 4 || !v.slice(1).every((x) => fin(x) && Math.abs(x as number) < 1e6)) return null;
  if (typeof v[0] === 'string' && CARRIER_KEY.test(v[0])) return [v[0], v[1] as number, v[2] as number, v[3] as number];
  if (typeof v[0] === 'number' && Number.isInteger(v[0]) && v[0] >= 0) return [v[0], v[1] as number, v[2] as number, v[3] as number];
  return null;
}

/** A face-on picture as kept, checked (null if it is not one). */
export function faceOf(o: unknown): GalaxyFace | null {
  if (!o || typeof o !== 'object') return null;
  const f = o as Record<string, unknown>;
  if (typeof f.file !== 'string' || !f.file || f.file.includes('/') || !fin(f.size) || f.size < 16 || !fin(f.extent) || f.extent <= 0 || typeof f.shape !== 'string') return null;
  return { file: f.file, size: Math.round(f.size), extent: f.extent, shape: f.shape, look: fin(f.look) ? Math.floor(f.look) : 0, at: typeof f.at === 'string' ? f.at : '' };
}

/** What `designOf` would change or cannot draw, in words (none for a design as it should be). */
export function designProblems(o: unknown, g: GalaxySummary): string[] {
  const out: string[] = [];
  if (!o || typeof o !== 'object') return ['not a design'];
  const d = designOf(o, g), x = o as Record<string, unknown>;
  for (const k of ['look', 'shape', 'systems', 'names'] as const) if (!(KNOWN[k] as readonly number[]).includes(d.gen[k])) out.push(`made by a newer version (${k} ${d.gen[k]}): drawn from its six fields`);
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  for (const k of ['gen', 'dials', 'seeds', 'map', 'parts', 'hand', 'locked', 'nextId', 'start', 'touches'] as const) if (!same(x[k], d[k])) out.push(`${k} checked and filled`);
  if (x.face !== undefined && !same(x.face, d.face)) out.push('the face-on picture is not whole: left out');
  return out;
}

/** Whether a design can be drawn by this version's generators (else its six fields are drawn, as today's); riding star systems need the shape they ride. */
export const designKnown = (d: GalaxyDesign): boolean => (Object.keys(KNOWN) as Array<keyof typeof KNOWN>).every((k) => (KNOWN[k] as readonly number[]).includes(d.gen[k])) && (d.gen.systems === 0 || d.gen.shape >= 1);

// ---------- The studio's changes of a design (D902) ----------

/**
 * A setting set on a design where the settings list keeps it, marked as set by hand (`byHand` false: a worked-out
 * value, D912, which leaves the mark as it was): the six, the kind and the middle, the arms' course, where the star
 * systems lie.
 */
export function designSet(d: GalaxyDesign, key: string, v: number, byHand = true): GalaxyDesign {
  const o = galaxyOption(key);
  if (!o || o.at.startsWith('look.')) return d;
  if (o.summary) {
    const six = summaryOf(d) as unknown as Record<string, number | boolean>;
    six[o.summary] = o.type === 'choice' ? v > 0 : v;
    const next = designWith(d, six as unknown as GalaxySummary);
    return byHand ? next : { ...next, hand: [...d.hand] };
  }
  const next = copyDesign(d), x = clampOption(o, v);
  if (DESIGN_DIALS.includes(o.at)) {
    if (next.gen.shape < 1) return d;
    next.dials[o.key as DesignDial] = x;
    if (o.at === 'dials.kind') return next;
  } else if (ARM_VALUES.includes(o.at)) {
    const arms = armsPart(next);
    if (!arms || next.gen.shape < 1) return d;
    arms.values = { ...arms.values, [o.at.slice(5)]: x };
  } else if (o.at === 'map.lie' || o.at === 'map.clear') {
    if (next.gen.systems < 1) return d;
    next.map[o.at.slice(4) as 'lie' | 'clear'] = x;
  } else return d;
  if (byHand && !next.hand.includes(o.key)) next.hand = [...next.hand, o.key];
  return next;
}
/** A dial handed back (its ↺, D912): no longer set by hand, so the links set it again. */
export const designUnhand = (d: GalaxyDesign, key: string): GalaxyDesign => ({ ...copyDesign(d), hand: d.hand.filter((k) => k !== key), locked: d.locked.filter((k) => k !== key) });
/** A dial locked or unlocked (its padlock, D912): variations and starting points leave a locked one alone, and so do the links. */
export const designLock = (d: GalaxyDesign, key: string, on: boolean): GalaxyDesign => ({ ...copyDesign(d), locked: on ? [...new Set([...d.locked, key])] : d.locked.filter((k) => k !== key) });
/** A setting's value as a design holds it (its default where it holds none). */
export function designValue(d: GalaxyDesign, o: GalaxyOption): number {
  if (o.summary) { const v = summaryOf(d)[o.summary]; return typeof v === 'boolean' ? (v ? 1 : 0) : v; }
  if (DESIGN_DIALS.includes(o.at)) return d.dials[o.key as DesignDial] ?? o.default;
  if (ARM_VALUES.includes(o.at)) return armsPart(d)?.values?.[o.at.slice(5)] ?? o.default;
  if (o.at === 'map.lie' || o.at === 'map.clear') return d.map[o.at.slice(4) as 'lie' | 'clear'] ?? o.default;
  return o.default;
}

/**
 * New random details for one part (the plan, section 4: each part's pattern comes from the look seed and its number,
 * so only that part changes): its arms' wander, its disc's clouds, dust and single stars. Shape 1 alone; a part with no
 * random details of its own yet (the middle; a bar, which lies where its arms begin) is left as it is.
 */
export function newRandomDetails(d: GalaxyDesign, partId: number): GalaxyDesign {
  const p = d.parts.find((x) => x.id === partId);
  if (!p || d.gen.shape < 1 || p.type === 'middle' || p.type === 'bar') return d;
  const next = copyDesign(d), q = next.parts.find((x) => x.id === partId)!;
  q.values = { ...q.values, roll: (q.values?.roll ?? 0) + 1 };
  return next;
}
/** The parts New random details can be asked of (shape 1: the arm pattern, the disc). */
export const detailParts = (d: GalaxyDesign): GalaxyPart[] => (d.gen.shape < 1 ? [] : d.parts.filter((p) => p.type === 'arms' || p.type === 'disc'));

/** Other names (the Map step): another names seed, so every arm and star system is named anew; renamed arms keep their names. */
export const otherNames = (d: GalaxyDesign, seed: number): GalaxyDesign => ({ ...copyDesign(d), seeds: { ...d.seeds, names: Math.max(1, Math.round(seed) >>> 0 || 1) } });

/** A deep copy of a design (its parts, their values and names, the map's places). */
export function copyDesign(d: GalaxyDesign): GalaxyDesign {
  const map: GalaxyDesign['map'] = { ...d.map };
  if (d.map.home) map.home = typeof d.map.home === 'string' ? d.map.home : [...d.map.home] as PinEntry;
  if (d.map.pins) map.pins = Object.fromEntries(Object.entries(d.map.pins).map(([k, v]) => [k, typeof v === 'string' ? v : [...v] as PinEntry]));
  if (d.map.realms) map.realms = d.map.realms.map((r) => [...r] as RealmAnchor);
  // (Strokes are never changed in place: the list is copied, each stroke shared.)
  return { ...d, gen: { ...d.gen }, dials: { ...d.dials }, seeds: { ...d.seeds }, map, hand: [...d.hand], locked: [...d.locked], ...(d.touches ? { touches: [...d.touches] } : {}), parts: d.parts.map((p) => ({ ...p, ...(p.values ? { values: { ...p.values } } : {}), ...(p.names ? { names: { ...p.names } } : {}) })) };
}

// ---------- Names ----------

/** A whole number from the names seed, a part's number and an arm (frozen with names 1: do not change). */
function nameSeed(names: number, part: number, arm: number): number {
  let h = Math.imul(names >>> 0 ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (part >>> 0) ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = Math.imul(h ^ ((arm + 1) >>> 0) ^ (h >>> 16), 0x27d4eb2f) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/**
 * The names of a design's first `count` arms (names 1): each made from today's syllables (a frozen copy) by its own
 * random numbers, from the names seed, its arm pattern's number and the arm, and unlike the arms before it; renamed
 * arms keep their names. More or fewer arms, a new pattern number, size, bar or winding rename nothing. None without an
 * arm pattern (a smooth galaxy).
 */
export function armNames(d: GalaxyDesign, count: number): string[] {
  const part = armsPart(d);
  if (!part || count <= 0) return [];
  const made = new Set<string>(), out: string[] = [];
  for (let k = 0; k < count; k++) {
    const make = nameMaker(seeded(nameSeed(d.seeds.names, part.id, k)));
    let n = `${make(true)} Arm`;
    while (made.has(n)) n = `${make(true)} Arm`;
    made.add(n);
    out.push(part.names?.[String(k)] ?? n);
  }
  return out;
}

/** The names of the arms as the design's names generator makes them over `legacy` (today's, from the shape); renames kept. */
export function designArmNames(d: GalaxyDesign, legacy: string[]): string[] {
  if (d.gen.names === 0) { const part = armsPart(d); return legacy.map((n, k) => part?.names?.[String(k)] ?? n); }
  return armNames(d, legacy.length);
}

// ---------- Keys (the plan, section 9: one for each tier) ----------

/** A galaxy as its keys read it: the six fields it is drawn from, its design if a studio galaxy, its look. */
export interface KeyedGalaxy extends GalaxySummary { kind: 'milkyway' | 'invented'; layout?: 2; v?: 2; design?: GalaxyDesign; appearance?: object }

const keyedDesign = (g: Pick<KeyedGalaxy, 'kind' | 'v' | 'design'> & Partial<GalaxySummary>): GalaxyDesign | null => (g.kind === 'invented' && g.v === 2 && g.design && designKnown(g.design) ? liveDesign(g as KeyedGalaxy) : null);

/**
 * A studio galaxy's design as it is drawn: the six fields kept beside it set on it (the studio's dials and a command
 * given only the six move them, D901), its own for all else. Null for today's galaxies and a newer version's.
 */
export function liveDesign(g: Pick<KeyedGalaxy, 'kind' | 'v' | 'design'> & Partial<GalaxySummary>): GalaxyDesign | null {
  if (g.kind !== 'invented' || g.v !== 2 || !g.design || !designKnown(g.design)) return null;
  const d = g.design, six = summaryClamped(g), had = summaryOf(d);
  return SUMMARY_OPTIONS.every((o) => had[o.summary] === six[o.summary]) ? d : designWith(d, six);
}

/**
 * What a shape 1 galaxy's shape is made from (its maps, pictures and render are kept under it): all but names, home and
 * the star systems; from look 2 on, the look that draws it too (its maps differ: D904; look 1's key is as it was).
 */
const shapeOf1 = (d: GalaxyDesign) => ({ gen: d.gen.shape, dials: shapeDials(d), look: d.seeds.look, parts: d.parts.map((p) => ({ id: p.id, type: p.type, values: p.values ?? {} })), ...(lookOf(d) >= 2 ? { looks: lookOf(d) } : {}), ...(d.touches?.length ? { touches: touchesKeyOf(d.touches) } : {}) });
/** (D921) The strokes' key, made once a list (a list is never changed in place). */
const strokeKeys = new WeakMap<readonly Touch[], string>();
const touchesKeyOf = (ts: readonly Touch[]): string => { let k = strokeKeys.get(ts); if (k === undefined) { k = touchesKey(ts); strokeKeys.set(ts, k); } return k; };
/** The dials that draw a shape (D912): not the kind (it only sets others), the middle only where it is not as before; the bar's own length where it has one (D3025). */
const shapeDials = (d: GalaxyDesign) => ({ bar: d.dials.bar, size: d.dials.size, winding: d.dials.winding, ...(d.dials.barHalf !== undefined ? { barHalf: d.dials.barHalf } : {}), ...(d.dials.middle !== undefined && d.dials.middle !== 1 ? { middle: d.dials.middle } : {}), ...(d.dials.birth !== undefined && d.dials.birth !== 1 ? { birth: d.dials.birth } : {}), ...smoothDials(d) });
/**
 * (Step 8a, D914) What draws a round or lens-shaped galaxy: the kind where it is below the spirals (it fades the arms,
 * the disc and the dust there), the middle's Roundness and light where not as before. None in a spiral: its key as before.
 */
export const smoothDials = (d: GalaxyDesign): { kind?: number; round?: number; sersic?: number; lop?: number; where?: number; boxy?: number; thick?: number; flare?: number; warp?: number; lifted?: number; halo?: number; haloSize?: number; clusters?: number; faint?: number } => ({
  // (Step 12a, D918: past the spirals too, Sd to Im, where it fades the arms but one and thickens the disc; and Lopsided
  // and where stars are born where not as before.)
  ...(d.dials.kind !== undefined && (d.dials.kind < 1 || d.dials.kind > 7) ? { kind: d.dials.kind } : {}),
  ...(d.dials.lop !== undefined && d.dials.lop !== galaxyOption('lop')!.default ? { lop: d.dials.lop } : {}),
  ...(d.dials.where !== undefined && d.dials.where !== galaxyOption('where')!.default ? { where: d.dials.where } : {}),
  ...(d.dials.round !== undefined && d.dials.round !== galaxyOption('round')!.default ? { round: d.dials.round } : {}),
  ...(d.dials.sersic !== undefined && d.dials.sersic !== galaxyOption('sersic')!.default ? { sersic: d.dials.sersic } : {}),
  // (Step 13a, D919: the side view's dials where not as before.)
  ...Object.fromEntries(SIDE_KEYS.filter((k) => d.dials[k] !== undefined && d.dials[k] !== SIDE_DEFAULTS[k]).map((k) => [k, d.dials[k]])),
  // (Step 14a, D920: round the galaxy, where not as before.)
  ...Object.fromEntries(AROUND_KEYS.filter((k) => d.dials[k] !== undefined && d.dials[k] !== AROUND_DEFAULTS[k]).map((k) => [k, d.dials[k]])),
});
/**
 * The look a design was made with (D904 to D906, D915, D3029): of shape 1's, look 6 for those made since the 26th of
 * December 2026, look 5 from step 9a, look 4 from step 5b, look 3 at step 5a, look 2 at step 4b; else look 1. Its shape's
 * key holds it (so a kept render or picture of a galaxy stays its own look's). Look 6 is drawn by its own (`draws6`,
 * galaxy6-view-on.ts); for the others `galaxyLookOf` says which draws them (decision 1, D908: look 4's spirals are drawn
 * as look 5, with the new way of drawing arms).
 */
export const lookOf = (d: GalaxyDesign | null | undefined): GalaxyLook | 6 => (d && d.gen.shape >= 1 ? (Math.min(6, Math.max(1, d.gen.look)) as GalaxyLook | 6) : 1);
/** The looks before look 6 a galaxy can be drawn with (D904 to D906; look 5, D915). */
export type GalaxyLook = 1 | 2 | 3 | 4 | 5;

/** The Milky Way's name among the keys: as every map before D3012 has it, or with its new arms. */
const milkyKey = (g: { layout?: 2 }): string => (g.layout === 2 ? 'milkyway|2' : 'milkyway');

/** The key of a galaxy's shape alone (its maps on the graphics card, its pictures, its render are kept under it). */
export function shapeKeyOf(g: Omit<KeyedGalaxy, 'systems'>): string {
  const d = keyedDesign(g);
  return g.kind === 'milkyway' ? milkyKey(g) : !d || d.gen.shape === 0 ? legacyShapeKey({ ...g, systems: 0 }) : `v2|${keyOf(shapeOf1(d))}`;
}

/**
 * What each tier of a galaxy depends on, as keys: what must be made again when a setting moves (a test checks that each
 * setting changes exactly its tiers' keys). Today's shape keeps today's key ("own|seed|arms|pitch|radiusLy|bar"), so
 * that renders and pictures kept under it stay a studio galaxy's when it is drawn by today's shape.
 */
export function galaxyKeys(g: KeyedGalaxy): Record<'shape' | 'systems' | 'names' | 'light' | 'display', string> {
  const d = keyedDesign(g), shape = shapeKeyOf(g);
  const kept = (g.appearance ?? {}) as Record<string, unknown>;
  const look = Object.fromEntries(LOOK_OPTIONS.map((o) => [o.key, clampOption(o, kept[o.key])]));
  const part = d ? armsPart(d) : undefined;
  return {
    shape,
    systems: d && d.gen.systems >= 1 ? keyOf({ shape, gen: d.gen.systems, seed: d.seeds.systems, map: d.map }) : keyOf({ shape, gen: d?.gen.systems ?? 0, seed: g.seed, n: g.systems }),
    names: g.kind === 'milkyway' ? milkyKey(g) : keyOf(!d || d.gen.names === 0 ? { gen: 0, seed: g.seed, n: g.arms, renamed: part?.names ?? {} } : { gen: d.gen.names, seed: d.seeds.names, part: part?.id ?? 0, n: g.arms, renamed: part?.names ?? {} }),
    light: keyOf({ ...look, exposure: 0, glow: 0 }),
    display: keyOf({ exposure: look.exposure, glow: look.glow }),
  };
}
