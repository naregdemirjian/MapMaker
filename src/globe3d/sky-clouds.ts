// The dust's clouds for the sky's maker (D1045): each cloud a thing of its own, seen as a screen before the light
// behind it. Dust spread evenly along a long line of sight averages away: the eye would see a smooth glow. What breaks
// the real band into lanes, bays and islands is gas gathered into clouds, each thin against its distance. So a cloud
// here is a group of soft blots (where its gas stands, and how much: by lot, or by what is known of a real cloud), and
// within the blots the gas is gathered where waves of every size, drawn by lot, run high: an edge, holes, cores.
import { wavesOf, type Waves } from './sky-noise.ts';

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
// (The waves' turn from one size to the next: so that no two sizes line up.)
const M00 = 0.0, M01 = 0.8, M02 = 0.6, M10 = -0.8, M11 = 0.36, M12 = -0.48, M20 = -0.6, M21 = -0.48, M22 = 0.64;
const LAC = 2.03, LN_LAC = Math.log(LAC);

/** The clouds' rules: a usual galaxy's. */
export interface CloudRules {
  /** A cloud's longest wave against its blots' radius, how many sizes of wave shape it (each half the one before), each size's strength against the one before. */
  grain: number; sizes: number; gain: number;
  /** The optical depth (yellow-green) through a blot's middle on average, and how it grows where blots crowd (a power). */
  depth: number; denser: number;
  /** How uneven the gas is within a cloud: the spread of its logarithm. */
  rough: number;
  /** How far the waves' places are carried about by a longer wave (against the cloud's longest wave): bays and hooks. */
  warp: number;
  /**
   * How much of each cloud's drawing out shows in its shapes (1: all of it; 0: none), and how many of its sizes of
   * wave are drawn out (the largest ones: streamers; the smaller ones stand as they fall: knots).
   */
  drawn: number; drawnSizes: number;
  /**
   * The share of the smaller waves' strength that goes with how thick the cloud is at a place by its larger waves
   * (thick gas knotty, thin gas smooth), and the optical depth at which they have their full strength. None in use:
   * with it a cloud drew as a field of round specks.
   */
  knots: number; knotAt: number;
  /**
   * The strength of a cloud's two largest sizes of wave against the rest. In use: 1, the large shapes lead (a cloud
   * is a billowing mass with a marbled inside); calmer, the small ones took over and a cloud drew as specks.
   */
  calm: number;
  /**
   * A cloud has an edge: where its gas is thicker than `edgeAt` (optical depth) it turns dense and dark, by `edgeJump`
   * more optical depth, over a rise `edgeSoft` wide (in the gas's logarithm).
   */
  edgeAt: number; edgeJump: number; edgeSoft: number;
}
export const CLOUD_RULES: CloudRules = { grain: 3, sizes: 9, gain: 0.7, depth: 1.0, denser: 1, rough: 0.8, warp: 0, drawn: 1, drawnSizes: 3, knots: 0, knotAt: 1.2, calm: 1, edgeAt: 1.0, edgeJump: 1.0, edgeSoft: 0.4 };

/** The longest wave of all (kpc), and how far out a blot reaches against its radius. */
const TOP = 0.4, REACH = 2.6;
/** The sky's cells the blots are sorted into, as seen from the eye. */
const CELL_LON = 360, CELL_LAT = 180;
/** The most clouds a line of sight is counted through. */
export const CLOUDS_MOST = 96;

