// A galaxy's star clouds, look 2 (D904; the Galaxy Studio, step 4b; the plan D488, section 4, "The look: texture at
// every scale"): its young light as things, not as noise. For studio galaxies made from step 4b on (`gen.look` 2); today's
// galaxies and every one made before keep look 1 (galaxy-content.ts `cloudData`, the maps' MAP_FS), unchanged.
// - Young light is a hierarchy whose sizes are in light-years, whatever the galaxy's size (only a small galaxy holds
//   no complex wider than a quarter of its radius): complexes of 1,000 to 6,000 light-years strung along the arms like
//   beads, each holding groups of 100 to 1,000, each holding clusters of 10 to 100. Larger ones grow rarer as a power.
// - Glowing (pink) regions, 30 to 3,000 light-years across, as bright for their size, in chains on the arms' inner side
//   just outside the dust lanes, thickest by the complexes; the larger ones now and then a ring round a cavity; each
//   with a white-blue heart (its young cluster).
// - Spurs of small groups trailing from the arms' outer side, more open than the arms; the arms breaking up into lone
//   knots at their ends; a few lone knots in the outer disc; a complex at each end of a bar, where its arms begin.
// - About 40 % of the arms' young light stays smooth (the face-on maps' own, MAP2_FS); the clouds carry the rest, taken
//   from the arms' light where they lie, so the galaxy's young light is about as much as look 1's.
// Each cloud is placed in the arms' own frame and drawn where the 3D's push takes it there (galaxy-ride.ts, `pushAt`), so
// it lies on the arm as drawn. Every complex has random numbers of its own (from the disc's seed, its arm and its place
// along it), so a small change of the shape moves the clouds rather than drawing new ones. Pure arithmetic: the same
// in Node and the browser. Frozen with look 2 once released: a change is look 3.
import type { GalaxyArm } from './legacy/galaxy-v1.ts';
import { hash4, type StudioModel } from './galaxy-shape.ts';
import { pushAt } from './galaxy-ride.ts';
import { LOOK2 } from './galaxy-glsl.ts';
import { raggedLight, raggedNumbers, raggedShares, burstRadius, scatteredAt } from './galaxy-ragged.ts';

const RAD = Math.PI / 180;

/**
 * The numbers each cloud is given to the graphics card as: where it is drawn (x, y, light-years); its long and short
 * half-axes (light-years); its peak light (the face-on maps' units); its kind; its long axis' angle (radians); the turn
 * of its ragged edge.
 */
export const CLOUD_FLOATS = 8;
/** Its kinds: young stars; glowing gas (pink) with a white-blue heart; a ring of glowing gas round a cavity, its heart within. */
export const CLOUD_KIND = { stars: 0, glow: 1, ring: 2 } as const;
/** How much of the arms' young light stays smooth, in the face-on maps (MAP2_FS); the clouds carry the rest. */
export const SMOOTH_SHARE = LOOK2.smooth;
/** The most clouds a galaxy holds (a giant's clusters are left in their groups' light beyond it). */
export const MOST_CLOUDS = 200_000;

/** The hierarchy's numbers (light-years; shares of light). */
const C = {
  /** Complexes: across, the smallest and largest (and no more than a quarter of the galaxy's radius); how fast larger ones grow rarer. */
  complex: { lo: 1000, hi: 6000, slope: 1.8, ofRadius: 0.25 },
  /** From one complex to the next along the arm: so many times its size, and more; sparser where the arm fades. */
  gap: { least: 0.8, more: 1.0, add: 500, sparse: 0.12 },
  /** Across the arm (shares of its width): most near its ridge, fewer further out on its outer side (an exponential tail of this mean), within bounds. */
  across: { from: -0.3, tail: 0.55, lo: -0.35, hi: 1.9 },
  /** How much longer than wide (along the arm), at least and more. */
  stretch: { least: 1.25, more: 1.1 },
  /**
   * Groups in a complex: about so many for one 1,500 light-years across, growing as its size to this power; their sizes
   * and law (no more than a share of the complex's); the light the complex keeps as its own glow; about a few centres of
   * their own (so far out, in its half-axes), each so widely scattered; their light as their size to a power, and how
   * much it varies.
   */
  groups: { per: 18, power: 1.4, lo: 140, hi: 1000, slope: 1.2, ofComplex: 0.6, keep: 0.15, subs: 0.7, scatter: 0.75, centres: [1, 2], bright: 1.5, spread: 0.6 },
  /** Clusters in a group: a few, more in a larger one; their sizes; the group's own glow. */
  clusters: { least: 1, more: 4, perLy: 1 / 250, lo: 10, hi: 100, slope: 1.5, ofGroup: 0.5, keep: 0.6 },
  /** Spurs: the share of complexes that trail one, its groups, how much of the complex's light it takes. */
  spur: { share: 0.3, least: 2, more: 4, light: 0.25, turn: [25, 20], step: [500, 500], lo: 100, hi: 500 },
  /**
   * Glowing regions: their sizes and law; across the arm (shares of its width); in a complex (count for one 1,500
   * light-years across, light as a share of its young light); along the arm between, in clumps (the gap from one to the
   * next, least and more on average; how many in a clump, how far along it spreads; light per light-year as a share of the
   * young light's); from what size a region is a complex of knots (their count, sizes, the light its glow keeps), now and
   * then a ring round a cavity.
   */
  glow: { lo: 60, hi: 3000, slope: 1.2, across: -0.42, spread: 0.15, inComplex: 4, complexLight: 0.1, gap: [1500, 4000], clump: 8, clumpAlong: [500, 900], armLight: 0.04, knotsFrom: 250, knots: [3, 4], knotSize: [0.12, 0.25], keep: 0.35, rings: 0.2 },
  /**
   * Knots of young stars about the disc, between the arms as on them (a small part of its young light: as bright for
   * their size as the arm's ridge, times `light`): so many per million square light-years of the disc where its young
   * light is as at a quarter of its radius, fewer as it fades; their sizes; each with a few groups in it; how many have a
   * glowing region; in strings of a few (at least, and more), so far apart, trailing more openly than the arms by so
   * many degrees and more.
   */
  field: { per: 0.75, lo: 200, hi: 1000, slope: 1.4, light: 2.0, groups: [2, 3], keep: 0.3, glow: 0.2, from: 0.12, to: 0.95, most: 12000, string: [2, 3], step: [350, 450], turn: [20, 30] },
  /** Lone knots in the outer disc: per 1,000 light-years of radius; where (shares of the radius); sizes; how bright beside an arm's group there. */
  lone: { per: 1.2, from: 0.8, to: 1.12, lo: 100, hi: 700, slope: 1.6, light: 0.35, alongArms: 0.55 },
} as const;

