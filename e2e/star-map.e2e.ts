// Third interface test: star maps. An invented star field and the real stars, worked on in the
// star-map workspace (stars, groups, routes, places, regions, territory, style, themes and the legend),
// then exported and reopened.
// Run after building: node --disable-warning=ExperimentalWarning e2e/star-map.e2e.ts
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { Harness, blob, readPNG, decodePNG, pixel, compositeOver, type LL, type Pt } from './harness.ts';
import { planeToLonLat } from '../src/world-model/star-map.ts';
import { laneShape } from '../src/render-engine/stars.ts';

const h = new Harness('star-map', 4396);
const at = (x: number, y: number): LL => planeToLonLat(x, y);
const UNION = 'Sol Union', LEAGUE = 'Vegan League';

interface StarInfo { id: string; name: string; x: number; y: number; height: number; lon: number; lat: number; distance: number; cls: string; rank: number; visibility: number; locked: boolean; source: string }

/** A value read from the live state. Nothing is changed this way: every change goes through the interface. */
const read = <T>(expr: string): Promise<T> => h.page.evaluate(`(() => { const s = window.__mapmaker.store; return ${expr}; })()`) as Promise<T>;
const stars = () => read<StarInfo[]>('s.scene.stars.map((x) => ({ id: x.id, name: x.name, x: x.x, y: x.y, height: x.height, lon: x.lon, lat: x.lat, distance: x.distance, cls: x.cls, rank: x.rank, visibility: x.visibility, locked: x.locked, source: x.source }))');
const star = async (name: string): Promise<StarInfo> => { const s = (await stars()).find((x) => x.name === name); assert.ok(s, `there is no star called ${name}`); return s; };
const where = async (name: string): Promise<Pt> => { const s = await star(name); return h.toPage([s.lon, s.lat]); };
const settings = () => read<{ radiusLy: number; names: boolean; title: string; routeTypes: Array<{ id: string; name: string }> }>('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars');
/** The routes, places and regions of the star map being worked on, as stored. */
const routes = () => read<Array<{ id: string; type: string; name: string; stops: Array<{ star?: string; x?: number; y?: number }>; travel: { who: string } | null }>>('s.world.all("star_route").filter((r) => r.space_id === s.spaceId).map((r) => ({ id: r.id, type: r.type, name: r.name, stops: JSON.parse(r.stops), travel: JSON.parse(r.travel) }))');
const places = () => read<Array<{ id: string; kind: string; name: string; star_id: string; opens: string; data: Record<string, unknown> }>>('s.world.all("star_place").filter((r) => r.space_id === s.spaceId).map((r) => ({ id: r.id, kind: r.kind, name: r.name, star_id: r.star_id, opens: r.opens, data: JSON.parse(r.data) }))');
const regions = () => read<Array<{ id: string; kind: string; name: string; shape: { points?: number[][]; stars?: string[]; margin?: number } }>>('s.world.all("star_region").filter((r) => r.space_id === s.spaceId).map((r) => ({ id: r.id, kind: r.kind, name: r.name, shape: JSON.parse(r.shape) }))');
const count = (table: string) => read<number>(`s.world.all("${table}").filter((r) => r.space_id === s.spaceId).length`);
const groups = () => read<Array<{ name: string; size: number }>>('s.scene.groups.map((g) => ({ name: g.name, size: g.members.size }))');
const text = async (testId: string) => (await h.page.getByTestId(testId).textContent()) ?? '';
/** Wait until something read from the live state is true. */
const until = (expr: string) => h.page.waitForFunction(`(() => { const s = window.__mapmaker.store; return ${expr}; })()`, undefined, { timeout: 8000 });

/** Who holds a star on a date (and who occupies and disputes it, and whose sphere it is in), by name. */
const claim = (name: string, date: string) => h.hook<{ owner: string | null; occupier: string | null; rival: string | null; sphere: string | null } | undefined>('claimOf', name, date);
/** Whose territory a place on the star map's plane is in on a date, by the borders worked out from the stars. */
const ground = (x: number, y: number, date: string) => h.hook<string | null | undefined>('territoryAt', x, y, date);
/** Leave the field being typed in, so that the next key goes to the map. */
const blur = () => h.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
const setNumber = async (testId: string, value: string) => { const f = h.page.getByTestId(testId); await f.fill(value); await f.press('Enter'); await blur(); };
const setDate = async (date: string) => { await h.setDate(date); await blur(); };
const newPower = async (name: string) => {
  // (D509) + Power makes the power at once, its name ready to type.
  await h.page.getByTestId('new-power').click();
  await h.page.getByTestId('entity-panel').waitFor();
  await h.page.getByTestId('power-name').fill(name);
  await h.page.getByTestId('power-name').press('Enter');
};
/** Open the star list's ▾ (D511). */
const openStarList = () => h.page.evaluate(() => document.querySelectorAll('details.star-list-menu').forEach((d) => ((d as HTMLDetailsElement).open = true)));
/** Open the folds under "More" (D509) of the panel shown. */
const openFolds = () => h.page.evaluate(() => document.querySelectorAll('details.more-fold').forEach((d) => ((d as HTMLDetailsElement).open = true)));

