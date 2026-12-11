// Links between maps (D398; the plan D395, docs/VIEWS_AND_LINKS_PLAN.md). Maps stand alone until the user joins two
// with a link, which says one sentence: "this map is ⟨a thing⟩ on ⟨another map⟩". A flat map is a country, a city or
// an area of a planet map (or of a wider flat map). The link is kept on the closer map (the wider map's id in its
// row's `parent_space_id`, what it is there in its settings' `link`); a map has one link upward, a thing may have
// several maps (a city in two ages). Unlinking takes the link away and nothing else.
import { World, Tx } from '../world-model/world.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { worldSettings, spaceSettingsOf, type MapLink } from '../world-model/world-settings.ts';
import { run, insertEntity, type CommandResult } from './commands.ts';

export type LinkKind = MapLink['kind'];
/** A thing a map can be: a country or city of the project, or an area drawn on a map. */
export type LinkThing = { entity: string } | { feature: string };

/**
 * What the link window is asked (D398): from the closer map ("this map is…"), or from a thing chosen on the wider
 * map `on`: a new map of it, or one that exists linked to it.
 */
export type LinkAsk = { mode: 'map'; spaceId: string } | { mode: 'create' | 'attach'; thing: LinkThing; on: string };

/** The kinds in words: "a city", "a country". */
export const LINK_KIND_NAMES: Record<LinkKind, string> = { country: 'a country', city: 'a city', area: 'an area', body: 'a planet or moon', star: 'a star', system: 'a star system' };

/** What sort of map a row is, for linking. */
export type MapSort = 'flat' | 'planet' | 'solar' | 'stars' | 'galaxy';
export function mapSort(space: MapSpaceRow): MapSort {
  if (space.kind === 'plane') return 'flat';
  const sp = spaceSettingsOf(space);
  if (!sp) return 'planet';
  return sp.catalogue === 'solar' ? 'solar' : sp.catalogue === 'galaxy' ? 'galaxy' : 'stars';
}

/** What a map of one sort can be on a map of another (none: the two cannot be linked that way round). */
export function linkKindsFor(closer: MapSpaceRow, wider: MapSpaceRow): LinkKind[] {
  const c = mapSort(closer), w = mapSort(wider);
  if (c === 'flat' && (w === 'planet' || w === 'flat')) return ['city', 'country', 'area'];
  return [];
}

/** A map's link: the wider map and what this map is there. Null when it has none (or the wider map is gone). */
export function linkOf(world: World, space: MapSpaceRow | null | undefined): { on: MapSpaceRow; link: MapLink } | null {
  if (!space?.parent_space_id) return null;
  const on = world.get('map_space', space.parent_space_id), link = worldSettings(space).link;
  if (!on || !link || typeof link.kind !== 'string') return null;
  return { on, link };
}

/** The thing a link names, if it still exists: its name, and the row. */
export function linkThing(world: World, link: MapLink): { name: string; entity?: string; feature?: string } | null {
  if (link.kind === 'country' || link.kind === 'city') {
    const e = link.entity ? world.get('entity', link.entity) : undefined;
    return e ? { name: e.name, entity: e.id } : null;
  }
  if (link.kind === 'area') {
    const f = link.feature ? world.get('feature', link.feature) : undefined;
    return f ? { name: f.name, feature: f.id } : null;
  }
  return null;
}

/** A link in words: "a city on Earth 1200: Paris". */
export function linkText(world: World, space: MapSpaceRow): string {
  const l = linkOf(world, space);
  if (!l) return '';
  const thing = linkThing(world, l.link);
  return `${LINK_KIND_NAMES[l.link.kind]} on ${l.on.name}${thing ? `: ${thing.name}` : ' (no longer there)'}`;
}

/** The maps of a thing: every map linked as that country, city or area. */
export function mapsOfThing(world: World, thing: LinkThing): MapSpaceRow[] {
  return world.all('map_space').filter((sp) => {
    const l = linkOf(world, sp);
    if (!l) return false;
    return 'entity' in thing ? l.link.entity === thing.entity && (l.link.kind === 'country' || l.link.kind === 'city') : l.link.kind === 'area' && l.link.feature === thing.feature;
  }).sort((a, b) => a.sort_order - b.sort_order);
}

/** The maps linked onto a map (its places' own maps), in the project's order. */
export function mapsOn(world: World, spaceId: string): MapSpaceRow[] {
  return world.all('map_space').filter((sp) => sp.parent_space_id === spaceId && !!linkOf(world, sp)).sort((a, b) => a.sort_order - b.sort_order);
}

/**
 * The project's maps as a tree (the Maps list): each map with how deep it stands under the map it is linked to,
 * linked maps straight after the map they are on.
 */
export function mapTree(world: World): Array<{ space: MapSpaceRow; depth: number }> {
  const all = world.all('map_space').slice().sort((a, b) => a.sort_order - b.sort_order);
  const out: Array<{ space: MapSpaceRow; depth: number }> = [], seen = new Set<string>();
  const add = (sp: MapSpaceRow, depth: number) => {
    if (seen.has(sp.id)) return;
    seen.add(sp.id);
    out.push({ space: sp, depth });
    for (const c of all) if (c.parent_space_id === sp.id && linkOf(world, c)) add(c, depth + 1);
  };
  for (const sp of all) if (!linkOf(world, sp)) add(sp, 0);
  for (const sp of all) add(sp, 0); // (none is left out, whatever the links say)
  return out;
}

