// The new way of drawing arms (look 5, D915; the Galaxy Studio's step 9a; the plan D488, section 4, "Parts": "Arm
// pattern: tidy, many-armed, fleecy or angular arms over a radius range", and section 9: arm pieces laid into the maps).
// Until look 4 the face-on maps worked out each arm per texel from its spiral's formula (MAP_FS: twelve arms at most,
// each a perfect spiral). From look 5 the arms are courses (strands) laid on the maps as pieces, like the star clouds:
// - a strand is a stretch of spiral (today's arm form: where it holds its angle, its winding, where it starts and ends,
//   its width and strength), which may have corners (an angular arm: straight between corner points on its spiral,
//   all arms' corners at the same angles round the galaxy, as many a turn as Corners per turn says);
// - the galaxy's own arms are its first strands, as before (a tidy, curved pattern draws the same courses as look 4);
// - Tidy or fleecy breaks them into many short pieces (fragments) about where they ran, more scattered the fleecier,
//   the long arms fading (L28: fleecy arms are young light; the light in all about as before);
// - Branching gives an arm branches that leave its outer side, more open than it, and fade out;
// - the pieces (`armPieces`) add each strand's young light, broad light and glowing band across it as look 4's
//   formula has them (a ridge sharper on the inner side, a broad band, the glow just inside the ridge) into a map of
//   their own (the arms' field), which the face-on maps read in place of the formula (MAP5_FS).
// The star clouds and the dust are laid along the strands (galaxy-clouds.ts, galaxy-dust.ts, given `bend`), and the
// star systems ride the galaxy's own arms, angular where those are (galaxy-ride.ts). Pure arithmetic: the same in Node
// and the browser. Frozen with look 5 once released: a change is look 6.
import type { GalaxyArm } from './legacy/galaxy-v1.ts';
import { hash4, type StudioModel } from './galaxy-shape.ts';

const RAD = Math.PI / 180;

/** The arm pattern's shape (Tidy or fleecy, Branching, Arm shape, Corners per turn): none kept, tidy and curved. */
export interface ArmPattern { fleece: number; branch: number; angular: number; corners: number; seed: number }
/** A strand: a stretch of spiral; its index among the strands, the galaxy's arm it belongs to (-1: none), its corners a turn and how angular. */
export interface Strand extends GalaxyArm { k: number; arm: number; corners: number; angular: number; phase: number }

/** The numbers of the pattern (degrees; shares). */
const P = {
  /** Fragments: their own span (degrees: least, more), how far apart along the arm (shares of a span: least, more), their winding's spread (a share and degrees), strength and width (shares of the arm's: least, more); the most strands. */
  frag: { span: [20, 40], step: [0.3, 0.3], pitch: [0.35, 6], weight: [0.5, 0.5], width: [0.5, 0.3], most: 240, scatter: 2 },
  /** Branches: how many an arm has at most (with Branching 1), where they leave it (shares of its span from its outer end: least, more), how much more open (degrees: least, more), their span (least, more), strength and width (shares of the arm's). */
  branch: { most: 2.6, at: [0.12, 0.6], open: [9, 14], span: [60, 110], weight: [0.45, 0.3], width: 0.8 },
} as const;

/** The pattern a model keeps (studioShape), or the tidy curved one. */
export const patternOf = (m: { pattern?: ArmPattern }): ArmPattern => m.pattern ?? { fleece: 0, branch: 0, angular: 0, corners: 6, seed: 0 };

/** An arm's radius at an angle (degrees, as the shaders' beta), on its spiral. */
const spiralR = (a: GalaxyArm, beta: number): number => a.rRef * Math.exp(-(beta - a.betaRef) * RAD * Math.tan(a.pitch * RAD));

/**
 * How far an angular strand lies from the middle at an angle, as a share of its spiral's radius there: 1 on a curved
 * one; on an angular one the straight side between its corner points (on the spiral, every 360/corners degrees from
 * its phase), mixed with the spiral by how angular it is. The same every corner's span round (the spiral grows alike
 * from each corner), so it is the same at any whole turn of the angle.
 */
export function cornerFactor(s: Pick<Strand, 'corners' | 'angular' | 'pitch' | 'phase'>, beta: number): number {
  if (!(s.angular > 0) || !(s.corners >= 3)) return 1;
  const D = 360 / s.corners, t = Math.tan(s.pitch * RAD);
  let phi = (beta - s.phase) % D;
  if (phi < 0) phi += D;
  // (The corner at phi 0 at radius 1, the next at D, its radius lam; the ray at phi meets the side between them.)
  const lam = Math.exp(-D * RAD * t), bx = lam * Math.cos(D * RAD), by = -lam * Math.sin(D * RAD);
  const ex = Math.cos(phi * RAD), ey = -Math.sin(phi * RAD), dx = bx - 1, dy = by;
  const den = ex * dy - ey * dx;
  const r = Math.abs(den) > 1e-12 ? dy / den : 1;
  return 1 + s.angular * (r / Math.exp(-phi * RAD * t) - 1);
}

