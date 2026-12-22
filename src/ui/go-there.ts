// (D537, history-47, history-49) "Show on the map": a country, city, character, area or event chosen, the date brought
// to one when it is there (a country holding no land at the date viewed: its first date with land), and the map
// moved to it. A double-click on a list's row does it, and the right-click menus offer it.
import { store } from './store.ts';
import { compare, fromStore } from '../core-time/index.ts';
import { landBox, eventsBox, cameraOn } from './event-places.ts';
import { countryChangeTimes } from './country-changes.ts';
import { goToResult } from './components/Search.tsx';
import { chapterToShow } from './chapter.ts';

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
  if (kind === 'feature') { goToResult({ kind: 'feature', id } as never); return; }
  const ent = w.get('entity', id);
  if (!ent) return;
  if (ent.type_id !== 'polity' && ent.type_id !== 'faction') { goToResult({ kind: 'entity', id } as never); return; }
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
