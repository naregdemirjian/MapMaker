// What an earthquake, an eruption, an impact and a nuclear accident look like from straight above (D13007, the
// overhaul's step 5): each as spots of ground, cracks, ripples, puffs of cloud and lights for the graphics card
// (`disaster-real-gl.ts`), by the moments and true sizes of `domain/disaster-real.ts`. What spreads over the ground day
// by day (a flood, a fire, lava, ash, a drought) is a condition in its best dress (`disaster-dress.ts`); of those only
// the point that marks them from far out is drawn here.
//
// Each takes its own shape by lot from its number, never from the clock: no two are alike, and a frame of a film is the
// same whenever it is made. Far out each keeps a least size, smaller where many crowd together, so that it is never
// unseen; the more there are in view, the fewer pieces each is made of.
import { accidentKm, accidentLeft, accidentMoment, eruptionKm, eruptionLeft, eruptionMoment, impactKm, impactLeft, impactMoment, left, playTime, quakeKm, quakeLeft, quakeMoment, usualColour, type RealColourKey } from '../domain/disaster-real.ts';
import { aftershocks, type DisasterId } from '../domain/disasters.ts';
import { partOf, partSize, type LookExtras, type LookStyle, type RealPart } from '../domain/disaster-looks.ts';
import { LIGHT, RealLayers, SPOT, type PuffColours, type RGB } from './disaster-real-gl.ts';
import type { Rows } from './disaster-stamps.ts';

