// The globe with the satellite colours (Map Studio, D4010): the Earth's map and a simulated planet's, each on the
// globe with the present satellite colours and with the satellite colours, photographed. Copy it to
// e2e/_globe-look.e2e.ts (never committed there) and run it from the repository's folder, after a build:
//   KEEP=<scratch>/kept11 OUT=<scratch>/globe node --disable-warning=ExperimentalWarning e2e/_globe-look.e2e.ts
// KEEP: the project kit/planet-close.e2e.ts kept (an Earth map and a planet with its land in detail).
// WORLDS=earth,planet which of the two; LOOKS=satellite,mapcolour the colour choices; SHOWN=map,photo the globe's looks.
// (The planet's default places are planet 11's.) WAIT=<ms>: so much longer before each picture.
// The globe is drawn by the processor here (no graphics card): each picture takes a minute or more.
import { mkdirSync, existsSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';

const h = new Harness('globelook', Number(process.env.PORT ?? 4468));
const OUT = process.env.OUT ?? join(h.out, 'shots'), KEEP = process.env.KEEP ?? '';
mkdirSync(OUT, { recursive: true });
const WORLDS = (process.env.WORLDS ?? 'earth,planet').split(','), LOOKS = (process.env.LOOKS ?? 'satellite,mapcolour').split(','), SHOWN = (process.env.SHOWN ?? 'map,photo').split(',');
// PLACES='{"earth":[["name",lon,lat,zoom],...],"planet":[...]}': where the globe is looked at (the flat map's place and zoom).
const PLACES: Record<string, Array<[string, number, number, number]>> = process.env.PLACES ? JSON.parse(process.env.PLACES) : { earth: [['far', 20, 10, 0.8], ['near', 85, 30, 3]], planet: [['far', -45, 0, 0.8], ['near', -81.5, -22.5, 3]] };
if (!KEEP || !existsSync(join(KEEP, 'done'))) throw new Error('KEEP: the folder of a project kept by kit/planet-close.e2e.ts');
cpSync(KEEP, h.projects, { recursive: true });

try {
  await h.open();
  const { page } = h;
  page.on('pageerror', (e) => console.log('  [pageerror]', String(e.stack ?? e).slice(0, 600)));
  await h.step('The kept project opened', async () => {
    await page.locator('.project-row').first().dblclick();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
  });
  const sharp = async () => {
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => {
      const p = document.querySelector('[data-testid=globe-panel]') as HTMLElement | null, g = (window as any).__globe;
      return p?.dataset.ready === 'yes' && p?.dataset.kind === 'sharp' && (g?.settled?.() ?? true) && !document.querySelector('[data-testid=globe-invented-wait]');
    }, undefined, { timeout: 1_800_000, polling: 1000 });
    await page.waitForTimeout(2500);
  };
  await h.step('The map at the user\'s size', async () => {
    for (let k = 0; k < 4; k++) {
      const c = (await page.getByTestId('map-canvas').boundingBox())!, vp = page.viewportSize()!;
      if (Math.round(c.width) === 1916 && Math.round(c.height) === 1118) break;
      await page.setViewportSize({ width: vp.width + 1916 - Math.round(c.width), height: vp.height + 1118 - Math.round(c.height) });
      await page.waitForTimeout(500);
    }
  });
  for (const world of WORLDS) await h.step(`The globe: ${world}`, async () => {
    // The map open: the Earth's, or the planet's; its terrain view with each colour choice.
    await page.evaluate((planet) => {
      const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => String(m.name).startsWith('Planet') === planet);
      s.openMap(sp.id);
      s.setFlatView(sp.id, 'terrain');
    }, world === 'planet');
    // (The planet's land in detail is read from the project: the globe waits for it.)
    await page.waitForTimeout(world === 'planet' ? 20_000 : 1000);
    // The globe opened once and left again, unphotographed: its first opening on a map goes to its own view, and it
    // shows the map it showed before for a while (half a minute here) before the new one's picture is laid.
    await page.evaluate(() => (window as any).__mapmaker.store.chooseView('globe'));
    await page.getByTestId('globe-panel').waitFor({ timeout: 600_000 });
    await sharp();
    await page.waitForTimeout(60_000);
    await page.evaluate(() => (window as any).__mapmaker.store.chooseView('terrain'));
    // (Drawn by the processor, the globe's own drawing of the map can hold the page for half a minute.)
    await page.getByTestId('map-canvas').waitFor({ timeout: 600_000 });
    for (const look of LOOKS) for (const [name, lon, lat, zoom] of PLACES[world]) {
      // The colour choice and the place on the flat map: the globe opens over the place the map showed.
      await page.evaluate(([look, lon, lat, zoom]) => {
        const m = (window as any).__mapmaker, s = m.store;
        s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette: look, colours: true, relief: true, photo: false }));
        s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 });
      }, [look, lon, lat, zoom] as const);
      await page.waitForTimeout(1000);
      await page.evaluate(() => (window as any).__mapmaker.store.chooseView('globe'));
      await page.getByTestId('globe-panel').waitFor({ timeout: 600_000 });
      for (const shown of SHOWN) {
        const t0 = Date.now();
        await page.getByTestId('globe-look-quick').selectOption(shown);
        // (The photograph is lit by the sun: seen from its day side, wherever the place lies.)
        if (shown === 'photo') await page.evaluate(() => (window as any).__globe?.goToPreset?.('photo', true));
        await sharp();
        if (process.env.WAIT) await page.waitForTimeout(Number(process.env.WAIT));
        await page.getByTestId('globe-canvas').screenshot({ path: join(OUT, `${world}-${name}-${look}-${shown}.png`) });
        console.log(`  ${world}-${name}-${look}-${shown} after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      }
      await page.evaluate(() => (window as any).__mapmaker.store.chooseView('terrain'));
      await page.getByTestId('map-canvas').waitFor({ timeout: 600_000 });
    }
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
