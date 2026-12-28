// (D8068) The land a map goes on with past its old edge. A map made from now on remembers how its land was made (the
// recipe, the roll, the relief, where its cells lay): the same rule asked beyond the old edge gives the land that would
// have been there had the map been larger from the start, so there is no join to find. What was changed by hand at the
// edge is another height than the rule's: that difference goes on mirrored and dies away. A map without the record goes
// on with pieces of its own land, turned and mirrored, each chosen to suit its place (sea by the sea, a coast where the
// coast runs on). "Sea" lets the land at the old edge run down to an uneven shore. Pure, but for reading the ground.
import type { World } from '../world-model/world.ts';
import { tileOf, type GroundRecipe } from './flat-ground.ts';
import { startRelief } from './flat-starts.ts';
import { madeOf, type Maker } from './flat-grown.ts';
import { NoiseField } from './flat-noise.ts';
import { FLAT_TILE, type CellRect, type FlatSettings } from './flat.ts';

/** How a map's land was made: `even` ground, or a recipe on a grid of cells whose north-west corner lay at (`x0`, `y0`), plan metres. */
export type LandMaker = { v: 1; recipe: 'even' } | MadeLand;
export interface MadeLand { v: 1; recipe: Exclude<GroundRecipe, 'even'>; seed: number; relief: number; base: number; sea: number; x0: number; y0: number; cell: number; cols: number; rows: number; /** Open ground leans from west to east, by so many metres. */ lean?: number }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** A record of a map's land read from its settings (null: none, or one that cannot be read). */
export function cleanMaker(m: unknown): LandMaker | null {
  const o = m as Partial<MadeLand> | null, all = ['hills', 'mountains', 'coast-south', 'coast-north', 'coast-east', 'coast-west', 'island', 'valley'];
  if (!o || typeof o !== 'object' || o.v !== 1) return null;
  if ((o.recipe as string) === 'even') return { v: 1, recipe: 'even' };
  if (!all.includes(o.recipe as string) || ![o.seed, o.relief, o.base, o.sea, o.x0, o.y0, o.cell, o.cols, o.rows].every((v) => Number.isFinite(v)) || !(o.cell! > 0 && o.cols! > 1 && o.rows! > 1)) return null;
  return { v: 1, recipe: o.recipe!, seed: o.seed!, relief: o.relief!, base: o.base!, sea: o.sea!, x0: o.x0!, y0: o.y0!, cell: o.cell!, cols: o.cols!, rows: o.rows!, ...(Number.isFinite(o.lean) && o.lean ? { lean: o.lean } : {}) };
}

// ------------------------------------------------------------------------------------------------ the recipes, anywhere

