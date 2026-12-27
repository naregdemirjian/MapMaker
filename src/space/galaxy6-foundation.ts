// Look 6 of the galaxies (D3009; docs/research/galaxy-look/PLAN.md, section 2, A): the foundation. From a design's numbers
// (galaxy6-settings.ts) and its courses (galaxy6-courses.ts) the broad plan of a galaxy, 1,024 cells a side: how much gas
// lies where, how strongly it is stirred, how far the arms draw it to their lanes; the sheets it lies in; where stars may
// be born; the old light's plan. Plain arithmetic, for a worker; the graphics card makes the galaxy out of it
// (galaxy6-make.ts). From the study's kit: make5.composition, make6.middle, make7.composition7, make8.sheets, light8.
import { every, keep, keptFields, near, several, soften } from './galaxy6-fields.ts';
import { SPIN } from './galaxy6-flow.ts';
import { small6, takenIn } from './galaxy6-light.ts';
import { nearLine, placesOf, type Places, sideOf, sideways, smooth } from './galaxy6-lines.ts';
import { pn, uni } from './galaxy6-lots.ts';
import { wander, type Course6 } from './galaxy6-courses.ts';
import { bornBy, knotsOf, type Region6, scatteredOf } from './galaxy6-regions.ts';
import { ringsLaid } from './galaxy6-rings.ts';
import { EXT, RADIUS, type Make6 } from './galaxy6-settings.ts';

/** Cells a side of the foundation (a draft's has fewer); of the slow field that bends the flows. */
export const GROUND = 1024, BENDS = 512;
export interface Foundation6 {
  /** Four numbers a cell each. plan: gas (Suns a square parsec), how strongly it is stirred, how far the arms draw it (x, y, units). */
  plan: Float32Array;
  /** The middle and the depth of the cold gas's sheet, then of the diffuse gas's (units). */
  sheet: Float32Array;
  /** The radius with its ragged rim; how cold the gas is (1: in threads); how freely stars are born; how unevenly gas is lifted. */
  more: Float32Array;
  /** The old light's wave on the arms; how unevenly far the rim reaches; the mottling of the stars of middle age; the rings' old light (D3023). */
  lights: Float32Array;
  /** Two numbers a cell, BENDS a side: how the places are bent at which the flows are looked up (units). */
  bends: Float32Array;
  /** (Only with rings, D3023) How many stars are born in them (1: as on the ridge of one of the Milky Way's arms). */
  born?: Float32Array;
}

/** The mean round each ring, smoothed (`w`: how many rings), as a function of the radius; `per` rings a unit. */
function rings(a: Float32Array, R: Float32Array, per: number, w: number): (r: number) => number {
  const m = Math.ceil(30 * per), s = new Float64Array(m), c = new Float64Array(m), o = new Float64Array(m), r = Math.ceil(4 * w);
  for (let i = 0; i < a.length; i++) { const b = Math.floor((R[i] - 1e-4) * per); s[b] += a[i]; c[b]++; }
  // (of few cells some rings hold none: as the ring within, those at the middle as the first that holds one)
  const first = c.findIndex((n) => n > 0); for (let b = first; b < m; b++) s[b] = c[b] || b / per > EXT ? s[b] / (c[b] || 1) : s[b - 1]; for (let b = 0; b < first; b++) s[b] = s[first];
  for (let b = 0; b < m; b++) { let t = 0, q = 0; for (let k = -r; k <= r; k++) { const f = Math.exp(-0.5 * (k / w) ** 2); t += f * s[Math.min(Math.max(b + k, 0), m - 1)]; q += f; } o[b] = t / q; }
  return (x) => { const u = Math.min(Math.max(x * per - 0.5, 0), m - 1.001), b = Math.floor(u); return o[b] + (o[b + 1] - o[b]) * (u - b); };
}

/** What of a foundation hangs on the lot and a few fixed numbers alone, and so is kept (galaxy6-fields.ts, `keep`): the cells' places and radii; the places pushed about, as by great eddies. */
const cellsOf = (N: number): readonly [Float32Array, Float32Array, Float32Array, Float32Array] => keep(N, `cells ${N}`, () => {
  const X = new Float32Array(N * N), Y = new Float32Array(N * N), R = new Float32Array(N * N), D = (2 * EXT) / N;
  for (let j = 0, c = 0; j < N; j++) for (let i = 0; i < N; i++, c++) { const x = (i + 0.5) * D - EXT, y = (j + 0.5) * D - EXT; X[c] = x; Y[c] = y; R[c] = Math.sqrt(x * x + y * y) + 1e-4; }
  return [X, Y, R, placesOf(X, Y).box] as const;
});
const pushedOf = (N: number, lot: number, wander: number): readonly [Float32Array, Float32Array, Float32Array] => keep(N, `pushed ${N} ${lot} ${wander}`, () => {
  const [X, Y] = cellsOf(N), eddies = every(3.4, 0.25, 6), [ex, ey] = keptFields(N, lot + 11, eddies, eddies), x = X.map((v, c) => v + wander * ex[c]), y = Y.map((v, c) => v + wander * ey[c]);
  return [x, y, placesOf(x, y).box] as const;
});

