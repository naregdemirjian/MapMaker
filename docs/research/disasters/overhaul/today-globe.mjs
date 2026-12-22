// Today (22 December 2026): the globe. A drought of 2,000 km and one of 500 km on the coast, in each look of the map
// on the globe that shows the map (Map), and in the look a globe opens with.
//   OUT_DIR=<folder> node today-globe.mjs <port>
import { open, OUT, defaultLook } from './lib.mjs';
const a = await open(process.argv[2]);
await a.run((m, s, look) => {
  const D = m.bench.commands;
  s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: 'drought', size: 2000, at: [12.5, 42], t: s.t0, seed: 12, look }));
  s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: 50000, windDeg: 60, at: [37.6, 55.7], t: { day: s.t0.day + 729, ms: s.t0.ms }, seed: 5, look: { wind: 'changing', ground: 'all', burst: 'ground', rings: false, zones: false, air: false } }));
}, defaultLook('drought'));
await a.globe(12.5, 42, 5000, 730, 25000);
const note = await a.p.evaluate(() => ({ look: window.__globe?.settings?.mapLook ?? window.__globe?.settings?.map ?? null, keys: Object.keys(window.__globe?.settings ?? {}) }));
console.log(JSON.stringify(note));
await a.p.screenshot({ path: `${OUT}globe-drought-first.png` });
for (const look of ['map', 'atlas']) {
  await a.p.evaluate((look) => { const g = window.__globe; const k = 'mapLook' in g.settings ? 'mapLook' : 'map'; g.set({ [k]: look }); }, look);
  await a.p.waitForTimeout(20000);
  await a.p.screenshot({ path: `${OUT}globe-drought-${look}.png` });
  console.log('shot', look);
}
await a.b.close();
