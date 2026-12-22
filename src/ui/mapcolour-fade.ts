// Satellite colours close in (Map Studio, D4011): a finer grid's colours are made a moment after the grid, and the
// picture's far colours lie stretched over it meanwhile. Colours that arrive on a grid already in the picture come in
// over a moment, so that their arrival is not seen; a grid first drawn with its colours on has them at once.
import type { DetailGrid } from '../terrain/detail.ts';

/** How long colours take to come in over the far picture's (ms). */
export const COLOURS_IN_MS = 450;
// (The kit's test slows it to photograph it on the way: kit/planet-close.e2e.ts, FADE.)
const lasts = (): number => (globalThis as { __mapmakerColoursInMs?: number }).__mapmakerColoursInMs ?? COLOURS_IN_MS;
// (The grids drawn without their colours, and when each one's colours were first drawn.)
const bare = new WeakSet<DetailGrid>(), since = new WeakMap<DetailGrid, number>();

/**
 * How far each nested grid's own colours have come in at `now` (ms; 0 to 1, the finer grid first, three at most), a
 * key of it for the picture (empty when all are in), and whether any is still coming (the view is drawn again then).
 */
export function coloursComeIn(grids: readonly DetailGrid[], now: number): { fades: number[]; key: string; coming: boolean } {
  const fades: number[] = [];
  let coming = false;
  for (let i = 0; i < grids.length && i < 3; i++) {
    const g = grids[i];
    if (!g.colour) { bare.add(g); since.delete(g); fades.push(1); continue; }
    let t = since.get(g);
    if (t === undefined) { t = bare.has(g) ? now : -Infinity; since.set(g, t); }
    const x = Math.min(1, Math.max(0, (now - t) / lasts())), f = x * x * (3 - 2 * x);
    if (f < 1) coming = true;
    fades.push(f);
  }
  return { fades, key: coming ? `|in:${fades.map((f) => Math.round(f * 64)).join(',')}` : '', coming };
}
