// The sea floor by the coasts and small islands (D2000, D2001): data/terrain/sea-mends.bin, from GEBCO_2026. The Terrain
// Tiles have 0 m for the sea in many straight-edged squares by the shores, and false land in some; here is the depth of
// those places, on cells of one minute of arc in blocks of ten by ten, each with how far it stands for the tiles' own.
// With it: the tiles of zoom 8 whose land comes from Mapterhorn (small islands), and those by dry basins (the Dead Sea,
// Qattara, the Caspian's shores: what lies under the sea there is land); and the land Mapterhorn has a hole for. How it is laid and made:
// docs/research/earth-edges/kit/README.md. Read by the composer of the close-in heights (edge-tiles.ts).
import type { ElevationGrid } from './grid.ts';

/** Blocks round the Earth and from pole to pole (from 180° W and 90° N), and cells along a block's side. */
export const BLOCKS_X = 2160, BLOCKS_Y = 1080, BLOCK = 10;

export interface SeaMends {
  /** Which block of `depth` and `weight` lies at a place of the Earth (row by row), -1 where none is kept. */
  index: Int32Array;
  /** A hundred cells a block, row by row: the depth (metres, below 0), and its weight: 0 (the tile's own) to 15 (all from here), 16 more where no land is, whatever the tile says. */
  depth: Int16Array; weight: Uint8Array;
  /** Tiles of zoom 8 (row × 256 + column): whose land is Mapterhorn's; those by dry basins; those of them that no sea comes near (D2002). */
  islands: Set<number>; low: Set<number>; inland: Set<number>;
  /** Islands Mapterhorn has nothing of (Visokoi; D2002): GEBCO's heights, the sea round them too, on its cells of a quarter of a minute: the first one's column (from 180° W) and row (from 90° N), how many across and down. */
  lands: Array<{ x: number; y: number; w: number; h: number; heights: Int16Array }>;
}

/** The mends from the shipped grid's numbers. */
export function readSeaMends(g: ElevationGrid): SeaMends {
  const t = g.data, W = g.width, per = W / BLOCK, n = t[0] + t[1] * 32768, first = t[3], rows = Math.ceil(n / per) * BLOCK;
  if (!(n >= 0) || t.length < (first + 2 * rows) * W) throw new Error('Damaged sea-mends file');
  const index = new Int32Array(BLOCKS_X * BLOCKS_Y).fill(-1), depth = new Int16Array(n * 100), weight = new Uint8Array(n * 100);
  for (let b = 0; b < n; b++) {
    index[t[5 + 2 * b] * BLOCKS_X + t[4 + 2 * b]] = b;
    const from = (first + Math.floor(b / per) * BLOCK) * W + (b % per) * BLOCK;
    for (let j = 0; j < BLOCK; j++) for (let i = 0; i < BLOCK; i++) {
      const at = from + j * W + i, to = b * 100 + j * BLOCK + i;
      depth[to] = t[at]; weight[to] = t[at + rows * W];
    }
  }
  const pairs = (at: number, count: number) => { const s = new Set<number>(); for (let k = 0; k < count; k++) s.add(t[at + 2 * k + 1] * 256 + t[at + 2 * k]); return s; };
  const at = 4 + 2 * n, then = at + 2 * t[2], last = then + 1 + 2 * t[then], lands: SeaMends['lands'] = [];
  let p = last + 1 + 2 * t[last];
  for (let k = t[p++]; k > 0; k--) {
    const w = t[p + 4], h = t[p + 5];
    lands.push({ x: t[p] * 240 + t[p + 1], y: t[p + 2] * 240 + t[p + 3], w, h, heights: Int16Array.from(t.subarray(p + 6, p + 6 + w * h)) });
    p += 6 + w * h;
  }
  return { index, depth, weight, islands: pairs(at, t[2]), low: pairs(then + 1, t[then]), inland: pairs(last + 1, t[last]), lands };
}

/** No mends at all: the tiles as they are (tests; a file that could not be read). */
export const NO_MENDS: SeaMends = { index: new Int32Array(BLOCKS_X * BLOCKS_Y).fill(-1), depth: new Int16Array(0), weight: new Uint8Array(0), islands: new Set(), low: new Set(), inland: new Set(), lands: [] };
