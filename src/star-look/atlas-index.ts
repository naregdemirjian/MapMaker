// (D6009) The index squares of the Atlas frame, as plain arithmetic: which square a place of the map lies in, and
// which letters and numbers stand along a frame that shows a part of the map. The squares belong to the map (they
// are measured in its light-years from its middle, and their size follows the map's own size, never the zoom), so a
// place keeps its square however the map is slid or zoomed.

/** The sizes an index square may have, in light-years. */
export const INDEX_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];

/** A, B … Z, AA, AB … */
export function indexLetters(i: number): string {
  let s = '';
  for (let n = Math.floor(i); n >= 0; n = Math.floor(n / 26) - 1) s = String.fromCharCode(65 + (n % 26)) + s;
  return s;
}

/**
 * The side of an index square for a map of this radius: the size set by hand (`fixed`, light-years), or the
 * smallest of INDEX_STEPS that leaves the map at most twelve squares across.
 */
export function indexStep(radiusLy: number, fixed = 0): number {
  if (fixed > 0) return fixed;
  const across = 2 * Math.max(1, radiusLy);
  return INDEX_STEPS.find((s) => across / s <= 12) ?? INDEX_STEPS[INDEX_STEPS.length - 1];
}

/** How many squares lie on each side of the map's middle: the index is 2n squares across and 2n down. */
export function indexHalf(radiusLy: number, step: number): number {
  return Math.max(1, Math.ceil(Math.max(1, radiusLy) / step - 1e-9));
}

/**
 * The square a place lies in (light-years from the map's middle, x to the right, y up): its column from the left
 * (0 is A) and its row from the top (0 is 1), or null beyond the index.
 */
export function indexSquare(x: number, y: number, radiusLy: number, step: number): { col: number; row: number; name: string } | null {
  const n = indexHalf(radiusLy, step);
  const col = Math.floor(x / step + 1e-9) + n, row = Math.floor(-y / step + 1e-9) + n;
  if (col < 0 || row < 0 || col >= 2 * n || row >= 2 * n) return null;
  return { col, row, name: `${indexLetters(col)}${row + 1}` };
}

export interface IndexMark {
  /** What is written: a column's letters or a row's number. */
  text: string;
  /** Where it is written along the frame's side, and the part of the side its square takes (pixels). */
  at: number; from: number; to: number;
}

/**
 * The marks along one side of a frame. `origin` is where the map's middle falls along that side (pixels) and
 * `pxPerLy` the scale; `lo` to `hi` is the side itself. For the columns (`down` false) the squares run to the
 * right; for the rows (`down` true) they are counted downwards. A square that shows only in part keeps its mark
 * at the middle of the part that shows, so the marks slide along the frame with the map; one whose part is
 * narrower than `least` pixels has none. `ticks` are the squares' edges that fall on the side.
 */
export function indexMarks(origin: number, pxPerLy: number, lo: number, hi: number, radiusLy: number, step: number, down: boolean, least = 0): { marks: IndexMark[]; ticks: number[] } {
  const n = indexHalf(radiusLy, step), s = step * pxPerLy, marks: IndexMark[] = [], ticks: number[] = [];
  if (!(s > 0) || !(hi > lo)) return { marks, ticks };
  const first = Math.max(-n, Math.floor((lo - origin) / s)), last = Math.min(n - 1, Math.ceil((hi - origin) / s));
  for (let i = first; i <= last; i++) {
    const a = origin + i * s, b = a + s, from = Math.max(lo, a), to = Math.min(hi, b);
    if (a > lo && a < hi) ticks.push(a);
    if (i === n - 1 && b > lo && b < hi) ticks.push(b);
    if (to - from < Math.max(1e-6, least)) continue;
    marks.push({ text: down ? String(i + n + 1) : indexLetters(i + n), at: (from + to) / 2, from, to });
  }
  return { marks, ticks };
}

/** How far in from the picture's edge the Atlas frame's inner line stands (design pixels): the paper round it and its band. */
export function frameInset(kind: string, margin: number, band: number): number {
  return kind === 'atlas' ? Math.max(0, margin) + Math.max(0, band) : 0;
}

/** The three sizes an ordinary star's sign comes in, by its true brightness: 0 faint, 1 middling, 2 bright. */
export function signStep(absMag: number): 0 | 1 | 2 {
  return absMag < 2.5 ? 2 : absMag < 8 ? 1 : 0;
}
