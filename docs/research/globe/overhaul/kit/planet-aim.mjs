// The trial of the aim (D1000): as planet.mjs, in a scratch copy that has kit/trial.diff applied and is built.
// ROOT=<scratch copy> node planet-aim.mjs <out> <port> <name> <preset or -> '<sliders>' '<the trial's settings>'
// The trial's settings (window.__proto): clouds 1, adapt 0..1, glow, subK, nightK, meanK, even. AIR=0, EXPO=<stops>, WIDE=1, GLOW2=<n>, DIM=<stops>.
if (!process.env.ROOT) throw new Error('ROOT: the scratch copy with kit/trial.diff applied and built');
const { startServer, launch, newPage, wait, VIEWPORT } = await import(`${process.env.ROOT}/scripts/ui-shots/lib.mjs`);
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [OUT, PORT, NAME, PRESET, SLIDERS, PROTO] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), `globe-${NAME}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
await page.addInitScript((p) => { window.__proto = p; }, JSON.parse(PROTO || '{"clouds":1,"adapt":1}'));
const shot = async (n) => { await wait(page, 500); await page.screenshot({ path: join(OUT, `${NAME}-${n}.png`) }); log('shot', n); };
const text = async (id) => (await page.getByTestId(id).first().textContent().catch(() => '')) ?? '';
try {
  await page.goto(srv.base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Globe look');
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
  const settled = () => page.waitForFunction(() => {
    const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? '';
    return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:');
  }, null, { timeout: 600000, polling: 1000 });
  await wait(page, 1500);
  await settled();
  log('studio settled');
  for (const id of ['studio-readout-star', 'studio-readout-sunlight', 'studio-readout-temperature', 'studio-readout-year', 'studio-readout-sea', 'studio-readout-seas']) console.log(' ', id, '=', (await text(id)).slice(0, 200));
  await shot('1-studio');
  await page.getByTestId('studio-use').click();
  await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  await page.waitForFunction(() => { const s = window.__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 300000, polling: 1000 });
  await wait(page, 4000);
  await shot('2-map');
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await shot('3-view-menu');
  await page.getByTestId('view-globe').click();
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
    await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 500 }).catch(() => log('still waiting for the planet'));
    await wait(page, 2500);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
    await wait(page, 1500);
  };
  await ready();
  await shot('4-globe-as-map');
  const look = async (id) => { await page.getByTestId('globe-look-quick').selectOption(id); await ready(); };
  const go = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); const it = page.getByTestId(`globe-preset-${id}`); if (!(await it.count())) { await page.keyboard.press('Escape'); return false; } await it.click(); await wait(page, 2600); await ready(); return true; };
  await look('photo');
  const set = async (p) => { await page.evaluate((q) => { Object.assign(window.__proto, q); window.__globe.invalidate(); }, p); await wait(page, 800); await ready(); };
  const back = async (radii) => { await page.evaluate((k) => { const g = window.__globe, v = g.view; g.goTo({ ...v, pos: [v.pos[0] - v.fwd[0] * 6371 * k, v.pos[1] - v.fwd[1] * 6371 * k, v.pos[2] - v.fwd[2] * 6371 * k] }, true); }, radii); await wait(page, 800); await ready(); };
  const canvas = page.locator('.globe-box canvas').first();
  const clean = async (n) => { await wait(page, 400); await canvas.screenshot({ path: join(OUT, `${NAME}-${n}.png`) }); log('shot', n); };
  if (process.env.AIR === '0') { await page.evaluate(() => window.__globe.set({ air: false })); await wait(page, 500); }
  if (process.env.EXPO) { await page.evaluate((e) => window.__globe.set({ exposure: e }), Number(process.env.EXPO)); await wait(page, 500); }
  for (const p of ['photo', 'sun', 'station', 'night']) {
    if (!(await go(p))) continue;
    await clean(`aim-${p}`);
    if (p === 'photo' && process.env.GLOW2) { await set({ glow: Number(process.env.GLOW2) }); await clean('aim-photo-glow2'); await set({ glow: 1 }); }
    if (p === 'sun') { await back(2.5); await clean('aim-sun-back'); await back(6); await clean('aim-sun-far'); }
    if (p === 'night' || (p === 'photo' && process.env.WIDE)) { await back(4); await page.evaluate(() => { const g = window.__globe; g.goTo({ ...g.view, fov: 75 }, true); }); await wait(page, 800); await ready(); await clean(`aim-${p}-wide`); }
    if (p === 'photo' && process.env.DIM) { await page.evaluate((e) => window.__globe.set({ exposure: e }), Number(process.env.DIM)); await wait(page, 800); await ready(); await clean('aim-photo-dim'); await page.evaluate(() => window.__globe.set({ exposure: 0 })); await wait(page, 500); await ready(); }
  }
  console.log('frame', JSON.stringify(await page.evaluate(() => { const g = window.__globe, f = g.frame(800, 450); return { sunR: f.sun.R, E: f.sun.E, L: f.sun.L, heat: f.heat, mean: f.heatMean, sunAng: f.atmosphere.sunAng, exposure: f.exposure, star: g.world().star, h: g.world().heat }; })));
} catch (e) { console.log('FAILED', String(e.message ?? e).split('\n').slice(0, 4).join(' | ')); await page.screenshot({ path: join(OUT, `${NAME}-FAILED.png`) }).catch(() => {}); }
finally { await browser.close(); srv.stop(); }
