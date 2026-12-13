// Third interface test: star maps. An invented star field and the real stars, worked on in the
// star-map workspace (stars, groups, lanes, territory, style), then exported and reopened.
// Run after building: node --disable-warning=ExperimentalWarning e2e/star-map.e2e.ts
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Harness, blob, readPNG, pixel, compositeOver, type LL, type Pt } from './harness.ts';
import { planeToLonLat } from '../src/world-model/star-map.ts';
import { laneShape } from '../src/render-engine/stars.ts';

const h = new Harness('star-map', 4396);
const at = (x: number, y: number): LL => planeToLonLat(x, y);
const UNION = 'Sol Union';

interface StarInfo { id: string; name: string; x: number; y: number; height: number; lon: number; lat: number; distance: number; cls: string; rank: number; visibility: number; locked: boolean; source: string }

/** A value read from the live state. Nothing is changed this way: every change goes through the interface. */
const read = <T>(expr: string): Promise<T> => h.page.evaluate(`(() => { const s = window.__mapmaker.store; return ${expr}; })()`) as Promise<T>;
const stars = () => read<StarInfo[]>('s.scene.stars.map((x) => ({ id: x.id, name: x.name, x: x.x, y: x.y, height: x.height, lon: x.lon, lat: x.lat, distance: x.distance, cls: x.cls, rank: x.rank, visibility: x.visibility, locked: x.locked, source: x.source }))');
const star = async (name: string): Promise<StarInfo> => { const s = (await stars()).find((x) => x.name === name); assert.ok(s, `there is no star called ${name}`); return s; };
const where = async (name: string): Promise<Pt> => { const s = await star(name); return h.toPage([s.lon, s.lat]); };
const settings = () => read<{ lanes: [string, string][]; radiusLy: number; names: boolean }>('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars');
const groups = () => read<Array<{ name: string; size: number }>>('s.scene.groups.map((g) => ({ name: g.name, size: g.members.size }))');
const text = async (testId: string) => (await h.page.getByTestId(testId).textContent()) ?? '';
/** Wait until something read from the live state is true. */
const until = (expr: string) => h.page.waitForFunction(`(() => { const s = window.__mapmaker.store; return ${expr}; })()`, undefined, { timeout: 8000 });

/** Brightest colour channel of the map canvas at a page position. */
async function canvasLight(p: Pt): Promise<number> {
  return h.page.evaluate(([x, y]) => {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
    const r = c.getBoundingClientRect(), k = c.width / r.width;
    const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data;
    return Math.max(d[0], d[1], d[2]);
  }, p);
}
/** How many pixels of the map are bright: more stars, more bright pixels. */
const bright = () => h.page.evaluate(() => {
  const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 170) n++;
  return n;
});
/** Move the pointer off the map's stars, so no hover card or ring is in the way of a reading. */
const pointerAway = async () => { const { cx, cy } = await h.centre(); await h.page.mouse.move(cx - 400, cy + 300); await h.page.waitForTimeout(120); };

