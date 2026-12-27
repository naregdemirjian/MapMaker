// The Galaxy Studio's words and limits (D490): what differs between two designs, named as a person would; how many
// star systems a kept map must keep (until star systems ride the galaxy, the plan's step 3, a system is its number,
// so fewer would take held ones off the map); and what Apply does to the realms, said before it is pressed.
import type { GalaxySettings, HeldMoves } from '../space/galaxy.ts';
import { SYSTEM_ID_BASE, studioDesign } from '../space/galaxy.ts';
import { SUMMARY_OPTIONS, GALAXY_OPTIONS, galaxyOption, type GalaxyOption } from '../space/galaxy-options.ts';
import { armsPart, designSet, designValue, type GalaxyDesign as Design } from '../space/galaxy-design.ts';
import { handOf, KIND_LINKS, kindOf, kindStop, type LinkedKey } from '../space/galaxy-links.ts';
import { ringParts, ringValue, ringWhere, RING_KINDS, RING_OPTIONS } from '../space/galaxy-rings.ts';
import { littlePart, littleValue, LITTLE_OPTIONS } from '../space/galaxy-around.ts';

const num = (n: number) => Math.round(n).toLocaleString('en-GB');

/** How a value of each of the six settings is said. */
const SAY: Record<string, (g: GalaxySettings) => string> = {
  bar: (g) => (g.bar ? 'a bar' : 'none'),
  radiusLy: (g) => `${num(g.radiusLy * 2)} light-years`,
  arms: (g) => String(g.arms),
  pitch: (g) => `${Math.round(g.pitch)}°`,
  seed: (g) => String(g.seed),
  systems: (g) => num(g.systems),
};
/** The settings the studio sets, with their names (from the settings list, D901) and how a value is said. */
export const GALAXY_FIELDS: Array<{ key: keyof GalaxySettings & string; name: string; say: (g: GalaxySettings) => string }> =
  SUMMARY_OPTIONS.map((o) => ({ key: o.summary, name: o.name, say: SAY[o.summary] }));