/** Which kind a thing is linked as: a country (or faction), a city, an area. Null: not a thing a map can be. */
export function kindOfThing(world: World, thing: LinkThing): 'country' | 'city' | 'area' | null {
  if ('entity' in thing) {
    const e = world.get('entity', thing.entity);
    return !e ? null : e.type_id === 'polity' || e.type_id === 'faction' ? 'country' : e.type_id === 'settlement' ? 'city' : null;
  }
  const f = world.get('feature', thing.feature), layer = f ? world.get('layer', f.layer_id) : undefined;
  return layer?.kind === 'area' ? 'area' : null;
}

/**
 * Why a map cannot be linked that way (null: it can). `closer` is null for a map not made yet (a flat map about
 * to be created for a thing).
 */
export function linkProblem(world: World, closer: MapSpaceRow | null, onId: string, link: MapLink): string | null {
  const on = world.get('map_space', onId);
  if (!on) return 'That map no longer exists.';
  if (closer) {
    if (closer.id === on.id) return 'A map cannot be linked to itself.';
    // (No rings: the wider map must not itself stand under this one.)
    for (let up: MapSpaceRow | undefined = on, n = 0; up && n < 100; n++) {
      if (up.id === closer.id) return `“${on.name}” is itself linked under “${closer.name}”.`;
      up = up.parent_space_id ? world.get('map_space', up.parent_space_id) : undefined;
    }
    if (!linkKindsFor(closer, on).includes(link.kind)) return `“${closer.name}” cannot be ${LINK_KIND_NAMES[link.kind]} on “${on.name}”.`;
  } else if (mapSort(on) !== 'planet' && mapSort(on) !== 'flat') return `“${on.name}” has no countries, cities or areas.`;
  if (link.kind === 'country' || link.kind === 'city') {
    const e = link.entity ? world.get('entity', link.entity) : undefined;
    if (!e) return link.kind === 'city' ? 'That city no longer exists.' : 'That country no longer exists.';
    if (kindOfThing(world, { entity: e.id }) !== link.kind) return `“${e.name}” is not ${LINK_KIND_NAMES[link.kind]}.`;
  } else if (link.kind === 'area') {
    const f = link.feature ? world.get('feature', link.feature) : undefined, layer = f ? world.get('layer', f.layer_id) : undefined;
    if (!f || !layer) return 'That area no longer exists.';
    if (layer.kind !== 'area') return `“${f.name}” is not an area.`;
    if (layer.space_id !== on.id) return `“${f.name}” is not drawn on “${on.name}”.`;
  } else return 'That kind of link is not made here.';
  return null;
}

/** The link written on the closer map's row, within a change being made. */
export function writeLink(tx: Tx, spaceId: string, onId: string | null, link: MapLink | null): void {
  const sp = tx.world.get('map_space', spaceId)!;
  const settings = { ...worldSettings(sp) };
  if (link) settings.link = link; else delete settings.link;
  tx.update('map_space', { ...sp, parent_space_id: link ? onId : null, settings: JSON.stringify(settings) });
}

/** Only what a link of its kind holds (nothing else is kept). */
const tidy = (link: MapLink): MapLink => (link.kind === 'area' ? { kind: 'area', feature: link.feature } : link.kind === 'country' || link.kind === 'city' ? { kind: link.kind, entity: link.entity } : { kind: link.kind, body: link.body });

/** Link a map: "this map is ⟨the thing⟩ on ⟨that map⟩". A link it had before is replaced. */
export function linkMap(world: World, o: { spaceId: string; on: string; link: MapLink }): CommandResult<true> {
  const sp = world.get('map_space', o.spaceId);
  if (!sp) throw new Error('That map no longer exists.');
  const problem = linkProblem(world, sp, o.on, o.link);
  if (problem) throw new Error(problem);
  const on = world.get('map_space', o.on)!, thing = linkThing(world, o.link);
  return run(world, `Link "${sp.name}" as ${thing ? `"${thing.name}"` : LINK_KIND_NAMES[o.link.kind]} on "${on.name}"`, (tx) => { writeLink(tx, sp.id, on.id, tidy(o.link)); return true as const; });
}

/**
 * Link a map as a country or city that does not exist yet: it is made by its name (and stands in the project's lists
 * at once; placed on the wider map when the user wishes) and the map linked to it, in one step. Returns the new thing.
 */
export function linkMapToNew(world: World, o: { spaceId: string; on: string; kind: 'country' | 'city'; name: string }): CommandResult<string> {
  const sp = world.get('map_space', o.spaceId), on = world.get('map_space', o.on);
  if (!sp || !on) throw new Error('That map no longer exists.');
  const name = o.name.trim();
  if (!name) throw new Error(o.kind === 'city' ? 'Give the city a name.' : 'Give the country a name.');
  if (!linkKindsFor(sp, on).includes(o.kind)) throw new Error(`“${sp.name}” cannot be ${LINK_KIND_NAMES[o.kind]} on “${on.name}”.`);
  const ring = linkProblem(world, sp, on.id, { kind: 'area' });
  if (ring && !ring.startsWith('That area')) throw new Error(ring);
  return run(world, `Link "${sp.name}" as "${name}", ${LINK_KIND_NAMES[o.kind]} new on "${on.name}"`, (tx) => {
    const entity = insertEntity(tx, { type_id: o.kind === 'city' ? 'settlement' : 'polity', name, ...(o.kind === 'city' ? { color: '#f4efe6' } : {}) });
    writeLink(tx, sp.id, on.id, { kind: o.kind, entity });
    return entity;
  });
}

/** Take a map's link away: both maps and the thing stay as they are. */
export function unlinkMap(world: World, spaceId: string): CommandResult<true> {
  const sp = world.get('map_space', spaceId);
  if (!sp) throw new Error('That map no longer exists.');
  return run(world, `Unlink "${sp.name}"`, (tx) => { writeLink(tx, sp.id, null, null); return true as const; });
}
