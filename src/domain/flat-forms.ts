// More strokes that fit the land around (step L3, D8072 on), shapes for the engine of `flat-fit.ts`: each cell is
// worked out from the ground as it was and how near it lies to the stroke's line. Nothing here knows the project.
//  - RANGE: mountains along the line, on top of the land there was. Not noise cut out by a brush (that made lumps in a
//    band): from the crest spurs run down both flanks, gullies down the spurs, each along the fall of the slope it
//    lies on, and they fork as real ones do. Spurs reach far out, the valleys between them end early, and all of it
//    runs out level: so the foot is uneven and no edge shows.
//  - HILLS: the land's own kind of hills, under a wide soft cover.
import { OUT, S, type CellBox, type Fit } from './flat-fit.ts';
import { Field, NoiseField } from './flat-noise.ts';

const TURN = 2048, WAVE = Float32Array.from({ length: TURN + TURN / 4 }, (_, k) => Math.cos((2 * Math.PI * k) / TURN));
/** Stripes across a direction that may turn from place to place, in phase over about two of their widths, then by lot: so they part and join. */
class Stripes {
  /** Where in a stripe the place last asked lies: 0 at a crest, to -1 and 1 at the furrows beside it; how sure that is, 0 to 1. */
  p = 0; sure = 0;
  private readonly seed: number;
  constructor(seed: number) { this.seed = seed; }
  /** `x`, `y`: the place, in 1.4 widths of a stripe. `ux`, `uy`: across the stripes, one long. */
  at(x: number, y: number, ux: number, uy: number): void {
    const i = Math.floor(x), j = Math.floor(y), fx = ux * 1.4 * TURN, fy = uy * 1.4 * TURN;
    let C = 0, D = 0, W = 0;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      let q = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(this.seed, 982451653)) | 0;
      q = Math.imul(q ^ (q >>> 13), 1274126177); q ^= q >>> 16;
      const dx = x - a - 0.2 - (q & 1023) * 0.000586, dy = y - b - 0.2 - ((q >>> 10) & 1023) * 0.000586, d2 = dx * dx + dy * dy;
      if (d2 >= 1.44) continue;
      const w = 1 - d2 / 1.44, w2 = w * w, k = Math.round(fx * dx + fy * dy) & (TURN - 1);
      C += w2 * WAVE[k]; D += w2 * WAVE[k + TURN * 0.75 & (TURN - 1)]; W += w2;
    }
    this.p = Math.atan2(D, C) / Math.PI;
    this.sure = Math.min(1, (2.5 * Math.sqrt(C * C + D * D)) / (W || 1));
  }
}

