// How the plan's lines look on a map (D668), at the map's own size and in a note's small picture of it: white over a dark
// line, so that they read on any map.
import type { Pt } from '../../domain/plan-line.ts';

export const UNDER = 'rgba(8,13,20,0.78)', INK = '#ffffff';

export function trace(c: CanvasRenderingContext2D, l: Pt[], closed = false): void {
  c.beginPath();
  l.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (closed) c.closePath();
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
