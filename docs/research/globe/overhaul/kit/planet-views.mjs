// A simulated planet made in the Planet Studio and seen on the globe under each camera (step 1, D1001): whole, low
// orbit, looking down, its sunrise, its night side; and the Look panel with the camera's settings.
// node planet-views.mjs <out> <port> <name> <preset or -> '<json of slider positions 0..1000>' [cameras]
// (cameras: a list of eye, true, visible; left out, all three. With CAMERAS=none, the look as it opens: for a build
// before the cameras.)
import { startServer, launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [OUT, PORT, NAME, PRESET, SLIDERS, CAMS] = process.argv.slice(2);
const cameras = (CAMS ?? 'visible,eye,true').split(',').filter(Boolean);
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `globe-${NAME}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
page.on('pageerror', (e) => log('pageerror', String(e).slice(0, 400)));
const shot = async (n) => { await wait(page, 500); await page.screenshot({ path: join(OUT, `${NAME}-${n}.png`) }); log('shot', n, JSON.stringify(await page.evaluate(() => window.__globe?.light?.() ?? null))); };
const text = async (id) => (await page.getByTestId(id).first().textContent().catch(() => '')) ?? '';
try {
  await page.goto(srv.base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Globe light');
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 });
  await page.getByTestId('new-map-newplanet').check();
  await page.getByTestId('new-map-sim').check();
  await page.getByTestId('new-map-name').fill(NAME);
  await page.getByTestId('new-map-create').click();
  await page.getByTestId('planet-studio').waitFor();
  await page.getByTestId('studio-step-interior').click();
  await page.getByTestId('studio-seed').fill('7');
  if (PRESET && PRESET !== '-') { await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${PRESET}`).click(); }
  const STEP = { starMass: 'star', distance: 'star', eccentricity: 'star', radius: 'body', tilt: 'body', day: 'body', pressure: 'air', co2: 'air', clouds: 'air', water: 'air', heat: 'interior' };
  for (const [id, pos] of Object.entries(JSON.parse(SLIDERS || '{}'))) {
    const tab = page.getByTestId(`studio-step-${STEP[id] ?? 'star'}`);
    if (await tab.count()) await tab.click();
    await page.getByTestId(`studio-control-${id}`).fill(String(pos));
    await wait(page, 200);
  }
  await page.getByTestId('studio-step-history').click();
  await page.getByTestId('studio-control-span').fill('408');
  await wait(page, 1500);
  await page.waitForFunction(() => {
    const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? '';
    return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:');
  }, null, { timeout: 600000, polling: 1000 });
  for (const id of ['studio-readout-star', 'studio-readout-sunlight']) console.log(' ', id, '=', (await text(id)).slice(0, 200));
  await page.getByTestId('studio-use').click();
  await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  await page.waitForFunction(() => { const s = window.__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 300000, polling: 1000 });
  await wait(page, 4000);
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await page.getByTestId('view-globe').click();
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
    await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 500 }).catch(() => log('still waiting for the planet'));
    await wait(page, 2500);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
    // (The eye's easing, where the globe has one: until it has settled.)
    await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 500 }).catch(() => log('the eye had not settled'));
    await wait(page, 1500);
  };
  await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo');
  await ready();
  const go = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); const it = page.getByTestId(`globe-preset-${id}`); if (!(await it.count())) { await page.keyboard.press('Escape'); return false; } await it.click(); await wait(page, 2600); await ready(); return true; };
  for (const cam of cameras) {
    const tag = cam === 'none' ? 'today' : cam;
    if (cam !== 'none') {
      await page.getByTestId('globe-open-look').click(); await wait(page, 500);
      await page.getByTestId(`globe-camera-${cam}`).click(); await wait(page, 400);
      await ready();
      await shot(`look-${tag}`);
      await page.getByTestId('globe-open-look').click(); await wait(page, 400);
    }
    for (const [p, n] of [['photo', 'whole'], ['station', 'low-orbit'], ['down', 'down'], ['sun', 'sunrise'], ['night', 'night']]) if (await go(p)) await shot(`${n}-${tag}`);
  }
  console.log('stats', JSON.stringify(await page.evaluate(() => { const v = window.__globe; return v ? { world: v.world().name, R: v.world().R, star: v.world().star, light: v.light?.() } : null; })));
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `${NAME}-FAILED.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ } }
