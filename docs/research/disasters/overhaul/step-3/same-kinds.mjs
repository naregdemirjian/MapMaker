// Step 3, part B (D13004): every other kind without a ready-made look (kept from before, or "Conditions" chosen) is
// drawn as before. Run against the build before and the build after, then compare with same.py.
//   OUT_DIR=<folder> node same-kinds.mjs <port>     (FROM=meteor: the photographs from that kind on)
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]);
const KINDS = [['earthquake', 7.5, [25, 46]], ['volcano', 5, [14.5, 41]], ['flood', 8, [9, 45.1]], ['wildfire', 60, [2.5, 47]], ['meteor', 500, [20, 52]], ['drought', 500, [-3, 39.5]], ['accident', 5200, [30, 51.4]], ['bombardment', 4000, [10, 50]]];
await a.terrain(true);
for (const [kind, size, at] of KINDS) await a.run((m, s, { kind, size, at, look }) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: kind, size, windDeg: 60, at, t: s.t0, seed: 4321, look })); }, { kind, size, at, look: defaultLook(kind) });
for (const [kind, , at] of KINDS.slice(Math.max(0, KINDS.findIndex((k) => k[0] === process.env.FROM)))) for (const days of [2, 40]) { await a.view(at[0], at[1], kind === 'drought' ? 2400 : 500, kind === 'drought' ? days * 10 : days, 6000); await a.shoot(`kept-${kind}-${days}`); }
await a.run((m, s, look) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'wildfire', least: 20, most: 120, windDeg: 60, path: [[16, 44], [24, 43]], widthKm: 300, count: 60, spreadDays: 0, t: s.t0, seed: 5, look })); }, defaultLook('wildfire'));
await a.view(20, 43.5, 1300, 9, 7000); await a.shoot('kept-brushed-fires');
await a.view(12, 46, 4200, 30, 7000); await a.shoot('kept-all-far');
await a.terrain(false); await a.view(12, 46, 4200, 30, 6000); await a.shoot('kept-all-map');
await a.b.close();
