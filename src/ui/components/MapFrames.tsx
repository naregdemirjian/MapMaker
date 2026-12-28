// (D643, FLAT_MAPS_LATER_PLAN 4a) Maps inside maps, on the wider map: the outline of each flat map linked here, where it
// sits and as it is turned, with its name. With Select, its edge or its name dragged moves it, the round handle above it
// turns it (Shift: by 15°); one undo step each. A click on its name opens it. Working only (never in shots or exports),
// and off with the signs of places with maps of their own (What the map shows). One drawing for planet and flat maps:
// the outline is worked out in the wider map's own coordinates and put on the screen through the view.
import { useRef, useState, type ReactElement, type PointerEvent as RPointerEvent } from 'react';
import { useLive, store } from '../store.ts';
import { lonLatToScreen, screenToLonLat, floorToScreen, screenToFloor, type View } from '../../render-engine/camera.ts';
import { planXform } from '../../render-engine/flat-draw.ts';
import { shown } from '../../world-model/world-settings.ts';
import { frameOf, radiusOf } from '../../domain/flat.ts';
import { placedOn, frameRing, toWider, turnedAbout, placeMap, atFor, bearing, type Placed } from '../../domain/map-place.ts';
import { placesCanHaveMaps } from '../own-map-signs.ts';
import { openOwnMap } from '../own-maps.ts';
import type { MapSpaceRow } from '../../world-model/schema.ts';
import { setLocatorMaker } from '../../render-engine/locator-cache.ts';
import { makeLocator } from '../../presentation/locator.ts';

// (D643) Locators asked for while a flat map's sheet is drawn: made with the app's engine at the date viewed.
setLocatorMaker((spaceId) => {
  const s = store;
  if (s.world && s.engine) void makeLocator(s.world, s.engine, spaceId, s.time, Math.round(560 * Math.min(2, window.devicePixelRatio || 1))).catch(() => undefined);
});

type Pt = [number, number];
interface Drag { id: string; mode: 'move' | 'turn'; start: Placed; p0: Pt; cur: Placed; moved: boolean; x0: number; y0: number }

/** The view's ways between the wider map's coordinates (degrees, or a flat map's plan metres) and the screen. */
export function widerScreen(view: View, space: MapSpaceRow, flatOn: boolean): { to: (a: number, b: number) => Pt | null; from: (x: number, y: number) => Pt | null } {
  if (!flatOn) return { to: (a, b) => lonLatToScreen(view, a, b), from: (x, y) => screenToLonLat(view, x, y) };
  const px = planXform(view, radiusOf(space));
  return {
    to: (a, b) => floorToScreen(view, px.e + a * px.a, px.f - b * px.a),
    from: (x, y) => { const [ux, uy] = screenToFloor(view, x, y); return [(ux - px.e) / px.a, (px.f - uy) / px.a]; },
  };
}