/** What a line holds between two of its points; a second line's share laid over a first one's. */
const on = (a: Float64Array, i: number, t: number): number => a[i] + (a[i + 1] - a[i]) * t;
const add = (a: Float32Array, c: number, v: number): void => { a[c] = Math.max(a[c], v) * 0.6 + (a[c] + v) * 0.4; };
/** How far out a cell lies in the disc of gas, which is lopsided. (A lopsided disc has its own middle; what lies about the bar and where the arms begin goes by the galaxy's.) */
function farOut(s: Make6, N: number, slow: Float32Array): (c: number) => number {
  const g = s.gas, [X, Y, R] = cellsOf(N), cl = Math.cos(g.lopAt), sl = Math.sin(g.lopAt), [gx, gy] = g.at, aside = gx !== 0 || gy !== 0;
  return (c) => { let x = X[c], y = Y[c], r = R[c]; if (aside) { x -= gx; y -= gy; r = Math.sqrt(x * x + y * y) + 1e-4; } return r / (1 + (g.lop * (x * cl + y * sl)) / r + 0.05 * slow[c]); };
}
/**
 * (D3030) What of a foundation takes long and hangs on nothing else of it. Each can be worked out beside the others, by a
 * worker of its own, and is given to the rest (galaxy6-view-work.ts, `askGround`): a finished galaxy's, a million cells, is
 * there in half the time, the same to the last bit. The longest first.
 */
export const GROUND_PARTS = {
  /** The gas the arms gather, and how far they draw it to their lanes. It does not follow the courses to the letter: the places are pushed about a little, as by great eddies. */
  arms(s: Make6, courses: readonly Course6[], N: number): Float32Array[] {
    const g = s.gas, [wx, wy, box] = pushedOf(N, s.lot * 1000, g.wander), pushed: Places = { x: wx, y: wy, box }, Sg = new Float32Array(N * N), DX = new Float32Array(N * N), DY = new Float32Array(N * N);
    for (const k of courses) {
      const [nx, ny] = sideways(k.x, k.y, k.n), w = k.wide;
      for (let i = 0; i < k.n; i++) if (nx[i] * k.x[i] + ny[i] * k.y[i] < 0) { nx[i] = -nx[i]; ny[i] = -ny[i]; }          // outward
      nearLine(k.x, k.y, k.n, Math.min(5, Math.max(7 * g.laneFall * w, 1.2)), pushed, (c, i, t, d) => {
        const px = wx[c], py = wy[c], qx = on(k.x, i, t), qy = on(k.y, i, t), off = g.laneOff * w;
        // a sharp rise on the side the gas comes in from (the lane), a slow fall behind it
        const u = (px * px + py * py >= qx * qx + qy * qy ? d : -d) + off, v = on(k.gas, i, t);
        if (v > 0) add(Sg, c, v * (u < 0 ? Math.exp(-0.5 * (u / (g.laneIn + 0.06 * w)) ** 2) : g.laneShare * Math.exp(-u / (0.2 * g.laneFall * w)) + (1 - g.laneShare) * Math.exp(-u / (g.laneFall * w))));
        if (d > 2) return;
        // the arms' own flow draws gas to that inner edge, never past it
        const ax = on(nx, i, t), ay = on(ny, i, t), e = (px - qx) * ax + (py - qy) * ay + off, side = e < 0 ? 0 : 1, a = -e * g.laneC[side] * on(k.lane, i, t) * Math.exp(-Math.abs(e) / (g.laneW[side] * (0.6 + 0.5 * w)));
        DX[c] += a * ax; DY[c] += a * ay;
      });
    }
    return [Sg, DX, DY];
  },
  /** The old light's map; the slow field that makes the disc uneven, and how unevenly gas is lifted. */
  light(s: Make6, courses: readonly Course6[], N: number): Float32Array[] {
    const n2 = N * N, lot = s.lot * 1000, cells = N / (2 * EXT), l = s.light, [X, Y, R, box] = cellsOf(N), still: Places = { x: X, y: Y, box }, So = new Float32Array(n2), map = new Float32Array(n2 * 4);
    for (const k of courses) nearLine(k.x, k.y, k.n, Math.min(5, 4 * k.wideOld), still, (c, i, t, d) => add(So, c, on(k.old, i, t) * Math.exp(-0.5 * (d / k.wideOld) ** 2)));
    const [slow, uneven] = keptFields(N, lot + 91, near(12), several([0.6, 14], [0.2, 5])), [mottle, patch] = keptFields(N, lot + 301, several([0.7, 1.6], [0.6, 0.5], [0.4, 0.15]), several([0.75, 0.9], [0.66, 0.35])), far = farOut(s, N, slow);
    // The old stars' weak wave on the arms, against its own ring; the mottling of those of middle age, no finer than their layer is deep.
    const wave = soften(So, N, 0.3 * cells), young = soften(So, N, 0.25 * cells);
    for (let c = 0; c < n2; c++) {
      const w = Math.fround(far(c)), out = smooth((l.armOut[0] - w) / l.armOut[1]); wave[c] = 1 + l.arm * Math.min(wave[c] * out, 1.4);
      young[c] = Math.exp(-w / (l.midLength * s.scale) + l.mottleOwn * mottle[c]) * smooth((23 - w) / 14) * (1 + l.midArm * Math.min(young[c] * out, 1.4));
    }
    const ringWave = rings(wave, R, 20, 5), ringYoung = rings(young, R, 20, 5); for (let c = 0; c < n2; c++) young[c] /= Math.max(ringYoung(R[c]), 1e-9);
    const mot = soften(young, N, l.mottleSoft * cells), ca = Math.cos(l.ragAt), sa = Math.sin(l.ragAt);
    for (let c = 0, o = 0; c < n2; c++, o += 4) { const r = R[c]; map[o] = wave[c] / Math.max(ringWave(r), 1e-6); map[o + 1] = (0.8 * (X[c] * ca + Y[c] * sa)) / r + uneven[c]; map[o + 2] = mot[c]; }
    return [map, slow, patch];
  },
  /** The lanes on the bar (how much gas, how they draw it), and the dust that spirals into the heart. */
  inner(s: Make6, _: readonly Course6[], N: number): Array<Float32Array | null> {
    const [X, Y, , box] = cellsOf(N), [much, dx, dy] = s.gas.barGas > 0 ? barLanes(s, { x: X, y: Y, box }) : [null, null, null];
    return [much, dx, dy, s.gas.heart > 0 ? heart(s, N)[0] : null];
  },
  /** The gas's sheets, and how deep they are; how the stirring wanders. */
  sheets(s: Make6, _: readonly Course6[], N: number): Float32Array[] {
    const n2 = N * N, lot = s.lot * 1000, own = s.sheet, [, , R] = cellsOf(N), map = new Float32Array(n2 * 4), deep = new Float32Array(n2);
    const [stir, deeper] = keptFields(N, lot + 64, near(2), near(1.5)), [a, b] = keptFields(N, lot + 81, several([0.88, 1.5], [0.45, 0.6], [0.15, 0.25]), several([0.88, 1.2], [0.45, 0.5], [0.15, 0.22]));
    let depth = 0; for (let c = 0; c < n2; c++) depth += deep[c] = Math.exp(own.vary * deeper[c]); depth /= n2;
    for (let c = 0, o = 0; c < n2; c++, o += 4) { const up = 1 + own.flare * smooth((R[c] - 8) / 8), h = deep[c] / depth; map[o] = own.heave * up * a[c]; map[o + 1] = own.cold * up * h; map[o + 2] = own.heave * up * (0.5 * a[c] + 0.87 * b[c]); map[o + 3] = own.warm * up * h; }
    return [map, stir];
  },
  /** The long shades between the arms. */
  shade(s: Make6, _: readonly Course6[], N: number): Float32Array[] { const [X, Y, , box] = cellsOf(N); return [shades(s, { x: X, y: Y, box })[0]]; },
};
export type GroundPart = keyof typeof GROUND_PARTS;
export type GroundParts = Record<GroundPart, ReadonlyArray<Float32Array | null>>;

