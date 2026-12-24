// A disaster as one thing (D363). A disaster placed from a template is several sources of fields (its blast, its fire,
// its fallout…), each on a layer of its kind, in one event, and perhaps a crater in the terrain. Each of its sources
// carries a tag saying which disaster it belongs to and what was asked for (its kind, size, wind and look), so the whole
// can be found again, changed, moved, shown part by part and taken away as one. Disasters placed before D363, many
// scattered by a brush and missile salvos' strikes carry no tag: they stay loose sources, as they were.
import type { Instant } from '../core-time/index.ts';
import { fromStore } from '../core-time/index.ts';
import type { World } from '../world-model/world.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { sculptOf } from '../world-model/world-settings.ts';
import { FIELD_TYPES, daysBetween, distanceBearing, fieldLayerStyleOf, fieldSourceOf, seenFor, sourceReach, sourceValue, strengthAt, aliveAt, type FieldSource, type FieldType } from './fields.ts';
import { DISASTERS, areaPart, dangerZones, isDisasterId, lookChecked, nuclearRings, planDisaster, strikeLookAfter, type DisasterId, type DisasterLook, type DisasterPlan, type LookChange } from './disasters.ts';
import { KIND_LOOKS, firesAt, partOf, signSize, sizeAsYield, staysAt, type RealPart } from './disaster-looks.ts';
import { accidentKm, accidentLeft, eruptionKm, eruptionLeft, impactKm, impactLeft, quakeKm, quakeLeft } from './disaster-real.ts';
import { setStrikes, setYields, strikeAt, type DisasterSet } from './disaster-sets.ts';

/** What each source of a disaster carries: which disaster, what was asked for, and which of its conditions this is. */
/** (`own`: its event was made for it, not one being recorded when it was placed.) */
/** (`set`, D13002: many at once with a brush, one thing: the yields its strikes run from and to; its recipe is its first condition's.) */
export interface DisasterTag { id: string; kind: DisasterId; size: number; windDeg: number; look?: DisasterLook; part: number; crater?: string; own?: true; set?: { least: number; most: number } }

/** The tag in a source's stored style, checked (null: a loose source). */
export function disasterTagOf(styleJson: string | undefined): DisasterTag | null {
  if (!styleJson || !styleJson.includes('"disaster"')) return null;
  const d = parseJSON<{ disaster?: Record<string, unknown> } | null>(styleJson, null)?.disaster;
  if (!d || typeof d.id !== 'string' || !d.id || !isDisasterId(d.kind) || typeof d.size !== 'number' || !Number.isFinite(d.size)) return null;
  const look = lookChecked(d.look, d.kind);
  return {
    id: d.id, kind: d.kind, size: d.size, windDeg: typeof d.windDeg === 'number' && Number.isFinite(d.windDeg) ? d.windDeg : 90,
    ...(look ? { look } : {}),
    part: typeof d.part === 'number' && d.part >= 0 ? Math.round(d.part) : 0,
    ...(typeof d.crater === 'string' && d.crater ? { crater: d.crater } : {}),
    ...(d.own === true ? { own: true as const } : {}),
    ...(setTag(d.set) ? { set: setTag(d.set)! } : {}),
  };
}
function setTag(v: unknown): { least: number; most: number } | null {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  return o && typeof o.least === 'number' && typeof o.most === 'number' && o.least > 0 && o.most >= o.least ? { least: o.least, most: o.most } : null;
}

/** One of a disaster's conditions: its source, where it is kept, and whether it is shown. */
export interface DisasterPart { featureId: string; effectId: string | null; layerId: string; type: FieldType; part: number; name: string; source: FieldSource }

/** A disaster as one thing: what was asked for, where and when it is, its event and its conditions. */
export interface DisasterThing {
  id: string; kind: DisasterId; size: number; windDeg: number; look: DisasterLook | null;
  /** Its name as planned ("Nuclear strike (1 Mt)"). */
  name: string;
  spaceId: string; eventId: string | null;
  /** Whether its event was made for it and holds nothing else (then the event is the disaster's own: renamed, moved in time and removed with it). */
  ownEvent: boolean;
  at: [number, number]; t: Instant | null;
  crater: string | null;
  parts: DisasterPart[];
  /** (D13002) Many strikes brushed at once, as one thing: their recipe and yields (`disaster-sets.ts`). Absent: a single disaster. */
  set?: DisasterSet;
}

