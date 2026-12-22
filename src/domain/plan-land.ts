// A piece of land found on the map's picture (D668). Land of no one has no edge in the data where it meets the sea, nor has
// a country that was set to hold the sea too: what a line from coast to coast cuts off there is found the way the eye finds
// it, on the picture, and goes into the data as outlines: over the sea beside the coast, and along the line as it was drawn.
//
// The first sheet is the picture drawn on. Where the land goes on beyond it a wider and coarser one follows, up to one with
// the whole world; each only says what lies outside the one before, so what was in view is as exact as it was seen. Pure:
// a sheet is a grid of cells, and says how much of each is land of the kind looked at.
import type { Pt } from './plan-line.ts';

export interface Sheet {
  w: number; h: number;
  /** How much of each cell is land of the kind looked at (0 to 255). */
  cover: Uint8Array;
  /** How big a cell is there on the planet (in any measure, the same on every sheet). */
  area: (x: number, y: number) => number;
  /** Where a place of it lies on the sheet before: [x + a X - b Y, y + b X + a Y] (none on the first). */
  before: { x: number; y: number; a: number; b: number } | null;
  /** Where the edges of the world are on it: the first and the last cell of every row that lie in it. */
  world: { from: Int32Array; to: Int32Array } | null;
  /** All of the world is on it. */
  last: boolean;
}
type SheetAt = (n: number) => Sheet | null;

/** What a cell is marked as. */
const LEFT = 1, RIGHT = 2, WALL = 3;
/** So far (cells) an outline keeps off the coast, where no other land is near. */
const OFF = 6;

const back = (s: Sheet, x: number, y: number): Pt => { const b = s.before!; return [b.x + b.a * x - b.b * y, b.y + b.b * x + b.a * y]; };
const forth = (s: Sheet, x: number, y: number): Pt => { const b = s.before!, n = b.a * b.a + b.b * b.b, u = x - b.x, v = y - b.y; return [(b.a * u + b.b * v) / n, (b.a * v - b.b * u) / n]; };

/**
 * The cells whose middle lies within an outline, given as stretches (x, y, x, y, in cells): on the same side of it as a
 * place that is known to.
 */
export function within(w: number, h: number, edge: Float64Array, [px, py]: Pt): Uint8Array {
  // (Each row from its middle cell to both sides; the middle ones from row to row; the first of them from the place itself.)
  const out = new Uint8Array(w * h), mid = w >> 1, X = mid + 0.5, down = new Uint8Array(h + 1);
  let flip = 0;
  for (let i = 0; i + 3 < edge.length; i += 4) {
    let ax = edge[i], ay = edge[i + 1], bx = edge[i + 2], by = edge[i + 3];
    if (ay > by) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; }
    const k = (bx - ax) / (by - ay);
    for (let y = Math.max(0, Math.ceil(ay - 0.5)), e = Math.min(h, by - 0.5); y < e; y++) {
      const x = Math.max(0, Math.ceil(ax + (y + 0.5 - ay) * k - 0.5));
      if (x < w) out[y * w + x] ^= 1;
    }
    if (ay <= py && by > py) { const x = ax + (py - ay) * k; if (x > px !== x > X) flip ^= 1; }
    if (ax <= X !== bx <= X) { const y = ay + ((X - ax) / (bx - ax)) * (by - ay); down[Math.max(0, Math.min(h, Math.ceil(y - 0.5)))] ^= 1; if (y <= py) flip ^= 1; }
  }
  let is = 1 ^ flip;
  for (let y = 0; y < h; y++) {
    is ^= down[y];
    const from = y * w;
    for (let x = 1; x < w; x++) out[from + x] ^= out[from + x - 1];
    if (out[from + mid] !== is) for (let x = 0; x < w; x++) out[from + x] ^= 1;
  }
  return out;
}