type At = (x: number, y: number) => number;
/** How much of a wave of `size` cells larger cells (`step` of the recipe's own) can show: all of it, or less down to none. */
const shows = (size: number, step: number) => (step < 1.01 ? 1 : clamp((size / step - 1.5) / 1.5, 0, 1));
/** Fractal noise as `fbm` (flat-noise.ts) gives it, but for the waves too small for cells `step` times larger. */
function waves(size: number, seed: number, octaves: number, step: number): At {
  const all: Array<{ f: NoiseField; k: number }> = [];
  let amp = 1, norm = 0, sz = size;
  for (let o = 0; o < octaves && sz >= 0.75; o++) { const w = shows(sz, step); if (w > 0) all.push({ f: new NoiseField(sz, seed + o * 31), k: amp * w }); norm += amp; amp *= 0.5; sz /= 2; }
  const by = 1 / (norm || 1);
  return (x, y) => { let sum = 0; for (let i = 0; i < all.length; i++) sum += all[i].k * (all[i].f.at(x, y) * 2 - 1); return sum * by; };
}
/** The middle height of one wave of the ridged noise, by how much its crests are rounded (measured). */
const MEAN: ReadonlyArray<readonly [number, number]> = [[0, 0.585], [0.02, 0.61], [0.05, 0.643], [0.1, 0.686], [0.2, 0.748], [0.3, 0.79], [0.4, 0.821], [0.5, 0.845]];
const meanRidge = (e: number) => { for (let i = 1; i < MEAN.length; i++) if (e <= MEAN[i][0]) { const [a, p] = MEAN[i - 1], [b, q] = MEAN[i]; return p + ((e - a) / (b - a)) * (q - p); } return MEAN[MEAN.length - 1][1]; };
/** Ridged noise as `ridged` (flat-noise.ts) gives it; waves too small for the larger cells stand at their middle height. */
function ridges(size: number, seed: number, octaves: number, step: number): At {
  const all: Array<{ f: NoiseField; g: NoiseField; k: number; e: number }> = [];
  let amp = 1, norm = 0, sz = size, flat = 0;
  for (let o = 0; o < octaves && sz >= 1; o++) {
    const w = shows(sz, step), e = Math.min(0.5, 1.5 / sz);
    if (w > 0) all.push({ f: new NoiseField(sz, seed + o * 17), g: new NoiseField(sz * 1.2, seed + o * 17 + 7001), k: amp * w, e });
    if (w < 1) flat += amp * (1 - w) * meanRidge(e);
    norm += amp; amp *= 0.5; sz /= 2.1;
  }
  const by = 1 / (norm || 1);
  return (x, y) => { let sum = flat; for (let i = 0; i < all.length; i++) { const q = all[i], d = (q.f.at(x, y) + q.g.at(x, y) - 1) * Math.SQRT2, r = Math.max(0, 1 + q.e - Math.sqrt(d * d + q.e * q.e)); sum += q.k * r * r; } return sum * by; };
}

/**
 * The height a recipe gives at any place of the plan, on its first grid (as `recipeHeights` gave it there) and beyond:
 * hills and ridges go on, a coast runs on along its line, the land behind it stays land, the sea before it sea. `cell`:
 * the cells it is asked for, metres; waves too small for them are left out.
 */
export function recipeField(m: MadeLand, cell: number): At {
  const step = Math.max(1, cell / m.cell), size = Math.max(m.cols, m.rows) / 4.5, { recipe, seed, relief, base, sea } = m;
  const n = waves(size, seed, 6, step), bx = waves(size * 0.5, seed + 91, 3, step), by = waves(size * 0.5, seed + 92, 3, step), rg = ridges(size * 0.55, seed + 5, 4, step);
  const ridge: At = (c, r) => rg(c + bx(c, r) * size * 0.18, r + by(c, r) * size * 0.18);
  const wide = waves(size * 1.7, seed + 11, 3, step), run = waves(size * 1.5, seed + 9, 3, step), shore = waves(size, seed + 3, 4, step), nooks = waves(size / 5, seed + 21, 4, step);
  const lean = m.lean ?? 0;
  const at: At = (c, r) => {
    const u = c / (m.cols - 1), v = r / (m.rows - 1);
    if (recipe === 'hills') {
      const z = base + relief * (0.5 + 0.5 * n(c, r)) * (0.7 + 0.3 * ridge(c, r));
      // (Open ground: the lean goes on past its sides and levels out.)
      return lean ? z + lean * (u < 0 ? 1 + 0.5 * (1 - Math.exp(u / 0.5)) : u > 1 ? -0.15 * (1 - Math.exp((1 - u) / 0.15)) : 1 - u) : z;
    }
    if (recipe === 'mountains') { const q = clamp(0.5 + 1.6 * wide(c, r), 0, 1), ms = q * q * (3 - 2 * q); return base + relief * (0.1 * (0.5 + 0.5 * n(c, r)) + 0.9 * ms * (0.15 + 0.85 * (ms > 0 ? ridge(c, r) : 0))); }
    if (recipe === 'valley') return base + relief * (0.15 + 0.85 * Math.min(1, Math.abs(v - 0.5 - 0.15 * run(c, 0)) * 2.4)) * (0.65 + 0.35 * (0.5 + 0.5 * n(c, r)));
    let inland: number, k = 0;
    if (recipe === 'island') { k = n(c, r); const wob = 0.1 * k + 0.025 * nooks(c, r), d = Math.hypot(u - 0.5, v - 0.5), t = Math.max(0, d - 0.4 - 0.3 * wob); inland = 0.4 - d + wob - 25 * t * t; } else {
      const wob = 0.08 * shore(recipe === 'coast-east' || recipe === 'coast-west' ? r : c, 0);
      inland = recipe === 'coast-south' ? 0.82 - v + wob : recipe === 'coast-north' ? v - 0.18 + wob : recipe === 'coast-east' ? 0.82 - u + wob : u - 0.18 + wob;
    }
    const land = clamp(inland * 6, -1, 1);
    if (land <= 0) return sea + land * relief * 0.6;
    if (recipe !== 'island') k = n(c, r);
    return sea + (relief * 0.06 + relief * (0.3 * (0.5 + 0.5 * k) + 0.7 * ridge(c, r)) * Math.min(1, land * 1.6)) * Math.min(1, land * 4);
  };
  return (x, y) => at((x - m.x0) / m.cell - 0.5, (m.y0 - y) / m.cell - 0.5);
}

