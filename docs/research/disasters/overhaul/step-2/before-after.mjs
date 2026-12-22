// Step 2 (D13002), before and after: the same 300 single strikes, placed one by one on cities and bases, photographed
// over Europe in each look, a day after. Run on the build before the step and on the build after:
//   OUT_DIR=<folder> node before-after.mjs <port> <tag>
import { open, defaultLook } from '../lib.mjs';
import { TARGETS, VIEWS, WAR_DAY } from './war.mjs';
const a = await open(process.argv[2]), tag = process.argv[3] ?? 'after';
const rnd = (i, k) => { let h = Math.imul(i + 1, 2654435761) ^ Math.imul(k + 7, 1597334677); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
// (Europe's and western Russia's targets, the heavier taking more.)
const near = TARGETS.filter(([lon, lat]) => lon > -12 && lon < 62 && lat > 34 && lat < 72), total = near.reduce((s, t) => s + t[2], 0), list = [];
near.forEach(([lon, lat, w], q) => { const n = Math.max(1, Math.round((300 * w) / total)); for (let j = 0; j < n && list.length < 300; j++) { const r = 0.9 * Math.sqrt(rnd(q * 40 + j, 1)) * Math.sqrt(w / 4), ang = 2 * Math.PI * rnd(q * 40 + j, 2); list.push([lon + r * Math.cos(ang) / Math.cos(lat * Math.PI / 180), lat + 0.6 * r * Math.sin(ang), [100, 150, 300, 500, 800, 1000, 1000, 5000][Math.floor(8 * rnd(q * 40 + j, 3))], 500 + list.length, 40 + 60 * rnd(q, 4), rnd(q * 40 + j, 5)]); } });
await a.run((m, s, { list, day, base }) => {
  for (const [lon, lat, kt, seed, wind, hour] of list) s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: kt, windDeg: wind, at: [lon, lat], t: { day: s.t0.day + day, ms: s.t0.ms + Math.floor(hour * 6 * 3600000) }, seed, look: { ...base, appearance: 'symbol' } }));
}, { list, day: WAR_DAY, base: defaultLook('nuclear') });
console.log('placed', list.length);
await a.run((m, s) => { window.__disasterLooks.holdLooksAt(Infinity); });
for (const look of ['symbol', 'realistic', 'rings']) {
  await a.run((m, s, look) => { s.execute((w) => m.bench.commands.setDisasterLooks(w, window.__disasterLooks.things(s.world).map((t) => t.id), { appearance: look })); }, look);
  await a.view(...VIEWS.europe, WAR_DAY + 1, 5000);
  await a.shoot(`${tag}-${look}-europe`);
}
console.log([...new Set(a.errs)].join('\n').slice(0, 800));
await a.b.close();
