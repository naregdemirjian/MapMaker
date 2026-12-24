// Look 6 of the galaxies (D3018): the hand a galaxy's photograph shows. No two real ones are taken and printed alike:
// where a galaxy stands in our own sky says how many of our stars stand before it, and how much our own dust warms its
// light; the observers chose how long to look (how many far galaxies show behind it) and how much of hydrogen's own light
// to take beside the broad colours; the printer, how hard and how dark the print is. It goes by the galaxy's lot, within
// what two dozen photographs of real galaxies show, well known and little known (the dark sky 2 to 17 of 255, from teal
// to brown; the arms' red and blue against their green 0.89 to 1.23 and 0.81 to 1.19; the colours a third weaker than the
// study's in half of them); of dull ones, only so far. One galaxy is always taken and printed alike.
import { uni } from './galaxy6-lots.ts';

type V3 = readonly [number, number, number];
export interface Print6 {
  /** How many stars stand before the galaxy (1: as the study settled them), and how many far galaxies show behind it (1: all there are). */
  front: number; far: number;
  /** The balance of the three colours, and how strong they are; how strong hydrogen's light is beside the stars'. */
  balance: V3; vivid: number; pink: number;
  /** What the arms' broad light shows as (of 1), how strongly light and shade stand there; the dark sky's grey, and its colour. */
  grey: number; contrast: number; sky: number; skyColour: V3;
}
/** The study's print, and the default Milky Way's. */
export const PLAIN_PRINT: Print6 = { front: 1, far: 1, balance: [1, 1, 1], vivid: 1, pink: 1, grey: 0.46, contrast: 1.35, sky: 9 / 255, skyColour: [0.72, 0.86, 1.42] };
/** The most stars before a galaxy (of 1). */
export const MOST_FRONT = 3;

/** The dark sky's colours, from bluish over grey to brownish. */
const SKIES: readonly V3[] = [[0.72, 0.92, 1.36], [0.98, 0.98, 1.04], [1.2, 0.94, 0.86]];

/** The print of a galaxy, by its lot. */
export function printOf(lot: number): Print6 {
  const u = (k: number, a: number, b: number): number => a + (b - a) * uni(0, k, 0, lot * 1000 + 95);
  // (how high over our own disc it stands: the sine of the angle; none is seen through the disc itself)
  const high = u(0, 0.2, 1), dust = 0.03 * (1 / high - 1), warm = dust + u(1, -0.11, 0.09), t = u(2, 0, 2), sky = SKIES[Math.floor(t)].map((v, i) => v + (t % 1) * (SKIES[Math.floor(t) + 1][i] - v)) as unknown as V3;
  return {
    front: Math.min((0.5 / high) ** 1.2, MOST_FRONT), far: 2 ** u(3, -1.6, 0), balance: [1 + warm, 1 + u(9, -0.03, 0.03), 1 / (1 + warm)], vivid: u(8, 0.7, 1.12), pink: 2 ** u(4, -1, 0.5),
    grey: u(5, 0.42, 0.5), contrast: u(6, 1.22, 1.55), sky: 2 ** u(7, 2, 3.8) / 255, skyColour: sky,
  };
}