/** Brightest colour channel of the map canvas at a page position. */
async function canvasLight(p: Pt): Promise<number> {
  return h.page.evaluate(([x, y]) => {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
    const r = c.getBoundingClientRect(), k = c.width / r.width;
    const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data;
    return Math.max(d[0], d[1], d[2]);
  }, p);
}
/** The colour of the map canvas at a page position. */
async function canvasColour(p: Pt): Promise<[number, number, number]> {
  return h.page.evaluate(([x, y]) => {
    const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
    const r = c.getBoundingClientRect(), k = c.width / r.width;
    const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data;
    return [d[0], d[1], d[2]] as [number, number, number];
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
/** The look stored with the star map being worked on (null: none; it is drawn with the default theme). */
const look = () => read<{ theme?: string; set?: Record<string, unknown>; kinds?: Record<string, Record<string, unknown>>; stars?: Record<string, Record<string, unknown>>; powers: Record<string, Record<string, unknown>>; themes: Array<{ id: string; name: string }> } | null>('JSON.parse(s.world.get("map_space", s.spaceId).settings).look ?? null');
/** How light the map is on the whole (0 to 255), and a number that changes when any pixel of it does. */
const meanLight = () => h.page.evaluate(() => {
  const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) n += Math.max(d[i], d[i + 1], d[i + 2]);
  return n / (d.length / 4);
});
const checksum = () => h.page.evaluate(() => {
  const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum = (sum * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) % 1000000007;
  return sum;
});
/** Wait for the map to be drawn differently from the picture with this checksum; gives the new checksum. */
const redrawn = async (from: number, what: string): Promise<number> => {
  for (let i = 0; i < 40; i++) {
    const now = await checksum();
    if (now !== from) return now;
    await h.page.waitForTimeout(75);
  }
  throw new Error(`Nothing on the map changed: ${what}`);
};
/** A point of the map's plane near (x, y) at least `clear` light-years from every star: open space to click on. */
const openSpot = async (x: number, y: number, clear = 3): Promise<[number, number]> => {
  const list = await stars();
  for (let r = 0; r < 30; r += 0.5) for (let a = 0; a < 360; a += 15) {
    const px = x + r * Math.cos((a * Math.PI) / 180), py = y + r * Math.sin((a * Math.PI) / 180);
    if (list.every((st) => Math.hypot(st.x - px, st.y - py) >= clear)) return [px, py];
  }
  throw new Error(`no open space near ${x}, ${y}`);
};
/** Whether a page point is on the map canvas, clear of its edges. */
const onMap = (p: Pt) => h.page.evaluate(([x, y]) => {
  const r = (document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement).getBoundingClientRect();
  return x > r.left + 30 && x < r.right - 30 && y > r.top + 30 && y < r.bottom - 30;
}, p);
const ctrlClick = async (p: Pt) => { await h.page.keyboard.down('Control'); await h.page.mouse.click(p[0], p[1]); await h.page.keyboard.up('Control'); };
/** Move the pointer off the map's stars, so no hover card or ring is in the way of a reading. */
const pointerAway = async () => { const { cx, cy } = await h.centre(); await h.page.mouse.move(cx - 400, cy + 300); await h.page.waitForTimeout(120); };

try {
  await h.open();
  // (D509) The folds under "More" open by themselves the first time they appear: this test is about what is inside them.
  const unfold = () => { new MutationObserver(() => document.querySelectorAll<HTMLDetailsElement>('details.more-fold:not([data-e2e])').forEach((d) => { d.open = true; d.dataset.e2e = '1'; })).observe(document, { subtree: true, childList: true }); };
  await h.page.addInitScript(unfold);
  await h.page.evaluate(unfold);
  const { page } = h;

  // (D6001) A new star map opens in 3D; the steps that read places off the screen choose the flat map.
  const opensDeep = () => until('s.camera.projection === "starPlane" && s.camera.eye > 0 && s.camera.tilt === 55');
  const seeFlat = async () => { await page.getByTestId('view-map').click(); await until('!s.camera.tilt && !s.camera.eye'); };
  /**
   * (D6016) A new star map starts in Deep space. This test is about the map itself and was written in the classic
   * look, so each map it makes is put in "Deep Field", which stores nothing: as a map made before D6016.
   */
  const startsDeep = async () => {
    assert.deepEqual(await look(), { theme: 'deep-space' }, 'a new star map starts in Deep space');
    await read('(s.execute((w) => window.__mapmaker.bench.commands.applyTheme(w, s.spaceId, "deep-field")), null)');
    assert.equal(await look(), null, 'in Deep Field a map stores no look');
  };

  await h.step('An invented star field: choices, preview, re-roll, create', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Star Map Test');
    await page.getByTestId('project-create').click();
    // (D482) A new project's first map is chosen in the gallery: the Earth, which keeps the studios.
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-canvas').waitFor();
    assert.equal(await page.getByTestId('tool-rail').count(), 0, 'a planet keeps its own screen');
    // A star map with borders, from the gallery's Star map family (its first card).
    await page.evaluate(() => (window as any).__mapmaker.store.openGallery());
    await page.getByTestId('new-map-starmap').check();
    await page.getByTestId('new-map-starworld').check();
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
    await opensDeep();
    await page.waitForTimeout(1500);
    await h.screenshot('opens-in-deep-space');
    await startsDeep();
    await h.screenshot('opens-in-3d');
    await seeFlat();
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
    const apart = (k: number) => pages.every((q, j) => j === k || Math.hypot(q[0] - pages[k][0], q[1] - pages[k][1]) > 26);
    // Better still, one that no neighbour's name can be written across (names go beside, above or below their star).
    const clear = (k: number) => pages.every((q, j) => { const dx = Math.abs(q[0] - pages[k][0]), dy = Math.abs(q[1] - pages[k][1]); return j === k || !((dy < 18 && dx < 190) || (dx < 100 && dy < 40)); });
    let i = list.findIndex((x, k) => k > 0 && apart(k) && clear(k));
    if (i < 0) i = list.findIndex((x, k) => k > 0 && apart(k));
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
    assert.equal((await text('selection-count')).trim(), '1 star selected');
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
    assert.match((await page.getByTestId('star-row').first().textContent()) ?? '', /Haven/);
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
    assert.equal((await text('selection-count')).trim(), `${n} stars selected`);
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
    assert.equal((await text('selection-count')).trim(), '60 stars selected');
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
    // (D509) Named in a small box beside it on the map.
    await page.getByTestId('name-on-map').waitFor();
    await until('document.activeElement?.dataset?.testid === "name-on-map"');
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
    await openFolds();
    assert.equal(Number(await page.getByTestId('star-x').inputValue()), Math.round(moved.x * 1000) / 1000);
    // Typing a place outside the map is refused, in words, and nothing changes.
    await page.getByTestId('star-x').fill('70');
    await page.getByTestId('star-x').press('Enter');
    await page.locator('.toast.refusal', { hasText: 'outside the map' }).waitFor();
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

  await h.step('A route that arcs with depth, real distances, measuring', async () => {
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
    // The Route tool: home star to the Lighthouse, 12 light-years above the plane; Enter lays it.
    await page.keyboard.press('l');
    await page.mouse.click(a[0], a[1]);
    assert.match(await text('route-draft'), new RegExp(`1 stop: from ${home.name}`));
    await page.mouse.click(b[0], b[1]);
    assert.match(await text('route-draft'), new RegExp(`2 stops, ${real.toFixed(1)} light-years`));
    await page.keyboard.press('Enter');
    await until('s.world.all("star_route").length === 1');
    const [route] = await routes();
    assert.deepEqual([route.type, route.stops], ['lane', [{ star: home.id }, { star: far.id }]]);
    await page.getByTestId('route-panel').waitFor();
    assert.ok((await text('route-facts')).includes(`${real.toFixed(1)} light-years`), 'the route\'s panel gives its real length');
    await page.getByTestId('list-routes').click();
    assert.ok((await text('route-row')).includes(`${real.toFixed(1)} ly`));
    await page.keyboard.press('v');
    await page.keyboard.press('Escape');
    await pointerAway();
    // The route rises off the straight line by its apex; with arcs off it is straight.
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
    assert.ok(await blue([sh.ax, sh.ay]) > 0, 'the route passes through its apex');
    await h.screenshot('route-arcs-with-depth');
    await page.getByTestId('mode-style').click();
    await page.getByTestId('style-left').waitFor();
    assert.equal(await page.getByTestId('tool-rail').count(), 0, 'Style mode has no tools to pick up by accident');
    await page.getByTestId('style-cat-routes').click();
    // (Without the written distance, which would move to the straight line and could land where the arc was.)
    await page.getByTestId('look-lanes.label').selectOption('none');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["lanes.label"] === "none"');
    await page.getByTestId('look-lanes.arcs').uncheck();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["lanes.arcs"] === false');
    await page.waitForTimeout(150);
    assert.equal(await blue([sh.ax, sh.ay]), 0, 'with arcs off nothing is drawn at the apex');
    await page.getByTestId('hint-undo').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["lanes.arcs"] === undefined');
    await page.waitForTimeout(200);
    assert.ok(await blue([sh.ax, sh.ay]) > 0, 'undo brings the arc back');
    await page.getByTestId('hint-undo').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["lanes.label"] === undefined');
    // Stalks only for one group's stars.
    await page.getByTestId('style-cat-depth').click();
    await page.getByTestId('star-stalks-toggle').check();
    assert.match((await page.getByTestId('star-depth-for').textContent()) ?? '', /Only “The Shoals”/);
    await page.getByTestId('hint-undo').click();
    await page.getByTestId('mode-stars').click();
    // The star's own panel lists the route through it; the route's panel deletes it.
    await page.mouse.click(b[0], b[1]);
    await page.getByTestId('star-route-row').click();
    await page.getByTestId('route-delete').click();
    await until('s.world.all("star_route").length === 0');
    await page.getByTestId('hint-undo').click();
    await until('s.world.all("star_route").length === 1');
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

  await h.step('Routes of many stops and kinds, a traveller, a network; places, free text, regions; the legend', async () => {
    await page.getByTestId('home-view').click();
    await pointerAway();
    // Stars near the middle of the map (the field is invented afresh each run: when few lie close in, the nearest ones are used).
    const visible = (await stars()).filter((x) => x.visibility === 0);
    const close = visible.filter((x) => Math.hypot(x.x, x.y) < 14);
    const shown = close.length >= 4 ? close : [...visible].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).slice(0, 4);
    const [p, q, r] = [shown[1], shown[2], shown[3]];
    const pp = await h.toPage([p.lon, p.lat]), qq = await h.toPage([q.lon, q.lat]), rr = await h.toPage([r.lon, r.lat]);
    const gap = await openSpot((p.x + q.x) / 2, (p.y + q.y) / 2);
    const gp = await h.toPage(at(gap[0], gap[1]));
    // Right-click a star to start a route there; a stop in open space; double-click the last stop to lay it.
    await page.mouse.click(pp[0], pp[1], { button: 'right' });
    await page.getByTestId('menu-route').click();
    assert.equal(await read<string>('s.starTool'), 'route');
    await page.getByTestId('route-type').selectOption('trade');
    await page.mouse.click(gp[0], gp[1]);
    await page.mouse.dblclick(qq[0], qq[1]);
    await until('s.world.all("star_route").length === 2');
    const gold = (await routes()).find((x) => x.type === 'trade')!;
    assert.deepEqual([gold.stops.length, gold.stops[0].star, gold.stops[1].star, gold.stops[2].star], [3, p.id, undefined, q.id], 'a star, open space, a star');
    await page.getByTestId('route-panel').waitFor();
    assert.equal(await page.getByTestId('route-stop').count(), 3);
    await page.getByTestId('route-name').fill('The Gold Road');
    await page.getByTestId('route-name').press('Enter');
    // A traveller between two dates: it moves along, and the line draws itself on behind it.
    await page.getByTestId('route-traveller').check();
    await page.getByTestId('route-traveller-name').fill('The Caravan');
    await page.getByTestId('route-traveller-name').press('Enter');
    await page.getByTestId('route-depart').fill('2300'); await page.getByTestId('route-depart').press('Enter');
    await page.getByTestId('route-arrive').fill('2320'); await page.getByTestId('route-arrive').press('Enter');
    await until('s.world.all("star_route").some((r) => r.travel.includes("The Caravan") && r.name === "The Gold Road")');
    await blur();
    // A later departure carries the arrival along rather than being refused.
    assert.equal(await page.locator('.toast.refusal, .window-complaint', { hasText: 'set off before arriving' }).count(), 0, 'no refusal over the dates');
    assert.match(await page.getByTestId('route-arrive').inputValue(), /2320/);
    await page.keyboard.press('Escape');
    await setDate('2302');
    await pointerAway();
    const early = await checksum();
    await setDate('2316');
    await redrawn(early, 'the traveller moves on');
    await h.screenshot('route-with-traveller');
    // A kind of route of the map's own.
    await page.getByTestId('list-routes').click();
    await page.getByTestId('route-kinds-toggle').click();
    await page.getByTestId('route-kind-new').fill('Pilgrim road');
    await page.getByTestId('route-kind-new').press('Enter');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.routeTypes.length === 1');
    assert.equal((await settings()).routeTypes[0].name, 'Pilgrim road');
    await blur();
    // Join three stars with the shortest web, as one step.
    await page.keyboard.press('v');
    await page.mouse.click(pp[0], pp[1]);
    await ctrlClick(qq);
    await ctrlClick(rr);
    await until('s.starIds.length === 3');
    await page.getByTestId('open-network').click();
    await page.getByTestId('network-dialog').waitFor();
    await page.getByTestId('network-how').selectOption('web');
    await page.getByTestId('network-type').selectOption('lane');
    assert.match(await text('network-count-result'), /Makes 2 new lanes/);
    await h.screenshot('join-stars');
    await page.getByTestId('network-confirm').click();
    await until('s.world.all("star_route").length === 4');
    assert.match(await text('last-change'), /Join 3 stars with 2 lanes/);
    // Ctrl+K finds a route by its name.
    await page.keyboard.press('Control+k');
    await page.getByTestId('palette-input').fill('gold road');
    await page.keyboard.press('Enter');
    await page.getByTestId('route-panel').waitFor();
    assert.equal(await page.getByTestId('route-name').inputValue(), 'The Gold Road');
    await blur();
    // Places: a station at a star (named at once), a battle in open space with its date.
    await page.keyboard.press('Escape');
    await page.keyboard.press('p');
    await page.getByTestId('place-kind').selectOption('station');
    await page.mouse.click(rr[0], rr[1]);
    await page.getByTestId('place-panel').waitFor();
    await until('document.activeElement?.dataset?.testid === "name-on-map"');
    await page.keyboard.type('Gate Station');
    await page.keyboard.press('Enter');
    await until('s.world.all("star_place").some((x) => x.name === "Gate Station")');
    assert.equal((await places()).find((x) => x.name === 'Gate Station')!.star_id, r.id);
    await page.getByTestId('place-kind').selectOption('battle');
    const field = await openSpot(p.x - 4, p.y + 4);
    const fp = await h.toPage(at(field[0], field[1]));
    await page.mouse.click(fp[0], fp[1]);
    await until('s.world.all("star_place").some((x) => x.kind === "battle")');
    await page.getByTestId('place-name').fill('Battle of the Gap');
    await page.getByTestId('place-name').press('Enter');
    await page.getByTestId('place-opens').fill('2305'); await page.getByTestId('place-opens').press('Enter');
    await until('s.world.all("star_place").some((x) => x.kind === "battle" && x.opens !== "null" && x.name === "Battle of the Gap")');
    // Free text, written where it is clicked, curved.
    await blur();
    await page.keyboard.press('t');
    const words = await openSpot(q.x + 3, q.y - 4);
    const wp = await h.toPage(at(words[0], words[1]));
    await page.mouse.click(wp[0], wp[1]);
    await page.getByTestId('place-text').fill('THE DEEP');
    await blur();
    await until('s.world.all("star_place").some((x) => x.kind === "text" && x.data.includes("THE DEEP"))');
    await page.getByTestId('place-bend').fill('0.5');
    await blur();
    await until('s.world.all("star_place").some((x) => x.kind === "text" && JSON.parse(x.data).bend === 0.5)');
    // A nebula wrapped round three stars, then a hazard drawn by hand.
    await page.keyboard.press('e');
    await page.getByTestId('region-kind').selectOption('nebula');
    await page.getByTestId('region-wrap').click();
    for (const pt of [pp, qq, rr]) await page.mouse.click(pt[0], pt[1]);
    assert.match(await text('region-draft'), /3 stars chosen/);
    await page.keyboard.press('Enter');
    await until('s.world.all("star_region").length === 1');
    await page.getByTestId('region-panel').waitFor();
    await until('document.activeElement?.dataset?.testid === "name-on-map"');
    await page.keyboard.type('The Veil');
    await page.keyboard.press('Enter');
    await until('s.world.all("star_region").some((x) => x.name === "The Veil")');
    assert.deepEqual((await regions())[0].shape.stars!.sort(), [p.id, q.id, r.id].sort());
    await blur();
    await page.getByTestId('region-draw').click();
    await page.getByTestId('region-kind').selectOption('hazard');
    const hz = await openSpot(-8, -8, 4);
    for (const [dx, dy] of [[-2, -2], [2, -2], [0, 2]]) { const pt = await h.toPage(at(hz[0] + dx, hz[1] + dy)); await page.mouse.click(pt[0], pt[1]); }
    assert.match(await text('region-draft'), /3 points/);
    await page.keyboard.press('Enter');
    await until('s.world.all("star_region").length === 2');
    assert.equal((await regions())[1].shape.points!.length, 3);
    await blur();
    await page.keyboard.press('Escape');
    await page.keyboard.press('v');
    await page.getByTestId('list-places').click();
    assert.deepEqual([await page.getByTestId('place-row').count(), await page.getByTestId('region-row').count()], [3, 2]);
    await pointerAway();
    await h.screenshot('places-and-regions');
    // The legend and titles: a title of its own, the key, a scale bar, a compass and the date.
    await page.getByTestId('mode-style').click();
    await page.getByTestId('style-cat-legend').click();
    await page.getByTestId('legend-title-text').fill('The Reach');
    await page.getByTestId('legend-title-text').press('Enter');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.title === "The Reach"');
    let before = await checksum();
    for (const key of ['legend.key', 'legend.scale', 'legend.compass', 'legend.date']) {
      await page.getByTestId(`look-${key}`).check();
      await until(`JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["${key}"] === true`);
      before = await redrawn(before, `${key} is drawn`);
    }
    await h.screenshot('legend-and-titles');
    // Every trade lane at once: a wider line for the kind, not for plain lanes.
    await page.getByTestId('style-cat-routes').click();
    await page.getByTestId('style-route-kind').selectOption('trade');
    await page.getByTestId('look-lanes.width').fill('5');
    await blur();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.routeKinds?.trade?.["lanes.width"] === 5');
    // One route's own look, reached from its panel in Stars mode.
    await page.getByTestId('mode-stars').click();
    await page.getByTestId('list-routes').click();
    await page.getByTestId('route-row').filter({ hasText: 'The Gold Road' }).click();
    await page.getByTestId('route-style').click();
    await page.getByTestId('thing-look-panel').waitFor();
    assert.match(await text('thing-look-panel'), /The look of The Gold Road/);
    await page.getByTestId('look-lanes.dash').selectOption('dashed');
    await until(`JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.routes?.["${gold.id}"]?.["lanes.dash"] === "dashed"`);
    await page.getByTestId('mode-stars').click();
    await page.keyboard.press('Escape');
    await h.saved();
  });

  await h.step('The real stars as a template: exact, locked, yours to rename', async () => {
    await page.getByTestId('new-world').click();
    // (D482: "+ Map" opens the gallery; a star map with borders is the Star map family's first card.)
    await page.getByTestId('new-map-starmap').check();
    await page.getByTestId('new-map-starworld').check();
    await page.getByTestId('star-source-real').click();
    await page.getByTestId('new-world-name').fill('Local space');
    await page.getByTestId('create-world').click();
    await until('s.scene.stars.length > 900 && s.world.get("map_space", s.spaceId).name === "Local space"');
    await opensDeep();
    await startsDeep();
    await seeFlat();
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
    assert.ok(rows.length >= 2 && rows.every((r) => /\d+\.\d ly \(\d+\.\d on the flat map\)/.test(r)), rows.join(' | '));
    // A locked star does not move until it is unlocked.
    const before = await star('Sirius');
    await page.getByTestId('star-tool-move').click();
    await page.mouse.move(sirius[0], sirius[1]);
    await page.mouse.down();
    await page.mouse.move(sirius[0] + 30, sirius[1] + 10, { steps: 5 });
    await page.mouse.up();
    await page.locator('.toast.refusal', { hasText: 'locked' }).waitFor();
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

  await h.step('Territory mode: stars are claimed and the border draws itself round them', async () => {
    await page.getByTestId('mode-territory').click();
    assert.equal(await read('s.tool'), 'select');
    await page.getByTestId('when-setup').waitFor(); // (D512) the date is in the top bar only
    assert.match(await text('borders-summary'), /0 of 0 powers hold territory/);
    await newPower(UNION);
    await page.keyboard.press('1');
    assert.equal(await read('s.tool'), 'claim', 'a number key takes up the Claim tool for that power');
    assert.equal(await read('s.world.get("entity", s.paintValue).name'), UNION);
    // Closer in: the Sun and Vega both in view.
    const vega0 = await star('Vega');
    const mid = await h.toPage(at(vega0.x / 2, vega0.y / 2));
    await page.mouse.move(mid[0], mid[1]);
    for (let i = 0; i < 12 && (await h.toPage(at(10, 0)))[0] - (await h.toPage(at(0, 0)))[0] < 140; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(60); }
    const list = await stars();
    // A place 1.6 light-years from the Sun with nothing drawn near it, to read the colour of the ground.
    let spot: [number, number] = [-1.6, 0], far = -1;
    for (let a = 100; a <= 260; a += 10) {
      const x = 1.6 * Math.cos((a * Math.PI) / 180), y = 1.6 * Math.sin((a * Math.PI) / 180);
      const d = Math.min(...list.map((q) => Math.hypot(q.x - x, q.y - y)));
      if (d > far) { far = d; spot = [x, y]; }
    }
    await pointerAway();
    const spotAt = await h.toPage(at(...spot));
    const bare = await canvasColour(spotAt);
    const dark = Math.max(...bare);
    assert.ok(dark < 70, `empty space is dark (${dark})`);
    assert.equal(await ground(0, 0, '2200'), null, 'nobody holds anything yet');
    // One click on a star gives it to the power in hand; set up this way, it is theirs from the beginning.
    const sun = await where('Sun');
    await page.mouse.click(sun[0], sun[1]);
    await until('[...s.engine.claimState(s.layerId, s.time).stars.values()].filter((c) => c.owner).length === 1');
    assert.equal((await claim('Sun', '2200'))?.owner, UNION);
    assert.equal((await claim('Sun', '1000'))?.owner, UNION, 'set up, not dated');
    assert.equal(await read('s.world.all("event").length'), 1, 'setting up adds nothing to the timeline');
    // A lone star gets a circle of the map's reach: 4 light-years, and 1.2 times that for a major star like the Sun.
    assert.equal((await star('Sun')).rank, 1);
    assert.equal(await ground(0, 0, '2200'), UNION);
    assert.equal(await ground(spot[0] * 2.75, spot[1] * 2.75, '2200'), UNION, '4.4 light-years out is inside');
    assert.equal(await ground(spot[0] * 3.3, spot[1] * 3.3, '2200'), null, '5.3 light-years out is outside');
    await pointerAway();
    const tinted = await canvasColour(spotAt);
    assert.ok(Math.abs(tinted[0] - bare[0]) + Math.abs(tinted[1] - bare[1]) + Math.abs(tinted[2] - bare[2]) > 15, `the territory is coloured in (${bare} became ${tinted})`);
    assert.ok(await canvasLight(sun) > 200, 'the star still shows through it');
    assert.match(await text('power-facts'), /holds 1 star(?!s)/);
    assert.match(await text('power-facts'), /about 7\d square light-years/, 'a circle 4.8 light-years in radius');
    // The map's reach, typed as a number: every border follows at once.
    await page.keyboard.press('Escape');
    await page.getByTestId('borders-panel').waitFor();
    assert.match(await text('borders-summary'), /1 of 1 power holds territory/);
    await setNumber('map-reach-number', '5');
    await until('s.borderSettings.defaults.reach === 5');
    assert.equal(await ground(spot[0] * 3.3, spot[1] * 3.3, '2200'), UNION, 'with a reach of 5 (6 for the Sun), 5.3 light-years out is inside');
    // A slider tries its value on the map while it moves and saves it when let go.
    await page.getByTestId('map-roundness').press('ArrowRight');
    await until('s.borderSettings.defaults.roundness === 0.41 && s.borderPreview === null');
    await page.getByTestId('map-roundness').press('ArrowLeft');
    await until('s.borderSettings.defaults.roundness === 0.4 && s.borderPreview === null');
    await blur();
    // A sweep takes every star it passes.
    await page.getByTestId('claim-sweep').selectOption('45');
    const dog = await where('Dog Star'), procyon = await where('Procyon');
    await page.mouse.move(dog[0], dog[1]);
    await page.mouse.down();
    await page.mouse.move(procyon[0], procyon[1], { steps: 8 });
    await page.mouse.up();
    await until('[...s.engine.claimState(s.layerId, s.time).stars.values()].filter((c) => c.owner).length >= 3');
    assert.equal((await claim('Dog Star', '2200'))?.owner, UNION);
    assert.equal((await claim('Procyon', '2200'))?.owner, UNION);
    const held = await read<number>('[...s.engine.claimState(s.layerId, s.time).stars.values()].filter((c) => c.owner).length');
    assert.equal((await page.getByTestId('entity-row').filter({ hasText: UNION }).getByTestId('power-stars').textContent())?.trim(), `${held}`);
    await page.getByTestId('claim-sweep').selectOption('0');
    // Alt releases a star; undo gives it back.
    await page.keyboard.down('Alt');
    await page.mouse.click(procyon[0], procyon[1]);
    await page.keyboard.up('Alt');
    await until(`[...s.engine.claimState(s.layerId, s.time).stars.values()].filter((c) => c.owner).length === ${held - 1}`);
    assert.equal((await claim('Procyon', '2200'))?.owner, null);
    await page.getByTestId('undo').click();
    await until(`[...s.engine.claimState(s.layerId, s.time).stars.values()].filter((c) => c.owner).length === ${held}`);
    // A power's own reach, and back to the map's.
    await page.getByTestId('entity-row').filter({ hasText: UNION }).click();
    const area = async () => Number(/about ([\d,]+) square light-years/.exec(await text('power-facts'))![1].replace(/,/g, ''));
    const wide = await area();
    await setNumber('power-reach-number', '3');
    await until('Object.values(s.borderSettings.powers)[0]?.reach === 3');
    assert.ok(await area() < wide * 0.7, 'a shorter reach holds less ground');
    await page.getByTestId('power-reach-reset').click();
    await until('Object.values(s.borderSettings.powers)[0]?.reach === undefined');
    assert.equal(await area(), wide);
    // The star under the pointer says who holds it.
    await page.mouse.move(dog[0] + 1, dog[1] + 1);
    await page.getByTestId('star-tip').waitFor();
    assert.match(await text('star-tip'), new RegExp(`Held by\\s+${UNION}`));
    await h.saved();
    await h.screenshot('territory-claimed');
  });

  await h.step('Shaping a border: a handle, a treaty line, a neutral zone, an area drawn by hand', async () => {
    const dog = await star('Dog Star');
    const k = Math.hypot(dog.x, dog.y);
    // Out beyond the border, on the far side from Sirius: nobody's.
    const q: [number, number] = [(-dog.x / k) * 9.5, (-dog.y / k) * 9.5];
    assert.equal(await ground(q[0], q[1], '2200'), null);
    await page.keyboard.press('h');
    assert.equal(await read('s.tool'), 'handle');
    assert.equal(await read('s.world.get("entity", s.paintValue).name'), UNION);
    const qAt = await h.toPage(at(...q));
    await page.mouse.click(qAt[0], qAt[1]);
    await page.getByTestId('handle-panel').waitFor();
    assert.equal(await read('s.borderSettings.handles.length'), 1);
    assert.equal(await ground(q[0], q[1], '2200'), UNION, 'the handle pulls the border out to itself');
    assert.equal(await page.getByTestId('handle-row').count(), 1);
    // Dragged on the map, it moves; its size is a number; it can push instead; Delete removes it.
    await page.mouse.move(qAt[0], qAt[1]);
    await page.mouse.down();
    await page.mouse.move(qAt[0] - 30, qAt[1] + 12, { steps: 6 });
    await page.mouse.up();
    await until(`Math.abs(s.borderSettings.handles[0].x - ${q[0]}) > 0.5`);
    await setNumber('handle-radius-number', '2');
    await until('s.borderSettings.handles[0].radius === 2');
    await page.getByTestId('handle-kind-push').click();
    await until('s.borderSettings.handles[0].kind === "push"');
    await pointerAway();
    await page.keyboard.press('Delete');
    await until('s.borderSettings.handles.length === 0');
    await page.mouse.click(qAt[0], qAt[1]);
    await until('s.borderSettings.handles.length === 1');
    assert.equal(await ground(q[0], q[1], '2200'), UNION);
    // A treaty line: clicked point by point, finished with Enter, named.
    await page.keyboard.press('l');
    const line: Array<[number, number]> = [[q[0] * 1.5 - 4, q[1] * 1.5], [q[0] * 1.5, q[1] * 1.5 + 4], [q[0] * 1.5 + 4, q[1] * 1.5]];
    for (const p of line) { const pp = await h.toPage(at(...p)); await page.mouse.click(pp[0], pp[1]); await page.waitForTimeout(60); }
    assert.match(await text('treaty-draft'), /3 points/);
    await page.keyboard.press('Enter');
    await page.getByTestId('treaty-panel').waitFor();
    assert.equal(await read('s.borderSettings.lines[0].points.length'), 3);
    await page.getByTestId('treaty-name').fill('Armistice line');
    await page.getByTestId('treaty-name').press('Enter');
    await until('s.borderSettings.lines[0].name === "Armistice line"');
    assert.match((await page.getByTestId('treaty-row').textContent()) ?? '', /Armistice line/);
    // A neutral zone drawn inside the Union: nobody's ground, whatever stars are near.
    await page.getByTestId('new-zone').click();
    await page.getByTestId('zone-name').fill('Quarantine');
    await page.getByTestId('zone-name').press('Enter');
    await page.getByTestId('zone-panel').waitFor();
    assert.equal(await read('s.tool'), 'lasso');
    const sunAt = await h.toPage(at(0, 0));
    const ly = ((await h.toPage(at(10, 0)))[0] - sunAt[0]) / 10;
    const z: [number, number] = [(dog.x / k) * 4.25 - (dog.y / k) * 1.5, (dog.y / k) * 4.25 + (dog.x / k) * 1.5];
    assert.equal(await ground(z[0], z[1], '2200'), UNION);
    const zAt = await h.toPage(at(...z));
    await h.drawLasso(blob(zAt[0], zAt[1], ly * 1.1, ly * 1.1));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    // (D482) "Correct this period" changes the map from the date drawn on (the joined line's D32): the map is at 2316.
    await h.waitOwner(at(...z), '2320', 'Quarantine');
    assert.equal(await ground(z[0], z[1], '2320'), null, 'the Union\'s border keeps out of the zone');
    // An area drawn by hand for a power is part of its territory, stars or no stars.
    await page.keyboard.press('1');
    assert.equal(await read('s.tool'), 'lasso', 'a number key keeps the Territory brush in hand');
    const r: [number, number] = [(dog.y / k) * 15, (-dog.x / k) * 15];
    assert.equal(await ground(r[0], r[1], '2200'), null);
    const rAt = await h.toPage(at(...r));
    await h.drawLasso(blob(rAt[0], rAt[1], ly * 1.6, ly * 1.6));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.waitOwner(at(...r), '2320', UNION);
    assert.equal(await ground(r[0], r[1], '2320'), UNION);
    await h.saved();
    await h.screenshot('territory-shaped');
  });

  await h.step('Borders that change: a claim on a date, a conquest, occupied and disputed stars, an alliance', async () => {
    await newPower(LEAGUE);
    await page.keyboard.press('c');
    await page.keyboard.press('2');
    assert.equal(await read('s.world.get("entity", s.paintValue).name'), LEAGUE);
    // In 2350 the League settles Vega: a change on a date, kept together on the timeline.
    await setDate('2350');
    await page.getByTestId('when-change').click();
    const vega = await where('Vega');
    await page.mouse.click(vega[0], vega[1]);
    await until('s.world.all("event").some((e) => e.name.startsWith("Border changes"))');
    assert.equal((await claim('Vega', '2340'))?.owner, null);
    assert.equal((await claim('Vega', '2360'))?.owner, LEAGUE);
    const v = await star('Vega');
    assert.equal(await ground(v.x + 1, v.y + 1, '2340'), null);
    assert.equal(await ground(v.x + 1, v.y + 1, '2360'), LEAGUE);
    // "Only unclaimed" never takes a star from anyone.
    await page.getByTestId('claim-only-free').check();
    const sun = await where('Sun');
    await page.mouse.click(sun[0], sun[1]);
    await page.waitForTimeout(150);
    assert.equal((await claim('Sun', '2360'))?.owner, UNION);
    await page.getByTestId('claim-only-free').uncheck();
    // In 2380 the Union takes Vega.
    await setDate('2380');
    await page.keyboard.press('1');
    await page.mouse.click(vega[0], vega[1]);
    await until('s.world.all("event").filter((e) => e.name.startsWith("Border changes")).length === 2');
    assert.equal((await claim('Vega', '2370'))?.owner, LEAGUE);
    assert.equal((await claim('Vega', '2400'))?.owner, UNION);
    assert.equal(await ground(v.x + 1, v.y + 1, '2400'), UNION);
    // Right-click a star: occupied by the League from now on, still the Union's.
    const dog = await where('Dog Star');
    await page.mouse.click(dog[0], dog[1], { button: 'right' });
    await page.getByTestId('star-menu').waitFor();
    await page.getByTestId('menu-occupier').selectOption(await read<string>(`s.world.all("entity").find((e) => e.name === "${LEAGUE}").id`));
    await until('s.contextMenu === null');
    assert.deepEqual(await claim('Dog Star', '2400'), { owner: UNION, occupier: LEAGUE, rival: null, sphere: null });
    assert.equal((await claim('Dog Star', '2370'))?.occupier, null);
    // The Claim tool set to "Disputed": the League also claims Procyon.
    await page.getByTestId('claim-slot-rival').click();
    await page.keyboard.press('2');
    const procyon = await where('Procyon');
    await page.mouse.click(procyon[0], procyon[1]);
    await page.waitForFunction(() => (window as any).__mapmaker.claimOf('Procyon', '2400')?.rival !== null);
    assert.deepEqual(await claim('Procyon', '2400'), { owner: UNION, occupier: null, rival: LEAGUE, sphere: null });
    await page.getByTestId('claim-slot-owner').click();
    await page.getByTestId('when-setup').click();
    // The star's own panel tells its history; from there, one click to Stars mode.
    await page.keyboard.press('v');
    await page.mouse.click(vega[0], vega[1]);
    await page.getByTestId('point-panel').waitFor();
    assert.ok(await page.getByTestId('star-history-row').count() >= 2, 'Vega has changed hands twice');
    await h.screenshot('territory-2380');
    // The League's sphere of influence, and an alliance of the two.
    await page.getByTestId('entity-row').filter({ hasText: LEAGUE }).click();
    await openFolds();
    await setNumber('power-sphere-number', '8');
    await until('Object.values(s.borderSettings.powers).some((p) => p.sphere === 8)');
    await page.getByTestId('new-alliance').click();
    await page.getByTestId('alliance-panel').waitFor();
    for (const box of await page.getByTestId('alliance-member').all()) await box.check();
    await until('s.borderSettings.alliances[0].members.length === 2');
    // Found by name with Ctrl+K.
    await page.keyboard.press('Control+k');
    await page.getByTestId('palette-input').fill('armistice');
    await page.keyboard.press('Enter');
    await page.getByTestId('treaty-panel').waitFor();
    await page.keyboard.press('Escape');
    await page.mouse.click(vega[0], vega[1]);
    await page.getByTestId('point-open-star').click();
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-name').inputValue(), 'Vega');
    assert.match(await text('star-facts'), new RegExp(`Held by\\s+${UNION}`));
    await h.saved();
  });

  await h.step('History written by tools: a wave, its look and dates, running it again, a war front; play, ghost, gains, star count', async () => {
    await page.getByTestId('mode-territory').click();
    await setDate('2500');
    const events = () => read<number>('s.world.all("event").length');
    const held = (who: string, date: string) => read<number>(`(() => { const t = { day: Math.round((${date} - 1970) * 365.2425), ms: 0 }; const id = s.world.all("entity").find((e) => e.name === "${who}").id; return [...s.engine.claimState(s.layerId, t).stars.values()].filter((c) => c.owner === id).length; })()`);
    const before = await events(), had = await held(UNION, '2600');
    // From the Union's panel: it spreads out from the Sun.
    await page.getByTestId('entity-row').filter({ hasText: UNION }).click();
    await page.getByTestId('power-wave').click();
    await page.getByTestId('plan-panel').waitFor();
    assert.equal(await read('s.tool'), 'wave');
    assert.match(await text('plan-problem'), /Click the star/);
    await page.getByTestId('plan-accept').isDisabled();
    const sun = await where('Sun');
    await page.mouse.click(sun[0], sun[1]);
    await page.getByTestId('plan-summary').waitFor();
    await setNumber('plan-range-number', '9');
    await setNumber('plan-speed-number', '0.5');
    await until('s.planView && s.planView.plan.recipe.range === 9 && s.planView.plan.recipe.speed === 0.5');
    const planned = await read<{ n: number; first: string; last: string; firstDay: number; lastDay: number }>('({ n: s.planView.plan.order.length, first: s.scene.byId.get(s.planView.plan.order[0].star).name, last: s.scene.byId.get(s.planView.plan.order.at(-1).star).name, firstDay: s.planView.plan.order[0].at.day, lastDay: s.planView.plan.order.at(-1).at.day })');
    const yearOf = (day: number) => Math.floor(day / 365.2425 + 1970);
    assert.ok(planned.n >= 3, `several unclaimed stars lie within 9 light-years of the Sun (${planned.n})`);
    assert.match(await text('plan-summary'), new RegExp(`${UNION} expands from Sun.*${planned.n} stars change hands`));
    assert.equal(await events(), before, 'looking at it writes nothing');
    assert.equal((await claim(planned.first, '2600'))?.owner, null);
    await h.screenshot('wave-plan');
    // Play it: the date runs through the plan and comes back.
    await page.getByTestId('plan-play').click();
    await until('s.timePlaying');
    await page.waitForTimeout(700);
    assert.ok(await read<number>('s.time.day') > await read<number>('s.planView.plan.start.day'), 'the date is running');
    await page.getByTestId('plan-play').click();
    await until('!s.timePlaying && s.time.day === s.planView.plan.start.day');
    // Enter accepts: one event, however many stars.
    await blur();
    await page.keyboard.press('Enter');
    await until('s.gen === null && s.selection && s.selection.kind === "event"');
    assert.equal(await events(), before + 1);
    const waveId = await read<string>('s.selection.id');
    assert.equal(await read(`s.world.get("event", "${waveId}").name`), `${UNION} expands from Sun`);
    assert.equal((await claim(planned.last, '2499'))?.owner, null);
    assert.equal((await claim(planned.last, '2600'))?.owner, UNION);
    assert.equal(await held(UNION, '2600'), had + planned.n);
    // Each star on its own date: the nearest is taken while the furthest is still nobody's.
    assert.ok(planned.lastDay - planned.firstDay > 800, 'the wave takes years to cross');
    assert.equal((await claim(planned.first, String(yearOf(planned.firstDay) + 1)))?.owner, UNION);
    assert.equal((await claim(planned.last, String(yearOf(planned.lastDay) - 1)))?.owner, null);
    // The event: how its changes look, and the date of each star.
    await page.getByTestId('event-changes').waitFor();
    assert.equal(await page.getByTestId('star-date-row').count(), planned.n);
    await page.getByTestId('event-change-style').selectOption('bloom');
    await until(`JSON.parse(s.world.get("event", "${waveId}").presentation).change.style === "bloom"`);
    const firstDate = page.getByTestId('star-date').first();
    await firstDate.fill('2501');
    await firstDate.press('Enter');
    await page.waitForFunction(([n]) => (window as any).__mapmaker.claimOf(n, '2502')?.owner !== null, [planned.first] as const);
    assert.equal((await claim(planned.first, '2500'))?.owner, null);
    // Run the tool again with a wider range: the same event, written afresh.
    await page.getByTestId('event-rerun').click();
    await page.getByTestId('plan-panel').waitFor();
    assert.match(await text('plan-panel'), /running it again/);
    await setNumber('plan-range-number', '11');
    await until('s.planView.plan.recipe.range === 11');
    const more = await read<number>('s.planView.plan.order.length');
    assert.ok(more > planned.n, 'a wider wave takes more stars');
    await page.getByTestId('plan-accept').click();
    await until('s.gen === null');
    assert.equal(await events(), before + 1, 'no second event');
    assert.equal(await held(UNION, '2600'), had + more);
    assert.equal(await read(`JSON.parse(s.world.get("event", "${waveId}").presentation).change.style`), 'bloom', 'its look is kept');
    await h.screenshot('wave-written');

    // Ghost, gains and losses, star count; the history ribbon of one star.
    await setDate('2500');
    await page.getByTestId('time-ghost').click();
    await page.getByTestId('time-gains').click();
    await page.getByTestId('time-count').click();
    // (D510) Compared at once with the map before the last change.
    assert.match(await text('time-marked'), /Compared with\s*\d+ \w+ \d+/);
    assert.equal(await read('s.starCompare.at.day < s.time.day'), true);
    await setDate('2560');
    assert.deepEqual(await read('[s.starCompare.ghost, s.starCompare.gains, s.starCount, s.starCompare.at.day < s.time.day]'), [true, true, true, true]);
    await page.keyboard.press('v');
    const got = await where(planned.first);
    await page.mouse.click(got[0], got[1]);
    await page.getByTestId('point-panel').waitFor();
    await pointerAway();
    await h.screenshot('ghost-gains-count');
    await page.getByTestId('time-ghost').click();
    await page.getByTestId('time-gains').click();
    assert.equal(await page.getByTestId('time-marked').count(), 0);
    // Play the history from the timeline, and stop it.
    await setDate('2500');
    await page.getByTestId('time-rate').selectOption('20');
    await page.getByTestId('time-play').click();
    await until('s.timePlaying');
    await page.waitForFunction(() => (window as any).__mapmaker.store.time.day > Math.round((2503 - 1970) * 365.2425));
    await page.getByTestId('time-play').click();
    await until('!s.timePlaying');

    // A war front: the League attacks along an arrow, and the stars it passes fall in order.
    await setDate('2600');
    await page.keyboard.press('f');
    await page.keyboard.press('2');
    assert.deepEqual(await read('[s.tool, s.world.get("entity", s.paintValue).name]'), ['front', LEAGUE]);
    const vega = await star('Vega');
    const a = await h.toPage(at(vega.x * 1.2, vega.y * 1.2)), b = await h.toPage(at(-vega.x * 0.6, -vega.y * 0.6));
    await page.mouse.move(a[0], a[1]);
    await page.mouse.down();
    await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 });
    await page.mouse.move(b[0], b[1], { steps: 4 });
    await page.mouse.up();
    await page.getByTestId('plan-summary').waitFor();
    assert.match(await text('plan-summary'), new RegExp(`${LEAGUE} advances`));
    await page.getByTestId('plan-defender').selectOption(await read<string>(`s.world.all("entity").find((e) => e.name === "${UNION}").id`));
    await page.getByTestId('plan-occupy').check();
    await until('s.planView.plan.recipe.occupy && s.planView.plan.recipe.defender');
    const war = await read<{ n: number; first: string; start: number; end: number }>('({ n: s.planView.plan.order.length, first: s.scene.byId.get(s.planView.plan.order[0].star).name, start: s.planView.plan.start.day, end: s.planView.plan.end.day })');
    assert.ok(war.n >= 3 && war.end > war.start, `the arrow passes several of the Union's stars (${war.n})`);
    await h.screenshot('front-plan');
    await page.getByTestId('plan-accept').click();
    await until('s.gen === null');
    assert.equal(await events(), before + 2);
    const during = await claim(war.first, String(yearOf(war.end) - 1));
    assert.deepEqual([during?.owner, during?.occupier], [UNION, LEAGUE], 'occupied while the war lasts');
    const peace = await claim(war.first, String(yearOf(war.end) + 2));
    assert.deepEqual([peace?.owner, peace?.occupier], [LEAGUE, null], 'and the League\'s at the peace');
    assert.equal(await read('JSON.parse(s.world.get("event", s.selection.id).presentation).change.style'), 'front');
    await read(`s.setTime({ day: ${Math.round((war.start + war.end) / 2)}, ms: 0 })`);
    await pointerAway();
    await h.screenshot('front-mid-war');
    // A tool can be opened and put down again with Esc; nothing is written.
    await page.getByTestId('entity-row').filter({ hasText: LEAGUE }).click();
    await page.getByTestId('power-merge').click();
    await page.getByTestId('plan-panel').waitFor();
    await blur();
    await page.keyboard.press('Escape');
    await until('s.gen === null');
    assert.equal(await events(), before + 2);
    // A break-away: Shift+drag loops the stars round the Sun into it, and accepting founds the new power.
    await setDate('2700');
    const holder = (await claim('Sun', '2700'))!.owner!;
    await page.getByTestId('entity-row').filter({ hasText: holder }).click();
    await page.getByTestId('power-split').click();
    await page.getByTestId('plan-panel').waitFor();
    assert.match(await text('plan-problem'), /Give the new power a name/);
    const s0 = await where('Sun');
    await page.keyboard.down('Shift');
    await page.mouse.move(s0[0] - 70, s0[1] - 70);
    await page.mouse.down();
    for (const [dx, dy] of [[70, -70], [70, 70], [-70, 70], [-70, -60]]) await page.mouse.move(s0[0] + dx, s0[1] + dy, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await until('s.gen && s.gen.recipe.stars.length >= 1');
    const name = page.getByTestId('plan-name');
    await name.fill('Free Stars');
    await name.press('Enter');
    await page.getByTestId('plan-summary').waitFor();
    assert.match(await text('plan-summary'), new RegExp(`Free Stars breaks away from ${holder}`));
    const powersBefore = await read<number>('s.world.all("entity").filter((e) => e.type_id === "polity" || e.type_id === "faction").length');
    await page.getByTestId('plan-accept').click();
    await until('s.gen === null');
    assert.equal(await read<number>('s.world.all("entity").filter((e) => e.type_id === "polity" || e.type_id === "faction").length'), powersBefore + 1);
    assert.equal((await claim('Sun', '2701'))?.owner, 'Free Stars');
    assert.equal((await claim('Sun', '2699'))?.owner, holder);
    await page.keyboard.press('v');
    await h.saved();
  });

  await h.step('Style mode: categories, switches in their place, a setting changed and handed back; undo', async () => {
    await page.getByTestId('mode-style').click();
    await page.getByTestId('style-left').waitFor();
    assert.equal(await page.getByTestId('tool-rail').count(), 0, 'Style mode has no tools: nothing on the map is edited here');
    assert.equal(await text('theme-current'), 'Deep Field');
    assert.equal(await page.getByTestId('style-categories').locator('.row').count(), 10);
    assert.equal(await look(), null, 'a map nobody has styled stores no look');
    // (D6004) A part's way of being drawn is a setting, but one with a single choice is not shown.
    // (When a part gets its second drawing, name the part here.) (D6005) Space, stars and territory have Deep space's drawings. (D6015) Routes have the display's lines.
    const choosers: string[] = ['space', 'stars', 'territory', 'routes', 'frame'];
    for (const [cat, part, other] of [['background', 'space', 'background.colour'], ['stars', 'stars', 'stars.size'], ['territory', 'territory', 'territory.fill'], ['routes', 'routes', 'lanes.width'], ['legend', 'frame', 'legend.size']]) {
      await page.getByTestId(`style-cat-${cat}`).click();
      await page.getByTestId(`look-${other}`).first().waitFor();
      assert.equal(await page.getByTestId(`look-${part}.kind`).count(), choosers.includes(part) ? 1 : 0, `${part}: its chooser shows only when there is a choice`);
    }
    await page.getByTestId('home-view').click();
    await pointerAway();
    const all = await bright();
    await page.getByTestId('style-cat-names').click();
    await page.getByTestId('star-names-toggle').uncheck();
    await page.waitForTimeout(150);
    const dots = await bright();
    assert.ok(dots < all, 'without names the map is barer');
    await page.getByTestId('style-cat-stars').click();
    await page.getByTestId('star-faintest').selectOption('6');
    await page.waitForTimeout(150);
    const few = await bright();
    assert.ok(few < dots * 0.8, `hiding the faint stars leaves fewer on the map (${few} against ${dots})`);
    assert.ok(await canvasLight(await where('Dog Star')) > 200, 'Sirius is still shown');
    await page.getByTestId('style-cat-names').click();
    await page.getByTestId('star-names-toggle').check();
    await page.getByTestId('style-cat-depth').click();
    await page.getByTestId('star-heights-toggle').check();
    await page.waitForTimeout(150);
    assert.ok(await bright() > few, 'names and heights are written again');
    await h.screenshot('bright-stars-with-heights');
    // The map cannot be made smaller than its furthest star; it can be made larger.
    await page.getByTestId('style-cat-grid').click();
    await page.getByTestId('style-radius-link').click();
    await page.getByTestId('star-radius').fill('20');
    await page.getByTestId('star-radius').press('Enter');
    await page.locator('.toast.refusal').last().waitFor();
    assert.equal((await settings()).radiusLy, 50);
    await page.getByTestId('star-radius').fill('80');
    await page.getByTestId('star-radius').press('Enter');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.radiusLy === 80');
    for (let i = 0; i < 5; i++) { await page.getByTestId('undo').click(); await page.waitForTimeout(80); }
    await pointerAway();
    assert.equal(await bright(), all, 'undo brings every star and name back, exactly as it was');
    assert.equal((await settings()).radiusLy, 50);
    assert.equal((await claim('Vega', '2400'))?.owner, UNION, 'the territory was not undone');
    await page.getByTestId('mode-style').click();
    // A setting of the look: changed for this map, marked as changed, and handed back to the theme.
    await page.getByTestId('style-cat-territory').click();
    assert.equal(await page.getByTestId('look-territory.fill-reset').count(), 0, 'a value that comes from the theme has nothing to hand back');
    await page.getByTestId('look-territory.fill').press('ArrowRight');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["territory.fill"] === 0.16');
    assert.match((await page.getByTestId('look-territory.fill-row').getAttribute('class')) ?? '', /own/);
    assert.match(await text('theme-changes'), /One setting changed/);
    await page.getByTestId('look-territory.fill-reset').click();
    await until('!JSON.parse(s.world.get("map_space", s.spaceId).settings).look');
    assert.equal(await page.getByTestId('theme-changes').count(), 0);
    // Seldom-used settings wait behind "More".
    assert.equal(await page.getByTestId('look-territory.nameSpacing').count(), 0);
    await page.getByTestId('style-more').click();
    await page.getByTestId('look-territory.nameSpacing').waitFor();
    await page.getByTestId('style-more').click();
    // Names on territories and rings round held stars are switches of the Territory category.
    // (Counting bright pixels would not do here: with a territory's name gone, star names it had crowded out come back.)
    await pointerAway();
    const named = await checksum();
    await page.getByTestId('look-names').uncheck();
    await until('s.borderSettings.names === false');
    await pointerAway();
    const unnamed = await redrawn(named, 'taking the names off territories changes the picture');
    await page.getByTestId('look-rings').uncheck();
    await until('s.borderSettings.rings === false');
    await pointerAway();
    await redrawn(unnamed, 'taking the rings off held stars changes the picture');
    for (let i = 0; i < 4; i++) { await page.getByTestId('undo').click(); await page.waitForTimeout(80); }
    await until('s.borderSettings.names && s.borderSettings.rings');
    assert.equal(await look(), null);
    await pointerAway();
    for (let i = 0; i < 40 && (await bright()) !== all; i++) await page.waitForTimeout(75);
    assert.equal(await bright(), all, 'and the picture is exactly what it was');
    await h.saved();
  });

  await h.step('Themes: a gallery drawn from this map, a theme of one\'s own, theme files', async () => {
    await setDate('2380');
    await page.getByTestId('theme-change').click();
    await page.getByTestId('theme-gallery').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('canvas.theme-picture[data-drawn]').length >= 12 && document.querySelectorAll('canvas.theme-picture[data-drawn]').length === document.querySelectorAll('canvas.theme-picture').length, undefined, { timeout: 60000 });
    // (D6005) The template under its heading, the ten looks there always were under theirs.
    assert.deepEqual(await page.locator('[data-testid^="theme-family-"]').allTextContents(), ['Templates', 'Classic looks']);
    // Each picture is this map in that theme: pale themes pale, dark themes dark, no two alike.
    const pictures = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLCanvasElement>('canvas.theme-picture')].map((c) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let light = 0, sum = 0;
      for (let i = 0; i < d.length; i += 4) { light += Math.max(d[i], d[i + 1], d[i + 2]); sum = (sum * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) % 1000000007; }
      return [c.dataset.drawn!, { light: light / (d.length / 4), sum }];
    })));
    assert.ok(Object.keys(pictures).length >= 12);   // (the ten classic looks and the templates: more follow)
    for (const id of ['atlas-plate', 'atlas', 'old-chart', 'print']) assert.ok(pictures[id].light > 170, `${id} is a pale picture (${pictures[id].light.toFixed(0)})`);
    for (const id of ['deep-space', 'deep-field', 'holo-table', 'command', 'night-sky', 'ember', 'flat']) assert.ok(pictures[id].light < 100, `${id} is a dark picture (${pictures[id].light.toFixed(0)})`);
    assert.equal(new Set(Object.values(pictures).map((p) => p.sum)).size, Object.keys(pictures).length, 'no two themes draw the same picture');
    await h.screenshot('theme-gallery');
    await page.getByTestId('theme-use-old-chart').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.theme === "old-chart"');
    await page.getByTestId('theme-gallery-done').click();
    await pointerAway();
    assert.equal(await text('theme-current'), 'Old Chart');
    assert.ok(await meanLight() > 170, 'the map itself is now drawn on parchment');
    assert.match((await page.locator('.scalebar').getAttribute('class')) ?? '', /on-paper/, 'the scale bar turns dark over a pale map');
    const chart = await checksum();
    await h.screenshot('old-chart');
    // One step to undo, and the same look always draws the same picture.
    await page.getByTestId('undo').click();
    await until('!JSON.parse(s.world.get("map_space", s.spaceId).settings).look');
    await page.waitForTimeout(200);
    assert.ok(await meanLight() < 100);
    await page.getByTestId('redo').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.theme === "old-chart"');
    await page.waitForTimeout(300);
    assert.equal(await checksum(), chart, 'the same look draws the same picture, pixel for pixel');
    // Changed a little, then kept as a theme of the project's own.
    await page.getByTestId('style-cat-territory').click();
    await page.getByTestId('look-territory.line').selectOption('dashed');
    await page.getByTestId('look-territory.pattern').selectOption('dots');
    await until('Object.keys(JSON.parse(s.world.get("map_space", s.spaceId).settings).look.set).length === 2');
    assert.match(await text('theme-changes'), /2 settings changed/);
    await page.waitForTimeout(200);
    const mine = await checksum();
    assert.notEqual(mine, chart);
    await page.getByTestId('theme-save').click();
    await page.getByTestId('theme-save-name').fill('Court maps');
    await page.getByTestId('theme-save-ok').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look.theme.startsWith("theme_")');
    assert.equal(await text('theme-current'), 'Court maps');
    const own = (await look())!;
    assert.equal(own.set, undefined, 'the changes are now part of the theme');
    assert.equal(own.themes.length, 1);
    await pointerAway();
    await page.waitForTimeout(200);
    assert.equal(await checksum(), mine, 'the map looks exactly as it did before it was saved as a theme');
    // To a file, and back in from the file.
    await page.getByTestId('theme-change').click();
    await page.getByTestId(`theme-${own.theme}`).waitFor();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId(`theme-file-${own.theme}`).click()]);
    assert.equal(download.suggestedFilename(), 'Court maps.mapmaker-theme');
    const file = join(h.out, 'Court maps.mapmaker-theme');
    await download.saveAs(file);
    const stored = JSON.parse(readFileSync(file, 'utf8'));
    assert.deepEqual([stored.kind, stored.name, stored.values['territory.line'], stored.values['territory.pattern'], stored.values['names.font']], ['star-map-theme', 'Court maps', 'dashed', 'dots', 'cormorant']);
    await page.getByTestId('theme-file-input').setInputFiles(file);
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look.themes.length === 2');
    const second = (await look())!.themes[1];
    assert.equal(second.name, 'Court maps 2', 'two themes never share a name');
    await page.getByTestId(`theme-picture-${second.id}`).waitFor();
    assert.equal((await look())!.theme, own.theme, 'adding a theme does not change the map');
    // A theme in use cannot be deleted; one that is not, can.
    await page.getByTestId(`theme-delete-${own.theme}`).click();
    await page.locator('.window-complaint', { hasText: 'in use by the map "Local space"' }).waitFor();
    await page.getByTestId(`theme-delete-${second.id}`).click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look.themes.length === 1');
    // A file that is not a theme is refused in plain words.
    await page.getByTestId('theme-file-input').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
    await page.locator('.toast.error', { hasText: 'not a star-map theme file' }).waitFor();
    await page.getByTestId('theme-gallery-done').click();
    await h.saved();
  });

  await h.step('Looks of their own: one star, a copied look, one power, capitals, a palette for the powers', async () => {
    const lk = () => look().then((l) => l!);
    // A star clicked in Style mode opens its own look.
    const vega = await star('Vega'), altair = await star('Altair');
    await page.mouse.click(...(await where('Vega')));
    await page.getByTestId('star-look-panel').waitFor();
    assert.match(await text('star-look-panel'), /The look of Vega/);
    await page.getByTestId('look-star.symbol').selectOption('diamond');
    await until(`JSON.parse(s.world.get("map_space", s.spaceId).settings).look.stars?.["${vega.id}"]?.["star.symbol"] === "diamond"`);
    await page.getByTestId('look-name.show').selectOption('always');
    await until(`JSON.parse(s.world.get("map_space", s.spaceId).settings).look.stars["${vega.id}"]["name.show"] === "always"`);
    assert.equal(await page.getByTestId('own-look-row').count(), 1, 'what has a look of its own is listed on the left');
    await page.getByTestId('look-copy').click();
    await page.mouse.click(...(await where('Altair')));
    await until(`s.selection?.kind === "stars" && s.selection.ids[0] === "${altair.id}"`);
    await page.getByTestId('look-paste').click();
    await until(`JSON.parse(s.world.get("map_space", s.spaceId).settings).look.stars["${altair.id}"]?.["star.symbol"] === "diamond"`);
    assert.equal(await page.getByTestId('own-look-row').count(), 2);
    await page.getByTestId('look-clear').click();
    await until(`!JSON.parse(s.world.get("map_space", s.spaceId).settings).look.stars["${altair.id}"]`);
    // A territory clicked in Style mode opens its power's own look.
    const list = await stars();
    let spot: [number, number] | null = null;
    for (let r = 1.6; r <= 9 && !spot; r += 0.4) for (let a = 0; a < 16 && !spot; a++) {
      const x = r * Math.cos((a * Math.PI) / 8), y = r * Math.sin((a * Math.PI) / 8);
      if (list.every((st) => Math.hypot(st.x - x, st.y - y) > 1.7) && (await ground(x, y, '2380')) === UNION) spot = [x, y];
    }
    assert.ok(spot, 'there is open ground in the Union to click on');
    await page.mouse.click(...(await h.toPage(at(spot[0], spot[1]))));
    await page.getByTestId('power-look-panel').waitFor();
    assert.match(await text('power-look-panel'), new RegExp(`The look of ${UNION}`));
    const union = await read<string>('s.selection.id');
    await page.getByTestId('look-territory.pattern').selectOption('hatch');
    await page.getByTestId('look-territory.line').selectOption('double');
    await until(`JSON.parse(s.world.get("map_space", s.spaceId).settings).look.powers?.["${union}"]?.["territory.line"] === "double"`);
    assert.deepEqual((await lk()).powers[union], { 'territory.pattern': 'hatch', 'territory.line': 'double' });
    await h.screenshot('power-look');
    await page.getByTestId('style-back').click();
    await page.getByTestId('style-panel').waitFor();
    // Capitals, as a kind.
    await page.getByTestId('style-cat-stars').click();
    await page.getByTestId('style-kind-capital').click();
    await page.getByTestId('look-star.symbol').selectOption('double');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look.kinds?.capital?.["star.symbol"] === "double"');
    await page.getByTestId('style-kind-all').click();
    // A palette dealt to the powers is one step; so is its undo.
    await page.getByTestId('style-cat-territory').click();
    const colours = () => read<string[]>('s.world.all("entity").filter((e) => e.type_id === "polity" || e.type_id === "faction").sort((a, b) => a.name.localeCompare(b.name)).map((e) => e.color)');
    const before = await colours();
    await page.getByTestId('palette-pick').selectOption('clear');
    await page.getByTestId('palette-apply').click();
    await until('s.world.all("entity").some((e) => e.color === "#0072b2")');
    const dealt = await colours();
    assert.ok(dealt.includes('#0072b2') && dealt.includes('#e69f00'));
    await page.getByTestId('undo').click();
    await until('!s.world.all("entity").some((e) => e.color === "#0072b2")');
    assert.deepEqual(await colours(), before);
    await h.screenshot('style-mode');
    await h.saved();
  });

  await h.step('Depth: the flat map or 3D, pointing at a raised star, turning, moving and flying through space, the side strip, stalks, tint, the layer and a slice for borders', async () => {
    const deg = Math.PI / 180;
    const cam = () => read<{ rotation: number; tilt: number }>('({ rotation: s.camera.rotation, tilt: s.camera.tilt ?? 0 })');
    const cfg = () => read<{ depthFor: string; slab?: string; slabHeight?: number; slabReach?: number; slice?: boolean }>('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars');
    const starAt = (name: string) => h.hook<Pt>('starNameToPage', name);
    await page.getByTestId('mode-stars').click();
    await page.keyboard.press('Escape');
    await page.getByTestId('home-view').click();
    await pointerAway();
    // Seen from above every star is drawn at its place on the map, and nothing about depth is switched on.
    const vega = await star('Vega');
    assert.ok(vega.height > 5, `Vega lies well above the map's plane (${vega.height.toFixed(1)} light-years)`);
    const flat = await h.toPage([vega.lon, vega.lat]);
    const seenFromAbove = await starAt('Vega');
    assert.ok(Math.hypot(seenFromAbove[0] - flat[0], seenFromAbove[1] - flat[1]) < 0.01);
    assert.equal(await page.getByTestId('side-strip').count(), 0, 'the side strip is off to begin with');
    assert.match((await page.getByTestId('view-map').getAttribute('class')) ?? '', /on/);
    const o0 = await h.toPage(at(0, 0)), e0 = await h.toPage(at(10, 0)), n0 = await h.toPage(at(0, 10));
    const pxPerLy = (e0[0] - o0[0]) / 10;
    assert.ok(Math.abs((o0[1] - n0[1]) / 10 - pxPerLy) < 0.01, 'seen from above the map has one scale in every direction');
    const topPicture = await checksum();

    // 3D (D6000): the map lies in space, seen in perspective, and each star stands at its real height.
    await page.getByTestId('view-3d').click();
    await until('s.camera.tilt === 55 && s.camera.eye > 0');
    await redrawn(topPicture, 'the map is seen in 3D');
    assert.match((await page.getByTestId('view-3d').getAttribute('class')) ?? '', /on/);
    const o = await h.toPage(at(0, 0)), e = await h.toPage(at(10, 0)), n = await h.toPage(at(0, 10)), near = await h.toPage(at(0, -10));
    assert.ok(Math.abs((e[0] - o[0]) / 10 - pxPerLy) < 0.01, 'at the point looked at the scale is unchanged');
    const back10 = (o[1] - n[1]) / 10, front10 = (near[1] - o[1]) / 10, flatly = pxPerLy * Math.cos(55 * deg);
    assert.ok(back10 < flatly && front10 > flatly, `what is farther looks smaller (${back10.toFixed(2)}, ${flatly.toFixed(2)}, ${front10.toFixed(2)})`);
    const foot = await h.toPage([vega.lon, vega.lat]);
    const up = await starAt('Vega');
    assert.ok(foot[1] - up[1] > vega.height * pxPerLy * Math.sin(55 * deg) * 0.8, `Vega stands ${vega.height.toFixed(1)} light-years above the map`);
    const sirius = await star('Dog Star');
    const below = await starAt('Dog Star'), under = await h.toPage([sirius.lon, sirius.lat]);
    assert.ok(sirius.height < 0 && below[1] > under[1], 'a star below the plane hangs under the map');
    // The place on the map under a point of the screen is still found exactly.
    const back = await h.toLL(foot);
    assert.ok(Math.hypot(back[0] - vega.lon, back[1] - vega.lat) < 1e-6);
    // A raised star is pointed at, and selected, where it is drawn.
    await page.mouse.move(up[0], up[1]);
    await page.getByTestId('star-tip').waitFor();
    assert.match(await text('star-tip'), /Vega/);
    await page.mouse.click(up[0], up[1]);
    await until(`s.starIds.length === 1 && s.starIds[0] === "${vega.id}"`);
    await pointerAway();
    await h.screenshot('view-3d');

    // In 3D the mouse does as on the map of the stars around the Sun: a drag turns, a right-drag moves, a middle-drag flies, the wheel zooms.
    const { cx, cy } = await h.centre();
    const drag = async (dx: number, dy: number, button: 'left' | 'right' | 'middle') => {
      await page.mouse.move(cx + 200, cy + 100);
      await page.mouse.down({ button });
      await page.mouse.move(cx + 200 + dx, cy + 100 + dy, { steps: 5 });
      await page.mouse.up({ button });
    };
    type Cam3 = { lon: number; lat: number; height: number; zoom: number };
    const at3 = () => read<Cam3>('({ lon: s.camera.lon, lat: s.camera.lat, height: s.camera.height ?? 0, zoom: s.camera.zoom })');
    await drag(-80, 30, 'left');
    const turned = await cam();
    assert.ok(Math.abs(turned.rotation - 28) < 0.01 && Math.abs(turned.tilt - 44.5) < 0.01, `turned 28° and stood up to 44.5° (${turned.rotation}, ${turned.tilt})`);
    await drag(0, -200, 'left');
    assert.ok((await cam()).tilt > 100, 'the map is seen from below too');
    await drag(0, 200, 'left');
    const s0 = await starAt('Vega'), c0 = await at3();
    await drag(60, 40, 'right');
    const s1 = await starAt('Vega'), c1 = await at3();
    assert.ok(Math.abs(s1[0] - s0[0] - 60) < 12 && Math.abs(s1[1] - s0[1] - 40) < 12 && c1.zoom === c0.zoom, `the picture follows the hand (${s1[0] - s0[0]}, ${s1[1] - s0[1]})`);
    assert.equal(await page.getByTestId('star-menu').count(), 0, 'a drag opens no menu');
    await drag(0, -60, 'middle');
    const c2 = await at3();
    assert.ok(c2.zoom === c0.zoom && Math.hypot(c2.lon - c1.lon, c2.lat - c1.lat) > 0.1 && c2.height < c1.height, 'flown into the map, forward and down');
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, -200);
    await until(`s.camera.zoom > ${c0.zoom + 0.3}`);
    const c3 = await at3();
    assert.ok(Math.abs(c3.lon - c2.lon) < 1e-9 && Math.abs(c3.height - c2.height) < 1e-9, 'the wheel zooms about the middle');
    await page.getByTestId('home-view').click();
    await until('s.camera.tilt === 55 && s.camera.rotation === 0 && !s.camera.height && s.camera.eye > 0');
    await drag(-80, 30, 'left');
    const upTurned = await starAt('Vega'), footTurned = await h.toPage([vega.lon, vega.lat]);
    assert.ok(upTurned[1] < footTurned[1], 'however the map is turned, a star above it stands over it');
    await page.mouse.move(upTurned[0], upTurned[1]);
    await page.getByTestId('star-tip').waitFor();
    assert.match(await text('star-tip'), /Vega/);
    await pointerAway();
    await h.screenshot('turned-3d');
    // (D6001) The camera is moved by hand alone: no Tilt and Turn sliders by the map.
    assert.equal(await page.getByTestId('hud-depth').locator('input, select').count(), 0);
    // An area is drawn by hand in 3D as on the flat map, from above and from below.
    await page.getByTestId('mode-territory').click();
    await page.keyboard.press('b');
    await until('s.tool === "lasso"');
    const day = await page.getByTestId('current-date').inputValue();
    const who = await read<string>('s.world.get("entity", s.paintValue).name');
    for (const under of [false, true]) {
      if (under) {
        await page.keyboard.down('Alt'); await drag(0, -230, 'right'); await page.keyboard.up('Alt');
        assert.ok((await cam()).tilt > 100, 'Alt and the right button turn the map with any tool in hand');
      }
      const inside = await h.toLL([cx + 30, cy + 20]);
      const beside = await Promise.all([[-90, 20], [150, 20], [30, -80], [30, 120]].map(([x, y]) => h.toLL([cx + x, cy + y])));
      const had = await Promise.all(beside.map((q) => h.ownerAt(q, day))), before = await h.ownerAt(inside, day);
      assert.notEqual(before, who, 'nobody drew there yet');
      await h.drawLasso(blob(cx + 30, cy + 20, 60, 40));
      await page.getByTestId('choice-correct').click();
      await page.getByTestId('confirm-edit').click();
      await h.waitOwner(inside, day, who);
      assert.deepEqual(await Promise.all(beside.map((q) => h.ownerAt(q, day))), had, `only what is inside the line is drawn (${under ? 'from below' : 'from above'})`);
      await h.screenshot(under ? 'drawn-3d-below' : 'drawn-3d');
      await page.keyboard.press('Control+z');
      await h.waitOwner(inside, day, before);
    }
    await page.keyboard.press('v');
    await page.getByTestId('mode-stars').click();
    await page.getByTestId('home-view').click();
    await until('s.camera.tilt === 55 && s.camera.rotation === 0');

    // The side strip: the same stars from the side, under the map and linked to it.
    const fullHeight = (await page.getByTestId('map-canvas').boundingBox())!.height;
    await page.getByTestId('side-strip-toggle').click();
    await page.getByTestId('side-strip').waitFor();
    const mapBox = (await page.getByTestId('map-canvas').boundingBox())!, stripBox = (await page.getByTestId('side-strip').boundingBox())!;
    assert.ok(Math.abs(fullHeight - mapBox.height - stripBox.height) < 1.5 && Math.abs(stripBox.y - (mapBox.y + mapBox.height)) < 1.5, 'the strip takes its room from the bottom of the map');
    type Dot = { name: string; x: number; y: number };
    const dots = () => h.hook<Dot[]>('sideStripDots');
    const d0 = await dots();
    assert.equal(d0.length, Number(await page.getByTestId('side-strip').getAttribute('data-stars')));
    assert.ok(d0.length > 5, `the strip shows the stars in view (${d0.length})`);
    const middle = stripBox.y + stripBox.height / 2;
    const vegaNow = await starAt('Vega'), vegaDot = d0.find((d) => d.name === 'Vega')!;
    assert.ok(vegaDot && Math.abs(vegaDot.x - vegaNow[0]) < 0.5 && vegaDot.y < middle - 3, 'Vega is straight below itself, above the line of the map');
    const siriusDot = d0.find((d) => d.name === 'Dog Star')!;
    assert.ok(siriusDot && siriusDot.y > middle, 'Sirius is below the line');
    // Pointing at a star in the strip rings it on the map; a click selects it.
    const alone = d0.filter((d) => d0.every((q) => q === d || Math.hypot(q.x - d.x, q.y - d.y) > 14)).sort((a, b) => a.y - b.y)[0];
    assert.ok(alone, 'a star stands clear of the others in the strip');
    await pointerAway();
    const unringed = await checksum();
    await page.mouse.move(alone.x, alone.y);
    await redrawn(unringed, 'the star pointed at in the strip is ringed on the map');
    await page.mouse.click(alone.x, alone.y);
    const picked = await star(alone.name);
    await until(`s.starIds.length === 1 && s.starIds[0] === "${picked.id}"`);
    await h.screenshot('side-strip');

    // Stalks for chosen stars only; depth tint.
    await page.getByTestId('mode-style').click();
    await page.getByTestId('style-cat-depth').click();
    await pointerAway();
    const everyStalk = await checksum();
    await page.getByTestId('star-depth-for').selectOption('ranked');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.depthFor === "ranked"');
    const fewStalks = await redrawn(everyStalk, 'stalks are drawn for major stars and capitals only');
    assert.equal((await look())?.set?.['depth.tint'], undefined, 'depth tint is off until asked for');
    await page.getByTestId('look-depth.tint').fill('0.8');
    await blur();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["depth.tint"] === 0.8');
    await redrawn(fewStalks, 'stars above the map are drawn brighter, stars below dimmer');
    await h.screenshot('tilt-stalks-and-tint');

    // The layer: a slice of space round a height, which can thin the map down to the stars in it.
    const all = (await stars()).filter((x) => x.visibility !== 2);
    assert.ok(((await cfg()).slab ?? 'off') === 'off' && !(await cfg()).slice, 'the layer and the slice are off until asked for');
    await page.getByTestId('star-slab').selectOption('faint');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slab === "faint"');
    await setNumber('star-slab-reach', '4');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slabReach === 4');
    const inLayer = all.filter((x) => Math.abs(x.height) <= 4).length;
    assert.ok(inLayer > 0 && inLayer < all.length);
    assert.match(await text('star-slab-count'), new RegExp(`^${inLayer} of ${all.length} stars lie in the layer`));
    assert.ok((await dots()).some((d) => d.name === 'Vega'), 'dimmed, a star outside the layer is still on the map');
    await page.getByTestId('star-slab').selectOption('hide');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slab === "hide"');
    const d1 = await dots();
    const heightOf = new Map(all.map((x) => [x.name, x.height]));
    assert.ok(d1.length > 0 && d1.length < d0.length && d1.every((d) => Math.abs(heightOf.get(d.name)!) <= 4 + 1e-9), 'left out: only the stars of the layer are on the map');
    assert.ok(!d1.some((d) => d.name === 'Vega'));
    // The slider moves the layer up and down through space.
    await page.getByTestId('star-slab-height-slider').press('ArrowRight');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slabHeight === 0.5');
    await setNumber('star-slab-height', '8');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slabHeight === 8');
    assert.ok((await dots()).some((d) => d.name === 'Vega'), 'moved up to Vega\'s height, the layer shows Vega');
    await h.screenshot('layer');
    await setNumber('star-slab-height', '0');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slabHeight === 0');
    await page.getByTestId('star-slab').selectOption('off');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slab === "off"');

    // A slice for the borders: only held stars in the layer claim space. Every star stays held.
    const held: Array<{ name: string; x: number; y: number; height: number; owner: string; ground: string | null | undefined }> = [];
    for (const x of all) {
      const c = await claim(x.name, '2400');
      if (c?.owner) held.push({ name: x.name, x: x.x, y: x.y, height: x.height, owner: c.owner, ground: await ground(x.x, x.y, '2400') });
    }
    const outside = held.filter((x) => Math.abs(x.height) > 4 && x.ground === x.owner), inside = held.filter((x) => Math.abs(x.height) <= 4 && x.ground === x.owner);
    assert.ok(outside.length > 0 && inside.length > 0, `some held stars lie in the layer and some outside it (${inside.length} in, ${outside.length} out)`);
    await page.getByTestId('star-slice-toggle').check();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slice === true');
    let lost = 0;
    for (const x of outside) {
      if ((await ground(x.x, x.y, '2400')) !== x.owner) lost++;
      assert.equal((await claim(x.name, '2400'))?.owner, x.owner, `${x.name} is still held`);
    }
    assert.ok(lost > 0, `held stars outside the layer no longer claim the space round them (${lost} of ${outside.length})`);
    for (const x of inside) assert.equal(await ground(x.x, x.y, '2400'), x.owner, `${x.name}, in the layer, keeps its ground`);
    await h.screenshot('slice');
    await page.getByTestId('undo').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.slice !== true');
    for (const x of outside) assert.equal(await ground(x.x, x.y, '2400'), x.owner, 'undo gives the ground back');

    // Back to the top view, with the strip put away: the map is as it was.
    await page.getByTestId('look-depth.tint-reset').click();
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).look?.set?.["depth.tint"] === undefined');
    await page.getByTestId('side-strip-toggle').click();
    await page.getByTestId('side-strip').waitFor({ state: 'detached' });
    await page.getByTestId('view-map').click();
    await until('!s.camera.tilt && !s.camera.eye');
    // Dragged with the middle button the flat map leans back into 3D; stood up again it is flat.
    await drag(0, -100, 'middle');
    await until('Math.abs(s.camera.tilt - 35) < 0.01 && s.camera.eye > 0');
    await drag(0, 120, 'middle');
    assert.ok((await cam()).tilt > 34.9, 'in 3D the middle button flies');
    await page.getByTestId('view-map').click();
    await until('!s.camera.tilt && !s.camera.eye');
    await page.getByTestId('home-view').click();
    await h.saved();
  });

  await h.step('Shots mode: a shot of the star map exports stars and names as their own passes', async () => {
    // A route, a station and a region on this map, so that their passes have something in them.
    await page.getByTestId('mode-stars').click();
    await page.keyboard.press('Escape');
    const vg = await star('Vega');
    const vp = await h.toPage([vg.lon, vg.lat]);
    assert.ok(await onMap(vp), 'Vega is on the map');
    let next: StarInfo | null = null;
    for (const x of (await stars()).filter((o) => o.id !== vg.id && o.visibility === 0).sort((m1, m2) => Math.hypot(m1.x - vg.x, m1.y - vg.y) - Math.hypot(m2.x - vg.x, m2.y - vg.y))) {
      const xp = await h.toPage([x.lon, x.lat]);
      if (await onMap(xp) && Math.hypot(xp[0] - vp[0], xp[1] - vp[1]) > 30) { next = x; break; }
    }
    assert.ok(next, 'a star near Vega is on the map too');
    const np = await h.toPage([next.lon, next.lat]);
    await page.mouse.click(vp[0], vp[1], { button: 'right' });
    await page.getByTestId('menu-route').click();
    await page.mouse.click(np[0], np[1]);
    await page.keyboard.press('Enter');
    await until('s.world.all("star_route").some((r) => r.space_id === s.spaceId)');
    await page.mouse.click(np[0], np[1], { button: 'right' });
    await page.getByTestId('menu-place').click();
    await until('s.world.all("star_place").some((r) => r.space_id === s.spaceId)');
    await blur();
    await page.keyboard.press('v');
    await page.mouse.click(vp[0], vp[1]);
    await ctrlClick(np);
    await page.mouse.click(vp[0], vp[1], { button: 'right' });
    await page.getByTestId('menu-wrap').click();
    await until('s.world.all("star_region").some((r) => r.space_id === s.spaceId)');
    await blur();
    await page.keyboard.press('Escape');
    // A title, so the legend pass has its title block.
    await page.getByTestId('map-title-link').click();
    await page.getByTestId('legend-title-text').fill('The Near Stars');
    await page.getByTestId('legend-title-text').press('Enter');
    await until('JSON.parse(s.world.get("map_space", s.spaceId).settings).stars.title === "The Near Stars"');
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
    await page.getByTestId('shot-passes-all').click(); // (D528: the full picture alone at first)
    await page.getByTestId('export-preview').click();
    await page.getByTestId('export-result').waitFor({ timeout: 300000 });
    const dir = ((await page.locator('[data-testid=export-result] .path').textContent()) ?? '').trim();
    const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    const frames = (pass: string) => readdirSync(join(dir, pass)).filter((f) => f.endsWith('.png')).sort().map((f) => join(dir, pass, f));
    const order = ['background', 'nebula', 'grid', 'regions', 'fills', 'border-glow', 'borders', 'routes', 'stalks', 'star-glow', 'stars', 'places', 'star-names', 'labels', 'legend', 'callouts', 'overlays'];
    assert.deepEqual(m.passes.map((p: any) => p.name).sort(), [...order, 'all'].sort());
    assert.ok(JSON.stringify(m).includes('HYG'), 'the manifest credits the star catalogue');
    assert.match(readFileSync(join(dir, 'COMPOSITING_GUIDE.txt'), 'utf8'), /HYG/);
    // The stars pass is transparent except at stars; Vega changes hands between the first and last frame.
    const vega = await star('Vega');
    const [vx, vy] = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 0, 0.25), [vega.lon, vega.lat]);
    const [ex, ey] = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 0, 0.25), at(-33, -18));
    const stars0 = readPNG(frames('stars')[0]);
    assert.ok(Math.max(...[-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => pixel(stars0, vx + dx, vy + dy)[3]))) > 120, 'Vega is in the stars pass');
    assert.equal(pixel(stars0, ex, ey)[3], 0, 'empty space is transparent in the stars pass');
    assert.equal(pixel(readPNG(frames('fills')[0]), vx + 3, vy + 3)[3], 0, 'frame 1 (2340): Vega unclaimed');
    const any = (pass: string) => { const img = readPNG(frames(pass)[0]); let n = 0; for (let i = 3; i < img.data.length; i += 4) if (img.data[i] > 40) n++; return n; };
    for (const pass of ['regions', 'routes', 'places', 'legend']) assert.ok(any(pass) > 5, `the ${pass} pass has something in it (${any(pass)} pixels)`);
    assert.ok(pixel(readPNG(frames('fills')[5]), vx + 3, vy + 3)[3] > 12, 'frame 6 (2360): Vega claimed');
    // Stacked with Premiere's Normal blend, the passes reproduce the full picture.
    for (const f of [0, 5]) {
      const beauty = readPNG(frames('all')[f]);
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
    // The export is drawn with the map's look: parchment in the background pass.
    const paperPixel = pixel(readPNG(frames('background')[0]), ex, ey);
    assert.ok(Math.min(paperPixel[0], paperPixel[1]) > 150 && paperPixel[3] === 255, `the background pass is the theme's paper (${paperPixel})`);
    // A shot can have a theme of its own, whatever the map uses.
    const paper = await meanLight();
    await page.getByTestId('shot-theme').selectOption('holo-table');
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('sequence')[0]?.settings.includes('"theme":"holo-table"'));
    await page.waitForTimeout(300);
    const holo = await meanLight();
    assert.ok(holo < paper * 0.6, `the shot is drawn with its own, dark theme though the map is on parchment (${holo.toFixed(0)} against ${paper.toFixed(0)})`);
    await h.screenshot('shot-with-its-own-theme');
    await page.getByTestId('shot-theme').selectOption('');
    await page.waitForFunction(() => !(window as any).__mapmaker.store.world.all('sequence')[0]?.settings.includes('"theme"'));
    await page.waitForTimeout(300);
    assert.ok(Math.abs((await meanLight()) - paper) < 1, 'and with the map\'s own look again');
    await h.saved();
    // A shot can end laid back, as before D6000 (no perspective), or in 3D: the camera goes there as the shot plays, and the export follows.
    for (const deep of [false, true]) {
      // (D6002) The camera is set by hand: no Turn and Tilt boxes. (The old laid-back view is only in shots kept from before.)
      assert.equal(await page.getByTestId('shot-tilt').count() + await page.getByTestId('shot-rotation').count(), 0);
      const angle = deep ? 48 : 50;
      if (deep) {
        await page.getByTestId('shot-3d').click();
        await until('s.presentCamera && s.presentCamera.eye > 0 && s.presentCamera.tilt === 55');
        const { cx, cy } = await h.centre();
        await page.mouse.move(cx + 60, cy + 40); await page.mouse.down(); await page.mouse.move(cx + 60, cy + 60, { steps: 4 }); await page.mouse.up();
      } else {
        await page.getByTestId('frame-slider').fill('5');
        await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ presentCamera: { ...JSON.parse(s.world.all('sequence')[0].settings).camera[0].camera, tilt: 50 } }); });
      }
      await until(`s.presentCamera && Math.abs(s.presentCamera.tilt - ${angle}) < 1e-9`);
      await page.getByTestId('set-end-view').click();
      await until(`JSON.parse(s.world.all("sequence")[0].settings).camera.some((k) => Math.abs((k.camera.tilt ?? 0) - ${angle}) < 1e-9)`);
      if (deep) await until('s.world.all("sequence")[0].settings.includes(\'"eye"\')');
      await h.saved();
      await page.getByTestId('shot-passes-all').click();
      await page.getByTestId('export-preview').click();
      await page.getByTestId('export-result').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
      await page.getByTestId('export-result').waitFor({ timeout: 300000 });
      const dir2 = ((await page.locator('[data-testid=export-result] .path').textContent()) ?? '').trim();
      const frames2 = (pass: string) => readdirSync(join(dir2, pass)).filter((f) => f.endsWith('.png')).sort().map((f) => join(dir2, pass, f));
      const first = await h.hook<{ x: number; y: number; tilt: number }>('exportStarPixel', 'Vega', 0, 0.25), last = await h.hook<{ x: number; y: number; tilt: number }>('exportStarPixel', 'Vega', 5, 0.25);
      assert.ok(first.tilt === 0 && Math.abs(last.tilt - angle) < 1e-9, `the shot starts straight above and ends laid back ${angle}°`);
      const [fx, fy] = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 5, 0.25), [vega.lon, vega.lat]);
      assert.ok((deep || Math.abs(last.x - fx) < 0.01) && fy - last.y > 3, 'in the last frame Vega stands over its place on the map');
      const starsLast = readPNG(frames2('stars')[5]);
      const lit = (img: ReturnType<typeof readPNG>, x: number, y: number) => Math.max(...[-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => pixel(img, Math.round(x) + dx, Math.round(y) + dy)[3])));
      assert.ok(lit(starsLast, last.x, last.y) > 120, 'the stars pass of the last frame has Vega where it stands');
      assert.ok(lit(readPNG(frames2('stars')[0]), first.x, first.y) > 120, 'and the first frame has it on the map');
      for (const f of [0, 5]) {
        const beauty = readPNG(frames2('all')[f]);
        const count = beauty.width * beauty.height;
        const comp = compositeOver(order.map((p) => readPNG(frames2(p)[f])), count);
        let sum = 0, bad = 0;
        for (let i = 0; i < count; i++) {
          let d = 0;
          for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(comp[i * 4 + c] - beauty.data[i * 4 + c]));
          sum += d; if (d > 12) bad++;
        }
        assert.ok(sum / count < 1 && bad / count < 0.01, `${deep ? '3D' : 'tilted'} shot, frame ${f}: stacked passes match the beauty pass (mean ${(sum / count).toFixed(3)}, ${bad} pixels off)`);
      }
      await h.screenshot(deep ? 'shot-ending-in-3d' : 'shot-ending-in-tilt-view');
    }
  });

  await h.step('Shots mode: keys that glide, holds and quick moves; cues that light a power, draw routes on, bring names and callouts in; a look for one shot; mattes; a poster still', async () => {
    const shotSettings = (i: number) => read<any>(`JSON.parse(s.world.all("sequence").sort((a, b) => a.created_seq - b.created_seq)[${i}].settings)`);
    const sameMoment = (a: any, b: any) => a.day === b.day && a.ms === b.ms;
    // History keys on the first shot (24 frames a second): two seconds long, then a hold at the frame shown.
    await setNumber('shot-seconds', '2');
    await until('JSON.parse(s.world.all("sequence")[0].settings).frames === 48');
    await page.getByTestId('frame-slider').fill('10');
    await until('s.shotFrame === 10');
    await page.getByTestId('hold-time').click();
    await until('JSON.parse(s.world.all("sequence")[0].settings).time.length === 4');
    const held = await shotSettings(0);
    assert.deepEqual(held.time.map((k: any) => k.frame), [0, 10, 34, 47], 'a hold of one second (24 frames) from frame 11');
    assert.deepEqual(held.time[1].at, held.time[2].at, 'both keys of the hold show the same moment');
    assert.ok(sameMoment(await h.hook('shotInstantAt', 10), await h.hook('shotInstantAt', 30)), 'history stands still through the hold');
    assert.equal(await page.locator('[data-testid=track-history] .diamond').count(), 4);
    assert.equal(await page.locator('[data-testid=track-history] .diamond.hold').count(), 1, 'the hold shows on the timeline');
    await page.getByTestId('time-ease-2').selectOption('glide');
    await until('JSON.parse(s.world.all("sequence")[0].settings).time[2].ease === "glide"');
    // A quick move: push in ends the shot twice as close as it starts.
    const z0 = held.camera[0].camera.zoom;
    await page.getByTestId('move-pushIn').click();
    await page.waitForFunction((z) => { const c = JSON.parse((window as any).__mapmaker.store.world.all('sequence')[0].settings).camera; return c.length === 2 && c[1].camera.zoom === z + 1; }, z0);
    assert.equal(await page.locator('[data-testid=track-camera] .diamond').count(), 2);
    await h.saved();

    // A second shot, still in time and camera, so that only its cues change from frame to frame.
    await page.getByTestId('new-shot').click();
    await until('s.world.all("sequence").length === 2');
    await page.getByTestId('shot-from').fill('2400'); await page.getByTestId('shot-from').press('Enter');
    await page.getByTestId('shot-to').fill('2400'); await page.getByTestId('shot-to').press('Enter');
    await setNumber('shot-seconds', '0.4');
    await page.waitForFunction(() => { const all = (window as any).__mapmaker.store.world.all('sequence').sort((a: any, b: any) => a.created_seq - b.created_seq); const x = JSON.parse(all[1].settings); return x.frames === 10 && x.time[0].at.day === x.time[1].at.day; });
    const union = await read<string>(`s.world.all("entity").find((e) => e.name === "${UNION}").id`);
    const vg = await star('Vega');
    // Focus: with the Focus tool, a click on open ground the Union holds lights the Union.
    const inShot = async (ll: LL): Promise<Pt> => { const p = await h.hook<Pt | null>('shotLonLatToPage', ll[0], ll[1]); assert.ok(p, `${ll} is not in the shot`); return p; };
    // Open ground well inside the Union's territory near the Sun, clear of every star a click could pick (9 pixels).
    const sun = await star('Sun');
    const o0 = await inShot(at(0, 0)), o1 = await inShot(at(10, 0));
    const pxPerLy = Math.hypot(o1[0] - o0[0], o1[1] - o0[1]) / 10;
    const shown = (await stars()).filter((o) => o.visibility === 0);
    const clearLy = 14 / pxPerLy;
    let spot: [number, number] | null = null;
    const tried: string[] = [];
    for (const r of [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 8, 10]) for (let a = 0; a < 360 && !spot; a += 15) {
      const p: [number, number] = [sun.x + r * Math.cos((a * Math.PI) / 180), sun.y + r * Math.sin((a * Math.PI) / 180)];
      if (!shown.every((st) => Math.hypot(st.x - p[0], st.y - p[1]) >= clearLy)) continue;
      const g = await ground(p[0], p[1], '2400');
      if (tried.length < 16) tried.push(`(${p[0].toFixed(1)}, ${p[1].toFixed(1)}): ${g}`);
      if (g !== UNION) continue;
      let deep = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (await ground(p[0] + dx, p[1] + dy, '2400') !== UNION) deep = false;
      if (deep && await onMap(await inShot(at(p[0], p[1])))) spot = p;
    }
    assert.ok(spot, `open ground held by the Union is on screen near the Sun (${pxPerLy.toFixed(1)} pixels a light-year; tried ${tried.join('; ')})`);
    const sp = await inShot(at(spot[0], spot[1]));
    await page.getByTestId('shot-tool-focus').click();
    await page.mouse.click(sp[0], sp[1]);
    await until(`JSON.parse(s.world.all("sequence").sort((a, b) => a.created_seq - b.created_seq)[1].settings).cues?.[0]?.powers?.[0] === "${union}"`);
    assert.equal(await page.getByTestId(`focus-power-${UNION}`).isChecked(), true, 'the editor shows the Union lit');
    await setNumber('cue-in', '0.2');
    await setNumber('cue-fade', '0');
    // Routes draw themselves on between frames 2 and 4; star names arrive at frame 2.
    await page.getByTestId('add-draw').click();
    await setNumber('cue-in', '0.04');
    await setNumber('cue-out', '0.12');
    await page.getByTestId('add-names').click();
    await setNumber('cue-in', '0.04');
    await setNumber('cue-fade', '0.04');
    // A callout pointing at Vega, with the Callout tool.
    await page.getByTestId('shot-tool-callout').click();
    const vp = await inShot([vg.lon, vg.lat]);
    await page.mouse.click(vp[0], vp[1]);
    await page.getByTestId('callout-text').waitFor();
    assert.equal(await page.getByTestId('callout-text').inputValue(), 'Vega', 'a callout clicked onto a star starts with its name');
    await page.getByTestId('callout-text').fill('Vega\nheld by the Union');
    await blur();
    await setNumber('cue-in', '0.04');
    await setNumber('cue-fade', '0.04');
    await page.getByTestId('shot-tool-camera').click();
    const cues = (await shotSettings(1)).cues;
    assert.deepEqual(cues.map((c: any) => [c.kind, c.inFrame, c.outFrame, c.fade]), [['focus', 5, 9, 0], ['draw', 1, 3, 18], ['names', 1, 9, 1], ['callout', 1, 9, 1]]);
    assert.deepEqual(cues[3].anchor, { kind: 'star', id: vg.id });
    assert.equal(cues[3].text, 'Vega\nheld by the Union');
    assert.equal(await page.locator('[data-testid=track-cues] .cue-bar').count(), 4, 'the four cues are on the timeline');
    // The look for this shot: no legend, and a red middle to space, without touching the map.
    const mapSettings = await read<string>('s.world.get("map_space", s.spaceId).settings');
    await page.getByTestId('switch-legend').uncheck();
    await page.getByTestId('shot-setting-find').fill('background.colour');
    await page.getByTestId('shot-look-background.colour').fill('#6a1010');
    await page.waitForFunction(() => { const all = (window as any).__mapmaker.store.world.all('sequence').sort((a: any, b: any) => a.created_seq - b.created_seq); const x = JSON.parse(all[1].settings); return x.hide?.includes('legend') && x.lookSet?.['background.colour'] === '#6a1010'; });
    assert.equal(await read<string>('s.world.get("map_space", s.spaceId).settings'), mapSettings, 'the map itself is not changed');
    await page.getByTestId('frame-slider').fill('9');
    await until('s.shotFrame === 9');
    await pointerAway();
    await page.waitForTimeout(300);
    await h.saved();
    await h.screenshot('shot-with-cues');

    // Export, with a matte for each power.
    await page.getByTestId('shot-passes-all').click();
    await page.getByTestId('shot-mattes').check();
    await page.getByTestId('export-preview').click();
    await page.getByTestId('export-result').waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
    await page.getByTestId('export-result').waitFor({ timeout: 300000 });
    const dir = ((await page.locator('[data-testid=export-result] .path').textContent()) ?? '').trim();
    const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    const frames = (pass: string) => readdirSync(join(dir, pass)).filter((f) => f.endsWith('.png')).sort().map((f) => join(dir, pass, f));
    const order = ['background', 'nebula', 'grid', 'regions', 'fills', 'border-glow', 'borders', 'routes', 'stalks', 'star-glow', 'stars', 'places', 'star-names', 'labels', 'legend', 'callouts', 'overlays'];
    const names = m.passes.map((p: any) => p.name);
    for (const n of [...order, 'all', 'matte-sol-union']) assert.ok(names.includes(n), `the export has a ${n} pass`);
    assert.ok(!names.includes('matte-vegan-league'), 'no matte for the League, which holds no ground in 2400 (it only occupies)');
    assert.equal(frames('all').length, 10);
    assert.equal(m.passes.find((p: any) => p.name === 'matte-sol-union').blend, 'Track matte');
    assert.match(readFileSync(join(dir, 'COMPOSITING_GUIDE.txt'), 'utf8'), /Track Matte Key/);
    const lit = (pass: string, f: number) => { const img = readPNG(frames(pass)[f]); let n = 0; for (let i = 3; i < img.data.length; i += 4) if (img.data[i] > 40) n++; return n; };
    assert.equal(lit('routes', 0), 0, 'frame 1: the route has not started drawing');
    assert.ok(lit('routes', 9) > 5, 'frame 10: the route is drawn');
    assert.ok(lit('routes', 2) < lit('routes', 9), 'frame 3: the route is part drawn');
    assert.equal(lit('star-names', 0), 0, 'frame 1: no star names yet');
    assert.ok(lit('star-names', 9) > 20, 'frame 10: the star names have arrived');
    assert.equal(lit('callouts', 0), 0, 'frame 1: no callout yet');
    assert.ok(lit('callouts', 9) > 20, 'frame 10: the callout is there');
    assert.equal(lit('legend', 9), 0, 'the legend is switched off for this shot');
    const W = readPNG(frames('all')[0]).width, H = readPNG(frames('all')[0]).height;
    const middle = pixel(readPNG(frames('background')[0]), W / 2, H / 2);
    assert.ok(middle[0] > middle[1] + 40 && middle[0] > middle[2] + 40, `the shot's own colour for space (${middle})`);
    // The Union's matte is white where the Union holds ground and empty elsewhere.
    const [ux, uy] = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 9, 0.25), at(spot[0], spot[1]));
    const mu = readPNG(frames('matte-sol-union')[9]);
    assert.deepEqual(pixel(mu, ux, uy), [255, 255, 255, 255], 'the Union matte is solid white on Union ground');
    for (const [cx, cy] of [[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3]]) assert.equal(pixel(mu, cx, cy)[3], 0, 'and empty beyond the edge of the map');
    let inside = 0, grey = 0;
    for (let i = 0; i < W * H; i++) {
      if (mu.data[i * 4 + 3] === 0) continue;
      inside++;
      if (mu.data[i * 4] !== 255 || mu.data[i * 4 + 1] !== 255 || mu.data[i * 4 + 2] !== 255) grey++;
    }
    assert.ok(inside > 200 && inside < W * H * 0.5, `the Union matte covers part of the frame (${inside} pixels)`);
    assert.equal(grey, 0, 'a matte is white wherever it is not empty');
    // The focus: from frame 6 everything but the Union fades and loses its colour; the Union stays as it was.
    const b4 = readPNG(frames('all')[4]), b9 = readPNG(frames('all')[9]);
    const space = [0x6a, 0x10, 0x10];
    let inSum = 0, inN = 0, outSum = 0, outN = 0, far4 = 0, far9 = 0;
    for (let i = 0; i < W * H; i++) {
      let d = 0;
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(b4.data[i * 4 + c] - b9.data[i * 4 + c]));
      if (mu.data[i * 4 + 3] === 255) { inSum += d; inN++; }
      else if (mu.data[i * 4 + 3] === 0) {
        outSum += d; outN++;
        far4 += Math.hypot(b4.data[i * 4] - space[0], b4.data[i * 4 + 1] - space[1], b4.data[i * 4 + 2] - space[2]);
        far9 += Math.hypot(b9.data[i * 4] - space[0], b9.data[i * 4 + 1] - space[1], b9.data[i * 4 + 2] - space[2]);
      }
    }
    const inMean = inSum / inN, outMean = outSum / outN;
    assert.ok(inMean < 2 && outMean > 8 * inMean + 8, `the rest of the map changes and the Union does not (${inMean.toFixed(2)} inside, ${outMean.toFixed(2)} outside)`);
    assert.ok(far9 < far4 * 0.6, `the rest fades toward the colour of space (${(far4 / outN).toFixed(0)} to ${(far9 / outN).toFixed(0)} away from it)`);
    // Every layer, the new ones and the focus included, stacks back into the beauty pass. Seventeen layers, each
    // rounded to whole levels (and dimmed layer by layer under a focus), leave nearly every pixel within a level.
    for (const f of [0, 4, 9]) {
      const beauty = readPNG(frames('all')[f]);
      const comp = compositeOver(order.map((p) => readPNG(frames(p)[f])), W * H);
      let sum = 0, off3 = 0, bad = 0;
      for (let i = 0; i < W * H; i++) {
        let d = 0;
        for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(comp[i * 4 + c] - beauty.data[i * 4 + c]));
        sum += d; if (d > 3) off3++; if (d > 12) bad++;
      }
      assert.ok(sum / (W * H) < 1.5 && off3 / (W * H) < 0.005 && bad / (W * H) < 0.001, `frame ${f + 1}: stacked layers match the beauty pass (mean ${(sum / (W * H)).toFixed(3)}, ${off3} pixels more than 3 levels off, ${bad} more than 12)`);
    }

    // A poster still of the frame shown: A3 at 150 pixels per inch, drawn in two strips.
    await page.getByTestId('still-size').selectOption('a3');
    await setNumber('still-dpi', '150');
    assert.match(await text('still-pixels'), /2,480 × 1,754 pixels/);
    await page.getByTestId('export-still').click();
    await page.getByTestId('still-result').waitFor({ timeout: 300000 });
    const file = ((await page.locator('[data-testid=still-result] .path').textContent()) ?? '').trim();
    const buf = readFileSync(file);
    const still = decodePNG(buf);
    assert.deepEqual([still.width, still.height], [2480, 1754]);
    const physAt = buf.indexOf('pHYs');
    assert.equal(buf.readUInt32BE(physAt + 4), Math.round(150 / 0.0254), 'the still says how large it prints');
    assert.match(readFileSync(file.replace(/\.png$/, '_credits.txt'), 'utf8'), /HYG/);
    // No seam where the strips meet: the rows either side of the join differ no more than rows elsewhere.
    const rowDiff = (y: number) => { let d = 0; for (let x = 0; x < still.width * 4; x++) d += Math.abs(still.data[y * still.width * 4 + x] - still.data[(y - 1) * still.width * 4 + x]); return d / (still.width * 4); };
    const join1 = rowDiff(1612), usual = Math.max(...[1500, 1550, 1600, 1620, 1650, 1700].map(rowDiff));
    assert.ok(join1 <= usual * 1.5 + 0.5, `no seam between the strips (${join1.toFixed(2)} at the join, up to ${usual.toFixed(2)} elsewhere)`);
    copyFileSync(file, join(h.out, 'poster-still.png'));
  });

  await h.step('More stars: the real stars round Vega, a star list imported and saved, the map re-centred, turned and laid flat through chosen stars', async () => {
    // A map of the real stars with Vega at the middle, reaching 30 light-years.
    await page.getByTestId('mode-stars').click();
    await page.getByTestId('new-world').click();
    // (D482: "+ Map" opens the gallery; a star map with borders is the Star map family's first card.)
    await page.getByTestId('new-map-starmap').check();
    await page.getByTestId('new-map-starworld').check();
    await page.getByTestId('star-source-real').click();
    await page.getByTestId('real-centre').fill('vega');
    await page.getByTestId('real-reach').fill('30');
    await page.getByTestId('real-summary').filter({ hasText: 'within 30 light-years of Vega' }).waitFor();
    assert.match(await text('real-summary'), /^271 stars within 30 light-years of Vega, which is 25\.0 light-years from the Sun\./);
    await page.getByTestId('real-centre').fill('Nowhere');
    await page.locator('[data-testid=real-summary].error').waitFor();
    await page.getByTestId('real-centre').fill('Vega');
    await page.getByTestId('real-summary').filter({ hasText: '271 stars' }).waitFor();
    await page.getByTestId('create-world').click();
    await until('s.world.get("map_space", s.spaceId).name === "Stars around Vega" && s.scene.stars.length === 271');
    await opensDeep();
    await startsDeep();
    const vega = await star('Vega'), sun = await star('Sun');
    assert.deepEqual([vega.x, vega.y, vega.height, vega.distance], [0, 0, 0, 0], 'Vega is at the middle');
    assert.ok(Math.abs(sun.distance - 25.04) < 0.01, 'the Sun is 25 light-years from Vega');
    assert.ok((await stars()).every((x) => x.distance <= 30 + 1e-6 && x.locked));
    assert.equal((await settings()).radiusLy, 30);
    assert.match(await text('map-reach'), /^Reaches 30 light-years from Vega\.$/);
    // A star list pasted from a spreadsheet: columns guessed from the headings, a bad row left out, a star beyond the edge.
    await openStarList();
    await page.getByTestId('import-stars').click();
    await page.getByTestId('import-stars-dialog').waitFor();
    await page.getByTestId('list-paste').fill([
      'Name\tX (ly)\tY (ly)\tHeight\tType\tSector',
      'Waypoint One\t5\t5\t1\tK\tPioneers',
      'Waypoint Two\t-8\t12\t-2\tred dwarf\tPioneers; Frontier',
      'Outpost Far\t45\t0\t0\tG\tFrontier',
      'Broken row\tabc\t1\t\t\t',
    ].join('\n'));
    await page.getByTestId('list-table').waitFor();
    const roles = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => page.getByTestId(`list-col-${i}`).inputValue()));
    assert.deepEqual(roles, ['name', 'x', 'y', 'height', 'type', 'group']);
    assert.equal(await text('list-summary'), '3 stars read, reaching 45.0 light-years from the centre, in 2 groups. The map reaches 30.');
    assert.match(await text('list-problems'), /Row 5 \(Broken row\): no position/);
    assert.equal(await text('list-add'), 'Add 3 stars', 'the map grows to take every star unless told otherwise');
    await page.getByTestId('list-beyond-trim').check();
    assert.equal(await text('list-add'), 'Add 2 stars');
    await h.screenshot('import-star-list');
    await page.getByTestId('list-add').click();
    await until('s.scene.stars.some((x) => x.name === "Waypoint Two")');
    const w2 = await star('Waypoint Two');
    assert.deepEqual([w2.x, w2.y, w2.height, w2.cls, w2.locked], [-8, 12, -2, 'M', false]);
    assert.ok(!(await stars()).some((x) => x.name === 'Outpost Far'), 'the star beyond the edge was left out');
    assert.deepEqual((await groups()).map((g) => [g.name, g.size]).sort(), [['Frontier', 1], ['Pioneers', 2]]);
    assert.equal((await settings()).radiusLy, 30);
    // Saved as a spreadsheet: every star, nearest the centre first, in the form the importer reads.
    await page.keyboard.press('Escape');
    await page.getByTestId('map-panel').waitFor();
    const [download] = await Promise.all([page.waitForEvent('download'), openStarList().then(() => page.getByTestId('export-stars').click())]);
    assert.equal(download.suggestedFilename(), 'Stars around Vega stars.csv');
    const lines = readFileSync(await download.path(), 'utf8').replace(/^﻿/, '').trim().split('\r\n');
    assert.equal(lines[0], 'Name,Catalogue name,X (ly),Y (ly),Height (ly),Type,Spectral type,Absolute magnitude,Rank,Visibility,Groups,Notes,System');
    assert.equal(lines.length - 1, 273);
    assert.match(lines[1], /^Vega,Gl 721,0,0,0,A,/);
    assert.ok(lines.some((l) => /^Waypoint Two,,-8,12,-2,M,,11,Ordinary,Shown,(Pioneers; Frontier|Frontier; Pioneers),,$/.test(l)), 'the imported star with its groups');
    // Re-centred on a star from the right-click menu, and turned.
    const pair = (l: StarInfo[], a: string, b: string) => { const p = l.find((x) => x.name === a)!, q = l.find((x) => x.name === b)!; return Math.hypot(p.x - q.x, p.y - q.y, p.height - q.height); };
    const before = await stars();
    const wp = await where('Waypoint One');
    await page.mouse.click(wp[0], wp[1], { button: 'right' });
    await page.getByTestId('menu-more').click();
    await page.getByTestId('menu-make-centre').click();
    await page.getByTestId('reframe-dialog').waitFor();
    assert.equal(await page.getByTestId('reframe-star').inputValue(), 'Waypoint One');
    assert.match(await text('reframe-summary'), /^The map will be centred on Waypoint One\. The furthest star will be \d+\.\d light-years from the centre; the map reaches 30\.$/);
    await page.getByTestId('reframe-free').check();
    await page.getByTestId('reframe-turn').fill('30');
    await page.getByTestId('reframe-summary').filter({ hasText: 'centred on Waypoint One and turned 30° clockwise' }).waitFor();
    assert.ok(await page.getByTestId('reframe-grow').isChecked(), 'stars that would lie beyond the edge stay, and the map grows');
    await h.screenshot('centre-and-direction');
    await page.getByTestId('reframe-apply').click();
    await until('s.scene.centre?.name === "Waypoint One"');
    const after = await stars();
    for (const [a, b] of [['Vega', 'Sun'], ['Waypoint Two', 'Altair'], ['Rigil Kentaurus', 'Toliman'], ['Waypoint One', 'Rasalhague']]) assert.ok(Math.abs(pair(before, a, b) - pair(after, a, b)) < 1e-3, `${a} to ${b} is as far as before`);
    assert.ok(after.length === 273 && (await settings()).radiusLy > 30, 'every star stayed, and the map grew to take them');
    await page.keyboard.press('Escape');
    await page.getByTestId('map-panel').waitFor();
    assert.match(await text('map-reach'), /from Waypoint One\.$/);
    const { cx, cy } = await h.centre();
    const mid = await where('Waypoint One');
    assert.ok(Math.hypot(mid[0] - cx, mid[1] - cy) < 1.5, 'the view shows the map from its new centre');
    await h.screenshot('re-centred-and-turned');
    await page.keyboard.press('Control+z');
    await until('s.scene.centre?.name === "Vega"');
    assert.equal((await settings()).radiusLy, 30, 'Undo puts the map back as it was');
    assert.deepEqual((await star('Waypoint Two')), w2);
    // Laid flat through three chosen stars: their heights all but vanish. (Picked on the flat map.)
    await seeFlat();
    await page.getByTestId('home-view').click();
    await pointerAway();
    await page.getByTestId('star-tool-select').click();
    await page.mouse.click(...(await where('Wolf 1061')));
    await ctrlClick(await where('χ Dra'));
    await ctrlClick(await where('Waypoint Two'));
    await until('s.starIds.length === 3');
    const w2p = await where('Waypoint Two');
    await page.mouse.click(w2p[0], w2p[1], { button: 'right' });
    await page.getByTestId('menu-more').click();
    await page.getByTestId('menu-reframe').click();
    await page.getByTestId('reframe-dialog').waitFor();
    assert.ok(await page.getByTestId('reframe-plane').isChecked(), 'with three stars selected, the plane through them is offered first');
    assert.match(await text('reframe-summary'), /^The map will be (turned [0-9]° (anti)?clockwise and )?tilted 15°\. The 3 selected stars lie within 0\.4 light-years of the new plane\./);
    await page.getByTestId('reframe-apply').click();
    await until('Math.abs(s.scene.stars.find((x) => x.name === "Waypoint Two").height) < 0.5');
    for (const n of ['Wolf 1061', 'χ Dra', 'Waypoint Two']) assert.ok(Math.abs((await star(n)).height) <= 0.37, `${n} now lies close to the map's plane`);
    assert.equal((await star('Vega')).distance, 0, 'the centre stays where it was');
    // Left in 3D, with its fellows left flat: each opens again as it was last seen (D6001).
    await page.getByTestId('view-3d').click();
    await until('s.camera.eye > 0');
    await h.saved();
  });

  await h.step('Close and reopen: both star maps are as they were left; Earth is untouched', async () => {
    await page.getByTestId('mode-stars').click();
    await page.reload();
    await page.getByTestId('project-Star Map Test').dblclick(); // (D482: the projects window opens a project on a double click)
    await page.getByTestId('home-continue').click(); // (D683: a project opens on its home)
    await page.getByTestId('map-canvas').waitFor();
    await page.getByTestId('world-select').selectOption({ label: 'Stars around Vega' });
    await opensDeep();
    await page.getByTestId('world-select').selectOption({ label: 'Local space' });
    await page.getByTestId('tool-rail').waitFor();
    await until('s.world.get("map_space", s.spaceId).name === "Local space" && !s.camera.tilt && !s.camera.eye');
    assert.equal((await claim('Vega', '2300'))?.owner, null);
    assert.equal((await claim('Vega', '2360'))?.owner, LEAGUE);
    assert.equal((await claim('Vega', '2400'))?.owner, UNION);
    assert.deepEqual(await claim('Dog Star', '2400'), { owner: UNION, occupier: LEAGUE, rival: null, sphere: null });
    assert.equal((await claim('Sun', '1000'))?.owner, UNION);
    const kept = await read<{ reach: number; handles: number; line: string; alliance: number }>('({ reach: s.borderSettings.defaults.reach, handles: s.borderSettings.handles.length, line: s.borderSettings.lines[0]?.name, alliance: s.borderSettings.alliances[0]?.members.length })');
    assert.deepEqual(kept, { reach: 5, handles: 1, line: 'Armistice line', alliance: 2 });
    const hd = await read<{ x: number; y: number }>('s.borderSettings.handles[0]');
    assert.equal(await ground(hd.x, hd.y, '2200'), UNION, 'the handle still pulls the border out');
    assert.equal(await ground(0, 0, '2200'), UNION);
    assert.ok((await star('Dog Star')).locked);
    // The look came back too: the project's own theme, and what single things set for themselves.
    const lookKept = (await look())!;
    assert.equal(lookKept.themes.length, 1);
    assert.deepEqual([lookKept.themes[0].name, lookKept.theme], ['Court maps', lookKept.themes[0].id]);
    assert.deepEqual(lookKept.stars![(await star('Vega')).id], { 'star.symbol': 'diamond', 'name.show': 'always' });
    assert.deepEqual(lookKept.kinds, { capital: { 'star.symbol': 'double' } });
    assert.equal(Object.values(lookKept.powers)[0]['territory.line'], 'double');
    await page.getByTestId('mode-style').click();
    assert.equal(await text('theme-current'), 'Court maps');
    assert.equal(await page.getByTestId('own-look-row').count(), 2);
    await page.getByTestId('mode-stars').click();
    assert.deepEqual([await count('star_route'), await count('star_place'), await count('star_region')], [1, 1, 1]);
    await page.getByTestId('world-select').selectOption({ label: 'The Reach' });
    await until('s.scene.stars.length === 61');
    const haven = await star('Haven'), light = await star('Lighthouse');
    assert.equal(haven.rank, 2);
    assert.equal(light.height, 12);
    assert.equal((await groups())[0].name, 'The Shoals');
    assert.deepEqual([await count('star_route'), await count('star_place'), await count('star_region')], [4, 3, 2]);
    assert.equal((await routes()).find((x) => x.name === 'The Gold Road')?.travel?.who, 'The Caravan');
    assert.deepEqual([(await settings()).title, (await settings()).routeTypes[0]?.name], ['The Reach', 'Pilgrim road']);
    await page.getByTestId('world-select').selectOption({ label: 'Earth' });
    // (The Earth has the studios, D482.)
    await page.getByTestId('studio-map').waitFor();
    assert.equal(await page.getByTestId('tool-rail').count(), 0);
    assert.equal(await page.getByTestId('style-left').count(), 0);
    assert.match((await page.locator('.scalebar').textContent()) ?? '', /km/);
    assert.equal(await h.ownerAt([0, 0], '2400'), null, 'nothing was drawn on Earth');
    await h.screenshot('earth-untouched');
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
