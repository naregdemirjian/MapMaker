// A lake painted on the land (step L3, D8074). The land sinks under the stroke much as under the Sea brush, but to a
// level of the lake's own: a little under the lowest place of its rim, found from the sunk ground itself. So its shore
// is a height line of the land, it stands nowhere over the land beside it, and the water leaves it where a lake's does.
// What is made is an ordinary lake and an ordinary river, in the stroke's own step of Undo:
//  - a lake there was under the brush grows: it stays that lake, with a new shore;
//  - a river that ran through ends at the shore and runs on from it;
//  - where none runs out of it, one is made that finds its way downhill (`flat-river.ts`).
// `lakeOn` works on arrays alone, as the other brushes; `keepLake` writes into the project.
import { newId, type Tx, type World } from '../world-model/world.ts';
import { run, type CommandResult } from './commands.ts';
import { flatOf, layerFor, type NewThing, type Thing } from './flat.ts';
import { endFit, OUT, S, type Broad, type CellBox, type Fit, type FitGround } from './flat-fit.ts';
import { joinSegments, planX, planY, riverBed, simplify, writeStroke, writeTiles, type GroundStroke } from './flat-ground.ts';
import { Heap, inRing, nearest, riverGround, riverWay } from './flat-river.ts';
import { overBox } from './flat-forms.ts';

/** What a painted lake is so far. */
export interface LakeFit {
  /** The highest ground round each place, on a coarse grid, metres over the sea. */
  top: Broad;
  /** The water's height, metres (null: there is none, its water would run into the sea). */
  level: number | null;
  /** Its shore, a ring in cells, and its deepest cell. */
  ring: number[] | null; deep: number;
  /** The lakes there were that it takes in, by their numbers in `FitGround.old`; the land about them: how far each cell of a box is from their water, cells. */
  joined: Set<number>; about: { of: number; box: CellBox; d: Float32Array } | null;
  /** Cells passed by the search under way (`turn`). */
  seen: Uint32Array; turn: number;
}
export const beginLake = (g: FitGround, top: Broad): LakeFit => ({ top, level: null, ring: null, deep: -1, joined: new Set(), about: null, seen: new Uint32Array(g.cols * g.rows), turn: 0 });

/** How far the land goes down with the shore of a lake taken in, in brushes. */
const ABOUT = 1.2;
/** The cells about the lakes taken in, and how far each is from their water (by steps along rows, columns and corners). */
function aboutOld(fit: Fit, joined: Set<number>): NonNullable<LakeFit['about']> {
  const { cols, rows } = fit.g, old = fit.g.old!, m = Math.ceil(ABOUT * fit.R) + 1;
  let x0 = cols, x1 = -1, y0 = rows, y1 = -1;
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) if (old[i] && joined.has(old[i])) { if (c < x0) x0 = c; if (c > x1) x1 = c; if (r < y0) y0 = r; y1 = r; }
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(cols - 1, x1 + m); y1 = Math.min(rows - 1, y1 + m);
  const w = x1 - x0 + 1, n = y1 - y0 + 1, d = new Float32Array(w * n), q = Math.SQRT2;
  for (let r = 0, k = 0; r < n; r++) for (let c = 0; c < w; c++, k++) {
    const o = old[(r + y0) * cols + c + x0];
    if (o && joined.has(o)) continue;
    let v = 1e9;
    if (c) v = d[k - 1] + 1;
    if (r) { v = Math.min(v, d[k - w] + 1); if (c) v = Math.min(v, d[k - w - 1] + q); if (c < w - 1) v = Math.min(v, d[k - w + 1] + q); }
    d[k] = v;
  }
  for (let r = n - 1, k = w * n - 1; r >= 0; r--) for (let c = w - 1; c >= 0; c--, k--) {
    let v = d[k];
    if (c < w - 1) v = Math.min(v, d[k + 1] + 1);
    if (r < n - 1) { v = Math.min(v, d[k + w] + 1); if (c < w - 1) v = Math.min(v, d[k + w + 1] + q); if (c) v = Math.min(v, d[k + w - 1] + q); }
    d[k] = v;
  }
  return { of: joined.size, box: [x0, y0, x1, y1], d };
}

