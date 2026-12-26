// (Step 7, D1186) The sky of a place in a galaxy of the user's own, in seconds: sky-maker.ts, which made the app's own
// sky in ten minutes, asks every dot of it 168 times on its way outward what stands there. Here the same galaxy, the
// same clouds and the same laws are asked far less often:
//   - what changes only over the galaxy's plane (its old stars, its young ones, its thin gas, how high its layer
//     stands) is worked out once, as a map of the plane (`plane`);
//   - the light and the thin dust along a line of sight change softly over the sky: they are summed in 30 shells about
//     the eye for every fourth dot (`node`) and drawn between them;
//   - only what is as fine as a dot is asked at every dot: the clouds, the thin dust's unevenness, the pink clouds;
//   - the stars that stand alone are drawn from the same shells, dot by dot (how many, and which, by a lot of the dot's
//     own: so the sky is the same whoever makes which part of it).
// Light and stars come out as the slow maker's (test/globe-sky-place.test.ts). The galaxy is the user's: its arms, rings,
// patches, bar and bent edge stand where its map draws them. A galaxy of another size is worked out as if it were as wide
// as ours (`S`: how many times ours it is): its light and dust go by the way through them, its stars by their true distance.
import { DUST_COLOUR, GLOW_UNIT, KNOT_THIN, Sky, glowByte, milkyWayAxes, ourGalaxy, skyColour, starMapLight, starsPerPc3, type SkyCompanion, type SkyGalaxy, type SkyPlace, type SkyShape, type V3 } from './sky-maker.ts';
import { hash3, lotOf } from './sky-noise.ts';
import { cornerFactor, type Strand } from '../space/galaxy-arms.ts';
import type { GalaxyArm, GalaxyModel } from '../space/legacy/galaxy-v1.ts';
import type { StudioModel } from '../space/galaxy-shape.ts';
import { pushAt } from '../space/galaxy-ride.ts';
import { ringLightAt } from '../space/galaxy-ring-light.ts';
import { raggedLight, raggedNumbers, scatteredAt, RAG_SMOOTH } from '../space/galaxy-ragged.ts';
import { smoothLight, smoothParams } from '../space/galaxy-smooth.ts';
import { faintGains } from '../space/galaxy-around.ts';
import { warpZ } from '../space/galaxy-side.ts';

const RAD = Math.PI / 180, TAU = 2 * Math.PI, KPC_LY = 3261.56;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sech2 = (u: number): number => { const c = Math.exp(-2 * Math.abs(u)), q = 1 + c; return (4 * c) / (q * q); };

/** What a sky is made from: a galaxy as its map draws it, and a place in it (plain numbers, for a worker). */
export interface PlaceJob {
  model: GalaxyModel;
  /** Its arms as they are drawn (galaxy-picture.ts `paintedArms`), and its own lot. */
  arms: Array<GalaxyArm & Partial<Strand>>; seed: number;
  /** The real Milky Way: its bar, bulge and disc as our own sky has them, and its neighbours. */
  ours: boolean;
  /** The place (light-years about the galaxy's middle, its map's axes). */
  at: V3;
}

// ---------------------------------------------------------------- the user's galaxy, as the maker reads one
/** A galaxy map's galaxy and a place in it for the maker, in kiloparsecs of a galaxy as wide as ours; `S`: how many times ours it is wide. */
export function placeIn(job: PlaceJob): { g: SkyGalaxy; p: SkyPlace; S: number } {
  const m = job.model as StudioModel, S = m.radiusLy / 60000, U = KPC_LY * S, at = job.at.map((v) => v / U) as V3, g = ourGalaxy(), lot = lotOf(job.seed * 7919 + 13);
  const b = m.bulge / U / 1.1, disc = clamp(m.disc / U / 2.6, 0.5, 1.8), bar = m.bar ? m.bar.half / U / 4.5 : 0;
  g.companions = companionsOf(job, g.companions, S);
  if (!job.ours) {
    g.seed = 20261224 + job.seed * 131;
    // (Our disc's length against that its map has: the same share of every galaxy's. Its arms are drawn as bright farther out.)
    g.disc.length *= disc; g.disc.thickLength *= disc; g.disc.end = 15.5; g.young.length *= 1.15 * disc; g.dust.length *= disc;
    g.bulge = m.bar ? { ...g.bulge, axes: [bar, 0.62 * clamp(m.bar.width / U / 1.3, 0.5, 1.6), 0.46 * clamp(b, 0.6, 1.6)], angle: Math.PI - m.bar.angle * RAD } : { ...g.bulge, axes: [0.8 * b, 0.8 * b, 0.55 * b] };
    g.dust.hole = m.bar ? 2.9 * bar : 0.9 * b; g.dust.wavesLot = 1000 * lot();
    const turns = job.arms.reduce((t, a) => t + a.weight, 0);
    if (turns > 0) g.arms.pitch = clamp((job.arms.reduce((t, a) => t + a.pitch * a.weight, 0) / turns) * RAD, 3 * RAD, 45 * RAD);
  }
  g.shape = shapeOf(job, U, b, bar);
  // (A small galaxy holds little dust before its light, a great one more.)
  const dusty = clamp(S, 0.25, 1.6) * g.shape.dust;
  g.dust.clouds *= dusty; g.dust.thin *= clamp(S, 0.25, 1.6); g.dust.crowds = 0.8;
  g.pink.count = job.arms.length || m.rings?.length || m.ragged ? Math.round(g.pink.count * g.shape.disc) : 0;
  return { g, S, p: { at, axes: milkyWayAxes(), bubble: 0.1, belt: null, lean: null, known: null, limit: 10 } };
}