export class Clouds {
  private rules: CloudRules;
  private waves: Waves; private bend: Waves;
  private eye: [number, number, number];
  /** The blots: middle, radius, weight (kpc; a weight of 1 is a usual cloud's dense part), and which cloud each belongs to. */
  private bx: number[] = []; private by: number[] = []; private bz: number[] = []; private br: number[] = []; private bw: number[] = []; private bg: number[] = [];
  private X = new Float64Array(0); private Y = new Float64Array(0); private Z = new Float64Array(0); private R = new Float64Array(0); private W = new Float64Array(0); private G = new Int32Array(0);
  /** The clouds: the radius of the ball about the eye on which each one's waves are read (kpc), and where on it. */
  private gRef: number[] = []; private gShift: number[] = [];
  /** The way each cloud's gas is drawn out (a direction), and how many times longer than wide its shapes are. */
  private gAx: number[] = []; private gAy: number[] = []; private gAz: number[] = []; private gLong: number[] = [];
  private gStamp = new Int32Array(0); private gSlot = new Int32Array(0);
  private stamp = 0;
  private cellFrom = new Int32Array(1); private cellList = new Int32Array(0);
  private ready = false;
  private all: number;
  // (A line of sight's sums, cloud by cloud.)
  private aG = new Int32Array(CLOUDS_MOST); private aS = new Float64Array(CLOUDS_MOST); private aT = new Float64Array(CLOUDS_MOST); private aR = new Float64Array(CLOUDS_MOST);
  /** What `toward` found: how far each cloud stands (kpc), its optical depth, and half its depth along the line (kpc). */
  readonly at = new Float64Array(CLOUDS_MOST); readonly tau = new Float64Array(CLOUDS_MOST); readonly deep = new Float64Array(CLOUDS_MOST);

  constructor(seed: number, eye: readonly number[], rules: CloudRules = CLOUD_RULES) {
    this.rules = rules; this.eye = [eye[0], eye[1], eye[2]];
    this.waves = wavesOf(seed); this.bend = wavesOf(seed + 1);
    let all = 0;
    for (let k = 0; k < rules.sizes; k++) all += Math.pow(rules.gain, 2 * k);
    this.all = all;
  }

  get count(): number { return this.bx.length; }

  /**
   * A new cloud. Its waves are read on a ball about the eye, so that a cloud is seen as it would be from the side
   * whatever its blots' distances: of radius `ref` (kpc), or through its middle if a place is given. Winds and the
   * disc's turning draw a cloud's gas out into streamers: along `way`, `long` times longer than wide.
   */
  cloud(ref: number, middle?: readonly number[] | null, way?: readonly number[], long = 1): number {
    const id = this.gRef.length;
    if (middle) ref = Math.max(Math.hypot(middle[0] - this.eye[0], middle[1] - this.eye[1], middle[2] - this.eye[2]), 0.01);
    this.gRef.push(ref); this.gShift.push((id * 0.61803398875) % 1);
    const n = way ? Math.hypot(way[0], way[1], way[2]) : 0;
    if (way && n > 0 && long > 1) { this.gAx.push(way[0] / n); this.gAy.push(way[1] / n); this.gAz.push(way[2] / n); this.gLong.push(long); }
    else { this.gAx.push(0); this.gAy.push(0); this.gAz.push(1); this.gLong.push(1); }
    return id;
  }

  /** A blot of a cloud's gas: its middle, radius and weight. */
  blot(cloud: number, x: number, y: number, z: number, r: number, w: number): void {
    this.bx.push(x); this.by.push(y); this.bz.push(z); this.br.push(r); this.bw.push(w); this.bg.push(cloud);
    this.ready = false;
  }

