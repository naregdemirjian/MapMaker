// (D6015) The template "Command table" on the flat star map, in the app: it is chosen from the gallery and draws a
// tactical display; the same map draws the same picture; its layers stack to the full picture, flat and in 3D; the
// rings with bearings are of the map and the screen's lines and the frame's marks stand still; a border in motion
// draws; every setting it brought changes the picture; its drawings mix with the classic ones; Command Display and
// a classic map are not touched.
//   node --disable-warning=ExperimentalWarning e2e/star-command.e2e.ts
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { FIELD, FONTS } from '../src/star-look/fields.ts';
import { THEME_BY_ID } from '../src/star-look/themes.ts';

const h = new Harness('star-command', 4495);
const PASSES = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];
const NEW_KEYS = [
  'screen.colour', 'screen.lit', 'screen.lines', 'screen.lineGap', 'screen.glow', 'screen.hue',
  'bearings.strong', 'bearings.tick', 'bearings.long', 'bearings.figures', 'bearings.side', 'bearings.size', 'bearings.tickLength', 'bearings.upper',
  'blips.held', 'blips.free', 'blips.lift', 'blips.brackets',
  'names.holderTint', 'names.data', 'names.dataClass', 'names.dataMag', 'names.dataHeight', 'names.dataSize', 'names.dataOpacity',
  'hatch.angle', 'hatch.line', 'hatch.otherGap', 'territory.nameTag', 'territory.tagPanel',
  'lanes.upper', 'places.upper', 'regions.nameUpper',
  'display.corner', 'display.border', 'display.header', 'display.facts', 'display.date', 'display.scale', 'display.ticks',
];
const TABLE = THEME_BY_ID.get('command-table')!.values;
try {
  await h.open();
  const p = h.page;
  const errors: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const set = (values: Record<string, unknown>) => p.evaluate((values) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, values)); }, values);
  const theme = (id: string) => p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, id)); }, id);
  const settle = async () => { await p.mouse.move(5, 5); await p.waitForTimeout(700); };
  /** The map drawn through the app's renderer: all of it, or some layers alone; at the map's size times `scale`; at a day `days` from now. Kept in the page under `name`. */
  const draw = (name: string, passes: string[] | null, opts: { transparent?: boolean; scale?: number; days?: number; dateShown?: boolean } = {}) => p.evaluate(([name, passes, transparent, scale, days, all, dateShown]) => {
    const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement;
    const W = Math.round(el.getBoundingClientRect().width * (scale as number)), H = Math.round(el.getBoundingClientRect().height * (scale as number));
    const canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d')!;
    const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
    const time = { ...s.time, day: s.time.day + (days as number) };
    s.renderer.render(ctx, m.viewFor(W, H), s.world, s.engine, s.spaceId, time, { passes: new Set((passes ?? all) as string[]), transparent, layerIds: layers, basemap: null, dateShown });
    ((window as any).__pics ??= {})[name as string] = canvas;
    const d = ctx.getImageData(0, 0, W, H).data;
    let sum = 0, light = 0, ink = 0;
    for (let i = 0; i < d.length; i += 4) { sum = (sum * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7 + d[i + 3]) % 1000000007; light += Math.max(d[i], d[i + 1], d[i + 2]) * d[i + 3] / 255; ink += d[i + 3]; }
    return { sum, light: light / (d.length / 4), ink: ink / (d.length / 4), W, H };
  }, [name, passes, !!opts.transparent, opts.scale ?? 1, opts.days ?? 0, PASSES, !!opts.dateShown] as const);
  /** Two kept pictures compared, the second moved by (dx, dy) points, `edge` points from the sides left out: the largest and the mean difference. */
  const differ = (a: string, b: string, dx = 0, dy = 0, edge = 0) => p.evaluate(([a, b, dx, dy, edge]) => {
    const A = (window as any).__pics[a] as OffscreenCanvas, B = (window as any).__pics[b] as OffscreenCanvas, W = A.width, H = A.height;
    const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
    let most = 0, sum = 0, n = 0;
    for (let y = edge; y < H - edge; y++) for (let x = edge; x < W - edge; x++) {
      const u = x + dx, v = y + dy;
      if (u < edge || v < edge || u >= W - edge || v >= H - edge) continue;
      const i = (y * W + x) * 4, j = (v * W + u) * 4;
      for (let c = 0; c < 4; c++) { const e = c < 3 ? Math.abs(da[i + c] * da[i + 3] - db[j + c] * db[j + 3]) / 255 : Math.abs(da[i + 3] - db[j + 3]); most = Math.max(most, e); sum += e; n++; }
    }
    return { most, mean: sum / Math.max(1, n) };
  }, [a, b, dx, dy, edge] as const);
  /** Each layer alone, as an export takes them, laid one over the other, against the full picture. */
  const stack = async (tag: string) => {
    await draw(`${tag}-full`, null);
    await p.evaluate((tag) => { const pics = (window as any).__pics; pics[`${tag}-stack`] = new OffscreenCanvas(pics[`${tag}-full`].width, pics[`${tag}-full`].height); }, tag);
    const ink: Record<string, number> = {};
    for (const pass of PASSES) {
      ink[pass] = (await draw(`${tag}-${pass}`, [pass], { transparent: pass !== 'background' })).ink;
      await p.evaluate(([tag, pass]) => { const pics = (window as any).__pics; (pics[`${tag}-stack`] as OffscreenCanvas).getContext('2d')!.drawImage(pics[`${tag}-${pass}`], 0, 0); }, [tag, pass] as const);
    }
    return { d: await differ(`${tag}-full`, `${tag}-stack`), ink };
  };


  let classicSum = 0;
  await h.step('A star map as a Command table: chosen from the gallery, its choosers and pages show, a dark display is drawn', async () => {
    await p.evaluate(() => { (window as any).__r = Math.random; Math.random = () => 0.4242; });
    await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Table'); await p.getByTestId('project-create').click();
    await p.getByTestId('new-map-starmap').check(); await p.getByTestId('new-map-starworld').check();
    await p.getByTestId('create-world').first().click();
    await p.evaluate(() => { Math.random = (window as any).__r; });
    await p.getByTestId('map-canvas').waitFor(); await p.waitForTimeout(600);
    await p.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, c = m.bench.commands, sp = s.spaceId;
      const stars = s.scene.stars.filter((x: any) => x.visibility === 0);
      const spots: Array<[string, number, number, number, string]> = [['Karaz League', -24, 14, 19, '#3f8fd2'], ['Vostra', 20, 16, 17, '#d2603f'], ['Free Suns of Emer', 4, -24, 17, '#4fb286']];
      s.setStarMode('territory');
      const powers: string[] = [];
      for (const [name, x, y, r, color] of spots) {
        const id = s.execute((w: any) => c.createEntity(w, { type_id: 'polity', name, color }));
        powers.push(id);
        const mine = stars.filter((q: any) => Math.hypot(q.x - x, q.y - y) < r);
        s.execute((w: any, e: any) => c.claimStars(w, e, { spaceId: sp, layerId: s.layerId, starIds: mine.map((q: any) => q.id), value: id, slot: 'owner', mode: { kind: 'correct', t: s.time } }));
        const named = mine.filter((q: any) => !q.numbered).sort((a: any, b: any) => a.absMag - b.absMag);
        if (named[0]) s.execute((w: any) => c.updateStars(w, [named[0].id], { rank: 2 }));
        if (named[1]) s.execute((w: any) => c.updateStars(w, [named[1].id], { rank: 1 }));
      }
      // Ground held of another: the second power's stars nearest the first are occupied by the first.
      const held = stars.filter((q: any) => Math.hypot(q.x - 20, q.y - 16) < 17 && q.x < 10).map((q: any) => q.id);
      s.execute((w: any, e: any) => c.claimStars(w, e, { spaceId: sp, layerId: s.layerId, starIds: held, value: powers[0], slot: 'occupier', mode: { kind: 'correct', t: s.time } }));
      // A border in motion: four hundred days from now the third power takes the stars north of it.
      const between = stars.filter((q: any) => Math.hypot(q.x - 2, q.y + 4) < 9).map((q: any) => q.id);
      s.execute((w: any, e: any) => c.claimStars(w, e, { spaceId: sp, layerId: s.layerId, starIds: between, value: powers[2], slot: 'owner', mode: { kind: 'auto', t: { ...s.time, day: s.time.day + 400 } } }));
      const named = stars.filter((q: any) => !q.numbered).sort((a: any, b: any) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
      s.execute((w: any) => c.addRoute(w, sp, { stops: named.slice(0, 5).map((q: any) => ({ star: q.id })), type: 'lane', name: 'Long road' }));
      s.execute((w: any) => c.addRoute(w, sp, { stops: named.slice(5, 8).map((q: any) => ({ star: q.id })), type: 'trade' }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'nebula', name: 'Veil of Ash', points: [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]] }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'rift', name: 'The Gap', points: [[-40, -20], [-30, -14], [-22, -24], [-34, -30]] }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'hazard', name: 'Mined approach', points: [[28, -12], [40, -8], [42, -20], [30, -24]] }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'zone', name: 'Customs zone', points: [[-8, -4], [4, -2], [6, -10], [-6, -12]] }));
      s.execute((w: any) => c.addPlace(w, sp, { kind: 'range', starId: named[1].id, name: 'Patrol reach', radius: 12 }));
      s.execute((w: any) => c.addPlace(w, sp, { kind: 'station', x: -6, y: 18, name: 'Halden Yard' }));
      s.execute((w: any) => c.setStarMapOptions(w, sp, { title: 'Khasia Reach', subtitle: 'Overview' }));
      s.setStarMode('stars'); s.set({ selection: null });
    });
    await p.getByTestId('view-map').click();
    await settle();
    // (D6016) A new map starts in Deep space. This test compares with the classic look, so the map is put in
    // "Deep Field", which stores nothing: as a map made before D6016.
    const stored = () => p.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).look ?? null; });
    assert.deepEqual(await stored(), { theme: 'deep-space' }, 'a new star map starts in Deep space');
    await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, 'deep-field')); });
    await settle();
    assert.equal(await stored(), null, 'in Deep Field a map stores no look');
    const classic = await draw('classic', null);
    classicSum = classic.sum;
    await p.getByTestId('mode-style').click();
    await p.getByTestId('style-left').waitFor();
    await p.getByTestId('theme-change').click();
    await p.getByTestId('theme-gallery').waitFor();
    assert.deepEqual(await p.locator('[data-testid^="theme-family-"]').allTextContents(), ['Templates', 'Classic looks']);
    assert.match((await p.locator('[data-testid="theme-family-template"] + .theme-grid').textContent()) ?? '', /Command table/);
    assert.match((await p.locator('[data-testid="theme-family-classic"] + .theme-grid').textContent()) ?? '', /Command Display/);
    assert.match((await p.locator('[data-testid="theme-family-classic"] + .theme-grid').textContent()) ?? '', /Holo Table/);
    await p.getByTestId('theme-use-command-table').click();
    await p.getByTestId('theme-gallery-done').click();
    assert.equal((await p.getByTestId('theme-current').textContent()) ?? '', 'Command table');
    await settle();
    for (const [cat, key, value] of [['background', 'space.kind', 'screen'], ['stars', 'stars.kind', 'blips'], ['territory', 'territory.kind', 'hatch'], ['routes', 'routes.kind', 'display'], ['legend', 'frame.kind', 'display']]) {
      await p.getByTestId(`style-cat-${cat}`).click();
      assert.equal(await p.getByTestId(`look-${key}`).inputValue(), value);
    }
    // Each drawing's own settings stand on its page, each with its control.
    for (const key of ['frame.margin', 'display.corner', 'display.header', 'display.facts']) await p.getByTestId(`look-${key}`).first().waitFor();
    await p.getByTestId('style-cat-stars').click();
    await p.getByTestId('look-blips.held').first().waitFor();
    await p.getByTestId('style-cat-territory').click();
    await p.getByTestId('look-hatch.angle').first().waitFor();
    await p.getByTestId('style-cat-background').click();
    await p.getByTestId('look-screen.glow').first().waitFor();
    await p.getByTestId('style-cat-grid').click();
    await p.getByTestId('look-bearings.figures').first().waitFor();
    await p.getByTestId('style-cat-names').click();
    await p.getByTestId('look-names.data').first().waitFor();
    const table = await draw('table', null);
    assert.notEqual(table.sum, classic.sum);
    assert.ok(table.light > 12 && table.light < 80, `a dark display, lit (${table.light.toFixed(0)})`);
    await h.screenshot('command');
  });

  await h.step('The same map draws the same picture, and its layers stack to the full picture', async () => {
    // One date in a shot: told that the date is written large (a shot's date at that frame), the header leaves its own out.
    const withDate = await draw('headerDate', ['legend'], { transparent: true }), without = await draw('headerNoDate', ['legend'], { transparent: true, dateShown: true });
    assert.ok(without.ink < withDate.ink && without.ink > withDate.ink * 0.8, `the header without its date draws a little less (${withDate.ink.toFixed(3)} to ${without.ink.toFixed(3)})`);
    const one = await draw('one', null), two = await draw('two', null);
    assert.equal(one.sum, two.sum, 'drawn twice: the same, point for point');
    const { d, ink } = await stack('flat');
    console.log(`    flat: layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    // (Every layer is laid on exactly but for the rounding of its translucent points: a level or two.)
    assert.ok(d.most <= 6 && d.mean < 0.2, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    for (const pass of ['background', 'graticule', 'regions', 'fills', 'borderGlow', 'borders', 'routes', 'stars', 'places', 'starNames', 'labels', 'legend']) assert.ok(ink[pass] > 0.01, `${pass} holds ink (${ink[pass]})`);
    // (D6020) The blips' soft light is the layer of glow: it knows who holds a star, as the layer of stars does.
    assert.ok(ink.starGlow > 0.001, `the blips' soft light is in the layer of glow (${ink.starGlow})`);
    // With the screen's glow off, every stroke is crisp: nothing soft is left under the borders or the stars.
    await set({ 'screen.glow': 0 });
    assert.equal((await draw('noGlowBorders', ['borderGlow'], { transparent: true })).ink, 0, 'no glow along the borders');
    await set({ 'screen.glow': TABLE['screen.glow'] });
    assert.equal((await draw('three', null)).sum, one.sum);
  });

  await h.step('The rings with bearings and the hatching are of the map: they slide with it; the screen\'s lines and the frame\'s marks stand still', async () => {
    const cam = await p.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
    const at = () => p.evaluate(() => (window as any).__mapmaker.lonLatToPage(0, 0) as [number, number]);
    const a0 = await at();
    await draw('gridA', ['graticule'], { transparent: true }); await draw('frameA', ['legend'], { transparent: true }); await draw('screenA', ['background']); await draw('fillA', ['fills'], { transparent: true });
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, lon: cam.lon + 1 }), cam);
    const per = (a0[0] - (await at())[0]);
    await p.evaluate(([cam, per]) => (window as any).__mapmaker.store.setCamera({ ...(cam as any), lon: (cam as any).lon + 37 / (per as number) }), [cam, per] as const);
    assert.equal(Math.round(a0[0] - (await at())[0]), 37);
    await draw('gridB', ['graticule'], { transparent: true }); await draw('frameB', ['legend'], { transparent: true }); await draw('screenB', ['background']); await draw('fillB', ['fills'], { transparent: true });
    const still = await differ('gridB', 'gridA', 0, 0, 80), slid = await differ('gridB', 'gridA', 37, 0, 80);
    console.log(`    the rings, the map slid by 37 points: mean difference in place ${still.mean.toFixed(3)}, moved along with it ${slid.mean.toFixed(3)}`);
    assert.ok(still.mean > 0.05 && slid.mean < still.mean * 0.25, 'the rings and bearings slid with the map');
    const hatchStill = await differ('fillB', 'fillA', 0, 0, 80), hatchSlid = await differ('fillB', 'fillA', 37, 0, 80);
    console.log(`    the hatching: in place ${hatchStill.mean.toFixed(3)}, moved along ${hatchSlid.mean.toFixed(3)}`);
    assert.ok(hatchSlid.mean < hatchStill.mean * 0.25, 'the hatching slid with the map');
    assert.equal((await differ('screenB', 'screenA')).most, 0, 'the screen\'s light and lines belong to the sheet');
    // The frame's corner marks: the same at the four corners; the panels too (the scale's bar is as long).
    const corners = await p.evaluate(() => {
      const pics = (window as any).__pics, W = pics.frameA.width, H = pics.frameA.height;
      const sum = (name: string, x: number, y: number) => { const d = (pics[name] as OffscreenCanvas).getContext('2d')!.getImageData(x, y, 60, 60).data; let n = 0, ink = 0; for (let i = 0; i < d.length; i += 4) { n = (n * 31 + d[i] + d[i + 3]) % 1000000007; ink += d[i + 3]; } return [n, ink]; };
      return [[W - 60, 0], [W - 60, H - 60]].map(([x, y]) => [sum('frameA', x, y), sum('frameB', x, y)]);
    });
    for (const [a, b] of corners) { assert.deepEqual(a, b, 'a corner mark stands still'); assert.ok(a[1] > 0, 'and it is drawn'); }
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), cam);
  });

  await h.step('Turned: the bearings turn with the map, and nothing is lost', async () => {
    const cam = await p.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
    const level = await draw('level', ['graticule'], { transparent: true });
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, rotation: 40 }), cam);
    const turned = await draw('turned', ['graticule'], { transparent: true });
    assert.notEqual(turned.sum, level.sum);
    assert.ok(Math.abs(turned.ink - level.ink) < level.ink * 0.2, `as much is drawn turned (${turned.ink.toFixed(2)}) as level (${level.ink.toFixed(2)})`);
    const all = await draw('turnedAll', null);
    assert.ok(all.light > 12);
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), cam);
    assert.equal((await draw('levelAgain', ['graticule'], { transparent: true })).sum, level.sum);
  });

  await h.step('A border in motion: the hatching and the bright lines follow it day by day', async () => {
    const sums: number[] = [], inks: number[] = [];
    for (const days of [0, 100, 180, 260, 340, 1200]) { const r = await draw(`day${days}`, ['fills', 'borderGlow', 'borders'], { transparent: true, days }); sums.push(r.sum); inks.push(r.ink); }
    console.log(`    the zones' share of the picture on six days: ${inks.map((x) => (x / 2.55).toFixed(2)).join(', ')} %`);
    assert.ok(new Set(sums).size >= 4, `the border is drawn where it stands on its way (${new Set(sums).size} different pictures of 6)`);
    assert.ok(inks[5] > inks[0], 'and the power has grown at the end');
    assert.ok(inks.every((x) => x > 0.5), 'never an empty picture on the way');
  });

  await h.step('Every setting the Command table brought changes the picture', async () => {
    const base: Record<string, unknown> = { ...TABLE };
    const home = (await draw('home', null)).sum;
    const still: string[] = [];
    for (const key of NEW_KEYS) {
      const f = FIELD.get(key)!, v = base[key];
      let other: unknown;
      if (typeof v === 'boolean') other = !v;
      else if (f.options) other = f.options.map((o) => o[0]).find((o) => String(o) !== String(v));
      else if (typeof v === 'number') other = v >= ((f.min ?? 0) + (f.max ?? 1)) / 2 ? (f.min ?? 0) : (f.max ?? 1);
      else if (f.type === 'font') other = FONTS.map((x) => x.id).filter((x) => x !== v).pop();
      else other = '#aa3355';
      if (f.options && typeof v === 'number') other = Number(other);
      await set({ [key]: other });
      const now = (await draw('tried', null)).sum;
      if (now === home) still.push(`${key} → ${String(other)}`);
      await set({ [key]: v });
    }
    assert.deepEqual(still, [], 'each setting is seen on the map');
    assert.equal((await draw('home2', null)).sum, home, 'set back: the same display, point for point');
  });

  await h.step('In 3D: the display draws, rings in the map\'s plane, stalks, and its layers stack to the full picture', async () => {
    const flat = (await draw('flat', null)).sum;
    await p.getByTestId('view-3d').click();
    await p.waitForTimeout(1200);
    const deep = await draw('deep', null);
    assert.notEqual(deep.sum, flat);
    assert.ok(deep.light > 8 && deep.light < 80, `a dark display in 3D too (${deep.light.toFixed(0)})`);
    const { d, ink } = await stack('deep');
    console.log(`    3D: layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    // (In 3D each layer is a sheet laid in space and sampled anew: edges differ by a few levels, never a part missing.)
    assert.ok(d.most <= 40 && d.mean < 0.3, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    assert.ok(ink.stalks > 0.005, 'the stalks are drawn');
    for (const pass of ['graticule', 'fills', 'borders', 'stars', 'starNames', 'labels', 'legend']) assert.ok(ink[pass] > 0.01, `${pass} holds ink (${ink[pass]})`);
    await h.screenshot('command-3d');
    await p.getByTestId('view-map').click();
    await p.waitForTimeout(900);
    assert.equal((await draw('flatAgain', null)).sum, flat);
  });

  await h.step('A larger sheet draws the same display; the small picture of the gallery is a dark display', async () => {
    const one = await draw('sheet1', null), two = await draw('sheet2', null, { scale: 2 });
    assert.deepEqual([two.W, two.H], [one.W * 2, one.H * 2].map(Math.round));
    console.log(`    mean light at the map's size ${one.light.toFixed(1)}, at twice the size ${two.light.toFixed(1)}`);
    assert.ok(Math.abs(one.light - two.light) < 4, 'twice the size: as much light on the screen');
    await p.getByTestId('theme-change').click();
    await p.getByTestId('theme-gallery').waitFor();
    await p.waitForFunction(() => !!document.querySelector('canvas.theme-picture[data-drawn="command-table"]'), undefined, { timeout: 60000 });
    const small = await p.evaluate(() => { const c = document.querySelector('canvas.theme-picture[data-drawn="command-table"]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let light = 0; for (let i = 0; i < d.length; i += 4) light += Math.max(d[i], d[i + 1], d[i + 2]); return light / (d.length / 4); });
    assert.ok(small > 8 && small < 110, `the gallery's picture (${small.toFixed(0)})`);
    await p.getByTestId('theme-gallery-done').click();
  });

  await h.step('Mixed: each drawing of the table on a classic look, classic drawings on the table; the classic map and Command Display are untouched', async () => {
    const table = (await draw('tableNow', null)).sum;
    const seen = new Set([table]);
    for (const values of [{ 'stars.kind': 'dots' }, { 'territory.kind': 'glow' }, { 'frame.kind': 'none' }, { 'space.kind': 'plain' }, { 'routes.kind': 'lines' }, { 'grid.kind': 'rings' }, { 'regions.style': 'soft' }]) {
      await set(values);
      const r = await draw('mix', null);
      assert.ok(!seen.has(r.sum) && r.light > 8, `${JSON.stringify(values)} on the table (${r.sum}, ${r.light.toFixed(0)}; the table ${table})`);
      seen.add(r.sum);
      await set(Object.fromEntries(Object.keys(values).map((k) => [k, TABLE[k]])));
    }
    assert.equal((await draw('tableBack', null)).sum, table);
    // What a shot's date keeps clear of: the frame's room and the panels inside it; nothing in a look without a frame.
    const room = () => p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; return s.renderer.stars.keepClear(m.viewFor(1920, 1080), s.world, s.engine, s.spaceId, s.time, { passes: new Set(['legend']), transparent: true, layerIds: [], basemap: null }); });
    const kept = await room();
    assert.ok(kept && kept.inset > 5 && kept.panels.length >= 3, `the frame and its panels are known (${JSON.stringify(kept)})`);
    assert.ok(kept.panels.every((q: number[]) => q[0] >= kept.inset && q[1] >= kept.inset && q[0] + q[2] <= 1920 - kept.inset && q[1] + q[3] <= 1080 - kept.inset), 'every panel stands inside the frame');
    assert.equal((await draw('tableAfterRoom', null)).sum, table, 'asking changes nothing of the picture');
    await theme('deep-field');
    assert.equal(await room(), null);
    assert.equal((await draw('classicAgain', null)).sum, classicSum, 'the classic look draws what it drew before the table was ever chosen');
    for (const values of [{ 'stars.kind': 'blips' }, { 'territory.kind': 'hatch' }, { 'frame.kind': 'display' }, { 'space.kind': 'screen' }, { 'regions.style': 'display' }, { 'grid.kind': 'bearings' }, { 'names.data': 'ranked' }, { 'territory.nameTag': true }]) {
      await set(values);
      const r = await draw('mix', null);
      assert.ok(!seen.has(r.sum) && r.sum !== classicSum && r.light > 3, `${JSON.stringify(values)} on a classic look`);
      seen.add(r.sum);
      await set(Object.fromEntries(Object.keys(values).map((k) => [k, THEME_BY_ID.get('deep-field')!.values[k]])));
    }
    assert.equal((await draw('classicLast', null)).sum, classicSum);
    await theme('command');
    const old = await draw('commandDisplay', null);
    assert.ok(old.sum !== table && old.light > 3, 'Command Display is still its own look');
    await theme('holo-table');
    assert.ok((await draw('holo', null)).sum !== table, 'and so is Holo Table');
    await settle();
    assert.deepEqual(errors, [], 'nothing went wrong in the page');
  });

  await h.finish();
} catch (e) { await h.screenshot('FAILED'); await h.finish(e); }