/** The neighbours in the sky: the real Milky Way's four, seen from the place; one of the user's own galaxies, the little ones the user has put round it. */
function companionsOf(job: PlaceJob, real: SkyCompanion[], S: number): SkyCompanion[] {
  const at = job.at.map((v) => v / KPC_LY) as V3, seen = (p: V3): { to: V3; d: number } => { const v: V3 = [p[0] - at[0], p[1] - at[1], p[2] - at[2]], d = Math.hypot(...v); return { d, to: [v[0] / d, v[1] / d, v[2] / d] }; };
  if (job.ours) return real.map((c, i) => {
    const far = [50, 62, 780, 850][i], where = (d: V3): V3 => [far * d[0] - 8.2, far * d[1], far * d[2]], { to, d } = seen(where(c.to));
    return { ...c, to, along: seen(where(c.along)).to, size: Math.min(0.6, (c.size * far) / d), mag: c.mag + 5 * Math.log10(d / far) };
  });
  return ((job.model as StudioModel).little ?? []).flatMap((l, i) => {
    const { to, d } = seen([l.x / KPC_LY, l.y / KPC_LY, l.z / KPC_LY]), s = l.s / KPC_LY, lot = lotOf(l.seed + 5);
    if (d < 2.5 * s) return [];
    // (As bright for its width as the Large Magellanic Cloud, and by its own light on the map.)
    const light = 0.2126 * l.col[0] + 0.7152 * l.col[1] + 0.0722 * l.col[2], M = -18.1 - 5 * Math.log10(s / 1.8) - 2.5 * Math.log10(Math.max(light, 0.01) / 0.45), a = TAU * lot(), side: V3 = Math.abs(to[2]) < 0.9 ? [-to[1], to[0], 0] : [1, 0, 0];
    return [{ to, along: [to[0] + 0.1 * (side[0] * Math.cos(a) - to[2] * Math.sin(a) * to[0]), to[1] + 0.1 * (side[1] * Math.cos(a) - to[2] * Math.sin(a) * to[1]), to[2] + 0.1 * (side[2] * Math.cos(a) + (1 - to[2] * to[2]) * Math.sin(a))] as V3,
      size: Math.min(0.6, Math.atan(s / d)), flat: 0.55 + 0.4 * lot(), mag: M + 5 * Math.log10(d * 100), teff: l.ragged ? 6800 : 5000, kind: l.ragged ? 'cloud' as const : 'disc' as const, seed: 100 + i }];
  });
}

/** Where the galaxy's map has its arms, rings, patches and body, for the maker. */
function shapeOf(job: PlaceJob, U: number, bulge: number, bar: number): SkyShape {
  const m = job.model as StudioModel, R = m.radiusLy, S = R / 60000, sp = m.smooth, rings = m.rings?.length ? m.rings : null, rg = m.ragged, warp = m.side?.warp ?? 0, gains = m.around ? faintGains(m.around.faint, sp ? sp.disc : 1) : { disc: 1, middle: 1 };
  const arms = job.arms.map((a) => {
    const tan = Math.tan(a.pitch * RAD), end = (b: number) => (a.rRef / U) * Math.exp(-(b - a.betaRef) * RAD * tan), r0 = end(a.to + 25), r1 = end(a.from - 25), ws = Math.max((0.51 * a.width) / U, 0.12);
    return { a, ln: Math.log(a.rRef / U), tan, cos: Math.cos(a.pitch * RAD), least: 0.8 * Math.min(r0, r1) - 3.5 * ws, most: 1.25 * Math.max(r0, r1) + 3.5 * ws, ws };
  });
  // (Each arm pushed about as the map's picture does, that nothing is a perfect spiral: read off a coarse grid.)
  const n = 160, half = 21, push = m.ride ? new Float32Array(n * n * 2) : null;
  if (push) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = pushAt(m, ((2 * i) / (n - 1) - 1) * half * U, ((2 * j) / (n - 1) - 1) * half * U); push[2 * (j * n + i)] = p[0] / U; push[2 * (j * n + i) + 1] = p[1] / U; }
  const inner = bar ? 3.6 * bar : 2.4 * bulge * 0.83, rn = rg ? raggedNumbers(rg, R, m.disc) : null, rl = rg ? raggedLight(rg, R, m.disc) : null;
  const shape: SkyShape = {
    body: null, disc: (sp ? sp.disc : 1) * gains.disc, dust: sp ? Math.min(1, sp.dust) : 1, inner: bar ? [2.2 * bar, 3.6 * bar] : [0.4 * bulge, 1.4 * bulge],
    lift: warp > 0 ? (x, y) => warpZ(warp, R, x * U, y * U) / U : null,
    arms: (x0, y0, _, out) => {
      let x = x0, y = y0;
      if (push) {
        const u = clamp(((x / half + 1) / 2) * (n - 1), 0, n - 1.001), v = clamp(((y / half + 1) / 2) * (n - 1), 0, n - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = 2 * (j * n + i), l = k + 2 * n;
        x += (push[k] * (1 - fu) + push[k + 2] * fu) * (1 - fv) + (push[l] * (1 - fu) + push[l + 2] * fu) * fv; y += (push[k + 1] * (1 - fu) + push[k + 3] * fu) * (1 - fv) + (push[l + 1] * (1 - fu) + push[l + 3] * fu) * fv;
      }
      const r = Math.max(Math.sqrt(x * x + y * y), 1e-3), ln = Math.log(r), beta = (Math.PI - Math.atan2(y, x)) / RAD;
      let star = 0, gas = 0, main = 0;
      for (const q of arms) {
        if (r < q.least || r > q.most) continue;
        // (Which turn of the arm is nearest at this distance, and how far off its middle line is: outward of it over 0.)
        const a = q.a, near = beta + 360 * Math.round((a.betaRef - (ln - q.ln) / (q.tan * RAD) - beta) / 360);
        if (near < a.from - 25 || near > a.to + 25) continue;
        const d = r * (ln - q.ln + (near - a.betaRef) * RAD * q.tan - (a.angular ? Math.log(cornerFactor(a as Strand, near)) : 0)) * q.cos;
        if (Math.abs(d) > 3.5 * q.ws) continue;
        const w = a.weight * smooth(a.from - 25, a.from + 45, near) * (1 - smooth(a.to - 50, a.to + 25, near)), wg = 0.75 * q.ws, dg = d + 0.28 * q.ws, s = w * Math.exp((-0.5 * d * d) / (q.ws * q.ws));
        star += s; main += s; gas += w * Math.exp((-0.5 * dg * dg) / (wg * wg));
      }
      const from = smooth(0.55 * inner, 1.7 * inner, r);
      star = Math.min(1.2, star) * from; main = Math.min(1.2, main) * from; gas = Math.min(1.2, gas) * from;
      if (rings) { const l = ringLightAt(rings, x * U, y * U); star += l.young; gas += 0.7 * l.young; main += l.old; }
      if (rn && rl) {
        // (A ragged galaxy's young stars lie scattered or crowd in its middle, and its old ones off it: written as an arm's that many.)
        const ly = Math.hypot(x0, y0) * U, rb = ly / rn.share[3], more = (10.4 / RAG_SMOOTH) * (rl.scattered * scatteredAt(rn, x * U, y * U) + rl.burst * Math.exp(-rb * rb));
        star = star * rn.share[2] + Math.pow((more * Math.exp((ly / U - 8.2) / 4.4)) / 3.2, 2 / 3); gas = gas * rn.share[2] + 0.5 * Math.min(1.5, star);
        const ox = x0 * U - rn.old[0], oy = y0 * U - rn.old[1], c = rn.young[3], s = rn.young[4], k = Math.exp((ly - Math.hypot(ox * c + oy * s, (-ox * s + oy * c) / rn.old[3])) * rn.old[2]);
        main = (Math.min(k, 6) * (1 + 0.8 * main) - 1) / 0.8;
      }
      out[0] = star; out[1] = gas; out[2] = main;
    },
  };
  if (sp) {
    // A smooth body in the bulge's place: its shape the map's, its stars as many as our bulge has, and those of the disc it lacks.
    const q = smoothParams(sp, m.bulge / U, R / U, 1), th = m.bar ? Math.PI - m.bar.angle * RAD : 0, c = Math.cos(th), s = Math.sin(th), far = q.mid2[2] * 1.02;
    let sum = 0;
    for (let i = 0; i < 400; i++) { const a = far * Math.pow(1e-4, 1 - i / 400), b = far * Math.pow(1e-4, 1 - (i + 1) / 400), r = 0.5 * (a + b); sum += 4 * Math.PI * r * r * (b - a) * smoothLight(q, r * q.axes[0], 0, 0) * q.axes[0] * q.axes[1] * q.axes[2]; }
    const k = (gains.middle * (284 * bulge ** 2 + 792 * (1 - sp.disc))) / Math.max(sum, 1e-9);
    shape.body = (x, y, z) => k * smoothLight(q, x * c + y * s, -x * s + y * c, z);
  }
  return shape;
}