/** How a value of a setting kept in the design alone is said (D912): the kind, the middle, the arms' course, where the star systems lie. */
export function dialWord(key: string, v: number): string {
  if (key === 'kind') { const k = kindStop(v); return `${k.code} · ${k.name}`; }
  if (key === 'middle') return v < 0.25 ? 'tiny' : v < 0.6 ? 'small' : v < 1.6 ? 'medium' : v < 2.8 ? 'big' : 'huge';
  if (key === 'birth') return v < 0.4 ? 'very little' : v < 0.75 ? 'little' : v < 1.3 ? 'some' : v < 2 ? 'much' : 'very much';
  // (D918) Where stars are born, and how lopsided, in words.
  if (key === 'where') return v < 0.15 ? 'crowded in the middle · a starburst' : v < 0.4 ? 'mostly in the middle' : v <= 0.6 ? 'along the arms' : v < 0.85 ? 'mostly scattered' : 'scattered everywhere';
  if (key === 'lop') return v < 0.04 ? 'even' : v < 0.2 ? 'a little lopsided' : v <= 0.5 ? 'lopsided, its bar off centre' : 'very lopsided';
  // (D914) E0 round to E7 drawn out; the Sérsic index in words, its number beside.
  if (key === 'round') { const e = Math.round(v); return `E${e} · ${e <= 1 ? 'round' : e <= 3 ? 'a little drawn out' : e <= 5 ? 'drawn out' : e <= 7 ? 'long and flat' : 'flatter than any real galaxy'}`; }
  if (key === 'sersic') return `${v < 1.5 ? 'soft' : v < 3 ? 'in between' : v < 5 ? 'peaked' : 'very peaked'} · Sérsic ${v < 2 ? (Math.round(v * 10) / 10).toFixed(1) : Math.round(v * 2) / 2}`;
  if (key === 'start') return `${Math.round(v * 100)} % of the way out`;
  if (key === 'reach') return `${Math.round(v * 100)} % of the size`;
  if (key === 'lie') return v < 0.15 ? 'on the arms' : v > 0.85 ? 'everywhere' : `${Math.round((1 - v) * 100)} % on the arms`;
  if (key === 'clear') return v > 0.85 ? 'clear of the middle' : v < 0.15 ? 'into the middle' : `${Math.round(v * 100)} % clear of the middle`;
  // (D915) The arm pattern's shape in words.
  if (key === 'fleece') return v < 0.15 ? 'tidy, long arms' : v < 0.45 ? 'a little fleecy' : v < 0.75 ? 'fleecy' : 'very fleecy, many pieces';
  if (key === 'branch') return v < 0.05 ? 'none' : v < 0.4 ? 'a few branches' : v < 0.75 ? 'branching' : 'much branching';
  if (key === 'angular') return v < 0.05 ? 'curved' : v <= 0.3 ? 'a little angular' : v < 0.75 ? 'angular' : 'straight between corners';
  // (D917) The Ring card's settings in words.
  if (key === 'ringWhere') return ['round the heart', 'round the bar', 'far out'][Math.max(0, Math.min(2, Math.round(v)))];
  if (key === 'ringLight') return v < 0.45 ? 'very faint' : v < 0.8 ? 'faint' : v < 1.3 ? 'as usual' : v < 2.2 ? 'bright' : 'very bright';
  if (key === 'ringSize') return `${Math.round(v * 100)} % of the usual`;
  if (key === 'ringBirth') return v < 0.3 ? 'old stars only' : v < 0.7 ? 'mostly old stars' : v < 1.4 ? 'some new stars' : v < 2.5 ? 'many new stars' : 'a blaze of new stars';
  if (key === 'ringWidth') return v < 0.7 ? 'thin' : v < 1.4 ? 'as usual' : 'broad';
  if (key === 'ringClumps') return v < 0.2 ? 'smooth' : v < 0.5 ? 'a little clumpy' : v < 0.8 ? 'clumpy' : 'knots with gaps';
  if (key === 'ringOval') return `${(1 - v).toFixed(2)} as wide as long · ${v < 0.08 ? 'round' : v < 0.3 ? 'a little oval' : 'oval'}`;
  if (key === 'ringDust') return v < 0.05 ? 'none' : v < 0.6 ? 'faint' : v < 1.5 ? 'some' : 'much';
  // (D919) The side view's dials in words.
  if (key === 'boxy') return v < 0.1 ? 'round' : v < 0.45 ? 'a little boxy' : v < 0.8 ? 'boxy' : 'a peanut';
  if (key === 'thick') return `${Math.round(v * 100)} % of the old stars · ${v < 0.08 ? 'hardly any' : v < 0.2 ? 'faint' : v < 0.45 ? 'clear' : v <= 0.6 ? 'strong' : 'thicker than any real galaxy\'s'}`;
  if (key === 'flare') return v < 1.05 ? 'even to the edge' : `${(Math.round(v * 10) / 10).toFixed(1)} × as thick at the edge`;
  if (key === 'warp') return v < 0.25 ? 'flat' : `${v < 10 ? (Math.round(v * 10) / 10).toFixed(1) : Math.round(v)}° · ${v <= 2 ? 'a little bent' : v <= 4 ? 'bent' : v <= 8 ? 'strongly bent' : 'bent past nature'}`;
  if (key === 'lifted') return v < 0.05 ? 'none' : v < 0.25 ? 'a few threads' : v < 0.6 ? 'threads' : v < 0.85 ? 'many threads' : 'thick with threads';
  // (D920) Round the galaxy, in words.
  if (key === 'faint') { const f = Math.pow(10, -0.4 * (v - 21.7)), x = 1 / f; return `${v.toFixed(1)} · ${v < 21.2 ? 'brighter than most' : v <= 22.3 ? 'an ordinary disc' : v <= 24 ? 'faint' : v <= 26 ? 'very faint' : 'ghostly'}${x >= 1.5 ? ` · ${x < 10 ? x.toFixed(1) : Math.round(x)} × fainter than most` : ''}`; }
  if (key === 'halo') return v < 0.05 ? 'none' : `${v < 10 ? (Math.round(v * 10) / 10).toFixed(1) : Math.round(v)} × · ${v < 0.6 ? 'fainter than most' : v <= 1.6 ? 'as most spirals\' (hardly seen)' : v <= 4 ? 'bright, as round big smooth galaxies' : 'brighter than any real galaxy\'s'}`;
  if (key === 'haloSize') return `${v < 10 ? (Math.round(v * 10) / 10).toFixed(1) : Math.round(v)} × its radius${v > 10 ? ' · wider than any real galaxy\'s' : ''}`;
  if (key === 'clusters') { const n = Math.round(v); return n === 0 ? 'none' : `${n.toLocaleString('en-GB')} · ${n < 50 ? 'a few' : n < 400 ? 'as many as round the Milky Way' : n < 3000 ? 'many' : 'thousands, as round giant smooth galaxies'}`; }
  if (key === 'littleCount') return String(Math.round(v));
  // (D921: the brush's dials.)
  if (key === 'brushSize') return `${(v < 100 ? Math.round(v) : v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100).toLocaleString('en-GB')} light-years across`;
  if (key === 'brushStrength') return `${Math.round(v * 100)} % · ${v < 0.2 ? 'faint' : v < 0.45 ? 'gentle' : v < 0.75 ? 'as usual' : 'strong'}`;
  if (key === 'brushSoft') return v < 0.2 ? 'hard' : v < 0.45 ? 'a little soft' : v < 0.8 ? 'soft' : 'very soft';
  if (key === 'littleSize') return `${Math.round(v * 100)} % as wide · ${v < 0.05 ? 'tiny' : v < 0.15 ? 'small' : v < 0.3 ? 'like the Small Magellanic Cloud' : 'like the Large Magellanic Cloud'}`;
  if (key === 'littleKind') return v < 0.15 ? 'like the Magellanic Clouds' : v > 0.85 ? 'smooth dwarfs' : `a mix · ${Math.round((1 - v) * 100)} % like the Magellanic Clouds`;
  if (key === 'littleDist') return `out to ${v < 10 ? (Math.round(v * 10) / 10).toFixed(1) : Math.round(v)} × its radius`;
  if (key === 'littlePlane') return v < 0.15 ? 'in a thin plane' : v > 0.85 ? 'everywhere' : 'mostly in a plane';
  if (key === 'corners') { const n = Math.round(v); return `${n} · ${n === 3 ? 'three-sided' : n === 4 ? 'square' : n === 5 ? 'five-sided' : n === 6 ? 'six-sided' : n === 8 ? 'eight-sided' : `${n}-sided`}`; }
  return String(Math.round(v * 100) / 100);
}
/**
 * (D3027) A value beside its dial's name, where `dialWord` says more than one line holds: the same said shorter (the
 * whole of it is in the value's title, in Undo's words and in the settings that differ).
 */
