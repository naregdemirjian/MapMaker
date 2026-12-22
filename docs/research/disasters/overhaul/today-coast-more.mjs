// Today (22 December 2026): where effects do lie on the sea. A drought kept from before D362 (no look of its own); a
// drought placed with the Conditions tool; and the kinds whose marks on the ground are not kept to the land: a strike
// on a coast, a nuclear accident on a coast, an eruption by the sea.
//   OUT_DIR=<folder> node today-coast-more.mjs <port>
import { open, OUT, defaultLook } from './lib.mjs';
const a = await open(process.argv[2]);
const Y = 146100;
await a.terrain(true);
const r = await a.run((m, s, { Y, looks }) => {
  const D = m.bench.commands, at = (e) => ({ day: s.t0.day + e * Y, ms: s.t0.ms }), out = {};
  const add = (e, o) => s.execute((w) => D.addDisaster(w, { spaceId: s.spaceId, windDeg: 100, t: at(e), ...o }));
  add(1, { disaster: 'drought', size: 2000, at: [12.5, 42], seed: 12 });                                  // kept from before: no look
  add(3, { disaster: 'nuclear', size: 1000, at: [-9.14, 38.72], windDeg: 250, look: { ...looks.nuclear, burst: 'ground' }, seed: 3 }); // Lisbon
  add(4, { disaster: 'accident', size: 5200, at: [141.03, 37.42], windDeg: 80, look: looks.accident, seed: 4 });  // Fukushima's place
  add(5, { disaster: 'meteor', size: 1000, at: [5.4, 43.3], look: looks.meteor, seed: 5 });                // Marseille
  try {
    const layer = s.world.all('layer').find((l) => l.kind === 'field' && JSON.parse(l.style).type === 'drought');
    s.setTime(at(2));
    s.execute((w) => D.addFieldSource(w, { layerId: layer.id, name: '', at: [12.5, 42], mode: { kind: 'change', t: at(2) }, source: { form: 2, seed: 77, radiusKm: 800 } }));
    out.tool = 'placed';
  } catch (e) { out.tool = String(e).slice(0, 200); }
  return out;
}, { Y, looks: { nuclear: defaultLook('nuclear'), accident: defaultLook('accident'), meteor: defaultLook('meteor') } });
console.log(JSON.stringify(r));
await a.view(12.5, 42, 6500, 1 * Y + 730); await a.shoot('sea-drought-kept-from-before');
await a.view(12.5, 42, 3200, 2 * Y + 400); await a.shoot('sea-drought-conditions-tool');
await a.view(-9.14, 38.72, 160, 3 * Y + 30, 6000); await a.shoot('sea-strike-lisbon-month');
await a.view(-9.6, 38.72, 500, 3 * Y + 1, 6000); await a.shoot('sea-strike-lisbon-day');
await a.view(142.5, 37.42, 900, 4 * Y + 365, 6000); await a.shoot('sea-accident-year');
await a.view(5.4, 43.3, 900, 5 * Y + 30, 6000); await a.shoot('sea-meteor-month');
await a.b.close();