/**
 * The lake under the stroke as far as it goes (`box`: all the stroke's cells): the ground sunk, the water's level, the
 * shore. `anew`: worked out from nothing, so that it does not hang on how the stroke came about; else from the level before.
 */
export function lakeOn(fit: Fit, box: CellBox, anew = true): CellBox {
  const { g, o, near, h } = fit, H = g.h, lk = fit.lake!, seen = lk.seen, old = g.old ?? null, { cols, rows, sea } = g;
  const deep = Math.max(0.5, o.height), over = 0.35 * deep, out = OUT.lake;
  // How steep a metre of sinking over one brush looks (`sink` in flat-fit.ts); the sides are never made steeper than land is.
  const steep = (0.6 * Math.sqrt(g.cell / g.at[2])) / (0.66 * fit.R * g.cell), most = 2 / steep;
  // The middle of the stroke, and the lakes it lies on.
  const core: number[] = [];
  lk.joined.clear();
  for (let r = box[1]; r <= box[3]; r++) for (let c = box[0], i = r * cols + c; c <= box[2]; c++, i++) if (near[i] > out - 0.6 && (o.hold || H[i] >= sea || old?.[i])) { if (near[i] > out - 0.3 || old?.[i]) core.push(i); if (old?.[i]) lk.joined.add(old[i]); }
  if (!lk.joined.size) lk.about = null; else if (lk.about?.of !== lk.joined.size) lk.about = aboutOld(fit, lk.joined);
  const ab = lk.about, was = ab ? Math.min(...[...lk.joined].map((k) => g.oldLevel![k - 1])) : Infinity;
  if (ab) box = fit.box = [Math.min(box[0], ab.box[0]), Math.min(box[1], ab.box[1]), Math.max(box[2], ab.box[2]), Math.max(box[3], ab.box[3])];
  const [c0, r0, c1, r1] = box, top = overBox(lk.top, lk.top.top, box);
  const mine = (i: number): boolean => !!old && old[i] > 0 && lk.joined.has(old[i]);
  /** How far a cell is from the lakes taken in, cells. */
  const off0 = (i: number): number => { if (!ab) return Infinity; const c = i % cols, r = (i - c) / cols, b = ab.box; return c < b[0] || c > b[2] || r < b[1] || r > b[3] ? Infinity : ab.d[(r - b[1]) * (b[2] - b[0] + 1) + c - b[0]]; };
  // (Out of the stroke's reach is away; beside a lake taken in only some way up from its shore, where the land has risen.)
  const away = (i: number): boolean => (H[i] < sea && !(o.hold && near[i] > 0)) || (!!old && old[i] > 0) ? !mine(i) : near[i] === 0 && off0(i) > 0.5 * fit.R;
  const none = (): CellBox => { for (let r = r0; r <= r1; r++) h.set(H.subarray(r * cols + c0, r * cols + c1 + 1), r * cols + c0); lk.level = null; lk.ring = null; return box; };
  if (!core.length) return none();

  // The ground sunk for a level: all under the stroke below it, low land first, evening out within the band.
  // (The bed stays over the sea's level: what lies lower is sea to all else in the software.)
  const sinkTo = (L: number, last = false) => {
    const lift = L - sea, bed = Math.min(deep, 0.9 * lift), drop = ab ? Math.max(0, was - L) : 0;
    for (let r = r0, k = 0; r <= r1; r++) for (let c = c0, i = r * cols + c0; c <= c1; c++, i++, k++) {
      const own = mine(i);
      if (near[i] === 0 && !own && (!drop || !last)) { if (ab) h[i] = H[i]; continue; }
      const z = H[i] - L - (own ? drop : 0);
      let v = z;
      if (near[i] > 0) {
        const e = out - near[i], up = Math.max(0, top[k] - lift), u = (up / most) ** 4, down = up / Math.sqrt(Math.sqrt(1 + u)) + over;
        v -= down * (1 - S((e - 0.3) / (1.25 * Math.min(1.5, Math.sqrt(Math.max(1, down * steep))))));
        if (v < 0) { v = -bed * (1 - Math.exp(v / bed)); if (z < 0 && !o.hold) v = Math.min(v, z); }
      }
      if (own) v = Math.min(v, -0.05 * bed);
      // (Held, D8075: land that lies lower than the water rises a little over it round the new end; its own hollows stay, a quarter as deep.)
      else if (o.hold && near[i] > 0 && v < 0.3 * bed) { const e = out - near[i], u = (0.3 * bed - v) / (0.6 * bed); v += (0.3 * bed - (0.15 * bed * u) / (1 + u) - v) * S((e - 0.75) / 0.4) * (1 - S((e - 1.35) / (out - 1.35))); }
      // (A lake taken in that stood higher: its shore goes down with it, and the land about it as much less as it lies farther off.)
      else if (last && drop && v > 0 && c >= ab!.box[0] && c <= ab!.box[2] && r >= ab!.box[1] && r <= ab!.box[3]) v -= Math.min(v, drop) * (1 - S(ab!.d[(r - ab!.box[1]) * (ab!.box[2] - ab!.box[0] + 1) + c - ab!.box[0]] / (ABOUT * fit.R)));
      h[i] = v === H[i] - L ? H[i] : L + v;
    }
  };
  // The height at which the water would run away: over the lowest rim on any way out. (The map's edge holds it, and the shore of a lake taken in.)
  const stack: number[] = [];
  const rim = (): number => {
    let s = -1;
    for (const i of core) if (s < 0 || h[i] < h[s]) s = i;
    lk.deep = s;
    const turn = ++lk.turn, heap = new Heap();
    let level = -Infinity;
    stack.length = 0; heap.push(s, h[s]); seen[s] = turn;
    for (;;) {
      let i: number;
      if (stack.length) i = stack.pop()!; else if (heap.size) { i = heap.pop(); level = Math.max(level, h[i]); } else return Infinity;
      if (away(i)) return level;
      const c = i % cols, r = (i - c) / cols, own = mine(i);
      for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++) {
        const j = y * cols + x;
        if (seen[j] === turn || (own && near[j] === 0 && !mine(j))) continue;
        seen[j] = turn;
        const v = h[j];
        if (v <= level) stack.push(j); else heap.push(j, v);
      }
    }
  };
  let L = Infinity;
  if (!anew && lk.level !== null) L = lk.level; else if (!o.hold || !ab) for (const i of core) if (!mine(i)) L = Math.min(L, H[i]);
  L = Math.max(sea + 0.01, Math.min(L, was));
  for (let k = 0, off = Infinity; k < (anew ? 10 : 4) && Math.abs(off) > 0.01 * deep; k++) {
    sinkTo(L);
    const brim = Math.min(rim(), sea + 1e5);
    if (!(brim > sea + 0.01)) return none();
    const to = Math.min(was, brim - Math.min(0.08 * deep, 0.5 * (brim - sea)));
    off = to - L;
    if (Math.abs(off) > 0.01 * deep) L = to; else L = Math.min(L, to);
  }
  if (ab) sinkTo(L, true);

  // The water: all that joins the deepest place below that level.
  const turn = ++lk.turn, wet: number[] = [];
  let x0 = cols, x1 = -1, y0 = rows, y1 = -1;
  if (lk.deep < 0 || h[lk.deep] >= L) return none();
  stack.length = 0; stack.push(lk.deep); seen[lk.deep] = turn;
  while (stack.length) {
    const i = stack.pop()!, c = i % cols, r = (i - c) / cols;
    wet.push(i);
    if (c < x0) x0 = c; if (c > x1) x1 = c; if (r < y0) y0 = r; if (r > y1) y1 = r;
    for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) if (j >= 0 && j < cols * rows && seen[j] !== turn && h[j] < L && !away(j)) { seen[j] = turn; stack.push(j); }
  }
  if (wet.length < 4) return none();
  lk.level = L;
  // Its shore: the height line of that level round it (squares of four cells; past the map's edge there is none).
  const under = (c: number, r: number): number => { if (c < 0 || r < 0 || c >= cols || r >= rows) return NaN; const i = r * cols + c, v = h[i] - L; return seen[i] === turn ? Math.min(v, -1e-6) : v >= 0 ? v + 1e-6 : NaN; };
  const cut = (a: number, b: number): number => { const t = Number.isNaN(a) || Number.isNaN(b) ? 0.5 : a / (a - b); return t < 0.02 ? 0.02 : t > 0.98 ? 0.98 : t; }, segs: number[] = [];
  for (let r = y0 - 1; r <= y1; r++) {
    let a = under(x0 - 1, r), e = under(x0 - 1, r + 1);
    for (let c = x0 - 1; c <= x1; c++) {
      const b = under(c + 1, r), d = under(c + 1, r + 1), k = (a < 0 ? 8 : 0) | (b < 0 ? 4 : 0) | (d < 0 ? 2 : 0) | (e < 0 ? 1 : 0);
      if (k && k !== 15) {
        const add = (p: 0 | 1 | 2 | 3, q: 0 | 1 | 2 | 3) => { for (const s of [p, q]) segs.push(10 * (s === 0 ? c + cut(a, b) : s === 1 ? c + 1 : s === 2 ? c + cut(e, d) : c), 10 * (s === 0 ? r : s === 1 ? r + cut(b, d) : s === 2 ? r + 1 : r + cut(a, e))); };
        switch (k) {
          case 1: case 14: add(3, 2); break; case 2: case 13: add(2, 1); break; case 3: case 12: add(3, 1); break; case 4: case 11: add(0, 1); break; case 6: case 9: add(0, 2); break; case 7: case 8: add(3, 0); break;
          case 5: add(0, 1); add(3, 2); break; case 10: add(3, 0); add(2, 1); break;
        }
      }
      a = b; e = d;
    }
  }
  const size = (p: number[]): number => { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(s) / 2; };
  let ring = joinSegments(segs).reduce((a, b) => (size(b) > size(a) ? b : a), [] as number[]);
  if (ring.length < 10) return none();
  if (Math.hypot(ring[0] - ring[ring.length - 2], ring[1] - ring[ring.length - 1]) < 0.02) ring.length -= 2;
  for (let q = 0; q < 2; q++) { const n = ring.length; ring = ring.map((v, i) => (ring[(i + n - 2) % n] + 2 * v + ring[(i + 2) % n]) / 4); }
  lk.ring = simplify(ring.map((v) => v / 10), 0.12);
  // (Ground left standing within it goes under water: a lake has no islands of its own here.)
  const edge: number[] = [], W = x1 - x0 + 3, X = x0 - 1, Y = y0 - 1, N = y1 - y0 + 3, open = new Uint8Array(W * N);
  for (let r = 0; r < N; r++) for (let c = 0; c < W; c++) if (r === 0 || c === 0 || r === N - 1 || c === W - 1) { open[r * W + c] = 1; edge.push(r * W + c); }
  while (edge.length) {
    const q = edge.pop()!, c = q % W, r = (q - c) / W;
    for (let y = Math.max(0, r - 1); y <= Math.min(N - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(W - 1, c + 1); x++) { const j = y * W + x; if (!open[j] && seen[(y + Y) * cols + x + X] !== turn) { open[j] = 1; edge.push(j); } }
  }
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < W - 1; c++) { const i = (r + Y) * cols + c + X; if (!open[r * W + c] && seen[i] !== turn && !away(i)) h[i] = Math.min(h[i], L - 0.05 * Math.min(deep, 0.9 * (L - sea))); }
  return box;
}

