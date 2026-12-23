// (D6012) Deep space adjusted in depth, in the app: every setting changes the picture and both ends of its range
// draw a sound one; a mood is one step of Undo; what one region sets for itself reaches the picture; a setting
// remakes only what it touches; a slider dragged is drawn coarsely, never behind the hand, and finely when it rests;
// a look saved as a theme, and carried in a theme file, draws the same picture again.
//   node --disable-warning=ExperimentalWarning e2e/star-space-settings.e2e.ts
// (A smaller window than the other tests': some 200 pictures are drawn. MAPMAKER_E2E_VIEWPORT sets another.)
import assert from 'node:assert/strict';
import { Harness } from './harness.ts';
import { spaceTools, planMap, PASSES } from './star-space-tools.ts';
import { SPACE_BACKGROUND_FIELDS, SPACE_STAR_FIELDS, SPACE_FIELDS, SPACE_VALUES } from '../src/star-look/space-fields.ts';
import { SPACE_MOODS, moodValues } from '../src/star-look/space-moods.ts';
import { themeFileText, readThemeFile } from '../src/star-look/look.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1100x680';
// A sound picture: not mostly black, not dim as a whole, hardly anything burnt out.
const BLACK = 0.6, MEAN = 10, BURNT = 0.02;
// A setting counts as changing the picture when this many of its points differ between the ends of its range.
const POINTS = 300;
// (The bright point of a star is a few points wide, and far in few stars are in view.)
const LEAST: Record<string, number> = { 'lights.core': 20 };
// What a setting needs beside it before it shows (as its hint says), and those that show only far in.
const WITH: Record<string, Record<string, unknown>> = {
  'light.rim': { 'light.hollow': 2 }, 'light.hollowLeft': { 'light.hollow': 2 }, 'lens.auto': { 'lens.autoLevel': 0.01 },
  'star.dustLight': { 'light.even': 0 }, 'light.strength': { 'light.even': 0 },
};
const FAR_IN = new Set(['lights.core', 'dust.again', 'dust.againFloor', 'dust.againMost', 'dust.againFrom', 'dust.againTo']);
const ENDS: Record<string, unknown[]> = { 'lights.raysTurn': [0, 45], 'dust.side': [0, 180], 'dust.againTo': [60, 1200] };

