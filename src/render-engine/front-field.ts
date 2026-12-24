// Fronts that follow the land (D136). A territory changing hands is reached by a front that travels through
// the land itself, the way an army, a flood of settlers or an administration would: down a long arm before
// round its end, round a bay rather than across it, past a lake, never jumping a gap. For each change a field
// of arrival times is worked out once, on a grid in longitude and latitude over the change (so it stays the
// same whatever the camera does): from where the front starts (the border with the new owner's land, the
// points the change was drawn from, the side facing the owner's nearest land, the middle), outward through
// the cells of the change only, by the fast marching method (each cell reached at the earliest time a front
// moving at the cells' speeds can get there). Parts of the change cut off from the rest (islands) are reached
// from the nearest land already taken, as the front would cross the water. Times are scaled so that the last
// place is reached at 1, and carried a few cells beyond the change so that its own edges are exact.
//
// At any moment the land reached is the cells reached by then: traced as smooth closed lines (marching
// squares, the corners rounded) in longitude and latitude, ready to be projected by any camera. A speed that
// varies from place to place (smooth noise, seeded by the change) makes the front ragged, from a few kinks to
// long fingers; a pattern of noise alone, with no front at all, makes the land change hands in patches.

/** A change's field of arrival times on its grid. */
export interface FrontField {
  /** The grid: its west and north edges (degrees; west may be beyond ±180 for a change across the 180th meridian), and cell sizes. */
  west: number; north: number; dlon: number; dlat: number; nx: number; ny: number;
  /** When each cell's middle is reached, 0 to 1 within the change; beyond it, as its nearest cell of the change; Infinity further out. */
  at: Float32Array;
  /** Whether each cell belongs to the change. */
  inside: Uint8Array;
  /** The farthest the front travels, in degrees of arc (how big the change is, for its pace). */
  travel: number;
  /** (D9003) Some of the change is its new owner's from the first moment (land it still stood on): reached at 0. */
  still?: boolean;
  /** (D9010) How many times its own time the move takes, waiting behind another's front (a line that holds); absent: its own time. */
  stretch?: number;
  /** (D9024) The moves whose fronts it waits for (their names); absent: none. */
  waitsFor?: string[];
}

/** Where a front starts. */
export type FrontSource =
  /** From these lines (segments as lon0, lat0, lon1, lat1 in turn): the border with the land the front comes from. */
  | { kind: 'lines'; lonlat: ArrayLike<number> }
  /** From these places at once (each front meets the others: pincers, encirclement). */
  | { kind: 'points'; points: Array<[number, number]> }
  /** From the side facing a place outside (the owner's nearest land across the sea), as a straight front. */
  | { kind: 'toward'; point: [number, number] }
  /** From the place farthest from every edge (a country that held no land before). */
  | { kind: 'heart' }
  /** No front: the land changes hands in patches, in a pattern of smooth noise. */
  | { kind: 'scatter' }
  /**
   * (D9003, where a border move starts) From these lines as `lines`, and from the land of the change `held` says its
   * new owner still stands on when it sets off (its from the first moment). With `times` (two for each line, one for
   * each end, 0 to 1 within the change): the front waits at each place of a line until its time (the border of
   * land the owner is still taking, reached when the front there arrives), and its pace is solved so that the last
   * place is still reached at 1. (D9012) With `until`, the lines it comes to rest at: all of the line is on its way until
   * the end, each place of it going from the one border to the other in the whole of the time, however wide the land is there
   * (`ifEven`, D9020: only where the land then falls more evenly, `steadier`; else as without).
   * With `late` (two for each line, one for each end, in degrees of arc; without `times`): how much farther the front has
   * to come to that place than to the nearest one (a landing: over the sea), at the same pace as over the land.
   * `held` may tell a number: more than 0 within the land held, less beyond it, 0 on its line (the levels of the front
   * that stands there): the move then sets off from that line itself, not from the corners of its cells (D9013).
   */
  | { kind: 'seeds'; lonlat: ArrayLike<number>; times?: ArrayLike<number>; late?: ArrayLike<number>; held?: Held; until?: ArrayLike<number>; ifEven?: boolean }
  /**
   * (D9010, the next step behind a longer move still under way) One connected line from all of these lines: `waits`
   * (two for each line, one for each end) says when the land before each place of them has fallen, in the move's own
   * time (0: as it sets off; 1: its own end; past 1: after it). `ease` and `unease`: how the move is eased, and the way
   * back. `stretch`: how many times its own time it is known to take; absent: found here (`longest`: at most that).
   */
  | { kind: 'line'; lonlat: ArrayLike<number>; waits: ArrayLike<number>; held?: Held; ease: (raw: number) => number; unease: (level: number) => number; stretch?: number; longest?: number };

/** The land of a change its new owner still stands on (see 'seeds'). */
export type Held = (lon: number, lat: number) => boolean | number;

/**
 * (D9004) A move whose neighbour front comes late waits all the same, and may take longer than its own time: `first`
 * is when it can go on, in its own time (1: its own end). It then travels for the rest of its time when that is a
 * quarter or more; else for a quarter of it, and more the later the front comes, up to all of it. The answer: how many
 * times its own time it takes. (D9030) `whole`: its time is to be seen whole (its event's own on the screen), however long it waits.
 */
export function stretchFor(first: number, whole?: boolean): number {
  return whole ? first + 1 : first <= LATEST_WAIT ? 1 : first + Math.min(1, 0.25 + (first - LATEST_WAIT));
}
/** A move waits within its own time only when the front it waits for arrives within this share of it. */
export const LATEST_WAIT = 0.75;

/**
 * (D9010) When a place falls, in a move's own time: `wait`, when the land behind it has fallen (0: at once), and `way`,
 * how far it lies from the border as a share of the farthest place (0 to 1). With nothing to wait for, as the move is
 * eased by itself; else the front goes on at `wait` with the speed of a front under way and is done when `stretchFor`
 * says. Never earlier for a longer wait nor for a longer way, so what lies behind a place falls before it.
 */
export function fallsAt(wait: number, way: number, ease: (raw: number) => number, unease: (level: number) => number): number {
  const y = Math.max(0, Math.min(1, way));
  if (!(wait > 0)) return unease(y);
  const k = stretchFor(wait), from = ease(wait / k);
  return k * unease(from + y * (1 - from));
}

export interface FrontShape {
  /** How ragged the front is: 0 clean, 1 long fingers. */
  roughness: number;
  /** Seeds the pattern (the same change, the same front). */
  seed: number;
  /** Cells across the change's longer side (default 160). */
  cells?: number;
  /**
   * How much slower the front is at a place than on open flat land (1: as fast; 3: a third as fast): mountains
   * and water to cross (D142). The front then goes round them where that is quicker, and through them late.
   * `cellDeg`: how large the cell asked about is, in degrees of latitude (what is finer than it cannot count).
   */
  slowAt?: (lon: number, lat: number, cellDeg: number) => number;
  /**
   * The rings are already in one run of longitudes (each continuous, all within 300° of one another), as given: their
   * longitudes are not made continuous again from the first ring (rings cut to a box far apart, D222).
   */
  continuous?: boolean;
}

/** (D9020) Whether land falls more evenly by the first field than by the second: clearly less uneven, and never more of it at once. */
function steadier(a: FrontField, b: FrontField): boolean {
  const falls = (f: FrontField): { uneven: number; most: number } => {
    const taken = new Float64Array(96);
    let all = 0;
    for (let c = 0; c < f.at.length; c++) if (f.inside[c]) {
      const w = Math.cos(((f.north - (Math.floor(c / f.nx) + 0.5) * f.dlat) * Math.PI) / 180);
      taken[Math.floor(Math.max(0, Math.min(0.9999, f.at[c])) * 96)] += w; all += w;
    }
    // (Over every twenty-fourth of the way: a thinner one holds too few cells to tell.)
    const over = Array.from({ length: 93 }, (_, k) => ((taken[k] + taken[k + 1] + taken[k + 2] + taken[k + 3]) * 24) / (all || 1));
    return { uneven: Math.sqrt(over.reduce((n, x) => n + (x - 1) ** 2, 0) / over.length), most: Math.max(...over) };
  };
  const x = falls(a), y = falls(b);
  return x.uneven < 0.8 * y.uneven && x.most <= 1.1 * y.most;
}

/** Cells round the change: the land reached is carried this far beyond it, less one (room for soft edges). */
const PAD = 8;

/** A change's rings in longitude and latitude, each a list of points (closed or not). */
export type Rings = Array<Array<[number, number]>>;

/**
 * The field of a change (`rings`: its outline, holes included, as given by its parcels), with the front starting
 * from `source`. Null when the change is too small to be seen or spans the whole planet.
 */