try {
  await h.open();
  const { page } = h;

  await h.step('An invented star field: choices, preview, re-roll, create', async () => {
    await page.getByTestId('project-name').fill('Star Map Test');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-canvas').waitFor();
    assert.equal(await page.getByTestId('tool-rail').count(), 0, 'a planet keeps its own screen');
    await page.getByRole('button', { name: '+ World' }).click();
    await page.getByTestId('new-world-stars').click();
    await page.getByTestId('field-preview').waitFor();
    await page.getByTestId('new-world-name').fill('The Reach');
    await page.getByTestId('gen-count').fill('60');
    const before = await text('gen-names');
    await page.getByTestId('gen-reroll').click();
    const shown = await text('gen-names');
    assert.notEqual(shown, before, 're-rolling makes a different field');
    await h.screenshot('new-star-map');
    await page.getByTestId('create-world').click();
    await page.getByTestId('tool-rail').waitFor();
    assert.equal(await text('star-count'), '60 stars');
    assert.match((await page.locator('.scalebar').textContent()) ?? '', /light-years/);
    const list = await stars();
    assert.equal(list.length, 60);
    // What the preview promised is what was made.
    const promised = shown.replace(/^Names like /, '').replace(/…$/, '').split(', ');
    for (const n of promised) assert.ok(list.some((x) => x.name === n), `${n} was in the preview and is on the map`);
    // A home star sits at the very centre, drawn as a major star.
    const home = list[0], { cx, cy } = await h.centre(), p = await h.toPage([home.lon, home.lat]);
    assert.equal(home.distance, 0);
    assert.equal(home.rank, 1);
    assert.ok(Math.hypot(p[0] - cx, p[1] - cy) < 1, 'the home star is at the centre of the view');
    assert.ok(await canvasLight(p) > 200, 'a star is drawn there');
    assert.ok(list.every((x) => x.source === 'gen' && !x.locked && Math.hypot(x.x, x.y) <= 50), 'invented stars are free to move and inside the map');
    await h.screenshot('workspace');
  });

  await h.step('One star: hover card, select, rename, rank, hide and bring back', async () => {
    const list = await stars();
    const home = list[0];
    // A star with nothing else close by on screen, so clicks and pixel readings are its own.
    const pages = await Promise.all(list.map((x) => h.toPage([x.lon, x.lat])));
    const i = list.findIndex((x, k) => k > 0 && pages.every((q, j) => j === k || Math.hypot(q[0] - pages[k][0], q[1] - pages[k][1]) > 26));
    assert.ok(i > 0, 'the field has a star standing on its own');
    const target = list[i], p = pages[i];
    await page.mouse.move(p[0] + 1, p[1] + 1);
    await page.getByTestId('star-tip').waitFor();
    const tip = await text('star-tip');
    assert.ok(tip.includes(target.name));
    assert.ok(tip.includes(`${target.distance.toFixed(1)} light-years from ${home.name}`), tip);
    assert.match(tip, /Held by nobody/);
    await h.screenshot('hover-card');
    await page.mouse.click(p[0], p[1]);
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-name').inputValue(), target.name);
    assert.equal(await text('selection-count'), '1 star selected ×');
    // Rename it: the list, the map and the search all follow, and the name it came with is kept.
    await page.getByTestId('star-name').fill('Haven');
    await page.getByTestId('star-name').press('Enter');
    await until('s.scene.stars.some((x) => x.name === "Haven")');
    assert.ok((await text('star-original')).includes(`Came as ${target.name}`));
    assert.match(await text('last-change'), /Rename/);
    await page.getByTestId('star-rank-2').click();
    await until('s.scene.stars.find((x) => x.name === "Haven").rank === 2');
    await page.getByTestId('star-search').fill('hav');
    assert.equal(await text('star-count'), '1 of 60');
    assert.match((await page.getByTestId('star-row').first().textContent()) ?? '', /Haven★/);
    await page.getByTestId('star-search').fill(target.name);
    assert.match((await page.getByTestId('star-row').first().textContent()) ?? '', /Haven/, 'the old name still finds it');
    await page.getByTestId('star-search').fill('');
    await h.screenshot('renamed-capital');
    // Hidden from the right-click menu: gone from the map, a ghost while editing, still in the list.
    await page.mouse.click(p[0], p[1], { button: 'right' });
    await page.getByTestId('star-menu').waitFor();
    await h.screenshot('star-menu');
    await page.getByTestId('menu-vis-2').click();
    await until('s.scene.stars.find((x) => x.name === "Haven").visibility === 2');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByTestId('selection-count').count(), 0, 'Escape clears the selection');
    await pointerAway();
    assert.ok(await canvasLight(p) < 90, 'a hidden star is not drawn');
    await page.getByTestId('show-hidden').uncheck();
    await page.mouse.move(p[0] + 1, p[1] + 1);
    await page.waitForTimeout(200);
    assert.equal(await page.getByTestId('star-tip').count(), 0, 'with ghosts off a hidden star cannot be touched on the map');
    await page.getByTestId('show-hidden').check();
    await page.getByTestId('star-filters-toggle').click();
    await page.getByTestId('filter-visibility').selectOption('2');
    assert.equal(await text('star-count'), '1 of 60');
    await page.getByTestId('star-row').first().click();
    await page.getByTestId('star-vis-0').click();
    await until('s.scene.stars.find((x) => x.name === "Haven").visibility === 0');
    await page.getByTestId('star-filter-clear').click();
    await page.getByTestId('star-filters-toggle').click();
    await pointerAway();
    assert.ok(await canvasLight(p) > 200, 'shown again, and drawn');
    // Its first name can be given back, and that can be undone from the hint bar.
    await page.getByTestId('star-restore-name').click();
    await until(`s.scene.stars.some((x) => x.name === ${JSON.stringify(target.name)})`);
    await page.getByTestId('hint-undo').click();
    await until('s.scene.stars.some((x) => x.name === "Haven")');
    await h.saved();
  });

  await h.step('Many stars: filter, select all, change together, group, box-select, the Group brush', async () => {
    const list = await stars();
    const cls = ['M', 'K', 'G'].find((c) => list.filter((x) => x.cls === c).length >= 3)!;
    const n = list.filter((x) => x.cls === cls).length;
    await page.getByTestId('star-filters-toggle').click();
    await page.getByTestId('filter-type').selectOption(cls);
    assert.equal(await text('star-count'), `${n} of 60`);
    await page.getByTestId('star-select-all').click();
    await page.getByTestId('bulk-panel').waitFor();
    assert.equal(await text('selection-count'), `${n} stars selected ×`);
    // One change, every selected star, one undo.
    await page.getByTestId('bulk-vis-1').click();
    await until(`s.scene.stars.filter((x) => x.visibility === 1).length === ${n}`);
    await page.getByTestId('hint-undo').click();
    await until('s.scene.stars.every((x) => x.visibility === 0)');
    // A group of them, named on the spot.
    await page.getByTestId('bulk-new-group').click();
    await page.getByTestId('group-panel').waitFor();
    await page.getByTestId('group-name').fill('The Shoals');
    await page.getByTestId('group-name').press('Enter');
    await until('s.scene.groups.length === 1 && s.scene.groups[0].name === "The Shoals"');
    assert.deepEqual(await groups(), [{ name: 'The Shoals', size: n }]);
    await h.screenshot('group');
    await page.getByTestId('list-stars').click();
    await page.getByTestId('star-filter-clear').click();
    await page.getByTestId('star-filters-toggle').click();
    // Shift+drag a box around the whole map: every star is selected.
    await page.keyboard.press('v');
    await page.keyboard.down('Shift');
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    await page.mouse.move(box.x + 6, box.y + 6);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 6, box.y + box.height - 6, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    assert.equal(await text('selection-count'), '60 stars selected ×');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByTestId('selection-count').count(), 0);
    // The Group brush puts a star in the group; again takes it out.
    const outsider = list.find((x) => x.cls !== cls && x.name !== list[0].name)!;
    const pages = await Promise.all(list.map((x) => h.toPage([x.lon, x.lat])));
    const lone = list.findIndex((x, k) => x.cls !== cls && pages.every((q, j) => j === k || Math.hypot(q[0] - pages[k][0], q[1] - pages[k][1]) > 22));
    const pick = lone >= 0 ? list[lone] : outsider, q = await h.toPage([pick.lon, pick.lat]);
    await page.keyboard.press('g');
    assert.match(await text('tool-options'), /Group brush/);
    assert.match(await page.getByTestId('brush-group').evaluate((e) => (e as HTMLSelectElement).selectedOptions[0].textContent ?? ''), /The Shoals/);
    await page.mouse.click(q[0], q[1]);
    await until(`s.scene.groups[0].members.size === ${n + 1}`);
    await page.mouse.click(q[0], q[1]);
    await until(`s.scene.groups[0].members.size === ${n}`);
    await page.keyboard.press('v');
    await h.saved();
  });

  await h.step('Your own stars: add, name, give a height, move, refuse outside the map, delete, undo', async () => {
    // An empty place: the point on the 35 light-year ring furthest from any star.
    const list = await stars();
    let spot: [number, number] = [35, 0], best = -1;
    for (let a = 0; a < 360; a += 5) {
      const x = 35 * Math.cos(a * Math.PI / 180), y = 35 * Math.sin(a * Math.PI / 180);
      const d = Math.min(...list.map((s) => Math.hypot(s.x - x, s.y - y)));
      if (d > best) { best = d; spot = [x, y]; }
    }
    const p = await h.toPage(at(spot[0], spot[1]));
    await page.keyboard.press('a');
    assert.match(await text('hint'), /Click an empty place/);
    await page.getByTestId('new-star-type').selectOption('A');
    await page.getByTestId('new-star-height').fill('12');
    await page.getByTestId('new-star-height').press('Enter');
    await page.mouse.click(p[0], p[1]);
    await until('s.scene.stars.length === 61');
    await page.getByTestId('star-panel').waitFor();
    assert.ok(await page.getByTestId('star-name').evaluate((e) => e === document.activeElement), 'the new star is ready to be named');
    await page.keyboard.type('Lighthouse');
    await page.keyboard.press('Enter');
    await until('s.scene.stars.some((x) => x.name === "Lighthouse")');
    const made = await star('Lighthouse');
    const lyPerPx = 1 / ((await h.toPage(at(1, 0)))[0] - (await h.toPage(at(0, 0)))[0]);
    assert.ok(Math.hypot(made.x - spot[0], made.y - spot[1]) < 1.5 * lyPerPx, `it is where the map was clicked, to the pixel (${made.x}, ${made.y} against ${spot})`);
    assert.equal(made.height, 12);
    assert.equal(made.cls, 'A');
    assert.equal(made.source, 'own');
    await pointerAway();
    assert.ok(await canvasLight(p) > 200, 'the new star is drawn');
    await h.screenshot('own-star');
    // Move it by dragging; the panel's numbers follow.
    await page.keyboard.press('m');
    await page.mouse.move(p[0], p[1]);
    await page.mouse.down();
    await page.mouse.move(p[0] + 30, p[1] - 20, { steps: 5 });
    await page.mouse.up();
    await until(`Math.abs(s.scene.stars.find((x) => x.name === "Lighthouse").x - ${made.x}) > 1`);
    const moved = await star('Lighthouse'), p2 = await h.toPage([moved.lon, moved.lat]);
    assert.ok(Math.hypot(p2[0] - (p[0] + 30), p2[1] - (p[1] - 20)) < 1.5, 'the star went where it was dropped');
    assert.equal(Number(await page.getByTestId('star-x').inputValue()), Math.round(moved.x * 1000) / 1000);
    // Typing a place outside the map is refused, in words, and nothing changes.
    await page.getByTestId('star-x').fill('70');
    await page.getByTestId('star-x').press('Enter');
    await page.locator('.toast.error', { hasText: 'outside the map' }).waitFor();
    assert.equal((await star('Lighthouse')).x, moved.x);
    // Delete with the keyboard; Undo brings it back with its name and place.
    await page.keyboard.press('v');
    await page.mouse.click(p2[0], p2[1]);
    await page.getByTestId('star-panel').waitFor();
    await page.keyboard.press('Delete');
    await until('s.scene.stars.length === 60');
    await page.getByTestId('hint-undo').click();
    await until('s.scene.stars.length === 61');
    assert.deepEqual(await star('Lighthouse'), moved);
    await h.saved();
  });

  await h.step('Lanes that arc with depth, real distances, measuring', async () => {
    const list = await stars();
    const home = list[0], far = await star('Lighthouse');
    const a = await h.toPage([home.lon, home.lat]), b = await h.toPage([far.lon, far.lat]);
    const real = Math.hypot(far.x - home.x, far.y - home.y, far.height - home.height);
    // Measure first: the distance in space is longer than the distance on the flat map.
    await page.keyboard.press('r');
    await page.mouse.click(a[0], a[1]);
    await page.mouse.click(b[0], b[1]);
    const m = await text('measure-result');
    assert.ok(m.includes(`${real.toFixed(2)} light-years in space`), m);
    assert.ok(m.includes(`${Math.hypot(far.x - home.x, far.y - home.y).toFixed(2)} light-years on the map`), m);
    await h.screenshot('measure');
    // The Lane tool: home star to the Lighthouse, 12 light-years above the plane.
    await page.keyboard.press('l');
    await page.mouse.click(a[0], a[1]);
    assert.match(await text('tool-options'), new RegExp(`From ${home.name}`));
    await page.mouse.click(b[0], b[1]);
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.lanes.length === 1');
    assert.deepEqual((await settings()).lanes, [[home.id, far.id].sort()]);
    await page.getByTestId('list-lanes').click();
    assert.ok(((await page.getByTestId('lane-row').textContent()) ?? '').includes(`${real.toFixed(1)} ly`));
    await page.keyboard.press('v');
    await pointerAway();
    // The lane rises off the straight line by its apex; with arcs off it is straight.
    const pxPerLy = (await h.toPage(at(1, 0)))[0] - (await h.toPage(at(0, 0)))[0];
    const sh = laneShape(home, far, a[0], a[1], b[0], b[1], pxPerLy, true);
    assert.ok(Math.hypot(sh.ax - (a[0] + b[0]) / 2, sh.ay - (a[1] + b[1]) / 2) > 8, 'the arc is clearly off the straight line');
    const blue = (p: Pt) => page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 1, Math.round((y - r.top) * k) - 1, 3, 3).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 130 && d[i + 2] - d[i] > 25) n++;
      return n;
    }, p);
    assert.ok(await blue([sh.ax, sh.ay]) > 0, 'the lane passes through its apex');
    await h.screenshot('lane-arcs-with-depth');
    await page.getByTestId('mode-style').click();
    await page.getByTestId('star-options').waitFor();
    assert.equal(await page.getByTestId('tool-rail').count(), 0, 'Style mode has no tools to pick up by accident');
    await page.getByTestId('star-lane-arcs-toggle').uncheck();
    await page.waitForTimeout(150);
    assert.equal(await blue([sh.ax, sh.ay]), 0, 'with arcs off nothing is drawn at the apex');
    await page.getByTestId('hint-undo').click();
    await page.waitForTimeout(150);
    assert.ok(await blue([sh.ax, sh.ay]) > 0, 'undo brings the arc back');
    // Stalks only for one group's stars.
    await page.getByTestId('star-stalks-toggle').check();
    assert.match((await page.getByTestId('star-depth-for').textContent()) ?? '', /Only “The Shoals”/);
    await page.getByTestId('hint-undo').click();
    await page.getByTestId('mode-stars').click();
    // The star's own panel lists the lane and can remove it.
    await page.mouse.click(b[0], b[1]);
    await page.getByTestId('star-lane-row').getByRole('button', { name: 'Remove' }).click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.lanes.length === 0');
    await page.getByTestId('hint-undo').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.lanes.length === 1');
    await h.saved();
  });

  await h.step('Find anything by name with Ctrl+K', async () => {
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await page.getByTestId('palette-input').fill('lighth');
    assert.match((await page.getByTestId('palette-row').first().textContent()) ?? '', /Lighthouse/);
    await h.screenshot('find');
    await page.keyboard.press('Enter');
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-name').inputValue(), 'Lighthouse');
    const { cx, cy } = await h.centre(), p = await where('Lighthouse');
    assert.ok(Math.hypot(p[0] - cx, p[1] - cy) < 2, 'the star found is brought to the middle of the map');
    await page.getByTestId('home-view').click();
    await page.keyboard.press('Control+k');
    await page.getByTestId('palette-input').fill('shoals');
    await page.keyboard.press('Enter');
    await page.getByTestId('group-panel').waitFor();
    await page.keyboard.press('Escape');
  });

  await h.step('The real stars as a template: exact, locked, yours to rename', async () => {
    await page.getByTestId('new-world').click();
    await page.getByTestId('new-world-stars').click();
    await page.getByTestId('star-source-real').click();
    await page.getByTestId('new-world-name').fill('Local space');
    await page.getByTestId('create-world').click();
    await until('s.scene.stars.length > 900 && s.world.get("map_space", s.spaceId).name === "Local space"');
    const list = await stars();
    assert.equal(await text('star-count'), `${list.length.toLocaleString()} stars`);
    assert.ok(list.every((x) => x.locked && x.source.startsWith('hyg:')), 'real stars start locked');
    const sun = await where('Sun'), sirius = await where('Sirius'), vega = await where('Vega');
    const { cx, cy } = await h.centre();
    assert.ok(Math.hypot(sun[0] - cx, sun[1] - cy) < 1, 'the Sun is at the centre');
    assert.ok(vega[0] < sun[0] && vega[1] < sun[1], 'Vega is up and to the left (galactic longitude 67°)');
    for (const p of [sun, sirius, vega]) assert.ok(await canvasLight(p) > 200, 'a star is drawn there');
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    assert.ok(await canvasLight([box.x + 14, box.y + 14]) < 60, 'space beyond the stars is dark');
    await page.mouse.move(vega[0] + 2, vega[1] + 1);
    await page.getByTestId('star-tip').waitFor();
    const tip = await text('star-tip');
    assert.match(tip, /Vega/); assert.match(tip, /25\.\d light-years from the Sun/); assert.match(tip, /above the map's plane/);
    await h.screenshot('real-stars');
    // Real distances between real stars.
    await page.mouse.click(vega[0] + 2, vega[1] + 1);
    await page.getByTestId('star-neighbour-range').fill('12');
    await page.getByTestId('star-neighbour-row').first().waitFor();
    const rows = await page.getByTestId('star-neighbour-row').allTextContents();
    assert.ok(rows.length >= 2 && rows.every((r) => /\d+\.\d ly \(looks like \d+\.\d\)/.test(r)), rows.join(' | '));
    // A locked star does not move until it is unlocked.
    const before = await star('Sirius');
    await page.getByTestId('star-tool-move').click();
    await page.mouse.move(sirius[0], sirius[1]);
    await page.mouse.down();
    await page.mouse.move(sirius[0] + 30, sirius[1] + 10, { steps: 5 });
    await page.mouse.up();
    await page.locator('.toast.error', { hasText: 'locked' }).waitFor();
    assert.deepEqual(await star('Sirius'), before);
    assert.match(await text('tool-options'), /locked in place/);
    // Renamed for the story; the real name is kept and still finds it.
    await page.getByTestId('star-tool-select').click();
    await page.getByTestId('star-name').fill('Dog Star');
    await page.getByTestId('star-name').press('Enter');
    await until('s.scene.stars.some((x) => x.name === "Dog Star")');
    assert.ok((await text('star-original')).includes('Came as Sirius'));
    await page.getByTestId('star-search').fill('sirius');
    assert.match((await page.getByTestId('star-row').first().textContent()) ?? '', /Dog Star/);
    await page.getByTestId('star-search').fill('');
    // Zooming in parts close stars, around the pointer.
    await page.keyboard.press('Escape');
    const ac = (await where('Rigil Kentaurus')).map(Math.round) as Pt;
    const under = await h.toLL(ac);
    await page.mouse.move(ac[0], ac[1]);
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -300);
    await page.waitForTimeout(200);
    const still = await h.toPage(under);
    assert.ok(Math.hypot(still[0] - ac[0], still[1] - ac[1]) < 0.5, 'zooming keeps the place under the cursor');
    const rk = await where('Rigil Kentaurus'), prox = await where('Proxima Centauri');
    assert.ok(Math.hypot(prox[0] - rk[0], prox[1] - rk[1]) > 40, 'Proxima is now clear of Alpha Centauri');
    await h.screenshot('zoomed-on-alpha-centauri');
    await page.getByTestId('home-view').click();
    await h.saved();
  });

  await h.step('Territory mode: powers on number keys, a border drawn, history recorded', async () => {
    await page.getByTestId('mode-territory').click();
    assert.match(await text('tool-options'), /Map date/);
    await h.newCountry(UNION);
    await page.keyboard.press('1');
    assert.equal(await read('s.tool'), 'lasso');
    assert.equal(await read('s.world.get("entity", s.paintValue).name'), UNION);
    const sun = await h.toPage([0, 0]);
    const r10 = (await h.toPage(at(10, 0)))[0] - sun[0];
    await h.drawLasso(blob(sun[0], sun[1], r10 * 1.3, r10 * 1.3));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.waitOwner([0, 0], '2200', UNION);
    const dog = await star('Dog Star'), vega = await star('Vega');
    assert.equal(await h.ownerAt([dog.lon, dog.lat], '2200'), UNION, 'Sirius (8.6 light-years) is inside');
    assert.equal(await h.ownerAt([vega.lon, vega.lat], '2200'), null, 'Vega (25 light-years) is outside');
    // In 2350 the Union founds a colony around Vega.
    await page.getByRole('button', { name: '+ Event' }).click();
    await page.getByTestId('event-name').fill('Vega expedition');
    await page.getByTestId('event-start').fill('2350');
    await page.getByTestId('event-start').press('Enter');
    await page.getByTestId('event-create').click();
    await page.getByTestId('tool-lasso').click();
    const vp = await h.toPage([vega.lon, vega.lat]);
    await h.drawLasso(blob(vp[0], vp[1], r10 * 0.8, r10 * 0.8));
    await page.getByTestId('recording').getByRole('button', { name: 'Stop' }).click();
    await h.saved();
    assert.equal(await h.ownerAt([vega.lon, vega.lat], '2300'), null);
    assert.equal(await h.ownerAt([vega.lon, vega.lat], '2400'), UNION);
    await h.setDate('2400');
    await page.getByTestId('tool-select').click();
    await page.getByTestId('entity-row').filter({ hasText: UNION }).click();
    assert.match((await page.getByTestId('entity-panel').textContent()) ?? '', /square light-years on the map/);
    await h.screenshot('territory-2400');
    // Stars stay visible over the territory, and say who holds them.
    const dp = await h.toPage([dog.lon, dog.lat]);
    assert.ok(await canvasLight(dp) > 200);
    await page.mouse.move(dp[0] + 1, dp[1] + 1);
    await page.getByTestId('star-tip').waitFor();
    assert.match(await text('star-tip'), new RegExp(`Held by\\s+${UNION}`));
    // Clicking a place offers its nearest star, and the way to it in Stars mode.
    await page.mouse.click(dp[0], dp[1]);
    await page.getByTestId('point-open-star').click();
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-name').inputValue(), 'Dog Star');
    assert.match(await text('star-facts'), new RegExp(`Held by\\s+${UNION}`));
  });

  await h.step('Style mode: names, heights, fewer stars, the size of the map; undo', async () => {
    await page.getByTestId('mode-style').click();
    await page.getByTestId('star-options').waitFor();
    await pointerAway();
    const all = await bright();
    await page.getByTestId('star-names-toggle').uncheck();
    await page.waitForTimeout(150);
    const dots = await bright();
    assert.ok(dots < all, 'without names the map is barer');
    await page.getByTestId('star-faintest').selectOption('6');
    await page.waitForTimeout(150);
    const few = await bright();
    assert.ok(few < dots * 0.8, `hiding the faint stars leaves fewer on the map (${few} against ${dots})`);
    assert.ok(await canvasLight(await where('Dog Star')) > 200, 'Sirius is still shown');
    await page.getByTestId('star-names-toggle').check();
    await page.getByTestId('star-heights-toggle').check();
    await page.waitForTimeout(150);
    assert.ok(await bright() > few, 'names and heights are written again');
    await h.screenshot('bright-stars-with-heights');
    // The map cannot be made smaller than its furthest star; it can be made larger.
    await page.getByTestId('star-radius').fill('20');
    await page.getByTestId('star-radius').press('Enter');
    await page.locator('.toast.error').last().waitFor();
    assert.equal((await settings()).radiusLy, 50);
    await page.getByTestId('star-radius').fill('80');
    await page.getByTestId('star-radius').press('Enter');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.radiusLy === 80');
    for (let i = 0; i < 5; i++) { await page.getByTestId('undo').click(); await page.waitForTimeout(80); }
    await pointerAway();
    assert.equal(await bright(), all, 'undo brings every star and name back, exactly as it was');
    assert.equal((await settings()).radiusLy, 50);
    const vega = await star('Vega');
    assert.equal(await h.ownerAt([vega.lon, vega.lat], '2400'), UNION, 'the territory was not undone');
    await h.saved();
  });

  await h.step('Shots mode: a shot of the star map exports stars and names as their own passes', async () => {
    await page.getByTestId('mode-shots').click();
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    assert.equal(await page.locator('label', { hasText: 'Projection' }).count(), 0, 'a star map has no projection to choose');
    await page.getByTestId('shot-from').fill('2340'); await page.getByTestId('shot-from').press('Enter');
    await page.getByTestId('shot-to').fill('2360'); await page.getByTestId('shot-to').press('Enter');
    await page.getByTestId('shot-seconds').fill('0.25'); await page.getByTestId('shot-seconds').press('Enter');
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('sequence')[0]?.settings.includes('"frames":6'));
    await h.saved();
    await h.screenshot('shots');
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
    const vega = await star('Vega');
    const [vx, vy] = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 0, 0.25), [vega.lon, vega.lat]);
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

  await h.step('Close and reopen: both star maps are as they were left; Earth is untouched', async () => {
    await page.getByTestId('mode-stars').click();
    await page.reload();
    await page.getByText('Star Map Test').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.getByTestId('world-select').selectOption({ label: 'Local space' });
    await page.getByTestId('tool-rail').waitFor();
    const vega = await star('Vega');
    assert.equal(await h.ownerAt([vega.lon, vega.lat], '2400'), UNION);
    assert.equal(await h.ownerAt([vega.lon, vega.lat], '2300'), null);
    assert.ok((await star('Dog Star')).locked);
    await page.getByTestId('world-select').selectOption({ label: 'The Reach' });
    await until('s.scene.stars.length === 61');
    const haven = await star('Haven'), light = await star('Lighthouse');
    assert.equal(haven.rank, 2);
    assert.equal(light.height, 12);
    assert.equal((await groups())[0].name, 'The Shoals');
    assert.equal((await settings()).lanes.length, 1);
    await page.getByTestId('world-select').selectOption({ label: 'Earth' });
    await page.getByTestId('mode-world').waitFor();
    assert.equal(await page.getByTestId('tool-rail').count(), 0);
    assert.equal(await page.getByTestId('star-options').count(), 0);
    assert.match((await page.locator('.scalebar').textContent()) ?? '', /km/);
    assert.equal(await h.ownerAt([0, 0], '2400'), null, 'nothing was drawn on Earth');
    await h.screenshot('earth-untouched');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