/** One disaster to draw: where it is on the picture, and what is known of it. */
export interface RealOne {
  kind: DisasterId; /** In its own unit: a magnitude, an explosivity, metres, PBq, km. */ size: number; /** The number its lot is drawn from. */ seed: number;
  x: number; y: number; /** Screen points a kilometre there. */ k: number;
  /** East and south on the ground as the map shows them there, a matrix of area 1; and what is round on the screen (on a globe's picture: round on the ground). */
  shape: readonly number[]; round: readonly number[];
  /** Days since it struck; seconds on the screen since (infinite: only what stays), at its own pace. */
  age: number; sec: number; pace: number;
  /** The way the wind blows to, radians from north, clockwise (null: none); an earthquake's: the way its fault runs. */
  wind: number | null;
  style?: LookStyle; extras?: LookExtras;
  /** How much of its chosen stay is left; how small a far one is, by the crowd round it and by its own size; a design pixel. */
  stays: number; thin: number; share: number; unit: number;
  /** How finely it is made: 1 where a few are in view, less where many are. */
  detail: number;
  /** Whether a place of the picture is land (null: the map has no picture of its land). */
  land: ((x: number, y: number) => boolean) | null;
  /** A slow one (a flood, a fire, a drought): how far it reaches now, km; whether it still runs (a fire that burns, water that stands); how much of it is left. */
  reach?: number; runs?: number; left?: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
const TAU = 2 * Math.PI;
/** Numbers drawn one after another from a number (0 to 1): the same row whenever asked. */
function drawn(seed: number): () => number {
  let st = (Math.imul((seed | 0) + 1, 2654435761) ^ 0x5bd1e995) >>> 0;
  return () => { st = (st + 0x6d2b79f5) >>> 0; let q = st; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
}
/** The `i`th of a row spread evenly over 0 to 1 however many are taken: the more pieces a cloud is made of, the earlier ones stay where they are. */
const spread = (i: number, from: number) => { const v = from + 0.6180339887 * i; return v - Math.floor(v); };
/** The same for the ways round a place (a turn), by another measure, so that the two do not go together. */
const way2 = (i: number, from: number) => { const v = from + 0.7548776662 * i; return v - Math.floor(v); };
/** Nine places on a round top, how far out and which way (a turn): however many of them are taken, they lie evenly. */
const PLACES = [[0.28, 0.08], [0.78, 0.5], [0.8, 0.83], [0.78, 0.17], [0.86, 0], [0.86, 0.34], [0.86, 0.66], [0.44, 0.42], [0.44, 0.75]] as const;
/** How far the `i`th of `many` (not a whole number) has grown, the last `over` of them still growing: as one zooms in new pieces grow out of the others, and none jumps. */
const grown = (i: number, many: number, over = 1) => { const v = (many - i) / over; return v >= 1 ? 1 : Math.sqrt(Math.max(0, v)); };
const rgbs = new Map<string, RGB>();
const rgb = (c: string): RGB => { let v = rgbs.get(c); if (!v) { v = [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255]; rgbs.set(c, v); } return v; };
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const times = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const WHITE: RGB = [1, 1, 1], INK: RGB = [0.075, 0.062, 0.055], EMBER: RGB = [1, 0.5, 0.14];
/** A colour of a look: the one chosen, else its kind's usual one. */
const colourOf = (o: RealOne, key: RealColourKey): string => o.style?.[key] ?? usualColour(o.kind, key) ?? '#808080';
/** The puffs of a cloud in a colour: lit, in the shade (cooler and darker), sooty, and glowing where hot. */
const cloudOf = (colour: string, hot = '#ff7a1e'): PuffColours => { const c = rgb(colour); return { lit: mix(c, WHITE, 0.36), dark: mix(times(c, 0.44), [0.24, 0.25, 0.29], 0.3), soot: mix(times(c, 0.6), [0.3, 0.27, 0.25], 0.5), hot: rgb(hot) }; };
/** `size`: how wide its puffs are, in design points, when it is at its largest (one grid for all of its play); `rank`: what is laid later. */
const puffs = (L: RealLayers, colour: string, hot: string | undefined, size: number, rank = 1): Rows => L.puffsOf(`${colour}${hot ?? ''}`, () => cloudOf(colour, hot), size, rank);
/** Dust over broken ground: a haze, no billows. */
const dusts = (L: RealLayers, colour: string, size: number): Rows => L.puffsOf(`${colour} haze`, () => ({ ...cloudOf(colour), haze: 1 }), size, 0);
/**
 * The point its details go by, for a design point `u`: the same on any screen and in a film, up to two of the picture's
 * own points; a poster has many more points to a design point, and a cloud there is made of finer heaps, a torn line of
 * shorter pieces (up to three times), as they are when one zooms in on the screen.
 */
const fineOf = (u: number): number => u / clamp(u / 2, 1, 3);

// (A square of the ground turned so that its first way points along (e, s), `a` half long that way and `b` half wide, as a matrix on the screen.)
const M = [0, 0, 0, 0];
function turned(sh: readonly number[], e: number, s: number, a: number, b: number): number[] {
  M[0] = (sh[0] * e + sh[2] * s) * a; M[1] = (sh[1] * e + sh[3] * s) * a; M[2] = (-sh[0] * s + sh[2] * e) * b; M[3] = (-sh[1] * s + sh[3] * e) * b;
  return M;
}
// (A puff `by` times as long along (e, s) as across, its area kept.)
const P = [0, 0, 0, 0];
function drawnOut(sh: readonly number[], e: number, s: number, by: number): number[] {
  const l = Math.sqrt(by), b = 1 / l;
  P[0] = (sh[0] * e + sh[2] * s) * l; P[1] = (sh[1] * e + sh[3] * s) * l; P[2] = (-sh[0] * s + sh[2] * e) * b; P[3] = (-sh[1] * s + sh[3] * e) * b;
  return P;
}
const even = (sh: readonly number[], r: number): number[] => { M[0] = sh[0] * r; M[1] = sh[1] * r; M[2] = sh[2] * r; M[3] = sh[3] * r; return M; };
// (The same, as wide as it was: a few puffs drawn out until they meet make a plume, not a string of beads.)
function longer(sh: readonly number[], e: number, s: number, by: number): number[] {
  P[0] = (sh[0] * e + sh[2] * s) * by; P[1] = (sh[1] * e + sh[3] * s) * by; P[2] = -sh[0] * s + sh[2] * e; P[3] = -sh[1] * s + sh[3] * e;
  return P;
}
/** Between what is round on the screen (far out) and what is round on the ground (close in). */
const between = (o: RealOne, near: number): readonly number[] => (near >= 1 ? o.shape : near <= 0 ? o.round : [0, 1, 2, 3].map((i) => lerp(o.round[i], o.shape[i], near)));

/** How finely one is made that is `R` screen points round: a large one in a crowd more finely than its small neighbours, of which there are few. */
const finer = (o: RealOne, R: number): number => Math.min(1, o.detail * (1 + Math.max(0, R / o.unit - 8) / 12));

/**
 * A puff, and where it is large, smaller ones riding on its round top (real cloud is heaps on heaps, however near one
 * comes; a large smooth one would look like a boulder). Theirs come from its own number, so that nothing else is
 * drawn differently as one zooms in.
 */
function heap(r: Rows, o: RealOne, sh: readonly number[], x: number, y: number, size: number, z: number, heat: number, soot: number, alpha: number, seed: number, soft: number, deep = 0): void {
  RealLayers.puff(r, x, y, sh, size, z, heat, soot, alpha, seed, soft);
  const big = (size / fineOf(o.unit)) * (deep ? 0.36 : 1), n = deep > 2 ? 0 : clamp((big - 9) / 2.6, 0, 9) * finer(o, 4 * size) * (1 - smooth(lerp(1.6, 1.05, smooth((big - 24) / 40)) * soft));
  if (!(n > 0.02) || !(alpha > 0.1)) return;
  const h = drawn((seed * 7919) | 0), a0 = h();
  for (let i = 0; i < n; i++) {
    const a = TAU * (a0 + PLACES[i][1] + 0.13 * (h() - 0.5)), d = PLACES[i][0] + 0.16 * (h() - 0.5), own = size * lerp(0.28, 0.5, h()) * (1.1 - 0.3 * d) * grown(i, n), e = d * size * Math.cos(a), s = d * size * Math.sin(a);
    // (Seen from very near each of them carries smaller ones in its turn.)
    heap(r, o, sh, x + sh[0] * e + sh[2] * s, y + sh[1] * e + sh[3] * s, own, z + 0.86 * size * Math.sqrt(Math.max(0, 1 - 1.1 * d * d)) - 0.62 * own, heat * lerp(0.7, 1.1, h()), soot, alpha, seed + 17 * i + 5, soft, deep + 1);
  }
}

/**
 * A cloud from above, `R` round its middle (`e`, `s`: how far that lies from the place, both in screen points on the
 * ground): a soft sheet of broad heaps, and on it many smaller billows, highest in the middle (`high`, a share of `R`).
 * `boil`: how far the billows have been pushed out since it began (new ones come up in the middle); `along`: the wind
 * draws it out so many times along (`de`, `ds`); as `alpha` goes it breaks up billow by billow; `soft`: how hazy it is.
 */
function billows(r: Rows, o: RealOne, sh: readonly number[], salt: number, c: { e: number; s: number; R: number; high: number; heat: number; soot: number; alpha: number; soft: number; boil?: number; along?: number; de?: number; ds?: number; fine?: number }): void {
  const h = drawn(o.seed ^ salt), u = o.unit, v = fineOf(u), R = c.R, along = c.along ?? 1, de = c.de ?? 1, ds = c.ds ?? 0, boil = c.boil ?? 0;
  const p1 = TAU * h(), p2 = TAU * h(), p3 = TAU * h(), u0 = h(), lobe = (a: number) => 1 + 0.1 * Math.cos(2 * a + p1) + 0.075 * Math.cos(3 * a + p2) + 0.05 * Math.cos(5 * a + p3);
  const put = (d: number, a: number, size: number, z: number, heat: number, soot: number, alpha: number, seed: number, soft: number) => {
    let e = d * Math.cos(a), s = d * Math.sin(a);
    if (along !== 1) { const al = (e * de + s * ds) * along, ac = (-e * ds + s * de) / Math.sqrt(along); e = al * de - ac * ds; s = al * ds + ac * de; }
    e += c.e; s += c.s;
    heap(r, o, sh, o.x + sh[0] * e + sh[2] * s, o.y + sh[1] * e + sh[3] * s, size, z, heat, soot, alpha, seed, soft);
  };
  // (A cloud a few points wide in a crowd: half as many heaps.)
  // (Seen from near its sheet draws in under the billows and thins out all the way, and the billows at its rim, which
  // come and go, are smaller: a large faint one is a smooth disc that stands out from it.)
  const round = R < 9 * u && o.detail < 1 ? 3 : 6, near = smooth((R / u - 110) / 240), hs = drawn(o.seed ^ salt ^ 0x500);
  for (let i = 0; i <= round; i++) {
    const a = i ? (TAU * (i + 0.7 * hs())) / round : 0, lot = hs(), sz = hs();
    put(i ? 0.44 * R * lobe(a) : 0, a, R * (i ? lerp(0.46, 0.6, sz) : 0.66) * (1 - 0.14 * near), 0, 0.8 * c.heat * (i ? 0.6 : 1), c.soot, clamp(1.35 * c.alpha - 0.35 * lot) * lerp(0.95, 0.6, c.soft), hs() * 997, 0.62 + 0.38 * Math.max(c.soft, 0.85 * near));
  }
  const n = clamp(27 + (R / (1.55 * v)) * (c.fine ?? 1), 11, (190 * u) / v) * finer(o, R) * lerp(1, 0.45, c.soft);
  for (let i = 0; i < n; i++) {
    const g = spread(i, u0) + boil, f = g - Math.floor(g), a = TAU * (h() + 0.618 * Math.floor(g)), sz = h(), lot = h(), sd = h() * 997 + 31 * Math.floor(g);
    const size = R * lerp(0.085, 0.225, sz * sz) * (1.2 - 0.35 * f) * (1 - 0.5 * near * smooth((f - 0.7) / 0.3)) * grown(i, n, 0.25 * n), high = c.high * R * Math.sqrt(Math.max(0, 1 - f)) - 0.25 * size;
    put(Math.sqrt(f) * R * 0.82 * lobe(a), a, size * (1 + 0.8 * c.soft), Math.max(0, high) * (1 - 0.5 * c.soft), c.heat * Math.max(0, 1 - 1.15 * f), c.soot * lerp(0.4, 1.6, lot), clamp(1.8 * c.alpha - 0.8 * lot) * (0.4 + 0.6 * smooth(f / 0.05)) * (1 - 0.75 * smooth((f - 0.82) / 0.18)) * lerp(1, 0.6, c.soft), sd, c.soft);
  }
}

/** Draws one into the frame's layers. */
export function drawReal(L: RealLayers, o: RealOne): void {
  if (!(o.stays > 0) || !(o.age >= 0)) return;
  switch (o.kind) {
    case 'earthquake': quake(L, o); break;
    case 'volcano': eruption(L, o); break;
    case 'meteor': impact(L, o); break;
    case 'accident': accident(L, o); break;
    case 'wildfire': case 'flood': case 'drought': fromFar(L, o); break;
    default: break;
  }
}
/** How far round its place, on the screen, a sudden one is drawn, screen points (for what is left out of the picture, and its name under it). */
export function realHalf(o: Pick<RealOne, 'kind' | 'size' | 'k' | 'style' | 'unit'>): number {
  const kk = o.k * (o.style?.larger ?? 1);
  switch (o.kind) {
    case 'earthquake': return Math.max(0.3 * quakeKm(o.size).ruin * kk, 6 * o.unit);
    case 'volcano': return Math.max(0.5 * eruptionKm(o.size).slopes * kk, 8 * o.unit);
    case 'meteor': return Math.max(1.6 * impactKm(o.size).crater * kk, 7 * o.unit);
    case 'accident': return Math.max(1.4 * accidentKm(o.size).site * kk, 7 * o.unit);
    default: return 6 * o.unit;
  }
}

// ---- An earthquake: the fault tears both ways from where it began, the ground ripples out, dust rises along it; the
// torn line, pale scars and rubble stay.

const LEVELS = 9;
/** A fault's line by lot: how far aside it lies (a share of its half length) at 2^n + 1 places from one end to the other. A finer one is the coarser with more bends. */
const lines = new Map<number, Float32Array>();
export function faultLine(seed: number, n: number): Float32Array {
  const key = seed * 16 + n, kept = lines.get(key);
  if (kept) return kept;
  const N = 1 << n, l = new Float32Array(N + 1), h = drawn(seed ^ 0x2f6e2b1);
  l[0] = 0.09 * (h() - 0.5); l[N] = 0.09 * (h() - 0.5);
  let amp = 0.2;
  for (let step = N; step > 1; step >>= 1) { for (let i = step >> 1; i < N; i += step) l[i] = 0.5 * (l[i - (step >> 1)] + l[i + (step >> 1)]) + amp * (h() - 0.5); amp *= 0.55; }
  if (lines.size > 6000) lines.clear();
  lines.set(key, l);
  return l;
}
const kept = new Map<string, ReturnType<typeof aftershocks>>();
const shocksOf = (size: number, seed: number) => { const key = `${size}|${seed}`; let a = kept.get(key); if (!a) { a = aftershocks(size, seed); if (kept.size > 500) kept.clear(); kept.set(key, a); } return a; };

function quake(L: RealLayers, o: RealOne): void {
  const u = o.unit, small = o.style?.trueSize ? 0 : o.share * o.thin * u, q = quakeKm(o.size), kk = o.k * (o.style?.larger ?? 1);
  const part = (p: RealPart) => partOf(o.style, p);
  const m = quakeMoment(playTime(o.sec, o.pace, o.style?.playSeconds)), l = quakeLeft(o.age);
  const trueHalf = 0.5 * q.fault * kk, half = Math.max(trueHalf, 7.5 * small), ruin = Math.max(q.ruin * kk, 5 * small), near = smooth((trueHalf / u - 7) / 9), sh = between(o, near);
  const w = o.wind ?? 0, e = Math.sin(w), s = -Math.cos(w), h = drawn(o.seed);
  // Where along it the tear began (-1 to 1 from its middle), and how far it has run.
  const from = 0.7 * (h() - 0.5), torn = m.open * (1 + Math.abs(from));
  // The broken ground round it: far out a soft dark spot, so that the line is seen on any ground.
  const ground = part('ground'), S = half + 0.9 * ruin;
  if (ground > 0) {
    if (near < 1) L.spot(SPOT.dot, o.x, o.y, turned(sh, e, s, half + 4 * small, 6.5 * small), o.seed, 0.5 * m.ground * o.stays * Math.min(1, ground) * (1 - near) * Math.max(0.5, l.ground), INK);
    if (near > 0) L.spot(SPOT.broken, o.x, o.y, turned(sh, e, s, S, S), o.seed, near * m.ground * l.ground * o.stays * Math.min(1.3, ground), rgb(colourOf(o, 'groundColour')), half / S, kk);
  }
  // The ground's ripples: round where it began, longer as the fault tears on.
  const waves = part('waves');
  if (waves > 0 && m.waves) {
    const far = Math.max(q.waves * kk, 24 * small), lo = Math.max(-1, from - torn), hi = Math.min(1, from + torn), mid = 0.5 * (lo + hi) * half, line = 0.42 * (hi - lo) * half;
    L.ripple(o.x + sh[0] * mid * e + sh[2] * mid * s, o.y + sh[1] * mid * e + sh[3] * mid * s, sh, line * e, line * s, m.waves.out * far, clamp(0.03 * far, 5 * u, 24 * u) * lerp(0.75, 1.25, m.waves.out) * partSize(waves), m.waves.alpha * waves * o.stays * lerp(0.7, 1, near), false);
  }
  // The torn line, in pieces of a few points each, thinning towards its ends, with a few cracks leaving it.
  const crack = part('crack');
  if (crack > 0 && torn > 0) {
    // (Its finest bends grow as one comes nearer.)
    const deep = Math.log2(((2 * half) / (6.5 * fineOf(u))) * Math.min(1, 0.4 + o.detail)), n = Math.max(2, Math.min(LEVELS, Math.ceil(deep))), N = 1 << n, line = faultLine(o.seed, n), bends = clamp(deep - n + 1);
    const lies = (i: number) => (i & 1 ? lerp(0.5 * (line[i - 1] + line[i + 1]), line[i], bends) : line[i]);
    const wide = clamp(0.0036 * 2 * half, lerp(0.8, 1.15, near) * u, 2.3 * u) * (0.55 + 0.1 * clamp(o.size - 5, 0, 4.5)) * partSize(crack), alpha = Math.min(1, crack) * l.crack * o.stays, pale = mix(rgb(colourOf(o, 'groundColour')), WHITE, 0.35);
    const place = (a: number, c: number): [number, number] => { const pe = half * (a * e - c * s), ps = half * (a * s + c * e); return [o.x + sh[0] * pe + sh[2] * ps, o.y + sh[1] * pe + sh[3] * ps]; };
    const wideAt = (a: number) => wide * (0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.6)));
    const across = (a: number) => { const f = clamp((a + 1) / 2) * N, i = Math.min(N - 1, Math.floor(f)); return lerp(lies(i), lies(i + 1), f - i); };
    const lo = Math.max(-1, from - torn), hi = Math.min(1, from + torn);
    let a0 = lo, p0 = place(a0, across(a0));
    for (let i = Math.floor(((lo + 1) / 2) * N) + 1; a0 < hi; i++) {
      const a1 = Math.min(hi, (2 * i) / N - 1), p1 = place(a1, across(a1));
      L.crack(p0[0], p0[1], p1[0], p1[1], wideAt(a0), wideAt(a1), o.seed % 977 + i, alpha, pale);
      a0 = a1; p0 = p1;
    }
    const hb = drawn(o.seed ^ 0x11), forks = smooth((half / u - 32) / 14);
    if (near > 0.3 && forks > 0) for (let b = 0, B = 3 + Math.floor(5 * hb()); b < B; b++) {
      const at = 1.7 * (hb() - 0.5), side = hb() < 0.5 ? -1 : 1, long = lerp(0.05, 0.17, hb()), out = lerp(0.35, 0.95, hb()) * side, way = at >= from ? 1 : -1, wob = hb();
      const come = clamp((torn - Math.abs(at - from)) / 0.35);
      if (come <= 0) continue;
      let q0 = place(at, across(at)), dirA = out;
      let ca = at, cc = across(at);
      for (let i = 0; i < 5 && i / 5 < come; i++) {
        dirA += 0.7 * (((wob * (i + 3) * 7.31) % 1) - 0.5);
        ca += (long / 5) * Math.cos(dirA) * way; cc += (long / 5) * Math.sin(dirA);
        const q1 = place(ca, cc);
        L.crack(q0[0], q0[1], q1[0], q1[1], 0.62 * wideAt(at) * (1 - i / 5), 0.62 * wideAt(at) * (1 - (i + 1) / 5), o.seed % 877 + 31 * b + i, alpha * 0.9 * forks, pale);
        q0 = q1;
      }
    }
  }
  // Beside it, short cracks that run much as it does, one behind another, fewer the farther from it.
  if (crack > 0 && torn > 0 && near > 0.3 && half > 26 * u) {
    const hz = drawn(o.seed ^ 0x13), z0 = hz(), n = Math.round(clamp((2 * half) / (13 * u), 6, 44) * finer(o, 0.3 * half)), pale = mix(rgb(colourOf(o, 'groundColour')), WHITE, 0.2), alpha = Math.min(1, crack) * l.crack * o.stays * smooth((near - 0.3) / 0.5) * smooth((half / u - 26) / 12);
    for (let i = 0; i < n; i++) {
      const at = 1.9 * (spread(i, z0) - 0.5), side = hz() < 0.5 ? -1 : 1, off = side * lerp(0.04, 0.42, hz() ** 2.2) * ruin, long = lerp(5 * u, 17 * u, hz() ** 2) + 0.012 * half, dir = 0.4 * (hz() - 0.5) + 0.2 * side, lot = hz(), bend = 0.5 * (hz() - 0.5);
      const come = clamp((torn - Math.abs(at - from) - 0.03) / 0.12);
      if (come <= 0) continue;
      const w0 = lerp(0.5, 1, lot) * u * partSize(crack), k = 3, b0 = half * at, c0 = half * across1(o.seed, clamp(at, -1, 1)) + off;
      let x0 = 0, y0 = 0;
      for (let j = 0; j <= k; j++) {
        const v = j / k - 0.5, b = b0 + long * v * Math.cos(dir), c = c0 + long * (v * Math.sin(dir) + bend * (0.25 - v * v)), pe = b * e - c * s, ps = b * s + c * e, x1 = o.x + sh[0] * pe + sh[2] * ps, y1 = o.y + sh[1] * pe + sh[3] * ps;
        if (j) L.crack(x0, y0, x1, y1, w0 * (j === 1 ? 0.35 : 0.8), w0 * (j === k ? 0.3 : 0.8), o.seed % 787 + 17 * i + j, 0.75 * alpha * come * lerp(0.5, 1, lot), pale);
        x0 = x1; y0 = y1;
      }
    }
  }
  // Dust, thickest along the line, on the land alone.
  const dust = part('dust');
  if (dust > 0 && m.dust && near > 0) {
    const wide = Math.min(ruin, 0.55 * half + 60 * u, 230 * u);
    const r = dusts(L, colourOf(o, 'cloudColour'), (0.15 * wide) / u), n = clamp((2 * half) / (3.2 * u) + 14, 14, 170) * finer(o, 0.3 * half), hd = drawn(o.seed ^ 0x12), d0 = hd(), sp = m.dust.spread;
    for (let i = 0; i < n; i++) {
      const a = 2 * spread(i, d0) - 1, c = hd() + hd() - 1, sz = hd(), thick = hd(), sd = hd(), more = 0.55 + 0.45 * Math.sin(11 * a + 6.3 * d0) * Math.sin(4.3 * a + 2 * d0);
      const since = clamp((torn - Math.abs(a - from)) / 0.4);
      if (since <= 0) continue;
      const off = c * 0.42 * wide * (0.25 + 0.75 * sp), l0 = half * across1(o.seed, a) + off, pe = half * a * e - l0 * s, ps = half * a * s + l0 * e, x = o.x + sh[0] * pe + sh[2] * ps, y = o.y + sh[1] * pe + sh[3] * ps;
      if (o.land && !o.land(x, y)) continue;
      const size = Math.max(4 * u, lerp(0.06, 0.2, sz * sz) * wide * (0.4 + 0.9 * sp) * partSize(dust)) * grown(i, n, 0.25 * n);
      RealLayers.puff(r, x, y, sh, size, 0, 0, 0.12 * thick, near * smooth(since) * o.stays * Math.min(1, dust) * clamp(1.6 * m.dust.alpha - 0.8 * thick) * lerp(0.62, 0.22, Math.abs(c)) * more, sd * 997, 0.35 + 0.65 * sp);
    }
  }
  // The shakings after: a small dark mark with a pale rim, each from its own day, going within weeks.
  if (o.extras?.aftershocks) for (const a of shocksOf(o.size, o.seed)) {
    const since = o.age - a.days, v = since < 0 ? 0 : left(since, 6, 9);
    if (v <= 0) continue;
    const ea = a.along * kk, ca = a.across * kk, pe = ea * e - ca * s, ps = ea * s + ca * e, x = o.x + sh[0] * pe + sh[2] * ps, y = o.y + sh[1] * pe + sh[3] * ps, r = clamp(1.6 * (a.magnitude - 1.5), 1.6, 9) * u * Math.max(0.35, near);
    L.spot(SPOT.dot, x, y, even(sh, 1.9 * r), o.seed, 0.6 * v * o.stays, INK);
    L.ripple(x, y, sh, 0, 0, r, Math.max(0.9 * u, 0.2 * r), 0.75 * v * o.stays, true, [0.98, 0.93, 0.82]);
  }
}
const across1 = (seed: number, a: number) => { const l = faultLine(seed, 4), f = clamp((a + 1) / 2) * 16, i = Math.min(15, Math.floor(f)); return lerp(l[i], l[i + 1], f - i); };