export function buildFrontField(rings: Rings, source: FrontSource, shape: FrontShape): FrontField | null {
  // (D9020: which way takes the land more evenly is found on a grid of its own, the same for every size it is drawn at.)
  if (source.kind === 'seeds' && source.until?.length && source.ifEven) {
    const { until, ifEven: _, ...plain } = source, small = { ...shape, cells: 64 };
    const own = buildFrontField(rings, plain, small), shared = own && buildFrontField(rings, { ...plain, until }, small);
    return buildFrontField(rings, own && shared && steadier(shared, own) ? { ...plain, until } : plain, shape);
  }
  // 1. Longitudes made continuous (a change across the 180th meridian gets longitudes beyond 180).
  const rs = shape.continuous ? rings.filter((r) => r.length >= 3) : unwrap(rings);
  if (!rs.length) return null;
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const r of rs) for (const [x, y] of r) { if (x < west) west = x; if (x > east) east = x; if (y < south) south = y; if (y > north) north = y; }
  if (!(east > west) || !(north > south) || east - west > 300) return null;
  const midLat = Math.max(-80, Math.min(80, (north + south) / 2)), k = Math.cos((midLat * Math.PI) / 180);
  const cells = Math.max(16, Math.min(400, shape.cells ?? 160));
  const size = Math.max((east - west) * k, north - south) / cells;
  if (!(size > 0)) return null;
  const dlat = size, dlon = size / k;
  let nx = Math.ceil((east - west) / dlon) + 2 * PAD, ny = Math.ceil((north - south) / dlat) + 2 * PAD;
  // (Very long thin changes: no more than about 200,000 cells.)
  if (nx * ny > 200_000) return null;
  nx = Math.max(nx, 2 * PAD + 1); ny = Math.max(ny, 2 * PAD + 1);
  const gw = west - PAD * dlon, gn = north + PAD * dlat;
  const N = nx * ny;
  const lonOf = (i: number) => gw + (i + 0.5) * dlon, latOf = (j: number) => gn - (j + 0.5) * dlat;
  // Each row's cell width in degrees of arc.
  const hx = new Float64Array(ny);
  for (let j = 0; j < ny; j++) hx[j] = dlon * Math.max(0.05, Math.cos((latOf(j) * Math.PI) / 180));
  // 2. The cells of the change: those whose middle lies inside (even-odd over every ring), and every cell an
  //    edge passes through (so that no thin piece is lost).
  const inside = new Uint8Array(N);
  for (let j = 0; j < ny; j++) {
    const y = latOf(j), xs: number[] = [];
    for (const r of rs) for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
      const [x0, y0] = r[b], [x1, y1] = r[a];
      if ((y0 > y) !== (y1 > y)) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
    }
    xs.sort((p, q) => p - q);
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const i0 = Math.max(0, Math.ceil((xs[q] - gw) / dlon - 0.5)), i1 = Math.min(nx - 1, Math.floor((xs[q + 1] - gw) / dlon - 0.5));
      for (let i = i0; i <= i1; i++) inside[j * nx + i] = 1;
    }
  }
  const within = source.kind === 'line' ? inside.slice() : inside;
  const cellOf = (x: number, y: number) => {
    const i = Math.floor((x - gw) / dlon), j = Math.floor((gn - y) / dlat);
    return i >= 0 && j >= 0 && i < nx && j < ny ? j * nx + i : -1;
  };
  for (const r of rs) for (let a = 0, b = r.length - 1; a < r.length; b = a++) walk(r[b], r[a], 0.4 * Math.min(dlon, dlat), (x, y) => { const c = cellOf(x, y); if (c >= 0) inside[c] = 1; });
  let count = 0;
  for (let c = 0; c < N; c++) count += inside[c];
  if (!count) return null;
  // 3. How slowly the front crosses each cell: the same everywhere, or varying smoothly (a ragged front).
  const slow = new Float32Array(N).fill(1);
  const noise = source.kind === 'scatter' || shape.roughness > 0 ? fbm(nx, ny, cells, PAD, shape.seed) : null;
  if (noise && source.kind !== 'scatter') {
    const r = Math.max(0, Math.min(1, shape.roughness)) * 1.6;
    for (let c = 0; c < N; c++) slow[c] = Math.exp(-r * noise[c]);
  }
  // (And slower where the land says so, D142: asked for the cells of the change only.)
  if (shape.slowAt && source.kind !== 'scatter') {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = j * nx + i;
      if (!inside[c]) continue;
      const k = shape.slowAt(lonOf(i), latOf(j), dlat);
      if (k > 1) slow[c] *= Math.min(20, k);
    }
  }
  // 4. The arrival times.
  const T = new Float64Array(N).fill(Infinity);
  if (source.kind === 'scatter') {
    // Patches: each cell when the noise says, smoothed into blobs; at an even pace (D147): a cell's time is its
    // place among the cells in the order the noise puts them, so that a quarter of the land has changed hands a
    // quarter of the way through, whatever the pattern. (Left as the noise had them, most of a change could
    // go in the first half of its time or the last, by the luck of its pattern.)
    const order: number[] = [];
    for (let c = 0; c < N; c++) if (inside[c]) order.push(c);
    order.sort((p, q) => noise![p] - noise![q] || p - q);
    for (let r = 0; r < order.length; r++) T[order[r]] = 1 + (order.length > 1 ? r / (order.length - 1) : 0);
  } else {
    const seeds: Array<[number, number]> = [];
    const offer = (c: number, t: number) => { if (c >= 0 && t < T[c]) T[c] = t; };
    if (source.kind === 'seeds') return seededField();
    if (source.kind === 'line') return lineField();
    if (source.kind === 'lines') {
      const L = source.lonlat;
      const lines: Array<[number, number, number, number]> = [];
      for (let q = 0; q + 3 < L.length; q += 4) {
        const ax = near(L[q], west, east), ay = L[q + 1], bx = near(L[q + 2], west, east), by = L[q + 3];
        lines.push([ax, ay, bx, by]);
        // Every cell the line passes through, and those round them: their times from the line itself.
        walk([ax, ay], [bx, by], 0.4 * Math.min(dlon, dlat), (x, y) => {
          const i0 = Math.floor((x - gw) / dlon), j0 = Math.floor((gn - y) / dlat);
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const i = i0 + di, j = j0 + dj;
            if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
            offer(j * nx + i, arcToSegment(lonOf(i), latOf(j), ax, ay, bx, by));
          }
        });
      }
      if (!lines.length) return buildFrontField(rings, { kind: 'heart' }, shape);
    } else if (source.kind === 'points') {
      for (const [px0, py] of source.points) {
        const px = near(px0, west, east);
        let c = cellOf(px, py);
        // (A point outside the change: from the nearest cell of the change.)
        if (c < 0 || !inside[c]) c = nearestInside(inside, nx, ny, px, py, gw, gn, dlon, dlat, hx);
        if (c < 0) continue;
        const i = c % nx, j = (c - i) / nx;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          offer(jj * nx + ii, arc(lonOf(ii), latOf(jj), lonOf(i), latOf(j)) + (c === cellOf(px, py) ? 0 : 0));
        }
      }
    } else if (source.kind === 'toward') {
      // A straight front from the side facing the place: the cells of the change nearest to it along the way it lies.
      let cx = 0, cy = 0;
      for (let c = 0; c < N; c++) if (inside[c]) { cx += lonOf(c % nx); cy += latOf(Math.floor(c / nx)); }
      cx /= count; cy /= count;
      const px = near(source.point[0], west - 180, east + 180);
      let ux = (cx - px) * k, uy = cy - source.point[1];
      const len = Math.hypot(ux, uy) || 1; ux /= len; uy /= len;
      let lo = Infinity;
      const proj = new Float64Array(N);
      for (let c = 0; c < N; c++) { const v = (lonOf(c % nx) - cx) * k * ux + (latOf(Math.floor(c / nx)) - cy) * uy; proj[c] = v; if (inside[c] && v < lo) lo = v; }
      for (let c = 0; c < N; c++) if (inside[c] && proj[c] <= lo + 1.5 * size) offer(c, proj[c] - lo);
    } else {
      // From the middle: the cell farthest from every edge.
      const c = heartOf(inside, nx, ny, hx, dlat);
      if (c >= 0) offer(c, 0);
    }
    for (let c = 0; c < N; c++) if (T[c] < Infinity) seeds.push([c, T[c]]);
    if (!seeds.length) return null;
    march(T, seeds, inside, nx, ny, hx, dlat, slow);
    // 5. Parts not reached (islands, pieces beyond a gap): from the nearest land already reached, across
    //    whatever lies between at the same pace; then through their own land.
    let missing = false;
    for (let c = 0; c < N; c++) if (inside[c] && T[c] === Infinity) { missing = true; break; }
    if (missing) {
      const air = new Float64Array(N).fill(Infinity), from: Array<[number, number]> = [];
      for (let c = 0; c < N; c++) if (T[c] < Infinity) { air[c] = T[c]; from.push([c, T[c]]); }
      march(air, from, null, nx, ny, hx, dlat, null);
      // Each piece not reached starts where the crossing reaches it first.
      const seen = new Uint8Array(N), entries: Array<[number, number]> = [];
      for (let c = 0; c < N; c++) {
        if (!inside[c] || T[c] < Infinity || seen[c]) continue;
        let best = c;
        const stack = [c];
        seen[c] = 1;
        while (stack.length) {
          const q = stack.pop()!;
          if (air[q] < air[best]) best = q;
          const i = q % nx;
          for (const n of [i > 0 ? q - 1 : -1, i < nx - 1 ? q + 1 : -1, q >= nx ? q - nx : -1, q + nx < N ? q + nx : -1]) {
            if (n >= 0 && inside[n] && T[n] === Infinity && !seen[n]) { seen[n] = 1; stack.push(n); }
          }
        }
        if (air[best] < Infinity) entries.push([best, air[best]]);
      }
      for (const [c, t] of entries) T[c] = t;
      if (entries.length) march(T, entries, inside, nx, ny, hx, dlat, slow);
    }
  }
  // 6. Scaled so that the last cell of the change is reached at 1.
  let tmax = 0, tmin = Infinity;
  for (let c = 0; c < N; c++) if (inside[c] && T[c] < Infinity) { if (T[c] > tmax) tmax = T[c]; if (T[c] < tmin) tmin = T[c]; }
  if (!(tmax < Infinity)) return null;
  const base = source.kind === 'scatter' ? tmin : 0, span = tmax - base;
  return finish(span, base, source.kind === 'scatter' ? (size * cells) / 2 : tmax, source.kind === 'scatter');

  /**
   * (D9003) The field from lines that may carry times, and from land held from the first moment. Without times: as
   * from lines, the held land reached at 0. With times: a cell is reached at the earliest of each line's time and
   * the way from it at a pace; the pace is found (by halving, a march each) so that the last cell is reached at 1.
   * A place that no line can reach before 1 is reached at 1: it shows when the change is over.
   */
  function seededField(): FrontField | null {
    if (source.kind !== 'seeds') return null;
    const L = source.lonlat, times = source.times ?? source.late ?? null;
    const lines: Array<[number, number, number, number, number, number]> = [];
    for (let q = 0; q + 3 < L.length; q += 4) lines.push([near(L[q], west, east), L[q + 1], near(L[q + 2], west, east), L[q + 3], times ? Math.max(0, times[q / 2]) : 0, times ? Math.max(0, times[q / 2 + 1]) : 0]);
    const heldCells = heldOf(source.held);
    if (!lines.length && !heldCells.length) return null;
    /** The times at a pace (level for a degree of arc); the latest among the change's cells. */
    const run = (pace: number): number => {
      T.fill(Infinity);
      const offer = (c: number, t: number) => { if (c >= 0 && t < T[c]) T[c] = t; };
      for (const [c, d] of heldCells) offer(c, d * pace);
      for (const [ax, ay, bx, by, ta, tb] of lines) {
        const len = Math.hypot((bx - ax) * k, by - ay) || 1;
        walk([ax, ay], [bx, by], 0.4 * Math.min(dlon, dlat), (x, y) => {
          const i0 = Math.floor((x - gw) / dlon), j0 = Math.floor((gn - y) / dlat);
          const tl = ta + ((tb - ta) * Math.hypot((x - ax) * k, y - ay)) / len;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const i = i0 + di, j = j0 + dj;
            if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
            offer(j * nx + i, tl + pace * (times ? arc(lonOf(i), latOf(j), x, y) : arcToSegment(lonOf(i), latOf(j), ax, ay, bx, by)));
          }
        });
      }
      const seeds: Array<[number, number]> = [];
      for (let c = 0; c < N; c++) if (T[c] < Infinity) seeds.push([c, T[c]]);
      if (!seeds.length) return Infinity;
      const paced = pace === 1 ? slow : slow.map((v) => v * pace);
      march(T, seeds, inside, nx, ny, hx, dlat, paced);
      crossGaps(T, pace === 1 ? null : new Float32Array(N).fill(pace), paced);
      let latest = 0;
      for (let c = 0; c < N; c++) if (inside[c] && T[c] > latest) latest = T[c];
      return latest;
    };
    if (!source.times) {
      const far = run(1);
      if (!(far < Infinity)) return null;
      if (source.until?.length) { shareOut(source.until, far); return finish(1, 0, far, false, heldCells.length > 0); }
      return finish(far, 0, far, false, heldCells.length > 0);
    }
    let first = Infinity;
    for (const l of lines) first = Math.min(first, l[4], l[5]);
    if (heldCells.length) first = 0;
    if (!(first < 1)) { for (let c = 0; c < N; c++) T[c] = inside[c] ? 1 : Infinity; return finish(1, 0, (size * cells) / 2, false); }
    // The pace is the last of a fine row of paces (twelve halvings between one and twice as much) at which every cell is
    // reached before 1: no cell comes later but those no line reaches in time. (D9024: looked for by the marches already
    // made, each cell's time taken as straight between two paces: about five marches in place of fifteen, a march for each
    // halving; the same pace to the bit.)
    const start = 1 / Math.max(size, 1e-9) / cells;
    /** The step of that row a pace lies in: its own beginning, and the next one's. */
    const stepOf = (p: number): [number, number] => {
      let lo = 0, hi = start;
      while (hi <= p) { lo = hi; hi *= 2; }
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (mid <= p) lo = mid; else hi = mid; }
      return [lo, hi];
    };
    interface Tried { p: number; far: number; at: Float64Array }
    const tryAt = (p: number): Tried => { const far = run(p); return { p, far, at: T.slice() }; };
    /** The pace at which the last cell would be reached at 1, by two marches (`x` null: at no pace at all every cell is reached with the first). */
    const between = (x: Tried | null, y: Tried): number => {
      const p0 = x?.p ?? 0;
      let best = Infinity;
      for (let c = 0; c < N; c++) if (inside[c]) {
        const t0 = x ? x.at[c] : first, up = y.at[c] - t0;
        if (up > 0) best = Math.min(best, p0 + ((1 - t0) * (y.p - p0)) / up);
      }
      return best;
    };
    let under: Tried | null = null, over: Tried | null = null, last: Tried | null = null;
    const least = stepOf(0)[1], most = start * 2 ** 40;
    for (let n = 0; ; n++) {
      let p = start;
      if (n > 0) {
        // (After ten marches by halves: the lines may be too crooked.)
        if (under && over) p = n > 9 ? (under.p + over.p) / 2 : between(under, over);
        else if (under) p = n > 9 ? 2 * under.p : between(last, under);
        else p = n > 2 ? 0 : between(null, over!);
        let [lo, hi] = stepOf(Math.min(p, most * (1 - 1e-9)));
        if (over && lo >= over.p) [lo, hi] = stepOf(over.p * (1 - 1e-9));
        if (under && lo <= under.p) hi = stepOf(under.p)[1];
        p = lo === 0 || (under && lo <= under.p) ? hi : lo;
      }
      const it = tryAt(p);
      if (!(it.far < Infinity)) return null;
      if (it.far < 1) { last = under; under = it; } else over = it;
      const top = over?.p ?? most;
      if (under ? stepOf(under.p)[1] >= top : top <= least) break;
    }
    const lo = under?.p ?? 0;
    T.set((under ?? over!).at);
    for (let c = 0; c < N; c++) if (T[c] < Infinity && T[c] > 1) T[c] = 1;
    return finish(1, 0, lo > 0 ? (1 - first) / lo : (size * cells) / 2, false, heldCells.length > 0);
  }

  /**
   * (D9010) The field of a line that holds. Two fields from the same border, by the same marches: `d`, how far each
   * place is from it; and the same with a head start for the places of the border whose land falls later (`w` for each
   * unit of time), so that their difference says how long a place has to wait: at a place of the border until the land
   * before it has fallen; outward from there as long (what lies behind a held place waits too); sideways less and less,
   * so that far from it the move keeps its own date. The wait never shrinks outward (the second field grows no faster
   * than the first along any way out), nor does the way: a place falls only after the land behind it, and the fallen
   * land hangs together with the border whatever the waits are.
   */
  function lineField(): FrontField | null {
    if (source.kind !== 'line') return null;
    const L = source.lonlat, S = source.waits;
    const D = new Float64Array(N).fill(Infinity), E = new Float64Array(N).fill(Infinity);
    // The longest wait, and how far the places that wait lie apart.
    let latest = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let q = 0; q < S.length; q++) if (S[q] > 0) {
      const x = near(L[2 * q], west, east) * k, y = L[2 * q + 1];
      if (S[q] > latest) latest = S[q];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const heldCells = heldOf(source.held);
    if (L.length < 4 && !heldCells.length) return null;
    /** Every cell a line passes through and those round them, from the line's points; `late`: how much later each point starts. */
    const run = (F: Float64Array, late: (s: number) => number): boolean => {
      for (const [c, d] of heldCells) F[c] = Math.min(F[c], late(0) + d);
      for (let q = 0; q + 3 < L.length; q += 4) {
        const ax = near(L[q], west, east), ay = L[q + 1], bx = near(L[q + 2], west, east), by = L[q + 3], sa = S[q / 2], sb = S[q / 2 + 1];
        const len = Math.hypot((bx - ax) * k, by - ay) || 1;
        walk([ax, ay], [bx, by], 0.4 * Math.min(dlon, dlat), (x, y) => {
          const i0 = Math.floor((x - gw) / dlon), j0 = Math.floor((gn - y) / dlat), from = late(sa + ((sb - sa) * Math.hypot((x - ax) * k, y - ay)) / len);
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const i = i0 + di, j = j0 + dj;
            if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
            const c = j * nx + i, t = from + arc(lonOf(i), latOf(j), x, y);
            if (t < F[c]) F[c] = t;
          }
        });
      }
      const seeds: Array<[number, number]> = [];
      for (let c = 0; c < N; c++) if (F[c] < Infinity) seeds.push([c, F[c]]);
      if (!seeds.length) return false;
      march(F, seeds, inside, nx, ny, hx, dlat, slow);
      crossGaps(F, null, slow);
      return true;
    };
    if (!run(D, () => 0)) return null;
    let depth = 0;
    for (let c = 0; c < N; c++) if (inside[c] && D[c] < Infinity && D[c] > depth) depth = D[c];
    if (!(depth > 0)) return null;
    // How steeply the line may lie between a part that goes ahead and one that is held: the move's own speed; for a long
    // wait steeper, so that it is felt to the side no further than twice the move's depth, nor than the held stretch is long.
    const w = latest > 0 ? Math.max(depth / 50, Math.min(depth, Math.min(2 * depth, 1.2 * Math.hypot(x1 - x0, y1 - y0)) / latest)) : depth;
    if (latest > 0 && !run(E, (s) => w * (latest - s))) return null;
    const falls = new Float64Array(N).fill(Infinity);
    let last = 1;
    for (let c = 0; c < N; c++) {
      if (!(D[c] < Infinity)) continue;
      // (Behind the line of the land held: below 0 by as much as a place as far beyond it, see `heldOf`.)
      falls[c] = D[c] < 0 ? -fallsAt(0, Math.min(1, -D[c] / depth), source.ease, source.unease) : fallsAt(latest > 0 ? Math.max(0, latest - (E[c] - D[c]) / w) : 0, D[c] / depth, source.ease, source.unease);
      if (inside[c] && falls[c] > last) last = falls[c];
    }
    let K = source.stretch ?? (last > 1.002 ? last : 1);
    // (A little more than it may take is taken as that: finer cells may find a little more than coarse ones.)
    if (source.longest !== undefined && K > source.longest) { if (K > 1.05 * source.longest) return null; K = source.longest; }
    for (let c = 0; c < N; c++) T[c] = falls[c] < Infinity ? (falls[c] < 0 ? -source.ease(Math.min(1, -falls[c] / K)) : source.ease(Math.min(1, falls[c] / K))) : Infinity;
    // (D9013) The cells just beyond the border (their middles are) as much before its own time as a place as far within it
    // comes after: so the line sets off from the border itself, not from the middle of the first cells, and goes on from
    // the one that arrives there. Only those the border is the nearest edge of the land to; not round its own ends.
    const beyond = new Map<number, { near: number; way: number; wait: number }>(), ends = new Map<string, number>(), nameOf = (x: number, y: number) => `${x.toFixed(6)},${y.toFixed(6)}`;
    for (let q = 0; q + 1 < L.length; q += 2) { const n = nameOf(L[q], L[q + 1]); ends.set(n, (ends.get(n) ?? 0) + 1); }
    /** Each cell beyond the land's edges near a piece of line: how far from the piece, and from the place on it asked from. */
    const besides = (a: [number, number], b: [number, number], asked: (c: number) => boolean, tell: (c: number, way: number, x: number, y: number, i: number, j: number) => void) => walk(a, b, 0.4 * Math.min(dlon, dlat), (x, y) => {
      const i0 = Math.floor((x - gw) / dlon), j0 = Math.floor((gn - y) / dlat);
      for (let j = Math.max(0, j0 - 1); j <= Math.min(ny - 1, j0 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(nx - 1, i0 + 1); i++) if (!within[j * nx + i] && asked(j * nx + i)) tell(j * nx + i, arcToSegment(lonOf(i), latOf(j), a[0], a[1], b[0], b[1]), x, y, i, j);
    });
    for (let q = 0; q + 3 < L.length; q += 4) {
      const ax = near(L[q], west, east), ay = L[q + 1], bx = near(L[q + 2], west, east), by = L[q + 3], sa = S[q / 2], sb = S[q / 2 + 1], len = Math.hypot((bx - ax) * k, by - ay) || 1;
      const from = ends.get(nameOf(L[q], L[q + 1])) === 1, to = ends.get(nameOf(L[q + 2], L[q + 3])) === 1;
      besides([ax, ay], [bx, by], () => true, (c, way, x, y, i, j) => {
        const was = beyond.get(c), d = arc(lonOf(i), latOf(j), x, y);
        if (was && was.near <= d) { if (way < was.way) was.way = way; return; }
        beyond.set(c, { near: d, way: Math.min(way, was?.way ?? Infinity), wait: (from && x === ax && y === ay) || (to && x === bx && y === by) ? NaN : sa + ((sb - sa) * Math.hypot((x - ax) * k, y - ay)) / len });
      });
    }
    for (const r of rs) for (let a = 0, b = r.length - 1; a < r.length; b = a++) besides(r[b], r[a], (c) => beyond.has(c), (c, way) => { const of = beyond.get(c)!; if (way < of.way - 0.05 * dlat) of.wait = NaN; });
    const when = (wait: number, way: number): number => source.ease(Math.min(1, fallsAt(wait, Math.min(1, way), source.ease, source.unease) / K));
    for (const [c, { way, wait }] of beyond) if (wait === wait) T[c] = 2 * when(wait, 0) - when(wait, way / depth);
    const f = finish(1, 0, depth / Math.max(0.05, source.ease(1 / K)), false, heldCells.length > 0);
    if (K > 1) f.stretch = K;
    return f;
  }

  /**
   * The cells of the land held, each with its way from the line that land ends at (degrees of arc): 0, or, when `held`
   * tells numbers (D9013), below 0 by how far the line lies beyond the cell's middle, and the cells just past the line
   * by how far it lies behind them. So the line is where it stands, not at the corners of cells.
   */
  function heldOf(held: Held | undefined): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    if (!held) return out;
    const m = new Float64Array(N);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; if (!inside[c]) continue; const v = held(lonOf(i), latOf(j)); m[c] = v === true ? Infinity : v === false ? -Infinity : v; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = j * nx + i, is = m[c] > 0;
      if (!inside[c]) continue;
      // How far the line is each way, as a share of a cell (a neighbour told by no number: at the cell itself, as before).
      const to = (n: number): number => (!inside[n] || m[n] > 0 === is ? Infinity : Number.isFinite(m[c]) && Number.isFinite(m[n]) ? m[c] / (m[c] - m[n]) : is ? 0 : Infinity);
      const a = Math.min(i > 0 ? to(c - 1) : Infinity, i < nx - 1 ? to(c + 1) : Infinity) * hx[j], b = Math.min(j > 0 ? to(c - nx) : Infinity, j < ny - 1 ? to(c + nx) : Infinity) * dlat;
      const way = a < Infinity && b < Infinity ? (a > 0 && b > 0 ? (a * b) / Math.hypot(a, b) : 0) : Math.min(a, b);
      if (is) out.push([c, way < Infinity ? -way : 0]); else if (way < Infinity) out.push([c, way]);
    }
    return out;
  }

  /**
   * (D9012) The way each place lies from the border (`T`, the farthest `far`) as a share of the way from there to where
   * the line comes to rest. No place falls before some land beside it that is nearer to the border: past a narrow neck
   * the share alone would let the land beyond fall first.
   */
  function shareOut(rest: ArrayLike<number>, far: number): void {
    const R = new Float64Array(N).fill(Infinity), seeds: Array<[number, number]> = [], outer = new Set<number>();
    for (let q = 0; q + 3 < rest.length; q += 4) {
      const ax = near(rest[q], west, east), ay = rest[q + 1], bx = near(rest[q + 2], west, east), by = rest[q + 3];
      walk([ax, ay], [bx, by], 0.4 * Math.min(dlon, dlat), (x, y) => {
        const i0 = Math.floor((x - gw) / dlon), j0 = Math.floor((gn - y) / dlat);
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const i = i0 + di, j = j0 + dj, c = j * nx + i;
          if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
          if (!inside[c]) { outer.add(c); continue; }
          R[c] = Math.min(R[c], arcToSegment(lonOf(i), latOf(j), ax, ay, bx, by));
        }
      });
    }
    for (let c = 0; c < N; c++) if (R[c] < Infinity) seeds.push([c, R[c]]);
    march(R, seeds, inside, nx, ny, hx, dlat, slow);
    const order: number[] = [], share = new Float64Array(N).fill(Infinity);
    for (let c = 0; c < N; c++) if (T[c] < Infinity) { if (inside[c]) order.push(c); else share[c] = 0; }
    order.sort((p, q) => T[p] - T[q] || p - q);
    for (const c of order) {
      // (Right at the border it sets off from nothing lies nearer: a line that runs along the cells' edges has two rows of them.)
      let before = T[c] <= size ? 0 : Infinity;
      const i = c % nx;
      for (const n of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (n >= 0 && n < N && share[n] < before) before = share[n];
      share[c] = Math.max(before < Infinity ? before : 0, R[c] < Infinity ? (T[c] > 0 ? T[c] / (T[c] + R[c]) : 0) : T[c] / far);
    }
    // (Beyond where it comes to rest: at the end, so that the line gets there just then.)
    for (const c of outer) share[c] = 1;
    for (let c = 0; c < N; c++) T[c] = share[c];
  }

  /** Step 5 above for any times: the pieces not reached, from the nearest land reached (`air`: how slowly the gap is crossed; null: at 1). */
  function crossGaps(T: Float64Array, airSlow: Float32Array | null, landSlow: Float32Array): void {
    let missing = false;
    for (let c = 0; c < N; c++) if (inside[c] && T[c] === Infinity) { missing = true; break; }
    if (!missing) return;
    const air = new Float64Array(N).fill(Infinity), from: Array<[number, number]> = [];
    for (let c = 0; c < N; c++) if (T[c] < Infinity) { air[c] = T[c]; from.push([c, T[c]]); }
    march(air, from, null, nx, ny, hx, dlat, airSlow);
    // Each piece not reached is landed on all along its coast, each place as the crossing gets there (a straight
    // front stays straight across a strait; as before, it landed at one point and spread from there).
    const entries: Array<[number, number]> = [];
    for (let c = 0; c < N; c++) {
      if (!inside[c] || T[c] < Infinity || !(air[c] < Infinity)) continue;
      const i = c % nx;
      if ((i > 0 && !inside[c - 1]) || (i < nx - 1 && !inside[c + 1]) || (c >= nx && !inside[c - nx]) || (c + nx < N && !inside[c + nx]) || i === 0 || i === nx - 1 || c < nx || c + nx >= N) entries.push([c, air[c]]);
    }
    for (const [c, t] of entries) T[c] = t;
    if (entries.length) march(T, entries, inside, nx, ny, hx, dlat, landSlow);
  }

  /** Steps 6 and 7: the times scaled by `span` from `base`, carried beyond the change, and the field. */
  function finish(span: number, base: number, travel: number, patches: boolean, still = false): FrontField {
  const at = new Float32Array(N).fill(Infinity);
  for (let c = 0; c < N; c++) {
    if (T[c] === Infinity) continue;
    if (!inside[c] && patches) continue;
    // (Below 0 just within land held from the first moment, so that its line lies between the cells: `heldOf`; and just beyond the border a line sets off from.)
    at[c] = span > 0 ? Math.max(-0.4, (T[c] - base) / span) : 0;
  }
  for (let c = 0; c < N; c++) if (inside[c] && !(at[c] < Infinity)) at[c] = 1;
  // 7. Carried beyond the change by a few cells (each takes the time of the cell it is reached from, ring by
  //    ring outward), so that the land reached reaches past the change's own edges, which then cut it exactly.
  let ring: number[] = [];
  for (let c = 0; c < N; c++) if (at[c] < Infinity) ring.push(c);
  for (let pass = 0; pass < PAD - 1 && ring.length; pass++) {
    const next: number[] = [];
    for (const c of ring) {
      const i = c % nx, t = at[c];
      if (i > 0 && at[c - 1] === Infinity) { at[c - 1] = -1 - t; next.push(c - 1); } else if (i > 0 && at[c - 1] < -1 - t) at[c - 1] = -1 - t;
      if (i < nx - 1 && at[c + 1] === Infinity) { at[c + 1] = -1 - t; next.push(c + 1); } else if (i < nx - 1 && at[c + 1] < -1 - t) at[c + 1] = -1 - t;
      if (c >= nx && at[c - nx] === Infinity) { at[c - nx] = -1 - t; next.push(c - nx); } else if (c >= nx && at[c - nx] < -1 - t) at[c - nx] = -1 - t;
      if (c + nx < N && at[c + nx] === Infinity) { at[c + nx] = -1 - t; next.push(c + nx); } else if (c + nx < N && at[c + nx] < -1 - t) at[c + nx] = -1 - t;
    }
    // (Marked while a ring is filled as minus one less the earliest time offered: now their times.)
    for (const c of next) at[c] = -1 - at[c];
    ring = next;
  }
  // (Patches have no front: as if one crossed half the change, for sizes on screen.)
  return { west: gw, north: gn, dlon, dlat, nx, ny, at, inside, travel, ...(still ? { still: true } : {}) };
  }
}

