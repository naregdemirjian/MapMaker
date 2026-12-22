// Step 3, part A (D13003): the scenes for proving that a look with none of the new settings is drawn as before. Run
// against the build before and the build after, then compare the pictures pixel for pixel (same.py).
//   OUT_DIR=<folder> node same.mjs <port>
import { open } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p;
const at = [4.9, 45.2], base = { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false };
const hold = (sec) => p.evaluate((sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notify(); }, sec);
const look = (change) => a.run((m, s, change) => { s.execute((w) => m.bench.commands.setDisasterLooks(w, window.__disasterLooks.things(s.world).map((t) => t.id), change)); }, change);
const shot = async (name, change, sec, km, lon = at[0], lat = at[1], days = 0.5) => { await look(change); await hold(sec); await a.view(lon, lat, km, days, 2500); await a.shoot(name); };
await a.terrain(true);
await a.run((m, s, { at, base }) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: 1000, windDeg: 60, at, t: { day: s.t0.day, ms: s.t0.ms }, seed: 4321, look: { ...base, appearance: 'symbol' } })); }, { at, base });
for (const sec of [0.1, 0.35, 0.8, 1e9]) await shot(`one-sym-${sec}`, { appearance: 'symbol' }, sec, 60);
for (const sec of [0.4, 2, 8, 30]) await shot(`one-real-${sec}`, { appearance: 'realistic' }, sec, 110);
await shot('one-real-extras', { appearance: 'realistic', extras: { smoke: true, fallout: true } }, 1e9, 400, at[0], at[1], 2);
await look({ extras: { smoke: false, fallout: false } });
for (const sec of [0.2, 1e9]) await shot(`one-rings-${sec}`, { appearance: 'rings' }, sec, 110);
await shot('one-rings-labels', { appearance: 'rings', style: { labels: true } }, 1e9, 110);
const path = []; for (let i = 0; i <= 24; i++) path.push([-1 + 14 * (i / 24), 47 + 3 * Math.sin(i / 3)]);
await a.run((m, s, { path }) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 5000, windDeg: 60, path, widthKm: 500, count: 1000, spreadDays: 0.25, t: { day: s.t0.day, ms: s.t0.ms }, seed: 77, look: { wind: 'steady', ground: 'all', appearance: 'symbol' } })); }, { path });
for (const km of [3000, 600, 150]) await shot(`many-sym-${km}`, { appearance: 'symbol' }, { perDay: 60 }, km, 6, 47.5, 1);
for (const km of [3000, 600]) await shot(`many-real-${km}`, { appearance: 'realistic' }, { perDay: 60 }, km, 6, 47.5, 1);
await shot('many-real-mid', { appearance: 'realistic' }, { perDay: 60 }, 600, 6, 47.5, 0.1);
for (const km of [3000, 600]) await shot(`many-rings-${km}`, { appearance: 'rings' }, 1e9, km, 6, 47.5, 1);
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