  /** Sort the blots into the sky's cells, as seen from the eye. */
  private sort(): void {
    const n = this.bx.length, o = this.eye;
    this.X = Float64Array.from(this.bx); this.Y = Float64Array.from(this.by); this.Z = Float64Array.from(this.bz); this.R = Float64Array.from(this.br); this.W = Float64Array.from(this.bw); this.G = Int32Array.from(this.bg);
    this.gStamp = new Int32Array(this.gRef.length); this.gSlot = new Int32Array(this.gRef.length);
    const counts = new Int32Array(CELL_LON * CELL_LAT + 1);
    // (Twice over: first how many each cell holds, then which.)
    const each = (put: (cell: number, i: number) => void): void => {
      for (let i = 0; i < n; i++) {
        const ex = this.X[i] - o[0], ey = this.Y[i] - o[1], ez = this.Z[i] - o[2], dist = Math.hypot(ex, ey, ez), reach = REACH * this.R[i];
        if (dist <= reach) { for (let c = 0; c < CELL_LON * CELL_LAT; c++) put(c, i); continue; }                // (the eye is within it: everywhere)
        const ang = Math.asin(reach / dist) + 0.012, lat = Math.asin(clamp(ez / dist, -1, 1)), lon = Math.atan2(ey, ex);
        const j0 = Math.max(0, Math.floor(((lat - ang) / Math.PI + 0.5) * CELL_LAT)), j1 = Math.min(CELL_LAT - 1, Math.floor(((lat + ang) / Math.PI + 0.5) * CELL_LAT));
        for (let j = j0; j <= j1; j++) {
          // (How far in longitude it reaches on this row of cells: all the way round near a pole.)
          const edge = Math.max(Math.abs(((j + 0.5) / CELL_LAT - 0.5) * Math.PI) + Math.PI / CELL_LAT, Math.abs(lat)), c = Math.cos(Math.min(edge, Math.PI / 2));
          const wide = c < 1e-6 || Math.sin(ang) / c >= 1 ? Math.PI : Math.asin(Math.sin(ang) / c) + 0.012, span = Math.min(CELL_LON / 2, Math.ceil((wide / (2 * Math.PI)) * CELL_LON) + 1);
          const i0 = Math.floor((lon / (2 * Math.PI) + 0.5) * CELL_LON);
          for (let di = -span; di <= span && di < -span + CELL_LON; di++) put(j * CELL_LON + ((((i0 + di) % CELL_LON) + CELL_LON) % CELL_LON), i);
        }
      }
    };
    each((c) => { counts[c + 1]++; });
    for (let c = 0; c < CELL_LON * CELL_LAT; c++) counts[c + 1] += counts[c];
    this.cellFrom = Int32Array.from(counts);
    this.cellList = new Int32Array(counts[CELL_LON * CELL_LAT]);
    const next = Int32Array.from(counts);
    each((c, i) => { this.cellList[next[c]++] = i; });
    this.ready = true;
  }