export function dialShort(key: string, v: number): string {
  const first = (n: number) => dialWord(key, v).split(' · ').slice(0, n).join(' · ');
  if (key === 'where') return first(1);
  if (key === 'faint') return first(2);
  if (key === 'thick') return v > 0.6 ? `${first(1)} · past nature` : dialWord(key, v);
  if (key === 'halo') return v < 0.05 ? 'none' : `${first(1)} · ${v < 0.6 ? 'fainter than most' : v <= 1.6 ? 'hardly seen' : v <= 4 ? 'bright' : 'past nature'}`;
  if (key === 'haloSize') return v > 10 ? `${first(1)} · past nature` : first(1);
  if (key === 'clusters') { const n = Math.round(v); return n === 0 ? 'none' : `${n.toLocaleString('en-GB')} · ${n < 50 ? 'a few' : n < 400 ? 'like the Milky Way' : n < 3000 ? 'many' : 'like a giant'}`; }
  if (key === 'littleSize') return `${first(1)} · ${v < 0.05 ? 'tiny' : v < 0.15 ? 'small' : v < 0.3 ? 'medium' : 'large'}`;
  if (key === 'littleKind') return v < 0.15 || v > 0.85 ? dialWord(key, v) : `a mix · ${Math.round((1 - v) * 100)} % like the Clouds`;
  return dialWord(key, v);
}

// ---------- The studio's topics (D3027) ----------

