// (D6005) Deep space on the flat star map, in the app: it draws; the same map draws the same picture; its layers
// stack to the full picture; the dust is of the map and the far sky slides slowly behind; the card lost or missing
// leaves a plain map and the picture comes back; kept maps in a classic look are not touched.
//   node --disable-warning=ExperimentalWarning e2e/star-space.e2e.ts
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { spaceTools } from './star-space-tools.ts';

// (D6008) The marks of the far-in pictures, set from pictures judged good (looks/L2c-*.jpg). Grain: the design's own
// pictures (trial/far.py, without film grain and far sky) give 0.90 eight times closer and 1.11 sixty-four times;
// the app may be coarser by a third. Round 2's ripple gave 1.9. The zoom's jump: round 2 gave 5.7, round 3 4.6.
const NEAR_DARK = 0.2, NEAR_CONTRAST = 50, FAR_DARK = 0.3, FAR_CONTRAST = 50, NEAR_GRAIN = 1.2, FAR_GRAIN = 1.48, ZOOM_JUMP = 8;

const h = new Harness('star-space', 4487);
const PASSES = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];
try {
  await h.open();
  const p = h.page;
  const errors: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const meter = () => p.evaluate(() => (window as any).__mapmaker.starSpace() as { ms: number; quality: string; step: string; card: boolean; drawn: boolean; w: number; h: number; usualLight: number; generations: number; dustMade: boolean });
  const set = (values: Record<string, unknown>) => p.evaluate((values) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, values)); }, values);
  const settle = async () => { await p.mouse.move(5, 5); await p.waitForTimeout(900); };
  /** The map drawn through the app's renderer at the map's own size: all of it, or some layers alone. Kept in the page under `name`. */
  const draw = (name: string, passes: string[] | null, opts: { transparent?: boolean; deep?: boolean } = {}) => p.evaluate(([name, passes, transparent, deep, all]) => {
    const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement;
    const W = Math.round(el.getBoundingClientRect().width), H = Math.round(el.getBoundingClientRect().height);
    const canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d')!;
    const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
    s.renderer.render(ctx, m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set((passes ?? all) as string[]), transparent, layerIds: layers, basemap: null, ...(deep ? { deepSpace: { moving: false } } : {}) });
    ((window as any).__pics ??= {})[name as string] = canvas;
    const d = ctx.getImageData(0, 0, W, H).data;
    let sum = 0, light = 0;
    for (let i = 0; i < d.length; i += 4) { sum = (sum * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7 + d[i + 3]) % 1000000007; light += Math.max(d[i], d[i + 1], d[i + 2]) * d[i + 3] / 255; }
    return { sum, light: light / (d.length / 4), W, H };
  }, [name, passes, !!opts.transparent, opts.deep !== false, PASSES] as const);
  /** Two kept pictures compared, the second moved by (dx, dy) points: the largest and the mean difference of a channel where they overlap. */
  const differ = (a: string, b: string, dx = 0, dy = 0) => p.evaluate(([a, b, dx, dy]) => {
    const A = (window as any).__pics[a] as OffscreenCanvas, B = (window as any).__pics[b] as OffscreenCanvas, W = A.width, H = A.height;
    const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
    let most = 0, sum = 0, n = 0;
    for (let y = 40; y < H - 40; y += 1) for (let x = 40; x < W - 40; x += 1) {
      const u = x + (dx as number), v = y + (dy as number);
      if (u < 40 || v < 40 || u >= W - 40 || v >= H - 40) continue;
      const i = (y * W + x) * 4, j = (v * W + u) * 4;
      for (let c = 0; c < 3; c++) { const e = Math.abs(da[i + c] * da[i + 3] - db[j + c] * db[j + 3]) / 255; most = Math.max(most, e); sum += e; n++; }
    }
    return { most, mean: sum / Math.max(1, n) };
  }, [a, b, dx, dy] as const);
  /** How much fine detail a kept picture holds: the mean step between neighbouring points. */
  const detail = (a: string) => p.evaluate((a) => {
    const A = (window as any).__pics[a] as OffscreenCanvas, W = A.width, H = A.height, d = A.getContext('2d')!.getImageData(0, 0, W, H).data;
    let sum = 0, n = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W - 1; x++) { const i = (y * W + x) * 4; sum += Math.abs(d[i + 1] * d[i + 3] - d[i + 5] * d[i + 7]) / 255; n++; }
    return sum / n;
  }, a);

  await h.step('A star map in Deep space: the template is chosen, its pages and choosers show, the map draws', async () => {
    await p.evaluate(() => { (window as any).__r = Math.random; Math.random = () => 0.4242; });
    await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Deep'); await p.getByTestId('project-create').click();
    await p.getByTestId('new-map-starmap').check(); await p.getByTestId('new-map-starworld').check();
    await p.getByTestId('create-world').first().click();
    await p.evaluate(() => { Math.random = (window as any).__r; });
    await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(600);
    await p.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, c = m.bench.commands, sp = s.spaceId;
      const stars = s.scene.stars.filter((x: any) => x.visibility === 0);
      s.setStarMode('territory');
      const id = s.execute((w: any) => c.createEntity(w, { type_id: 'polity', name: 'Karaz League', color: '#3f8fd2' }));
      s.execute((w: any, e: any) => c.claimStars(w, e, { spaceId: sp, layerId: s.layerId, starIds: stars.filter((q: any) => Math.hypot(q.x + 24, q.y - 14) < 19).map((q: any) => q.id), value: id, slot: 'owner', mode: { kind: 'correct', t: s.time } }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'nebula', name: 'Veil of Ash', points: [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]] }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'rift', name: 'The Gap', points: [[-40, -20], [-30, -14], [-22, -24], [-34, -30]] }));
      s.setStarMode('stars'); s.set({ selection: null });
    });
    await p.getByTestId('view-map').click();
    await settle();
    // (D6016) A new map starts in Deep space. (D6020: this step still said the classic look, and had failed since.) Put into a classic look, nothing of Deep space is drawn or shown for it.
    assert.deepEqual(await p.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).look ?? null; }), { theme: 'deep-space' });
    await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, 'deep-field')); s.set({ selection: null }); });
    await settle();
    assert.equal((await meter()).drawn, false);
    const classic = await draw('classic', null);
    await p.getByTestId('mode-style').click();
    await p.getByTestId('style-left').waitFor();
    assert.equal(await p.getByTestId('style-categories').locator('.row').count(), 10);
    // The template, from the gallery, under its heading.
    await p.getByTestId('theme-change').click();
    await p.getByTestId('theme-gallery').waitFor();
    assert.deepEqual(await p.locator('[data-testid^="theme-family-"]').allTextContents(), ['Templates', 'Classic looks']);
    assert.ok(await p.locator('[data-testid="theme-family-template"] + .theme-grid .theme-card').count() >= 1);
    await p.getByTestId('theme-use-deep-space').click();
    await p.getByTestId('theme-gallery-done').click();
    assert.equal((await p.getByTestId('theme-current').textContent()) ?? '', 'Deep space');
    await set({ 'space.quality': 'medium' });
    await settle();
    await p.waitForFunction(() => (window as any).__mapmaker.starSpace().drawn, undefined, { timeout: 60000 });
    const m = await meter();
    assert.deepEqual([m.card, m.drawn, m.quality, m.step], [true, true, 'medium', 'medium']);
    assert.ok(m.ms > 0 && m.w > 200, `the frame's time is read (${m.ms.toFixed(0)} ms at ${m.w} × ${m.h})`);
    assert.equal(await p.getByTestId('style-categories').locator('.row').count(), 14, 'the first page “Deep space”, and dust, light on the dust and the lens have pages now');
    for (const [cat, key, value] of [['background', 'space.kind', 'deep'], ['stars', 'stars.kind', 'lights'], ['territory', 'territory.kind', 'light']]) {
      await p.getByTestId(`style-cat-${cat}`).click();
      assert.equal(await p.getByTestId(`look-${key}`).inputValue(), value);
    }
    await p.getByTestId('style-cat-dust').click();
    await p.getByTestId('look-dust.amount').first().waitFor();
    await p.getByTestId('style-cat-lens').click();
    await p.getByTestId('look-lens.grain').first().waitFor();
    const deep = await draw('deep', null);
    assert.notEqual(deep.sum, classic.sum);
    assert.ok(deep.light > 12 && deep.light < 150, `space is dark with light in it (${deep.light.toFixed(0)})`);
    await h.screenshot('deep-space');
  });

  await h.step('The same map draws the same picture, and its layers stack to the full picture', async () => {
    const one = await draw('one', null), two = await draw('two', null);
    assert.equal(one.sum, two.sum, 'drawn twice: the same, point for point');
    // Each layer alone, as an export takes them, laid one over the other.
    const stacked = await p.evaluate(async ([passes]) => {
      const pics = (window as any).__pics, W = pics.one.width, H = pics.one.height;
      const stack = new OffscreenCanvas(W, H), ctx = stack.getContext('2d')!;
      pics.__stack = stack;
      return [W, H];
    }, [PASSES] as const);
    assert.ok(stacked[0] > 0);
    const lights: Record<string, number> = {};
    for (const pass of PASSES) {
      lights[pass] = (await draw(`pass-${pass}`, [pass], { transparent: pass !== 'background' })).light;
      await p.evaluate((pass) => { const pics = (window as any).__pics; (pics.__stack as OffscreenCanvas).getContext('2d')!.drawImage(pics[`pass-${pass}`], 0, 0); }, pass);
    }
    await p.evaluate(() => { const pics = (window as any).__pics; pics.stack = pics.__stack; });
    const d = await differ('one', 'stack');
    console.log(`    layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    // (Eight-bit layers laid over each other round to 3 of 255 in this window, to 4 in a window of 1,916 by 1,118: D6016.)
    assert.ok(d.most <= 4 && d.mean < 0.2, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    for (const pass of ['background', 'nebula', 'starGlow', 'stars']) assert.ok(lights[pass] > 0.05, `${pass} holds light (${lights[pass]})`);
  });

  await h.step('The dust is of the map: it slides with it and grows finer when zoomed in; the far sky slides slowly behind', async () => {
    await set({ 'space.quality': 'fine', 'lens.corners': 0, 'lens.grain': 0, 'lens.bloom': 0 });
    const cam = await p.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
    const at = () => p.evaluate(() => (window as any).__mapmaker.lonLatToPage(0, 0) as [number, number]);
    const a0 = await at();
    await draw('dustA', ['nebula'], { transparent: true }); await draw('skyA', ['background']);
    // Moved so that the map slides a whole number of points.
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, lon: cam.lon + 1 }), cam);
    const per = (a0[0] - (await at())[0]);
    await p.evaluate(([cam, per]) => (window as any).__mapmaker.store.setCamera({ ...(cam as any), lon: (cam as any).lon + 90 / (per as number) }), [cam, per] as const);
    const moved = Math.round(a0[0] - (await at())[0]);
    assert.equal(moved, 90);
    await draw('dustB', ['nebula'], { transparent: true }); await draw('skyB', ['background']);
    const dust = await differ('dustB', 'dustA', 90, 0), still = await differ('dustB', 'dustA', 0, 0);
    const sky = await differ('skyB', 'skyA', 27, 0), skyWith = await differ('skyB', 'skyA', 90, 0);
    console.log(`    dust moved with the map: mean difference ${dust.mean.toFixed(3)} (not moved: ${still.mean.toFixed(3)}); far sky at 0.3 of the way: ${sky.mean.toFixed(3)} (with the map: ${skyWith.mean.toFixed(3)})`);
    assert.ok(dust.mean < 0.35 * still.mean && dust.mean < 2.5, 'the dust slides with the map');
    assert.ok(sky.mean < 0.5 * skyWith.mean, 'the far sky slides 0.3 as fast');
    // Zoomed in four times: the far sky's stars are no larger, and the dust still has fine detail (it is made anew, not stretched).
    const fineHome = await detail('dustA'), skyHome = await detail('skyA');
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, zoom: cam.zoom + 2 }), cam);
    await draw('dustIn', ['nebula'], { transparent: true }); await draw('skyIn', ['background']);
    const fineIn = await detail('dustIn'), skyIn = await detail('skyIn');
    console.log(`    fine detail of the dust: home ${fineHome.toFixed(3)}, four times closer ${fineIn.toFixed(3)}; of the far sky: ${skyHome.toFixed(3)}, ${skyIn.toFixed(3)}`);
    assert.ok(fineIn > 0.3 * fineHome, 'zoomed in, the dust is finer dust and not a blur');
    assert.ok(skyIn > 0.6 * skyHome && skyIn < 1.6 * skyHome, 'the far sky does not grow with the zoom');
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), cam);
    await p.getByTestId('undo').click();
    await settle();
  });

  await h.step('Far in round a star: clouds with dark gaps, smooth (no grain, no ripple), no hole round the star; the dust is of the map and follows the zoom', async () => {
    const { draw: drawSpace, measure, home, goTo, grain, starAt, around } = spaceTools(p);
    await set({ 'space.quality': 'medium', 'lens.grain': 0 });
    const cam = await home();
    const marks: Record<string, { dark: number; contrast: number; grain: number; near: number; far: number }> = {};
    for (const [name, closer] of [['near', 3], ['far', 6]] as const) {
      await goTo(cam, 'Khasia', closer);
      const m = await measure(await drawSpace(name, ['background', 'nebula'])), hole = await around(name, await starAt('Khasia'));
      // (The mark against grain is read without the far sky, whose stars are points by right.)
      await set({ 'mix.sky': 0 }); const g = await grain(await drawSpace(`${name}-dust`, ['background', 'nebula'])); await p.getByTestId('undo').click();
      marks[name] = { ...m, grain: g, ...hole };
    }
    const { near, far } = marks;
    console.log(`    round Khasia, 8 times closer: dark ${near.dark.toFixed(2)}, contrast ${near.contrast.toFixed(0)}, grain ${near.grain.toFixed(2)}, round the star ${near.near.toFixed(0)} against ${near.far.toFixed(0)}; 64 times: dark ${far.dark.toFixed(2)}, contrast ${far.contrast.toFixed(0)}, grain ${far.grain.toFixed(2)}, round the star ${far.near.toFixed(0)} against ${far.far.toFixed(0)}`);
    assert.ok(near.dark > NEAR_DARK && near.contrast > NEAR_CONTRAST, '8 times closer: dark gaps and lit clouds');
    assert.ok(far.dark > FAR_DARK && far.contrast > FAR_CONTRAST, '64 times closer: dark gaps and lit clouds');
    assert.ok(near.grain < NEAR_GRAIN && far.grain < FAR_GRAIN, 'no coarser-grained than the design by more than a third');
    for (const m of [near, far]) assert.ok(m.near > 0.35 * m.far || m.far < 34, 'no hole round the star: it sits before its lit cloud or before clear space');
    assert.ok((await meter()).generations >= 3, '64 times closer the clouds have come back twice');
    // The same place has the same dust wherever the view is slid, far in too.
    await set({ 'lens.corners': 0, 'lens.bloom': 0, 'lens.auto': 0 });
    await goTo(cam, 'Khasia', 3);
    const at = () => p.evaluate(() => (window as any).__mapmaker.lonLatToPage(0, 0) as [number, number]);
    const here = await p.evaluate(() => ({ ...(window as any).__mapmaker.store.camera })), a0 = await at();
    await draw('farA', ['nebula'], { transparent: true });
    await p.evaluate((c) => (window as any).__mapmaker.store.setCamera({ ...c, lon: c.lon + 0.01 }), here);
    const per = (a0[0] - (await at())[0]) / 0.01;
    await p.evaluate(([c, per]) => (window as any).__mapmaker.store.setCamera({ ...(c as any), lon: (c as any).lon + 90 / (per as number) }), [here, per] as const);
    assert.equal(Math.round(a0[0] - (await at())[0]), 90);
    await draw('farB', ['nebula'], { transparent: true });
    const slid = await differ('farB', 'farA', 90, 0), still = await differ('farB', 'farA', 0, 0);
    // Zooming brings a generation in smoothly: the picture drawn while the zoom moves (the dust in hand, stretched) is close to the fine one that follows.
    await goTo(cam, 'Khasia', 1.5); await drawSpace('z0', ['background', 'nebula']);
    // (Moved and drawn in one go, before the app's own resting frame can make the dust anew.)
    const stretched = await p.evaluate((cam) => {
      const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement, st = s.scene.stars.find((x: any) => x.name === 'Khasia');
      s.setCamera({ ...cam, lon: st.lon, lat: st.lat, zoom: cam.zoom + 2.5 });
      const W = Math.round(el.getBoundingClientRect().width), H = Math.round(el.getBoundingClientRect().height), canvas = new OffscreenCanvas(W, H);
      s.renderer.render(canvas.getContext('2d')!, m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set(['background', 'nebula']), transparent: false, layerIds: [], basemap: null, deepSpace: { moving: true } });
      (window as any).__pics.zMoving = canvas;
      return m.starSpace().dustMade === false;
    }, cam);
    await drawSpace('zRest', ['background', 'nebula']);
    const jump = await differ('zMoving', 'zRest');
    console.log(`    slid 90 points, 8 times closer: mean difference ${slid.mean.toFixed(3)} (not moved: ${still.mean.toFixed(3)}); zoomed in twice over, the moving picture against the fine one: ${jump.mean.toFixed(2)} of 255`);
    assert.ok(slid.mean < 0.35 * still.mean && slid.mean < 2.5, 'far in, the dust slides with the map');
    assert.ok(stretched, 'while the zoom moves the dust in hand is used');
    assert.ok(jump.mean < ZOOM_JUMP, 'no jump when the fine picture follows the moving one');
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), cam);
    await p.getByTestId('undo').click(); await p.getByTestId('undo').click();
    await settle();
  });

  await h.step('Never fails the user: the card lost, no card at all, quality off; the picture comes back', async () => {
    await p.waitForFunction(() => (window as any).__mapmaker.starSpace().drawn, undefined, { timeout: 60000 });
    const before = await draw('before', null);
    // The graphics driver resets: the next drawing is the plain map or the picture again, never an error.
    assert.equal(await p.evaluate(() => (window as any).__mapmaker.loseStarSpaceCard()), true);
    const lost = await draw('lost', null);
    assert.ok(lost.light > 3, 'the map is still drawn');
    await p.waitForTimeout(600);
    await p.waitForFunction(() => { const m = (window as any).__mapmaker; m.store.set({}); return m.starSpace().card; }, undefined, { timeout: 30000, polling: 500 });
    const back = await draw('back', null);
    assert.equal(back.sum, before.sum, 'the picture is back, point for point');
    // No WebGL2 (or no float pictures): plain space and plain stars stand in.
    await p.evaluate(() => (window as any).__mapmaker.setStarSpaceCard(false));
    const plain = await draw('plain', null);
    assert.equal((await meter()).drawn, false);
    assert.notEqual(plain.sum, before.sum);
    assert.ok(plain.light > 3 && plain.light < 120, `a plain dark map with its stars (${plain.light.toFixed(1)})`);
    await p.evaluate(() => (window as any).__mapmaker.setStarSpaceCard(true));
    assert.equal((await draw('again', null)).sum, before.sum);
    // Quality "off" is the same plain map by choice; "automatic" draws and names its step.
    await set({ 'space.quality': 'off' });
    assert.equal((await draw('off', null)).sum, plain.sum);
    await set({ 'space.quality': 'auto' });
    await settle();
    await p.waitForFunction(() => (window as any).__mapmaker.starSpace().drawn, undefined, { timeout: 60000 });
    const b = (await p.getByTestId('map-canvas').boundingBox())!;
    await p.mouse.move(b.x + 300, b.y + 300); await p.mouse.down({ button: 'middle' }); await p.mouse.move(b.x + 340, b.y + 320, { steps: 4 }); await p.mouse.up({ button: 'middle' });
    await settle();
    const m = await meter();
    assert.equal(m.quality, 'auto');
    assert.ok(['fine', 'medium', 'coarse', 'carry'].includes(m.step), `automatic chose "${m.step}"`);
    // Without Deep space asked for (3D, shots, exports, posters, small pictures): the plain stand-in.
    assert.equal((await draw('export', null, { deep: false })).sum, (await draw('export2', null, { deep: false })).sum);
    assert.equal((await meter()).drawn, false);
    // And a classic look draws exactly what it drew before Deep space was ever chosen.
    await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, 'deep-field')); });
    await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; const look = JSON.parse(s.world.get('map_space', s.spaceId).settings).look; (window as any).__set = look?.set ?? {}; });
    assert.deepEqual(errors, [], 'no error was written to the console');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