/**
 * The land reached by `level` (0 to 1): closed lines in longitude and latitude (the corners rounded unless
 * `smooth` is false), each going clockwise (the land it holds on its right, as d3 draws spherical polygons).
 * Filled together by the even-odd rule they are the land reached, holes included.
 */
export function frontRings(f: FrontField, level: number, smooth = true): Rings {
  const out: Rings = [];
  const { loops, point } = trace(f, level);
  for (const ids of loops) {
    let line = ids.map(point);
    if (smooth) line = chaikin(line);
    // Clockwise (the land on the right as d3 wants it).
    let area = 0;
    for (let q = 0, p = line.length - 1; q < line.length; p = q++) area += line[p][0] * line[q][1] - line[q][0] * line[p][1];
    if (area > 0) line = line.reverse();
    line.push([line[0][0], line[0][1]]);
    out.push(line);
  }
  return out;
}

/**
 * The front itself at `level`: the lines between the land reached and the land not yet reached, within the change
 * only (open lines, in longitude and latitude; closed where a line is all within it, round a patch or a hole).
 * Drawn as the front's line and its glows, they run up to the change's edges, never along them, and never along
 * the land beside a narrow gap.
 */
export function frontLines(f: FrontField, level: number): Rings {
  const out: Rings = [];
  const { loops, point, keep } = trace(f, level);
  for (const ids of loops) {
    const k = ids.map(keep);
    if (k.every(Boolean)) { const line = chaikin(ids.map(point)); line.push([line[0][0], line[0][1]]); out.push(line); continue; }
    // Runs of the line within the change, starting after a piece outside it (the loop read round once).
    const s0 = k.indexOf(false);
    let run: number[] = [];
    for (let q = 1; q <= ids.length; q++) {
      const at = (s0 + q) % ids.length;
      if (k[at]) run.push(ids[at]);
      else { if (run.length > 1) out.push(chaikinOpen(run.map(point))); run = []; }
    }
    if (run.length > 1) out.push(chaikinOpen(run.map(point)));
  }
  return out;
}

