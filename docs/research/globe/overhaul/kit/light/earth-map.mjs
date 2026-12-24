// node earth-map.mjs <copy> <out> <port> : a new Earth map, flat (terrain, then plain: flat-map.png), then on the globe as it opens, as "Your map", "Atlas" and "Photo"
import { join, resolve } from 'node:path'; import { mkdirSync } from 'node:fs';
const [ROOT, OUT, PORT] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { startServer, launch, newPage, newProjectWithMap, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
const srv = await startServer(Number(PORT), `em-${PORT}`), browser = await launch(), page = await newPage(browser);
const ready = async () => { await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 }); await wait(page, 1500); await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 }); await wait(page, 1500); };
await newProjectWithMap(page, srv.base, 'EM', 'earth'); await wait(page, 2500); await page.screenshot({ path: join(OUT, 'flat.png') });
await page.getByTestId('view-button').click(); await wait(page, 300); await page.getByTestId('view-map').click(); await wait(page, 2500); await page.screenshot({ path: join(OUT, 'flat-map.png') });
await page.getByTestId('view-button').click(); await wait(page, 300); await page.getByTestId('view-globe').click(); await ready();
console.log('opens as', await page.getByTestId('globe-look-quick').inputValue()); await page.screenshot({ path: join(OUT, 'opens.png') });
for (const l of ['map', 'atlas', 'photo']) { await page.getByTestId('globe-look-quick').selectOption(l); await ready(); await page.screenshot({ path: join(OUT, `${l}.png`) }); }
await browser.close(); await srv.stop?.(); process.exit(0);
