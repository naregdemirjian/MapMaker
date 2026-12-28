// Where people would live on a planet's land (Map Studio, D4032): for the city lights on the globe. The user says how
// many people live where (with a brush, a whole country at once, round their own cities); this says which places of
// that land they live in, as real people do: by the coast and its river mouths, along rivers, on low and level
// ground; few high up, none on the water.
//
// From the land alone, once for a planet: candidate towns at several levels (one to every 320 km, 160, 80 and so on),
// each moved to the best ground near it, each with its own share of the people round it; and the roads between them.
// How many people live in each then follows from how many are painted there: towns grow and villages appear as more
// are painted, and shrink away again, at the same places always. Nothing here is drawn and nothing is random: the same
// land gives the same towns.
import { whole, type Steps } from './pieces.ts';

/** The land, as the globe has it. */
export interface SettleLand {
  radiusKm: number;
  /** Heights (km above the sea), longitude -180 to 180 across, rows from the north. */
  width: number; height: number; km: Float32Array;
  /** Where water stands (255: water), and how fit the ground is to live on for its cover (255: as good as any; 0: ice), both as large as `coverW` by `coverH`. */
  coverW: number; coverH: number; water: Uint8Array; fit?: Uint8Array;
  /** Its rivers, each a line of [longitude, latitude], and how great each is (0 the greatest to 9). */
  rivers?: { lines: ReadonlyArray<ReadonlyArray<readonly number[]>>; ranks: ReadonlyArray<number> } | null;
}

/** The candidates' levels: how far apart they are (km), from places for great cities to villages. */
export const SETTLE_KM = [320, 160, 80, 40, 20] as const;
/** Tiles the finer levels are kept in (across, down), so that only those in view are drawn. */
export const TILES = [36, 18] as const;

/** The towns that could be, and the roads between them. */
export interface Settled {
  /** How many towns; each as its direction from the planet's middle (x toward longitude 0, z the north pole), and how many people live there for each person a km² of the land round it. */
  n: number; at: Float32Array; mass: Float32Array;
  /** Level l's towns are those from `from[l]` up to `from[l + 1]`; and of each level, tile by tile (`tile[l * tiles + t]` up to the next). */
  from: Uint32Array; tile: Uint32Array;
  /** Roads: the towns at their ends, and how great each is (0: between great cities, 3: between villages), in the order of `roadFrom` (by greatness, then by tile). */
  roads: number; ends: Uint32Array; rank: Uint8Array; roadFrom: Uint32Array; roadTile: Uint32Array;
}

const DEG = Math.PI / 180;
const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

