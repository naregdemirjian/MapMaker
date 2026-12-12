// The close-up (D416): what a kind says stands beside and on its lines (a pavement, lane lines, trees, lamps), worked
// out from the kind's numbers and the line's own place, the same every time, kept nowhere. The painter draws it when
// one comes near; Make real (later) turns it into things. Pure.
import type { RoadClass } from './flat-kinds.ts';

export interface CloseUp { pave: number; lanes: number; trees: number; lamps: number }
/** A kind's close-up, cleaned: null when it has none. Pavements and lanes are a road's only. */
export function closeUpOf(k: RoadClass): CloseUp | null {
  const n = (v: unknown, hi: number) => (typeof v === 'number' && v > 0 ? Math.min(hi, v) : 0);
  const c = { pave: k.style === 'road' ? n(k.pave, 100) : 0, lanes: k.style === 'road' ? Math.round(n(k.lanes, 16)) : 0, trees: n(k.treesEvery, 1000), lamps: n(k.lampsEvery, 1000) };
  return c.pave || c.lanes >= 2 || c.trees || c.lamps ? c : null;
}

/** The lines between the lanes of a road so wide: how far from its middle, and whether dashed (the middle one of four or more is solid). */
export function laneLines(width: number, lanes: number): Array<{ off: number; dashed: boolean }> {
  const out: Array<{ off: number; dashed: boolean }> = [];
  if (lanes < 2 || !(width > 0)) return out;
  const lw = width / lanes;
  for (let j = 1; j < lanes; j++) { const off = (j - lanes / 2) * lw; out.push({ off, dashed: !(Math.abs(off) < 1e-9 && lanes >= 4) }); }
  return out;
}

/** How far from a line's middle its trees and its lamps stand, and how wide a tree's crown is drawn, m. */
export function closePlaces(width: number, cu: CloseUp): { treeOff: number; treeR: number; lampOff: number } {
  return {
    treeOff: width / 2 + (cu.pave > 0 ? cu.pave / 2 : 2), treeR: cu.pave > 0 ? Math.max(1, Math.min(3, cu.pave / 2 + 0.3)) : 2,
    lampOff: width / 2 + (cu.pave > 0 ? Math.min(0.6, cu.pave / 2) : 0.8),
  };
}

/**
 * Where the trees and the lamps of a line stand (x, y, x, y…, plan metres): a tree every so far at both sides, the
 * first half a step from the start; a lamp every so far, at one side and the other in turn.
 */
export function closeSpots(g: readonly number[], width: number, cu: CloseUp): { trees: number[]; lamps: number[] } {
  const trees: number[] = [], lamps: number[] = [];
  if (g.length < 4 || (!cu.trees && !cu.lamps)) return { trees, lamps };
  const pl = closePlaces(width, cu);
  let done = 0, nextTree = cu.trees ? cu.trees / 2 : Infinity, nextLamp = cu.lamps ? cu.lamps / 2 : Infinity, lampSide = 1;
  for (let i = 0; i + 3 < g.length && trees.length + lamps.length < 400_000; i += 2) {
    const dx = g[i + 2] - g[i], dy = g[i + 3] - g[i + 1], l = Math.hypot(dx, dy);
    if (l < 1e-9) continue;
    const ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    while (nextTree <= done + l) {
      const t = nextTree - done, x = g[i] + ux * t, y = g[i + 1] + uy * t;
      trees.push(x + nx * pl.treeOff, y + ny * pl.treeOff, x - nx * pl.treeOff, y - ny * pl.treeOff);
      nextTree += cu.trees;
    }
    while (nextLamp <= done + l) {
      const t = nextLamp - done, x = g[i] + ux * t, y = g[i + 1] + uy * t;
      lamps.push(x + nx * pl.lampOff * lampSide, y + ny * pl.lampOff * lampSide);
      lampSide = -lampSide; nextLamp += cu.lamps;
    }
    done += l;
  }
  return { trees, lamps };
}
