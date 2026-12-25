// (D1073) The app's own speed test of the globe before and now, on the Earth and on an own planet (a quick Earth-like
// one, its weather made), turn about, four rounds (KINDS=planet: the own planet alone). This container draws in
// software: only the ratios say something. Alone on the computer; ten minutes.
// node air-time.mjs <port> <copy before> <copy now>
import { join, resolve } from 'node:path';
const [PORT, ...ROOTS] = process.argv.slice(2), P = [], KINDS = (process.env.KINDS ?? 'earth,planet').split(',');
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
for (const [i, ROOT] of ROOTS.entries()) {
  const { startServer, launch, newPage, newProjectWithMap, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
  const srv = await startServer(Number(PORT) + i, `air-time-${Number(PORT) + i}`), browser = await launch(), pages = {};
  for (const kind of KINDS) {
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
    pages[kind] = { page, ready }; log(ROOT, kind, 'ready');
  }
  P.push({ browser, srv, pages });
}
const all = ROOTS.map(() => ({}));
for (let k = 0; k < 4; k++) for (const kind of KINDS) for (const [i, p] of P.entries()) {
  const { page, ready } = p.pages[kind];
  for (const r of await page.evaluate(() => window.__globe.speedTest([[1208, 927]], 6))) for (const w of ['quickMs', 'sharpMs']) (all[i][`${kind} | ${r.view} | ${w}`] ??= []).push(r[w]);
  await ready(); log('round', k + 1, kind, i ? 'now' : 'before');
}
const mid = (a) => { const s = [...a].sort((x, y) => x - y); return (s[1] + s[2]) / 2; };
for (const key of Object.keys(all[0])) console.log(key.padEnd(44), all.map((a) => `${mid(a[key]).toFixed(0)} ms`).join('  |  '), ' ratio', (mid(all[1][key]) / mid(all[0][key])).toFixed(3));
for (const p of P) { await p.browser.close(); try { p.srv.stop(); } catch { /* */ } }
process.exit(0);