/** A number from 0 to 1 drawn by lot for a cell: the same for the same cell always. */
function lot(l: number, j: number, i: number, k: number): number {
  let h = Math.imul(l + 1, 374761393) ^ Math.imul(j + 1, 668265263) ^ Math.imul(i + 1, 2246822519) ^ Math.imul(k + 1, 3266489917);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Two of those as one of a bell curve's (mean 0, spread 1). */
const bell = (a: number, b: number) => Math.sqrt(-2 * Math.log(Math.max(a, 1e-9))) * Math.cos(2 * Math.PI * b);

/** A smooth unevenness over the planet (about -1 to 1), its waves `f` to the planet's radius. */
function uneven(x: number, y: number, z: number, f: number, k: number): number {
  const X = x * f + 64, Y = y * f + 64, Z = z * f + 64, i = Math.floor(X), j = Math.floor(Y), l = Math.floor(Z);
  let a = X - i, b = Y - j, c = Z - l;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const at = (u: number, v: number, w: number) => lot(k, j + v, i + u, l + w);
  const e = (v: number, w: number) => at(0, v, w) * (1 - a) + at(1, v, w) * a;
  return ((e(0, 0) * (1 - b) + e(1, 0) * b) * (1 - c) + (e(0, 1) * (1 - b) + e(1, 1) * b) * c) * 2 - 1;
}

/** The grid the ground's fitness is worked out on: so many cells across at most. */
const FIELD = 2048;

interface Field { W: number; H: number; s: Float32Array; dry: Uint8Array; h: Float32Array }

/** How good each cell of the land is to live on: about 0 for plain level ground inland, more by water, less high up or on slopes. */
function* fieldSteps(land: SettleLand): Steps<Field> {
  const f = Math.max(1, Math.ceil(land.width / FIELD)), W = Math.floor(land.width / f), H = Math.floor(land.height / f), n = W * H;
  const h = new Float32Array(n), s = new Float32Array(n), dry = new Uint8Array(n);
  // The heights, each cell the mean of those it holds; whether it is land, by the water's own picture at its middle.
  for (let y = 0; y < H; y++) {
    const cy = Math.min(land.coverH - 1, Math.floor(((y + 0.5) / H) * land.coverH));
    for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let b = 0; b < f; b++) for (let a = 0; a < f; a++) sum += land.km[(y * f + b) * land.width + x * f + a];
      const k = y * W + x, c = cy * land.coverW + Math.min(land.coverW - 1, Math.floor(((x + 0.5) / W) * land.coverW));
      h[k] = sum / (f * f);
      dry[k] = land.water[c] < 128 ? 1 : 0;
      s[k] = land.fit ? (land.fit[c] / 255 - 1) * 1.2 : 0;
    }
    if (y % 16 === 15) yield;
  }
  const cellKm = (Math.PI * land.radiusKm) / H;
  // How far the sea is (in cells, by the two sweeps of a chamfer; the way round the world included).
  const far = new Float32Array(n);
  for (let k = 0; k < n; k++) far[k] = dry[k] ? 1e6 : 0;
  yield;
  const wide = new Float32Array(H);
  for (let y = 0; y < H; y++) wide[y] = Math.max(0.05, Math.cos(((y + 0.5) / H - 0.5) * Math.PI));
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      const e = wide[y], d = Math.hypot(1, e);
      for (let x = -1; x < W; x++) {
        const k = y * W + ((x + W) % W), l = y * W + ((x + W - 1) % W), up = k - W, ul = up - ((x + W) % W ? 1 : 1 - W), ur = up + ((x + W) % W === W - 1 ? 1 - W : 1);
        let v = Math.min(far[k], far[l] + e);
        if (y) v = Math.min(v, far[up] + 1, far[ul] + d, far[ur] + d);
        far[k] = v;
      }
      if (y % 32 === 31) yield;
    }
    for (let y = H - 1; y >= 0; y--) {
      const e = wide[y], d = Math.hypot(1, e);
      for (let x = W; x >= 0; x--) {
        const xx = x % W, k = y * W + xx, r = y * W + ((xx + 1) % W), dn = k + W, dl = dn - (xx ? 1 : 1 - W), dr = dn + (xx === W - 1 ? 1 - W : 1);
        let v = Math.min(far[k], far[r] + e);
        if (y < H - 1) v = Math.min(v, far[dn] + 1, far[dl] + d, far[dr] + d);
        far[k] = v;
      }
      if (y % 32 === 0) yield;
    }
  }
  // Rivers: how near one runs, more for the greater.
  const river = new Float32Array(n);
  if (land.rivers) {
    const { lines, ranks } = land.rivers;
    for (let r = 0; r < lines.length; r++) {
      const worth = clamp(1 - (ranks[r] ?? 9) / 11, 0.15, 1), line = lines[r];
      for (let q = 0; q + 1 < line.length; q++) {
        const [x0, y0] = line[q], [x1, y1] = line[q + 1];
        if (Math.abs(x1 - x0) > 180) continue;
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0) / 360 * W, Math.abs(y1 - y0) / 180 * H) * 1.5));
        for (let t = 0; t < steps; t++) {
          const px = ((x0 + ((x1 - x0) * t) / steps + 180) / 360) * W, py = ((90 - y0 - ((y1 - y0) * t) / steps) / 180) * H;
          const x = ((Math.floor(px) % W) + W) % W, y = clamp(Math.floor(py), 0, H - 1);
          if (river[y * W + x] < worth) river[y * W + x] = worth;
        }
        // (Its mouth, the last point of its line, is the best place of all.)
        if (q + 2 === line.length) {
          const x = (((Math.floor(((x1 + 180) / 360) * W)) % W) + W) % W, y = clamp(Math.floor(((90 - y1) / 180) * H), 0, H - 1);
          for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = clamp(y + b, 0, H - 1) * W + ((x + a + W) % W); if (river[k] < worth * 1.4) river[k] = worth * 1.4; }
        }
      }
      if (r % 256 === 255) yield;
    }
  }
  // The land round each cell (a mean over some 60 km either way): a valley lies below it, a ridge above.
  const span = Math.max(1, Math.round(60 / cellKm)), row = new Float32Array(n), round = new Float32Array(n);
  for (let y = 0; y < H; y++) {
    const o = y * W, r = Math.min((W >> 1) - 1, Math.max(1, Math.round(span / wide[y])));
    let sum = 0;
    for (let a = -r; a <= r; a++) sum += h[o + ((a + W) % W)];
    for (let x = 0; x < W; x++) { row[o + x] = sum / (2 * r + 1); sum += h[o + ((x + r + 1) % W)] - h[o + ((x - r + W) % W)]; }
    if (y % 32 === 31) yield;
  }
  for (let x = 0; x < W; x++) {
    let sum = 0;
    for (let b = -span; b <= span; b++) sum += row[clamp(b, 0, H - 1) * W + x];
    for (let y = 0; y < H; y++) { round[y * W + x] = sum / (2 * span + 1); sum += row[clamp(y + span + 1, 0, H - 1) * W + x] - row[clamp(y - span, 0, H - 1) * W + x]; }
    if (x % 64 === 63) yield;
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!dry[k]) { s[k] = -9; continue; }
      const l = y * W + ((x + W - 1) % W), r = y * W + ((x + 1) % W), u = y ? k - W : k, d = y < H - 1 ? k + W : k;
      // (Slopes: how much the ground rises to its neighbours, in km over some 20 km.)
      const steep = (Math.abs(h[r] - h[l]) / wide[y] + Math.abs(h[d] - h[u])) / 2 * (20 / cellKm);
      const coast = far[k] * cellKm, by = coast < 60 ? 0.85 * (1 - coast / 60) : 0;
      const low = clamp((round[k] - h[k]) * 1.6, -0.6, 0.6), high = Math.max(0, h[k] - 0.4);
      s[k] += by + river[k] * 0.75 + low - Math.min(1.6, steep * 2.2) - Math.min(2.2, high * 0.42);
    }
    if (y % 16 === 15) yield;
  }
  // (A river's bank is as good a cell away.)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    if (river[k] > 0) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const q = clamp(y + b, 0, H - 1) * W + ((x + a + W) % W);
      if (q !== k && s[q] > -5 && !(river[q] > 0)) s[q] = Math.max(s[q], Math.min(s[q] + 0.25 * river[k], s[k]));
    }
  }
  return { W, H, s, dry, h };
}

