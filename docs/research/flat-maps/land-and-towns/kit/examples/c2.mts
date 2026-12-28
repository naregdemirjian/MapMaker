import { City, blob, box, flat, design, ss, type Part } from './lib.mts';
const { fbm } = await import('../../../../../../src/domain/flat-noise.ts');
// A city on a grid of main roads a mile apart, two old roads across it, a river, a great park, hills to the west.
const city = blob(300, 0, 8800, 6200, 4.2, 0.05, 0.06), river = [-11500, 5600, -9200, 4300, -7600, 4500, -5600, 3200, -4200, 3300, -2700, 2100, -900, 2350, 700, 1350, 2100, 1650, 3900, 700, 5400, 950, 7200, 100, 9300, 350, 11500, -700];
const start = (c: City) => {
  c.plan('City on a grid', 23000, 16000);
  c.ground('mountains', 8, 380, (x, y, h) => 34 + 9 * fbm(x + 3000, y, 5200, 9, 5) - x * 0.0011 + Math.max(0, h) * ss(9000, 11800, Math.hypot(x - 1200, y * 1.25)) * ss(-1500, -6500, x));
  c.add([{ kind: 'river', props: { source: 110, mouth: 200 }, geom: river }], 'River');
  c.layout('grid', city, [600, -900], { apart: 1610, turn: 11, wideEvery: 2, across: 3, bends: 6 }, { steep: 0, seed: 4 });
};
const P = (name: string, way: string, x: number, y: number, rx: number, ry: number, o: Partial<Part> = {}, turn = 0.19): Part => ({ name, way, ring: blob(x, y, rx, ry, name.length + x / 900, turn, 0.05), ...o });
const parts: Part[] = [
  P('Row houses', 'rows', 700, -900, 5200, 3300),
  P('Closes', 'closes', -6300, -2900, 2900, 2600, {}, 0.4),
  P('Closes', 'closes', 6900, 3300, 2300, 2200),
  P('Midtown', 'courts', 700, -900, 3500, 2250),
  P('Estate', 'slabs', 5100, -3600, 1900, 1500),
  P('Estate', 'slabs', -4300, 1700, 1700, 1250),
  P('Works', 'slabs', 5900, 600, 2100, 700, { recipe: { kind: 'warehouse', width: 110, depth: 60, cover: 38, gap: 16, askew: 0, joined: 0, short: 190, long: 380 }, numbers: { floors: [2, 4] } }, -0.05),
  P('Downtown', 'towers', 850, -950, 1500, 1350, { numbers: { floors: [10, 50] } }),
  P('North centre', 'towers', -1900, 4000, 900, 850, { numbers: { floors: [6, 24] } }),
  P('Great park', 'courts', -1750, -1450, 760, 760, { park: 'park' }),
];
const peaks = [{ x: 900, y: -900, height: 420, reach: 2600 }, { x: -1900, y: 4000, height: 170, reach: 1200 }, { x: 5200, y: -3500, height: 110, reach: 1100 }];
design('c2', 'City on a grid', start, (c) => {
  const rim = [...city, city[0], city[1]]; c.dense(rim, 1100, 60); c.dense(rim, 450, 28);
  c.build(c.blocks(city), parts, { name: 'Houses', way: 'lots', ring: city }, 5);
  c.skyline(peaks, { low: 45 });
  c.sketch({ id: 'c2', outline: city, parts: parts.map((p) => ({ name: p.name, ring: p.ring })), peaks, strokes: [], made: c.made });
});