/** All the land that hangs together with some cells, marked. Tells whether it goes on beyond the sheet, and whether it came upon the other side's outside of the sheet before. */
function flood(s: Sheet, least: number, mark: Uint8Array | Uint16Array, from: readonly number[], as: number, other: number, inner: Uint8Array | null, stack: Int32Array): { open: boolean; met: boolean } {
  const { w, h, cover, world } = s;
  let n = 0, open = false, met = false;
  for (const i of from) if (!mark[i] && cover[i] >= least) { mark[i] = as; stack[n++] = i; }
  while (n) {
    const i = stack[--n], x = i % w, y = (i - x) / w, west = world ? world.from[y] : 0, east = world ? world.to[y] : w - 1;
    if (!s.last && (x <= west || x >= east || y === 0 || y === h - 1)) open = true;
    for (let d = 0; d < 4; d++) {
      let j: number;
      if (d === 0) { if (x > west) j = i - 1; else if (s.last && x === west) j = y * w + east; else continue; }
      else if (d === 1) { if (x < east) j = i + 1; else if (s.last && x === east) j = y * w + west; else continue; }
      else if (d === 2) { if (!y) continue; j = i - w; }
      else { if (y === h - 1) continue; j = i + w; }
      const m = mark[j];
      if (!m) { if (cover[j] >= least) { mark[j] = as; stack[n++] = j; } } else if (m === other && !inner?.[i]) met = true;
    }
  }
  return { open, met };
}

/** How much of the planet each side has on a sheet. */
function sizes(s: Sheet, mark: Uint8Array): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0], K = 16;
  for (let by = 0; by < s.h; by += K) for (let bx = 0; bx < s.w; bx += K) {
    let l = 0, r = 0;
    for (let y = by, ye = Math.min(s.h, by + K); y < ye; y++) for (let i = y * s.w + bx, e = Math.min((y + 1) * s.w, i + K); i < e; i++) if (mark[i] === LEFT) l++; else if (mark[i] === RIGHT) r++;
    if (l || r) { const a = s.area(bx + K / 2, by + K / 2); out[LEFT] += l * a; out[RIGHT] += r * a; }
  }
  return out;
}

/** The cells a line passes through, and how far along it (in its points) each is. */
function cellsOf(line: readonly Pt[], w: number, h: number): Map<number, number> {
  const out = new Map<number, number>();
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 4));
    for (let k = 0; k <= n; k++) {
      const x = Math.floor(ax + ((bx - ax) * k) / n), y = Math.floor(ay + ((by - ay) * k) / n);
      if (x >= 0 && y >= 0 && x < w && y < h && !out.has(y * w + x)) out.set(y * w + x, i + k / n);
    }
  }
  return out;
}

/** The cells just outside a sheet, on the next one, beside what is marked so at its rim. */
function beyond(s: Sheet, mark: Uint8Array, as: number, next: Sheet, inner: Uint8Array): number[] {
  const out: number[] = [], { w, h } = s, a = Math.hypot(next.before!.a, next.before!.b);
  const look = (x: number, y: number, dx: number, dy: number) => {
    if (mark[y * w + x] !== as) return;
    for (const k of [0.3, 0.8, 1.3]) {
      const [X, Y] = forth(next, x + 0.5 + dx * (0.5 + k * a), y + 0.5 + dy * (0.5 + k * a)).map(Math.floor), i = Y * next.w + X;
      if (X >= 0 && Y >= 0 && X < next.w && Y < next.h && !inner[i]) { out.push(i); break; }
    }
  };
  for (let y = 0; y < h; y++) { const from = s.world ? Math.min(w - 1, s.world.from[y]) : 0, to = s.world ? Math.max(0, s.world.to[y]) : w - 1; look(from, y, -1, 0); look(to, y, 1, 0); }
  for (let x = 0; x < w; x++) { look(x, 0, 0, -1); look(x, h - 1, 0, 1); }
  return out;
}

/** What is marked on each sheet, and which of its cells the sheet before shows. */
interface Marks { mark: Uint8Array; inner: Uint8Array | null }

