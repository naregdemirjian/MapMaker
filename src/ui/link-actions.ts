// Links between maps (D441), what the interface does with them: open the wider map at the thing, take the thing in
// hand to place it there, the right-click menu of a thing. No drawing here (the panels are in components/Links.tsx).
import { store, type MenuItem } from './store.ts';
import { goToResult } from './components/Search.tsx';
import { statusItem } from './status.tsx';
import { diaryItem } from './diary.ts';
import { linkOf, linkThing, mapsOfThing, kindOfThing, mapSort, unlinkMap, renameMap, linkJoin, LINK_KIND_NAMES, type LinkThing } from '../domain/links.ts';
import { deleteMap, copyMap, mapHoldings } from '../domain/map-ops.ts';
import type { MapSpaceRow } from '../world-model/schema.ts';
import { spaceScene } from '../space/scene.ts';
import { cameraToBody } from '../space/space-view.ts';
import { spaceSettingsOf } from '../world-model/world-settings.ts';

/** The map a thing is asked about: an area's own map; for a country or city (the whole project's) the map viewed. */
export function mapOfThing(thing: LinkThing): MapSpaceRow | null {
  const w = store.world;
  if (!w) return null;
  if ('feature' in thing) {
    const f = w.get('feature', thing.feature), layer = f ? w.get('layer', f.layer_id) : undefined;
    return layer ? w.get('map_space', layer.space_id) ?? null : null;
  }
  const sp = w.get('map_space', store.spaceId);
  // (D442) A planet, a moon, a star or a star system: of the space map viewed.
  if ('body' in thing) return sp && mapSort(sp) !== 'planet' && mapSort(sp) !== 'flat' ? sp : null;
  return sp && (mapSort(sp) === 'planet' || mapSort(sp) === 'flat') ? sp : null;
}

/**
 * Whether a linked map's thing is on the wider map: a city placed there (at any date), a country with land at the
 * date viewed, an area drawn. Null: no link, or the thing is gone.
 */
export function thingOnMap(closer: MapSpaceRow): boolean | null {
  const w = store.world, e = store.engine;
  const l = w ? linkOf(w, closer) : null, thing = l && w ? linkThing(w, l.link) : null;
  if (!w || !e || !l || !thing) return null;
  // (An area is drawn there; a space map's thing is there by itself.)
  if (thing.feature || thing.body !== undefined || l.link.kind === 'part') return true;
  if (l.link.kind === 'city') return e.characterTrack(l.on.id, thing.entity!).some((x) => !x.off);
  for (const layer of w.all('layer')) {
    if (layer.space_id !== l.on.id || layer.kind !== 'partition') continue;
    for (const [, st] of e.partitionState(l.on.id, layer.id, store.time)) if (st.value === thing.entity) return true;
  }
  return false;
}

/** Open the wider map of a linked map, at the thing this map is there (chosen, and brought into view). */
export function openThingOf(closerId: string): void {
  const s = store, w = s.world;
  const l = w ? linkOf(w, w.get('map_space', closerId)) : null;
  if (!w || !l) return;
  s.openMap(l.on.id);
  s.set({ linkBack: { to: l.on.id, from: closerId, name: w.get('map_space', closerId)?.name ?? 'the map before' } });
  const thing = linkThing(w, l.link);
  if (thing?.entity) goToResult({ kind: 'entity', id: thing.entity, title: thing.name, what: '', context: '', score: 0 });
  else if (thing?.feature) goToResult({ kind: 'feature', id: thing.feature, title: thing.name, what: '', context: '', score: 0 });
  else if (thing?.body !== undefined) {
    // (D442) A planet, a star or a star system: chosen on the map (not its globe) and the view brought to it, as from
    // the search box (D215).
    s.leaveGlobe();
    s.set({ selection: { kind: 'star', id: thing.body }, mode: 'world', tool: 'select' });
    const st = spaceScene(s.seenSpace(l.on), s.time).cat?.byId.get(thing.body);
    if (st) s.setCamera(cameraToBody(s.camera, st));
  }
}

