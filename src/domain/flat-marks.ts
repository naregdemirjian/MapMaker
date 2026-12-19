// The drawn parts of a look (D631): what the drawing needs to know that is not the drawing itself, kept apart so Node tests reach it.
import type { FlatUnit } from './flat.ts';

/** The spacing of the drawing grid, plan metres: a round length in the map's unit, near `want` pixels across at `mpp` metres a pixel. */
export function gridStep(mpp: number, want: number, unit: Pick<FlatUnit, 'metres'>): number {
  const raw = Math.max(1e-6, (mpp * want) / unit.metres), p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p * unit.metres;
}
