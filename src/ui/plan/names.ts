// The names of countries, and of the powers of a star map, as they were last written on the map: which one is under the
// hand, how it is written (to carry it, or to write it anew where it stands).
import { nearLine, type Pt } from '../../domain/plan-line.ts';
import { rotatePoint, type View } from '../../render-engine/camera.ts';
import { DEFAULT_LABEL_STYLE, onTurnedLabel, type LabelStyle } from '../../render-engine/label-style.ts';
import type { PowerName } from '../../render-engine/star-map-renderer.ts';
import { store } from '../store.ts';

/** A name: its lines, its middle on the picture, its size and look. */
export interface NameOn { lines: string[]; x: number; y: number; size: number; style: LabelStyle }
const starry = (v: View): boolean => v.camera.projection === 'starPlane';
const middle = ([x0, y0, x1, y1]: readonly number[]): Pt => [(x0 + x1) / 2, (y0 + y1) / 2];

/** Whose name is at a place of the picture, of these. */
export function nameUnder(v: View, p: Pt, holders: ReadonlySet<string>): string | null {
  // (The letters of a power's name are spread along its space: the line they stand on is all of it.)
  if (starry(v)) return store.renderer.stars.lastPowerNames.find((n) => !n.naming && holders.has(n.id) && (n.boxes.some((b) => p[0] >= b[0] - 2 && p[0] <= b[2] + 2 && p[1] >= b[1] - 2 && p[1] <= b[3] + 2) || (n.boxes.length > 1 && nearLine(n.boxes.map(middle), p[0], p[1]) <= n.size / 2 + 2)))?.id ?? null;
  const [x, y] = v.rotation ? rotatePoint(p[0], p[1], v.cx, v.cy, -v.rotation) : p;
  return store.renderer.lastLabels.find((l) => l.drawn !== false && l.w && l.h && holders.has(l.entityId) && onTurnedLabel(x, y, l.x, l.y, l.w, l.h, l.angle ?? 0, 2))?.entityId ?? null;
}
const power = (n: PowerName): NameOn => ({
  lines: [n.text], x: n.x, y: n.y, size: n.size,
  style: { ...DEFAULT_LABEL_STYLE, font: n.font, weight: n.weight, italic: false, uppercase: n.upper, letterSpacing: n.spacing, color: n.colour, haloColor: n.halo, haloWidth: 0.3 * n.haloWidth },
});
/** How a name is written (null: it is not there). */
export function nameOn(v: View, id: string): NameOn | null {
  if (starry(v)) { const n = store.renderer.stars.lastPowerNames.find((x) => x.id === id && !x.naming); return n ? power(n) : null; }
  const l = store.renderer.lastLabels.find((x) => x.entityId === id && x.drawn !== false);
  return l ? { lines: l.lines.length ? l.lines : [l.text], x: l.x, y: l.y, size: l.size, style: l.style } : null;
}
/** The place left on the map for the name being written (null: none). */
export function nameOpen(v: View): NameOn | null {
  if (starry(v)) { const n = store.renderer.stars.lastPowerNames.find((x) => x.naming); return n ? power(n) : null; }
  const l = store.renderer.lastLabels.find((x) => x.naming);
  if (!l) return null;
  const [x, y] = v.rotation ? rotatePoint(l.x, l.y, v.cx, v.cy, v.rotation) : [l.x, l.y];
  return { lines: [l.text], x, y, size: l.size, style: l.style };
}
