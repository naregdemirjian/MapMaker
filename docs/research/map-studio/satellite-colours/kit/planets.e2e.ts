// A quick planet and a simulated planet in the app, each in the present satellite colours and in the new choice, from
// afar and at middle distance (Map Studio, D4005). Copy it to e2e/_planets.e2e.ts (never committed there) and run it
// from the repository's folder, after a build:  NOW_OUT=<scratch folder>/planet node --disable-warning=ExperimentalWarning e2e/_planets.e2e.ts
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
  page.on('console', (m) => { if (m.type() === 'error' || m.text().includes('MC:')) console.log('  [page]', m.text().slice(0, 300)); });
  page.on('pageerror', (e) => console.log('  [pageerror]', String(e.stack ?? e).slice(0, 600)));
  const shoot = async (tag: string, views: Array<[string, number, number, number]>) => {
    for (const look of ['satellite', 'mapcolour']) {
      await page.evaluate((look) => {
        const m = (window as any).__mapmaker, s = m.store, id = s.spaceId;
        s.setFlatView(id, 'terrain');
        s.execute((w: any) => m.bench.commands.setWorldTerrain(w, id, { palette: look, photo: false }));
      }, look);
      await page.waitForTimeout(1500);
      for (const [name, lon, lat, zoom] of views) {
        await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoom]);
        let last = '', still = 0;
        for (let t = 0; t < 200 && still < 8; t++) {
          await page.waitForTimeout(700);
          const now = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.stringify(s.renderer.lastTerrain); });
          if (now === last) still++; else { still = 0; last = now; }
        }
        await page.waitForTimeout(1500);
        await canvas.screenshot({ path: join(OUT, `${tag}-${look}-${name}.png`) });
        console.log(`  ${tag}-${look}-${name}: ${last.slice(0, 160)}`);
      }
    }
  };
  if (process.env.PLANET_QUICK !== '0') await h.step('A quick planet', async () => {
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const id = s.execute((w: any) => m.bench.commands.createPlanet(w, 'Quick', 6371, { seed: 7, preset: 'earthlike', sea: 0.68, continents: 5, mountains: 1, roughness: 0.5, ice: 0.15 }));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await page.waitForTimeout(4000);
    await shoot('quick', [['world', 10, 15, 0], ['mid', 20, 30, 2.5]]);
  });
  if (process.env.PLANET_SIM !== '0') await h.step('A simulated planet', async () => {
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 11);
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Sim', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    const t0 = Date.now();
    await page.getByTestId('relief-make').waitFor({ timeout: 3_600_000 });
    console.log(`history ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await shoot('sim', [['world', 10, 15, 0], ['mid', 20, 30, 2.5]]);
  });
  // (D4016) Other kinds of worlds, by their presets' names: PRESETS=lava,airless,scorched,hothouse
  // (D4019: earthlike@0.8 at another distance from its star)
  for (const preset of (process.env.PRESETS ?? '').split(',').filter(Boolean)) await h.step(`A simulated planet: ${preset}`, async () => {
    await page.evaluate((preset) => {
      const m = (window as any).__mapmaker, s = m.store;
      // (D4024: first-dry:earthlike, a planet of the first calculation given no water; looked at after a fixed wait.)
      const [kind0, au] = preset.split('@'), first = kind0.startsWith('first-dry:'), kind = kind0.replace('first-dry:', '');
      let d = m.bench.planet.newDefinition(kind, 11);
      if (first) { d = m.bench.planet.definitionFromPreset(kind, 11); d = { ...d, water: { ...d.water, oceanFraction: 0 } }; }
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, preset, au ? { ...d, orbit: { ...d.orbit, semiMajorAu: Number(au) } } : d));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, preset);
    if (preset.startsWith('first-dry:')) await page.waitForTimeout(150_000);
    else await page.getByTestId('relief-make').waitFor({ timeout: 3_600_000 });
    await shoot(preset, [['world', 10, 15, 0]]);
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
