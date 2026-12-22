// (D7003) A look of border changes as a small picture of itself: the stage's straight line half way, drawn by the
// map's own renderer; it moves while the pointer rests on its card (or, D7004, its row: `data-plays`). A ready-made
// look by its id, or one's own. The still pictures are drawn a few at a time, so that a long list opens at once.
import { useEffect, useRef } from 'react';
import { MapRenderer } from '../../render-engine/map-renderer.ts';
import { makeView } from '../../render-engine/camera.ts';
import { fullLook, type ChangeLook } from '../../presentation/change-look.ts';
import { sampleScene, sceneAt } from '../look-samples.ts';

let renderer: MapRenderer | null = null;
const still = new Map<string, HTMLCanvasElement>();

/** Pictures waiting to be drawn: as many each frame as fit in a few milliseconds. */
const waiting = new Set<() => void>();
let going = 0;
function later(draw: () => void): void {
  waiting.add(draw);
  going ||= requestAnimationFrame(function some() {
    const t0 = performance.now();
    for (const f of waiting) { waiting.delete(f); f(); if (performance.now() - t0 > 8) break; }
    going = waiting.size ? requestAnimationFrame(some) : 0;
  });
}

/** When a look's front is about half way across: one that sets off fast is there early. */
const halfWay = (look: ChangeLook): number => { const e = fullLook(look).easing; return e === 'out' ? 0.22 : e === 'in' ? 0.72 : 0.5; };

function draw(ctx: CanvasRenderingContext2D, look: ChangeLook, W: number, H: number, dpr: number, share: number): void {
  const sc = sampleScene('line'), seconds = fullLook(look).seconds;
  // (Lines as wide as they must be to be seen on a card.)
  const view = { ...makeView({ lon: 0.35, lat: 0, zoom: Math.log2(360 / (0.96 * 11.4)), rotation: 0, projection: 'equirectangular' }, W, H), unit: 0.55 };
  const { t, transitions } = sceneAt(sc, look, seconds, share * seconds);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  (renderer ??= new MapRenderer()).render(ctx, view, sc.world, sc.engine, sc.spaceId, t, { passes: new Set(['fills', 'borders']), transparent: true, layerIds: sc.layerIds, basemap: null, transitions, mediaSeconds: share });
}

export function ChangePicture({ look: of }: { look: string | ChangeLook }) {
  const ref = useRef<HTMLCanvasElement>(null), sig = typeof of === 'string' ? of : JSON.stringify([of.look, of.set]);
  useEffect(() => {
    const look: ChangeLook = typeof of === 'string' ? { look: of, set: {} } : of;
    const c = ref.current!, card = c.closest<HTMLElement>('button, [data-plays]') ?? c, ctx = c.getContext('2d')!, dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    let raf = 0, W = 0, H = 0;
    const show = (pic: HTMLCanvasElement) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(pic, 0, 0); };
    const make = () => {
      if (!W) return;
      const pic = document.createElement('canvas'); pic.width = c.width; pic.height = c.height;
      try { draw(pic.getContext('2d')!, look, W, H, dpr, halfWay(look)); } catch { return; }
      if (still.size > 300) still.clear();
      still.set(`${sig}|${W}x${H}|${dpr}`, pic);
      if (!raf) show(pic);
    };
    const rest = () => {
      cancelAnimationFrame(raf); raf = 0;
      if (!W) return;
      const pic = still.get(`${sig}|${W}x${H}|${dpr}`);
      if (pic) show(pic); else later(make);
    };
    const play = () => {
      if (raf || !W) return;
      const t0 = performance.now();
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const t = ((now - t0) / 1000) % 2.1;
        try { draw(ctx, look, W, H, dpr, Math.max(0, Math.min(1, (t - 0.15) / 1.4))); } catch { /* a picture never stops the panel */ }
      };
      raf = requestAnimationFrame(frame);
    };
    const size = new ResizeObserver(() => {
      if (c.clientWidth === W && c.clientHeight === H) return;
      W = c.clientWidth; H = c.clientHeight;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      if (!raf) rest();
    });
    size.observe(c);
    card.addEventListener('pointerenter', play); card.addEventListener('pointerleave', rest);
    return () => { waiting.delete(make); cancelAnimationFrame(raf); size.disconnect(); card.removeEventListener('pointerenter', play); card.removeEventListener('pointerleave', rest); };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="change-picture" data-look={typeof of === 'string' ? of : of.look} />;
}
