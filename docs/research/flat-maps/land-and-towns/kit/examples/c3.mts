import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { join } from 'node:path';
import { City, ROOT, T as T0, along, blob, flat, ss, smin, type Part } from './lib.mts';
const { fbm } = await import('../../../../../../src/domain/flat-noise.ts');
// A metropolis of over a million buildings round a bay: a mesh of motorways and main roads, many centres.
const shore = (x: number, y: number) => { const w = 1500 * fbm(x + 90000, y + 90000, 9000, 4, 6), bay = (Math.hypot((x - 6500) / 9500, (y + 17500) / 15500) - 1) * 9500 + w, east = 26500 - x + 0.35 * y + w * 1.2; return smin(bay, east, 2500); };
const city = blob(-1500, 1500, 22500, 15200, 1.7, 0.1, 0.07);
const start = (c: City) => {
  c.plan('Metropolis', 62000, 43000);
  c.ground('mountains', 44, 900, (x, y, h) => { const d = shore(x, y); if (d < 0) return Math.max(-70, d * 0.012); return (3 + 45 * (1 - Math.exp(-d / 14000)) + 9 * fbm(x, y, 7000, 3, 5)) * ss(0, 700, d) + 0.5 + Math.max(0, h) * ss(20500, 30500, Math.hypot((x - 1000) / 1.2, y - 500)) * ss(1000, 6000, d); });
  c.add([{ kind: 'river', props: { source: 140, mouth: 420 }, geom: [-31000, 12500, -26000, 11000, -22000, 11800, -17500, 9200, -13000, 9600, -9500, 6500, -6000, 6300, -3000, 3000, -1500, 1500, -1200, -900, 300, -2600, 1200, -4300] }, { kind: 'river', props: { source: 90, mouth: 300 }, geom: [9500, 21500, 9000, 17000, 11000, 13500, 10200, 9500, 12600, 6000, 12000, 2500, 13500, -500, 13200, -3200, 12500, -4500, 11200, -5500, 9800, -6300] }], 'Rivers');
  c.layout('mesh', city, [-500, 1500], { motorways: 6000, apart: 1500, turn: 17, bends: 75 }, { steep: 0, seed: 6 });
  // The coast road, one stroke: it closes the quarters by the water.
  const coast = along(shore, -3000, -9500, 260, 90, (x, y) => T0.pointInRing(city, x, y) || x < 0); c.add([{ kind: 'road', props: { cls: 'main', bridges: true, straight: true }, geom: coast }], 'Coast road'); if (isMainThread) console.log('coast road', coast.length / 2, 'points', coast.slice(0, 2), coast.slice(-2));
};
const P = (name: string, way: string, x: number, y: number, rx: number, ry: number, o: Partial<Part> = {}, turn = 0.2): Part => ({ name, way, ring: blob(x, y, rx, ry, name.length + x / 3000, turn, 0.07), ...o });
const T = (name: string, x: number, y: number, r: number, f: [number, number]) => P(name, 'towers', x, y, r, r * 0.9, { numbers: { floors: f } });
const parts: Part[] = [
  P('Small houses', 'lanes', -1500, 2000, 15500, 10500),
  P('Row houses', 'rows', -9500, 1500, 4500, 4200), P('Row houses', 'rows', 8500, 9500, 4800, 3600),
  P('Estates', 'slabs', -12500, 11000, 3300, 2500), P('Estates', 'slabs', 17000, 6500, 3000, 3000), P('Estates', 'slabs', 2500, 15000, 3500, 1900), P('Estates', 'slabs', -17500, -3500, 2600, 3000),
  P('Inner blocks', 'courts', -1500, 2500, 7600, 5600),
  P('Port', 'slabs', 16200, -3500, 3300, 1900, { recipe: { kind: 'warehouse', width: 120, depth: 60, cover: 36, gap: 18, askew: 0, joined: 0, short: 200, long: 400 }, numbers: { floors: [2, 4] } }), P('Port', 'slabs', -4300, -7600, 1700, 3000, { recipe: { kind: 'warehouse', width: 120, depth: 60, cover: 36, gap: 18, askew: 0, joined: 0, short: 200, long: 400 }, numbers: { floors: [2, 4] } }),
  T('Centre', 700, 900, 2700, [10, 50]), T('West centre', -8600, 4600, 1500, [8, 36]), T('North centre', 1200, 9300, 1500, [8, 36]), T('East centre', 9500, 4000, 1500, [8, 30]), T('Far west', -15500, 3500, 1000, [6, 20]), T('South-west', -10800, -5500, 1200, [6, 24]), T('North-east', 14000, 12500, 1000, [6, 20]),
  P('Great park', 'courts', -4300, 3200, 1100, 1000, { park: 'park' }), P('North park', 'courts', 5600, 12200, 900, 900, { park: 'park' }), P('West park', 'courts', -12200, 700, 900, 900, { park: 'park' }),
];
const peaks = [[700, 900, 390, 3600], [-8600, 4600, 240, 2000], [1200, 9300, 230, 2000], [9500, 4000, 200, 2000], [-10800, -5500, 150, 1500], [-15500, 3500, 120, 1300], [14000, 12500, 120, 1300]].map(([x, y, height, reach]) => ({ x, y, height, reach }));
const houses: Part = { name: 'Houses', way: 'lots', ring: city }, SEED = 7;
const prep = (c: City) => { const rim = [...city, city[0], city[1]]; c.dense(rim, 3200, 62); c.dense(rim, 1500, 32); return c.blocks(city).filter((b) => shore(b.cx, b.cy) > 150); };
if (isMainThread) {
  const a = new City(join(ROOT, 'c3'), 'plan'); start(a); a.done(); const c = new City(join(ROOT, 'c3'), 'built'); start(c); const bl = prep(c);
  await c.buildWide(bl, parts, houses, SEED, process.argv[1], 4); c.skyline(peaks, { low: 45 });
  c.sketch({ id: 'c3', outline: city, parts: parts.map((p) => ({ name: p.name, ring: p.ring })), peaks, strokes: [], made: c.made }); c.done();
} else {
  const { me, n } = workerData, say = console.log; console.log = () => {}; const c = new City(join(ROOT, 'helpers'), 'h' + me); start(c); const bl = prep(c);
  bl.forEach((b, k) => { if (k % n !== me) return; const p = c.partOf(b, parts) ?? houses; if (p.park) return; parentPort!.postMessage({ k, x: c.make(b, p, SEED) }); }); c.reg.closeAll(); void say;
}
