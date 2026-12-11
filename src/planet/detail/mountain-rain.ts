// Rain over mountains (D278, tried): the linear model of Smith and Barstad (2004). Air carried by the wind rises over
// slopes facing it; its vapour condenses and falls a little downwind; then it sinks down the lee and dries. In the
// terrain's wavenumbers k and l, with the wind (U, V) and σ = Uk + Vl:
//   P̂ = Cw · iσ ĥ / ((1 − i m Hw)(1 + iσ τc)(1 + iσ τf)),   m² = (N² − σ²) (k² + l²) / σ²
// Here Cw is the air's vapour rising per metre lifted, Hw the vapour's scale height, τc and τf the times to condense
// and to fall, and N the moist air's buoyancy frequency. The model is worked out at about 20 km, on flat grids each
// centred on a patch of the planet, with January's and July's winds there, blended between neighbouring patches. A
// rain event's added rain over the rain falling then gives a factor; dividing by that factor's mean over about
// 100 km moves the foundation's rain rather than making more.
//
// Tried on the real Earth (scripts/measure-ground.ts): with the climate's monthly mean winds, which are not the winds
// that bring the rain, it made the ground's colours match the photograph worse in nine of fourteen places, at every
// strength tried. So the planet's ground does not use it yet; it is kept for when the climate says which winds bring
// its rain.
import { T, faceCells, faceDir, cellA, cellB, faceOf, faceAB, colOf, rowOf, type V3 } from './cube.ts';
import { fft2, waveIndex } from './fft.ts';
import { readerOf, readAt, read, type GroundSource } from './ground.ts';

/**
 * The rain model's settings (D278): the moist air's buoyancy frequency (1/s), the vapour's scale height (m), the times
 * to condense and to fall (s), the share of the air's vapour density that rising condenses (Cw over the saturated
 * vapour's density), the share of the time it rains, how much stronger the rain-bearing wind is than the month's mean
 * wind at the ground, the least share of a rain event's rain that still falls on a lee slope, the reach of the mean
 * the rain is held to (m, a Gaussian's spread), and the most and least a place's rain may be of the rain round it.
 */
export const RAIN = { N: 0.006, Hw: 2500, tauC: 1000, tauF: 1000, cw: 0.6, wet: 0.1, wind: 1.5, floor: 0.2, spread: 100_000, most: 8, least: 0.05, height: 0 };

/** The density of water vapour at saturation (kg/m³) at a temperature (°C; Bolton 1980 over water). */
const vapourDensity = (t: number) => (611.2 * Math.exp((17.67 * t) / (t + 243.5))) / (461.5 * (t + 273.15));

/** A planet's land heights on the cube at a coarser level: each cell the mean of `factor` × `factor` cells of the relief, the sea's as 0. */
export interface CoarseRelief { N: number; data: Float32Array }
export function coarseRelief(m: { N: number; data: ArrayLike<number> }, factor: number): CoarseRelief {
  const N = m.N / factor, out = new Float32Array(6 * N * N), inv = 1 / (factor * factor);
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let s = 0;
    for (let b = 0; b < factor; b++) {
      const row = (f * m.N + j * factor + b) * m.N + i * factor;
      for (let a = 0; a < factor; a++) s += Math.max(0, m.data[row + a]);
    }
    out[(f * N + j) * N + i] = s * inv;
  }
  return { N, data: out };
}
const abAt: [number, number] = [0, 0];
/** The coarse relief at a direction (bilinear within its face). */
function coarseAt(c: CoarseRelief, p: ArrayLike<number>): number {
  const f = faceOf(p);
  faceAB(f, p, abAt);
  const N = c.N, x = Math.max(0, Math.min(N - 1, colOf(abAt[0], N))), y = Math.max(0, Math.min(N - 1, rowOf(abAt[1], N)));
  const x0 = Math.min(N - 2, Math.floor(x)), y0 = Math.min(N - 2, Math.floor(y)), tx = x - x0, ty = y - y0, d = c.data, k = (f * N + y0) * N + x0;
  return (d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + N] * (1 - tx) + d[k + N + 1] * tx) * ty;
}

/** Each coarse cell of one face's rain over the rain round it (row by row), in January's winds and in July's. */
export interface MountainRain { face: number; N: number; jan: Float32Array; jul: Float32Array }

/** Points along a flat grid's side, and coarse cells between the centres of neighbouring grids. */
const GRID = 256, BLOCK = 64;

/**
 * How the mountains of face `face` move its rain (Smith and Barstad 2004; see the file's head), in each season's wind:
 * per coarse cell, the factor its rain is multiplied by (about 1 averaged over 100 km).
 */
