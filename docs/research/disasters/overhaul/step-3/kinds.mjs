// Step 3, part B (D13004): the Symbol look of every other kind, photographed in the app at the user's map size.
//   OUT_DIR=<folder> node kinds.mjs <port> [once|six|many|mixed|time|views] ...
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p, want = new Set(process.argv.slice(3)), all = !want.size;
const KINDS = [['earthquake', 7.5], ['volcano', 5], ['flood', 8], ['wildfire', 60], ['meteor', 500], ['drought', 500], ['accident', 5200]];
const place = (kind, size, at, o = {}) => a.run((m, s, { kind, size, at, look, days, seed }) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: kind, size, windDeg: 60, at, t: { day: s.t0.day + (days ?? 0), ms: s.t0.ms }, seed: seed ?? 4321, look })); }, { kind, size, at, look: o.kept ? defaultLook(kind) : { ...defaultLook(kind), ...(kind === 'accident' ? { zones: false } : {}), appearance: 'symbol', ...(o.extras ? { extras: o.extras } : {}), ...(o.style ? { style: o.style } : {}) }, days: o.days, seed: o.seed });
const clear = () => a.run((m, s) => { const ids = window.__disasterLooks.things(s.world).map((t) => t.id); for (const id of ids) s.execute((w) => m.bench.commands.removeDisaster(w, id)); });
const hold = (sec) => p.evaluate((sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notify(); }, sec);
const time = async (name) => { const out = []; for (let i = 0; i < 3; i++) { const f = await a.frame(); const l = await p.evaluate(() => ({ ...window.__disasterLooks.lastLooks })); out.push(`${f.ms[2]}/${l.ms.toFixed(0)}`); } console.log(name, 'frame/ours ms', out.join(' ')); };
await a.terrain(true); await hold(1e9);
// Places in Europe and round it, on land, some by the coast.
const SPOTS = [[2.5, 47], [14.5, 41], [9, 45.1], [-7.5, 40], [25, 46], [-3, 39.5], [30, 51.4]];
if (all || want.has('once')) {
  for (let i = 0; i < KINDS.length; i++) {
    const [kind, size] = KINDS[i], at = SPOTS[i];
    await place(kind, size, at, kind === 'accident' ? { extras: { zone: true } } : {});
    const km = kind === 'drought' ? 2400 : kind === 'flood' ? 700 : kind === 'wildfire' ? 500 : 420;
    await a.view(at[0], at[1], km, kind === 'drought' ? 400 : kind === 'wildfire' ? 9 : kind === 'flood' ? 6 : 3, 6000); await a.shoot(`once-${kind}`);
  }
  await a.view(10, 46, 4200, 400, 6000); await a.shoot('once-all-far');
  await clear();
}
if (all || want.has('six')) {
  // Six of a kind side by side, sizes rising.
  const SIX = { earthquake: [5, 6, 6.8, 7.5, 8.2, 9], volcano: [2, 3, 4, 5, 6, 7], flood: [2, 4, 6, 8, 12, 20], wildfire: [20, 40, 60, 90, 130, 200], meteor: [50, 150, 500, 1500, 4000, 10000], drought: [150, 250, 350, 450, 600, 800], accident: [100, 500, 1500, 5200, 9000, 20000] };
  for (const [kind] of KINDS) {
    const wide = kind === 'drought' ? 5200 : kind === 'wildfire' || kind === 'flood' ? 2600 : 1500;
    for (let i = 0; i < 6; i++) await place(kind, SIX[kind][i], [8 + (i % 3 - 1) * 0.28 * wide / 78, 47.5 + (i < 3 ? 1 : -1) * 0.14 * wide / 111], { seed: 100 + 37 * i });
    await a.view(8, 47.5, wide, kind === 'drought' ? 400 : 9, 7000); await a.shoot(`six-${kind}`);
    await clear();
  }
}
const brush = (kind, least, most, count, path, widthKm, o = {}) => a.run((m, s, { kind, least, most, count, path, widthKm, look, seed, spreadDays }) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: kind, least, most, windDeg: 60, path, widthKm, count, spreadDays: spreadDays ?? 0, t: s.t0, seed: seed ?? 99, look })); }, { kind, least, most, count, path, widthKm, look: o.kept ? defaultLook(kind) : { ...defaultLook(kind), ...(kind === 'accident' ? { zones: false } : {}), appearance: 'symbol' }, seed: o.seed, spreadDays: o.spreadDays });
const RANGE = { earthquake: [5, 9], volcano: [2, 7], flood: [2, 12], wildfire: [20, 120], meteor: [50, 5000], drought: [150, 500], accident: [100, 20000] };
if (all || want.has('many')) {
  // A few hundred of a kind, brushed across Europe: far out, at country size, close in.
  for (const [kind] of KINDS) {
    if (want.has('many') && process.env.KIND && process.env.KIND !== kind) continue;
    await brush(kind, RANGE[kind][0], RANGE[kind][1], 300, [[-4, 41], [6, 46], [18, 49], [30, 52]], 700);
    for (const [name, lon, lat, km] of [['far', 12, 47, 5200], ['country', 6, 46.5, 1300], ['close', 6, 46.5, 330]]) { await a.view(lon, lat, km, 9, 6000); await a.shoot(`many-${kind}-${name}`); await time(`many ${kind} ${name}`); }
    await clear();
  }
}
if (all || want.has('mixed')) {
  // Every kind together, each brushed over its own stretch of the map and all of them over each other in the middle.
  const paths = { earthquake: [[20, 36], [28, 40], [38, 39]], volcano: [[12, 38], [15, 41], [13, 44]], flood: [[4, 52], [10, 53], [18, 52]], wildfire: [[-8, 38], [-4, 41], [2, 43]], meteor: [[24, 55], [34, 56]], drought: [[-6, 33], [4, 35], [12, 33]], accident: [[26, 49], [32, 51], [38, 50]] };
  const n = { earthquake: 40, volcano: 14, flood: 25, wildfire: 40, meteor: 10, drought: 8, accident: 12 };
  let seed = 11;
  for (const [kind] of KINDS) await brush(kind, RANGE[kind][0], RANGE[kind][1], n[kind], paths[kind], kind === 'volcano' ? 200 : 500, { seed: seed++ });
  for (const [kind] of KINDS) await brush(kind, RANGE[kind][0], kind === 'drought' ? 200 : RANGE[kind][1], kind === 'drought' ? 3 : 12, [[2, 47], [16, 48]], 600, { seed: seed++ });
  await a.run((m, s) => { s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 5000, windDeg: 60, path: [[30, 58], [40, 55], [44, 48]], widthKm: 500, count: 40, spreadDays: 0, t: s.t0, seed: 77, look: { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false, appearance: 'symbol' } })); });
  for (const [name, lon, lat, km] of [['world', 15, 45, 9000], ['far', 14, 46, 5200], ['country', 9, 46, 1700], ['close', 9, 47, 420]]) { await a.view(lon, lat, km, 9, 7000); await a.shoot(`mixed-${name}`); await time(`mixed ${name}`); }
  if (want.has('views') || all) {
    await a.terrain(false); await a.view(14, 46, 5200, 9, 7000); await a.shoot('mixed-map-far'); await a.view(9, 46, 1700, 9, 7000); await a.shoot('mixed-map-country');
    await a.terrain(true);
  }
  if (want.has('time') || all) {
    // Through time: before, the moment, a day, a month, a year on.
    for (const days of [-1, 0.02, 1, 30, 365]) { await a.view(9, 46, 1700, days, 6000); await a.shoot(`mixed-day-${days}`); }
  }
  if (!want.has('keep')) await clear();
}
await a.b.close();
