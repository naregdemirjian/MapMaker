// (D6011) The plain arithmetic of the Antique chart: the ruler of light-years along its frame, the points of an
// engraved star, the folds of its sheet and the whole-number noise its parchment and washes are made from. Nothing
// here draws; the drawings are in render-engine/star-antique.ts.

/** A whole number scrambled into a fraction from 0 to 1 (the same on every machine). */
export function lot(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth lumps one unit across, from 0 to 1; with `wrap` they repeat every `wrap` units without a seam. */
export function lumps(x: number, y: number, seed: number, wrap = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const at = (i: number, j: number): number => (wrap ? lot(((i % wrap) + wrap) % wrap, ((j % wrap) + wrap) % wrap, seed) : lot(i, j, seed));
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Lumps within lumps (each layer half the size and half the strength of the one before), from 0 to 1. */
export function billows(x: number, y: number, seed: number, layers = 4): number {
  let v = 0, w = 0.5, total = 0;
  for (let i = 0; i < layers; i++, w /= 2) { v += w * lumps(x * (1 << i), y * (1 << i), seed + i * 31); total += w; }
  return v / total;
}

export interface ChartTick {
  /** Where it stands along the frame's side (pixels). */
  at: number;
  /** Light-years from the map's middle (never negative: a ruler counts both ways from 0). */
  ly: number;
  /** One of the long ticks, which carry a number. */
  major: boolean;
  /** How many small steps it is from the map's middle (the blocks between ticks alternate by it). */
  n: number;
}

/** The steps a chart's ruler may count in, in light-years: a long tick, and how many small ones make it. */
const RULER_STEPS: Array<[number, number]> = [[0.5, 5], [1, 5], [2, 4], [5, 5], [10, 5], [20, 4], [50, 5], [100, 5], [200, 4], [500, 5], [1000, 5], [2000, 4], [5000, 5]];

/**
 * The step of the ruler at a scale: the smallest long step that is at least `least` pixels on the picture, and the
 * small step that divides it. The ruler is the map's own (light-years from its middle), so its ticks slide along
 * the frame with the map and grow apart as the map is zoomed in, until a finer step takes over.
 */
export function rulerStep(pxPerLy: number, least: number): { major: number; minor: number } {
  const [major, parts] = RULER_STEPS.find(([s]) => s * pxPerLy >= least) ?? RULER_STEPS[RULER_STEPS.length - 1];
  return { major, minor: major / parts };
}

/**
 * The ticks along one side of the chart's frame. `origin` is where the map's middle falls along that side (pixels),
 * `pxPerLy` the scale, `lo` to `hi` the side itself. With `reach` (light-years) the ruler ends where the map does.
 */
export function chartTicks(origin: number, pxPerLy: number, lo: number, hi: number, least: number, reach = Infinity): { major: number; minor: number; ticks: ChartTick[] } {
  const { major, minor } = rulerStep(pxPerLy, least), ticks: ChartTick[] = [];
  if (!(pxPerLy > 0) || !(hi > lo)) return { major, minor, ticks };
  const s = minor * pxPerLy, parts = Math.round(major / minor);
  const most = Number.isFinite(reach) ? Math.floor(reach / minor + 1e-9) : Infinity;
  const first = Math.max(-most, Math.ceil((lo - origin) / s - 1e-9)), last = Math.min(most, Math.floor((hi - origin) / s + 1e-9));
  for (let n = first; n <= last && ticks.length < 4000; n++) ticks.push({ at: origin + n * s, ly: Math.abs(n) * minor, major: n % parts === 0, n });
  return { major, minor, ticks };
}

/** A number of light-years as the ruler writes it: no needless digits. */
export function rulerNumber(ly: number): string {
  return String(Math.round(ly * 100) / 100);
}

/**
 * The outline of an engraved star: `points` points of radius `r`, the hollows between them at `inner` of it; with
 * `short` every second point is that share shorter (a compass star). The first point stands straight up; `turn`
 * turns it (radians, clockwise on the picture). Returned as [x, y] pairs round (0, 0), y downwards.
 */
export function starOutline(points: number, r: number, inner: number, short = 1, turn = 0): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < points * 2; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / points;
    const d = i % 2 ? r * inner : (i / 2) % 2 ? r * short : r;
    out.push([Math.cos(a) * d, Math.sin(a) * d]);
  }
  return out;
}

/** How many points an engraved star has by its standing: an ordinary star four, a major star six, a capital eight. */
export function pointsOf(rank: number): 4 | 6 | 8 {
  return rank === 2 ? 8 : rank === 1 ? 6 : 4;
}

/** The folds of a sheet folded "in two", "in four"…: where each fold lies, as shares of the sheet's width and height. */
export function foldsOf(kind: string): { across: number[]; down: number[] } {
  const m = /^(\d)x(\d)$/.exec(kind), nx = m ? Number(m[1]) : 2, ny = m ? Number(m[2]) : 1;
  const cuts = (n: number): number[] => Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i + 1) / n);
  return { across: cuts(nx), down: cuts(ny) };
}
