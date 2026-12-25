// Saved views in the interface (D656, D682): what is looked at now kept under a name, gone back to, made a shot of. The views
// themselves are the project's (domain/views.ts). Not in Plan, whose notes keep places of their own.
import type { Instant } from '../core-time/index.ts';
import { UNSORTED } from '../domain/chapters.ts';
import { showLayers } from '../domain/map-ops.ts';
import { keepView, removeView, savedView, type SavedView } from '../domain/views.ts';
import { lonLatToVec } from '../geo-kernel/vec.ts';
import { posterCamera } from '../presentation/poster.ts';
import { cameraAt } from '../presentation/sequence.ts';
import { GLOBE_FILL, type Camera } from '../render-engine/camera.ts';
import { MAIN_BRANCH } from '../world-model/schema.ts';
import { newId } from '../world-model/world.ts';
import { calendarSaid } from './calendar-now.ts';
import { chapterName, chapterNow, enterChapter } from './chapter.ts';
import { globeLooksAt, globeOpensAt, globeViewNow } from './globe-state.ts';
import { opened } from './kept-choice.ts';
import type { PictureOf } from './map-pictures.tsx';
import type { ViewId } from './map-views.ts';
import { planning } from './plan/turn.ts';
import { createShot, dateInView, openShot, settingsOf } from './shot-actions.ts';
import { isPage, PAGES, presents, STUDIOS, studioOf, type Page } from './shell/studios.ts';
import { store, type MenuItem, type Selection, type StarMode } from './store.ts';
import { nameOfThing } from './things.ts';

type Now = Omit<SavedView, 'id' | 'name' | 'made'>;

/** How high a globe's camera is (km), over which place, and half of how wide it sees (a tangent). */
function overGlobe(globe: unknown): { lon: number; lat: number; alt: number; half: number } | null {
  // (D1170) Of another world than the map's own, or of a solar system: over no place of the map.
  const at = globe as { pos?: number[]; fov?: number; of?: { home?: boolean } } | null, g = at?.of && !at.of.home ? null : at, p = g?.pos, r = p ? Math.hypot(p[0], p[1], p[2]) : 0;
  return p && r > 0 ? { lon: (Math.atan2(p[1], p[0]) * 180) / Math.PI, lat: (Math.asin(p[2] / r) * 180) / Math.PI, alt: Math.max(1, r - 6371), half: Math.tan(((g!.fov ?? 58) * Math.PI) / 360) } : null;
}
/** The map's own camera over the place the globe is seen from, about as close (as the globe opens over the map's place). */
function underGlobe(c: Camera, globe: unknown): Camera {
  const at = c.projection === 'flat' ? null : overGlobe(globe), { meridian: _held, ...rest } = c;
  return at ? { ...rest, lon: at.lon, lat: at.lat, zoom: Math.max(0, Math.min(8, 0.5 + Math.log2(16500 / at.alt))) } : { ...c };
}

/** What is looked at now, as a view keeps it (null: no map is open). */
export function viewNow(): Now | null {
  const s = store, w = s.world;
  if (!w?.get('map_space', s.spaceId)) return null;
  const page = s.pageNow(), st = s.mode === 'present' ? settingsOf(w.get('sequence', s.shotId ?? '')) : null, space = st && w.get('map_space', st.spaceId) ? st.spaceId : s.spaceId, [W, H] = st ? [st.width, st.height] : s.mapSize;
  const seen = presents(page) ? undefined : s.viewNow(), globe = seen === 'globe' ? globeViewNow() : null, chosen = opened(w, s.selection), chapter = chapterNow();
  return {
    page, space, t: dateInView(), branch: st?.branch ?? s.branch, size: [W, H], camera: st ? cameraAt(st, s.shotFrame) : globe ? underGlobe(s.camera, globe) : { ...s.camera },
    ...(s.onStarMap && s.mode === 'world' ? { star: s.starMode } : {}), ...(seen ? { seen } : {}), ...(globe ? { globe } : {}), layers: Object.fromEntries(w.rows('layer').filter((l) => l.space_id === space).map((l) => [l.id, !!l.visible])),
    ...(chapter ? { chapter } : {}), years: [s.timeline.start, s.timeline.end], ...(chosen ? { chosen } : {}), ...(st ? { shot: s.shotId!, frame: s.shotFrame } : {}),
  };
}

