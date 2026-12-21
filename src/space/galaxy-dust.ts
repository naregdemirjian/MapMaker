// Dust placed by the star clouds (look 3, D905; the Galaxy Studio's step 5a; the plan D488, section 4, "Dust is placed by
// the young-light chains"): its lanes and filaments as things, not as noise, laid on the face-on maps as look 2's clouds
// are (the same numbers each, CLOUD_FLOATS: kind 3 a piece of a lane or filament, long and flat across with sharp edges;
// kind 4 a dark cloud, round and soft). For studio galaxies made from step 5a on (`gen.look` 3).
// - Lanes on the arms' inner edges, hugging the chains of star complexes (look 2's, as laid: `Complex`): just inside the
//   glowing regions, pushed further in where a complex reaches further in, deeper by the complexes, wandering a little
//   and broken in places; 200 to 450 light-years wide (M51's and NGC 1300's, measured at the judging scale: D905).
// - Feathers: thin filaments leaving the lanes outward across the arms at about 50 degrees to the circle, bending back
//   toward the arm's way; one along the inner side of each spur of young groups.
// - Dark clouds strung along the lanes, and short dark filaments and clouds among the arms' young clusters.
// - A second, fainter lane within each arm, more broken.
// - A web of thin filaments over the inner disc and into the middle, wound about as the arms are (some as open as
//   feathers), thicker toward the middle; fewer inside a bar.
// - With a bar: straight lanes along its leading edges, from its ends toward the middle, and a small spiral of dust in the
//   middle that they run into (NGC 1300's); without, the web reaches the middle.
// Sizes are in light-years whatever the galaxy's size (none wider than an eightieth of its radius). Each piece is placed in
// the arms' own frame and drawn where the 3D's push takes it (`drawnAt`), with random numbers of its own (from the
// disc's seed, its arm and its place), so the clouds' are untouched. Pure arithmetic: the same in Node and the browser.
// Frozen with look 3 once released: a change is look 4.
import type { StudioModel } from './galaxy-shape.ts';
import { hash4 } from './galaxy-shape.ts';
import { armOf, armLight, clamp, drawnAt, gauss, onArm as onArm0, radiusAt, sm, starClouds, stream, cloudShare, CLOUD_FLOATS, type Complex } from './galaxy-clouds.ts';
import { bendOf, strandsOf } from './galaxy-arms.ts';
import { noise2 } from './galaxy-ride.ts';
import { ringClouds } from './galaxy-ring-light.ts';

const RAD = Math.PI / 180;

/** The kinds of dust among the clouds' numbers: a piece of a lane or filament (sharp-edged); a dark cloud; a piece of a soft filament. */
export const DUST_KIND = { piece: 3, cloud: 4, soft: 5 } as const;