export type TopicId = 'start' | 'variations' | 'whole' | 'middle' | 'arms' | 'stars' | 'side' | 'around' | 'rings' | 'paint' | 'map';
/** The bar on the left: every topic a short page of its own, opened in any order. */
export const TOPICS: ReadonlyArray<{ group: string; topics: ReadonlyArray<{ id: TopicId; name: string }> }> = [
  { group: 'Begin', topics: [{ id: 'start', name: 'Start' }] },
  { group: 'Change', topics: [{ id: 'variations', name: 'Variations' }, { id: 'whole', name: 'Whole' }, { id: 'middle', name: 'Middle' }, { id: 'arms', name: 'Arms' }, { id: 'stars', name: 'New stars' }, { id: 'side', name: 'Side view' }, { id: 'around', name: 'Around it' }] },
  { group: 'Add', topics: [{ id: 'rings', name: 'Rings' }, { id: 'paint', name: 'Paint' }] },
  { group: 'Finish', topics: [{ id: 'map', name: 'Map' }] },
];
export const topicName = (id: TopicId): string => TOPICS.flatMap((g) => g.topics).find((t) => t.id === id)!.name;
/** The settings on each topic's page (each on one page alone; the page's lock and "Back to worked out" reach them). */
export const TOPIC_DIALS: Readonly<Record<TopicId, readonly string[]>> = {
  start: [], variations: [], whole: ['kind', 'size', 'faint', 'lop'], middle: ['middle', 'sersic', 'round', 'bar'],
  arms: ['arms', 'winding', 'fleece', 'branch', 'start', 'reach', 'angular', 'corners', 'seed'], stars: ['birth', 'where'],
  side: ['boxy', 'thick', 'flare', 'warp', 'lifted'], around: ['halo', 'haloSize', 'clusters'], rings: [], paint: [], map: ['systems', 'lie', 'clear'],
};
const TOPIC_KEYS = Object.keys(TOPIC_DIALS) as TopicId[];
/** The page where a step of the studio's undo was made (its key: a dial's, a page's button's, a card's), to show what it took back. */
export function topicOfStep(key: string): TopicId | undefined {
  const k = key.replace(/^(lock|worked)-/, '');
  // (A dial before a page of the same name: "start" is where the arms start.)
  const at = TOPIC_KEYS.find((t) => TOPIC_DIALS[t].includes(k));
  if (at) return at;
  if (k !== key && (TOPIC_KEYS as string[]).includes(k)) return k as TopicId;
  if (/^(from-start|from-mine|bring-back)$/.test(key)) return 'start';
  if (/^(seed-another|details-arms|arm-name)$/.test(key)) return 'arms';
  if (/^other-(systems|names)$/.test(key)) return 'map';
  return key === 'variation' ? 'variations' : key === 'put-back' ? 'whole' : key === 'details-disc' ? 'stars' : key.startsWith('ring') ? 'rings' : key.startsWith('little') ? 'around' : key.startsWith('touch') ? 'paint' : undefined;
}
/** (D3030) The step of Undo of a stroke painted on a galaxy that had so many, of this ring added or taken away: one of its own, however soon it follows the last (the moves of one dial close after each other are one step, and so were strokes painted quickly). */
export const strokeStep = (had: number): string => `touch-add-${had}`;
export const ringStep = (what: 'add' | 'remove', id: number): string => `ring-${what}-${id}`;
/** A page kept with a draft (the steps before D3027 too: Shape, Extras). */
export const topicKept = (step: string | undefined): TopicId => ((TOPIC_KEYS as string[]).includes(step ?? '') ? step as TopicId : step === 'extras' ? 'rings' : 'whole');

/**
 * (D3027) What Kind of galaxy moved: the dials it drives as they were before (`before`), the kind it was moved to, and
 * the design it left (`after`), so that a further move of the kind alone counts from the same beginning.
 */