/** The candidate towns of one level: best ground near each cell's own spot. */
function* townSteps(land: SettleLand, field: Field, l: number, out: { at: number[]; mass: number[]; good: number[] }): Steps<void> {
  const { W, H, s } = field, R = land.radiusKm, S = SETTLE_KM[l], rows = Math.max(1, Math.round((Math.PI * R) / S));
  const looks = [26, 18, 12, 8, 5][l], reach = (S / R) * 0.62;
  const fitAt = (lon: number, lat: number): number => {
    const fx = ((lon + 180) / 360) * W - 0.5, fy = ((90 - lat) / 180) * H - 0.5, x = Math.floor(fx), y = Math.floor(fy), a = fx - x, b = fy - y;
    const x0 = ((x % W) + W) % W, x1 = (x0 + 1) % W, y0 = clamp(y, 0, H - 1) * W, y1 = clamp(y + 1, 0, H - 1) * W;
    return (s[y0 + x0] * (1 - a) + s[y0 + x1] * a) * (1 - b) + (s[y1 + x0] * (1 - a) + s[y1 + x1] * a) * b;
  };
  const wet = (lon: number, lat: number): boolean => {
    const x = Math.min(land.coverW - 1, Math.floor((((lon + 540) % 360) / 360) * land.coverW)), y = clamp(Math.floor(((90 - lat) / 180) * land.coverH), 0, land.coverH - 1);
    return land.water[y * land.coverW + x] >= 128;
  };
  for (let j = 0; j < rows; j++) {
    const lat0 = 90 - ((j + 0.5) / rows) * 180, cols = Math.max(1, Math.round((2 * Math.PI * R * Math.cos(lat0 * DEG)) / S));
    for (let i = 0; i < cols; i++) {
      const la = 90 - ((j + 0.1 + 0.8 * lot(l, j, i, 0)) / rows) * 180, lo = ((i + 0.1 + 0.8 * lot(l, j, i, 1)) / cols) * 360 - 180, cl = Math.max(0.02, Math.cos(la * DEG));
      let best = -8, bx = 0, by = 0;
      for (let k = 0; k < looks; k++) {
        const r = Math.sqrt(lot(l, j, i, 2 * k + 2)) * reach, t = 2 * Math.PI * lot(l, j, i, 2 * k + 3);
        const lat = clamp(la + (r * Math.sin(t)) / DEG, -89.9, 89.9), lon = ((lo + (r * Math.cos(t)) / (cl * DEG) + 540) % 360) - 180;
        const f = fitAt(lon, lat);
        if (f > best && !wet(lon, lat)) { best = f; bx = lon; by = lat; }
      }
      if (best <= -8) continue;
      const c = Math.cos(by * DEG), x = c * Math.cos(bx * DEG), y = c * Math.sin(bx * DEG), z = Math.sin(by * DEG);
      out.at.push(x, y, z);
      // How many of the people round it live in it: each level holds an equal share of all, so towns twice as many are
      // half as large, as the world's are; more where the ground is good; by lot, some far larger than others; and
      // whole stretches of land fuller or emptier than the next (waves some 500, 180 and 70 km long), as real lands are.
      const spread = [0.7, 0.8, 0.85, 0.9, 0.9][l], good = clamp(best, -2.4, 1.6);
      const waves = 1.1 * uneven(x, y, z, R / 420, 201) + 0.9 * uneven(x, y, z, R / 150, 202) + 0.7 * uneven(x, y, z, R / 55, 203);
      out.mass.push(((S * S) / SETTLE_KM.length) * Math.exp(1.05 * good - 0.55 + waves * [0.5, 0.7, 1, 1, 1][l]) * Math.exp(spread * bell(lot(l, j, i, 91), lot(l, j, i, 92)) - (spread * spread) / 2));
      out.good.push(good);
    }
    if (j % 4 === 3) yield;
  }
}