// ------------------------------------------------------------------------------------------------ in the project

const round2 = (v: number) => Math.round(v * 100) / 100;
/** The shore of the lake a stroke makes, plan metres (null: there is none). */
export function lakeShore(st: GroundStroke): number[] | null {
  const ring = st.fit?.lake?.ring;
  return ring ? ring.map((v, i) => round2(i % 2 ? planY(st.hs, v) : planX(st.hs, v))) : null;
}

/** What of a river a lake leaves: its line down to the shore and from the shore on, and how far along its way each is cut, 0 to 1. Null: the lake does not touch it. */
export function atLake(g: readonly number[], ring: readonly number[]): { into: number[] | null; out: number[] | null; a: number; b: number } | null {
  const n = g.length / 2, m = ring.length / 2, wet = inRing(ring, g[0], g[1]), wetEnd = inRing(ring, g[2 * n - 2], g[2 * n - 1]), len = [0], hits: Array<[number, number]> = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let j = 0; j < m; j++) { x0 = Math.min(x0, ring[j * 2]); x1 = Math.max(x1, ring[j * 2]); y0 = Math.min(y0, ring[j * 2 + 1]); y1 = Math.max(y1, ring[j * 2 + 1]); }
  for (let i = 0; i + 1 < n; i++) {
    const ax = g[i * 2], ay = g[i * 2 + 1], bx = g[i * 2 + 2], by = g[i * 2 + 3], dx = bx - ax, dy = by - ay;
    len.push(len[i] + Math.hypot(dx, dy));
    if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue;
    for (let j = 0; j < m; j++) {
      const k = (j + 1) % m, ex = ring[k * 2] - ring[j * 2], ey = ring[k * 2 + 1] - ring[j * 2 + 1], d = dx * ey - dy * ex;
      if (d === 0) continue;
      const px = ring[j * 2] - ax, py = ring[j * 2 + 1] - ay, t = (px * ey - py * ex) / d, u = (px * dy - py * dx) / d;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) hits.push([i, t]);
    }
  }
  if (!hits.length) return wet ? { into: null, out: null, a: 0, b: 1 } : null;
  hits.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const [i, t] = hits[0], [j, u] = hits[hits.length - 1], all = len[n - 1] || 1, on = (k: number, v: number): [number, number] => [g[k * 2] + (g[k * 2 + 2] - g[k * 2]) * v, g[k * 2 + 1] + (g[k * 2 + 3] - g[k * 2 + 1]) * v];
  return {
    into: wet ? null : [...g.slice(0, i * 2 + 2), ...on(i, t)], out: wetEnd ? null : [...on(j, u), ...g.slice(j * 2 + 2)],
    a: (len[i] + (len[i + 1] - len[i]) * t) / all, b: (len[j] + (len[j + 1] - len[j]) * u) / all,
  };
}

