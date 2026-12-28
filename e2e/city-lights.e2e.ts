// The city lights of a planet of the user's own (Map Studio, D4032 to D4034), end to end: a planet with a city, on the
// globe; its lights' sheet and its night; the brush with the pointer, a light set by hand, rubbing out, each one step of Undo;
// what the globe goes back to; and no such button on a map of the Earth. Run after building:
//   node --disable-warning=ExperimentalWarning e2e/city-lights.e2e.ts
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';

const h = new Harness('city-lights', 4397);

try {
  await h.open();
  const { page } = h;
  // --- helpers
  const until = async <T>(what: string, read: () => Promise<T>, ok: (v: T) => boolean, ms = 60000): Promise<T> => {
    const end = Date.now() + ms;
    for (;;) { const v = await read(); if (ok(v)) return v; if (Date.now() > end) assert.fail(`${what} (last seen: ${JSON.stringify(v)})`); await page.waitForTimeout(200); }
  };
  interface Kept { cities?: boolean; around?: number; people?: Array<{ r: number; v: number; p: number[] }>; places?: number[][] }
  const kept = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).globe?.lights ?? {}) as Kept; });
  const undoIs = (label: string) => until(`Undo taking back "${label}"`, () => page.evaluate(() => ((window as any).__mapmaker.store.journal.undoLabel ?? '') as string), (v) => v === label);
  const atRest = () => until('the globe at rest', () => page.evaluate(() => { const g = (window as any).__globe; return document.querySelector<HTMLElement>('[data-testid=globe-panel]')?.dataset.ready === 'yes' && !document.querySelector('[data-testid=globe-invented-wait]') && !!g && !!(g.settings.world !== 'invented' || g.inventedShown()) && (g.settled?.() ?? true) as boolean; }), (v) => v, 300000);
  const globe = () => page.evaluate(() => { const g = (window as any).__globe; return { time: g.settings.time as number, look: g.settings.mapLook as string, sun: g.sunHigh() as number, land: g.nightLand as number, hand: !!g.hand }; });
  /** How much warm light there is in the middle of the globe's picture (the mean of how much more red than blue it is: the land by night is blue). */
  const light = () => page.evaluate(async () => {
    const g = (window as any).__globe, im = await createImageBitmap(await g.picture(480, 280)), c = new OffscreenCanvas(480, 280).getContext('2d')!;
    c.drawImage(im, 0, 0);
    const d = c.getImageData(170, 90, 140, 100).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += Math.max(0, d[i] - d[i + 2]);
    return s / (d.length / 4);
  });
  /** (Each run has another planet. A single city is a few dots of that picture: a faint one gave 0.17; the land by night, blue, gives nothing.) */
  const SHINES = 0.04;
  const middle = async () => { const b = (await page.getByTestId('globe-panel').boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
  const pressed = async (id: string) => (await page.getByTestId(id).getAttribute('aria-pressed')) === 'true';
  let land: [number, number] = [0, 0];

  await h.step('A planet of one\'s own with a city on it, on the globe: a button for its lights, and night as they are opened', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('City lights');
    await page.getByTestId('project-create').click();
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-planet').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-canvas').waitFor();
    // (A low place in the middle of a wide land, for the city.)
    land = await until('a wide land', () => page.evaluate(() => {
      const s = (window as any).__mapmaker.store, g = s.terrainOf(s.world.get('map_space', s.spaceId))?.grid;
      if (!g) return null;
      let best: [number, number] | null = null, wide = 0;
      const W = g.width as number, H = g.height as number, up = (x: number, y: number) => g.data[Math.max(0, Math.min(H - 1, y)) * W + (((x % W) + W) % W)] * g.step, step = Math.max(1, Math.round(W / 180));
      for (let y = Math.round(H * 0.2); y < H * 0.8; y += step) for (let x = 0; x < W; x += step) {
        if (up(x, y) < 40 || up(x, y) > 700) continue;
        let n = 0;
        while (n < 14 && [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].every(([a, b]) => up(x + Math.round(a * n * step), y + Math.round(b * n * step)) > 0)) n++;
        if (n > wide) { wide = n; best = [((x + 0.5) / W) * 360 - 180, 90 - ((y + 0.5) / H) * 180]; }
      }
      return best;
    }) as Promise<[number, number] | null>, (v) => !!v, 120000) as [number, number];
    await page.evaluate(([lon, lat]) => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, id = s.execute((w: any) => cmd.createEntity(w, { type_id: 'settlement', name: 'Lanternhead' })) as string;
      s.execute((w: any) => cmd.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon, lat, mode: { kind: 'correct', t: { day: -Infinity, ms: 0 } } }));
      s.chooseView('globe');
    }, land);
    await page.getByTestId('globe-panel').waitFor();
    await atRest();
    // (Over the city by day, close enough for the camera to stay.)
    await page.evaluate(async ([lon, lat]) => {
      const m = await import(new URL('globe3d.js', document.baseURI).href), g = (window as any).__globe;
      g.goTo(m.overPlace(lon, lat, 3000, 0, -90), true);
      for (let k = 0; k < 24 && g.sunHigh() < 20; k++) g.set({ time: g.settings.time + 3600000 });
    }, land);
    await atRest();
    await page.getByTestId('globe-open-lights').click();
    assert.match(await page.getByTestId('lights-count').innerText(), /One city/);
    const now = await until('night over the city', globe, (g) => g.sun < -8);
    assert.ok(!now.hand, 'no tool is in the hand');
    await until('its towns found', () => page.getByTestId('lights-wait').count(), (n) => n === 0, 120000);
    await atRest();
    await until('the city shines', light, (v) => v > SHINES);
    assert.deepEqual(await kept(), {}, 'nothing is kept for looking');
    await h.screenshot('one-city');
  });

  await h.step('The brush, a light set by hand and rubbing out, each one step of Undo; Esc puts the tool down; the flat map is not drawn anew', async () => {
    const [x, y] = await middle(), before = await light();
    await page.getByTestId('lights-brush').click();
    assert.ok(await pressed('lights-brush') && (await globe()).hand);
    await page.mouse.move(x - 120, y); await page.mouse.down(); await page.mouse.move(x + 120, y, { steps: 6 }); await page.mouse.up();
    const one = await until('a stroke kept', kept, (l) => l.people?.length === 1);
    assert.ok(one.people![0].p.length >= 4 && one.people![0].v > 0);
    await undoIs('Paint city lights');
    await atRest();
    await until(`more light where people were painted (${before.toFixed(2)} before)`, light, (v) => v > before * 1.3 + 0.2);
    await h.screenshot('painted');
    await page.getByTestId('lights-town').click();
    await page.mouse.click(x + 60, y - 40);
    await until('a town kept', kept, (l) => l.places?.length === 1);
    await page.getByTestId('lights-rub').click();
    await page.mouse.move(x + 30, y - 60); await page.mouse.down(); await page.mouse.move(x + 90, y - 20, { steps: 4 }); await page.mouse.up();
    const rubbed = await until('the town rubbed out', kept, (l) => !l.places?.length && l.people?.length === 2);
    assert.equal(rubbed.people![1].v, 0);
    await undoIs('Rub out city lights');
    await page.keyboard.press('Escape');
    assert.ok(!(await pressed('lights-rub')) && !(await globe()).hand && await page.getByTestId('globe-lights-panel').isVisible());
    for (const want of [(l: Kept) => l.places?.length === 1 && l.people?.length === 1, (l: Kept) => !l.places?.length && l.people?.length === 1, (l: Kept) => !l.people?.length]) { await page.keyboard.press('Control+z'); await until('a step taken back', kept, want); }
    await atRest();
    await until(`as it was before (${before.toFixed(2)})`, light, (v) => Math.abs(v - before) < 0.1 * before + 0.1);
  });

  await h.step('Its cities put out and lit again; the towns around them; closed again the hour comes back where nothing was changed', async () => {
    await page.getByTestId('lights-cities').uncheck();
    await until('put out', kept, (l) => l.cities === false);
    await until('dark', light, (v) => v < SHINES / 4);
    await page.getByTestId('lights-cities').check();
    await until('lit again', kept, (l) => l.cities === undefined);
    await until('its own city shines', light, (v) => v > SHINES);
    // (A slider dragged is one step.)
    const bar = (await page.getByTestId('lights-around').boundingBox())!, barY = bar.y + bar.height / 2;
    await page.mouse.move(bar.x + bar.width * 0.4, barY); await page.mouse.down(); await page.mouse.move(bar.x + bar.width * 0.8, barY, { steps: 8 }); await page.mouse.up();
    await until('more towns around', kept, (l) => (l.around ?? 0) > 0.6);
    await page.keyboard.press('Control+z');
    await until('as before in one step', kept, (l) => l.around === undefined);
    await page.getByTestId('globe-open-lights').click();
    assert.equal((await globe()).land, 0, 'the land is seen no further than is kept');
    // (By day, opened and closed again: the hour and the look are as they were.)
    // (The app told the hour too, as when its clock runs: it is what it goes back to.)
    await page.evaluate(() => { const g = (window as any).__globe; for (let k = 0; k < 24 && g.sunHigh() < 20; k++) g.set({ time: g.settings.time + 3600000 }); g.o.onTimeChange(g.settings.time); });
    const day = await globe();
    await page.getByTestId('globe-open-lights').click();
    await until('night', globe, (g) => g.sun < -8);
    await page.getByTestId('globe-open-lights').click();
    const after = await until('day again', globe, (g) => g.sun > 8);
    assert.equal(after.look, day.look);
    await h.saved();
  });

  await h.step('Land sculpted on the map is so on the globe, and again as it was with Undo (D4035)', async () => {
    const shows = () => page.evaluate(() => (window as any).__globe.inventedShown() as string | null), was = await shows();
    await page.evaluate(([lon, lat]) => {
      const m = (window as any).__mapmaker, s = m.store;
      s.execute((w: any) => m.bench.commands.addTerrainStamp(w, s.spaceId, { tool: 'mountains', path: [[lon - 6, lat], [lon + 6, lat]], radiusKm: 500, strength: 4000, seed: 1, from: null }));
    }, land);
    await until('the globe made from the sculpted land', shows, (k) => !!k && k !== was && k.includes('stamp_'), 120000);
    await atRest();
    await h.screenshot('sculpted');
    await page.keyboard.press('Control+z');
    await until('the globe as it was', shows, (k) => k === was, 120000);
    await atRest();
  });

  await h.step('No such button on a map of the Earth: its night shows the real Earth\'s lights', async () => {
    await page.evaluate(() => (window as any).__mapmaker.store.chooseView('map'));
    await page.evaluate(() => (window as any).__mapmaker.store.openGallery());
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.chooseView('globe'));
    await page.getByTestId('globe-panel').waitFor();
    await atRest();
    assert.equal(await page.getByTestId('globe-open-lights').count(), 0);
  });

  await h.finish();
} catch (e) {
  await h.finish(e);
}