// ---- An eruption: a burst, the column pushing up and spreading at its top into a wide cloud that the wind takes; then,
// by the dates, a plume of ash streaming downwind from the glowing vent for days. (Its lava and the ash on the land are
// conditions.) Scorched slopes stay.

function eruption(L: RealLayers, o: RealOne): void {
  const u = o.unit, small = o.style?.trueSize ? 0 : o.share * o.thin * u, e = eruptionKm(o.size), kk = o.k * (o.style?.larger ?? 1);
  const part = (p: RealPart) => partOf(o.style, p), t = playTime(o.sec, o.pace, o.style?.playSeconds), m = eruptionMoment(t), l = eruptionLeft(o.age, o.size);
  const trueR = e.cloud * kk, near = smooth((trueR / u - 8) / 12), sh = between(o, near), R = Math.max(trueR, 7 * small), h = drawn(o.seed);
  const w = o.wind, de = w === null ? 0 : Math.sin(w), ds = w === null ? 0 : -Math.cos(w);
  const fire = colourOf(o, 'fireColour');
  // The slopes round the vent; far out a dark spot.
  const ground = part('ground'), slopes = e.slopes * kk * partSize(ground), gA = m.ground * l.slopes * o.stays * Math.min(1, ground), closeTo = smooth((slopes / u - 4) / 6);
  if (ground > 0) {
    if (closeTo < 1) L.spot(SPOT.dot, o.x, o.y, even(sh, Math.max(5.4 * small, 1.2 * slopes)), o.seed, 0.72 * gA * (1 - closeTo), INK);
    if (closeTo > 0) { const a = h() * TAU; L.spot(SPOT.slopes, o.x, o.y, turned(sh, Math.cos(a), Math.sin(a), 1.25 * slopes, 1.25 * slopes), o.seed, 0.94 * gA * closeTo, WHITE); }
  }
  // The glow at the vent, over the ground and under the cloud; it shows through the column's thin parts too (`heat`).
  // (At sea it stays, fainter, for as long as it erupts: a vent that throws a plume stands above the water. D13008.)
  const sea = !!o.land && !o.land(o.x, o.y), glow = part('glow'), vent = Math.max(e.vent * kk, 1.5 * small), lit = glow * l.glow * o.stays * (t < 20 ? smooth((t - 0.1) / 1) * (sea ? 1 - 0.45 * smooth((t - 6) / 8) : 1) : sea ? 0.55 : 1);
  // (Once its burst and its plume are over it draws back into the crater: no lamp on the mountain.)
  const calm = smooth((t - 12) / 8) * (1 - smooth(l.plume / 0.4));
  if (lit > 0) {
    L.light(o.x, o.y, even(sh, lerp(5.5, 2.2, calm) * vent), rgb(fire), lerp(0.5, 0.3, calm) * lit, LIGHT.soft, true);
    L.light(o.x, o.y, even(sh, Math.max(lerp(2, 0.95, calm) * vent, 3.1 * small)), rgb(fire), lerp(1, 0.9, calm) * lit, LIGHT.core, true);
  }
  const flash = part('glow');
  if (m.flash > 0 && flash > 0) L.light(o.x, o.y, even(sh, Math.max(0.55 * R, 11 * small)), [1, 0.86, 0.6], 0.85 * m.flash * flash * o.stays, LIGHT.soft);
  const shock = part('shock');
  if (m.shock && shock > 0 && o.size >= 4) { const far = Math.max(e.shock * kk, 26 * small); L.ripple(o.x, o.y, sh, 0, 0, m.shock.out * far, clamp(0.011 * far, 1.2 * u, 2.6 * u) * partSize(shock), 0.8 * m.shock.alpha * shock * o.stays * Math.max(near, 0.5), true); }

  const colour = colourOf(o, 'cloudColour'), wideOf = (0.26 * R) / u, v0 = fineOf(u);
  // (Seen from far the glow in the cloud is a sign of the vent, as wide as the column; the nearer one comes the closer it
  // keeps to the vent itself.)
  const close = smooth((R / u - 160) / 500), keep = (r: Rows, from: number, wide: number) => {
    if (close > 0) for (let i = from, d = r.data, q = from * r.width; i < r.n; i++, q += r.width) d[q + 8] *= lerp(1, Math.exp(-(((d[q] - o.x) ** 2 + (d[q + 1] - o.y) ** 2) / (wide * vent) ** 2)), close);
  };
  // The plume: puffs carried downwind from the vent, wider and thinner the farther; as it ends it leaves the vent first.
  const plume = part('plume'), on = m.plume * (l.plume > 0 ? Math.min(1, 1.4 * l.plume) : 0) * o.stays;
  const long = 8 * R * (0.35 + 0.65 * m.plume), gone = 1 - l.plume, flow = 1.15 * o.age + (t < 60 ? 0.012 * t : 0);
  if (plume > 0 && on > 0) {
    const r = puffs(L, colour, fire, wideOf), n = w === null ? 0 : clamp(16 + long / (4.6 * v0), 7, (150 * u) / v0) * finer(o, R), hp = drawn(o.seed ^ 0x21), bend = 0.9 * (hp() - 0.5), ph = TAU * hp(), g0 = hp();
    for (let i = 0; i < n; i++) {
      const g = spread(i, g0) + flow, f = g - Math.floor(g), c = hp() + hp() - 1, sz = hp(), lot = hp(), sd = hp() * 997 + 13 * (Math.floor(g) % 7);
      // (Near the vent they are closer together, as the column feeds them; farther out a haze drawn out along the wind, and
      // so are its sides: no rope, a fan.)
      const v = f ** 1.3, a = v * long, wide = R * (0.06 + 2.1 * v ** 1.1), soft0 = smooth((v - 0.05 + 0.2 * (lot - 0.5) * smooth(v / 0.12)) / 0.4);
      const there = smooth((v - 1.15 * gone + 0.12) / 0.12);
      if (there <= 0) continue;
      const off = c * wide * 0.8 + R * 0.75 * bend * v * v + 0.16 * R * Math.sin(5.2 * v + ph) * v, pe = a * de - off * ds, ps = a * ds + off * de;
      const size = R * (0.085 + 0.95 * v ** 0.95) * lerp(0.62, 1.25, sz) * partSize(plume), by = clamp((1.15 * long * v ** 0.23) / (n * size), lerp(2.6, 1, smooth((R / u - 10) / 16)), 9), side = smooth((Math.abs(c) - 0.5) / 0.4) * smooth((v - 0.04) / 0.16), soft = Math.max(soft0, 0.8 * smooth((by - 1.3) / 2), 0.7 * side), thin = smooth(2.2 * soft);
      heap(r, o, by > 1.6 ? longer(sh, de, ds, by) : drawnOut(sh, de, ds, 1 + 0.9 * soft), o.x + sh[0] * pe + sh[2] * ps, o.y + sh[1] * pe + sh[3] * ps, size * grown(i, n), 0.24 * R * (1 - v) ** 2 * lerp(0.4, 1, lot), 0, 0.3 * lot * (1 - v), on * there * Math.min(1, plume) * smooth(f / 0.05) * lerp(1, (1 - v) ** 1.1 * lerp(0.95, 0.42, soft) * lerp(0.7, 1, lot), thin), sd, soft);
    }
    // Its shadow on the ground, to the south-east.
    if (w !== null && near > 0) { const mid = 0.34 * long, sx = 0.22 * R; L.shade(o.x + sh[0] * (mid * de + sx) + sh[2] * (mid * ds + sx), o.y + sh[1] * (mid * de + sx) + sh[3] * (mid * ds + sx), turned(sh, de, ds, 0.42 * long, 0.42 * R), 0.3 * on * near * smooth(R / u / 40) * Math.min(1, plume) * (1 - gone)); }
    // The column itself, from above: a knot of puffs over the vent, highest of all, glowing in its folds.
    const c = Math.round(9 * Math.max(0.5, finer(o, R))), boil = 0.9 * o.age + (t < 60 ? 0.05 * t : 0), hc = drawn(o.seed ^ 0x22), first = r.n;
    for (let i = 0; i < c; i++) {
      const g = hc() + boil * 1.6, f = g - Math.floor(g), a = TAU * (hc() + 0.618 * Math.floor(g)), d = 0.17 * R * Math.sqrt(f), pe = d * Math.cos(a) + 0.12 * R * f * de, ps = d * Math.sin(a) + 0.12 * R * f * ds;
      heap(r, o, sh, o.x + sh[0] * pe + sh[2] * ps, o.y + sh[1] * pe + sh[3] * ps, R * lerp(0.1, 0.16, hc()), 0.34 * R * (1 - 0.5 * f), 0.62 * Math.min(1, lit) * (1 - f), 0.2, on * l.plume * Math.min(1, plume) * smooth(f / 0.12) * (1 - smooth((f - 0.8) / 0.2)), hc() * 997, 0);
    }
    keep(r, first, 2.6);
  }
  // The first burst's great cloud, pushed out from its middle; the wind takes it and it breaks up.
  const cloud = part('cloud');
  if (cloud > 0 && m.cloud) {
    const Rc = m.cloud.size * R * partSize(cloud), be = de * m.cloud.drift * R, bs = ds * m.cloud.drift * R, a0 = Math.min(1, cloud) * m.cloud.alpha * o.stays;
    L.shade(o.x + sh[0] * (be + 0.36 * Rc) + sh[2] * (bs + 0.36 * Rc), o.y + sh[1] * (be + 0.36 * Rc) + sh[3] * (bs + 0.36 * Rc), even(sh, 1.28 * Rc), 0.5 * a0 * near);
    const r = puffs(L, colour, fire, wideOf), first = r.n;
    billows(r, o, sh, 0x23, { e: be, s: bs, R: Rc, high: 0.42 * m.cloud.high, heat: m.cloud.heat * Math.min(1, glow), soot: 0.16 + 0.3 * m.cloud.heat, alpha: a0, soft: 0.75 * smooth((t - 9) / 9), boil: 0.028 * t, along: w === null ? 1 : 1 + 0.45 * m.cloud.drift, de, ds });
    keep(r, first, 5.5);
  }
  // (The vent's light on what is above it.)
  if (lit > 0) L.light(o.x, o.y, even(sh, Math.max(3.2 * vent, 4 * small)), rgb(fire), 0.34 * lit * (1 - calm) * (m.cloud ? 1 - 0.8 * m.cloud.alpha * smooth((t - 2) / 2) : 1), LIGHT.soft);
}

