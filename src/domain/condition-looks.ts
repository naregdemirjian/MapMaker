// The look of a condition placed with the Conditions tool (D13009, the disasters overhaul's step 6): a radiation, a fire,
// smoke, a flood, damage, a drought, heat or a custom one that is no part of a disaster. Two ready-made looks, as the
// plan's table has them: its colours (strong where it is strong, as ever) or a quiet outline of where it lies with a
// faint tint (D13004), and its name written on the map when chosen. All of it is kept in the condition's own source
// (`outline`, `label`), so the drawing, films and older versions read it as they always have.
import type { Instant } from '../core-time/index.ts';
import type { World } from '../world-model/world.ts';
import { FIELD_TYPES, activeSources, distanceBearing, fieldLayerStyleOf, fieldSourceOf, fieldValueAt, sizeAt, type FieldSource, type FieldType } from './fields.ts';
import { disasterTagOf, disasterThings } from './disaster-things.ts';
import { parseJSON } from '../temporal-engine/engine.ts';

export type ConditionShown = 'colours' | 'outline';
export const CONDITION_LOOKS: Array<{ id: ConditionShown; name: string; about: string }> = [
  { id: 'outline', name: 'Outline', about: 'A thin line round where it lies, with a faint tint: quiet, and many together stay readable' },
  { id: 'colours', name: 'Colours', about: 'Its colours: strong where it is strong, fading at its edge' },
];
/** A condition's look: how it is shown, the outline's colour (absent: its type's), its name on the map. */
export interface ConditionLook { shown: ConditionShown; colour?: string; name?: true }

/** The colour of a condition's outline where none is chosen: its type's colour at middling strength. */
export function outlineColourOf(type: FieldType): string {
  const ramp = FIELD_TYPES[type].ramp, stop = ramp[Math.floor(ramp.length / 2)];
  return `#${[stop[1], stop[2], stop[3]].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}
export function conditionLookChecked(v: unknown): ConditionLook | null {
  const r = v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  if (!r || (r.shown !== 'colours' && r.shown !== 'outline')) return null;
  return { shown: r.shown, ...(typeof r.colour === 'string' && /^#[0-9a-f]{6}$/i.test(r.colour) ? { colour: r.colour.toLowerCase() } : {}), ...(r.name === true ? { name: true as const } : {}) };
}
/** The look a source has. `type`: its layer's (an outline in its type's own colour is said without a colour). */
export function conditionLookOf(s: FieldSource, type?: FieldType): ConditionLook {
  return { shown: s.outline ? 'outline' : 'colours', ...(s.outline && (!type || s.outline !== outlineColourOf(type)) ? { colour: s.outline } : {}), ...(s.label ? { name: true as const } : {}) };
}
/** What of a source a look sets. */
export function conditionPatch(type: FieldType, l: ConditionLook): Partial<FieldSource> {
  return { outline: l.shown === 'outline' ? l.colour ?? outlineColourOf(type) : undefined, label: l.name ? true : undefined };
}

/**
 * (D13009) The usual look of a new condition from the Conditions tool: a thin outline of where it lies and its name
 * (the plan's table; by eye: its colours close up to one bright mat when many lie together, outlines with names stay
 * apart and say what each is). The tool's own choice: `outline` unset = the usual, '' = its colours, a colour = an
 * outline in it. What is placed: the tool's settings with that choice written out.
 */
export function newConditionSource(chosen: Partial<FieldSource>, layerStyle: string | undefined): Partial<FieldSource> {
  const { outline, label: _label, ...rest } = chosen;
  if (outline === '') return rest;
  return { ...rest, outline: outline ?? outlineColourOf(fieldLayerStyleOf(layerStyle).type), label: true };
}

/** A condition placed by itself (no part of a disaster). */
export interface ConditionThing { id: string; layerId: string; spaceId: string; type: FieldType; name: string; source: FieldSource }
const parts = new WeakMap<World, { revision: number; ids: Set<string> }>();
/** The sources that are parts of disasters (those gathered from before D363 too). */
function ofDisasters(world: World): Set<string> {
  const k = parts.get(world);
  if (k && k.revision === world.revision) return k.ids;
  const ids = new Set<string>();
  for (const th of disasterThings(world).values()) for (const p of th.parts) ids.add(p.featureId);
  parts.set(world, { revision: world.revision, ids });
  return ids;
}
export function conditionOf(world: World, id: string): ConditionThing | null {
  const f = world.get('feature', id), l = f ? world.get('layer', f.layer_id) : undefined;
  if (!f || !l || l.kind !== 'field' || disasterTagOf(f.style) || ofDisasters(world).has(id)) return null;
  const type = fieldLayerStyleOf(l.style).type;
  return { id, layerId: l.id, spaceId: l.space_id, type, name: f.name, source: fieldSourceOf(parseJSON<{ source?: unknown }>(f.style, {}).source, type) };
}
/** The conditions placed by themselves on a map, in the order they were made. */
export function conditionsOn(world: World, spaceId: string): ConditionThing[] {
  const layers = new Set(world.all('layer').filter((l) => l.space_id === spaceId && l.kind === 'field').map((l) => l.id)), out: ConditionThing[] = [];
  const seq = new Map<string, number>();
  if (layers.size) for (const f of world.all('feature')) { if (!layers.has(f.layer_id)) continue; const c = conditionOf(world, f.id); if (c) { out.push(c); seq.set(c.id, f.created_seq); } }
  return out.sort((a, b) => seq.get(a.id)! - seq.get(b.id)!);
}

interface Engine { featuresAt(layerId: string, t: Instant): Array<{ feature: string; parts: number[][]; since: Instant }>; featureHistory(featureId: string): Array<{ t: Instant; parts: number[][] | null }> }
/**
 * The condition seen at a place at a moment (null: none): the nearest of those whose colours or outline lie there, or
 * whose own place is within `nearKm`. Only on layers that are shown.
 */
export function conditionAt(world: World, engine: Engine, spaceId: string, t: Instant, lon: number, lat: number, nearKm: number, radiusKm: number | undefined, compare: (a: Instant, b: Instant) => number): string | null {
  let best: string | null = null, bestD = Infinity;
  const not = ofDisasters(world);
  const take = (id: string, there: boolean, d: number): void => { if (there && d < bestD && !not.has(id) && !disasterTagOf(world.get('feature', id)?.style)) { best = id; bestD = d; } };
  for (const l of world.all('layer')) {
    if (l.space_id !== spaceId || l.kind !== 'field' || !l.visible) continue;
    // (Its own place counts while it is there at all: at the very moment it begins it has no strength yet.)
    for (const fa of engine.featuresAt(l.id, t)) { const at = fa.parts[0]; if (at) { const [d] = distanceBearing([at[0], at[1]], [lon, lat], radiusKm); take(fa.feature, d <= nearKm, d); } }
    for (const a of activeSources(world, engine, l.id, t, compare)) {
      const hash = a.id.indexOf('#'), id = hash < 0 ? a.id : a.id.slice(0, hash);
      const [d] = distanceBearing([a.lon, a.lat], [lon, lat], radiusKm);
      take(id, d <= nearKm || (a.source.shape === 'spread' ? d <= 0.5 * a.source.radiusKm * sizeAt(a.source, a.age) : fieldValueAt([a], lon, lat, radiusKm) > 0.08 * a.strength), d);
    }
  }
  return best;
}
