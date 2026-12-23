// The app's own speed test of the globe, in the app's copy and the trial's, turn about (this container draws in software: only the
// ratio says something): node light-time.mjs <port> <copy> <copy>
import { join, resolve } from 'node:path';
const [PORT, ...ROOTS] = process.argv.slice(2), P = [];
for (const [i, ROOT] of ROOTS.entries()) {
  const { startServer, launch, newPage, newProjectWithMap, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
  const srv = await startServer(Number(PORT) + i, `time-${Number(PORT) + i}`), browser = await launch(), page = await newPage(browser);
  const ready = async () => { await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 }); await wait(page, 1500); await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp' && (window.__globe?.settled?.() ?? true), null, { timeout: 600000, polling: 500 }); await wait(page, 500); };
  await newProjectWithMap(page, srv.base, 'Time', 'earth'); await page.getByTestId('view-button').click(); await wait(page, 300); await page.getByTestId('view-globe').click(); await ready(); await page.getByTestId('globe-look-quick').selectOption('photo'); await ready(); P.push({ ROOT, srv, browser, page, ready });
}
const all = ROOTS.map(() => ({}));
for (let k = 0; k < 4; k++) for (const [i, p] of P.entries()) { for (const r of await p.page.evaluate(() => window.__globe.speedTest([[1208, 927]], 6))) for (const w of ['quickMs', 'sharpMs']) (all[i][`${r.view} ${w}`] ??= []).push(r[w]); await p.ready(); }
for (const key of Object.keys(all[0])) { const m = all.map((a) => [...a[key]].sort((x, y) => x - y)); const mid = (a) => (a[1] + a[2]) / 2; console.log(key.padEnd(24), m.map((a) => `${mid(a).toFixed(0)} ms (${a[0].toFixed(0)} to ${a.at(-1).toFixed(0)})`).join('  |  '), ' ratio', (mid(m[1]) / mid(m[0])).toFixed(3)); }
for (const p of P) { await p.browser.close(); try { p.srv.stop(); } catch { /* */ } } process.exit(0);