/** A field's lines traced at a level. */
type Traced = { loops: number[][]; point: (id: number) => [number, number]; keep: (id: number) => boolean };
/**
 * What tracing keeps with a field: the earliest and latest time in each block of its squares, and the lines last
 * traced (the land reached and the front's own lines at a moment are the same lines).
 */
const blocksOf = new WeakMap<FrontField, { lo: Float32Array; hi: Float32Array; BW: number; BH: number; level: number; traced: Traced | null }>();
/** Room for tracing, shared by every field (cleared after each use): for each edge crossed, the two it is joined to. */
let link0 = new Int32Array(0), link1 = new Int32Array(0), used = new Uint8Array(0);
/** Squares to a block, each way. */
const B = 8;

/**
 * The lines where the field crosses `level` (marching squares over the cells' middles, saddles resolved by the
 * middle of the square), as loops of the edges they cross; where each crossing lies; and whether a crossing is
 * part of the front within the change: between two cells of it, or just outside its edge where the line leaves it
 * (the edge beside one between two cells of it).
 */
function trace(f: FrontField, level: number): Traced {
  const kept = blocksOf.get(f);
  if (kept && kept.traced && kept.level === level) return kept.traced;
  const { nx, ny, at, inside, west, north, dlon, dlat } = f;
  // Corners of the marching squares: the cells' middles, with a border of cells never reached all round.
  const W = nx + 2, H = ny + 2;
  const v = (i: number, j: number) => (i <= 0 || j <= 0 || i > nx || j > ny ? Infinity : at[(j - 1) * nx + (i - 1)]);
  const ins = (i: number, j: number) => i > 0 && j > 0 && i <= nx && j <= ny && inside[(j - 1) * nx + (i - 1)] === 1;
  const X = (i: number) => west + (i - 0.5) * dlon, Y = (j: number) => north - (j - 0.5) * dlat;
  // Where the level crosses the edge between two corners (one reached, one not).
  const cross = (va: number, vb: number) => (va === Infinity || vb === Infinity ? 0.5 : Math.max(0.02, Math.min(0.98, (level - va) / (vb - va))));
  const pts = new Map<number, [number, number]>();
  const point = (id: number): [number, number] => {
    let p = pts.get(id);
    if (p) return p;
    const e = id >> 1, i = e % W, j = (e - i) / W;
    if (id & 1) { const t = cross(v(i, j), v(i, j + 1)); p = [X(i), Y(j + t)]; } else { const t = cross(v(i, j), v(i + 1, j)); p = [X(i + t), Y(j)]; }
    pts.set(id, p);
    return p;
  };
  const keep = (id: number) => {
    const e = id >> 1, i = e % W, j = (e - i) / W;
    if (id & 1) {
      const a = ins(i, j), b = ins(i, j + 1);
      if (a || b) return a && b;
      return (ins(i - 1, j) && ins(i - 1, j + 1)) || (ins(i + 1, j) && ins(i + 1, j + 1));
    }
    const a = ins(i, j), b = ins(i + 1, j);
    if (a || b) return a && b;
    return (ins(i, j - 1) && ins(i + 1, j - 1)) || (ins(i, j + 1) && ins(i + 1, j + 1));
  };
  if (!(level > 0)) return { loops: [], point, keep };
  const hEdge = (i: number, j: number) => (j * W + i) * 2, vEdge = (i: number, j: number) => (j * W + i) * 2 + 1;
  // Pieces of line in each square, by the edges they join (each edge crossed joins the two squares beside it).
  const E = 2 * W * H;
  if (link0.length < E) { link0 = new Int32Array(E).fill(-1); link1 = new Int32Array(E).fill(-1); used = new Uint8Array(E); }
  let sc = blocksOf.get(f);
  if (!sc) {
    // The squares in blocks of 8 by 8, each with the earliest and latest time at its corners: a line crosses only
    // the blocks whose times span its level (a line is long and thin; most blocks are all reached or none).
    const BW = Math.ceil((W - 1) / B), BH = Math.ceil((H - 1) / B);
    const lo = new Float32Array(BW * BH).fill(Infinity), hi = new Float32Array(BW * BH).fill(-Infinity);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const t = v(i, j);
      // (A corner belongs to the blocks of the squares round it.)
      for (const bj of j % B === 0 && j > 0 ? [j / B - 1, j / B] : [Math.floor(j / B)]) for (const bi of i % B === 0 && i > 0 ? [i / B - 1, i / B] : [Math.floor(i / B)]) {
        if (bi >= BW || bj >= BH) continue;
        const q = bj * BW + bi;
        if (t < lo[q]) lo[q] = t;
        if (t > hi[q]) hi[q] = t;
      }
    }
    blocksOf.set(f, (sc = { lo, hi, BW, BH, level: NaN, traced: null }));
  }
  const { lo, hi, BW, BH } = sc;
  const touched: number[] = [];
  const half = (a: number, b: number) => { if (link0[a] < 0) { link0[a] = b; touched.push(a); } else link1[a] = b; };
  const join = (a: number, b: number) => { half(a, b); half(b, a); };
  for (let bj = 0; bj < BH; bj++) for (let bi = 0; bi < BW; bi++) {
    const q = bj * BW + bi;
    if (!(lo[q] <= level && hi[q] > level)) continue;
    const i1 = Math.min(W - 1, (bi + 1) * B), j1 = Math.min(H - 1, (bj + 1) * B);
    for (let j = bj * B; j < j1; j++) for (let i = bi * B; i < i1; i++) square(i, j);
  }
  function square(i: number, j: number): void {
    const va = v(i, j), vb = v(i + 1, j), vc = v(i + 1, j + 1), vd = v(i, j + 1);
    const code = (va <= level ? 8 : 0) | (vb <= level ? 4 : 0) | (vc <= level ? 2 : 0) | (vd <= level ? 1 : 0);
    if (code === 0 || code === 15) return;
    const top = hEdge(i, j), right = vEdge(i + 1, j), bottom = hEdge(i, j + 1), left = vEdge(i, j);
    switch (code) {
      case 1: case 14: join(left, bottom); break;
      case 2: case 13: join(bottom, right); break;
      case 3: case 12: join(left, right); break;
      case 4: case 11: join(top, right); break;
      case 6: case 9: join(top, bottom); break;
      case 7: case 8: join(left, top); break;
      case 5: case 10: {
        // A saddle: joined as the middle of the square says.
        const mid = (va + vb + vc + vd) / 4 <= level;
        if ((code === 5) === mid) { join(left, top); join(bottom, right); } else { join(left, bottom); join(top, right); }
        break;
      }
    }
  }
  // The pieces joined into closed loops.
  const loops: number[][] = [];
  for (const start of touched) {
    if (used[start]) continue;
    const ring: number[] = [start];
    used[start] = 1;
    let prev = -1, cur = start;
    for (;;) {
      const a = link0[cur], b = link1[cur];
      const next = a !== prev && a >= 0 && !used[a] ? a : b !== prev && b >= 0 && !used[b] ? b : -1;
      if (next < 0) break;
      ring.push(next);
      used[next] = 1;
      prev = cur; cur = next;
    }
    if (ring.length >= 3) loops.push(ring);
  }
  // (The scratch cleared for the next time.)
  for (const e of touched) { link0[e] = -1; link1[e] = -1; used[e] = 0; }
  const traced: Traced = { loops, point, keep };
  sc.level = level; sc.traced = traced;
  return traced;
}

