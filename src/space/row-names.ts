// Where the names of the solar system side by side are written (D5000): each level and off its own body, over the planets,
// under the dwarf planets (or over them), and to the right of the moons (or left): as the row is turned, so do these ways.
// Where neighbours stand too close for that, a planet's name is held out on a thin line, one above the other as flags on
// poles of different lengths; one with no room at all is left out until the view is closed in on. No name lies on
// another, on another's line or on another body.

/** A body as drawn (pixels): its middle and radius; `ring`: it takes up as well an ellipse that far out along the row (in its radii), that flat, turned so (radians): Saturn's rings, a star's longer points. */
export interface RowDisc { id: number; x: number; y: number; r: number; ring?: { out: number; flat: number; turn: number } }
/** A name to be written: its body, which way from it (a unit vector), and its size over the body (its lines one above the other) and held out (in one line). */
export interface RowName { id: number; out: readonly [number, number]; w: number; h: number; lineW: number; lineH: number; /** From the body's rim to its name. */ off: number; /** How many lines out it may be held; 0: only by its body. */ far: number; /** Whether it may stand on the other side of its body instead. */ otherSide?: boolean }
/**
 * Where it goes: the middle of its box; whether that is on the other side of its body; held out, the line to it from its
 * body, and whether its lines hang there one under the other (else they stand in one line).
 */
export interface PlacedName { x: number; y: number; other?: boolean; held?: { from: [number, number]; to: [number, number]; hung: boolean } }

type Box = [number, number, number, number];
type Line = [number, number, number, number];
/** The room left between two names. */
const BETWEEN = 6;