const h = new Harness('star-space-settings', 4495);
try {
  await h.open();
  const p = h.page;
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await planMap(p);
  const t = spaceTools(p);
  const meter = () => p.evaluate(() => ({ ...(window as any).__mapmaker.starSpace() }) as { ms: number; step: string; tried: boolean; dustMade: boolean; lightMade: boolean; moving: boolean });
  const undo = async () => { const was = await p.evaluate(() => (window as any).__mapmaker.store.world.revision as number); await p.evaluate(() => { (window as any).__mapmaker.store.undo(); }); await p.waitForFunction((was) => (window as any).__mapmaker.store.world.revision !== was, was, { timeout: 5000 }); };
  const value = (key: string) => p.evaluate((key) => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).look?.set ?? {})[key as string]; }, key);
  const home = await t.home();

  await h.step('Deep space draws a sound picture', async () => {
    await t.draw('first'); const s = await t.sound('first');
    assert.ok(s.black < BLACK && s.mean > MEAN && s.burnt < BURNT, JSON.stringify(s));
  });

  await h.step('every setting changes the picture, and both ends of its range draw a sound one', async () => {
    // (D6013) What counts in 3D alone is tried in 3D: e2e/star-space-3d.e2e.ts.
    const fields = [...SPACE_BACKGROUND_FIELDS, ...SPACE_STAR_FIELDS, ...SPACE_FIELDS].filter((f) => !f.itemOnly && f.key !== 'space.quality' && !f.key.startsWith('deep3d.'));
    const dull: string[] = [], unsound: string[] = [];
    let least = Infinity, leastKey = '';
    for (const f of fields) {
      const ends = ENDS[f.key] ?? (f.type === 'num' ? [f.min, f.max] : f.type === 'color' ? ['#ff5030', '#3060ff'] : f.options ? [f.options[0][0], f.options[f.options.length - 1][0]] : [false, true]);
      if (FAR_IN.has(f.key)) await t.goTo(home, null, 6);
      if (WITH[f.key]) await t.set(WITH[f.key]);
      for (let i = 0; i < 2; i++) {
        await t.set({ [f.key]: ends[i] }); await t.draw('e' + i);
        const s = await t.sound('e' + i);
        // (Far in, a view may hold dark space alone: soundness is judged on the whole map.)
        if (!FAR_IN.has(f.key) && (s.black > BLACK || s.mean < MEAN || s.burnt > BURNT)) unsound.push(`${f.key} at ${ends[i]}: black ${s.black.toFixed(2)}, mean ${s.mean.toFixed(1)}, burnt ${s.burnt.toFixed(3)}`);
      }
      const c = await t.changed('e0', 'e1');
      if (c.points < (LEAST[f.key] ?? POINTS)) dull.push(`${f.key}: ${c.points} points`);
      if (c.points < least) { least = c.points; leastKey = f.key; }
      await t.set({ [f.key]: undefined, ...Object.fromEntries(Object.keys(WITH[f.key] ?? {}).map((k) => [k, undefined])) });
      if (FAR_IN.has(f.key)) await t.goTo(home, null, 0);
    }
    console.log(`  ${fields.length} settings; the least change between the ends of a range: ${least} points (${leastKey})`);
    assert.deepEqual(unsound, [], 'an end of a range draws an unsound picture');
    assert.deepEqual(dull, [], 'a setting that does not change the picture');
    assert.deepEqual(errors, []);
  });

  await h.step('the moods: each a sound picture of its own, and each one step of Undo', async () => {
    await t.draw('natural');
    await p.getByTestId('mode-style').click();
    await p.getByTestId('space-moods').waitFor();
    for (const m of SPACE_MOODS.filter((x) => x.id !== 'natural')) {
      await p.getByTestId(`mood-${m.id}`).click();
      const want = moodValues(m);
      // (A value that is the theme's own is not written: the map's change is taken away instead.)
      for (const k of Object.keys(m.values)) assert.equal(String(await value(k) ?? SPACE_VALUES[k]).toLowerCase(), String(want[k]).toLowerCase(), `${m.id}: ${k}`);
      await t.draw(m.id);
      const s = await t.sound(m.id), c = await t.changed('natural', m.id, 8);
      assert.ok(s.black < BLACK && s.mean > MEAN && s.burnt < BURNT, `${m.id} is sound: ${JSON.stringify(s)}`);
      assert.ok(c.share > 0.2, `${m.id} differs from Natural at a glance: ${c.share}`);
      assert.equal(await p.getByTestId(`mood-${m.id}`).getAttribute('class').then((x) => /\bon\b/.test(x ?? '')), true, `${m.id} is marked as the mood in use`);
      await undo();
      for (const k of Object.keys(m.values)) assert.equal(await value(k), undefined, `${m.id}: one Undo takes ${k} back`);
      await t.draw('back');
      assert.equal((await t.changed('natural', 'back', 0)).points, 0, `${m.id}: one Undo gives the picture back`);
    }
    // Each mood differs from every other.
    const ids = SPACE_MOODS.map((m) => m.id);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const c = await t.changed(ids[i], ids[j], 8); assert.ok(c.share > 0.2, `${ids[i]} and ${ids[j]} differ: ${c.share}`); }
  });

  await h.step('a nebula and a rift set by themselves: their own values reach the picture, there and nowhere else', async () => {
    const regions = await p.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.all('star_region').filter((r: any) => r.space_id === s.spaceId).map((r: any) => ({ id: r.id, kind: r.kind })) as Array<{ id: string; kind: string }>; });
    // (Where the plan's map has them, in light-years: star-space-tools.ts.)
    const where: Record<string, number[][]> = { nebula: [[-10, 34], [10, 40], [24, 34], [12, 28], [-6, 27]], rift: [[-40, -20], [-30, -14], [-22, -24], [-34, -30]] };
    assert.equal(regions.length, 2);
    for (const r of regions) {
      await t.draw('before');
      const own = r.kind === 'nebula' ? { 'region.strength': 2.5, 'region.glow': 3, 'region.ragged': 2, 'region.seed': 7 } : { 'region.strength': 0.2, 'region.hides': 0.3, 'region.seed': 5 };
      await t.set(own, { level: 'region', id: r.id });
      await t.draw('after');
      // The region's box on the picture, widened by a third; and the picture's far corner from it.
      const at = await Promise.all(where[r.kind].map((q) => t.placeOf(q[0], q[1])));
      const xs = at.map((q) => q[0]), ys = at.map((q) => q[1]), w = Math.max(...xs) - Math.min(...xs), hh = Math.max(...ys) - Math.min(...ys);
      const inside = await p.evaluate(([x0, y0, w, h]) => {
        const A = (window as any).__pics.before as OffscreenCanvas, B = (window as any).__pics.after as OffscreenCanvas;
        const a = A.getContext('2d')!.getImageData(x0, y0, w, h).data, b = B.getContext('2d')!.getImageData(x0, y0, w, h).data;
        let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 6) n++;
        return n / (w * h);
      }, [Math.round(Math.min(...xs)), Math.round(Math.min(...ys)), Math.round(w), Math.round(hh)] as const);
      const all = await t.changed('before', 'after', 6);
      console.log(`  ${r.kind}: ${(inside * 100).toFixed(0)} % of its own box changed, ${(all.share * 100).toFixed(1)} % of the whole picture`);
      assert.ok(inside > 0.25, `${r.kind}: its own values change its place (${inside})`);
      assert.ok(all.share < 0.12, `${r.kind}: and little else (${all.share})`);
      await undo();
    }
  });

  await h.step('one star lights the dust more or less by itself', async () => {
    const star = await p.evaluate(() => { const s = (window as any).__mapmaker.store; const q = s.scene.stars.find((x: any) => x.name === 'Khasia') ?? s.scene.stars[0]; return { id: q.id, name: q.name }; });
    await t.draw('before');
    await t.set({ 'star.dustLight': 4, 'star.colour': '#ff3020' }, { level: 'star', id: star.id });
    await t.draw('after');
    const c = await t.changed('before', 'after', 4);
    console.log(`  ${star.name}: ${c.points} points changed`);
    assert.ok(c.points > 2000, `its own light on the dust reaches the picture (${c.points} points)`);
    assert.ok(c.share < 0.5, 'and not the whole picture');
    await undo();
  });

  await h.step('a setting remakes only what it touches', async () => {
    // (The value set and the map drawn in one go, before the map on screen draws it: what this one picture had to remake.)
    const made = (values: Record<string, unknown>) => p.evaluate(([values, all]) => {
      const m = (window as any).__mapmaker, s = m.store, el = document.querySelector('[data-testid="map-canvas"]') as HTMLCanvasElement;
      const W = Math.round(el.getBoundingClientRect().width), H = Math.round(el.getBoundingClientRect().height), ctx = new OffscreenCanvas(W, H).getContext('2d')!;
      s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, values));
      const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).map((l: any) => l.id);
      s.renderer.render(ctx, m.viewFor(W, H), s.world, s.engine, s.spaceId, s.time, { passes: new Set(all as string[]), transparent: false, layerIds: layers, basemap: null, deepSpace: { moving: false } });
      const k = m.starSpace(); return [k.dustMade, k.lightMade] as boolean[];
    }, [values, PASSES] as const);
    await t.draw('x');
    assert.deepEqual(await made({ 'lens.exposure': 1.3 }), [false, false], 'a lens setting remakes neither dust nor light');
    assert.deepEqual(await made({ 'mix.light': 2 }), [false, false], 'nor does the balance');
    assert.deepEqual(await made({ 'sky.stars': 1.5 }), [false, false], 'nor the far sky');
    assert.deepEqual(await made({ 'light.reach': 30 }), [false, true], 'a setting of the light remakes the light alone');
    assert.equal((await made({ 'dust.amount': 1.4 }))[0], true, 'a setting of the dust remakes the dust');
    await t.set({ 'lens.exposure': undefined, 'mix.light': undefined, 'sky.stars': undefined, 'light.reach': undefined, 'dust.amount': undefined });
  });

  await h.step('a slider dragged: drawn coarsely, never behind the hand, finely when it rests; one step of Undo', async () => {
    if (!(await p.getByTestId('space-moods').isVisible())) { await p.getByTestId('mode-style').click(); await p.getByTestId('space-moods').waitFor(); }
    for (const key of ['dust.amount', 'lens.exposure']) {
      const slider = p.getByTestId(`look-${key}`);
      await slider.scrollIntoViewIfNeeded();
      const b = (await slider.boundingBox())!;
      const before = await p.evaluate(() => ({ ...(window as any).__spaceTry }) as { asked: number; shown: number });
      await p.mouse.move(b.x + b.width * 0.4, b.y + b.height / 2); await p.mouse.down();
      const t0 = Date.now();
      for (let i = 1; i <= 40; i++) await p.mouse.move(b.x + b.width * (0.4 + 0.012 * i), b.y + b.height / 2);
      const dragged = Date.now() - t0;
      await p.waitForTimeout(120);
      const mid = await meter(), count = await p.evaluate(() => ({ ...(window as any).__spaceTry }) as { asked: number; shown: number });
      const asked = count.asked - before.asked, shown = count.shown - before.shown;
      console.log(`  ${key}: 40 moves in ${dragged} ms: ${asked} values asked for, ${shown} drawn; a coarse picture took ${mid.ms.toFixed(0)} ms in the test browser (its step: ${mid.step})`);
      assert.ok(asked >= 10, `the slider was dragged (${asked})`);
      assert.ok(shown <= asked && shown >= 1, 'no more pictures than values');
      assert.equal(mid.tried, true, 'while dragging the picture is the coarse one');
      assert.equal(await value(key), undefined, 'nothing is saved while dragging');
      await p.waitForTimeout(900);
      const rested = await meter();
      assert.equal(rested.tried, false, 'when the hand rests the fine picture follows');
      console.log(`  the fine picture took ${rested.ms.toFixed(0)} ms in the test browser (its step: ${rested.step})`);
      await p.mouse.up(); await p.waitForTimeout(300);
      assert.equal(typeof await value(key), 'number', 'letting go saves the value');
      await undo();
      assert.equal(await value(key), undefined, 'one Undo takes it back');
    }
  });

  await h.step('a look of one’s own: saved as a theme, and carried in a theme file, it draws the same picture', async () => {
    await t.set({ ...moodValues(SPACE_MOODS.find((m) => m.id === 'dawn')!), 'dust.size': 37, 'dust.seed': 12, 'sky.side': 1.1, 'star.dustLight': 1.5, 'lights.rays': 2 });
    await t.draw('mine');
    const id = await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; return s.execute((w: any) => m.bench.commands.saveTheme(w, s.spaceId, 'Mine')) as string; });
    await p.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, 'deep-space')); s.execute((w: any) => m.bench.commands.setLook(w, s.spaceId, { level: 'map' }, { 'space.quality': 'fine' })); });
    await t.draw('plain');
    assert.ok((await t.changed('mine', 'plain', 8)).share > 0.2, 'the theme of the software draws otherwise');
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, id)); }, id);
    await t.draw('again');
    assert.equal((await t.changed('mine', 'again', 0)).points, 0, 'the saved theme draws the same picture, point for point');
    // The theme as a file, read again and added as another theme.
    const theme = await p.evaluate((id) => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).look?.themes ?? []).find((x: any) => x.id === id) ?? null; }, id);
    const text = themeFileText(theme ?? { id, name: 'Mine', note: '', palette: [], values: { ...SPACE_VALUES }, kinds: {}, routeKinds: {} } as never);
    assert.ok(theme, 'the saved theme is kept in the project');
    const read = readThemeFile(text);
    const id2 = await p.evaluate((raw) => { const m = (window as any).__mapmaker, s = m.store; return s.execute((w: any) => m.bench.commands.importTheme(w, s.spaceId, raw)) as string; }, read as never);
    await p.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.applyTheme(w, s.spaceId, id)); }, id2);
    await t.draw('file');
    assert.equal((await t.changed('mine', 'file', 0)).points, 0, 'the theme from its file draws the same picture, point for point');
    assert.deepEqual(errors, []);
  });

  await h.finish();
} catch (e) { await h.screenshot('FAILED'); await h.finish(e); }