interface ShapeIntentLike { op?: string; feature?: string; parts?: number[][] }
/** The feature a stored change of shape is of, read without reading all of it (there may be very many). */
function featureOfIntent(intent: string): string | null {
  const i = intent.indexOf('"feature":"');
  if (i < 0) return null;
  const j = intent.indexOf('"', i + 11);
  return j < 0 ? null : intent.slice(i + 11, j);
}

/** Each template's name as its sources are named ("Nuclear strike"), and its conditions' names in order. */
const TEMPLATE_PARTS: Array<{ kind: DisasterId; name: string; parts: string[] }> = DISASTERS.map((d) => {
  const plan = planDisaster(d.id, d.size.value);
  return { kind: d.id, name: plan.name.replace(/ \(.*\)$/, ''), parts: plan.sources.map((p) => p.name.toLowerCase()) };
});
/** More loose sources named like a disaster's than this (missile salvos of thousands): none are gathered into things. */
const MOST_GATHERED = 5000;
/** (D13002) How a brushed set of nuclear strikes is named ("1,000 × nuclear strike (100 kt to 5 Mt)"), and its conditions in order. */
const KEPT_SET = /^[\d,]+ × nuclear strike \(.*\)$/;
const SET_PARTS = ['blast', 'firestorm', 'fallout'];
const round = (v: number, digits: number) => { const k = 10 ** digits; return Math.round(v * k) / k; };
/** The size a disaster placed before D363 was asked for, from its first condition (the templates' rules of size, the other way round). */
function sizeFrom(kind: DisasterId, first: FieldSource): number {
  const r = first.radiusKm;
  switch (kind) {
    case 'nuclear': return Number(((r / 0.9) ** 3).toPrecision(3));
    case 'earthquake': return round((Math.log10(r) + 1.8) / 0.5, 1);
    case 'volcano': return Math.round((r - 4) / 3);
    case 'flood': return round(first.intensity, 2);
    case 'meteor': return Number(((r / 15) * 100).toPrecision(3));
    default: return Number(r.toPrecision(4));
  }
}
const kept = new WeakMap<World, { revision: number; things: Map<string, DisasterThing> }>();

