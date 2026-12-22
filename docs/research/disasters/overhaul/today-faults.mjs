// Today (22 December 2026), the faults the user names: a large drought and the sea; how things spread through time
// (strips of frames). (Several of one kind side by side: today-side.mjs.)
//   OUT_DIR=<folder> node today-faults.mjs <port>
import { open, OUT, defaultLook } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const a = await open(process.argv[2]);
const Y = 146100;
const place = (list, days) => a.run((m, s, { list, days }) => {
  const D = m.bench.commands;
  for (const k of list) s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, disaster: k.id, size: k.size, windDeg: k.wind ?? 60, at: k.at, t: { day: s.t0.day + days, ms: s.t0.ms }, ...(k.seed ? { seed: k.seed } : {}), look: k.look }));
}, { list, days });
await a.terrain(true);
const notes = {};

// 1. Droughts and the coast. Epoch 1: one of 500 km on Iberia's coast, of 2,000 km on Italy, of 5,000 km on Africa.
const dl = defaultLook('drought');
await place([{ id: 'drought', size: 500, at: [-8.6, 40.2], look: dl, seed: 11 }], 1 * Y);
await place([{ id: 'drought', size: 2000, at: [12.5, 42], look: dl, seed: 12 }], 2 * Y);
await place([{ id: 'drought', size: 5000, at: [20, 10], look: dl, seed: 13 }], 3 * Y);
const coast = [['d500', -8.6, 40.2, 1800, 1], ['d2000', 12.5, 42, 6500, 2], ['d5000', 20, 10, 16000, 3]];
for (const [n, lon, lat, km, e] of coast) { await a.view(lon, lat, km, e * Y + 730); await a.shoot(`coast-${n}-terrain`); }
// (Close in on the coast of the large one: the Adriatic and the Tyrrhenian Sea.)
await a.view(13.5, 42.5, 1500, 2 * Y + 730); await a.shoot('coast-d2000-close-terrain');
await a.view(13.5, 42.5, 400, 2 * Y + 730, 6000); await a.shoot('coast-d2000-closer-terrain');
// (The drought while it grows: half a year in.)
await a.view(12.5, 42, 6500, 2 * Y + 120); await a.shoot('coast-d2000-growing-terrain');
// 2. A drought placed with the Conditions tool (its settings as the tool gives them), and one with the brush.
notes.tool = await a.run((m, s, { days }) => {
  const D = m.bench.commands, layer = s.world.all('layer').find((l) => l.kind === 'field' && JSON.parse(l.style).type === 'drought');
  const t = { day: s.t0.day + days, ms: s.t0.ms };
  s.setTime(t);
  s.execute((w) => D.addFieldSource(w, { layerId: layer.id, name: '', at: [12.5, 42], mode: { kind: 'change', t }, source: { ...s.fieldSource, form: 2, seed: 77, radiusKm: 800 } }));
  return { layer: layer.name, source: s.fieldSource };
}, { days: 4 * Y }).catch((e) => String(e).slice(0, 300));
await a.view(12.5, 42, 3200, 4 * Y + 400); await a.shoot('coast-tool-terrain');
notes.brush = await a.run((m, s, { days, look }) => {
  const D = m.bench.commands;
  s.execute((w) => D.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'drought', least: 150, most: 400, path: [[-5, 37], [5, 43.5], [14, 41], [24, 38]], widthKm: 250, count: 40, spreadDays: 0, t: { day: s.t0.day + days, ms: s.t0.ms }, seed: 5, look }));
}, { days: 5 * Y, look: dl }).catch((e) => String(e).slice(0, 300));
await a.view(10, 40.5, 3600, 5 * Y + 730); await a.shoot('coast-brush-terrain');
await a.terrain(false);
for (const [n, lon, lat, km, e] of coast) { await a.view(lon, lat, km, e * Y + 730); await a.shoot(`coast-${n}-map`); }
await a.view(13.5, 42.5, 1500, 2 * Y + 730); await a.shoot('coast-d2000-close-map');
await a.terrain(true);

// 3. Spreading through time: a drought, a wildfire, a flood, a strike's fallout and smoke.
const strips = {
  drought: { e: 2, at: [12.5, 42], km: 6500, ages: [30, 90, 180, 270, 365, 730] },
  wildfire: { e: 6, k: { id: 'wildfire', size: 200, at: [-4.5, 40.3], look: defaultLook('wildfire'), seed: 21 }, km: 900, ages: [2, 5, 9, 14, 20, 40] },
  flood: { e: 7, k: { id: 'flood', size: 10, at: [20.4, 45.3], look: defaultLook('flood'), seed: 22 }, km: 700, ages: [0.5, 1, 2, 4, 9, 14] },
  fallout: { e: 8, k: { id: 'nuclear', size: 1000, at: [4.9, 45.2], look: { ...defaultLook('nuclear'), burst: 'ground' }, seed: 23 }, km: 900, ages: [0.05, 0.25, 0.5, 1, 2, 4] },
};
for (const [n, st] of Object.entries(strips)) {
  if (st.k) await place([st.k], st.e * Y);
  const at = st.k?.at ?? st.at;
  for (const [j, age] of st.ages.entries()) { await a.view(at[0], at[1], st.km, st.e * Y + age, j ? 3000 : 6000); await a.shoot(`strip-${n}-${j}`); }
}

writeFileSync(OUT + 'faults.json', JSON.stringify(notes, null, 1));
console.log(JSON.stringify(notes).slice(0, 800), [...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
