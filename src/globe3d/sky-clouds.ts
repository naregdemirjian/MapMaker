// The dust's clouds for the sky's maker (D1045): each cloud a thing of its own, seen as a screen before the light
// behind it. Dust spread evenly along a long line of sight averages away: the eye would see a smooth glow. What breaks
// the real band into lanes, bays and islands is gas gathered into clouds, each thin against its distance. So a cloud
// here is a group of soft blots (where its gas stands, and how much: by lot, or by what is known of a real cloud).
//
// The gas within the blots (D1049). A stirred gas does not stand in billows: its streams run together, and where they
// meet the gas is pressed into sheets and threads, with cores where threads cross, and what is left between is a thin
// veil. So a cloud's gas is first uneven at every size (waves by lot, as before), then each bit of it is carried
// along by streams drawn by lot (the slope of waves of several sizes: toward where they run high), and where it ends
// is where it is seen: threads where the streams meet, a veil where they part. The gas is carried, not made: a cloud
// holds the dust its blots say, whatever its shapes. A cloud is worked out once, as a picture of its own on the sky
// about its middle, as fine as the sky's dots; a cloud the eye stands within, or one that spans too much of the sky
// for one picture, is drawn the plain way (waves alone).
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
  /**
   * The gathering (D1049). The finest dot a cloud is worked out at (radians on the sky) and how many steps a dot its
   * gas is followed at; the share of its gas that stays a veil where it stood, and the veil's own unevenness (the
   * spread of its logarithm; its longest wave against the cloud's size; how many sizes; each size's strength against
   * the one before).
   */
  dot: number; steps: number;
  veil: number; veilRough: number; veilGrain: number; veilSizes: number; veilGain: number;
  /**
   * The gas before it is carried: the spread of its logarithm, its longest wave against the cloud's size, sizes, each
   * size's strength against the one before. The streams: how hard they press at their longest wave (1: the gas just
   * meets where they run together), that wave against the cloud's size, how many sizes, each size's pressing against
   * the one before, and how many times longer than wide the streams' shapes are at the least (a cloud's own drawing
   * out, if more). How far the gas's picture is softened (dots).
   */
  massRough: number; massGrain: number; massSizes: number; massGain: number;
  gather: number; gatherGrain: number; gatherSizes: number; gatherFall: number; gatherLong: number;
  soft: number;
  /** (D1186) Each size of the streams' waves turned its own way, so that no thread or edge follows the waves' own grid (which, unturned, stands square to every cloud: near ones before a bright body then looked cut with a rule); and drawn out less than the cloud is (they looked combed). */
  turned?: boolean;
}
export const CLOUD_RULES: CloudRules = {
  grain: 3, sizes: 9, gain: 0.7, depth: 1.3, denser: 1, rough: 0.8, warp: 0, drawn: 1, drawnSizes: 3, knots: 0, knotAt: 1.2, calm: 1, edgeAt: 1.0, edgeJump: 1.0, edgeSoft: 0.4,
  dot: Math.PI / 2048, steps: 2,
  veil: 0.75, veilRough: 0.3, veilGrain: 3, veilSizes: 8, veilGain: 0.85,
  massRough: 0.5, massGrain: 1.0, massSizes: 4, massGain: 0.7,
  gather: 0.6, gatherGrain: 1.0, gatherSizes: 5, gatherFall: 0.7, gatherLong: 1.3,
  soft: 0.7,
};
/** (D1186) The same clouds followed once a dot: a sky made in seconds (sky-place.ts). */
export const QUICK_RULES: CloudRules = { ...CLOUD_RULES, steps: 1, turned: true, gatherSizes: 4 };
/** The turns (rows of nine), one for each size of the streams' waves: about a way askew to all three axes, a golden angle on from size to size. */
const TURNS = Float64Array.from(Array.from({ length: 8 }, (_, k) => {
  const a = 0.62 + 2.399963 * k, c = Math.cos(a), s = Math.sin(a), x = 0.48, y = 0.36, z = 0.8, t = 1 - c;
  return [c + x * x * t, x * y * t - z * s, x * z * t + y * s, y * x * t + z * s, c + y * y * t, y * z * t - x * s, z * x * t - y * s, z * y * t + x * s, c + z * z * t];
}).flat());
/** How much unit waves curve (two ways summed: the spread of it), measured. */
const CURVING = 17.7;
/** A cloud's picture: the most dots it may hold, the widest it may reach across and up (radians), and the coarsest it is made (dots doubled so many times). */
const PICTURE_MOST = 24e6, PICTURE_ACROSS = 2.6, PICTURE_UP = 1.3, PICTURE_LEVELS = 6;