export function MapFrames({ view, frame }: { view: View; frame: { x: number; y: number; w: number; h: number } }) {
  const s = useLive();
  const w = s.world, space = w?.get('map_space', s.spaceId);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  if (!w || !space || !placesCanHaveMaps(space) || !shown(space, 'working', 'ownMaps') || (s.groundOnly && s.pageNow() === 'map')) return null;
  const placed = placedOn(w, space.id, s.engine, s.time);
  if (!placed.length) return null;
  const live = s.tool === 'select';
  const set = (d: Drag | null) => { dragRef.current = d; setDrag(d); };
  const local = (e: { clientX: number; clientY: number; currentTarget: Element }): Pt => {
    const box = (e.currentTarget as Element).closest('svg')!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };

  const begin = (e: RPointerEvent<SVGElement>, id: string, mode: Drag['mode'], p: Placed) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const conv = widerScreen(view, space, p.flatOn), [x, y] = local(e), q = conv.from(x, y);
    if (!q) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    set({ id, mode, start: p, p0: q, cur: p, moved: false, x0: x, y0: y });
  };
  const move = (e: RPointerEvent<SVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const conv = widerScreen(view, space, d.start.flatOn), [x, y] = local(e), q = conv.from(x, y);
    if (!q) return;
    const moved = d.moved || Math.hypot(x - d.x0, y - d.y0) > 3;
    if (!moved) return;
    let cur: Placed;
    if (d.mode === 'move') {
      const c: Pt = d.start.flatOn ? [d.start.c[0] + q[0] - d.p0[0], d.start.c[1] + q[1] - d.p0[1]]
        : [((d.start.c[0] + q[0] - d.p0[0] + 540) % 360) - 180, Math.max(-89, Math.min(89, d.start.c[1] + q[1] - d.p0[1]))];
      cur = { ...d.start, c };
    } else {
      const mid = d.start.at ? toWider(d.start, d.start.at[0], d.start.at[1]) : d.start.c;
      const a = d.start.flatOn ? (Math.atan2(q[0] - mid[0], q[1] - mid[1]) * 180) / Math.PI : bearing(mid, q);
      const step = e.shiftKey ? 15 : 1;
      cur = turnedAbout(d.start, Math.round(a / step) * step);
    }
    set({ ...d, cur, moved: true });
  };
  const end = (e: RPointerEvent<SVGElement>, sp: MapSpaceRow) => {
    const d = dragRef.current;
    if (!d) return;
    set(null);
    try { (e.currentTarget as Element).releasePointerCapture(e.pointerId); } catch { /* gone already */ }
    if (!d.moved) { if (d.mode === 'move' && (e.target as Element).closest('[data-frame-name]')) openOwnMap([sp], e); return; }
    const label = d.mode === 'move' ? `Move "${sp.name}" on "${space.name}"` : `Turn "${sp.name}" on "${space.name}" to ${Math.round(d.cur.turn)}°`;
    store.execute((wd) => placeMap(wd, sp.id, atFor(d.cur), label));
  };

  return (
    <svg className="map-frames" style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }} width={frame.w} height={frame.h} data-testid="map-frames">
      {placed.map(({ space: sp, place }) => {
        const p = drag && drag.id === sp.id ? drag.cur : place;
        const conv = widerScreen(view, space, p.flatOn);
        const ring = frameRing(p, 12).map(([a, b]) => conv.to(a, b));
        // (Far round the globe, partly: the pieces that face the viewer.)
        let d = '', pen = false, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const q of [...ring, ring[0]]) {
          if (!q) { pen = false; continue; }
          d += `${pen ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`; pen = true;
          x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]);
        }
        // (Too small to see as a frame, or out of sight: the place's sign says it is there.)
        if (!d || Math.max(x1 - x0, y1 - y0) < 10 || x1 < -40 || y1 < -40 || x0 > frame.w + 40 || y0 > frame.h + 40) return null;
        const [fw, , fe, fn] = frameOf({ width: p.w, height: p.h, at: p.at }), mx = p.at?.[0] ?? 0, my = p.at?.[1] ?? 0;
        const mid = conv.to(...toWider(p, mx, my)), top = conv.to(...toWider(p, mx, fn)), tl = conv.to(...toWider(p, fw, fn)), tr = conv.to(...toWider(p, fe, fn));
        const big = Math.max(x1 - x0, y1 - y0) >= 48;
        let label: ReactElement | null = null, handle: ReactElement | null = null;
        if (mid && top && tl && tr) {
          let ang = (Math.atan2(tr[1] - tl[1], tr[0] - tl[0]) * 180) / Math.PI;
          // (Its name along its top edge, upright; above it.)
          const ux = top[0] - mid[0], uy = top[1] - mid[1], ul = Math.hypot(ux, uy) || 1;
          const flip = ang > 90 || ang < -90;
          if (flip) ang += 180;
          // (A quarter of the way along, clear of the turning handle in the middle.)
          const at = conv.to(...toWider(p, mx + ((flip ? 1 : -1) * p.w) / 4, fn)) ?? top;
          const lx = at[0] + (ux / ul) * 9, ly = at[1] + (uy / ul) * 9;
          label = (
            <text data-frame-name="1" x={lx} y={ly} transform={`rotate(${ang.toFixed(2)} ${lx.toFixed(1)} ${ly.toFixed(1)})`} textAnchor="middle" dominantBaseline="middle"
              className={`map-frame-name${live ? ' live' : ''}`} data-testid={`map-frame-name-${sp.name}`}
              onPointerDown={live ? (e) => begin(e, sp.id, 'move', place) : undefined} onPointerMove={live ? move : undefined} onPointerUp={live ? (e) => end(e, sp) : undefined}>
              <title>{`${sp.name}: a map of its own here. ${live ? 'Drag its name or its edge to move it, the round handle to turn it (Shift: by 15°). Click its name to open it.' : 'Choose Select to move or turn it.'}`}</title>
              {sp.name}
            </text>
          );
          if (live && big) {
            const hx = top[0] + (ux / ul) * 28, hy = top[1] + (uy / ul) * 28;
            handle = (<g>
              <line x1={top[0]} y1={top[1]} x2={hx} y2={hy} className="map-frame-stalk" />
              <circle cx={hx} cy={hy} r={6} className="map-frame-turn" data-testid={`map-frame-turn-${sp.name}`}
                onPointerDown={(e) => begin(e, sp.id, 'turn', place)} onPointerMove={move} onPointerUp={(e) => end(e, sp)}>
                <title>{`Turn ${sp.name} (now ${Math.round(p.turn)}°). Shift: by 15°.`}</title>
              </circle>
            </g>);
          }
        }
        return (
          <g key={sp.id} className={`map-frame${drag?.id === sp.id ? ' dragging' : ''}`} data-testid={`map-frame-${sp.name}`} data-turn={Math.round(p.turn)}>
            <path d={d} className="map-frame-under" />
            <path d={d} className="map-frame-line" />
            {live && <path d={d} className="map-frame-hit" onPointerDown={(e) => begin(e, sp.id, 'move', place)} onPointerMove={move} onPointerUp={(e) => end(e, sp)} />}
            {label}
            {handle}
          </g>
        );
      })}
    </svg>
  );
}
