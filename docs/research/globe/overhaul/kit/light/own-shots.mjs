// Own planets in "Photo", and in "Your map" too: node own-shots.mjs <root> <out> <port> <name=preset|sliders>[;...]
// (MAPLOOK=1: the flat map and "Your map" as well; LAMP=1, in the trial: "Your map" through its new film; TOD: the clock's
// minute of the day, 1200 has the Earth-like planet's face mostly lit; GO=photo: first to the lit side, by the globe's own Go to; NEAR=1: straight down from low orbit.)
import { join, resolve } from 'node:path'; import { mkdirSync } from 'node:fs';
const [ROOT, OUT, PORT, KINDS] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const { startServer, launch, newPage, wait } = await import(join(resolve(ROOT), 'scripts/ui-shots/lib.mjs'));
const srv = await startServer(Number(PORT), `rock-${PORT}`), browser = await launch();
const STEP = { starMass: 'star', distance: 'star', radius: 'body', pressure: 'air' };
for (const k of KINDS.split(';')) { const [name, what] = k.split('='), [preset, sliders] = what.split('|'), page = await newPage(browser); try {
  await page.goto(srv.base); await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill(`Rock ${name}`); await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 }); await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-sim').check();
  await page.getByTestId('new-map-name').fill(name); await wait(page, 400); await page.getByTestId('new-map-create').click();
  await page.getByTestId('planet-studio').waitFor(); await page.getByTestId('studio-step-interior').click(); await page.getByTestId('studio-seed').fill('7');
  if (preset !== '-') { await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${preset}`).click(); await wait(page, 300); }
  for (const [id, pos] of Object.entries(JSON.parse(sliders || '{}'))) { const tab = page.getByTestId(`studio-step-${STEP[id]}`); if (await tab.count()) await tab.click(); await page.getByTestId(`studio-control-${id}`).fill(String(pos)); await wait(page, 200); }
  await page.getByTestId('studio-step-history').click(); await page.getByTestId('studio-control-span').fill('408'); await wait(page, 1500);
  await page.waitForFunction(() => { const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? ''; return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:'); }, null, { timeout: 600000, polling: 500 });
  await page.getByTestId('studio-use').click(); await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  await page.waitForFunction(() => { const s = window.__mapmaker.store, sp = s.world?.get('map_space', s.spaceId); return !!sp && !!s.terrainOf(sp); }, null, { timeout: 300000, polling: 500 }); await wait(page, 4000);
  if (process.env.MAPLOOK) { await page.screenshot({ path: join(OUT, `${name}-flat.png`) }); console.log(name, 'flat'); }
  await page.getByTestId('view-button').click(); await wait(page, 400); await page.getByTestId('view-globe').click();
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 300000, polling: 300 }); await wait(page, 2000);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp' && (window.__globe?.settled?.() ?? true), null, { timeout: 120000, polling: 300 }); await wait(page, 800);
  };
  await ready(); await page.getByTestId('globe-look-quick').selectOption('photo'); await ready();
  await page.getByTestId('globe-clock-open').click(); await page.getByTestId('globe-time-of-day').fill(process.env.TOD ?? '720'); await wait(page, 300); await page.getByTestId('globe-clock-close').click(); await ready();
  if (process.env.GO) { await page.getByTestId('globe-go-to').click(); await wait(page, 200); await page.getByTestId(`globe-preset-${process.env.GO}`).click(); await ready(); }
  await page.getByTestId('globe-panel').screenshot({ path: join(OUT, `${name}-photo.png`) }); console.log(name, 'photo');
  if (process.env.MAPLOOK) { await page.getByTestId('globe-look-quick').selectOption('map'); await ready(); await page.getByTestId('globe-panel').screenshot({ path: join(OUT, `${name}-map.png`) }); console.log(name, 'map'); if (process.env.LAMP) { await page.evaluate(() => { globalThis.__try = { lamp: 1 }; window.__globe.invalidate(); window.__globe.set({ grain: 0.99 }); }); await wait(page, 1500); await ready(); await page.getByTestId('globe-panel').screenshot({ path: join(OUT, `${name}-map2.png`) }); console.log(name, 'map2'); } }
  if (process.env.NEAR) { await page.getByTestId('globe-go-to').click(); await wait(page, 200); await page.getByTestId('globe-preset-down').click(); await ready(); await page.getByTestId('globe-panel').screenshot({ path: join(OUT, `${name}-down.png`) }); console.log(name, 'down'); }
} catch (e) { console.log('FAILED', name, String(e?.message ?? e).split('\n')[0]); await page.screenshot({ path: join(OUT, `${name}-FAILED.png`) }).catch(() => {}); } await page.close(); }
await browser.close(); try { srv.stop(); } catch { /* */ } process.exit(0);