/** Open the wider map with the thing in hand, to put it there: a city by a click, a country by drawing its land. */
export function placeThingOf(closerId: string): void {
  const s = store, w = s.world;
  const l = w ? linkOf(w, w.get('map_space', closerId)) : null, thing = l && w ? linkThing(w, l.link) : null;
  if (!w || !l || !thing?.entity) return;
  s.openMap(l.on.id);
  // (Countries and cities are drawn on in History.)
  if (s.pageNow() !== 'history') s.setPage('history');
  s.leaveGlobe();
  if (l.link.kind === 'city') {
    s.set({ selection: { kind: 'entity', id: thing.entity }, placeValue: thing.entity, tool: 'place' });
    // (D499, feedback-16) Said for as long as the app waits for that click.
    const id = thing.entity;
    s.toast(`Click the map where ${thing.name} is.`, 'info', undefined, { while: () => store.tool === 'place' && store.placeValue === id });
  } else {
    s.set({ selection: { kind: 'entity', id: thing.entity }, paintValue: thing.entity, tool: 'lasso' });
    const id = thing.entity;
    s.toast(`Draw round the land of ${thing.name}.`, 'info', undefined, { while: () => store.tool === 'lasso' && store.paintValue === id && !store.pending });
  }
}

/** The right-click menu of one country or city (D441): its maps, a new map of it, a map linked to it. */
export function thingMenuItems(thing: LinkThing): MenuItem[] {
  const w = store.world, on = mapOfThing(thing);
  if (!w || !on || !kindOfThing(w, thing, on)) return [];
  const maps = mapsOfThing(w, thing, on.id);
  return [
    'divider',
    // (D551, views-99) Four at most in the menu; past four, the rest are named in its Properties, one click on.
    ...maps.slice(0, 4).map((m): MenuItem => ({ label: `Open its map: ${m.name}`, run: () => store.openMap(m.id), testId: `menu-thing-map-${m.name}` })),
    ...(maps.length > 4 ? [{ label: `Its other ${maps.length - 4} maps…`, run: () => { store.set({ selection: 'entity' in thing ? { kind: 'entity', id: thing.entity } : 'feature' in thing ? { kind: 'feature', id: thing.feature } : store.selection }); store.openPanel('properties'); }, testId: 'menu-thing-map-more' } as MenuItem] : []),
    { label: 'Create a map of it…', run: () => store.askLink({ mode: 'create', thing, on: on.id }), testId: 'menu-thing-map-create' },
    { label: 'Link a map to it…', run: () => store.askLink({ mode: 'attach', thing, on: on.id }), testId: 'menu-thing-map-attach' },
  ];
}

// ---------------------------------------------------------------- a map's own menu (D450, D451)

/** A map under a new name, asked for. */
export async function renameMapAsked(spaceId: string): Promise<void> {
  const sp = store.world?.get('map_space', spaceId);
  if (!sp) return;
  const name = (await store.askText('Rename map', 'The map\'s name', sp.name, 'Rename'))?.trim();
  if (name && name !== sp.name) store.execute((w) => renameMap(w, spaceId, name));
}

/** A copy of a map with all that is on it, opened. */
export function copyMapNow(spaceId: string): void {
  const s = store, from = s.spaceId === spaceId ? s.camera : null, id = s.execute((w) => copyMap(w, spaceId));
  if (!id) return;
  s.openMap(id);
  s.showMap();
  // (journeys-23) The copy opens where its map was seen, not zoomed out to the whole world.
  if (from) s.setCamera({ ...from });
  s.result(`“${s.world!.get('map_space', id)!.name}” is a copy with everything on it; the two change apart from now on.`);
}

/**
 * A map deleted with all that is on it. Not asked twice: what went is said, and Undo brings it back whole. Where it
 * was the map open, another is shown (the map it was linked to, or the first); with none left, the gallery.
 */
