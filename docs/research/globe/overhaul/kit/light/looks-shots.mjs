// Every look of the globe on a map with borders (an example project): node looks-shots.mjs <root> <out> <port> [example]
import { join, resolve } from 'node:path'; import { mkdirSync } from 'node:fs';
const [ROOT, OUT, PORT, EX = 'end-of-empires'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { startServer, launch, newPage, wait, openExample } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
const srv = await startServer(Number(PORT), `looks-${PORT}`), browser = await launch(), page = await newPage(browser);
try {
  await openExample(page, srv.base, EX);
  await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click();
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 300000, polling: 300 }); await wait(page, 2500);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp' && (window.__globe?.settled?.() ?? true), null, { timeout: 120000, polling: 300 }); await wait(page, 800);
  };
  await ready();
  for (const look of ['map', 'atlas', 'glass', 'tint', 'night', 'photo']) {
    await page.getByTestId('globe-look-quick').selectOption(look); await ready();
    await page.getByTestId('globe-panel').screenshot({ path: join(OUT, `${EX}-${look}.png`) }); console.log(EX, look);
  }
} catch (e) { console.log('FAILED', String(e?.message ?? e).split('\n')[0]); await page.screenshot({ path: join(OUT, `${EX}-FAILED.png`) }).catch(() => {}); }
await browser.close(); try { srv.stop(); } catch { /* */ } process.exit(0);
