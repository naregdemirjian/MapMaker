// (D7001) On the Looks page: what the pointer is on, marked on the map with a small tag that names it, before it is
// pressed. Drawn on a sheet of its own over the map, so that moving the pointer never draws the map again.
import { useEffect, useRef, type RefObject } from 'react';
import { store } from '../store.ts';
import type { View } from '../../render-engine/camera.ts';
import { handUnder, lookInHand } from '../look-hand.ts';
import { thingsUnder, onTurnHandle, type Mark, type Under } from '../look-press.ts';

/** Whether the map is one whose things are pressed here now. */
export const pressesNow = () => store.pageNow() === 'looks' && store.tool === 'select' && !!store.world && !!store.engine;

function paint(canvas: HTMLCanvasElement, view: View, mark: Mark): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(view.width * dpr), H = Math.round(view.height * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const c = canvas.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!mark) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const path = new Path2D();
  if ('ring' in mark) path.arc(mark.ring.x, mark.ring.y, mark.ring.r, 0, Math.PI * 2);
  else if ('lines' in mark) for (const l of mark.lines) l.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  else { const { x, y, w, h, angle } = mark.box; c.translate(x, y); c.rotate((angle * Math.PI) / 180); path.rect(-w / 2, -h / 2, w, h); }
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = 'rgba(0, 0, 0, 0.6)'; c.lineWidth = 5; c.stroke(path);
  c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.stroke(path);
}

export function LookHover({ view, canvas, busy }: { view: View; canvas: RefObject<HTMLCanvasElement | null>; busy: () => boolean }) {
  const sheet = useRef<HTMLCanvasElement>(null), tag = useRef<HTMLDivElement>(null);
  const now = useRef<Under | null>(null), viewRef = useRef(view), busyRef = useRef(busy);
  viewRef.current = view; busyRef.current = busy;
  const show = (u: Under | null, p?: [number, number], tagged = true) => {
    const el = sheet.current, t = tag.current;
    if (!el || !t) return;
    if (u?.key !== now.current?.key) { if (u || now.current) paint(el, viewRef.current, u ? u.mark(viewRef.current) : null); now.current = u; if (u) t.textContent = u.words; }
    t.hidden = !u || !tagged;
    if (u && p) {
      const right = p[0] + 16 + t.offsetWidth > viewRef.current.width, under = p[1] + 20 + t.offsetHeight > viewRef.current.height;
      t.style.transform = `translate(${Math.round(right ? p[0] - 12 - t.offsetWidth : p[0] + 14)}px, ${Math.round(under ? p[1] - 12 - t.offsetHeight : p[1] + 18)}px)`;
    }
  };
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let frame = 0, last: PointerEvent | null = null;
    // (Once a frame at most, however many moves the pointer reports.)
    const look = () => {
      frame = 0;
      const e = last;
      if (!e || e.buttons || busyRef.current() || !pressesNow()) { show(null); return; }
      const r = el.getBoundingClientRect(), p: [number, number] = [e.clientX - r.left, e.clientY - r.top];
      if (onTurnHandle(viewRef.current, p)) { show(null); return; }
      const under = thingsUnder(viewRef.current, p), given = lookInHand();
      show((given ? handUnder(under, given.kind) : under[0]) ?? null, p);
    };
    const move = (e: PointerEvent) => { last = e; if (!frame) frame = requestAnimationFrame(look); };
    const off = () => { last = null; if (frame) cancelAnimationFrame(frame); frame = 0; show(null); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', off); el.addEventListener('pointerleave', off); el.addEventListener('wheel', off, { passive: true });
    return () => { off(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', off); el.removeEventListener('pointerleave', off); el.removeEventListener('wheel', off); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // (The map moved, another date, another page: the mark is of the picture before.)
  const at = `${view.key}|${store.time.day}|${store.pageNow()}|${store.tool}|${store.spaceId}`;
  useEffect(() => { if (now.current) show(null); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <canvas ref={sheet} className="look-hover" style={{ width: view.width, height: view.height }} aria-hidden="true" />
      <div ref={tag} className="look-hover-tag" hidden data-testid="look-hover-tag" />
    </>
  );
}