// ------------------------------------------------------------------------------------------------ the ground that is there

/** The ground that has been made, read at places of the plan: its rectangles (metres), the height between its cells' middles. */
interface Old { rects: Array<[number, number, number, number]>; cells: CellRect[]; cell: number; at: At; raw: (c: number, r: number) => number; any: boolean }
function oldGround(world: World, spaceId: string, f: FlatSettings): Old {
  const T = FLAT_TILE, g = f.ground!, { origin: [ox, oy], known } = madeOf(f), tiles = new Map<string, Float32Array>();
  // (All of it is read now: while the map grows its tiles are written anew.)
  for (const t of world.rows('flat_tile')) if (t.space_id === spaceId) tiles.set(`${t.i}:${t.j}`, tileOf(world, spaceId, t.i, t.j)!);
  let li = NaN, lj = NaN, last: Float32Array | null = null;
  const raw = (c: number, r: number): number => {
    const i = Math.floor(c / T), j = Math.floor(r / T);
    if (i !== li || j !== lj) { last = tiles.get(`${i}:${j}`) ?? null; li = i; lj = j; }
    return last ? last[(r - j * T) * T + c - i * T] : g.base;
  };
  const at: At = (x, y) => { const fx = (x - ox) / g.cell - 0.5, fy = (oy - y) / g.cell - 0.5, c = Math.floor(fx), r = Math.floor(fy), u = fx - c, v = fy - r; return (raw(c, r) * (1 - u) + raw(c + 1, r) * u) * (1 - v) + (raw(c, r + 1) * (1 - u) + raw(c + 1, r + 1) * u) * v; };
  return { rects: known.map(([a, b, c, d]) => [ox + a * g.cell, oy - (d + 1) * g.cell, ox + (c + 1) * g.cell, oy - b * g.cell]), cells: known, cell: g.cell, at, raw, any: tiles.size > 0 };
}

/**
 * What the ground past a map's old edge is made as (a function that gives the heights of a block of cells), or null: even
 * ground at the map's base height. `same`: more of the same land; `sea`: the land at the edge runs down to the sea.
 */