/** The dust's numbers (light-years; depths as the face-on maps' dust: how much it dims green light seen straight through). */
const D = {
  /**
   * Lanes: their middle so many arm-widths in (the glowing regions' chains just outside), at least so far inside a
   * complex's inner edge (in lane widths); wandering so many widths over so many light-years; their width (and no more
   * than a share of the radius); depth, deeper by so much near a complex; broken over so much of their length; a piece's
   * half-length in widths.
   */
  lane: { across: -0.62, inside: 0.6, wander: 0.07, wave: 5000, width: [300, 300], ofRadius: 0.0125, depth: 3.0, near: 0.8, gaps: 0.3, piece: 1.5, patches: [0.7, 800], shoulder: { width: 2.6, depth: 0.4, off: 1.1 } },
  /** Feathers: one each so far along a lane (least, more), so often; their angle to the circle (degrees, and spread); length, width, depth (shares of the lane's), bending back by so many degrees. */
  feather: { every: [700, 1000], share: 0.85, angle: [50, 8], length: [1500, 2200], width: [150, 150], depth: 1.0, bend: 18 },
  /** The second lane within the arm: where across it (arm-widths), its width and depth (shares of the first's), broken over so much more. */
  inner: { across: [0.1, 0.4], width: 0.7, depth: 0.45, gaps: 0.45 },
  /** Dark clouds along the lanes: one each so far along (least, more); their size across; depth (a share of the lane's). */
  clouds: { every: [1800, 3600], size: [250, 400], depth: 0.8, inArm: { every: [500, 700], across: [-0.35, 0.95], size: [150, 350], depth: 0.9 } },
  /** Short filaments among the arm's clusters: one each so far along (least, more), where across (arm-widths), length, width, depth (a share of the lane's at full strength), turned from the arm's way by up to so many degrees. */
  wisps: { every: [260, 420], across: [-0.3, 1.0], length: [600, 1000], width: [90, 90], depth: 0.45, turn: 35 },
  /**
   * The web: filaments per million square light-years at the middle's edge, fewer further out (falling by e over so many
   * of the disc's scale lengths); from a share of the middle's size out to a share of the radius; their winding beside the
   * arms' (degrees, spread), a share as open as feathers; length, width, depth; a share soft-edged; inside a bar, so many
   * as elsewhere.
   */
  web: { per: 1.4, fall: 2.2, from: 0.5, to: 0.55, pitch: [0, 7], open: [0.3, 30, 25], wobble: 9, length: [2000, 2500], width: [110, 110], depth: 1.2, soft: 0.3, inBar: 0.2 },
  /** A bar's lanes (soft-edged): so far off its axis at its ends and at their inner ends (bar widths), how wide (and no more than a share of the bar's width), depth; where they end (the middle's sizes); a broad faint band beside each, toward the axis. */
  bar: { off: [0.46, 0.1], width: [450, 250], ofBar: 0.25, depth: 2.4, end: 1.5, shoulder: { width: 2.2, depth: 0.35, off: 0.9 } },
  /** The middle's spiral: its arms' winding, width, depth; from where to where (the middle's sizes). */
  nucleus: { pitch: 17, width: [70, 60], depth: 0.7, from: 1.6, to: 0.12 },
} as const;

/**
 * Look 5's dust (D915): laid along the strands (`bend` moves a place laid by strand k onto an angular course); its
 * feathers fewer, fainter and bending more, so that they no longer cut the arms' young light into dashes (the
 * filaments themselves are bent as they are drawn: CLOUD5_FS).
 */
export interface DustV5 { bend?: (k: number, x: number, y: number) => [number, number] }
const FEATHER5 = { ...D.feather, share: 0.6, depth: 0.6, bend: 32 } as const;
/** (D916) How much deeper a fleecy pattern's dust is, at Tidy or fleecy 1. */
const DUST5 = { fleecy: 1.6 } as const;
/** Look 5's web (D915): shorter filaments, more of them, wandering more (look 3's long ones read as straight strokes close in). */
const WEB5 = { ...D.web, per: D.web.per * 1.5, length: [900, 1500], wobble: 26 } as const;
/**
 * Look 5's meander (D915): a thin filament's course (a feather's, the web's, a wisp's, a spur's) moved by a gentle noise
 * of the whole galaxy's, over about 2,400 and 800 light-years (less in a small galaxy), so that close in it wanders
 * instead of running straight; the finer bending is drawn (CLOUD5_FS). The lanes keep their places by the clouds.
 */
function meander<T extends { x: number; y: number }>(pts: T[], seed: number, R: number): T[] {
  const k = Math.sqrt(Math.min(1, R / 60000)), s1 = (hash4(seed, 0x3d, 1, 0) % 65521) + 1, s2 = (hash4(seed, 0x3d, 2, 0) % 65521) + 1;
  const l1 = 2400 * k, a1 = 330 * k, l2 = 800 * k, a2 = 120 * k;
  return pts.map((p) => ({
    ...p,
    x: p.x + a1 * noise2(p.x / l1, p.y / l1, s1) + a2 * noise2(p.x / l2 + 17.3, p.y / l2 - 5.1, s1),
    y: p.y + a1 * noise2(p.x / l1 - 31.7, p.y / l1 + 8.9, s2) + a2 * noise2(p.x / l2 - 2.9, p.y / l2 + 41.3, s2),
  }));
}

