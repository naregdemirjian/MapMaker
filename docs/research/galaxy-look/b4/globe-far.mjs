// The globe let out until the whole Milky Way is in view, as the software has it, or with the look before it (`off`) (D3015): after a build,
//   node globe-far.mjs <out> <port> [on|off]
import { startServer, launch, newPage, newProjectWithMap, wait, VIEWPORT } from '../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [OUT, PORT, ON = 'on'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const srv = await startServer(Number(PORT), `galaxy-globe-${ON}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
const ready = async () => { await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 }); await wait(page, 2500); };
try {
  await newProjectWithMap(page, srv.base, 'Far', 'solar'); if (ON !== 'on') await page.evaluate(() => window.__mapmaker.setLook6(false));
  await page.getByTestId('view-button').click(); await wait(page, 300); await page.getByTestId('view-globe').click(); await ready();
  await page.getByTestId('globe-world-quick').selectOption('earth'); await wait(page, 1500); await ready();
  for (const [name, km] of [['galaxy', 1.6e18], ['galaxy-near', 5e17]]) {
    await page.evaluate((alt) => { const v = window.__globe; v.setReach('galaxy'); const p = v.view.pos, r = Math.hypot(p[0], p[1], p[2]), k = (6371.0088 + alt) / r; v.goTo({ ...v.view, pos: [p[0] * k, p[1] * k, p[2] * k] }, true); }, km);
    await wait(page, ON === 'on' ? 9000 : 60000); await page.screenshot({ path: join(OUT, `${name}-${ON}.png`) }); console.log(name);
  }
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `FAILED-${ON}.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } }
