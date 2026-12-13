// Third interface test: a nearby-stars map from creation to export.
// Run after building: node --disable-warning=ExperimentalWarning e2e/star-map.e2e.ts
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Harness, blob, readPNG, pixel, compositeOver, type LL } from './harness.ts';
import { planeToLonLat } from '../src/world-model/star-map.ts';
import { decodeStarCatalogue, laneShape, type StarFile } from '../src/render-engine/stars.ts';

const h = new Harness('star-map', 4396);
const catalogue = decodeStarCatalogue(JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'stars', 'hyg-50ly.json'), 'utf8')) as StarFile);
const star = (name: string) => catalogue.stars.find((s) => s.name === name)!;
const ll = (name: string): LL => [star(name).lon, star(name).lat];
const at = (x: number, y: number): LL => planeToLonLat(x, y);
const UNION = 'Sol Union';

/** Brightest colour channel of the map canvas at a page position. */
async function canvasLight(p: [number, number]): Promise<number> {
  return h.page.evaluate(([x, y]) => {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
    const r = c.getBoundingClientRect(), k = c.width / r.width;
    const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data;
    return Math.max(d[0], d[1], d[2]);
  }, p);
}

try {
  await h.open();
  const { page } = h;

  await h.step('Create a star map next to Earth', async () => {
    await page.getByTestId('project-name').fill('Star Map Test');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.getByRole('button', { name: '+ World' }).click();
    await page.getByTestId('new-world-stars').click();
    await page.getByTestId('new-world-name').fill('Local space');
    await page.getByTestId('create-world').click();
    await page.getByTestId('star-options').waitFor();
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.stars);
    assert.match((await page.locator('.scalebar').textContent()) ?? '', /light-years/);
    assert.match((await page.locator('.left .row.sel').first().textContent()) ?? '', /Local space · star map, 50 light-years/);
    await h.screenshot('star-map');
  });

  await h.step('The real stars are where they belong, and say what they are', async () => {
    const sun = await h.toPage([0, 0]), sirius = await h.toPage(ll('Sirius')), vega = await h.toPage(ll('Vega'));
    const { cx, cy } = await h.centre();
    assert.ok(Math.hypot(sun[0] - cx, sun[1] - cy) < 1, 'the Sun is at the centre');
    assert.ok(vega[0] < sun[0] && vega[1] < sun[1], 'Vega is up and to the left (galactic longitude 67°)');
    for (const p of [sun, sirius, vega]) assert.ok(await canvasLight(p) > 200, 'a star is drawn there');
    assert.ok(await canvasLight([sun[0] + 47, sun[1] + 211]) < 60, 'space between the stars is dark');
    await page.mouse.move(vega[0] + 2, vega[1] + 1);
    const tip = page.getByTestId('star-tip');
    await tip.waitFor();
    const text = (await tip.textContent()) ?? '';
    assert.match(text, /Vega/); assert.match(text, /25\.\d light-years from the Sun/); assert.match(text, /above the map's plane/);
    await h.screenshot('star-tip');
    // Clicking a place names its nearest star.
    await page.mouse.click(sirius[0], sirius[1]);
    assert.match((await page.getByTestId('point-star').textContent()) ?? '', /Star: Sirius/);
  });

  await h.step('Zooming in parts close stars and names the faint ones', async () => {
    const ac = (await h.toPage(ll('Rigil Kentaurus'))).map(Math.round) as [number, number];
    const under = await h.toLL(ac);
    await page.mouse.move(ac[0], ac[1]);
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -300);
    await page.waitForTimeout(200);
    const still = await h.toPage(under);
    assert.ok(Math.hypot(still[0] - ac[0], still[1] - ac[1]) < 0.5, 'zooming keeps the place under the cursor');
    const after = await h.toPage(ll('Rigil Kentaurus'));
    const prox = await h.toPage(ll('Proxima Centauri'));
    assert.ok(Math.hypot(prox[0] - after[0], prox[1] - after[1]) > 40, 'Proxima is now clear of Alpha Centauri');
    assert.match((await page.locator('.scalebar').textContent()) ?? '', /light-year/);
    await h.screenshot('zoomed-on-alpha-centauri');
    await page.getByTitle('Whole neighbourhood, centred on the Sun').click();
  });

  await h.step('Draw interstellar territory and give it a history', async () => {
    await h.newCountry(UNION);
    await page.getByTestId('tool-lasso').click();
    const sun = await h.toPage([0, 0]);
    const r10 = (await h.toPage(at(10, 0)))[0] - sun[0];
    await h.drawLasso(blob(sun[0], sun[1], r10 * 1.3, r10 * 1.3));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.waitOwner([0, 0], '2200', UNION);
    assert.equal(await h.ownerAt(ll('Sirius'), '2200'), UNION, 'Sirius (8.6 light-years) is inside');
    assert.equal(await h.ownerAt(ll('Vega'), '2200'), null, 'Vega (25 light-years) is outside');
    // In 2350 the Union founds a colony around Vega.
    await page.getByRole('button', { name: '+ Event' }).click();
    await page.getByTestId('event-name').fill('Vega expedition');
    await page.getByTestId('event-start').fill('2350');
    await page.getByTestId('event-start').press('Enter');
    await page.getByTestId('event-create').click();
    await page.getByTestId('tool-lasso').click();
    const vega = await h.toPage(ll('Vega'));
    await h.drawLasso(blob(vega[0], vega[1], r10 * 0.8, r10 * 0.8));
    await page.getByTestId('recording').getByRole('button', { name: 'Stop' }).click();
    await h.saved();
    assert.equal(await h.ownerAt(ll('Vega'), '2300'), null);
    assert.equal(await h.ownerAt(ll('Vega'), '2400'), UNION);
    await h.setDate('2400');
    await page.getByTestId('tool-select').click();
    await page.locator('.left .row', { hasText: UNION }).click();
    assert.match((await page.getByTestId('entity-panel').textContent()) ?? '', /square light-years on the map/);
    await h.screenshot('territory-2400');
    // Stars stay visible over the territory.
    assert.ok(await canvasLight(await h.toPage(ll('Sirius'))) > 200);
  });

  await h.step('Depth: real neighbours of a star, lanes that arc with depth, stalks, featured stars', async () => {
    const cfg = () => page.evaluate(() => { const m = (window as any).__mapmaker.store; return JSON.parse(m.world.get('map_space', m.spaceId).settings).stars; });
    const vega = await h.toPage(ll('Vega')), sun = await h.toPage([0, 0]), sirius = await h.toPage(ll('Sirius')), procyon = await h.toPage(ll('Procyon'));
    // Clicking a star selects it and lists the stars really near it, with how near they only look.
    await page.mouse.click(vega[0] + 2, vega[1] + 1);
    assert.match((await page.getByTestId('point-star').textContent()) ?? '', /Star: Vega/);
    await page.getByTestId('star-neighbour-range').fill('12');
    await page.getByTestId('star-neighbour-row').first().waitFor();
    const rows = await page.getByTestId('star-neighbour-row').allTextContents();
    assert.ok(rows.length >= 2 && rows.every((r) => /\d+\.\d ly \(looks like \d+\.\d\)/.test(r)), rows.join(' | '));
    await h.screenshot('real-neighbours-of-vega');
    await page.getByTestId('star-feature').check();
    await page.waitForFunction(() => { const m = (window as any).__mapmaker.store; return JSON.parse(m.world.get('map_space', m.spaceId).settings).stars.featured.length === 1; });
    // The Star lane tool: Sun to Vega (8 light-years apart in height), Sirius to Procyon.
    await page.getByTestId('tool-lane').click();
    await page.mouse.click(sun[0], sun[1]);
    await page.mouse.click(vega[0], vega[1]);
    await page.mouse.click(sirius[0], sirius[1]);
    await page.mouse.move(procyon[0], procyon[1]);
    await page.mouse.click(procyon[0], procyon[1]);
    await page.waitForFunction(() => { const m = (window as any).__mapmaker.store; return JSON.parse(m.world.get('map_space', m.spaceId).settings).stars.lanes.length === 2; });
    assert.deepEqual((await cfg()).lanes, [[0, star('Vega').id], [star('Sirius').id, star('Procyon').id].sort((x, y) => x - y)]);
    // Select an empty place far away, so no selected star's neighbour arcs are in the way.
    await page.getByTestId('tool-select').click();
    await page.mouse.click(sun[0] + 330, sun[1] + 262);
    // The Sun-Vega lane rises off the straight line by its apex; with arcs off it is straight.
    const pxPerLy = (await h.toPage(at(1, 0)))[0] - sun[0];
    const sh = laneShape(star('Sun'), star('Vega'), sun[0], sun[1], vega[0], vega[1], pxPerLy, true);
    assert.ok(Math.hypot(sh.ax - (sun[0] + vega[0]) / 2, sh.ay - (sun[1] + vega[1]) / 2) > 8, 'the arc is clearly off the straight line');
    const blue = (p: [number, number]) => page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 1, Math.round((y - r.top) * k) - 1, 3, 3).data;
      let best = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 130 && d[i + 2] - d[i] > 25) best++;
      return best;
    }, p);
    assert.ok(await blue([sh.ax, sh.ay]) > 0, 'the lane passes through its apex');
    await h.screenshot('lanes-arc-with-depth');
    await page.getByTestId('star-lane-arcs-toggle').uncheck();
    await page.waitForTimeout(150);
    assert.equal(await blue([sh.ax, sh.ay]), 0, 'with arcs off nothing is drawn at the apex');
    await page.getByTestId('undo').click();
    await page.waitForTimeout(150);
    assert.ok(await blue([sh.ax, sh.ay]) > 0, 'undo brings the arc back');
    // Stalks for the featured star only.
    await page.getByTestId('star-stalks-toggle').check();
    await page.getByTestId('star-depth-for').selectOption('featured');
    await page.waitForTimeout(150);
    const top = [vega[0], vega[1] - star('Vega').height * pxPerLy * 0.6] as [number, number];
    assert.ok(await canvasLight(top) > 90, "Vega's stalk rises above it");
    await h.screenshot('stalk-for-featured-star');
    // Remove a lane from the star's panel.
    await page.getByTestId('tool-select').click();
    await page.mouse.click(sirius[0], sirius[1]);
    await page.getByTestId('star-lane-row').getByRole('button', { name: 'Remove' }).click();
    await page.waitForFunction(() => { const m = (window as any).__mapmaker.store; return JSON.parse(m.world.get('map_space', m.spaceId).settings).stars.lanes.length === 1; });
    await h.saved();
  });

  await h.step('Star options: heights, fewer stars, an invented neighbourhood; undo', async () => {
    /** How many pixels of the map are bright: more stars, more bright pixels. */
    const bright = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 170) n++;
      return n;
    });
    const all = await bright();
    await page.getByTestId('star-heights-toggle').check();
    await page.getByTestId('star-faintest').selectOption('6');
    await page.waitForTimeout(150);
    const few = await bright();
    assert.ok(few < all * 0.9, `hiding the faint stars leaves fewer on the map (${few} against ${all})`);
    assert.ok(await canvasLight(await h.toPage(ll('Sirius'))) > 200, 'Sirius is still shown');
    await h.screenshot('bright-stars-with-heights');
    await page.getByTestId('star-catalogue-toggle').uncheck();
    await page.waitForTimeout(150);
    assert.ok(await canvasLight(await h.toPage(ll('Altair'))) < 110, 'no real stars');
    assert.ok(await bright() < few * 0.8);
    await h.screenshot('no-real-stars');
    for (let i = 0; i < 3; i++) { await page.getByTestId('undo').click(); await page.waitForTimeout(80); }
    assert.equal(await bright(), all, 'undo brings every star back, exactly as it was');
    assert.equal(await h.ownerAt(ll('Vega'), '2400'), UNION, 'the territory was not undone');
    await h.saved();
  });

  await h.step('A shot of the star map exports stars and names as their own passes', async () => {
    await page.getByTestId('mode-present').click();
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    assert.equal(await page.locator('label', { hasText: 'Projection' }).count(), 0, 'a star map has no projection to choose');
    await page.getByTestId('shot-from').fill('2340'); await page.getByTestId('shot-from').press('Enter');
    await page.getByTestId('shot-to').fill('2360'); await page.getByTestId('shot-to').press('Enter');
    await page.getByTestId('shot-seconds').fill('0.25'); await page.getByTestId('shot-seconds').press('Enter');
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('sequence')[0]?.settings.includes('"frames":6'));
    await h.saved();
    await h.screenshot('presentation');
    await page.getByTestId('export-preview').click();
    await page.getByTestId('export-result').waitFor({ timeout: 300000 });
    const dir = ((await page.locator('[data-testid=export-result] .path').textContent()) ?? '').trim();
    const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    const frames = (pass: string) => readdirSync(join(dir, pass)).filter((f) => f.endsWith('.png')).sort().map((f) => join(dir, pass, f));
    const order = ['background', 'fills', 'borders', 'star-lanes', 'stars', 'star-names', 'labels', 'overlays'];
    assert.deepEqual(m.passes.map((p: any) => p.name).sort(), [...order, 'beauty'].sort());
    assert.ok(JSON.stringify(m).includes('HYG'), 'the manifest credits the star catalogue');
    assert.match(readFileSync(join(dir, 'COMPOSITING_GUIDE.txt'), 'utf8'), /HYG/);
    // The stars pass is transparent except at stars; Vega changes hands between the first and last frame.
    const [vx, vy] = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 0, 0.25), ll('Vega'));
    const [ex, ey] = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 0, 0.25), at(-33, -18));
    const stars0 = readPNG(frames('stars')[0]);
    assert.ok(Math.max(...[-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => pixel(stars0, vx + dx, vy + dy)[3]))) > 120, 'Vega is in the stars pass');
    assert.equal(pixel(stars0, ex, ey)[3], 0, 'empty space is transparent in the stars pass');
    assert.equal(pixel(readPNG(frames('fills')[0]), vx + 6, vy + 6)[3], 0, 'frame 1 (2340): Vega unclaimed');
    assert.ok(pixel(readPNG(frames('fills')[5]), vx + 6, vy + 6)[3] > 60, 'frame 6 (2360): Vega claimed');
    // Stacked with Premiere's Normal blend, the passes reproduce the full picture.
    for (const f of [0, 5]) {
      const beauty = readPNG(frames('beauty')[f]);
      const n = beauty.width * beauty.height;
      const comp = compositeOver(order.map((p) => readPNG(frames(p)[f])), n);
      let sum = 0, bad = 0;
      for (let i = 0; i < n; i++) {
        let d = 0;
        for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(comp[i * 4 + c] - beauty.data[i * 4 + c]));
        sum += d; if (d > 12) bad++;
      }
      assert.ok(sum / n < 1 && bad / n < 0.01, `frame ${f}: stacked passes match the beauty pass (mean ${(sum / n).toFixed(3)}, ${bad} pixels off)`);
    }
  });

  await h.step('Close and reopen: the star map and its history are intact; Earth is untouched', async () => {
    await page.getByTestId('mode-world').click();
    await page.reload();
    await page.getByText('Star Map Test').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.locator('header select').first().selectOption({ label: 'Local space' });
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.stars);
    assert.equal(await h.ownerAt(ll('Vega'), '2400'), UNION);
    assert.equal(await h.ownerAt(ll('Vega'), '2300'), null);
    await page.locator('header select').first().selectOption({ label: 'Earth' });
    assert.equal(await page.getByTestId('star-options').count(), 0);
    assert.match((await page.locator('.scalebar').textContent()) ?? '', /km/);
    assert.equal(await h.ownerAt([0, 0], '2400'), null, 'nothing was drawn on Earth');
    await h.screenshot('earth-untouched');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