const meets = (a: Box, b: Box, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
/** Whether a box lies on a body (its rings too). */
function onDisc(b: Box, d: RowDisc): boolean {
  const dx = Math.max(b[0] - d.x, 0, d.x - b[2]), dy = Math.max(b[1] - d.y, 0, d.y - b[3]);
  if (dx * dx + dy * dy < d.r * d.r) return true;
  if (!d.ring) return false;
  const c = Math.cos(d.ring.turn), s = Math.sin(d.ring.turn), A = d.r * d.ring.out, B = A * d.ring.flat;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 2; j++) {
    const x = b[0] + ((b[2] - b[0]) * i) / 8 - d.x, y = b[1] + ((b[3] - b[1]) * j) / 2 - d.y, p = (x * c + y * s) / A, q = (y * c - x * s) / B;
    if (p * p + q * q < 1) return true;
  }
  return [1, -1].some((e) => { const x = d.x + e * A * c, y = d.y + e * A * s; return x > b[0] && x < b[2] && y > b[1] && y < b[3]; });
}
/** Whether a line crosses a box (grown by `m`). */
function crosses(l: Line, b: Box, m = 0): boolean {
  let t0 = 0, t1 = 1;
  const dx = l[2] - l[0], dy = l[3] - l[1];
  for (const [p, q] of [[-dx, l[0] - b[0] + m], [dx, b[2] + m - l[0]], [-dy, l[1] - b[1] + m], [dy, b[3] + m - l[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}
const lineOn = (l: Line, d: RowDisc): boolean => {
  const dx = l[2] - l[0], dy = l[3] - l[1], n = dx * dx + dy * dy, f = n ? Math.max(0, Math.min(1, ((d.x - l[0]) * dx + (d.y - l[1]) * dy) / n)) : 0;
  return Math.hypot(l[0] + dx * f - d.x, l[1] + dy * f - d.y) < d.r + 1;
};

/**
 * The names placed (by their body's id; one that has no room is not among them). Those first in the list are placed first
 * where not all have room. `page`: how large the picture is; a name held out stands within it.
 */
export function placeRowNames(names: RowName[], discs: RowDisc[], page: { w: number; h: number } = { w: Infinity, h: Infinity }): Map<number, PlacedName> {
  const placed = new Map<number, PlacedName>(), body = new Map(discs.map((d) => [d.id, d]));
  const boxes: Box[] = [], lines: Line[] = [];
  const around = (x: number, y: number, w: number, h: number): Box => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
  /** By its body: off its rim, whichever way that is, however wide the name. */
  const beside = (n: RowName, d: RowDisc, way = 1): [number, number] => {
    const D = (d.r + n.off + (Math.abs(n.out[0]) * n.w + Math.abs(n.out[1]) * n.h) / 2) * way;
    return [d.x + n.out[0] * D, d.y + n.out[1] * D];
  };
  const all = names.flatMap((n) => { const d = body.get(n.id); if (!d) return []; const [x, y] = beside(n, d); return [{ n, d, x, y, box: around(x, y, n.w, n.h) }]; });
  const offDiscs = (b: Box, own: number) => !discs.some((d) => d.id !== own && onDisc(b, d));
  const onPage = (b: Box) => b[0] >= 2 && b[1] >= 2 && b[2] <= page.w - 2 && b[3] <= page.h - 2;
  const free = (b: Box, own: number) => !boxes.some((q) => meets(b, q, BETWEEN)) && !lines.some((l) => crosses(l, b, 3)) && offDiscs(b, own);
  const keep = (id: number, p: PlacedName, b: Box, l?: Line) => { placed.set(id, p); boxes.push(b); if (l) lines.push(l); };

  // The names with room of their own first; then the crowded ones, each run from the end its flags fly away from.
  const crowded: typeof all = [];
  for (const a of all) {
    if (offDiscs(a.box, a.n.id) && !all.some((q) => q !== a && meets(a.box, q.box, BETWEEN))) keep(a.n.id, { x: a.x, y: a.y }, a.box);
    else crowded.push(a);
  }
  // (Planets, dwarf planets and moons, each held out the same way: in the order they were given in.)
  const kinds = [...new Set(crowded.map((a) => a.n.out))];
  for (const out of kinds) {
    const right = out[0] >= -1e-6;
    const run = crowded.filter((a) => a.n.out === out).sort((a, b) => (right ? b.d.x - a.d.x : a.d.x - b.d.x));
    /** Whether a name written by its body would stand where a neighbour's own has to be held out. */
    const inTheWay = (b: Box, own: number) => run.some(({ n, d }) => n.id !== own && !placed.has(n.id) && crosses([d.x, d.y, d.x + out[0] * (d.r + n.lineH * 6), d.y + out[1] * (d.r + n.lineH * 6)], b, 3));
    for (const { n, d, x, y, box } of run) {
      if (free(box, n.id) && !(n.far && inTheWay(box, n.id))) { keep(n.id, { x, y }, box); continue; }
      if (n.otherSide) {
        const [ox, oy] = beside(n, d, -1), b = around(ox, oy, n.w, n.h);
        if (free(b, n.id)) { keep(n.id, { x: ox, y: oy, other: true }, b); continue; }
      }
      const step = n.lineH + BETWEEN + 0.5, first = Math.ceil((d.r + n.off + n.lineH / 2) / step);
      held: for (let k = first; k < first + n.far; k++) {
        const ex = d.x + out[0] * k * step, ey = d.y + out[1] * k * step, l: Line = [d.x + out[0] * (d.r + 2), d.y + out[1] * (d.r + 2), ex, ey];
        if (boxes.some((q) => crosses(l, q, 2)) || discs.some((q) => q.id !== n.id && lineOn(l, q))) continue;
        // (Several lines hang one under the other from the line's end, or stand in one line there.)
        for (const hung of n.h > n.lineH * 1.5 ? [true, false] : [false]) {
          const w = hung ? n.w : n.lineW, h = hung ? n.h : n.lineH, cx = ex + (right ? 1 : -1) * (4 + w / 2), cy = ey + (h - n.lineH) / 2, b = around(cx, cy, w, h);
          if (!onPage(b) || !free(b, n.id)) continue;
          keep(n.id, { x: cx, y: cy, held: { from: [l[0], l[1]], to: [ex, ey], hung } }, b, l);
          break held;
        }
      }
    }
  }
  return placed;
}
