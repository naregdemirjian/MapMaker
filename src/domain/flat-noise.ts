// The noise that flat maps' made land is built from (D8016, D8019; moved here from flat-ground.ts for D8058, unchanged, so
// that the ground and the fitting of strokes can both use it).

function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const turns = new Map<number, [number, number, number, number]>();
function turnOf(seed: number): [number, number, number, number] {
  let t = turns.get(seed);
  if (!t) { const a = (0.15 + 0.7 * hash2(17, 31, seed) + Math.floor(hash2(31, 17, seed) * 4)) * (Math.PI / 2); turns.set(seed, (t = [Math.cos(a), Math.sin(a), hash2(5, 9, seed) * 64, hash2(9, 5, seed) * 64])); if (turns.size > 4096) turns.clear(); }
  return t;
}
/**
 * Smooth noise (0..1, 0.5 in the middle) at cell coordinates, at a wavelength of `size` cells. (D8016) By slopes drawn
 * by lot at the grid's corners, not by heights drawn there: heights at the corners made every form lie along the
 * grid (level along its lines, so land made of it had straight north-south and east-west edges and squares, plain to
 * see once the ground was drawn sharply from near, D8015). Land kept before is as it was: this is only asked when
 * land is made.
 */
export function noise(x: number, y: number, size: number, seed: number): number {
  // (D8019) Its grid turned by an angle of the seed's own and shifted: the noise is exactly 0.5 at every corner of
  // its grid and near it along the grid's lines, so with the grid along the cells the crests of ridged land ran
  // dead straight north-south and east-west. Each octave has a seed of its own, so no two grids lie alike.
  const t = turnOf(seed);
  const fx = (x * t[0] - y * t[1]) / size + t[2], fy = (x * t[1] + y * t[0]) / size + t[3], ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy;
  const s = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const at = (cx: number, cy: number, dx: number, dy: number) => { const a = hash2(cx, cy, seed) * Math.PI * 2; return Math.cos(a) * dx + Math.sin(a) * dy; };
  const a = at(ix, iy, u, v), b = at(ix + 1, iy, u - 1, v), c = at(ix, iy + 1, u, v - 1), d = at(ix + 1, iy + 1, u - 1, v - 1), su = s(u), sv = s(v);
  return Math.max(0, Math.min(1, 0.5 + 0.75 * ((a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv)));
}
/** Fractal noise (about -1..1) of several octaves. */
export function fbm(x: number, y: number, size: number, seed: number, octaves = 5): number {
  let sum = 0, amp = 1, norm = 0, sz = size;
  for (let o = 0; o < octaves && sz >= 0.75; o++) { sum += amp * (noise(x, y, sz, seed + o * 31) * 2 - 1); norm += amp; amp *= 0.5; sz /= 2; }
  return sum / (norm || 1);
}

/** Ridged noise, 0 (valleys) to 1 (crests): sharp crest lines with valleys between, finer ones upon them. */
export function ridged(x: number, y: number, size: number, seed: number, octaves = 5): number {
  let sum = 0, amp = 1, norm = 0, sz = size;
  for (let o = 0; o < octaves && sz >= 1; o++) { // (D8019) Of two noises on grids turned apart: one alone is 0.5 along its grid's lines, and crests ran along them.
    // The crest rounded over about a cell: a knife edge sampled on cells wanders from cell to cell.
    const d = (noise(x, y, sz, seed + o * 17) + noise(x, y, sz * 1.2, seed + o * 17 + 7001) - 1) * Math.SQRT2, e = Math.min(0.5, 1.5 / sz);
    const r = Math.max(0, 1 + e - Math.sqrt(d * d + e * e)); sum += amp * r * r; norm += amp; amp *= 0.5; sz /= 2.1; }
  return sum / (norm || 1);
}
/**
 * (D8058) The same noise at many places near each other: the slopes at the four corners of the grid's square are kept
 * until a place lies in another square. The same values as `noise`, several times faster along a row.
 */
export class NoiseField {
  private readonly ca: number; private readonly sa: number; private readonly ox: number; private readonly oy: number; private readonly size: number; private readonly seed: number;
  private ix = NaN; private iy = NaN;
  private ax = 0; private ay = 0; private bx = 0; private by = 0; private cx = 0; private cy = 0; private dx = 0; private dy = 0;
  constructor(size: number, seed: number) {
    const t = turnOf(seed);
    this.ca = t[0]; this.sa = t[1]; this.ox = t[2]; this.oy = t[3]; this.size = size; this.seed = seed;
  }
  /** 0 to 1, 0.5 in the middle. */
  at(x: number, y: number): number {
    const fx = (x * this.ca - y * this.sa) / this.size + this.ox, fy = (x * this.sa + y * this.ca) / this.size + this.oy, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy;
    if (ix !== this.ix || iy !== this.iy) {
      const s = this.seed, T = Math.PI * 2, a = hash2(ix, iy, s) * T, b = hash2(ix + 1, iy, s) * T, c = hash2(ix, iy + 1, s) * T, d = hash2(ix + 1, iy + 1, s) * T;
      this.ax = Math.cos(a); this.ay = Math.sin(a); this.bx = Math.cos(b); this.by = Math.sin(b); this.cx = Math.cos(c); this.cy = Math.sin(c); this.dx = Math.cos(d); this.dy = Math.sin(d);
      this.ix = ix; this.iy = iy;
    }
    const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
    const a = this.ax * u + this.ay * v, b = this.bx * (u - 1) + this.by * v, c = this.cx * u + this.cy * (v - 1), d = this.dx * (u - 1) + this.dy * (v - 1);
    return Math.max(0, Math.min(1, 0.5 + 0.75 * ((a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv)));
  }
}
/** Land as the starts make it (ridges, bent, on broad waves), at any size. */
export class Field {
  private readonly waves: NoiseField[] = []; private readonly bend: NoiseField[]; private readonly ridges: Array<{ a: NoiseField; b: NoiseField; e: number; amp: number }> = []; private readonly size: number; private norm = 0;
  constructor(size: number, seed: number, unit: number, octaves: number) {
    this.size = size;
    // (No wave shorter than four of the cells it is asked at.)
    for (let k = 0, sz = size; k < 2 && sz >= 4 * unit; k++, sz /= 2) this.waves.push(new NoiseField(sz, seed + k * 31));
    this.bend = [new NoiseField(size * 0.5, seed + 91), new NoiseField(size * 0.25, seed + 122), new NoiseField(size * 0.5, seed + 92), new NoiseField(size * 0.25, seed + 123)];
    for (let k = 0, sz = size * 0.55, amp = 1; k < octaves && (k === 0 || sz >= 4 * unit); k++, sz /= 2.1, amp *= 0.5) { this.ridges.push({ a: new NoiseField(sz, seed + 5 + k * 17), b: new NoiseField(sz * 1.2, seed + 5 + k * 17 + 7001), e: Math.min(0.5, (1.5 * unit) / sz), amp }); this.norm += amp; }
  }
  at(x: number, y: number): number {
    let m = 0, k = 1, q = 0;
    for (const w of this.waves) { m += k * (2 * w.at(x, y) - 1); q += k; k *= 0.5; }
    const b = this.bend, f = this.size * 0.18, bx = x + ((2 * b[0].at(x, y) - 1 + 0.5 * (2 * b[1].at(x, y) - 1)) / 1.5) * f, by = y + ((2 * b[2].at(x, y) - 1 + 0.5 * (2 * b[3].at(x, y) - 1)) / 1.5) * f;
    let sum = 0;
    for (const r of this.ridges) { const d = (r.a.at(bx, by) + r.b.at(bx, by) - 1) * Math.SQRT2, v = Math.max(0, 1 + r.e - Math.sqrt(d * d + r.e * r.e)); sum += r.amp * v * v; }
    return 0.3 * (0.5 + 0.5 * (q ? m / q : 0)) + 0.7 * (sum / this.norm);
  }
}
