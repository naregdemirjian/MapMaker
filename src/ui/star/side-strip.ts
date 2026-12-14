// Where the side strip of a star map puts each star (see SideStrip.tsx, which draws it).
import type { View } from '../../render-engine/camera.ts';
import { starPoint, starRadius } from '../../render-engine/stars.ts';
import type { Star } from '../../world-model/stars.ts';
import type { StarMapSettings } from '../../world-model/star-map.ts';

export const STRIP_HEIGHT = 132;

export interface StripDot { s: Star; x: number; y: number; r: number }

/** A round number of light-years at or above `v`, for the ends of the strip's scale. */
function niceAbove(v: number): number {
  for (const n of [2, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300, 400]) if (n >= v) return n;
  return Math.ceil(v / 100) * 100;
}

/**
 * Where the strip puts each star, and the height its top and bottom edges stand for. Stars are those
 * drawn inside the map's frame; each keeps the map's own left-to-right position.
 */
export function stripLayout(view: View, width: number, height: number, stars: Star[], cfg: Pick<StarMapSettings, 'slab' | 'slice' | 'slabHeight' | 'slabReach'>): { dots: StripDot[]; span: number; mid: number; scale: number } {
  const inView: Array<{ s: Star; x: number }> = [];
  let most = 0;
  for (const s of stars) {
    if (s.visibility === 2) continue;
    const p = starPoint(view, s);
    if (!p || p[0] < 0 || p[0] > view.width || p[1] < 0 || p[1] > view.height) continue;
    inView.push({ s, x: (p[0] / view.width) * width });
    most = Math.max(most, Math.abs(s.height));
  }
  if (cfg.slab !== 'off' || cfg.slice) most = Math.max(most, Math.abs(cfg.slabHeight) + cfg.slabReach);
  const span = niceAbove(Math.max(2, most)), mid = height / 2, scale = (height / 2 - 14) / span;
  const dots = inView.map(({ s, x }) => ({ s, x, y: mid - s.height * scale, r: Math.max(1.6, Math.min(4, starRadius(s.absMag, 0, s.rank) * 0.8)) }));
  // Bright and ranked stars last, so they end on top (and win when two are pointed at).
  dots.sort((a, b) => a.s.rank - b.s.rank || b.s.absMag - a.s.absMag || (a.s.id < b.s.id ? -1 : 1));
  return { dots, span, mid, scale };
}
