// What a simulated planet's map shows before its colours are there (Map Studio, D4018): on changing between the app's
// own look and the satellite colours, every drawing noted; and on opening its project, with a picture of the first
// land shown. Copy it to e2e/_opening.e2e.ts (never committed there) and run it from the repository's folder, after a
// build (PRESET=earthlike@0.8: at another distance from its star, D4019; LAST=satellite: opened in the app's own look):
//   PRESET=inactive OUT=<scratch folder>/opening node --disable-warning=ExperimentalWarning e2e/_opening.e2e.ts
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';
const h = new Harness('opening' + (process.env.PORT ?? ''), Number(process.env.PORT ?? 4486)), OUT = process.env.OUT!, PRESET = process.env.PRESET ?? 'inactive';
mkdirSync(OUT, { recursive: true });
try {
  await h.open();
  const { page } = h;
  await h.step('A project and the planet', async () => {
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Opening'); await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check(); await page.getByTestId('new-map-create').click(); await page.getByTestId('studio-history').click(); await page.getByTestId('map-canvas').waitFor();
    await page.evaluate((preset) => {
      const m = (window as any).__mapmaker, s = m.store, [kind, au] = preset.split('@'), d = m.bench.planet.newDefinition(kind, 11);
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Planet', au ? { ...d, orbit: { ...d.orbit, semiMajorAu: Number(au) } } : d));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, PRESET);
    await page.getByTestId('relief-make').waitFor({ timeout: 3_600_000 });
    await page.waitForTimeout(6000);
  });
  const look = (palette: string) => page.evaluate((palette) => { const m = (window as any).__mapmaker, s = m.store; s.setFlatView(s.spaceId, 'terrain'); s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette, photo: false })); }, palette);
  // (Nothing asked of the page meanwhile: the drawings the map itself makes, and whether a look's colours are on them.)
  const drawings = (ms: number) => page.evaluate(async (ms) => {
    const s = (window as any).__mapmaker.store, t0 = performance.now(), out: string[] = []; let last: any = null;
    while (performance.now() - t0 < ms) { const L = s.renderer?.lastTerrain; if (L !== last) { out.push(`${Math.round(performance.now() - t0)} ms cover ${L?.cover}`); last = L; } await new Promise((r) => setTimeout(r, 20)); }
    return out.join('; ');
  }, ms);
  await h.step('One look after the other', async () => { for (const p of ['satellite', 'mapcolour', 'satellite']) { await look(p); console.log(`  ${p}: ${await drawings(5000)}`); } await look(process.env.LAST ?? 'mapcolour'); });
  await h.step('The project opened again', async () => {
    await h.saved(); await page.reload(); await page.locator('.project-row').first().dblclick(); await page.getByTestId('studio-history').click(); await page.getByTestId('map-canvas').waitFor();
    const t0 = Date.now(), T: string[] = []; let last = '', shot = false;
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.openMap(s.world.all('map_space').find((m: any) => m.name === 'Planet').id); });
    while (Date.now() - t0 < 120_000) {
      const now = await page.evaluate(() => /Working out|Simulating/.test(document.body.innerText) ? 'its history read' : `land, cover ${(window as any).__mapmaker.store.renderer?.lastTerrain?.cover}`);
      if (now !== last) { T.push(`${Date.now() - t0} ms: ${now}`); last = now; }
      if (now === 'land, cover false' && !shot) { shot = true; await page.getByTestId('map-canvas').screenshot({ path: join(OUT, `${PRESET}-opening.png`) }); }
      if (now === 'land, cover true') break;
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(1500); await page.getByTestId('map-canvas').screenshot({ path: join(OUT, `${PRESET}-there.png`) });
    console.log(`  opened: ${T.join('; ')}`);
  });
  await h.finish();
} catch (e) { await h.finish(e); }
