// The app itself timed making a planet's land in detail (not committed): Standard, its ground, then High and its
// ground, with what the note says and how far along each part is, every second.
import { writeFileSync } from 'node:fs';
import { Harness } from './harness.ts';
const h = new Harness('speed', Number(process.env.PORT ?? 4397));
const OUT = process.env.SPEED_OUT ?? '/tmp/speed.json', SEED = Number(process.env.SEED ?? 4), ONLY = process.env.ONLY ?? '';
try {
  await h.open();
  const { page } = h;
  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Speed Test');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
  });
  await h.step('A planet: its land in detail timed', async () => {
    const t00 = Date.now();
    await page.evaluate((seed) => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', seed);
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Aster', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, SEED);
    await h.saved();
    await page.getByTestId('relief-make').waitFor({ timeout: 900_000 });
    const log: Array<Record<string, unknown>> = [], mark = (what: string, t0: number) => { const e = { what, seconds: (Date.now() - t0) / 1000 }; log.push(e); console.log(`${what}: ${e.seconds.toFixed(0)} s`); };
    mark('the planet made (history, climate), until the button shows', t00);
    console.log('threads', await page.evaluate(() => navigator.hardwareConcurrency), 'memory shared with workers:', await page.evaluate(() => (globalThis as any).crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'));
    const state = () => page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return { relief: s.reliefProgress as number | null, ground: s.groundProgress as number | null, cover: c ? String(c.key).slice(0, 40) : '', note: (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').slice(0, 60) }; });
    // (One making followed to its end: the relief's parts by how far along it says it is, then its ground.)
    const follow = async (name: string, t0: number, high: boolean) => {
      const cuts: Array<[number, string]> = [];
      let k = 0, last = t0, sawGround = false, groundT0 = 0;
      for (;;) {
        const s = await state(), now = Date.now();
        while (k < cuts.length && s.relief !== null && s.relief >= cuts[k][0] - 1e-9) { log.push({ what: `${name}: ${cuts[k][1]}`, seconds: (now - last) / 1000 }); console.log(`  ${name}: ${cuts[k][1]}: ${((now - last) / 1000).toFixed(0)} s`); last = now; k++; }
        if (s.relief !== null) k = 1;
        if (s.relief === null && k > 0 && !groundT0) { mark(`${name}: the relief in all`, t0); groundT0 = now; }
        if (s.ground !== null) sawGround = true;
        if (groundT0 && s.cover.startsWith('ground:') && s.ground === null && (sawGround || now - groundT0 > 5000) && s.note.includes(high ? 'High' : 'detail')) { log.push({ what: `${name}: its ground (lakes, colours, pictures)`, seconds: (now - groundT0) / 1000 }); console.log(`  ${name}: ground: ${((now - groundT0) / 1000).toFixed(0)} s`); mark(`${name}: until the map shows it`, t0); console.log('  ' + await page.evaluate(() => { const m = (window as any).__mapmaker; return localStorage.getItem('mapmaker.reliefLast') + ' pace ' + localStorage.getItem('mapmaker.reliefPace'); })); console.log('  note: ' + await page.evaluate(() => document.querySelector('[data-testid=relief-ready]')?.getAttribute('title')?.split('history.')[1] ?? '')); return; }
        await page.waitForTimeout(1000);
      }
    };
    if (ONLY !== 'high') { const t0 = Date.now(); await page.getByTestId('relief-make').click(); await follow('Standard', t0, false); }
    if (ONLY !== 'standard') {
      await page.getByTestId('relief-finer').waitFor({ timeout: 60_000 });
      const t0 = Date.now(); await page.getByTestId('relief-finer').click(); await follow('High', t0, true);
    }
    writeFileSync(OUT, JSON.stringify(log, null, 1));
  });
  await h.finish();
} catch (e) { await h.finish(e); }
