// (D618, views-39) A small sign beside each city, country and area of the map viewed that has a map of its own: a click
// on it (or a double-click on the place) opens that map. Only while working; off in What the map shows.
import { useEffect, useState } from 'react';
import { useLive, store } from '../store.ts';
import type { View } from '../../render-engine/camera.ts';
import { shown } from '../../world-model/world-settings.ts';
import { mapsOn } from '../../domain/links.ts';
import { openOwnMap } from '../own-maps.ts';
import { ownMapSigns, placesCanHaveMaps } from '../own-map-signs.ts';

export function OwnMapSigns({ view, frame }: { view: View; frame: { x: number; y: number; w: number; h: number } }) {
  const s = useLive();
  const w = s.world, space = w?.get('map_space', s.spaceId);
  const any = !!w && !!space && placesCanHaveMaps(space) && mapsOn(w, space.id).length > 0;
  // (The places' spots come from the frame last drawn: looked at again a few times a second while there are any.)
  const [, tick] = useState(0);
  useEffect(() => {
    if (!any) return;
    const t = setInterval(() => tick((n) => n + 1), 400);
    return () => clearInterval(t);
  }, [any]);
  if (!any || !w || !space || !shown(space, 'working', 'ownMaps') || (s.groundOnly && s.pageNow() === 'map')) return null;
  const r = store.renderer;
  const signs = ownMapSigns(w, space.id, {
    // (After its name where it has one, not over it; else beside its dot.)
    city: (id) => { const c = r.lastCities.find((x) => x.entity === id); if (!c) return null; return c.named && c.box ? [c.box[2] + 3, (c.box[1] + c.box[3]) / 2 - 9] : [c.x + 7, c.y - 18]; },
    country: (id) => { const l = r.lastLabels.find((x) => x.entityId === id && x.drawn !== false && x.w); return l ? [l.x + (l.w ?? 0) / 2 + 4, l.y - 8] : null; },
    area: (id) => { const f = r.lastFeatures.find((x) => x.id === id && x.kind === 'area'); return f ? [f.x - 8, f.y - 8] : null; },
  }).filter((g) => g.x > -16 && g.y > -16 && g.x < frame.w && g.y < frame.h);
  return <>{signs.map((g) => (
    <button key={g.key} className="own-map-sign" style={{ left: frame.x + g.x, top: frame.y + g.y }} data-testid="own-map-sign"
      title={`${g.name} has ${g.maps.length === 1 ? `a map of its own: ${g.maps[0].name}` : `${g.maps.length} maps of its own: ${g.maps.map((m) => m.name).join(', ')}`}. Click here, or double-click ${g.name}, to open ${g.maps.length === 1 ? 'it' : 'one'}. (What the map shows can hide these signs.)`}
      aria-label={`Open the map of ${g.name}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); openOwnMap(g.maps, e); }}>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M1.5 3.5l4-1.5 5 1.5 4-1.5v10.5l-4 1.5-5-1.5-4 1.5z M5.5 2v10.5 M10.5 3.5V14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
      {g.maps.length > 1 && <span>{g.maps.length}</span>}
    </button>
  ))}</>;
}