export function moreLand(world: World, spaceId: string, f: FlatSettings, land: 'same' | 'sea'): Maker | null {
  const g = f.ground;
  if (!g) return null;
  const old = oldGround(world, spaceId, f), rec = g.maker ?? null, made = g.made ?? [f.width, f.height], Z = Math.max(made[0], made[1]), half = old.cell / 2;
  if (land === 'same' && !old.any && (!rec || rec.recipe === 'even')) return null;
  // The nearest place of the old ground, how far it is, and the place as far inside.
  const near = { s: 0, x: 0, y: 0, mx: 0, my: 0, k: 0 };
  const nearest = (x: number, y: number): void => {
    near.s = Infinity;
    for (let i = 0; i < old.rects.length; i++) {
      const [w, s, e, n] = old.rects[i], cx = clamp(x, w, e), cy = clamp(y, s, n), d = Math.hypot(x - cx, y - cy);
      if (d >= near.s) continue;
      near.s = d; near.x = cx; near.y = cy; near.k = i;
      near.mx = clamp(2 * cx - x, w + half, e - half); near.my = clamp(2 * cy - y, s + half, n - half);
    }
  };
  // The land as it goes on by itself, and how far from the edge the difference made by hand still shows.
  let wild: (cell: number) => At, reach: (x: number, y: number) => number;
  let own: OwnLand | null = null;
  if (land === 'sea') {
    const relief = rec && rec.recipe !== 'even' ? rec.relief / (rec.lean ? 0.4 : 1) : startRelief(made[0], made[1]), floor = g.sea - 0.6 * relief, a = coastLine(Z * 0.42, 41);
    wild = () => () => floor;
    reach = (x, y) => Z * (0.05 + 0.6 * smooth(0.36 + 0.75 * a(x, y)));
  } else {
    if (rec?.recipe === 'even') wild = () => () => g.base;
    else if (rec) wild = (cell) => recipeField(rec, cell);
    else { own = ownLand(old, f, Z); wild = own.field; }
    reach = () => Z * 0.12;
  }
  const kept = new Map<number, { far: At; edge: At }>();
  return (x0, y0, cell, cols, rows) => {
    let q = kept.get(cell);
    if (!q) kept.set(cell, (q = { far: wild(cell), edge: wild(old.cell) }));
    const h = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = x0 + (c + 0.5) * cell, y = y0 - (r + 0.5) * cell;
      let z = q.far(x, y);
      nearest(x, y);
      const F = reach(x, y);
      // (A piece of the map's own land has no difference at the edge it goes on from.)
      if (near.s < F && !(own && near.k === own.from)) z += (old.at(near.mx, near.my) - q.edge(near.mx, near.my)) * (1 - smooth(near.s / F));
      h[r * cols + c] = z;
    }
    return h;
  };
}
/** Waves for an uneven shore, about -1 to 1. */
function coastLine(size: number, seed: number): At { const w = waves(size, seed, 5, 1); return (x, y) => w(x, y) * 1.6; }

// ------------------------------------------------------------------------------------------------ a map's own land

/** A map's land going on without a record of how it was made: pieces of its own, turned and mirrored. */
interface OwnLand { field: (cell: number) => At; /** Which of the old ground's rectangles they are taken from. */ from: number }
interface Level { q: number; cols: number; rows: number; det: Float32Array; broad: Float32Array }