/** Every disaster of a project that is one thing, by its id (worked out once for each state of the project). */
export function disasterThings(world: World): Map<string, DisasterThing> {
  const k = kept.get(world);
  if (k && k.revision === world.revision) return k.things;
  const things = new Map<string, DisasterThing>();
  const layers = new Map(world.rows('layer').filter((l) => l.kind === 'field').map((l) => [l.id, l]));
  const byFeature = new Map<string, { thing: DisasterThing; part: DisasterPart }>();
  const setTags = new Map<string, { least: number; most: number }>();
  if (layers.size) for (const f of world.rows('feature')) {
    const layer = layers.get(f.layer_id);
    if (!layer) continue;
    const tag = disasterTagOf(f.style);
    if (!tag) continue;
    const type = fieldLayerStyleOf(layer.style).type;
    let thing = things.get(tag.id);
    if (!thing) {
      thing = { id: tag.id, kind: tag.kind, size: tag.size, windDeg: tag.windDeg, look: tag.look ?? null, name: planDisaster(tag.kind, tag.size, tag.windDeg, tag.look).name, spaceId: layer.space_id, eventId: null, ownEvent: tag.own === true, at: [0, 0], t: null, crater: tag.crater ?? null, parts: [] };
      things.set(tag.id, thing);
      if (tag.set) setTags.set(tag.id, tag.set);
    }
    const part: DisasterPart = { featureId: f.id, effectId: null, layerId: layer.id, type, part: tag.part, name: f.name.replace(/^[^:]*:\s*/, ''), source: fieldSourceOf(parseJSON<{ source?: unknown }>(f.style, {}).source, type) };
    thing.parts.push(part);
    byFeature.set(f.id, { thing, part });
  }
  // Disasters placed before D363 (their sources carry no tag): gathered from sources named as a template names them,
  // placed in the same event at the same place and moment. Each is a thing of its own from then on: the first change
  // made to it writes its tags.
  const loose = new Map<string, { kind: DisasterId; part: number; type: FieldType; layerId: string; spaceId: string; name: string; style: string }>();
  const looseSets = new Map<string, { part: number; type: FieldType; layerId: string; spaceId: string; name: string; prefix: string; style: string }>();
  const gatheredSets = new Map<string, Array<{ featureId: string; effectId: string; eventId: string; at: [number, number]; t: Instant | null }>>();
  if (layers.size) {
    for (const f of world.rows('feature')) {
      const layer = layers.get(f.layer_id);
      if (!layer || byFeature.has(f.id)) continue;
      const colon = f.name.indexOf(': ');
      // (D13002) Many nuclear strikes brushed at once before sets were things: gathered below, by their names.
      if (colon > 0 && f.style.includes('"scatter"')) { const part = KEPT_SET.test(f.name.slice(0, colon)) ? SET_PARTS.indexOf(f.name.slice(colon + 2)) : -1; if (part >= 0) looseSets.set(f.id, { part, type: fieldLayerStyleOf(layer.style).type, layerId: layer.id, spaceId: layer.space_id, name: f.name.slice(colon + 2), prefix: f.name.slice(0, colon), style: f.style }); continue; }
      if (colon < 0 || f.style.includes('"scatter"')) continue;
      const tpl = TEMPLATE_PARTS.find((t) => f.name.startsWith(t.name) && t.name.length === colon);
      const part = tpl ? tpl.parts.indexOf(f.name.slice(colon + 2)) : -1;
      if (!tpl || part < 0) continue;
      loose.set(f.id, { kind: tpl.kind, part, type: fieldLayerStyleOf(layer.style).type, layerId: layer.id, spaceId: layer.space_id, name: f.name.slice(colon + 2), style: f.style });
      if (loose.size > MOST_GATHERED) { loose.clear(); break; }
    }
  }
  const gathered = new Map<string, Array<{ featureId: string; effectId: string; eventId: string; at: [number, number]; t: Instant | null }>>();
  if (things.size || loose.size || looseSets.size) {
    // Where and when: from the shapes of its sources (the first of each); its event its own when it holds nothing else.
    const others = new Set<string>(), seen = new Set<string>();
    for (const ef of world.rows('effect')) {
      const fid = ef.kind === 'shape' && ef.layer_id && layers.has(ef.layer_id) ? featureOfIntent(ef.intent) : null;
      const hit = fid ? byFeature.get(fid) : undefined;
      if (fid && !hit && looseSets.has(fid)) {
        if (seen.has(fid)) continue;
        seen.add(fid);
        const intent = parseJSON<ShapeIntentLike | null>(ef.intent, null), p = intent?.parts?.[0], ev = world.get('event', ef.event_id), l = looseSets.get(fid)!;
        if (!p || p.length < 2) continue;
        const key = `${l.spaceId}|${ef.event_id}|${ef.at_day ?? ''}|${ef.at_ms ?? ''}|${p[0]}|${p[1]}|${l.prefix}`;
        const t = ef.at_day !== null && ef.at_day !== undefined ? fromStore(ef.at_day, ef.at_ms ?? 0) : ev ? fromStore(ev.start_day, ev.start_ms) : null;
        (gatheredSets.get(key) ?? gatheredSets.set(key, []).get(key)!).push({ featureId: fid, effectId: ef.id, eventId: ef.event_id, at: [p[0], p[1]], t });
        continue;
      }
      if (fid && !hit && loose.has(fid)) {
        if (seen.has(fid)) continue;
        seen.add(fid);
        const intent = parseJSON<ShapeIntentLike | null>(ef.intent, null), p = intent?.parts?.[0], ev = world.get('event', ef.event_id), l = loose.get(fid)!;
        if (!p || p.length < 2) continue;
        const key = `${l.kind}|${l.spaceId}|${ef.event_id}|${ef.at_day ?? ''}|${ef.at_ms ?? ''}|${p[0]}|${p[1]}`;
        const t = ef.at_day !== null && ef.at_day !== undefined ? fromStore(ef.at_day, ef.at_ms ?? 0) : ev ? fromStore(ev.start_day, ev.start_ms) : null;
        (gathered.get(key) ?? gathered.set(key, []).get(key)!).push({ featureId: fid, effectId: ef.id, eventId: ef.event_id, at: [p[0], p[1]], t });
        continue;
      }
      if (!hit) { others.add(ef.event_id); continue; }
      if (hit.part.effectId) continue;
      hit.part.effectId = ef.id;
      const intent = parseJSON<ShapeIntentLike | null>(ef.intent, null);
      const { thing } = hit;
      if (!thing.eventId) {
        thing.eventId = ef.event_id;
        const p = intent?.parts?.[0];
        if (p && p.length >= 2) thing.at = [p[0], p[1]];
        const ev = world.get('event', ef.event_id);
        thing.t = ef.at_day !== null && ef.at_day !== undefined ? fromStore(ef.at_day, ef.at_ms ?? 0) : ev ? fromStore(ev.start_day, ev.start_ms) : null;
      }
    }
    // The gathered: one for each group that has its first condition (its size is read from it) and no condition twice.
    for (const group of gathered.values()) {
      const l0 = loose.get(group[0].featureId)!;
      const parts = group.map((g) => { const l = loose.get(g.featureId)!; return { featureId: g.featureId, effectId: g.effectId, layerId: l.layerId, type: l.type, part: l.part, name: l.name, source: fieldSourceOf(parseJSON<{ source?: unknown }>(l.style, {}).source, l.type) } as DisasterPart; });
      const first = parts.find((p) => p.part === 0);
      if (!first || new Set(parts.map((p) => p.part)).size !== parts.length) { for (const g of group) others.add(g.eventId); continue; }
      const tpl = TEMPLATE_PARTS.find((t) => t.kind === l0.kind)!, t0 = DISASTERS.find((d) => d.id === l0.kind)!;
      const size = Math.max(t0.size.min, Math.min(t0.size.max, sizeFrom(l0.kind, first.source)));
      const windy = parts.find((p) => p.source.shape === 'plume' || (p.source.shape === 'spread' && p.source.spread === 'fire'));
      const windDeg = windy ? windy.source.windDeg : 90;
      // (Placed with the shapes of D362 but before the tags: its look read back from its sources.)
      const planned = planDisaster(l0.kind, size, windDeg).sources;
      const blown = parts.find((p) => planned[p.part]?.source.shape === 'plume');
      const look: DisasterLook | null = first.source.form === 2
        ? { ground: parts.find((p) => p.source.ground)?.source.ground ?? 'all', wind: !blown ? 'none' : blown.source.shape !== 'plume' ? 'none' : (blown.source.bend ?? 0) > 0 ? 'changing' : 'steady' }
        : null;
      const name = planDisaster(l0.kind, size, windDeg, look ?? undefined).name, ev = world.get('event', group[0].eventId);
      const space = world.get('map_space', l0.spaceId);
      const crater = l0.kind === 'meteor' && space ? sculptOf(space).find((st) => st.tool === 'crater' && st.path.length === 1 && Math.abs(st.path[0][0] - group[0].at[0]) < 1e-4 && Math.abs(st.path[0][1] - group[0].at[1]) < 1e-4)?.id ?? null : null;
      const id = `old:${first.featureId}`;
      things.set(id, { id, kind: l0.kind, size, windDeg, look, name, spaceId: l0.spaceId, eventId: group[0].eventId, ownEvent: !!ev && ev.name.startsWith(`${tpl.name} (`), at: group[0].at, t: group[0].t, crater, parts });
    }
    // (D13002) Sets kept from before: one thing for each group that has its blast (its recipe is read from it) and no
    // condition twice. No look named: drawn as before, by its conditions, until it is given one.
    for (const group of gatheredSets.values()) {
      const l0 = looseSets.get(group[0].featureId)!;
      const parts = group.map((g) => { const l = looseSets.get(g.featureId)!; return { featureId: g.featureId, effectId: g.effectId, layerId: l.layerId, type: l.type, part: l.part, name: l.name, source: fieldSourceOf(parseJSON<{ source?: unknown }>(l.style, {}).source, l.type) } as DisasterPart; });
      const first = parts.find((p) => p.part === 0);
      if (!first || !first.source.scatter || new Set(parts.map((p) => p.part)).size !== parts.length) { for (const g of group) others.add(g.eventId); continue; }
      const blown = parts.find((p) => p.part === 2), ev = world.get('event', group[0].eventId);
      const look: DisasterLook | null = first.source.form === 2 ? { ground: first.source.ground ?? 'all', wind: blown && blown.source.shape !== 'plume' ? 'none' : 'steady' } : null;
      const id = `old:set:${first.featureId}`;
      things.set(id, { id, kind: 'nuclear', size: sizeFrom('nuclear', first.source), windDeg: blown ? blown.source.windDeg : 90, look, name: l0.prefix, spaceId: l0.spaceId, eventId: group[0].eventId, ownEvent: !!ev && ev.name.toLowerCase() === l0.prefix.toLowerCase(), at: group[0].at, t: group[0].t, crater: null, parts });
    }
    // (D13002) A set is told by its first condition's recipe; its name is its event's, not a single strike's.
    for (const th of things.values()) {
      // (D13004: a tagged set of another kind too; its places are those of the condition that outlines its area, or its first.)
      const first = th.kind === 'nuclear' ? th.parts.find((p) => p.part === 0) : setTags.has(th.id) ? th.parts.find((p) => p.source.outline && !p.source.dress) ?? th.parts.find((p) => p.part === 0) : undefined, sc = first?.source.scatter;
      if (!first || !sc) continue;
      const [least, most] = setTags.has(th.id) ? [setTags.get(th.id)!.least, setTags.get(th.id)!.most] : setYields(first.source.radiusKm, sc.reach);
      th.set = { scatter: sc, count: sc.count - (sc.out?.length ?? 0), least, most };
      const f = world.get('feature', first.featureId), colon = f ? f.name.indexOf(': ') : -1;
      if (f && colon > 0) th.name = f.name.slice(0, colon);
    }
    const perEvent = new Map<string, number>();
    for (const th of things.values()) if (th.eventId) perEvent.set(th.eventId, (perEvent.get(th.eventId) ?? 0) + 1);
    for (const th of things.values()) {
      th.parts.sort((a, b) => a.part - b.part);
      th.ownEvent = th.ownEvent && !!th.eventId && !others.has(th.eventId) && perEvent.get(th.eventId) === 1;
    }
  }
  kept.set(world, { revision: world.revision, things });
  return things;
}

