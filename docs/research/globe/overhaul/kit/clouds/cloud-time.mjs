// (D1062) What clouds cost a picture of the globe: the app's own speed test with and without them, on the Earth (its
// own cloud picture) and on an own planet (a quick Earth-like one, its weather made), turn about, four rounds. This
// container draws in software: only the ratios say something. Alone on the computer; six minutes.
// node cloud-time.mjs <port> [<root of a built copy>]
import { join, resolve } from 'node:path';
const [PORT, ROOT = '.'] = process.argv.slice(2);
const { startServer, launch, newPage, newProjectWithMap, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
const srv = await startServer(Number(PORT), `cloud-time-${PORT}`), browser = await launch(), pages = {};
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
for (const kind of ['earth', 'planet']) {
  const page = await newPage(browser);
  await page.addInitScript(() => { try { localStorage.setItem('mapmaker.globe.ownClouds', '1'); localStorage.setItem('mapmaker.globe.cloudWidth', '4096'); } catch { /* (no store) */ } });
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
    await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 500 }).catch(() => {});
    await wait(page, 1500);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp' && (window.__globe?.settled?.() ?? true), null, { timeout: 600000, polling: 500 });
    await wait(page, 500);
  };
  await newProjectWithMap(page, srv.base, `Time ${kind}`, kind);
  await page.getByTestId('view-button').click(); await wait(page, 300);
  await page.getByTestId('view-globe').click(); await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo'); await ready();
  pages[kind] = { page, ready };
  log(kind, 'ready', JSON.stringify(await page.evaluate(() => ({ clouds: window.__globe.settings.clouds, kind: window.__globe.stats?.().world ?? '' }))));
}
const all = {};
for (let k = 0; k < 4; k++) for (const kind of ['earth', 'planet']) for (const clouds of [true, false]) {
  const { page, ready } = pages[kind];
  await page.evaluate((c) => window.__globe.set({ clouds: c }), clouds); await ready();
  for (const r of await page.evaluate(() => window.__globe.speedTest([[1208, 927]], 6))) for (const w of ['quickMs', 'sharpMs']) ((all[`${kind} | ${r.view} | ${w}`] ??= { true: [], false: [] })[clouds]).push(r[w]);
  log('round', k + 1, kind, clouds ? 'with clouds' : 'without');
}
const mid = (a) => { const s = [...a].sort((x, y) => x - y); return (s[1] + s[2]) / 2; };
const cost = {};
for (const [key, v] of Object.entries(all)) {
  const on = mid(v.true), off = mid(v.false);
  cost[key] = on - off;
  console.log(key.padEnd(44), `with ${on.toFixed(0)} ms, without ${off.toFixed(0)} ms: clouds cost ${(on - off).toFixed(0)} ms, ${(on / off).toFixed(2)} times`);
}
for (const key of Object.keys(cost).filter((k) => k.startsWith('planet'))) {
  const e = cost[key.replace('planet', 'earth')];
  console.log(`${key.slice(9).padEnd(34)} an own planet's clouds cost ${(cost[key] / Math.max(e, 1e-6)).toFixed(2)} times the Earth's`);
}
await browser.close(); try { srv.stop(); } catch { /* */ } process.exit(0);
