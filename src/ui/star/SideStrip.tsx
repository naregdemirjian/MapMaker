// The side strip of a star map: a narrow side-on view under the map. Every star in view is shown
// straight below its place on the map, at its height above or below the map's plane, so depth can be
// read without tilting anything. It is linked to the map: pointing at a star here rings it there, and
// a click selects it. A screen aid only, never part of an export.
import { useEffect, useRef } from 'react';
import type { View } from '../../render-engine/camera.ts';
import { heightText, inSlab, STAR_COLOURS } from '../../render-engine/stars.ts';
import { stripLayout, STRIP_HEIGHT, type StripDot } from './side-strip.ts';
import type { Star } from '../../world-model/stars.ts';
import type { StarMapSettings } from '../../world-model/star-map.ts';

export function SideStrip({ view, width, stars, cfg, hoverId, selected, onHover, onPick }: {
  view: View; width: number; stars: Star[]; cfg: StarMapSettings; hoverId: string | null; selected: string[];
  onHover: (id: string | null) => void; onPick: (id: string, add: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const height = STRIP_HEIGHT - 1;
  const layout = stripLayout(view, width, height, stars, cfg);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(width * dpr) || c.height !== Math.round(height * dpr)) { c.width = Math.round(width * dpr); c.height = Math.round(height * dpr); }
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { dots, span, mid, scale } = layout;
    const yOf = (h: number): number => mid - h * scale;
    // The map's layer, as a band.
    if (cfg.slab !== 'off' || cfg.slice) {
      const top = yOf(cfg.slabHeight + cfg.slabReach), bottom = yOf(cfg.slabHeight - cfg.slabReach);
      ctx.fillStyle = 'rgba(120,170,230,0.10)';
      ctx.fillRect(0, top, width, bottom - top);
      ctx.strokeStyle = 'rgba(120,170,230,0.45)'; ctx.lineWidth = 1; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(0, top + 0.5); ctx.lineTo(width, top + 0.5); ctx.moveTo(0, bottom - 0.5); ctx.lineTo(width, bottom - 0.5); ctx.stroke();
      ctx.setLineDash([]);
    }
    // The map itself, edge on, and the ends of the scale.
    ctx.strokeStyle = 'rgba(200,215,240,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, mid + 0.5); ctx.lineTo(width, mid + 0.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,215,240,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, yOf(span) + 0.5); ctx.lineTo(width, yOf(span) + 0.5); ctx.moveTo(0, yOf(-span) + 0.5); ctx.lineTo(width, yOf(-span) + 0.5); ctx.stroke();
    ctx.font = '11px "Segoe UI", Arial, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(200,215,240,0.75)';
    ctx.fillText(`↑ ${span} ly above`, 8, yOf(span) + 1);
    ctx.fillText(`↓ ${span} ly below`, 8, yOf(-span));
    ctx.textAlign = 'right';
    ctx.fillText('the map, seen from the side', width - 8, mid - 9);
    // Each star on a thin stem from the map: solid above it, broken below.
    const dimmed = (s: Star): boolean => s.visibility === 1 || (cfg.slab === 'faint' && !inSlab(cfg, s.height));
    for (const d of dots) {
      const colour = STAR_COLOURS[d.s.cls] ?? STAR_COLOURS['?'];
      ctx.globalAlpha = dimmed(d.s) ? 0.18 : 0.32;
      ctx.strokeStyle = colour; ctx.lineWidth = 1;
      ctx.setLineDash(d.s.height < 0 ? [2, 3] : []);
      ctx.beginPath(); ctx.moveTo(d.x, mid); ctx.lineTo(d.x, d.y); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const d of dots) {
      ctx.globalAlpha = dimmed(d.s) ? 0.4 : 1;
      ctx.fillStyle = STAR_COLOURS[d.s.cls] ?? STAR_COLOURS['?'];
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const picked = new Set(selected);
    for (const d of dots) {
      if (!picked.has(d.s.id)) continue;
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 4, 0, Math.PI * 2); ctx.stroke();
    }
    // The star pointed at (here or on the map): ringed, with its name and height.
    const hot = hoverId ? dots.find((d) => d.s.id === hoverId) : null;
    if (hot) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(hot.x, hot.y, hot.r + 4, 0, Math.PI * 2); ctx.stroke();
      const text = `${hot.s.name}  ${heightText(hot.s.height)} ly`;
      ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
      const w = ctx.measureText(text).width, left = hot.x + 10 + w > width - 4;
      ctx.textAlign = left ? 'right' : 'left';
      const tx = left ? hot.x - 10 : hot.x + 10, ty = Math.max(9, Math.min(height - 9, hot.y));
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,7,15,0.95)'; ctx.lineJoin = 'round'; ctx.strokeText(text, tx, ty);
      ctx.fillStyle = '#ffffff'; ctx.fillText(text, tx, ty);
    }
  });

  const at = (e: { clientX: number; clientY: number }): StripDot | null => {
    const r = ref.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best: StripDot | null = null, bd = 9;
    for (const d of layout.dots) { const dist = Math.hypot(d.x - x, d.y - y); if (dist <= bd) { bd = dist; best = d; } }
    return best;
  };
  return (
    <div className="side-strip" style={{ height: STRIP_HEIGHT }} data-testid="side-strip" data-stars={layout.dots.length} data-span={layout.span}>
      <canvas
        ref={ref} style={{ width, height }}
        onPointerMove={(e) => onHover(at(e)?.s.id ?? null)}
        onPointerLeave={() => onHover(null)}
        onClick={(e) => { const d = at(e); if (d) onPick(d.s.id, e.shiftKey || e.ctrlKey || e.metaKey); }}
        data-testid="side-strip-canvas"
      />
    </div>
  );
}