/** The next sheet, with what is known from the one before (null: the two sides are one piece of land there). */
function widened(sheetAt: SheetAt, all: Marks[], open: [boolean, boolean, boolean], least: number): Marks | null {
  const n = all.length, s = sheetAt(n - 1)!, next = sheetAt(n);
  if (!next) return null;
  const { w, h } = next, mark = new Uint8Array(w * h), inner = new Uint8Array(w * h), known = all[n - 1].mark;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [u, v] = back(next, x + 0.5, y + 0.5);
    if (u < 0 || v < 0 || u >= s.w || v >= s.h) continue;
    const i = y * w + x, m = known[Math.floor(v) * s.w + Math.floor(u)];
    inner[i] = 1;
    if (m === LEFT || m === RIGHT) mark[i] = m;
  }
  const stack = new Int32Array(w * h);
  for (const k of [LEFT, RIGHT]) {
    if (!open[k]) continue;
    const got = flood(next, least, mark, beyond(s, known, k, next, inner), k, 3 - k, inner, stack);
    if (got.met) return null;
    open[k] = got.open;
  }
  return { mark, inner };
}

/** The outlines, on every sheet up to the one it ends on, of what is marked. */
function outlined(sheetAt: SheetAt, all: Marks[], upTo: number, as: number, least: number, line: readonly Pt[] | null): Pt[][][] {
  // (Land that left the picture may come back into it elsewhere.)
  for (let n = upTo - 1; n >= 0; n--) {
    const s = sheetAt(n)!, next = sheetAt(n + 1)!, { mark } = all[n], from: number[] = [], a = Math.hypot(next.before!.a, next.before!.b);
    const look = (x: number, y: number, dx: number, dy: number) => {
      const i = y * s.w + x;
      if (mark[i] || s.cover[i] < least) return;
      const [X, Y] = forth(next, x + 0.5 + dx * (0.5 + 0.8 * a), y + 0.5 + dy * (0.5 + 0.8 * a)).map(Math.floor);
      if (X >= 0 && Y >= 0 && X < next.w && Y < next.h && all[n + 1].mark[Y * next.w + X] === as) from.push(i);
    };
    for (let y = 0; y < s.h; y++) { look(0, y, -1, 0); look(s.w - 1, y, 1, 0); }
    for (let x = 0; x < s.w; x++) { look(x, 0, 0, -1); look(x, s.h - 1, 0, 1); }
    if (from.length) flood(s, least, mark, from, as, 0, null, new Int32Array(s.w * s.h));
  }
  return Array.from({ length: upTo + 1 }, (_, n) => ringsOf(sheetAt(n)!, all[n].mark, as, least, n ? sheetAt(n - 1)! : null, n ? null : line));
}

/**
 * What a line cuts off, of the land it runs through from one edge to another (`runs`: from which of its points to which):
 * on each sheet its outlines, the land to their left. Of the two parts the one with less land; null where the line parts
 * nothing, or less than `smallest` cells of it.
 */
