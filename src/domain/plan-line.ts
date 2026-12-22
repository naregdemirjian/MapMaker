// What a line drawn on the map in Plan is (D662, D668): a border, when it runs from edge to edge of a country; a country's
// outline, when it closes; else an arrow. Judged as it is drawn, on the picture itself: in pixels of the screen, by whose
// land lies under each of its points. Pure: `at` says what is under a point (a country's name in the data, FREE for land of
// no one, '' for water and what is no map).

export type Pt = [number, number];
/** Land of no one. */
export const FREE = '\u0000free';
export type LandAt = (x: number, y: number) => string;

/** A stretch of the line through a land, from one edge of it to another: the land, and the line's points from and to. */
export interface Run { land: string; from: number; to: number }
export type DrawnLine =
  | { kind: 'none' }
  | { kind: 'ring'; line: Pt[] }
  | { kind: 'arrow'; line: Pt[] }
  | { kind: 'border'; line: Pt[]; lands: string[]; runs: Run[] };

/** The least a line is long, and a ring; how near its ends come for it to close; the step it is looked at in. */
const LEAST = 25, RING = 130, CLOSES = 22, STEP = 2.5;
/** How far an end is led on to an edge close by; how far past it the line then goes. */
const LEAD = 16, PAST = 2.5;
/** A crossing shorter than this counts for nothing; so far beyond what it crosses a line may go and still be a border. */
const CROSSING = 12, BEYOND = 36;
/** A piece of land smaller than this (square pixels) is none. */
export const LEAST_PIECE = 225;

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lengthOf = (l: readonly Pt[]): number => { let n = 0; for (let i = 1; i < l.length; i++) n += dist(l[i - 1], l[i]); return n; };
/** The same line with a point at every step of its length. */
export function resampled(l: readonly Pt[], step: number): Pt[] {
  if (!l.length) return [];
  const out: Pt[] = [l[0]];
  let need = step;
  for (let i = 1; i < l.length; i++) {
    let [a, b] = l[i - 1];
    const [c, d] = l[i];
    let s = Math.hypot(c - a, d - b);
    while (s >= need) { const f = need / s; a += (c - a) * f; b += (d - b) * f; out.push([a, b]); s -= need; need = step; }
    need -= s;
  }
  out.push(l[l.length - 1]);
  return out;
}
/** The line with the hand's trembling taken out, its ends where they were (or, closed, all round). */
export function softened(l: Pt[], times: number, closed = false): Pt[] {
  const n = l.length;
  for (let k = 0; k < times; k++) l = l.map((q, i) => {
    if (!closed && (i === 0 || i === n - 1)) return q;
    const a = l[(i + n - 1) % n], b = l[(i + 1) % n];
    return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4];
  });
  return l;
}

/** The nearest place that is not of this land, a little beyond the edge (null: none within reach). */
function edgeNear(at: LandAt, p: Pt, land: string): Pt | null {
  // (Outwards ring by ring, so that an edge close by is found with a few looks.)
  let best = Infinity, got: Pt = p;
  const look = (x: number, y: number) => { const d = Math.hypot(x, y); if (d < best && d <= LEAD && at(p[0] + x, p[1] + y) !== land) { best = d; got = [p[0] + x, p[1] + y]; } };
  for (let r = 1; r <= LEAD && r <= best; r++) for (let k = -r; k <= r; k++) { look(k, -r); look(k, r); look(-r, k); look(r, k); }
  return best < Infinity ? [got[0] + ((got[0] - p[0]) / best) * PAST, got[1] + ((got[1] - p[1]) / best) * PAST] : null;
}
/** Straight on from an end until it leaves the land it is in (a line made a border by hand). */
function straightOut(at: LandAt, p: Pt, from: Pt, land: string, most: number): Pt | null {
  const d = dist(p, from) || 1, u: Pt = [(p[0] - from[0]) / d, (p[1] - from[1]) / d];
  for (let k = 1; k < most; k++) { const x = p[0] + u[0] * k, y = p[1] + u[1] * k; if (at(x, y) !== land) return [x + u[0] * PAST, y + u[1] * PAST]; }
  return null;
}

/**
 * What the line is. `sure`: it is to be a border (an arrow made one by hand): its ends go straight on to the edge, however
 * far, and what it reaches beyond counts for nothing. (`far`: how far that may be, the picture's size.)
 */