// ---------------------------------------------------------------- the quick maker
/** The shells about the eye: how many, the first one's near side and the last one's far side (kpc), how many steps each is summed in, and what is kept of each: its light (red, green, blue), its young stars' light, its dust. */
const K = 30, FROM = 0.008, TO = 40, SUB = 3, CH = 5, RATIO = Math.pow(TO / FROM, 1 / K);
/** Every how many dots a line of sight is summed; how many dots the plane's map has a side, and half its side (kpc). */
const NODE = 4, MAP = 1024, HALF = 19.5;
/** The blocks a sky is worked out in (dots a side): the calm ones at half its fineness. */
const BLOCK = 32;
/** A cubic parsec's light along a kiloparsec (a steradian). */
const UNIT = 1e5;
// (What is left of light after an optical depth, from a table: it is asked some hundred times a dot.)
const EN = 4096, EMOST = 24, LEFT = Float32Array.from({ length: EN + 2 }, (_, i) => Math.exp((-i * EMOST) / EN));
const left = (x: number): number => { if (x >= EMOST) return 0; const u = (x * EN) / EMOST, i = u | 0; return LEFT[i] + (LEFT[i + 1] - LEFT[i]) * (u - i); };
/** The young share of the stars by their own light (sky-maker.ts LF_YOUNG), and the temperatures: a hot star's, an old dwarf's. */
const YOUNG = [1, 1, 1, 1, 0.95, 0.9, 0.72, 0.5, 0.45, 0.3, 0.08, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const HOT = [38000, 35000, 31000, 26500, 22000, 17500, 13500, 10300, 8900, 7700, 6750, 6150, 5700, 5200, 4650, 4250, 3950, 3750, 3550, 3350, 3200];
const table = (t: readonly number[], M: number): number => { const u = clamp(M + 7, 0, 19.999), i = u | 0; return t[i] + (t[i + 1] - t[i]) * (u - i); };
/** How many stars a cubic parsec holds that are brighter than a magnitude of their own (quarters from -9), old and young. */
const UP_TO = ((): { old: Float64Array; young: Float64Array } => {
  const old = new Float64Array(98), young = new Float64Array(98);
  for (let i = 0; i < 97; i++) { const M = -9 + i / 4 + 0.125, f = M >= -7 && M < 12.9 ? starsPerPc3(M) * 0.25 * 0.8 : 0, y = table(YOUNG, M); old[i + 1] = old[i] + f * (1 - y); young[i + 1] = young[i] + f * y; }
  return { old, young };
})();
/** The light of a galaxy's middle: of cool giants (4,000 K) and dwarfs like the Sun (5,800 K), 62 to 38, as bright as white. */
const GOLD = ((a: V3, b: V3): V3 => a.map((c, i) => 0.62 * c + 0.38 * b[i]) as V3)(skyColour(4000), skyColour(5800));
const THIN_ARMS = 2, THIN_OUT = 4.3, FLARE = 0.16, DUST_HIGH = 1.1, KNOT = 27, SHEETS = 13, SHEET_FROM = 0.04, SHEET_RATIO = 1.6;

/** A piece of a sky: its light as the picture's bytes (RGBA, `glowByte`), and its stars as they are kept (`STAR_BYTES` each, read by `starPoints`). */
export interface SkyPiece { rgba: Uint8Array; stars: Uint8Array }
/** What the first look over a sky found: how much of its light is shown, and down to which magnitude its stars stand alone. */
export interface Look { shown: number; limit: number; bright: number }

export class PlaceSky extends Sky {
  readonly S: number;
  /** The plane's map: the old stars and their crowds, the young stars, the thin gas, how high the layer stands. */
  private plane: Float32Array;
  private edges = new Float64Array(K + 1); private mid = new Float64Array(K);
  private at0 = new Float64Array(K * SUB); private ds = new Float64Array(K * SUB);
  private top: number; private ends: number;
  private look: Look = { shown: 1, limit: 10, bright: 0 };

  constructor(job: PlaceJob, place = placeIn(job)) {
    super(place.g, place.p);
    this.S = place.S;
    const g = this.g, d = g.disc, n = MAP, m = (this.plane = new Float32Array(n * n * 4));
    // (A smooth galaxy's body stands far higher than a disc.)
    this.top = g.shape?.body ? 22 : 3.6; this.ends = g.shape?.body ? 22 : d.end + 4;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * 2 * HALF - HALF, y = ((j + 0.5) / n) * 2 * HALF - HALF, R = Math.sqrt(x * x + y * y), k = 4 * (j * n + i);
      if (R > d.end + 4) continue;
      const lay = this.layerAt(x, y), edge = R > d.end ? Math.exp(-(R - d.end) / 0.9) : 1;
      m[k] = (g.shape?.disc ?? 1) * edge * (1 - 0.75 * Math.exp(-Math.pow(R / 2.3, 4))) * Math.exp(-(R - 8.2) / d.length) * this.oldCrowd(x, y, R);
      m[k + 1] = this.youngBase(x, y, lay, R);
      m[k + 2] = this.gasAt(x, y, R, g.dust.thinLength, THIN_ARMS * g.dust.inArms, THIN_OUT);
      m[k + 3] = lay;
    }
    for (let k = 0; k <= K; k++) this.edges[k] = FROM * Math.pow(RATIO, k);
    for (let k = 0; k < K; k++) this.mid[k] = Math.sqrt(this.edges[k] * this.edges[k + 1]);
    for (let i = 0; i < K * SUB; i++) { const a = FROM * Math.pow(RATIO, i / SUB), b = FROM * Math.pow(RATIO, (i + 1) / SUB); this.at0[i] = 0.5 * (a + b); this.ds[i] = b - a; }
    // (The middle's old stars, giants and dwarfs together, are golden, as the galaxy's map has them. Ours, seen from where we are, keeps the colour fitted to it through its dust: D1051.)
    const p = this.p.at, near = job.ours ? 1 - smooth(2.5, 7, Math.hypot(p[0], p[1], p[2])) : 1;
    this.colBulge = this.colBulge.map((c, i) => c + (GOLD[i] - c) * near) as V3;
    this.look = this.firstLook();
    this.p.limit = this.look.limit;
  }

  /** The light and the thin dust in each shell toward a direction (the galaxy's axes), for dots `texel` wide. */
  private node(dx: number, dy: number, dz: number, texel: number, out: Float32Array, at: number): void {
    const g = this.g, o = this.p.at, map = this.plane, n = MAP, k0 = n / (2 * HALF), { at0, ds, top, ends } = this, d = g.disc, dust = g.dust, w = this.wYoung, rough = g.young.rough, hy = g.young.height, bub = this.p.bubble;
    const cs = this.colOld, ci = this.colInner, cb = this.colBulge, ct = this.colThick, uo = this.lightOld * UNIT * this.S, uy = this.lightYoung * UNIT * this.S, far = g.shape?.body ? 30 : 7;
    for (let q = 0; q < K * CH; q++) out[at + q] = 0;
    for (let i = 0; i < K * SUB; i++) {
      const s = at0[i], px = o[0] + dx * s, py = o[1] + dy * s, pz = o[2] + dz * s;
      if ((pz > top && dz > 0) || (pz < -top && dz < 0)) break;
      const R = Math.sqrt(px * px + py * py);
      if (R > ends && px * dx + py * dy > 0) break;
      const to = at + CH * ((i / SUB) | 0), u = (px + HALF) * k0 - 0.5, v = (py + HALF) * k0 - 0.5, iu = Math.floor(u), iv = Math.floor(v);
      let old = 0, base = 0, gas = 0, lay = 0, thick = 0;
      if (iu >= 0 && iv >= 0 && iu < n - 1 && iv < n - 1) {
        const fu = u - iu, fv = v - iv, a = 4 * (iv * n + iu), b = a + 4 * n, w0 = (1 - fu) * (1 - fv), w1 = fu * (1 - fv), w2 = (1 - fu) * fv, w3 = fu * fv;
        old = map[a] * w0 + map[a + 4] * w1 + map[b] * w2 + map[b + 4] * w3; base = map[a + 1] * w0 + map[a + 5] * w1 + map[b + 1] * w2 + map[b + 5] * w3;
        gas = map[a + 2] * w0 + map[a + 6] * w1 + map[b + 2] * w2 + map[b + 6] * w3; lay = map[a + 3] * w0 + map[a + 7] * w1 + map[b + 3] * w2 + map[b + 7] * w3;
        thick = old * d.thickShare * sech2((pz - lay) / d.thickHeight);
        old *= sech2((pz - lay) / (d.height * (R > 8.2 ? 1 + FLARE * (R - 8.2) : 1)));
      }
      const zl = pz - lay;
      let young = 0;
      if (base > 1e-4) {
        const e = sech2(zl / hy) * base;
        if (e > 1e-4) {
          // (The young stars' crowds, as many sizes of them as a dot shows: `youngAt`.)
          const sizes = clamp(Math.log2(0.6 / (2.2 * s * texel)) + 1, 0, 5), f = 1 / 0.6;
          let qx = px * f + 11.3, qy = py * f + 5.7, qz = pz * f * 2.2 + 3.1, a = 1, sum = 0, vv = 0;
          for (let k = 0; k < sizes; k++) {
            const wk = Math.min(1, sizes - k);
            sum += a * wk * w(qx, qy, qz); vv += a * a * wk * wk;
            const rx = 2.03 * (0.8 * qy + 0.6 * qz) + 1.7, ry = 2.03 * (-0.8 * qx + 0.36 * qy - 0.48 * qz) + 9.2, rz = 2.03 * (-0.6 * qx - 0.48 * qy + 0.64 * qz) + 4.4;
            qx = rx; qy = ry; qz = rz; a *= 0.72;
          }
          young = vv > 0 ? e * Math.min(Math.exp((rough * sum) / CROWDS - (0.5 * rough * rough * vv) / (CROWDS * CROWDS)), 9) : e;
        }
      }
      const h = DUST_HIGH * dust.height * (R < 8.2 ? 0.55 + 0.45 * (R / 8.2) : 1 + 0.06 * (R - 8.2));
      let rho = 0;
      if (zl < 7 * h && zl > -7 * h) {
        rho = gas * dust.thin * sech2(zl / h);
        if (R < 0.9 && dust.clouds > 0) rho += KNOT_THIN * KNOT * Math.exp(-(R * R) / 0.07) * Math.exp((-pz * pz) / 0.0032);
        if (s < 4 * bub) rho *= 1 - Math.exp(-(s * s) / (bub * bub));
      }
      const bulge = R < far ? this.bulgeAt(px, py, pz) : 0, inner = clamp((8.2 - R) / 5.5, 0, 1), lo = uo * ds[i], a = old * lo, b = bulge * lo, c = thick * lo;
      out[to] += a * (cs[0] + (ci[0] - cs[0]) * inner) + b * cb[0] + c * ct[0];
      out[to + 1] += a * (cs[1] + (ci[1] - cs[1]) * inner) + b * cb[1] + c * ct[1];
      out[to + 2] += a * (cs[2] + (ci[2] - cs[2]) * inner) + b * cb[2] + c * ct[2];
      out[to + 3] += young * uy * ds[i];
      out[to + 4] += rho * ds[i];
    }
  }

  /**
   * A first look over the whole sky, in a few thousand directions: how bright its brightest tenth is, against our own
   * sky's, and how many stars stand alone. An eye near a galaxy's middle is set for more light, one at its edge for less
   * (in part: a bright sky stays bright); and where stars crowd fewer of them are points, the rest glow.
   */
  private firstLook(): Look {
    const N = 32, shells = new Float32Array(K * CH), kd = DUST_COLOUR, cl = this.cl, light: number[] = [], many = new Float64Array(LIMITS), sr = (4 * Math.PI) / (2 * N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < 2 * N; i++) {
      const z = -1 + (2 * (j + 0.5)) / N, h = Math.sqrt(1 - z * z), a = ((i + 0.5) / N) * Math.PI, dx = h * Math.cos(a), dy = h * Math.sin(a);
      this.node(dx, dy, z, 0.04, shells, 0);
      const nc = cl.toward(dx, dy, z, 0.02);
      let tau = 0, ce = 0, sum = 0;
      for (let k = 0; k < K; k++) {
        const q = CH * k, tm = tau + 0.5 * shells[q + 4], old = 0.2126 * shells[q] + 0.7152 * shells[q + 1] + 0.0722 * shells[q + 2], young = shells[q + 3];
        sum += (old + young) * Math.exp(-kd[1] * tm);
        const far = 5 * Math.log10(this.mid[k] * this.S * 100) + 1.086 * tm, per = this.per(k) * sr;
        for (let l = 0; l < LIMITS; l++) { const c = clamp((10 - 0.5 * l - far + 9) * 4, 0, 95.999), t = c | 0, f = c - t; many[l] += per * ((old / this.lightOld) * (UP_TO.old[t] + (UP_TO.old[t + 1] - UP_TO.old[t]) * f) + (young / this.lightYoung) * (UP_TO.young[t] + (UP_TO.young[t + 1] - UP_TO.young[t]) * f)); }
        tau += shells[q + 4];
        while (ce < nc && cl.at[ce] < this.edges[k + 1]) tau += cl.tau[ce++];
      }
      light.push(sum);
    }
    light.sort((a, b) => b - a);
    let bright = 0;
    const tenth = Math.round(light.length / 10);
    for (let i = 0; i < tenth; i++) bright += light[i] / tenth;
    let l = 0;
    while (l < LIMITS - 1 && many[l] > STARS_MOST) l++;
    // (Between the last two limits looked at, as many as may be.)
    const limit = l ? 10 - 0.5 * (l - clamp((Math.log(STARS_MOST) - Math.log(many[l])) / Math.max(1e-9, Math.log(many[l - 1]) - Math.log(many[l])), 0, 1)) : 10;
    return { bright, shown: Math.pow(BRIGHT / Math.max(bright, 1e-3), bright > BRIGHT ? 0.75 : 0.35), limit };
  }
  /** How many stars a shell holds toward a steradian for one a cubic parsec, over the light they were summed as. */
  private per(k: number): number { const e = this.edges; return ((((e[k + 1] ** 3 - e[k] ** 3) / 3) * 1e9 * this.S ** 3) / (UNIT * this.S * (e[k + 1] - e[k]))); }

  /** What the first look found. */
  get found(): Look { return this.look; }

  /**
   * A piece of the sky's picture `W` by `H` (sky-maker.ts `glowRows`), and its stars: `x0`, `y0`, `w` and `h` are whole fours.
   * Worked out in blocks (`BLOCK` dots a side, the same ones whatever the piece); one with no dust to speak of before it at
   * every second dot each way, and drawn between them.
   */
  piece(W: number, H: number, x0: number, y0: number, w: number, h: number): SkyPiece {
    const ax = this.p.axes, texel = Math.PI / H, { edges, mid } = this, shown = this.look.shown, limit = this.p.limit, o = this.p.at;
    // (Toward the poles the picture's dots stand closer on the sky: there only every second, fourth or eighth is asked.)
    const strideOf = (y: number): number => { const c = Math.cos((0.5 - y / H) * Math.PI); return c > 0.5 ? 1 : c > 0.25 ? 2 : c > 0.125 ? 4 : 8; };
    const nx = w / NODE + 3, ny = h / NODE + 3, N = K * CH, nodes = new Float32Array(nx * ny * N), asked = new Uint8Array(nx * ny), row = new Float32Array(nx * N), dir: V3 = [0, 0, 0];
    const toward = (x: number, sd: number, cd: number): void => {
      const ra = (0.5 - x / W) * TAU, ex = cd * Math.cos(ra), ey = cd * Math.sin(ra);
      dir[0] = ax[0] * ex + ax[3] * ey + ax[6] * sd; dir[1] = ax[1] * ex + ax[4] * ey + ax[7] * sd; dir[2] = ax[2] * ex + ax[5] * ey + ax[8] * sd;
    };
    /** The nodes about some dots of the piece, where not asked yet (they begin a node before it). */
    const about = (xa: number, xb: number, ya: number, yb: number): void => {
      for (let j = Math.max(0, Math.floor(ya / NODE) + 1); j <= Math.min(ny - 1, Math.floor(yb / NODE) + 2); j++) {
        const dec = (0.5 - (y0 + (j - 1) * NODE) / H) * Math.PI, cd = Math.cos(dec), sd = Math.sin(dec);
        for (let i = Math.max(0, Math.floor(xa / NODE) + 1); i <= Math.min(nx - 1, Math.floor(xb / NODE) + 2); i++) if (!asked[j * nx + i]) { asked[j * nx + i] = 1; toward(x0 + (i - 1) * NODE, sd, cd); this.node(dir[0], dir[1], dir[2], texel * NODE * 0.6, nodes, (j * nx + i) * N); }
      }
    };
    const kd = DUST_COLOUR, cy = this.colYoung, cl = this.cl, cAt = cl.at, cTau = cl.tau, fO = this.faintOld, fY = this.faintYoung, tO = this.tintOld, tY = this.tintYoung, sheet = this.sheet, nO = UP_TO.old, nY = UP_TO.young, lOld = this.lightOld, lYoung = this.lightYoung;
    const dm = new Float64Array(K), per = new Float64Array(K), uk = new Int32Array(K), uf = new Float64Array(K);
    for (let k = 0; k < K; k++) { dm[k] = 5 * Math.log10(mid[k] * this.S * 100); per[k] = this.per(k); const f = clamp(Math.log(mid[k] / SHEET_FROM) / Math.log(SHEET_RATIO) - 0.5, 0, SHEETS - 1); uk[k] = Math.min(Math.floor(f), SHEETS - 2); uf[k] = f - uk[k]; }
    const holds = new Float64Array(SHEETS), lam = new Float64Array(K), lamY = new Float64Array(K), tauAt = new Float64Array(K), L = new Float32Array(N), evS = this.evS, evL = this.evL, rgba = new Uint8Array(w * h * 4), stars: number[] = [];
    // (A block's light, row by row as it was asked, one more dot about it where it is drawn between; each row's own stride and first dot.)
    const wide = BLOCK + 4, lines = new Float32Array(wide * wide * 3), strides = new Int32Array(wide), firsts = new Int32Array(wide);
    for (let by = Math.floor(y0 / BLOCK) * BLOCK; by < y0 + h; by += BLOCK) for (let bx = Math.floor(x0 / BLOCK) * BLOCK; bx < x0 + w; bx += BLOCK) {
      const xa = Math.max(bx, x0), xb = Math.min(bx + BLOCK, x0 + w), ya = Math.max(by, y0), yb = Math.min(by + BLOCK, y0 + h), calm = this.calmAt(W, H, bx, by), tall = calm ? 2 : 1, rim = calm ? 1 : 0, r0 = Math.floor(ya / tall) - rim, r1 = Math.ceil(yb / tall) + rim;
      about(xa - x0 - 1, xb - x0, ya - y0 - rim, yb - y0 - 1 + rim);
      for (let r = r0; r < r1; r++) {
        const Y = (r + 0.5) * tall, fy = (Y - y0) / NODE + 1, j0 = clamp(Math.floor(fy), 0, ny - 2), v = fy - j0, A = j0 * nx * N, B = A + nx * N, step = Math.min(8, strideOf(Y) * tall), over = step > 1 ? 1 : 0, c0 = Math.floor(xa / step) - over, c1 = Math.ceil(xb / step) + over;
        strides[r - r0] = step; firsts[r - r0] = c0;
        for (let q = clamp(Math.floor(((c0 + 0.5) * step - x0) / NODE) + 1, 0, nx - 2) * N, e = (clamp(Math.floor(((c1 - 0.5) * step - x0) / NODE) + 1, 0, nx - 2) + 2) * N; q < e; q++) row[q] = nodes[A + q] * (1 - v) + nodes[B + q] * v;
        const dec = (0.5 - Y / H) * Math.PI, cd = Math.cos(dec), sd = Math.sin(dec), sr = texel * texel * Math.abs(cd) * step * tall;
        for (let c = c0; c < c1; c++) {
          const x = (c + 0.5) * step, fx = (x - x0) / NODE + 1, i0 = clamp(Math.floor(fx), 0, nx - 2), u = fx - i0, a = i0 * N, b = a + N;
          toward(x, sd, cd);
          const dx = dir[0], dy = dir[1], dz = dir[2];
          let most = 0, last = 0;
          for (let q = 0; q < N; q++) L[q] = row[a + q] * (1 - u) + row[b + q] * u;
          holds.fill(0);
          for (let k = 0; k < K; k++) { const D = L[CH * k + 4]; if (D > 5e-4) { most = k + 1; holds[uk[k]] += D * (1 - uf[k]); holds[uk[k] + 1] += D * uf[k]; } if (L[CH * k + 1] + L[CH * k + 3] > 0) last = k + 1; }
          if (most) this.sheetsToward(dx, dy, dz, texel * tall, holds);
          const nc = calm ? 0 : cl.toward(dx, dy, dz, texel);
          // The pink clouds on this line, nearest first.
          let nev = 0;
          if (!calm) {
            const near = this.pinksToward(dx, dy, dz);
            for (let e = 0; e < near.length && nev < 64; e++) {
              const pk = this.pinks[near[e]], qx = pk.x - o[0], qy = pk.y - o[1], qz = pk.z - o[2], t0 = qx * dx + qy * dy + qz * dz, b2 = qx * qx + qy * qy + qz * qz - t0 * t0;
              if (t0 <= 0 || b2 >= pk.r * pk.r) continue;
              const l = this.pinkThrough(pk, o[0], o[1], o[2], dx, dy, dz, t0, Math.sqrt(pk.r * pk.r - b2));
              let j = nev++;
              while (j > 0 && evS[j - 1] > t0) { evS[j] = evS[j - 1]; evL[j] = evL[j - 1]; j--; }
              evS[j] = t0; evL[j] = l;
            }
          }
          // Outward, shell by shell; a shell with clouds in it part by part between them.
          let ce = 0, ev = 0, tau = 0, red = 0, green = 0, blue = 0, total = 0, k = 0;
          for (; k < last; k++) {
            const q = CH * k, D = L[q + 4], dt = D > 0 ? D * (k < most ? sheet[uk[k]] * (1 - uf[k]) + sheet[uk[k] + 1] * uf[k] : 1) : 0, e0 = edges[k], e1 = edges[k + 1];
            lam[k] = 0;
            for (let from = 0; ;) {
              const c = ce < nc && cAt[ce] < e1 ? clamp((cAt[ce] - e0) / (e1 - e0), from, 1) : 1, part = c - from;
              while (ev < nev && evS[ev] < e0 + c * (e1 - e0)) { const l = evL[ev++] * UNIT * this.S, tp = tau + 0.5 * dt; red += l * left(kd[0] * tp); green += l * 0.31 * left(tp); blue += l * 0.42 * left(kd[2] * tp); }
              if (part > 0) {
                const tm = tau + 0.5 * dt * part, lum = 0.2126 * L[q] + 0.7152 * L[q + 1] + 0.0722 * L[q + 2], ly0 = L[q + 3];
                if (lum + ly0 > 1e-6 && tm < 16) {
                  // (Of each kind's light the share from stars too faint to stand alone from here, and its colour.)
                  const ti = clamp((limit - dm[k] - 1.086 * tm + 9) * 4, 0, 95.999), t0 = ti | 0, tf = ti - t0, z = 3 * t0;
                  const fo = (fO[t0] + (fO[t0 + 1] - fO[t0]) * tf) * part, ly = ly0 * (fY[t0] + (fY[t0 + 1] - fY[t0]) * tf) * part;
                  red += (L[q] * fo * (tO[z] + (tO[z + 3] - tO[z]) * tf) + ly * cy[0] * (tY[z] + (tY[z + 3] - tY[z]) * tf)) * left(kd[0] * tm);
                  green += (L[q + 1] * fo * (tO[z + 1] + (tO[z + 4] - tO[z + 1]) * tf) + ly * cy[1] * (tY[z + 1] + (tY[z + 4] - tY[z + 1]) * tf)) * left(tm);
                  blue += (L[q + 2] * fo * (tO[z + 2] + (tO[z + 5] - tO[z + 2]) * tf) + ly * cy[2] * (tY[z + 2] + (tY[z + 5] - tY[z + 2]) * tf)) * left(kd[2] * tm);
                  if (from === 0) { const p = per[k] * sr, a1 = (lum / lOld) * p * (nO[t0] + (nO[t0 + 1] - nO[t0]) * tf), a2 = (ly0 / lYoung) * p * (nY[t0] + (nY[t0 + 1] - nY[t0]) * tf); lam[k] = a1 + a2; lamY[k] = a2; total += a1 + a2; tauAt[k] = tm; }
                }
              }
              tau += dt * part; from = c;
              if (c >= 1) break;
              tau += cTau[ce++];
            }
            if (tau > 20) { k++; break; }
          }
          while (ce < nc) tau += cTau[ce++];
          for (const c of this.g.companions) { const l = this.companionAt(c, dx, dy, dz); if (l[0] + l[1] + l[2] > 0) { red += l[0] * left(kd[0] * tau); green += l[1] * left(tau); blue += l[2] * left(kd[2] * tau); } }
          const to = 3 * ((r - r0) * wide + c - c0); lines[to] = red; lines[to + 1] = green; lines[to + 2] = blue;
          if (total > 0 && c * step >= xa && c * step < xb && r >= r0 + rim && r < r1 - rim) this.starsOf(Math.floor(x), Math.floor(Y), x, Y, step, tall, W, H, total, k, lam, lamY, tauAt, dm, stars);
        }
      }
      for (let Y = ya; Y < yb; Y++) for (let X = xa; X < xb; X++) {
        // (Between the rows asked, and in each between its dots.)
        const g = tall > 1 ? (Y + 0.5) / tall - 0.5 - r0 : Y - r0, i = Math.floor(g), v = g - i, up = hash3(X, Y, 991) - 0.5, to = 4 * ((Y - y0) * w + X - x0);
        for (let ch = 0; ch < 3; ch++) {
          let l = 0;
          for (let j = i; j <= i + (v > 0 ? 1 : 0); j++) { const f = (X + 0.5) / strides[j] - 0.5 - firsts[j], q = Math.floor(f), u = f - q, t = 3 * (j * wide + q) + ch; l += (j > i ? v : 1 - v) * (u > 0 ? lines[t] * (1 - u) + lines[t + 3] * u : lines[t]); }
          // (Each dot's byte the one above or below by a lot of its own: a soft sky then shows no steps.)
          rgba[to + ch] = glowByte(l * shown * GLOW_UNIT, up);
        }
        rgba[to + 3] = 255;
      }
    }
    return { rgba, stars: Uint8Array.from(stars) };
  }
  /** Whether nothing as fine as a dot stands before a block of the picture: no cloud of dust, no pink one, no other galaxy, and hardly any thin dust (its sheets are fine). */
  private calmAt(W: number, H: number, bx: number, by: number): boolean {
    const across = W / BLOCK, at = (by / BLOCK) * across + (((bx / BLOCK) % across) + across) % across, ax = this.p.axes;
    if (this.calms?.W !== W) this.calms = { W, of: new Uint8Array(across * (H / BLOCK)) };
    if (this.calms.of[at]) return this.calms.of[at] === 1;
    let calm = true;
    for (let j = 0; calm && j <= 4; j++) for (let i = 0; calm && i <= 4; i++) {
      const dec = (0.5 - (by - 2 + (j / 4) * (BLOCK + 4)) / H) * Math.PI, ra = (0.5 - (bx - 2 + (i / 4) * (BLOCK + 4)) / W) * TAU, cd = Math.cos(dec), ex = cd * Math.cos(ra), ey = cd * Math.sin(ra), sd = Math.sin(dec);
      const dx = ax[0] * ex + ax[3] * ey + ax[6] * sd, dy = ax[1] * ex + ax[4] * ey + ax[7] * sd, dz = ax[2] * ex + ax[5] * ey + ax[8] * sd;
      calm = !this.cl.any(dx, dy, dz) && !this.pinksToward(dx, dy, dz).length && !this.g.companions.some((c) => dx * c.to[0] + dy * c.to[1] + dz * c.to[2] > Math.cos(Math.min(3 * c.size + 0.02, 1.2)));
    }
    if (calm) {
      const dec = (0.5 - (by + BLOCK / 2) / H) * Math.PI, ra = (0.5 - (bx + BLOCK / 2) / W) * TAU, cd = Math.cos(dec), ex = cd * Math.cos(ra), ey = cd * Math.sin(ra), sd = Math.sin(dec), line = new Float32Array(K * CH);
      this.node(ax[0] * ex + ax[3] * ey + ax[6] * sd, ax[1] * ex + ax[4] * ey + ax[7] * sd, ax[2] * ex + ax[5] * ey + ax[8] * sd, 0.1, line, 0);
      let dust = 0;
      for (let k = 0; k < K; k++) dust += line[CH * k + 4];
      calm = dust < 0.03;
    }
    this.calms.of[at] = calm ? 1 : 2;
    return calm;
  }
  private calms: { W: number; of: Uint8Array } | null = null;

  /** The stars of one dot that stand alone: how many of the shells' by a lot of its own, each one's shell, kind and light, and where in the dot it is. */
  private starsOf(X: number, Y: number, x: number, y: number, step: number, tall: number, W: number, H: number, total: number, last: number, lam: Float64Array, lamY: Float64Array, tauAt: Float64Array, dm: Float64Array, stars: number[]): void {
    let p = Math.exp(-total), many = 0;
    const l = hash3(X, Y, 1);
    for (let sum = p; l > sum && many < 40; sum += p) { many++; p *= total / many; }
    const limit = this.p.limit;
    for (let m = 0; m < many; m++) {
      const lot = (j: number): number => hash3(X, Y, 23 * m + j);
      let pick = lot(2) * total, k = 0;
      while (k < last - 1 && pick > lam[k]) { pick -= lam[k]; k++; }
      const young = lot(3) * lam[k] < lamY[k], all = young ? UP_TO.young : UP_TO.old, tau = tauAt[k], c = clamp((limit - dm[k] - 1.086 * tau + 9) * 4, 0, 95.999), t = c | 0, want = lot(4) * (all[t] + (all[t + 1] - all[t]) * (c - t));
      let lo = 0, hi = t + 1;
      while (hi - lo > 1) { const md = (lo + hi) >> 1; if (all[md] <= want) lo = md; else hi = md; }
      const M = -9 + (lo + (all[hi] > all[lo] ? (want - all[lo]) / (all[hi] - all[lo]) : 0.5)) / 4, px = x + (lot(5) - 0.5) * step, py = y + (lot(6) - 0.5) * tall;
      this.star(px, py, W, H, M, dm[k] + 1.086 * tau, tau, young, lot(7), lot(8), lot(9), lot(10), stars);
      // (Young stars are born in clusters: now and then a tight group of fainter ones about a bright one.)
      if (young && M < 0.5 && lot(11) < 0.1) {
        const n = 2 + Math.floor(-7 * Math.log(Math.max(lot(12), 1e-6))), wide = ((0.0012 + 0.004 * lot(13)) / this.S / this.mid[k]) * (H / Math.PI);
        for (let j = 0; j < Math.min(n, 40); j++) {
          const own = (i: number): number => hash3(X + 7919 * (j + 1), Y, 23 * m + i), Mj = M + 0.6 - 2.6 * Math.log(Math.max(own(1), 1e-6)), a = TAU * own(2), r = wide * Math.sqrt(-2 * Math.log(Math.max(own(3), 1e-6)));
          if (Mj + dm[k] + 1.086 * tau <= limit) this.star(px + (r * Math.cos(a)) / Math.max(0.05, Math.cos((0.5 - py / H) * Math.PI)), py + r * Math.sin(a), W, H, Mj, dm[k] + 1.086 * tau, tau, true, own(4), own(5), own(6), own(7), stars);
        }
      }
    }
  }
  /** One star: its colour by its kind and its own light (sky-maker.ts `stars`), reddened by the dust before it. */
  private star(x: number, y: number, W: number, H: number, M: number, far: number, tau: number, young: boolean, l0: number, l1: number, l2: number, l3: number, stars: number[]): void {
    const bell = 2.4 * (l0 - 0.5) * (1 + 0.6 * Math.abs(l0 - 0.5));
    let T: number;
    if (young) { T = table(HOT, M) * (1 + 0.07 * bell); if (M < -2.5 && l1 < 0.2) T = l2 < 0.45 ? 3400 + 700 * l3 : 5000 + 6000 * l3; }
    else if (M < 1.6) T = (4050 + 400 * clamp(M + 1, 0, 2)) * (1 + 0.075 * bell);
    else if (M < 3.6 && l1 < (M < 2.6 ? 0.36 : 0.1)) T = 5150 * (1 + 0.04 * bell);
    else T = table(HOT, M) * (1 + 0.05 * bell);
    keepStar(x, y, W, H, starLightOf(M + far, T, tau, this.look.shown), stars);
  }
}
/** The crowds' spread's sum over their five sizes (sky-maker.ts YOUNG_VAR), as a width. */
const CROWDS = Math.sqrt(1 + 0.72 ** 2 + 0.72 ** 4 + 0.72 ** 6 + 0.72 ** 8);
/** The first look's limits (half a magnitude apart from 10 down), the most stars a sky holds as points, and how bright our own sky's brightest tenth is by the same look. */
const LIMITS = 15, STARS_MOST = 600000, BRIGHT = 241.5;

