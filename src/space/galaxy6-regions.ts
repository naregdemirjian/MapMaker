// Look 6 of the galaxies (D3024; docs/research/galaxy-look/CAUSES_6S.md): where a small galaxy's stars are born. A great
// one has hundreds of like regions; a small one has a few, and very unequal: one or two hold most of its young light, and
// great parts of it are empty (30 Doradus in the Large Magellanic Cloud, the two knots of I Zwicky 18). They lie along its
// body, and in one broken arc on one side of it. All of an age or older: every age is born in the same regions, and only
// drifts apart from there; so the foundation holds them (galaxy6-foundation.ts), and the quick picture has them too.
import { strewn } from './galaxy6-light.ts';
import { uni } from './galaxy6-lots.ts';
import type { Make6 } from './galaxy6-settings.ts';

/** A region: its middle, how far it reaches along and across (units), which way it lies (radians), how much is born in it, for the greatest's 1. */
export interface Region6 { x: number; y: number; long: number; wide: number; lie: number; much: number }

const lots = (s: Make6, kind: number) => (i: number, k: number): number => uni(i, kind, k, s.lot * 1000 + 96);
/** Those of births crowded in the middle: two unequal knots on one long body, its loose end, a small patch by itself. */
export function knotsOf(s: Make6): Region6[] {
  const u = lots(s, 0), c = s.births.core, side = u(9, 0) < 0.5 ? -1 : 1, A = s.bar.angle + 0.5 * (u(9, 1) - 0.5), ca = Math.cos(A), sa = Math.sin(A), out: Region6[] = [];
  const put = (i: number, along: number, off: number, much: number, long: number, wide: number, lie = A + 0.9 * (u(i, 5) - 0.5)): void => { out.push({ x: c * (along * ca - off * sa), y: c * (along * sa + off * ca), long: c * long, wide: c * wide, lie, much }); };
  put(0, -side * (0.25 + 0.15 * u(0, 1)), 0.2 * (u(0, 2) - 0.5), 1, 0.25, 0.15);
  put(1, side * (0.35 + 0.3 * u(1, 1)), 0.3 * (u(1, 2) - 0.5), 0.45 + 0.4 * u(1, 3), 0.25, 0.14);
  put(2, side * (0.95 + 0.4 * u(2, 1)), 0.45 * (u(2, 2) - 0.5), 0.08 + 0.12 * u(2, 3), 0.34, 0.2);
  const far = 1.9 + 0.9 * u(3, 1), way = (0.33 + 0.34 * u(3, 2)) * Math.PI * (u(3, 4) < 0.5 ? -1 : 1);
  put(3, far * Math.cos(way), far * Math.sin(way), 0.07 + 0.13 * u(3, 3), 0.36, 0.2, A + 3.14 * u(3, 5));
  for (let i = 4; i < 7; i++) { const r = 0.6 + 1.5 * u(i, 1), a = 6.2832 * u(i, 2); put(i, r * Math.cos(a), 0.7 * r * Math.sin(a), 0.015 + 0.035 * u(i, 3) ** 2, 0.32, 0.17); }
  return out;
}
/** Those of births scattered over the disc: a giant by one end of the body, others in a broken arc on the side to which the young light lies, few strays. */
export function scatteredOf(s: Make6): Region6[] {
  const u = lots(s, 1), wide = 1 + 0.3 * strewn(s.unit, s.gas.blaze), [gx, gy] = s.gas.at, B = s.light.barLong * s.bar.half, side = u(9, 0) < 0.5 ? -1 : 1, A = s.bar.angle, out: Region6[] = [];
  const put = (i: number, x: number, y: number, much: number, lie: number): void => { const size = wide * (1 + 0.6 * u(i, 6)) * (0.45 + 0.75 * much ** 0.4); out.push({ x, y, long: size, wide: size * (0.5 + 0.3 * u(i, 7)), lie, much }); };
  const a0 = A + 0.7 * (u(0, 1) - 0.5) + (side < 0 ? Math.PI : 0), r0 = Math.min(Math.max(B, 3) * (1 + 0.35 * u(0, 2)), 8); put(0, r0 * Math.cos(a0), r0 * Math.sin(a0), 1, a0 + 1.57 + 0.8 * (u(0, 5) - 0.5));
  // (the arc: about the disc's own middle, over a third of its round, on the side where the young lie, or by lot where they lie on none)
  const way = Math.hypot(gx, gy) > 0.5 ? Math.atan2(gy, gx) + 0.8 * (u(8, 1) - 0.5) : 6.2832 * u(8, 1), first = u(8, 2) < 0.5 ? -1 : 1;
  [0.62, 0.4, 0.26, 0.16].forEach((much, k) => { const i = k + 1, a = way + first * (-0.95 + 0.62 * k + 0.4 * (u(i, 1) - 0.5)), r = 6.4 + 3.2 * u(i, 2); put(i, gx * 0.5 + r * Math.cos(a), gy * 0.5 + r * Math.sin(a), much * (0.7 + 0.6 * u(i, 3)), a + 1.57 + 0.7 * (u(i, 5) - 0.5)); });
  // (one more by the body's other end, small; strays)
  const a5 = a0 + Math.PI + 0.9 * (u(5, 1) - 0.5), r5 = r0 * (0.3 + 0.5 * u(5, 2)); put(5, r5 * Math.cos(a5), r5 * Math.sin(a5), 0.18 + 0.2 * u(5, 3), a5);
  for (let i = 6; i < 9; i++) { const a = 6.2832 * u(i, 1), r = 4 + 9 * u(i, 2); put(i, gx + r * Math.cos(a), gy + r * Math.sin(a), 0.02 + 0.06 * u(i, 3) ** 2, a); }
  return out;
}
/** How much is born at a place by these regions, for the greatest's middle some 1; `torn`: how uneven their edges are there (spread 1). */
export function bornBy(list: readonly Region6[]): (x: number, y: number, torn: number) => number {
  const all = list.map((r) => ({ x: r.x, y: r.y, c: Math.cos(r.lie), t: Math.sin(r.lie), long: r.long, wide: r.wide, top: (r.much * list[0].long * list[0].wide) / (r.long * r.wide), far: (7 * Math.max(r.long, r.wide)) ** 2 }));
  return (x, y, torn) => {
    let v = 0; const f = Math.exp(0.45 * torn);
    for (const r of all) { const dx = x - r.x, dy = y - r.y; if (dx * dx + dy * dy > r.far) continue; const a = (dx * r.c + dy * r.t) / r.long, b = (dy * r.c - dx * r.t) / r.wide, q = (a * a + b * b) * f; if (q < 24) v += r.top * Math.exp(-0.5 * q); }
    return v;
  };
}
