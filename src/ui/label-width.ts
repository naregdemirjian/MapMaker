// The width of names in the interface's 12 pixel letters, measured once each: the Timeline's events, tracks and plans.
import { uiFont } from './ui-font.ts';

const widths = new Map<string, number>();
let measurer: CanvasRenderingContext2D | null = null;
/** The width of a name. */
export function nameWidth(label: string): number {
  let w = widths.get(label);
  if (w === undefined) {
    if (!measurer) { measurer = new OffscreenCanvas(1, 1).getContext('2d') as unknown as CanvasRenderingContext2D; measurer.font = uiFont(); }
    if (widths.size > 20000) widths.clear();
    widths.set(label, (w = measurer.measureText(label).width));
  }
  return w;
}
/** (D576, timeline-63) A name shortened with "…" to fit a room (nothing where not even a letter and "…" fit). */
export function fitName(label: string, room: number): string {
  if (nameWidth(label) <= room) return label;
  if (room < nameWidth('W…')) return '';
  let lo = 1, hi = label.length - 1;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (nameWidth(`${label.slice(0, m).trimEnd()}…`) <= room) lo = m; else hi = m - 1; }
  return `${label.slice(0, lo).trimEnd()}…`;
}
