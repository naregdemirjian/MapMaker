// Step 3, part B (D13004): the other kinds' signs and areas on the globe.
//   OUT_DIR=<folder> node globe.mjs <port>
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p;
const KINDS = [['earthquake', 7.5, [25, 46]], ['volcano', 5, [14.5, 41]], ['flood', 8, [9, 45.1]], ['wildfire', 90, [2.5, 47]], ['meteor', 500, [20, 52]], ['drought', 500, [-3, 39.5]], ['accident', 5200, [30, 51.4]]];
await a.terrain(true);
await p.evaluate(() => { window.__disasterLooks.holdLooksAt(1e9); });
for (const [kind, size, at] of KINDS) await a.run((m, s, { kind, size, at, look }) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: kind, size, windDeg: 60, at, t: s.t0, seed: 4321, look })); }, { kind, size, at, look: { ...defaultLook(kind), ...(kind === 'accident' ? { zones: false } : {}), appearance: 'symbol' } });
await a.view(12, 46, 4200, 400, 6000); await a.shoot('globe-0-terrain');
await a.globe(12, 46, 3500, 400, 12000); await a.shoot('globe-1-far');
await a.globe(0, 42, 900, 400, 12000); await a.shoot('globe-2-close');
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