export function judgeLine(drawn: readonly Pt[], at: LandAt, { sure = false, far = 4000 }: { sure?: boolean; far?: number } = {}): DrawnLine {
  const length = lengthOf(drawn);
  if (length < LEAST) return { kind: 'none' };
  const gap = dist(drawn[0], drawn[drawn.length - 1]);
  if (length > RING && gap < Math.max(CLOSES, length * 0.13)) {
    let a = 0;
    drawn.forEach((q, i) => { const r = drawn[(i + 1) % drawn.length]; a += q[0] * r[1] - r[0] * q[1]; });
    if (Math.abs(a) / 2 > length * length * 0.02) return { kind: 'ring', line: softened(resampled([...drawn, drawn[0]], STEP).slice(0, -1), 6, true) };
  }
  const arrow: DrawnLine = { kind: 'arrow', line: [...drawn] };
  let line = softened(resampled(drawn, STEP), 5);
  // An end inside the land it goes on through is led to the edge close by; one just outside is left where it is.
  const lead = (l: Pt[]): Pt[] => {
    const land = at(...l[0]);
    if (!land) return [];
    let k = 1;
    while (k < l.length && k * STEP < 30 && at(...l[k]) === land) k++;
    if (k * STEP < 30) return [];
    const e = edgeNear(at, l[0], land) ?? (sure ? straightOut(at, l[0], l[Math.min(l.length - 1, 6)], land, far) : null);
    return e ? resampled([e, l[0]], STEP).slice(0, -1) : [];
  };
  const before = lead(line), after = lead([...line].reverse());
  line = [...before, ...line, ...after.reverse()];
  const lands = line.map((p) => at(...p)), runs: Run[] = [];
  let crossed = 0, first = -1, last = -1;
  for (let i = 0; i < lands.length;) {
    let j = i;
    while (j < lands.length && lands[j] === lands[i]) j++;
    if (lands[i] && i > 0 && j < lands.length && (j - i) * STEP >= CROSSING) {
      crossed += j - i;
      runs.push({ land: lands[i], from: i, to: j });
      if (first < 0) first = i;
      last = j;
    }
    i = j;
  }
  // (How far it reaches beyond what it crosses: on land hardly at all, or it is on its way somewhere.)
  // At sea it may begin the further out the more land it crosses.
  const goesOn = (l: string[]): boolean => { const on = l.filter(Boolean).length * STEP, sea = l.length * STEP - on; return on + 0.28 * sea > (on ? BEYOND : Math.max(BEYOND, 0.1 * crossed * STEP)); };
  // (Over a narrow neck of land, from sea to sea: most of it may lie beside.)
  const fromSeaToSea = !lands.slice(0, first).some(Boolean) && !lands.slice(last).some(Boolean);
  if (!runs.length || crossed * STEP < lengthOf(line) * (fromSeaToSea ? 0.4 : 0.55)) return arrow;
  if (!sure && (goesOn(lands.slice(0, first)) || goesOn(lands.slice(last)))) return arrow;
  return { kind: 'border', line, lands: [...new Set(runs.map((r) => r.land))], runs };
}

/** An arrow as a line was drawn: from its first point over the bend that passes its middle to its last. */
export function arrowOf(l: readonly Pt[]): { from: Pt; bend: Pt; to: Pt } {
  const from = l[0], to = l[l.length - 1], half = resampled(l, 2), m = half[half.length >> 1];
  return { from, to, bend: [2 * m[0] - (from[0] + to[0]) / 2, 2 * m[1] - (from[1] + to[1]) / 2] };
}
/** The points of an arrow's bow, evenly along it. */
export function bowOf(from: Pt, bend: Pt, to: Pt, parts = 24): Pt[] {
  return Array.from({ length: parts + 1 }, (_, i) => { const t = i / parts, u = 1 - t; return [u * u * from[0] + 2 * u * t * bend[0] + t * t * to[0], u * u * from[1] + 2 * u * t * bend[1] + t * t * to[1]]; });
}
/** How near a line passes a point. */
export function nearLine(l: readonly Pt[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1], dx = l[i][0] - ax, dy = l[i][1] - ay, n = dx * dx + dy * dy, t = n ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / n)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
