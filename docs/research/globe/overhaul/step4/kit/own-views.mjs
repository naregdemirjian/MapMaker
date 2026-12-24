// The sky behind an invented planet (step 4's pictures): a simulated planet made in the Planet Studio (as
// ../../kit/planet-views.mjs makes one), seen whole and from its night side, then its sky alone: the band's middle,
// and the part of the sky where the real Earth's sky has Orion (an invented world's bright stars are invented).
//   node own-views.mjs <out> <port> [camera]        (camera: eye, true or visible; left out: eye)
import { startServer, launch, newPage, wait, VIEWPORT } from '../../../../../../scripts/ui-shots/lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [OUT, PORT, CAMERA = 'eye'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s]`, ...a);
const srv = await startServer(Number(PORT), 'globe-sky-own'), browser = await launch(), page = await newPage(browser, VIEWPORT);
page.on('pageerror', (e) => log('pageerror', String(e).slice(0, 400)));
const shot = async (n) => { await wait(page, 500); await page.getByTestId('globe-canvas').screenshot({ path: join(OUT, `sky-own-${n}-${CAMERA}.png`) }); log('shot', n); };
const ready = async () => {
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.ready === 'yes', null, { timeout: 600000, polling: 500 });
  await page.waitForFunction(() => !document.querySelector('[data-testid=globe-invented-wait]'), null, { timeout: 600000, polling: 500 }).catch(() => log('still waiting for the planet'));
  await wait(page, 2500);
  await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.dataset.kind === 'sharp', null, { timeout: 600000, polling: 500 });
  await page.waitForFunction(() => window.__globe?.settled?.() ?? true, null, { timeout: 120000, polling: 500 }).catch(() => log('the eye had not settled'));
  await wait(page, 1500);
};
const RAD = Math.PI / 180;
const dirOf = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
// A view of the sky alone, by a direction in the sky's own axes: the planet behind the camera. (The scene's axes are
// the sky's; the view's own are found from the frame's camera, as planet-views.mjs does for the star.)
const sky = async (fwd, up, fov) => {
  await page.evaluate(({ fwd, up, fov }) => {
    const g = window.__globe, v = g.view, f = g.frame(1280, 936), cw = f.camera;
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const mul = (a, k) => a.map((x) => x * k), add = (a, b) => a.map((x, i) => x + b[i]), norm = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
    const hand = dot(cross(cw.fwd, cw.up), cw.right) > 0 ? 1 : -1;
    const fv = norm(v.fwd), uv = norm(add(v.up, mul(fv, -dot(v.up, fv)))), rv = mul(cross(fv, uv), hand);
    const own = (s) => norm(add(add(mul(rv, dot(s, cw.right)), mul(uv, dot(s, cw.up))), mul(fv, dot(s, cw.fwd))));
    const d = own(fwd), u0 = own(up), u = norm(add(u0, mul(d, -dot(u0, d))));
    g.goTo({ pos: mul(d, 26371), fwd: d, up: u, fov }, true);
  }, { fwd, up, fov });
  await ready();
};
try {
  await page.goto(srv.base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill('Globe sky');
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-newplanet').waitFor({ timeout: 60000 });
  await page.getByTestId('new-map-newplanet').check();
  await page.getByTestId('new-map-sim').check();
  await page.getByTestId('new-map-name').fill('Own');
  await page.getByTestId('new-map-create').click();
  await page.getByTestId('planet-studio').waitFor();
  await page.getByTestId('studio-step-interior').click();
  await page.getByTestId('studio-seed').fill('7');
  await page.getByTestId('studio-step-history').click();
  await page.getByTestId('studio-control-span').fill('408');
  await wait(page, 1500);
  await page.waitForFunction(() => {
    const d = document.querySelector('[data-testid=studio-canvas]')?.dataset.drawn ?? '';
    return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:');
  }, null, { timeout: 600000, polling: 1000 });
  await page.getByTestId('studio-use').click();
  await page.getByTestId('planet-studio').waitFor({ state: 'detached', timeout: 120000 });
  await page.waitForFunction(() => { const s = window.__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 300000, polling: 1000 });
  await wait(page, 4000);
  log('the planet is made');
  await page.getByTestId('view-button').click();
  await wait(page, 300);
  await page.getByTestId('view-globe').click();
  await ready();
  await page.getByTestId('globe-look-quick').selectOption('photo');
  await ready();
  await page.getByTestId('globe-clock-open').click();
  await page.getByTestId('globe-time-of-day').fill('720');
  await wait(page, 300);
  await page.getByTestId('globe-clock-close').click();
  await ready();
  await page.getByTestId('globe-open-look').click(); await wait(page, 500);
  await page.getByTestId(`globe-camera-${CAMERA}`).click(); await wait(page, 400);
  await page.getByTestId('globe-open-look').click(); await wait(page, 400);
  await ready();
  const go = async (id) => { await page.getByTestId('globe-go-to').click(); await wait(page, 200); const it = page.getByTestId(`globe-preset-${id}`); if (!(await it.count())) { await page.keyboard.press('Escape'); return false; } await it.click(); await wait(page, 300); await ready(); return true; };
  if (await go('photo')) await shot('whole');
  if (await go('night')) await shot('night');
  const GX = dirOf(266.40499, -28.93617), GZ = dirOf(192.85948, 27.12825);
  await sky(GX, GZ, 58); await shot('middle');
  await sky(dirOf(83.8, 0), [0, 0, 1], 40); await shot('orion');
} catch (e) { log('FAILED', String(e).slice(0, 600)); process.exitCode = 1; }
await browser.close(); try { srv.stop(); } catch { /* the server may still be writing */ }