/**
 * Where the land reached between two levels lies (`lo` exclusive, `hi` inclusive): west, south, east, north in
 * degrees (longitudes may run past 180), a cell more all round; null when none of the change is.
 */
export function bandBounds(f: FrontField, lo: number, hi: number): [number, number, number, number] | null {
  const { nx, ny, at, inside } = f;
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (let j = 0; j < ny; j++) {
    const row = j * nx;
    for (let i = 0; i < nx; i++) {
      const c = row + i;
      if (!inside[c] || !(at[c] > lo && at[c] <= hi)) continue;
      if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
    }
  }
  if (i1 < i0) return null;
  return [f.west + (i0 - 1) * f.dlon, f.north - (j1 + 2) * f.dlat, f.west + (i1 + 2) * f.dlon, f.north - (j0 - 1) * f.dlat];
}

/** Each block of 8 by 8 cells of a field (and a cell round it): the earliest and latest time of the change's cells in it. */
const spansOf = new WeakMap<FrontField, { lo: Float32Array; hi: Float32Array; bw: number; bh: number }>();

/**
 * Where the front passes between two levels (`lo` to `hi`, either way round): boxes of the field's blocks (8 by
 * 8 cells) whose cells' times reach into that span, each west, south, east, north in degrees, blocks side by
 * side in a row joined. Outside them nothing of the change differs between the two moments: what lies behind the
 * front at the earlier one and ahead of it at the later. Empty when the span touches none of the change.
 */
