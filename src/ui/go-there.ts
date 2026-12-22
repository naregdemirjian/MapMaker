// (D537, history-47, history-49) "Show on the map": a country, city, character, area or event chosen, the date brought
// to one when it is there (a country holding no land at the date viewed: its first date with land), and the map
// moved to it. A double-click on a list's row does it, and the right-click menus offer it. (D681) And going to what was found.
import { store } from './store.ts';
import { compare, fromStore } from '../core-time/index.ts';
import { isFeatureKind } from '../render-engine/feature-style.ts';
import { landBox, eventsBox, cameraOn } from './event-places.ts';
import { countryChangeTimes } from './country-changes.ts';
import { chapterToShow } from './chapter.ts';
import { planning } from './plan/turn.ts';

function frame(box: ReturnType<typeof landBox>): void {
  if (!box) return;
  const cam = cameraOn(store.camera, box, store.mapSize[0], store.mapSize[1], 0.75);
  if (cam) store.jumpCamera(cam);
}

export function showOnMap(kind: 'entity' | 'event' | 'feature', id: string): void {
  const s = store, w = s.world, e = s.engine;
  if (!w || !e) return;
  if (kind === 'event') {
    const ev = w.get('event', id);
    if (!ev) return;
    s.set({ selection: { kind: 'event', id }, multi: null });
    chapterToShow(id);
    s.setTime(fromStore(ev.start_day, ev.start_ms));
    frame(eventsBox(w, e, [id], s.spaceId));
    return;
  }
  if (kind === 'feature') { goToResult({ kind: 'feature', id }); return; }
  const ent = w.get('entity', id);
  if (!ent) return;
  if (ent.type_id !== 'polity' && ent.type_id !== 'faction') { goToResult({ kind: 'entity', id }); return; }
  s.set({ selection: { kind: 'entity', id }, multi: null });
  if (!s.layerId) return;
  const ids = new Set([id]);
  let box = landBox(w, e, s.spaceId, s.layerId, s.time, ids);
  if (!box) {
    // (Not there on the date viewed: the date of its land nearest to it, the next first.)
    const times = countryChangeTimes(w, id);
    const order = [...times.filter((t) => compare(t, s.time) > 0), ...times.filter((t) => compare(t, s.time) <= 0).reverse()];
    for (const t of order) { const b = landBox(w, e, s.spaceId, s.layerId, t, ids); if (b) { s.setTime(t); box = b; break; } }
  }
  frame(box);
}

// ---- to something found, by its kind

interface Result { kind: string; id: string }
function presentResult(r: Result): void {
  const s = store, w = s.world!, e = s.engine!;
  const frameAt = (lon: number, lat: number) => {
    const cam = s.presentCamera ?? s.camera;
    s.set({ presentCamera: { ...cam, lon, lat, zoom: Math.max(cam.zoom, 2) }, playing: false });
  };
  if (r.kind === 'event') {
    s.set({ selection: { kind: 'event', id: r.id } });
    s.toast('Chosen: + Shot makes a shot of this event, from its first day to its last.');
    return;
  }
  if (r.kind === 'entity' || r.kind === 'relation') {
    const id = r.kind === 'entity' ? r.id : w.get('relation', r.id)?.a;
    const at = id ? e.charactersAt(s.spaceId, s.time).find((c) => c.entity === id) : undefined;
    if (at) frameAt(at.lon, at.lat);
    else if (id) s.toast('Not on this map at this frame’s date.');
    return;
  }
  if (r.kind === 'feature') {
    const f = w.get('feature', r.id);
    const shape = f ? e.featuresAt(f.layer_id, s.time).find((x) => x.feature === r.id)?.parts ?? null : null;
    if (!shape?.[0]?.length) { s.toast('Not on this map at this frame’s date.'); return; }
    let x = 0, y = 0, n = 0;
    for (const p of shape) for (let i = 0; i + 1 < p.length; i += 2) { x += p[i]; y += p[i + 1]; n++; }
    frameAt(((x / n + 540) % 360) - 180, y / n);
  }
}