/** `N`: cells a side (a draft's fewer: the same fields, their finest waves left out). `given`: parts worked out before (their numbers are changed; a map of theirs that would only come back as it is may be empty). */
export function foundation6(s: Make6, courses: readonly Course6[], N = GROUND, given: Partial<GroundParts> = {}): Foundation6 {
  const n2 = N * N, g = s.gas, lot = s.lot * 1000, hR = s.scale, half = s.bar.half, cb = Math.cos(s.bar.angle), sb = Math.sin(s.bar.angle), f32 = (): Float32Array => new Float32Array(n2), part = (name: GroundPart): Float32Array[] => (given[name] ?? GROUND_PARTS[name](s, courses, N)) as Float32Array[];
  const plan = new Float32Array(n2 * 4), more = new Float32Array(n2 * 4), [X, Y, R, box] = cellsOf(N), still: Places = { x: X, y: Y, box }, [Sg, DX, DY] = part('arms'), [lights, slow, patch] = part('light'), [sheet, stir] = part('sheets');

  // The disc's gas: lopsided, its rim ragged, thinning out before the map ends; in complexes, here rich, there nearly empty.
  const [rag, lumps] = keptFields(N, lot + 92, several([1, 3], [0.15, 1]), near(4)), [cloud, inner] = keptFields(N, lot + 401, several([0.8, 1.8], [0.6, 0.7]), several([1, 1.5], [0.7, 0.5]));
  const Rw = f32(), Rr = f32(), sig = f32(), [shade] = part('shade'), aside = g.at[0] !== 0 || g.at[1] !== 0, Ri = aside ? f32() : Rr, far = farOut(s, N, slow);
  let sum = 0, many = 0;
  for (let c = 0; c < n2; c++) {
    const r = R[c], w = far(c), q = w * (1 + g.rimRag * rag[c]); if (aside) Ri[c] = r * (1 + g.rimRag * rag[c]); Rw[c] = w; Rr[c] = q;
    const v = Math.exp(-w / (1.8 * hR) + g.lumps * lumps[c]) * smooth((g.edge[0] - q) / g.edge[1]) * (g.floor * (1 - g.bay * Math.exp(-((r / (0.95 * half)) ** 4))) + g.gain * Sg[c]);
    if (r > 7.5 && r < 8.5) { sum += v; many++; }
    sig[c] = v;
  }
  const k0 = (g.atSun * many) / sum, k1 = (1 / 1.8 - 1 / g.reach) / hR;
  for (let c = 0; c < n2; c++) {
    const r = R[c], xb = cb * X[c] + sb * Y[c], yb = -sb * X[c] + cb * Y[c];
    let v = sig[c] * k0; if (g.ring > 0) v += g.ring * Math.exp(-0.5 * ((Math.sqrt(xb * xb + (yb / 0.8) ** 2) - g.ringR) / g.ringW) ** 2);
    v *= Math.exp((Math.min(Rw[c], 22) - 8) * k1 + g.cloud * cloud[c] - 0.5 * g.cloud ** 2) * smooth((g.rim[0] - Math.max(Rr[c], Rw[c])) / g.rim[1]) * smooth((19 - r) / 3) * shade[c];
    // the bar has swept its own path clean
    if (g.barClear > 0) v *= 1 - g.barClear * Math.exp(-((xb / (0.95 * half)) ** 4) - (yb / (g.barClearW * half)) ** 2);
    sig[c] = v;
  }
  const [much, dx, dy, dust] = part('inner') as Array<Float32Array | null>;
  if (much && dx && dy) for (let c = 0; c < n2; c++) { sig[c] += much[c]; DX[c] += dx[c]; DY[c] += dy[c]; }
  if (dust) for (let c = 0; c < n2; c++) sig[c] += dust[c];

  const [wx, wy, pushedBox] = g.shells > 0 ? pushedOf(N, lot, g.wander) : [X, Y, box], blown = g.shells > 0 ? shells(s, { x: wx, y: wy, box: pushedBox }, sig) : null, rim = blown?.rim;

  // How strongly it is stirred: more by the arms and in the inner disc, less toward the rim, wandering.
  const smoothGas = soften(sig, N, 0.16 * (N / (2 * EXT))), ringGas = rings(smoothGas, R, 4, 2), t = s.births;
  for (let c = 0; c < n2; c++) {
    const r = R[c], o = c * 4;
    plan[o] = sig[c]; plan[o + 1] = Math.min(Math.max((g.stir + g.stirArm * Math.min(Sg[c], 1) + g.stirWander * stir[c]) * (1 - 0.35 * smooth((r - 8) / 8)), 0.2), 1.4); plan[o + 2] = DX[c]; plan[o + 3] = DY[c];
    more[o] = Rr[c];
    // cold and dense enough to stand in threads: the arms, the spurs, the inner disc; between the arms most is diffuse
    more[o + 1] = Math.max(smooth((smoothGas[c] / Math.max(ringGas(r), 1e-6) - s.warm.coldAt[0]) / s.warm.coldAt[1]), 1 - smooth((r - g.inner[0]) / g.inner[1]));
    // stars are born in the arms, few between them, none in a ring round the bar, whose edge is a ragged ramp
    more[o + 2] = smooth((t.out - Rr[c]) / t.fade) * smooth((Ri[c] - t.from + 0.5 * t.fromW) / t.fromW) ** 2 * (t.apart[0] + Sg[c] / (t.apart[1] + Sg[c])) * Math.exp(t.rag * inner[c] * smooth((7 - r) / 4)) * (rim ? 1 + 3 * rim[c] : 1);
    more[o + 3] = Math.exp(s.lifted.patch * patch[c] - 0.5 * s.lifted.patch ** 2);
  }
  if (t.born[2] < 1) elsewhere(s, plan, more, Rr, blown?.left ?? null);
  // (last of all, so that everything else is as it is without them)
  if (s.faded) for (let c = 0; c < n2; c++) plan[c * 4] *= s.faded;
  const born = s.rings?.length ? ringsLaid(s, still, { plan, more, lights }) : undefined;
  return { plan, sheet, more, lights, bends: bendsOf(s), ...(born ? { born } : {}) };
}
/**
 * The great shells of a galaxy that hardly turns (D3020): the young of some ten million years ago have blown the gas about
 * them away, hundreds of parsecs wide; it is piled up in the rims, more on one side, and there the next stars are born.
 * Nothing shears them apart, so they are what gives such a galaxy its shape. `sig` is changed; back comes where the rims are.
 */
