// The plain map (and the globe) at fixed places, at the user's map size. Copy it to e2e/_plain.e2e.ts (never committed there) and run it
// from the repository's folder, after a build:
//   NOW_OUT=<scratch folder>/plain NOW_VIEWS="$(cat docs/research/earth-edges/kit/views.json)" NOW_GLOBE='[["south",0,-80,6500]]' node --disable-warning=ExperimentalWarning e2e/_plain.e2e.ts
// (NOW_GLOBE: name, longitude, latitude, kilometres over it. 5 seconds a place; the globe 15.)
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';
const h = new Harness('plain', Number(process.env.PORT ?? 4456)), OUT = process.env.NOW_OUT!; mkdirSync(OUT, { recursive: true });
const VIEWS: Array<[string, number, number, number]> = JSON.parse(process.env.NOW_VIEWS!), GLOBE: Array<[string, number, number, number]> = JSON.parse(process.env.NOW_GLOBE ?? '[]');
try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Plain'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check(); await page.getByTestId('new-map-create').click(); await page.getByTestId('studio-history').click(); await page.getByTestId('map-canvas').waitFor();
  });
  await h.step('The user\'s size', async () => {
    for (let k = 0; k < 4; k++) { const c = (await page.getByTestId('map-canvas').boundingBox())!, vp = page.viewportSize()!; if (Math.round(c.width) === 1916 && Math.round(c.height) === 1118) break; await page.setViewportSize({ width: vp.width + 1916 - Math.round(c.width), height: vp.height + 1118 - Math.round(c.height) }); await page.waitForTimeout(500); }
  });
  await h.step('The plain map', async () => {
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setFlatView(s.spaceId, 'map'); });
    for (const [name, lon, lat, zoom] of VIEWS) {
      await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoom]);
      await page.waitForTimeout(4000); await page.getByTestId('map-canvas').screenshot({ path: join(OUT, `plain-${name}.png`) }); console.log('  ' + name);
    }
  });
  if (GLOBE.length) await h.step('The globe', async () => {
    await page.evaluate(() => (window as any).__mapmaker.store.chooseView('globe'));
    await page.waitForFunction(() => document.querySelector('[data-testid=globe-panel]')?.getAttribute('data-ready') === 'yes', null, { timeout: 240000 });
    for (const [name, lon, lat, km] of GLOBE) {
      await page.evaluate(async ([lon, lat, km]) => { const A = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe; g.set({ clouds: false, camera: 'true' }); g.goTo(A.overPlace(lon, lat, km, 0, -90, 58), true); }, [lon, lat, km] as const);
      await page.waitForTimeout(6000); await page.getByTestId('globe-canvas').screenshot({ path: join(OUT, `globe-${name}.png`) }); console.log('  globe ' + name);
    }
  });
  await h.finish();
} catch (e) { await h.finish(e); }
