// Today (22 December 2026): every kind of disaster placed once with the look it gets unless chosen, in the terrain
// view and the plain map view, at the ages that show it; a nuclear strike through its stages.
//   OUT_DIR=<folder> node today-kinds.mjs <port>
import { open, OUT } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const a = await open(process.argv[2]);
const Y = 146100; // 400 years, in days: each scene in an age of its own, so nothing of another is seen
const kinds = [
  { id: 'nuclear', size: 1000, at: [4.9, 45.2], km: 420, ages: [3 / 86400, 20 / 86400, 600 / 86400, 0.25, 1, 7] },
  { id: 'earthquake', size: 7.5, at: [33.5, 39.2], km: 900, ages: [30 / 86400, 1, 30] },
  { id: 'volcano', size: 5, at: [14.43, 40.82], km: 900, ages: [0.1, 1, 30] },
  { id: 'flood', size: 8, at: [20.4, 45.3], km: 700, ages: [2, 6] },
  { id: 'wildfire', size: 120, at: [-4.5, 40.3], km: 900, ages: [3, 10, 200] },
  { id: 'meteor', size: 500, at: [17, 49.5], km: 900, ages: [20 / 86400, 1, 30] },
  { id: 'drought', size: 500, at: [-3.5, 40], km: 2600, ages: [180, 365, 1500] },
  { id: 'accident', size: 5200, at: [30.1, 51.39], km: 1400, ages: [5, 30, 3650] },
];
await a.terrain(true);
console.log('canvas', await a.size());
const info = {};
for (const [i, k] of kinds.entries()) {
  const made = await a.run((m, s, { k, days }) => {
    const t = { day: s.t0.day + days, ms: s.t0.ms }, D = m.bench.commands;
    const id = k.id, look = { // (the look a disaster gets unless chosen: `defaultLook` of src/domain/disasters.ts)
      wind: id === 'nuclear' || id === 'volcano' || id === 'accident' ? 'changing' : 'none', ground: id === 'drought' || id === 'earthquake' || id === 'wildfire' ? 'land' : 'all',
      ...(id === 'nuclear' ? { burst: 'air', rings: false, zones: false, air: false } : {}), ...(id === 'accident' ? { zones: true, air: false } : {}),
      ...(id === 'earthquake' || id === 'meteor' ? { stages: true, tsunami: false } : {}), ...(id === 'volcano' || id === 'wildfire' || id === 'flood' ? { stages: true } : {}),
    };
    const t1 = performance.now();
    s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: k.id, size: k.size, windDeg: 60, at: k.at, t, seed: 4000 + 17 * k.size, look }));
    return { ms: Math.round(performance.now() - t1), look: look ?? 'none' };
  }, { k, days: i * Y });
  info[k.id] = made;
  for (const [j, age] of k.ages.entries()) { await a.view(k.at[0], k.at[1], k.km, i * Y + age); await a.shoot(`kind-${k.id}-${j}-terrain`); }
}
await a.terrain(false);
for (const [i, k] of kinds.entries()) { const j = Math.min(k.ages.length - 1, k.id === 'nuclear' ? 4 : 1); await a.view(k.at[0], k.at[1], k.km, i * Y + k.ages[j]); await a.shoot(`kind-${k.id}-${j}-map`); }
writeFileSync(OUT + 'kinds.json', JSON.stringify(info, null, 1));
console.log(JSON.stringify(info), [...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