export function deleteMapNow(spaceId: string): void {
  const s = store, w = s.world, sp = w?.get('map_space', spaceId);
  if (!w || !sp) return;
  const had = mapHoldings(w, spaceId), open = s.spaceId === spaceId;
  const next = open ? linkOf(w, sp)?.on ?? w.all('map_space').filter((m) => m.id !== spaceId).sort((a, b) => a.sort_order - b.sort_order)[0] : null;
  if (next) s.openMap(next.id);
  if (!s.execute((wd) => deleteMap(wd, spaceId))) return;
  if (open && !next) { s.validateSelection(); s.leaveGlobe(); s.openGallery(); }
  const parts = [had.changes ? `${had.changes.toLocaleString()} change${had.changes === 1 ? '' : 's'} of history` : '', had.things ? `${had.things.toLocaleString()} thing${had.things === 1 ? '' : 's'} drawn` : '', had.shots ? `${had.shots} shot${had.shots === 1 ? '' : 's'}` : ''].filter(Boolean);
  // (D551, views-103) Undo on the note itself.
  s.result(`“${sp.name}” is deleted${parts.length ? `, with its ${parts.join(', ')}` : ''}.`, { label: 'Undo', run: () => s.undo() });
}

/** (D551, views-90) What a linked map is, in words: "Karakorum, a city on Earth". */
export function linkPlaceText(w: NonNullable<typeof store.world>, sp: MapSpaceRow): string {
  const l = linkOf(w, sp);
  if (!l) return '';
  const thing = linkThing(w, l.link);
  const what = l.link.kind === 'part' ? 'a place of its own in' : `${LINK_KIND_NAMES[l.link.kind]} ${linkJoin(l.link.kind)}`;
  return `${thing?.name ? `${thing.name}, ` : !thing ? 'something no longer there, ' : ''}${what} ${l.on.name}`;
}

/** The right-click menu of a map in the Maps list: open, rename, copy; its link; delete. */
export function mapMenuItems(spaceId: string): MenuItem[] {
  const s = store, w = s.world, sp = w?.get('map_space', spaceId);
  if (!w || !sp) return [];
  const l = linkOf(w, sp), others = w.all('map_space').length > 1;
  return [
    // (D530, mapstudio-38) Not on the menu of the map open already.
    ...(spaceId === s.spaceId ? [] : [{ label: 'Open', run: () => { s.openMap(spaceId); s.showMap(); }, testId: 'map-menu-open' } as MenuItem]),
    { label: 'Rename…', run: () => void renameMapAsked(spaceId), testId: 'map-menu-rename' },
    { label: 'Make a copy', run: () => copyMapNow(spaceId), testId: 'map-menu-copy' },
    statusItem('map', [spaceId]),
    diaryItem({ kind: 'map', id: spaceId }),
    'divider',
    // (D551, views-90, views-34) The place in the same words as the crumb and Properties; linking by one name.
    { heading: l ? linkPlaceText(w, sp) : 'Not linked' },
    { label: l ? 'Change the link…' : 'Link this map to another…', run: () => s.askLink({ mode: 'map', spaceId }), disabled: !others, why: others ? undefined : 'There is no other map in this project yet', testId: 'map-menu-link' },
    ...(l ? [
      // (D551, views-91) Where it opens, said.
      { label: `Open ${l.on.name}${linkThing(w, l.link)?.name ? ` at ${linkThing(w, l.link)!.name}` : ''}`, run: () => openThingOf(spaceId), testId: 'map-menu-open-wider' } as MenuItem,
      { label: 'Unlink', run: () => { s.execute((wd) => unlinkMap(wd, spaceId)); }, testId: 'map-menu-unlink' } as MenuItem,
    ] : []),
    // (D551, views-81) "New map…" is not about this map: + Map and Map › New map… have it.
    'divider',
    { label: `Delete “${sp.name}”`, danger: true, run: () => deleteMapNow(spaceId), testId: 'map-menu-delete' },
  ];
}