/** The disaster a source of a field belongs to (null: a loose source). */
export function disasterOfFeature(world: World, featureId: string): DisasterThing | null {
  const tag = disasterTagOf(world.get('feature', featureId)?.style);
  return tag ? disasterThings(world).get(tag.id) ?? null : null;
}

/** The disaster an event is (its own event), or null. */
export function disasterOfEvent(world: World, eventId: string): DisasterThing | null {
  for (const th of disasterThings(world).values()) if (th.eventId === eventId && th.ownEvent) return th;
  return null;
}

/**
 * The disaster at a place of a map at moment `t`: one whose conditions are seen there (or whose place is within
 * `nearKm`), the one placed nearest if several are. `compare` orders moments. Null: none.
 */
export function disasterAt(world: World, spaceId: string, t: Instant, lon: number, lat: number, nearKm: number, radiusKm: number | undefined, compare: (a: Instant, b: Instant) => number): string | null {
  let best: string | null = null, bestD = Infinity;
  for (const th of disasterThings(world).values()) {
    if (th.spaceId !== spaceId || !th.t || compare(th.t, t) > 0) continue;
    // (D13007) All its layers hidden: nothing of it is seen, nothing to press.
    if (th.parts.length && !th.parts.some((p) => world.get('layer', p.layerId)?.visible)) continue;
    // (D13002) A set: the nearest of its strikes that has struck, pressed on its sign, its burnt ground or within its
    // outer ring (one kept from before: on its blast).
    if (th.set) {
      const s = setStrikes(th.set), age0 = daysBetween(th.t, t), look = th.look, a = look?.appearance, burst = look?.burst ?? 'air';
      const other = th.kind !== 'nuclear';
      const reach = (j: number) => (!a ? Math.max(nearKm, other ? 0 : 0.9 * Math.cbrt(s.kt[j])) : other && a === 'realistic' ? Math.max(nearKm, realPressKm(th.kind, s.kt[j]) * (look!.style?.larger ?? 1)) : a === 'symbol' || other ? (nearKm * signSize(look!.style, sizeAsYield(th.kind, s.kt[j]))) / 20 : Math.max(nearKm, a === 'rings' ? nuclearRings(s.kt[j], burst)[0].km : burntKm(s.kt[j], burst) * (look!.style?.larger ?? 1)));
      const at = strikeAt(s, lon, lat, reach, (j) => age0 >= s.delay[j] && (!a || staysAt(look!.style, age0 - s.delay[j]) > 0), radiusKm);
      if (at && at.km < bestD) { best = th.id; bestD = at.km; }
      continue;
    }
    const [d, b] = distanceBearing(th.at, [lon, lat], radiusKm), age = daysBetween(th.t, t);
    // (Drawn as map rings, D364: anywhere within its outer ring.)
    let hit = d <= nearKm || (th.kind === 'nuclear' && !!th.look?.rings && d <= nuclearRings(th.size, th.look.burst ?? 'air')[0].km);
    // (Its danger zones, D365: anywhere within them while they stand.)
    const zones = th.look?.zones ? dangerZones(th.kind, th.size, th.look) : null;
    if (!hit && zones && age <= zones.years * 365.25 && d <= zones.nogo) hit = true;
    // (D13001) A ready-made look, while it stays: anywhere on its sign (`nearKm` is ten screen points), within its
    // outer ring, on its burnt ground; within its danger zone while that stands.
    if (!hit && th.look?.appearance) {
      // (D13004: any kind's sign.)
      // (D13007: seen from above, another kind is pressed on what it left: its crater and burnt land, its broken ground.)
      const look = th.look, a = look.appearance, big = look.style?.larger ?? 1;
      if (staysAt(look.style, age) > 0) hit = th.kind !== 'nuclear' && a === 'realistic' ? d <= Math.max(nearKm, realPressKm(th.kind, th.size) * big) || (th.kind === 'earthquake' && Math.abs(Math.sin(b - th.windDeg * (Math.PI / 180))) * d <= nearKm && d <= 0.5 * quakeKm(th.size).fault * big) : a === 'symbol' ? d <= (nearKm * signSize(look.style, sizeAsYield(th.kind, th.size))) / 20 : d <= (a === 'rings' ? nuclearRings(th.size, look.burst ?? 'air')[0].km : burntKm(th.size, look.burst ?? 'air') * (look.style?.larger ?? 1));
      const z = look.extras?.zone ? dangerZones(th.kind, th.size, look) : null;
      if (!hit && z && age <= z.years * 365.25 && d <= z.nogo) hit = true;
    }
    for (const p of th.parts) {
      if (hit) break;
      if (p.source.hidden || aliveAt(p.source, age) <= 0 || d > sourceReach(p.source, age, 1e3)) continue;
      // (A condition spreading over the terrain: its reach as a circle here.)
      const src = p.source.shape === 'spread' ? { ...p.source, shape: 'circle' as const, form: undefined } : p.source;
      hit = sourceValue(src, d, b, age) >= 0.03 * FIELD_TYPES[p.type].full;
    }
    if (hit && d < bestD) { best = th.id; bestD = d; }
  }
  return best;
}

