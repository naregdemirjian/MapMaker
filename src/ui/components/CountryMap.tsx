// (D571, dialogs-28) A small world map beside the list of today's countries: a click ticks the country there (or takes
// its tick off), the wheel goes closer about the pointer, a drag moves the map; the country under the pointer is named.
import { useEffect, useRef, useState } from 'react';
import type { CountryShape } from '../../domain/countries.ts';
import { countryAt, pickedName, toPx, toLonLat, keepIn, zoomAt, WHOLE, MAP_NORTH, MAP_SOUTH, type MapView } from '../country-pick.ts';

export const MAP_W = 420, MAP_H = Math.round((MAP_W * (MAP_NORTH - MAP_SOUTH)) / 360);

export function CountryMap({ shapes, listed, chosen, onPick }: {
  shapes: readonly CountryShape[]; listed: ReadonlySet<string>; chosen: ReadonlySet<string>; onPick: (name: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<MapView>(WHOLE);
  const [hover, setHover] = useState<CountryShape | null>(null);
  const drag = useRef<{ x: number; y: number; v: MapView; moved: boolean } | null>(null);
  const viewNow = useRef(view);
  viewNow.current = view;
  const hoverName = pickedName(hover, listed);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = MAP_W * dpr; cv.height = MAP_H * dpr;
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement), v = (n: string, d: string) => css.getPropertyValue(n).trim() || d;
    // (Land in the text's colour, faint, so it reads on a light look as on a dark one.)
    const sea = v('--canvas-bg', '#191919'), text = v('--text', '#e0e0e0'), accent = v('--accent', '#1473e6');
    ctx.fillStyle = sea; ctx.fillRect(0, 0, MAP_W, MAP_H);
    ctx.lineWidth = 0.6; ctx.lineJoin = 'round';
    for (const c of shapes) {
      const name = pickedName(c, listed);
      ctx.beginPath();
      for (const poly of c.polygons) for (const ring of poly) {
        let lx = NaN, ly = NaN;
        ring.forEach(([lon, lat], i) => {
          const [x, y] = toPx(view, MAP_W, MAP_H, lon, lat);
          // (Points closer than half a pixel to the last drawn left out: the map stays quick at any zoom.)
          if (i && Math.abs(x - lx) < 0.5 && Math.abs(y - ly) < 0.5 && i < ring.length - 1) return;
          if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          lx = x; ly = y;
        });
        ctx.closePath();
      }
      const on = !!name && chosen.has(name), lit = !!name && name === hoverName;
      ctx.globalAlpha = on ? 1 : !name ? 0.08 : lit ? 0.45 : 0.22;
      ctx.fillStyle = on ? accent : text;
      ctx.fill('evenodd');
      ctx.globalAlpha = 1;
      ctx.strokeStyle = sea;
      ctx.stroke();
    }
  }, [shapes, listed, chosen, view, hoverName]);
  // The wheel: closer or further about the pointer (the page does not scroll).
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      setView(zoomAt(viewNow.current, MAP_W, MAP_H, e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY / 300)));
    };
    cv.addEventListener('wheel', wheel, { passive: false });
    return () => cv.removeEventListener('wheel', wheel);
  }, []);
  const at = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const shapeAt = (p: { x: number; y: number }) => { const [lon, lat] = toLonLat(view, MAP_W, MAP_H, p.x, p.y); return countryAt(shapes, lon, lat); };
  return (
    <div className="country-map" data-testid="country-map">
      <canvas ref={ref} style={{ width: MAP_W, height: MAP_H, cursor: hoverName ? 'pointer' : drag.current?.moved ? 'grabbing' : 'default' }} data-testid="country-map-canvas"
        onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { ...at(e), v: view, moved: false }; }}
        onPointerMove={(e) => {
          const p = at(e), d = drag.current;
          if (d) {
            if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 4) return;
            d.moved = true;
            const k = (MAP_W / 360) * d.v.k;
            setView(keepIn({ ...d.v, lon: d.v.lon - (p.x - d.x) / k, lat: d.v.lat + (p.y - d.y) / k }, MAP_W, MAP_H));
            return;
          }
          setHover(shapeAt(p));
        }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && !d.moved) { const name = pickedName(shapeAt(at(e)), listed); if (name) onPick(name); } }}
        onPointerLeave={() => { if (!drag.current) setHover(null); }} />
      <div className="country-map-foot">
        <span className="muted" data-testid="country-map-name">{hover ? `${hover.name}${hoverName && hoverName !== hover.name ? ` (with ${hoverName})` : ''}${hoverName && chosen.has(hoverName) ? ' · ticked' : !hoverName ? ' · not listed' : ''}` : 'Click a country to tick it · the wheel goes closer'}</span>
        {view.k > 1.01 && <button className="small" onClick={() => setView(WHOLE)} data-testid="country-map-whole">The whole world</button>}
      </div>
    </div>
  );
}