/** A tile's number for a direction. */
const tileOf = (x: number, y: number, z: number): number => {
  const [TX, TY] = TILES;
  return clamp(Math.floor((0.5 - Math.asin(clamp(z, -1, 1)) / Math.PI) * TY), 0, TY - 1) * TX + clamp(Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * TX), 0, TX - 1);
};

/** The towns and roads a planet's land could have, in steps. */
export function* settleSteps(land: SettleLand): Steps<Settled> {
  const field = yield* fieldSteps(land), L = SETTLE_KM.length, [TX, TY] = TILES, T = TX * TY;
  const all = { at: [] as number[], mass: [] as number[], good: [] as number[] }, from = new Uint32Array(L + 1);
  for (let l = 0; l < L; l++) { yield* townSteps(land, field, l, all); from[l + 1] = all.mass.length; }
  // Each level tile by tile.
  const n = all.mass.length, at = new Float32Array(3 * n), mass = new Float32Array(n), good = new Float32Array(n), tile = new Uint32Array(L * T + 1);
  for (let l = 0; l < L; l++) {
    const count = new Uint32Array(T + 1), of = new Uint16Array(from[l + 1] - from[l]);
    for (let k = from[l]; k < from[l + 1]; k++) { const t = tileOf(all.at[3 * k], all.at[3 * k + 1], all.at[3 * k + 2]); of[k - from[l]] = t; count[t + 1]++; }
    for (let t = 0; t < T; t++) { count[t + 1] += count[t]; tile[l * T + t] = from[l] + count[t]; }
    for (let k = from[l]; k < from[l + 1]; k++) {
      const q = from[l] + count[of[k - from[l]]]++;
      at[3 * q] = all.at[3 * k]; at[3 * q + 1] = all.at[3 * k + 1]; at[3 * q + 2] = all.at[3 * k + 2]; mass[q] = all.mass[k]; good[q] = all.good[k];
    }
    yield;
  }
  tile[L * T] = n;
  const net = yield* roadSteps(land, field, at, good, from);
  return { n, at, mass, from, tile, ...net };
}