  /**
   * The clouds a line of sight passes through (a direction from the eye; `texel`: a dot's width on the sky, radians):
   * written to `at`, `tau` and `deep`, nearest first. Returns how many.
   */
  toward(dx: number, dy: number, dz: number, texel: number): number {
    if (!this.ready) this.sort();
    const o = this.eye, X = this.X, Y = this.Y, Z = this.Z, R = this.R, W = this.W, G = this.G;
    const j = clamp(Math.floor((Math.asin(clamp(dz, -1, 1)) / Math.PI + 0.5) * CELL_LAT), 0, CELL_LAT - 1), i = ((Math.floor((Math.atan2(dy, dx) / (2 * Math.PI) + 0.5) * CELL_LON) % CELL_LON) + CELL_LON) % CELL_LON;
    const cell = j * CELL_LON + i, from = this.cellFrom[cell], to = this.cellFrom[cell + 1];
    if (from === to) return 0;
    const stamp = ++this.stamp, aG = this.aG, aS = this.aS, aT = this.aT, aR = this.aR, lim = REACH * REACH;
    let n = 0;
    for (let q = from; q < to; q++) {
      const b = this.cellList[q], qx = X[b] - o[0], qy = Y[b] - o[1], qz = Z[b] - o[2], t = qx * dx + qy * dy + qz * dz;
      if (t <= 0) continue;
      const r = R[b], b2 = (qx * qx + qy * qy + qz * qz - t * t) / (r * r);
      if (b2 >= lim) continue;
      const u = 1 - b2 / lim, e = W[b] * Math.exp(-0.5 * b2) * u * u, g = G[b];
      let k: number;
      if (this.gStamp[g] === stamp) k = this.gSlot[g];
      else {
        if (n >= CLOUDS_MOST) continue;
        k = n++; this.gStamp[g] = stamp; this.gSlot[g] = k; aG[k] = g; aS[k] = 0; aT[k] = 0; aR[k] = 0;
      }
      aS[k] += e; aT[k] += e * t; aR[k] += e * r;
    }
    let m = 0;
    for (let k = 0; k < n; k++) {
      const S = aS[k];
      if (S < 0.004) continue;
      const g = aG[k], t = aT[k] / S, r = aR[k] / S, ref = this.gRef[g], sh = this.gShift[g] * 97;
      const px = dx * ref, py = dy * ref, pz = dz * ref, dot = texel * ref;
      const long = 1 + (this.gLong[g] - 1) * this.rules.drawn;
      let col: number;
      if (long > 1.001) {
        // (Drawn out: the waves are read closer together across the cloud's way, farther apart along it.)
        const ux = this.gAx[g], uy = this.gAy[g], uz = this.gAz[g], across = Math.sqrt(long), along = (px * ux + py * uy + pz * uz) * (1 - 1 / long);
        col = this.column(S, (r * ref) / t, px + sh, py + 1.7 * sh, pz + 0.3 * sh, dot, across * (px - along * ux) + sh, across * (py - along * uy) + 1.7 * sh, across * (pz - along * uz) + 0.3 * sh, across);
      } else col = this.column(S, (r * ref) / t, px + sh, py + 1.7 * sh, pz + 0.3 * sh, dot, 0, 0, 0, 0);
      if (col <= 1e-4) continue;
      // (Nearest first.)
      let p = m++;
      while (p > 0 && this.at[p - 1] > t) { this.at[p] = this.at[p - 1]; this.tau[p] = this.tau[p - 1]; this.deep[p] = this.deep[p - 1]; p--; }
      this.at[p] = t; this.tau[p] = col; this.deep[p] = r;
    }
    return m;
  }

