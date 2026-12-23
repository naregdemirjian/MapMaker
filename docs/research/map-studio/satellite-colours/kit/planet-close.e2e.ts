// A simulated planet with its land in detail, photographed in the app at the user's map size in the present satellite
// colours and in the satellite colours (Map Studio, D4009): from afar, at middle distance and in close-ups. Copy it to
// e2e/_planet-close.e2e.ts (never committed there) and run it from the repository's folder, after a build:
//   SEED=11 KEEP=<scratch>/kept11 OUT=<scratch>/shots node --disable-warning=ExperimentalWarning e2e/_planet-close.e2e.ts
// KEEP: a folder the project is kept in. The first run makes the planet and its land in detail (Standard: some 15
// minutes on four cores) and keeps the project there; later runs open it again (a minute or two).
// VIEWS='[["name", lon, lat, zoom], ...]' the places (default: the world); LOOKS=satellite,mapcolour the colour choices;
// DUMP=<folder>: the planet's heights and climate as the map has them, to choose places from (planet-*.bin, sizes in
// planet.json); QUALITY=high the land at 2.5 km; TIMES=1 prints how long each view took to rest; WHOLE=0 for an app
// from before D4009 (it has no picture of the whole planet from its detailed land to wait for).
// PRESET=desert another kind of planet than the Earth-like; PRESET=earthlike@0.8 at another distance from its star (D4019;
// dry worlds and those of bare rock have no picture of the whole planet in the satellite colours before that: WHOLE=0).
// WORLD=earth: the looks and the places on the project's Earth map instead (offline unless MAPMAKER_TILES_ONLINE=1).
import { writeFileSync, mkdirSync, existsSync, cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Harness } from './harness.ts';

const SEED = Number(process.env.SEED ?? 11);
const h = new Harness(`planetclose${SEED}`, Number(process.env.PORT ?? 4467));
const OUT = process.env.OUT ?? join(h.out, 'shots'), KEEP = process.env.KEEP ?? '';
mkdirSync(OUT, { recursive: true });
const LOOKS = (process.env.LOOKS ?? 'satellite,mapcolour').split(',');
const VIEWS: Array<[string, number, number, number]> = process.env.VIEWS ? JSON.parse(process.env.VIEWS) : [['world', 0, 0, 0]];
const kept = !!KEEP && existsSync(join(KEEP, 'done'));
if (kept) cpSync(KEEP, h.projects, { recursive: true });