const SHELLS = 11;
interface Shell { a: number; x: number; y: number; flat: number; lie: number; side: number; much: number; /** How thin and whole its rim is (those of a small galaxy's burst). */ fine: number }
function shellsOf(s: Make6): Shell[] {
  const few = s.births.regions ?? 0, out: Shell[] = [];
  if (few < 1) for (let i = 0; i < SHELLS; i++) {
    const u = (k: number): number => uni(i, 0, k, s.lot * 1000 + 95);
    // (few great ones, more small ones; spread over the disc, not in its very middle)
    const a = 1.1 * (1 - 0.84 * u(0)) ** -0.62, r = 1.5 + 9.5 * Math.sqrt((i + u(1)) / SHELLS), way = 2.39996 * i + 6.2832 * uni(0, 0, 2, s.lot * 1000 + 95) + 0.9 * u(3);
    out.push({ a, x: s.gas.at[0] + r * Math.cos(way), y: s.gas.at[1] + r * Math.sin(way), flat: 0.7 + 0.3 * u(4), lie: 3.1416 * u(5), side: 6.2832 * u(6), much: s.gas.shells * (0.6 + 0.4 * u(7)) * (1 - few), fine: 0 });
  }
  if (few > 0) {
    // (D3024: a small galaxy's few regions have blown them, each several, one through another, and lie by their rims; those of a burst in the middle reach far out past its stars)
    const middle = smooth(1.6 * s.births.born[0]), by = (list: readonly Region6[], kind: number, of: ReadonlyArray<readonly [number, number]>, share: number, fine: number): void => { if (share > 0) of.forEach(([n, size], i) => {
      const u = (k: number): number => uni(i, kind, k, s.lot * 1000 + 95), r = list[n], a = size * (0.8 + 0.45 * u(0)), way = 2.39996 * i + 6.2832 * uni(0, kind, 2, s.lot * 1000 + 95) + 0.9 * u(3), far = a * (0.5 + 0.45 * u(1));
      out.push({ a, x: r.x + far * Math.cos(way), y: r.y + far * Math.sin(way), flat: 0.62 + 0.38 * u(4), lie: 3.1416 * u(5), side: 6.2832 * u(6), much: s.gas.shells * (0.7 + 0.3 * u(7)) * few * share, fine });
    }); }, c = s.births.core, wide = scatteredOf(s);
    by(knotsOf(s), 1, [[0, 1.55 * c], [1, 1.15 * c], [0, 0.95 * c], [1, 0.7 * c], [0, 0.6 * c], [2, 0.75 * c], [3, 0.7 * c], [1, 0.42 * c], [0, 0.36 * c]], middle, few);
    by(wide, 2, [[0, 2.4], [1, 1.9], [0, 1.4], [2, 1.7], [3, 1.6], [1, 1.1], [4, 1.5], [5, 1.3], [2, 0.9]], 1 - middle, 0);
  }
  return out;
}
/** What they do to the gas (`sig` is changed): where their rims are; and (small galaxies) how much gas they leave of what was there, for what is laid later. */
function shells(s: Make6, p: Places, sig: Float32Array): { rim: Float32Array; left: Float32Array | null } {
  const N = sideOf(sig), D = (2 * EXT) / N, rim = new Float32Array(N * N), [torn, thick] = keptFields(N, s.lot * 1000 + 404, several([0.8, 3], [0.5, 1.3], [0.2, 0.6]), near(2)), left = s.births.regions ? new Float32Array(N * N).fill(1) : null;
  for (const { a, x, y, flat, lie, side, much, fine } of shellsOf(s)) {
    const c0 = Math.cos(lie), s0 = Math.sin(lie), far = 1.9 * a, [i0, i1, j0, j1] = [x - far, x + far, y - far, y + far].map((v) => Math.min(Math.max(Math.round((v + EXT) / D), 0), N));
    for (let j = j0; j < j1; j++) for (let k = i0; k < i1; k++) {
      const c = j * N + k, dx = p.x[c] - x, dy = p.y[c] - y, v = dx * c0 + dy * s0, w = (dy * c0 - dx * s0) / flat, q = (Math.sqrt(v * v + w * w) / a) * (1 + 0.17 * torn[c]); if (q > 1.6) continue;
      const wide = (0.12 * (1 + 0.4 * thick[c]) + 0.03) * (1 - 0.6 * fine), up = Math.exp(-0.5 * ((q - 1) / wide) ** 2) * smooth(0.55 + 0.25 * fine + 0.6 * Math.cos(Math.atan2(dy, dx) - side) + 0.5 * thick[c]) * smooth(0.45 + 0.35 * fine + 0.9 * torn[c]) * (1 + fine), hollow = 1 - smooth((q - 0.62) / 0.4);          // (torn into patches: whole, a rim was a dark stroke, D3022)
      sig[c] *= (1 - 0.88 * much * hollow) * (1 + 2.6 * much * up); rim[c] = Math.max(rim[c] * (1 - much * hollow), much * up); if (left) left[c] *= (1 - 0.88 * much * hollow) * (1 + 2.6 * much * up);
    }
  }
  return { rim, left };
}
/**
 * Stars born elsewhere than on the arms (the studio's dial, D918; here D3020): crowded in the middle, or scattered over
 * the disc in clumps, drawn out along its long way. Each has the share the shape gives it, whatever gas lies there. (D3024:
 * in a small galaxy both are its few unequal regions, over what little is born all along its body. `left`: how much gas its shells leave.)
 */
