// City maps (flat maps with the city tools, D387 to D430), end to end in the interface: a city map made, a street
// and a building drawn by hand, a layout, a fill, a strip and a site, undo, a skyline with the heights seen and the
// map tilted, years, Find, the side view, the files for other software (whole and the part in view), a city
// kept by the square, seen from far and near and dragged, a city painted with the Town tool, and a whole city built in
// quarters in the background. Run after building:
//   node --disable-warning=ExperimentalWarning e2e/city-maps.e2e.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Harness, type Pt } from './harness.ts';

const h = new Harness('city-maps', 4399);

interface Counts { all: number; road: number; building: number; area: number }

try {
  await h.open();
  const { page } = h;

  // --- helpers
  /** What the map shown holds, by kind. */
  const counts = (): Promise<Counts> => page.evaluate(() => {
    const m = (window as any).__mapmaker, s = m.store, F = m.bench.flat;
    const by: Record<string, number> = {};
    F.eachThing(s.world, s.spaceId, (t: any) => { by[t.kind] = (by[t.kind] ?? 0) + 1; });
    return { all: F.thingCount(s.world, s.spaceId) as number, road: by.road ?? 0, building: by.building ?? 0, area: by.area ?? 0 };
  });
  /** What Undo would take back, in the app's words. */
  const undoSays = () => page.evaluate(() => ((window as any).__mapmaker.store.journal.undoLabel ?? '') as string);
  /** Asked again and again until it is as wanted (the app draws and counts a moment after a click). */
  const until = async <T>(what: string, read: () => Promise<T>, ok: (v: T) => boolean, ms = 15000): Promise<T> => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await read();
      if (ok(v)) return v;
      if (Date.now() > end) assert.fail(`${what} (last seen: ${JSON.stringify(v)})`);
      await page.waitForTimeout(50);
    }
  };
  /** Undo would take back what is wanted (the thing is on the map at once; the record of it comes back from the
   *  server a moment later, longer on a slow computer). */
  const undoIs = async (re: RegExp) => { assert.match(await until(`Undo taking back ${re}`, undoSays, (l) => re.test(l)), re); };
  /** Where a place of the plan (metres east and north of the map's middle) is on the page. */
  const at = async (x: number, y: number): Promise<Pt> => {
    const p = await page.evaluate(([px, py]) => {
      const m = (window as any).__mapmaker, s = m.store, F = m.bench.flat;
      const [lon, lat] = F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)));
      return m.lonLatToPage(lon, lat) as [number, number] | null;
    }, [x, y] as const);
    assert.ok(p, `the place ${x}, ${y} is not in view`);
    return p;
  };
  const click = async (x: number, y: number) => { const p = await at(x, y); await page.mouse.click(p[0], p[1]); };
  const dblclick = async (x: number, y: number) => { const p = await at(x, y); await page.mouse.dblclick(p[0], p[1]); };
  /** A press at one place of the plan, dragged to another. */
  const drag = async (x0: number, y0: number, x1: number, y1: number) => {
    const p = await at(x0, y0), q = await at(x1, y1);
    await page.mouse.move(p[0], p[1]); await page.mouse.down(); await page.mouse.move(q[0], q[1], { steps: 8 }); await page.mouse.up();
  };
  const box = async () => (await page.getByTestId('map-canvas').boundingBox())!;
  /** The pointer on a corner of the map, so nothing is lit under it. */
  const mouseOff = async () => { const b = await box(); await page.mouse.move(b.x + 20, b.y + 20); };
  /** The words of a part of the interface, once it is there. */
  const said = async (id: string) => { const l = page.getByTestId(id).first(); await l.waitFor(); return (await l.innerText()).replace(/\s+/g, ' ').trim(); };
  /** A number out of the app's words ("1,200 m long" is 1200). */
  const numberIn = (text: string, re: RegExp) => { const m = re.exec(text); assert.ok(m, `"${text}" does not say ${re}`); return Number(m[1].replace(/,/g, '')); };
  /** The part of the plan in view: [west, south, east, north] in metres. */
  const viewInPlan = () => page.evaluate(() => {
    const m = (window as any).__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
    const r = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect();
    const a = m.pageToLonLat(r.left, r.bottom), b = m.pageToLonLat(r.right, r.top), p = F.planOf(a[0], a[1], R), q = F.planOf(b[0], b[1], R);
    return [p[0], p[1], q[0], q[1]] as [number, number, number, number];
  });
  /** The flat map's own settings that the steps change. */
  const flatNow = () => page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, f = m.bench.flat.flatOf(s.world.get('map_space', s.spaceId)); return { heights: !!f.heights, tilt: !!f.tilt }; });
  /** Two frames of the screen: what was asked for is drawn. */
  const frames = () => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  // The map's picture is read from its canvas in the page, kept there under a name, and compared there.
  const keepPicture = async (name: string) => {
    await frames();
    await page.evaluate((n) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; ((window as any).__cityPictures ??= {})[n] = c.getContext('2d')!.getImageData(0, 0, c.width, c.height); }, name);
  };
  /** How many pixels of the map differ plainly between two kept pictures. */
  const differing = (a: string, b: string) => page.evaluate(([na, nb]) => {
    const P = (window as any).__cityPictures, x = P[na].data as Uint8ClampedArray, y = P[nb].data as Uint8ClampedArray;
    if (x.length !== y.length) return x.length / 4;
    let n = 0;
    for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 30) n++;
    return n;
  }, [a, b] as const);
  /** The colour of the map at a place of the plan, as drawn now. */
  const colourAt = async (x: number, y: number) => {
    const p = await at(x, y);
    await frames();
    return page.evaluate(([px, py]) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width; return Array.from(c.getContext('2d')!.getImageData(Math.round((px - r.left) * k), Math.round((py - r.top) * k), 1, 1).data.slice(0, 3)); }, p);
  };
  const apart = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  /** A step; no error may be shown to the user in it. */
  const step = (name: string, fn: () => Promise<void>) => h.step(name, async () => {
    await fn();
    assert.equal(await page.getByTestId('toast-error').count(), 0, 'no error shown');
  });

  // What the steps hand on to one another.
  let handHouse = '';
  let block = { x: 0, y: 0, x0: 0, y0: 0, x1: 0, y1: 0 };
  let afterFill: Counts = { all: 0, road: 0, building: 0, area: 0 }, afterStrip = afterFill, afterSite = afterFill;

  await step('A new project; a city map of 2 by 1.2 km made in the gallery of maps, seen in plan', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('City maps');
    await page.getByTestId('project-create').click();
    // (A new project has no map yet: the gallery "+ Map" opens is there by itself, D235.)
    await page.getByTestId('new-map-earth').waitFor();
    await page.getByTestId('new-map-city').check();
    await page.getByTestId('new-map-name').fill('Old Town');
    await page.getByTestId('new-map-width').fill('2');
    await page.getByTestId('new-map-height').fill('1.2');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-canvas').waitFor();
    const map = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, space = s.world.get('map_space', s.spaceId), f = m.bench.flat.flatOf(space);
      return { name: space.name, projection: s.camera.projection, width: f?.width, height: f?.height, things: m.bench.flat.thingCount(s.world, s.spaceId) };
    });
    assert.equal(map.name, 'Old Town');
    assert.equal(map.projection, 'flat', 'seen in plan');
    assert.deepEqual([map.width, map.height], [2000, 1200], 'its size in metres');
    assert.equal(map.things, 0, 'nothing on it yet');
    // (On a flat map the Maps list waits behind Layers: the map's size is said in Properties.)
    assert.match((await page.getByTestId('map-kind-line').textContent()) ?? '', /flat map, 2 × 1\.2 km/);
    assert.equal(await page.getByTestId('basemap-toggle').count(), 0, 'no Earth geography for a flat map');
    // (D8049) An empty map of a city's size opens on the Town tool.
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.flatTool.step), 'town', 'the Town tool is in hand');
    // The city tools are offered.
    for (const id of ['roads', 'buildings', 'land', 'years', 'find']) await page.getByTestId(`build-${id}`).waitFor();
    // ((flatcity-11, D573) The makers are chosen inside the step they make: Layout under Roads, Fill and Skyline under
    // Buildings, Strip and Site under Land.)
    for (const [home, makers] of [['roads', ['layout', 'connect']], ['buildings', ['fill', 'divide', 'skyline']], ['land', ['strip', 'site']]] as const) {
      await page.getByTestId(`build-${home}`).click();
      for (const m of makers) await page.getByTestId(`build-${m}`).waitFor();
    }
    await page.getByTestId('tool-select').click();
    await h.screenshot('new-city-map');
  });

  await step('A street and a building drawn by hand with Roads and Buildings', async () => {
    await page.getByTestId('build-roads').click();
    await click(-600, 300); await dblclick(600, 300);
    await until('a road on the map', counts, (c) => c.road === 1);
    await page.getByTestId('build-buildings').click();
    await page.getByTestId('buildings-draw').click();
    await drag(-100, 100, 0, 180);
    await until('a building on the map', counts, (c) => c.building === 1);
    const made = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      return { rows: s.world.all('flat_thing').filter((r: any) => r.space_id === s.spaceId).length as number, things: m.bench.flat.thingsOf(s.world, s.spaceId).map((t: any) => ({ id: t.id as string, kind: t.kind as string, geom: t.geom as number[] })) };
    });
    assert.equal(made.rows, 2, 'two things kept in the world');
    const road = made.things.find((t: { kind: string }) => t.kind === 'road')!, house = made.things.find((t: { kind: string }) => t.kind === 'building')!;
    // (A pixel of this map is some 3 m.)
    const close = (g: number[], want: number[]) => g.length === want.length && g.every((v, i) => Math.abs(v - want[i]) <= 4);
    assert.ok(close(road.geom, [-600, 300, 600, 300]), `the street where it was drawn (${road.geom.map(Math.round)})`);
    const xs = house.geom.filter((_: number, i: number) => i % 2 === 0), ys = house.geom.filter((_: number, i: number) => i % 2 === 1);
    assert.ok(close([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], [-100, 100, 0, 180]), `the building where it was dragged out (${house.geom.map(Math.round)})`);
    handHouse = house.id;
    await mouseOff();
    await h.screenshot('street-and-building');
  });

  await step('Buildings one after another: as large as dragged beside a slanting street; the next begun on the small bar, which lets the wheel through', async () => {
    const was = await counts();
    const sides = () => page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, all = m.bench.flat.thingsOf(s.world, s.spaceId).filter((t: any) => t.kind === 'building'), g = all[all.length - 1].geom as number[];
      return [Math.hypot(g[2] - g[0], g[3] - g[1]), Math.hypot(g[4] - g[2], g[5] - g[3])] as [number, number];
    });
    await page.getByTestId('build-roads').click();
    await click(-900, -500); await dblclick(-500, -260);
    await until('the slanting street', counts, (c) => c.road === was.road + 1);
    await page.getByTestId('build-buildings').click();
    await page.getByTestId('buildings-draw').click();
    await drag(-700, -440, -580, -360);
    await until('a building beside it', counts, (c) => c.building === was.building + 1);
    // (D8056: before, a building beside a street that ran at a slant came out a sliver. A pixel of this map is some 3 m.)
    const [w, d] = await sides();
    assert.ok(Math.abs(w - 120) <= 8 && Math.abs(d - 80) <= 8, `as large as it was dragged: ${w.toFixed(0)} by ${d.toFixed(0)} m for 120 by 80`);
    // (D8057: before, a drag begun on the bar under the building just made did nothing, and the wheel over it too.)
    let n = was.building + 1;
    for (const on of ['chosen-bar-copy', 'chosen-bar-kind']) {
      const b = (await page.getByTestId(on).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 44, y + 30, { steps: 8 }); await page.mouse.up();
      n++;
      await until(`the next building, begun on the bar (${on})`, counts, (c) => c.building === n);
    }
    const zoom = () => page.evaluate(() => (window as any).__mapmaker.store.camera.zoom as number);
    const z = await zoom(), bar = (await page.getByTestId('chosen-bar').boundingBox())!;
    await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2); await page.mouse.wheel(0, -120);
    await until('the map nearer', zoom, (v) => v > z + 0.1);
    await page.mouse.wheel(0, 120);
    await page.getByTitle('Whole map', { exact: true }).click();
    // A click on the bar is still the bar's.
    await page.getByTestId('chosen-bar-delete').click();
    await until('the last building deleted by its bar', counts, (c) => c.building === n - 1);
    for (let k = 0; k < 5; k++) { const c = await counts(); if (c.building === was.building && c.road === was.road) break; const u = await undoSays(); await page.keyboard.press('Control+z'); await until('one step back', undoSays, (l) => l !== u || k > 0); await page.waitForTimeout(120); }
    await until('the map as it was', counts, (c) => c.building === was.building && c.road === was.road);
    await mouseOff();
  });

  await step('Layout: an outline clicked, layouts tried, a grid of main roads kept', async () => {
    const before = await counts();
    await page.getByTestId('build-roads').click(); // (flatcity-11, D573) the maker is chosen inside its step
    await page.getByTestId('build-layout').click();
    await click(-900, -520); await click(900, -520); await click(900, 40); await dblclick(-900, 40);
    await page.getByTestId('layout-keep').waitFor();
    // Each layout chosen is tried in the outline; nothing is on the map before Keep.
    for (const id of ['rings', 'grown', 'grid']) {
      await page.getByTestId(`layout-${id}`).click();
      assert.equal(await page.getByTestId(`layout-${id}`).getAttribute('aria-selected'), 'true');
      assert.ok(numberIn(await said('layout-count'), /^([\d,]+) roads?/) >= 4, `${id}: roads tried`);
    }
    const tried = numberIn(await said('layout-count'), /^([\d,]+) roads?/);
    assert.deepEqual(await counts(), before, 'nothing made before Keep');
    await mouseOff();
    await h.screenshot('layout-tried');
    await page.getByTestId('layout-keep').click();
    const after = await until('the layout on the map', counts, (c) => c.road === before.road + tried);
    assert.equal(after.building, before.building, 'a layout makes roads only');
    await undoIs(/^Lay out/);
    // A block closed in by the grid's roads, the one farthest from the roads that cut across: the next steps fill it.
    const found = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, F = m.bench.flat;
      const roads: number[][] = F.thingsOf(s.world, s.spaceId).filter((t: any) => t.kind === 'road').map((t: any) => t.geom);
      const upright = (g: number[]) => g.length === 4 && Math.abs(g[0] - g[2]) < 1, level = (g: number[]) => g.length === 4 && Math.abs(g[1] - g[3]) < 1;
      const up = roads.filter(upright).map((g) => ({ at: g[0], from: Math.min(g[1], g[3]), to: Math.max(g[1], g[3]) })).sort((a, b) => a.at - b.at);
      const across = roads.filter(level).map((g) => ({ at: g[1], from: Math.min(g[0], g[2]), to: Math.max(g[0], g[2]) })).sort((a, b) => a.at - b.at);
      const rest = roads.filter((g) => !upright(g) && !level(g));
      const away = (x: number, y: number) => {
        let d = 1e9;
        for (const g of rest) for (let i = 0; i + 3 < g.length; i += 2) {
          const ax = g[i], ay = g[i + 1], bx = g[i + 2] - ax, by = g[i + 3] - ay, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)));
          d = Math.min(d, Math.hypot(x - ax - t * bx, y - ay - t * by));
        }
        return d;
      };
      let best: { x: number; y: number; x0: number; y0: number; x1: number; y1: number; d: number } | null = null;
      for (let i = 0; i + 1 < up.length; i++) for (let j = 0; j + 1 < across.length; j++) {
        const x0 = up[i].at, x1 = up[i + 1].at, y0 = across[j].at, y1 = across[j + 1].at;
        if ([up[i], up[i + 1]].some((r) => r.from > y0 || r.to < y1) || [across[j], across[j + 1]].some((r) => r.from > x0 || r.to < x1)) continue;
        const x = (x0 + x1) / 2, y = (y0 + y1) / 2, d = away(x, y);
        if (!best || d > best.d) best = { x, y, x0, y0, x1, y1, d };
      }
      return best;
    });
    assert.ok(found && found.x1 - found.x0 > 60 && found.y1 - found.y0 > 60, `a block between the grid's roads (${JSON.stringify(found)})`);
    block = found;
    await h.screenshot('layout-kept');
  });

  await step('Fill: a block filled with row houses; Strip: a main street along the road; Site: a park', async () => {
    // Fill: a click in the block tries the template; Keep puts its streets and buildings on the map.
    const before = await counts();
    await page.getByTestId('build-buildings').click(); // (flatcity-11, D573) the maker is chosen inside its step
    await page.getByTestId('build-fill').click();
    await page.getByTestId('fill-template-rows').click();
    await click(block.x, block.y);
    const filled = numberIn(await said('fill-made'), /([\d,]+) buildings?/);
    assert.ok(filled >= 20, `row houses tried in the block (${filled})`);
    assert.deepEqual(await counts(), before, 'nothing made before Keep');
    await mouseOff();
    await h.screenshot('fill-tried');
    await page.getByTestId('fill-keep').click();
    afterFill = await until('the fill on the map', counts, (c) => c.building === before.building + filled);
    const inBlock = await page.evaluate((b) => {
      const m = (window as any).__mapmaker, s = m.store; let n = 0;
      m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => { if (t.kind === 'building' && t.geom[0] > b.x0 && t.geom[0] < b.x1 && t.geom[1] > b.y0 && t.geom[1] < b.y1) n++; });
      return n;
    }, block);
    assert.equal(inBlock, filled, 'the buildings stand in the block clicked');
    await undoIs(/^Fill/);

    // Strip: the main street's bands along the street drawn by hand.
    await page.getByTestId('build-land').click(); // (flatcity-11, D573) the maker is chosen inside its step
    await page.getByTestId('build-strip').click();
    await page.getByTestId('strip-template-main-street').click();
    await click(-600, 300); await dblclick(600, 300);
    const strip = await said('strip-made');
    const along = numberIn(strip, /([\d,]+) buildings?/);
    assert.ok(Math.abs(numberIn(strip, /^([\d,]+) m long/) - 1200) <= 10 && along >= 50, `a strip 1,200 m long with its buildings (${strip})`);
    assert.deepEqual(await counts(), afterFill, 'nothing made before Keep');
    await mouseOff();
    await h.screenshot('strip-tried');
    await page.getByTestId('strip-made').waitFor();
    await page.keyboard.press('Enter'); // (Enter keeps, as the button does)
    afterStrip = await until('the strip on the map', counts, (c) => c.building === afterFill.building + along);
    const byStreet = await page.evaluate((own) => {
      const m = (window as any).__mapmaker, s = m.store; let n = 0;
      m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => { if (t.kind === 'building' && t.id !== own && Math.abs(t.geom[1] - 300) < 80 && Math.abs(t.geom[0]) < 640) n++; });
      return n;
    }, handHouse);
    assert.equal(byStreet, along, 'the buildings stand along the street');
    await undoIs(/^Strip/);

    // Site: a park drawn in open land, with its paths and trees.
    await page.getByTestId('build-land').click(); // (flatcity-11, D573) the maker is chosen inside its step
    await page.getByTestId('build-site').click();
    await page.getByTestId('site-template-park').click();
    await click(-950, 120); await click(-680, 120); await click(-680, 520); await dblclick(-950, 520);
    assert.match(await said('site-made'), /[\d,.]+ ha · [\d,]+ m of paths/);
    assert.deepEqual(await counts(), afterStrip, 'nothing made before Keep');
    await mouseOff();
    await h.screenshot('site-tried');
    await page.getByTestId('site-keep').click();
    afterSite = await until('the site on the map', counts, (c) => c.area > afterStrip.area);
    assert.ok(afterSite.road > afterStrip.road && afterSite.building === afterStrip.building, `a park has paths and no buildings (${JSON.stringify(afterSite)})`);
    const park = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const t = m.bench.flat.thingsOf(s.world, s.spaceId).find((x: any) => x.kind === 'area' && x.props.cover === 'park');
      if (!t) return null;
      const xs = t.geom.filter((_: number, i: number) => i % 2 === 0), ys = t.geom.filter((_: number, i: number) => i % 2 === 1);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    });
    assert.ok(park && [-950, 120, -680, 520].every((v, i) => Math.abs(park[i] - v) <= 8), `the park where it was drawn (${park?.map(Math.round)})`);
    await undoIs(/^Site/);
    await page.getByTestId('tool-select').click();
    await mouseOff();
    await h.screenshot('filled-strip-site');
  });

  await step('Undo takes a city tool\'s work back whole, Redo brings it again', async () => {
    assert.deepEqual(await counts(), afterSite);
    await page.getByTestId('undo').click();
    await until('the site undone', counts, (c) => JSON.stringify(c) === JSON.stringify(afterStrip));
    await page.keyboard.press('Control+z');
    await until('the strip undone', counts, (c) => JSON.stringify(c) === JSON.stringify(afterFill));
    await h.screenshot('undone');
    await page.getByTestId('redo').click();
    await until('the strip done again', counts, (c) => JSON.stringify(c) === JSON.stringify(afterStrip));
    await page.getByTestId('redo').click();
    await until('the site done again', counts, (c) => JSON.stringify(c) === JSON.stringify(afterSite));
    await h.saved();
  });

  await step('Skyline: a peak gives buildings heights; the heights seen, the map tilted and flat again', async () => {
    const sky = () => page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store; let given = 0, tallest = 0;
      m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => { if (t.kind === 'building' && t.props.sky === 1) { given++; tallest = Math.max(tallest, t.props.height); } });
      return { given, tallest };
    });
    assert.deepEqual(await sky(), { given: 0, tallest: 0 });
    assert.deepEqual(await flatNow(), { heights: false, tilt: false });
    await keepPicture('plain');
    await page.getByTestId('build-buildings').click(); // (flatcity-11, D573) the maker is chosen inside its step
    await page.getByTestId('build-skyline').click();
    await page.getByTestId('skyline-height').fill('80');
    await page.getByTestId('skyline-reach').fill('500');
    await click(block.x, block.y);
    const tried = await said('skyline-made');
    const rise = numberIn(tried, /([\d,]+) get a height/), top = numberIn(tried, /tallest ([\d,]+) m/);
    assert.ok(rise >= 10 && top > 20 && top <= 80, `buildings round the peak get heights up to its own (${tried})`);
    assert.deepEqual(await sky(), { given: 0, tallest: 0 }, 'nothing changed before Keep');
    await mouseOff();
    await h.screenshot('skyline-tried');
    await page.getByTestId('skyline-keep').click();
    assert.deepEqual(await until('the heights given', sky, (v) => v.given === rise), { given: rise, tallest: top });
    assert.equal((await counts()).building, afterSite.building, 'no building made');
    // (D8054) The roofs' shadows show the heights by themselves; the tick adds and takes away their colours.
    assert.equal((await flatNow()).heights, false, 'the colours of the heights wait for their tick');
    // (D498: the ticks are in the View button's list, and none of them is a step of Undo.)
    const viewTick = async (id: string, on?: boolean) => {
      await page.getByTestId('view-button').click();
      const tick = page.getByTestId(`flat-${id}`);
      if (on !== undefined) await tick.setChecked(on);
      const is = await tick.isChecked();
      await page.keyboard.press('Escape');
      await page.getByTestId('view-menu').waitFor({ state: 'detached' });
      return is;
    };
    const stepBefore = await undoSays();
    await page.getByTestId('tool-select').click();
    await mouseOff();
    await keepPicture('risen');
    assert.ok(await differing('plain', 'risen') > 100, 'buildings given a height throw longer shadows');
    assert.equal(await viewTick('heights'), false);
    await viewTick('heights', true);
    assert.match((await page.getByTestId('view-mark').textContent()) ?? '', /^\+\d$/, 'the button says ticks are on');
    await until('the heights in their colours', async () => { await keepPicture('heights'); return differing('risen', 'heights'); }, (n) => n > 100);
    await viewTick('heights', false);
    assert.equal((await flatNow()).heights, false);
    await until('the map without them again', async () => { await keepPicture('now'); return differing('risen', 'now'); }, (n) => n < 20);
    await viewTick('heights', true);
    assert.equal((await flatNow()).heights, true);
    await until('the heights again', async () => { await keepPicture('now'); return differing('heights', 'now'); }, (n) => n < 20);
    await h.screenshot('heights');
    // Tilted, and flat again.
    await viewTick('tilt', true);
    assert.equal((await flatNow()).tilt, true);
    await until('the map drawn tilted', async () => { await keepPicture('tilted'); return differing('heights', 'tilted'); }, (n) => n > 100);
    await h.screenshot('tilted');
    await viewTick('tilt', false);
    assert.equal((await flatNow()).tilt, false);
    await until('the map flat again', async () => { await keepPicture('now'); return differing('heights', 'now'); }, (n) => n < 20);
    await h.saved();
    assert.equal(await undoSays(), stepBefore, 'the ticks, and Undo still takes back the step before them');
  });

  await step('Years: a building built in 1850 does not stand in 1840 and stands in 1860; "Work in" gives the year', async () => {
    const chosen = () => page.evaluate(() => { const sel = (window as any).__mapmaker.store.selection; return (sel?.kind === 'flat' ? sel.id : null) as string | null; });
    const stands = (id: string, year: number) => page.evaluate(([i, y]) => { const m = (window as any).__mapmaker, F = m.bench.flat; return F.standsIn(F.thingById(m.store.world, i), y) as boolean; }, [id, year] as const);
    const built = (id: string) => page.evaluate((i) => { const m = (window as any).__mapmaker; return (m.bench.flat.thingById(m.store.world, i).props.built ?? null) as number | null; }, id);
    const yearShown = () => page.evaluate(() => (window as any).__mapmaker.bench.flat.yearShown() as number | null);
    // The building drawn by hand, chosen with a click, given its year at the right.
    await page.getByTestId('tool-select').click();
    await click(-50, 140);
    assert.equal(await until('the building chosen', chosen, (id) => id !== null), handHouse);
    // (flatcity-71) Built and Gone wait under "Years" on a map that uses no time yet.
    if (await page.getByTestId('thing-years-open').count()) await page.getByTestId('thing-years-open').click();
    await page.getByTestId('thing-built').fill('1850');
    await until('its year kept', () => built(handHouse), (y) => y === 1850);
    await page.keyboard.press('Escape');
    await mouseOff();
    const there = await colourAt(-50, 140);
    // 1840: not standing, not drawn, not to be chosen.
    await h.setDate('1840');
    await until('the map of 1840', yearShown, (y) => y === 1840);
    assert.equal(await stands(handHouse, 1840), false);
    await until('the building not drawn in 1840', () => colourAt(-50, 140), (c) => apart(c, there) > 40);
    await click(-50, 140);
    await frames();
    assert.notEqual(await chosen(), handHouse, 'a click where it will stand chooses nothing of it');
    await page.keyboard.press('Escape');
    await mouseOff();
    await h.screenshot('in-1840');
    // 1860: standing.
    await h.setDate('1860');
    await until('the map of 1860', yearShown, (y) => y === 1860);
    assert.equal(await stands(handHouse, 1860), true);
    await until('the building drawn in 1860', () => colourAt(-50, 140), (c) => apart(c, there) < 12);
    await click(-50, 140);
    assert.equal(await until('the building chosen in 1860', chosen, (id) => id !== null), handHouse);
    await page.keyboard.press('Escape');
    // "Work in 1860" ticked: what is drawn now is built in 1860.
    const tick = page.getByTestId('flat-from-year');
    assert.match((await tick.locator('xpath=..').innerText()).replace(/\s+/g, ' '), /New things start in 1860/);
    await tick.check();
    const before = await counts();
    await page.getByTestId('build-buildings').click();
    await page.getByTestId('buildings-draw').click();
    await drag(80, 100, 160, 160);
    await until('a building drawn in 1860', counts, (c) => c.building === before.building + 1);
    const newer = await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; return m.bench.flat.thingsOf(s.world, s.spaceId).find((t: any) => t.kind === 'building' && t.props.built === 1860)?.id as string | undefined; });
    assert.ok(newer, 'it has the year worked in');
    await tick.uncheck();
    await page.getByTestId('tool-select').click();
    await mouseOff();
    await h.screenshot('in-1860');
    // (Each building has a tone of its own, D8050: the new one is known by the one it was drawn in.)
    const beside = await colourAt(120, 130);
    // Back in 1840 neither stands; in 2000 both do.
    const standing = () => page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, F = m.bench.flat; let n = 0; F.eachThing(s.world, s.spaceId, (t: any) => { if (t.kind === 'building' && F.standsIn(t, F.yearShown())) n++; }); return n; });
    await h.setDate('1840');
    await until('1840 again', yearShown, (y) => y === 1840);
    assert.equal(await standing(), before.building - 1, 'the two with years are not standing in 1840');
    await until('neither drawn in 1840', async () => Math.min(apart(await colourAt(120, 130), beside), apart(await colourAt(-50, 140), there)), (d) => d > 40);
    await h.setDate('2000');
    await until('2000 again', yearShown, (y) => y === 2000);
    assert.equal(await standing(), before.building + 1);
    await until('both drawn in 2000', async () => Math.max(apart(await colourAt(120, 130), beside), apart(await colourAt(-50, 140), there)), (d) => d < 12);
  });

  await step('Find: buildings 20 m high or more, counted and chosen; those built before 1900', async () => {
    const world = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store; let all = 0; const high: string[] = [];
      m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => { if (t.kind !== 'building') return; all++; if (t.props.height >= 20) high.push(t.id); });
      return { all, high };
    });
    assert.ok(world.high.length > 0 && world.high.length < world.all, `some buildings are 20 m high, not all (${world.high.length} of ${world.all})`);
    await page.getByTestId('build-find').click();
    await page.getByTestId('find-what').selectOption('building');
    await until('every building found', () => said('find-count'), (t) => t === `${world.all.toLocaleString('en')} found`);
    await page.getByTestId('find-add').selectOption('high');
    await page.getByTestId('find-highMin').fill('20');
    await until('the high buildings found', () => said('find-count'), (t) => t === `${world.high.length.toLocaleString('en')} found`);
    await page.getByTestId('find-choose').click();
    await until('the found chosen', () => said('flat-many-count'), (t) => t === world.high.length.toLocaleString('en'));
    const many = await page.evaluate(() => [...(window as any).__mapmaker.store.flatMany] as string[]);
    assert.deepEqual([...many].sort(), [...world.high].sort(), 'the buildings chosen are the high ones');
    await mouseOff();
    await h.screenshot('found-and-chosen');
    // Another question: the two buildings given years in the step before.
    await page.getByTestId('find-highMin').fill('');
    await page.getByTestId('find-add').selectOption('built');
    await page.getByTestId('find-builtBefore').fill('1900');
    await until('the buildings built before 1900 found', () => said('find-count'), (t) => t === '2 found');
    await page.getByTestId('find-clear').click();
    await page.getByTestId('tool-select').click();
    await page.keyboard.press('Escape');
  });

  await step('The side view: a line dragged across the filled block, its buildings counted', async () => {
    await page.getByTestId('build-buildings').click(); // (flatcity-11, D573) the maker is chosen inside its step
    await page.getByTestId('build-skyline').click();
    await page.getByTestId('skyline-side').click();
    const x0 = block.x0 - 100, x1 = block.x1 + 100;
    await drag(x0, block.y, x1, block.y);
    const line = await until('the side view', () => said('flat-side-said'), (t) => /buildings/.test(t));
    await page.getByTestId('flat-side-canvas').waitFor();
    // How many buildings the world has near the line: those right by it for certain, none from beyond its band.
    const near = (reach: number) => page.evaluate(([a, b, y, r]) => {
      const m = (window as any).__mapmaker, s = m.store; let n = 0;
      m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => {
        if (t.kind !== 'building') return;
        const g = t.geom as number[]; let cx = 0, cy = 0;
        for (let i = 0; i < g.length; i += 2) { cx += g[i]; cy += g[i + 1]; }
        cx /= g.length / 2; cy /= g.length / 2;
        if (cx > a - (r - 20) && cx < b + (r - 20) && Math.abs(cy - y) < r) n++;
      });
      return n;
    }, [x0, x1, block.y, reach] as const);
    const band = Number(await page.getByTestId('flat-side-band').inputValue());
    const count = numberIn(line, /([\d,]+) buildings/);
    assert.ok(Math.abs(numberIn(line, /A to B ([\d,]+) m/) - (x1 - x0)) <= 8, `the line's length (${line})`);
    assert.ok(band >= 20 && count >= await near(band - 20) && count <= await near(band + 30) && count > 10, `the buildings within ${band} m of the line: ${count} (the world has ${await near(band - 20)} right by it, ${await near(band + 30)} at most)`);
    await mouseOff();
    await h.screenshot('side-view');
    // A narrower band shows fewer.
    await page.getByTestId('flat-side-band').fill('10');
    const fewer = numberIn(await until('a narrower band', () => said('flat-side-said'), (t) => /buildings/.test(t) && numberIn(t, /([\d,]+) buildings/) !== count), /([\d,]+) buildings/);
    assert.ok(fewer > 0 && fewer < count && fewer <= await near(40), `within 10 m: ${fewer} of the ${count}`);
    await page.getByTestId('flat-side-close').click();
    await page.getByTestId('flat-side').waitFor({ state: 'detached' });
    await page.getByTestId('tool-select').click();
  });

  await step('Export data: the 3D file, the .osm file and the GeoPackage, of the whole map and of the part in view', async () => {
    /** The three files written from the Export data window; the app's words about them and where they are. */
    const write = async (part: boolean) => {
      await page.getByTestId('menu-file').click(); // (D530: in the File menu)
      await page.getByTestId('command-export').click(); await page.getByTestId('export-data-export').click();
      await page.getByTestId('data-export-dialog').waitFor();
      for (const k of ['map', 'events', 'entities', 'relations', 'features']) await page.getByTestId(`data-${k}`).uncheck();
      for (const k of ['gltf', 'osm', 'gpkg']) await page.getByTestId(`data-${k}`).check();
      assert.equal(await page.getByTestId('data-part').isChecked(), false, 'the whole map unless asked');
      if (part) await page.getByTestId('data-part').check();
      await page.getByTestId('data-export-run').click();
      await page.getByTestId('data-export-result').waitFor({ timeout: 60000 });
      const note = await said('data-export-note'), dir = (await page.getByTestId('data-export-result').locator('.path').innerText()).trim();
      await h.screenshot(part ? 'exported-part' : 'exported-whole');
      await page.keyboard.press('Escape');
      await page.getByTestId('data-export-dialog').waitFor({ state: 'detached' });
      return { note, dir };
    };
    /** What the three files of a name hold: buildings in each. */
    const read = (dir: string, stem: string) => {
      assert.ok(dir.startsWith(h.projects) && /exports/.test(dir), `in the project's exports folder (${dir})`);
      for (const ext of ['gltf', 'osm', 'gpkg']) assert.ok(existsSync(join(dir, `${stem}.${ext}`)) && statSync(join(dir, `${stem}.${ext}`)).size > 1000, `${stem}.${ext} is written`);
      const osm = readFileSync(join(dir, `${stem}.osm`), 'utf8');
      assert.match(osm.slice(0, 200), /<osm version="0\.6"/);
      const gltf = JSON.parse(readFileSync(join(dir, `${stem}.gltf`), 'utf8')) as { asset: { version: string }; extras: { year: number }; nodes: Array<{ name: string }>; meshes: unknown[] };
      assert.equal(gltf.asset.version, '2.0');
      assert.equal(gltf.extras.year, 2000);
      assert.ok(gltf.meshes.length > 0 && gltf.nodes.some((n) => /^Buildings: /.test(n.name)), `the 3D file's buildings under their kind's name (${gltf.nodes.map((n) => n.name).join(', ')})`);
      assert.equal(readFileSync(join(dir, `${stem}.gpkg`)).subarray(0, 15).toString('latin1'), 'SQLite format 3');
      const db = new DatabaseSync(join(dir, `${stem}.gpkg`), { readOnly: true });
      let gpkg = 0;
      try {
        const tables = (db.prepare('SELECT table_name FROM gpkg_contents').all() as Array<{ table_name: string }>).map((r) => r.table_name);
        for (const t of tables) if (/^Buildings: /.test(t)) gpkg += Number((db.prepare(`SELECT count(*) AS n FROM "${t.replace(/"/g, '""')}"`).get() as { n: number }).n);
      } finally { db.close(); }
      return { osm: (osm.match(/<tag k="building"/g) ?? []).length, gpkg };
    };
    /** The buildings of the world that stand in 2000 and meet a box of the plan (none: the whole map). */
    const buildingsIn = (b: [number, number, number, number] | null) => page.evaluate((bx) => {
      const m = (window as any).__mapmaker, s = m.store, F = m.bench.flat; let n = 0;
      F.eachThing(s.world, s.spaceId, (t: any) => {
        if (t.kind !== 'building' || !F.standsIn(t, 2000)) return;
        const xs = t.geom.filter((_: number, i: number) => i % 2 === 0), ys = t.geom.filter((_: number, i: number) => i % 2 === 1);
        if (!bx || (Math.min(...xs) <= bx[2] && Math.max(...xs) >= bx[0] && Math.min(...ys) <= bx[3] && Math.max(...ys) >= bx[1])) n++;
      });
      return n;
    }, b);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.bench.flat.yearShown() as number | null), 2000, 'the files are of the year 2000');
    // The whole map.
    const all = await buildingsIn(null);
    const whole = await write(false);
    const inWhole = read(whole.dir, 'Old_Town_2000');
    assert.deepEqual(inWhole, { osm: all, gpkg: all }, 'every building is in the .osm file and in the GeoPackage');
    assert.equal(numberIn(whole.note, /3D: ([\d,]+) buildings/), all, whole.note);
    assert.doesNotMatch(whole.note, /Only the part in view/);
    // Zoomed in on the filled block: only the part in view.
    const p = await at(block.x, block.y);
    await page.mouse.move(p[0], p[1]);
    for (let i = 1; i <= 3; i++) { const z = await page.evaluate(() => (window as any).__mapmaker.store.camera.zoom as number); await page.mouse.wheel(0, -360); await until('the map zoomed in', () => page.evaluate(() => (window as any).__mapmaker.store.camera.zoom as number), (v) => v > z + 0.1); }
    await mouseOff();
    const view = await viewInPlan(), inView = await buildingsIn(view);
    assert.ok(view[2] - view[0] < 1000 && inView > 0 && inView < all, `a part of the map is in view (${view.map(Math.round)}: ${inView} of ${all} buildings)`);
    const part = await write(true);
    const inPart = read(part.dir, 'Old_Town_2000_part');
    assert.match(part.note, /Only the part in view: [\d.,]+ m by [\d.,]+ m\./);
    assert.equal(numberIn(part.note, /3D: ([\d,]+) buildings/), inView, part.note);
    assert.deepEqual(inPart, { osm: inView, gpkg: inView }, `the files of the part hold the buildings that meet the view, fewer than the whole map's ${all}`);
    await page.getByTitle('Whole map', { exact: true }).click();
    await until('the whole map in view again', viewInPlan, (v) => v[0] <= -1000 && v[2] >= 1000);
  });

  await step('A city kept by the square (60,000 buildings): far pictures at the home zoom, its things near in; dragged, the edge keeps its houses', async () => {
    // A second map, from "+ Map" in the list of maps (on a flat map behind Layers: its tab first).
    await page.getByTestId('dock-tab-maps').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-city').check();
    await page.getByTestId('new-map-name').fill('Metropolis');
    await page.getByTestId('new-map-width').fill('8');
    await page.getByTestId('new-map-height').fill('6');
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId)?.name === 'Metropolis'; });
    await page.getByTestId('map-canvas').waitFor();
    // The city: streets every 110 m and 70 m, houses along the long sides of each block; kept by the square kilometre.
    const made = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, F = m.bench.flat;
      let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const house = { cls: 'house' }, street = { cls: 'street' }, main = { cls: 'main' };
      const things: Array<{ kind: string; props: Record<string, unknown>; geom: number[] }> = [];
      let buildings = 0, roads = 0;
      for (let y = -2590; y <= 2590; y += 70) { things.push({ kind: 'road', props: Math.round(y / 70) % 8 === 0 ? main : street, geom: [-3520, y, 3520, y] }); roads++; }
      for (let x = -3520; x <= 3520; x += 110) { things.push({ kind: 'road', props: Math.round(x / 110) % 8 === 0 ? main : street, geom: [x, -2590, x, 2590] }); roads++; }
      for (let by = -2590; by < 2590; by += 70) for (let bx = -3520; bx < 3520; bx += 110) for (const side of [0, 1]) {
        let x = bx + 7;
        while (x < bx + 98) {
          const w = 8 + rnd() * 8, d = 9 + rnd() * 5, y = side ? by + 70 - 6 - d : by + 6;
          if (x + w > bx + 104) break;
          things.push({ kind: 'building', props: house, geom: [x, y, x + w, y, x + w, y + d, x, y + d] }); buildings++;
          x += w + 1 + rnd() * 3;
        }
      }
      s.execute((w: unknown) => F.addThings(w, s.spaceId, things, 'Make the city', { packed: true }));
      await s.queue;
      return { buildings, roads, squares: s.world.all('flat_chunk').filter((r: any) => r.space_id === s.spaceId).length as number, rows: s.world.all('flat_thing').filter((r: any) => r.space_id === s.spaceId).length as number, count: F.thingCount(s.world, s.spaceId) as number };
    });
    assert.ok(made.buildings > 55000 && made.buildings < 65000, `about 60,000 buildings (${made.buildings})`);
    assert.equal(made.count, made.buildings + made.roads, 'all of them on the map');
    assert.ok(made.squares >= 40 && made.rows === 0, `kept by the square, not one by one (${made.squares} squares, ${made.rows} single things)`);
    const city = () => page.evaluate(() => { const c = (window as any).__mapmaker.bench.flat.painter().lastCity; return { mode: c.mode as string, pending: c.pending as number }; });
    /** Drawn, and no far picture still to come. */
    const settled = async () => { await frames(); return until('the city drawn', city, (c) => c.pending === 0, 60000); };
    const zoom = () => page.evaluate(() => (window as any).__mapmaker.store.camera.zoom as number);
    // From the home zoom: far pictures, and the city is in them.
    await page.getByTestId('tool-select').click();
    await page.getByTitle('Whole map', { exact: true }).click();
    await mouseOff();
    await until('the city drawn from far pictures', city, (c) => c.mode === 'far' && c.pending === 0, 60000);
    const bare = await colourAt(-3850, 0);
    const built = await until('the city seen from far', async () => {
      await keepPicture('far');
      const p = await at(0, 0);
      return page.evaluate(([px, py, ground]) => {
        const im = (window as any).__cityPictures.far as ImageData, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
        const x0 = Math.round((px - r.left) * k) - 50, y0 = Math.round((py - r.top) * k) - 50; let n = 0;
        for (let y = y0; y < y0 + 100; y++) for (let x = x0; x < x0 + 100; x++) { const i = (y * im.width + x) * 4; if (Math.abs(im.data[i] - ground[0]) + Math.abs(im.data[i + 1] - ground[1]) + Math.abs(im.data[i + 2] - ground[2]) > 24) n++; }
        return n / 10000;
      }, [p[0], p[1], bare] as const);
    }, (share) => share > 0.3);
    assert.ok(built > 0.3, `streets and houses in the middle of the far view (${Math.round(built * 100)} % of its pixels)`);
    await h.screenshot('city-from-far');
    // Zoomed in until the squares' things themselves are drawn, and a step more.
    const b = await box(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    await page.mouse.move(cx, cy);
    let notches = 0;
    const nearer = async () => { const z = await zoom(); await page.mouse.wheel(0, -360); notches++; await until('the map zoomed in', zoom, (v) => v > z + 0.1); return settled(); };
    while ((await nearer()).mode !== 'near') assert.ok(notches < 8, 'near in after a few steps of the wheel');
    assert.equal((await nearer()).mode, 'near');
    await mouseOff();
    await h.screenshot('city-near');
    // Dragged to the right and down, in many small moves as a hand does: the bands at the left and the top are new.
    const k = await page.evaluate(() => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; return c.width / c.getBoundingClientRect().width; });
    const dx = Math.round(b.width * 0.28), dy = Math.round(b.height * 0.18);
    const camera = () => page.evaluate(() => { const c = (window as any).__mapmaker.store.camera; return [c.lon, c.lat] as [number, number]; });
    const from = await camera();
    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: 'middle' });
    for (let i = 1; i <= 25; i++) { await page.mouse.move(cx + (dx * i) / 25, cy + (dy * i) / 25); await page.waitForTimeout(16); }
    await keepPicture('held');
    await h.screenshot('city-dragged-held');
    await page.mouse.up({ button: 'middle' });
    await mouseOff();
    const to = await camera();
    assert.ok(to[0] < from[0] && to[1] > from[1], 'the map moved with the pointer');
    assert.equal((await settled()).mode, 'near');
    await keepPicture('after');
    // The same view drawn afresh, to compare (D428: a dragged map stood without its houses along the edge it came from).
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.renderer.kept.clear(); s.renderer.lastParts = {}; s.notify(); });
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastParts['flat-shapes'] === 'drawn');
    await settled();
    await keepPicture('fresh');
    // A house's colour, from one in the middle of the fresh picture.
    const mid = await viewInPlan(), mx = (mid[0] + mid[2]) / 2, my = (mid[1] + mid[3]) / 2;
    const one = await page.evaluate(([x, y]) => { const m = (window as any).__mapmaker, s = m.store; const t = m.bench.flat.thingsIn(s.world, s.spaceId, [x - 80, y - 80, x + 80, y + 80]).find((q: any) => q.kind === 'building'); return [(t.geom[0] + t.geom[4]) / 2, (t.geom[1] + t.geom[5]) / 2] as [number, number]; }, [mx, my] as const);
    const house = await colourAt(one[0], one[1]);
    assert.ok(apart(house, bare) > 40, `houses are drawn in a colour of their own (${house} on ${bare})`);
    /** Pixels of roofs of a kept picture (much darker than the ground: each house has a tone of its own, D8050) in the band at the left (in columns 20 pixels wide) and at the top (in rows). */
    const bands = (name: string) => page.evaluate(([n, ground, wide, high]) => {
      const im = (window as any).__cityPictures[n] as ImageData, cols = new Array(Math.floor(wide / 20)).fill(0) as number[], rows = new Array(Math.floor(high / 20)).fill(0) as number[];
      for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
        if (x >= cols.length * 20 && y >= rows.length * 20) continue;
        const i = (y * im.width + x) * 4;
        if (ground[0] + ground[1] + ground[2] - im.data[i] - im.data[i + 1] - im.data[i + 2] < 140) continue;
        if (x < cols.length * 20) cols[Math.floor(x / 20)]++;
        if (y < rows.length * 20) rows[Math.floor(y / 20)]++;
      }
      return { cols, rows, pixels: cols.length * 20 * im.height + rows.length * 20 * im.width };
    }, [name, bare, dx * k, dy * k] as const);
    const fresh = await bands('fresh'), sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
    assert.ok(sum(fresh.cols) + sum(fresh.rows) > fresh.pixels * 0.05, `houses stand in the bands dragged into view (${sum(fresh.cols) + sum(fresh.rows)} of ${fresh.pixels} pixels)`);
    for (const name of ['held', 'after']) {
      const got = await bands(name);
      // (The fault of D428 left strips of the band without houses: a tenth or less of them.)
      for (const side of ['cols', 'rows'] as const) {
        got[side].forEach((v, i) => assert.ok(v >= fresh[side][i] * 0.75 - 150, `${name}: the strip ${i * 20} to ${i * 20 + 20} pixels from the ${side === 'cols' ? 'left' : 'top'} edge holds its houses (${v} house pixels, drawn afresh ${fresh[side][i]})\n${side} ${got[side].join(' ')}\nfresh ${fresh[side].join(' ')}`));
        assert.ok(sum(got[side]) >= sum(fresh[side]) * 0.92, `${name}: the band at the ${side === 'cols' ? 'left' : 'top'} holds its houses (${sum(got[side])} house pixels, drawn afresh ${sum(fresh[side])})`);
      }
    }
    await h.screenshot('city-dragged');
    await h.saved();
  });

  await step('Town: a city painted, two parts named, its streets sketched and built with Enter; one part again leaves everything else as it was', async () => {
    await page.getByTestId('dock-tab-maps').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-city').check();
    await page.getByTestId('new-map-name').fill('Painted city');
    await page.getByTestId('new-map-width').fill('5');
    await page.getByTestId('new-map-height').fill('3.5');
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId)?.name === 'Painted city'; });
    await page.getByTestId('build-town').click();
    await frames();
    /** The things of the city's parts (their mark without the city's own), and everything outside one part as text. */
    const marks = () => page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, by: Record<string, number> = {}; m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => { const k = String(t.props.fill ?? 'own').replace(/^.*\./, ''); by[k] = (by[k] ?? 0) + 1; }); return by; });
    const outside = (part: string) => page.evaluate((p) => { const m = (window as any).__mapmaker, s = m.store, l: string[] = []; m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => { if (!String(t.props.fill ?? '').endsWith(`.${p}`)) l.push(JSON.stringify([t.kind, t.layer, t.name, t.props, t.geom])); }); return l.sort().join('\n'); }, part);
    const ready = () => until('the streets sketched', () => page.getByTestId('town-sketch').innerText(), (v) => !/Sketching|Building/.test(v));
    const built = () => until('all of it built', () => page.getByTestId('town-build').innerText(), (v) => /All built/.test(v), 30000);
    await drag(-900, 0, 900, 0);
    await page.getByTestId('town-hand-part').click();
    await drag(-600, 0, -400, 0);
    await page.getByTestId('flat-type-here').fill('Downtown');
    assert.match(await page.getByTestId('flat-type-way').innerText(), /Towers/, 'the name says what it will build');
    await page.keyboard.press('Enter');
    await drag(500, 0, 700, 0);
    await page.getByTestId('flat-type-here').fill('Zorblax');
    await page.keyboard.press('Enter');
    await page.getByTestId('town-way').selectOption('rows');
    await ready();
    assert.equal((await counts()).all, 0, 'nothing on the map before Build');
    await h.screenshot('town-sketched');
    await mouseOff();
    await page.keyboard.press('Enter');
    await built();
    const whole = await marks();
    assert.ok(whole.p1 > 20 && whole.p2 > 100 && whole.rest > 100 && whole.frame > 2, `every part and the city's own streets stand (${JSON.stringify(whole)})`);
    await undoIs(/Build/);
    // One part again: another way, then another roll; what lies outside it is the very same.
    const was = await outside('p2');
    await page.getByTestId('town-way').selectOption('slabs');
    await page.getByTestId('town-build-part').click();
    await built();
    const again = await marks();
    assert.ok(again.p2 > 3 && again.p2 < whole.p2 / 2, `slabs in place of row houses (${whole.p2} things, then ${again.p2})`);
    assert.equal(await outside('p2') === was, true, 'everything outside the part is the very same');
    await page.getByTestId('town-another').click();
    await undoIs(/Another/);
    await built();
    assert.equal(await outside('p2') === was, true, 'the very same with another roll too');
    await page.keyboard.press('Control+z');
    await until('the roll before back', marks, (m) => m.p2 === again.p2);
    await h.screenshot('town-built');
    await h.saved();
  });

  await step('Town: main roads for a whole city by a layout, its quarters built in the background as one step of Undo; one quarter again leaves everything else as it was', async () => {
    await page.getByTestId('dock-tab-maps').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-city').check();
    await page.getByTestId('new-map-name').fill('Whole city');
    await page.getByTestId('new-map-width').fill('9');
    await page.getByTestId('new-map-height').fill('6');
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId)?.name === 'Whole city'; });
    await page.getByTestId('build-town').click();
    await frames();
    const ready = () => until('the main roads laid', () => page.getByTestId('town-sketch').innerText(), (v) => /quarters? to build/.test(v), 30000);
    const built = () => until('all of it built', () => page.getByTestId('town-build').innerText().catch(() => ''), (v) => /All built/.test(v), 60000);
    const outside = (q: string) => page.evaluate((k) => { const m = (window as any).__mapmaker, s = m.store, l: string[] = []; m.bench.flat.eachThing(s.world, s.spaceId, (t: any) => { if (t.props.q !== k) l.push(JSON.stringify([t.kind, t.props, t.geom])); }); return l.sort().join('\n'); }, q);
    await page.getByTestId('town-hand-city').click();
    await page.getByTestId('town-size').fill('150');
    await drag(-1200, 0, 1200, 0);
    await page.getByTestId('town-mains').selectOption('rings');
    assert.equal(await page.getByTestId('town-road-spokes').count(), 1, 'the layout\'s own numbers are there');
    await ready();
    assert.equal((await counts()).all, 0, 'nothing on the map before Build');
    await h.screenshot('town-layout-sketched');
    await mouseOff();
    await page.keyboard.press('Enter');
    await built();
    const all = (await counts()).all;
    assert.ok(all > 2000, `the city stands (${all} things)`);
    await undoIs(/Build/);
    await page.getByTestId('town-hand-quarter').click();
    const p = await at(700, 300);
    await page.mouse.click(p[0], p[1]);
    await until('a quarter in hand', () => page.getByTestId('town-quarter').count(), (n) => n === 1);
    const q = await page.evaluate(() => (window as any).__mapmaker.store.flatTool.town.quarter as string), was = await outside(q);
    await page.getByTestId('town-quarter-another').click();
    await until('the build begun or done', undoSays, (v) => /Build/.test(v));
    await built();
    await h.saved();
    assert.equal(await outside(q) === was, true, 'everything outside the quarter is the very same');
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await until('one Undo takes the whole city back', async () => (await counts()).all, (n) => n === 0);
    await page.keyboard.press('Control+Shift+z');
    await until('Redo gives it again', async () => (await counts()).all, (n) => n === all);
    await h.screenshot('town-layout-built');
    await h.saved();
  });

  await h.finish();
} catch (e) {
  await h.finish(e);
}