/** A mountain range on the land there was: `height` its crest's, `rough` how deep it is cut. */
export function ridge(fit: Fit, box: CellBox): void {
  const { g, o, R, near, h, ux, uy } = fit, H = g.h, [m0, m1, unit] = g.at, out = OUT.ridge, Rm = R * unit, high = o.height, cut = Math.max(0, Math.min(1, o.rough)), seed = o.seed;
  // How wide the spurs are, and the gullies on them, and those between: by the brush, in the map's cells (none narrower than some four of the cells they are drawn on).
  const wide = [0.72 * Rm, 0.31 * Rm, 0.135 * Rm], on = wide.map((w) => S((w / unit - 3) / 3) * Math.min(1, 2 * cut)), f = wide.map((_, k) => new Stripes(seed + 401 + 37 * k)), scale = wide.map((w) => 1 / (1.4 * w));
  const tall = new NoiseField(3.4 * Rm, seed + 61), tall2 = new NoiseField(1.4 * Rm, seed + 62), lean = new NoiseField(1.7 * Rm, seed + 63), near2 = new NoiseField(2.6 * Rm, seed + 64), reach = out * Rm, round = 0.7 / R;
  // (Crests and furrows rounded over about a cell.)
  const soft = wide.map((w) => Math.min(0.5, (1.6 * unit) / w)), at = (p: number, k: number): number => { const e = soft[k], a = Math.sqrt(p * p + e * e) - e, b = 1 - a; return 1 - (Math.sqrt(b * b + e * e) - e); };
  for (let r = box[1]; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++) {
    if (near[i] === 0) continue;
    const x = m0 + (c + 0.5) * unit - 0.5, y = m1 + (r + 0.5) * unit - 0.5;
    // Where the crest is high the range is wide.
    const big = tall.at(x, y), w = 0.7 + 0.3 * S(1.6 * big - 0.3);
    // (The crest a cell wide, no knife edge.)
    const e = out - near[i], t = (Math.sqrt(e * e + round * round) - round) / (out * w), q = 1 - t;
    if (q <= 0) continue;
    // The spurs lean, here to one side, there to the other, and lie closer here than there.
    const turn = 1.5 * (lean.at(x, y) - 0.5), cs = 1 - turn * turn * 0.5, sn = turn, ux0 = ux![i], uy0 = uy![i], L0 = Math.sqrt(cs * cs + sn * sn), vx = (ux0 * cs - uy0 * sn) / L0, vy = (ux0 * sn + uy0 * cs) / L0, close = 0.75 + 0.5 * near2.at(x, y);
    // A spur falls slowly and far, the valley beside it fast.
    f[0].at(x * scale[0], y * scale[0], -vy * close, vx * close);
    const p1 = f[0].p, spur = 0.5 + (0.5 - at(p1, 0)) * f[0].sure * on[0], deep = 0.9 + 0.9 * cut, E = 1.75 + deep * (1 - spur), l = Math.log(q), body = Math.exp(E * l);
    let z = body * (1 - 0.3 * on[0] * (1 - spur) * q * q * q);
    // Which way it falls there: out along the flank, and from the spur's crest to its sides (shares of the height a cell of the map).
    const down = (E * body) / (q * reach * w), side = (Math.sign(p1) * f[0].sure * on[0] * deep * -l * body * 2 * close) / wide[0];
    let fx = ux0 * down - vy * side, fy = uy0 * down + vx * side;
    // (From the crest itself on, so that it is no smooth ribbon; less towards the foot.)
    const start = Math.min(1, 0.45 + t / 0.04) * Math.min(1, 2 * q);
    for (let k = 1; k < 3; k++) {
      if (!on[k]) break;
      const L = Math.sqrt(fx * fx + fy * fy) || 1e-9, nx = fx / L, ny = fy / L;
      f[k].at(x * scale[k], y * scale[k], -ny, nx);
      // Gullies as deep as the slope is steep; none on the lines where the slope turns over.
      const a = Math.abs(f[k - 1].p), line = 4 * a * (1 - a), d = 0.36 * on[k] * L * wide[k] * start * line * f[k].sure;
      z -= d * at(f[k].p, k);
      const s2 = (Math.sign(f[k].p) * d * 2) / wide[k];
      fx += -ny * s2; fy += nx * s2;
    }
    const crest = 1 + 0.6 * (big - 0.5) + 0.45 * (tall2.at(x, y) - 0.5);
    h[i] = H[i] + high * crest * Math.max(0, z);
  }
}

/** Hills on the land there was, as high as `height`: made as the map's own are, by the brush's size. (Tried first with the map's own size mixed in: two patterns over each other looked wrinkled.) */
export function hillsOn(fit: Fit, box: CellBox): void {
  const { g, o, R, near, h } = fit, H = g.h, [m0, m1, unit] = g.at, hill = fit.hill!, own = new Field(5 * R * unit, o.seed + 4001, unit, 3), out = OUT.hills;
  for (let r = box[1]; r <= box[3]; r++) for (let c = box[0], i = r * g.cols + c; c <= box[2]; c++, i++) {
    if (near[i] === 0) continue;
    if (hill[i] === 0) { const x = m0 + (c + 0.5) * unit - 0.5, y = m1 + (r + 0.5) * unit - 0.5; hill[i] = 1 + own.at(x, y); }
    const f = Math.max(0, (hill[i] - 1 - 0.2) / 0.6), cover = 1 - S((out - near[i] - 0.2) / (out - 0.2));
    h[i] = H[i] + o.height * f * cover;
  }
}