function elsewhere(s: Make6, plan: Float32Array, more: Float32Array, Rr: Float32Array, left: Float32Array | null): void {
  const b = s.births, N = sideOf(Rr), [X, Y, R] = cellsOf(N), [clump, torn] = keptFields(N, s.lot * 1000 + 402, several([1, 1.6], [0.5, 0.6]), several([0.35, 0.3], [0.7, 0.7])), [gx, gy] = s.gas.at, c0 = Math.cos(b.axis[0]), s0 = Math.sin(b.axis[0]), all = [0, 0, 0];
  const heap = new Float32Array(N * N), wide = new Float32Array(N * N), blaze = s.gas.blaze ?? 0, taken = s.gas.taken ?? 0, small = small6(s.unit), few = b.regions ?? 0, knots = small > 0 && few < 1 ? keptFields(N, s.lot * 1000 + 403, near(3), near(3))[0] : null;
  const inner = few > 0 ? bornBy(knotsOf(s)) : null, outer = few > 0 ? bornBy(scatteredOf(s)) : null, edges = few > 0 ? keptFields(N, s.lot * 1000 + 405, several([0.8, 1.6], [0.6, 0.6]), near(2))[0] : null, cb = Math.cos(s.bar.angle), sb = Math.sin(s.bar.angle), B = Math.max(s.light.barLong * s.bar.half, 3);
  for (let c = 0; c < N * N; c++) {
    // (a burst feeds on gas that has gathered there)
    const q = (R[c] / b.core) * (1 + 0.15 * torn[c]), in_ = Math.exp(-1.9 * q + (knots ? (7.5 * knots[c] - 4) * small : 0)); if (blaze > 0) plan[c * 4] *= 1 - 0.9 * blaze * (1 - Math.exp(-((q / (2 + 0.4 * few + 2.5 * (1 - small) * takenIn(s.unit))) ** 2)));
    plan[c * 4] += 50 * b.born[0] * (1 - 0.8 * taken) * Math.exp(-((q / 1.4) ** 2)) * Math.exp((0.6 + 0.8 * (blaze + taken)) * torn[c]) * (left ? left[c] : 1);
    const x = X[c] - gx, y = Y[c] - gy, u = x * c0 + y * s0, v = (y * c0 - x * s0) / b.axis[1];
    heap[c] = in_; wide[c] = Math.exp(-Math.sqrt(u * u + v * v) / b.far + 1.1 * clump[c]) * smooth((b.out - Rr[c]) / b.fade);
    if (inner && outer && edges) {
      const ub = X[c] * cb + Y[c] * sb, vb = Y[c] * cb - X[c] * sb, near = 0.2 * Math.exp((-1.9 * Math.hypot(ub, vb / 0.5)) / b.core) + inner(X[c], Y[c], edges[c]), far = (0.03 * Math.exp(-Math.sqrt(u * u + v * v) / b.far + 1.1 * clump[c]) + 0.1 * Math.exp(-0.5 * ((ub / (0.8 * B)) ** 2 + (vb / (0.3 * B)) ** 2)) + outer(X[c], Y[c], edges[c])) * smooth((b.out - Rr[c]) / b.fade);
      heap[c] = heap[c] ** (1 - few) * near ** few; wide[c] = wide[c] ** (1 - few) * (far * Math.exp(0.5 * clump[c])) ** few;
    }
    const gas = plan[c * 4] ** b.power; all[0] += gas * heap[c]; all[1] += gas * wide[c]; all[2] += gas * more[c * 4 + 2];
  }
  const k = b.born.map((v, i) => (all[i] > 0 ? (v * all[2]) / all[i] : 0)); if (!(all[2] > 0)) { k[0] = b.born[0]; k[1] = b.born[1]; }
  const bits = b.born[2] * (1 - 0.7 * few * Math.min(s.gas.shells, 1));
  for (let c = 0; c < N * N; c++) more[c * 4 + 2] = k[0] * heap[c] + k[1] * wide[c] + bits * more[c * 4 + 2];
}
/** How the places are bent at which the flows are looked up. */
const bendsOf = (s: Make6): Float32Array => keep(BENDS, `bends ${s.lot} ${s.bend}`, () => {
  const bends = new Float32Array(BENDS * BENDS * 2);
  for (let j = 0, c = 0; j < BENDS; j++) for (let i = 0; i < BENDS; i++, c += 2) { const x = ((i + 0.5) / BENDS) * 2 * EXT - EXT, y = ((j + 0.5) / BENDS) * 2 * EXT - EXT; bends[c] = s.bend * pn(x / 1.7 + 3.3, y / 1.7 + 6.1, 0.5, s.lot + 910); bends[c + 1] = s.bend * pn((x + 8.8) / 1.7 + 3.3, (y - 13.3) / 1.7 + 6.1, 0.5, s.lot + 911); }
  return [bends] as const;
})[0];