export function landCutOff(sheetAt: SheetAt, line: readonly Pt[], runs: ReadonlyArray<{ from: number; to: number }>, smallest: number): Pt[][][] | null {
  // (Two lands with a strait between them that hardly shows: they are taken for one only as long as the line then still parts something.)
  for (const least of [128, 200, 240]) {
    const got = parted(sheetAt, line, runs, smallest, least);
    if (got) return got;
  }
  return null;
}
function parted(sheetAt: SheetAt, line: readonly Pt[], runs: ReadonlyArray<{ from: number; to: number }>, smallest: number, least: number): Pt[][][] | null {
  const s = sheetAt(0);
  if (!s) return null;
  const { w, h, cover } = s, N = w * h, wall = cellsOf(line, w, h), piece = new Uint16Array(N), stack = new Int32Array(N);
  for (const i of wall.keys()) piece[i] = 65535;
  // Every piece of land beside the line, and how much of the line lies on its left and on its right.
  const pieces: Array<{ l: number; r: number; open: boolean }> = [{ l: 0, r: 0, open: false }];
  for (const { from, to } of runs) for (let i = Math.max(1, from); i < Math.min(line.length - 1, to); i++) {
    const dx = line[i + 1][0] - line[i - 1][0], dy = line[i + 1][1] - line[i - 1][1], d = Math.hypot(dx, dy) || 1;
    for (const k of [1, -1]) {
      const x = Math.floor(line[i][0] + (2 * k * dy) / d), y = Math.floor(line[i][1] - (2 * k * dx) / d), c = y * w + x;
      if (x < 0 || y < 0 || x >= w || y >= h || cover[c] < least || piece[c] === 65535) continue;
      if (!piece[c]) { if (pieces.length > 60000) continue; pieces.push({ l: 0, r: 0, open: flood(s, least, piece, [c], pieces.length, 0, null, stack).open }); }
      if (k > 0) pieces[piece[c]].l++; else pieces[piece[c]].r++;
    }
  }
  const side = pieces.map((p) => (p.l > 4 * p.r ? LEFT : p.r > 4 * p.l ? RIGHT : 0)), votes = [0, 0, 0], open: [boolean, boolean, boolean] = [false, false, false];
  pieces.forEach((p, i) => { votes[side[i]] += p.l + p.r; if (p.open) open[side[i]] = true; });
  if (!votes[LEFT] || !votes[RIGHT] || votes[0] > votes[LEFT] + votes[RIGHT]) return null;
  const mark = new Uint8Array(N), all: Marks[] = [{ mark, inner: null }], ends = [0, -1, -1];
  for (let i = 0; i < N; i++) if (piece[i]) mark[i] = piece[i] === 65535 ? WALL : side[piece[i]];
  for (let n = 0; ; n++) {
    const size = sizes(sheetAt(n)!, all[n].mark);
    for (const k of [LEFT, RIGHT]) if (!open[k] && ends[k] < 0) ends[k] = n;
    // The smaller part, as soon as it is certain: all of it is there, and at least as much of the other.
    const k = !open[LEFT] && size[LEFT] <= size[RIGHT] ? LEFT : !open[RIGHT] && size[RIGHT] <= size[LEFT] ? RIGHT : 0;
    if (k) {
      if (!ends[k]) { let cells = 0; for (let i = 0; i < N; i++) if (mark[i] === k) cells++; if (cells < smallest) return null; }
      return outlined(sheetAt, all, ends[k], k, least, line);
    }
    const next = widened(sheetAt, all, open, least);
    if (!next) return null;
    all.push(next);
  }
}

/** The whole piece of land a place of the first sheet lies in: its outlines on each sheet (null: no land there). */
export function landAround(sheetAt: SheetAt, [px, py]: Pt): Pt[][][] | null {
  const s = sheetAt(0), least = 128;
  if (!s) return null;
  const x = Math.floor(px), y = Math.floor(py), mark = new Uint8Array(s.w * s.h);
  if (x < 0 || y < 0 || x >= s.w || y >= s.h || s.cover[y * s.w + x] < least) return null;
  const open: [boolean, boolean, boolean] = [false, flood(s, least, mark, [y * s.w + x], LEFT, 0, null, new Int32Array(s.w * s.h)).open, false], all: Marks[] = [{ mark, inner: null }];
  while (open[LEFT]) { const next = widened(sheetAt, all, open, least); if (!next) return null; all.push(next); }
  return outlined(sheetAt, all, all.length - 1, LEFT, least, null);
}

// ---------------------------------------------------------------------------------------------------------------------
// From cells to outlines.

/**
 * The outlines of what is marked on a sheet, the land to their left. They keep off the coast, over the sea (halfway to any
 * other land near by), and run along `line` where that is the edge. What the sheet before shows is left out, but for its rim.
 */
