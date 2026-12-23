// The Milky Way of new maps (D3012; the user's choice of 22 December, layout (b)): two great arms from the bar's tips, two
// lesser between them, a spur by the Sun. Toward and away from the Sun the arms lie at the distances measured there (Reid et
// al. 2014, within half a kiloparsec); the galaxy's far side is drawn as they go on, for little is known of it. Its places
// are today's, at the same points. A map keeps that it is this one (`layout` 2); one that does not is the Milky Way of every
// map before (legacy/galaxy-v1.ts), its star systems and names to the bit.
import type { GalaxySettings } from './galaxy.ts';
import type { Star, StarCatalogue } from './catalogue.ts';
import type { Vec3 } from './space-view.ts';
import type { Course6 } from './galaxy6-courses.ts';
import { milkyWayArms } from './galaxy6-milky-way.ts';
import { galaxyCatalogue as todaysCatalogue, SUN_FROM_CENTRE_LY, SYSTEM_ID_BASE, type GalaxyArm, type GalaxyModel } from './legacy/galaxy-v1.ts';
import { nameMaker, seeded } from './legacy/frozen.ts';

/** Light-years in a kiloparsec: a unit of the arms' courses. */
const KPC = 3261.56;

export const isNewMilkyWay = (g: Pick<GalaxySettings, 'kind' | 'layout'>): boolean => g.kind === 'milkyway' && g.layout === 2;

/** An arm as a plain spiral, as near as one comes to its course: for what reads arms so (the picture painted without a graphics card, the glow of points). */
const arm = (name: string, r: number, betaRef: number, pitch: number, from: number, to: number, width: number, weight: number): GalaxyArm => ({ name, rRef: r * KPC, betaRef, pitch, from, to, width, weight });
export const MILKY_WAY_2: GalaxyModel = {
  name: 'The Milky Way', radiusLy: 60000,
  arms: [
    arm('Scutum–Centaurus Arm', 12.389, -210.8, 12.08, -300, 27, 2300, 1), arm('Perseus Arm', 11.62, -30.8, 11.97, -120, 207, 2300, 1),
    arm('Sagittarius–Carina Arm', 7.555, -45.6, 11.3, -185, 160, 1700, 0.6), arm('Norma–Outer Arm', 8.776, 113.2, 11.61, -32, 340, 1700, 0.6),
    arm('Orion–Cygnus Arm', 8.645, -0.3, 19, -13, 13, 1000, 0.4),
  ],
  bar: { half: 4.5 * KPC, width: 1.3 * KPC, angle: 27 },
  bulge: 1.1 * KPC, disc: 2.6 * KPC, thickness: 1000,
  home: [-SUN_FROM_CENTRE_LY, 0, 0],
};

const smooth = (x: number): number => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };
/** How much of an arm's star systems lie by each of its points: where the arm is bright, none beyond the disc's rim or in the crowded middle. */
const share = (c: Course6, k: number, i: number): number => {
  const R = Math.hypot(c.x[i], c.y[i]);
  return MILKY_WAY_2.arms[k].weight * (0.25 + Math.sqrt(Math.min(c.old[i], 1))) * smooth((16 - R) / 3) * smooth((R - 2.8) / 1.5);
};
/** The arms' points, each with all the shares up to it. */
let along: Array<{ k: number; i: number; to: number }> | null = null;

const gauss = (rnd: () => number): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

/** Where a star system stands: on an arm more often than not, else in the disc between them (as many so as in the maps before). */
function systemAt(rnd: () => number): Vec3 {
  const arms = milkyWayArms(), m = MILKY_WAY_2;
  if (!along) { let t = 0; along = arms.flatMap((c, k) => Array.from({ length: c.n - 1 }, (_, i) => ({ k, i, to: (t += share(c, k, i)) }))); }
  for (;;) {
    let p: Vec3;
    if (rnd() < 0.62) {
      const x = rnd() * along[along.length - 1].to; let a = 0, b = along.length - 1;
      while (a < b) { const c = (a + b) >> 1; if (along[c].to < x) a = c + 1; else b = c; }
      const { k, i } = along[a], c = arms[k], t = rnd(), X = (c.x[i] * (1 - t) + c.x[i + 1] * t) * KPC, Y = (c.y[i] * (1 - t) + c.y[i + 1] * t) * KPC, w = m.arms[k].width * (0.5 + 0.5 * Math.min(1, Math.hypot(X, Y) / (m.radiusLy * 0.5)));
      p = [X + gauss(rnd) * w, Y + gauss(rnd) * w, gauss(rnd) * m.thickness * 0.35];
    } else { const r = -m.disc * Math.log(1 - rnd() * 0.995), th = rnd() * 2 * Math.PI; p = [r * Math.cos(th), r * Math.sin(th), gauss(rnd) * m.thickness * 0.5]; }
    const R = Math.hypot(p[0], p[1]); if (R > m.bulge * 2.2 && R < m.radiusLy * 0.93) return p;
  }
}

/** The Milky Way's places (today's, at the same points) and its star systems, each by its number: more of them leave the others where they are. */
export function milkyWaySystems(g: GalaxySettings): StarCatalogue {
  const m = MILKY_WAY_2, stars: Star[] = todaysCatalogue({ ...g, layout: undefined, systems: 0 }).stars, rnd = seeded(g.seed * 7919 + 101), name = nameMaker(rnd), n = Math.max(0, Math.min(5000, Math.round(g.systems)));
  for (let i = 0; i < n; i++) {
    const [x, y, z] = systemAt(rnd);
    stars.push({ id: SYSTEM_ID_BASE + i, name: name(false), alt: '', x, y, z, dist: Math.hypot(x - m.home[0], y - m.home[1], z - m.home[2]), absmag: 8, spect: '', system: 0, color: '#dfe7ff', size: 2.1, kind: 'star system', minor: true });
  }
  return { radiusLy: m.radiusLy, stars, byId: new Map(stars.map((s) => [s.id, s])) };
}

/** Where each arm's name stands (its angle from the Sun's side, degrees, the way the galaxy turns), on a stretch that shows well and apart from the others. */
const NAMED: readonly number[] = [-120, 75, -60, 175, 0];
/** The arms' names, each at a place of its arm and along it (`armLabels` for the maps before): a quarter turn either way to slide along, clear of the rings' distances (D3011). */
export function milkyWayNames(): Array<{ name: string; at: Vec3; path: Vec3[] }> {
  return milkyWayArms().map((c, k) => {
    const beta: number[] = []; let before = 0;
    for (let i = 0; i < c.n; i++) { let b = 180 - (Math.atan2(c.y[i], c.x[i]) * 180) / Math.PI; if (i) b += 360 * Math.round((before - b) / 360); else b = MILKY_WAY_2.arms[k].to + (((b - MILKY_WAY_2.arms[k].to) % 360) + 540) % 360 - 180; beta.push(b); before = b; }
    const at = beta.reduce((best, b, i) => (Math.abs(b - NAMED[k]) < Math.abs(beta[best] - NAMED[k]) ? i : best), 0), p = (i: number): Vec3 => [c.x[i] * KPC, c.y[i] * KPC, 0];
    const path = beta.flatMap((b, i) => (Math.abs(b - beta[at]) <= 90 && Math.hypot(c.x[i], c.y[i]) * KPC <= MILKY_WAY_2.radiusLy ? [p(i)] : []));
    return { name: MILKY_WAY_2.arms[k].name, at: p(at), path: path.reverse() };
  });
}