/** `waters`: the map's lakes and rivers; `widths`: how wide the river out of it is at its source and its mouth; `onto`: puts new things where the user works (level, year). */
export interface LakeKeep { waters: readonly Thing[]; widths: [number, number]; onto?: (things: NewThing[]) => NewThing[]; outflow?: boolean }
/** A stroke of the Lake brush kept: the ground, the lake and its river, one step of Undo. Gives the lake's id (null: there was none to make). */
export function keepLake(world: World, spaceId: string, st: GroundStroke, k: LakeKeep): CommandResult<string | null> {
  if (st.fit) { endFit(st.fit); st.box = st.fit.box; }
  const shore = lakeShore(st);
  if (!shore || !st.box) return { label: 'Paint a lake', diffs: [], result: null };
  return run(world, st.fit!.lake!.joined.size ? 'Make the lake larger' : 'Paint a lake', (tx) => writeLake(tx, spaceId, st, shore, k));
}
function writeLake(tx: Tx, spaceId: string, st: GroundStroke, shore: number[], k: LakeKeep): string {
  const f = flatOf(tx.world.get('map_space', spaceId))!, { level, joined, deep } = st.fit!.lake!, from = st.o.from ?? null, onto = k.onto ?? ((t: NewThing[]) => t), cell = st.hs.cell;
  const add = (t: NewThing, row: Partial<{ layer: string; name: string }> = {}): string => {
    const id = newId('ft');
    tx.insert('flat_thing', { id, space_id: spaceId, layer: row.layer ?? layerFor(f, t.kind, t.layer), kind: t.kind, name: row.name ?? '', props: JSON.stringify(t.props ?? {}), geom: JSON.stringify(t.geom.map(round2)), created_seq: tx.world.nextSeq('flat_thing') });
    return id;
  };
  const size = (g: number[]) => { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j] * g[i + 1] - g[i] * g[j + 1]; return Math.abs(s); };
  const taken = [...joined].map((n) => k.waters.find((t) => t.id === st.o.lakes![n - 1].id)).filter((t): t is Thing => !!t).sort((a, b) => size(b.geom) - size(a.geom));
  const rivers = k.waters.filter((t) => t.kind === 'river' && t.geom.length >= 4), cut = rivers.filter((t) => t.props.locked !== true).map((t) => ({ t, at: atLake(t.geom, shore)! })).filter((x) => x.at);
  // The ground; other waters the stroke touched are fitted again in it.
  writeStroke(tx, spaceId, st, k.waters.filter((t) => !taken.includes(t) && !cut.some((x) => x.t === t)));
  // The lake: the largest of those it takes in, with its new shore, or a new one.
  let id = taken[0]?.id;
  if (id) tx.patch('flat_thing', id, { geom: JSON.stringify(shore), props: JSON.stringify({ ...taken[0].props, level: round2(level!) }) });
  else id = add(onto([{ kind: 'lake', props: { level: round2(level!) }, geom: shore }])[0]);
  for (const t of taken.slice(1)) tx.remove('flat_thing', t.id);
  // The rivers that ran through it: down to the shore, and on from it.
  const outs: Array<{ geom: number[]; props: Record<string, unknown> }> = [], wide = (t: Thing, s: number) => { const a = Number(t.props.source ?? 2), b = Number(t.props.mouth ?? 12); return round2(a + (b - a) * Math.sqrt(s)); };
  const long = (g: number[] | null): number[] | null => { let s = 0; if (g) for (let i = 2; i < g.length; i += 2) s += Math.hypot(g[i] - g[i - 2], g[i + 1] - g[i - 1]); return s > cell ? g : null; };
  const near = (t: Thing, of: readonly number[]): boolean => nearest(of, t.geom[0], t.geom[1], true).d < 2 * cell;
  for (const { t, at } of cut) {
    // (One that came out of a lake taken in now begins where it leaves the whole.)
    const into = taken.some((l) => near(t, l.geom)) ? null : long(at.into), out = long(at.out), lower = { ...t.props, source: wide(t, at.b) };
    if (into) tx.patch('flat_thing', t.id, { geom: JSON.stringify(into.map(round2)), props: JSON.stringify({ ...t.props, mouth: wide(t, at.a) }) });
    if (out) { outs.push({ geom: out, props: lower }); if (into) add({ kind: 'river', props: lower, geom: out }, t); else tx.patch('flat_thing', t.id, { geom: JSON.stringify(out.map(round2)), props: JSON.stringify(lower) }); }
    if (!into && !out) tx.remove('flat_thing', t.id);
  }
  for (const t of rivers) if (!cut.some((x) => x.t === t) && near(t, shore)) outs.push({ geom: t.geom, props: t.props });
  // The river out of it, if it has none. (Cut by the map's edge, it goes on beyond it.)
  const { cols, rows } = st.hs, cutOff = st.fit!.lake!.ring!.some((v, i) => (i % 2 ? v < 0 || v > rows - 1 : v < 0 || v > cols - 1));
  if (k.outflow !== false && !outs.length && !cutOff) {
    const r = riverGround(tx.world, spaceId), n = st.hs.cols, way = r && riverWay(r, planX(st.hs, deep % n), planY(st.hs, Math.floor(deep / n)), k.widths);
    if (way && way.from === id) { const props = { source: k.widths[0], mouth: k.widths[1], carve: 0 }; add(onto([{ kind: 'river', props, geom: way.line }])[0]); outs.push({ geom: way.line, props }); }
  }
  // Where ground still stands in the lake (one drawn by hand before), or its river would have to climb: their beds.
  for (const t of [{ kind: 'lake', geom: shore, props: {} }, ...outs.map((o) => ({ kind: 'river', ...o }))]) {
    const bed = riverBed(tx.world, spaceId, { id: '', ...t });
    if (bed) writeTiles(tx, spaceId, bed.hs, bed.h, bed.box, from);
  }
  return id;
}