/** What it is called until the user says otherwise: what is chosen, the chapter, the country in the middle of the map, the map. */
function nameNow(now: Now): string {
  // (D1170) The globe at another world of its solar system: that world's name.
  const world = now.globe ? globeLooksAt() : null;
  if (world) return world;
  const s = store, w = s.world!, sel = now.chosen as Selection | undefined, own = sel && sel.kind !== 'change' ? nameOfThing(sel) : '';
  if (own && own !== 'an area') return own[0].toUpperCase() + own.slice(1);
  if (now.chapter && now.chapter !== UNSORTED) return chapterName(now.chapter);
  const layer = w.get('layer', s.layerId ?? ''), c = now.camera, near = c.projection !== 'flat' && c.projection !== 'starPlane' && c.zoom > 1 && layer?.space_id === now.space && layer.kind === 'partition';
  const holder = near ? s.engine?.valueAtPoint(now.space, layer.id, lonLatToVec(c.lon, c.lat), now.t) : null;
  return (holder && w.get('entity', holder)?.name) || w.get('map_space', now.space)!.name;
}

/** "Save this view…": what is looked at as it is asked, under the name given. */
export async function saveViewAsked(): Promise<void> {
  const now = viewNow();
  if (!now) return;
  const name = (await store.askText('Save this view', 'Its name', nameNow(now), 'Save'))?.trim();
  if (!name || !store.world?.get('map_space', now.space)) return;
  const id = newId('view');
  // (Said only where its row is not seen to come.)
  if (store.execute((w) => keepView(w, { ...now, id, name, made: Date.now() }))) setTimeout(() => { if (!document.querySelector('[data-testid^="view-row-"]')?.getClientRects().length) store.result(`Saved the view “${name}”.`, store.onStarMap ? undefined : { label: 'Show it', run: showViews }); }, 60);
}
/** The list they stand in, open. */
export function showViews(): void {
  if (store.collapsed.includes('maps:views')) store.toggleCollapsed('maps:views');
  store.openList('maps');
  setTimeout(() => document.querySelector('[data-testid^="view-row-"]')?.scrollIntoView({ block: 'nearest' }), 60);
}

/** Back to a saved view: its map, date, place, room, chapter and layers, and what was chosen, as far as they are still there. */
export function openView(id: string): void {
  const s = store, w = s.world, v = w && savedView(w, id);
  if (!w || !v) return;
  // (In Plan: its map, place and date, no more. The room, the layers and what is chosen are Work's.)
  if (planning()) {
    if (v.space !== s.spaceId) s.openMap(v.space);
    s.setTime(v.t); s.setCamera(fitted(v));
    return;
  }
  const page: Page = isPage(v.page) ? v.page : 'history', shot = v.shot && w.get('sequence', v.shot) ? v.shot : null, present = presents(page) && !!shot, room = presents(page) && v.shot && !shot ? 'history' : page;
  s.visit({ page: room, space: v.space, branch: w.get('branch', v.branch) ? v.branch : MAIN_BRANCH, shot, selection: opened(w, (v.chosen as Selection | undefined) ?? null), multi: null, time: v.t, camera: present ? null : fitted(v) }, () => {
    if (s.historyPlay.on) s.set({ historyPlay: { ...s.historyPlay, on: false } });
    enterChapter(v.chapter && (v.chapter === UNSORTED || w.get('event_group', v.chapter)) ? v.chapter : null);
    if (v.star && s.onStarMap && !presents(room) && v.star !== s.starMode) s.setStarMode(v.star as StarMode);
    if (v.years) s.set({ timeline: { start: v.years[0], end: v.years[1] } });
    if (v.seen && !presents(room)) {
      if (v.seen !== s.viewNow() && s.viewsNow().some((x) => x.id === v.seen && !x.disabled)) s.chooseView(v.seen as ViewId);
      if (v.globe && s.viewNow() === 'globe') globeOpensAt(v.globe);
    }
    layersOf(v);
  });
  if (present) s.set({ shotFrame: v.frame ?? 0, presentCamera: null }); else settle(v, 30);
}
/** Its camera for the map as large as it is now: in a window of another shape the whole of what was seen is in view. */
function fitted(v: SavedView): Camera {
  const [W, H] = store.mapSize;
  return (v.size[0] === W && v.size[1] === H) || store.world?.get('map_space', v.space)?.kind === 'space' ? v.camera : posterCamera(v.camera, v.size, [W, H]);
}
/** (How large the map of another room is, is known once it is drawn: fitted to it then, unless the map was moved meanwhile.) */
function settle(v: SavedView, frames: number, set = store.cameras.get(store.cameraKey())): void {
  requestAnimationFrame(() => {
    const s = store;
    if (s.spaceId !== v.space || s.cameras.get(s.cameraKey()) !== set) return;
    const c = fitted(v);
    if (set && c.zoom !== set.zoom) { s.setCamera(c); set = c; }
    if (frames > 0) settle(v, frames - 1, set);
  });
}
/** The map's layers shown and hidden as they were: they are the project's own, so it is a step of Undo, and it is said. */
function layersOf(v: SavedView): void {
  const w = store.world!, other = Object.entries(v.layers ?? {}).flatMap(([id, on]) => { const l = w.get('layer', id); return l && !!l.visible !== on ? [{ id, on, name: l.name }] : []; });
  if (!other.length || !store.execute((wd) => showLayers(wd, Object.fromEntries(other.map((x) => [x.id, x.on])), `Show the layers as in “${v.name}”`))) return;
  store.toast(other.length === 1 ? `The layer “${other[0].name}” is ${other[0].on ? 'shown' : 'hidden'}, as in this view.` : `${other.length} layers are shown or hidden, as in this view.`, 'info', { label: 'Undo', run: () => void store.undo() });
}

