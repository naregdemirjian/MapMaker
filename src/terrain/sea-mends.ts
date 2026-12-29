// The sea floor by the coasts and small islands (D2000, D2001): data/terrain/sea-mends.bin, from GEBCO_2026. The Terrain
// Tiles have 0 m for the sea in many straight-edged squares by the shores, and false land in some; here is the depth of
// those places, on cells of one minute of arc in blocks of ten by ten, each with how far it stands for the tiles' own.
// With it: the tiles of zoom 8 whose land comes from Mapterhorn (small islands; fjords, bays and lagoons the Terrain Tiles
// have filled), and those by dry basins (the Dead Sea, Qattara, the Caspian's shores: what lies under the sea there is
// land); and what Mapterhorn itself has wrong: a hole for an island, water standing over the sea, a seam between two
// surveys. How it is laid and made: docs/research/earth-edges/kit/README.md. Read by the composer of the close-in heights
// (edge-tiles.ts).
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
  /** Tiles of zoom 8 where Mapterhorn has water as level ground a few metres high (the Saint Lawrence's mouth, 3 m; D2002): at which whole metres, a bit for each. */
  plates: Map<number, number>;
  /** The seam of two surveys in Mapterhorn's land along Alaska's border (D2002): straight pieces, five numbers each: both ends across and down the whole map (0 to 1), and how many metres to go over it to either side. */
  seams: Float64Array;
  /** Where a survey in Mapterhorn's land has its sea a metre or two high, and its waves on it (the Canaries, the San Juan Islands; D2002): boxes, five numbers each: west, north, east and south on the whole map (0 to 1), and how many metres high: land lies higher. */
  seas: Float64Array;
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
  const plates = new Map<number, number>();
  for (let k = t[p++]; k > 0; k--, p += 3) plates.set(t[p + 1] * 256 + t[p], t[p + 2]);
  // (Whole degrees from 180° W, or 90° N, and ten-thousandths of one.)
  const across = (q: number) => (t[q] + t[q + 1] / 1e4) / 360;
  const down = (q: number) => (1 - Math.asinh(Math.tan(((90 - t[q] - t[q + 1] / 1e4) * Math.PI) / 180)) / Math.PI) / 2;
  const twoPlaces = () => { const s = new Float64Array(5 * t[p++]); for (let k = 0; k < s.length; k += 5, p += 9) s.set([across(p), down(p + 2), across(p + 4), down(p + 6), t[p + 8]], k); return s; };
  const seams = twoPlaces(), seas = twoPlaces();
  return { index, depth, weight, islands: pairs(at, t[2]), low: pairs(then + 1, t[then]), inland: pairs(last + 1, t[last]), lands, plates, seams, seas };
}

/** No mends at all: the tiles as they are (tests; a file that could not be read). */
export const NO_MENDS: SeaMends = { index: new Int32Array(BLOCKS_X * BLOCKS_Y).fill(-1), depth: new Int16Array(0), weight: new Uint8Array(0), islands: new Set(), low: new Set(), inland: new Set(), lands: [], plates: new Map(), seams: new Float64Array(0), seas: new Float64Array(0) };