function ringsOf(s: Sheet, mark: Uint8Array, as: number, least: number, before: Sheet | null, line: readonly Pt[] | null): Pt[][] {
  const W = s.w, H = s.h, wall = line ? cellsOf(line, W, H) : null, OURS = 1, OTHER = 2, NOT = 3;
  // (Only the part of the sheet it lies in is looked at.)
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (mark[i] === as) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) return [];
  x0 = Math.max(0, x0 - OFF - 2); y0 = Math.max(0, y0 - OFF - 2); x1 = Math.min(W, x1 + OFF + 3); y1 = Math.min(H, y1 + OFF + 3);
  const w = x1 - x0, h = y1 - y0, N = w * h, own = new Uint8Array(N), far = new Uint8Array(N), on = new Uint8Array(N);
  // What is not looked at here: beyond the world, and what the sheet before shows (but for a cell and a half at its rim, so that the two meet).
  const out = new Uint8Array(N), m = before ? 1.5 * Math.hypot(s.before!.a, s.before!.b) : 0;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0, j = (y + y0) * W + x0; x < w; x++, i++, j++) {
    own[i] = mark[j] === as ? OURS : s.cover[j] >= least ? OTHER : 0;
    if (s.world && (x + x0 < s.world.from[y + y0] || x + x0 > s.world.to[y + y0])) own[i] = NOT;
    if (before) { const [u, v] = back(s, x + x0 + 0.5, y + y0 + 0.5); if (u >= m && v >= m && u < before.w - m && v < before.h - m) out[i] = 1; }
  }
  const along = new Map<number, number>();
  for (const [j, a] of wall ?? []) { const x = (j % W) - x0, y = Math.floor(j / W) - y0; if (x >= 0 && y >= 0 && x < w && y < h) { along.set(y * w + x, a); if (own[y * w + x] !== OURS) own[y * w + x] = NOT; } }
  // Out over the sea, from every land at once: each cell goes to the nearest.
  let edge: number[] = [];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if ((own[i] === OURS || own[i] === OTHER) && ((x > 0 && !own[i - 1]) || (x < w - 1 && !own[i + 1]) || (y > 0 && !own[i - w]) || (y < h - 1 && !own[i + w]))) edge.push(i);
  for (let r = 1; r <= OFF && edge.length; r++) {
    const next: number[] = [];
    for (const i of edge) {
      const x = i % w, y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx && dy && r % 2) || (!dx && !dy)) continue;
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || own[j]) continue;
        own[j] = own[i]; far[j] = r; next.push(j);
      }
    }
    edge = next;
  }
  for (let i = 0; i < N; i++) if (own[i] === OURS && !out[i]) on[i] = OURS;
  // Water within it (a lake, a sea of its own) is within it too, unless other land lies there.
  const stack = new Int32Array(N), seen = new Uint8Array(N);
  let n = 0;
  const go = (i: number) => { if (!seen[i] && on[i] !== OURS) { seen[i] = 1; stack[n++] = i; } };
  const spread = (each?: (i: number) => void) => { while (n) { const i = stack[--n], x = i % w; each?.(i); if (x) go(i - 1); if (x < w - 1) go(i + 1); if (i >= w) go(i - w); if (i < N - w) go(i + w); } };
  for (let y = 0; y < h; y++) { go(y * w); go(y * w + w - 1); }
  for (let x = 0; x < w; x++) { go(x); go(N - w + x); }
  for (let i = 0; i < N; i++) if (out[i]) go(i);
  spread();
  for (let i = 0; i < N; i++) if (!seen[i] && on[i] !== OURS) {
    const hole: number[] = [];
    let land = false;
    go(i); spread((j) => { hole.push(j); if (own[j] === OTHER && !far[j]) land = true; });
    if (!land) for (const j of hole) { on[j] = OURS; far[j] = OFF; }
  }
  // Round every part of it, from corner to corner of its cells.
  const C = w + 1, leaving = new Map<number, number[]>(), put = (a: number, b: number) => { const l = leaving.get(a); if (l) l.push(b); else leaving.set(a, [b]); };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (on[i] !== OURS) continue;
    const c = y * C + x;
    if (!y || on[i - w] !== OURS) put(c + 1, c);
    if (!x || on[i - 1] !== OURS) put(c, c + C);
    if (y === h - 1 || on[i + w] !== OURS) put(c + C, c + C + 1);
    if (x === w - 1 || on[i + 1] !== OURS) put(c + C + 1, c + 1);
  }
  const corner = (c: number): Corner => {
    const x = c % C, y = (c - x) / C;
    let d = OFF, a = -1;
    for (let k = 0; k < 4; k++) {
      const X = x - (k & 1), Y = y - (k >> 1), i = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h) { d = 0; continue; }
      if (on[i] === OURS) d = Math.min(d, far[i]);
      a = Math.max(a, along.get(i) ?? -1);
    }
    return { x: x + x0, y: y + y0, loose: Math.max(0.72, 0.6 * d), along: a };
  };
  const rings: Pt[][] = [];
  for (const [first, l] of leaving) while (l.length) {
    const ring = [first];
    let at = first, to = l.pop()!;
    while (to !== first) {
      ring.push(to);
      const out = leaving.get(to)!, d = to - at;
      // (Where two parts touch at a corner: on round the same one, to the left.)
      const left = d === 1 ? -C : d === -C ? -1 : d === -1 ? C : 1, k = out.length > 1 ? Math.max(0, out.indexOf(to + left)) : 0;
      at = to; to = out.splice(k, 1)[0];
    }
    rings.push(smoothed(ring.map(corner), line));
  }
  return rings.filter((r) => r.length > 2);
}

