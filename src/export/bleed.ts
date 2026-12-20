// (D637) A PDF with bleed and crop marks: where the page, the trim, the bleed and the marks stand (pure, shared by the
// poster's window and the data service that writes the file).
/** (D637) The most bleed, and the room the crop marks take beyond it: a gap, then the marks' length (millimetres). */
export const MOST_BLEED_MM = 20, MARK_GAP_MM = 1, MARK_LEN_MM = 4;
/** The page of a PDF with bleed: the paper and the bleed, the marks' room round them; and where things stand on it (points). */
export function bleedPage(paperMm: readonly [number, number], bleedMm: number) {
  const pt = (mm: number) => (mm / 25.4) * 72, room = MARK_GAP_MM + MARK_LEN_MM + 1;
  const edge = pt(room), trim = pt(bleedMm + room), [w, h] = paperMm.map(pt);
  return {
    media: [0, 0, w + 2 * trim, h + 2 * trim] as const,
    trim: [trim, trim, trim + w, trim + h] as const,
    bleed: [edge, edge, w + 2 * trim - edge, h + 2 * trim - edge] as const,
    /** The crop marks, as lines [x0, y0, x1, y1]: two at each corner of the trim, in the room beyond the bleed. */
    marks: ([[trim, trim, -1, -1], [trim + w, trim, 1, -1], [trim, trim + h, -1, 1], [trim + w, trim + h, 1, 1]] as const).flatMap(([cx, cy, sx, sy]) => {
      const a = pt(bleedMm + MARK_GAP_MM), b = pt(bleedMm + MARK_GAP_MM + MARK_LEN_MM);
      return [[cx + sx * a, cy, cx + sx * b, cy], [cx, cy + sy * a, cx, cy + sy * b]] as Array<[number, number, number, number]>;
    }),
  };
}
