// A galaxy as a 2D map (D3041 to D3044, docs/research/galaxy-map-2d/PLAN.md). Run after building:
//   MAPMAKER_E2E_VIEWPORT=1916x1118 node --disable-warning=ExperimentalWarning e2e/galaxy-map.e2e.ts
// The view "Map" offered beside 3D and Picture; what is set in 3D shows on it and the other way round (a system given, a
// lane, a change at a date); its tools (click, double click, right click, box, wheel, drags); its designs, one step of Undo,
// kept with the map, each a drawing of its own; the 3D as it was to the byte; no Map in Presentation, nor for a galaxy from
// before the new look.
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('galaxy-map', 4461);
type P = [number, number];
const DESIGNS = ['luminous', 'atlas', 'photograph', 'relief', 'antique', 'command', 'route', 'schematic'];
/** A colour in the store's words, as numbers. */
const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
try {
  await h.open(); h.page.setDefaultTimeout(15_000);
  const { page } = h, st = <T,>(f: string) => page.evaluate(`(() => { const m = window.__mapmaker, s = m.store; return ${f}; })()`) as Promise<T>;
  /** The map's canvas, or a square of it about a point of the page. */
  const pixels = (at?: P, r = 6) => page.evaluate(([at, r]) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, b = c.getBoundingClientRect(), k = c.width / b.width, a = at as P | null, n = r as number; return Array.from(c.getContext('2d')!.getImageData(...(a ? [Math.round((a[0] - b.left) * k) - n, Math.round((a[1] - b.top) * k) - n, 2 * n + 1, 2 * n + 1] : [0, 0, c.width, c.height]) as [number, number, number, number]).data); }, [at ?? null, r] as const);
  const canvasHash = () => page.evaluate(async () => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; return [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].map((v) => v.toString(16).padStart(2, '0')).join(''); });
  /** Waits until the map is at rest: the same picture three times running. */
  const rest = async (most = 90_000): Promise<string> => { const end = Date.now() + most; let was = '', same = 0; for (;;) { const now = await canvasHash(); same = now === was ? same + 1 : 0; if (same >= 3) return now; if (Date.now() > end) throw new Error('the map never came to rest'); was = now; await page.waitForTimeout(250); } };
  const see = async (view: string): Promise<void> => { await page.getByTestId('view-button').click(); await page.getByTestId(`view-${view}`).click(); await page.waitForFunction((v) => (window as any).__mapmaker.store.viewNow() === v, view); };
  /** Star systems on the page that stand clear of every other star and of the edges, the nearest to a share of the canvas first. */
  const clearOnes = (fx = 0.5, fy = 0.5, far = 14) => page.evaluate(([fx, fy, far]) => {
    const m = (window as any).__mapmaker, c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect(), on: Array<{ id: number; x: number; y: number }> = [];
    for (let id = 0; id < 1700; id++) { const p = m.starToPage(id); if (p) on.push({ id, x: p[0], y: p[1] }); }
    return on.filter((a) => a.id >= 1000 && a.x > c.left + 0.12 * c.width && a.x < c.right - 0.12 * c.width && a.y > c.top + 0.12 * c.height && a.y < c.bottom - 0.12 * c.height && on.every((b) => b === a || Math.hypot(a.x - b.x, a.y - b.y) > far))
      .sort((a, b) => Math.hypot(a.x - c.left - fx * c.width, a.y - c.top - fy * c.height) - Math.hypot(b.x - c.left - fx * c.width, b.y - c.top - fy * c.height)).map((a) => a.id);
  }, [fx, fy, far] as const);
  const where = async (id: number): Promise<P> => { const p = await h.hook<P | null>('starToPage', id); assert.ok(p, `star ${id} is on the page`); return p; };
  const clickStar = async (id: number, o = {}): Promise<void> => { const p = await where(id); await page.mouse.click(p[0], p[1], o); };
  const heldBy = (id: number) => st<string | undefined>(`s.engine.systemsAt(s.spaceId, s.time).get(${id})`);
  const held = () => st<number>('s.engine.systemsAt(s.spaceId, s.time).size');
  const lanes = () => st<string[]>('s.engine.lanesAt(s.spaceId, s.time).map((l) => [Math.min(l.a, l.b), Math.max(l.a, l.b)].join(" "))');
  const country = (name: string) => st<string>(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(name)}).id`);
  /** How strongly the pixels about a point lean to a colour, against how they were. */
  const leans = (now: number[], before: number[], to: number[]): number => { let s = 0; const n = now.length / 4, mean = (to[0] + to[1] + to[2]) / 3; for (let i = 0; i < now.length; i += 4) for (let c = 0; c < 3; c++) s += (now[i + c] - before[i + c]) * Math.sign(to[c] - mean); return s / n; };

  let first3D = '', camera3D = '', union = '', league = '', given3D = 0, given2D = 0, colour: number[] = [];
  await h.step('A new Milky Way map: the 3D first; the View button offers Map beside 3D and Picture; chosen, the whole galaxy lies there as a map, and the 3D keeps its own place', async () => {
    await page.evaluate(() => (window as any).__mapmaker.setLook6('tiny'));
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Galaxy map'); await page.getByTestId('project-create').click(); await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check(); await page.getByTestId('new-map-milkyway').check(); await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => !!(window as any).__mapmaker.starToPage(1000)); first3D = await rest(); camera3D = await st<string>('JSON.stringify(s.camera)');
    await page.getByTestId('view-button').click(); assert.deepEqual(await page.locator('[data-testid^="view-"][data-testid$="3d"], [data-testid="view-map"], [data-testid="view-picture"]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.testid)), ['view-3d', 'view-map', 'view-picture']); await page.keyboard.press('Escape');
    await see('map'); await rest(); assert.notEqual(await canvasHash(), first3D); assert.equal(await page.getByTestId('map-design').getAttribute('data-design'), 'luminous'); assert.equal(await st<number>('s.camera.zoom'), 0);
    // (All of it: the systems lie within the canvas, seen straight from above, the middle in the middle.)
    const c = await h.centre(), mid = await where(await st<number>('[...Array(1000).keys()].find((i) => { const p = m.starToPage(i); return p && s.world && document.title !== null && Math.hypot(p[0] - ' + c.cx + ', p[1] - ' + c.cy + ') < 2; }) ?? -1')); assert.ok(Math.hypot(mid[0] - c.cx, mid[1] - c.cy) < 2, 'Sagittarius A* in the middle');
    await h.screenshot('luminous'); await see('3d'); assert.equal(await st<string>('JSON.stringify(s.camera)'), camera3D); assert.equal(await rest(), first3D, 'the 3D as it was, to the byte');
  });

  await h.step('What is set in 3D shows on the map: a system given to a country in 3D has its ground there in its colour; a lane made in 3D is drawn there', async () => {
    await h.goto('history'); await h.newCountry('Union'); union = await country('Union'); await h.newCountry('League'); league = await country('League'); colour = rgb(await st<string>(`s.world.get('entity', ${JSON.stringify(union)}).color`));
    await h.setDate('2150'); await see('map'); await rest(); const [a, b] = await clearOnes(0.62, 0.35), before = await pixels(await where(a), 12), pair = [await where(a), await where(b)], mid: P = [(pair[0][0] + pair[1][0]) / 2, (pair[0][1] + pair[1][1]) / 2], midBefore = await pixels(mid, 10);
    await see('3d'); await rest(); await h.chooseTool('systems'); await page.getByTestId('systems-owner').selectOption(union);
    // (Given with a click where the 3D shows it: nearer, so that it stands clear there too.)
    await page.evaluate((id) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'star', id } }); }, a); await page.getByTestId('star-centre').click(); await rest(); await clickStar(a); await page.waitForFunction(([id, u]) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).get(id) === u; }, [a, union] as const); given3D = a;
    await page.evaluate(([a, b]) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLane(w, { spaceId: s.spaceId, a, b, on: true, entity: '', mode: { kind: 'correct', t: { day: -Infinity, ms: 0 } } })); }, [a, b] as const);
    await see('map'); await rest(); assert.ok(leans(await pixels(await where(a), 12), before, colour) > 8, 'its ground in its colour about it');
    const laid = await pixels(mid, 10); assert.ok(laid.some((v, i) => i % 4 < 3 && Math.abs(v - midBefore[i]) > 40), 'the lane between them'); await h.screenshot('from-3d');
  });

  await h.step('What is set on the map shows in 3D: a click gives a system, a box several (one step of Undo), two clicks a lane; Properties says it in both', async () => {
    await page.getByTestId('systems-owner').selectOption(league); const [a, b] = (await clearOnes(0.35, 0.6)).filter((id) => id !== given3D); await clickStar(a); await page.waitForFunction(([id, u]) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).get(id) === u; }, [a, league] as const); given2D = a;
    assert.match((await page.getByTestId('star-holder').textContent()) ?? '', /League/); const n = await held(), p = await where(a);
    await page.keyboard.down('Control'); await page.mouse.move(p[0] - 60, p[1] - 60); await page.mouse.down(); await page.mouse.move(p[0] + 60, p[1] + 60, { steps: 5 }); await h.screenshot('box'); await page.mouse.up(); await page.keyboard.up('Control'); await page.waitForFunction((k) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).size > k; }, n);
    const more = await held(); assert.ok(more - n > 0 && more - n < 150, `those in the box (${more - n})`); await page.getByTestId('undo').click(); await page.waitForFunction((k) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).size === k; }, n);
    await h.chooseTool('lanes'); const had = (await lanes()).length; await clickStar(a); await clickStar(b); await page.waitForFunction((k) => { const s = (window as any).__mapmaker.store; return s.engine.lanesAt(s.spaceId, s.time).length > k; }, had); assert.ok((await lanes()).includes(`${Math.min(a, b)} ${Math.max(a, b)}`));
    await h.chooseTool('select'); await rest(); await h.screenshot('set-on-the-map');
    await see('3d'); await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'star', id } }), a); assert.match((await page.getByTestId('star-holder').textContent()) ?? '', /League/); assert.equal(await page.getByTestId('star-lane').count(), 1); assert.equal(await heldBy(a), league);
    assert.notEqual(await rest(), first3D, 'its realm and its lane are there in 3D');
  });

  await h.step('The borders follow the date: before 2150 nobody holds anything there; from 2200 a system is another\'s', async () => {
    await see('map'); await h.setDate('2150'); await rest(); await h.setDate('2200'); await h.chooseTool('systems'); await page.getByTestId('systems-owner').selectOption(union); await clickStar(given2D); await page.waitForFunction(([id, u]) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).get(id) === u; }, [given2D, union] as const); await h.chooseTool('select'); await page.keyboard.press('Escape');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null })); await rest(); const p = await where(given2D), then = await pixels(p, 12); await h.setDate('2199'); await rest(); const before = await pixels(p, 12); assert.ok(leans(then, before, colour) > 8, 'the Union\'s colour from 2200'); await h.setDate('2149'); await rest(); assert.equal(await held(), 0); const free = await pixels(p, 12); assert.ok(before.some((v, i) => Math.abs(v - free[i]) > 12), 'nobody\'s before 2150');
    await h.setDate('2150'); await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null })); await rest(); await h.screenshot('at-2150');
  });

  await h.step('Its pointer: a click chooses, a click on nothing lets go; a double click brings the system to the middle; a right click asks; the wheel nears what is under it; a drag moves, a right drag turns; the map\'s find', async () => {
    if (await st<string>('s.viewNow()') !== 'map') { await see('map'); await rest(); }
    const c = await h.centre(), [a] = await clearOnes(0.6, 0.6); await clickStar(a); assert.deepEqual(await st('s.selection'), { kind: 'star', id: a });
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null })); let p = await where(a); await page.mouse.dblclick(p[0], p[1]); await rest(); p = await where(a); assert.ok(Math.hypot(p[0] - c.cx, p[1] - c.cy) < 1.5, `brought to the middle (${p})`);
    await page.mouse.click(p[0], p[1], { button: 'right' }); await page.getByTestId('space-menu-properties').waitFor(); await page.keyboard.press('Escape'); const [q] = await clearOnes(0.7, 0.4), at = await where(q), zoom = await st<number>('s.camera.zoom');
    // (The pointer stands on a whole pixel: what is under it stays, and the system goes as much farther from it as the map grows.)
    const on = at.map(Math.round); await page.mouse.move(on[0], on[1]); for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -120); await rest(); const now = await where(q), by = 2 ** (await st<number>('s.camera.zoom') - zoom); assert.ok(by > 2); assert.ok(now.every((v, i) => Math.abs(v - on[i] - by * (at[i] - on[i])) < 0.5), `what is under the pointer stays (${at} then ${now})`); await h.screenshot('close');
    const drag = async (button: 'left' | 'right', dx: number, dy: number): Promise<void> => { await page.mouse.move(c.cx, c.cy - 150); await page.mouse.down({ button }); await page.mouse.move(c.cx + dx, c.cy - 150 + dy, { steps: 6 }); await page.mouse.up({ button }); };
    const was = await where(q); await drag('left', -90, 60); const is = await where(q); assert.ok(Math.abs(is[0] - was[0] + 90) < 1.5 && Math.abs(is[1] - was[1] - 60) < 1.5, `moved (${was} then ${is})`); await drag('right', 160, 0); assert.ok(Math.abs(await st<number>('s.camera.rotation')) > 1, 'turned'); await rest(); await h.screenshot('turned');
    assert.equal(await st<string>('JSON.stringify([...s.cameras].find((c) => c[0].endsWith("#map"))[1])'), await st<string>('JSON.stringify(s.camera)'));
    // (the map's own find: what is looked for is chosen, and brought to the middle)
    await (await h.quiet('space-find')).fill('crab neb'); await page.getByTestId('space-find-result').first().waitFor(); await page.keyboard.press('Enter'); await rest(); const found = await st<{ kind: string; id: number }>('s.selection'), there = await where(found.id); assert.equal(found.kind, 'star'); assert.ok(Math.hypot(there[0] - c.cx, there[1] - c.cy) < 1.5, `found, in the middle (${there})`); await h.screenshot('found');
  });

  await h.step('The designs: their small pictures; each one step of Undo, and kept with the map', async () => {
    await h.goto('map'); await see('map'); const look = () => st<string>('JSON.stringify(JSON.parse(s.world.get("map_space", s.spaceId).settings).space.look?.galaxyMap ?? null)'); assert.equal(await look(), 'null'); const luminous = await rest();
    await page.getByTestId('map-design').click(); await page.getByTestId('map-design-panel').waitFor(); assert.deepEqual(await page.locator('.map-design').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.testid!.slice('map-design-'.length))), DESIGNS);
    // (every small picture is there: none of one colour alone, no two alike)
    await page.waitForFunction(() => { const all = [...document.querySelectorAll<HTMLCanvasElement>('.map-design canvas')].map((c) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, by = Array(192).fill(0), n = Array(192).fill(0); for (let i = 0; i < d.length; i += 4) { const p = i / 4, k = 3 * (8 * Math.min(7, Math.floor((8 * Math.floor(p / c.width)) / c.height)) + Math.floor((8 * (p % c.width)) / c.width)); for (let j = 0; j < 3; j++) { by[k + j] += d[i + j]; n[k + j]++; } } return by.map((v, i) => v / n[i]); }), far = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length; return all.every((a, i) => Math.max(...a) - Math.min(...a) > 25 && all.slice(0, i).every((b) => far(a, b) > 4)); }); await h.screenshot('designs');
    await page.getByTestId('map-design-atlas').click(); await page.waitForFunction(() => document.querySelector('[data-testid=map-design]')?.getAttribute('data-design') === 'atlas'); const atlas = await rest(); assert.notEqual(atlas, luminous); assert.equal(await look(), '{"design":"atlas"}'); await h.screenshot('atlas');
    await page.keyboard.press('Escape'); await page.getByTestId('undo').click(); await page.waitForFunction(() => document.querySelector('[data-testid=map-design]')?.getAttribute('data-design') === 'luminous'); assert.equal(await look(), 'null'); assert.equal(await rest(), luminous); await page.getByTestId('redo').click();
    await h.saved(); await page.reload(); await page.locator('.project-row').first().dblclick(); await page.getByTestId('home-continue').click(); await page.getByTestId('studio-map').click(); await page.waitForFunction(() => [...Array(1700).keys()].some((i) => (window as any).__mapmaker.starToPage(i))); assert.equal(await st<string>('s.viewNow()'), 'map', 'opened as it was left'); assert.equal(await page.getByTestId('map-design').getAttribute('data-design'), 'atlas');
  });

  await h.step('All eight, each its own drawing of what is held, at rest whole and near; with the pointer they are one map', async () => {
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setCamera(s.spaceHome()); }); const seen = new Map<string, string>([['atlas', await rest()]]), held = given3D;
    for (const id of DESIGNS.filter((d) => d !== 'atlas')) {
      await page.getByTestId('map-design').click(); await page.getByTestId(`map-design-${id}`).click(); await page.waitForFunction((d) => document.querySelector('[data-testid=map-design]')?.getAttribute('data-design') === d, id); await page.keyboard.press('Escape'); await page.getByTestId('map-design-panel').waitFor({ state: 'detached' });
      const now = await rest(); for (const [other, was] of seen) assert.notEqual(now, was, `${id} is not ${other}`); seen.set(id, now); await h.screenshot(id);
      await clickStar(held); assert.deepEqual(await st('s.selection'), { kind: 'star', id: held }, `${id}: the pointer finds what is held`); await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    }
    const p = await where(held); await page.mouse.move(p[0], p[1]); for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -120); await rest();
    for (const id of DESIGNS) { await page.evaluate((d) => { const m = (window as any).__mapmaker, s = m.store, look = JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look; s.execute((w: any) => m.bench.commands.setSkyLook(w, s.spaceId, { ...look, galaxyMap: { design: d } })); }, id); await rest(); await h.screenshot(`${id}-near`); }
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera(s.spaceHome()); });
  });

  await h.step('A new map of the same galaxy opens in 3D, and that is the same to the byte after its Map was seen; Presentation has no Map; nor has a galaxy from before the new look', async () => {
    await page.evaluate(() => (window as any).__mapmaker.setLook6('tiny')); await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.createSpaceMap(w, 'Again', 'galaxy', undefined, JSON.parse(w.get('map_space', s.spaceId).settings).space.galaxy)); });
    const again = await st<string>('s.world.all("map_space").find((m) => m.name === "Again").id'); await page.evaluate((id) => { const s = (window as any).__mapmaker.store; s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null, tool: 'select' }); }, again);
    assert.equal(await st<string>('s.viewNow()'), '3d', 'a new map opens in 3D'); await page.waitForTimeout(400); const seen = await rest(); await see('map'); assert.equal(await page.getByTestId('map-design').getAttribute('data-design'), 'luminous', 'another map, a design of its own'); assert.notEqual(await rest(), seen); await see('3d'); assert.equal(await rest(), seen);
    await h.goto('shots'); await page.waitForTimeout(500); assert.equal(await st<boolean>('s.galaxyMap()'), false); if (await page.getByTestId('view-button').count()) { await page.getByTestId('view-button').click(); assert.equal(await page.getByTestId('view-map').count(), 0); await page.keyboard.press('Escape'); }
    await h.goto('map'); await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, id = s.execute((w: any) => m.bench.commands.createSpaceMap(w, 'Before', 'galaxy', undefined, { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true })); s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null }); });
    await page.waitForTimeout(500); await page.getByTestId('view-button').click(); await page.getByTestId('view-3d').waitFor(); assert.equal(await page.getByTestId('view-map').count(), 0, 'no Map for an older galaxy'); await page.keyboard.press('Escape'); await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.galaxyModes.set(s.spaceId, 'map'); s.notifyLive(); }); assert.equal(await st<string>('s.viewNow()'), '3d');
  });
  assert.deepEqual(h.pageErrors, []);
  await h.finish();
} catch (e) { await h.finish(e); }