/** A corner of an outline: where it is, how far it may be moved, and how far along the line it is (-1: not on it). */
interface Corner { x: number; y: number; loose: number; along: number }

/** An outline with no more points than it needs: along the line that line itself, elsewhere the cells' corners straightened out. */
function smoothed(ring: Corner[], line: readonly Pt[] | null): Pt[] {
  const n = ring.length, on = ring.map((c) => c.along >= 0);
  // (Off the line for a few corners only is on it.)
  if (line && on.some((x) => x)) for (let i = 0; i < n; i++) if (on[i] && !on[(i + 1) % n]) {
    let k = 1;
    while (k < 9 && !on[(i + k) % n]) k++;
    if (k < 9) for (let j = 1; j < k; j++) on[(i + j) % n] = true;
  }
  const out: Pt[] = [], starts = ring.map((_, i) => i).filter((i) => on[i] !== on[(i + n - 1) % n]);
  if (!starts.length) {
    if (on[0]) return ring.map((c): Pt => [c.x, c.y]);
    let far = 0, best = -1;
    ring.forEach((c, i) => { const d = Math.hypot(c.x - ring[0].x, c.y - ring[0].y); if (d > best) { best = d; far = i; } });
    return [...straight(ring.slice(0, far + 1)).slice(0, -1), ...straight([...ring.slice(far), ring[0]]).slice(0, -1)];
  }
  starts.forEach((a, q) => {
    const b = starts[(q + 1) % starts.length], part: Corner[] = [];
    for (let i = a; ; i = (i + 1) % n) { if (i === b && part.length) break; part.push(ring[i]); }
    if (!on[a]) { out.push(...straight(part)); return; }
    const known = part.filter((c) => c.along >= 0), from = known[0].along, to = known[known.length - 1].along, d = to >= from ? 1 : -1;
    const at = (p: number): Pt => { const i = Math.min(line!.length - 2, Math.floor(p)), f = p - i, u = line![i], v = line![i + 1]; return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f]; };
    out.push(at(from));
    for (let i = d > 0 ? Math.floor(from) + 1 : Math.ceil(from) - 1; d > 0 ? i < to : i > to; i += d) out.push([line![i][0], line![i][1]]);
    out.push(at(to));
  });
  return out;
}
/** Some corners in a row with as few of them as will do, each no further off than it may be; none further from the next than the map's bend allows. */
function straight(l: Corner[]): Pt[] {
  const keep = new Uint8Array(l.length), work: Array<[number, number]> = [[0, l.length - 1]];
  keep[0] = keep[l.length - 1] = 1;
  while (work.length) {
    const [a, b] = work.pop()!, p = l[a], dx = l[b].x - p.x, dy = l[b].y - p.y, d = Math.hypot(dx, dy);
    let worst = 1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const u = l[i].x - p.x, v = l[i].y - p.y, t = d ? Math.max(0, Math.min(1, (u * dx + v * dy) / (d * d))) : 0, off = Math.hypot(u - t * dx, v - t * dy) / l[i].loose;
      if (off > worst) { worst = off; at = i; }
    }
    if (at >= 0) { keep[at] = 1; work.push([a, at], [at, b]); }
  }
  const out: Pt[] = [];
  l.forEach((c, i) => {
    if (!keep[i]) return;
    const q = out[out.length - 1], n = q ? Math.ceil(Math.hypot(c.x - q[0], c.y - q[1]) / 40) : 1;
    for (let k = 1; k < n; k++) out.push([q[0] + ((c.x - q[0]) * k) / n, q[1] + ((c.y - q[1]) * k) / n]);
    out.push([c.x, c.y]);
  });
  return out;
}