// ---- An impact: a trail of fire comes in, a flash, a fireball, the ground thrown up and out in a ring, dust that the
// wind takes, a shock running out; the crater with what it threw out round it, burnt and flattened land, and for days fires.

function impact(L: RealLayers, o: RealOne): void {
  const u = o.unit, small = o.style?.trueSize ? 0 : o.share * o.thin * u, z = impactKm(o.size), kk = o.k * (o.style?.larger ?? 1);
  const part = (p: RealPart) => partOf(o.style, p), t = playTime(o.sec, o.pace, o.style?.playSeconds), m = impactMoment(t), l = impactLeft(o.age), h = drawn(o.seed);
  const C = z.crater * kk, near = smooth((z.burnt * kk / u - 9) / 14), sh = between(o, near), dry = !o.land || landRound(o, sh, Math.max(1.8 * C, 3 * u));
  const turn = TAU * h(), ground = part('ground'), crater = part('crater');
  if (dry) {
    if (ground > 0) {
      const r = Math.max(z.burnt * kk * partSize(ground), 7.6 * small), a = 0.9 * m.ground * l.burnt * o.stays * Math.min(1, ground) * lerp(0.85, 1, near), whole = smooth((near - 0.1) / 0.6);
      if (whole < 1) L.spot(SPOT.dot, o.x, o.y, turned(sh, Math.cos(turn), Math.sin(turn), r, r), o.seed, a * (1 - whole), [0.15, 0.115, 0.09]);
      if (whole > 0) L.spot(SPOT.burnt, o.x, o.y, turned(sh, Math.cos(turn), Math.sin(turn), r, r), o.seed, a * whole, INK);
    }
    // (The crater keeps a least size, so that it is seen as one from far.)
    if (crater > 0) { const rc = Math.max(C * partSize(crater), 2.5 * small), share = 0.2; L.spot(rc > 9 * u ? SPOT.crater : SPOT.small, o.x, o.y, turned(sh, Math.cos(turn), Math.sin(turn), rc / share, rc / share), o.seed, m.ground * Math.max(l.crater, l.thrown) * o.stays * Math.min(1, crater), rgb(colourOf(o, 'groundColour')), share, clamp((Math.log10(o.size) - 2.5) / 1.2)); }
  }
  // Fires in the burnt land, for some days.
  const fires = part('fires'), on = m.fires * l.fires * o.stays * fires;
  if (fires > 0 && on > 0 && dry) {
    if (near < 1) L.light(o.x, o.y, even(sh, 5 * small), EMBER, 0.85 * Math.min(1, on) * (1 - near), LIGHT.core, true);
    const hf = drawn(o.seed ^ 0x31), hx = drawn(o.seed ^ 0x34);
    if (near > 0) for (let i = 0, n = Math.min((16 + 22 * hf()) * Math.max(0.4, o.detail), 3 + (0.7 * z.burnt * kk) / u); i < n; i++) {
      const a = TAU * hf(), d = lerp(1.6 * C, 0.85 * z.burnt * kk, hf() ** 0.8), own = lerp(0.45, 1, hf()), v = clamp((on - (1 - own) * 0.9) / 0.35) * grown(i, n, 0.25 * n), pe = d * Math.cos(a), ps = d * Math.sin(a), x = o.x + sh[0] * pe + sh[2] * ps, y = o.y + sh[1] * pe + sh[3] * ps, sz = hf(), b = TAU * hx();
      if (o.land && !o.land(x, y)) continue;
      const half = Math.max(3.4 * u, lerp(0.02, 0.055, sz) * z.burnt * kk), wide = smooth((half / u - 7) / 5);
      if (wide < 1) L.light(x, y, even(sh, half * (1 - 0.4 * wide)), EMBER, near * v * own * (1 - wide) ** 2, LIGHT.core, true);
      // (Seen from near no lamp, but land on fire; its black ground shows only once the lamp is out, or the two would be an eye.)
      if (wide > 0) L.spot(SPOT.fire, x, y, turned(sh, Math.cos(b), Math.sin(b), 1.15 * half, 1.15 * half), o.seed + 31 * i, near * v * wide * wide, EMBER, v * lerp(0.7, 1, own) * wide, 0);
    }
  }
  if (t >= 20) return;
  const F = Math.max(z.fireball * kk, 5 * small), fireC = colourOf(o, 'fireColour');
  // What falls: its trail, from a side by lot.
  const streak = part('streak'), side = TAU * h();
  if (m.streak && streak > 0) {
    const a = side, e = Math.cos(a), s = Math.sin(a), long = Math.max((55 + 14 * z.crater) * kk, 70 * small), back = 1.5 * long * (1 - m.streak.come), hw = Math.max(2.4 * small, 1.3 * u, 0.9 * C) * partSize(streak), mid = back + 0.5 * long;
    L.light(o.x - (sh[0] * e + sh[2] * s) * mid, o.y - (sh[1] * e + sh[3] * s) * mid, turned(sh, e, s, 0.5 * long, hw), t < 0.6 ? mix(rgb(fireC), WHITE, 0.45) : mix(rgb(fireC), WHITE, 0.2), m.streak.alpha * streak * o.stays, LIGHT.trail);
  }
  const flash = part('flash');
  if (m.flash > 0 && flash > 0) L.light(o.x, o.y, even(sh, Math.max(0.36 * z.shock * kk, 20 * small) * partSize(flash)), [1, 0.985, 0.94], 1.25 * m.flash * flash * o.stays, LIGHT.soft);
  const ball = part('fireball');
  if (m.fireball && ball > 0) { const r = F * m.fireball.size * partSize(ball); L.light(o.x, o.y, even(sh, 2.1 * r), rgb(fireC), 0.8 * m.fireball.alpha * ball * o.stays, LIGHT.soft); L.light(o.x, o.y, even(sh, 0.95 * r), mix(rgb(fireC), WHITE, 0.35 + 0.45 * m.fireball.alpha), 1.35 * m.fireball.alpha ** 1.7 * ball * o.stays, LIGHT.soft); }
  const shock = part('shock');
  if (m.shock && shock > 0) { const far = Math.max(z.shock * kk, 30 * small); L.ripple(o.x, o.y, sh, 0, 0, m.shock.out * far, clamp(0.0085 * far, 1.3 * u, 3 * u) * partSize(shock), 0.95 * m.shock.alpha * shock * o.stays * Math.max(near, 0.6), true); }
  const cloud = part('cloud');
  if (cloud <= 0) return;
  // (At sea it throws up water and steam.)
  const dust = dry ? colourOf(o, 'cloudColour') : '#e9eef0', soil = dry ? colourOf(o, 'groundColour') : '#dfe8ec';
  const T = Math.max(z.thrown * kk, 5 * small) * partSize(cloud), B = Math.max(z.cloud * kk, 7 * small) * partSize(cloud);
  const w = o.wind, de = w === null ? 0 : Math.sin(w), ds = w === null ? 0 : -Math.cos(w);
  if (m.cloud) {
    const Rc = m.cloud.size * B, be = de * m.cloud.drift * B, bs = ds * m.cloud.drift * B, a0 = m.cloud.alpha * Math.min(1, cloud) * o.stays, tall = 1 - 0.62 * smooth((t - 4) / 8);
    L.shade(o.x + sh[0] * (be + 0.25 * Rc) + sh[2] * (bs + 0.25 * Rc), o.y + sh[1] * (be + 0.25 * Rc) + sh[3] * (bs + 0.25 * Rc), even(sh, 1.2 * Rc), 0.42 * a0 * near);
    billows(puffs(L, dust, fireC, (0.22 * B) / u), o, sh, 0x32, { e: be, s: bs, R: Rc, high: 0.42 * tall, heat: m.cloud.heat, soot: 0.35 * m.cloud.heat, alpha: a0, soft: 0.85 * smooth((t - 6) / 10), boil: 0.02 * t, along: w === null ? 1 : 1 + 0.6 * m.cloud.drift, de, ds });
  }
  if (m.thrown) {
    // The ground itself, thrown out in jets like a splash, from under the cloud: each as far and as thick as its lot
    // says, a string of clods that are largest at its foot and fray out at its head.
    const v = fineOf(u), r = puffs(L, soil, fireC, (0.08 * T) / u, 0.5), jets = clamp(11 + T / (2.5 * v), 9, (43 * u) / v) * finer(o, T), t0 = drawn(o.seed ^ 0x33)(), out = m.thrown.out, flies = 4 * out * (1 - out), each = clamp(T / (6.5 * v), 3, 8);
    for (let i = 0; i < jets; i++) {
      const ht = drawn((o.seed ^ 0x33) + 7919 * (i + 1)), a = TAU * (way2(i, t0) + 0.05 * (ht() - 0.5)), far = lerp(0.8, 2.6, ht() ** 1.8), wide = lerp(0.6, 1.25, ht()) * grown(i, jets, 0.25 * jets), bend = 0.24 * (ht() - 0.5), n = each * lerp(0.7, 1.5, (far - 0.8) / 1.8), f0 = ht();
      for (let k = 0; k < n; k++) {
        const f = spread(k, f0), d = out * far * T * lerp(0.4, 1, f), at = a + bend * f + (0.16 * (ht() - 0.5) * T) / Math.max(d, 0.3 * T), pe = d * Math.cos(at), ps = d * Math.sin(at);
        RealLayers.puff(r, o.x + sh[0] * pe + sh[2] * ps, o.y + sh[1] * pe + sh[3] * ps, drawnOut(sh, Math.cos(at), Math.sin(at), 1.15 + 2.2 * f), T * wide * grown(k, n) * lerp(0.15, 0.055, f) * lerp(0.75, 1.3, ht()) * (0.55 + 0.6 * out), 0.6 * T * flies * lerp(0.3, 1, ht()), 0.8 * Math.max(0, 1 - 2.6 * out - 0.4 * f), 0.4, m.thrown.alpha * lerp(1, 0.75, f) * Math.min(1, cloud) * o.stays, ht() * 997, 0.25 + 0.6 * f);
      }
    }
  }
}
/** Whether it strikes land: at its middle, or for a third round its crater (one by the shore or in a lake throws up ground, not water alone). */
function landRound(o: RealOne, sh: readonly number[], r: number): boolean {
  if (o.land!(o.x, o.y)) return true;
  let n = 0;
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, pe = r * Math.cos(a), ps = r * Math.sin(a); if (o.land!(o.x + sh[0] * pe + sh[2] * ps, o.y + sh[1] * pe + sh[3] * ps)) n++; }
  return n >= 4;
}

