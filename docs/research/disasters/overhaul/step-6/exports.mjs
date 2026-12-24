// Step 6, second half (D13010): the scene (every kind, a salvo, two conditions, a brushed attack) in a still export
// made twice (the files' checksums compared), and in a shot of the Presentation on the screen beside the map.
//   OUT_DIR=<folder> node exports.mjs <port> [look: realistic]
import { open } from '../lib.mjs';
import { placeScene, give, hold, SPAN } from './scene.mjs';
const [port, look = 'realistic'] = process.argv.slice(2);
const a = await open(port), { p } = a;
await placeScene(a, { attack: 300 }); await give(a, look);
await a.run((m, s) => s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true)));
await a.terrain(true);
for (const [name, days] of [['landing', SPAN * 1.02], ['day-12', 12]]) {
  await hold(a, 1e9); await a.view(11, 47, 5200, days, 5000);
  const out = await p.evaluate(async (name) => {
    const m = window.__mapmaker, s = m.store, B = m.bench;
    const still = async (n) => { const shot = { ...B.defaultShot(s.spaceId, { ...s.camera }, s.time, s.time, 24, 1 / 24), width: 1920, height: 1080, transparent: false }; const t = performance.now(); const r = await B.runExport({ projectId: s.projectId, world: s.world, engine: s.engine, shot, shotName: `Still ${name} ${n}`, passNames: ['all'], scale: 1 }); return { sums: JSON.stringify(r.checksums), dir: r.dir, ms: Math.round(performance.now() - t) }; };
    const one = await still(1), two = await still(2);
    return { same: one.sums === two.sums && one.sums.length > 10, dir: one.dir, ms: [one.ms, two.ms], drew: { ...window.__disasterLooks.lastLooks } };
  }, name);
  console.log(out.same ? 'ok  ' : 'FAIL', `a still export at ${name}: the same file made twice`, JSON.stringify({ dir: out.dir, ms: out.ms, realistic: out.drew.realistic, symbols: out.drew.symbols }));
  await hold(a, 1e9); await a.shoot(`export-${look}-${name}-map`);
}
// A shot of the Presentation: made by its button, seen in its preview.
await hold(a, null);
await p.getByTestId('studio-present').click(); await p.getByTestId('present-page-shots').click();
await p.getByTestId('new-shot').click(); await p.waitForTimeout(6000);
await p.screenshot({ path: `${process.env.OUT_DIR ?? 'overhaul-out'}/export-${look}-presentation.png` }); console.log('shot presentation');
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
