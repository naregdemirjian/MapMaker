// Step 6, second half (D13010): the same scenes as the photographs of the app before the overhaul (`today-*.jpg`), in
// one run of today's app: each thing placed with the look it had before (drawn as before: the kept pictures prove it to
// the pixel), with its Symbol and as seen from above. `before-after.py` makes the sheet.
//   OUT_DIR=<folder> node before-after.mjs <port>
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), Y = 146100;
const KINDS = [
  ['nuclear', 1000, [4.9, 45.2], 170, [['nuclear-play', 0, 7], ['nuclear', 1, 1e9]]], ['earthquake', 7.5, [33.5, 39.2], 700, [['earthquake', 30 / 86400, 3]]],
  ['volcano', 5, [14.43, 40.82], 600, [['volcano', 1, 1e9]]], ['flood', 8, [20.4, 45.3], 600, [['flood', 6, 1e9]]], ['wildfire', 120, [-4.5, 40.3], 700, [['wildfire', 10, 1e9]]],
  ['meteor', 500, [17, 49.5], 500, [['meteor', 1, 1e9]]], ['drought', 500, [-3.5, 40], 2600, [['drought', 365, 1e9]]], ['accident', 5200, [30.1, 51.39], 900, [['accident', 30, 1e9]]],
];
const PATHS = [[[-123, 47], [-118, 34], [-97, 33], [-87, 42], [-77, 39], [-71, 42]], [[-3, 53], [2, 49], [9, 50], [14, 52], [21, 52], [30, 56], [37.6, 55.7], [50, 55], [60, 56], [83, 55]], [[116, 40], [121, 31], [114, 23], [127, 37], [139.7, 35.7]]];
const VARIANTS = (process.argv[3] ?? 'before,symbol,realistic').split(',');
const lookOf = (kind, v) => v === 'before' ? defaultLook(kind) : { ...defaultLook(kind), zones: undefined, ground: 'nature', ways: 4, appearance: v };
const hold = (sec) => a.p.evaluate(async (sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notifyLive(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, sec);
const idle = () => a.p.waitForFunction(() => !window.__mapmaker.store.stepping, null, { timeout: 120000 });
// Every scene alone on the map: placed, photographed, taken back (a sign stays for good, so years between are not enough).
const undo = async (n) => { for (let i = 0; i < n; i++) { await a.run((m, s) => s.undo()); await idle(); await a.p.waitForTimeout(300); } };
const one = (kind, size, at, look) => a.run((m, s, o) => s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: o.kind, size: o.size, windDeg: 60, at: o.at, t: s.t0, seed: 4000 + 17 * o.size, look: o.look })), { kind, size, at, look });
const brush = (count, look) => a.run((m, s, o) => o.PATHS.forEach((path, i) => s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 1000, windDeg: 75, path,
  widthKm: 350, count: Math.round(o.count * [0.3, 0.45, 0.25][i]), spreadDays: 0.02, t: s.t0, seed: 31 + i, look: o.look })).length), { PATHS, count, look });
const brushLook = (v) => v === 'before' ? { ...defaultLook('nuclear'), wind: 'steady' } : lookOf('nuclear', v);
await a.run((m, s) => s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true))); await idle();
for (const v of VARIANTS) {
  await a.terrain(true);
  for (const [kind, size, at, km, shots] of KINDS) {
    await one(kind, size, at, lookOf(kind, v)); await idle();
    for (const [name, age, sec] of shots) { await hold(sec); await a.view(at[0], at[1], km, age, 4500); await hold(sec); await a.shoot(`ba-${name}-${v}`); }
    await undo(1);
  }
  await brush(1000, brushLook(v)); await idle();
  for (const [name, lon, lat, km, age, sec] of [['1000-hour-europe', 22, 52, 5200, 0.05, 3], ['1000-day-close', 13, 51.5, 900, 1, 1e9]]) { await hold(sec); await a.view(lon, lat, km, age, 5000); await hold(sec); await a.shoot(`ba-${name}-${v}`); }
  await a.terrain(false); await hold(1e9); await a.view(22, 52, 5200, 1, 5000); await a.shoot(`ba-1000-day-map-${v}`);
  await hold(1e9); await a.globe(20, 50, 9000, 1, 20000); await a.shootArea(`ba-1000-day-globe-${v}`);
  await a.view(22, 52, 5200, 1, 1500); await a.terrain(true);
  await undo(3);
  await brush(5000, brushLook(v)); await idle();
  for (const [name, lon, lat, km, age, sec] of [['5000-day-world', 20, 42, 30000, 1, 1e9], ['5000-day-europe', 22, 52, 5200, 1, 1e9]]) { await hold(sec); await a.view(lon, lat, km, age, 6000); await hold(sec); await a.shoot(`ba-${name}-${v}`); }
  await undo(3);
}
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