/** The pieces, written as the graphics card takes the clouds (CLOUD_FLOATS each). */
class Pieces {
  data = new Float32Array(CLOUD_FLOATS * 2048);
  n = 0;
  readonly R: number;
  constructor(R: number) { this.R = R; }
  add(x: number, y: number, a: number, b: number, depth: number, kind: number, angle: number, turn: number): void {
    if (!(depth > 0) || !(a > 0) || !(b > 0)) return;
    if ((this.n + 1) * CLOUD_FLOATS > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    const o = this.n++ * CLOUD_FLOATS, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = a; d[o + 3] = b; d[o + 4] = depth; d[o + 5] = kind; d[o + 6] = angle; d[o + 7] = turn;
  }
  /**
   * A filament through drawn points (each with its width and depth): pieces overlapping half their length, so that the
   * dust along it is even (a piece's depth over 1.77, the overlap's sum), each turned along its stretch.
   */
  line(pts: Array<{ x: number; y: number; width: number; depth: number }>, turn: number, kind: number = DUST_KIND.piece): void {
    const cap = this.R * D.lane.ofRadius;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const len = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, Math.min(i, 1) + Math.min(pts.length - 1 - i, 1));
      const w = Math.min(p.width, cap);
      this.add(p.x, p.y, Math.max(len, w * 0.6), w / 2, p.depth / 1.77, kind, Math.atan2(b.y - a.y, b.x - a.x), turn + i * 0.37);
    }
  }
}

/** A smooth number along a way (s light-years) of about one, wandering over `wave` (value noise, from four whole numbers). */
function wander(a: number, b: number, c: number, s: number, wave: number): number {
  const t = s / wave, i = Math.floor(t), f = t - i, g = f * f * (3 - 2 * f);
  const v = (k: number) => (hash4(a, b, c, (k + 1_000_000) >>> 0) + 0.5) / 4294967296 * 2 - 1;
  return v(i) + (v(i + 1) - v(i)) * g;
}

/**
 * A galaxy's dust (look 3): `seed` its clouds' seed (the 3D's, `noiseSeedOf`), the model its studio shape, `complexes`
 * its star complexes as look 2's clouds lay them (`starClouds`' `seen`). The numbers each piece is drawn with.
 */
