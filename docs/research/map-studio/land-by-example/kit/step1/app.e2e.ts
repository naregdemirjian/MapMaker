// Land from the real Earth, step 1 (Map Studio, D4040): a planet's land in the app itself, its own and the one built from
// the real Earth, photographed at the user's map size in the plain terrain view; and the Earth map beside it. Copy it to
// e2e/_real-land.e2e.ts (never committed there) and run it from the repository's folder, after a build:
//   KEEP=<scratch>/kept/p11 OUT=<scratch>/shots TILES=<scratch>/tiles LAND=own,real VIEWS='[["world",0,0,0]]' \
//     MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1 node --disable-warning=ExperimentalWarning e2e/_real-land.e2e.ts
// KEEP: a kept project's folder (planet-close.e2e.ts makes one: a planet with its land in detail). With SAVE=1 what is
// built is kept back into it, so that later runs open it at once. TILES: a folder the Earth's tiles are kept in from run to run.
// LAND: own (the planet's own), real (built from the real Earth), earth (the Earth map), drawn (the map made by hand,
// byhand.json, as it is: HAND=<that file>), hand (the same, its land built from the real Earth by its own switch). OUTLINE=2: its own outline followed
// closer. RAIN=even: rivers as a quick planet's are, by the land they drain. AGAIN=1: every view once more afterwards (how
// long a view seen before takes). RIVERS=<folder>: the heights and the run-off a map's rivers are worked out from (../step5a/rivers.mts). COLOURED=1: each picture only once the planet's colours from space are made (its foot says so until then). RECIPE=<file>: the real places used.
import { readFileSync, writeFileSync, mkdirSync, existsSync, cpSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';

const h = new Harness(`realland${process.env.PORT ?? ''}`, Number(process.env.PORT ?? 4481));
const OUT = process.env.OUT ?? join(h.out, 'shots'), KEEP = process.env.KEEP!, LANDS = (process.env.LAND ?? 'own,real').split(',');
const VIEWS: Array<[string, number, number, number]> = JSON.parse(process.env.VIEWS ?? '[["world",0,0,0]]');
const OUTLINE = process.env.OUTLINE ? Number(process.env.OUTLINE) : undefined, PALETTE = process.env.PALETTE ?? 'natural';
mkdirSync(OUT, { recursive: true });
if (!KEEP || !existsSync(KEEP)) throw new Error('KEEP: the folder of a kept project');
cpSync(KEEP, h.projects, { recursive: true });
if (process.env.TILES) { mkdirSync(process.env.TILES, { recursive: true }); rmSync(join(h.projects, '.terrain-tiles'), { recursive: true, force: true }); symlinkSync(process.env.TILES, join(h.projects, '.terrain-tiles')); }

try {
  await h.open();
  const { page } = h;
  page.on('pageerror', (e) => console.log('  [pageerror]', String(e.stack ?? e).slice(0, 600)));
  page.on('console', (m) => { if (m.type() === 'error') console.log('  [console]', m.text().slice(0, 300)); });
  const note = () => page.evaluate(() => document.querySelector('[data-testid=relief-note]')?.textContent ?? '');
  let again = false;
  await h.step('The kept project opened', async () => {
    await page.locator('.project-row').first().dblclick();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => String(m.name).startsWith('Planet'));
      s.set({ spaceId: sp.id, layerId: s.world.all('layer').find((l: any) => l.space_id === sp.id)?.id ?? '', selection: null });
    });
    // (A built land whose file is not in the project any more is built again by the app's own offer.)
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith('Today\'s land') || document.querySelector('[data-testid=real-land-gone]'), undefined, { timeout: 600_000 });
    if (await page.getByTestId('real-land-again').isVisible().catch(() => false)) { console.log(`  ${await note()}`); again = true; }
    for (let k = 0; k < 4; k++) {
      const c = (await page.getByTestId('map-canvas').boundingBox())!, vp = page.viewportSize()!;
      if (Math.round(c.width) === 1916 && Math.round(c.height) === 1118) break;
      await page.setViewportSize({ width: vp.width + 1916 - Math.round(c.width), height: vp.height + 1118 - Math.round(c.height) });
      await page.waitForTimeout(500);
    }
    const c = (await page.getByTestId('map-canvas').boundingBox())!;
    console.log(`  canvas ${Math.round(c.width)} x ${Math.round(c.height)}; ${await note()}`);
  });
  const canvas = page.getByTestId('map-canvas');
  if (process.env.RAIN === 'even') await page.evaluate(() => {
    const s = (window as any).__mapmaker.store, rain = { width: 64, height: 32, data: new Float32Array(64 * 32).fill(300), radiusKm: 6371, yearSeconds: 31557600, key: 'even' };
    s.simRunoffAt = () => rain;
  });
  // At rest: what the terrain was drawn with stands still, and no close-up is being made, for four looks 0.6 s apart.
  const rest = async (): Promise<number> => {
    const t0 = Date.now();
    let last = '', still = 0, rested = t0;
    for (let t = 0; t < 1200 && still < 4; t++) {
      await page.waitForTimeout(600);
      const now = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.stringify(s.renderer.lastTerrain) + (document.querySelector('[data-testid=closeup-making],[data-testid=terrain-loading]') ? Math.random() : ''); });
      if (now === last) still++; else { still = 0; last = now; rested = Date.now(); }
    }
    return (rested - t0) / 1000;
  };
  // The land of the map made by hand built from the real Earth, by its own switch: the terrain's choices (the map's menu).
  const buildByHand = async () => {
    const t0 = Date.now(), open = async () => { if (!await page.getByTestId('quiet-panel').isVisible().catch(() => false)) await page.getByTestId('quiet-menu').first().click(); };
    const far = VIEWS.find((v) => v[3] > 1 && v[3] < 3); // the switch photographed from afar, before it is used
    if (far) { await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [far[1], far[2], far[3]]); await rest(); }
    await open();
    await page.getByTestId('hand-land-on').hover();
    await canvas.screenshot({ path: join(OUT, 'hand-switch.png') });
    await page.getByTestId('hand-land-on').click();
    let said = 0;
    while (!await page.getByTestId('hand-land-off').isVisible().catch(() => false)) { await page.waitForTimeout(1000); if (Date.now() - said > 15_000) { said = Date.now(); console.log(`  ${((Date.now() - t0) / 1000).toFixed(0)} s: ${await page.getByTestId('hand-land').textContent().catch(() => '')}`); await open(); } if (Date.now() - t0 > 900_000) throw new Error('The land of the map made by hand was not built'); }
    console.log(`  the land from the real Earth shown after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${await page.getByTestId('hand-land').textContent()}`);
    const built = await page.evaluate(() => (window as any).__mapmakerRealLand ?? null);
    if (built) { console.log(`  in the worker: ${JSON.stringify(built.seconds)}, in all ${built.all.toFixed(0)} s, ${built.chosen.length} pieces`); if (process.env.RECIPE) writeFileSync(process.env.RECIPE, JSON.stringify(built.chosen)); }
    await page.keyboard.press('Escape');
  };
  for (const land of LANDS) {
    await h.step(`The land: ${land}`, async () => {
      if (land === 'earth') await page.evaluate(() => {
        const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => !String(m.name).startsWith('Planet'));
        s.openMap(sp.id); s.setFlatView(sp.id, 'terrain');
      });
      else if (land === 'drawn' || (land === 'hand' && !LANDS.includes('drawn'))) {
        await page.evaluate((map) => {
          const m = (window as any).__mapmaker, s = m.store, c = m.bench.commands, id = s.execute((w: any) => c.createWorld(w, 'By hand', 6371.0088));
          s.execute((w: any) => c.setPlanetLand(w, id, map.planet));
          for (const stroke of map.strokes) s.execute((w: any) => c.addTerrainStamp(w, id, stroke));
          s.openMap(id); s.setFlatView(id, 'terrain');
        }, JSON.parse(readFileSync(process.env.HAND!, 'utf8')));
        await page.waitForTimeout(1500);
        await page.waitForFunction(() => !(document.body.textContent ?? '').includes('Making the planet'), undefined, { timeout: 240_000 });
        if (land === 'hand') await buildByHand();
      } else if (land === 'hand') {
        await buildByHand();
      } else {
        await page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => String(m.name).startsWith('Planet')); s.openMap(sp.id); s.setFlatView(sp.id, 'terrain'); });
        const on = await page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId); return !!JSON.parse(sp.settings).sim?.definition?.land; });
        if (land === 'real') {
          const t0 = Date.now();
          if (OUTLINE !== undefined) await page.evaluate((outline) => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), { land: _l, ...def } = JSON.parse(sp.settings).sim.definition; if (JSON.parse(sp.settings).sim.definition.land) s.showOwnLand(); s.buildRealLand({ ...def, land: { from: 'earth', outline } }); }, OUTLINE);
          else if (!on) await page.getByTestId('real-land-on').click();
          else if (again) await page.getByTestId('real-land-again').click();
          let said = 0;
          while (!(await note()).startsWith('Today\'s land from the real Earth')) { await page.waitForTimeout(1000); if (Date.now() - said > 30_000) { said = Date.now(); console.log(`  ${((Date.now() - t0) / 1000).toFixed(0)} s: ${(await note()).slice(0, 160)}`); } if (Date.now() - t0 > 7_200_000) throw new Error('Not built in two hours'); }
          console.log(`  the land from the real Earth shown after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
          const built = await page.evaluate(() => (window as any).__mapmakerRealLand ?? null);
          if (built) { console.log(`  in the worker: ${JSON.stringify(built.seconds)}, in all ${built.all.toFixed(0)} s, ${built.chosen.length} pieces`); if (process.env.RECIPE) writeFileSync(process.env.RECIPE, JSON.stringify(built.chosen)); }
        } else if (on) { await page.getByTestId('real-land-off').click(); await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith('Today\'s land in detail'), undefined, { timeout: 600_000 }); }
      }
      await page.evaluate((palette) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette, colours: true, relief: true })); }, PALETTE);
      await page.waitForTimeout(1500);
    });
    await h.step(`Its views: ${land}`, async () => {
      for (let round = 0; round < (process.env.AGAIN ? 2 : 1); round++) for (const [name, lon, lat, zoom] of VIEWS) {
        await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoom]);
        const took = await rest();
        if (process.env.COLOURED) while (/colouring/i.test(await note())) await page.waitForTimeout(2000);
        await page.waitForTimeout(500);
        if (!round) await canvas.screenshot({ path: join(OUT, `${land}-${name}.png`) });
        const drawn = await page.evaluate(() => { const t = (window as any).__mapmaker.store.renderer.lastTerrain; return t ? { detail: String(t.detail ?? '').slice(0, 120), nest: String(t.nest ?? '').slice(0, 200) } : null; });
        console.log(`  ${land}-${name}: at rest after ${took.toFixed(1)} s${round ? ' (seen before)' : ''}  ${JSON.stringify(drawn)}`);
      }
      // (Step 5A, D4067) RIVERS=<folder>: the heights the map's rivers are worked out on and the water that runs off them, for ../step5a/rivers.mts.
      if (process.env.RIVERS && land !== 'earth') {
        mkdirSync(process.env.RIVERS, { recursive: true });
        const ask = () => page.evaluate(() => {
          const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), def = JSON.parse(sp.settings).sim?.definition ?? null, rain = def ? s.simRunoffAt(def, 0) : null;
          if (!g || (def?.engine === 2 && !rain)) return null;
          const b64 = (v: ArrayBufferView) => { const u = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); let o = ''; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(o); };
          return { key: g.key, width: g.grid.width, height: g.grid.height, step: g.grid.step, radiusKm: (sp.radius_m ?? 6371008.8) / 1000, heights: b64(g.grid.data), lakes: def && s.lakesOf(def) ? Array.from(s.lakesOf(def).areaKm2 as Float32Array, (a) => Math.round(a)) : null, rain: rain ? { width: rain.width, height: rain.height, radiusKm: rain.radiusKm, yearSeconds: rain.yearSeconds, data: b64(rain.data) } : null };
        });
        let d = await ask();
        for (let t = 0; !d && t < 300; t++) { await page.waitForTimeout(1000); d = await ask(); }
        if (!d) throw new Error('No heights or run-off to write out');
        writeFileSync(join(process.env.RIVERS, `${land}-heights.i16`), Buffer.from(d.heights, 'base64'));
        if (d.rain) writeFileSync(join(process.env.RIVERS, `${land}-rain.f32`), Buffer.from(d.rain.data, 'base64'));
        writeFileSync(join(process.env.RIVERS, `${land}.json`), JSON.stringify({ key: d.key, width: d.width, height: d.height, step: d.step, radiusKm: d.radiusKm, rain: d.rain ? { width: d.rain.width, height: d.rain.height, radiusKm: d.rain.radiusKm, yearSeconds: d.rain.yearSeconds } : null }));
        if (d.lakes) writeFileSync(join(process.env.RIVERS, `${land}-lakes.json`), JSON.stringify({ areaKm2: d.lakes }));
        console.log(`  ${land}: the heights (${d.width} x ${d.height}) and the run-off written to ${process.env.RIVERS}`);
      }
    });
  }
  if (process.env.SAVE) await h.step('Kept', async () => {
    await h.saved();
    await page.waitForTimeout(6000);
    for (const f of ['Planet.mapmaker']) { rmSync(join(KEEP, f), { recursive: true, force: true }); cpSync(join(h.projects, f), join(KEEP, f), { recursive: true }); }
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