/** (D13007) How far round its place another kind with the Realistic look is pressed, km: the ground it plainly changed (what spreads over the ground is pressed where it lies). */
export function realPressKm(kind: DisasterId, size: number): number {
  switch (kind) {
    case 'earthquake': return 0.6 * quakeKm(size).ruin;
    case 'volcano': return eruptionKm(size).slopes;
    case 'meteor': return 0.6 * impactKm(size).burnt;
    case 'accident': return accidentKm(size).site;
    default: return 0;
  }
}

/** How far a strike's burnt ground reaches in the Realistic look (D13001), km: a little past where most houses fall. */
export const burntKm = (kt: number, burst: 'air' | 'ground') => 1.3 * nuclearRings(kt, burst)[2].km;

/** The nuclear strikes of a map that can take a ready-made look (D13001: those on round maps), in the order placed. */
export function strikesOn(world: World, spaceId: string, kind: DisasterId = 'nuclear'): DisasterThing[] {
  return [...disasterThings(world).values()].filter((th) => th.kind === kind && th.spaceId === spaceId && !th.look?.flat);
}

/**
 * (D13004) What giving disasters a look, or a change to it, comes to for each (`setDisasterLooks` of the commands): its
 * look after, its conditions planned by it, and which of them are shown as the plan says (the others keep what was
 * switched by hand): all of them when the look is given to one kept from before or taken off again, or (D13007) another kind goes from its Symbol to how it looks from above or back; else only what the change is about (a strike's fallout and smoke, a kind's outlined area; what the plan shows now and did not, or the other way round). `setSource`:
 * a brushed set's condition as the look shows it (a strike's not at all; another kind's as its plan says).
 */