/** A cloud's own frame on the sky: its middle, the way along it and across, and how far its gas reaches. */
interface Frame { cx: number; cy: number; cz: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number; lon0: number; lon1: number; lat0: number; lat1: number; pictures: (Picture | null | undefined)[] }
/** A cloud as it is seen: its optical depth, dot by dot, in its frame. */
interface Picture { step: number; w: number; h: number; tau: Float32Array }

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
  /** Each cloud's own size (kpc; 0: its widest blot's radius), its blots, and its frame on the sky (null: drawn the plain way). */
  private gSize: number[] = []; private gBlots: Int32Array[] = []; private gFrame: (Frame | null | undefined)[] = [];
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
   * disc's turning draw a cloud's gas out into streamers: along `way`, `long` times longer than wide. `size`: the
   * cloud's own size (kpc), by which its waves and streams are measured; its widest blot's radius if none is given.
   */
  cloud(ref: number, middle?: readonly number[] | null, way?: readonly number[], long = 1, size = 0): number {
    const id = this.gRef.length;
    this.gSize.push(size);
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
    // (Each cloud's blots, and its frame to be found when it is first seen.)
    const each1 = new Int32Array(this.gRef.length);
    for (let i = 0; i < n; i++) each1[this.G[i]]++;
    this.gBlots = Array.from(each1, (c) => new Int32Array(c)); each1.fill(0);
    for (let i = 0; i < n; i++) { const g = this.G[i]; this.gBlots[g][each1[g]++] = i; }
    this.gFrame = new Array(this.gRef.length).fill(undefined);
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
      const seen = this.rules.gather > 0 || this.rules.veil < 1 ? this.seen(g, dx, dy, dz, texel) : -1;
      if (seen >= 0) col = seen;
      else if (long > 1.001) {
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

  /** Whether a cloud may stand toward a direction: its cell of the sky holds one. */
  any(dx: number, dy: number, dz: number): boolean {
    if (!this.ready) this.sort();
    const j = clamp(Math.floor((Math.asin(clamp(dz, -1, 1)) / Math.PI + 0.5) * CELL_LAT), 0, CELL_LAT - 1), i = ((Math.floor((Math.atan2(dy, dx) / (2 * Math.PI) + 0.5) * CELL_LON) % CELL_LON) + CELL_LON) % CELL_LON, cell = j * CELL_LON + i;
    return this.cellFrom[cell + 1] > this.cellFrom[cell];
  }

  /** A cloud's optical depth toward a direction from its picture (for dots `texel` wide), or -1 if it has none. */
  private seen(g: number, dx: number, dy: number, dz: number, texel: number): number {
    let f = this.gFrame[g];
    if (f === undefined) f = this.gFrame[g] = this.frameOf(g);
    if (!f) return -1;
    const c = this.rules, level = clamp(Math.round(Math.log2(texel / c.dot)), 0, PICTURE_LEVELS);
    let p = f.pictures[level];
    if (p === undefined) p = f.pictures[level] = this.pictureOf(g, f, c.dot * Math.pow(2, level));
    if (!p) return -1;
    const x0 = dx * f.cx + dy * f.cy + dz * f.cz, x1 = dx * f.ax + dy * f.ay + dz * f.az, x2 = dx * f.bx + dy * f.by + dz * f.bz;
    const x = (Math.atan2(x1, x0) - f.lon0) / p.step - 0.5, y = (Math.asin(clamp(x2, -1, 1)) - f.lat0) / p.step - 0.5;
    const i = Math.floor(x), j = Math.floor(y);
    if (i < 0 || j < 0 || i >= p.w - 1 || j >= p.h - 1) return 0;
    const u = x - i, v = y - j, a = j * p.w + i, t = p.tau;
    return (t[a] * (1 - u) + t[a + 1] * u) * (1 - v) + (t[a + p.w] * (1 - u) + t[a + p.w + 1] * u) * v;
  }

  /** A cloud's frame: about the middle of its dust as the eye sees it, its long way along its own drawing out. */
  private frameOf(g: number): Frame | null {
    const o = this.eye, list = this.gBlots[g], X = this.X, Y = this.Y, Z = this.Z, R = this.R, W = this.W;
    let mx = 0, my = 0, mz = 0, wide = 0;
    for (let q = 0; q < list.length; q++) {
      const b = list[q], ex = X[b] - o[0], ey = Y[b] - o[1], ez = Z[b] - o[2], d = Math.hypot(ex, ey, ez);
      if (d <= REACH * R[b] * 1.05) return null;                                       // (the eye stands within it)
      const m = (W[b] * R[b] * R[b]) / (d * d * d);
      mx += m * ex; my += m * ey; mz += m * ez; wide = Math.max(wide, R[b]);
    }
    const mn = Math.hypot(mx, my, mz);
    if (!(mn > 0)) return null;
    const cx = mx / mn, cy = my / mn, cz = mz / mn;
    // Along: the cloud's own way, or any way across the line of sight.
    let ax = this.gAx[g], ay = this.gAy[g], az = this.gAz[g];
    if (this.gLong[g] <= 1) { if (Math.abs(cz) < 0.9) { ax = 0; ay = 0; az = 1; } else { ax = 1; ay = 0; az = 0; } }
    let along = ax * cx + ay * cy + az * cz;
    ax -= along * cx; ay -= along * cy; az -= along * cz;
    let an = Math.hypot(ax, ay, az);
    if (an < 0.05) { if (Math.abs(cz) < 0.9) { ax = 0; ay = 0; az = 1; } else { ax = 1; ay = 0; az = 0; } along = ax * cx + ay * cy + az * cz; ax -= along * cx; ay -= along * cy; az -= along * cz; an = Math.hypot(ax, ay, az); }
    ax /= an; ay /= an; az /= an;
    const bx = cy * az - cz * ay, by = cz * ax - cx * az, bz = cx * ay - cy * ax;
    // How far its gas reaches: its blots, and a margin for what the streams carry.
    if (!(this.gSize[g] > 0)) this.gSize[g] = wide;
    const pad = (0.6 * this.rules.gatherGrain * this.gSize[g]) / this.gRef[g] + 3 * this.rules.dot;
    let lon0 = 9, lon1 = -9, lat0 = 9, lat1 = -9;
    for (let q = 0; q < list.length; q++) {
      const b = list[q], ex = X[b] - o[0], ey = Y[b] - o[1], ez = Z[b] - o[2], d = Math.hypot(ex, ey, ez);
      const x0 = (ex * cx + ey * cy + ez * cz) / d, x1 = (ex * ax + ey * ay + ez * az) / d, x2 = (ex * bx + ey * by + ez * bz) / d;
      const lat = Math.asin(clamp(x2, -1, 1)), lon = Math.atan2(x1, x0), a = Math.asin(Math.min(1, (REACH * R[b]) / d)) + pad;
      if (Math.abs(lat) + a > PICTURE_UP) return null;
      const half = a / Math.cos(Math.abs(lat) + a);
      lon0 = Math.min(lon0, lon - half); lon1 = Math.max(lon1, lon + half); lat0 = Math.min(lat0, lat - a); lat1 = Math.max(lat1, lat + a);
    }
    if (lon1 - lon0 > PICTURE_ACROSS || lon0 < -Math.PI / 2 || lon1 > Math.PI / 2) return null;
    return { cx, cy, cz, ax, ay, az, bx, by, bz, lon0, lon1, lat0, lat1, pictures: [] };
  }

  /**
   * A cloud's picture for dots `step` wide: its gas, uneven by lot, carried by the streams to where it is seen.
   * (Followed `steps` times a dot each way; each bit's dust is shared among the four dots about where it ends.)
   */
  private pictureOf(g: number, f: Frame, step: number): Picture | null {
    const c = this.rules, ss = Math.max(1, Math.round(c.steps)), d = step / ss;
    const w = Math.ceil((f.lon1 - f.lon0) / step) + 1, h = Math.ceil((f.lat1 - f.lat0) / step) + 1;
    if (w * h > PICTURE_MOST) return null;
    const wq = w * ss, hq = h * ss, o = this.eye, list = this.gBlots[g], X = this.X, Y = this.Y, Z = this.Z, R = this.R, W = this.W;
    const ref = this.gRef[g], size = this.gSize[g], sh = this.gShift[g] * 97;
    // (The steps' places: one more all round for the streams' slopes.)
    const cosLon = new Float64Array(wq + 2), sinLon = new Float64Array(wq + 2), cosLat = new Float64Array(hq + 2), sinLat = new Float64Array(hq + 2);
    for (let i = -1; i <= wq; i++) { const a = f.lon0 + (i + 0.5) * d; cosLon[i + 1] = Math.cos(a); sinLon[i + 1] = Math.sin(a); }
    for (let j = -1; j <= hq; j++) { const a = f.lat0 + (j + 0.5) * d; cosLat[j + 1] = Math.cos(a); sinLat[j + 1] = Math.sin(a); }
    // The blots' sum.
    const S = new Float32Array(wq * hq), lim = REACH * REACH;
    for (let q = 0; q < list.length; q++) {
      const b = list[q], ex = X[b] - o[0], ey = Y[b] - o[1], ez = Z[b] - o[2], dist = Math.hypot(ex, ey, ez), r = R[b], wgt = W[b];
      const b0 = (ex * f.cx + ey * f.cy + ez * f.cz) / dist, b1 = (ex * f.ax + ey * f.ay + ez * f.az) / dist, b2 = (ex * f.bx + ey * f.by + ez * f.bz) / dist;
      const lat = Math.asin(clamp(b2, -1, 1)), lon = Math.atan2(b1, b0), a = Math.asin(Math.min(1, (REACH * r) / dist)), k2 = (dist * dist) / (r * r);
      const j0 = Math.max(0, Math.floor((lat - a - f.lat0) / d)), j1 = Math.min(hq - 1, Math.ceil((lat + a - f.lat0) / d));
      for (let j = j0; j <= j1; j++) {
        const cl = cosLat[j + 1], sl = sinLat[j + 1], half = a / Math.max(cl, 0.05) + d;
        const i0 = Math.max(0, Math.floor((lon - half - f.lon0) / d)), i1 = Math.min(wq - 1, Math.ceil((lon + half - f.lon0) / d));
        for (let i = i0; i <= i1; i++) {
          const dotp = cl * (cosLon[i + 1] * b0 + sinLon[i + 1] * b1) + sl * b2;
          if (dotp <= 0) continue;
          const q2 = k2 * (1 - dotp * dotp);
          if (q2 >= lim) continue;
          const u = 1 - q2 / lim;
          S[j * wq + i] += wgt * Math.exp(-0.5 * q2) * u * u;
        }
      }
    }
    // The gas before it is carried (uneven by lot), and the streams' wave (their slope is the stream).
    const wv = this.waves, bend = this.bend, unit = ref / size, long = Math.max(c.gatherLong, c.turned ? 1 + 0.45 * (this.gLong[g] - 1) : this.gLong[g]), sl2 = Math.sqrt(long);
    const dotSize = (step * ref) / size;                                               // (a dot, in the cloud's sizes)
    // (A size of wave counts while its half covers a dot or more.)
    const mAmp: number[] = [], mAll = (() => { let a = 0; for (let k = 0; k < c.massSizes; k++) a += Math.pow(c.massGain, 2 * k); return a; })();
    for (let k = 0; k < c.massSizes; k++) mAmp.push(Math.pow(c.massGain, k) * clamp(Math.log2(c.massGrain / Math.pow(LAC, k) / (2.2 * dotSize)) + 1, 0, 1));
    const gAmp: number[] = [], gWave: number[] = [];
    for (let k = 0; k < c.gatherSizes; k++) {
      const wave = c.gatherGrain / Math.pow(LAC, k), fade = clamp(Math.log2(wave / sl2 / (3 * dotSize)) + 1, 0, 1);
      // (So strong that the gas's meeting is `gather` at this size: by how much unit waves curve.)
      gAmp.push((c.gather * Math.pow(c.gatherFall, k) * fade * (wave / unit) * (wave / unit)) / (CURVING * Math.sqrt(0.5 * (long * long + 1 / (long * long)))));
      gWave.push(wave);
    }
    const kk = c.massRough / Math.sqrt(mAll);
    const M = new Float32Array(wq * hq), phi = new Float32Array((wq + 2) * (hq + 2));
    const anyStream = c.gather > 0 && gAmp.some((a) => a > 0);
    // (The streams are asked for only beside gas: their slope there is what carries it.)
    const beside = new Uint8Array((wq + 2) * (hq + 2));
    for (let j = 0; j < hq; j++) for (let i = 0; i < wq; i++) if (S[j * wq + i] > 0) { const a = (j + 1) * (wq + 2) + i + 1; beside[a - 1] = 1; beside[a + 1] = 1; beside[a - wq - 2] = 1; beside[a + wq + 2] = 1; }
    for (let j = -1; j <= hq; j++) {
      const cl = cosLat[j + 1], sl = sinLat[j + 1], v = sl * unit;
      for (let i = -1; i <= wq; i++) {
        const u = cl * sinLon[i + 1] * unit, z = cl * cosLon[i + 1] * unit;
        if (anyStream && beside[(j + 1) * (wq + 2) + i + 1]) {
          let p = 0;
          for (let k = 0; k < gAmp.length; k++) {
            if (!(gAmp[k] > 0)) continue;
            const wl = gWave[k], qa = u / (wl * sl2), qb = (v * sl2) / wl, qc = z / wl;
            if (c.turned) {
              const o = 9 * (k & 7);
              p += gAmp[k] * bend(TURNS[o] * qa + TURNS[o + 1] * qb + TURNS[o + 2] * qc + sh + 7.7 * k, TURNS[o + 3] * qa + TURNS[o + 4] * qb + TURNS[o + 5] * qc + 1.7 * sh + 3.1 * k, TURNS[o + 6] * qa + TURNS[o + 7] * qb + TURNS[o + 8] * qc + 0.3 * sh + 1.3 * k);
            } else p += gAmp[k] * bend(qa + sh + 7.7 * k, qb + 1.7 * sh + 3.1 * k, qc + 0.3 * sh + 1.3 * k);
          }
          phi[(j + 1) * (wq + 2) + i + 1] = p;
        }
        if (i < 0 || j < 0 || i >= wq || j >= hq) continue;
        const s0 = S[j * wq + i];
        if (s0 <= 0) continue;
        let qx = u / c.massGrain + sh, qy = v / c.massGrain + 1.7 * sh, qz = z / c.massGrain + 0.3 * sh, sum = 0, got = 0;
        for (let k = 0; k < mAmp.length; k++) {
          const a = mAmp[k];
          if (a > 0) { sum += a * wv(qx, qy, qz); got += a * a; }
          const rx = LAC * (M00 * qx + M01 * qy + M02 * qz) + 5.3, ry = LAC * (M10 * qx + M11 * qy + M12 * qz) + 1.7, rz = LAC * (M20 * qx + M21 * qy + M22 * qz) + 8.9;
          qx = rx; qy = ry; qz = rz;
        }
        M[j * wq + i] = s0 * Math.exp(kk * sum - 0.5 * kk * kk * got);
      }
    }
    // Each bit of gas carried to where it is seen.
    const acc = new Float32Array(w * h), carried = 1 - c.veil;
    if (carried > 0) for (let j = 0; j < hq; j++) {
      const cl = Math.max(cosLat[j + 1], 0.05), row = (j + 1) * (wq + 2);
      for (let i = 0; i < wq; i++) {
        const m = M[j * wq + i];
        if (m <= 0) continue;
        let x = (i + 0.5) / ss - 0.5, y = (j + 0.5) / ss - 0.5;
        if (anyStream) {
          const a = row + i + 1, gl = (phi[a + 1] - phi[a - 1]) / (2 * d), gb = (phi[a + wq + 2] - phi[a - wq - 2]) / (2 * d);
          x += gl / (cl * cl) / step; y += gb / step;
        }
        const xi = Math.floor(x), yi = Math.floor(y);
        if (xi < 0 || yi < 0 || xi >= w - 1 || yi >= h - 1) continue;
        const fx = x - xi, fy = y - yi, mm = m * cl, at = yi * w + xi;
        acc[at] += mm * (1 - fx) * (1 - fy); acc[at + 1] += mm * fx * (1 - fy); acc[at + w] += mm * (1 - fx) * fy; acc[at + w + 1] += mm * fx * fy;
      }
    }
    // Softened a little, so that no thread is a dot wide and sharp.
    if (c.soft > 0 && carried > 0) {
      const e = Math.exp(-0.5 / (c.soft * c.soft)), k0 = 1 / (1 + 2 * e), k1 = e / (1 + 2 * e), tmp = new Float32Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * w + i; tmp[a] = k0 * acc[a] + k1 * ((i > 0 ? acc[a - 1] : 0) + (i < w - 1 ? acc[a + 1] : 0)); }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * w + i; acc[a] = k0 * tmp[a] + k1 * ((j > 0 ? tmp[a - w] : 0) + (j < h - 1 ? tmp[a + w] : 0)); }
    }
    // The picture: the veil where it stood (uneven by its own lot), and the carried gas.
    const tau = new Float32Array(w * h), vAll = (() => { let a = 0; for (let k = 0; k < c.veilSizes; k++) a += Math.pow(c.veilGain, 2 * k); return a; })(), vk = c.veilRough / Math.sqrt(vAll);
    const vAmp: number[] = [];
    for (let k = 0; k < c.veilSizes; k++) vAmp.push(Math.pow(c.veilGain, k) * clamp(Math.log2(c.veilGrain / Math.pow(LAC, k) / (2.2 * dotSize)) + 1, 0, 1));
    for (let j = 0; j < h; j++) {
      const lat = f.lat0 + (j + 0.5) * step, cl = Math.max(Math.cos(lat), 0.05), sl = Math.sin(lat);
      for (let i = 0; i < w; i++) {
        let s0 = 0;
        for (let b = 0; b < ss; b++) for (let a = 0; a < ss; a++) s0 += S[(j * ss + b) * wq + i * ss + a];
        s0 /= ss * ss;
        let t = (carried * acc[j * w + i]) / (ss * ss * cl);
        if (c.veil > 0 && s0 > 0) {
          const lon = f.lon0 + (i + 0.5) * step, u = cl * Math.sin(lon) * unit, v = sl * unit, z = cl * Math.cos(lon) * unit;
          let qx = u / c.veilGrain + sh + 41.7, qy = v / c.veilGrain + 1.7 * sh + 41.7, qz = z / c.veilGrain + 0.3 * sh + 41.7, sum = 0, got = 0;
          for (let k = 0; k < vAmp.length; k++) {
            const a = vAmp[k];
            if (a > 0) { sum += a * wv(qx, qy, qz); got += a * a; }
            const rx = LAC * (M00 * qx + M01 * qy + M02 * qz) + 5.3, ry = LAC * (M10 * qx + M11 * qy + M12 * qz) + 1.7, rz = LAC * (M20 * qx + M21 * qy + M22 * qz) + 8.9;
            qx = rx; qy = ry; qz = rz;
          }
          t += c.veil * s0 * Math.exp(vk * sum - 0.5 * vk * vk * got);
        }
        tau[j * w + i] = c.depth * t;
      }
    }
    return { step, w, h, tau };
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
