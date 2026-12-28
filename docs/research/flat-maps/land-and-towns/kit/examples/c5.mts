import { City, blob, flat, design, ss, T, type Part } from './lib.mts';
const { fbm } = await import('../../../../../../src/domain/flat-noise.ts');
// One long city along a canal: the layout "Along the shore" follows both banks by itself.
const canal: number[] = []; for (let x = -14600; x <= 14600; x += 700) canal.push(x, 1900 * Math.sin(x / 5600 + 0.35) + 250 * Math.sin(x / 2300));
const smooth = T.smoothRoad({ props: {}, geom: canal } as any);
const from = (x: number, y: number) => { let d = 1e9; for (let i = 0; i + 3 < smooth.length; i += 4) { const ax = smooth[i], ay = smooth[i + 1], bx = smooth[Math.min(i + 4, smooth.length - 2)] - ax, by = smooth[Math.min(i + 5, smooth.length - 1)] - ay, l2 = bx * bx + by * by, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / l2)) : 0; d = Math.min(d, Math.hypot(x - ax - bx * t, y - ay - by * t)); } return d; };
/** What a brush of radius r covers along the canal from x0 to x1. */
const band = (r: number, x0: number, x1: number): number[] => {
  const mid: number[][] = []; for (let i = 0; i < smooth.length; i += 2) if (smooth[i] >= x0 && smooth[i] <= x1) mid.push([smooth[i], smooth[i + 1]]);
  const up: number[] = [], dn: number[] = []; for (let i = 0; i < mid.length; i++) { const a = mid[Math.max(0, i - 3)], b = mid[Math.min(mid.length - 1, i + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; up.push(mid[i][0] + nx * r, mid[i][1] + ny * r); dn.unshift(mid[i][0] - nx * r, mid[i][1] - ny * r); if (dn.length > 2) { /* (pairs stay in order) */ } }
  const d2: number[] = []; for (let i = mid.length - 1; i >= 0; i--) { const a = mid[Math.max(0, i - 3)], b = mid[Math.min(mid.length - 1, i + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; d2.push(mid[i][0] + ((b[1] - a[1]) / l) * r, mid[i][1] - ((b[0] - a[0]) / l) * r); }
  return [...up, ...d2];
};
const city = band(1130, -12800, 12800);
const start = (c: City) => {
  c.plan('Line city', 29000, 11000);
  c.ground('mountains', 19, 460, (x, y, h) => { const d = from(x, y); return 14 + 10 * (1 - Math.exp(-d / 1500)) + Math.max(0, h) * ss(1500, 4200, d); });
  c.add([{ kind: 'river', props: { source: 90, mouth: 90 }, geom: canal }], 'Canal');
  c.layout('shore', city, [0, 0], { follow: 3, apart: 400, wideAt: 2, cross: 720 }, { steep: 0, seed: 3 });
  // Bridges, one at every other cross street: a road from bank to bank.
  for (let k = 0; k < 17; k++) { const x = -12000 + k * 1500, i = Math.max(2, smooth.findIndex((v, n) => n % 2 === 0 && v > x)), a = [smooth[i - 2], smooth[i - 1]], b = [smooth[i + 2], smooth[i + 3]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, m = [smooth[i], smooth[i + 1]]; c.road([m[0] + nx * 230, m[1] + ny * 230, m[0] - nx * 230, m[1] - ny * 230], 'main'); }
};
const parts: Part[] = [
  { name: 'Outer blocks', way: 'courts', ring: city, numbers: { floors: [5, 9] } },
  { name: 'Tower line', way: 'towers', ring: band(640, -12800, 12800), recipe: { short: 92, long: 170, width: 36, depth: 34, unequal: 7, open: 10 }, numbers: { floors: [25, 80] } },
  ...[-9000, -4600, 0, 4600, 9000].map((x, i): Part => ({ name: 'Green gap', way: 'courts', ring: band(1130, x - 330, x + 330), park: 'park' })),
];
const at = (x: number) => { const i = smooth.findIndex((v, n) => n % 2 === 0 && v > x); return [smooth[i], smooth[i + 1]]; };
const peaks = [-11000, -6800, -2300, 2300, 6800, 11000].map((x, i) => { const p = at(x); return { x: p[0], y: p[1], height: [420, 520, 700, 700, 520, 420][i], reach: 1700 }; });
design('c5', 'Line city', start, (c) => {
  c.build(c.blocks(city), parts, parts[0], 4);
  c.skyline(peaks, { low: 35, rise: 75 });
  c.sketch({ id: 'c5', outline: city, parts: parts.slice(1).map((p) => ({ name: p.name, ring: p.ring })), peaks, strokes: [], made: c.made });
});