/** Broad long shades between the arms and in to the bar, by lot: where gas lies thicker along the turning, with no star birth to show for it. (A factor; every ring keeps its gas, only shared out anew.) */
const shades = (s: Make6, p: Places): readonly [Float32Array] => { const g = s.gas, N = sideOf(p.x); return keep(N, `shades ${N} ${s.lot} ${[g.swirl, g.swirls, ...g.swirlPitch, ...g.swirlWide]}`, () => [shaded(s, p)] as const); };
function shaded(s: Make6, p: Places): Float32Array {
  const out = new Float32Array(p.x.length).fill(1), lot = s.lot * 1000 + 720; if (!(s.gas.swirl > 0)) return out;
  for (let k = 0; k < s.gas.swirls; k++) {
    const U = (m: number, a: number, b: number): number => a + (b - a) * uni(k, m, 0, lot), m = 80, L = U(2, 5, 14), ds = L / m, pit = ((s.gas.swirlPitch[0] - s.gas.swirlPitch[1] * [4, 5, 6, 7].reduce((t, i) => t + Math.log(uni(k, i, 0, lot)), 0)) * Math.PI) / 180, w1 = wander(m, 0.2 * m, k, 1, lot), w2 = wander(m, 0.15 * m, k, 2, lot), x = new Float64Array(m), y = new Float64Array(m), w = new Float64Array(m), wide = new Float64Array(m), strong = U(3, 0.5, 1.2), broad = U(8, ...s.gas.swirlWide);
    for (let i = 0, r = U(0, 1.3, 6.5), th = U(1, 0, 2 * Math.PI); i < m; i++) {
      const u = i / (m - 1), q = pit + 0.16 * w1[i]; r += Math.sin(q) * ds; th -= SPIN * (Math.cos(q) / r) * ds; x[i] = r * Math.cos(th); y[i] = r * Math.sin(th);
      w[i] = smooth(u / 0.35) * smooth((1 - u) / 0.45) * Math.min(Math.max(1 + 0.5 * w2[i], 0.1), 2) * strong; wide[i] = broad * (0.6 + 0.1 * r);
    }
    nearLine(x, y, m, 2, p, (c, i, t, d) => { const h = wide[i] + (wide[i + 1] - wide[i]) * t; out[c] += s.gas.swirl * (w[i] + (w[i + 1] - w[i]) * t) * Math.exp(-0.5 * (d / h) ** 2); });
  }
  const [, , R] = cellsOf(sideOf(p.x));
  for (let c = 0; c < out.length; c++) out[c] = 1 + (out[c] - 1) * smooth((R[c] - 0.8) / 1.2) * (1 - smooth((R[c] - 7.5) / 3.5));
  const ring = rings(out, R, 10, 4); for (let c = 0; c < out.length; c++) out[c] /= ring(R[c]);
  return out;
}

