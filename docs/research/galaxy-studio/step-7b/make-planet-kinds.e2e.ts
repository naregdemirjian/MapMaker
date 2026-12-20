// The Planet Studio's small pictures of its kinds (planets-44, D913): each kind worked out once in the app, from an
// Earth-like planet of seed 4 with a 100-million-year history, its picture made 192 x 96 (then saved as JPEG in
// data/planet-kinds/). Run on a build: KINDS_OUT=<folder> node docs/research/galaxy-studio/step-7b/make-planet-kinds.e2e.ts
import { writeFileSync, mkdirSync } from 'node:fs';
import { Harness } from '../../../../e2e/harness.ts';
process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('_kinds', 4471);
const OUT = process.env.KINDS_OUT!;
const KINDS = ['earthlike', 'ice-age', 'frozen', 'desert', 'ocean', 'tidally-locked', 'hothouse', 'scorched', 'lava', 'inactive', 'airless', 'supercontinent', 'young-volcanic', 'high-tectonic', 'super-earth'];
async function main(): Promise<void> {
  await h.open();
  const { page } = h;
  page.setDefaultTimeout(600000);
  mkdirSync(OUT, { recursive: true });
  await h.step('kinds', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Kinds');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Kinds Prime', def));
      s.set({ spaceId: id, dialog: null, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    const redrawn = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 900_000 });
    await redrawn('');
    await h.screenshot('first');
    for (const k of KINDS) {
      const t0 = Date.now();
      const was = await drawnNow();
      if (k !== 'earthlike') { await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${k}`).click(); await redrawn(was); }
      await page.waitForTimeout(1500);
      const url = await page.evaluate(() => { const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement; const o = document.createElement('canvas'); o.width = 192; o.height = 96; const x = o.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, 192, 96); return [o.toDataURL('image/png'), c.width, c.height] as const; });
      writeFileSync(`${OUT}/${k}.png`, Buffer.from(url[0].split(',')[1], 'base64'));
      console.log(`${k}: ${(Date.now() - t0) / 1000}s (${url[1]}x${url[2]})`);
      await h.screenshot(k);
    }
  });
}
main().then(() => h.finish(), (e) => h.finish(e));