/** Points of a set near a place, by a grid of cells round the sphere. */
class Near {
  private readonly rows: number; private readonly cols: Int32Array; private readonly start: Int32Array; private readonly first: Int32Array; private readonly next: Int32Array;
  readonly at: Float32Array; readonly reach: number;
  constructor(at: Float32Array, n: number, reach: number) {
    this.at = at; this.reach = reach;
    this.rows = Math.max(1, Math.floor(Math.PI / reach));
    this.cols = new Int32Array(this.rows); this.start = new Int32Array(this.rows + 1);
    for (let j = 0; j < this.rows; j++) { const e = Math.max(Math.abs((j / this.rows) * Math.PI - Math.PI / 2), Math.abs(((j + 1) / this.rows) * Math.PI - Math.PI / 2)); this.cols[j] = Math.max(1, Math.floor((2 * Math.PI * Math.cos(Math.min(e, Math.PI / 2 - 1e-6))) / reach)); this.start[j + 1] = this.start[j] + this.cols[j]; }
    this.first = new Int32Array(this.start[this.rows]).fill(-1); this.next = new Int32Array(n);
    for (let k = 0; k < n; k++) { const c = this.cell(at[3 * k], at[3 * k + 1], at[3 * k + 2]); this.next[k] = this.first[c]; this.first[c] = k; }
  }
  private cell(x: number, y: number, z: number): number {
    const j = clamp(Math.floor((0.5 - Math.asin(clamp(z, -1, 1)) / Math.PI) * this.rows), 0, this.rows - 1);
    return this.start[j] + clamp(Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * this.cols[j]), 0, this.cols[j] - 1);
  }
  /** Calls `see` for every point in the cells round a place (all those within `reach` of it, and some beyond). */
  each(x: number, y: number, z: number, see: (k: number) => void): void {
    const v = 0.5 - Math.asin(clamp(z, -1, 1)) / Math.PI, u = Math.atan2(y, x) / (2 * Math.PI) + 0.5, j = clamp(Math.floor(v * this.rows), 0, this.rows - 1);
    for (let b = Math.max(0, j - 1); b <= Math.min(this.rows - 1, j + 1); b++) {
      const c = this.cols[b], i = clamp(Math.floor(u * c), 0, c - 1);
      if (c <= 3) { for (let a = 0; a < c; a++) for (let k = this.first[this.start[b] + a]; k >= 0; k = this.next[k]) see(k); continue; }
      for (let a = i - 1; a <= i + 1; a++) for (let k = this.first[this.start[b] + ((a + c) % c)]; k >= 0; k = this.next[k]) see(k);
    }
  }
}

