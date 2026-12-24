// (D6019) The template "Survey chart" on the flat star map, in the app: it is chosen from the gallery and draws a
// white sheet of measured discs; the same map draws the same picture; its layers stack to the full picture, flat and
// in 3D; the powers are hidden until switched on, then drawn as thin outlines that follow a border in motion; the
// rings slide with the map and the panels stand still; every setting it brought changes the picture; its dark
// variety draws the same marks on a dark sheet; its drawings mix with the classic ones; a classic map is not touched.
//   node --disable-warning=ExperimentalWarning e2e/star-survey.e2e.ts
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { FIELD, FONTS } from '../src/star-look/fields.ts';
import { THEME_BY_ID } from '../src/star-look/themes.ts';

const h = new Harness('star-survey', 4502);
const PASSES = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];
const NEW_KEYS = [
  'survey.large', 'survey.small', 'survey.bend', 'survey.bright', 'survey.dim', 'survey.rim', 'survey.rimWidth', 'survey.ink',
  'survey.heights', 'survey.heightScale', 'survey.heightMost', 'survey.heightLeast', 'survey.foot',
  'names.thin', 'names.thinMost', 'names.thinNear', 'names.offStars', 'names.brightBold', 'names.brightShare', 'names.dataForm', 'names.dataThin', 'names.dataFont',
  'territory.shown', 'bearings.form',
  'survey.facts', 'survey.scaleBar', 'survey.keyClass', 'survey.keyBright', 'survey.keyHeight',
];
const CHART = THEME_BY_ID.get('survey-chart')!.values;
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
  /** How much of a kept picture's ink is strongly coloured (a disc of a class), against grey or black ink. */
  const coloured = (name: string) => p.evaluate((name) => {
    const c = (window as any).__pics[name] as OffscreenCanvas, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 90) n++;
    return n;
  }, name);

  let classicSum = 0;
  await h.step('A star map as a Survey chart: chosen from the gallery, its choosers and pages show, a white sheet of coloured discs is drawn', async () => {
    await p.evaluate(() => { (window as any).__r = Math.random; Math.random = () => 0.4242; });
    await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Survey'); await p.getByTestId('project-create').click();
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
      // A border in motion: four hundred days from now the third power takes the stars north of it.
      const between = stars.filter((q: any) => Math.hypot(q.x - 2, q.y + 4) < 9).map((q: any) => q.id);
      s.execute((w: any, e: any) => c.claimStars(w, e, { spaceId: sp, layerId: s.layerId, starIds: between, value: powers[2], slot: 'owner', mode: { kind: 'auto', t: { ...s.time, day: s.time.day + 400 } } }));
      const named = stars.filter((q: any) => !q.numbered).sort((a: any, b: any) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
      s.execute((w: any) => c.addRoute(w, sp, { stops: named.slice(0, 5).map((q: any) => ({ star: q.id })), type: 'lane', name: 'Long road' }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'nebula', name: 'Veil of Ash', points: [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]] }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'hazard', name: 'Mined approach', points: [[28, -12], [40, -8], [42, -20], [30, -24]] }));
      s.execute((w: any) => c.addPlace(w, sp, { kind: 'range', starId: named[1].id, name: 'Patrol reach', radius: 12 }));
      s.execute((w: any) => c.setStarMapOptions(w, sp, { title: 'Khasia Reach', subtitle: 'Overview' }));
      s.setStarMode('stars'); s.set({ selection: null });
    });
    await p.getByTestId('view-map').click();
    await settle();
    // (D6016) A new map starts in Deep space. This test compares with the classic look, so the map is put in
    // "Deep Field", which stores nothing: as a map made before D6016.
    await theme('deep-field');
    await settle();
    const classic = await draw('classic', null);
    classicSum = classic.sum;
    await p.getByTestId('mode-style').click();
    await p.getByTestId('style-left').waitFor();
    await p.getByTestId('theme-change').click();
    await p.getByTestId('theme-gallery').waitFor();
    const templates = (await p.locator('[data-testid="theme-family-template"] + .theme-grid').textContent()) ?? '';
    assert.match(templates, /Route diagram[\s\S]*Survey chart[\s\S]*Survey chart \(dark\)/, 'in the gallery after the Route diagram, the dark variety beside it');
    await p.getByTestId('theme-use-survey-chart').click();
    await p.getByTestId('theme-gallery-done').click();
    assert.equal((await p.getByTestId('theme-current').textContent()) ?? '', 'Survey chart');
    await settle();
    for (const [cat, key, value] of [['background', 'space.kind', 'paper'], ['stars', 'stars.kind', 'survey'], ['legend', 'frame.kind', 'survey']]) {
      await p.getByTestId(`style-cat-${cat}`).click();
      assert.equal(await p.getByTestId(`look-${key}`).inputValue(), value);
    }
    // Each drawing's own settings stand on its page, each with its control.
    for (const key of ['survey.facts', 'survey.scaleBar', 'survey.keyClass']) await p.getByTestId(`look-${key}`).first().waitFor();
    await p.getByTestId('style-cat-stars').click();
    for (const key of ['survey.large', 'survey.small', 'survey.G', 'survey.heights', 'survey.heightScale']) await p.getByTestId(`look-${key}`).first().waitFor();
    await p.getByTestId('style-cat-names').click();
    for (const key of ['names.thin', 'names.data', 'names.dataForm']) await p.getByTestId(`look-${key}`).first().waitFor();
    await p.getByTestId('style-cat-territory').click();
    await p.getByTestId('look-territory.shown').first().waitFor();
    await p.getByTestId('style-cat-grid').click();
    assert.equal(await p.getByTestId('look-grid.kind').inputValue(), 'bearings');
    const chart = await draw('chart', null);
    assert.notEqual(chart.sum, classic.sum);
    assert.ok(chart.light > 225, `a white sheet (${chart.light.toFixed(0)})`);
    await draw('discs', ['stars'], { transparent: true });
    const n = await coloured('discs');
    assert.ok(n > 600, `the stars are discs in their classes' colours (${n} coloured points)`);
    await h.screenshot('survey');
  });

  await h.step('The same map draws the same picture, and its layers stack to the full picture', async () => {
    const one = await draw('one', null), two = await draw('two', null);
    assert.equal(one.sum, two.sum, 'drawn twice: the same, point for point');
    const { d, ink } = await stack('flat');
    console.log(`    flat: layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    assert.ok(d.most <= 6 && d.mean < 0.2, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    for (const pass of ['background', 'graticule', 'regions', 'routes', 'stalks', 'stars', 'places', 'starNames', 'legend']) assert.ok(ink[pass] > 0.005, `${pass} holds ink (${ink[pass]})`);
    assert.equal(ink.starGlow, 0, 'a measured disc has no glow');
    // The height marks stand in the stalks' layer, on the flat map too; without them that layer is empty.
    await set({ 'survey.heights': false });
    const bare = (await draw('noMarks', ['stalks'], { transparent: true })).ink;
    assert.ok(bare < ink.stalks * 0.2, `no height marks: only the companions' ties are left in their layer (${ink.stalks.toFixed(4)} to ${bare.toFixed(4)})`);
    await set({ 'survey.ties': 0 });
    assert.equal((await draw('noTies', ['stalks'], { transparent: true })).ink, 0, 'and without the ties nothing');
    await set({ 'survey.ties': CHART['survey.ties'] });
    await set({ 'survey.heights': CHART['survey.heights'] });
    assert.equal((await draw('three', null)).sum, one.sum);
  });

  await h.step('The powers are hidden until switched on; then thin outlines with small names, and a border in motion is followed', async () => {
    for (const pass of ['fills', 'borderGlow', 'borders']) assert.equal((await draw('hidden', [pass], { transparent: true })).ink, 0, `${pass}: nothing of the powers`);
    const before = await draw('keyOff', ['legend'], { transparent: true });
    await set({ 'territory.shown': true });
    const lines = await draw('lines', ['borders'], { transparent: true });
    assert.ok(lines.ink > 0.3 && lines.ink < 8, `thin outlines (${lines.ink.toFixed(2)})`);
    assert.ok((await draw('labelsOn', ['labels'], { transparent: true })).ink > 0, 'and the powers\' names');
    assert.ok((await draw('keyOn', ['legend'], { transparent: true })).ink > before.ink, 'the key lists the powers now');
    const sums: number[] = [], inks: number[] = [];
    for (const days of [0, 100, 180, 260, 340, 1200]) { const r = await draw(`day${days}`, ['fills', 'borderGlow', 'borders'], { transparent: true, days }); sums.push(r.sum); inks.push(r.ink); }
    console.log(`    the outlines' share of the picture on six days: ${inks.map((x) => (x / 2.55).toFixed(2)).join(', ')} %`);
    assert.ok(new Set(sums).size >= 4, `the border is drawn where it stands on its way (${new Set(sums).size} different pictures of 6)`);
    assert.ok(inks.every((x) => x > 0.3), 'never an empty picture on the way');
    await set({ 'territory.shown': false });
    assert.equal((await draw('hiddenAgain', ['borders'], { transparent: true })).ink, 0);
  });

  await h.step('The rings and bearings are of the map: they slide with it; the panels stand still; one date in a shot', async () => {
    const cam = await p.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
    const at = () => p.evaluate(() => (window as any).__mapmaker.lonLatToPage(0, 0) as [number, number]);
    const a0 = await at();
    await draw('gridA', ['graticule'], { transparent: true }); await draw('frameA', ['legend'], { transparent: true });
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, lon: cam.lon + 1 }), cam);
    const per = (a0[0] - (await at())[0]);
    await p.evaluate(([cam, per]) => (window as any).__mapmaker.store.setCamera({ ...(cam as any), lon: (cam as any).lon + 37 / (per as number) }), [cam, per] as const);
    assert.equal(Math.round(a0[0] - (await at())[0]), 37);
    await draw('gridB', ['graticule'], { transparent: true }); await draw('frameB', ['legend'], { transparent: true });
    const still = await differ('gridB', 'gridA', 0, 0, 80), slid = await differ('gridB', 'gridA', 37, 0, 80);
    console.log(`    the rings, the map slid by 37 points: mean difference in place ${still.mean.toFixed(3)}, moved along with it ${slid.mean.toFixed(3)}`);
    // (A ring's figure may move along its ring to keep clear of a name: the lines themselves slide exactly.)
    assert.ok(still.mean > 0.05 && slid.mean < still.mean * 0.4, 'the rings and bearings slid with the map');
    assert.equal((await differ('frameB', 'frameA')).most, 0, 'the title, the key and the scale stand still');
    await p.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), cam);
    // Told that the date is written large (a shot's date at that frame), the title leaves its own out.
    const withDate = await draw('titleDate', ['legend'], { transparent: true }), without = await draw('titleNoDate', ['legend'], { transparent: true, dateShown: true });
    assert.ok(without.ink <= withDate.ink && without.ink > withDate.ink * 0.8, `the title without a date draws no more (${withDate.ink.toFixed(3)} to ${without.ink.toFixed(3)})`);
  });

  await h.step('Every setting the Survey chart brought changes the picture', async () => {
    const base: Record<string, unknown> = { ...CHART };
    const home = (await draw('home', null)).sum;
    const still: string[] = [];
    // The classes on this map: a class's colour shows only where a star of the class does.
    const classes: string[] = await p.evaluate(() => [...new Set((window as any).__mapmaker.store.scene.stars.filter((x: any) => x.visibility === 0).map((x: any) => String(x.cls)))] as string[]);
    const keys = [...NEW_KEYS, ...classes.map((c) => (FIELD.has(`survey.${c}`) ? `survey.${c}` : 'survey.other'))];
    assert.ok(classes.length >= 3, `stars of several classes (${classes.join(' ')})`);
    for (const key of new Set(keys)) {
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
    // Which stars carry a height mark: on this small map every star at the chart's own value, fewer at a small one.
    // (The companions' ties are proved in their layer above: at this size they lie under the discs.)
    await set({ 'survey.marksFor': 0.5 });
    assert.notEqual((await draw('fewMarks', null)).sum, home, 'fewer stars carry a height mark');
    await set({ 'survey.marksFor': CHART['survey.marksFor'] });
    assert.equal((await draw('home2', null)).sum, home, 'set back: the same chart, point for point');
  });

  await h.step('In 3D: the chart draws, rings in the map\'s plane, true stalks in place of the height marks, and its layers stack to the full picture', async () => {
    const flat = (await draw('flat', null)).sum;
    await p.getByTestId('view-3d').click();
    await p.waitForTimeout(1200);
    const deep = await draw('deep', null);
    assert.notEqual(deep.sum, flat);
    assert.ok(deep.light > 225, `a white sheet in 3D too (${deep.light.toFixed(0)})`);
    const { d, ink } = await stack('deep');
    console.log(`    3D: layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    // (In 3D each layer is a sheet laid in space and sampled anew: edges differ by a few levels, never a part missing.)
    assert.ok(d.most <= 40 && d.mean < 0.3, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    assert.ok(ink.stalks > 0.005, 'the stalks are drawn');
    for (const pass of ['graticule', 'stars', 'starNames', 'legend']) assert.ok(ink[pass] > 0.005, `${pass} holds ink (${ink[pass]})`);
    // Which stars carry a true stalk is a setting; the height marks' own settings change nothing here.
    const stalks = (await draw('stalks', ['stalks'], { transparent: true })).sum;
    await set({ 'survey.stalksFor': 0.5 });
    assert.notEqual((await draw('stalksFew', ['stalks'], { transparent: true })).sum, stalks, 'fewer stars carry a stalk');
    await set({ 'survey.stalksFor': CHART['survey.stalksFor'] });
    await h.screenshot('survey-3d');
    await p.getByTestId('view-map').click();
    await p.waitForTimeout(900);
    assert.equal((await draw('flatAgain', null)).sum, flat);
  });

  await h.step('A larger sheet draws the same chart; the small pictures of the gallery show a white and a dark sheet', async () => {
    const one = await draw('sheet1', null), two = await draw('sheet2', null, { scale: 2 });
    assert.deepEqual([two.W, two.H], [one.W * 2, one.H * 2].map(Math.round));
    console.log(`    mean light at the map's size ${one.light.toFixed(1)}, at twice the size ${two.light.toFixed(1)}`);
    assert.ok(Math.abs(one.light - two.light) < 4, 'twice the size: as much ink on the sheet');
    await p.getByTestId('theme-change').click();
    await p.getByTestId('theme-gallery').waitFor();
    const small = async (id: string) => {
      await p.waitForFunction((id) => !!document.querySelector(`canvas.theme-picture[data-drawn="${id}"]`), id, { timeout: 60000 });
      return p.evaluate((id) => { const c = document.querySelector(`canvas.theme-picture[data-drawn="${id}"]`) as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let light = 0; for (let i = 0; i < d.length; i += 4) light += Math.max(d[i], d[i + 1], d[i + 2]); return light / (d.length / 4); }, id);
    };
    const white = await small('survey-chart'), dark = await small('survey-chart-dark');
    assert.ok(white > 200, `the gallery's picture of the chart (${white.toFixed(0)})`);
    assert.ok(dark > 15 && dark < 120, `and of its dark variety (${dark.toFixed(0)})`);
    await p.getByTestId('theme-gallery-done').click();
  });

  await h.step('The dark variety: the same marks on a dark sheet, its layers stack; mixed with the classic drawings; the classic map is untouched', async () => {
    const chart = (await draw('chartNow', null)).sum;
    await theme('survey-chart-dark');
    await settle();
    const dark = await draw('dark', null);
    assert.ok(dark.light > 15 && dark.light < 90, `a dark sheet (${dark.light.toFixed(0)})`);
    await draw('darkDiscs', ['stars'], { transparent: true });
    assert.ok(await coloured('darkDiscs') > 600, 'the discs in their classes\' colours');
    for (const pass of ['graticule', 'stalks', 'starNames', 'legend']) assert.ok((await draw('darkPass', [pass], { transparent: true })).ink > 0.005, `${pass} is drawn on the dark sheet`);
    const { d } = await stack('darkflat');
    console.log(`    dark: layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    assert.ok(d.most <= 6 && d.mean < 0.2, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    await theme('survey-chart');
    assert.equal((await draw('chartBack', null)).sum, chart, 'and back: the same chart');
    const seen = new Set([chart]);
    for (const values of [{ 'stars.kind': 'dots' }, { 'frame.kind': 'none' }, { 'space.kind': 'plain' }, { 'grid.kind': 'rings' }, { 'names.data': 'none' }, { 'stars.colours': 'one' }]) {
      await set(values);
      const r = await draw('mix', null);
      assert.ok(!seen.has(r.sum) && r.light > 200, `${JSON.stringify(values)} on the chart (${r.sum}, ${r.light.toFixed(0)})`);
      seen.add(r.sum);
      await set(Object.fromEntries(Object.keys(values).map((k) => [k, CHART[k]])));
    }
    assert.equal((await draw('chartAgain', null)).sum, chart);
    // What a shot's date keeps clear of: the panels; this chart has no frame round the sheet.
    const room = () => p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; return s.renderer.stars.keepClear(m.viewFor(1920, 1080), s.world, s.engine, s.spaceId, s.time, { passes: new Set(['legend']), transparent: true, layerIds: [], basemap: null }); });
    const kept = await room();
    assert.ok(kept && kept.inset === 0 && kept.panels.length >= 3, `the panels are known (${JSON.stringify(kept)})`);
    assert.ok(kept.panels.every((q: number[]) => q[0] >= 0 && q[1] >= 0 && q[0] + q[2] <= 1920 && q[1] + q[3] <= 1080), 'every panel stands on the sheet');
    assert.equal((await draw('chartAfterRoom', null)).sum, chart, 'asking changes nothing of the picture');
    await theme('deep-field');
    assert.equal((await draw('classicAgain', null)).sum, classicSum, 'the classic look draws what it drew before the chart was ever chosen');
    for (const values of [{ 'stars.kind': 'survey' }, { 'frame.kind': 'survey' }, { 'names.thin': true }, { 'names.data': 'bright' }, { 'territory.shown': false }, { 'places.clearNames': true }]) {
      await set(values);
      const r = await draw('mix', null);
      if (!('places.clearNames' in values)) assert.ok(!seen.has(r.sum) && r.sum !== classicSum && r.light > 3, `${JSON.stringify(values)} on a classic look`);
      seen.add(r.sum);
      await set(Object.fromEntries(Object.keys(values).map((k) => [k, THEME_BY_ID.get('deep-field')!.values[k]])));
    }
    assert.equal((await draw('classicLast', null)).sum, classicSum);
    await settle();
    assert.deepEqual(errors, [], 'nothing went wrong in the page');
  });

  await h.finish();
} catch (e) { await h.screenshot('FAILED'); await h.finish(e); }
