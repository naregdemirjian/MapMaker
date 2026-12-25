// (D6018) The template "Route diagram" on the flat star map, in the app: it is chosen from the gallery and draws the
// routes as a transit diagram; the same map draws the same picture; its layers stack to the full picture, flat and
// in 3D; a route keeps its colour when another is added or hidden; routes that share a leg run side by side; a
// route with dates shows only while it is open and a traveller moves; a border in motion draws; every setting it
// brought changes the picture; its drawings mix with the classic ones; a classic map is not touched.
//   node --disable-warning=ExperimentalWarning e2e/star-diagram.e2e.ts
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { FIELD, FONTS } from '../src/star-look/fields.ts';
import { THEME_BY_ID } from '../src/star-look/themes.ts';

const h = new Harness('star-diagram', 4498);
const PASSES = ['background', 'nebula', 'graticule', 'regions', 'land', 'fills', 'borderGlow', 'borders', 'routes', 'stalks', 'starGlow', 'stars', 'places', 'starNames', 'labels', 'legend', 'callouts'];
const NEW_KEYS = [
  'diagram.colours', 'diagram.c1', 'diagram.c2', 'diagram.c3', 'diagram.c4', 'diagram.c5', 'diagram.c6', 'diagram.c7', 'diagram.c8',
  'diagram.gap', 'diagram.part', 'diagram.casing', 'diagram.jump', 'diagram.ahead', 'diagram.pillRoom',
  'diagram.stop', 'diagram.ring', 'diagram.meet', 'diagram.end', 'diagram.open', 'diagram.fill', 'diagram.ink', 'diagram.capital',
  'stops.off', 'stops.offSize', 'names.routes', 'names.meetWeight', 'names.offLines',
  'legend.routeList', 'legend.routeTime', 'legend.routeMost', 'diagram.panelRound', 'diagram.scaleBar',
];
const DIAGRAM = THEME_BY_ID.get('route-diagram')!.values;
try {
  await h.open();
  const p = h.page;
  const errors: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  const set = (values: Record<string, unknown>) => p.evaluate((values) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, values)); }, values);
  const theme = (id: string) => p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, id)); }, id);
  const settle = async () => { await p.mouse.move(5, 5); await p.waitForTimeout(700); };
  /** The map drawn through the app's renderer: all of it, or some layers alone; at the map's size times `scale`; at a day `days` from now. Kept in the page under `name`. */
  const draw = (name: string, passes: string[] | null, opts: { transparent?: boolean; scale?: number; days?: number; drawnOn?: [string, number] } = {}) => p.evaluate(([name, passes, transparent, scale, days, all, drawnOn]) => {
    const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement;
    const W = Math.round(el.getBoundingClientRect().width * (scale as number)), H = Math.round(el.getBoundingClientRect().height * (scale as number));
    const canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d')!;
    const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
    const time = { ...s.time, day: s.time.day + (days as number) };
    s.renderer.render(ctx, m.viewFor(W, H), s.world, s.engine, s.spaceId, time, { passes: new Set((passes ?? all) as string[]), transparent, layerIds: layers, basemap: null, ...(drawnOn ? { shot: { focus: [], routes: new Map([drawnOn as [string, number]]), starNames: null, territoryNames: null, callouts: [] } } : {}) });
    ((window as any).__pics ??= {})[name as string] = canvas;
    const d = ctx.getImageData(0, 0, W, H).data;
    let sum = 0, light = 0, ink = 0;
    for (let i = 0; i < d.length; i += 4) { sum = (sum * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7 + d[i + 3]) % 1000000007; light += Math.max(d[i], d[i + 1], d[i + 2]) * d[i + 3] / 255; ink += d[i + 3]; }
    return { sum, light: light / (d.length / 4), ink: ink / (d.length / 4), W, H };
  }, [name, passes, !!opts.transparent, opts.scale ?? 1, opts.days ?? 0, PASSES, opts.drawnOn ?? null] as const);
  /** Two kept pictures compared: the largest and the mean difference. */
  const differ = (a: string, b: string) => p.evaluate(([a, b]) => {
    const A = (window as any).__pics[a] as OffscreenCanvas, B = (window as any).__pics[b] as OffscreenCanvas, W = A.width, H = A.height;
    const da = A.getContext('2d')!.getImageData(0, 0, W, H).data, db = B.getContext('2d')!.getImageData(0, 0, W, H).data;
    let most = 0, sum = 0, n = 0;
    for (let i = 0; i < da.length; i += 4) for (let c = 0; c < 4; c++) { const e = c < 3 ? Math.abs(da[i + c] * da[i + 3] - db[i + c] * db[i + 3]) / 255 : Math.abs(da[i + 3] - db[i + 3]); most = Math.max(most, e); sum += e; n++; }
    return { most, mean: sum / Math.max(1, n) };
  }, [a, b] as const);
  /** How many points of a kept picture are solidly of each colour (a line's own points). */
  const count = (name: string, colours: string[]) => p.evaluate(([name, colours]) => {
    const A = (window as any).__pics[name as string] as OffscreenCanvas, d = A.getContext('2d')!.getImageData(0, 0, A.width, A.height).data;
    const rgb = (colours as string[]).map((c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]), out = rgb.map(() => 0);
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 250) continue; for (let k = 0; k < rgb.length; k++) if (Math.abs(d[i] - rgb[k][0]) < 3 && Math.abs(d[i + 1] - rgb[k][1]) < 3 && Math.abs(d[i + 2] - rgb[k][2]) < 3) out[k]++; }
    return out;
  }, [name, colours] as const);
  /** Where a star stands on the pictures `draw` takes (points from the picture's corner). */
  const at = (star: string) => p.evaluate((star) => { const m = (window as any).__mapmaker, b = (document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement).getBoundingClientRect(), q = m.starNameToPage(star); return [q[0] - b.left, q[1] - b.top] as [number, number]; }, star);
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
  const C = (i: number): string => String(DIAGRAM[`diagram.c${i}`]);

  let classicSum = 0;
  await h.step('A star map as a Route diagram: chosen from the gallery, its choosers and pages show, a pale sheet with strong lines is drawn', async () => {
    await p.evaluate(() => { (window as any).__r = Math.random; Math.random = () => 0.4242; });
    await p.getByTestId('project-new').click(); await p.getByTestId('project-name').fill('Lines'); await p.getByTestId('project-create').click();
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
      }
      // A border in motion: four hundred days from now the third power takes the stars north of it.
      const between = stars.filter((q: any) => Math.hypot(q.x - 2, q.y + 4) < 9).map((q: any) => q.id);
      s.execute((w: any, e: any) => c.claimStars(w, e, { spaceId: sp, layerId: s.layerId, starIds: between, value: powers[2], slot: 'owner', mode: { kind: 'auto', t: { ...s.time, day: s.time.day + 400 } } }));
      const named = stars.filter((q: any) => !q.numbered).sort((a: any, b: any) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
      const by = (name: string) => ({ star: stars.find((q: any) => q.name === name).id });
      const day = (d: number) => ({ ...s.time, day: s.time.day + d });
      // The trial map's own lane, then the Route diagram's recipe (docs/research/star-maps/looks/trial/route-diagram.e2e.ts.txt):
      // a trade route with a speed that shares a leg with the lane; a patrol; a free path with a stop in open space;
      // a jump; a journey with a traveller on its way that shares three legs with the trade route, round two bends.
      s.execute((w: any) => c.addRoute(w, sp, { stops: named.slice(0, 5).map((q: any) => ({ star: q.id })), type: 'lane' }));
      s.execute((w: any) => c.addRoute(w, sp, { name: 'Karaz Line', type: 'trade', speed: 0.5, stops: ['Gleisralon', 'Roxniothar', 'Heikyalon', 'Shosjemis', 'Khobaos', 'Thianneil', 'Chaethpior', 'Yelon', 'Shothaenda', 'Gliocashen', 'Khasia'].map(by) }));
      s.execute((w: any) => c.addRoute(w, sp, { name: 'Vostra Patrol', type: 'patrol', stops: ['Reesan', 'Kanunar', 'Chindor', 'Ceivoth', 'Trarnhylis', 'Bekdirnkha', 'Lakel'].map(by) }));
      s.execute((w: any) => c.addRoute(w, sp, { name: 'Free Line', type: 'frontier', path: 'free', stops: [by('Shio'), by('Usia'), by('Bumshaa'), by('Turbaneth'), { x: 3, y: -31 }, by('Khiathglur'), by('Dekgondus')] }));
      s.execute((w: any) => c.addRoute(w, sp, { name: 'Khasia Gate', type: 'jump', path: 'jump', stops: ['Khasia', 'Ceivoth', 'Heindboor'].map(by) }));
      s.execute((w: any) => c.addRoute(w, sp, { name: 'Voyage of the Ardent', type: 'journey', path: 'hops', stops: ['Thianneil', 'Chaethpior', 'Yelon', 'Shothaenda', 'Arar', 'Chindor'].map(by), travel: { who: 'Ardent', from: day(-300), to: day(240) } }));
      // Two short routes at the rim, so that all eight colours of the list are on the map.
      s.execute((w: any) => c.addRoute(w, sp, { name: 'Rim shuttle', type: 'lane', stops: ['Baendgiar', 'Iasa'].map(by) }));
      s.execute((w: any) => c.addRoute(w, sp, { name: 'Far shuttle', type: 'lane', stops: ['Furnor', 'Heis', 'Jethan'].map(by) }));
      s.execute((w: any) => c.updateStars(w, [by('Khasia').star], { rank: 2 }));
      s.execute((w: any) => c.updateStars(w, [by('Chindor').star], { rank: 1 }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'nebula', name: 'Veil of Ash', points: [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]] }));
      s.execute((w: any) => c.addRegion(w, sp, { kind: 'hazard', name: 'Mined approach', points: [[28, -12], [40, -8], [42, -20], [30, -24]] }));
      s.execute((w: any) => c.addPlace(w, sp, { kind: 'station', x: -6, y: 18, name: 'Halden Yard' }));
      s.execute((w: any) => c.setStarMapOptions(w, sp, { title: 'Lanes about Khasia', subtitle: 'Distances in light-years' }));
      s.setStarMode('stars'); s.set({ selection: null });
    });
    await p.getByTestId('view-map').click();
    await settle();
    // (D6016) A new map starts in Deep space. This test compares with the classic look, so the map is put in
    // "Deep Field", which stores nothing: as a map made before D6016.
    const stored = () => p.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).look ?? null; });
    assert.deepEqual(await stored(), { theme: 'deep-space' }, 'a new star map starts in Deep space');
    await theme('deep-field');
    await settle();
    assert.equal(await stored(), null, 'in Deep Field a map stores no look');
    const classic = await draw('classic', null);
    classicSum = classic.sum;
    await p.getByTestId('mode-style').click();
    await p.getByTestId('style-left').waitFor();
    await p.getByTestId('theme-change').click();
    await p.getByTestId('theme-gallery').waitFor();
    assert.match((await p.locator('[data-testid="theme-family-template"] + .theme-grid').textContent()) ?? '', /Route diagram/);
    await p.getByTestId('theme-use-route-diagram').click();
    await p.getByTestId('theme-gallery-done').click();
    assert.equal((await p.getByTestId('theme-current').textContent()) ?? '', 'Route diagram');
    await settle();
    for (const [cat, key, value] of [['background', 'space.kind', 'plain'], ['stars', 'stars.kind', 'stops'], ['territory', 'territory.kind', 'flat'], ['routes', 'routes.kind', 'diagram'], ['legend', 'frame.kind', 'diagram']]) {
      await p.getByTestId(`style-cat-${cat}`).click();
      assert.equal(await p.getByTestId(`look-${key}`).inputValue(), value);
    }
    // Each drawing's own settings stand on its page, each with its control.
    for (const key of ['diagram.panelRound', 'diagram.scaleBar', 'legend.routeList']) await p.getByTestId(`look-${key}`).first().waitFor();
    await p.getByTestId('style-cat-routes').click();
    for (const key of ['diagram.colours', 'diagram.c1', 'diagram.gap', 'diagram.stop', 'diagram.fill']) await p.getByTestId(`look-${key}`).first().waitFor();
    await p.getByTestId('style-cat-stars').click();
    await p.getByTestId('look-stops.off').first().waitFor();
    await p.getByTestId('style-cat-names').click();
    await p.getByTestId('look-names.routes').first().waitFor();
    const sheet = await draw('diagram', null);
    assert.notEqual(sheet.sum, classic.sum);
    assert.ok(sheet.light > 215, `a pale sheet (${sheet.light.toFixed(0)})`);
    // Each route in its own colour of the list, by the order the routes were made.
    await draw('routes', ['routes'], { transparent: true });
    const lines = await count('routes', [1, 2, 3, 4, 5, 6, 7, 8].map(C));
    console.log(`    points of each of the eight colours in the routes' layer: ${lines.join(', ')}`);
    assert.ok(lines.every((n) => n > 60), `all eight colours are on the map (${lines})`);
    await h.screenshot('diagram');
  });

  await h.step('The same map draws the same picture, and its layers stack to the full picture', async () => {
    const one = await draw('one', null), two = await draw('two', null);
    assert.equal(one.sum, two.sum, 'drawn twice: the same, point for point');
    const { d, ink } = await stack('flat');
    console.log(`    flat: layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    // (Every layer is laid on exactly but for the rounding of its translucent points: a level or two.)
    assert.ok(d.most <= 6 && d.mean < 0.2, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    for (const pass of ['background', 'regions', 'fills', 'routes', 'stars', 'places', 'starNames', 'labels', 'legend']) assert.ok(ink[pass] > 0.01, `${pass} holds ink (${ink[pass]})`);
    assert.equal(ink.starGlow, 0, 'a diagram has no glow');
    assert.equal(ink.graticule, 0, 'and no rings or grid by default');
  });

  await h.step('Routes that share a leg run side by side; a route keeps its colour when another is added or hidden', async () => {
    // Across a leg the Karaz Line shares with the voyage (the part of it already travelled): both colours, one on either side of the true path.
    const a = await at('Thianneil'), b = await at('Chaethpior');
    const across = await p.evaluate(([a, b, c1, c2]) => {
      const A = (window as any).__pics.routes as OffscreenCanvas, g = A.getContext('2d')!;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      const is = (d: Uint8ClampedArray, c: string): boolean => Math.abs(d[0] - parseInt(c.slice(1, 3), 16)) < 3 && Math.abs(d[1] - parseInt(c.slice(3, 5), 16)) < 3 && Math.abs(d[2] - parseInt(c.slice(5, 7), 16)) < 3 && d[3] > 250;
      const where: Record<string, number[]> = { one: [], two: [] };
      // (A quarter along, clear of the pill in the middle.)
      for (let k = -14; k <= 14; k += 0.5) { const d = g.getImageData(Math.round(mx + (a[0] - b[0]) * 0.2 + nx * k), Math.round(my + (a[1] - b[1]) * 0.2 + ny * k), 1, 1).data; if (is(d, c1)) where.one.push(k); if (is(d, c2)) where.two.push(k); }
      const mean = (v: number[]): number => v.reduce((x, y) => x + y, 0) / Math.max(1, v.length);
      return { one: where.one.length, two: where.two.length, at1: mean(where.one), at2: mean(where.two) };
    }, [a, b, C(2), C(6)] as const);
    console.log(`    across the shared leg: the Karaz Line's colour ${across.one} points about ${across.at1.toFixed(1)}, the voyage's ${across.two} points about ${across.at2.toFixed(1)} from the true path`);
    assert.ok(across.one >= 4 && across.two >= 4, 'both lines are whole on the shared leg');
    assert.ok(across.at1 * across.at2 < 0 && Math.abs(across.at1 + across.at2) < 1.5, 'one on either side of the true path, the bundle centred on it');
    const before = await count('routes', [1, 2, 3, 4, 5, 6].map(C));
    // The patrol hidden (it shares no leg): every other route keeps its colour and its line.
    const patrol = await p.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.all('star_route').find((r: any) => r.space_id === s.spaceId && r.name === 'Vostra Patrol').id; });
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.updateRoute(w, id, { visible: false })); }, patrol);
    await draw('hidden', ['routes'], { transparent: true });
    const hidden = await count('hidden', [1, 2, 3, 4, 5, 6].map(C));
    assert.ok(hidden[2] < before[2] * 0.05, `the patrol's colour is gone (${before[2]} to ${hidden[2]})`);
    for (const i of [0, 1, 3, 5]) assert.ok(Math.abs(hidden[i] - before[i]) <= before[i] * 0.02, `route ${i + 1} keeps its colour (${before[i]} to ${hidden[i]})`);
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.updateRoute(w, id, { visible: true })); }, patrol);
    // A ninth route added far from the others: it takes the first colour again (the list goes round), and the others keep theirs.
    const ninth = await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, st = (n: string) => ({ star: s.scene.stars.find((q: any) => q.name === n).id }); return s.execute((w: any) => m.bench.commands.addRoute(w, s.spaceId, { name: 'Ninth', type: 'lane', stops: [st('Remis'), st('Glenbrais')] })); });
    await draw('added', ['routes'], { transparent: true });
    const added = await count('added', [1, 2, 3, 4, 5, 6].map(C));
    assert.ok(added[0] > before[0] * 1.2, `the ninth route is drawn in the first colour (${before[0]} to ${added[0]})`);
    for (const i of [1, 2, 3, 5]) assert.ok(Math.abs(added[i] - before[i]) <= before[i] * 0.02, `route ${i + 1} keeps its colour (${before[i]} to ${added[i]})`);
    // A colour of the user's own for one route wins over the list.
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'route', id }, { 'lanes.colour': '#00c0ff' })); }, ninth);
    await draw('own', ['routes'], { transparent: true });
    const own = await count('own', [C(1), '#00c0ff']);
    assert.ok(Math.abs(own[0] - before[0]) <= before[0] * 0.02 && own[1] > 60, `its own colour (${own})`);
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.deleteRoutes(w, [id])); }, ninth);
    await draw('routesBack', ['routes'], { transparent: true });
    assert.equal((await differ('routes', 'routesBack')).most, 0, 'the ninth route removed: the routes as they were, point for point');
  });

  await h.step('A route with dates shows only while it is open; the traveller moves; a border in motion draws', async () => {
    const gate = await p.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.all('star_route').find((r: any) => r.space_id === s.spaceId && r.name === 'Khasia Gate').id; });
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.updateRoute(w, id, { opens: { ...s.time, day: s.time.day + 500 } })); }, gate);
    await draw('closed', ['routes'], { transparent: true });
    await draw('open', ['routes'], { transparent: true, days: 600 });
    const closed = await count('closed', [C(5)]), open = await count('open', [C(5)]);
    assert.ok(closed[0] === 0 && open[0] > 40, `the jump is not drawn before it opens, and is drawn after (${closed[0]}, ${open[0]})`);
    // The key lists only the routes shown at the moment.
    const keyClosed = await draw('keyClosed', ['legend'], { transparent: true }), keyOpen = await draw('keyOpen', ['legend'], { transparent: true, days: 600 });
    assert.ok(keyOpen.ink > keyClosed.ink, 'the key grows by the route that opened');
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.updateRoute(w, id, { opens: null })); }, gate);
    assert.equal((await differ('routes', (await draw('routesAgain', ['routes'], { transparent: true }), 'routesAgain'))).most, 0);
    // The traveller: on its way now, further on later; arrived, the whole way is drawn strong.
    const sums = new Set<number>();
    for (const days of [0, 60, 120, 400]) sums.add((await draw(`trip${days}`, ['routes'], { transparent: true, days })).sum);
    assert.equal(sums.size, 4, 'the traveller is drawn where it is on four days');
    const on = await count('trip0', [C(6)]), arrived = await count('trip400', [C(6)]);
    assert.ok(arrived[0] > on[0] * 1.15, `the way ahead is faint until it is travelled (${on[0]} strong points on the way, ${arrived[0]} arrived)`);
    // A shot that draws the Karaz Line on: the line grows, and nothing else moves. The voyage keeps its side of the
    // legs they share from the first frame, and every name stands where it stands at the end.
    const karaz = await p.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.all('star_route').find((r: any) => r.space_id === s.spaceId && r.name === 'Karaz Line').id; });
    const grown: number[] = [], beside: number[] = [], names = new Set<number>(), fixed = new Set<number>();
    for (const share of [0, 0.3, 0.7, 1]) {
      await draw(`on${share}`, ['routes'], { transparent: true, drawnOn: [karaz, share] });
      const n = await count(`on${share}`, [C(2), C(6), C(3)]);
      grown.push(n[0]); beside.push(n[1]); fixed.add(n[2]);
      names.add((await draw('onNames', ['starNames'], { transparent: true, drawnOn: [karaz, share] })).sum);
    }
    console.log(`    the Karaz Line drawn on: its points ${grown.join(', ')}; the voyage's beside it ${beside.join(', ')}`);
    assert.ok(grown[0] === 0 && grown[1] > 0 && grown[1] < grown[2] && grown[2] < grown[3], 'the line grows from nothing');
    assert.ok(beside.every((n) => Math.abs(n - beside[3]) <= beside[3] * 0.03) && fixed.size === 1, 'the other lines keep their places');
    assert.equal(names.size, 1, 'and no name moves');
    assert.equal((await differ('on1', 'routes')).most, 0, 'drawn on to its end: the routes as they are');
    const days: number[] = [], inks: number[] = [];
    for (const d of [0, 100, 180, 260, 340, 1200]) { const r = await draw(`day${d}`, ['fills', 'borderGlow', 'borders'], { transparent: true, days: d }); days.push(r.sum); inks.push(r.ink); }
    console.log(`    the tints' share of the picture on six days: ${inks.map((x) => (x / 2.55).toFixed(2)).join(', ')} %`);
    assert.ok(new Set(days).size >= 4, `the border is drawn where it stands on its way (${new Set(days).size} different pictures of 6)`);
    assert.ok(inks[5] > inks[0], 'and the power has grown at the end');
  });

  await h.step('Every setting the Route diagram brought changes the picture', async () => {
    const base: Record<string, unknown> = { ...DIAGRAM };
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
      // (The map has eight routes: a key of three at most leaves five out.)
      if (key === 'legend.routeMost') other = 3;
      await set({ [key]: other });
      const now = (await draw('tried', null)).sum;
      if (now === home) still.push(`${key} → ${String(other)}`);
      await set({ [key]: v });
    }
    assert.deepEqual(still, [], 'each setting is seen on the map');
    assert.equal((await draw('home2', null)).sum, home, 'set back: the same diagram, point for point');
    // The routes' own settings still act in a diagram (all but the glow, which a diagram has not).
    const routes = (await draw('r0', ['routes'], { transparent: true })).sum;
    for (const values of [{ 'lanes.width': 4 }, { 'lanes.dash': 'dashed' }, { 'lanes.opacity': 0.5 }, { 'lanes.arrows': 'along' }, { 'lanes.stops': false }, { 'lanes.label': 'none' }, { 'lanes.label': 'time' }, { 'lanes.label': 'name' }, { 'lanes.labelSize': 1.5 }]) {
      await p.evaluate((values) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'routeKind', id: 'trade' }, values)); }, values);
      assert.notEqual((await draw('r1', ['routes', 'stars'], { transparent: true })).sum, routes, `${JSON.stringify(values)} on the trade route`);
      await p.evaluate((values) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'routeKind', id: 'trade' }, Object.fromEntries(Object.keys(values).map((k) => [k, undefined])))); }, values);
    }
    assert.equal((await draw('home3', null)).sum, home);
  });

  await h.step('In 3D: the diagram draws, stops on their stalks, and its layers stack to the full picture', async () => {
    const flat = (await draw('flat', null)).sum;
    await p.getByTestId('view-3d').click();
    await p.waitForTimeout(1200);
    const deep = await draw('deep', null);
    assert.notEqual(deep.sum, flat);
    assert.ok(deep.light > 200, `a pale sheet in 3D too (${deep.light.toFixed(0)})`);
    const { d, ink } = await stack('deep');
    console.log(`    3D: layers stacked against the full picture: largest difference ${d.most.toFixed(2)} of 255, mean ${d.mean.toFixed(4)}`);
    // (In 3D each layer is a sheet laid in space and sampled anew: edges differ by a few levels, never a part missing.)
    assert.ok(d.most <= 40 && d.mean < 0.3, `the layers stack to the full picture (largest ${d.most}, mean ${d.mean})`);
    assert.ok(ink.stalks > 0.005, 'the stalks are drawn');
    for (const pass of ['fills', 'routes', 'stars', 'starNames', 'labels', 'legend']) assert.ok(ink[pass] > 0.01, `${pass} holds ink (${ink[pass]})`);
    await h.screenshot('diagram-3d');
    await p.getByTestId('view-map').click();
    await p.waitForTimeout(900);
    assert.equal((await draw('flatAgain', null)).sum, flat);
  });

  await h.step('In 3D the lines run on the map\'s plane, each stop at its star\'s foot, or between the stars; the flat map is the same either way', async () => {
    const flat = (await draw('flatPlane', null)).sum;
    await set({ 'diagram.depth': 'stars' });
    assert.equal((await draw('flatStars', null)).sum, flat, 'seen from above the two ways are one picture');
    await set({ 'diagram.depth': undefined });
    await p.getByTestId('view-3d').click();
    await p.waitForTimeout(1200);
    // A stop whose star stands high over the map.
    const high = 'Khiathglur';
    assert.ok(Math.abs(await p.evaluate((n) => (window as any).__mapmaker.store.scene.stars.find((x: any) => x.name === n).height, high)) > 5, 'the star stands off the plane');
    const own = await at(high);
    /** How many points round a place a kept picture has drawn on. */
    const inkAt = (name: string, q: [number, number], r = 4, least = 200) => p.evaluate(([name, x, y, r, least]) => {
      const A = (window as any).__pics[name as string] as OffscreenCanvas, d = A.getContext('2d')!.getImageData(Math.round(x as number) - (r as number), Math.round(y as number) - (r as number), 2 * (r as number) + 1, 2 * (r as number) + 1).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > (least as number)) n++;
      return n;
    }, [name, q[0], q[1], r, least] as const);
    const plane = await draw('deepPlane', ['routes'], { transparent: true }), stalksPlane = await draw('stalksPlane', ['stalks'], { transparent: true });
    const namesPlane = await draw('namesPlane', ['starNames'], { transparent: true });
    assert.equal(await inkAt('deepPlane', own), 0, 'on the plane no line climbs to the star');
    assert.ok(await inkAt('stalksPlane', own, 6, 40) > 0, 'the star\'s stalk ends at the star');
    // (D6020) A click on the stop's disc finds its star, though the star stands high over it; the star's own dot still does; bare space finds nothing.
    const stop = await p.evaluate((n) => { const s = (window as any).__mapmaker.store, st = s.scene.stars.find((x: any) => x.name === n), q = s.renderer.stars.lastStops.get(st.id); return q ? { id: st.id as string, x: q[0] as number, y: q[1] as number, r: q[2] as number } : null; }, high);
    assert.ok(stop && Math.hypot(stop.x - own[0], stop.y - own[1]) > 25, 'the stop stands away from its star');
    const canvasBox = (await p.getByTestId('map-canvas').boundingBox())!;
    const modeBefore = await p.evaluate(() => (window as any).__mapmaker.store.starMode as string);
    const picked = async (x: number, y: number) => {
      await p.evaluate(() => { const s = (window as any).__mapmaker.store; s.setStarMode('stars'); s.set({ starTool: 'select', selection: null, contextMenu: null }); });
      await p.mouse.click(canvasBox.x + x, canvasBox.y + y);
      await p.waitForTimeout(150);
      return p.evaluate(() => (window as any).__mapmaker.store.starIds as string[]);
    };
    assert.deepEqual(await picked(stop!.x + stop!.r * 0.55, stop!.y), [stop!.id], 'a click on the disc, off its middle');
    assert.deepEqual(await picked(own[0], own[1]), [stop!.id], 'a click on the star itself');
    assert.deepEqual(await picked((stop!.x + own[0]) / 2 + 14, (stop!.y + own[1]) / 2), [], 'a click beside the stalk between them');
    await p.mouse.move(canvasBox.x + stop!.x, canvasBox.y + stop!.y + stop!.r * 0.4);
    await p.waitForTimeout(700);
    assert.ok((await p.getByTestId('star-tip').first().innerText()).includes(high), 'resting on the disc shows the star\'s card');
    await p.mouse.move(canvasBox.x + 5, canvasBox.y + 5);
    await p.evaluate((mode) => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setStarMode(mode); }, modeBefore);
    await p.waitForTimeout(300);
    await set({ 'diagram.depth': 'stars' });
    const stars = await draw('deepStars', ['routes'], { transparent: true }), stalksStars = await draw('stalksStars', ['stalks'], { transparent: true });
    assert.notEqual(stars.sum, plane.sum);
    assert.ok(await inkAt('deepStars', own) > 20, 'between the stars the line runs through the star itself');
    assert.ok(stalksPlane.ink > stalksStars.ink, 'on the plane each stop\'s star stands on a plain stalk of its own');
    assert.notEqual((await draw('namesStars', ['starNames'], { transparent: true })).sum, namesPlane.sum, 'a stop\'s name stays with its stop');
    // The plain stalks are a setting of their own.
    await set({ 'diagram.depth': undefined, 'diagram.stalks': false });
    assert.ok((await draw('stalksOff', ['stalks'], { transparent: true })).ink < stalksPlane.ink);
    await set({ 'diagram.stalks': undefined });
    assert.equal((await draw('deepPlane2', ['routes'], { transparent: true })).sum, plane.sum);
    // Seen from the side the plane is one stroke: there the lines stand between the stars again.
    const cam = await p.evaluate(() => { const s = (window as any).__mapmaker.store, cam = { ...s.camera }; s.setCamera({ ...cam, tilt: 90 }); return cam; });
    await p.waitForTimeout(500);
    const side = (await draw('sidePlane', ['routes'], { transparent: true })).sum;
    await set({ 'diagram.depth': 'stars' });
    assert.equal((await draw('sideStars', ['routes'], { transparent: true })).sum, side, 'from the side the two ways are one picture');
    await set({ 'diagram.depth': undefined });
    await p.evaluate((cam) => { (window as any).__mapmaker.store.setCamera(cam); }, cam);
    await p.getByTestId('view-map').click();
    await p.waitForTimeout(900);
    assert.equal((await draw('flatAfter', null)).sum, flat);
  });

  await h.step('A larger sheet draws the same diagram; the small picture of the gallery is a pale sheet; a shot\'s date keeps clear of the panels', async () => {
    const one = await draw('sheet1', null), two = await draw('sheet2', null, { scale: 2 });
    assert.deepEqual([two.W, two.H], [one.W * 2, one.H * 2].map(Math.round));
    console.log(`    mean light at the map's size ${one.light.toFixed(1)}, at twice the size ${two.light.toFixed(1)}`);
    assert.ok(Math.abs(one.light - two.light) < 4, 'twice the size: as much ink on the sheet');
    await p.getByTestId('theme-change').click();
    await p.getByTestId('theme-gallery').waitFor();
    for (const id of ['route-diagram', 'route-diagram-dark']) {
      await p.waitForFunction((id) => !!document.querySelector(`canvas.theme-picture[data-drawn="${id}"]`), id, { timeout: 60000 });
      const small = await p.evaluate((id) => { const c = document.querySelector(`canvas.theme-picture[data-drawn="${id}"]`) as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let light = 0; for (let i = 0; i < d.length; i += 4) light += Math.max(d[i], d[i + 1], d[i + 2]); return light / (d.length / 4); }, id);
      assert.ok(id === 'route-diagram' ? small > 190 : small < 90, `the gallery's picture of ${id} (${small.toFixed(0)})`);
    }
    await p.getByTestId('theme-gallery-done').click();
    // What a shot's date keeps clear of: nothing stands round the sheet, but the panels are known, and the date is written in the diagram's hand.
    const kept = await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; const k = s.renderer.stars.keepClear(m.viewFor(1920, 1080), s.world, s.engine, s.spaceId, s.time, { passes: new Set(['legend']), transparent: true, layerIds: [], basemap: null }); return k ? { inset: k.inset, panels: k.panels, hand: !!k.hand } : null; });
    assert.ok(kept && kept.inset === 0 && kept.panels.length >= 3 && kept.hand, `the panels are known (${JSON.stringify(kept)})`);
  });

  await h.step('Mixed: each drawing of the diagram on a classic look, classic drawings on the diagram; the dark sheet; the classic map is untouched', async () => {
    const sheet = (await draw('sheetNow', null)).sum;
    const seen = new Set([sheet]);
    for (const values of [{ 'stars.kind': 'dots' }, { 'stars.kind': 'signs' }, { 'territory.kind': 'glow' }, { 'frame.kind': 'none' }, { 'routes.kind': 'lines' }, { 'space.kind': 'paper' }]) {
      await set(values);
      const r = await draw('mix', null);
      assert.ok(!seen.has(r.sum) && r.light > 200, `${JSON.stringify(values)} on the diagram (${r.sum}, ${r.light.toFixed(0)})`);
      seen.add(r.sum);
      await set(Object.fromEntries(Object.keys(values).map((k) => [k, DIAGRAM[k]])));
    }
    assert.equal((await draw('sheetBack', null)).sum, sheet);
    await theme('route-diagram-dark');
    const dark = await draw('dark', null);
    assert.ok(dark.light < 60, `the dark sheet is dark (${dark.light.toFixed(0)})`);
    await draw('darkRoutes', ['routes'], { transparent: true });
    const darkList = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => String(THEME_BY_ID.get('route-diagram-dark')!.values[`diagram.c${i}`]));
    assert.ok((await count('darkRoutes', darkList)).every((n) => n > 60), 'all eight lines on the dark sheet');
    await h.screenshot('diagram-dark');
    await theme('deep-field');
    assert.equal((await draw('classicAgain', null)).sum, classicSum, 'the classic look draws what it drew before the diagram was ever chosen');
    for (const values of [{ 'routes.kind': 'diagram' }, { 'stars.kind': 'stops' }, { 'frame.kind': 'diagram', 'legend.scale': true }, { 'legend.key': true, 'legend.routeList': true }, { 'names.routes': 'only' }, { 'names.offLines': true }]) {
      await set(values);
      const r = await draw('mix', null);
      assert.ok(!seen.has(r.sum) && r.sum !== classicSum && r.light > 3, `${JSON.stringify(values)} on a classic look`);
      seen.add(r.sum);
      await set(Object.fromEntries(Object.keys(values).map((k) => [k, THEME_BY_ID.get('deep-field')!.values[k]])));
    }
    assert.equal((await draw('classicLast', null)).sum, classicSum);
    // The Atlas's plate with the diagram's routes, as the brief asks.
    await theme('atlas-plate');
    const plate = (await draw('plate', null)).sum;
    await set({ 'routes.kind': 'diagram' });
    assert.notEqual((await draw('plateLines', null)).sum, plate);
    await h.screenshot('diagram-on-atlas');
    await settle();
    assert.deepEqual(errors, [], 'nothing went wrong in the page');
  });

  await h.finish();
} catch (e) { await h.screenshot('FAILED'); await h.finish(e); }