  /**
   * The optical depth through a cloud where its blots sum to `S`, at a place on the ball its waves are read on
   * (`r`: its blots' radius there, `dot`: a dot's width there, kpc). The gas is uneven at every size from the cloud's
   * longest wave down, as gas stirred about is: many times the usual where the waves run high together (the cores),
   * next to nothing where they run low (the holes). Of waves too small to tell apart from here only what they do on
   * average is counted: a far cloud is soft, and holds the same dust. A cloud drawn out (`across` > 0, and the place
   * as its drawn-out waves are read: `sx`, `sy`, `sz`) has its largest waves drawn out and its smallest not.
   */
  private column(S: number, r: number, px: number, py: number, pz: number, dot: number, sx: number, sy: number, sz: number, across: number): number {
    const c = this.rules, w = this.waves;
    const first = Math.log(TOP / (c.grain * r)) / LN_LAC, last = Math.log(TOP / (2.2 * dot)) / LN_LAC + 1;
    // (Drawn-out waves are read closer together across: they blur into the dot one size sooner or so.)
    const lastS = across > 0 ? last - Math.log(across) / LN_LAC : last;
    const kk = c.rough / Math.sqrt(this.all), base = c.denser * Math.log(S);
    let sum = 0, got = 0, fine = -1, kEnd = 0, lost = 0;
    if (last > first - 1) {
      let qx = px / TOP, qy = py / TOP, qz = pz / TOP, tx = sx / TOP, ty = sy / TOP, tz = sz / TOP;
      const k1 = Math.min(Math.ceil(first + c.sizes), Math.ceil(last));
      kEnd = k1;
      let bent = c.warp <= 0;
      for (let k = 0; k < k1; k++) {
        const up = k - first;
        if (up > -1) {
          if (!bent) {
            // (A longer wave carries the places about, once: by a share of the cloud's longest wave.)
            bent = true;
            const bw = this.bend, f = 0.5, a = c.warp * clamp(last - k, 0, 1);
            const ax = qx * f + 13.7, ay = qy * f + 28.1, az = qz * f + 11.9;
            const ox = a * bw(ax, ay, az), oy = a * bw(ax + 31.4, ay + 17.7, az + 5.3), oz = a * bw(ax + 71.2, ay + 43.9, az + 27.1);
            qx += ox; qy += oy; qz += oz; tx += ox; ty += oy; tz += oz;
          }
          // (From the third size on: as strong as the cloud is thick here by its two largest.)
          if (fine < 0 && up >= 1) fine = c.knots > 0 ? 1 - c.knots + c.knots * Math.min((c.depth * Math.exp(base + kk * sum - 0.5 * kk * kk * got)) / c.knotAt, 2) : 1;
          const amp = Math.pow(c.gain, Math.max(up, 0)) * (fine < 0 ? c.calm : fine), ends = Math.min(1, up + 1, c.sizes - up);
          // (How much of this size stands as it falls: none of the largest, all of the smallest.)
          const plain = across > 0 ? clamp((up - c.drawnSizes) / 2 + 1, 0, 1) : 1;
          const ap = amp * plain * Math.max(Math.min(ends, last - k), 0), as = amp * (1 - plain) * Math.max(Math.min(ends, lastS - k), 0);
          if (ap > 0) { sum += ap * w(qx, qy, qz); got += ap * ap; }
          if (as > 0) { sum += as * w(tx, ty, tz); got += as * as; }
          // (What of this size is too small to tell apart from here.)
          const un = amp * Math.max(ends, 0) * (plain * (1 - clamp(last - k, 0, 1)) + (1 - plain) * (1 - clamp(lastS - k, 0, 1)));
          lost += un * un;
        }
        const rx = LAC * (M00 * qx + M01 * qy + M02 * qz) + 5.3, ry = LAC * (M10 * qx + M11 * qy + M12 * qz) + 1.7, rz = LAC * (M20 * qx + M21 * qy + M22 * qz) + 8.9;
        qx = rx; qy = ry; qz = rz;
        if (across > 0) {
          const ux = LAC * (M00 * tx + M01 * ty + M02 * tz) + 5.3, uy = LAC * (M10 * tx + M11 * ty + M12 * tz) + 1.7, uz = LAC * (M20 * tx + M21 * ty + M22 * tz) + 8.9;
          tx = ux; ty = uy; tz = uz;
        }
      }
    }
    const lx = base + kk * sum - 0.5 * kk * kk * got, x = c.depth * Math.exp(lx);
    if (c.edgeJump <= 0) return x;
    // The sizes of wave not reached at all (too small from here, or the cloud too far): only how much they would stir.
    const f = fine < 0 ? c.calm : fine;
    for (let k = Math.max(kEnd, Math.ceil(first - 1)); k < first + c.sizes; k++) { const up = k - first; if (up > -1) { const a = Math.pow(c.gain, Math.max(up, 0)) * f * Math.min(1, up + 1, c.sizes - up); lost += a * a; } }
    // The share of the gas here that stands above the edge: all or none where every wave is seen, in between where
    // the smallest are not (a far cloud's edge is soft).
    const z = (lx + Math.log(c.depth / c.edgeAt)) / Math.sqrt(c.edgeSoft * c.edgeSoft + kk * kk * lost);
    return x + c.edgeJump * bellBelow(z);
  }
}

/** The share of a bell's area below `z` widths from its middle (Abramowitz and Stegun's 7.1.26). */
function bellBelow(z: number): number {
  if (z < -6) return 0;
  if (z > 6) return 1;
  const t = 1 / (1 + 0.3275911 * Math.abs(z) * Math.SQRT1_2), erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-0.5 * z * z);
  return 0.5 * (1 + (z >= 0 ? erf : -erf));
}
