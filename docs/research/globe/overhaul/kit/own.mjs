// A solar system of the user's own: a red giant, a planet right beside it, a second planet with a moon; what the app shows today.
import { startServer, launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [OUT, PORT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), 'globe-own'), browser = await launch(), page = await newPage(browser, VIEWPORT);
const shot = async (n) => { await wait(page, 700); await page.screenshot({ path: join(OUT, `own-${n}.png`) }); log('shot', n); };
const ids = () => page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid).filter((x) => /^(own|view|new-map|globe)/.test(x)).join(' '));
try {
  await page.goto(srv.base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Own system');
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-customsolar').waitFor({ timeout: 60000 });
  await page.getByTestId('new-map-customsolar').check();
  await page.getByTestId('new-map-name').fill('Vesh system');
  await page.getByTestId('new-map-create').click();
  await wait(page, 3000);
  await shot('1-empty');
  console.log(await ids());
  await page.getByTestId('own-first-star').click();
  await page.getByTestId('own-body-dialog').waitFor();
  await page.getByTestId('own-body-star').selectOption('giant');
  await shot('2-star-dialog');
  await page.getByTestId('own-body-ok').click();
  await wait(page, 800);
  // A planet right beside the giant: an orbit of its own, 0.3 au (the giant's radius is 0.2 au).
  await page.getByTestId('own-add-planet').click();
  await page.getByTestId('own-body-dialog').waitFor();
  await page.getByTestId('own-body-name').fill('Cinder');
  const opts = await page.getByTestId('own-orbit-choice').evaluate((s) => [...s.options].map((o) => o.value + '=' + o.textContent));
  console.log('orbit choices', opts.join(' | '));
  await page.getByTestId('own-orbit-choice').selectOption({ index: opts.length - 1 });
  await page.getByTestId('own-orbit-distance').fill('0.3');
  await wait(page, 300);
  await shot('3-planet-dialog');
  await page.getByTestId('own-body-ok').click();
  await wait(page, 800);
  await page.getByTestId('own-add-planet').click();
  await page.getByTestId('own-body-dialog').waitFor();
  await page.getByTestId('own-body-name').fill('Farhome');
  await page.getByTestId('own-body-ok').click();
  await wait(page, 800);
  await page.getByTestId('own-add-moon').click();
  await page.getByTestId('own-body-dialog').waitFor();
  await page.getByTestId('own-body-ok').click();
  await wait(page, 1500);
  await shot('4-system');
  await page.getByTestId('space-home').click(); await wait(page, 1500);
  await page.keyboard.press('Escape');
  await shot('4b-system-home');
  // True to scale, if the caption offers it.
  const scale = page.getByTestId('space-scale-true');
  console.log('ids now', await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid).filter((x) => /^(space|solar|own)/.test(x)).join(' ')));
  const star = page.getByTestId('own-row-Star');
  if (await star.count()) { await star.click(); await wait(page, 800); await shot('4c-star-panel'); }
  await page.getByTestId('view-button').click(); await wait(page, 400);
  await shot('5-view-menu');
  console.log(await ids());
  console.log('view menu:', await page.getByTestId('view-menu').innerText().catch(() => '?'));
  await page.keyboard.press('Escape');
  // The planet beside the giant chosen: its panel.
  const row = page.getByTestId('own-row-Cinder');
  if (await row.count()) { await row.click(); await wait(page, 800); await shot('6-planet-panel'); }
  console.log(await ids());
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, 'own-FAILED.png') }).catch(() => {}); }
finally { await browser.close(); srv.stop(); }
