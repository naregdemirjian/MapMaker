// Over the map in History (D677): the land that changed hands at the mark pointed at on the timeline, lit, with who gave it to
// whom; and the onion skin, the borders of a moment before where they are gone, dashed and faint, while land is drawn.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { bordersGone, outlineOf } from '../../domain/land-shape.ts';
import type { View } from '../../render-engine/camera.ts';
import { useLand } from '../land.ts';
import { givesLand, justBefore, momentBefore, useLitChange, useOnion } from '../lit-change.ts';
import { stroke, traceOn, INK, UNDER } from '../plan/paint.ts';
import type { Picture } from '../plan/picture.ts';
import { store } from '../store.ts';

const LIT = '#ffd166';

/** The borders of a moment before that are gone at the date viewed. */
function useBefore(on: boolean) {
  const land = useLand(on), s = store, w = s.world, e = s.engine, layer = s.layerId, t = on && land ? momentBefore(land, s.time) : null;
  return useMemo(() => {
    if (!t || !w || !e || !layer) return null;
    const was = e.partitionState(s.spaceId, layer, justBefore(t)), now = e.partitionState(s.spaceId, layer, s.time);
    return bordersGone(w.arrangement(s.spaceId), (f) => was.get(f)?.value ?? null, (f) => now.get(f)?.value ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [land, t?.day, t?.ms, s.time.day, s.time.ms]);
}

/** `pic`: where places are on the map's box, `w` by `h`; `view`: a flat map's own (the globe has none); `clip`: where another date begins beside it. */
export function ChangeOnMap({ pic, view, w, h, clip = null }: { pic: Picture; view?: View; w: number; h: number; clip?: number | null }) {
  const lit = useLitChange(), before = useBefore(useOnion() && store.pageNow() === 'history' && givesLand(store.tool));
  const canvas = useRef<HTMLCanvasElement>(null), note = useRef<HTMLDivElement>(null), world = store.world;
  const ground = lit && world?.arrangements.has(store.spaceId) ? world.arrangement(store.spaceId) : null;
  const edge = useMemo(() => (ground && lit ? outlineOf(ground, lit.faces.filter((f) => ground.faces.get(f)?.is_leaf)) : null), [ground, lit]);
  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(w * dpr), H = Math.round(h * dpr), g = c.getContext('2d')!;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineJoin = g.lineCap = 'round';
    if (before?.length) { traceOn(g, pic, before); g.globalAlpha = 0.55; stroke(g, UNDER, 3); g.globalAlpha = 0.8; stroke(g, INK, 1.2, [5, 5]); g.globalAlpha = 1; g.setLineDash([]); }
    if (!edge || !lit) return;
    if (view && ground) {
      store.renderer.withFaces(g, view, ground, lit.faces, (path, px) => {
        g.fillStyle = LIT; g.globalAlpha = 0.25; g.fill(path, 'evenodd'); g.globalAlpha = 1;
        for (const [colour, wide] of [[UNDER, 5], [LIT, 2.5]] as const) { g.strokeStyle = colour; g.lineWidth = wide * px; g.stroke(path); }
      });
    } else {
      traceOn(g, pic, edge);
      // (On a globe part of it may be out of sight: then its edge alone.)
      if (edge.every((l) => l.every((p) => pic.on(p)))) { g.fillStyle = LIT; g.globalAlpha = 0.25; g.fill('evenodd'); g.globalAlpha = 1; }
      stroke(g, UNDER, 5); stroke(g, LIT, 2.5);
    }
    // Its words over its highest point in view (at the foot of a globe, whose own bar stands over the top).
    const el = note.current!, right = clip ?? w;
    if (!view) { el.style.transform = `translate(${Math.round(Math.max(8, (right - el.offsetWidth) / 2))}px, ${Math.round(h - el.offsetHeight - 12)}px)`; return; }
    let x = 0, y = Infinity;
    for (const l of edge) for (let i = 0, step = Math.max(1, Math.floor(l.length / 400)); i < l.length; i += step) { const p = pic.on(l[i]); if (p && p[0] >= 0 && p[0] <= right && p[1] >= 0 && p[1] <= h && p[1] < y) { x = p[0]; y = p[1]; } }
    el.style.visibility = y < Infinity ? '' : 'hidden';
    if (y < Infinity) el.style.transform = `translate(${Math.round(Math.max(8, Math.min(right - el.offsetWidth - 8, x - el.offsetWidth / 2)))}px, ${Math.round(Math.max(8, y - el.offsetHeight - 8))}px)`;
  });
  if (!edge && !before?.length) return null;
  return (
    <div className="lit-over plan-away" style={clip === null ? undefined : { clipPath: `inset(0 calc(100% - ${clip}px) 0 0)` }} data-testid="lit-over">
      <canvas ref={canvas} />
      {edge && lit && <div className="lit-note" ref={note} data-testid="lit-note">{lit.says}</div>}
    </div>
  );
}
