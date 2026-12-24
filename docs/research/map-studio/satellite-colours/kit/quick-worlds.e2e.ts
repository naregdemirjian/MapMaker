// Quick worlds (moon, gas giant, ice) on their flat maps: the map view and the terrain in the satellite colours.
// (Map Studio, D4023, D4024.) Copy it to e2e/_quick-worlds.e2e.ts (never committed there):  OUT=<scratch folder>/quick node --disable-warning=ExperimentalWarning e2e/_quick-worlds.e2e.ts
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';
const h = new Harness('quick-worlds', Number(process.env.PORT ?? 4461));
const OUT = process.env.OUT ?? '/tmp/quick'; mkdirSync(OUT, { recursive: true });
const WORLDS = (process.env.WORLDS ?? 'moon,gas,ice').split(',');
try {
  await h.open();
  const { page } = h;
  await h.step('A project', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Quick');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    for (let k = 0; k < 4; k++) {
      const c = (await page.getByTestId('map-canvas').boundingBox())!, vp = page.viewportSize()!;
      if (Math.round(c.width) === 1916 && Math.round(c.height) === 1118) break;
      await page.setViewportSize({ width: vp.width + 1916 - Math.round(c.width), height: vp.height + 1118 - Math.round(c.height) });
      await page.waitForTimeout(500);
    }
  });
  const canvas = page.getByTestId('map-canvas');
  page.on('pageerror', (e) => console.log('  [pageerror]', String(e.stack ?? e).slice(0, 600)));
  for (const preset of WORLDS) await h.step(`A quick world: ${preset}`, async () => {
    await page.evaluate((preset) => {
      const m = (window as any).__mapmaker, s = m.store, P = m.bench.planetPresets?.[preset];
      const id = s.execute((w: any) => m.bench.commands.createPlanet(w, preset, 6371, { seed: 7, preset }));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, preset);
    await page.waitForTimeout(5000);
    const looks: Array<[string, string, any]> = [['map', 'map', null], ['own', 'terrain', null], ['mapcolour', 'terrain', { palette: 'mapcolour', photo: false }]];
    for (const [tag, view, terrain] of looks) {
      await page.evaluate(([view, terrain]) => {
        const m = (window as any).__mapmaker, s = m.store, id = s.spaceId;
        s.setFlatView(id, view);
        if (terrain) s.execute((w: any) => m.bench.commands.setWorldTerrain(w, id, terrain));
      }, [view, terrain] as [string, any]);
      for (const [name, lon, lat, zoom] of [['world', 0, 0, 0], ['mid', 20, 20, 2.5]] as Array<[string, number, number, number]>) {
        await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoom]);
        await page.waitForTimeout(9000);
        await canvas.screenshot({ path: join(OUT, `${preset}-${tag}-${name}.png`) });
        console.log(`  ${preset}-${tag}-${name}`);
      }
    }
  });
  await h.finish();
} catch (e) { await h.finish(e); }