export function dustPieces(m: StudioModel, seed: number, complexes: readonly Complex[], v5?: DustV5): Float32Array {
  const R = m.radiusLy, inner = m.bar ? m.bar.half * 0.8 : m.bulge * 2.2;
  const out = new Pieces(R), arms = m.arms.map(armOf);
  // (Look 5: a place on a strand, bent onto its course; its way there from a place a little further along.)
  const onArm = !v5?.bend ? onArm0 : (f: ReturnType<typeof armOf>, r: number, u: number, v: number) => {
    const q = onArm0(f, r, u, v), q2 = onArm0(f, r, u + 60, v), [x, y] = v5.bend!(f.k, q.x, q.y), [x2, y2] = v5.bend!(f.k, q2.x, q2.y);
    return { x, y, way: Math.atan2(y2 - y, x2 - x) };
  };
  const feather = v5 ? FEATHER5 : D.feather, web = v5 ? WEB5 : D.web;
  /** (Look 5: a thin filament's course wanders, D915.) */
  const thin = <T extends { x: number; y: number }>(pts: T[]): T[] => (v5 ? meander(pts, seed, R) : pts);
  const strength = (r: number) => 0.55 + 0.9 * (1 - sm(0.2, 0.7, r / R));

  // Along each arm: its lane on the inner edge, its feathers, its dark clouds.
  arms.forEach((f) => {
    const a = f.a, rIn = Math.max(radiusAt(f, a.to + 25), inner * 0.55), rOut = Math.min(radiusAt(f, a.from - 25), R * 1.1);
    const own = complexes.filter((c) => c.k === f.k);
    const lw0 = D.lane.width[0] + D.lane.width[1] * (hash4(seed, 0xd1, f.k, 0) / 4294967296);
    // (The lane's course: a point each half a piece along, in the arms' frame, then drawn.)
    const pts: Array<{ x: number; y: number; width: number; depth: number; r: number; v: number; w: number; s: number }> = [];
    let s = 0, shift: [number, number] = [0, 0];
    for (let r = rIn, i = 0; r < rOut && i < 20000; i++) {
      const here = armLight(m, f, r, inner);
      const lw = Math.min(lw0 * (0.8 + 0.4 * (0.5 + 0.5 * wander(seed, 0xd2, f.k, s, 3000))), R * D.lane.ofRadius);
      const step = lw * D.lane.piece;
      if (here.fade > 0.02) {
        // Hugging the chain of complexes: inside the innermost reaching this far along.
        let edge = Infinity, near = 0;
        for (const c of own) {
          const along = Math.abs(r - c.rc) / f.sp;
          if (along < c.ha + lw) { edge = Math.min(edge, c.v - c.hb); near = Math.max(near, 1 - along / (c.ha + lw)); }
        }
        const base = D.lane.across * here.w, v = Math.min(base, edge - D.lane.inside * lw - lw / 2) + D.lane.wander * here.w * wander(seed, 0xd3, f.k, s, D.lane.wave);
        const gap = sm(D.lane.gaps - 0.12, D.lane.gaps + 0.12, 0.5 + 0.5 * wander(seed, 0xd4, f.k, s, 2600));
        const depth = D.lane.depth * here.fade * Math.pow(a.weight, 1.2) * strength(r) * (1 + D.lane.near * near) * gap * Math.exp(D.lane.patches[0] * wander(seed, 0xd5, f.k, s, D.lane.patches[1]));
        const q = onArm(f, r, 0, v), [x, y] = drawnAt(m, q.x, q.y, q.x + shift[0], q.y + shift[1]);
        shift = [x - q.x, y - q.y];
        pts.push({ x, y, width: lw, depth, r, v, w: here.w, s });
      }
      r += step * f.sp;
      s += step;
    }
    // (Laid in runs between the places it is broken right off; with its shoulder, a broad faint band on its inner side:
    // its edge toward the arm sharp, the other soft.)
    let run: typeof pts = [];
    const sh = D.lane.shoulder;
    const flush = () => {
      if (run.length > 1) {
        out.line(run, f.k * 7.1);
        const side = run.map((p) => {
          const q = onArm(f, p.r, 0, p.v), o = onArm(f, p.r, 0, p.v - sh.off * p.width);
          return { x: p.x + o.x - q.x, y: p.y + o.y - q.y, width: p.width * sh.width, depth: p.depth * sh.depth };
        });
        out.line(side, f.k * 7.1 + 3.3);
      }
      run = [];
    };
    for (const p of pts) { if (p.depth > 0.01) run.push(p); else flush(); }
    flush();
    // Its second lane within the arm: fainter, thinner, more broken.
    {
      const il = D.inner, second: Array<{ x: number; y: number; width: number; depth: number }> = [];
      const across = il.across[0] + il.across[1] * (hash4(seed, 0xd6, f.k, 0) / 4294967296);
      const lay = () => { if (second.length > 1) out.line(second.splice(0), f.k * 5.3 + 11); else second.length = 0; };
      for (const p of pts) {
        const gap = sm(il.gaps - 0.12, il.gaps + 0.12, 0.5 + 0.5 * wander(seed, 0xd7, f.k, p.s, 1900));
        const v = p.w * (across + D.lane.wander * 1.5 * wander(seed, 0xd8, f.k, p.s, 3500)), depth = p.depth * il.depth * gap;
        if (depth < 0.02) { lay(); continue; }
        const q = onArm(f, p.r, 0, v), at = onArm(f, p.r, 0, p.v), [x, y] = drawnAt(m, q.x, q.y, q.x + p.x - at.x, q.y + p.y - at.y);
        second.push({ x, y, width: p.width * il.width, depth });
      }
      lay();
    }

    // Feathers: thin filaments from the lane outward across the arm, more open than it, bending back.
    let next = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.s < next) continue;
      const u = stream(seed, 0xf0 + f.k, Math.round(p.s), 1);
      next = p.s + feather.every[0] + feather.every[1] * u();
      if (u() > feather.share || p.depth < 0.05) continue;
      const len = Math.min(feather.length[0] + feather.length[1] * u(), R * 0.1), angle0 = (feather.angle[0] + feather.angle[1] * gauss(u) - a.pitch) * RAD;
      const width = feather.width[0] + feather.width[1] * u(), depth = p.depth * feather.depth * (0.6 + 0.8 * u());
      const line: Array<{ x: number; y: number; width: number; depth: number }> = [];
      let fs: [number, number] = [p.x - onArm(f, p.r, 0, p.v).x, p.y - onArm(f, p.r, 0, p.v).y];
      let uu = 0, vv = p.v;
      const dl = width * D.lane.piece;
      for (let t = 0; t <= len; t += dl) {
        const k = t / len, ang = angle0 - feather.bend * RAD * k;
        const q = onArm(f, p.r, uu, vv), [x, y] = drawnAt(m, q.x, q.y, q.x + fs[0], q.y + fs[1]);
        fs = [x - q.x, y - q.y];
        line.push({ x, y, width: width * (1 - 0.55 * k), depth: depth * (1 - 0.6 * k) });
        uu += dl * Math.cos(ang); vv += dl * Math.sin(ang);
      }
      out.line(thin(line), 50 + f.k * 3.3 + i);
    }

    // Dark clouds strung along the lane.
    next = 0;
    for (const p of pts) {
      if (p.s < next) continue;
      const u = stream(seed, 0xe0 + f.k, Math.round(p.s), 2);
      next = p.s + D.clouds.every[0] + D.clouds.every[1] * u();
      if (p.depth < 0.1) continue;
      const size = Math.min(D.clouds.size[0] + D.clouds.size[1] * u(), R * 0.02), j = p.width * 0.35 * clamp(gauss(u), -2, 2);
      const q = onArm(f, p.r, 0, p.v + j), [x, y] = drawnAt(m, q.x, q.y, p.x - onArm(f, p.r, 0, p.v).x + q.x, p.y - onArm(f, p.r, 0, p.v).y + q.y);
      const s2 = 1 + 0.8 * u();
      out.add(x, y, (size / 2) * Math.sqrt(s2), size / 2 / Math.sqrt(s2), p.depth * D.clouds.depth * (0.6 + 0.8 * u()), DUST_KIND.cloud, q.way + (u() - 0.5), u() * 100);
    }
    // And among the arm's young clusters: smaller dark clouds across the arm, as deep as its lane is there.
    next = 0;
    const ia = D.clouds.inArm;
    for (const p of pts) {
      if (p.s < next) continue;
      const u = stream(seed, 0xe8 + f.k, Math.round(p.s), 4);
      next = p.s + ia.every[0] + ia.every[1] * u();
      if (p.depth < 0.1) continue;
      const size = Math.min(ia.size[0] + ia.size[1] * u(), R * 0.02), v = p.w * (ia.across[0] + (ia.across[1] - ia.across[0]) * u());
      const q = onArm(f, p.r, 0, v), [x, y] = drawnAt(m, q.x, q.y, p.x - onArm(f, p.r, 0, p.v).x + q.x, p.y - onArm(f, p.r, 0, p.v).y + q.y);
      const s2 = 1 + 1.2 * u();
      out.add(x, y, (size / 2) * Math.sqrt(s2), size / 2 / Math.sqrt(s2), p.depth * ia.depth * (0.5 + u()), DUST_KIND.cloud, q.way + (u() - 0.5) * 0.8, u() * 100);
    }
    // And short dark filaments among them, about along the arm (as its lane is deep there, half of them even where it is
    // broken).
    next = 0;
    const ws = D.wisps;
    for (const p of pts) {
      if (p.s < next) continue;
      const u = stream(seed, 0xe9 + f.k, Math.round(p.s), 5);
      next = p.s + ws.every[0] + ws.every[1] * u();
      const full = D.lane.depth * p.w / Math.max(1, p.w) * strength(p.r);
      const depth = Math.max(p.depth, u() < 0.5 ? 0.5 * full : 0) * ws.depth * (0.4 + 1.2 * u());
      if (depth < 0.05) continue;
      const v = p.w * (ws.across[0] + (ws.across[1] - ws.across[0]) * u()), len = ws.length[0] + ws.length[1] * u(), width = ws.width[0] + ws.width[1] * u();
      const q = onArm(f, p.r, 0, v), [x, y] = drawnAt(m, q.x, q.y, p.x - onArm(f, p.r, 0, p.v).x + q.x, p.y - onArm(f, p.r, 0, p.v).y + q.y);
      const ang = q.way + ws.turn * RAD * (2 * u() - 1);
      const line: Array<{ x: number; y: number; width: number; depth: number }> = [];
      for (let t = -len / 2; t <= len / 2; t += width * D.lane.piece) {
        const k = Math.abs(t) / (len / 2);
        line.push({ x: x + Math.cos(ang) * t, y: y + Math.sin(ang) * t, width: width * (1 - 0.4 * k), depth: depth * (1 - 0.5 * k) });
      }
      out.line(thin(line), 1100 + f.k * 9.7 + p.s / 997);
    }
  });

  // A filament along the inner side of each spur of young groups.
  for (const c of complexes) {
    if (!c.spur) continue;
    const u = stream(seed, 0xf8, c.k, Math.round(c.rc));
    const len = Math.min(c.spur.n * 750 + 600, R * 0.1), width = D.feather.width[0] + D.feather.width[1] * u();
    const nx = -Math.sin(c.spur.way), ny = Math.cos(c.spur.way);
    // (The side toward the middle.)
    const side = nx * c.spur.x + ny * c.spur.y > 0 ? -1 : 1, off = 260;
    const line: Array<{ x: number; y: number; width: number; depth: number }> = [];
    const f0 = arms.find((f) => f.k === c.k);
    const depth = D.lane.depth * D.feather.depth * strength(Math.hypot(c.x, c.y)) * (f0 ? Math.pow(f0.a.weight, 1.2) : 1) * (0.6 + 0.6 * u());
    for (let t = -300, i = 0; t <= len; t += width * D.lane.piece, i++) {
      const k = Math.max(0, t) / len;
      line.push({ x: c.spur.x + Math.cos(c.spur.way) * t + side * nx * off, y: c.spur.y + Math.sin(c.spur.way) * t + side * ny * off, width: width * (1 - 0.5 * k), depth: depth * (1 - 0.6 * k) });
    }
    out.line(thin(line), 300 + c.k * 1.7 + c.rc / 1000);
  }

  // The web: thin filaments over the inner disc and into the middle, wound about as the arms are (outward going round as
  // they do), a share of them as open as feathers.
  {
    const w = web, r0 = Math.max(m.bulge * w.from, 50), r1 = Math.max(r0 * 1.5, inner * 1.4, R * w.to), h = m.disc * w.fall;
    const pitch0 = m.arms.length ? m.arms.reduce((t, a) => t + a.pitch, 0) / m.arms.length : 14;
    // (As many as their density says, from the middle's edge out: per area falling as e^(-(r - r0)/h).)
    const ring = (a: number, b: number) => 2 * Math.PI * h * ((a - r0 + h) * Math.exp(-(a - r0) / h) - (b - r0 + h) * Math.exp(-(b - r0) / h)) + 2 * Math.PI * r0 * h * (Math.exp(-(a - r0) / h) - Math.exp(-(b - r0) / h));
    const n = Math.min(6000, Math.round((w.per * ring(r0, r1)) / 1e6));
    for (let i = 0; i < n; i++) {
      const u = stream(seed, 0xa0, i, 3);
      // (A radius from the density r e^(-(r - r0)/h), by rejection.)
      let rs = r0;
      const top = Math.max(r0, h) * Math.exp(-(Math.max(r0, h) - r0) / h);
      for (let t = 0; t < 32; t++) { rs = r0 + (r1 - r0) * u(); if (u() * top <= rs * Math.exp(-(rs - r0) / h)) break; }
      const th = u() * 2 * Math.PI;
      if (m.bar && rs < m.bar.half && u() > w.inBar) continue;
      const open = u() < w.open[0];
      const pitch = (open ? w.open[1] + w.open[2] * u() : Math.max(4, pitch0 + w.pitch[0] + w.pitch[1] * gauss(u) * 0.5)) * RAD;
      const len = Math.min((w.length[0] + w.length[1] * u()) * Math.min(1, 0.35 + rs / 6000), R * 0.1);
      const kind = u() < w.soft ? DUST_KIND.soft : DUST_KIND.piece;
      const width = Math.min((w.width[0] + w.width[1] * u()) * (kind === DUST_KIND.soft ? 1.6 : 1), rs * 0.08), depth = w.depth * (0.5 + u()) * strength(rs);
      const line: Array<{ x: number; y: number; width: number; depth: number }> = [];
      let r = rs, t = th;
      const dl = width * D.lane.piece;
      for (let s = 0; s <= len; s += dl) {
        const k = s / len, [x, y] = drawnAt(m, r * Math.cos(t), r * Math.sin(t));
        line.push({ x, y, width: width * (1 - 0.3 * Math.abs(2 * k - 1)) * (0.8 + 0.4 * (0.5 + 0.5 * wander(seed, 0xa1, i, s, 400))), depth: depth * Math.min(1, 4 * k, 4 * (1 - k) + 0.25) * Math.exp(0.4 * wander(seed, 0xa3, i, s, 700)) });
        const p = pitch + w.wobble * RAD * wander(seed, 0xa2, i, s, 600);
        r += dl * Math.sin(p); t += (dl * Math.cos(p)) / Math.max(r, 1);
      }
      out.line(thin(line), 500 + i * 1.3, kind);
    }
  }

  // A bar's lanes along its leading edges (the galaxy turns against the arms' outward winding), into the middle's spiral.
  if (m.bar) {
    const bar = m.bar, th0 = Math.PI - bar.angle * RAD, end = Math.max(m.bulge * D.bar.end, bar.half * 0.2);
    const width = Math.min(D.bar.width[0] + D.bar.width[1] * (hash4(seed, 0xb0, 0, 0) / 4294967296), bar.width * D.bar.ofBar, R * D.lane.ofRadius);
    for (const e of [0, Math.PI]) {
      const th = th0 + e, dx = Math.cos(th), dy = Math.sin(th), px = Math.sin(th), py = -Math.cos(th);
      const line: Array<{ x: number; y: number; width: number; depth: number }> = [], side: typeof line = [];
      const sh = D.bar.shoulder;
      for (let s = bar.half * 1.02; s >= end; s -= width * D.lane.piece) {
        const k = (s - end) / Math.max(1, bar.half - end), off = bar.width * (D.bar.off[1] + (D.bar.off[0] - D.bar.off[1]) * k * k);
        const w = width * (0.7 + 0.3 * k), depth = D.bar.depth * (0.75 + 0.25 * Math.sin(Math.PI * k)) * Math.exp(0.35 * wander(seed, 0xb1, e > 0 ? 1 : 0, s, 900));
        // (Its broad band toward the axis, never across it.)
        const off2 = Math.max(off - sh.off * w, off * 0.3);
        const [x, y] = drawnAt(m, dx * s + px * off, dy * s + py * off), [x2, y2] = drawnAt(m, dx * s + px * off2, dy * s + py * off2);
        line.push({ x, y, width: w, depth });
        side.push({ x: x2, y: y2, width: w * sh.width, depth: depth * sh.depth });
      }
      // (Soft-edged: on a bar fainter than its middle a sharp lane reads as a line drawn across it.)
      out.line(line, 700 + e, DUST_KIND.soft);
      out.line(side, 710 + e, DUST_KIND.soft);
    }
  }

  // The middle's spiral of dust: thin arms wound tightly into the middle (from a bar's lanes' inner ends, or evenly round).
  {
    const rA = m.bar ? Math.max(m.bulge * D.bar.end, m.bar.half * 0.2) : m.bulge * D.nucleus.from, rB = m.bulge * D.nucleus.to;
    const starts = m.bar ? [Math.PI - m.bar.angle * RAD, Math.PI - m.bar.angle * RAD + Math.PI] : [0, 2 * Math.PI / 3, 4 * Math.PI / 3].map((t) => t + (hash4(seed, 0xc0, 0, 0) / 4294967296) * 2 * Math.PI);
    const width = Math.min(D.nucleus.width[0] + D.nucleus.width[1] * (hash4(seed, 0xc1, 0, 0) / 4294967296), rA * 0.06);
    const pitch = D.nucleus.pitch * RAD;
    starts.forEach((t0, j) => {
      const line: Array<{ x: number; y: number; width: number; depth: number }> = [];
      // (Inward going round against the arms' outward way.)
      let r = rA, t = t0;
      for (let i = 0; r > rB && i < 4000; i++) {
        const k = (r - rB) / Math.max(1, rA - rB), [x, y] = drawnAt(m, r * Math.cos(t), r * Math.sin(t));
        line.push({ x, y, width: width * (0.5 + 0.5 * k), depth: D.nucleus.depth * (0.4 + 0.6 * k) });
        const dl = Math.max(width * 0.6, 20) * D.lane.piece;
        r -= dl * Math.sin(pitch); t -= (dl * Math.cos(pitch)) / Math.max(r, 1);
      }
      out.line(line, 900 + j);
    });
  }
  return out.data.slice(0, out.n * CLOUD_FLOATS);
}