/** The two dust lanes on the bar's leading edges: a broad swell of gas, swept to a line by the bar's own flow. What lies about the bar it has swept in there, and to the ring: the bays beside it hold little (`bay`, D3018), and that in torn threads on their way in (D3019). (Gas, and how far it is drawn.) */
const barLanes = (s: Make6, p: Places): readonly [Float32Array, Float32Array, Float32Array] => {
  const g = s.gas, N = sideOf(p.x);
  return keep(N, `bar ${N} ${s.lot} ${[s.bar.half, s.bar.angle, g.barReach, g.barTurn, g.barWide, g.barGas, g.barPull, g.barSweep, g.bayThreads, g.bayGas, g.bayWide]}`, () => { const a = [0, 1, 2].map(() => new Float32Array(N * N)) as [Float32Array, Float32Array, Float32Array]; lanesLaid(s, p, ...a); return a; });
};
function lanesLaid(s: Make6, p: Places, sig: Float32Array, DX: Float32Array, DY: Float32Array): void {
  const g = s.gas, m = 100, half = s.bar.half, c0 = Math.cos(s.bar.angle), s0 = Math.sin(s.bar.angle), lot = s.lot * 1000 + 730, k = half / 4.5;
  for (const side of [1, -1]) {
    const x = new Float64Array(m), y = new Float64Array(m), w = new Float64Array(m), h = new Float64Array(m), much = new Float64Array(m), loose = new Float64Array(m), bow = wander(m, 0.15 * m, side, 0, lot), un = wander(m, 0.1125 * m, side, 1, lot), fine = wander(m, 0.03 * m, side, 2, lot), knots = wander(m, 0.055 * m, side, 3, lot), broad = wander(m, 0.05 * m, side, 4, lot);
    for (let i = 0, turned = 0; i < m; i++) {
      const dt = (g.barReach - 0.07) / (m - 1), t = 0.07 + dt * i, a = side * t * half, b = SPIN * side * half * (side > 0 ? 0.16 : 0.11) * Math.sin(Math.PI * Math.min(t, 1)) ** 0.8 * (1 - 0.35 * t) + k * (0.1 * bow[i] + 0.035 * fine[i]);
      // (at the bar's end a lane turns over into the arm that trails from there, and thins out in it)
      turned -= (SPIN * smooth((t - 0.92) / 0.3) * dt) / (t * Math.tan((g.barTurn * Math.PI) / 180)); const ct = Math.cos(turned), st = Math.sin(turned), u = ct * a - st * b, v = st * a + ct * b;
      x[i] = c0 * u - s0 * v; y[i] = s0 * u + c0 * v; w[i] = smooth((t - 0.07) / 0.15) * smooth((g.barReach - t) / 0.45) * Math.min(Math.max(0.95 + 0.2 * un[i], 0.65), 1.2);          // (neither side without its lane)
      // broad and loose where the gas comes in, narrow further in; in knots, and torn between them
      loose[i] = smooth((t - 0.6) / 0.6); h[i] = g.barWide * Math.exp(0.35 * broad[i]) * (1 + 1.4 * loose[i]); much[i] = Math.exp(0.4 * knots[i] - 0.08) / (1 + 0.8 * loose[i]);
    }
    const [nx, ny] = sideways(x, y, m);
    nearLine(x, y, m, 1.6, p, (c, i, t, d) => {
      const q = w[i] + (w[i + 1] - w[i]) * t, ax = nx[i] + (nx[i + 1] - nx[i]) * t, ay = ny[i] + (ny[i + 1] - ny[i]) * t, off = (p.x[c] - x[i] - (x[i + 1] - x[i]) * t) * ax + (p.y[c] - y[i] - (y[i + 1] - y[i]) * t) * ay;
      const on = (v: Float64Array): number => v[i] + (v[i + 1] - v[i]) * t;
      sig[c] += g.barGas * on(much) * Math.exp(-0.5 * (d / on(h)) ** 2) * q * q;          // gas only where the flow gathers it: no blunt horn at the heart
      const a = -off * g.barPull * (1 - 0.8 * on(loose)) * Math.min(q, 1) * Math.exp(-d / g.barSweep); DX[c] += a * ax; DY[c] += a * ay;
    });
    // threads of gas on their way into the lane, from its trailing side: carried inward first where they have reached it, so they lean outward
    for (let f = 0; f < 13; f++) {
      const U = (j: number): number => uni(f, j, side + 3, lot + 1), i0 = Math.floor(m * (0.14 + (0.68 * (f + U(0))) / 13)), n = 24, long = k * (0.5 + 1.4 * U(1) ** 2), lean = 0.6 + 0.6 * U(2), X = new Float64Array(n), Y = new Float64Array(n), strong = g.barGas * w[i0] * (0.12 + 0.4 * U(3) ** 1.5), wide = k * (0.045 + 0.05 * U(4)), way = wander(n, 0.16 * n, f, side + 3, lot + 2);
      const tx = x[i0 + 3] - x[i0 - 3], ty = y[i0 + 3] - y[i0 - 3], tl = Math.hypot(tx, ty);
      for (let j = 0, px = x[i0], py = y[i0]; j < n; j++) { X[j] = px; Y[j] = py; const a = lean * (1.25 - (0.7 * j) / n) + 0.4 * way[j], c = Math.cos(a) / tl, e = (SPIN * Math.sin(a)) / tl; px += ((tx * c + ty * e) * long) / n; py += ((ty * c - tx * e) * long) / n; }
      nearLine(X, Y, n, 0.6, p, (c, i, t, d) => { const u = (i + t) / (n - 1); sig[c] += strong * Math.min(Math.max(1 + 0.5 * way[i], 0.2), 1.8) * (1 - u) ** 0.8 * Math.exp(-0.5 * (d / (wide * (1 + 1.2 * u))) ** 2); });
    }
    // threads in the bay behind this half of the bar: gas on its way round the bar, from the ring by the bar's other end, ever closer, into the lane
    for (let f = 0; f < g.bayThreads; f++) {
      const U = (j: number): number => uni(f, j, side + 7, lot + 5), n = 48, th0 = -0.12 + 0.75 * U(0) ** 1.3, long = 0.6 + 2 * U(1), a1 = 0.3 + 0.62 * U(2), pitch = Math.tan(((5 + 19 * U(3)) * Math.PI) / 180), X = new Float64Array(n), Y = new Float64Array(n), T = new Float64Array(n);
      const way = wander(n, 0.16 * n, f, side + 7, lot + 6), fine = wander(n, 0.05 * n, f, side + 9, lot + 6), knots = wander(n, 0.09 * n, f, side + 11, lot + 6), strong = g.bayGas * (0.2 + 1.3 * U(4) ** 2.2), wide = k * g.bayWide * (0.6 + 1.6 * U(5) ** 2);
      for (let j = 0; j < n; j++) {
        const th = th0 + (long * j) / (n - 1), a = T[j] = a1 * Math.exp(pitch * (th - th0)) + 0.035 * way[j] + 0.01 * fine[j], u = side * a * Math.cos(th), v = -SPIN * side * a * (0.72 + 0.16 * Math.min(a, 1.2)) * Math.sin(th);
        X[j] = half * (c0 * u - s0 * v); Y[j] = half * (s0 * u + c0 * v);
      }
      nearLine(X, Y, n, 0.6, p, (c, i, t, d) => {
        const u = (i + t) / (n - 1), much = Math.min(Math.max(0.75 + 0.7 * knots[i], 0), 2) * smooth(u / 0.25) * smooth((1 - u) / 0.4) * smooth((1.08 - T[i]) / 0.2); if (!(much > 0)) return;
        sig[c] += strong * much * Math.exp(-0.5 * (d / (wide * (1 + 0.35 * fine[i] * fine[i]))) ** 2);
      });
    }
  }
}

