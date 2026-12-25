// (D6020) Dust placed by hand, in the app: a region of the kind "Dust cloud" is made with the Region tool as a nebula
// is; in Deep space it is dust (it changes the picture where it lies and nowhere else, its own settings reach the
// picture, hidden or not yet open it leaves the picture as it was); the look's dust at nothing leaves only the drawn
// clouds, by one button; in 3D it stays where it is; an export's layers stack and a large picture in tiles has no
// seam through a cloud; in the other looks it is a region with its own drawing, its name and a row in the key.
//   node --disable-warning=ExperimentalWarning e2e/star-space-clouds.e2e.ts
// (A smaller window than the other tests': some 80 pictures are drawn. MAPMAKER_E2E_VIEWPORT sets another.)
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { spaceTools, planMap, PASSES } from './star-space-tools.ts';
import { THEMES } from '../src/star-look/themes.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1100x680';
const h = new Harness('star-space-clouds', 4486);
try {
  await h.open();
  const p = h.page, t = spaceTools(p);
  const errors: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await planMap(p);
  await p.getByTestId('home-view').click(); await p.waitForTimeout(600);
  const store = <T,>(js: string) => p.evaluate((js) => new Function('m', 's', `return (${js});`)((window as any).__mapmaker, (window as any).__mapmaker.store), js) as Promise<T>;
  const until = (js: string) => p.waitForFunction((js) => new Function('m', 's', `return (${js});`)((window as any).__mapmaker, (window as any).__mapmaker.store), js, { timeout: 8000 });
  const regions = () => store<Array<{ id: string; kind: string; name: string; visible: boolean }>>('s.world.all("star_region").filter((r) => r.space_id === s.spaceId).map((r) => ({ id: r.id, kind: r.kind, name: r.name, visible: !!r.visible }))');
  const update = (id: string, patch: Record<string, unknown>) => p.evaluate(([id, patch]) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.updateRegion(w, id, patch)); }, [id, patch] as const);
  const add = (input: Record<string, unknown>) => p.evaluate((input) => { const m = (window as any).__mapmaker, s = m.store; const id = s.execute((w: any) => m.bench.commands.addRegion(w, s.spaceId, input)); s.set({ selection: null }); return id as string; }, input);
  const theme = (id: string) => p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, id)); }, id);
  const cam = (c: Record<string, number>) => p.evaluate((c) => { const s = (window as any).__mapmaker.store; s.cameras.set(s.spaceId, c); s.setCamera(c); }, c);
  /**
   * Two kept pictures compared about a region as the map last drew it: how many points differ (by more than `by` of
   * 255) inside its outline, widened by `grow` times its size (a cloud has no hard edge), and how many outside.
   */
  const about = (a: string, b: string, id: string, grow = 0.75, by = 2) => p.evaluate(([a, b, id, grow, by]) => {
    const s = (window as any).__mapmaker.store, ring = (s.renderer.lastRegions as Array<{ id: string; ring: Array<[number, number]> }>).find((r) => r.id === id)?.ring;
    if (!ring) return null;
    const A = (window as any).__pics[a as string] as OffscreenCanvas, B = (window as any).__pics[b as string] as OffscreenCanvas, W = A.width, H = A.height;
    const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
    let area = 0; for (let i = 0; i < ring.length; i++) { const q = ring[i], r = ring[(i + 1) % ring.length]; area += q[0] * r[1] - r[0] * q[1]; }
    const reach = (grow as number) * Math.sqrt(Math.abs(area) / 2);
    const within = (x: number, y: number): boolean => {
      let inside = false, near = Infinity;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        const dx = xj - xi, dy = yj - yi, k = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1)));
        near = Math.min(near, Math.hypot(x - xi - k * dx, y - yi - k * dy));
      }
      return inside || near <= reach;
    };
    let inside = 0, outside = 0, mostOut = 0, points = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, e = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
      const w = within(x, y);
      if (w) points++;
      if (e > (by as number)) { if (w) inside++; else { outside++; mostOut = Math.max(mostOut, e); } }
    }
    return { inside, outside, mostOut, points, all: W * H };
  }, [a, b, id, grow, by] as const);
  const flat = await t.home();
  let cloud = '';

  await h.step('A dust cloud is drawn with the Region tool as a nebula is: its kind is in the list, it is named on the map, kept, and shown in the lists', async () => {
    await p.getByTestId('mode-stars').click().catch(() => undefined);
    await p.keyboard.press('e');
    const kinds = await p.getByTestId('region-kind').locator('option').allInnerTexts();
    assert.deepEqual(kinds.slice(0, 2), ['Nebula', 'Dust cloud']);
    await p.getByTestId('region-kind').selectOption('dust');
    await p.getByTestId('region-draw').click();
    const box = (await p.getByTestId('map-canvas').boundingBox())!;
    // Round a stretch of open space left of the middle (the plan's map has its nebula above and its rift below).
    const ring: Array<[number, number]> = [[-8, -3], [0, -7], [9, -6], [13, 0], [8, 6], [-2, 7], [-9, 3]];
    for (const [x, y] of ring) { const q = await t.placeOf(x * 0.9 - 12, y * 0.9 - 6); await p.mouse.click(box.x + q[0], box.y + q[1]); }
    assert.match(await p.getByTestId('region-draft').innerText(), /7 points/);
    await p.keyboard.press('Enter');
    await until('s.world.all("star_region").some((r) => r.kind === "dust")');
    await p.getByTestId('region-panel').waitFor();
    await until('document.activeElement?.dataset?.testid === "name-on-map"');
    await p.keyboard.type('Ash Drift');
    await p.keyboard.press('Enter');
    await until('s.world.all("star_region").some((r) => r.name === "Ash Drift")');
    const made = (await regions()).find((r) => r.kind === 'dust')!;
    cloud = made.id;
    assert.equal(await p.getByTestId('region-panel-kind').inputValue(), 'dust');
    assert.match(await p.getByTestId('region-style').innerText(), /Style this dust cloud/);
    await p.keyboard.press('Escape'); await p.keyboard.press('v');
    await p.evaluate(() => { (window as any).__mapmaker.store.set({ selection: null }); });
    await cam(flat);
  });

  await h.step('In Deep space it is dust: with the look\'s dust at nothing the picture changes where the cloud lies and nowhere else; hidden, or before its time, it leaves the picture as it was', async () => {
    await t.set({ 'dust.amount': 0 });
    await update(cloud, { visible: false });
    await t.draw('none');
    await update(cloud, { visible: true });
    await t.draw('own');
    const a = (await about('none', 'own', cloud))!;
    console.log(`    the cloud alone: ${a.inside} points changed inside its outline (of ${a.points} there), ${a.outside} outside (largest ${a.mostOut} of 255; the picture has ${a.all})`);
    assert.ok(a.inside > a.points * 0.25 && a.inside > 2000, `the cloud is seen where it lies (${a.inside} of ${a.points} points)`);
    assert.ok(a.outside <= a.inside * 0.01, `and nowhere else (${a.outside} points outside, largest ${a.mostOut})`);
    // It is lit dust, not a flat patch: light and dark in it.
    const ring = await store<Array<[number, number]>>(`s.renderer.lastRegions.find((r) => r.id === ${JSON.stringify(cloud)}).ring`);
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
    const inBox: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    const lit = await t.measure('own', inBox), bare = await t.measure('none', inBox);
    console.log(`    in the cloud's box: mean lightness ${bare.mean.toFixed(1)} without, ${lit.mean.toFixed(1)} with; contrast ${bare.contrast} to ${lit.contrast}`);
    assert.ok(lit.mean > bare.mean + 3 && lit.contrast > bare.contrast + 8, 'lit by the stars, with light and dark in it');
    // Hidden again: the picture before, point for point. And a cloud that opens later is not there yet.
    await update(cloud, { visible: false });
    await t.draw('hidden');
    assert.equal((await t.changed('none', 'hidden', 0)).points, 0);
    await update(cloud, { visible: true });
    const later = await store<{ day: number }>('({ ...s.time, day: s.time.day + 400 })');
    await update(cloud, { opens: later });
    await t.draw('notYet');
    assert.equal((await t.changed('none', 'notYet', 0)).points, 0, 'before it opens it is not drawn');
    await update(cloud, { opens: null });
    await t.draw('ownAgain');
    assert.equal((await t.changed('own', 'ownAgain', 0)).points, 0, 'and the same cloud again');
    await h.screenshot('own-clouds');
  });

  await h.step('Only the drawn clouds are left with the look\'s dust at nothing: one button on the Deep space page, and one back; the hint says so', async () => {
    // (The map has another size beside the Looks' panels: its pictures are compared among themselves.)
    await p.getByTestId('mode-style').click();
    await p.getByTestId('space-panel').waitFor();
    await p.waitForTimeout(400);
    await t.draw('own');
    await t.set({ 'dust.amount': undefined });
    await t.draw('withDust');
    const d = (await about('own', 'withDust', cloud))!;
    assert.ok(d.outside > d.all * 0.2, `the look's own dust lies all over the map (${d.outside} points outside the cloud)`);
    const button = p.getByTestId('space-own-clouds');
    assert.match(await button.innerText(), /Only my own clouds/);
    await button.click();
    await p.waitForTimeout(200);
    await t.draw('byButton');
    assert.equal((await t.changed('own', 'byButton', 0)).points, 0, 'the button leaves the picture of the drawn clouds alone');
    assert.match(await button.innerText(), /The look’s dust too/);
    // One step of Undo brings the dust back; the button does too.
    const was = await store<number>('s.world.revision');
    await p.evaluate(() => { (window as any).__mapmaker.store.undo(); });
    await p.waitForFunction((was) => (window as any).__mapmaker.store.world.revision !== was, was, { timeout: 5000 });
    await t.draw('undone');
    assert.equal((await t.changed('withDust', 'undone', 0)).points, 0);
    await button.click(); await p.waitForTimeout(200); await button.click(); await p.waitForTimeout(200);
    await t.draw('back');
    assert.equal((await t.changed('withDust', 'back', 0)).points, 0, 'and back');
    // The amount's own hint says what is left at nothing.
    assert.match(await p.getByTestId('space-panel').innerHTML(), /only the clouds you drew yourself/);
    await p.getByTestId('mode-stars').click();
    await p.waitForTimeout(400);
  });

  await h.step('What the cloud sets for itself reaches the picture: amount, softness, raggedness, another arrangement, a colour of its own; at amount nothing it is gone', async () => {
    await t.set({ 'dust.amount': 0 });
    await t.draw('base');
    const own = async (values: Record<string, unknown>, name: string) => { await t.set(values, { level: 'region', id: cloud }); await t.draw(name); const a = (await about('base', name, cloud))!; await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.clearLook(w, s.spaceId, [{ level: 'region', id }])); }, cloud); return a; };
    for (const [name, values] of [['more', { 'region.strength': 2.4 }], ['sharp', { 'region.soft': 0 }], ['soft', { 'region.soft': 2 }], ['ragged', { 'region.ragged': 2 }], ['smooth', { 'region.ragged': 0 }], ['other', { 'region.seed': 7 }], ['red', { 'region.colour': '#c0452a' }]] as Array<[string, Record<string, unknown>]>) {
      const a = await own(values, name);
      console.log(`    ${name}: ${a.inside} points changed inside, ${a.outside} outside`);
      assert.ok(a.inside > 600, `${name} changes the cloud (${a.inside} points)`);
      assert.ok(a.outside <= a.inside * 0.02 + 5, `${name} changes nothing else (${a.outside} points outside)`);
    }
    // Its own colour tints it: redder than plain dust.
    const ring = await store<Array<[number, number]>>(`s.renderer.lastRegions.find((r) => r.id === ${JSON.stringify(cloud)}).ring`);
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
    const inBox: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    const plain = await t.measure('base', inBox), red = await t.measure('red', inBox);
    console.log(`    red over blue in the cloud: ${plain.warm.toFixed(2)} plain, ${red.warm.toFixed(2)} with a red colour of its own`);
    assert.ok(red.warm > plain.warm * 1.15);
    // At amount nothing only its name is left: space itself is the sky without it.
    await t.set({ 'region.strength': 0 }, { level: 'region', id: cloud });
    await t.draw('gone');
    assert.ok((await about('base', 'gone', cloud))!.inside > 2000);
    await t.draw('goneSpace', ['background', 'nebula']);
    await update(cloud, { visible: false });
    await t.draw('hiddenSpace', ['background', 'nebula']);
    assert.equal((await t.changed('goneSpace', 'hiddenSpace', 0)).points, 0, 'at amount nothing it is the sky without it');
    await update(cloud, { visible: true });
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.clearLook(w, s.spaceId, [{ level: 'region', id }])); }, cloud);
    await t.draw('base2');
    assert.equal((await t.changed('base', 'base2', 0)).points, 0, 'its settings cleared, the cloud is as it was');
  });

  await h.step('With the look\'s dust on it joins it: more dust where it lies, the rest of the map untouched but where its shadow falls', async () => {
    await t.set({ 'dust.amount': undefined });
    await update(cloud, { visible: false });
    await t.draw('dustOnly');
    await update(cloud, { visible: true });
    await t.draw('dustAndCloud');
    const a = (await about('dustOnly', 'dustAndCloud', cloud, 0.75, 3))!;
    console.log(`    over the look's dust: ${a.inside} points changed inside, ${a.outside} outside (of ${a.all})`);
    assert.ok(a.inside > 1500, `the cloud shows over the look's own dust (${a.inside})`);
    assert.ok(a.outside < a.all * 0.05, `the rest of the map is left alone (${a.outside})`);
    const s = await t.sound('dustAndCloud');
    assert.ok(s.burnt < 0.03 && s.black < 0.7, `a sound picture (${JSON.stringify(s)})`);
  });

  await h.step('In 3D it stands in the dust\'s layer where it lay on the flat map; an export\'s layers stack and a large picture in tiles has no seam through it', async () => {
    await t.set({ 'dust.amount': 0 });
    // From straight above, 3D is the flat picture: the cloud stays where it is.
    await cam({ ...flat, tilt: 0.01, eye: 150 } as Record<string, number>);
    await p.getByTestId('view-3d').click(); await p.waitForTimeout(600);
    await cam({ ...flat, tilt: 50, eye: 150 } as Record<string, number>);
    await update(cloud, { visible: false });
    await t.draw('deepNone');
    await update(cloud, { visible: true });
    await t.draw('deepOwn');
    const where = await p.evaluate(() => {
      const A = (window as any).__pics.deepNone as OffscreenCanvas, B = (window as any).__pics.deepOwn as OffscreenCanvas, W = A.width, H = A.height;
      const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
      let n = 0, sx = 0, sy = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])) > 3) { n++; sx += x; sy += y; } }
      return { n, x: n ? sx / n : 0, y: n ? sy / n : 0 };
    });
    const ring = await store<Array<[number, number]>>(`s.renderer.lastRegions.find((r) => r.id === ${JSON.stringify(cloud)})?.ring ?? []`);
    assert.ok(ring.length > 3, 'the cloud is known to the map in 3D');
    const mx = ring.reduce((q, r) => q + r[0], 0) / ring.length, my = ring.reduce((q, r) => q + r[1], 0) / ring.length;
    const wide = Math.max(...ring.map((q) => q[0])) - Math.min(...ring.map((q) => q[0]));
    console.log(`    in 3D: ${where.n} points changed, about (${where.x.toFixed(0)}, ${where.y.toFixed(0)}); the cloud's outline on the map's plane is about (${mx.toFixed(0)}, ${my.toFixed(0)}), ${wide.toFixed(0)} wide`);
    assert.ok(where.n > 1500, 'the cloud is seen in 3D');
    assert.ok(Math.hypot(where.x - mx, where.y - my) < wide * 0.6, 'where it lies on the map');
    await p.getByTestId('view-map').click(); await p.waitForTimeout(600);
    await cam(flat);
    // Layers and tiles, on the flat map with the look's dust on (as a poster is made).
    await t.set({ 'dust.amount': undefined });
    const pic = (name: string, what: 'all' | 'stack', k: number) => p.evaluate(([name, what, k, ALL]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, pics = ((window as any).__pics ??= {});
      const el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement, W = Math.round(el.getBoundingClientRect().width) * (k as number), H = Math.round(el.getBoundingClientRect().height) * (k as number);
      const shot = B.defaultShot(s.spaceId, { ...s.camera }, s.time, s.time, 24, 0);
      const defs = what === 'stack' ? (ALL as string[]).map((q) => ({ name: q, passes: [q], overlays: false, background: q === 'background' })) : [{ name: 'all', passes: ALL, overlays: false, background: true }];
      const renderer = new B.MapRenderer(); renderer.stars.oneLook = true;
      const whole = new OffscreenCanvas(W, H), ctx = whole.getContext('2d')!;
      let deep = true;
      for (const d of defs) { const c = new OffscreenCanvas(W, H); B.renderFrame(c.getContext('2d')!, renderer, s.world, s.engine, shot, 0, d, W, H); deep = deep && renderer.stars.lastDeepSpace; ctx.drawImage(c, 0, 0); }
      pics[name as string] = whole;
      return { deep, W, H, out: m.starSpaceOut() as { oneGo: boolean } };
    }, [name, what, k, PASSES] as const);
    const differ = (a: string, b: string) => p.evaluate(([a, b]) => {
      const A = (window as any).__pics[a] as OffscreenCanvas, B = (window as any).__pics[b] as OffscreenCanvas, W = A.width, H = A.height;
      const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
      let most = 0, sum = 0, n = 0, over3 = 0;
      for (let i = 0; i < da.length; i += 4) for (let c = 0; c < 3; c++) { const e = Math.abs(da[i + c] - db[i + c]); most = Math.max(most, e); sum += e; n++; if (e > 3) over3++; }
      return { most, mean: sum / n, over3: over3 / n };
    }, [a, b] as const);
    const all = await pic('all1', 'all', 1), stack = await pic('stack1', 'stack', 1);
    assert.ok(all.deep && stack.deep);
    const d1 = await differ('all1', 'stack1');
    console.log(`    layers stacked against the full picture: largest difference ${d1.most} of 255, mean ${d1.mean.toFixed(4)}`);
    assert.ok(d1.mean < 0.5 && d1.over3 < 0.001, `the layers stack with a cloud on the map (mean ${d1.mean}, largest ${d1.most})`);
    // A picture large enough to be made in tiles; the cloud lies across the seam between them.
    // (A picture of more than 4.2 million points is made in tiles of 2,048 by 1,024.)
    const K = await p.evaluate(() => { const r = (document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement).getBoundingClientRect(); return Math.max(2, Math.ceil(Math.sqrt(4.3e6 / (Math.round(r.width) * Math.round(r.height))))); });
    // A second cloud, drawn where the tiles will meet (the place under a crossing of their seams).
    const size = await p.evaluate(() => { const r = (document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    const cols = Math.ceil((size[0] * K) / 2048), rows = Math.ceil((size[1] * K) / 1024), cross: [number, number] = [(Math.ceil((size[0] * K) / cols) * Math.max(1, cols - 1)) / K, (Math.ceil((size[1] * K) / rows) * Math.max(1, rows - 1)) / K];
    const o = await t.placeOf(0, 0), ex = await t.placeOf(1, 0), ey = await t.placeOf(0, 1);
    const perX = ex[0] - o[0], perY = ey[1] - o[1], mid: [number, number] = [(cross[0] - o[0]) / perX, (cross[1] - o[1]) / perY];
    const across = await add({ kind: 'dust', name: 'Seam Drift', points: Array.from({ length: 10 }, (_, i) => [mid[0] + 9 * Math.cos((i / 10) * 2 * Math.PI), mid[1] + 7 * Math.sin((i / 10) * 2 * Math.PI)]) });
    const big = await pic('big', 'all', K);
    assert.ok(big.deep && !big.out.oneGo, `${K} times the screen's size is made in tiles`);
    const tw = Math.ceil(big.W / Math.ceil(big.W / 2048)), th = Math.ceil(big.H / Math.ceil(big.H / 1024));
    const ringFlat = await store<Array<[number, number]>>(`(() => { const el = document.querySelector('[data-testid="map-canvas"]').getBoundingClientRect(); const c = new OffscreenCanvas(Math.round(el.width), Math.round(el.height)); const layers = s.world.all('layer').filter((l) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l) => l.id); s.renderer.render(c.getContext('2d'), m.viewFor(c.width, c.height), s.world, s.engine, s.spaceId, s.time, { passes: new Set(['regions']), transparent: true, layerIds: layers, basemap: null, deepSpace: { moving: false } }); return s.renderer.lastRegions.find((r) => r.id === ${JSON.stringify(across)}).ring; })()`);
    const x0 = Math.min(...ringFlat.map((q) => q[0])) * K, x1 = Math.max(...ringFlat.map((q) => q[0])) * K, y0 = Math.min(...ringFlat.map((q) => q[1])) * K, y1 = Math.max(...ringFlat.map((q) => q[1])) * K;
    const seams = await p.evaluate(([tw, th, x0, x1, y0, y1]) => {
      const c = (window as any).__pics.big as OffscreenCanvas, W = c.width, H = c.height, d = c.getContext('2d')!.getImageData(0, 0, W, H).data;
      const l = (x: number, y: number) => { const i = (y * W + x) * 4; return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; };
      const row = (y: number) => { let s = 0, n = 0; for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, Math.round(x1)); x++) { s += Math.abs(l(x, y) - l(x, y - 1)); n++; } return n ? s / n : 0; };
      const col = (x: number) => { let s = 0, n = 0; for (let y = Math.max(1, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++) { s += Math.abs(l(x, y) - l(x - 1, y)); n++; } return n ? s / n : 0; };
      const near = [-53, -41, -29, -17, -7, 7, 17, 29, 41, 53], out: Array<{ at: string; seam: number; inside: number }> = [];
      for (let y = th; y < H - 60; y += th) if (y > y0 + 60 && y < y1 - 60) out.push({ at: `row ${y}`, seam: row(y), inside: Math.max(...near.map((o) => row(y + o))) });
      for (let x = tw; x < W - 60; x += tw) if (x > x0 + 60 && x < x1 - 60) out.push({ at: `column ${x}`, seam: col(x), inside: Math.max(...near.map((o) => col(x + o))) });
      return out;
    }, [tw, th, x0, x1, y0, y1] as const);
    assert.ok(seams.length > 0, `a seam between the tiles (${tw} by ${th}) runs through the cloud (${x0.toFixed(0)}–${x1.toFixed(0)}, ${y0.toFixed(0)}–${y1.toFixed(0)})`);
    for (const s of seams) {
      console.log(`    the cloud across the tiles' seam at ${s.at}: ${s.seam.toFixed(3)} of 255 across it; up to ${s.inside.toFixed(3)} between neighbouring rows inside the tiles`);
      assert.ok(s.seam <= s.inside * 1.02 + 0.01, `no seam through the cloud at ${s.at} (${s.seam} against ${s.inside})`);
    }
    await t.save('big', `${h.out}/poster-with-cloud.png`);
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.deleteRegions(w, [id])); }, across);
  });

  await h.step('In every other look it is a region in a hand of its own: drawn where it lies, unlike a nebula, named, and a row "Dust cloud" in the key', async () => {
    for (const th of THEMES.filter((x) => x.id !== 'deep-space')) {
      await theme(th.id);
      await t.set({ 'legend.key': true });
      await update(cloud, { visible: false });
      await t.draw('off', ['regions']); await t.draw('keyOff', ['legend']);
      await update(cloud, { visible: true });
      await t.draw('keyOn', ['legend']); await t.draw('on', ['regions']);
      const a = (await about('off', 'on', cloud, 0.35, 1))!;
      assert.ok(a.inside > 150, `${th.id}: the cloud is drawn (${a.inside} points)`);
      assert.ok(a.outside <= 40, `${th.id}: and only where it lies (${a.outside} points outside)`);
      const key = await t.changed('keyOff', 'keyOn', 1);
      assert.ok(key.points > 40, `${th.id}: the key gains its row (${key.points} points)`);
      await update(cloud, { kind: 'nebula' });
      await t.draw('asNebula', ['regions']);
      const n = await t.changed('on', 'asNebula', 1);
      assert.ok(n.points > 100, `${th.id}: a dust cloud is not drawn as a nebula (${n.points} points differ)`);
      await update(cloud, { kind: 'dust' });
      console.log(`    ${th.id}: ${a.inside} points drawn inside, ${a.outside} outside; the key's row ${key.points} points; ${n.points} points unlike a nebula`);
    }
    await theme('deep-space');
  });

  assert.deepEqual(errors.filter((e) => !/GL Driver|GPU stall|WebGL/i.test(e)), []);
  await h.finish();
} catch (e) { await h.screenshot('FAILED'); await h.finish(e); }
