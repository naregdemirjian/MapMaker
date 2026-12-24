// Step 6, second half (D13010): the same scenes as the photographs of the app before the overhaul (`today-*.jpg`), in
// one run of today's app: each thing placed with the look it had before (drawn as before: the kept pictures prove it to
// the pixel), with its Symbol and as seen from above. `before-after.py` makes the sheet.
//   OUT_DIR=<folder> node before-after.mjs <port>
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), Y = 146100;
const KINDS = [
  ['nuclear', 1000, [4.9, 45.2], 420, 1, 1e9], ['earthquake', 7.5, [33.5, 39.2], 900, 30 / 86400, 3], ['volcano', 5, [14.43, 40.82], 900, 1, 1e9], ['flood', 8, [20.4, 45.3], 700, 6, 1e9],
  ['wildfire', 120, [-4.5, 40.3], 900, 10, 1e9], ['meteor', 500, [17, 49.5], 900, 1, 1e9], ['drought', 500, [-3.5, 40], 2600, 365, 1e9], ['accident', 5200, [30.1, 51.39], 1400, 30, 1e9],
];
const PATHS = [[[-123, 47], [-118, 34], [-97, 33], [-87, 42], [-77, 39], [-71, 42]], [[-3, 53], [2, 49], [9, 50], [14, 52], [21, 52], [30, 56], [37.6, 55.7], [50, 55], [60, 56], [83, 55]], [[116, 40], [121, 31], [114, 23], [127, 37], [139.7, 35.7]]];
const VARIANTS = ['before', 'symbol', 'realistic'];
const lookOf = (kind, v) => v === 'before' ? defaultLook(kind) : { ...defaultLook(kind), zones: undefined, ground: 'nature', ways: 4, appearance: v };
const hold = (sec) => a.p.evaluate(async (sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notifyLive(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, sec);
const slot = (v, i) => (VARIANTS.indexOf(v) * 20 + i + 1) * Y;
await a.terrain(true);
for (const v of VARIANTS) {
  await a.run((m, s, { KINDS, PATHS, looks, brush, days }) => {
    const C = m.bench.commands, t = (d) => ({ day: s.t0.day + d, ms: s.t0.ms });
    KINDS.forEach(([kind, size, at], i) => s.execute((w) => C.addDisaster(w, { spaceId: s.spaceId, disaster: kind, size, windDeg: 60, at, t: t(days[i]), seed: 4000 + 17 * size, look: looks[kind] })));
    for (const [n, count] of [[8, 1000], [9, 5000]]) PATHS.forEach((path, i) => s.execute((w) => C.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 1000, windDeg: 75, path, widthKm: 350, count: Math.round(count * [0.3, 0.45, 0.25][i]), spreadDays: 0.25, t: t(days[n]), seed: 7 + i, look: brush })));
  }, { KINDS, PATHS, looks: Object.fromEntries(KINDS.map(([k]) => [k, lookOf(k, v)])), brush: v === 'before' ? { ...defaultLook('nuclear'), wind: 'steady' } : lookOf('nuclear', v), days: Array.from({ length: 10 }, (_, i) => slot(v, i)) });
}
await a.p.waitForFunction(() => !window.__mapmaker.store.stepping, null, { timeout: 120000 });
for (const v of VARIANTS) {
  for (const [i, [kind, , at, km, age, sec]] of KINDS.entries()) { await hold(sec); await a.view(at[0], at[1], km, slot(v, i) + age, 4500); await hold(sec); await a.shoot(`ba-${kind}-${v}`); }
  for (const [name, i, lon, lat, km, age, sec] of [['1000-hour-europe', 8, 22, 52, 5200, 0.05, 3], ['1000-day-close', 8, 13, 51.5, 900, 1, 1e9], ['5000-day-world', 9, 20, 42, 30000, 1, 1e9], ['5000-day-europe', 9, 22, 52, 5200, 1, 1e9]]) { await hold(sec); await a.view(lon, lat, km, slot(v, i) + age, 6000); await hold(sec); await a.shoot(`ba-${name}-${v}`); }
}
// The plain map view and the globe: the thousand, a day after.
await a.terrain(false);
for (const v of VARIANTS) { await hold(1e9); await a.view(22, 52, 5200, slot(v, 8) + 1, 5000); await a.shoot(`ba-1000-day-map-${v}`); }
await a.run((m, s) => s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true)));
for (const v of VARIANTS) { await hold(1e9); await a.globe(20, 50, 9000, slot(v, 8) + 1, v === 'before' ? 20000 : 16000); await a.shootArea(`ba-1000-day-globe-${v}`); }
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