// ---- A nuclear accident: a blast and its steam; the core burning on for ten days under a thin plume; the ruined site,
// and from some weeks after the forest downwind dead and rust-brown for years.

// (D13008: far out each part keeps a least size on the screen, as a strike's do, about twice what it had: true to size it
// was a speck from a country's size outwards.)
function accident(L: RealLayers, o: RealOne): void {
  const u = o.unit, small = o.style?.trueSize ? 0 : o.share * o.thin * u, z = accidentKm(o.size), kk = o.k * (o.style?.larger ?? 1);
  const part = (p: RealPart) => partOf(o.style, p), t = playTime(o.sec, o.pace, o.style?.playSeconds), m = accidentMoment(t), l = accidentLeft(o.age), h = drawn(o.seed);
  const burst = z.burst * kk, near = smooth((burst / u - 6) / 10), sh = between(o, near);
  const w = o.wind ?? TAU * h(), de = Math.sin(w), ds = -Math.cos(w), blown = o.wind !== null;
  const forest = part('forest');
  if (forest > 0 && l.forest > 0) { const half = Math.max(0.62 * z.forest * kk, 11 * small) * partSize(forest), mid = 0.86 * half; L.spot(SPOT.forest, o.x + sh[0] * mid * de + sh[2] * mid * ds, o.y + sh[1] * mid * de + sh[3] * mid * ds, turned(sh, de, ds, half, 0.5 * half), o.seed, 0.96 * l.forest * o.stays * Math.min(1, forest), rgb(colourOf(o, 'groundColour'))); }
  const ground = part('ground'), site = 1.7 * z.site * kk * partSize(ground);
  if (ground > 0) {
    const a = h() * TAU, r = Math.max(site, 6.5 * small), v = 0.95 * m.ground * l.site * o.stays * Math.min(1, ground), whole = smooth((r / u - 8.5) / 6);
    if (whole < 1) L.spot(SPOT.dot, o.x, o.y, turned(sh, Math.cos(a), Math.sin(a), r, r), o.seed, v * (1 - whole), INK);
    if (whole > 0) L.spot(SPOT.site, o.x, o.y, turned(sh, Math.cos(a), Math.sin(a), r, r), o.seed, v * whole, INK);
  }
  const glow = part('glow'), on = glow * m.glow * l.glow * o.stays;
  // (Its core on fire: from far a lamp that marks the place; from near embers in the ruin, their light on the ground about them.)
  if (on > 0) {
    const r = Math.max(0.55 * z.site * kk, 5 * small), close = smooth((r / u - 8) / 7), halo = smooth((r / u - 3.6) / 8);
    L.light(o.x, o.y, even(sh, lerp(2.6, 1.3, halo) * r), [1, 0.36, 0.1], lerp(0.5, 0.22, halo) * on, LIGHT.soft, true);
    if (close < 1) L.light(o.x, o.y, even(sh, r * (1 - 0.4 * close)), [1, 0.48, 0.16], on * (1 - close) ** 2, LIGHT.core, true);
    if (close > 0) L.spot(SPOT.fire, o.x, o.y, even(sh, 0.62 * r), o.seed, Math.min(1, on) * close * close, [1, 0.46, 0.12], Math.min(1, on) * close, 1);
  }
  const flash = part('flash');
  if (m.flash > 0 && flash > 0) L.light(o.x, o.y, even(sh, Math.max(1.9 * burst, 24 * small) * partSize(flash)), [1, 0.93, 0.78], 1.15 * m.flash * flash * o.stays, LIGHT.soft);
  const cloud = part('cloud');
  if (cloud <= 0) return;
  const R = Math.max(burst, 10 * small) * partSize(cloud), colour = colourOf(o, 'cloudColour');
  // Steam and smoke rising for as long as the core burns: a thin plume.
  const stands = l.glow * m.glow * o.stays * Math.min(1, cloud);
  if (stands > 0 && m.trail > 0) {
    const v0 = fineOf(u), r = puffs(L, colour, undefined, (0.42 * R) / u), long = blown ? 7 * R : 0, n = (blown ? clamp(10 + long / (7 * v0), 6, ((44 + 56 * smooth((R / u - 40) / 160)) * u) / v0) : 7) * finer(o, R), flow = 2.3 * o.age + (t < 60 ? 0.016 * t : 0), hp = drawn(o.seed ^ 0x41), bend = hp() - 0.5, g0 = hp();
    for (let i = 0; i < n; i++) {
      const g = spread(i, g0) + flow, f = g - Math.floor(g), c = hp() + hp() - 1, sz = hp(), lot = hp(), v = f ** 1.2, a = v * long, off = c * R * (0.08 + 0.5 * v) + 0.6 * bend * R * v * v, pe = blown ? a * de - off * ds : 0.3 * R * c, ps = blown ? a * ds + off * de : 0.3 * R * (lot - 0.5);
      // (It has only come so far downwind yet.)
      const there = m.trail < 1 ? smooth((1.12 * m.trail - v) / 0.12) : 1;
      const size = R * (0.12 + 0.5 * v ** 0.75) * lerp(0.7, 1.25, sz), by = blown ? clamp((1.15 * long * v ** 0.17) / (n * size), lerp(2.6, 1, smooth((R / u - 10) / 16)), 9) : 1, soft = Math.max(smooth((v - 0.02) / 0.4), 0.8 * smooth((by - 1.3) / 2));
      heap(r, o, by > 1.6 ? longer(sh, de, ds, by) : blown ? drawnOut(sh, de, ds, 1 + 0.7 * v) : sh, o.x + sh[0] * pe + sh[2] * ps, o.y + sh[1] * pe + sh[3] * ps, size * grown(i, n), 0.22 * R * (1 - v) ** 2, 0.3 * Math.min(1, on) * Math.max(0, 1 - 6 * v), 0.4 * (1 - v) * lot, 0.75 * stands * there * smooth(f / 0.08) * (1 - v) ** 1.1 * lerp(0.6, 1, lot), hp() * 997, soft);
    }
  }
  if (m.cloud) {
    const Rc = m.cloud.size * 1.35 * R, be = blown ? de * m.cloud.drift * R : 0, bs = blown ? ds * m.cloud.drift * R : 0, a0 = m.cloud.alpha * Math.min(1, cloud) * o.stays;
    L.shade(o.x + sh[0] * (be + 0.35 * Rc) + sh[2] * (bs + 0.35 * Rc), o.y + sh[1] * (be + 0.35 * Rc) + sh[3] * (bs + 0.35 * Rc), even(sh, 1.2 * Rc), 0.4 * a0 * near);
    billows(puffs(L, colour, undefined, (0.42 * R) / u), o, sh, 0x42, { e: be, s: bs, R: Rc, high: 0.4, heat: 0.7 * Math.max(0, 1 - t / 2.2), soot: 0.3 * Math.max(0, 1 - t / 4), alpha: a0, soft: 0.85 * smooth((t - 4) / 7), boil: 0.03 * t, along: blown ? 1 + 0.4 * m.cloud.drift : 1, de, ds });
  }
}