try {
  await h.open();
  const { page } = h;
  page.on('console', (m) => { if (m.text().includes('MC:')) console.log('  [page]', m.text().slice(0, 400)); });
  page.on('pageerror', (e) => console.log('  [pageerror]', String(e.stack ?? e).slice(0, 600)));
  if (!kept) await h.step('A project and a planet, its history and its land in detail', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Planet');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.evaluate(([seed, kind]) => {
      const m = (window as any).__mapmaker, s = m.store, [preset, au] = kind.split('@');
      const def = m.bench.planet.newDefinition(preset, seed);
      if (au) def.orbit = { ...def.orbit, semiMajorAu: Number(au) };
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, `Planet ${seed}`, def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, [SEED, process.env.PRESET ?? 'earthlike'] as const);
    await h.saved();
    const t0 = Date.now(), make = process.env.QUALITY === 'high' ? 'relief-make-high' : 'relief-make';
    await page.getByTestId(make).waitFor({ timeout: 3_600_000 });
    console.log(`history ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await page.getByTestId(make).click();
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith('Today\'s land in detail'), undefined, { timeout: 5_400_000 });
    console.log(`relief ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await h.saved();
    await page.waitForTimeout(8000);
  });
  if (kept) await h.step('The kept project opened', async () => {
    await page.locator('.project-row').first().dblclick();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => String(m.name).startsWith('Planet'));
      s.set({ spaceId: sp.id, layerId: s.world.all('layer').find((l: any) => l.space_id === sp.id)?.id ?? '', selection: null });
    });
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith('Today\'s land in detail'), undefined, { timeout: 1_800_000 });
  });
  await h.step('The map at the user\'s size, the planet\'s ground made', async () => {
    for (let k = 0; k < 4; k++) {
      const c = (await page.getByTestId('map-canvas').boundingBox())!, vp = page.viewportSize()!;
      if (Math.round(c.width) === 1916 && Math.round(c.height) === 1118) break;
      await page.setViewportSize({ width: vp.width + 1916 - Math.round(c.width), height: vp.height + 1118 - Math.round(c.height) });
      await page.waitForTimeout(500);
    }
    const c = (await page.getByTestId('map-canvas').boundingBox())!;
    console.log(`canvas ${Math.round(c.width)} x ${Math.round(c.height)}`);
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.setFlatView(s.spaceId, 'terrain'); s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette: 'satellite', colours: true, relief: true })); });
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:'); }, undefined, { timeout: 3_600_000 });
  });
  if (process.env.DUMP) await h.step('The planet\'s heights and climate written out', async () => {
    const DUMP = process.env.DUMP!;
    mkdirSync(DUMP, { recursive: true });
    const d = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = s.coverOf(sp, g);
      const b64 = (v: ArrayBufferView) => { const u = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); let o = ''; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(o); };
      return { gw: g.grid.width, gh: g.grid.height, heights: b64(g.grid.data), cw: c.width, ch: c.height, pixels: b64(c.pixels) };
    });
    writeFileSync(join(DUMP, 'planet-heights.i16'), Buffer.from(d.heights, 'base64'));
    writeFileSync(join(DUMP, 'planet-colour.rgba'), Buffer.from(d.pixels, 'base64'));
    writeFileSync(join(DUMP, 'planet.json'), JSON.stringify({ heights: [d.gw, d.gh], colour: [d.cw, d.ch] }));
    console.log(`heights ${d.gw} x ${d.gh}, colours ${d.cw} x ${d.ch}`);
  });
  const canvas = page.getByTestId('map-canvas');
  if (process.env.WORLD === 'earth') await page.evaluate(() => {
    const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => !String(m.name).startsWith('Planet'));
    s.openMap(sp.id); s.setFlatView(sp.id, 'terrain');
  });
  await h.step('Its looks', async () => {
    for (const look of LOOKS) {
      await page.evaluate((look) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette: look, colours: true, relief: true, photo: false })); }, look);
      await page.waitForTimeout(1500);
      // (The satellite colours' picture of the whole planet from its detailed land is made once, some seconds: waited for.)
      if (look === 'mapcolour' && process.env.WHOLE !== '0' && process.env.WORLD !== 'earth') {
        const t0 = Date.now();
        await page.waitForFunction(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g, true, true) : null; return !!c && String(c.key).startsWith('sim-mapcolour-whole'); }, undefined, { timeout: 600_000 });
        if (process.env.TIMES) console.log(`  the whole planet coloured after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      }
      for (const [name, lon, lat, zoom] of VIEWS) {
        const t0 = Date.now();
        await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 }); }, [lon, lat, zoom]);
        // At rest: what the terrain was drawn with stands still, and no close-up is being made, for five looks 0.7 s apart.
        let last = '', still = 0, rested = 0;
        for (let t = 0; t < 1200 && still < 5; t++) {
          await page.waitForTimeout(700);
          const now = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.stringify(s.renderer.lastTerrain) + (document.querySelector('[data-testid=closeup-making]') ? Math.random() : ''); });
          if (now === last) still++; else { still = 0; last = now; rested = Date.now(); }
        }
        await page.waitForTimeout(800);
        await canvas.screenshot({ path: join(OUT, `${look}-${name}.png`) });
        console.log(`  ${look}-${name}${process.env.TIMES ? `: at rest after ${((rested - t0) / 1000).toFixed(1)} s` : ''}`);
      }
    }
  });
  // FADE='[lon, lat, zoom]': the map is moved there in the satellite colours, with the colours' coming in slowed from
  // 0.45 s to a minute so that it can be photographed on the way (D4011): fade-NN.png, NN how far the colours were in
  // (of 64) when the picture was taken, from before they arrived (00) to all in (64). (Without a graphics card a
  // drawing takes seconds and a photograph of the page waits for the map to stand still: the pictures are the map's
  // own canvas, read in the page.)
  if (process.env.FADE) await h.step('Colours arriving on finer land come in over a moment', async () => {
    const [lon, lat, zoom] = JSON.parse(process.env.FADE!) as [number, number, number];
    // (FADE_WORLD=earth: on the project's Earth map; its finer heights need MAPMAKER_TILES_ONLINE=1 NODE_USE_ENV_PROXY=1.)
    if (process.env.FADE_WORLD === 'earth') await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sp = s.world.all('map_space').find((m: any) => !String(m.name).startsWith('Planet'));
      s.set({ spaceId: sp.id, layerId: s.world.all('layer').find((l: any) => l.space_id === sp.id)?.id ?? '', selection: null });
      s.setFlatView(sp.id, 'terrain');
    });
    await page.evaluate(([lon, lat, zoom]) => {
      const m = (window as any).__mapmaker, s = m.store;
      (window as any).__mapmakerColoursInMs = 60_000;
      s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette: 'mapcolour', colours: true, relief: true, photo: false }));
      s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 });
    }, [lon, lat, zoom]);
    const state = () => page.evaluate(() => { const nest = String((window as any).__mapmaker.store.renderer.lastTerrain.nest), own = /\|own:([01]*)/.exec(nest), come = /\|in:(\d+)/.exec(nest); return { own: own ? own[1] : '', come: come ? Number(come[1]) : -1 }; });
    const taken: number[] = [], t0 = Date.now();
    let seenComing = false;
    while (Date.now() - t0 < 600_000) {
      const a = await state(), shot = Buffer.from((await page.evaluate(() => (document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement).toDataURL('image/png'))).split(',')[1], 'base64'), b = await state();
      const name = a.own.startsWith('0') && b.own.startsWith('0') ? 0 : a.come >= 0 && b.come >= 0 ? Math.max(1, Math.round((a.come + b.come) / 2)) : seenComing && a.own.startsWith('1') && a.come < 0 && b.come < 0 ? 64 : -1;
      if (name > 0 && name < 64) seenComing = true;
      if (name >= 0 && (name === 0 || !taken.includes(name))) { writeFileSync(join(OUT, `fade-${String(name).padStart(2, '0')}.png`), shot); if (!taken.includes(name)) taken.push(name); }
      if (name === 64) break;
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => { delete (window as any).__mapmakerColoursInMs; });
    console.log(`  photographed with the colours this far in (of 64): ${taken.join(', ')}`);
    // (The moment before they arrive is short: where it was missed, the first picture with them, 1 of 64 in, stands for it.)
    if (!seenComing || !taken.includes(64)) throw new Error('The colours were not seen coming in.');
  });
  // PAINT='[lon, lat]': land painted by hand there (a range raised 4.5 km out of the sea or over the land), photographed
  // in the satellite colours from afar and at middle distance. (Not kept: the project's copy in KEEP stays as it was.)
  if (process.env.PAINT) await h.step('Land painted by hand, in the satellite colours', async () => {
    const [lon, lat] = JSON.parse(process.env.PAINT!) as [number, number];
    await page.evaluate(([lon, lat]) => {
      const m = (window as any).__mapmaker, s = m.store;
      s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette: 'mapcolour', colours: true, relief: true, photo: false }));
      s.execute((w: any) => m.bench.commands.addTerrainStamp(w, s.spaceId, { tool: 'raise', path: [[lon - 5, lat - 2], [lon, lat], [lon + 5, lat + 2]], radiusKm: 260, strength: 4500, seed: 1, from: null }));
    }, [lon, lat]);
    for (const [name, zoom] of [['painted-world', 0], ['painted', 3]] as const) {
      await page.evaluate(([lon, lat, zoom]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon: zoom ? lon : 0, lat: zoom ? lat : 0, zoom, rotation: 0 }); }, [lon, lat, zoom]);
      // (The whole planet's picture is made again from the painted heights: some seconds.)
      await page.waitForTimeout(25_000);
      await canvas.screenshot({ path: join(OUT, `mapcolour-${name}.png`) });
      console.log(`  mapcolour-${name}`);
    }
  });
  // POSTER='[lon, lat, zoom]': a poster of the map there in the satellite colours (File, Export a poster: A4 across at
  // 300 dots an inch, a PNG of 3,508 x 2,480), copied to OUT as poster.png. POSTER_DPI and POSTER_LOOK: other than these.
  if (process.env.POSTER) await h.step('A poster in the satellite colours', async () => {
    const [lon, lat, zoom] = JSON.parse(process.env.POSTER!) as [number, number, number];
    await page.evaluate(([lon, lat, zoom, look]) => {
      const m = (window as any).__mapmaker, s = m.store;
      s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette: look, colours: true, relief: true, photo: false }));
      s.setCamera({ ...s.camera, lon, lat, zoom, rotation: 0 });
    }, [lon, lat, zoom, process.env.POSTER_LOOK ?? 'mapcolour'] as [number, number, number, string]);
    await page.waitForTimeout(3000);
    const t0 = Date.now();
    await page.getByTestId('menu-file').click(); await page.getByTestId('command-export-poster').click();
    await page.getByTestId('poster-dialog').waitFor();
    await page.getByTestId('poster-paper').selectOption('a4');
    await page.getByTestId('poster-across').check();
    await page.getByTestId('poster-dpi').fill(process.env.POSTER_DPI ?? '300');
    await page.getByTestId('poster-format').selectOption('png');
    console.log(`  ${(await page.getByTestId('poster-size').textContent() ?? '').slice(0, 80)}`);
    await page.getByTestId('poster-export').click();
    let wrong = '';
    page.on('pageerror', (e) => { wrong ||= String(e); });
    while (!(await page.getByTestId('poster-result').count())) {
      await page.waitForTimeout(1000);
      // (An error in the page: what the poster's window says a little later, and no longer waited for.)
      if (wrong) { await page.waitForTimeout(8000); if (await page.getByTestId('poster-result').count()) break; await page.screenshot({ path: join(OUT, 'poster-fault.png') }); throw new Error(`The poster was not made: ${wrong}`); }
    }
    const file = (await page.getByTestId('poster-file').innerText()).trim();
    cpSync(file, join(OUT, 'poster.png'));
    console.log(`  the poster made in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  });
  if (KEEP && !kept) {
    await h.saved();
    await page.waitForTimeout(3000);
    rmSync(KEEP, { recursive: true, force: true });
    cpSync(h.projects, KEEP, { recursive: true });
    writeFileSync(join(KEEP, 'done'), '');
    console.log(`kept in ${KEEP}`);
  }
  await h.finish();
} catch (e) {
  await h.finish(e);
}
