// Step 5 (D13007): a whole project saved by the build before, opened in the build after: is every disaster in it drawn as it was?
//   OUT_DIR=<folder> node kept-project.mjs make <port of the build before> <name>      (then copy "<name>.mapmaker" from its projects folder to the other's)
//   OUT_DIR=<folder> node kept-project.mjs see <port of either build> <name>
//   In it: each kind with its Symbol and with its conditions, brushed ones of the kinds that cover ground, a strike of each look;
//   and, farther south, each kind as it was before D13005, a bombardment, and a brushed set of each kind as conditions.
//   `see` photographs the same places on the same days (compare with `../step-3/same.py <before> <after>`); ONLY=<pattern>: some of them.
import { open, defaultLook } from '../lib.mjs';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [, , what, port, name] = process.argv, OUT = process.env.OUT_DIR ?? 'overhaul-out';
mkdirSync(OUT, { recursive: true });
const SIZE = { earthquake: 7.5, volcano: 5, flood: 12, wildfire: 60, meteor: 500, drought: 500, accident: 5200 };
if (what === 'make') {
  const a = await open(port);
  await a.run((m, s, o) => {
    const C = m.bench.commands, look = (d) => ({ ...o.looks[d], ground: 'nature', ways: 4 });
    const one = (d, at, l) => s.execute((w) => C.addDisaster(w, { spaceId: s.spaceId, disaster: d, size: o.size[d] ?? 1000, windDeg: 60, at, t: s.t0, seed: 7, look: l }));
    let i = 0;
    for (const d of Object.keys(o.size)) { const x = 4 + 5 * (i % 4), y = 50 - 5 * Math.floor(i / 4); i++; one(d, [x, y], { ...look(d), ...(d === 'accident' ? { zones: false } : {}), appearance: 'symbol' }); one(d, [x + 22, y], look(d)); }
    i = 0; for (const l of ['symbol', 'realistic', 'rings']) one('nuclear', [6 + 5 * i++, 41], { ...o.looks.nuclear, ground: 'nature', ways: 4, appearance: l });
    i = 0; for (const [d, least, most] of [['wildfire', 10, 60], ['drought', 100, 400], ['flood', 3, 15], ['volcano', 3, 5]]) { s.execute((w) => C.addDisasterScatter(w, { spaceId: s.spaceId, disaster: d, least, most, windDeg: 60, path: [[4 + 11 * i, 57], [12 + 11 * i, 57]], widthKm: 500, count: 25, spreadDays: 0, t: s.t0, seed: 5 + i, look: { ...look(d), appearance: 'symbol' } })); i++; }
    i = 0; for (const d of [...Object.keys(o.size), 'bombardment']) { one(d, [12 + 5 * (i % 4), 3 - 5 * Math.floor(i / 4)], d === 'bombardment' ? undefined : o.looks[d]); i++; }
    i = 0; for (const [d, least, most] of [['wildfire', 10, 60], ['drought', 100, 400], ['flood', 3, 15], ['volcano', 3, 6], ['earthquake', 6, 8], ['meteor', 100, 900], ['accident', 500, 6000]]) { const x = 14 + 7 * (i % 4), y = -11 - 9 * Math.floor(i / 4); s.execute((w) => C.addDisasterScatter(w, { spaceId: s.spaceId, disaster: d, least, most, windDeg: 60, path: [[x, y], [x + 4, y]], widthKm: 400, count: 15, spreadDays: 2, t: s.t0, seed: 15 + i, look: look(d) })); i++; }
  }, { size: SIZE, looks: Object.fromEntries([...Object.keys(SIZE), 'nuclear'].map((d) => [d, defaultLook(d)])) });
  await a.run(async (_m, s, name) => { await s.renameProject?.(name); }, name).catch(() => undefined);
  // (All of it saved, not only drawn: closed after four seconds, a project held a third of it.)
  await a.p.evaluate(() => window.__mapmaker.store.flush()); await a.p.waitForTimeout(2000);
  console.log(await a.run((_m, s) => JSON.stringify({ project: s.projectId, name: s.projectName, things: window.__disasterLooks.things(s.world).length, conditions: s.world.all('feature').length, t0: s.t0, space: s.spaceId })), a.errs);
  await a.b.close();
} else {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: process.env.SMALL ? { width: 666 + 958, height: 440 + 559 } : { width: 2582, height: 1558 } }), errs = [];
  p.setDefaultTimeout(300_000); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${port}/`);
  const row = p.locator('.project-row', { hasText: name }).first(); await row.waitFor(); await p.waitForTimeout(1500); await row.dblclick();
  // (A test window closed a moment ago still counts as open: the app asks.)
  await p.getByRole('button', { name: 'Only look' }).click({ timeout: 5000 }).catch(() => undefined);
  await p.waitForFunction(() => { const s = window.__mapmaker?.store; return !!s?.world && !!s.projectId && !!document.querySelector('canvas'); }, null, { timeout: 60000 }); await p.waitForTimeout(3000);
  const studio = p.getByTestId('studio-history'); if (await studio.count()) { await studio.click(); await p.waitForTimeout(1500); }
  const t0 = await p.evaluate(() => { const s = window.__mapmaker.store; s.set({ selection: null }); window.__disasterLooks.holdLooksAt?.(1e9); return [...window.__disasterLooks.things(s.world)][0].t; });
  console.log(await p.evaluate(() => { const s = window.__mapmaker.store; return JSON.stringify({ things: window.__disasterLooks.things(s.world).length, conditions: s.world.all('feature').length }); }));
  const canvas = p.locator('canvas').first();
  for (const terrain of [true, false]) {
    await p.evaluate((on) => window.__mapmaker.store.chooseView(on ? 'terrain' : 'map'), terrain); await p.waitForTimeout(3000);
    for (const [where, lon, lat, km] of [['all', 24, 50, 3600], ['symbols', 11, 47, 1500], ['colours', 33, 47, 1500], ['brushed', 15, 57, 1700], ['older', 19.5, 0.5, 2000], ['sets', 26, -15.5, 3000]]) for (const days of terrain ? [3, 40, 700] : [10]) {
      if (process.env.ONLY && !`${terrain ? 't' : 'm'}-${where}-${days}`.match(process.env.ONLY)) continue;
      await p.evaluate(({ lon, lat, zoom, t0, days }) => { const s = window.__mapmaker.store; s.setTime({ day: t0.day + days, ms: t0.ms }); s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0, projection: 'equirectangular' }); }, { lon, lat, zoom: Math.log2((40075 * Math.cos((lat * Math.PI) / 180)) / (0.96 * km)), t0, days });
      await p.waitForTimeout(3500);
      // (Until two photographs running are the same: the ground sharpens for a while.)
      let last = null, shot = null;
      for (let i = 0; i < 30; i++) { shot = await canvas.screenshot({}); if (last && shot.equals(last)) break; last = shot; await p.waitForTimeout(2500); }
      const { writeFileSync } = await import('node:fs'); writeFileSync(`${OUT}/${terrain ? 't' : 'm'}-${where}-${days}.png`, shot); console.log('shot', terrain ? 't' : 'm', where, days);
    }
  }
  if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 5));
  await b.close();
}