// ---- A slow one from far out, where what it covers is too small to see, and where it begins: a burning point, a blot
// of water, a patch of straw.

function fromFar(L: RealLayers, o: RealOne): void {
  const u = o.unit, small = o.style?.trueSize ? 0 : o.share * o.thin * u, on = 1 - smooth(((o.reach ?? 0) * o.k / u - 5) / 8), l = o.left ?? 1;
  if (!(on > 0) || small <= 0) return;
  const dot = (r: number, c: RGB, a: number) => L.spot(SPOT.dot, o.x, o.y, even(o.round, r), o.seed, a * on * o.stays, c);
  if (o.kind === 'wildfire') {
    const runs = o.runs ?? 1, fires = partOf(o.style, 'fires');
    if (partOf(o.style, 'ground') > 0) dot(6 * small, INK, 0.8 * l);
    if (fires > 0 && runs > 0) { const c = rgb(colourOf(o, 'fireColour')); L.light(o.x, o.y, even(o.round, 15 * small), c, 0.5 * runs * on * o.stays * fires, LIGHT.soft, true); L.light(o.x, o.y, even(o.round, 6.5 * small), c, runs * on * o.stays * fires, LIGHT.core, true); }
  } else if (o.kind === 'flood') { if (partOf(o.style, 'water') > 0) dot(6 * small, mix(rgb(colourOf(o, 'groundColour')), [0.5, 0.425, 0.315], 0.4), 0.95 * (o.runs ?? 1)); }
  else if (partOf(o.style, 'dry') > 0) dot(7 * small, rgb(colourOf(o, 'groundColour')), 0.9 * l);
}
