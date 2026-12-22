// The Earth's Terrain view as it is drawn, at the user's map size (1,916 x 1,118), at fixed places and zooms, in each
// colour choice: 'terrain' (a map without a kept look), 'cover' (the older colour choice: Satellite, photographs off),
// 'photo' (Satellite with photographs), or any other name in the Colours list. Copy it to e2e/_now.e2e.ts (never
// committed there) and run it from the repository's folder, after a build:
//   NOW_OUT=<scratch folder>/now NOW_LOOKS=terrain,cover,photo MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_now.e2e.ts
// (4 minutes; the finer heights and photographs are downloaded, and stay in .tmp/now-projects for the sketches.)
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';

const h = new Harness('now', Number(process.env.PORT ?? 4455));
const OUT = process.env.NOW_OUT ?? '/tmp/now';
mkdirSync(OUT, { recursive: true });
const LOOKS = (process.env.NOW_LOOKS ?? 'terrain,cover,photo').split(',');
const VIEWS: Array<[string, number, number, number]> = process.env.NOW_VIEWS ? JSON.parse(process.env.NOW_VIEWS) : [
  ['world', 10, 15, 0],
  ['africa-europe', 15, 22, 1.6],
  ['asia', 90, 35, 2],
  ['south-america', -62, -18, 2],
  ['nile', 31.5, 27.5, 4.5],
  ['alps', 10.5, 46.3, 5],
  ['himalaya', 85, 28.5, 5],
  ['alps-close', 7.9, 46.0, 8],
];

try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Now');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
  });
  await h.step('The map at the user\'s size', async () => {
    for (let k = 0; k < 4; k++) {
      const c = (await page.getByTestId('map-canvas').boundingBox())!, vp = page.viewportSize()!;
      if (Math.round(c.width) === 1916 && Math.round(c.height) === 1118) break;
      await page.setViewportSize({ width: vp.width + 1916 - Math.round(c.width), height: vp.height + 1118 - Math.round(c.height) });
      await page.waitForTimeout(500);
    }
    const c = (await page.getByTestId('map-canvas').boundingBox())!;
    console.log(`canvas ${Math.round(c.width)} x ${Math.round(c.height)}`);
  });
  const canvas = page.getByTestId('map-canvas');
  const meta: Record<string, unknown> = {};
  for (const look of LOOKS) {
    await h.step(`The look "${look}"`, async () => {
      await page.evaluate((look) => {
        const m = (window as any).__mapmaker, s = m.store, id = s.spaceId;
        s.setFlatView(id, 'terrain');
        if (look === 'terrain') return;
        s.execute((w: any) => m.bench.commands.setWorldTerrain(w, id, look === 'cover' ? { palette: 'satellite', photo: false } : look === 'photo' ? { palette: 'satellite', photo: true } : { palette: look }));
      }, look);
      await page.waitForTimeout(1500);
      for (const [name, lon, lat, zoom] of VIEWS) {
        await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoom]);
        // (Wait until what the map drew, its finer heights and photographs, has stood still for a while.)
        let last = '', still = 0, rested = Date.now();
        const t0 = Date.now();
        for (let t = 0; t < 120 && still < 6; t++) {
          await page.waitForTimeout(700);
          const now = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.stringify(s.renderer.lastTerrain); });
          if (now === last) still++; else { still = 0; last = now; rested = Date.now(); }
        }
        // (NOW_TIMES=1: how long the place took to stand still, to the last change seen.)
        if (process.env.NOW_TIMES) console.log(`  ${look}-${name}: at rest after ${((rested - t0) / 1000).toFixed(1)} s`);
        await page.waitForTimeout(1200);
        await canvas.screenshot({ path: join(OUT, `${look}-${name}.png`) });
        meta[`${look}-${name}`] = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return { camera: s.camera, drawn: s.renderer.lastTerrain }; });
        console.log(`  ${look}-${name}: ${JSON.stringify((meta[`${look}-${name}`] as any).drawn).slice(0, 200)}`);
      }
    });
  }
  writeFileSync(join(OUT, 'views.json'), JSON.stringify(meta, null, 1));
  await h.finish();
} catch (e) {
  await h.finish(e);
}
