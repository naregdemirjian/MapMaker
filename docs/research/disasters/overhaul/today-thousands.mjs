// Today (22 December 2026): a thousand and five thousand nuclear strikes at once, placed with the brush (D233) as a
// war over the northern continents, and a thousand placed one by one in stages (D364); far out and close in, in the
// terrain view, the map view and the globe; and what a frame costs in the test browser (software drawing).
//   OUT_DIR=<folder> node today-thousands.mjs <port>
import { open, OUT, defaultLook } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const a = await open(process.argv[2]);
const Y = 146100, notes = {};
const paths = [
  [[-123, 47], [-118, 34], [-97, 33], [-87, 42], [-77, 39], [-71, 42]],            // North America
  [[-3, 53], [2, 49], [9, 50], [14, 52], [21, 52], [30, 56], [37.6, 55.7], [50, 55], [60, 56], [83, 55]], // Europe to Siberia
  [[116, 40], [121, 31], [114, 23], [127, 37], [139.7, 35.7]],                    // East Asia
];
const look = { ...defaultLook('nuclear'), wind: 'steady' };
const scatter = (count, days) => a.run((m, s, { paths, count, days, look }) => {
  const D = m.bench.commands, t1 = performance.now(), share = [0.3, 0.45, 0.25];
  paths.forEach((path, i) => s.execute((w) => D.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 1000, windDeg: 75, path, widthKm: 350, count: Math.round(count * share[i]), spreadDays: 0.25, t: { day: s.t0.day + days, ms: s.t0.ms }, seed: 7 + i, look })));
  return Math.round(performance.now() - t1);
}, { paths, count, days, look });
notes.placed1000 = await scatter(1000, 1 * Y);
notes.placed5000 = await scatter(5000, 2 * Y);
// A thousand placed one by one, each in stages (what a click places), along the same lines, within an hour.
notes.placedOneByOne = await a.run((m, s, { paths, days, look }) => {
  const D = m.bench.commands, t1 = performance.now();
  let st = 12345; const rnd = () => { st = (Math.imul(st, 1664525) + 1013904223) >>> 0; return st / 4294967296; };
  let n = 0;
  for (let i = 0; i < 1000; i++) {
    const path = paths[i % 3], j = Math.floor(rnd() * (path.length - 1)), f = rnd(), lon = path[j][0] + f * (path[j + 1][0] - path[j][0]) + 8 * (rnd() - 0.5), lat = path[j][1] + f * (path[j + 1][1] - path[j][1]) + 5 * (rnd() - 0.5);
    try { s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: [100, 300, 500, 1000][i % 4], windDeg: 75, at: [lon, lat], t: { day: s.t0.day + days, ms: s.t0.ms + Math.floor(rnd() * 3600000) }, look: { ...look, wind: 'changing' } })); n++; } catch (e) { return { n, error: String(e).slice(0, 200), ms: Math.round(performance.now() - t1) }; }
    if (performance.now() - t1 > 240000) break;
  }
  return { n, ms: Math.round(performance.now() - t1) };
}, { paths, days: 3 * Y, look }).catch((e) => String(e).slice(0, 300));
console.log(JSON.stringify(notes));
const views = [['world', 20, 42, 30000], ['europe', 22, 52, 5200], ['close', 13, 51.5, 900]];
const ages = { brush: [[0.05, 'hour'], [1, 'day'], [7, 'week']], one: [[0.5 / 24 + 20 / 86400, 'first'], [1.2 / 24, 'cloud'], [1, 'day']] };
const round = async (viewName) => {
  for (const [e, set, kind] of [[1, '1000', 'brush'], [2, '5000', 'brush'], [3, 'one', 'one']]) for (const [age, an] of ages[kind]) for (const [vn, lon, lat, km] of views) {
    await a.view(lon, lat, km, e * Y + age, 5000);
    const f = await a.frame();
    notes[`${set}-${an}-${vn}-${viewName}`] = { ms: f.ms, sources: f.fields.reduce((n, x) => n + x.sources, 0), drawn: f.fields.reduce((n, x) => n + x.drawn, 0) };
    await a.shoot(`many-${set}-${an}-${vn}-${viewName}`);
  }
};
await a.terrain(true); await round('terrain');
await a.terrain(false);
for (const [e, set, age] of [[1, '1000', 1], [2, '5000', 1], [3, 'one', 1.2 / 24]]) for (const [vn, lon, lat, km] of views.slice(0, 2)) { await a.view(lon, lat, km, e * Y + age, 5000); const f = await a.frame(); notes[`${set}-${vn}-map`] = { ms: f.ms }; await a.shoot(`many-${set}-${vn}-map`); }
writeFileSync(OUT + 'thousands.json', JSON.stringify(notes, null, 1));
// The globe: the day after, over Europe from 9,000 km and from 1,500 km.
for (const [e, set] of [[1, '1000'], [2, '5000']]) for (const [vn, alt] of [['far', 9000], ['near', 1500]]) { await a.globe(20, 50, alt, e * Y + 1, vn === 'far' ? 20000 : 12000); await a.p.screenshot({ path: `${OUT}many-${set}-${vn}-globe.png` }); console.log('shot globe', set, vn); }
writeFileSync(OUT + 'thousands.json', JSON.stringify(notes, null, 1));
console.log(JSON.stringify(notes, null, 0), [...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