export function lookJobs(things: DisasterThing[], change: LookChange): Array<{ th: DisasterThing; look: DisasterLook; plan: DisasterPlan; asPlanned: (type: FieldType, name: string) => boolean; setSource: (p: DisasterPart) => FieldSource }> {
  return things.map((th) => {
    const look = lookChecked(strikeLookAfter(th, change), th.kind)!, was = th.look?.extras ?? {}, plan = planDisaster(th.kind, th.size, th.windDeg, look);
    const fallout = !!look.extras?.fallout !== !!was.fallout, smoke = !!look.extras?.smoke !== !!was.smoke;
    // (D13005: and when it takes the new ways with its look, every part is planned by them.)
    const other = th.kind !== 'nuclear', whole = !th.look?.appearance || !look.appearance || (!th.look?.ways && look.ways === 4) || (other && th.look?.appearance !== look.appearance), area = other && look.appearance !== 'realistic' ? plan.sources[areaPart(plan)]?.type : undefined;
    // (D13007) Which conditions of another kind are shown by its look before and after: those that differ go by the plan.
    const shown = (l: DisasterPlan) => new Set(l.sources.filter((p) => !p.source.hidden).map((p) => p.name.toLowerCase()));
    const before = other && !whole ? shown(planDisaster(th.kind, th.size, th.windDeg, th.look ?? undefined)) : null, now = before ? shown(plan) : null;
    const asPlanned = (type: FieldType, name: string) => whole || (fallout && type === 'fallout') || (smoke && type === 'haze') || type === area || (th.kind === 'wildfire' && type === 'fire' && look.appearance !== 'realistic') || (!!before && before.has(name.toLowerCase()) !== now!.has(name.toLowerCase()));
    const setSource = (p: DisasterPart): FieldSource => {
      const { hidden: _h, outline: _o, dress: _d, tint: _t, much: _m, ...rest } = p.source;
      if (!other) return look.appearance ? { ...rest, hidden: true } : rest;
      // (By its name: a look has conditions of its own after the others, which another look's plan does not have.)
      const planned = plan.sources.find((q) => q.name.toLowerCase() === p.name.toLowerCase())?.source;
      if (!planned) return { ...rest, hidden: true };
      return { ...rest, ...(planned.hidden ? { hidden: true as const } : {}), ...(planned.outline ? { outline: planned.outline, ground: 'land' as const } : {}), ...(planned.dress ? { dress: planned.dress } : {}), ...(planned.tint ? { tint: planned.tint } : {}), ...(planned.much ? { much: planned.much } : {}), ...(planned.dress || p.source.dress || look.appearance === 'realistic' || th.look?.appearance === 'realistic' ? { rise: planned.rise ?? rest.rise, hold: planned.hold ?? rest.hold, decay: planned.decay ?? rest.decay } : {}) };
    };
    return { th, look, plan, asPlanned, setSource };
  });
}
/** The name of that step ("Look of 300 earthquakes"). */
export function looksLabel(things: DisasterThing[]): string {
  if (things.length === 1) return `Look of "${things[0].name}"`;
  const kinds = new Set(things.map((th) => th.kind)), n = strikeCount(things), k = kinds.size === 1 ? KIND_LOOKS[things[0].kind] : null;
  return `Look of ${n.toLocaleString('en')} ${things[0].kind === 'nuclear' && k ? 'nuclear strikes' : k ? (n === 1 ? k.one : k.many) : 'disasters'}`;
}
/** How many strikes things are in all (D13002: a set counts as many as it holds). */
export const strikeCount = (things: Iterable<DisasterThing>) => { let n = 0; for (const th of things) n += th.set ? th.set.count : 1; return n; };