/** Pairs of the first `n` points that have no third nearer to both of them than they are to each other, none longer than `reach`. */
function* pairSteps(at: Float32Array, n: number, reach: number): Steps<number[]> {
  const near = new Near(at, n, reach), out: number[] = [], most = reach * reach, close: number[] = [], dist: number[] = [];
  for (let k = 0; k < n; k++) {
    const x = at[3 * k], y = at[3 * k + 1], z = at[3 * k + 2];
    close.length = 0; dist.length = 0;
    near.each(x, y, z, (q) => { if (q === k) return; const a = at[3 * q] - x, b = at[3 * q + 1] - y, c = at[3 * q + 2] - z, d = a * a + b * b + c * c; if (d < most) { close.push(q); dist.push(d); } });
    for (let i = 0; i < close.length; i++) {
      const q = close[i], d = dist[i];
      if (q < k) continue;
      let free = true;
      for (let m = 0; m < close.length && free; m++) {
        if (m === i || dist[m] >= d) continue;
        const r = close[m], a = at[3 * q] - at[3 * r], b = at[3 * q + 1] - at[3 * r + 1], c = at[3 * q + 2] - at[3 * r + 2];
        if (a * a + b * b + c * c < d) free = false;
      }
      if (free) out.push(k, q);
    }
    if (k % 512 === 511) yield;
  }
  return out;
}

/** The roads: a net between neighbouring towns (all levels but the least), over which the great cities are joined by the shortest ways. */
function* roadSteps(land: SettleLand, field: Field, at: Float32Array, good: Float32Array, from: Uint32Array): Steps<Pick<Settled, 'roads' | 'ends' | 'rank' | 'roadFrom' | 'roadTile'>> {
  const { W, H, dry, h } = field, R = land.radiusKm, LAST = SETTLE_KM.length - 1, N = from[LAST], net = SETTLE_KM[LAST - 1] / R;
  // The net itself; a road is not laid over the water (a tenth of its way at most) nor over the highest mountains.
  const pairs = yield* pairSteps(at, N, net * 2.6), ends: number[] = [], cost: number[] = [];
  for (let p = 0; p < pairs.length; p += 2) {
    const a = pairs[p], b = pairs[p + 1], ax = at[3 * a], ay = at[3 * a + 1], az = at[3 * a + 2], bx = at[3 * b], by = at[3 * b + 1], bz = at[3 * b + 2];
    const long = Math.hypot(ax - bx, ay - by, az - bz), looks = Math.max(2, Math.ceil((long * R) / 12));
    let wet = 0, top = -9, h0 = 0, h1 = 0;
    for (let k = 0; k <= looks; k++) {
      const t = k / looks, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, r = Math.hypot(x, y, z);
      const i = clamp(Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * W), 0, W - 1), j = clamp(Math.floor((0.5 - Math.asin(z / r) / Math.PI) * H), 0, H - 1), c = j * W + i;
      if (!dry[c] && k > 0 && k < looks) wet++;
      if (h[c] > top) top = h[c];
      if (!k) h0 = h[c];
      h1 = h[c];
    }
    if (wet > Math.max(1, looks * 0.12)) continue;
    const over = Math.max(0, top - Math.max(h0, h1)), climb = Math.abs(h1 - h0);
    if (over > 1.6) continue;
    ends.push(a, b);
    cost.push(long * (1 + 1.6 * over + 0.5 * climb - 0.12 * (good[a] + good[b]) + 0.35));
    if (p % 2048 === 2046) yield;
  }
  const E = cost.length, rank = new Uint8Array(E).fill(3);
  // Each town's roads.
  const first = new Uint32Array(N + 1), to = new Uint32Array(2 * E), by = new Uint32Array(2 * E);
  for (let e = 0; e < E; e++) { first[ends[2 * e] + 1]++; first[ends[2 * e + 1] + 1]++; }
  for (let k = 0; k < N; k++) first[k + 1] += first[k];
  const fill = first.slice();
  for (let e = 0; e < E; e++) { const a = ends[2 * e], b = ends[2 * e + 1]; to[fill[a]] = b; by[fill[a]++] = e; to[fill[b]] = a; by[fill[b]++] = e; }
  yield;
  // The shortest ways between neighbouring greater towns, the greatest first: roads already in use are taken rather than new ones.
  const g = new Float32Array(N), seen = new Uint32Array(N), came = new Int32Array(N), heap = new Heap(N);
  let mark = 0;
  for (let l = 0; l < LAST - 1; l++) {
    const reach = SETTLE_KM[l] / R, links = yield* pairSteps(at, from[l + 1], reach * 2.4);
    for (let p = 0; p < links.length; p += 2) {
      const a = links[p], b = links[p + 1], bx = at[3 * b], bY = at[3 * b + 1], bz = at[3 * b + 2];
      const left = (k: number) => Math.hypot(at[3 * k] - bx, at[3 * k + 1] - bY, at[3 * k + 2] - bz) * 0.7;
      mark++; heap.clear(); g[a] = 0; seen[a] = mark; came[a] = -1; heap.push(a, left(a));
      let found = false;
      for (let looks = 0; heap.size && looks < 6000; looks++) {
        const k = heap.pop();
        if (k === b) { found = true; break; }
        for (let q = first[k]; q < first[k + 1]; q++) {
          const m = to[q], e = by[q], d = g[k] + cost[e] * (rank[e] < 3 ? 0.62 : 1);
          if (seen[m] === mark && d >= g[m]) continue;
          seen[m] = mark; g[m] = d; came[m] = e; heap.push(m, d + left(m));
        }
      }
      if (found && g[b] < reach * 9) for (let k = b; came[k] >= 0;) { const e = came[k]; if (rank[e] > l) rank[e] = l; k = ends[2 * e] === k ? ends[2 * e + 1] : ends[2 * e]; }
      if (p % 32 === 30) yield;
    }
  }
  // In the order they are drawn in: the greater first, each greatness tile by tile (by a road's middle).
  const [TX, TY] = TILES, T = TX * TY, RANKS = 4, roadFrom = new Uint32Array(RANKS + 1), roadTile = new Uint32Array(RANKS * T + 1), key = new Uint32Array(E);
  for (let e = 0; e < E; e++) { const a = ends[2 * e], b = ends[2 * e + 1]; key[e] = rank[e] * T + tileOf(at[3 * a] + at[3 * b], at[3 * a + 1] + at[3 * b + 1], (at[3 * a + 2] + at[3 * b + 2]) / Math.max(1e-6, Math.hypot(at[3 * a] + at[3 * b], at[3 * a + 1] + at[3 * b + 1], at[3 * a + 2] + at[3 * b + 2]))); roadTile[key[e] + 1]++; }
  for (let k = 0; k < RANKS * T; k++) roadTile[k + 1] += roadTile[k];
  for (let r = 0; r <= RANKS; r++) roadFrom[r] = roadTile[r * T];
  const place = roadTile.slice(), outEnds = new Uint32Array(2 * E), outRank = new Uint8Array(E);
  for (let e = 0; e < E; e++) { const q = place[key[e]]++; outEnds[2 * q] = ends[2 * e]; outEnds[2 * q + 1] = ends[2 * e + 1]; outRank[q] = rank[e]; }
  return { roads: E, ends: outEnds, rank: outRank, roadFrom, roadTile };
}

