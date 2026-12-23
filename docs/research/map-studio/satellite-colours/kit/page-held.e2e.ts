// What holds the page (D4015): a kept project's planet on the globe, the page's own thread recorded meanwhile and every
// moment it did not answer for 0.7 s written down. It found a planet's history pictures being coloured on the page.
// Copy it to e2e/_page-held.e2e.ts (never committed there) and run it from the repository's folder, after a build:
//   KEEP=<scratch>/kept11 OUT=<scratch>/held node --disable-warning=ExperimentalWarning e2e/_page-held.e2e.ts
//   python3 -I <this folder>/page_held.py <scratch>/held-round1.cpuprofile [from s] [to s] [a function's name]
// VIEW=terrain records the flat map being opened instead of the globe; TIMES, STAY (ms) how often and how long.
// (Without a graphics card the drawing itself, transferToImageBitmap, is the longest: on a real one it is short.)
import { cpSync, writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';

const PORT = Number(process.env.PORT ?? 4469), h = new Harness(`pageheld${PORT}`, PORT), OUT = process.env.OUT!, FLAT = process.env.VIEW === 'terrain';
cpSync(process.env.KEEP!, h.projects, { recursive: true });
try {
  await h.open();
  const { page } = h;
  page.on('pageerror', (e) => console.log('  [pageerror]', String(e.stack ?? e).slice(0, 600)));
  await page.locator('.project-row').first().dblclick();
  await page.getByTestId('studio-history').click();
  await page.getByTestId('map-canvas').waitFor();
  const planet = () => page.evaluate(() => {
    const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => String(m.name).startsWith('Planet'));
    s.openMap(sp.id);
    s.setFlatView(sp.id, 'terrain');
  });
  if (!FLAT) { await planet(); await page.waitForTimeout(20_000); }
  const cdp = await h.context.newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 2000 });
  await page.evaluate(() => {
    const held: number[][] = (window as any).__held = [];
    let last = performance.now();
    setInterval(() => { const n = performance.now(); if (n - last > 700) held.push([last, n - last]); last = n; }, 100);
  });
  for (let k = 0; k < (FLAT ? 1 : Number(process.env.TIMES ?? 1)); k++) {
    await cdp.send('Profiler.start');
    const at = await page.evaluate(() => performance.now());
    if (FLAT) await planet();
    else {
      await page.evaluate(() => (window as any).__mapmaker.store.chooseView('globe'));
      await page.getByTestId('globe-panel').waitFor({ timeout: 600_000 });
    }
    await page.waitForTimeout(Number(process.env.STAY ?? 80_000));
    const { profile } = await cdp.send('Profiler.stop') as any;
    writeFileSync(`${OUT}-round${k + 1}.cpuprofile`, JSON.stringify(profile));
    const held: number[][] = await page.evaluate(() => (window as any).__held.splice(0));
    console.log(`  round ${k + 1}: the page did not answer: ${held.map(([t, ms]) => `at ${((t - at) / 1000).toFixed(1)} s for ${(ms / 1000).toFixed(1)} s`).join('; ') || 'never'}`);
    if (!FLAT) { await page.evaluate(() => (window as any).__mapmaker.store.chooseView('terrain')); await page.getByTestId('map-canvas').waitFor({ timeout: 600_000 }); }
  }
  await h.finish();
} catch (e) {
  await h.finish(e);
}