/** A shot of a saved view: its map, place, date and layers, open in Presentation. */
export function shotOfView(id: string): void {
  const w = store.world, v = w && savedView(w, id);
  if (!w || !v) return;
  const all = w.rows('layer').filter((l) => l.space_id === v.space), shown = (l: typeof all[number]) => v.layers?.[l.id] ?? !!l.visible;
  const made = createShot({ name: v.name, space: v.space, at: v.t, branch: w.get('branch', v.branch) ? v.branch : MAIN_BRANCH, camera: v.camera, ...(all.some((l) => shown(l) !== !!l.visible) ? { layers: all.filter(shown).map((l) => l.id) } : {}) });
  if (made) openShot(made);
}

export async function renameViewAsked(id: string): Promise<void> {
  const v = store.world && savedView(store.world, id), name = v && (await store.askText('Rename the view', 'Its name', v.name, 'Rename'));
  if (name) renameView(id, name);
}
export function renameView(id: string, to: string): void {
  const v = store.world && savedView(store.world, id), name = to.trim();
  if (v && name && name !== v.name) store.execute((w) => keepView(w, { ...v, name }));
}
/** What is done to a saved view, for its right-click menu. */
export function viewItems(id: string): MenuItem[] {
  const w = store.world, v = w && savedView(w, id);
  if (!v) return [];
  return [
    { label: 'Go there', testId: 'view-go', run: () => openView(id) },
    { label: 'Make a shot of it', testId: 'view-shot', run: () => shotOfView(id) },
    'divider',
    { label: 'Rename…', testId: 'view-rename', run: () => void renameViewAsked(id) },
    { label: 'Save it anew, as you look now', testId: 'view-again', disabled: !viewNow(), run: () => { const now = viewNow(); if (now) store.execute((wd) => keepView(wd, { ...now, id, name: v.name, made: v.made })); } },
    'divider',
    { label: 'Delete', danger: true, testId: 'view-delete', run: () => { store.execute((wd) => removeView(wd, id)); if (!savedView(store.world!, id)) store.result(`Deleted the view “${v.name}”. Undo brings it back.`); } },
  ];
}

/** Its date, in its map's own calendar. */
export const viewDate = (v: { space: string; t: Instant }): string => calendarSaid(store.world?.get('map_space', v.space)).format(v.t, 'day');
/** Its date and room, and its map where the project has several. */
export function viewSays(v: SavedView): string {
  const w = store.world!, room = isPage(v.page) ? STUDIOS.find((x) => x.id === studioOf(v.page as Page))?.name ?? PAGES[0].name : '';
  return [viewDate(v), room, w.rows('map_space').length > 1 ? w.get('map_space', v.space)?.name : ''].filter(Boolean).join(' · ');
}
/** Its small picture: the map there as it is now. */
export function pictureOfView(v: SavedView): PictureOf {
  const { space, t, branch, seen, size } = v, at = v.globe ? overGlobe(v.globe) : null;
  // (Of the globe: the round map, its edge where it was from far away, and as large in the middle from close by. The pictures are 16 by 9.)
  if (at) {
    const edge = 6371 / Math.sqrt(at.alt * (at.alt + 2 * 6371)), near = Math.max(0, Math.min(1, Math.log(6000 / at.alt) / Math.log(6000 / 800))), wide = edge ** (1 - near) * (6371 / at.alt) ** near;
    return { space, t, branch, seen: 'terrain', camera: { projection: 'globe', lon: at.lon, lat: at.lat, rotation: 0, zoom: Math.log2((wide * (16 / 9)) / 2 / at.half / GLOBE_FILL) }, fit: true };
  }
  return { space, t, branch, camera: v.camera, size, ...(seen ? { seen } : {}) };
}