/** How long, in words (hours, days, months, years). */
export function spanText(days: number): string {
  if (!Number.isFinite(days) || days > 36500) return 'for good';
  const of = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (days < 1 / 1440) { const sec = days * 86400; return sec < 1 ? `${(Math.max(0.1, Math.round(sec * 10) / 10))} seconds` : of(Math.round(sec), 'second'); }
  if (days < 1 / 24) return of(Math.max(1, Math.round(days * 1440)), 'minute');
  if (days < 2) return of(Math.max(1, Math.round(days * 24)), 'hour');
  if (days < 60) return of(Math.round(days), 'day');
  if (days < 730) return of(Math.round(days / 30.44), 'month');
  return of(Math.round(days / 365.25), 'year');
}

/** When a condition is best seen (days after its disaster strikes; null: at once, and for long): at its height, or half way through a short one (a flash), or half way out (a shock wave). */
export function seenAt(s: FieldSource): number | null {
  if (s.shape === 'ring') return 0.5 * s.grow;
  const peak = Math.max(s.rise, s.grow);
  if (peak > 0) return peak;
  return s.hold < 1 ? s.hold / 2 : null;
}

/**
 * A disaster's stages in time: when it strikes; each condition when it is best seen (named alone when that is within
 * the first hour, a flash or a shock wave; else "at its height"); and those lasting days or more, when they are gone
 * (days after it strikes). A cloud's shadow goes with its cloud.
 */