export interface KindMoved { kind: number; before: Record<LinkedKey, number>; after: string }
export function kindMoved(was: KindMoved | null, from: Design, to: Design): KindMoved {
  const before = was && was.after === JSON.stringify(from) ? was.before : Object.fromEntries(KIND_LINKS.map((k) => [k, designValue(from, galaxyOption(k)!)])) as Record<LinkedKey, number>;
  return { kind: kindOf(to), before, after: JSON.stringify(to) };
}
/** The dials the kind moved that still stand where it put them (none once the kind stands elsewhere, or they were set by hand or put back). */
export function movedDials(m: KindMoved | null, d: Design | null): LinkedKey[] {
  if (!m || !d || Math.abs(kindOf(d) - m.kind) > 1e-9) return [];
  const hand = handOf(d);
  return KIND_LINKS.filter((k) => !hand.has(k) && Math.abs(designValue(d, galaxyOption(k)!) - m.before[k]) > 1e-9 * Math.max(1, Math.abs(m.before[k])));
}
/** "Put those back": each at the value it had, set by hand, so that the kind leaves it there. */
export const putMovedBack = (m: KindMoved, d: Design): Design => movedDials(m, d).reduce((n, k) => designSet(n, k, m.before[k]), d);

/** The settings kept in the design alone, which the studio's controls set (D912). */
export const DESIGN_ONLY: readonly GalaxyOption[] = GALAXY_OPTIONS.filter((o) => !o.summary && !o.at.startsWith('look.'));
const dialValue = (d: Design | null, o: GalaxyOption): number => (o.key === 'kind' ? kindOf(d) : d ? designValue(d, o) : o.default);

/** Each setting that differs from `a` to `b`, in words ("Winding: 14° → 24°"); from step 7a the design's own too (D912). */
export function galaxyDifferences(a: GalaxySettings, b: GalaxySettings): string[] {
  const out = GALAXY_FIELDS.filter((f) => a[f.key] !== b[f.key]).map((f) => `${f.name}: ${f.say(a)} → ${f.say(b)}`);
  const da = studioDesign(a), db = studioDesign(b);
  if (!db) return out;
  for (const o of DESIGN_ONLY) {
    const va = dialValue(da, o), vb = dialValue(db, o);
    if (Math.abs(va - vb) > 1e-9 * Math.max(1, Math.abs(va))) out.push(`${o.name}: ${dialWord(o.key, va)} → ${dialWord(o.key, vb)}`);
  }
  const name = (k: string) => galaxyOption(k)?.name ?? k;
  for (const k of db.locked) if (!da?.locked.includes(k)) out.push(`${name(k)} locked`);
  for (const k of da?.locked ?? []) if (!db.locked.includes(k)) out.push(`${name(k)} unlocked`);
  const na = (da && armsPart(da)?.names) ?? {}, nb = armsPart(db)?.names ?? {};
  for (const [k, v] of Object.entries(nb)) if (na[k] !== v) out.push(`Arm renamed: “${v}”`);
  for (const k of Object.keys(na)) if (!(k in nb)) out.push('Arm name given back');
  // (D917) Rings added, taken away, changed.
  const ra = da ? ringParts(da) : [], rb = ringParts(db), rname = (p: (typeof rb)[number]) => RING_KINDS[ringWhere(p)].name;
  for (const p of rb) {
    const q = ra.find((x) => x.id === p.id);
    if (!q) { out.push(`Ring added: ${rname(p).toLowerCase()}`); continue; }
    for (const o of RING_OPTIONS) { const k = o.at.slice(5), va = ringValue(q, o), vb = ringValue(p, o); if (q.values?.[k] !== p.values?.[k] && Math.abs(va - vb) > 1e-9 * Math.max(1, Math.abs(va))) out.push(`${o.key === 'ringWhere' ? 'Ring' : rname(p)}: ${o.key === 'ringWhere' ? `${rname(q).toLowerCase()} → ${rname(p).toLowerCase()}` : `${o.name}: ${dialWord(o.key, va)} → ${dialWord(o.key, vb)}`}`); }
  }
  for (const q of ra) if (!rb.some((x) => x.id === q.id)) out.push(`Ring taken away: ${rname(q).toLowerCase()}`);
  // (D921, a fault of 14a found at 16a: the little galaxies counted too, so that Apply is offered for them alone.)
  const la = da ? littlePart(da) : undefined, lb = littlePart(db);
  if (lb && !la) out.push('Little galaxies added');
  else if (la && !lb) out.push('Little galaxies taken away');
  else if (la && lb) for (const o of LITTLE_OPTIONS) { const va = littleValue(la, o), vb = littleValue(lb, o); if (Math.abs(va - vb) > 1e-9 * Math.max(1, Math.abs(va))) out.push(`Little galaxies: ${o.name}: ${dialWord(o.key, va)} → ${dialWord(o.key, vb)}`); }
  // (D921) Strokes painted or taken away.
  const ta = da?.touches ?? [], tb = db.touches ?? [], had = new Set(ta.map((t) => t.id)), has = new Set(tb.map((t) => t.id));
  const painted = tb.filter((t) => !had.has(t.id)).length, gone = ta.filter((t) => !has.has(t.id)).length;
  if (painted) out.push(`Painted: ${painted === 1 ? 'a stroke' : `${painted} strokes`}`);
  if (gone) out.push(`Taken away: ${gone === 1 ? 'a stroke' : `${gone} strokes`}`);
  const roll = (d: Design | null, type: string) => d?.parts.find((p) => p.type === type)?.values?.roll ?? 0;
  if (roll(da, 'arms') !== roll(db, 'arms')) out.push('New random details: the arms');
  if (roll(da, 'disc') !== roll(db, 'disc')) out.push('New random details: the disc');
  if (da && db.gen.systems >= 1 && da.seeds.systems !== db.seeds.systems && da.seeds.look === db.seeds.look) out.push('Other star systems');
  if (da && da.seeds.names !== db.seeds.names) out.push('Other names');
  return out;
}