/** The angle (degrees, as the shaders' beta) of a place in the arms' frame. */
export const betaOfPlace = (x: number, y: number): number => (Math.PI - Math.atan2(y, x)) / RAD;

/** A strand's course at an angle (degrees): where it lies in the arms' frame (before the push). */
export function courseAt(s: Strand, beta: number): [number, number] {
  const r = spiralR(s, beta) * cornerFactor(s, beta), th = Math.PI - beta * RAD;
  return [r * Math.cos(th), r * Math.sin(th)];
}

const cache = new WeakMap<object, Strand[]>();
/**
 * A galaxy's strands (look 5): its own arms first (each index its arm's, as before), then the fragments of a fleecy
 * pattern and the branches. A tidy, curved pattern: the arms alone, as they were.
 */
export function strandsOf(m: StudioModel & { pattern?: ArmPattern }): Strand[] {
  const had = cache.get(m);
  if (had) return had;
  const p = patternOf(m), phase = m.ride?.base ?? 0, corners = Math.round(p.corners), angular = p.angular;
  const own = (a: GalaxyArm, k: number, arm: number): Strand => ({ ...a, k, arm, corners, angular, phase });
  const fleece = Math.max(0, Math.min(1, p.fleece)), branch = Math.max(0, Math.min(1, p.branch));
  const out: Strand[] = [];
  const u = (i: number, j: number) => (hash4(p.seed, 0xa7, i, j) + 0.5) / 4294967296;
  const lightOf = (a: GalaxyArm) => Math.pow(a.weight, 1.6) * Math.max(0, a.to - a.from);
  const before = m.arms.reduce((t, a) => t + lightOf(a), 0);
  // The galaxy's own arms (fading as the pattern grows fleecy).
  m.arms.forEach((a, k) => out.push(own(fleece > 0 ? { ...a, weight: a.weight * Math.pow(1 - fleece, 0.8) } : a, k, k)));
  // Fragments: short stretches of spiral about where each arm ran, scattered round by up to half the room between arms.
  const frags: Strand[] = [];
  if (fleece > 0.001 && m.arms.length) {
    const n = m.arms.length, room = 360 / Math.max(2, n);
    m.arms.forEach((a, k) => {
      let b = a.to, j = 0;
      while (b > a.from && frags.length < P.frag.most && j < 400) {
        const v = (q: number) => u(k * 1000 + j, q);
        const span = P.frag.span[0] + P.frag.span[1] * v(0);
        const bc = b - span / 2, rc = spiralR(a, bc);
        if (bc < a.from) break;
        const off = (v(1) - 0.5) * room * fleece * P.frag.scatter;
        const pitch = Math.max(2, Math.min(60, a.pitch * (1 + P.frag.pitch[0] * (v(2) * 2 - 1)) + P.frag.pitch[1] * (v(3) * 2 - 1)));
        const w = a.weight * (P.frag.weight[0] + P.frag.weight[1] * v(4));
        frags.push(own({ name: a.name, rRef: rc, betaRef: bc + off, pitch, from: bc + off - span / 2, to: bc + off + span / 2, width: a.width * (P.frag.width[0] + P.frag.width[1] * v(5)), weight: w }, 0, k));
        b -= span * (P.frag.step[0] + P.frag.step[1] * v(6));
        j++;
      }
    });
    // (Their light with the arms' left, about as much as the arms had: fleecy arms are young light, L28.)
    const kept = out.reduce((t, a) => t + lightOf(a), 0), fl = frags.reduce((t, a) => t + lightOf(a), 0);
    const c = fl > 0 ? Math.pow(Math.max(0, before * (1 + 0.1 * fleece) - kept) / fl, 1 / 1.6) : 0;
    for (const f of frags) f.weight = Math.min(1.2, f.weight * c);
  }
  // Branches: leaving an arm's outer side, more open than it, fading out.
  const branches: Strand[] = [];
  if (branch > 0.001) {
    m.arms.forEach((a, k) => {
      if (a.weight < 0.05) return;
      const nb = Math.floor(branch * P.branch.most + u(5000 + k, 0));
      for (let i = 0; i < nb; i++) {
        const v = (q: number) => u(5000 + k * 16 + i, 1 + q);
        const bb = a.from + (a.to - a.from) * (P.branch.at[0] + P.branch.at[1] * v(0)), rb = spiralR(a, bb);
        const pitch = Math.min(70, a.pitch + P.branch.open[0] + P.branch.open[1] * v(1)), span = P.branch.span[0] + P.branch.span[1] * v(2);
        const w = a.weight * (P.branch.weight[0] + P.branch.weight[1] * v(3)) * Math.pow(branch, 0.3) * (fleece > 0 ? Math.pow(1 - fleece, 0.5) : 1);
        branches.push(own({ name: a.name, rRef: rb, betaRef: bb, pitch, from: bb - span, to: bb + 25, width: a.width * P.branch.width, weight: w }, 0, k));
      }
    });
  }
  // (Strands too faint to show are left out; the galaxy's own arms keep their places, so their indices stay.)
  const all = [...out, ...[...frags, ...branches].filter((s) => s.weight > 0.02)];
  all.forEach((s, i) => { s.k = i; });
  cache.set(m, all);
  return all;
}