/** Faint dust spiralling into the heart: several thin ragged courses by lot, not a wave of one length. */
const heart = (s: Make6, N: number): readonly [Float32Array] => { const g = s.gas; return keep(N, `heart ${N} ${s.lot} ${[g.heart, g.heartPitch, g.heartR, g.atSun]}`, () => [heartLaid(s, N)] as const); };
function heartLaid(s: Make6, N: number): Float32Array {
  const sig = new Float32Array(N * N), [X, Y, R] = cellsOf(N), g = s.gas, lot = s.lot * 1000 + 740, e = every(3.2, 0.15, 3), [wx, wy] = keptFields(N, s.lot * 1000 + 21, e, e), t = Math.tan((g.heartPitch * Math.PI) / 180);
  const ways = Array.from({ length: 7 }, (_, k) => { const u = (m: number): number => uni(k, m, 0, lot), p = t * (0.7 + 0.8 * u(1)); return { ph: 2 * Math.PI * u(0), p, wide: 0.05 + 0.07 * u(2), from: 0.25 + 0.5 * u(3), to: 2.5 + 3 * u(4), much: 0.5 + u(5), sin: Math.sin(Math.atan(p)) }; });
  for (let c = 0; c < sig.length; c++) {
    if (R[c] > 8) continue;
    const x = X[c] + 0.25 * wx[c], y = Y[c] + 0.25 * wy[c], r = Math.hypot(x, y) + 1e-3, th = Math.atan2(y, x), ln = Math.log(r / 0.3); let v = 0;
    for (const w of ways) { const u = (th - w.ph + (SPIN * ln) / w.p) / (2 * Math.PI), d = ((u - Math.round(u)) * 2 * Math.PI * r * w.sin) / (w.wide * (0.5 + r / 3)); if (d * d < 40) v += w.much * Math.exp(-0.5 * d * d) * smooth((r - w.from) / 0.5) * smooth((w.to - r) / 2); }
    sig[c] = g.heart * v * Math.exp(-R[c] / g.heartR) * g.atSun;
  }
  return sig;
}
