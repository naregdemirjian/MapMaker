import { City, blob, flat, design, ss, smin, type Part } from './lib.mts';
const { fbm } = await import('../../../../../../src/domain/flat-noise.ts');
const shore = (x: number, y: number) => {
  const wob = 300 * fbm(x + 40000, y + 40000, 2600, 5, 6);
  const line = y - (-3300 + 420 * Math.sin(x / 2700 + 0.6)) + wob;
  const bay = (Math.hypot((x + 1500) / 2500, (y + 3000) / 2050) - 1) * 2050 + wob * 0.8;
  const cove = (Math.hypot((x - 3900) / 900, (y + 3300) / 1000) - 1) * 900 + wob * 0.6;
  return smin(smin(line, bay, 500), cove, 300);
};
export const px = (x: number, y: number): [number, number] => [(x - 639) * 11.5, (482 - y) * 11.5];
export const city = blob(150, -200, 5900, 3900, 2.1, 0.12, 0.07);
const bridges: Array<[number[], string]> = [[[...px(525, 475), ...px(728, 548)], 'main'], [[...px(604, 490), ...px(738, 473)], 'road'], [[...px(685, 345), ...px(840, 462)], 'main'], [[...px(860, 205), ...px(1088, 290)], 'main']];
export const start = (c: City) => {
  c.plan('Harbour city', 15000, 10500);
  c.ground('mountains', 31, 420, (x, y, h) => {
    const d = shore(x, y), far = Math.hypot((x - 200) / 1.25, y + 200);
    if (d < 0) return Math.max(-55, d * 0.035);
    const plain = 2.5 + 26 * (1 - Math.exp(-d / 2300)) + 5 * fbm(x + 9000, y + 9000, 1500, 3, 4), hills = Math.max(0, h) * ss(2900, 6200, far) * ss(200, 1500, d);
    return plain * ss(0, 260, d) + 0.4 + hills;
  });
  c.add([{ kind: 'river', props: { source: 60, mouth: 190 }, geom: [6900, 5250, 5900, 4300, 5000, 3700, 4300, 2850, 3300, 2450, 2600, 1650, 1750, 1300, 1150, 550, 350, 250, -150, -300, -620, -760, -800, -985] }], 'River');
  c.layout('shore', city, [-300, -300], { follow: 7, apart: 720, wideAt: 2, cross: 950 }, { steep: 14 });
  for (const [g, k] of bridges) c.road(g, k);
  // The quay: a road along the water and short links up to the first shore road.
  const quay: number[] = []; let x = -3560, y = -1900;
  for (let k = 0; k < 900; k++) { const e = 6, gx = (shore(x + e, y) - shore(x - e, y)) / (2 * e), gy = (shore(x, y + e) - shore(x, y - e)) / (2 * e), g = Math.hypot(gx, gy) || 1, off = shore(x, y) - 70; x -= (gx / g) * off * 0.6; y -= (gy / g) * off * 0.6; if (k % 3 === 0) quay.push(x, y); x += (gy / g) * 25; y += (-gx / g) * 25; if (x > 5100) break; }
  c.add([{ kind: 'road', props: { cls: 'road', bridges: true, straight: true }, geom: quay.map((v) => Math.round(v * 10) / 10) }], 'Quay');
  const near = (x: number, y: number) => { let d = 1e9, p = [0, 0]; for (let i = 0; i < quay.length; i += 2) { const q = Math.hypot(quay[i] - x, quay[i + 1] - y); if (q < d) { d = q; p = [quay[i], quay[i + 1]]; } } return { d, p }; }, ends: number[][] = [];
  for (const t of flat.thingsOf(c.w, c.id)) { if (t.kind !== 'road') continue; const g = t.geom; for (const [x, y] of [[g[0], g[1]], [g[g.length - 2], g[g.length - 1]]]) { const n = near(x, y); if (n.d > 40 && n.d < 520 && !ends.some((e) => Math.hypot(e[0] - x, e[1] - y) < 260)) ends.push([x, y, n.p[0], n.p[1]]); } }
  c.add(ends.map((e) => ({ kind: 'road', props: { cls: 'road', straight: true }, geom: e.map((v) => Math.round(v * 10) / 10) })), 'Links');
};
const P = (name: string, way: string, x: number, y: number, rx: number, ry: number, o: Partial<Part> = {}, turn = 0): Part => { const q = px(x, y); return { name, way, ring: blob(q[0], q[1], rx * 11.5, ry * 11.5, name.length, turn), ...o }; };
export const parts: Part[] = [
  P('Blocks', 'courts', 700, 480, 250, 130),
  P('Row houses', 'rows', 440, 430, 130, 85, {}, 0.3),
  P('Estate', 'slabs', 760, 270, 110, 75, {}, 0.5),
  P('Terraces', 'rows', 960, 410, 120, 65),
  P('Port', 'slabs', 985, 655, 125, 60, { recipe: { kind: 'warehouse', width: 90, depth: 42, cover: 34, gap: 14, askew: 0, joined: 0, short: 150, long: 260 }, numbers: { floors: [2, 4] } }),
  P('Old quarter', 'old', 500, 525, 66, 46, { numbers: { floors: [2, 5] } }),
  P('Downtown', 'towers', 745, 625, 112, 90, { numbers: { floors: [8, 40] } }, -0.7),
];
export const peaks = [{ x: px(720, 610)[0], y: px(720, 610)[1], height: 310, reach: 1700 }, { x: px(560, 430)[0], y: px(560, 430)[1], height: 120, reach: 800 }];
export const gardens: Part = { name: 'Gardens', way: 'lots', ring: city, numbers: { pattern: 'slope' } };
/** The quarters between the main roads; the strip between the quay and the water stays clear. */
export const blocksOf = (c: City) => c.blocks(city).filter((b) => { let thin = 0, n = 0; for (let i = 0; i < b.ring.length; i += 8) { n++; if (shore(b.ring[i], b.ring[i + 1]) < 95) thin++; } return !(thin / n > 0.8); });
export const build = (c: City, sketch = false) => {
  const rim = [...city, city[0], city[1]]; c.dense(rim, 700, 55); c.dense(rim, 330, 25);
  const bl = blocksOf(c); c.build(bl, parts, gardens, 3); c.skyline(peaks, { low: 45 });
  if (sketch) c.sketch({ id: 'c1', outline: city, parts: parts.map((p) => ({ name: p.name, ring: p.ring })), peaks, strokes: bridges.map((b) => b[0]), made: c.made });
  return bl;
};
if (process.argv[1].endsWith('c1.mts')) design('c1', 'Harbour city', start, (c) => { build(c, true); });
