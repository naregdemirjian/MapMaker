// How a new planet looks as it opens: the flat map, the terrain view, the globe; then the globe in the looks asked for.
// node globe-opens.mjs <root of a built copy> <out> <port> <kind>[,<kind>...]
// (kinds: the quick planets' earthlike, desert, ocean, ice, volcanic, moon, gas; earth; sim7: the Planet Studio's as it
// comes, with that seed. LOOKS: a list of the globe's looks to photograph, photo and map left out. Each kind in a browser
// of its own: a globe opens as last chosen on any map, so one planet's look would be the next one's.)
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
const [ROOT, OUT, PORT, PRESETS] = process.argv.slice(2);
const { startServer, launch, newPage, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `opens-${PORT}`), browser = await launch();
let page = null;
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 300000, polling: 500 });
  await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 300000, polling: 500 }).catch(() => log('still waiting for the planet'));
  await wait(page, 2500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 300000, polling: 500 }).catch(() => log('not sharp'));
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 60000, polling: 500 }).catch(() => log('the eye had not settled'));
  await wait(page, 1200);
};
for (const preset of PRESETS.split(',')) {
  if (page) await page.context().close();
  page = await newPage(browser);
  const shot = async (n) => { await page.screenshot({ path: join(OUT, `${preset}-${n}.png`) }); log('shot', preset, n); };
  try {
    await page.goto(srv.base);
    await page.waitForFunction(() => !!window.__mapmaker);
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill(`Opens ${preset}`);
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 });
    if (preset === 'earth') { await page.getByTestId('new-map-earth').check(); }
    else if (preset.startsWith('sim')) {
      await page.getByTestId('new-map-newplanet').check();
      await page.getByTestId('new-map-sim').check();
    } else {
      await page.getByTestId('new-map-newplanet').check();
      await page.getByTestId('new-map-planet').check();
      await wait(page, 500);
      await page.getByTestId(`planet-preset-${preset}`).click();
      await page.getByTestId('planet-seed').fill('7');
    }
    await page.getByTestId('new-map-name').fill(preset);
    await wait(page, 500);
    await page.getByTestId('new-map-create').click();
    if (preset.startsWith('sim')) {
      await page.getByTestId('planet-studio').waitFor();
      await page.getByTestId('studio-step-interior').click();
      await page.getByTestId('studio-seed').fill(preset.slice(3) || '7');
      await page.getByTestId('studio-step-history').click();
      await page.getByTestId('studio-control-span').fill('408');
      await wait(page, 1500);
      await page.waitForFunction(() => { const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? ''; return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:'); }, null, { timeout: 900000, polling: 1000 });
      await shot('0-studio');
      await page.getByTestId('studio-use').click();
      await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
    }
    await page.waitForFunction(() => { const s = window.__mapmaker.store; const sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 300000, polling: 500 });
    await wait(page, 6000);
    log(preset, 'look', JSON.stringify(await page.evaluate(() => { const s = window.__mapmaker.store, sp = s.world.get('map_space', s.spaceId); return JSON.parse(typeof sp.settings === 'string' ? sp.settings : JSON.stringify(sp.settings)); })).slice(0, 400));
    await shot('1-flat');
    await page.getByTestId('view-button').click(); await wait(page, 400);
    if (await page.getByTestId('view-terrain').count()) { await page.getByTestId('view-terrain').click(); await wait(page, 6000); await shot('2-terrain'); await page.getByTestId('view-button').click(); await wait(page, 400); }
    await page.getByTestId('view-globe').click();
    await ready();
    log(preset, 'shown as', await page.getByTestId('globe-look-quick').inputValue());
    await shot('3-globe-opens');
    const looks = await page.getByTestId('globe-look-quick').evaluate((x) => [...x.options].map((o) => `${o.value}=${o.textContent}`)); log(preset, looks.join(' | '));
    for (const l of (process.env.LOOKS || 'photo,map').split(',')) if (looks.some((x) => x.startsWith(l + '='))) { await page.getByTestId('globe-look-quick').selectOption(l); await ready(); await shot(`4-globe-${l}`); }
  } catch (e) { log('FAILED', preset, String(e.message ?? e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: join(OUT, `${preset}-FAILED.png`) }).catch(() => {}); }
}
await browser.close(); try { srv.stop(); } catch { /* the server still writes: its folder goes with the snapshot */ }
