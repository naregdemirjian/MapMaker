// The looks of a group of countries (D237, S4 of the studios plan): a group works on its members as an adjustment
// layer works on the clips under it in a video editor. What it sets is laid over every member at the same time as the
// member's own looks: its effects are drawn after the member's own, and where a member has a setting of its own (its
// colour chosen for it alone, its own fill, a setting of its own label, its own elevation or fill strength), that
// setting wins, part by part. Choosing one member and changing it changes that member only.
// Pure data and functions here: the renderer, the exports and the interface share them.
import { parseJSON } from '../temporal-engine/engine.ts';
import { countryLookOf, lookFor, type CountryLook } from '../render-engine/country-look.ts';
import { ownBorderOf, type OwnBorder } from '../render-engine/border-look.ts';
import type { CountryLabel } from '../render-engine/label-style.ts';
import type { EntityGroupRow, EntityRow } from '../world-model/schema.ts';
import type { World } from '../world-model/world.ts';
import { groupWithin } from './group-tree.ts';
import type { CountryFill, EntityStyle } from './commands.ts';

/** What is stored in entity_group.style (JSON). */
export interface GroupStyle {
  /** Its members drawn in the group's colour (the colour of its row in the lists), but for those with a colour chosen for them alone. */
  colorMembers?: boolean;
  /** A picture or video filling every member without a fill of its own. */
  fill?: CountryFill;
  /** Elevation, fill strength and effects, working with each member's own. */
  look?: CountryLook;
  /** Label settings for every member, each setting a member has of its own winning. */
  label?: CountryLabel;
  /** (D7001) Its members' borders with others, and their coasts, where they have none of their own. */
  border?: OwnBorder; coast?: OwnBorder;
  /** (D7006) The looks with names it wears, by part. */
  wears?: Record<string, string>;
}

/** A group's looks as stored, checked (unknown parts dropped). */
export function groupStyle(g: { style?: string } | null | undefined): GroupStyle {
  const raw = parseJSON<Record<string, unknown>>(g?.style || '{}', {}) ?? {};
  const out: GroupStyle = {};
  if (raw.colorMembers === true) out.colorMembers = true;
  const fill = raw.fill as CountryFill | undefined;
  if (fill && typeof fill === 'object' && typeof fill.asset === 'string' && fill.asset && (fill.kind === 'image' || fill.kind === 'video')) out.fill = fill;
  const look = raw.look ? countryLookOf(raw.look) : null;
  if (look) out.look = look;
  for (const k of ['border', 'coast'] as const) { const b = ownBorderOf(raw[k]); if (b) out[k] = b; }
  if (raw.wears && typeof raw.wears === 'object') out.wears = raw.wears as Record<string, string>;
  if (raw.label && typeof raw.label === 'object') {
    const label = Object.fromEntries(Object.entries(raw.label as Record<string, unknown>).filter(([k, v]) => k !== 'text' && k !== 'at' && k !== 'angle' && v !== undefined && v !== null && v !== '')) as CountryLabel;
    if (Object.keys(label).length) out.label = label;
  }
  return out;
}

/** Whether a group sets anything of its members' looks. */
export const groupLooksPlain = (gs: GroupStyle): boolean => !gs.colorMembers && !gs.fill && !gs.look && !gs.label && !gs.border && !gs.coast;

/** A label with the group's settings under the member's own (each of the member's own winning). */
export function labelWithGroup(group: CountryLabel | undefined, own: CountryLabel | undefined): CountryLabel | undefined {
  if (!group) return own;
  const out: CountryLabel = { ...group };
  for (const [k, v] of Object.entries(own ?? {})) if (v !== undefined && v !== null) (out as Record<string, unknown>)[k] = v;
  return out;
}

type Looked = { color: string; style?: string; group_id?: string | null };
const cache = new WeakMap<object, { g: EntityGroupRow | undefined; out: unknown }>();

/**
 * An entity as it is drawn (D237): its colour, fill and label with its group's laid under its own. (Its look, with
 * elevation and effects, is merged where the layer's look is known: country-look.ts lookFor.) The same row when its
 * group sets none of these; kept per row, rows being replaced, never changed.
 */
export function withGroupLooks<E extends Looked & { type_id?: string }>(e: E, g: EntityGroupRow | undefined): E {
  if (!g || !e.group_id) return e;
  const kept = cache.get(e);
  if (kept && kept.g === g) return kept.out as E;
  const gs = groupStyle(g);
  // (D7008) A group's lettering is that of its countries' names: its cities and people keep their own.
  if (gs.label && (e.type_id === 'settlement' || e.type_id === 'character')) delete gs.label;
  let out: E = e;
  if (gs.colorMembers || gs.fill || gs.label) {
    const own = parseJSON<EntityStyle>(e.style || '{}', {}) ?? {};
    const style: EntityStyle = { ...own };
    if (gs.fill && !own.fill) style.fill = gs.fill;
    if (gs.label) style.label = labelWithGroup(gs.label, own.label);
    out = { ...e, color: gs.colorMembers && !own.ownColor ? g.color : e.color, style: JSON.stringify(style) };
  }
  cache.set(e, { g, out });
  return out;
}

const merged = new WeakMap<object, { over: EntityGroupRow; out: EntityGroupRow }>();
/**
 * (D7009) A group as its look works on its countries: with the looks of the groups it is in laid under its own, the
 * nearer winning part by part, as a country's own wins over its group's; effects add up. Where no group over it sets
 * anything: the row itself. (`color` and `name` are those of the group whose colour its members are drawn in.)
 */
export function groupLooked(world: World, id: string | null | undefined, depth = 0): EntityGroupRow | undefined {
  const g = id ? world.get('entity_group', id) : undefined;
  if (!g?.parent_id || depth > 99 || groupWithin(world, g.id).has(g.parent_id)) return g;
  const over = groupLooked(world, g.parent_id, depth + 1), os = over && groupStyle(over);
  if (!over || groupLooksPlain(os!)) return g;
  const kept = merged.get(g);
  if (kept?.over === over) return kept.out;
  const gs = groupStyle(g), label = labelWithGroup(os!.label, gs.label), look = lookFor(gs.look ?? null, null, os!.look ?? null);
  const { wears: _theirs, ...under } = os!, style: GroupStyle = { ...under, ...gs, ...(label ? { label } : {}), ...(look ? { look } : {}) }, theirs = !gs.colorMembers && !!os!.colorMembers;
  const out: EntityGroupRow = { ...g, ...(theirs ? { color: over.color, name: over.name } : {}), style: JSON.stringify(style) };
  merged.set(g, { over, out });
  return out;
}

/** An entity of the world as it is drawn: with its group's looks (D237). */
export function lookedEntity<E extends Looked & { type_id?: string }>(world: World, e: E): E {
  return e.group_id ? withGroupLooks(e, groupLooked(world, e.group_id)) : e;
}

/** The look of an entity's group (D237), if it is in one that has one. */
export function groupLookOf(world: World, e: { group_id?: string | null } | null | undefined): CountryLook | null {
  const g = groupLooked(world, e?.group_id);
  return g ? groupStyle(g).look ?? null : null;
}

/** The countries, cities and people of a group and of the groups in it, by name: those its look is for. */
export function groupMembers(world: World, groupId: string): EntityRow[] {
  const within = groupWithin(world, groupId);
  return world.all('entity').filter((e) => !!e.group_id && within.has(e.group_id)).sort((a, b) => a.name.localeCompare(b.name));
}