/** The least first (a town may be in it more than once: the first out counts). */
class Heap {
  private keys: Int32Array; private vals: Float32Array; size = 0;
  constructor(n: number) { const m = Math.max(1024, Math.min(n * 4, 65536)); this.keys = new Int32Array(m); this.vals = new Float32Array(m); }
  clear(): void { this.size = 0; }
  push(k: number, v: number): void {
    if (this.size === this.keys.length) return;
    let i = this.size++;
    while (i > 0) { const p = (i - 1) >> 1; if (this.vals[p] <= v) break; this.vals[i] = this.vals[p]; this.keys[i] = this.keys[p]; i = p; }
    this.vals[i] = v; this.keys[i] = k;
  }
  pop(): number {
    const out = this.keys[0], n = --this.size, k = this.keys[n], v = this.vals[n];
    let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.vals[c + 1] < this.vals[c]) c++; if (this.vals[c] >= v) break; this.vals[i] = this.vals[c]; this.keys[i] = this.keys[c]; i = c; }
    this.vals[i] = v; this.keys[i] = k;
    return out;
  }
}

/** The same, whole. */
export const settle = (land: SettleLand): Settled => whole(settleSteps(land));

/**
 * The ways between places of the user's own (`places`: directions, three numbers each) along the roads of a settled land: each
 * to its neighbours, where the land joins them and they are not too far apart. A way is a line of longitudes and latitudes,
 * from place to place through the towns on it.
 */