function ownLand(old: Old, f: FlatSettings, Z: number): OwnLand {
  const g = f.ground!, area = (k: CellRect) => (k[2] - k[0] + 1) * (k[3] - k[1] + 1), from = old.cells.reduce((m, k, i) => (area(k) > area(old.cells[m]) ? i : m), 0);
  const [c0, r0, c1, r1] = old.cells[from], cols = c1 - c0 + 1, rows = r1 - r0 + 1, h = new Float32Array(cols * rows), [west, , , north] = old.rects[from], cell = old.cell, W = cols * cell, H = rows * cell;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) h[r * cols + c] = old.raw(c0 + c, r0 + r);
  // The broad lie of the land: means of large squares, evened out, a smooth surface through them.
  const N = 36, side = Math.max(cols, rows) / N, bc = Math.max(2, Math.round(cols / side)), br = Math.max(2, Math.round(rows / side)), sum = new Float64Array(bc * br), num = new Float64Array(bc * br);
  for (let r = 0; r < rows; r++) { const j = Math.min(br - 1, Math.floor((r / rows) * br)); for (let c = 0; c < cols; c++) { const o = j * bc + Math.min(bc - 1, Math.floor((c / cols) * bc)); sum[o] += h[r * cols + c]; num[o]++; } }
  let means: Float64Array = new Float64Array(bc * br);
  for (let i = 0; i < means.length; i++) means[i] = sum[i] / num[i];
  const evened = (a: Float64Array): Float64Array => {
    const b = new Float64Array(a.length), o = new Float64Array(a.length), K = [0.0625, 0.25, 0.375, 0.25, 0.0625];
    for (let r = 0; r < br; r++) for (let c = 0; c < bc; c++) { let v = 0; for (let d = -2; d <= 2; d++) v += K[d + 2] * a[r * bc + clamp(c + d, 0, bc - 1)]; b[r * bc + c] = v; }
    for (let r = 0; r < br; r++) for (let c = 0; c < bc; c++) { let v = 0; for (let d = -2; d <= 2; d++) v += K[d + 2] * b[clamp(r + d, 0, br - 1) * bc + c]; o[r * bc + c] = v; }
    return o;
  };
  means = evened(evened(evened(means)));
  const lie = (x: number, y: number): number => { // plan metres; past the sides as at them
    const fx = clamp((x - west) / W, 0, 1) * bc - 0.5, fy = clamp((north - y) / H, 0, 1) * br - 0.5, c = Math.floor(fx), r = Math.floor(fy), u = fx - c, v = fy - r;
    let z = 0;
    for (let b = -1; b <= 2; b++) { const wy = cubic(b, v); for (let a = -1; a <= 2; a++) z += wy * cubic(a, u) * means[clamp(r + b, 0, br - 1) * bc + clamp(c + a, 0, bc - 1)]; }
    return z;
  };
  const broad = new Float32Array(cols * rows);
  // (Read at every fourth cell and between them: it is smooth.)
  for (let r = 0; r < rows; r += 4) for (let c = 0; c < cols; c += 4) broad[r * cols + c] = lie(west + (c + 0.5) * cell, north - (r + 0.5) * cell);
  for (let r = 0; r < rows; r += 4) for (let c = 0; c < cols; c++) if (c % 4) { const a = c - (c % 4), b = Math.min(a + 4, cols - 1); broad[r * cols + c] = b % 4 ? lie(west + (c + 0.5) * cell, north - (r + 0.5) * cell) : broad[r * cols + a] + ((broad[r * cols + b] - broad[r * cols + a]) * (c % 4)) / 4; }
  for (let r = 0; r < rows; r++) if (r % 4) { const a = r - (r % 4), b = a + 4; for (let c = 0; c < cols; c++) broad[r * cols + c] = b < rows ? broad[a * cols + c] + ((broad[b * cols + c] - broad[a * cols + c]) * (r % 4)) / 4 : lie(west + (c + 0.5) * cell, north - (r + 0.5) * cell); }
  const det = new Float32Array(cols * rows);
  for (let i = 0; i < det.length; i++) det[i] = h[i] - broad[i];
  const levels = new Map<number, Level>([[1, { q: 1, cols, rows, det, broad }]]);
  const levelFor = (asked: number): Level => {
    const q = Math.max(1, Math.round(asked / cell));
    let l = levels.get(q);
    if (l) return l;
    const C = Math.max(2, Math.floor(cols / q)), R = Math.max(2, Math.floor(rows / q)), d = new Float32Array(C * R), b = new Float32Array(C * R);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      let sd = 0, sb = 0, n = 0;
      for (let y = r * q; y < Math.min(rows, (r + 1) * q); y++) for (let x = c * q; x < Math.min(cols, (c + 1) * q); x++) { sd += det[y * cols + x]; sb += broad[y * cols + x]; n++; }
      d[r * C + c] = sd / n; b[r * C + c] = sb / n;
    }
    levels.set(q, (l = { q, cols: C, rows: R, det: d, broad: b }));
    return l;
  };

  // The lie of the land past the edge: as at the nearest place of it, wandering along the edge farther and farther out.
  const winds = [0.3, 0.7, 1.6, 3.6].map((k, i) => ({ size: Z * k, a: new NoiseField(Z * k, 611 + i), b: new NoiseField(Z * k, 711 + i) }));
  const beyond = (x: number, y: number): number => {
    const s = Math.hypot(x - clamp(x, west, west + W), y - clamp(y, north - H, north));
    let dx = 0, dy = 0;
    if (s > 0) for (const w of winds) { const a = Math.min(s, w.size) * 0.7; dx += (w.a.at(x, y) * 2 - 1) * a; dy += (w.b.at(x, y) * 2 - 1) * a; }
    return lie(x + dx, y + dy);
  };
  // How high the land stands, from -1 (deep sea) to 1 (high land).
  let landSum = 0, landN = 0;
  for (const m of means) if (m > g.sea) { landSum += m - g.sea; landN++; }
  let meanLie = 0, spread = 0;
  for (const m of means) meanLie += m / means.length;
  for (const m of means) spread += (m - meanLie) ** 2 / means.length;
  spread = Math.max(1, Math.sqrt(spread));
  // The floor of open sea: as it lies at the map's sides where they are sea.
  const under: number[] = [];
  for (let c = 0; c < cols; c += 3) for (const r of [0, rows - 1]) if (h[r * cols + c] < g.sea) under.push(h[r * cols + c]);
  for (let r = 0; r < rows; r += 3) for (const c of [0, cols - 1]) if (h[r * cols + c] < g.sea) under.push(h[r * cols + c]);
  const floor = under.length ? under.sort((a, b) => a - b)[under.length >> 1] : g.sea - 20;
  const mid = Math.max(1, landN ? landSum / landN : 20), state = (z: number) => (z - g.sea) / (Math.abs(z - g.sea) + 0.3 * mid);

  // Pieces on a lattice of triangles, each turned and mirrored by lot, the one of many that suits its place best.
  const P = 0.42 * Math.min(W, H), R3 = Math.sqrt(3) / 2;
  interface Piece { x: number; y: number; qx: number; qy: number; ca: number; sa: number; m: number; floor: number | null }
  const pieces = new Map<number, Piece>();
  const pieceAt = (i: number, j: number): Piece => {
    const key = (i + 65536) * 262144 + j + 65536, had = pieces.get(key);
    if (had) return had;
    const x = west + W / 2 + (i + j * 0.5) * P, y = north - H / 2 - j * R3 * P;
    let a = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 83492791) >>> 0;
    const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const asks = [0, 1, 2, 3, 4, 5, 6].map((k) => (k ? [Math.cos((k * Math.PI) / 3) * P * 0.62, Math.sin((k * Math.PI) / 3) * P * 0.62] : [0, 0])), lies = asks.map(([dx, dy]) => beyond(x + dx, y + dy)), want = lies.map(state);
    // (Near the map a high place goes on high and a valley as a valley; far from it that no longer holds.)
    const like = 0.8 * Math.exp(-Math.hypot(x - clamp(x, west, west + W), y - clamp(y, north - H, north)) / (1.5 * Z));
    let best: Piece = { x, y, qx: west + W / 2, qy: north - H / 2, ca: 1, sa: 0, m: 1, floor: null };
    if (want.every((v) => v < -0.35)) best.floor = floor;
    else {
      let least = Infinity;
      const inX = Math.min(0.5 * P, W * 0.45), inY = Math.min(0.5 * P, H * 0.45);
      for (let n = 0; n < 70; n++) {
        const qx = west + inX + rnd() * (W - 2 * inX), qy = north - inY - rnd() * (H - 2 * inY), t = rnd() * Math.PI * 2, ca = Math.cos(t), sa = Math.sin(t), m = rnd() < 0.5 ? -1 : 1;
        let cost = 0.35 * rnd() * asks.length;
        for (let k = 0; k < asks.length && cost < least; k++) { const [dx, dy] = asks[k], ax = dx * m, z = lie(qx + ax * ca - dy * sa, qy + ax * sa + dy * ca); cost += Math.abs(state(z) - want[k]) + (like * Math.abs(z - lies[k])) / spread; }
        if (cost < least) { least = cost; best = { x, y, qx, qy, ca, sa, m, floor: null }; }
      }
    }
    pieces.set(key, best);
    return best;
  };
  const got = { d: 0, b: 0 };
  /** The land of a level at a place of the old map (folded back in past its sides): its detail and its broad lie. */
  const read = (l: Level, x: number, y: number): void => {
    let u = (x - west) / W, v = (north - y) / H;
    u = Math.abs(u % 2); if (u > 1) u = 2 - u;
    v = Math.abs(v % 2); if (v > 1) v = 2 - v;
    const fx = clamp(u * l.cols - 0.5, 0, l.cols - 1.001), fy = clamp(v * l.rows - 0.5, 0, l.rows - 1.001), c = Math.floor(fx), r = Math.floor(fy), a = fx - c, b = fy - r, o = r * l.cols + c, p = o + l.cols;
    got.d = (l.det[o] * (1 - a) + l.det[o + 1] * a) * (1 - b) + (l.det[p] * (1 - a) + l.det[p + 1] * a) * b;
    got.b = (l.broad[o] * (1 - a) + l.broad[o + 1] * a) * (1 - b) + (l.broad[p] * (1 - a) + l.broad[p + 1] * a) * b;
  };
  const bow = 4 * cell;
  const field = (asked: number): At => {
    const l = levelFor(asked), shape = new NoiseField(P * 0.5, 811), shape2 = new NoiseField(P * 0.5, 813), bend = new NoiseField(Z * 0.07, 821), bend2 = new NoiseField(Z * 0.07, 823);
    return (x, y) => {
      const cx = clamp(x, west, west + W), cy = clamp(y, north - H, north), s = Math.hypot(x - cx, y - cy), t = smooth((s / Z - 0.012) / 0.13);
      let d = 0, b = 0, ww = 0;
      if (t > 0) {
        // The three pieces about the place, their borders bent.
        const px = (x + (shape.at(x, y) - 0.5) * P * 0.5 - west - W / 2) / P, py = -(y + (shape2.at(x, y) - 0.5) * P * 0.5 - north + H / 2) / (R3 * P), sx = px - py * 0.5, i = Math.floor(sx), j = Math.floor(py), u = sx - i, v = py - j, up = u + v <= 1;
        const list = up ? [[i, j, 1 - u - v], [i + 1, j, u], [i, j + 1, v]] : [[i + 1, j + 1, u + v - 1], [i, j + 1, 1 - u], [i + 1, j, 1 - v]];
        let total = 0;
        for (const q of list) { q[2] = q[2] * q[2] * q[2]; total += q[2]; }
        for (const [a, c, w] of list) {
          if (w <= 0) continue;
          const p = pieceAt(a, c), k = w / total, dx = (x - p.x) * p.m, dy = y - p.y;
          if (p.floor !== null) { b += k * p.floor; } else { read(l, p.qx + dx * p.ca - dy * p.sa, p.qy + dx * p.sa + dy * p.ca); d += k * got.d; b += k * got.b; }
          ww += k * k;
        }
        d /= Math.sqrt(ww);
      }
      if (t >= 1) return b + d;
      // By the edge: its own land mirrored, less and less exactly, on the lie of the land at the edge.
      const e = Math.min(s, 0.05 * Z) * 1.6, z = beyond(x, y);
      read(l, 2 * cx - x + (bend.at(x, y) - 0.5) * e, 2 * cy - y + (bend2.at(x, y) - 0.5) * e);
      // (Where the land inside is another than what goes on here its forms are not taken along; open sea goes on level.)
      const here = state(z), alike = 1 - smooth((Math.abs(state(got.b) - here) - 0.06) / 0.3), open = smooth((-here - 0.3) / 0.25) * smooth(s / (0.02 * Z));
      let dn = got.d * alike;
      if (open > 0) { read(l, cx, cy); dn += (got.d - dn) * open; }
      let o = z * (1 - t) + b * t + (dn * (1 - t) + d * t) / Math.sqrt((1 - t) * (1 - t) + t * t);
      // A mirrored slope would leave a crease along the old edge: the slope runs on over it first, and turns within a few cells.
      if (s < 9 * bow && s > 0) {
        const nx = (x - cx) / s, ny = (y - cy) / s, ax = clamp(cx, west + cell / 2, west + W - cell / 2), ay = clamp(cy, north - H + cell / 2, north - cell / 2);
        o += 2 * ((old.at(ax, ay) - old.at(ax - nx * 1.5 * cell, ay - ny * 1.5 * cell)) / (1.5 * cell)) * s * Math.exp(-s / bow);
      }
      return o;
    };
  };
  return { field, from };
}
/** The weight of the point `a` places from the one before, a share `t` of the way past it, in a smooth surface. */
function cubic(a: number, t: number): number { const d = Math.abs(a - t); return d < 1 ? 2 / 3 - d * d + (d * d * d) / 2 : d < 2 ? ((2 - d) * (2 - d) * (2 - d)) / 6 : 0; }
