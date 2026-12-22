// Step 1 (D13001): the ready-made looks of a nuclear strike, photographed in the app at the user's map size. One strike
// in each look, far and near; the Realistic look through its seconds (the screen's clock held at each); a few dozen
// strikes in each look, far and near; the plain map view; a strike on a coast; what can be shown with a look.
//   OUT_DIR=<folder> node looks.mjs <port>
import { open } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p;
const at = [4.9, 45.2], base = { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false };
const hold = (sec) => p.evaluate((sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notify(); }, sec);
const ids = () => a.run((m, s) => window.__disasterLooks.things(s.world).filter((t) => t.spaceId === s.spaceId).map((t) => t.id));
const look = (change, which) => a.run((m, s, { change, which }) => { s.execute((w) => m.bench.commands.setDisasterLooks(w, which ?? window.__disasterLooks.things(s.world).map((t) => t.id), change)); }, { change, which });
const add = (list, days = 0) => a.run((m, s, { list, base, days }) => {
  for (const [lon, lat, kt, seed, wind] of list) s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'nuclear', size: kt, windDeg: wind ?? 60, at: [lon, lat], t: { day: s.t0.day + days, ms: s.t0.ms }, seed, look: { ...base, appearance: 'symbol' } }));
}, { list, base, days });
await a.terrain(true);
await hold(1e9);

// One strike of a megaton.
await add([[at[0], at[1], 1000, 4321]]);
for (const name of ['symbol', 'rings', 'realistic']) {
  await look({ appearance: name });
  for (const km of [3000, 420, 110]) { await a.view(at[0], at[1], km, 1, 3500); await a.shoot(`one-${name}-${km}`); }
}
// Its seconds (Realistic), the clock held at each, 110 km across.
for (const sec of [0.15, 0.6, 1.5, 2.5, 4, 6, 9, 13, 17]) { await hold(sec); await a.view(at[0], at[1], 110, 0, 1200); await a.shoot(`seconds-${sec}`); }
await hold(1e9);
for (const days of [0.2, 2, 6]) { await a.view(at[0], at[1], 110, days, 1500); await a.shoot(`after-${days}`); }
// With it, when chosen: smoke, fallout, a danger zone, its name.
await look({ extras: { smoke: true } }); await a.view(at[0] + 0.5, at[1], 220, 0.5, 4500); await a.shoot('extra-smoke');
await look({ extras: { smoke: false, fallout: true } }); await a.view(at[0] + 0.5, at[1], 220, 3, 4500); await a.shoot('extra-fallout');
await look({ extras: { fallout: false, zone: true, name: true } }); await a.view(at[0], at[1], 220, 3, 4500); await a.shoot('extra-zone-name');
await look({ extras: { zone: false, name: false } });

// A few dozen more, of many yields, scattered by fixed lots over France and the Alps; one on a coast (Marseille).
const lot = (n) => { let s = Math.imul(n, 2654435761) >>> 0; s ^= s >>> 15; s = Math.imul(s, 2246822519) >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; };
const more = [[5.37, 43.3, 1000, 77]];
for (let i = 0; i < 40; i++) more.push([-1 + 9 * lot(i * 3 + 1), 43.6 + 5 * lot(i * 3 + 2), [100, 150, 300, 500, 800, 1000, 1000, 5000][Math.floor(8 * lot(i * 3 + 3))], 1000 + i, 360 * lot(i * 7)]);
await add(more);
for (const name of ['symbol', 'realistic', 'rings']) {
  await look({ appearance: name });
  for (const [km, mid] of [[3000, [3.5, 46]], [1100, [3.5, 46]], [300, [4.3, 45.3]]]) { await a.view(mid[0], mid[1], km, 1, 4500); await a.shoot(`many-${name}-${km}`); }
  if (name === 'realistic') {
    for (const sec of [0.3, 2, 6]) { await hold(sec); await a.view(3.5, 46, 1100, 0, 1500); await a.shoot(`many-seconds-${sec}`); }
    await hold(1e9);
    await a.view(5.37, 43.3, 90, 1, 4500); await a.shoot('coast-realistic');
  }
  if (name === 'rings') { await a.view(5.37, 43.3, 90, 1, 4500); await a.shoot('coast-rings'); }
}
console.log('frame', JSON.stringify((await a.frame()).ms));
// The plain map view.
await a.terrain(false);
for (const name of ['symbol', 'realistic', 'rings']) { await look({ appearance: name }); await a.view(3.5, 46, 1100, 1, 4000); await a.shoot(`map-${name}-1100`); }
await a.view(at[0], at[1], 110, 1, 4000); await a.shoot('map-rings-110');
await look({ appearance: 'realistic' }); await a.view(at[0], at[1], 110, 1, 4000); await a.shoot('map-realistic-110');
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