export function mountainRain(src: GroundSource, coarse: CoarseRelief, face: number): MountainRain {
  const N = coarse.N, R = src.radiusKm * 1000, d = ((Math.PI / 2) * R) / N, W = GRID;
  const K = Math.max(1, Math.round(N / BLOCK)), B = N / K;
  const acc = [new Float64Array(N * N), new Float64Array(N * N)], wsum = new Float64Array(N * N);
  const reader = readerOf(src.meshLevel), n = reader.mesh.n;
  const hRe = new Float64Array(W * W), hIm = new Float64Array(W * W), re = new Float64Array(W * W), im = new Float64Array(W * W);
  const F = new Float64Array(W * W), ratio = new Float32Array(W * W), h0 = new Float64Array(W * W);
  // Each cell's direction, once.
  const dir = new Float32Array(3 * N * N), p: V3 = [0, 0, 0], c: V3 = [0, 0, 0];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { faceDir(face, cellA(i, N), cellB(j, N), p); dir.set(p, 3 * (j * N + i)); }
  // The Gaussian the rain is held to, by wavenumber: exp(−s²|k|²/2).
  const gauss = new Float64Array(W * W), dk = (2 * Math.PI) / (W * d);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const k = waveIndex(i, W) * dk, l = waveIndex(j, W) * dk;
    gauss[j * W + i] = Math.exp(-0.5 * RAIN.spread * RAIN.spread * (k * k + l * l));
  }
  const N2 = RAIN.N * RAIN.N;
  for (let wy = 0; wy < K; wy++) for (let wx = 0; wx < K; wx++) {
    const cx = (wx + 0.5) * B - 0.5, cy = (wy + 0.5) * B - 0.5;
    faceDir(face, cellA(cx, N), cellB(cy, N), c);
    // East and north at the grid's centre; the grid's points x eastward and y northward of it (on its tangent plane).
    const lat = Math.asin(Math.max(-1, Math.min(1, c[2]))), lon = Math.atan2(c[1], c[0]);
    const ex = -Math.sin(lon), ey = Math.cos(lon), ez = 0;
    const nx = -Math.sin(lat) * Math.cos(lon), ny = -Math.sin(lat) * Math.sin(lon), nz = Math.cos(lat);
    for (let j = 0; j < W; j++) {
      const y = ((j - W / 2 + 0.5) * d) / R;
      for (let i = 0; i < W; i++) {
        const x = ((i - W / 2 + 0.5) * d) / R;
        const qx = c[0] + x * ex + y * nx, qy = c[1] + x * ey + y * ny, qz = c[2] + x * ez + y * nz, l = Math.hypot(qx, qy, qz);
        p[0] = qx / l; p[1] = qy / l; p[2] = qz / l;
        hRe[j * W + i] = coarseAt(coarse, p); hIm[j * W + i] = 0;
      }
    }
    h0.set(hRe);
    fft2(hRe, hIm, W);
    readAt(reader, c);
    const spread = (s: number) => {
      // Into the face's cells round this grid's centre, weighted down to nothing at the centres beside it.
      const j0 = Math.max(0, Math.ceil(cy - B)), j1 = Math.min(N - 1, Math.floor(cy + B)), i0 = Math.max(0, Math.ceil(cx - B)), i1 = Math.min(N - 1, Math.floor(cx + B));
      for (let gj = j0; gj <= j1; gj++) for (let gi = i0; gi <= i1; gi++) {
        const wt = (1 - Math.abs(gi - cx) / B) * (1 - Math.abs(gj - cy) / B);
        if (!(wt > 0)) continue;
        const o = 3 * (gj * N + gi), px = dir[o], py = dir[o + 1], pz = dir[o + 2];
        const dot = px * c[0] + py * c[1] + pz * c[2];
        const fi = (((px * ex + py * ey + pz * ez) / dot) * R) / d + W / 2 - 0.5, fj = (((px * nx + py * ny + pz * nz) / dot) * R) / d + W / 2 - 0.5;
        const a0 = Math.max(0, Math.min(W - 2, Math.floor(fi))), b0 = Math.max(0, Math.min(W - 2, Math.floor(fj)));
        const ta = Math.max(0, Math.min(1, fi - a0)), tb = Math.max(0, Math.min(1, fj - b0)), q = b0 * W + a0;
        const r = (ratio[q] * (1 - ta) + ratio[q + 1] * ta) * (1 - tb) + (ratio[q + W] * (1 - ta) + ratio[q + W + 1] * ta) * tb;
        acc[s][gj * N + gi] += wt * r;
        if (s === 0) wsum[gj * N + gi] += wt;
      }
    };
    if (RAIN.height > 0) {
      // (Tried: rain rising with height above the ground round about, whatever the wind: exp(γ (h − mean h)), held to its mean.)
      for (let q = 0; q < W * W; q++) { re[q] = hRe[q] * gauss[q]; im[q] = hIm[q] * gauss[q]; }
      fft2(re, im, W, true);
      for (let q = 0; q < W * W; q++) { F[q] = Math.exp((RAIN.height * (h0[q] - re[q])) / 1000); re[q] = F[q]; im[q] = 0; }
      fft2(re, im, W);
      for (let q = 0; q < W * W; q++) { re[q] *= gauss[q]; im[q] *= gauss[q]; }
      fft2(re, im, W, true);
      for (let q = 0; q < W * W; q++) ratio[q] = Math.max(RAIN.least, Math.min(RAIN.most, F[q] / Math.max(1e-6, re[q])));
      for (let s = 0; s < 2; s++) spread(s);
      continue;
    }
    for (let s = 0; s < 2; s++) {
      const wind = s ? src.windJul : src.windJan, month = s ? 6 : 0;
      let u = 0, v = 0;
      for (let k = 0; k < reader.count; k++) { u += reader.w[k] * wind[2 * reader.idx[k]]; v += reader.w[k] * wind[2 * reader.idx[k] + 1]; }
      u *= RAIN.wind; v *= RAIN.wind;
      const t = read(reader, src.temp, month, n), pm = Math.max(0, read(reader, src.precip, month, n));
      const cw = RAIN.cw * vapourDensity(Math.max(-40, Math.min(40, t)));
      // (A rain event's rain, kg m⁻² s⁻¹: the month's over the share of its time it rains.)
      const pInf = Math.max(1e-6, pm / (RAIN.wet * src.monthDays * 86_400));
      for (let j = 0; j < W; j++) {
        const l = waveIndex(j, W) * dk;
        for (let i = 0; i < W; i++) {
          const k = waveIndex(i, W) * dk, sg = u * k + v * l, q = j * W + i;
          if (sg === 0) { re[q] = 0; im[q] = 0; continue; }
          const kk = k * k + l * l, m2 = ((N2 - sg * sg) / (sg * sg)) * kk;
          // (1 − i m Hw): m real (waves rising) or i·μ (dying away with height).
          let ar = 1, ai = 0;
          if (m2 >= 0) ai = -Math.sign(sg) * Math.sqrt(m2) * RAIN.Hw; else ar = 1 + Math.sqrt(-m2) * RAIN.Hw;
          // × (1 + iσ τc)(1 + iσ τf)
          const bc = sg * RAIN.tauC, bf = sg * RAIN.tauF;
          const pr = 1 - bc * bf, pi = bc + bf;
          const dr = ar * pr - ai * pi, di = ar * pi + ai * pr;
          // Cw iσ ĥ / D
          const nr = -cw * sg * hIm[q], ni = cw * sg * hRe[q], dd = dr * dr + di * di;
          re[q] = (nr * dr + ni * di) / dd; im[q] = (ni * dr - nr * di) / dd;
        }
      }
      fft2(re, im, W, true);
      // The factor on a rain event's rain, then held to its mean round about.
      for (let q = 0; q < W * W; q++) { F[q] = Math.max(RAIN.floor, 1 + re[q] / pInf); re[q] = F[q]; im[q] = 0; }
      fft2(re, im, W);
      for (let q = 0; q < W * W; q++) { re[q] *= gauss[q]; im[q] *= gauss[q]; }
      fft2(re, im, W, true);
      for (let q = 0; q < W * W; q++) ratio[q] = Math.max(RAIN.least, Math.min(RAIN.most, F[q] / Math.max(1e-6, re[q])));
      spread(s);
    }
  }
  const jan = new Float32Array(N * N), jul = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) { const w = wsum[k] || 1; jan[k] = acc[0][k] / w; jul[k] = acc[1][k] / w; }
  return { face, N, jan, jul };
}


/** A tile's share of the rain over its face's mountains: coarse cells from (x0, y0), `w` × `h` of them. */
export interface RainPatch { N: number; x0: number; y0: number; w: number; h: number; jan: Float32Array; jul: Float32Array }

/** The coarse cells of a face's rain a tile reads (its own and one round them). */
export function rainPatch(rain: MountainRain, level: number, x: number, y: number): RainPatch {
  const N = rain.N, factor = faceCells(level) / N, span = T / factor;
  const x0 = Math.max(0, x * span - 1), y0 = Math.max(0, y * span - 1), x1 = Math.min(N - 1, (x + 1) * span), y1 = Math.min(N - 1, (y + 1) * span);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, jan = new Float32Array(w * h), jul = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { jan[j * w + i] = rain.jan[(y0 + j) * N + x0 + i]; jul[j * w + i] = rain.jul[(y0 + j) * N + x0 + i]; }
  return { N, x0, y0, w, h, jan, jul };
}
