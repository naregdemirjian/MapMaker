// (D618, views-39, views-100) Places with a map of their own, on the map: a small sign beside each (turned off in What
// the map shows), a double-click on the place opening its map; and a map dragged from the Maps list onto a city, a
// country or an area of the map viewed, linked as that place there.
import { store, type MenuItem } from './store.ts';
import { linkOf, linkTo, linkMap, kindOfThing, mapsOn, LINK_KIND_NAMES, type LinkThing } from '../domain/links.ts';
import { ownMapSigns, placesCanHaveMaps, type OwnMapSign } from './own-map-signs.ts';
export { ownMapSigns, placesCanHaveMaps, type OwnMapSign };
import { lonLatToScreen, screenToLonLat, type View } from '../render-engine/camera.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { openMenu } from './components/ContextMenu.tsx';

/** The data type a Maps list row carries while it is dragged (its map's id). */
export const MAP_DRAG_TYPE = 'application/x-mapmaker-map';

/** The maps a place has on the map viewed. */
export function ownMapsHere(thing: LinkThing): MapSpaceRow[] {
  const w = store.world;
  if (!w) return [];
  return mapsOn(w, store.spaceId).filter((sp) => {
    const l = linkOf(w, sp);
    if (!l) return false;
    return 'entity' in thing ? l.link.entity === thing.entity && (l.link.kind === 'city' || l.link.kind === 'country') : 'feature' in thing && l.link.kind === 'area' && l.link.feature === thing.feature;
  });
}

/** A place's map opened (with the way back to this one); several: a small menu of them at the pointer. */
export function openOwnMap(maps: MapSpaceRow[], at?: { clientX: number; clientY: number }): boolean {
  if (!maps.length) return false;
  const s = store, from = s.spaceId, fromName = s.world?.get('map_space', from)?.name ?? 'the map before';
  const go = (id: string) => { s.openMap(id); s.set({ linkBack: { to: from, from: id, name: fromName } }); };
  if (maps.length === 1 || !at) { go(maps[0].id); return true; }
  openMenu({ clientX: at.clientX, clientY: at.clientY, preventDefault: () => undefined }, maps.map((m): MenuItem => ({ label: `Open ${m.name}`, run: () => go(m.id), testId: `own-map-open-${m.name}` })), 'Its maps');
  return true;
}

/** The city, country or area at a point of the view (a city's dot first, then an area drawn there, then the land's country). */
export function placeAt(view: View, p: [number, number]): { thing: LinkThing; name: string } | null {
  const s = store, w = s.world, e = s.engine;
  if (!w || !e) return null;
  const city = s.renderer.lastCities.find((c) => { const q = lonLatToScreen(view, c.lon, c.lat); return !!q && Math.hypot(q[0] - p[0], q[1] - p[1]) <= 11; });
  if (city && w.get('entity', city.entity)) return { thing: { entity: city.entity }, name: city.name };
  const area = s.renderer.lastFeatures.find((f) => f.kind === 'area' && Math.hypot(f.x - p[0], f.y - p[1]) <= Math.max(10, f.r));
  if (area && w.get('feature', area.id)) return { thing: { feature: area.id }, name: w.get('feature', area.id)!.name };
  const ll = screenToLonLat(view, p[0], p[1]);
  if (!ll) return null;
  for (const layer of w.all('layer').filter((l) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).sort((a, b) => b.sort_order - a.sort_order)) {
    const owner = e.valueAtPoint(s.spaceId, layer.id, lonLatToVec(ll[0], ll[1]), s.time);
    const ent = owner ? w.get('entity', owner) : undefined;
    if (ent) return { thing: { entity: ent.id }, name: ent.name };
  }
  return null;
}

/**
 * (views-100) A map dropped on a place of the map viewed: linked as that place there, at once (one step of Undo,
 * offered in the message). A refusal (the map itself, a ring of links) is said.
 */
export function linkDropped(mapId: string, place: { thing: LinkThing; name: string }): boolean {
  const s = store, w = s.world, on = w?.get('map_space', s.spaceId), sp = w?.get('map_space', mapId);
  if (!w || !on || !sp) return false;
  if (sp.id === on.id) { s.toast('A map cannot be linked to itself.', 'refusal'); return false; }
  const kind = kindOfThing(w, place.thing, on);
  if (!kind) { s.toast(`${place.name} cannot have a map of its own.`, 'refusal'); return false; }
  const ok = s.execute((wd) => linkMap(wd, { spaceId: sp.id, on: on.id, link: linkTo(kind, place.thing) }));
  if (!ok) return false;
  s.result(`“${sp.name}” is now ${LINK_KIND_NAMES[kind]} on ${on.name}: ${place.name}. A double-click on it there opens it.`, { label: 'Undo', run: () => s.undo() });
  return true;
}