/** Go to what was found: choose it, and bring the date and the view to where it can be seen. */
export function goToResult(r: Result): void {
  const s = store, w = s.world!, e = s.engine!;
  // (D528, present-30) On the Shots or Export page the search stays there: a place frames the preview, an event is
  // chosen (+ Shot then takes its dates); nothing sends the user out to the History page.
  if (r.kind === 'map') { if (s.world?.get('map_space', r.id)) { s.set({ mode: 'world' }); s.openMap(r.id); } return; }
  if (s.mode === 'present') { presentResult(r); return; }
  if (r.kind === 'entity') {
    s.set({ selection: { kind: 'entity', id: r.id }, mode: 'world' });
    const ent = w.get('entity', r.id);
    if (ent?.type_id === 'character' || ent?.type_id === 'settlement') {
      let at = e.charactersAt(s.spaceId, s.time).find((c) => c.entity === r.id);
      if (!at) {
        // Not on this map at this date: to its first place.
        const track = e.characterTrack(s.spaceId, r.id);
        const first = track.find((x) => !x.off);
        if (first) { if (first.t.day !== -Infinity) s.setTime(first.t); at = { entity: r.id, lon: first.lon, lat: first.lat, moving: false }; }
      }
      if (at) s.setCamera({ ...s.camera, lon: at.lon, lat: at.lat, zoom: Math.max(s.camera.zoom, 2) });
    }
    return;
  }
  if (r.kind === 'feature') {
    const f = w.get('feature', r.id);
    const layer = f ? w.get('layer', f.layer_id) : undefined;
    if (!f || !layer) return;
    if (layer.space_id !== s.spaceId) s.set({ spaceId: layer.space_id, layerId: w.all('layer').find((l) => l.space_id === layer.space_id && l.kind === 'partition')?.id ?? '' });
    let shape = e.featuresAt(f.layer_id, s.time).find((x) => x.feature === r.id)?.parts ?? null;
    if (!shape) {
      const first = e.featureHistory(r.id).find((x) => x.parts);
      if (first) { if (first.t.day !== -Infinity) s.setTime(first.t); shape = first.parts; }
    }
    s.set({ selection: { kind: 'feature', id: r.id }, mode: 'world' });
    if (shape?.[0]?.length) {
      let x = 0, y = 0, n = 0;
      for (const p of shape) for (let i = 0; i + 1 < p.length; i += 2) { x += p[i]; y += p[i + 1]; n++; }
      // (journeys-14, D553) Closed in on as well as brought to the middle.
      s.setCamera({ ...s.camera, lon: ((x / n + 540) % 360) - 180, lat: y / n, zoom: Math.max(s.camera.zoom, 3) });
    }
    return;
  }
  if (r.kind === 'event') {
    const ev = w.get('event', r.id);
    s.set({ selection: { kind: 'event', id: r.id }, mode: 'world' });
    chapterToShow(r.id);
    if (ev) s.setTime(fromStore(ev.start_day, ev.start_ms));
    return;
  }
  if (r.kind === 'relation') {
    const rel = w.get('relation', r.id);
    if (rel) s.set({ selection: { kind: 'entity', id: rel.a }, mode: 'world' });
    return;
  }
  const l = w.get('layer', r.id);
  if (!l) return;
  if (l.space_id !== s.spaceId) s.set({ spaceId: l.space_id });
  // (D518, journeys-6) The tool to draw on it is taken only where History's tools are: elsewhere the layer is chosen
  // and the tool in hand stays, so the next click on the map does not draw.
  if (isFeatureKind(l.kind)) s.set({ featureLayerId: l.id, mode: 'world', ...(s.pageNow() === 'history' && !planning() ? { tool: 'feature' as const } : {}) });
  else s.set({ layerId: l.id, mode: 'world' });
}
