// Where the line of words of a border pointed at stands (D9013): above its land, in its middle, as ever; where a
// country's name stands there, at the nearest place clear of the names. (Without the app, so that a test can read it.)

/** A box on the picture, in pixels: its left upper corner and its size. */
export interface Box { x: number; y: number; w: number; h: number }

/** The box round a name as drawn: by its middle, its size and its turning in degrees. */
export function boxOfName(x: number, y: number, w: number, h: number, angle = 0): Box {
  const r = (angle * Math.PI) / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)), bw = w * c + h * s, bh = w * s + h * c;
  return { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh };
}

const over = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * The left upper corner for a line of words (`w` by `h`) about the land with this outline (`land`), on a picture of
 * this size: above the land, below it, farther above, each in the middle, at its left end and at its right; the first
 * that covers no name, else the one that covers least.
 */
export function wordsPlace(land: Box, w: number, h: number, width: number, height: number, names: readonly Box[]): [number, number] {
  const mid = land.x + land.w / 2 - w / 2, left = land.x, right = land.x + land.w - w, above = land.y - h - 6, below = land.y + land.h + 6;
  let best: [number, number] = [0, 0], least = Infinity;
  for (const y0 of [above, below, above - h - 4, below + h + 4, above - 2 * (h + 4)]) for (const x0 of [mid, left, right]) {
    const x = Math.max(4, Math.min(width - w - 4, x0)), y = Math.max(4, Math.min(height - h - 4, y0)), at = { x, y, w, h };
    let covers = 0;
    for (const n of names) covers += over(at, { x: n.x - 2, y: n.y - 2, w: n.w + 4, h: n.h + 4 });
    if (covers < least) { best = [x, y]; least = covers; if (!covers) return best; }
  }
  return best;
}