/** A star's light (red, green, blue) on the globe's star map by its magnitude and temperature, reddened by the dust before it. */
export function starLightOf(mag: number, T: number, tau = 0, shown = 1): V3 {
  const c = skyColour(T), r = c[0] * Math.exp(-DUST_COLOUR[0] * tau), g = c[1] * Math.exp(-tau), b = c[2] * Math.exp(-DUST_COLOUR[2] * tau), k = (shown * starMapLight(mag)) / (0.2126 * r + 0.7152 * g + 0.0722 * b);
  return [r * k, g * k, b * k];
}
/** How a star is kept: where on the picture (two bytes each way) and its light (a byte a colour, twelve to a doubling: 2^-28 to 2^-7). */
export const STAR_BYTES = 7;
function keepStar(x: number, y: number, W: number, H: number, light: V3, out: number[]): void {
  const X = Math.floor((((x / W) % 1) + 1) % 1 * 65536), Y = clamp(Math.floor((y / H) * 65536), 0, 65535), b = (v: number): number => clamp(Math.round((Math.log2(Math.max(v, 1e-12)) + 28) * 12), 0, 255);
  out.push(X & 255, X >> 8, Y & 255, Y >> 8, b(light[0]), b(light[1]), b(light[2]));
}
/** Stars as the globe draws them, six numbers each: a direction on the sky's axes, and a light taken over a dot's share of the sky there (which the globe gives back: renderer.ts `u_texelSr`). */
export function starPoints(kept: Uint8Array, W: number, H: number): Float32Array {
  const n = Math.floor(kept.length / STAR_BYTES), out = new Float32Array(6 * n), texel = (TAU / W) * (Math.PI / H);
  for (let i = 0; i < n; i++) {
    const q = STAR_BYTES * i, ra = (0.5 - (kept[q] + 256 * kept[q + 1] + 0.5) / 65536) * TAU, dec = (0.5 - (kept[q + 2] + 256 * kept[q + 3] + 0.5) / 65536) * Math.PI, cd = Math.cos(dec), k = 1 / (texel * Math.max(cd, 1e-3));
    out[6 * i] = cd * Math.cos(ra); out[6 * i + 1] = cd * Math.sin(ra); out[6 * i + 2] = Math.sin(dec);
    for (let c = 0; c < 3; c++) out[6 * i + 3 + c] = kept[q + 4 + c] ? k * Math.pow(2, kept[q + 4 + c] / 12 - 28) : 0;
  }
  return out;
}
/** The pieces a sky's picture is made in, each `size` dots a side. */
export const piecesOf = (W: number, H: number, size = 256): Array<[number, number]> => Array.from({ length: (W / size) * (H / size) }, (_, i) => [(i % (W / size)) * size, Math.floor(i / (W / size)) * size]);
