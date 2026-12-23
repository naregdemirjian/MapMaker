// The width of names in the interface's letters, measured once each: the Timeline's events and chapters, History's, plans.
import { uiFont } from './ui-font.ts';

type Size = 11 | 12 | 13 | 15;
const kept = new Map<string, Map<string, number>>();
let measurer: CanvasRenderingContext2D | null = null;
/** The width of a name (12 pixels and plain, unless said). */
export function nameWidth(label: string, size: Size = 12, weight: 400 | 600 = 400): number {
  const font = uiFont(size, weight);
  let widths = kept.get(font), w = widths?.get(label);
  if (w === undefined) {
    if (!widths) kept.set(font, (widths = new Map()));
    measurer ??= new OffscreenCanvas(1, 1).getContext('2d') as unknown as CanvasRenderingContext2D;
    if (measurer.font !== font) measurer.font = font;
    if (widths.size > 20000) widths.clear();
    widths.set(label, (w = measurer.measureText(label).width));
  }
  return w;
}
/** How wide an event's name is on a timeline: at full size, and small (`key`: a key event's is bolder). */
export const eventWidths = (name: string, key: boolean): readonly [number, number] => [nameWidth(name, 13, key ? 600 : 400), nameWidth(name, 12, key ? 600 : 400)];
/** (D576, timeline-63) A name shortened with "…" to fit a room (nothing where not even a letter and "…" fit; nor where fewer than `least` letters would be left). */
export function fitName(label: string, room: number, size: Size = 12, weight: 400 | 600 = 400, least = 1): string {
  const width = (t: string) => nameWidth(t, size, weight);
  if (width(label) <= room) return label;
  if (room < width('W…')) return '';
  let lo = 1, hi = label.length - 1;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (width(`${label.slice(0, m).trimEnd()}…`) <= room) lo = m; else hi = m - 1; }
  return lo < least ? '' : `${label.slice(0, lo).trimEnd()}…`;
}
/** The letters have come in: what was measured in others is measured anew. */
export const forgetWidths = (): void => kept.clear();