/**
 * Each arm piece's numbers for the graphics card: where (x, y, ly), its way (radians), its reach back and on along it,
 * its width (its sign the side its outer edge is on), its strength, and how it bends (1 over the radius of its curve,
 * positive where it curves round the middle: its tent is wider on its outer side and narrower on its inner, so that the
 * pieces of a curve add up to one across it, as on a straight stretch).
 */
export const ARM_PIECE_FLOATS = 8;

/**
 * The pieces a galaxy's strands are laid on its arms' field with (look 5), in the arms' frame (the face-on maps read the
 * field where the push takes each texel, as they read the formula before). Each strand from where its fade begins to
 * where its fade ends, a piece about every two thirds of its width (and at each corner), its strength the strand's as
 * look 4's formula weighs it (its strength to the 1.6, its ends' fades).
 */
export function armPieces(m: StudioModel): Float32Array {
  const strands = strandsOf(m), R = m.radiusLy, out: number[] = [];
  for (const s of strands) {
    if (!(s.weight > 0)) continue;
    const t = Math.tan(s.pitch * RAD), cp = Math.cos(s.pitch * RAD);
    const widthAt = (r: number) => s.width * (0.6 + 0.5 * Math.min(1, r / (R * 0.5))) * (0.8 + 0.55 * s.weight);
    // (The angles along it, from its inner end outward: about two thirds of its width apart, its corners among them.)
    const b0 = s.to + 25, b1 = s.from - 25, betas: number[] = [];
    for (let b = b0, i = 0; b > b1 && i < 20000; i++) {
      betas.push(b);
      const r = Math.max(1, spiralR(s, b) * cornerFactor(s, b));
      b -= Math.max(0.05, Math.min(3, (widthAt(r) / 1.5) / (r * RAD / cp)));
    }
    betas.push(b1);
    if (s.angular > 0 && s.corners >= 3) {
      const D = 360 / s.corners;
      for (let c = Math.ceil((b1 - s.phase) / D) * D + s.phase; c < b0; c += D) betas.push(c);
      betas.sort((x, y) => y - x);
    }
    const pts = betas.map((b) => courseAt(s, b));
    for (let i = 0; i < pts.length; i++) {
      const b = betas[i], [x, y] = pts[i];
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
      const back = Math.hypot(x - prev[0], y - prev[1]), fwd = Math.hypot(next[0] - x, next[1] - y);
      if (back + fwd < 1e-6) continue;
      const way = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      // (Its outer side: away from the middle.)
      const side = -Math.sin(way) * x + Math.cos(way) * y >= 0 ? 1 : -1;
      const ends = sm(s.from - 25, s.from + 45, b) * (1 - sm(s.to - 50, s.to + 25, b));
      const strength = Math.pow(s.weight, 1.6) * ends;
      if (!(strength > 1e-4)) continue;
      // (How it bends: the turn from the piece before to the next over their length, round the middle positive; held
      // to half a width's curve, so a corner's tent stays a tent.)
      const w = widthAt(Math.hypot(x, y));
      let kappa = 0;
      if (back > 0 && fwd > 0) {
        const cross = ((x - prev[0]) * (next[1] - y) - (y - prev[1]) * (next[0] - x)) / (back * fwd);
        kappa = Math.max(-0.5 / w, Math.min(0.5 / w, (-cross * side) / ((back + fwd) / 2)));
      }
      out.push(x, y, way, i > 0 ? back : 0, i < pts.length - 1 ? fwd : 0, w * side, strength, kappa);
    }
  }
  return new Float32Array(out);
}

const sm = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Where a place laid by a strand lies on its course (for the star clouds and the dust, look 5): a curved strand's
 * places as laid; an angular one's moved in or out with it (by its corner factor at the place's angle).
 */
export function bendOf(m: StudioModel): ((k: number, x: number, y: number) => [number, number]) | undefined {
  const strands = strandsOf(m);
  if (!strands.some((s) => s.angular > 0 && s.corners >= 3)) return undefined;
  return (k, x, y) => {
    const s = strands[k];
    if (!s) return [x, y];
    const f = cornerFactor(s, betaOfPlace(x, y));
    return [x * f, y * f];
  };
}
