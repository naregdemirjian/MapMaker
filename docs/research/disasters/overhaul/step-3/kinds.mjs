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
await a.b.close();