/**
 * The star systems in What it is: the design's, which on a kept map is not the map's until applied (D491: "342 star
 * systems on the map" stood beside a map still showing 600).
 */
export const systemsLine = (design: number, onMap?: number): string =>
  onMap === undefined || design === onMap ? `${num(design)} star systems on the map` : `${num(design)} star systems (the map has ${num(onMap)} until you apply)`;

/** A step's name for the studio's undo: the differences, or "No change". */
export const galaxyLabel = (a: GalaxySettings, b: GalaxySettings): string => galaxyDifferences(a, b).join('; ') || 'No change';

/** What the studio's Undo steps through (D498): the galaxy's settings and its name (a typed name is a step too). */
export interface GalaxyDesign { g: GalaxySettings; name: string }
/** A step's name: the settings that differ, and the name when it does. */
export const designLabel = (a: GalaxyDesign, b: GalaxyDesign): string =>
  [...galaxyDifferences(a.g, b.g), ...(a.name.trim() !== b.name.trim() ? [b.name.trim() ? `Name: “${b.name.trim()}”` : 'Name: none'] : [])].join('; ') || 'No change';
/** A kept draft's steps: those kept before the name was a step are settings alone, and get the name as it is. */
export function designSteps<U extends { undo: Array<{ before: unknown; after: unknown }>; redo: Array<{ before: unknown; after: unknown }> }>(u: U | undefined, name: string): U | undefined {
  if (!u || !Array.isArray(u.undo) || !Array.isArray(u.redo)) return undefined;
  const whole = (v: unknown): GalaxyDesign => (v && typeof v === 'object' && 'g' in v ? v as GalaxyDesign : { g: v as GalaxySettings, name });
  const each = <E extends { before: unknown; after: unknown }>(e: E): E => ({ ...e, before: whole(e.before), after: whole(e.after) });
  return { ...u, undo: u.undo.map(each), redo: u.redo.map(each) };
}

/** What a kept galaxy map's star systems are to the project: the numbers ever held or joined by a lane. */
export interface HeldSystems {
  /** Star systems (of the galaxy's, ids from SYSTEM_ID_BASE) held at some time or touched by a lane. */
  kept: number[];
  /** Countries and factions that have held one at some time. */
  holders: number;
  /** The fewest star systems the map can have: one past the highest kept (0 when none is kept). */
  least: number;
}

