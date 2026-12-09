// Looking at a planet in the app as it is drawn today (not committed): the test planet's Standard relief and ground at
// full settings, the map's own pictures at several zooms (the map's canvas alone), for measuring against the Earth's.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';

const h = new Harness('look', 4398);
const OUT = process.env.LOOK_OUT ?? '/tmp';

try {
  await h.open();
  const { page } = h;

  await h.step('A project with an Earth map', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Look Test');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
  });

  await h.step('The test planet at full settings: pictures of the map at several zooms', async () => {
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Aster', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('relief-make').waitFor({ timeout: 900_000 });
    const t0 = Date.now();
    await page.getByTestId('relief-make').click();
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith('Today\'s land in detail'), undefined, { timeout: 3_000_000 });
    console.log(`relief made in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:'); }, undefined, { timeout: 1_800_000 });
    await page.waitForTimeout(8000);
    const canvas = page.getByTestId('map-canvas');
    const views: Array<[string, number, number, number]> = [
      ['world', 0, 0, 0], ['z1-a', 60, 10, 1], ['z1-b', -100, -30, 1], ['z2-a', 53.6, 11.4, 2], ['z2-b', -97, -50, 2], ['z2-c', 171, 18, 2],
      ['z3-a', 53.6, 11.4, 3], ['z3-b', -157, -32, 3], ['z3-c', 171, 18, 3], ['z3-d', -152.9, 14.1, 3], ['z4-a', 171, 18, 4], ['z4-b', -157, -32, 4],
      ...(process.env.LOOK_MORE ? JSON.parse(process.env.LOOK_MORE) : []),
    ];
    const meta: Record<string, unknown> = {};
    for (const [name, lon, lat, zoom] of views) {
      await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoom]);
      await page.waitForTimeout(zoom >= 3 ? 9000 : 5000);
      // (Closer than the relief: wait for the close-up, if one is being made.)
      await page.waitForFunction(() => !document.querySelector('[data-testid=closeup-making]'), undefined, { timeout: 900_000 });
      await page.waitForTimeout(2500);
      await canvas.screenshot({ path: join(OUT, `planet-${name}.png`) });
      meta[name] = await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; return { camera: s.camera, w: c.clientWidth, h: c.clientHeight, detail: s.renderer.lastTerrain.detail }; });
    }
    writeFileSync(join(OUT, 'planet-views.json'), JSON.stringify(meta, null, 1));
    // The planet's whole pictures as the map has them: heights and colours (4,096 x 2,048), as raw files.
    const dump = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = s.coverOf(sp, g);
      const b64 = (u: Uint8Array) => { let out = ''; for (let i = 0; i < u.length; i += 32768) out += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(out); };
      return { gw: g.grid.width, gh: g.grid.height, heights: b64(new Uint8Array(g.grid.data.buffer, g.grid.data.byteOffset, g.grid.data.byteLength)), cw: c.width, ch: c.height, pixels: b64(c.pixels) };
    });
    writeFileSync(join(OUT, 'planet-base-heights.i16'), Buffer.from(dump.heights, 'base64'));
    writeFileSync(join(OUT, 'planet-base-colour.rgba'), Buffer.from(dump.pixels, 'base64'));
    console.log(`base ${dump.gw} x ${dump.gh}, colours ${dump.cw} x ${dump.ch}`);
  });

  await h.finish();
} catch (e) {
  await h.finish(e);
}
