// How the plan's lines look on a map (D668), at the map's own size and in a note's small picture of it: white over a dark
// line, so that they read on any map.
import type { Pt } from '../../domain/plan-line.ts';
import type { PlanBorder } from '../../domain/plan-map.ts';
import { lonLatToScreen, type View } from '../../render-engine/camera.ts';

export const UNDER = 'rgba(8,13,20,0.78)', INK = '#ffffff';

export function trace(c: CanvasRenderingContext2D, l: Pt[], closed = false): void {
  c.beginPath();
  l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (closed) c.closePath();
}
/** Lines of places on a map, as they lie on a picture of it (broken off where they go round to the far side of a globe). */
export function traceOn(c: CanvasRenderingContext2D, view: View, lines: readonly PlanBorder[]): void {
  c.beginPath();
  for (const line of lines) {
    let on = false;
    for (const [lon, lat] of line) {
      const p = lonLatToScreen(view, lon, lat);
      if (p) { if (on) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }
      on = !!p;
    }
  }
}
export function stroke(c: CanvasRenderingContext2D, colour: string, width: number, dash: number[] = []): void {
  c.strokeStyle = colour; c.lineWidth = width; c.setLineDash(dash); c.stroke();
}
/** An arrow: a bow and its head. (`strong`: the hand is on it; `k`: its size.) */
export function arrow(c: CanvasRenderingContext2D, bow: Pt[], strong = false, k = 1): void {
  const [x, y] = bow[bow.length - 1], [px, py] = bow[Math.max(0, bow.length - 4)], t = Math.atan2(y - py, x - px), s = (strong ? 13 : 11) * k;
  const head: Pt[] = [[x - s * Math.cos(t - 0.45), y - s * Math.sin(t - 0.45)], [x, y], [x - s * Math.cos(t + 0.45), y - s * Math.sin(t + 0.45)]];
  for (const [colour, w] of [[UNDER, strong ? 6 : 4.6], [INK, strong ? 3 : 2]] as const) { trace(c, bow); stroke(c, colour, w * k); trace(c, head); stroke(c, colour, w * k); }
}