/** The star systems a kept map must keep, from who held each and the lanes (engine-like: its history compiled). */
export function heldSystems(engine: { systemStars(s: string): number[]; systemSteps(s: string, star: number): Array<{ entity: string | null }>; laneStars(s: string): number[] }, spaceId: string): HeldSystems {
  const kept = new Set<number>(), holders = new Set<string>();
  for (const star of engine.systemStars(spaceId)) {
    const by = engine.systemSteps(spaceId, star).map((x) => x.entity).filter((e): e is string => !!e);
    if (!by.length) continue;
    by.forEach((e) => holders.add(e));
    if (star >= SYSTEM_ID_BASE) kept.add(star);
  }
  for (const star of engine.laneStars(spaceId)) if (star >= SYSTEM_ID_BASE) kept.add(star);
  const list = [...kept].sort((x, y) => x - y);
  return { kept: list, holders: holders.size, least: list.length ? list[list.length - 1] - SYSTEM_ID_BASE + 1 : 0 };
}

/** Whether a galaxy's star systems ride it (D902: made since step 3b), so that its arms, winding and pattern can change on a kept map. */
export const ridesGalaxy = (g: GalaxySettings | null | undefined): boolean => !!g && (studioDesign(g)?.gen.systems ?? 0) >= 1;

/** Why the star systems cannot go lower on this map (null when nothing holds them back). */
export function leastWhy(held: HeldSystems, nameOf: (id: number) => string | undefined): string | null {
  if (!held.least) return null;
  const top = held.kept[held.kept.length - 1], name = nameOf(top);
  return `At least ${num(held.least)} on this map: star system number ${num(held.least)}${name ? ` (${name})` : ''} is held or on a lane, and fewer would take it off the map. Later, when star systems follow the galaxy, fewer will leave out only systems nobody holds.`;
}

/**
 * What Apply does, said before it: the realms and lanes, which stay where they are in the galaxy (moved out or in with
 * its size), and how far the held systems move on average (`meanR`: their mean distance from the middle, light-years).
 */
export function applyLine(held: HeldSystems, from: GalaxySettings, to: GalaxySettings, meanR: number, moves?: HeldMoves | null): string {
  const diffs = galaxyDifferences(from, to);
  if (moves && diffs.length && held.kept.length) return rideLine(held, moves);
  if (!diffs.length) return 'Nothing to apply: the map already has this galaxy.';
  const n = held.kept.length;
  if (!n) return `Applies ${diffs.length === 1 ? 'one change' : `${diffs.length} changes`} as one step (Undo takes it back). No star system is held or on a lane yet.`;
  const k = to.radiusLy / from.radiusLy;
  const moved = Math.abs(k - 1) * meanR;
  const where = Math.abs(k - 1) < 1e-9 ? 'they stay where they are' : `they move ${k > 1 ? 'out' : 'in'} with the galaxy's size, about ${num(Math.round(moved / 100) * 100)} light-years on average, and stay whole`;
  return `${held.holders === 1 ? 'One holder holds' : `${num(held.holders)} holders hold`} ${n === 1 ? 'one star system' : `${num(n)} star systems`} (held at some time or on a lane): ${where}. One step: Undo takes it back.`;
}

/**
 * Apply's line for a galaxy whose star systems ride it (D902), from the result: how far the held systems move (half of
 * them less), whether every realm stays whole, and those kept past the count.
 */
export function rideLine(held: HeldSystems, moves: HeldMoves): string {
  const n = held.kept.length, mid = moves.moved.length ? moves.moved[moves.moved.length >> 1] : 0;
  const who = `${held.holders === 1 ? 'One holder holds' : held.holders ? `${num(held.holders)} holders hold` : 'Lanes join'} ${n === 1 ? 'one star system' : `${num(n)} star systems`} (held at some time or on a lane)`;
  const how = mid < 50 ? 'they stay where they are' : `they ride the galaxy, half of them moving less than about ${num(Math.max(100, Math.round(mid / 100) * 100))} light-years`;
  const whole = moves.apart ? `; ${moves.apart === 1 ? 'one of them would end' : `${num(moves.apart)} of them would end`} apart from its realm` : ', and every realm stays whole';
  const beyond = moves.beyond ? ` The map keeps the ${moves.beyond === 1 ? 'one' : num(moves.beyond)} held past its count of star systems.` : '';
  return `${who}: ${how}${whole}.${beyond} One step: Undo takes it back.`;
}
