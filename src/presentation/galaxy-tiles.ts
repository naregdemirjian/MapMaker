// (D909, D910) The one final path's tiles and the tests' tiny final pictures, shared by posters (galaxy-poster.ts) and
// shots' frames (galaxy-frames.ts).

/** The final path's tiles (px a side): the whole picture's grid, whatever pieces its file is cut into. */
export const FINAL_TILE = 512;

/** The final path's tiles within a piece of the picture (x, y, w by h px): the whole picture's grid of `T`, cut by the piece. */
export function tilesIn(x: number, y: number, w: number, h: number, T = FINAL_TILE): Array<[number, number, number, number]> {
  const out: Array<[number, number, number, number]> = [];
  for (let ty = Math.floor(y / T) * T; ty < y + h; ty += T) for (let tx = Math.floor(x / T) * T; tx < x + w; tx += T) {
    const x0 = Math.max(x, tx), y0 = Math.max(y, ty), x1 = Math.min(x + w, tx + T), y1 = Math.min(y + h, ty + T);
    if (x1 > x0 && y1 > y0) out.push([x0, y0, x1 - x0, y1 - y0]);
  }
  return out;
}

/** (D909) For the tests: final pictures with a few samples and small maps (the plan's "hook for tiny renders"); null as asked. */
let tiny: { samples: number; smallSamples: number; map: number } | null = null;
export function setTinyFinals(t: { samples: number; smallSamples: number; map: number } | null): void { tiny = t; }
/** (D910) The tiny final pictures asked for by the tests, if any (shots' frames take them too). */
export const finalTiny = (): { samples: number; smallSamples: number; map: number } | null => tiny;