export function bandBoxes(f: FrontField, lo: number, hi: number): Array<[number, number, number, number]> {
  if (lo > hi) [lo, hi] = [hi, lo];
  const { nx, ny, at, inside } = f;
  let sp = spansOf.get(f);
  if (!sp) {
    const bw = Math.ceil(nx / B), bh = Math.ceil(ny / B);
    const blo = new Float32Array(bw * bh).fill(Infinity), bhi = new Float32Array(bw * bh).fill(-Infinity);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = j * nx + i;
      if (!inside[c]) continue;
      const t = at[c];
      // (A cell counts for its own block and, at a block's edge, for the one beside it: the front between two
      // cells of neighbouring blocks is in both.)
      const b0 = Math.floor((j - 1) / B), b1 = Math.floor((j + 1) / B), a0 = Math.floor((i - 1) / B), a1 = Math.floor((i + 1) / B);
      for (let bj = Math.max(0, b0); bj <= Math.min(bh - 1, b1); bj++) for (let bi = Math.max(0, a0); bi <= Math.min(bw - 1, a1); bi++) {
        const q = bj * bw + bi;
        if (t < blo[q]) blo[q] = t;
        if (t > bhi[q]) bhi[q] = t;
      }
    }
    spansOf.set(f, (sp = { lo: blo, hi: bhi, bw, bh }));
  }
  const out: Array<[number, number, number, number]> = [];
  for (let bj = 0; bj < sp.bh; bj++) {
    let from = -1;
    for (let bi = 0; bi <= sp.bw; bi++) {
      const q = bj * sp.bw + bi, on = bi < sp.bw && sp.lo[q] <= hi && sp.hi[q] >= lo;
      if (on && from < 0) from = bi;
      if (!on && from >= 0) {
        out.push([f.west + from * B * f.dlon, f.north - Math.min(ny, (bj + 1) * B) * f.dlat, f.west + Math.min(nx, bi * B) * f.dlon, f.north - bj * B * f.dlat]);
        from = -1;
      }
    }
  }
  return out;
}

/** Whether a place has been reached by `level` (read between the four nearest cells). */
export function reachedAt(f: FrontField, lon: number, lat: number, level: number): boolean {
  const x = (near(lon, f.west, f.west + f.nx * f.dlon) - f.west) / f.dlon - 0.5, y = (f.north - lat) / f.dlat - 0.5;
  const i = Math.round(x), j = Math.round(y);
  if (i < 0 || j < 0 || i >= f.nx || j >= f.ny) return false;
  return f.at[j * f.nx + i] <= level;
}