/** A seeded stream of numbers in [0, 1) (mulberry32), from up to four whole numbers. */
export function stream(a: number, b: number, c: number, d: number): () => number {
  let s = hash4(a, b, c, d);
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** About a normal number (the sum of four uniform ones, scaled: within ±3.5). */
export const gauss = (u: () => number): number => (u() + u() + u() + u() - 2) * 1.7320508;
export const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
export const sm = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** A size between lo and hi, larger ones rarer as a power: N(larger than D) as D to the -g. */
export const sizeOf = (u: number, lo: number, hi: number, g: number): number => law(lo, hi, g)(u);
/** The same law as a function of u, worked out once for its bounds. */
function law(lo: number, hi: number, g: number): (u: number) => number {
  const a = Math.pow(lo, -g), d = a - Math.pow(hi, -g), e = -1 / g;
  return (u) => Math.pow(a - u * d, e);
}
/** The mean of D² over that law. */
function meanSquare(lo: number, hi: number, g: number): number {
  const k = g / (Math.pow(lo, -g) - Math.pow(hi, -g));
  return Math.abs(g - 2) < 1e-9 ? k * Math.log(hi / lo) : (k * (Math.pow(hi, 2 - g) - Math.pow(lo, 2 - g))) / (2 - g);
}

/** The clouds, written as the graphics card takes them. */
class Clouds {
  data = new Float32Array(CLOUD_FLOATS * 4096);
  n = 0;
  add(x: number, y: number, a: number, b: number, lum: number, kind: number, angle: number, turn: number): void {
    if (!(lum > 0) || this.n >= MOST_CLOUDS) return;
    if ((this.n + 1) * CLOUD_FLOATS > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    const o = this.n++ * CLOUD_FLOATS, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = a; d[o + 3] = b; d[o + 4] = lum; d[o + 5] = kind; d[o + 6] = angle; d[o + 7] = turn;
  }
  /** Young stars of `light` (the maps' units times light-years squared) in an oval of half-axes a by b. */
  stars(x: number, y: number, a: number, b: number, light: number, angle: number, turn: number): void {
    this.add(x, y, a, b, (2 * light) / (Math.PI * a * b), CLOUD_KIND.stars, angle, turn);
  }
  /** A glowing region of `light` (glowing gas), round, or a ring round a cavity. */
  glow(x: number, y: number, r: number, light: number, ring: boolean, turn: number): void {
    this.add(x, y, r, r, ring ? light / (1.519 * r * r) : (2 * light) / (Math.PI * r * r), ring ? CLOUD_KIND.ring : CLOUD_KIND.glow, 0, turn);
  }
}

/** An arm as the clouds are laid along it. */
export interface Arm { a: GalaxyArm; tan: number; sp: number; cp: number; k: number }
export const armOf = (a: GalaxyArm, k: number): Arm => ({ a, k, tan: Math.tan(a.pitch * RAD), sp: Math.sin(a.pitch * RAD), cp: Math.cos(a.pitch * RAD) });
/** The arm's angle (degrees, as the shaders' beta) at a radius; its radius at an angle. */
export const betaAt = (f: Arm, r: number): number => f.a.betaRef - Math.log(r / f.a.rRef) / f.tan / RAD;
export const radiusAt = (f: Arm, beta: number): number => f.a.rRef * Math.exp(-(beta - f.a.betaRef) * RAD * f.tan);
/**
 * A place in the arm's frame (before the push): from where the arm passes radius r, `u` light-years along it (outward)
 * and `v` across it (outward positive: the maps' distance from the arm, `d`); and the way along the arm there (radians).
 */
export function onArm(f: Arm, r: number, u: number, v: number): { x: number; y: number; way: number } {
  const rr = Math.max(1, r + u * f.sp), th = Math.PI - betaAt(f, rr) * RAD, c = Math.cos(th), s = Math.sin(th);
  // (Along: sin p outward and cos p round; across: cos p outward, sin p back.)
  return { x: rr * c + v * (f.cp * c + f.sp * s), y: rr * s + v * (f.cp * s - f.sp * c), way: Math.atan2(f.sp * s + f.cp * c, f.sp * c - f.cp * s) };
}

/**
 * The arm's young light at a radius, as the face-on maps draw it (MAP_FS: its ridge and broad part across it, on
 * average): per light-year along it; its width there; how much its ends, the bar and the disc's edge leave of it.
 */
export function armLight(m: StudioModel, f: Arm, r: number, inner: number): { lam: number; w: number; fade: number } {
  const R = m.radiusLy, a = f.a, beta = betaAt(f, r);
  const edge = 1 - sm(0.84, 1.07, r / R);
  const w = a.width * (0.6 + 0.5 * Math.min(1, r / (R * 0.5))) * (0.8 + 0.55 * a.weight);
  const ends = sm(a.from - 25, a.from + 45, beta) * (1 - sm(a.to - 50, a.to + 25, beta));
  const fade = ends * sm(inner * 0.55, inner * 1.7, r) * edge;
  // (Across the arm: its ridge, 2.45 widths, times the clumps' mean 0.63; its broad part, 0.12 widths.)
  return { lam: 1.6 * Math.exp(-r / (m.disc * 3.5)) * fade * Math.pow(a.weight, 1.6) * 1.66 * w, w, fade };
}

/** Where a place of the arms' frame is drawn: the point the 3D's push takes onto it (from a first guess). */
export function drawnAt(m: StudioModel, qx: number, qy: number, gx = qx, gy = qy): [number, number] {
  let x = gx, y = gy;
  for (let i = 0; i < 16; i++) {
    const [dx, dy] = pushAt(m, x, y), ex = x + dx - qx, ey = y + dy - qy;
    if (ex * ex + ey * ey < 16) break;
    x -= ex * 0.8; y -= ey * 0.8;
  }
  return [x, y];
}

/**
 * A complex as laid (look 3's dust is placed by them, galaxy-dust.ts: D905): its arm, where it lies along it (the radius
 * its middle crosses) and across it (light-years, outward positive), its size across and its half-axes along and across
 * the arm, the arm's width there, its young light; where it is drawn; its spur's way and start (drawn), if it has one.
 */
export interface Complex { k: number; rc: number; D: number; v: number; ha: number; hb: number; w: number; L: number; x: number; y: number; way: number; spur: { way: number; x: number; y: number; n: number } | null }

/** A group (or a spur's or a lone knot): drawn, its own glow, and its clusters' later (when the galaxy is not too large). */
interface Group { x: number; y: number; a: number; b: number; angle: number; light: number; key: [number, number, number] }

/**
 * Look 5's star clouds (D915; the new way of drawing arms, galaxy-arms.ts): laid along the strands (the model's arms are
 * its strands; `bend` moves a place laid by strand k onto an angular course); `share` the arms' young light they carry
 * (look 4's 0.7 at the default kind, less where few stars are born: the rest stays smooth in the maps, so a big-middled
 * spiral's arms are smooth and faint, with few knots); `sparse` how much further apart the complexes are. And drawn so
 * that they read as clouds, not dashes: complexes and groups about round and turned any way, strung along the arm at
 * uneven gaps (some touching, some far apart); spurs bending; the knots between the arms in loose clumps, not straight
 * strings.
 */
export interface CloudsV5 { bend?: (k: number, x: number, y: number) => [number, number]; share: number; sparse: number; fine?: number }
/** The share of the arms' young light the clouds carry (look 5, D915): look 4's at star birth 1 and above, less below it. */
export const cloudShare = (birth: number): number => (1 - SMOOTH_SHARE) * Math.max(0.15, Math.min(1, Math.pow(Math.max(birth, 1e-3), 0.7)));

/**
 * A galaxy's star clouds (look 2): `seed` is its clouds' seed (the 3D's, `noiseSeedOf`), the model its studio shape. The
 * numbers each is drawn with (CLOUD_FLOATS each), as many as there are. `clusters` false: none of the smallest, their
 * light left in their groups (for maps too coarse to hold them: the studio's draft maps). `v5`: look 5's (D915).
 */
export function starClouds(m: StudioModel, seed: number, clusters = true, seen?: Complex[], v5?: CloudsV5): Float32Array {
  const out = new Clouds(), groups: Group[] = [];
  // (Look 5: a place on a strand, bent onto its course; its way there from a place a little further along.)
  const on = !v5?.bend ? onArm : (f: Arm, r: number, u: number, v: number) => {
    const q = onArm(f, r, u, v), q2 = onArm(f, r, u + 60, v), [x, y] = v5.bend!(f.k, q.x, q.y), [x2, y2] = v5.bend!(f.k, q2.x, q2.y);
    return { x, y, way: Math.atan2(y2 - y, x2 - x) };
  };
  const knots = v5 ? v5.share / (1 - SMOOTH_SHARE) : 1;
  // (D918: the share of the new stars left on the arms where they are born elsewhere too; 1, as before, without a ragged part.)
  const onArms = m.ragged ? raggedShares(m.ragged).arms : 1;
  const R = m.radiusLy, inner = m.bar ? m.bar.half * 0.8 : m.bulge * 2.2;
  // (Look 5: a fleecy pattern's complexes smaller, its young light finer-grained, as NGC 4414's: `fine` 0 to 1.)
  const hi = Math.min(C.complex.hi, C.complex.ofRadius * R) * (1 - 0.6 * (v5?.fine ?? 0)), lo = Math.min(C.complex.lo, hi / 3);
  const arms = m.arms.map(armOf);
  const glowTop = Math.min(C.glow.hi, hi / 2), glowSq = meanSquare(C.glow.lo, glowTop, C.glow.slope);

  /**
   * A glowing region, D across, of `light`, where it is drawn: a small one round; a larger one a complex of knots in a
   * faint glow of its own, or now and then a ring round a cavity with knots on its rim.
   */
  const region = (x: number, y: number, D: number, light: number, u: () => number): void => {
    if (D < C.glow.knotsFrom) { out.glow(x, y, D / 2, light, false, u() * 100); return; }
    const ring = u() < C.glow.rings, k = C.glow.knots[0] + Math.floor(u() * (C.glow.knots[1] + 1));
    out.glow(x, y, D / 2, light * C.glow.keep, ring, u() * 100);
    const sizes: number[] = [];
    let sq = 0;
    for (let i = 0; i < k; i++) { const d = D * (C.glow.knotSize[0] + C.glow.knotSize[1] * u()); sizes.push(d); sq += d * d; }
    sizes.forEach((d) => {
      const a = u() * 2 * Math.PI, rr = ring ? D * 0.36 * (0.9 + 0.2 * u()) : D * 0.3 * Math.abs(clamp(gauss(u), -2, 2));
      out.glow(x + rr * Math.cos(a), y + rr * Math.sin(a), d / 2, (light * (1 - C.glow.keep) * d * d) / sq, false, u() * 100);
    });
  };
  /** A glowing region of the arm `f`, D across, just outside its dust lane; drawn from a first guess of the push there (`shift`). */
  const glowOn = (f: Arm, r: number, along: number, w: number, light: number, u: () => number, D: number, shift: [number, number]): void => {
    const q = on(f, r, along, w * (C.glow.across + C.glow.spread * clamp(gauss(u), -2, 2)));
    const [x, y] = drawnAt(m, q.x, q.y, q.x + shift[0], q.y + shift[1]);
    region(x, y, D, light * knots, u);
  };

  /** A complex on arm f at radius rc, D across, of young light L (and its glowing regions, spur and groups). */
  const complex = (f: Arm, rc: number, D: number, L: number, w: number, key: number, u: () => number): void => {
    const v = w * clamp(C.across.from - C.across.tail * Math.log(1 - u()), C.across.lo, C.across.hi);
    // (Look 5: about round, turned any way, so that a chain of them is not a row of dashes.)
    const stretch = v5 ? 1 + 0.45 * u() : C.stretch.least + C.stretch.more * u();
    const ha = (D / 2) * Math.sqrt(stretch), hb = D / 2 / Math.sqrt(stretch);
    const q = on(f, rc, 0, v), [cx, cy] = drawnAt(m, q.x, q.y);
    const shift: [number, number] = [cx - q.x, cy - q.y];
    const angle = q.way + (u() - 0.5) * (v5 ? 2.4 : 0.35);
    // Its spur: small groups trailing from its outer side, more open than the arm (a share of its light).
    let own = L;
    const was: Complex = { k: f.k, rc, D, v, ha, hb, w, L, x: cx, y: cy, way: q.way, spur: null };
    seen?.push(was);
    if (u() < C.spur.share) {
      const n = C.spur.least + Math.floor(u() * (C.spur.more + 1)), turn = (C.spur.turn[0] + C.spur.turn[1] * u()) * RAD;
      const sl = L * C.spur.light;
      own -= sl;
      const way = q.way + turn, start = on(f, rc, 0, v + hb + 200);
      if (seen) { const [sx, sy] = drawnAt(m, start.x, start.y, start.x + shift[0], start.y + shift[1]); was.spur = { way, x: sx, y: sy, n }; }
      let at = 0, sum = 0;
      for (let i = 0; i < n; i++) sum += Math.pow(0.75, i);
      // (Look 5: the spur bends back toward the arm's way as it goes, its groups a little off its line.)
      let sx0 = start.x, sy0 = start.y, w5 = way;
      for (let i = 0; i < n; i++) {
        const step = C.spur.step[0] + C.spur.step[1] * u();
        at += step;
        const d = sizeOf(u(), C.spur.lo, C.spur.hi, C.groups.slope) * (1 - 0.08 * i);
        let sx = start.x + Math.cos(way) * at, sy = start.y + Math.sin(way) * at;
        if (v5) {
          w5 -= turn * (0.18 + 0.2 * u());
          sx0 += Math.cos(w5) * step; sy0 += Math.sin(w5) * step;
          const off = 140 * clamp(gauss(u), -2, 2);
          sx = sx0 - Math.sin(w5) * off; sy = sy0 + Math.cos(w5) * off;
        }
        const [x, y] = drawnAt(m, sx, sy, sx + shift[0], sy + shift[1]);
        const s2 = 1 + 0.5 * u();
        groups.push({ x, y, a: (d / 2) * Math.sqrt(s2), b: d / 2 / Math.sqrt(s2), angle: way + (u() - 0.5) * 0.5, light: (sl * Math.pow(0.75, i)) / sum, key: [key, 1000 + i, 1] });
      }
    }
    // Its own glow, the light its groups leave.
    out.stars(cx, cy, ha, hb, own * C.groups.keep, angle, u() * 100);
    // (Look 5's knots fewer and fainter where few stars are born: what they leave stays smooth in the maps.)
    // Its groups: about sub-centres of their own (clumps within clumps), in its frame (along the arm, across it).
    const ng = Math.max(1, Math.round(C.groups.per * Math.pow(D / 1500, C.groups.power) * (0.6 + 0.8 * u())));
    const subs: Array<[number, number]> = [];
    const nsub = C.groups.centres[0] + Math.floor(u() * (C.groups.centres[1] + 1));
    for (let i = 0; i < nsub; i++) subs.push([ha * C.groups.subs * clamp(gauss(u), -2, 2), hb * C.groups.subs * clamp(gauss(u), -2, 2)]);
    const made: Array<{ along: number; across: number; d: number; s2: number; wt: number }> = [];
    let total = 0;
    for (let i = 0; i < ng; i++) {
      const s = subs[Math.floor(u() * subs.length)];
      const d = sizeOf(u(), C.groups.lo, Math.max(C.groups.lo * 1.2, Math.min(C.groups.hi, D * C.groups.ofComplex)), C.groups.slope);
      const wt = Math.pow(d, C.groups.bright) * Math.exp(C.groups.spread * clamp(gauss(u), -2.5, 2.5));
      made.push({ along: s[0] + ha * C.groups.scatter * clamp(gauss(u), -2.5, 2.5), across: s[1] + hb * C.groups.scatter * clamp(gauss(u), -2.5, 2.5), d, s2: 1 + (v5 ? 0.35 : 0.6) * u(), wt });
      total += wt;
    }
    made.forEach((g, i) => {
      const p = on(f, rc, g.along, v + g.across);
      const [x, y] = drawnAt(m, p.x, p.y, p.x + shift[0], p.y + shift[1]);
      groups.push({ x, y, a: (g.d / 2) * Math.sqrt(g.s2), b: g.d / 2 / Math.sqrt(g.s2), angle: p.way + (u() - 0.5) * (v5 ? Math.PI : 0.6), light: (own * (1 - C.groups.keep) * g.wt) / total, key: [key, i, 0] });
    });
    // Its glowing regions: a chain along its inner side, just outside the dust lane.
    const nh = Math.max(1, Math.round(C.glow.inComplex * Math.pow(D / 1500, 0.8) * (0.4 + 1.2 * u())));
    const sizes: number[] = [];
    let sq = 0;
    for (let i = 0; i < nh; i++) { const d = sizeOf(u(), C.glow.lo, Math.min(C.glow.hi, D * 0.7), C.glow.slope); sizes.push(d); sq += d * d; }
    sizes.forEach((d) => glowOn(f, rc, ha * 0.8 * (2 * u() - 1), w, (L * C.glow.complexLight * d * d) / sq, u, d, shift));
  };

  // Along each arm: complexes as beads, each with its stretch of the arm's light; glowing regions in a chain between.
  arms.forEach((f) => {
    const a = f.a, rIn = Math.max(radiusAt(f, a.to + 25), inner * 0.55), rOut = Math.min(radiusAt(f, a.from - 25), R * 1.1);
    let r = rIn;
    for (let c = 0; r < rOut && c < 20000; c++) {
      const u = stream(seed, 1 + f.k, c, 0xc0);
      const D = sizeOf(u(), lo, hi, C.complex.slope);
      const fade = armLight(m, f, r, inner).fade;
      // (Look 5: uneven gaps, as many short as long on average about as before, some complexes touching, some far apart;
      // further apart where few stars are born.)
      const gap = (v5 ? (D * (0.25 + 1.05 * Math.min(4, -Math.log(1 - u() * 0.999))) + C.gap.add) * v5.sparse : D * (C.gap.least + C.gap.more * u()) + C.gap.add) / Math.sqrt(Math.max(C.gap.sparse, fade));
      const rc = r + 0.5 * gap * f.sp, here = armLight(m, f, rc, inner);
      // (Look 5: each complex's light by its size, as look 4's on average, not by the gap it happens to have.)
      const L = (v5 ? v5.share * here.lam * ((D * 1.3 + C.gap.add) * v5.sparse) / Math.sqrt(Math.max(C.gap.sparse, fade)) : (1 - SMOOTH_SHARE) * here.lam * gap) * onArms;
      if (L > 0 && rc < R * 1.1) complex(f, rc, D, L, here.w, (f.k + 1) * 65536 + c, u);
      r += gap * f.sp;
    }
    // (Glowing regions between the complexes: in clumps strung along the arm, some gaps long, most short.)
    r = rIn;
    for (let c = 0; r < rOut && c < 40000; c++) {
      const u = stream(seed, 1 + f.k, c, 0xc1);
      const fade = armLight(m, f, r, inner).fade;
      const gap = (C.glow.gap[0] - C.glow.gap[1] * Math.log(1 - u())) / Math.sqrt(Math.max(C.gap.sparse, fade));
      const rc = r + 0.5 * gap * f.sp, here = armLight(m, f, rc, inner);
      const n = 1 + Math.floor(u() * C.glow.clump), spread = C.glow.clumpAlong[0] + C.glow.clumpAlong[1] * u();
      if (rc < R * 1.1 && here.lam > 0) {
        const q = on(f, rc, 0, here.w * C.glow.across), [x0, y0] = drawnAt(m, q.x, q.y);
        for (let i = 0; i < n; i++) {
          const d = sizeOf(u(), C.glow.lo, glowTop, C.glow.slope);
          glowOn(f, rc, spread * clamp(gauss(u), -2, 2), here.w, (C.glow.armLight * here.lam * gap * d * d * onArms) / (n * glowSq), u, d, [x0 - q.x, y0 - q.y]);
        }
      }
      r += gap * f.sp;
    }
  });

  // At each end of a bar, where its arms begin: a complex.
  if (m.bar && arms.length) {
    const f = arms[0], ends = [0, Math.PI];
    ends.forEach((e, i) => {
      const u = stream(seed, 99, i, 0xc2);
      const th = Math.PI - m.bar!.angle * RAD + e, rb = m.bar!.half * (0.95 + 0.1 * u());
      const D = sizeOf(u(), lo, hi, C.complex.slope), w = f.a.width;
      const L = (1 - SMOOTH_SHARE) * 1.6 * Math.exp(-rb / (m.disc * 3.5)) * 1.66 * w * 3000 * onArms;
      const [x, y] = drawnAt(m, rb * Math.cos(th), rb * Math.sin(th));
      out.stars(x, y, D * 0.6, D * 0.4, L * C.groups.keep, th + Math.PI / 2, u() * 100);
      const ng = Math.max(2, Math.round(C.groups.per * Math.pow(D / 1500, C.groups.power)));
      for (let k = 0; k < ng; k++) {
        const d = sizeOf(u(), C.groups.lo, Math.min(C.groups.hi, D * C.groups.ofComplex), C.groups.slope);
        groups.push({ x: x + D * 0.35 * clamp(gauss(u), -2, 2), y: y + D * 0.35 * clamp(gauss(u), -2, 2), a: d / 2, b: d / 2, angle: u() * Math.PI, light: (L * (1 - C.groups.keep)) / ng, key: [99, i, k] });
      }
      const dh = sizeOf(u(), C.glow.lo, Math.min(C.glow.hi, D * 0.7), C.glow.slope);
      region(x, y, dh, L * C.glow.complexLight, u);
    });
  }

  // Knots about the disc, between the arms as on them, as many as its young light there has (its scale length the maps'):
  // in short strings trailing more openly than the arms (spurs and feathers), each knot a patch with a few groups in it.
  {
    const h = m.disc * 3.5, r0 = R * C.field.from, r1 = R * C.field.to;
    // (Their count: per million square light-years where the young light is as at a quarter of the radius.)
    const ring = (a: number, b: number) => 2 * Math.PI * h * ((a + h) * Math.exp(-a / h) - (b + h) * Math.exp(-b / h));
    const n = Math.min(C.field.most, Math.round((C.field.per * ring(r0, r1) * Math.exp(R * 0.25 / h)) / 1e6));
    const pitch = (m.arms.length ? m.arms.reduce((t, a) => t + a.pitch, 0) / m.arms.length : 14) * RAD, fieldSize = law(C.field.lo, C.field.hi, C.field.slope);
    // (Look 5: fewer, each a tight patch, so that the disc between the arms is not strewn with confetti.)
    const strings = Math.round((n / (C.field.string[0] + C.field.string[1] / 2)) * (v5 ? 0.6 : 1));
    for (let i = 0; i < strings; i++) {
      const u = stream(seed, 97, i, 0xc5);
      // (A radius from the young light's fall, r e^(-r/h), between r0 and r1, by rejection.)
      let rr = r0;
      const top = Math.max(r0, Math.min(r1, h)) * Math.exp(-Math.max(r0, Math.min(r1, h)) / h);
      for (let t = 0; t < 32; t++) { rr = r0 + (r1 - r0) * u(); if (u() * top <= rr * Math.exp(-rr / h)) break; }
      const th = u() * 2 * Math.PI, way = th + Math.PI / 2 - (pitch + (C.field.turn[0] + C.field.turn[1] * u()) * RAD);
      const k = C.field.string[0] + Math.floor(u() * (C.field.string[1] + 1)), step = C.field.step[0] + C.field.step[1] * u();
      for (let j = 0; j < k; j++) {
        // (Anywhere round: where it is drawn is as good as where the arms' frame would have it.)
        // (Look 5: a loose clump, a little drawn out along the way, not a straight string.)
        const along = v5 ? step * 0.4 * clamp(gauss(u), -2.2, 2.2) : (j - (k - 1) / 2) * step * (0.8 + 0.4 * u()), off = (v5 ? step * 0.3 : 150) * clamp(gauss(u), -2, 2);
        const x = rr * Math.cos(th) + along * Math.cos(way) - off * Math.sin(way), y = rr * Math.sin(th) + along * Math.sin(way) + off * Math.cos(way);
        const at = Math.hypot(x, y), d = fieldSize(u());
        const sb = 1.6 * 0.63 * Math.exp(-at / h) * (1 - sm(0.84, 1.07, at / R)) * sm(inner * 0.55, inner * 1.7, at);
        const light = (C.field.light * sb * Math.PI * d * d * knots * onArms) / 8;
        if (!(light > 0)) continue;
        const s2 = 1 + 0.6 * u(), angle = way + (u() - 0.5) * 0.8;
        out.stars(x, y, (d / 2) * Math.sqrt(s2), d / 2 / Math.sqrt(s2), light * C.field.keep, angle, u() * 100);
        const g = C.field.groups[0] + Math.floor(u() * (C.field.groups[1] + 1));
        for (let q = 0; q < g; q++) {
          const dg = d * (0.25 + 0.25 * u());
          groups.push({ x: x + d * 0.3 * clamp(gauss(u), -2, 2), y: y + d * 0.3 * clamp(gauss(u), -2, 2), a: dg / 2, b: dg / 2, angle: u() * Math.PI, light: (light * (1 - C.field.keep)) / g, key: [97, i * 16 + j, 3 + q] });
        }
        if (u() < C.field.glow) region(x + d * 0.25 * clamp(gauss(u), -2, 2), y + d * 0.25 * clamp(gauss(u), -2, 2), sizeOf(u(), C.glow.lo, d * 0.6, C.glow.slope), light * C.glow.complexLight * 2, u);
      }
    }
  }

  // Lone knots in the outer disc: more where the arms run out, some anywhere round.
  const nl = Math.round((C.lone.per * R) / 1000);
  for (let i = 0; i < nl && arms.length; i++) {
    const u = stream(seed, 98, i, 0xc3);
    const rr = R * (C.lone.from + (C.lone.to - C.lone.from) * Math.sqrt(u()));
    let th = u() * 2 * Math.PI;
    if (u() < C.lone.alongArms) { const f = arms[Math.floor(u() * arms.length)]; th = Math.PI - betaAt(f, rr) * RAD + 0.08 * gauss(u); }
    const d = sizeOf(u(), C.lone.lo, C.lone.hi, C.lone.slope);
    // (As bright as an arm's group of its size there would be, a share of it.)
    const f = arms[0], here = armLight(m, f, Math.min(rr, R * 0.8), inner);
    const light = C.lone.light * (1 - SMOOTH_SHARE) * here.lam * 600 * Math.pow(d / 400, 2) * Math.exp(-(rr - Math.min(rr, R * 0.8)) / (m.disc * 3.5)) * knots * onArms;
    const [x, y] = drawnAt(m, rr * Math.cos(th), rr * Math.sin(th));
    groups.push({ x, y, a: d / 2, b: d / 2, angle: u() * Math.PI, light, key: [98, i, 2] });
    if (u() < 0.3) region(x + d * 0.2 * gauss(u), y + d * 0.2 * gauss(u), sizeOf(u(), C.glow.lo, d * 0.8, C.glow.slope), light * C.glow.complexLight * 2, u);
  }

  // (D918) Ragged galaxies and starbursts: complexes scattered about the disc in clumps, round the young light's own centre,
  // and crowded in the middle; each a glow of its own, its groups (with their clusters, below) and glowing regions.
  if (m.ragged) {
    const rg = m.ragged, rn = raggedNumbers(rg, R, m.disc), lit = raggedLight(rg, R, m.disc);
    /** A complex D across at (x, y) of young light L: its own glow, groups about one or two centres, glowing regions. */
    const patch = (x: number, y: number, D: number, L: number, glowShare: number, key: number, u: () => number): void => {
      const s2 = 1 + 0.5 * u(), ha = (D / 2) * Math.sqrt(s2), hb = D / 2 / Math.sqrt(s2), angle = u() * Math.PI;
      out.stars(x, y, ha, hb, L * C.groups.keep, angle, u() * 100);
      const ng = Math.max(1, Math.round(C.groups.per * Math.pow(D / 1500, C.groups.power) * (0.6 + 0.8 * u())));
      const c2 = [[ha * 0.5 * gauss(u), hb * 0.5 * gauss(u)], [ha * 0.5 * gauss(u), hb * 0.5 * gauss(u)]];
      const made: Array<{ x: number; y: number; d: number; wt: number }> = [];
      let total = 0;
      for (let i = 0; i < ng; i++) {
        const c = c2[i % 2], d = sizeOf(u(), C.groups.lo, Math.max(C.groups.lo * 1.2, Math.min(C.groups.hi, D * C.groups.ofComplex)), C.groups.slope);
        const wt = Math.pow(d, C.groups.bright) * Math.exp(C.groups.spread * clamp(gauss(u), -2.5, 2.5));
        const da = c[0] + ha * C.groups.scatter * clamp(gauss(u), -2.5, 2.5), db = c[1] + hb * C.groups.scatter * clamp(gauss(u), -2.5, 2.5);
        made.push({ x: x + da * Math.cos(angle) - db * Math.sin(angle), y: y + da * Math.sin(angle) + db * Math.cos(angle), d, wt });
        total += wt;
      }
      made.forEach((g, i) => groups.push({ x: g.x, y: g.y, a: g.d / 2, b: g.d / 2, angle: u() * Math.PI, light: (L * (1 - C.groups.keep) * g.wt) / total, key: [key, i, 5] }));
      const nh = Math.max(1, Math.round(C.glow.inComplex * Math.pow(D / 1500, 0.8) * (0.4 + 1.2 * u())));
      const sizes: number[] = [];
      let sq = 0;
      for (let i = 0; i < nh; i++) { const d = sizeOf(u(), C.glow.lo, Math.min(C.glow.hi, D * 0.7), C.glow.slope); sizes.push(d); sq += d * d; }
      sizes.forEach((d) => region(x + ha * 0.6 * clamp(gauss(u), -2, 2), y + hb * 0.6 * clamp(gauss(u), -2, 2), d, (L * glowShare * d * d) / sq, u));
    };
    // (Scattered: about one complex for every few of its own sizes across, where the young light lies, by rejection; the
    // light of each as its size squared and the light where it lies, the whole as the share scattered.)
    if (lit.cloudsScattered > 0) {
      const top = Math.min(1500, Math.max(300, 0.12 * R)), low = Math.min(150, top / 4), law1 = law(low, top, 1.6);
      const spacing = 1.6 * (low + top) / 2, nS = Math.max(6, Math.min(1500, Math.round((Math.PI * Math.pow(rn.young[2] * 2.2, 2) * rn.young[5]) / (spacing * spacing))));
      const placed: Array<{ x: number; y: number; D: number; w: number }> = [];
      let sum = 0;
      for (let i = 0; i < nS; i++) {
        const u = stream(rg.seed, 61, i, 0xd1);
        let x = 0, y = 0, w = 0;
        for (let t = 0; t < 40; t++) {
          x = (2 * u() - 1) * R; y = (2 * u() - 1) * R;
          const r = Math.hypot(x, y);
          w = scatteredAt(rn, x, y) * (1 - sm(0.84, 1.05, r / R));
          if (u() < w) break;
        }
        if (!(w > 0)) continue;
        const D = law1(u());
        placed.push({ x, y, D, w: D * D }); sum += D * D;
      }
      placed.forEach((p, i) => patch(p.x, p.y, p.D, (lit.cloudsScattered * p.w) / sum, 0.3, 61 * 65536 + i, stream(rg.seed, 62, i, 0xd2)));
    }
    // (Crowded in the middle: a dozen or two complexes and super star clusters within the burst, bright glowing regions.)
    if (lit.cloudsBurst > 0) {
      const rb = burstRadius(R), u0 = stream(rg.seed, 63, 0, 0xd3), nB = 8 + Math.round(14 * u0());
      const top = Math.min(1500, Math.max(250, rb * 0.9)), low = Math.min(150, top / 3), law2 = law(low, top, 1.4);
      const placed: Array<{ x: number; y: number; D: number }> = [];
      let sum = 0;
      for (let i = 0; i < nB; i++) {
        const u = stream(rg.seed, 64, i, 0xd4), D = law2(u()), rr = rb * 0.55 * Math.abs(clamp(gauss(u), -2.5, 2.5)), a = u() * 2 * Math.PI;
        placed.push({ x: rr * Math.cos(a), y: rr * Math.sin(a), D }); sum += D * D;
      }
      placed.forEach((p, i) => patch(p.x, p.y, p.D, (lit.cloudsBurst * p.D * p.D) / sum, 0.35, 64 * 65536 + i, stream(rg.seed, 65, i, 0xd5)));
    }
  }

  // The groups, and their clusters: in a galaxy too large for all of them, in as many groups as there is room for.
  const room = clusters ? Math.max(0, MOST_CLOUDS - out.n - groups.length) / Math.max(1, groups.length * (C.clusters.least + C.clusters.more / 2 + 1)) : 0;
  for (const g of groups) {
    const u = stream(seed, g.key[0], g.key[1], 0xc4 + g.key[2]);
    const d = 2 * Math.sqrt(g.a * g.b);
    // (A number drawn only where there is not room for all: below that, every group has its clusters.)
    const n = room >= 1 || u() < room ? C.clusters.least + Math.floor(u() * (C.clusters.more + 1) + d * C.clusters.perLy) : 0;
    const keep = n ? C.clusters.keep : 1;
    out.stars(g.x, g.y, g.a, g.b, g.light * keep, g.angle, u() * 100);
    if (!n) continue;
    const wts: number[] = [], places: Array<[number, number, number]> = [];
    let sum = 0;
    const c = Math.cos(g.angle), s = Math.sin(g.angle), size = law(C.clusters.lo, Math.max(C.clusters.lo * 1.2, Math.min(C.clusters.hi, d * C.clusters.ofGroup)), C.clusters.slope);
    for (let i = 0; i < n; i++) {
      const wt = Math.pow(1 - u(), -0.6), da = g.a * 0.45 * clamp(gauss(u), -2.2, 2.2), db = g.b * 0.45 * clamp(gauss(u), -2.2, 2.2);
      const dc = size(u());
      wts.push(wt); sum += wt;
      places.push([g.x + da * c - db * s, g.y + da * s + db * c, dc]);
    }
    places.forEach(([x, y, dc], i) => out.stars(x, y, dc / 2, dc / 2, (g.light * (1 - keep) * wts[i]) / sum, 0, u() * 100));
  }
  return out.data.slice(0, out.n * CLOUD_FLOATS);
}

/** The clouds of the last few galaxies, by what they are made from (the studio's draft maps and its full ones share them). */
const made = new Map<string, Float32Array>();
/** A galaxy's star clouds (`starClouds`), made once for its shape (`key`, the 3D's), seed and detail while it is among the last few. */
export function starCloudsOf(key: string, m: StudioModel, seed: number, clusters = true): Float32Array {
  const k = `${key}|${seed}|${clusters}`;
  let d = made.get(k);
  if (!d) {
    d = starClouds(m, seed, clusters);
    made.set(k, d);
    if (made.size > 3) made.delete(made.keys().next().value!);
  }
  return d;
}

/**
 * The young light of a galaxy's arms as look 1's maps draw it (the maps' units times light-years squared), summed along
 * them (for the tests: the clouds carry 1 - SMOOTH_SHARE of it, besides the knots about the disc).
 */
export function armsYoungLight(m: StudioModel): number {
  const inner = m.bar ? m.bar.half * 0.8 : m.bulge * 2.2;
  let sum = 0;
  for (const f of m.arms.map(armOf)) {
    const rIn = Math.max(radiusAt(f, f.a.to + 25), inner * 0.55), rOut = Math.min(radiusAt(f, f.a.from - 25), m.radiusLy * 1.1);
    const step = 100 * f.sp;
    for (let r = rIn + step / 2; r < rOut; r += step) sum += armLight(m, f, r, inner).lam * 100;
  }
  return sum;
}

/** What a galaxy's clouds hold, by kind (for the tests and the kit): how many, their light (the maps' units times light-years squared), their sizes across. */
export function cloudSummary(data: Float32Array): Record<'stars' | 'glow' | 'ring', { n: number; light: number; sizes: number[] }> {
  const out = { stars: { n: 0, light: 0, sizes: [] as number[] }, glow: { n: 0, light: 0, sizes: [] as number[] }, ring: { n: 0, light: 0, sizes: [] as number[] } };
  for (let o = 0; o < data.length; o += CLOUD_FLOATS) {
    const a = data[o + 2], b = data[o + 3], lum = data[o + 4], kind = data[o + 5];
    const k = kind === CLOUD_KIND.stars ? out.stars : kind === CLOUD_KIND.glow ? out.glow : out.ring;
    k.n++;
    k.light += kind === CLOUD_KIND.ring ? lum * 1.519 * a * b : (lum * Math.PI * a * b) / 2;
    k.sizes.push(2 * Math.sqrt(a * b));
  }
  return out;
}
