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
//   size, bar or winding renames nothing, and more or fewer arms keep the others' names.
import { seeded, nameMaker } from './legacy/frozen.ts';
import { clampOption, galaxyOption, legacyShapeKey, LOOK_OPTIONS, SUMMARY_OPTIONS, type GalaxySummary } from './galaxy-options.ts';
import { keyOf } from '../planet/state/hash.ts';

/** The generators a new design is made with now. */
export const DESIGN_GEN = { look: 1, shape: 0, systems: 0, names: 1 } as const;
/** The generators known to this version of the app (a design made by a newer one is drawn from its six fields). */
const KNOWN = { look: [1], shape: [0], systems: [0], names: [0, 1] } as const;
/** The look the face-on pictures are drawn with now (the plan's decision 1: looks follow the app; a face drawn with an older one is made again at Apply). */
export const FACE_LOOK = 1;

export type GalaxyPartType = 'middle' | 'disc' | 'bar' | 'arms';
const PART_TYPES: readonly GalaxyPartType[] = ['middle', 'disc', 'bar', 'arms'];
/** A part of a design: its number (never reused), its kind, its own values and, for an arm pattern, its arms' names as renamed (by arm, from 0). */
export interface GalaxyPart { id: number; type: GalaxyPartType; values?: Record<string, number>; names?: Record<string, string> }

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
  /** The big dials: the bar (none 0 or a bar 1, until its strength comes), the size (half the width, light-years), the winding (degrees). */
  dials: { bar: number; size: number; winding: number };
  parts: GalaxyPart[];
  seeds: { look: number; systems: number; names: number };
  map: { systems: number };
  /** Settings set by hand (links, step 7a, never move them) and locked. */
  hand: string[]; locked: string[];
  face?: GalaxyFace;
  /** The next part's number. */
  nextId: number;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const opt = (key: string) => galaxyOption(key)!;

/** A design's six fields (for older readers, and today's generators). */
export function summaryOf(d: GalaxyDesign): GalaxySummary {
  return { seed: d.seeds.look, systems: d.map.systems, arms: armsPart(d)?.values?.count ?? 0, pitch: d.dials.winding, radiusLy: d.dials.size, bar: d.dials.bar > 0 };
}
/** Its arm pattern, if it has one (a smooth galaxy has none). */
export const armsPart = (d: GalaxyDesign): GalaxyPart | undefined => d.parts.find((p) => p.type === 'arms');

/** A new design from the six fields (the studio's new galaxy, D901), its names from `namesSeed`; `names` 0: today's arm names (an older galaxy brought in). */
export function newDesign(g: GalaxySummary, namesSeed: number, names: 0 | 1 = DESIGN_GEN.names): GalaxyDesign {
  const parts: GalaxyPart[] = [{ id: 1, type: 'middle' }, { id: 2, type: 'disc' }, { id: 3, type: 'arms', values: { count: clampOption(opt('arms'), g.arms) } }];
  if (g.bar) parts.push({ id: 4, type: 'bar' });
  const seed = clampOption(opt('seed'), g.seed);
  return {
    gen: { ...DESIGN_GEN, names }, start: 'spiral',
    dials: { bar: g.bar ? 1 : 0, size: clampOption(opt('size'), g.radiusLy), winding: clampOption(opt('winding'), g.pitch) },
    parts, seeds: { look: seed, systems: seed, names: Math.max(1, Math.round(namesSeed) >>> 0 || 1) },
    map: { systems: clampOption(opt('systems'), g.systems) }, hand: [], locked: [], nextId: g.bar ? 5 : 4,
  };
}

/**
 * The six fields set on a design (the studio's controls; a command given only the six): what moved is marked as set by
 * hand; the bar's part comes and goes with the bar (a new one takes a new number); the star systems' seed follows the
 * pattern number while today's generators place them from it.
 */