/** (D9003) When a place is reached (0 to 1; the nearest cell's time); Infinity outside the field's reach. */
export function levelAt(f: FrontField, lon: number, lat: number): number {
  const x = (near(lon, f.west, f.west + f.nx * f.dlon) - f.west) / f.dlon - 0.5, y = (f.north - lat) / f.dlat - 0.5;
  const i = Math.round(x), j = Math.round(y);
  if (i < 0 || j < 0 || i >= f.nx || j >= f.ny) return Infinity;
  return f.at[j * f.nx + i];
}

/** A field read between the middles of its cells (`levelAt` reads the cell a place lies in). */
export function betweenAt(f: FrontField, lon: number, lat: number): number {
  const turn = 360 * Math.round((f.west + (f.nx * f.dlon) / 2 - lon) / 360), u = (lon + turn - f.west) / f.dlon - 0.5, v = (f.north - lat) / f.dlat - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  let sum = 0, all = 0;
  for (const [p, q, w] of [[i, j, (1 - a) * (1 - b)], [i + 1, j, a * (1 - b)], [i, j + 1, (1 - a) * b], [i + 1, j + 1, a * b]]) { const c = q * f.nx + p; if (p >= 0 && q >= 0 && p < f.nx && q < f.ny && f.inside[c] && Number.isFinite(f.at[c])) { sum += w * f.at[c]; all += w; } }
  return all > 1e-6 ? sum / all : levelAt(f, lon, lat);
}

/** (D9003) Whether a place lies in a cell of the change. */
export function insideAt(f: FrontField, lon: number, lat: number): boolean {
  const x = (near(lon, f.west, f.west + f.nx * f.dlon) - f.west) / f.dlon - 0.5, y = (f.north - lat) / f.dlat - 0.5;
  const i = Math.round(x), j = Math.round(y);
  return i >= 0 && j >= 0 && i < f.nx && j < f.ny && f.inside[j * f.nx + i] === 1;
}

/** (D9011) How many levels `fallenBy` tells of, but one. */
const LEVELS = 64;
/**
 * (D9011) How much of some land of a change has fallen by each of 65 levels (0 to 1): of all of it, or of what lies
 * within these rings. 0 at the first and 1 at the last: land reached at the very first moment does not count. Null: none
 * of it falls on the way (or it is too small for the grid).
 */
export function fallenBy(f: FrontField, rings: Rings | null): Float64Array | null {
  const { nx, ny, west, north, dlon, dlat, at, inside } = f, got = new Float64Array(LEVELS + 1), latOf = (j: number) => north - (j + 0.5) * dlat;
  const row = (j: number, i0: number, i1: number) => { const w = Math.cos((latOf(j) * Math.PI) / 180); for (let i = i0, c = j * nx + i0; i <= i1; i++, c++) if (inside[c] && at[c] > 0) got[Math.min(LEVELS, Math.ceil(at[c] * LEVELS))] += w; };
  if (rings) {
    // (Even-odd, row by row, as the grid itself is filled.)
    const xs: number[][] = Array.from({ length: ny }, () => []);
    for (const r of unwrap(rings)) {
      const by = near(r[0][0], west, west + nx * dlon) - r[0][0];
      for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
        const [x0, y0] = r[b], [x1, y1] = r[a];
        for (let j = Math.max(0, Math.floor((north - Math.max(y0, y1)) / dlat - 0.5)), last = Math.min(ny - 1, Math.ceil((north - Math.min(y0, y1)) / dlat - 0.5)); j <= last; j++) { const y = latOf(j); if ((y0 > y) !== (y1 > y)) xs[j].push(by + x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)); }
      }
    }
    xs.forEach((x, j) => { x.sort((p, q) => p - q); for (let q = 0; q + 1 < x.length; q += 2) row(j, Math.max(0, Math.ceil((x[q] - west) / dlon - 0.5)), Math.min(nx - 1, Math.floor((x[q + 1] - west) / dlon - 0.5))); });
  } else for (let j = 0; j < ny; j++) row(j, 0, nx - 1);
  for (let k = 1; k <= LEVELS; k++) got[k] += got[k - 1];
  const all = got[LEVELS];
  return all > 0 ? got.map((v) => v / all) : null;
}

/**
 * (D9010) How a front comes at the edge of its land, for each piece of it (`edge`: lon0, lat0, lon1, lat1 in turn;
 * `side`: 1 when the land beyond lies on the left of a piece, else -1). 1: head-on, straight at the land beyond; 0: it
 * passes along that edge; below 0: it sets off from there. The front's way and the edge's are both taken over the
 * land round the place (a crooked border is judged by the way it runs as a whole; fronts that meet cancel out).
 */
export function comesAt(f: FrontField, edge: ArrayLike<number>, side: ArrayLike<number>): Float64Array {
  const { nx, ny, inside, at } = f, k = Math.cos(((f.north - (ny / 2) * f.dlat) * Math.PI) / 180);
  const r = Math.max(3, Math.min(12, Math.round((0.3 * f.travel) / f.dlat))), n = side.length;
  const cell = new Int32Array(n), ox = new Float64Array(nx * ny), oy = new Float64Array(nx * ny);
  const clamp = (v: number, m: number): number => (v < 0 ? 0 : v >= m ? m - 1 : v);
  for (let q = 0; q < n; q++) {
    const ax = near(edge[4 * q], f.west, f.west + nx * f.dlon), bx = near(edge[4 * q + 2], f.west, f.west + nx * f.dlon), ay = edge[4 * q + 1], by = edge[4 * q + 3];
    const c = clamp(Math.floor((f.north - (ay + by) / 2) / f.dlat), ny) * nx + clamp(Math.floor(((ax + bx) / 2 - f.west) / f.dlon), nx);
    cell[q] = c; ox[c] -= (by - ay) * side[q]; oy[c] += (bx - ax) * k * side[q];
  }
  // (The front's way at a cell, of length 1.)
  const gx = new Float32Array(nx * ny), gy = new Float32Array(nx * ny), known = new Uint8Array(nx * ny);
  const slope = (c: number, i: number, last: number, step: number): number => {
    const lo = i > 0 && inside[c - step] ? c - step : c, hi = i < last && inside[c + step] ? c + step : c;
    return hi === lo ? 0 : (at[hi] - at[lo]) / ((hi - lo) / step);
  };
  const got = new Map<number, number>(), out = new Float64Array(n);
  for (let q = 0; q < n; q++) {
    let v = got.get(cell[q]);
    if (v === undefined) {
      const i0 = cell[q] % nx, j0 = Math.floor(cell[q] / nx);
      let X = 0, Y = 0, GX = 0, GY = 0, m = 0;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const i = i0 + di, j = j0 + dj;
        if (di * di + dj * dj > r * r || i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const c = j * nx + i;
        X += ox[c]; Y += oy[c];
        if (!inside[c]) continue;
        if (!known[c]) {
          const x = slope(c, i, nx - 1, 1) / (f.dlon * k), y = -slope(c, j, ny - 1, nx) / f.dlat, l = Math.hypot(x, y);
          known[c] = 1; if (l > 0) { gx[c] = x / l; gy[c] = y / l; }
        }
        GX += gx[c]; GY += gy[c]; m++;
      }
      const l = Math.hypot(X, Y);
      got.set(cell[q], (v = m && l > 0 ? (GX * X + GY * Y) / (m * l) : 0));
    }
    out[q] = v;
  }
  return out;
}

/** (D9010) When the last of the cells round a place is reached (0 to 1): from then on none of the land just there is still to be taken. */
export function latestAt(f: FrontField, lon: number, lat: number): number {
  const x = (near(lon, f.west, f.west + f.nx * f.dlon) - f.west) / f.dlon - 0.5, y = (f.north - lat) / f.dlat - 0.5;
  const i0 = Math.round(x), j0 = Math.round(y);
  let last = -1, any = 1;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    if (i < 0 || j < 0 || i >= f.nx || j >= f.ny) continue;
    const c = j * f.nx + i;
    if (f.inside[c]) { if (f.at[c] > last) last = f.at[c]; } else if (f.at[c] < any) any = f.at[c];
  }
  return Math.min(1, last >= 0 ? last : any);
}

// ---- the fast marching method

/** A heap of cells by time (the earliest on top). */
class Heap {
  t = new Float64Array(1024); c = new Int32Array(1024); n = 0;
  push(t: number, c: number): void {
    if (this.n === this.t.length) { const t2 = new Float64Array(this.n * 2); t2.set(this.t); this.t = t2; const c2 = new Int32Array(this.n * 2); c2.set(this.c); this.c = c2; }
    let i = this.n++;
    while (i > 0) { const p = (i - 1) >> 1; if (this.t[p] <= t) break; this.t[i] = this.t[p]; this.c[i] = this.c[p]; i = p; }
    this.t[i] = t; this.c[i] = c;
  }
  pop(): number {
    const top = this.c[0], lt = this.t[--this.n], lc = this.c[this.n];
    let i = 0;
    for (;;) {
      let m = 2 * i + 1;
      if (m >= this.n) break;
      if (m + 1 < this.n && this.t[m + 1] < this.t[m]) m++;
      if (this.t[m] >= lt) break;
      this.t[i] = this.t[m]; this.c[i] = this.c[m]; i = m;
    }
    this.t[i] = lt; this.c[i] = lc;
    return top;
  }
  topTime(): number { return this.t[0]; }
}