/** A galaxy's clouds and dust (look 3): look 2's star clouds, then the dust they place (one list, laid alike). */
export function cloudsAndDust(m: StudioModel, seed: number, clusters = true): Float32Array {
  const seen: Complex[] = [];
  const clouds = starClouds(m, seed, clusters, seen), dust = dustPieces(m, seed, seen);
  const out = new Float32Array(clouds.length + dust.length);
  out.set(clouds);
  out.set(dust, clouds.length);
  return out;
}

/** The clouds and dust of the last few galaxies (look 3), by what they are made from. */
const made = new Map<string, Float32Array>();
export function cloudsAndDustOf(key: string, m: StudioModel, seed: number, clusters = true): Float32Array {
  const k = `${key}|${seed}|${clusters}`;
  let d = made.get(k);
  if (!d) {
    d = cloudsAndDust(m, seed, clusters);
    made.set(k, d);
    if (made.size > 3) made.delete(made.keys().next().value!);
  }
  return d;
}

/**
 * A galaxy's clouds and dust as look 5 draws them (D915): laid along its strands (galaxy-arms.ts), the clouds carrying
 * the share of the arms' young light the kind's star birth leaves them (`cloudShare`), further apart where it is less.
 */
export function cloudsAndDust5(m: StudioModel, seed: number, clusters = true): Float32Array {
  const strands = strandsOf(m), m5: StudioModel = { ...m, arms: strands }, bend = bendOf(m);
  const share = cloudShare(m.birth ?? 1), sparse = 1 / Math.sqrt(share / cloudShare(1));
  const seen: Complex[] = [];
  const clouds = starClouds(m5, seed, clusters, seen, { bend, share, sparse, fine: m.pattern?.fleece ?? 0 }), dust = dustPieces(m5, seed, seen, { bend });
  // (D916, D915's fault "Fleecy less dusty than NGC 4414": a fleecy pattern's dust deeper, its short lanes dark patches
  // as flocculent spirals' are; a tidy pattern's as before.)
  const fleece = Math.max(0, Math.min(1, m.pattern?.fleece ?? 0));
  if (fleece > 0) for (let o = 4; o < dust.length; o += CLOUD_FLOATS) dust[o] *= 1 + DUST5.fleecy * fleece;
  // (D917: the rings' clouds and dust after the rest, only where there are rings: every other galaxy's list as before.)
  const rings = m.rings?.length ? ringClouds(m, seed) : new Float32Array(0);
  const out = new Float32Array(clouds.length + dust.length + rings.length);
  out.set(clouds);
  out.set(dust, clouds.length);
  out.set(rings, clouds.length + dust.length);
  return out;
}
const made5 = new Map<string, Float32Array>();
export function cloudsAndDust5Of(key: string, m: StudioModel, seed: number, clusters = true): Float32Array {
  const k = `${key}|${seed}|${clusters}`;
  let d = made5.get(k);
  if (!d) {
    d = cloudsAndDust5(m, seed, clusters);
    made5.set(k, d);
    if (made5.size > 3) made5.delete(made5.keys().next().value!);
  }
  return d;
}