export function disasterStages(th: DisasterThing): Array<{ name: string; days: number }> {
  const out: Array<{ name: string; days: number }> = [{ name: 'It strikes', days: 0 }];
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  for (const p of th.parts) {
    if (p.source.hidden || p.type === 'shadow') continue;
    const s = p.source, at = seenAt(s);
    if (at !== null && at > 1e-7) out.push({ name: at < 1 / 24 || s.shape === 'ring' ? cap(p.name) : `${cap(p.name)} at its height`, days: at });
    const life = seenFor(s);
    if (life >= 1 && life < 36500) out.push({ name: `${cap(p.name)} gone`, days: life });
  }
  return [...out, ...lookStages(th)].sort((a, b) => a.days - b.days);
}
/** (D13007) What a look leaves that no condition says, and when it has gone or healed: of the parts it shows; all of it, where it is told to stay so long and no longer. */
function lookStages(th: DisasterThing): Array<{ name: string; days: number }> {
  const look = th.look, stays = look?.appearance ? look.style?.stays : undefined, rows: Array<[RealPart, string, number]> = [];
  const until = (f: (age: number) => number, low: number) => { let a = 0, b = 150_000; for (let i = 0; i < 48; i++) { const m = (a + b) / 2; if (f(m) > low) a = m; else b = m; } return b; };
  if (look?.appearance === 'realistic') switch (th.kind) {
    case 'nuclear': rows.push(['fires', 'Fires out', until(firesAt, 0.05)]); break;
    case 'earthquake': rows.push(['ground', 'Broken ground grown over', until((a) => quakeLeft(a).ground, 0.25)]); break;
    case 'volcano': rows.push(['plume', 'Column of ash gone', until((a) => eruptionLeft(a, th.size).plume, 0.05)], ['ground', 'Slopes green again', until((a) => eruptionLeft(a, th.size).slopes, 0.5)]); break;
    case 'meteor': rows.push(['fires', 'Fires out', until((a) => impactLeft(a).fires, 0.05)], ['ground', 'Burnt land green again', until((a) => impactLeft(a).burnt, 0.15)]); break;
    case 'accident': rows.push(['glow', 'Core burnt out', until((a) => accidentLeft(a).glow, 0.05)], ['forest', 'Forest downwind dead', 26], ['forest', 'Forest green again', until((a) => (a < 30 ? 1 : accidentLeft(a).forest), 0.1)]); break;
    default: break;
  }
  return [...rows.filter(([part, , days]) => partOf(look!.style, part) > 0 && (!stays || days < stays)).map(([, name, days]) => ({ name, days })), ...(stays ? [{ name: 'All of it gone', days: stays }] : [])];
}

/** A template by its kind. */
export const disasterTemplate = (kind: DisasterId) => DISASTERS.find((d) => d.id === kind)!;