/**
 * Times by the fast marching method, from the seeds (cells and their times) outward through the cells `allowed`
 * (all when null), each crossing a cell as slowly as `slow` says (1 when null).
 */
function march(T: Float64Array, seeds: Array<[number, number]>, allowed: Uint8Array | null, nx: number, ny: number, hx: Float64Array, hy: number, slow: Float32Array | null): void {
  const N = nx * ny, done = new Uint8Array(N), heap = new Heap();
  for (const [c, t] of seeds) { T[c] = Math.min(T[c], t); heap.push(T[c], c); }
  const solve = (c: number): number => {
    const i = c % nx, j = (c - i) / nx, s = slow ? slow[c] : 1, h1 = hx[j];
    let a = Infinity, b = Infinity;
    if (i > 0 && done[c - 1]) a = T[c - 1];
    if (i < nx - 1 && done[c + 1] && T[c + 1] < a) a = T[c + 1];
    if (j > 0 && done[c - nx]) b = T[c - nx];
    if (j < ny - 1 && done[c + nx] && T[c + nx] < b) b = T[c + nx];
    if (a === Infinity && b === Infinity) return Infinity;
    if (a === Infinity) return b + s * hy;
    if (b === Infinity) return a + s * h1;
    // Both ways: ((t - a) / hx)^2 + ((t - b) / hy)^2 = s^2.
    const ia = 1 / (h1 * h1), ib = 1 / (hy * hy);
    const A = ia + ib, B = -2 * (a * ia + b * ib), C = a * a * ia + b * b * ib - s * s;
    const disc = B * B - 4 * A * C;
    if (disc >= 0) { const t = (-B + Math.sqrt(disc)) / (2 * A); if (t >= Math.max(a, b)) return t; }
    return Math.min(a + s * h1, b + s * hy);
  };
  while (heap.n) {
    const tt = heap.topTime(), c = heap.pop();
    if (done[c] || tt > T[c]) continue;
    done[c] = 1;
    const i = c % nx;
    const ns = [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c >= nx ? c - nx : -1, c + nx < N ? c + nx : -1];
    for (const n of ns) {
      if (n < 0 || done[n] || (allowed && !allowed[n])) continue;
      const t = solve(n);
      if (t < T[n]) { T[n] = t; heap.push(t, n); }
    }
  }
}

// ---- helpers

/** Rings with continuous longitudes, all of them within one span (a change across the 180th meridian runs past 180). */
function unwrap(rings: Rings): Rings {
  const out: Rings = [];
  let ref: number | null = null;
  for (const r of rings) {
    if (r.length < 3) continue;
    const line: Array<[number, number]> = [];
    let prev = r[0][0];
    if (ref !== null) prev = near(prev, ref - 180, ref + 180);
    for (const [x0, y] of r) {
      let x = x0;
      while (x - prev > 180) x -= 360;
      while (prev - x > 180) x += 360;
      line.push([x, y]);
      prev = x;
    }
    if (ref === null) ref = line[0][0];
    out.push(line);
  }
  return out;
}

/** A longitude moved by whole turns to lie nearest the span [a, b]. */
function near(x: number, a: number, b: number): number {
  const mid = (a + b) / 2;
  while (x - mid > 180) x -= 360;
  while (mid - x > 180) x += 360;
  return x;
}

/** Points along a line no further apart than `step` (degrees), the ends included. */
function walk(a: [number, number], b: [number, number], step: number, at: (x: number, y: number) => void): void {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  for (let q = 0; q <= n; q++) at(a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n);
}

/** Distance in degrees of arc between two nearby places (flat, the longitudes shrunk at their latitude). */
function arc(x0: number, y0: number, x1: number, y1: number): number {
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  return Math.hypot((x1 - x0) * k, y1 - y0);
}

/** Distance in degrees of arc from a place to a line between two nearby places. */
function arcToSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const k = Math.cos((y * Math.PI) / 180);
  const px = (x - ax) * k, py = y - ay, qx = (bx - ax) * k, qy = by - ay, L = qx * qx + qy * qy;
  const t = L > 0 ? Math.max(0, Math.min(1, (px * qx + py * qy) / L)) : 0;
  return Math.hypot(px - t * qx, py - t * qy);
}

/** The cell of the change nearest to a place, or -1. */
function nearestInside(inside: Uint8Array, nx: number, ny: number, x: number, y: number, gw: number, gn: number, dlon: number, dlat: number, hx: Float64Array): number {
  let best = -1, bd = Infinity;
  for (let j = 0; j < ny; j++) {
    const cy = gn - (j + 0.5) * dlat, ky = hx[j] / dlon;
    for (let i = 0; i < nx; i++) {
      const c = j * nx + i;
      if (!inside[c]) continue;
      const d = Math.hypot((gw + (i + 0.5) * dlon - x) * ky, cy - y);
      if (d < bd) { bd = d; best = c; }
    }
  }
  return best;
}

/** The cell of the change farthest from its edges (two passes of a distance to the nearest cell outside it). */
function heartOf(inside: Uint8Array, nx: number, ny: number, hx: Float64Array, hy: number): number {
  const N = nx * ny, d = new Float64Array(N);
  for (let c = 0; c < N; c++) d[c] = inside[c] ? Infinity : 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = j * nx + i;
    if (!d[c]) continue;
    if (i > 0) d[c] = Math.min(d[c], d[c - 1] + hx[j]);
    if (j > 0) d[c] = Math.min(d[c], d[c - nx] + hy);
  }
  let best = -1, bd = -1;
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const c = j * nx + i;
    if (!d[c]) continue;
    if (i < nx - 1) d[c] = Math.min(d[c], d[c + 1] + hx[j]);
    if (j < ny - 1) d[c] = Math.min(d[c], d[c + nx] + hy);
    if (d[c] > bd) { bd = d[c]; best = c; }
  }
  return best;
}

/** Smooth noise between -1 and 1 over the grid, in patterns about a quarter of the change across, seeded. */
/**
 * Smooth noise over the grid (−1 to 1): four octaves, the broadest about 3.5 waves across the change. Laid out
 * by place within the change (`pad` cells of margin, `cells` across its longer side), not by cell: the same
 * change has the same pattern at whatever fineness its field is made (waves finer than two cells are left out).
 */
function fbm(nx: number, ny: number, cells: number, pad: number, seed: number): Float32Array {
  let s = (seed >>> 0) || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const out = new Float32Array(nx * ny);
  // Places from −0.5 to 1.5 of the change's longer side (beyond: the lattice's edge again).
  const SPAN = 2, LOW = -0.5;
  let amp = 1, total = 0, waves = 3.5;
  for (let o = 0; o < 4; o++) {
    const gx = Math.ceil(SPAN * waves) + 3, gy = gx, g = new Float32Array(gx * gy);
    for (let q = 0; q < g.length; q++) g[q] = rnd() * 2 - 1;
    const ox = rnd(), oy = rnd();
    // (Every octave's numbers are drawn, so the coarser ones are the same whether the finer are used or not.)
    if (cells / waves >= 2) {
      for (let j = 0; j < ny; j++) {
        const fy = Math.max(0, Math.min(gy - 1.001, ((j - pad) / cells - LOW) * waves + oy)), y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
        for (let i = 0; i < nx; i++) {
          const fx = Math.max(0, Math.min(gx - 1.001, ((i - pad) / cells - LOW) * waves + ox)), x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
          const a = g[y0 * gx + x0], b = g[y0 * gx + x0 + 1], c = g[(y0 + 1) * gx + x0], d = g[(y0 + 1) * gx + x0 + 1];
          out[j * nx + i] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
        }
      }
      total += amp;
    }
    amp *= 0.5; waves *= 2;
  }
  for (let c = 0; c < out.length; c++) out[c] = Math.max(-1, Math.min(1, (out[c] / (total || 1)) * 1.6));
  return out;
}

/** One round of corner cutting (Chaikin) of a closed line: its staircase from the grid rounded off. */
/** One round of corner cutting of an open line, its ends kept. */
function chaikinOpen(p: Array<[number, number]>): Array<[number, number]> {
  if (p.length < 3) return p;
  const out: Array<[number, number]> = [p[0]];
  for (let q = 0; q + 1 < p.length; q++) {
    const a = p[q], b = p[q + 1];
    out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  out.push(p[p.length - 1]);
  return out;
}

function chaikin(p: Array<[number, number]>): Array<[number, number]> {
  if (p.length < 4) return p;
  const out: Array<[number, number]> = [];
  for (let q = 0; q < p.length; q++) {
    const a = p[q], b = p[(q + 1) % p.length];
    out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  return out;
}
