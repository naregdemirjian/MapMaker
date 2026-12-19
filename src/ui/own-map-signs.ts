// (D618, views-39) Where the signs of places with maps of their own stand (no drawing, no store: tested in Node).
import { linkOf, linkThing, mapSort, mapsOn, type LinkThing } from '../domain/links.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import type { World } from '../world-model/world.ts';

/** A sign on the map: where it stands (the view's pixels), the place's name and its maps there. */
export interface OwnMapSign { key: string; x: number; y: number; name: string; thing: LinkThing; maps: MapSpaceRow[] }

/**
 * The signs of a map viewed: one for each city, country and area that has maps linked to it there, at its dot, its
 * name or its middle as last drawn (a place not drawn now has none). `at` gives a place's spot in the view's pixels.
 */
export function ownMapSigns(world: World, spaceId: string, at: {
  city: (entity: string) => [number, number] | null;
  country: (entity: string) => [number, number] | null;
  area: (feature: string) => [number, number] | null;
}): OwnMapSign[] {
  const by = new Map<string, OwnMapSign>();
  for (const sp of mapsOn(world, spaceId)) {
    const l = linkOf(world, sp), thing = l ? linkThing(world, l.link) : null;
    if (!l || !thing) continue;
    const kind = l.link.kind;
    const spot = kind === 'city' && thing.entity ? at.city(thing.entity) : kind === 'country' && thing.entity ? at.country(thing.entity) : kind === 'area' && thing.feature ? at.area(thing.feature) : null;
    if (!spot) continue;
    const key = `${kind}:${thing.entity ?? thing.feature}`;
    const had = by.get(key);
    if (had) had.maps.push(sp);
    else by.set(key, { key, x: spot[0], y: spot[1], name: thing.name, thing: thing.entity ? { entity: thing.entity } : { feature: thing.feature! }, maps: [sp] });
  }
  return [...by.values()];
}

/** Whether a map viewed can have places with maps of their own (a planet or a flat map). */
export function placesCanHaveMaps(space: MapSpaceRow | null | undefined): boolean {
  return !!space && (mapSort(space) === 'planet' || mapSort(space) === 'flat');
}

