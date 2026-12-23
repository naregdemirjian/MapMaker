// The trial of step 3's clouds, in a throwaway copy with trial.diff applied and built (ROOT: its folder): a planet made
// as the kit makes it, its climate read out, weather made from it (planet.py), laid on it as clouds; photographed with
// and without, in "Photo" and "Your map"; or, with `time`, timed three times over, with and without.
//   ROOT=<copy> node trial-planet.mjs <out> <port> <preset> [time]
// FULL=1: with the drawing of the whole design; REUSE=1: with the weather made by the run before; WIDE: its width (2048).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const APP = resolve(process.env.ROOT ?? '.'), HERE = dirname(fileURLToPath(import.meta.url));
const { startServer, launch, newPage, wait, VIEWPORT } = await import(`${APP}/scripts/ui-shots/lib.mjs`);
const [OUT, PORT, PRESET, TIME] = process.argv.slice(2).map((v, i) => (i ? v : resolve(v))), FULL = !!process.env.FULL, tag = FULL ? 'full' : 'plain';
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s] ${PRESET} ${tag}`, ...a);
const srv = await startServer(Number(PORT), `trial-${PRESET}-${tag}`), browser = await launch(), page = await newPage(browser, VIEWPORT);
if (FULL) await page.addInitScript(() => { window.__FULL = true; });
page.on('pageerror', (e) => log('pageerror', String(e).slice(0, 400)));
await page.route('**/trial-*.webp', (r) => r.fulfill({ path: `${OUT}/trial-${PRESET}.webp`, contentType: 'image/webp' }));
page.on('console', (m) => { if (m.type() === 'error') log('console', m.text().slice(0, 300)); });
const shot = async (n) => { await wait(page, 400); await page.getByTestId('globe-panel').screenshot({ path: join(OUT, `${PRESET}-${n}-${tag}.png`) }); log('shot', n); };
try {
  await page.goto(srv.base); await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Trial'); await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 }); await page.getByTestId('new-map-newplanet').check(); await page.getByTestId('new-map-sim').check();
  await page.getByTestId('new-map-name').fill(PRESET); await page.getByTestId('new-map-create').click();
  await page.getByTestId('planet-studio').waitFor(); await page.getByTestId('studio-step-interior').click(); await page.getByTestId('studio-seed').fill('7');
  await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${PRESET}`).click();
  await page.getByTestId('studio-step-history').click(); await page.getByTestId('studio-control-span').fill('408'); await wait(page, 1500);
  await page.waitForFunction(() => { const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? ''; return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:'); }, null, { timeout: 600000, polling: 1000 });
  await page.getByTestId('studio-use').click(); await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  await page.waitForFunction(() => { const s = window.__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 300000, polling: 1000 });
  await wait(page, 4000);
  const file = `${OUT}/trial-${PRESET}.webp`;
  const climate = await page.evaluate(() => window.__climate());
  writeFileSync(`${OUT}/${PRESET}.json`, JSON.stringify(climate)); log('climate read: level', climate.level);
  if (!process.env.REUSE) log(execFileSync('python3', [join(HERE, 'planet.py'), `${OUT}/${PRESET}.json`, file, '3', '0', process.env.WIDE ?? '2048'], { encoding: 'utf8', maxBuffer: 1e8 }).trim());
  await page.getByTestId('view-button').click(); await wait(page, 300); await page.getByTestId('view-globe').click();
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 300 });
    await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 300 }).catch(() => log('still waiting for the planet'));
    await wait(page, 1500);
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 300 });
    await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 300 }).catch(() => {});
    await wait(page, 800);
  };
  await ready();
  const look = async (v) => { await page.getByTestId('globe-look-quick').selectOption(v); await ready(); };
  await look('photo');
  await page.getByTestId('globe-clock-open').click(); await page.getByTestId('globe-time-of-day').fill('720'); await wait(page, 300); await page.getByTestId('globe-clock-close').click(); await ready();
  const go = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); await page.getByTestId(`globe-preset-${id}`).click(); await wait(page, 300); await ready(); };
  const clouds = async (name) => page.evaluate(async (f) => {
    const v = window.__globe, r = v.renderer;
    if (!f) { r.drop('clouds:trial'); v.touch(); return; }
    const b = await createImageBitmap(await (await fetch(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), up = r.uploadSlices('clouds:trial', b, 'r');
    while (!(await up())); v.touch();
  }, name);
  const timed = async (what) => { const rows = await page.evaluate(() => window.__globe.speedTest([[1208, 927]], 6)); log('timed', what, rows.map((x) => `${x.view}: quick ${x.quickMs.toFixed(0)}, sharp ${x.sharpMs.toFixed(0)}`).join(' | ')); await ready(); };
  await go('photo');
  if (TIME) { for (let i = 0; i < 3; i++) { if (!FULL) { await clouds(null); await ready(); await timed('no clouds'); } await clouds(`data/globe/trial-${PRESET}.webp`); await ready(); await timed('clouds'); } }
  else { await shot('whole-none'); await look('map'); await shot('whole-map'); await look('photo'); await go('photo'); }
  if (!TIME) {
    await clouds(`data/globe/trial-${PRESET}.webp`); await ready();
    await shot('whole-clouds'); for (const [p, n] of [['station', 'low'], ['down', 'down'], ['sun', 'sunrise']]) { await go(p); await shot(`${n}-clouds`); } }
} catch (e) { log('FAILED', String(e?.message ?? e).slice(0, 500)); await page.screenshot({ path: join(OUT, `${PRESET}-FAILED.png`) }).catch(() => {}); }
finally { await browser.close(); try { srv.stop(); } catch { /* (its folder still being written) */ } process.exit(0); }