export function waysBetween(s: Settled, places: Float32Array): number[][] {
  const n = places.length / 3, N = s.from[SETTLE_KM.length - 1], out: number[][] = [];
  if (n < 2 || !s.roads) return out;
  // Each town's roads, the greater ones the quicker.
  const first = new Uint32Array(N + 1), to = new Uint32Array(2 * s.roads), long = new Float32Array(2 * s.roads), { at, ends } = s;
  for (let e = 0; e < 2 * s.roads; e++) first[ends[e] + 1]++;
  for (let k = 0; k < N; k++) first[k + 1] += first[k];
  const fill = first.slice();
  for (let e = 0; e < s.roads; e++) {
    const a = ends[2 * e], b = ends[2 * e + 1], d = Math.hypot(at[3 * a] - at[3 * b], at[3 * a + 1] - at[3 * b + 1], at[3 * a + 2] - at[3 * b + 2]) * [0.62, 0.72, 0.85, 1][s.rank[e]];
    to[fill[a]] = b; long[fill[a]++] = d; to[fill[b]] = a; long[fill[b]++] = d;
  }
  // The town nearest each place (none within some 100 km of the Earth's: it is joined to nothing).
  const near = new Near(at, N, 0.016), gate = new Int32Array(n).fill(-1);
  for (let k = 0; k < n; k++) {
    const x = places[3 * k], y = places[3 * k + 1], z = places[3 * k + 2]; let best = 0.016 ** 2;
    near.each(x, y, z, (q) => { const d = (at[3 * q] - x) ** 2 + (at[3 * q + 1] - y) ** 2 + (at[3 * q + 2] - z) ** 2; if (d < best && first[q + 1] > first[q]) { best = d; gate[k] = q; } });
  }
  const pairs = whole(pairSteps(places, n, 0.2)), g = new Float32Array(N), seen = new Uint32Array(N), came = new Int32Array(N), heap = new Heap(N);
  const point = (x: number, y: number, z: number): [number, number] => [Math.atan2(y, x) / DEG, Math.asin(clamp(z, -1, 1)) / DEG];
  let mark = 0;
  for (let p = 0; p < pairs.length; p += 2) {
    const i = pairs[p], j = pairs[p + 1], a = gate[i], b = gate[j];
    if (a < 0 || b < 0) continue;
    const X = at[3 * b], Y = at[3 * b + 1], Z = at[3 * b + 2], left = (k: number) => Math.hypot(at[3 * k] - X, at[3 * k + 1] - Y, at[3 * k + 2] - Z) * 0.62, apart = left(a) / 0.62;
    mark++; heap.clear(); g[a] = 0; seen[a] = mark; came[a] = -1; heap.push(a, left(a));
    let found = a === b;
    while (heap.size && !found) {
      const k = heap.pop();
      if (k === b) { found = true; break; }
      for (let q = first[k]; q < first[k + 1]; q++) { const m = to[q], d = g[k] + long[q]; if (seen[m] === mark && d >= g[m]) continue; seen[m] = mark; g[m] = d; came[m] = k; heap.push(m, d + left(m)); }
    }
    // (A way more than twice as long as the crow flies goes round a sea or a range: people take a ship.)
    if (!found || (a !== b && g[b] > 2.2 * apart)) continue;
    const line: number[] = [...point(places[3 * j], places[3 * j + 1], places[3 * j + 2])];
    for (let k = b; k >= 0; k = k === a ? -1 : came[k]) line.push(...point(at[3 * k], at[3 * k + 1], at[3 * k + 2]));
    line.push(...point(places[3 * i], places[3 * i + 1], places[3 * i + 2]));
    out.push(line);
  }
  return out;
}