export function designWith(d: GalaxyDesign, g: GalaxySummary): GalaxyDesign {
  const was = summaryOf(d), hand = new Set(d.hand);
  const next: GalaxyDesign = { ...d, gen: { ...d.gen }, dials: { ...d.dials }, seeds: { ...d.seeds }, map: { ...d.map }, parts: d.parts.map((p) => ({ ...p, ...(p.values ? { values: { ...p.values } } : {}), ...(p.names ? { names: { ...p.names } } : {}) })) };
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
  const gen = { look: whole(gen0.look, DESIGN_GEN.look), shape: whole(gen0.shape, DESIGN_GEN.shape), systems: whole(gen0.systems, DESIGN_GEN.systems), names: whole(gen0.names, DESIGN_GEN.names) };
  const dials0 = obj(x.dials), seeds0 = obj(x.seeds), map0 = obj(x.map);
  const dials = { bar: clampOption(opt('bar'), dials0.bar, g.bar ? 1 : 0), size: clampOption(opt('size'), dials0.size, clampOption(opt('size'), g.radiusLy)), winding: clampOption(opt('winding'), dials0.winding, clampOption(opt('winding'), g.pitch)) };
  const look = clampOption(opt('seed'), seeds0.look, clampOption(opt('seed'), g.seed));
  const seeds = { look, systems: gen.systems === 0 ? look : clampOption(opt('seed'), seeds0.systems, look), names: fin(seeds0.names) && seeds0.names >= 1 ? Math.floor(seeds0.names) >>> 0 || 1 : 1 };
  const map = { systems: clampOption(opt('systems'), map0.systems, clampOption(opt('systems'), g.systems)) };
  // The parts: known kinds, numbers unique.
  const seen = new Set<number>(), parts: GalaxyPart[] = [];
  for (const p0 of Array.isArray(x.parts) ? x.parts : []) {
    const p = obj(p0), id = fin(p.id) ? Math.floor(p.id) : 0, type = p.type as GalaxyPartType;
    if (id < 1 || seen.has(id) || !PART_TYPES.includes(type)) continue;
    if ((type === 'middle' || type === 'disc' || type === 'arms') && parts.some((q) => q.type === type)) continue;
    if (type === 'bar' && parts.filter((q) => q.type === 'bar').length >= 2) continue;
    seen.add(id);
    const part: GalaxyPart = { id, type };
    const vals = obj(p.values);
    if (type === 'arms') part.values = { count: clampOption(opt('arms'), vals.count, clampOption(opt('arms'), g.arms)) };
    const names = obj(p.names), kept: Record<string, string> = {};
    for (const [k, v] of Object.entries(names)) if (/^\d{1,2}$/.test(k) && typeof v === 'string' && v.trim()) kept[k] = v.trim().slice(0, 80);
    if (type === 'arms' && Object.keys(kept).length) part.names = kept;
    parts.push(part);
  }
  let nextId = Math.max(fin(x.nextId) ? Math.floor(x.nextId) : 1, ...parts.map((p) => p.id + 1), 1);
  const add = (type: GalaxyPartType, values?: Record<string, number>) => { parts.push({ id: nextId++, type, ...(values ? { values } : {}) }); };
  if (!parts.some((p) => p.type === 'middle')) add('middle');
  if (!parts.some((p) => p.type === 'disc')) add('disc');
  // (Today's shape has one to eight arms: its arm pattern is always there.)
  if (gen.shape === 0 && !parts.some((p) => p.type === 'arms')) add('arms', { count: clampOption(opt('arms'), g.arms) });
  const options = new Set(SUMMARY_OPTIONS.map((s) => s.key));
  const keys = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).filter((k): k is string => typeof k === 'string' && options.has(k)))];
  const face = faceOf(x.face);
  const d: GalaxyDesign = { gen, start: typeof x.start === 'string' && x.start ? x.start.slice(0, 40) : 'spiral', dials, parts, seeds, map, hand: keys(x.hand), locked: keys(x.locked), ...(face ? { face } : {}), nextId };
  return withBar(d);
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
  for (const k of ['gen', 'dials', 'seeds', 'map', 'parts', 'hand', 'locked', 'nextId', 'start'] as const) if (!same(x[k], d[k])) out.push(`${k} checked and filled`);
  if (x.face !== undefined && !same(x.face, d.face)) out.push('the face-on picture is not whole: left out');
  return out;
}

/** Whether a design can be drawn by this version's generators (else its six fields are drawn, as today's). */
export const designKnown = (d: GalaxyDesign): boolean => (Object.keys(KNOWN) as Array<keyof typeof KNOWN>).every((k) => (KNOWN[k] as readonly number[]).includes(d.gen[k]));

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
export interface KeyedGalaxy extends GalaxySummary { kind: 'milkyway' | 'invented'; v?: 2; design?: GalaxyDesign; appearance?: object }

const keyedDesign = (g: Pick<KeyedGalaxy, 'kind' | 'v' | 'design'>): GalaxyDesign | null => (g.kind === 'invented' && g.v === 2 && g.design && designKnown(g.design) ? g.design : null);
/** The key of a galaxy's shape alone (its maps on the graphics card, its pictures, its render are kept under it). */
export function shapeKeyOf(g: Omit<KeyedGalaxy, 'systems'>): string {
  const d = keyedDesign(g);
  return g.kind === 'milkyway' ? 'milkyway' : !d || d.gen.shape === 0 ? legacyShapeKey({ ...g, systems: 0 }) : `v2|${keyOf({ gen: d.gen.shape, g: summaryOf(d) })}`;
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
    systems: keyOf({ shape, gen: d?.gen.systems ?? 0, seed: g.seed, n: g.systems }),
    names: g.kind === 'milkyway' ? 'milkyway' : keyOf(!d || d.gen.names === 0 ? { gen: 0, seed: g.seed, n: g.arms, renamed: part?.names ?? {} } : { gen: d.gen.names, seed: d.seeds.names, part: part?.id ?? 0, n: g.arms, renamed: part?.names ?? {} }),
    light: keyOf({ ...look, exposure: 0, glow: 0 }),
    display: keyOf({ exposure: look.exposure, glow: look.glow }),
  };
}
