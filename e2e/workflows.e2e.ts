// Second interface test: the workflows the first test does not cover, and a close inspection of
// exported files. Run after building: node --disable-warning=ExperimentalWarning e2e/workflows.e2e.ts
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, rmSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { encodePNG } from '../src/export/png.ts';
import { encodeTerrarium } from '../src/server/terrain-prepare.ts';
import { tileXY, tileLonLat, TILE } from '../src/terrain/detail.ts';
import { gregorian, calendarOf, daysFromCivil, CALENDAR_TEMPLATES } from '../src/core-time/index.ts';
import { join } from 'node:path';
import { Harness, ROOT, blob, readPNG, pixel, hexRGB, near, compositeOver, writeTerrainTiles, writePhotoTiles, type LL } from './harness.ts';
import { scrubValue } from '../src/ui/number-scrub.ts';

const h = new Harness('workflows', 4395);
const P: Record<string, LL> = {};
const A = 'Kingdom of Testa', B = 'Duchy of Proba', C = 'Aster Republic';

async function exportShot(button: 'export-preview' | 'export-full') {
  const { page } = h;
  // (D527) Exported from the Export page: there and back when on the Shots page.
  const away = !(await page.getByTestId(button).isVisible()) && (await page.getByTestId('shot-tabs').count()) > 0;
  if (away) await h.goto('export');
  await page.getByTestId(button).click();
  await page.getByTestId('export-result').waitFor({ timeout: 300000 });
  const dir = ((await page.locator('[data-testid=export-result] .path').textContent()) ?? '').trim();
  if (away) await h.goto('shots');
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const frames = (pass: string) => readdirSync(join(dir, pass)).filter((f) => f.endsWith('.png')).sort().map((f) => join(dir, pass, f));
  return { dir, manifest, frames };
}

/** The Library seen from its top: with many things in a project only the rows in view are on the page. */
const libraryTop = () => h.page.getByTestId('library-rows').evaluate((e) => { e.scrollTop = 0; });

/** Border changes of a step's own: as many years, one after another, in each of which a new country takes a piece of land; and an event that changes nothing. */
async function borderChanges(name: string, count: number): Promise<{ ev: string[]; none: string }> {
  return h.page.evaluate(([name, count]) => {
    const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, vec = (lon: number, lat: number) => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180; return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]; };
    const ring = (x: number, y: number) => [[x, y], [x + 3, y], [x + 3, y + 3], [x, y + 3]].map(([a, b]) => vec(a, b));
    const layer = s.world.all('layer').find((l: any) => l.space_id === s.spaceId && l.kind === 'partition'); s.set({ layerId: layer.id, selection: null, multi: null, designAll: null });
    const one = s.execute((w: any) => cmd.createEntity(w, { type_id: 'polity', name: `${name} One`, color: '#aa3333' })), at = (year: number) => ({ day: Math.round((year - 1970) * 365.2425), ms: 0 });
    const ev = Array.from({ length: count as number }, (_, i) => { const id = s.execute((w: any) => cmd.createEvent(w, { name: `${name} change ${i}`, start: at(1800 + i) })); s.execute((w: any, e: any) => cmd.paintTerritory(w, e, { spaceId: s.spaceId, layerId: layer.id, snap: 1e-7, ring: ring(-140 + 4 * i, -40), value: one, mode: { kind: 'new', eventId: id } })); return id as string; });
    return { ev, none: s.execute((w: any) => cmd.createEvent(w, { name: `${name} nothing`, start: at(1802) })) as string };
  }, [name, count] as const);
}

/**
 * (D527, D528) A shot's settings are in tabs (Camera first; in All only Timing and Camera open), its file's in the
 * Export page: the group named brought into view and opened.
 */
async function shotGroup(title: string) {
  const { page } = h;
  const tab: Record<string, string> = { Timing: 'camera', Camera: 'camera', 'Map look': 'look', Transitions: 'look', Text: 'graphics', 'Current events box': 'graphics', Sound: 'sound' };
  const g = page.locator(`details.settings-group[data-group="${title}"]`);
  if (!(await g.count()) || !(await g.first().isVisible())) {
    if (tab[title]) {
      if (!(await page.getByTestId('shot-tabs').count())) await h.goto('shots');
      await page.getByTestId(`shot-tab-${tab[title]}`).click();
    } else await h.goto('export');
    await g.first().waitFor();
  }
  if (!(await g.first().evaluate((d) => (d as HTMLDetailsElement).open))) await g.first().locator('summary').first().click();
}

try {
  await h.open();
  const { page } = h;

  await h.step('Create a project and draw a country with the precise shape tool', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Workflows Test');
    await page.getByTestId('project-create').click();
    // (A new project has no map yet: its first is chosen in Map Studio's gallery, D235. Drawn on in History.)
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    // (mapstudio-20, D552) A new Earth opens in its Terrain view; these steps were written for the Map view.
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    // These countries are drawn over the Atlantic: keep their territory over the sea
    // (coastline clipping is checked in the vertical-slice test).
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    await page.getByTestId('clip-to-land').uncheck();
    // "Correct this period" applies from the date being viewed: the countries exist from 1400 on.
    await h.setDate('1400');
    await h.newCountry(A);
    await h.chooseTool('polygon');
    const { cx, cy } = await h.centre();
    const corners: Array<[number, number]> = [[cx - 200, cy - 90], [cx + 40, cy - 110], [cx + 70, cy + 60], [cx - 60, cy + 120], [cx - 220, cy + 40]];
    for (const [x, y] of corners) await page.mouse.click(x, y);
    await page.mouse.dblclick(corners[4][0] + 1, corners[4][1] + 1);
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    P.a = await h.toLL([cx - 80, cy]);
    P.aEdge = await h.toLL([cx - 30, cy - 20]);
    P.out = await h.toLL([cx + 300, cy - 200]);
    await h.waitOwner(P.a, '1500', A);
    assert.equal(await h.ownerAt(P.a, '1399'), null, 'nothing before the date drawn');
    assert.equal(await h.ownerAt(P.out, '1500'), null);
    await h.screenshot('precise-shape');
  });

  await h.step('A second country, an occupation on a custom layer, hiding layers', async () => {
    await h.newCountry(B);
    await h.chooseTool('lasso');
    const { cx, cy } = await h.centre();
    await h.drawLasso(blob(cx + 200, cy, 110, 90));
    await page.getByTestId('choice-correct').click();
    // (Space applies, as Enter does.)
    await page.getByTestId('confirm-edit').focus();
    await page.getByTestId('confirm-edit').evaluate((b) => (b as HTMLElement).blur());
    await page.keyboard.press('Space');
    await page.getByTestId('confirm-edit').waitFor({ state: 'detached' });
    P.b = await h.toLL([cx + 220, cy]);
    await h.waitOwner(P.b, '1500', B);
    // A custom layer for military control.
    // Named in the app's own dialog (the desktop app has no browser prompt).
    await page.getByRole('button', { name: '+ Layer' }).click();
    await page.getByTestId('new-layer-name').fill('Military control');
    await page.getByTestId('new-layer-name').press('Enter');
    await page.locator('.list-panel .row', { hasText: 'Military control' }).getByText('drawing here').waitFor();
    // Base: everyone controls their own land; then B occupies part of A in 1700.
    await h.chooseTool('lasso');
    await page.getByTestId('paint-owner').selectOption({ label: A });
    await h.drawLasso(blob(cx - 80, cy, 170, 130));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await page.getByTestId('add-events').click();
    await page.getByTestId('event-name').fill('Occupation of the west');
    await page.getByTestId('event-start').fill('1700');
    await page.getByTestId('event-start').press('Enter');
    await page.getByTestId('event-create').click();
    await h.chooseTool('lasso');
    await page.getByTestId('paint-owner').selectOption({ label: B });
    const ap = await h.toPage(P.a);
    await h.drawLasso(blob(ap[0], ap[1], 45, 40));
    await page.getByTestId('recording').getByRole('button', { name: 'Stop' }).click();
    await h.saved();
    assert.equal(await h.ownerOnLayer(P.a, '1750', 'Military control'), B, 'occupied');
    assert.equal(await h.ownerOnLayer(P.a, '1650', 'Military control'), A);
    assert.equal(await h.ownerOnLayer(P.a, '1750', 'Political'), A, 'ownership is untouched by occupation');
    await h.setDate('1750');
    await h.screenshot('occupation-layer-1750');
    // Hatched (D88): the occupier's stripes over the owner's colour, which shows between them (a strip below the name).
    const [colA, colB] = await page.evaluate(([a, b]) => { const w = (window as any).__mapmaker.store.world; const c = (n: string) => w.all('entity').find((e: any) => e.name === n).color; return [c(a), c(b)]; }, [A, B] as const);
    // (Where the place is on the page at the moment of looking.)
    const across = async (want: 'mixed' | 'occupier') => { const ap = await h.toPage(P.a); return page.waitForFunction(([x, y, ca, cb, w]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect();
      const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * (c.width / r.width)) - 30, Math.round((y - r.top) * (c.height / r.height)), 60, 1).data;
      const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const pa = rgb(ca), pb = rgb(cb);
      const dist = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      let nearA = 0, nearB = 0;
      for (let i = 0; i < 60; i++) { const px = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; if (dist(px, pa) < dist(px, pb)) nearA++; else nearB++; }
      return w === 'mixed' ? nearA >= 10 && nearB >= 10 : nearA <= 3;
    }, [ap[0], ap[1] + 24, colA, colB, want] as const, { timeout: 8000 }); };
    // (The occupation lies at sea: the layer is let cover the sea for this, and set back after.)
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    await page.getByTestId('clip-to-land').uncheck();
    await h.saved();
    await across('occupier');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    await page.getByTestId('dock-tab-looks').click(); // (a layer's fill is in Looks, D530)
    await page.getByTestId('looks-layer').getByTestId('layer-fill-hatch').click();
    await page.getByTestId('dock-tab-properties').click();
    await h.saved();
    await across('mixed');
    await h.screenshot('occupation-hatched');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    await page.getByTestId('dock-tab-looks').click(); // (a layer's fill is in Looks, D530)
    await page.getByTestId('looks-layer').getByTestId('layer-fill-solid').click();
    await page.getByTestId('dock-tab-properties').click();
    await h.saved();
    await across('occupier');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    await page.getByTestId('clip-to-land').check();
    await h.saved();
    // Hide the political layer: only military control is drawn.
    await page.locator('.list-panel .row', { hasText: 'Political' }).locator('input[type=checkbox]').uncheck();
    await h.saved();
    const visible = await page.evaluate(() => (window as any).__mapmaker.store.world.all('layer').filter((l: any) => l.visible).map((l: any) => l.name));
    assert.deepEqual(visible, ['Military control']);
    await h.screenshot('political-hidden');
    await page.locator('.list-panel .row', { hasText: 'Political' }).locator('input[type=checkbox]').check();
    await page.locator('.list-panel .row', { hasText: 'Political' }).locator('span.layer-name', { hasText: 'Political' }).click();
  });

  await h.step('Alternative versions of an event switch history back and forth', async () => {
    await page.getByTestId('add-events').click();
    await page.getByTestId('event-name').fill('Border treaty');
    await page.getByTestId('event-start').fill('1800');
    await page.getByTestId('event-start').press('Enter');
    await page.getByTestId('event-create').click();
    await h.chooseTool('lasso');
    await page.getByTestId('paint-owner').selectOption({ label: B });
    const ep = await h.toPage(P.aEdge);
    await h.drawLasso(blob(ep[0], ep[1], 30, 25));
    await page.getByTestId('recording').getByRole('button', { name: 'Stop' }).click();
    await h.waitOwner(P.aEdge, '1850', B);
    await page.getByTestId('group-head-event:versions-none').click(); // (folded while it has none, D547)
    await page.getByRole('button', { name: '+ Variant' }).click();
    await page.getByTestId('ask-input').fill('Border treaty (no cession)');
    await page.getByTestId('ask-ok').click();
    await page.getByTestId('event-panel').getByText('Border treaty (no cession)').first().waitFor();
    // In the alternative, the cession is removed.
    await page.getByTestId('event-panel').getByRole('button', { name: 'Remove' }).first().click();
    await h.waitOwner(P.aEdge, '1850', A);
    await page.getByTestId('event-panel').getByRole('button', { name: 'Use this variant' }).click();
    await h.waitOwner(P.aEdge, '1850', B);
    assert.equal(await h.ownerAt(P.aEdge, '1750'), A, 'earlier history is the same in both versions');
    await h.screenshot('alternative-versions');
  });

  await h.step('Annexation, deleting an event, and undoing the deletion', async () => {
    await page.getByTestId('add-events').click();
    await page.getByTestId('event-name').fill('Union');
    await page.getByTestId('event-start').fill('1900');
    await page.getByTestId('event-start').press('Enter');
    await page.getByTestId('event-create').click();
    await page.getByTestId('recording').getByRole('button', { name: 'Stop' }).click();
    await page.getByTestId('event-add-annex').click(); // (D547: the form opens from "+ Annexation")
    const annex = page.locator('.annex');
    await annex.locator('select').nth(0).selectOption({ label: A });
    await annex.locator('select').nth(1).selectOption({ label: B });
    await annex.getByRole('button', { name: 'Add annexation' }).click();
    await h.waitOwner(P.b, '1950', A);
    assert.equal(await h.ownerAt(P.aEdge, '1950'), A, 'the land B gained in 1800 is annexed too');
    assert.equal(await h.ownerAt(P.b, '1899'), B);
    await h.saved();
    page.once('dialog', (d) => void d.accept());
    await page.getByTestId('event-panel').getByTestId('thing-more').click(); await page.getByTestId('event-delete').click(); // (D547: behind the panel's ☰)
    await h.waitOwner(P.b, '1950', B);
    await h.saved();
    await page.getByTestId('undo').click();
    await h.waitOwner(P.b, '1950', A);
    await page.locator('.list-panel .row', { hasText: 'Union' }).waitFor();
  });

  await h.step('A fade over the length of an event', async () => {
    await page.getByTestId('add-events').click();
    await page.getByTestId('event-name').fill('Slow decline');
    await page.getByTestId('event-start').fill('2000');
    await page.getByTestId('event-end').fill('2010');
    await page.getByTestId('event-end').press('Enter');
    await page.getByTestId('event-create').click();
    await h.chooseTool('lasso');
    await page.getByTestId('paint-owner').selectOption({ label: 'Nobody' });
    const bp = await h.toPage(P.b);
    await h.drawLasso(blob(bp[0], bp[1], 40, 35));
    await page.getByTestId('recording').getByRole('button', { name: 'Stop' }).click();
    await page.getByTestId('change-row').first().click(); // (the change, in Properties: D210)
    await page.getByTestId('transition-style').selectOption('fade');
    await h.saved();
    assert.equal(await h.ownerAt(P.b, '2003'), A, 'under halfway through the fade');
    assert.equal(await h.ownerAt(P.b, '2007'), null, 'past halfway');
    assert.equal(await h.ownerAt(P.b, '2011'), null);
    await h.setDate('2005');
    await h.screenshot('fade-midway-2005');
  });

  await h.step('A second world keeps its own map and history', async () => {
    await page.getByRole('button', { name: '+ Map' }).click();
    // (D559: the gallery remembers the kind made last, here the Earth.) A blank planet:
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-round').check();
    await page.getByTestId('new-map-name').fill('Aster');
    await page.getByTestId('new-map-radius').fill('3000');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.get('map_space', (window as any).__mapmaker.store.spaceId)?.name === 'Aster');
    assert.equal(await h.ownerAt(P.a, '1500'), null, 'Aster starts blank at the same coordinates');
    await h.newCountry(C);
    await h.setDate('1400');
    await h.chooseTool('lasso');
    const ap = await h.toPage(P.a);
    await h.drawLasso(blob(ap[0], ap[1], 60, 50));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.waitOwner(P.a, '1500', C);
    await h.screenshot('aster');
    await h.chooseMap('Earth');
    assert.equal(await h.ownerAt(P.a, '1500'), A, 'Earth is unchanged');
    await h.chooseMap('Aster');
    assert.equal(await h.ownerAt(P.a, '1500'), C);
    assert.equal(await h.ownerAt(P.b, '1500'), null, 'Earth\'s countries never appear on Aster');
    await h.chooseMap('Earth');
  });

  await h.step('Chapters (event groups until D673): made in the Story list, events put in several, those listed chosen by their eyes', async () => {
    // (Those of a chapter hidden by its eye stand there in grey.)
    const listed = () => page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="story-panel"] .event-row:not(.dim):not(.off)')).map((r) => r.textContent ?? ''));
    const has = (rows: string[], name: string) => rows.some((r) => r.includes(name));
    // (The Story list as it is at first, over the whole column: it draws only the lines in sight.)
    const storyFront = async () => { await page.getByTestId('menu-window').click(); await page.getByTestId('command-original-layout').click(); await page.getByTestId('dock-tab-story').click(); await page.getByTestId('story-panel').waitFor(); };
    await storyFront();
    for (const g of ['West', 'Treaties']) {
      await page.getByTestId('gp-new-create').click();
      await page.getByTestId('ask-input').fill(g);
      await page.getByTestId('ask-ok').click();
      await page.getByTestId(`gp-row-${g}`).waitFor();
    }
    // (What was listed stays in sight as the first chapter is made: under Unsorted, D693.)
    assert.ok(has(await listed(), 'Union'), 'the events are still listed');
    await h.screenshot('chapters-made');
    await page.getByTestId('events-more').click(); await page.getByTestId('story-open-all').click();
    // Occupation of the west: West; Border treaty: West and Treaties (more than one group).
    for (const [event, groups] of [['Occupation of the west', ['West']], ['Border treaty', ['West', 'Treaties']]] as const) {
      await page.getByTestId(`event-row-${event}`).click();
      // (D548) The chapters are behind "+ Chapter" on the event's page.
      await page.getByTestId('event-group-add').click();
      for (const g of groups) await page.getByTestId(`event-group-${g}`).check();
    }
    await h.saved();
    // Only Treaties, by the eyes of the two others.
    const eyes = () => page.evaluate(() => Array.from(document.querySelectorAll('[data-testid^="gp-show-"]')).map((e) => `${e.getAttribute('data-testid')!.slice(8)} ${e.getAttribute('aria-pressed')}`).sort());
    for (const g of ['West', 'ungrouped']) { await page.getByTestId(`gp-row-${g}`).hover(); await page.getByTestId(`gp-show-${g}`).click(); }
    let rows = await listed();
    assert.ok(has(rows, 'Border treaty') && !has(rows, 'Occupation of the west') && !has(rows, 'Union'), `only the Treaties chapter is listed: ${rows}`);
    assert.match(await page.getByTestId('events-hidden').innerText(), /hidden by the choice of chapters/);
    assert.deepEqual(await eyes(), ['Treaties true', 'West false', 'ungrouped false']);
    // A new event made while filtering joins the shown chapter, so it stays visible.
    await page.getByTestId('timebar-new-event').click();
    await page.getByTestId('event-name').fill('Second treaty');
    await page.getByTestId('event-start').fill('1960');
    assert.ok(await page.locator('.modal').getByTestId('event-group-Treaties').isChecked(), 'the shown chapter is pre-ticked');
    await page.locator('.modal label', { hasText: 'Record what I draw next' }).locator('input').uncheck();
    await page.getByTestId('event-create').click();
    await h.saved();
    rows = await listed();
    assert.ok(has(rows, 'Second treaty'), 'the new event is listed');
    await h.screenshot('timeline-filtered-to-treaties');
    // The filter changes only the lists: the map still shows every event's history.
    assert.equal(await h.ownerAt(P.b, '2011'), null, 'the fade (in no shown chapter) still applies');
    // Remembered after reloading the page.
    await page.waitForTimeout(800); // the view (with the filter) is remembered half a second after the last change
    await page.reload();
    await page.locator('.project-row').first().dblclick();
    await page.getByTestId('home-continue').click(); // (D683: a project opens on its home)
    await page.getByTestId('map-canvas').waitFor();
    await storyFront();
    await page.getByTestId('gp-row-West').waitFor();
    assert.deepEqual(await eyes(), ['Treaties true', 'West false', 'ungrouped false'], 'the choice is remembered after reloading');
    // Everything shown again. Deleting a chapter keeps its events: in its menu (D674), at once, with an Undo note (D520, timeline-53).
    await page.getByTestId('events-hidden').getByRole('button').click();
    await page.getByTestId('gp-row-West').click({ button: 'right' });
    await page.getByTestId('track-delete').click();
    await page.getByTestId('gp-row-West').waitFor({ state: 'detached' });
    rows = await listed();
    for (const e of ['Occupation of the west', 'Border treaty', 'Union', 'Second treaty']) assert.ok(has(rows, e), `${e} is listed again`);
    const members = await page.evaluate(() => (window as any).__mapmaker.store.world.all('event_group_member').length);
    assert.equal(members, 2, 'Border treaty and Second treaty remain in Treaties');
    await h.saved();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Zooming in the middle of a brush stroke does not change the shape being drawn', async () => {
    await page.locator('.list-panel .row', { hasText: 'Political' }).locator('span').first().click();
    await h.newCountry('Zoomland');
    await h.chooseTool('lasso');
    const { cx, cy } = await h.centre();
    // A circle on the map, about 120 px across at the current zoom, planned in map positions.
    const c = await h.toLL([cx + 220, cy + 140]);
    const edge = await h.toLL([cx + 280, cy + 140]);
    const R = Math.abs(edge[0] - c[0]);
    const at = (k: number): LL => [c[0] + R * Math.cos((2 * Math.PI * k) / 24), c[1] + R * 0.8 * Math.sin((2 * Math.PI * k) / 24)];
    const first = await h.toPage(at(0));
    await page.mouse.move(first[0], first[1]);
    await page.mouse.down();
    for (let k = 1; k <= 24; k++) {
      if (k === 8 || k === 16) { // zoom in (2x), then out a little, while the button is still held
        const z0 = await page.evaluate(() => (window as any).__mapmaker.store.camera.zoom);
        await page.mouse.wheel(0, k === 8 ? -400 : 120);
        await page.waitForTimeout(80);
        assert.notEqual(await page.evaluate(() => (window as any).__mapmaker.store.camera.zoom), z0, 'the map zoomed mid-stroke');
      }
      const q = await h.toPage(at(k % 24));
      await page.mouse.move(q[0], q[1], { steps: 2 });
    }
    await page.mouse.up();
    // The outline the app received spans exactly the circle drawn on the map (within 1.5°).
    const box = await page.evaluate(() => {
      const ring = (window as any).__mapmaker.store.pending.rings[0] as number[][];
      const ll = ring.map((v) => [Math.atan2(v[1], v[0]) * 180 / Math.PI, Math.asin(v[2]) * 180 / Math.PI]);
      return [Math.min(...ll.map((q) => q[0])), Math.max(...ll.map((q) => q[0])), Math.min(...ll.map((q) => q[1])), Math.max(...ll.map((q) => q[1]))];
    });
    const planned = [c[0] - R, c[0] + R, c[1] - 0.8 * R, c[1] + 0.8 * R];
    box.forEach((b, i) => assert.ok(Math.abs(b - planned[i]) < 1.5, `outline extent ${box.map((x) => x.toFixed(1))} matches the circle drawn ${planned.map((x) => x.toFixed(1))}`));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.saved();
    const date = await page.getByTestId('current-date').inputValue();
    assert.equal(await h.ownerAt(c, date), 'Zoomland', 'the centre of the drawn circle');
    assert.equal(await h.ownerAt([c[0] + R * 0.7, c[1]], date), 'Zoomland', 'inside, near the edge');
    // Inside the part of the circle drawn before zooming (directions 30° and 60°, 80% of the way out).
    for (const deg of [30, 60]) {
      const q: LL = [c[0] + 0.8 * R * Math.cos((deg * Math.PI) / 180), c[1] + 0.8 * R * 0.8 * Math.sin((deg * Math.PI) / 180)];
      assert.equal(await h.ownerAt(q, date), 'Zoomland', `inside the part drawn before zooming (${deg}°)`);
    }
    assert.notEqual(await h.ownerAt([c[0] + R * 1.5, c[1]], date), 'Zoomland', 'outside the circle drawn on the map');
    assert.notEqual(await h.ownerAt([c[0], c[1] + R * 1.4], date), 'Zoomland', 'outside the circle drawn on the map');
    await h.screenshot('zoomed-mid-stroke');
  });

  await h.step('Drawing flow: a new change preselected when the date moved, else a correction, Enter applies, several border changes in one event, right-click deselects', async () => {
    await h.setDate('1970');
    const { cx, cy } = await h.centre();
    // 1. The date has moved since the last drawing: a new change is offered first (D497); a correction is one click
    // away, and Enter applies it.
    await h.drawLasso(blob(cx - 260, cy + 180, 30, 25));
    await page.getByTestId('choice-correct').waitFor();
    assert.match((await page.getByTestId('choice-new').getAttribute('class')) ?? '', /\bon\b/, 'the date moved since the last drawing: a new change is preselected');
    await page.getByTestId('choice-correct').click();
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-correct').waitFor({ state: 'detached' });
    await h.saved();
    assert.equal(await h.ownerAt(await h.toLL([cx - 260, cy + 180]), '1970'), 'Zoomland');
    // 2. Two border changes go into one event: the second drawing offers the first one's event.
    const before = await page.evaluate(() => (window as any).__mapmaker.store.world.all('event').length);
    await h.drawLasso(blob(cx - 180, cy + 180, 30, 25));
    // (At the date of the last drawing a correction is preselected, as always: draw, press Enter.)
    await page.getByTestId('choice-correct').waitFor();
    assert.match((await page.getByTestId('choice-correct').getAttribute('class')) ?? '', /\bon\b/, 'correct this period is preselected');
    await page.getByTestId('choice-new').click();
    await page.getByTestId('event-target').selectOption('new-event');
    await page.getByTestId('new-event-name').fill('Zoomland expansion');
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-new').waitFor({ state: 'detached' });
    await h.drawLasso(blob(cx - 100, cy + 180, 30, 25));
    await page.getByTestId('choice-new').click({ position: { x: 20, y: 10 } }); // (on its words: its event list is inside it, D537)
    const ev = await page.evaluate(() => (window as any).__mapmaker.store.world.all('event').find((e: any) => e.name === 'Zoomland expansion').id);
    assert.equal(await page.getByTestId('event-target').inputValue(), ev, 'the second drawing goes into the same event by default');
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-new').waitFor({ state: 'detached' });
    await h.saved();
    const after = await page.evaluate((id) => {
      const w = (window as any).__mapmaker.store.world;
      return { events: w.all('event').length, effects: w.all('effect').filter((f: any) => f.event_id === id).length };
    }, ev);
    assert.equal(after.events, before + 1, 'one event for both border changes');
    assert.equal(after.effects, 2, 'the event holds both changes');
    // 3. (D537) In History a right-click opens the menu of what is under the pointer, which it chooses: nothing let go.
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.store.selection !== null));
    await page.mouse.click(cx + 100, cy - 100, { button: 'right' });
    await page.getByTestId('context-menu').waitFor();
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.store.selection !== null), 'still something chosen');
    await page.keyboard.press('Escape');
    await page.getByTestId('context-menu').waitFor({ state: 'detached' });
  });

  await h.step('Border pen: draw in pieces, zoom between them, close and reopen, carry on, finish', async () => {
    await h.setDate('1985');
    await h.chooseTool('pen');
    // (Freehand, as before curves, D232: pieces dragged and clicked.)
    await page.getByTestId('pen-mode').selectOption('freehand');
    await page.getByTestId('paint-owner').selectOption({ label: 'Zoomland' });
    const { cx, cy } = await h.centre();
    // A square planned in map positions.
    const a = await h.toLL([cx + 120, cy - 180]), b = await h.toLL([cx + 220, cy - 80]);
    const corners: LL[] = [a, [b[0], a[1]], b, [a[0], b[1]]];
    const draftPoints = () => page.evaluate(() => (window as any).__mapmaker.store.draft?.points.length ?? 0);
    // Piece 1: two sides in one drag.
    let q = await h.toPage(corners[0]);
    await page.mouse.move(q[0], q[1]); await page.mouse.down();
    for (const k of [1, 2]) { q = await h.toPage(corners[k]); await page.mouse.move(q[0], q[1], { steps: 8 }); }
    await page.mouse.up();
    const afterPiece1 = await draftPoints();
    assert.ok(afterPiece1 >= 3, `the first piece is kept after letting go (${afterPiece1} points)`);
    // Zoom out a little between pieces, then click the last corner (a piece of one point).
    await page.mouse.move(cx, cy); await page.mouse.wheel(0, 150); await page.waitForTimeout(100);
    q = await h.toPage(corners[3]); await page.mouse.click(q[0], q[1]);
    assert.equal(await draftPoints(), afterPiece1 + 1);
    await page.getByTestId('draft-undo').click();
    assert.equal(await draftPoints(), afterPiece1, 'the last piece is taken back');
    q = await h.toPage(corners[3]); await page.mouse.click(q[0], q[1]);
    // With the pen, Ctrl+Z and Ctrl+Y act on the draft only; the project is untouched.
    const revision = () => page.evaluate(() => (window as any).__mapmaker.store.world.revision) as Promise<number>;
    const rev0 = await revision();
    await page.keyboard.press('Control+z');
    assert.equal(await draftPoints(), afterPiece1, 'Ctrl+Z took back the last piece');
    assert.equal(await revision(), rev0, 'and did not undo anything in the project');
    await page.keyboard.press('Control+y');
    assert.equal(await draftPoints(), afterPiece1 + 1, 'Ctrl+Y put it back');
    assert.equal(await revision(), rev0);
    await page.getByTestId('draft-more').click(); // (D578, history-75) The draft's name under Drafts ▾.
    await page.getByTestId('draft-name').fill('Zoomland claim');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500); // drafts are saved in the project folder shortly after each change
    await h.screenshot('border-pen-draft');
    // Close and reopen: the draft is still there.
    await page.reload();
    await page.locator('.project-row').first().dblclick();
    await page.getByTestId('home-continue').click(); // (D683: a project opens on its home)
    await page.getByTestId('map-canvas').waitFor();
    await page.waitForFunction(() => (window as any).__mapmaker.store.drafts.length === 1);
    await h.chooseTool('pen');
    await page.getByTestId('draft-more').click();
    assert.equal(await page.getByTestId('draft-name').inputValue(), 'Zoomland claim');
    await page.keyboard.press('Escape');
    assert.equal(await draftPoints(), afterPiece1 + 1, 'every point survived closing the app');
    // Finish with Enter, apply with Enter.
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-correct').waitFor();
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-correct').waitFor({ state: 'detached' });
    await h.saved();
    const mid: LL = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    assert.equal(await h.ownerAt(mid, '1985'), 'Zoomland', 'the finished border painted the square');
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.drafts.length), 0, 'the finished draft is gone');
    await page.getByTestId('tool-select').click();
  });

  await h.step('Smart brushes (D148): the geography-aware brush pulls a stroke beside the Rhine onto it, weights moved live, a pin, the line used; ridges for the pen in the Pyrenees; the strategic brush pulls a town onto your side, sides swapped; undone', async () => {
    const keep = await page.evaluate(() => (window as any).__mapmaker.store.camera);
    const adjust = () => page.evaluate(() => (window as any).__mapmaker.store.adjust);
    const weight = async (key: string, v: number) => { await page.getByTestId('smart-adjust').getByTestId(`smart-${key}`).fill(String(v)); };
    // The Upper Rhine, close enough for Natural Earth's detailed rivers.
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 7.9, lat: 48.7, zoom: 6.2, rotation: 0, projection: 'equirectangular' }));
    await page.waitForFunction(() => (window as any).__mapmaker.store.basemap?.scales.some((b: any) => b.scale === '10m' && b.rivers), null, { timeout: 60000 });
    await page.waitForTimeout(300);
    // The Rhine: the river nearest the bank at Strasbourg.
    const rhine = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const r = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect();
      const sc = B.chooseScale(s.basemap, B.makeView(s.camera, r.width, r.height));
      let best: number[][] = [], bd = Infinity;
      for (const l of sc.rivers.lines.coordinates) for (const p of l) { const d = Math.hypot(p[0] - 7.8, p[1] - 48.58); if (d < bd) { bd = d; best = l; } }
      // (And every river near it: the brush follows whichever runs nearest the stroke.)
      const near = sc.rivers.lines.coordinates.filter((l: number[][]) => l.some((p) => p[0] > 7 && p[0] < 9 && p[1] > 48 && p[1] < 49.3));
      return { near: bd, line: best, all: near };
    });
    assert.ok(rhine.near < 0.02, `the Rhine found (${rhine.near.toFixed(3)}° from its bank)`);
    // (The brush in hand first: its options bar shows over the map and moves it down, flatcity-108.)
    await h.chooseTool('lasso');
    const along = rhine.line.filter((p) => p[1] > 48.3 && p[1] < 49.0);
    const onPage: Array<[number, number]> = [];
    for (const p of along) onPage.push(await h.toPage([p[0], p[1]]));
    onPage.sort((u, v) => u[1] - v[1]);
    // A brush stroke on the German bank (tributaries join it across, none runs alongside): down the river 9 px
    // east of it, then back north 170 px further east.
    const top = onPage[0], bottom = onPage[onPage.length - 1];
    const stroke: Array<[number, number]> = [...onPage.map(([x, y]) => [x + 9, y] as [number, number]), [bottom[0] + 170, bottom[1]], [top[0] + 170, top[1]]];
    const distTo = (lines: number[][][]) => (p: number[]) => {
      let b = Infinity;
      for (const line of lines) for (let i = 0; i + 1 < line.length; i++) {
        const u = line[i], v = line[i + 1], dx = v[0] - u[0], dy = v[1] - u[1], l2 = dx * dx + dy * dy;
        const k = l2 ? Math.max(0, Math.min(1, ((p[0] - u[0]) * dx + (p[1] - u[1]) * dy) / l2)) : 0;
        b = Math.min(b, Math.hypot(p[0] - u[0] - k * dx, p[1] - u[1] - k * dy));
      }
      return b;
    };
    const distToRhine = distTo([rhine.line]), distToRiver = distTo(rhine.all);
    // (The side drawn beside the river: what lies near it, away from the corners.)
    const eastSide = (line: number[][]) => line.filter((p) => p[1] > 48.45 && p[1] < 48.85 && distToRhine(p) < 0.12);
    await page.getByTestId('paint-owner').selectOption({ label: A });
    assert.equal(await page.getByTestId('smart-brush').locator('summary').innerText().then((x) => x.trim()), 'Brush');
    await page.getByTestId('smart-brush').locator('summary').click();
    await page.getByTestId('smart-on').check();
    await page.getByTestId('smart-geography').check();
    // (Rivers only, for now.)
    for (const k of ['coasts', 'ridges', 'borders', 'lines']) await page.getByTestId('smart-brush').getByTestId(`smart-${k}`).fill('0');
    await page.getByTestId('smart-brush').getByTestId('smart-rivers').fill('80');
    await page.getByTestId('smart-brush').locator('summary').click();
    assert.equal(await page.getByTestId('smart-brush').locator('summary').innerText().then((x) => x.trim()), 'Brush · Smart: Geography');
    await h.drawLasso(stroke);
    // Shown adjusted, the stroke beside it; (D589, dialogs-43) the question of what it means asked at once beside it,
    // the adjusted line chosen there.
    await page.getByTestId('smart-adjust').waitFor();
    await page.waitForFunction(() => { const a = (window as any).__mapmaker.store.adjust; return a?.result && a.followed > 0; });
    await page.getByTestId('confirm-edit').waitFor();
    assert.equal(await page.getByTestId('smart-use').count(), 0, 'one step: the panel has no buttons of its own');
    assert.ok(await page.getByTestId('smart-line-adjusted').isChecked(), 'the adjusted line chosen');
    let a = await adjust();
    const followed = eastSide(a.result[0]);
    assert.ok(followed.length >= 10, `${followed.length} points beside the river`);
    const worst = Math.max(...followed.map(distToRiver));
    assert.ok(worst < 1e-5, `the side drawn beside the river is a river's course (${worst.toExponential(1)}° off at worst)`);
    const drawnOff = eastSide(a.lines[0].stroke).map(distToRhine).sort((u: number, v: number) => u - v);
    assert.ok(drawnOff[Math.floor(drawnOff.length / 2)] > 0.02, 'the stroke itself, beside it, kept as the ghost');
    await h.screenshot('smart-brush-rhine');
    // The river's weight to nothing, live: the line as drawn; and back.
    await weight('rivers', 0);
    await page.waitForFunction(() => { const a = (window as any).__mapmaker.store.adjust; return a?.result && a.followed === 0; });
    a = await adjust();
    const loose = eastSide(a.result[0]).map(distToRhine).sort((u: number, v: number) => u - v);
    assert.ok(loose[Math.floor(loose.length / 2)] > 0.02, `no pull: beside the river as drawn (${loose[Math.floor(loose.length / 2)].toFixed(3)}°)`);
    await weight('rivers', 80);
    await page.waitForFunction(() => { const a = (window as any).__mapmaker.store.adjust; return a?.result && a.followed > 0; });
    // A pin 30 px east of the river, halfway down: the line passes through it; clicked again, gone.
    const mid = along.reduce((b, p) => (Math.abs(p[1] - 48.65) < Math.abs(b[1] - 48.65) ? p : b), along[0]);
    const midPage = await h.toPage([mid[0], mid[1]]);
    await page.mouse.click(midPage[0] + 30, midPage[1]);
    await page.waitForFunction(() => { const a = (window as any).__mapmaker.store.adjust; return a?.pins.length === 1 && a.result; });
    a = await adjust();
    const pin = a.pins[0];
    assert.ok(a.result[0].some((p: number[]) => Math.hypot(p[0] - pin[0], p[1] - pin[1]) < 1e-6), 'through the pin');
    await page.mouse.click(midPage[0] + 30, midPage[1]);
    await page.waitForFunction(() => { const a = (window as any).__mapmaker.store.adjust; return a?.pins.length === 0 && a.result; });
    // Applied from the question: the land is held up to the river and not across it.
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.saved();
    assert.equal(await h.ownerAt([mid[0] + 0.025, mid[1]], '1985'), A, 'up to the river');
    assert.notEqual(await h.ownerAt([mid[0] - 0.03, mid[1]], '1985'), A, 'and not across it');
    await page.getByTestId('undo').click();
    await h.saved();
    // Ridges, for the border pen along the Pyrenees, a little north of the main ridge.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ lon: 0.5, lat: 42.75, zoom: 5, rotation: 0, projection: 'equirectangular' }); s.terrainOf(s.world.get('map_space', s.spaceId)); });
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.earthTerrain, null, { timeout: 60000 });
    await h.chooseTool('pen');
    await page.getByTestId('pen-mode').selectOption('freehand');
    await page.getByTestId('smart-brush').locator('summary').click();
    await page.getByTestId('smart-brush').getByTestId('smart-rivers').fill('0');
    await page.getByTestId('smart-brush').getByTestId('smart-ridges').fill('100');
    await page.getByTestId('smart-brush').getByTestId('smart-radius').fill('26');
    await page.getByTestId('smart-brush').locator('summary').click();
    const drawLine = async (u: [number, number], v: [number, number]) => {
      await page.mouse.move(u[0], u[1]);
      await page.mouse.down();
      for (let i = 1; i <= 30; i++) await page.mouse.move(u[0] + ((v[0] - u[0]) * i) / 30, u[1] + ((v[1] - u[1]) * i) / 30);
      await page.mouse.up();
    };
    await drawLine(await h.toPage([-0.6, 42.86]), await h.toPage([1.6, 42.86]));
    await page.waitForFunction(() => { const a = (window as any).__mapmaker.store.adjust; return a?.result && !a.missing.length; });
    await page.getByTestId('smart-use').click();
    const pen = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const pts = s.draft.points as number[][];
      const mean = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length;
      const drawn: number[] = [];
      for (let i = 0; i <= 20; i++) drawn.push(B.heightAt(s.earthTerrain, -0.6 + (2.2 * i) / 20, 42.86));
      return { lat: mean(pts.map((p) => p[1])), h: mean(pts.map((p) => B.heightAt(s.earthTerrain, p[0], p[1]))), drawnH: mean(drawn), ends: [pts[0], pts[pts.length - 1]] };
    });
    console.log(`    the pen's line on the ridges: from ${pen.drawnH.toFixed(0)} m on average as drawn to ${pen.h.toFixed(0)} m, its mean latitude ${pen.lat.toFixed(3)}° (drawn at 42.86°)`);
    assert.ok(pen.lat < 42.84 && pen.h > pen.drawnH + 80, 'onto the crest: further south, higher');
    assert.ok(Math.abs(pen.ends[0][1] - 42.86) < 0.03 && Math.abs(pen.ends[1][1] - 42.86) < 0.03, 'its ends where they were drawn');
    await h.screenshot('smart-brush-pyrenees');
    page.once('dialog', (d) => d.accept());
    await page.getByTestId('draft-discard').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.drafts.length === 0);
    // The strategic brush: a town 8 px below a line drawn left to right; your side the left (above).
    const townAt = await h.toLL([(await h.centre()).cx, (await h.centre()).cy + 8]);
    await page.evaluate((ll) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const id = s.execute((w: any) => B.commands.createEntity(w, { type_id: 'settlement', name: 'Strategoburg' }));
      s.execute((w: any) => B.commands.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon: ll[0], lat: ll[1], mode: { kind: 'correct', t: { day: -Infinity, ms: 0 } } }));
    }, townAt);
    await h.saved();
    await page.getByTestId('smart-brush').locator('summary').click();
    await page.getByTestId('smart-strategic').check();
    for (const k of ['rivers', 'ridges', 'rough', 'points', 'passes', 'borders', 'lines']) { const f = page.getByTestId('smart-brush').getByTestId(`smart-${k}`); if (await f.count()) await f.fill('0'); }
    await page.getByTestId('smart-brush').getByTestId('smart-towns').fill('100');
    await page.getByTestId('smart-brush').getByTestId('smart-radius').fill('24');
    await page.getByTestId('smart-brush').locator('summary').click();
    assert.equal(await page.getByTestId('smart-brush').locator('summary').innerText().then((x) => x.trim()), 'Smart brush: Strategic');
    const { cx, cy } = await h.centre();
    await drawLine([cx - 200, cy], [cx + 200, cy]);
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.adjust?.result);
    // Where the line passes the town, on the page.
    const passAt = async () => {
      const r = await adjust();
      const pts: Array<[number, number]> = [];
      for (const q of r.result[0]) pts.push(await h.toPage([q[0], q[1]]));
      for (let i = 0; i + 1 < pts.length; i++) { const [u, v] = [pts[i], pts[i + 1]]; if ((u[0] - cx) * (v[0] - cx) <= 0 && u[0] !== v[0]) return u[1] + ((v[1] - u[1]) * (cx - u[0])) / (v[0] - u[0]); }
      return NaN;
    };
    const below = await passAt();
    assert.ok(below > cy + 10, `pulled onto your side: the line passes below the town (${(below - cy).toFixed(1)} px below the stroke)`);
    assert.match(await page.getByTestId('smart-side').innerText(), /left \(as drawn\)/);
    await h.screenshot('smart-brush-strategic');
    // Your side the right (below), where the town already is: the line as drawn.
    await page.getByTestId('smart-swap').click();
    await page.waitForFunction(() => { const a = (window as any).__mapmaker.store.adjust; return a?.side === -1 && a.result; });
    const asDrawn = await passAt();
    assert.ok(Math.abs(asDrawn - cy) < 4, `swapped: the town already on your side, the line as drawn (${(asDrawn - cy).toFixed(1)} px off)`);
    // Esc drops the drawing (the pen's piece taken back).
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !(window as any).__mapmaker.store.adjust && !((window as any).__mapmaker.store.draft?.points.length));
    if (await page.evaluate(() => (window as any).__mapmaker.store.drafts.length)) { page.once('dialog', (d) => d.accept()); await page.getByTestId('draft-discard').click(); }
    // The town taken away again (two undo steps); the smart brush off (the choice is kept on this computer).
    await page.getByTestId('tool-select').click();
    for (let i = 0; i < 2; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').some((e: any) => e.name === 'Strategoburg')), false);
    await h.chooseTool('lasso');
    await page.getByTestId('smart-brush').locator('summary').click();
    await page.getByTestId('smart-geography').check();
    await page.getByTestId('smart-on').uncheck();
    await page.getByTestId('smart-brush').locator('summary').click();
    assert.equal(await page.getByTestId('smart-brush').locator('summary').innerText().then((x) => x.trim()), 'Brush');
    await page.getByTestId('tool-select').click();
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera(c), keep);
  });

  let colours: Record<string, string> = {};
  await h.step('A character: a point that travels between places over time, moved by dragging, leaves the map; never territory', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByTestId('tool-select').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: -30, lat: 45, zoom: 1.6, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1500');
    const C1: LL = [-45, 55], C2: LL = [-20, 62], C3: LL = [-28, 50];
    const ownersBefore = [await h.ownerAt(C1, '1550'), await h.ownerAt(C2, '1650')];
    const eventCount = () => page.evaluate(() => (window as any).__mapmaker.store.world.all('event').length) as Promise<number>;
    const eventsBefore = await eventCount();
    // A new character: made under People (D684: one word for them everywhere), ready to place.
    await page.locator('.list-panel').getByRole('button', { name: '+ Person' }).first().click();
    await page.getByTestId('new-character-name').fill('Ilse the Wanderer');
    await page.getByTestId('new-character-create').click();
    await page.getByTestId('character-panel').waitFor();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.tool), 'place', 'ready to place');
    let q = await h.toPage(C1); await page.mouse.click(q[0], q[1]);
    await h.setDate('1600');
    q = await h.toPage(C2); await page.mouse.click(q[0], q[1]);
    await h.saved();
    const drawn = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCharacters) as Promise<Array<{ name: string; lon: number; lat: number; moving: boolean }>>;
    let c = (await drawn()).find((x) => x.name === 'Ilse the Wanderer')!;
    assert.ok(c && Math.abs(c.lon - C2[0]) < 0.6 && Math.abs(c.lat - C2[1]) < 0.6, `in 1600 at the second place (${c?.lon}, ${c?.lat})`);
    // Half-way through, travelling between the two places.
    await h.setDate('1550');
    c = (await drawn()).find((x) => x.name === 'Ilse the Wanderer')!;
    assert.ok(c.moving && c.lon > C1[0] + 3 && c.lon < C2[0] - 3, `travelling in 1550 (${c.lon}, ${c.lat})`);
    assert.match((await page.getByTestId('character-where').textContent()) ?? '', /travelling/);
    await h.screenshot('character-travelling');
    // Not before its first place; and never territory.
    await h.setDate('1499');
    assert.ok(!(await drawn()).some((x) => x.name === 'Ilse the Wanderer'), 'not on the map before 1500');
    assert.deepEqual([await h.ownerAt(C1, '1550'), await h.ownerAt(C2, '1650')], ownersBefore, 'the places it stands on belong to whoever held them');
    // Drag the marker with Select in 1600: that placement moves (no new one).
    await h.setDate('1600');
    await page.getByTestId('tool-select').click();
    // Leaving the People tool takes its hint line away and the map grows: wait for that before
    // measuring where things are (the map now redraws faster than the page settles).
    await page.waitForTimeout(150);
    const from = await h.toPage(C2), to = await h.toPage(C3);
    await page.mouse.move(from[0], from[1]); await page.mouse.down();
    await page.mouse.move(to[0], to[1], { steps: 8 }); await page.mouse.up();
    await h.saved();
    assert.equal(await page.getByTestId('character-place').count(), 2, 'still two places');
    c = (await drawn()).find((x) => x.name === 'Ilse the Wanderer')!;
    assert.ok(Math.abs(c.lon - C3[0]) < 0.6 && Math.abs(c.lat - C3[1]) < 0.6, `dragged to the third place (${c.lon}, ${c.lat})`);
    // Appears instead of travelling: waits at the first place until 1600.
    await page.getByTestId('character-arrive').selectOption('jump');
    await h.setDate('1550');
    c = (await drawn()).find((x) => x.name === 'Ilse the Wanderer')!;
    assert.ok(!c.moving && Math.abs(c.lon - C1[0]) < 0.6, 'waits at the first place');
    await page.getByTestId('character-arrive').selectOption('travel');
    // Leaves the map in 1700 (and undo brings it back).
    await h.setDate('1700');
    await page.getByTestId('character-leaves').click();
    await h.setDate('1750');
    assert.ok(!(await drawn()).some((x) => x.name === 'Ilse the Wanderer'), 'gone after leaving');
    await page.getByTestId('undo').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastCharacters.some((x: any) => x.name === 'Ilse the Wanderer'));
    assert.equal(await eventCount(), eventsBefore, 'placing and moving a character makes no event');
    await h.screenshot('character-panel');
  });

  await h.step('A character\'s icon: a ship facing the way it sails and flipped on the way back, an airliner turned, on a disc, larger; back to the marker', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByTestId('tool-select').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: -30, lat: 45, zoom: 1.6, rotation: 0, projection: 'equirectangular' }));
    const id = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Ilse the Wanderer').id);
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id } }), id);
    await page.getByTestId('dock-tab-looks').click(); // (its icon is in Looks, a tab behind Properties: D537)
    await page.getByTestId('character-icon').waitFor();
    const ilse = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCharacters.find((c: any) => c.name === 'Ilse the Wanderer')) as Promise<{ icon: string; angle: number; mirror: boolean; r: number }>;
    const shows = (want: string) => page.waitForFunction((w) => (window as any).__mapmaker.store.renderer.lastCharacters.find((c: any) => c.name === 'Ilse the Wanderer')?.icon === w, want);
    // On the way east in 1550, from 45°W to 28°W.
    await h.setDate('1550');
    assert.equal((await ilse()).icon, 'marker', 'a round marker to begin with');
    await page.getByTestId('icon-choose').click();
    await page.getByTestId('icon-grid').waitFor();
    await page.getByTestId('icon-option-sailing-ship').click();
    await shows('sailing-ship');
    assert.match(await page.getByTestId('character-icon-now').innerText(), /Sailing ship/);
    assert.equal((await ilse()).mirror, false, 'sailing east, it faces east');
    // Back west by 1650: flipped on the way.
    await page.getByTestId('dock-tab-properties').click(); 
    await page.getByTestId('place-character-button').click();
    await h.setDate('1650');
    const q = await h.toPage([-50, 47]); await page.mouse.click(q[0], q[1]);
    await h.saved();
    await page.getByTestId('tool-select').click();
    await h.setDate('1625');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastCharacters.find((c: any) => c.name === 'Ilse the Wanderer')?.mirror === true);
    await h.screenshot('character-icon');
    // An airliner turns to face the way it flies: its nose to the west.
    await page.getByTestId('dock-tab-looks').click(); 
    await page.getByTestId('icon-choose').click();
    await page.getByTestId('icon-option-airliner').click();
    await shows('airliner');
    const plane = await ilse();
    const nose = [Math.sin(plane.angle), -Math.cos(plane.angle)];
    assert.ok(nose[0] < -0.8, `its nose points west (${nose.map((v) => v.toFixed(2))})`);
    // On a disc of its colour, then three times the size (one change to undo for the slider).
    await page.getByTestId('icon-look').selectOption('badge');
    await page.waitForFunction(() => /"look":"badge"/.test((window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Ilse the Wanderer').style));
    const small = (await ilse()).r;
    await page.getByTestId('icon-size').focus();
    await page.keyboard.press('End');
    await page.waitForFunction((r) => (window as any).__mapmaker.store.renderer.lastCharacters.find((c: any) => c.name === 'Ilse the Wanderer')?.r > r * 2.5, small);
    assert.match((await page.getByTestId('character-icon').innerText()), /\(%\)\s+300/);
    // Shown in the list of characters too.
    assert.equal(await page.getByTestId('entity-row-Ilse the Wanderer').locator('canvas').count(), 1, 'its icon in the list');
    // Back to the round marker; the place of 1650 removed again.
    await page.getByTestId('icon-choose').click();
    await page.getByTestId('icon-marker').click();
    await shows('marker');
    await page.getByTestId('dock-tab-properties').click(); 
    await page.getByTestId('character-place').nth(2).getByRole('button', { name: 'Remove' }).click();
    await h.saved();
    assert.equal(await page.getByTestId('character-place').count(), 2, 'its two places as before');
  });

  await h.step('A unit: a character belonging to a country takes its colour; an arrow of advance while it travels, none when it stands', async () => {
    const id = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Ilse the Wanderer').id);
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ tool: 'select', selection: { kind: 'entity', id } }), id);
    await page.getByTestId('character-unit').waitFor();
    const colB = await page.evaluate((n) => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === n).color, B);
    const ilse = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCharacters.find((c: any) => c.name === 'Ilse the Wanderer')) as Promise<{ color: string }>;
    await h.setDate('1550');
    await page.getByTestId('character-side').selectOption({ label: B });
    await page.waitForFunction((c) => (window as any).__mapmaker.store.renderer.lastCharacters.find((x: any) => x.name === 'Ilse the Wanderer')?.color === c, colB);
    await page.getByTestId('character-route').selectOption('arrow');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastAdvances === 1);
    await h.screenshot('unit-advancing');
    // Standing still after arriving in 1600: no arrow.
    await h.setDate('1650');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastAdvances === 0);
    assert.equal((await ilse()).color, colB);
    // Back as it was.
    await page.getByTestId('character-route').selectOption('');
    await page.getByTestId('character-side').selectOption('');
    await h.saved();
    await page.waitForFunction((c) => (window as any).__mapmaker.store.renderer.lastCharacters.find((x: any) => x.name === 'Ilse the Wanderer')?.color !== c, colB);
  });

  await h.step('A city: founded at a date, moved at once (never travelling), abandoned; drawn as its own layer', async () => {
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: -30, lat: 45, zoom: 1.6, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1500');
    const K1: LL = [-38, 58], K2: LL = [-25, 56];
    await page.locator('.list-panel').getByRole('button', { name: '+ City' }).first().click();
    await page.getByTestId('new-city-name').fill('Port Aster');
    await page.getByTestId('new-city-create').click();
    await page.getByTestId('character-panel').waitFor();
    let q = await h.toPage(K1); await page.mouse.click(q[0], q[1]);
    const cities = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCities) as Promise<Array<{ name: string; lon: number; lat: number; moving: boolean }>>;
    await h.setDate('1600');
    await page.getByTestId('tool-select').click();
    q = await h.toPage(K1); const q2 = await h.toPage(K2);
    await page.mouse.move(q[0], q[1]); await page.mouse.down(); await page.mouse.move(q2[0], q2[1], { steps: 8 }); await page.mouse.up();
    await h.saved();
    await h.setDate('1550');
    let c = (await cities()).find((x) => x.name === 'Port Aster')!;
    assert.ok(c && !c.moving && Math.abs(c.lon - K1[0]) < 0.6, `in 1550 still at its first place (${c?.lon})`);
    assert.ok(!(await page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCharacters)).some((x: any) => x.name === 'Port Aster'), 'drawn as a city, not a character');
    await h.setDate('1650');
    c = (await cities()).find((x) => x.name === 'Port Aster')!;
    assert.ok(Math.abs(c.lon - K2[0]) < 0.6, 'moved in 1600');
    await page.getByTestId('character-leaves').click();
    await h.setDate('1700');
    assert.ok(!(await cities()).some((x) => x.name === 'Port Aster'), 'abandoned');
    await h.setDate('1499');
    assert.ok(!(await cities()).some((x) => x.name === 'Port Aster'), 'not yet founded');
    await page.getByTestId('place-from-beginning').click();
    assert.ok((await cities()).some((x) => x.name === 'Port Aster'), 'there from the beginning');
    await h.screenshot('city');
    // Seen whole, no cities at all, as maps online (D229); closed in, its dot, then its name.
    const named = async (zoom: number) => {
      await page.evaluate((z) => (window as any).__mapmaker.store.setCamera({ lon: -30, lat: 50, zoom: z, rotation: 0, projection: 'equirectangular' }), zoom);
      await page.waitForTimeout(150);
      return (await page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCities.find((c: any) => c.name === 'Port Aster'))) as { named: boolean } | undefined;
    };
    const far = await named(0), near = await named(3);
    assert.equal(far, undefined, 'whole world: no city');
    assert.ok(near && near.named, 'zoomed in: named');
    // Where cities first appear, closing in, a city not rated is a dot alone; rated a country's capital (D219), named.
    let first = 0;
    for (let z = 0.25; z <= 3; z += 0.25) if (await named(z)) { first = z; break; }
    assert.ok(first > 0, 'cities appear as the map is closed in on');
    assert.equal((await named(first))!.named, false, 'not rated: its dot alone at first');
    await page.getByTestId('city-importance-rank').selectOption('capital');
    await h.saved();
    assert.ok((await named(first))?.named, 'rated a capital: named there');
    assert.equal(await named(0), undefined, 'even a capital is left out seen whole');
    await page.getByTestId('city-importance-rank').selectOption('auto');
    await h.saved();
    // Always shown (D229): named seen whole; one undo.
    await page.getByTestId('dock-tab-looks').click(); // (in Looks, D537)
    await page.getByTestId('city-always-shown').check();
    await h.saved();
    assert.ok((await named(0))?.named, 'always shown: named seen whole');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await named(0), undefined, 'undone');
    assert.equal(await page.getByTestId('city-always-shown').isChecked(), false);
    await named(3);
    // Renamed from 1620 on (it is abandoned in 1650): the map shows each name in its time.
    await h.setDate('1620');
    await page.getByTestId('dock-tab-properties').click();
    await page.getByTestId('rename-from').click();
    await page.getByTestId('ask-input').fill('New Aster');
    await page.getByTestId('ask-input').press('Enter');
    await h.saved();
    const cityNames = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCities.map((c: any) => c.name)) as Promise<string[]>;
    assert.ok((await cityNames()).includes('New Aster'), 'called New Aster in 1620');
    await h.setDate('1600');
    assert.ok((await cityNames()).includes('Port Aster'), 'still Port Aster in 1600');
    assert.equal(await page.getByTestId('rename-row').count(), 1);
    await h.setDate('1620');
    assert.match((await page.getByTestId('name-now').textContent()) ?? '', /New Aster/);
  });

  await h.step('Choosing several countries on the map (D189): Ctrl+click adds and takes away one, Shift+drag a box round two, Ctrl+Shift+drag over them', async () => {
    await page.getByTestId('tool-select').click();
    await h.setDate('1650');
    const chosen = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.chosen('entity').map((id: string) => s.world.get('entity', id).name).sort(); }) as Promise<string[]>;
    // (Both countries in view, nothing chosen.)
    await page.evaluate(([lon, lat]) => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setCamera({ lon, lat, zoom: 0.5, rotation: 0, projection: 'equirectangular' }); }, [(P.a[0] + P.b[0]) / 2, (P.a[1] + P.b[1]) / 2]);
    await page.waitForTimeout(500);
    const [a, b] = [await h.toPage(P.a), await h.toPage(P.b)];
    assert.deepEqual(await page.evaluate(([pa, pb]) => { const m = (window as any).__mapmaker, s = m.store, B = m.bench; const at = (p: number[]) => s.engine.valueAtPoint(s.spaceId, s.layerId, B.lonLatToVec(p[0], p[1]), s.time); const n = (id: string | null) => (id ? s.world.get('entity', id).name : null); return [n(at(pa)), n(at(pb))]; }, [P.a, P.b]), [A, B], 'the places clicked are theirs');
    // Ctrl+click: one, then the other added, then the first taken away.
    await page.mouse.click(a[0], a[1]);
    await page.keyboard.down('Control');
    await page.mouse.click(b[0], b[1]);
    assert.deepEqual(await chosen(), [A, B].sort(), 'Ctrl+click adds');
    await page.mouse.click(a[0], a[1]);
    await page.keyboard.up('Control');
    assert.deepEqual(await chosen(), [B], 'Ctrl+click again takes it away');
    await page.mouse.click(a[0], a[1]);
    assert.ok((await chosen()).length <= 1, 'a plain click: one place again');
    // Shift+drag: a box round both.
    const x0 = Math.min(a[0], b[0]) - 20, x1 = Math.max(a[0], b[0]) + 20, y0 = Math.min(a[1], b[1]) - 20, y1 = Math.max(a[1], b[1]) + 20;
    await page.keyboard.down('Shift');
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 });
    await page.mouse.move(x1, y1, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    const boxed = await chosen();
    assert.ok(boxed.includes(A) && boxed.includes(B), `the box takes both: ${boxed.join(', ')}`);
    await page.mouse.click(a[0], a[1]);
    // Ctrl+Shift+drag: every country the pointer passes over.
    await page.keyboard.down('Control');
    await page.keyboard.down('Shift');
    await page.mouse.move(a[0], a[1]);
    await page.mouse.down();
    await page.mouse.move(b[0], b[1], { steps: 12 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await page.keyboard.up('Control');
    const painted = await chosen();
    assert.ok(painted.includes(A) && painted.includes(B), `the stroke takes both: ${painted.join(', ')}`);
    await h.screenshot('map-multi-select');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
  });


  await h.step('Border shifts generated between a change\'s before and after (D195): a step every two months, real changes; more of the land each time from the gainer\'s border, some retaken; all of it at the end; another version, removed, undone', async () => {
    await page.getByTestId('studio-history').click();
    const before = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').length);
    // Two countries side by side in the southern Indian Ocean, and a war in which the first takes all of the second (drawn as one change).
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, C = m.bench.commands, V = m.bench.lonLatToVec;
      const ring = (x0: number, y0: number, x1: number, y1: number) => { const out: unknown[] = []; const side = (ax: number, ay: number, bx: number, by: number) => { for (let k = 0; k < 10; k++) out.push(V(ax + ((bx - ax) * k) / 10, ay + ((by - ay) * k) / 10)); }; side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0); return out; };
      const never = { day: -Infinity, ms: 0 };
      const a = s.execute((w: any) => C.createEntity(w, { type_id: 'polity', name: 'Shiftland', color: '#2f6fd6' }));
      const b = s.execute((w: any) => C.createEntity(w, { type_id: 'polity', name: 'Holdfast', color: '#d6a12f' }));
      s.execute((w: any, en: any) => C.paintTerritory(w, en, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(80, -50, 90, -40), value: a, snap: 1e-8, mode: { kind: 'correct', t: never } }));
      s.execute((w: any, en: any) => C.paintTerritory(w, en, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(90, -50, 100, -40), value: b, snap: 1e-8, mode: { kind: 'correct', t: never } }));
      const war = s.execute((w: any) => C.createEvent(w, { name: 'The Holdfast War', start: m.bench.gregorian.fromCivil({ year: 1500, month: 1, day: 1 }) }));
      s.execute((w: any, en: any) => C.paintTerritory(w, en, { spaceId: s.spaceId, layerId: s.layerId, ring: ring(90, -50, 100, -40), value: a, snap: 1e-8, mode: { kind: 'new', eventId: war } }));
      s.set({ selection: { kind: 'event', id: war } });
      return { a, b, war };
    });
    await h.saved();
    const owner = (lon: number, lat: number, date: string) => h.hook<string | null>('ownerAt', lon, lat, date);
    assert.equal(await owner(95, -45, '1 February 1500'), 'Shiftland', 'as drawn: all at once');
    // The share of Holdfast's old land Shiftland holds on a date, looked at in 400 places.
    const share = (date: string) => page.evaluate((date) => { const m = (window as any).__mapmaker; let n = 0; for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) if (m.ownerAt(90 + (i + 0.5) / 2, -50 + (j + 0.5) / 2, date) === 'Shiftland') n++; return n / 400; }, date);
    // From the change chosen in the event's panel (D210: in Properties, its Border shifts group): a step every two months for a year.
    await page.getByTestId('event-panel').waitFor();
    await page.getByTestId('change-row').click();
    await page.getByTestId('group-head-change:shifts').click(); // (folded at first)
    await page.getByTestId('border-shifts-dialog-inline').waitFor();
    await page.getByTestId('shifts-every').fill('2');
    assert.match((await page.getByTestId('shifts-count').textContent()) ?? '', /^6 steps, then the last at 1 January 1501/);
    await page.getByTestId('shifts-pushback').fill('80');
    await page.getByTestId('shifts-generate').click();
    await page.getByTestId('shifts-made').waitFor();
    await h.saved();
    assert.match((await page.getByTestId('shifts-made').textContent()) ?? '', /6 generated shifts now, every 2 months until 1 January 1501/);
    const dates = ['15 January 1500', '15 March 1500', '15 May 1500', '15 July 1500', '15 September 1500', '15 November 1500'];
    const shares: number[] = [];
    for (const d of dates) shares.push(await share(d));
    for (let i = 1; i < shares.length; i++) assert.ok(shares[i] > shares[i - 1], `more of it at every step (${shares.map((v) => v.toFixed(2)).join(', ')})`);
    assert.ok(shares[0] > 0 && shares[0] < 0.4 && shares[5] > 0.6 && shares[5] < 1, `from a little to nearly all (${shares.map((v) => v.toFixed(2)).join(', ')})`);
    assert.equal(await share('31 December 1499'), 0, 'none before the war');
    assert.equal(await share('2 January 1501'), 1, 'all of it at the end');
    assert.equal(await owner(90.5, -45, '15 March 1500'), 'Shiftland', 'from its own border first');
    assert.equal(await owner(99.5, -45, '15 March 1500'), 'Holdfast');
    // Somewhere Holdfast takes land back between two steps.
    const back = await page.evaluate((dates) => { const m = (window as any).__mapmaker; let n = 0; for (let q = 1; q < dates.length; q++) for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) { const lon = 90 + (i + 0.5) / 2, lat = -50 + (j + 0.5) / 2; if (m.ownerAt(lon, lat, dates[q - 1]) === 'Shiftland' && m.ownerAt(lon, lat, dates[q]) === 'Holdfast') n++; } return n; }, dates);
    assert.ok(back > 0, `land retaken here and there (${back} of the places looked at)`);
    // On the map, half way: both countries' colours inside the land fought over.
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 92, lat: -45, zoom: 3.2, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('15 July 1500');
    await page.waitForTimeout(400);
    await h.screenshot('border-shifts-half-way');
    // The change's panel says so; the event's lists one change with its shifts, not seven.
    assert.match((await page.getByTestId('change-shifts').textContent()) ?? '', /Border shifts: [5-6] generated, every 2 months/);
    await page.getByTestId('change-back').click();
    assert.equal(await page.getByTestId('change-row').count(), 1);
    assert.match((await page.getByTestId('change-row').locator('xpath=ancestor::div[contains(@class,"effect")][1]').textContent()) ?? '', /border shifts/);
    // Another version: other shifts in their place; removed: all at once again.
    await page.getByTestId('change-row').click();
    await page.getByTestId('shifts-another').click();
    await page.waitForFunction(() => /pattern 2\)/.test(document.querySelector('[data-testid=shifts-made]')?.textContent ?? ''));
    await h.saved();
    const other: number[] = [];
    for (const d of dates) other.push(await share(d));
    assert.notDeepEqual(other, shares, 'another version');
    assert.equal(await share('2 January 1501'), 1);
    await page.getByTestId('shifts-remove').click();
    await page.waitForFunction(() => !document.querySelector('[data-testid=shifts-made]'));
    await h.saved();
    assert.equal(await share('15 January 1500'), 1, 'removed: all at once again');
    // Undone, step by step, to before the two countries.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    for (let i = 0; i < 12 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').length)) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').length), before);
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 0, lat: 20, zoom: 0, rotation: 0, projection: 'equirectangular' }));
  });
  await h.step('Working with many: Ctrl/Shift to choose, right-click menus, groups of countries, labels of a group, cities under their country, several events deleted at once', async () => {
    await page.getByTestId('tool-select').click();
    await h.setDate('1650');
    // Choose two countries with Ctrl + click; right-click: make a group of them.
    await page.getByTestId(`entity-row-${A}`).click();
    await page.getByTestId(`entity-row-${B}`).click({ modifiers: ['Control'] });
    assert.deepEqual((await page.evaluate(() => (window as any).__mapmaker.store.multi?.ids.length)), 2, 'two chosen');
    await page.getByTestId(`entity-row-${B}`).click({ button: 'right' });
    await page.getByTestId('context-menu').waitFor();
    await page.getByTestId('menu-new-group').click();
    await page.getByTestId('ask-input').fill('Main powers');
    await page.getByTestId('ask-input').press('Enter');
    await page.getByTestId('entity-group-Main powers').waitFor();
    // Fold the group by its arrow: its countries leave the list; unfold. (Its row itself chooses the group, D237.)
    await page.getByTestId('entity-group-fold-Main powers').click();
    assert.equal(await page.getByTestId(`entity-row-${A}`).count(), 0, 'folded away');
    await page.getByTestId('entity-group-fold-Main powers').click();
    await page.getByTestId(`entity-row-${A}`).waitFor();
    // Hide the labels of the whole group from its menu, and show them again.
    const labelled = async () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastLabels.map((l: any) => l.text)) as Promise<string[]>;
    assert.ok((await labelled()).some((t) => t === A), 'A is labelled');
    await page.getByTestId('entity-group-Main powers').click({ button: 'right' });
    await page.getByTestId('menu-hide-labels').click();
    await h.saved();
    assert.ok(!(await labelled()).some((t) => t === A || t === B), 'the group\'s labels are hidden');
    await page.getByTestId('entity-group-Main powers').click({ button: 'right' });
    await page.getByTestId('menu-show-labels').click();
    assert.ok((await labelled()).some((t) => t === A), 'shown again');
    await h.screenshot('group-and-menu');
    // A city on A's land is listed under A.
    await page.locator('.list-panel').getByRole('button', { name: '+ City' }).first().click();
    await page.getByTestId('new-city-name').fill('Testa Harbour');
    await page.getByTestId('new-city-create').click();
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), P.a);
    const q = await h.toPage(P.a); await page.mouse.click(q[0], q[1]);
    await h.saved();
    await page.getByTestId(`cities-of-${A}`).click();
    await page.getByTestId('entity-row-Testa Harbour').first().waitFor(); // (under its country, and in Places)
    assert.match((await page.getByTestId(`cities-of-${A}`).getAttribute('title')) ?? '', /its city$/); // (D675: how many is said over the mark that folds them)
    // A second city right beside it: names and labels move apart, or the less important is hidden;
    // nothing drawn overlaps.
    await page.locator('.list-panel').getByRole('button', { name: '+ City' }).first().click();
    await page.getByTestId('new-city-name').fill('Testa Port');
    await page.getByTestId('new-city-create').click();
    await page.mouse.click(q[0] + 14, q[1] + 3);
    await h.saved();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastCities.length >= 2);
    type B = [number, number, number, number];
    const boxes = await page.evaluate(() => {
      const r = (window as any).__mapmaker.store.renderer;
      return [...r.lastLabels.filter((l: any) => l.drawn).map((l: any) => ({ name: l.text, box: l.box })), ...r.lastCities.filter((c: any) => c.named).map((c: any) => ({ name: c.name, box: c.box }))];
    }) as Array<{ name: string; box: B }>;
    const overlap = (a: B, b: B) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.ok(!overlap(boxes[i].box, boxes[j].box), `"${boxes[i].name}" and "${boxes[j].name}" do not overlap`);
    assert.ok(boxes.some((b) => b.name === A), 'the country keeps its label');
    const dots = await page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCities.map((c: any) => c.name)) as string[];
    assert.ok(dots.includes('Testa Port') && dots.includes('Testa Harbour'), 'both cities are drawn');
    await h.screenshot('labels-apart');
    // Events: Shift + click chooses a run; Delete deletes them all (no question, one undo).
    await page.getByTestId('tool-select').click();
    const evRows = page.locator('[data-testid^=event-row-]');
    const before = await evRows.count();
    await evRows.nth(0).click();
    await evRows.nth(2).click({ modifiers: ['Shift'] });
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.chosen('event').length), 3);
    // (No question asked, D376: undo brings them back.)
    await page.keyboard.press('Delete');
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid^=event-row-]').length === n - 3, before);
    await h.saved();
    await page.getByTestId('undo').click();
    await page.waitForFunction((n) => document.querySelectorAll('[data-testid^=event-row-]').length === n, before);
  });

  await h.step("Changes over time: a country shown lightly, the land it gained in a year, a decade, a century", async () => {
    await page.getByTestId('tool-select').click();
    await page.locator('.list-panel .row', { hasText: A }).first().click();
    await page.getByTestId('entity-panel').waitFor();
    await page.getByTestId('entity-territory-more').locator('summary').click(); // (folded under More, D549)
    await page.getByTestId('history-mode').check();
    await page.getByTestId('history-unit').selectOption('year');
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 1, rotation: 0, projection: 'equirectangular' }), P.b);
    await h.setDate('1 June 1900');
    assert.equal(await page.getByTestId('history-period').textContent(), '1900');
    // In 1900 A annexed B: it gained land, lost none, and the Union is listed.
    const summary = (await page.getByTestId('history-summary').textContent()) ?? '';
    const km = (re: RegExp) => Number((re.exec(summary)?.[1] ?? '0').replace(/,/g, ''));
    assert.ok(km(/Gained ([\d,]+) km²/) > 100000 && km(/lost ([\d,]+) km²/) === 0, `gained, not lost: ${summary}`);
    assert.ok((await page.getByTestId('history-change').allTextContents()).some((t) => /Union/.test(t) && /from Duchy of Proba/.test(t)), 'the Union is listed, with whom from');
    // On the map, B's former land is marked as gained (green), A's own land only lightly.
    const px = async (ll: LL) => { const q = await h.toPage(ll); return page.evaluate(([x, y]) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; const r = c.getBoundingClientRect(), k = c.width / r.width; return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data).slice(0, 3); }, q); };
    const gained = await px(P.b);
    await page.getByTestId('history-mode').uncheck();
    const plain = await px(P.b);
    await page.getByTestId('history-mode').check();
    const greener = (gained[1] - gained[0]) - (plain[1] - plain[0]);
    assert.ok(greener > 40, `B's former land is marked green (${plain} -> ${gained})`);
    await h.screenshot('changes-over-time-1900');
    // The year before: nothing changed. A century: the same gain (and 1800's treaty, if it touched A).
    await page.getByTestId('history-prev').click();
    assert.equal(await page.getByTestId('history-period').textContent(), '1899');
    assert.equal(await page.getByTestId('history-change').count(), 0);
    await page.getByTestId('history-unit').selectOption('years');
    await page.getByTestId('history-years').fill('100');
    assert.equal(await page.getByTestId('history-period').textContent(), '1800–1899');
    await page.getByTestId('history-next').click();
    assert.equal(await page.getByTestId('history-period').textContent(), '1900–1999');
    assert.ok((await page.getByTestId('history-change').count()) >= 1);
    await page.getByTestId('history-mode').uncheck();
  });

  await h.step('Compare two dates: the date viewed left of a line, another right; the line dragged; the dates swapped', async () => {
    const px = async (ll: LL) => { const q = await h.toPage(ll); return page.evaluate(([x, y]) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; const r = c.getBoundingClientRect(), k = c.width / r.width; return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data).slice(0, 3); }, q); };
    const near = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 12;
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 1, rotation: 0, projection: 'equirectangular' }), P.b);
    // B's land in 1899 (B's own) and in 1901 (annexed by A in 1900): two colours.
    await h.setDate('1 June 1899');
    const before = await px(P.b);
    await h.setDate('1 June 1901');
    const after = await px(P.b);
    assert.ok(!near(before, after), `B's land changes colour in 1900 (${before} -> ${after})`);
    // Comparing: the other date is at first the day before the last change (the annexation).
    await page.getByTestId('compare-toggle').click();
    const other = await page.getByTestId('compare-date').inputValue();
    assert.match(other, /1899/, other);
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    const at = await h.toPage(P.b);
    const split = () => page.evaluate(() => (window as any).__mapmaker.store.compare.split as number);
    const lineX = async () => box.x + (await split()) * box.width;
    // Drag the line to the left of B's land: B's land shows the other date (1899).
    await page.mouse.move(await lineX(), box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(at[0] - 120, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    assert.ok((await lineX()) < at[0] - 100, 'the line moved');
    assert.ok(near(await px(P.b), before), `right of the line: 1899 (${await px(P.b)} vs ${before})`);
    await h.screenshot('compare-dates');
    // To the right of it: the date viewed (1901).
    await page.mouse.move(await lineX(), box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(at[0] + 120, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    assert.ok(near(await px(P.b), after), `left of the line: 1901 (${await px(P.b)} vs ${after})`);
    // Swapped: the date viewed becomes 1899, the other 1901.
    await page.getByTestId('compare-swap').click();
    assert.match(await page.getByTestId('compare-date').inputValue(), /1901/);
    assert.match(await page.getByTestId('current-date').inputValue(), /1899/);
    assert.ok(near(await px(P.b), before), 'left of the line now 1899');
    // Off again: the whole map at the date viewed.
    await page.getByTestId('compare-toggle').click();
    assert.equal(await page.getByTestId('compare-date').count(), 0);
    assert.ok(near(await px(P.b), before));
    await h.setDate('1 June 1901');
  });

  await h.step('Branches (D150): a branch from the date viewed shares what came before, live, and has its own history after; switched from the title bar; its events listed in it alone; compared with the main timeline side by side; a shot of it; deleted and brought back', async () => {
    // A map of its own, so nothing else is touched: Ostland holds it from the start; Westria takes the west in 1950.
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-round').check();
    await page.getByTestId('new-map-name').fill('Forks');
    await page.getByTestId('new-map-radius').fill('3000');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.get('map_space', (window as any).__mapmaker.store.spaceId)?.name === 'Forks');
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, cmd = B.commands;
      const Y = (y: number) => B.gregorian.fromCivil({ year: y });
      const sq = (w: number, so: number, e: number, n: number) => [[w, so], [e, so], [e, n], [w, n]].map(([lon, lat]) => B.lonLatToVec(lon, lat));
      const ost = s.execute((w: any) => cmd.createEntity(w, { type_id: 'polity', name: 'Ostland', color: '#3a7bd5' }));
      const west = s.execute((w: any) => cmd.createEntity(w, { type_id: 'polity', name: 'Westria', color: '#d55e3a' }));
      s.execute((w: any, e: any) => cmd.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: sq(0, 40, 10, 50), value: ost, snap: 1e-7, mode: { kind: 'correct', t: { day: -Infinity, ms: 0 } } }));
      const ev = s.execute((w: any) => cmd.createEvent(w, { name: 'Westria takes the west', start: Y(1950) }));
      s.execute((w: any, e: any) => cmd.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: sq(0, 40, 5, 50), value: west, snap: 1e-7, mode: { kind: 'new', eventId: ev } }));
      s.setCamera({ lon: 5, lat: 45, zoom: 3.2, rotation: 0, projection: 'equirectangular' });
      return { ost, west, ev };
    });
    const W: LL = [2.5, 45], E: LL = [7.5, 42.5];
    await h.setDate('1 June 1940');
    assert.equal(await page.getByTestId('branch-select').count(), 0, 'no list of timelines while there is only the main one');
    // A branch from the date viewed (D553, dialogs-34: from the History menu while there is only the main timeline).
    assert.equal(await page.getByTestId('open-branches').count(), 0, 'no ⑂ while there is only the main timeline');
    await page.getByTestId('menu-history').click(); await page.getByTestId('command-branches').click();
    await page.getByTestId('branches-dialog').waitFor();
    assert.equal(await page.getByTestId('new-branch-date').inputValue(), '1 June 1940');
    await page.getByTestId('new-branch-name').fill('Ostland endures');
    await h.screenshot('branches-dialog');
    await page.getByTestId('new-branch-make').click();
    await page.getByTestId('branches-dialog').waitFor({ state: 'detached' });
    const br = await page.evaluate(() => (window as any).__mapmaker.store.branch as string);
    assert.notEqual(br, 'main');
    assert.equal(await page.getByTestId('branch-select').inputValue(), br);
    // After the split the branch has none of the main timeline's later history; before it, the same.
    assert.equal(await h.ownerAt(W, '1960'), 'Ostland');
    assert.equal(await h.ownerAt(W, '1930'), 'Ostland');
    await h.setDate('1960');
    await page.getByTestId('event-row-Westria takes the west').waitFor({ state: 'detached', timeout: 5000 });
    // Something of its own: Westria takes the south-east in 1955, in an event of the branch.
    const own = await page.evaluate(([west]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, cmd = B.commands;
      const sq = (w: number, so: number, e: number, n: number) => [[w, so], [e, so], [e, n], [w, n]].map(([lon, lat]) => B.lonLatToVec(lon, lat));
      const ev = s.execute((w: any) => cmd.createEvent(w, { name: 'Westria rises in the east', start: B.gregorian.fromCivil({ year: 1955 }) }));
      s.execute((w: any, e: any) => cmd.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: sq(5, 40, 10, 45), value: west, snap: 1e-7, mode: { kind: 'new', eventId: ev } }));
      return { ev, branch: s.world.get('event', ev).branch_id as string };
    }, [ids.west]);
    assert.equal(own.branch, br);
    assert.equal(await h.ownerAt(E, '1956'), 'Westria');
    await page.getByTestId('event-row-Westria rises in the east').waitFor();
    await h.screenshot('branch-viewed');
    // The main timeline: switched from the title bar; the branch's event is not in it.
    await page.getByTestId('branch-select').selectOption('main');
    assert.equal(await h.ownerAt(W, '1960'), 'Westria');
    assert.equal(await h.ownerAt(E, '1960'), 'Ostland');
    await page.getByTestId('event-row-Westria rises in the east').waitFor({ state: 'detached', timeout: 5000 });
    await page.getByTestId('event-row-Westria takes the west').waitFor();
    // Compared side by side, at the same date: the main timeline on the left, the branch on the right.
    const px = (p: number[]) => page.evaluate(([x, y]) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; const r = c.getBoundingClientRect(), k = c.width / r.width; return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data).slice(0, 3); }, p);
    // (Westria is red, Ostland blue: told apart by which is stronger. Sampled away from their names.)
    const west = (p: number[]) => p[0] > p[2] + 50, ost = (p: number[]) => p[2] > p[0] + 50;
    const Ws: LL = [1, 48.5], Es: LL = [9, 41];
    await page.getByTestId('compare-toggle').click();
    await page.getByTestId('compare-branch').selectOption(br);
    assert.equal(await page.getByTestId('compare-same').count(), 1, 'the other side follows the date viewed');
    await page.getByTestId('compare-side').click();
    assert.equal(await page.getByTestId('compare-side').getAttribute('aria-label'), 'Side by side');
    await page.waitForTimeout(300);
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    const half = Math.max(25, Math.floor((box.width - 3) / 2)) + 3;
    const wl = await h.toPage(Ws), el = await h.toPage(Es);
    assert.ok(west(await px(wl)), `left: the main timeline (${await px(wl)})`);
    assert.ok(ost(await px([wl[0] + half, wl[1]])), `right: the branch (${await px([wl[0] + half, wl[1]])})`);
    assert.ok(ost(await px(el)) && west(await px([el[0] + half, el[1]])), `and the south-east the other way round (${await px(el)}, ${await px([el[0] + half, el[1]])})`);
    await h.screenshot('branches-side-by-side');
    // A drag on the other side moves both.
    const cam0 = await page.evaluate(() => (window as any).__mapmaker.store.camera.lon as number);
    await page.mouse.move(el[0] + half, el[1]);
    await page.mouse.down();
    await page.mouse.move(el[0] + half - 60, el[1], { steps: 5 });
    await page.mouse.up();
    assert.ok((await page.evaluate(() => (window as any).__mapmaker.store.camera.lon as number)) > cam0 + 0.5, 'the map moved');
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c, lat: 45, zoom: 3.2, rotation: 0, projection: 'equirectangular' }), cam0);
    await page.getByTestId('compare-side').click();
    await page.getByTestId('compare-toggle').click();
    // A shot of the branch: made while viewing it, its timeline chosen in the shot's settings.
    await page.getByTestId('branch-select').selectOption(br);
    await h.goto('shots');
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-branch').waitFor();
    assert.equal(await page.getByTestId('shot-branch').inputValue(), br);
    await page.waitForTimeout(300);
    const pv = async () => px((await h.hook<number[]>('previewToPage', Ws[0], Ws[1]))!);
    assert.ok(ost(await pv()), `the shot shows the branch (${await pv()})`);
    await page.getByTestId('shot-branch').selectOption('main');
    await page.waitForTimeout(300);
    assert.ok(west(await pv()), `then the main timeline (${await pv()})`);
    // (The shot goes again: later steps make shots of their own.)
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; const id = s.shotId; s.set({ shotId: null }); s.execute((w: any) => m.bench.commands.deleteSequence(w, id)); });
    await page.getByTestId('studio-history').click();
    // Deleted (with its event), the main timeline shown; undo brings it back.
    await page.getByTestId('open-branches').click();
    page.once('dialog', (d) => d.accept());
    await page.getByTestId('branch-delete-Ostland endures').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('branch').length === 0);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.branch), 'main');
    assert.equal(await page.evaluate((e) => !!(window as any).__mapmaker.store.world.get('event', e), own.ev), false);
    await page.locator('.modal .close').click();
    await page.getByTestId('undo').click();
    await h.saved();
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('branch').length === 1);
    await page.getByTestId('branch-select').selectOption(br);
    assert.equal(await h.ownerAt(E, '1956'), 'Westria');
    await page.getByTestId('branch-select').selectOption('main');
    await h.chooseMap('Earth');
  });
  await h.step('Upkeep and sound (D151): borders left by a deleted event tidied away, history unchanged, undone; a shot timed to a sound file, its waveform under the frames, the track copied beside its export', async () => {
    // On the map of the branches step: a stroke in an event, then the event deleted; its borders stay behind.
    await h.chooseMap('Forks');
    const count = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; const arr = s.world.arrangement(s.spaceId); return { faces: arr.leafFaces().length as number, segments: arr.segments.size as number, problems: arr.validate() as string[] }; });
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, cmd = B.commands;
      const sq = (w: number, so: number, e: number, n: number) => [[w, so], [e, so], [e, n], [w, n]].map(([lon, lat]) => B.lonLatToVec(lon, lat));
      const ev = s.execute((w: any) => cmd.createEvent(w, { name: 'Soon gone', start: B.gregorian.fromCivil({ year: 1970 }) }));
      const west = s.world.all('entity').find((e: any) => e.name === 'Westria').id;
      s.execute((w: any, e: any) => cmd.paintTerritory(w, e, { spaceId: s.spaceId, layerId: s.layerId, ring: sq(3, 43, 7, 47), value: west, snap: 1e-7, mode: { kind: 'new', eventId: ev } }));
      s.execute((w: any) => cmd.deleteEvent(w, ev));
    });
    await h.saved();
    const before = await count();
    const owners = async () => { const out: Array<string | null> = []; for (const ll of [[1, 48.5], [9, 41], [5, 45], [2, 42], [4, 44], [6.5, 46.5]] as LL[]) for (const d of ['1930', '1960', '1980']) out.push(await h.ownerAt(ll, d)); return out; };
    const was = await owners();
    await page.getByTestId('health').click();
    await page.getByTestId('tidy-parcels').click();
    await page.getByTestId('toast-done').filter({ hasText: 'unused border section' }).waitFor();
    const after = await count();
    assert.ok(after.faces < before.faces && after.segments < before.segments, `${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
    assert.deepEqual(after.problems, []);
    assert.deepEqual(await owners(), was, 'history unchanged');
    await page.locator('.modal .close').first().click();
    await h.saved();
    await page.getByTestId('undo').click();
    await h.saved();
    assert.deepEqual((await count()).segments, before.segments, 'undo brings the borders back');
    assert.deepEqual(await owners(), was);
    // A sound file to time a shot to: two seconds of a tone, louder in the second.
    const rate = 8000, n = 2 * rate, wav = Buffer.alloc(44 + 2 * n);
    wav.write('RIFF', 0); wav.writeUInt32LE(36 + 2 * n, 4); wav.write('WAVE', 8); wav.write('fmt ', 12); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(2 * rate, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
    wav.write('data', 36); wav.writeUInt32LE(2 * n, 40);
    for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * (i < rate ? 6000 : 26000)), 44 + 2 * i);
    await h.goto('shots');
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    await shotGroup('Sound');
    await page.getByTestId('shot-audio-file').setInputFiles({ name: 'Overture.wav', mimeType: 'audio/wav', buffer: wav });
    assert.equal((await page.getByTestId('shot-audio-name').innerText()).trim(), 'Overture.wav'); // (its note a drawn icon, D664)
    await page.locator('[data-testid=shot-waveform] canvas').waitFor();
    await page.waitForFunction(() => { const c = document.querySelector('[data-testid=shot-waveform] canvas') as HTMLCanvasElement | null; if (!c || !c.width) return false; const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) lit++; return lit > 50; });
    await h.screenshot('shot-sound');
    await page.getByTestId('shot-audio-offset').fill('0.5');
    await page.getByTestId('shot-audio-offset').press('Enter');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('sequence', s.shotId).settings).audio?.offset === 0.5; });
    // Exported: the track beside the frames, named in the manifest with the second heard at the first frame.
    const ex = await exportShot('export-preview');
    assert.deepEqual(ex.manifest.audioReference, { file: 'audio-reference.wav', name: 'Overture.wav', secondAtFirstFrame: 0.5 });
    assert.deepEqual(readFileSync(join(ex.dir, 'audio-reference.wav')), wav);
    // (The shot goes again: later steps make shots of their own.)
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; const id = s.shotId; s.set({ shotId: null }); s.execute((w: any) => m.bench.commands.deleteSequence(w, id)); });
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
  });

  await h.step('Event types: a type of its own with a colour, a usual length and way of spreading; used for a new event and a drawing; renamed; deleted and undone', async () => {
    const typeOf = (name: string) => page.evaluate((n) => { const w = (window as any).__mapmaker.store.world; const t = w.all('event_type').find((x: any) => x.name === n); return t ? { id: t.id as string, fields: JSON.parse(t.fields) } : null; }, name);
    // (A field shows what follows from a choice once the page has drawn it again.)
    const shows = (id: string, text: string) => page.waitForFunction(([i, t]) => ((document.querySelector(`[data-testid="${i}"]`) as HTMLInputElement | null)?.value ?? '').includes(t), [id, text] as const, { timeout: 5000 });
    const eventOf = (name: string) => page.evaluate((n) => { const w = (window as any).__mapmaker.store.world; return w.all('event').find((x: any) => x.name === n) ?? null; }, name);
    await page.getByTestId('events-more').click(); await page.getByTestId('open-event-types').click();
    await page.getByTestId('new-type-name').fill('Siege');
    await page.getByTestId('new-type-create').click();
    await page.getByTestId('type-row-Siege').waitFor();
    await page.getByTestId('type-color-Siege').fill('#aa3300');
    await page.getByTestId('type-spread-Siege').selectOption('fade');
    await page.getByTestId('type-length-Siege-n').fill('6');
    await page.getByTestId('type-length-Siege-unit').selectOption('month');
    await h.saved();
    const siege = (await typeOf('Siege'))!;
    assert.deepEqual(siege.fields, { color: '#aa3300', spread: 'fade', length: { n: 6, unit: 'month' } });
    await h.screenshot('event-types');
    await page.getByTestId('event-types-dialog').getByText('Close', { exact: true }).click();
    // A new event of the type lasts six months unless another end is typed in; it is coloured by its type.
    await page.getByTestId('add-events').click();
    await page.getByTestId('event-name').fill('Siege of Proba');
    await page.getByTestId('event-start').fill('1 March 1950');
    await page.getByTestId('event-start').press('Enter');
    if (!(await page.getByTestId('event-more').evaluate((d) => (d as HTMLDetailsElement).open))) await page.getByTestId('event-more').locator('summary').click(); // (D538: the type under More)
    await page.getByTestId('event-type').selectOption({ label: 'Siege' });
    await shows('event-end', '1 September 1950');
    await page.getByRole('checkbox', { name: 'Record what I draw next into' }).uncheck();
    await page.getByTestId('event-create').click();
    const ev = await eventOf('Siege of Proba');
    assert.equal(ev.type_id, siege.id);
    assert.equal(await page.getByTestId('event-panel-type').inputValue(), siege.id);
    assert.equal(await page.getByTestId('event-row-Siege of Proba').locator('.swatch').evaluate((e) => getComputedStyle(e).color), 'rgb(170, 51, 0)'); // (D674: hollow until something is drawn into it)
    // Drawing into it: its territory fades in, as the type says, without choosing.
    const b = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Duchy of Proba').id);
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ tool: 'lasso', paintValue: id }), b);
    await h.setDate('1 April 1950');
    const at = await h.toPage(P.b);
    await h.drawLasso(blob(at[0], at[1], 40, 30));
    await page.getByTestId('choice-new').click();
    await page.getByTestId('event-target').selectOption(ev.id);
    await shows('spread-style', 'fade');
    // (A new event of the type would last six months from the date viewed.)
    await page.getByTestId('event-target').selectOption('new-event');
    await page.getByTestId('new-event-type').selectOption({ label: 'Siege' });
    await shows('new-event-end', '1 October 1950');
    await page.getByTestId('event-target').selectOption(ev.id);
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-new').waitFor({ state: 'detached' });
    await h.saved();
    const fx = await page.evaluate((id) => (window as any).__mapmaker.store.world.all('effect').filter((f: any) => f.event_id === id).map((f: any) => JSON.parse(f.transition || 'null')), ev.id);
    assert.equal(fx.length, 1);
    assert.equal(fx[0]?.style, 'fade');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ tool: 'select' }));
    // Renamed, then deleted: its event becomes a plain event; undo brings the type back.
    await page.getByTestId('events-more').click(); await page.getByTestId('open-event-types').click();
    await page.getByTestId('type-name-Siege').fill('Siege warfare');
    await page.getByTestId('type-name-Siege').press('Enter');
    await page.getByTestId('type-row-Siege warfare').waitFor();
    page.once('dialog', (d) => void d.accept());
    await page.getByTestId('type-delete-Siege warfare').click();
    await page.getByTestId('type-row-Siege warfare').waitFor({ state: 'detached' });
    assert.equal((await eventOf('Siege of Proba')).type_id, 'general');
    await h.saved();
    await page.getByTestId('event-types-dialog').getByText('Close', { exact: true }).click();
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal((await eventOf('Siege of Proba')).type_id, siege.id);
    assert.equal((await typeOf('Siege warfare'))?.id, siege.id);
  });

  await h.step('Dates: an event\'s end starts at its start; chosen on a calendar; the date viewed stepped with the arrow keys', async () => {
    const union = () => page.evaluate(() => (window as any).__mapmaker.store.world.all('event').find((e: any) => e.name === 'Union'));
    await page.getByTestId('event-row-Union').click();
    const end = page.getByTestId('event-panel-end');
    assert.equal(await end.getAttribute('placeholder'), 'no end (one day)', 'an instantaneous event\'s end says it has none (D520, dialogs-99)');
    await end.focus();
    await end.press('Tab');
    assert.equal((await union()).end_day, null, 'left untouched, the event stays instantaneous');
    // The arrow keys start from it: a day on.
    await end.press('ArrowUp');
    assert.equal(await end.inputValue(), '2 January 1900');
    await end.press('Escape');
    await end.fill('');
    await end.press('Tab');
    // On the calendar: two months on, the 15th.
    await page.getByTestId('event-panel-end-calendar').click();
    await page.getByTestId('event-panel-end-popover').waitFor();
    await page.getByTestId('cal-month-forward').click();
    await page.getByTestId('cal-month-forward').click();
    await h.screenshot('calendar');
    await page.getByTestId('cal-day-15').click();
    await h.saved();
    const ev = await union();
    assert.equal(await end.inputValue(), '15 March 1900');
    assert.equal(ev.end_day, gregorian.fromCivil({ year: 1900, month: 3, day: 15 }).day);
    // A year typed into the calendar, then the keyboard: a week on, Enter.
    await page.getByTestId('event-panel-end-calendar').click();
    await page.getByTestId('cal-year').fill('1901');
    await page.getByTestId('cal-year').press('Enter');
    await page.getByTestId('event-panel-end-popover').press('ArrowDown');
    await page.getByTestId('event-panel-end-popover').press('Enter');
    await h.saved();
    assert.equal(await end.inputValue(), '22 March 1901');
    await page.getByTestId('undo').click();
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal((await union()).end_day, null, 'undone');
    // The date viewed: up a day, Shift: a month, Alt: a year.
    await h.setDate('10 May 1930');
    const cur = page.getByTestId('current-date');
    await cur.press('ArrowUp');
    assert.equal(await cur.inputValue(), '11 May 1930');
    await cur.press('Shift+ArrowUp');
    assert.equal(await cur.inputValue(), '11 June 1930');
    await cur.press('Alt+ArrowDown');
    assert.equal(await cur.inputValue(), '11 June 1929');
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.time.day), gregorian.fromCivil({ year: 1929, month: 6, day: 11 }).day, 'the date viewed moved with the keys');
    // Anywhere but a text box (D172): left and right a day; Ctrl a week; Ctrl+Shift a month; Ctrl+Shift+Alt a year.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const viewed = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.time.day; });
    const dayOf = (y: number, m: number, d: number) => gregorian.fromCivil({ year: y, month: m, day: d }).day;
    await page.locator('body').press('ArrowRight');
    assert.equal(await viewed(), dayOf(1929, 6, 12));
    await page.locator('body').press('Control+ArrowRight');
    assert.equal(await viewed(), dayOf(1929, 6, 19));
    await page.locator('body').press('Control+Shift+ArrowLeft');
    assert.equal(await viewed(), dayOf(1929, 5, 19));
    await page.locator('body').press('Control+Shift+Alt+ArrowRight');
    assert.equal(await viewed(), dayOf(1930, 5, 19));
    assert.equal(await page.getByTestId('steady-date').count(), 0, 'written as one date while not playing (D539)');
    await h.setDate('1930');
  });

  await h.step('A map\'s own calendar (D149): started from a template, an era added; dates written, typed, stepped and chosen in it, in the shot preview too; the Gregorian again in one step', async () => {
    const keep = await page.evaluate(() => (window as any).__mapmaker.store.time);
    await h.setDate('1 January 1100');
    await page.getByTestId('studio-map').click(); // (the map's setting-up is Map Studio's, D235)
    await page.locator('[data-testid^="map-row-"].sel').click(); // (the map itself in Properties)
    assert.equal(await page.getByTestId('window-map-calendar').getAttribute('aria-label'), 'Open Calendar: Gregorian in its own window'); // (D530)
    await page.getByTestId('window-map-calendar').click();
    await page.getByTestId('calendar-template').selectOption('world');
    assert.equal(await page.getByTestId('calendar-preview').innerText(), 'The date viewed: 6 Turning 100 AF (Gregorian: 1 January 1100; a Starday). Its year 1 began on 1 January 1000.');
    // An era of its own: the Third Age, from its year 101.
    await page.getByTestId('calendar-add-era').click();
    await page.getByTestId('calendar-era-name-1').fill('Third Age');
    await page.getByTestId('calendar-era-abbr-1').fill('TA');
    await page.getByTestId('calendar-era-start-1').fill('101');
    assert.equal(await page.getByTestId('calendar-problems').count(), 0);
    await page.getByTestId('calendar-use').click();
    await page.getByTestId('calendar-dialog').waitFor({ state: 'detached' });
    await page.getByTestId('studio-map').click(); // (the map's setting-up is Map Studio's, D235)
    await page.locator('[data-testid^="map-row-"].sel').click(); // (the map itself in Properties)
    assert.equal(await page.getByTestId('window-map-calendar').getAttribute('aria-label'), 'Open Calendar: Calendar of the Founding in its own window');
    // (The date field writes its date afresh just after the calendar or the date changes: waited for, not read at once.)
    const dateIs = async (v: string) => {
      await page.waitForFunction((x) => (document.querySelector('[data-testid=current-date]') as HTMLInputElement).value === x, v, { timeout: 5000 }).catch(() => undefined);
      assert.equal(await page.getByTestId('current-date').inputValue(), v);
    };
    await dateIs('6 Turning 100 AF');
    // The same calendar, worked out here: what is typed is that day.
    const W = calendarOf({ ...CALENDAR_TEMPLATES.find((t) => t.id === 'world')!.def, eras: [{ name: 'After the Founding', abbr: 'AF', start: 1 }, { name: 'Third Age', abbr: 'TA', start: 101 }] });
    await h.setDate('14 Frostmoon 20 TA');
    assert.deepEqual(await page.evaluate(() => (window as any).__mapmaker.store.time), W.fromCivil({ year: 120, month: 8, day: 14 }));
    await dateIs('14 Frostmoon 20 TA');
    assert.equal(W.fromCivil({ year: 1 }).day, daysFromCivil(1000, 1, 1));
    // Stepped a day with the arrow keys; chosen on its calendar (a week of six days, 36 to the month).
    await page.getByTestId('current-date').focus();
    await page.keyboard.press('ArrowUp');
    await dateIs('15 Frostmoon 20 TA');
    await page.getByTestId('current-date-calendar').click();
    assert.equal(await page.locator('.date-popover .date-weekday').count(), 6);
    assert.equal(await page.getByTestId('cal-month').inputValue(), '8');
    await page.getByTestId('cal-day-36').click();
    await page.waitForFunction(() => (document.querySelector('[data-testid=current-date]') as HTMLInputElement).value === '36 Frostmoon 20 TA');
    await h.screenshot('calendar-own');
    // In a shot's preview, the frame's date written in it too.
    const shotId = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, s.camera, s.time, s.time, 24, 1);
      const id = s.execute((w: any) => B.commands.createSequence(w, 'In its calendar', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    });
    await page.getByTestId('frame-info').waitFor();
    assert.match(await page.getByTestId('frame-info').innerText(), /36 Frostmoon 20 TA/);
    await page.getByTestId('studio-history').click();
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false);
    // The Gregorian again (one step); the date as it was, written as ever.
    await page.getByTestId('studio-map').click(); // (the map's setting-up is Map Studio's, D235)
    await page.locator('[data-testid^="map-row-"].sel').click(); // (the map itself in Properties)
    await page.getByTestId('window-map-calendar').click();
    await page.getByTestId('calendar-use-gregorian').click();
    await page.getByTestId('studio-map').click(); // (the map's setting-up is Map Studio's, D235)
    await page.locator('[data-testid^="map-row-"].sel').click(); // (the map itself in Properties)
    assert.equal(await page.getByTestId('window-map-calendar').getAttribute('aria-label'), 'Open Calendar: Gregorian in its own window'); // (D530)
    await dateIs(gregorian.format(W.fromCivil({ year: 120, month: 8, day: 36 }), 'day'));
    await page.evaluate((t) => (window as any).__mapmaker.store.setTime(t), keep);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Recording into an event: each change spreads until the next one recorded; the last then given two years of its own in the event\'s panel', async () => {
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: -30, lat: 45, zoom: 1.6, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1960');
    await page.getByTestId('add-events').click();
    await page.getByTestId('event-name').fill('Western campaign');
    await page.getByTestId('event-start').fill('1960');
    await page.getByTestId('event-start').press('Enter');
    // (The end follows the start by the type's usual length, the type used last since D518: filled again if that came
    // in the middle of typing.)
    for (let i = 0; i < 5; i++) { await page.getByTestId('event-end').fill('1970'); if ((await page.getByTestId('event-end').inputValue()) === '1970') break; await page.waitForTimeout(100); }
    await page.getByTestId('event-end').press('Enter');
    await page.getByRole('checkbox', { name: 'Record what I draw next into' }).check();
    await page.getByTestId('event-create').click();
    await page.getByTestId('recording').waitFor();
    const evId = await page.evaluate(() => (window as any).__mapmaker.store.world.all('event').find((e: any) => e.name === 'Western campaign').id);
    // Each change spreads, fading in, until the next one recorded.
    // (D537) How long each change takes: behind "Each change ▾" while recording.
    const recordLength = async (fn: () => Promise<void>) => {
      const more = page.getByTestId('record-length-more').or(page.getByTestId('timebar-record-length')).first();
      const opened = !(await page.getByTestId('record-when').isVisible());
      if (opened) await more.click();
      await fn();
      if (opened) await more.click();
    };
    await recordLength(async () => {
      await page.getByTestId('record-when').selectOption('next');
      await page.getByTestId('record-style').selectOption('fade');
    });
    const owner = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Aster Republic').id);
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ tool: 'lasso', paintValue: id }), owner);
    const { cx, cy } = await h.centre();
    for (const [date, dx] of [['1961', -160], ['1964', 0], ['1966', 160]] as const) {
      await h.setDate(date);
      await h.drawLasso(blob(cx + dx, cy - 170, 28, 22));
      await h.saved();
    }
    const specs = await page.evaluate((id) => (window as any).__mapmaker.store.world.all('effect').filter((f: any) => f.event_id === id).sort((a: any, b: any) => a.ordinal - b.ordinal).map((f: any) => JSON.parse(f.transition || 'null')), evId);
    const day = (y: number) => gregorian.fromCivil({ year: y, month: 1, day: 1 }).day;
    assert.equal(specs.length, 3, 'three changes recorded');
    assert.ok(specs.every((sp: any) => sp?.style === 'fade' && sp.next), 'each recorded to last until the next');
    assert.deepEqual(specs.map((sp: any) => sp.until?.[0] ?? null), [day(1964), day(1966), null], 'the first two end where the next begins; the last at the end of the event');
    // Half-way through the second, its land is half faded in.
    await h.setDate('1965');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTransitions.some((t: any) => t.style === 'fade' && Math.abs(t.progress - 0.5) < 0.05));
    // The event's panel lists how long each takes; the last is given two years of its own.
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ tool: 'select', selection: { kind: 'event', id } }), evId);
    await page.getByTestId('event-panel').waitFor();
    assert.deepEqual(await page.getByTestId('change-span').allInnerTexts(), [
      'Fade, from 1 January 1961 to 1 January 1964 (until the next change recorded)',
      'Fade, from 1 January 1964 to 1 January 1966 (until the next change recorded)',
      'Fade, from 1 January 1966, until the change that follows on from it (at the latest 1 January 1970)', // (D9002)
    ]);
    // (The third chosen, in Properties: D210.)
    await page.getByTestId('change-row').nth(2).click();
    await page.getByTestId('change-panel').waitFor();
    assert.match((await page.getByTestId('change-when').textContent()) ?? '', /^Change 3 of 3/);
    await page.getByTestId('change-length').selectOption('for');
    await page.getByTestId('change-for-n').fill('2');
    await page.getByTestId('change-for-n').press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-testid=change-span]')?.textContent === '1 January 1966 to 1 January 1968');
    await h.screenshot('record-lengths');
    // The last made an expansion, then from two points at once (D91): the second chosen by a click on the map.
    await page.getByTestId('transition-style').selectOption('advance');
    await page.getByTestId('add-origin').click();
    await page.mouse.click(cx + 190, cy - 170);
    await page.waitForFunction(() => /2 points at once/.test(document.querySelector('[data-testid=change-origins]')?.textContent ?? ''));
    const pincer = await page.evaluate((id) => JSON.parse((window as any).__mapmaker.store.world.all('effect').filter((f: any) => f.event_id === id).sort((a: any, b: any) => a.ordinal - b.ordinal)[2].transition), evId);
    assert.equal(pincer.style, 'advance');
    assert.equal(pincer.origins?.length, 1, 'a second starting point');
    assert.deepEqual(pincer.for, { n: 2, unit: 'year' }, 'its length kept');
    await page.getByTestId('clear-origins').click();
    await page.waitForFunction(() => /one point/.test(document.querySelector('[data-testid=change-origins]')?.textContent ?? ''));
    // The second change's tick in the timeline's strip of changes, clicked: that change chosen, at its date (D210).
    await page.evaluate(() => (window as any).__mapmaker.store.set({ timeline: { start: 1950, end: 1980 } }));
    await page.waitForTimeout(150);
    const tl = (await page.getByTestId('timeline-changes').boundingBox())!;
    await page.mouse.click(tl.x + tl.width * (1964 - 1950) / 30, tl.y + tl.height / 2);
    await page.waitForFunction(() => /^Change 2 of 3/.test(document.querySelector('[data-testid=change-when]')?.textContent ?? ''));
    assert.match((await page.getByTestId('change-when').textContent()) ?? '', /1 January 1964/);
    assert.ok(await page.evaluate(() => { const m = (window as any).__mapmaker, t = m.store.time, g = m.bench.gregorian.fromCivil({ year: 1964, month: 1, day: 1 }); return t.day === g.day && t.ms === g.ms; }), 'at its date');
    // Back as it was: changes happen at once when recorded; the event deleted.
    await recordLength(() => page.getByTestId('record-when').selectOption('instant').then(() => undefined));
    await page.getByTestId('recording').getByRole('button', { name: 'Stop' }).click();
    await page.getByTestId('change-back').click();
    page.once('dialog', (d) => void d.accept());
    await page.getByTestId('event-panel').getByTestId('thing-more').click(); await page.getByTestId('event-delete').click(); // (D547: behind the panel's ☰)
    await h.saved();
    assert.equal(await page.evaluate((id) => (window as any).__mapmaker.store.world.get('event', id) ?? null, evId), null);
  });

  await h.step('Split and merge: a line drawn across a country, the part clicked becomes a new country; two countries merged into a new one in an event; undone', async () => {
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: -150, lat: -30, zoom: 3, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1930');
    await h.newCountry('Splitland');
    await h.chooseTool('lasso');
    const { cx, cy } = await h.centre();
    await h.drawLasso(blob(cx, cy, 150, 100));
    await page.getByTestId('choice-correct').waitFor();
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-correct').waitFor({ state: 'detached' });
    await h.saved();
    const north = await h.toLL([cx, cy - 50]), south = await h.toLL([cx, cy + 50]);
    assert.equal(await h.ownerAt(north, '1960'), 'Splitland');
    // Split from 1950: a line right across, then a click on the northern part.
    await h.setDate('1950');
    await page.getByTestId('tool-split').click();
    await page.mouse.move(cx - 220, cy + 5);
    await page.mouse.down();
    await page.mouse.move(cx + 220, cy - 5, { steps: 12 });
    await page.mouse.up();
    await page.getByTestId('split-again').waitFor();
    await page.mouse.click(cx + 10, cy - 50);
    await page.getByTestId('split-prompt').waitFor();
    assert.equal(await page.getByTestId('split-new-name').inputValue(), 'North Splitland');
    await h.screenshot('split-prompt');
    await page.keyboard.press('Enter');
    await page.getByTestId('split-prompt').waitFor({ state: 'detached' });
    await h.saved();
    assert.equal(await h.ownerAt(north, '1951'), 'North Splitland');
    assert.equal(await h.ownerAt(south, '1951'), 'Splitland');
    assert.equal(await h.ownerAt(north, '1940'), 'Splitland', 'before 1950, one country');
    // The line went away with the split; the tool waits for a new one.
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.splitLine), null);
    // A point of the new border moved from 1960 on (not for all time): the sliver between changes hands then.
    await h.setDate('1960');
    await page.getByTestId('tool-vertex').click();
    const centreLL = await h.toLL([cx, cy]);
    const v = await page.evaluate(([lon, lat]) => {
      const s = (window as any).__mapmaker.store, arr = s.world.arrangement(s.spaceId);
      let best: any = null, bd = Infinity;
      for (const r of arr.vertices.values()) { const d = Math.hypot(r.lon / 1e7 - lon, r.lat / 1e7 - lat); if (d < bd) { bd = d; best = r; } }
      return [best.lon / 1e7, best.lat / 1e7] as [number, number];
    }, centreLL);
    const vp = await h.toPage(v);
    await page.mouse.move(vp[0], vp[1]);
    await page.mouse.down();
    await page.mouse.move(vp[0], vp[1] - 30, { steps: 8 });
    await page.mouse.up();
    // (dialogs-7, D552) While an event is recorded into, the point moves from the date viewed without asking.
    await page.waitForTimeout(300);
    if (await page.getByTestId('vertex-prompt').count()) { await page.getByTestId('vertex-choice-dated').click(); await page.getByTestId('confirm-vertex').click(); }
    await h.saved();
    const sliver = await h.toLL([vp[0], vp[1] - 12]);
    assert.equal(await h.ownerAt(sliver, '1961'), 'Splitland', 'from 1960 the border runs through the new place');
    assert.equal(await h.ownerAt(sliver, '1955'), 'North Splitland', 'before 1960 it runs as it did');
    await page.getByTestId('tool-select').click();
    // Merge the two again, into a new country, in a new event of 1970.
    await h.setDate('1970');
    await page.getByTestId('entity-row-Splitland').click();
    await page.getByTestId('entity-row-North Splitland').click({ modifiers: ['Control'] });
    await page.getByTestId('entity-row-North Splitland').click({ button: 'right' });
    await page.getByTestId('menu-merge').click();
    await page.getByTestId('merge-dialog').waitFor();
    await page.getByTestId('merge-into').selectOption('new');
    await page.getByTestId('merge-new-name').fill('Reunited Splitland');
    await page.getByTestId('when-event').click();
    await page.getByTestId('when-event-name').fill('Reunification');
    await page.getByTestId('confirm-merge').click();
    await page.getByTestId('merge-dialog').waitFor({ state: 'detached' });
    await h.saved();
    for (const ll of [north, south]) assert.equal(await h.ownerAt(ll, '1971'), 'Reunited Splitland');
    assert.equal(await h.ownerAt(north, '1960'), 'North Splitland');
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.store.world.all('event').some((e: any) => e.name === 'Reunification')));
    await h.screenshot('merged');
    // One step: undone, the event and the new country are gone.
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await h.ownerAt(north, '1971'), 'North Splitland');
    assert.ok(!(await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').some((e: any) => e.name === 'Reunited Splitland'))));
    await page.getByTestId('redo').click();
    await h.saved();
    assert.equal(await h.ownerAt(south, '1971'), 'Reunited Splitland');
  });

  await h.step("Region picker: today's states chosen by clicking (and left out again) and by a box, given to a new country from a date", async () => {
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 11, lat: 51, zoom: 4, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('2000');
    // Choosing a country in the list makes it the territory brush's owner.
    await page.getByTestId('entity-row-Zoomland').click();
    await h.chooseTool('lasso');
    const zoomland = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Zoomland').id);
    assert.equal(await page.getByTestId('paint-owner').inputValue(), zoomland, 'the brush gives land to the country selected');
    await page.getByTestId('tool-regions').click();
    await page.getByTestId('region-level').selectOption('regions');
    await page.getByText('Click regions, or drag a box').waitFor({ timeout: 20000 });
    const click = async (ll: LL) => { const q = await h.toPage(ll); await page.mouse.click(q[0], q[1]); };
    const picked = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.regionPicks.length as number; });
    await click([11.5, 48.8]); // Bayern
    await click([9.0, 48.6]); // Baden-Württemberg
    assert.equal(await picked(), 2);
    await click([11.5, 48.8]); // left out again
    assert.equal(await picked(), 1);
    // A box around Brandenburg and Berlin (their middles), not their neighbours'.
    const a = await h.toPage([12.0, 53.3]), b = await h.toPage([14.8, 51.45]);
    await page.mouse.move(a[0], a[1]);
    await page.mouse.down();
    await page.mouse.move(b[0], b[1], { steps: 8 });
    await page.mouse.up();
    assert.equal(await picked(), 3);
    assert.equal(await page.getByTestId('region-count').textContent(), '3 chosen');
    const hover = await h.toPage([10.0, 50.6]);
    await page.mouse.move(hover[0], hover[1]);
    await h.screenshot('region-picker');
    await page.keyboard.press('Enter');
    await page.getByTestId('give-regions').waitFor();
    await page.getByTestId('regions-to').selectOption('new');
    await page.getByTestId('regions-new-name').fill('Southwest and East');
    await page.getByTestId('confirm-regions').click();
    await page.getByTestId('give-regions').waitFor({ state: 'detached' });
    await h.saved();
    for (const ll of [[13.4, 52.52], [13.06, 52.4], [9.18, 48.78]] as LL[]) assert.equal(await h.ownerAt(ll, '2001'), 'Southwest and East', `${ll}`);
    assert.equal(await h.ownerAt([11.58, 48.14], '2001'), null, 'Munich was left out');
    assert.equal(await h.ownerAt([13.4, 52.52], '1999'), null, 'from 2000 on');
    assert.equal(await picked(), 0, 'the choice is cleared');
    await h.screenshot('regions-given');
    await page.getByTestId('tool-select').click();
  });

  await h.step('Areas, lines and points: layers of each kind, drawn by mouse, chosen by clicking, restyled, reshaped from a date, ended, undone', async () => {
    const feats = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.all('feature').map((f: any) => ({ id: f.id, name: f.name, layer: s.world.get('layer', f.layer_id).name, kind: s.world.get('layer', f.layer_id).kind, style: f.style })); }) as Promise<Array<{ id: string; name: string; layer: string; kind: string; style: string }>>;
    const shown = (name: string, date: string) => page.evaluate(([n, d]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const f = s.world.all('feature').find((x: any) => x.name === n);
      const t = B.gregorian.fromCivil({ year: Number(d) });
      return !!f && s.engine.featuresAt(f.layer_id, t).some((x: any) => x.feature === f.id);
    }, [name, date] as const);
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 1, rotation: 0, projection: 'equirectangular' }), P.b);
    await h.setDate('1850');
    await page.getByTestId('tool-select').click();
    // A layer of lines: "+ Layer", the kind, a name. The features tool is chosen with it.
    await page.getByTestId('add-layers').click();
    await page.getByTestId('new-layer-dialog').waitFor();
    await page.getByTestId('layer-kind-line').click();
    await page.getByTestId('new-layer-name').fill('Front lines');
    await page.getByTestId('create-layer').click();
    await page.getByTestId('feature-options').waitFor();
    assert.ok(await page.getByTestId('tool-feature').evaluate((b) => b.classList.contains('on')), 'the features tool is chosen');
    // A front line drawn freehand from A's land towards B's, existing from 1850 (no event).
    const pb = await h.toPage(P.b);
    const line: Array<[number, number]> = [];
    for (let i = 0; i <= 12; i++) { const f = i / 12; line.push([pb[0] - 260 + 400 * f, pb[1] - 90 + 25 * Math.sin(f * Math.PI)]); }
    await page.mouse.move(line[0][0], line[0][1]);
    await page.mouse.down();
    for (const q of line.slice(1)) await page.mouse.move(q[0], q[1], { steps: 3 });
    await page.mouse.up();
    await page.getByTestId('feature-prompt').waitFor();
    await page.getByTestId('feature-name').fill('Northern front');
    assert.ok(await page.getByTestId('feature-choice-change').evaluate((d) => d.classList.contains('on')), '"exists from the date viewed" is chosen');
    await page.keyboard.press('Enter');
    await page.getByTestId('feature-panel').waitFor();
    let all = await feats();
    assert.deepEqual(all.map((f) => [f.name, f.layer, f.kind]), [['Northern front', 'Front lines', 'line']]);
    assert.ok(await shown('Northern front', '1850') && !(await shown('Northern front', '1849')), 'from 1850, not before');
    // Restyled: teeth on the right, red, wider. The look is kept with the feature.
    await page.getByTestId('dock-tab-looks').click(); // (a feature's look in Looks, D537)
    await page.getByTestId('part-ends').click(); // (D7001: one part at a time)
    await page.getByTestId('feature-teeth').selectOption('right');
    await page.getByTestId('feature-arrow').selectOption('end');
    await page.getByTestId('dock-tab-properties').click(); 
    all = await feats();
    assert.match(all[0].style, /"teeth":"right"/);
    assert.match(all[0].style, /"arrow":"end"/);
    // Drawn on the map: the line's colour is there under the middle of the stroke.
    const mid = line[6];
    const near = await page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
      const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 6, Math.round((y - r.top) * k) - 6, 13, 13).data;
      let red = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 120 && d[i + 2] < 120) red++;
      return red;
    }, mid);
    assert.ok(near > 3, `the red front line is drawn where it was drawn (${near} red pixels)`);
    // A layer of points; a battle put there with a click, in a new event.
    await page.getByTestId('add-layers').click();
    await page.getByTestId('layer-kind-point').click();
    await page.getByTestId('new-layer-name').fill('Battles');
    await page.getByTestId('create-layer').click();
    await h.setDate('1870');
    await page.mouse.click(pb[0] - 40, pb[1] + 10);
    await page.getByTestId('feature-prompt').waitFor();
    await page.getByTestId('feature-name').fill('Battle of the Ford');
    await page.getByTestId('feature-choice-event').click();
    // (The event drawn into last is offered first: a new one is chosen.)
    await page.getByTestId('feature-event').selectOption('new-event');
    await page.getByTestId('feature-event-name').fill('Ford campaign');
    await page.getByTestId('confirm-feature').click();
    await page.getByTestId('feature-panel').waitFor();
    assert.ok(await shown('Battle of the Ford', '1870') && !(await shown('Battle of the Ford', '1869')));
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.store.world.all('event').some((e: any) => e.name === 'Ford campaign')), 'the event was made');
    await page.getByTestId('dock-tab-looks').click(); 
    await page.getByTestId('feature-symbol').selectOption('battle');
    await page.getByTestId('dock-tab-properties').click(); 
    // A layer of areas, click by click, there from the beginning.
    await page.getByTestId('add-layers').click();
    await page.getByTestId('layer-kind-area').click();
    await page.getByTestId('new-layer-name').fill('Claims');
    await page.getByTestId('create-layer').click();
    await page.getByTestId('feature-draw').selectOption('clicks');
    const ring: Array<[number, number]> = [[pb[0] - 70, pb[1] - 40], [pb[0] + 40, pb[1] - 50], [pb[0] + 50, pb[1] + 45], [pb[0] - 60, pb[1] + 50]];
    for (const [x, y] of ring) await page.mouse.click(x, y);
    await page.keyboard.press('Enter');
    await page.getByTestId('feature-prompt').waitFor();
    await page.getByTestId('feature-name').fill('Probian claim');
    await page.getByTestId('feature-owner').selectOption({ label: B });
    await page.getByTestId('feature-choice-always').click();
    await page.getByTestId('confirm-feature').click();
    await page.getByTestId('feature-panel').waitFor();
    assert.ok(await shown('Probian claim', '1000'), 'there from the beginning');
    await page.getByTestId('dock-tab-looks').click(); 
    await page.getByTestId('part-fill').click(); // (D7001: one part at a time)
    await page.getByTestId('feature-hatch').selectOption('diagonal');
    // Contested with the other country (D93): stripes of both colours; then back (the exports below check colours here).
    const claimStyle = () => page.evaluate(() => (window as any).__mapmaker.store.world.all('feature').find((f: any) => f.name === 'Probian claim').style) as Promise<string>;
    await page.getByTestId('feature-contested').selectOption({ label: A });
    const idOfA = await page.evaluate((n) => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === n).id, A);
    await page.waitForFunction(([id]) => (window as any).__mapmaker.store.world.all('feature').find((f: any) => f.name === 'Probian claim').style.includes(`"contested":"${id}"`), [idOfA]);
    await page.waitForTimeout(200);
    await h.screenshot('contested-claim');
    await page.getByTestId('feature-contested').selectOption('');
    await page.getByTestId('dock-tab-properties').click(); 
    await page.waitForFunction(() => /"contested":""/.test((window as any).__mapmaker.store.world.all('feature').find((f: any) => f.name === 'Probian claim').style));
    assert.match(await claimStyle(), /"hatch":"diagonal"/, 'its pattern kept');
    // Three layers, three features, listed under "Areas, lines and points"; nobody's land changed.
    assert.equal(await page.getByTestId('feature-row').count(), 3);
    assert.equal(await h.ownerAt(P.b, '1900'), A, 'the land under them is untouched');
    // With Select, a click on the battle chooses it.
    await page.getByTestId('tool-select').click();
    // (With Select in hand the tool's options bar goes and the map moves up (flatcity-108): the place found again.)
    const pbSel = await h.toPage(P.b);
    await page.mouse.click(pbSel[0] - 40, pbSel[1] + 10);
    // (The claim's panel is open already: wait for the battle's to replace it.)
    await page.waitForFunction(() => (document.querySelector('[data-testid="feature-panel-name"]') as HTMLInputElement | null)?.value === 'Battle of the Ford', undefined, { timeout: 5000 }).catch(() => {});
    assert.equal(await page.getByTestId('feature-panel-name').inputValue(), 'Battle of the Ford');
    await h.screenshot('areas-lines-points');
    // The front moves in 1880: a new shape from that date, through the panel.
    await page.locator('.list-panel [data-testid=feature-row]', { hasText: 'Northern front' }).click();
    await h.setDate('1880');
    await page.getByTestId('feature-reshape').click();
    await page.getByTestId('reshaping').waitFor();
    await page.getByTestId('feature-draw').selectOption('freehand');
    await page.mouse.move(line[0][0], line[0][1] + 70);
    await page.mouse.down();
    for (const q of line.slice(1)) await page.mouse.move(q[0], q[1] + 70, { steps: 3 });
    await page.mouse.up();
    await page.getByTestId('feature-prompt').waitFor();
    assert.match((await page.getByTestId('feature-prompt').locator('h2').textContent()) ?? '', /new shape for “Northern front”/);
    await page.keyboard.press('Enter');
    await page.getByTestId('feature-panel').waitFor();
    assert.equal(await page.getByTestId('feature-step').count(), 2, 'two shapes over time');
    const lat = (date: string) => page.evaluate(([d]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const f = s.world.all('feature').find((x: any) => x.name === 'Northern front');
      return s.engine.featuresAt(f.layer_id, B.gregorian.fromCivil({ year: Number(d) })).find((x: any) => x.feature === f.id)?.parts[0][1] ?? null;
    }, [date] as const);
    const before = await lat('1860'), after = await lat('1890');
    assert.ok(before !== null && after !== null && after < before - 1, `moved south from 1880 (${before} -> ${after})`);
    // It ends in 1910; undone, it carries on.
    await h.setDate('1910');
    await page.getByTestId('feature-end').click();
    await h.saved();
    assert.ok(!(await shown('Northern front', '1911')) && (await shown('Northern front', '1909')));
    await page.keyboard.press('Control+z');
    await h.saved();
    assert.ok(await shown('Northern front', '1911'), 'undone: it carries on');
    await page.getByTestId('tool-select').click();
  });

  await h.step('Animated features: a line drawn in an event with a length draws itself over it, complete at its end', async () => {
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 1, rotation: 0, projection: 'equirectangular' }), P.b);
    await h.setDate('1880');
    await page.getByTestId('tool-feature').click();
    const fronts = await page.evaluate(() => (window as any).__mapmaker.store.world.all('layer').find((l: any) => l.name === 'Front lines').id);
    await page.getByTestId('feature-layer').selectOption(fronts);
    const pb = await h.toPage(P.b);
    const y = pb[1] + 150;
    await page.mouse.move(pb[0] - 220, y);
    await page.mouse.down();
    for (let i = 1; i <= 16; i++) await page.mouse.move(pb[0] - 220 + (440 * i) / 16, y + 18 * Math.sin((i / 16) * Math.PI), { steps: 2 });
    await page.mouse.up();
    await page.getByTestId('feature-prompt').waitFor();
    await page.getByTestId('feature-name').fill('Great advance');
    await page.getByTestId('feature-choice-event').click();
    await page.getByTestId('feature-event').selectOption('new-event');
    await page.getByTestId('feature-event-name').fill('Summer offensive');
    await page.getByTestId('feature-event-end').fill('1890');
    // (Enter would apply the whole question: Tab leaves the date box.)
    await page.getByTestId('feature-event-end').press('Tab');
    assert.equal(await page.getByTestId('feature-anim').inputValue(), 'draw', 'a line draws itself unless told otherwise');
    await page.getByTestId('confirm-feature').click();
    await page.getByTestId('feature-panel').waitFor();
    await page.getByTestId('tool-select').click();
    // (Not chosen: the outline of a chosen feature would cover it.)
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    // Where it starts and ends, on the page.
    const ends = await page.evaluate(() => { const s = (window as any).__mapmaker.store; const f = s.world.all('feature').find((x: any) => x.name === 'Great advance'); const p = s.engine.featureHistory(f.id)[0].parts[0]; return [[p[0], p[1]], [p[p.length - 2], p[p.length - 1]]] as Array<[number, number]>; });
    const first = await h.toPage(ends[0]), last = await h.toPage(ends[1]);
    const patch = (q: [number, number]) => page.evaluate(([x, yy]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 4, Math.round((yy - r.top) * k) - 4, 9, 9).data);
    }, q);
    const differ = (a: number[], b: number[]) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n; };
    await h.setDate('1 June 1885');
    const midStart = await patch(first), midEnd = await patch(last);
    await h.screenshot('feature-drawing-itself');
    await h.setDate('1891');
    const doneStart = await patch(first), doneEnd = await patch(last);
    assert.ok(differ(midStart, doneStart) <= 4, `half way through, its start is drawn already (${differ(midStart, doneStart)} pixels differ)`);
    assert.ok(differ(midEnd, doneEnd) >= 6, `half way through, its end is not drawn yet (${differ(midEnd, doneEnd)} pixels differ)`);
    // Changed in its panel to appear at once: drawn whole half way through too.
    await page.getByTestId('feature-row').filter({ hasText: 'Great advance' }).click();
    await page.getByTestId('feature-step-anim').selectOption('');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.setDate('1 June 1885');
    assert.ok(differ(await patch(last), doneEnd) <= 4, 'at once: its end is there half way through');
  });

  await h.step('Relationships: a war added from a country\'s panel, with an end date, read from both sides, ended again later', async () => {
    await h.setDate('1850');
    await page.locator('.list-panel .row', { hasText: A }).first().click();
    await page.getByTestId('entity-panel').waitFor();
    await page.getByTestId('relation-new').click();
    await page.getByTestId('relation-kind').selectOption({ label: 'at war with' });
    await page.getByTestId('relation-other').selectOption({ label: B });
    await page.getByTestId('relation-until').fill('1860');
    await page.getByTestId('relation-until').press('Enter');
    await page.getByTestId('relation-add').click();
    const row = page.getByTestId('relation-row');
    await row.waitFor();
    assert.match((await row.textContent()) ?? '', new RegExp(`At war with\\s*${B}`));
    assert.match((await page.getByTestId('relation-periods').textContent()) ?? '', /1 January 1850 – 1 January 1860/);
    // From the other side.
    await row.getByRole('button', { name: B }).click();
    await page.waitForFunction((n) => (document.querySelector('[data-testid=entity-panel] h3 input.name-in-place') as HTMLInputElement | null)?.value === n, B); // (the name edited in place, D547)
    assert.match((await page.getByTestId('relation-row').textContent()) ?? '', new RegExp(`At war with\\s*${A}`));
    // A second war from 1870 ("Again from"), then peace in 1871 ("Ends on").
    await h.setDate('1870');
    await page.getByTestId('relation-resume').click();
    await h.setDate('1871');
    await page.getByTestId('relation-end').click();
    await h.saved();
    assert.match((await page.getByTestId('relation-periods').textContent()) ?? '', /1850 – 1 January 1860; 1 January 1870 – 1 January 1871/);
    const holds = await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, B = m.bench; const r = s.world.all('relation')[0]; return [1855, 1865, 1870.5, 1872].map((y) => s.engine.relationHolds(r.id, B.gregorian.fromCivil({ year: Math.floor(y), month: y % 1 ? 7 : 1 }))); });
    assert.deepEqual(holds, [true, false, true, false]);
    // Front lines (D89): on the political layer, the border between the two is a front line while they are at war.
    await page.locator('.list-panel .row', { hasText: 'Political' }).locator('span.layer-name', { hasText: 'Political' }).click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, tool: 'select' }));
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    await page.getByTestId('dock-tab-looks').click(); // (a layer's front lines in Looks, D530)
    await page.getByTestId('part-borders').click(); // (D7001: one part at a time)
    await page.getByTestId('looks-layer').getByTestId('layer-fronts').selectOption('second');
    await page.getByTestId('dock-tab-properties').click();
    await h.saved();
    const [idA, idB] = await page.evaluate(([a, b]) => { const w = (window as any).__mapmaker.store.world; const id = (n: string) => w.all('entity').find((e: any) => e.name === n).id; return [id(a), id(b)]; }, [A, B] as const);
    // A point of their border in 1855, and whether the front's red is drawn around it.
    const borderPoint = (await page.evaluate(([a, b]) => {
      const m = (window as any).__mapmaker, s = m.store;
      const t = m.bench.gregorian.fromCivil({ year: 1855 });
      const arr = s.world.arrangement(s.spaceId);
      const states = s.engine.partitionState(s.spaceId, s.layerId, t);
      const own = (f: number) => states.get(f)?.value ?? null;
      for (const sg of arr.segments.values()) {
        const l = own(sg.left_face), r = own(sg.right_face);
        if ((l === a && r === b) || (l === b && r === a)) { const va = arr.vertices.get(sg.a), vb = arr.vertices.get(sg.b); return [(va.lon + vb.lon) / 2e7, (va.lat + vb.lat) / 2e7]; }
      }
      return null;
    }, [idA, idB] as const)) as LL | null;
    assert.ok(borderPoint, 'the two share a border in 1855');
    const camera = await page.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 2.5, rotation: 0, projection: 'equirectangular' }), borderPoint);
    const redNear = async () => {
      const q = await h.toPage(borderPoint!);
      return page.evaluate(([x, y]) => {
        const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
        const r = c.getBoundingClientRect(), sx = c.width / r.width, sy = c.height / r.height;
        const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * sx) - 8, Math.round((y - r.top) * sy) - 8, 17, 17).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (Math.hypot(d[i] - 0xd6, d[i + 1] - 0x28, d[i + 2] - 0x28) < 50) n++;
        return n;
      }, q);
    };
    await h.setDate('1855');
    await page.waitForFunction((ids) => (window as any).__mapmaker.store.renderer.lastFronts.some((f: any) => f.from === ids[0] && f.toward === ids[1]), [idA, idB]);
    await page.waitForTimeout(200);
    assert.ok((await redNear()) >= 6, 'the front line is drawn on their border during the war');
    await h.screenshot('front-line-1855');
    await h.setDate('1865');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFronts.length === 0);
    await page.waitForTimeout(200);
    assert.ok((await redNear()) < 3, 'none in peace');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    await page.getByTestId('dock-tab-looks').click(); // (a layer's front lines in Looks, D530)
    await page.getByTestId('part-borders').click(); // (D7001: one part at a time)
    await page.getByTestId('looks-layer').getByTestId('layer-fronts').selectOption('off');
    await page.getByTestId('dock-tab-properties').click();
    await h.saved();
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera(c), camera);
  });

  await h.step('Search, pictures with notes, and data export (GeoJSON of the map at a date, CSV of the record)', async () => {
    await page.getByTestId('tool-select').click();
    // (Going to a search result moves the view; the steps after this one expect it where it was.)
    const viewBefore = await page.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
    // Search by a piece of a name: the country is chosen.
    await page.getByTestId('search').fill('proba');
    await page.getByTestId('search-results').waitFor();
    assert.match((await page.getByTestId('search-result').first().textContent()) ?? '', new RegExp(`${B}.*Country`));
    await page.getByTestId('search').press('Enter');
    await page.waitForFunction((n) => (document.querySelector('[data-testid=entity-panel] h3 input.name-in-place') as HTMLInputElement | null)?.value === n, B); // (the name edited in place, D547)
    // An event: chosen, and the date goes to its start.
    await page.getByTestId('search').fill('union');
    await page.getByTestId('search-result').filter({ hasText: 'Event' }).first().click();
    await page.getByTestId('event-panel').waitFor();
    assert.equal(await page.getByTestId('current-date').inputValue(), '1 January 1900');
    // An area, line or point: chosen.
    await page.getByTestId('search').fill('ford');
    await page.getByTestId('search-result').filter({ hasText: 'A point in “Battles”' }).click();
    await page.getByTestId('feature-panel').waitFor();
    // A picture kept with a country's notes.
    await page.getByTestId('search').fill(B);
    await page.getByTestId('search').press('Enter');
    await page.waitForFunction((n) => (document.querySelector('[data-testid=entity-panel] h3 input.name-in-place') as HTMLInputElement | null)?.value === n, B); // (the name edited in place, D547)
    const px = new Uint8Array(40 * 30 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 256));
    { const nh = page.getByTestId('group-head-entity:notes-history'); if (await nh.count() && (await nh.getAttribute('aria-expanded')) !== 'true') await nh.click(); } // (D547: folded in History)
    await page.getByTestId('entity-panel').getByTestId('picture-upload').setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: Buffer.from(encodePNG(40, 30, px)) });
    await page.getByTestId('picture-thumb').first().waitFor();
    const pics = await page.evaluate((n) => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.all('entity').find((e: any) => e.name === n).style).pictures; }, B);
    assert.equal(pics.length, 1, 'kept with the country');
    // (The thumbnail loads from the data service: wait for it, a slower computer takes a moment.)
    await page.waitForFunction(() => { const img = document.querySelector('[data-testid="picture-thumb"]') as HTMLImageElement | null; return !!img && img.complete && img.naturalWidth > 0; }, undefined, { timeout: 8000 }).catch(() => {});
    assert.ok(await page.getByTestId('picture-thumb').first().evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth === 40), 'and shown');
    // Data export: the map in 1890 as GeoJSON, and the record as CSV.
    await page.getByTestId('menu-file').click(); // (D530: in the File menu)
    await page.getByTestId('command-export').click(); await page.getByTestId('export-data-export').click();
    await page.getByTestId('data-export-dialog').waitFor();
    await page.getByTestId('data-date').fill('1890');
    await page.getByTestId('data-date').press('Enter');
    await page.getByTestId('data-export-run').click();
    await page.getByTestId('data-export-result').waitFor();
    const dir = ((await page.getByTestId('data-export-result').locator('.path').textContent()) ?? '').trim();
    const files = readdirSync(dir).sort();
    assert.deepEqual(files, ['Earth_1890-01-01.geojson', 'areas_lines_points.csv', 'countries_and_others.csv', 'events.csv', 'relationships.csv']);
    const gj = JSON.parse(readFileSync(join(dir, 'Earth_1890-01-01.geojson'), 'utf8'));
    const names = gj.features.map((f: any) => `${f.properties.kind}:${f.properties.name}`);
    for (const n of [`territory:${A}`, `territory:${B}`, 'line:Northern front', 'point:Battle of the Ford', 'area:Probian claim']) assert.ok(names.includes(n), `${n} is in the GeoJSON (${names.join(', ')})`);
    assert.equal(gj.properties.date, '1890-01-01');
    assert.match(readFileSync(join(dir, 'events.csv'), 'utf8'), /,Union,/);
    assert.match(readFileSync(join(dir, 'relationships.csv'), 'utf8'), /is at war with.*1850-01-01,1860-01-01/);
    await page.getByTestId('data-export-dialog').getByText('Close', { exact: true }).click();
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera(c), viewBefore);
  });

  await h.step('A shot framed in the preview (still camera, reset) at 2.39:1 and 25 fps; inspect every exported pass', async () => {
    colours = await page.evaluate((names) => Object.fromEntries(names.map((n) => [n, (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === n).color])), [A, B]);
    await page.locator('.list-panel .row', { hasText: 'Union' }).click();
    // Out of sync with the clock (D92): the union, an instant of 1900, takes 0.4 s on screen in presentations.
    // (D520, history-84) On History "In presentations" starts folded: opened once, it stays open.
    const presentHead = page.getByTestId('group-head-event:presentations-folded');
    if (await presentHead.count() && (await presentHead.getAttribute('aria-expanded')) !== 'true') await presentHead.click();
    await page.getByTestId('event-screen').selectOption('own');
    await page.getByTestId('event-screen-seconds').fill('0.4');
    await page.getByTestId('event-screen-seconds').press('Enter');
    await page.waitForFunction(() => /"seconds":0.4/.test((window as any).__mapmaker.store.world.all('event').find((e: any) => e.name === 'Union').presentation));
    await h.goto('shots');
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    // History shown: 1880 to 1920, across the union of 1900.
    await shotGroup('Timing');
    await page.getByTestId('shot-from').fill('1880'); await page.getByTestId('shot-from').press('Enter');
    await page.getByTestId('shot-to').fill('1920'); await page.getByTestId('shot-to').press('Enter');
    await page.locator('label', { hasText: 'Pacing' }).locator('select').selectOption('linear');
    await shotGroup('Output quality'); // (D527: the file's settings on the Export page)
    await page.getByTestId('export-format').selectOption('png'); // (session-11: a first shot is a film where this computer makes one; these steps look at its pictures)
    await page.locator('label', { hasText: /^(Size|Frame shape and size)/ }).locator('select').first().selectOption('scope');
    await page.locator('label', { hasText: 'Frame rate' }).locator('select').selectOption('25');
    await shotGroup('Timing');
    await page.getByTestId('shot-seconds').fill('1'); await page.getByTestId('shot-seconds').press('Enter');
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('sequence')[0]?.settings.includes('"frames":25'));
    // (D9008) A film made now moves every change and stands at its ends, within its length. This step looks at one that
    // does neither, by the film's own switches: its dates evenly over all of its frames.
    for (const end of ['before', 'after']) { await page.getByTestId(`shot-stands-${end}-auto`).uncheck(); await page.getByTestId(`shot-stands-${end}`).fill('0'); await page.getByTestId(`shot-stands-${end}`).press('Enter'); }
    await shotGroup('Transitions');
    await page.getByTestId('transition-mode').selectOption('recorded');
    await shotGroup('Timing');
    await page.getByTestId('shot-seconds').fill('1'); await page.getByTestId('shot-seconds').press('Enter');
    await page.waitForFunction(() => { const st = JSON.parse((window as any).__mapmaker.store.world.all('sequence')[0].settings); return st.frames === 25 && !st.standing && st.transitions.mode === 'recorded'; });
    // Camera: still for the whole shot. Zooming and dragging the preview frames it; a reset gives
    // the whole map; there are no start and end views any more.
    assert.equal(await page.getByTestId('set-start-view').count(), 0, 'no "use this view at the start"');
    const shotCameras = () => page.evaluate(() => JSON.parse((window as any).__mapmaker.store.world.all('sequence')[0].settings).camera.map((k: any) => k.camera));
    const { cx, cy } = await h.centre();
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, -300);
    await page.mouse.down(); await page.mouse.move(cx - 80, cy + 30, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(500);
    await h.saved();
    let cams = await shotCameras();
    assert.ok(cams[0].zoom > 0.5, `zooming the preview framed the shot closer (zoom ${cams[0].zoom})`);
    assert.ok(cams.every((c: any) => JSON.stringify(c) === JSON.stringify(cams[0])), 'one view for the whole shot');
    await page.getByTestId('reset-camera').click();
    await h.saved();
    cams = await shotCameras();
    assert.ok(cams.every((c: any) => c.zoom === 0 && c.lon === 0 && c.lat === 0 && c.rotation === 0), 'reset: the whole map, straight');
    // Frame it again for the export.
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, -300);
    await page.mouse.down(); await page.mouse.move(cx - 80, cy + 30, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(500);
    await h.saved();
    await page.getByTestId('frame-slider').fill('12');
    await h.screenshot('presentation-still-camera');
    // Characters' routes so far, when the shot asks for them.
    const trails = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastTrails) as Promise<number>;
    assert.equal(await trails(), 0, 'no trails unless asked');
    await shotGroup('Map look');
    await page.getByTestId('shot-trails').check();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTrails >= 1);
    await page.getByTestId('shot-trails').uncheck();
    // The union shows at frame 12 (1900); with its own 0.4 s it is half done 5 frames later and over by frame 23,
    // though the shot's clock passes a year in a twenty-fifth of a second.
    const animating = (frame: number) => page.evaluate(async (f) => { const s = (window as any).__mapmaker.store; s.set({ shotFrame: f }); await new Promise((r) => setTimeout(r, 300)); return s.renderer.lastTransitions.map((x: any) => x.progress); }, frame) as Promise<number[]>;
    const own17 = await animating(17), own23 = await animating(23);
    // Back to following the clock (the exports below check the frames as they were): the same frames without it.
    await page.evaluate(() => { const m = (window as any).__mapmaker; const id = m.store.world.all('event').find((e: any) => e.name === 'Union').id; m.store.execute((w: any) => m.bench.commands.setEventScreenSeconds(w, id, null)); });
    const clock17 = await animating(17), clock23 = await animating(23);
    // (D9003: each piece of land that changes hands is a move of its own: the two of the union, both half way.)
    assert.equal(own17.length, clock17.length + 2, `the union under way besides (${own17.map((p) => p.toFixed(2))} against ${clock17.map((p) => p.toFixed(2))})`);
    assert.equal(own17.filter((p) => p > 0.3 && p < 0.7 && !clock17.includes(p)).length, 2, 'half way through its own time');
    assert.equal(own23.length, clock23.length, 'over by frame 23');
    await page.getByTestId('frame-slider').fill('12');

    // (D527) What to export is on the Export page; the separate layers behind one closed line.
    await h.goto('export');
    await page.locator('[data-testid=separate-passes] > summary').click();
    // What to export: only "All" at first, explained; then every separate layer too.
    const separate = ['background', 'land', 'fills', 'borders', 'features', 'cities', 'labels', 'characters', 'overlays'];
    assert.ok(await page.getByTestId('pass-all').isChecked(), '"All" is chosen by default');
    for (const p of separate) assert.ok(!(await page.getByTestId(`pass-${p}`).isChecked()), `${p} is not chosen by default`);
    assert.match((await page.getByTestId('separate-passes-note').textContent()) ?? '', /exported separately/);
    const passOrder = await page.locator('[data-testid^=pass-]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
    assert.equal(passOrder[0], 'pass-all', '"All" is at the top');
    // The estimated size appears, and grows when more is chosen.
    const sizeText = async () => { await page.getByTestId('export-size').waitFor({ timeout: 20000 }); return (await page.getByTestId('export-size').textContent()) ?? ''; };
    const toBytes = (t: string) => { const m = /([\d.]+) (KB|MB|GB)/.exec(t)!; return Number(m[1]) * { KB: 1, MB: 1024, GB: 1024 * 1024 }[m[2] as 'KB']; };
    const onlyAll = toBytes(await sizeText());
    for (const p of separate) await page.getByTestId(`pass-${p}`).check();
    await page.waitForFunction(() => /fills/.test(JSON.stringify(JSON.parse((window as any).__mapmaker.store.world.all('sequence')[0].settings).exportPasses)));
    await page.waitForTimeout(900);
    const everything = toBytes(await sizeText());
    assert.ok(everything > onlyAll * 1.3, `the estimate grows with the separate layers (${onlyAll} KB, then ${everything} KB)`);
    await h.screenshot('export-choices');

    const ex = await exportShot('export-preview');
    const m = ex.manifest;
    assert.deepEqual(m.resolution, [480, 201], '2.39:1 at a quarter size');
    assert.equal(m.fps, 25);
    assert.deepEqual(m.frames, [0, 24]);
    for (const pass of [...separate, 'all']) assert.equal(ex.frames(pass).length, 25, pass);
    // The estimate is of the right size. (A picture a quarter as wide and high takes about a sixth or
    // a seventh of the bytes, not a sixteenth: flat colour packs to next to nothing, outlines do not.)
    let written = 0;
    for (const pass of [...separate, 'all']) for (const f of ex.frames(pass)) written += statSync(f).size;
    const preview = everything * Math.pow(0.25, 1.35);
    const ratio = written / 1024 / preview;
    assert.ok(ratio > 0.4 && ratio < 2.5, `the estimated size is close (written ${(written / 1024).toFixed(0)} KB at ¼ size, estimated ${preview.toFixed(0)} KB)`);
    // (D529: the summary gives the full export's size alone; the quick test's is not said.)
    assert.match(readFileSync(join(ex.dir, 'COMPOSITING_GUIDE.txt'), 'utf8'), /25 fps/);

    // Frame timing: evenly spaced through the chosen range, first and last exactly on the ends.
    const instants = [];
    for (let f = 0; f < 25; f++) instants.push(await h.hook<{ day: number; ms: number }>('shotInstantAt', f));
    const ms = instants.map((t) => t.day * 864e5 + t.ms);
    const step = (ms[24] - ms[0]) / 24;
    for (let f = 1; f < 25; f++) assert.ok(Math.abs(ms[f] - ms[f - 1] - step) <= 1, `frame ${f} is evenly spaced`);
    const days = (y: number) => Math.round(((Date.UTC(y, 0, 1) / 864e5)));
    assert.equal(instants[0].day, days(1880));
    assert.equal(instants[24].day, days(1920));

    // The camera is still: every background frame is identical.
    const bg = Object.values(m.checksums.background as Record<string, string>);
    assert.equal(new Set(bg).size, 1, 'the view never moves during the shot');

    // Correct history in the pixels: before 1900 B's land is B's colour, after it A's (annexation).
    const at0 = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 0, 0.25), P.b);
    const at24 = await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 24, 0.25), P.b);
    const f0 = readPNG(ex.frames('fills')[0]), f24 = readPNG(ex.frames('fills')[24]);
    assert.ok(near(pixel(f0, at0[0], at0[1]).slice(0, 3), hexRGB(colours[B])), 'frame 1 (1880): B');
    assert.ok(near(pixel(f24, at24[0], at24[1]).slice(0, 3), hexRGB(colours[A])), 'frame 25 (1920): A after the union');

    // The separate passes stacked with Premiere's Normal blend reproduce the full picture.
    for (const f of [0, 12, 24]) {
      const layers = separate.map((p) => readPNG(ex.frames(p)[f]));
      const beauty = readPNG(ex.frames('all')[f]);
      const n = beauty.width * beauty.height;
      const comp = compositeOver(layers, n);
      let sum = 0, bad = 0;
      for (let i = 0; i < n; i++) {
        let d = 0;
        for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(comp[i * 4 + c] - beauty.data[i * 4 + c]));
        sum += d; if (d > 12) bad++;
      }
      assert.ok(sum / n < 1.5, `frame ${f}: average difference ${(sum / n).toFixed(2)} levels`);
      assert.ok(bad / n < 0.005, `frame ${f}: ${(100 * bad / n).toFixed(2)}% of pixels differ noticeably`);
    }
  });

  await h.step('Current events box with a graphic of its own, in the exported overlays', async () => {
    // A solid magenta picture stands in for the user's graphic.
    const graphic = join(ROOT, '.tmp', 'events-box-graphic.png');
    const px = new Uint8Array(64 * 32 * 4);
    for (let i = 0; i < px.length; i += 4) { px[i] = 255; px[i + 1] = 0; px[i + 2] = 255; px[i + 3] = 255; }
    writeFileSync(graphic, encodePNG(64, 32, px));
    await shotGroup('Current events box');
    await page.getByTestId('events-box-show').check();
    await page.getByTestId('events-box-title').fill('On screen now');
    { const bs = page.getByTestId('events-box-style'); if (!(await bs.evaluate((d) => (d as HTMLDetailsElement).open))) await bs.locator('summary').first().click(); } // (D527: its styling under "Style…")
    await page.getByTestId('events-box-image').setInputFiles(graphic);
    await page.locator('label', { hasText: 'Background opacity' }).locator('input').fill('0');
    await page.locator('label', { hasText: 'Background opacity' }).locator('input').press('Enter');
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('sequence')[0].settings.includes('"image":"'));
    await h.saved();
    await page.getByTestId('frame-slider').fill('24');
    await h.screenshot('events-box');
    const ex = await exportShot('export-preview');
    const img = readPNG(ex.frames('overlays')[24]);
    // The new graphic is the box: wrapped around it, with the graphic's 2:1 shape. At a quarter of
    // 1920: 520 wide is 130 pixels, so 65 high; margin 48 is 12.
    assert.equal(await page.getByTestId('events-box-fit').inputValue(), 'wrap', 'a new graphic is wrapped by default');
    const magenta = (c: number[]) => c[0] > 200 && c[1] < 60 && c[2] > 200 && c[3] > 200;
    const c = pixel(img, img.width - 12 - 3, img.height - 12 - 3);
    assert.ok(magenta(c), `the box shows the user's graphic to its very corner (${c})`);
    const top = img.height - 12 - 65;
    assert.ok(magenta(pixel(img, img.width - 12 - 65, top + 3)), 'up to its top edge');
    assert.equal(pixel(img, img.width - 12 - 65, top - 4)[3], 0, 'and no further: the box has the graphic\'s shape');
    assert.equal(pixel(img, img.width - 12 - 130 - 4, img.height - 12 - 30)[3], 0, 'nor wider');
    assert.equal(pixel(img, Math.round(img.width / 2), Math.round(img.height / 2))[3], 0, 'the rest of the overlay layer stays transparent');
    assert.ok(readdirSync(join(h.projects, 'Workflows Test.mapmaker', 'assets')).some((f) => f.endsWith('.png')), 'the graphic is kept in the project');
    // Drag the events box and the date to new places on the preview; each drop is one undo step.
    type R = { id: string; x: number; y: number; w: number; h: number };
    const rects = () => page.evaluate(() => (window as any).__mapmaker.previewOverlays()) as Promise<R[]>;
    const settings = () => page.evaluate(() => JSON.parse((window as any).__mapmaker.store.world.all('sequence')[0].settings));
    const dragBy = async (r: R, dx: number, dy: number) => {
      await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
      await page.mouse.down();
      await page.mouse.move(r.x + r.w / 2 + dx, r.y + r.h / 2 + dy, { steps: 6 });
      await page.mouse.up();
      await h.saved();
    };
    let box = (await rects()).find((r) => r.id === 'events-box')!;
    assert.ok(box, 'the events box is drawn on the preview');
    const cam0 = JSON.stringify((await settings()).camera);
    await dragBy(box, -300, -120);
    const moved = (await rects()).find((r) => r.id === 'events-box')!;
    assert.ok(Math.abs(moved.x - (box.x - 300)) < 3 && Math.abs(moved.y - (box.y - 120)) < 3, `the box follows the pointer (${box.x},${box.y} -> ${moved.x},${moved.y})`);
    assert.equal((await settings()).eventsBox.corner, 'custom', 'it is now placed freely');
    assert.equal(JSON.stringify((await settings()).camera), cam0, 'dragging the box does not move the camera');
    const date = (await rects()).find((r) => r.id !== 'events-box')!;
    const before = (await settings()).overlays.find((o: any) => o.id === date.id);
    await dragBy(date, 150, 60);
    const after = (await settings()).overlays.find((o: any) => o.id === date.id);
    const fr = await page.evaluate(() => { const c = document.querySelector('[data-testid=map-canvas]')!.getBoundingClientRect(); return { w: c.width, h: c.height }; });
    assert.ok(after.x > before.x && after.y > before.y, `the date moved right and down (${before.x},${before.y} -> ${after.x},${after.y}; preview ${fr.w}x${fr.h})`);
    await h.screenshot('overlays-dragged');
    await page.getByTestId('undo').click();
    await page.waitForFunction((x) => JSON.parse((window as any).__mapmaker.store.world.all('sequence')[0].settings).overlays.find((o: any) => o.kind === 'date').x === x, before.x);
    // Of a fixed size by default (D230): a size picked, or one's own; it stays where and as large as it is.
    await shotGroup('Current events box');
    { const bs = page.getByTestId('events-box-style'); if (!(await bs.evaluate((d) => (d as HTMLDetailsElement).open))) await bs.locator('summary').first().click(); } // (D527: its styling under "Style…")
    await page.getByTestId('events-box-fit').selectOption('cover');
    await h.saved();
    assert.equal(await page.getByTestId('events-box-size').inputValue(), 'fixed');
    assert.equal(await page.getByTestId('events-box-size-preset').inputValue(), 'medium');
    await page.getByTestId('events-box-size-preset').selectOption('large');
    await h.saved();
    assert.deepEqual([(await settings()).eventsBox.width, (await settings()).eventsBox.height], [680, 340]);
    const still = async () => { await page.waitForTimeout(400); return (await rects()).find((r) => r.id === 'events-box')!; };
    const s0 = await still();
    assert.ok(Math.abs(s0.w / s0.h - 2) < 0.05, `680 by 340 (${s0.w} by ${s0.h})`);
    await page.getByTestId('frame-slider').fill('20');
    const s1 = await still();
    assert.ok(Math.abs(s0.x - s1.x) < 1 && Math.abs(s0.y - s1.y) < 1 && Math.abs(s0.w - s1.w) < 1 && Math.abs(s0.h - s1.h) < 1, `the box stays put (${JSON.stringify(s0)} then ${JSON.stringify(s1)})`);
    await page.getByTestId('events-box-height').fill('170');
    await page.getByTestId('events-box-height').press('Enter');
    await h.saved();
    assert.equal(await page.getByTestId('events-box-size-preset').inputValue(), 'own');
    const s2 = await still();
    assert.ok(Math.abs(s2.w / s2.h - 4) < 0.1, `its own size, 680 by 170 (${s2.w} by ${s2.h})`);
    // Kept still with room for the most events listed (D190), or growing with them.
    await page.getByTestId('events-box-size').selectOption('room');
    await h.saved();
    assert.deepEqual([(await settings()).eventsBox.keepSize, (await settings()).eventsBox.height], [true, 0]);
    await page.getByTestId('events-box-size').selectOption('grow');
    await h.saved();
    assert.equal((await settings()).eventsBox.keepSize, false);
    await page.getByTestId('events-box-size').selectOption('fixed');
    await h.saved();
    await page.getByTestId('frame-slider').fill('0');
    // Hide the box again for the following steps.
    await page.getByTestId('events-box-show').uncheck();
    await h.saved();
  });

  await h.step('A country filled with a video: it plays through the shot in the exported frames', async () => {
    // A 2-second test video made in the browser: green for one second, then blue.
    const b64 = await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 48;
      const g = c.getContext('2d')!;
      const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      const done = new Promise((r) => (rec.onstop = r));
      rec.start();
      const t0 = performance.now();
      await new Promise<void>((resolve) => {
        const tick = () => {
          const t = performance.now() - t0;
          g.fillStyle = t < 1000 ? '#00ff00' : '#0000ff'; g.fillRect(0, 0, 64, 48);
          if (t < 2100) requestAnimationFrame(tick); else resolve();
        };
        tick();
      });
      rec.stop(); await done;
      const buf = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
      let s = ''; for (const x of buf) s += String.fromCharCode(x);
      return btoa(s);
    });
    const video = join(ROOT, '.tmp', 'fill-test.webm');
    writeFileSync(video, Buffer.from(b64, 'base64'));
    await page.getByTestId('studio-history').click();
    await page.locator('.list-panel .row', { hasText: A }).first().click();
    await page.getByTestId('dock-tab-looks').click(); // (a country's fill is in Looks, D537)
    await page.getByTestId('fill-upload-video').setInputFiles(video);
    await page.getByTestId('fill-play').waitFor();
    await page.getByTestId('fill-play').selectOption('once');
    await page.getByTestId('fill-speed').fill('2'); await page.getByTestId('fill-speed').press('Enter');
    await h.saved();
    await h.goto('export');
    await page.getByTestId('shot-clip').first().click();
    await page.getByTestId('shot-editor').waitFor();
    const ex = await exportShot('export-preview');
    const at = async (f: number) => {
      const p = await page.evaluate(([lon, lat, fr]) => (window as any).__mapmaker.exportPixel(lon, lat, fr, 0.25), [P.a[0], P.a[1], f] as const);
      return pixel(readPNG(ex.frames('fills')[f]), p[0], p[1]);
    };
    const first = await at(0), last = await at(ex.frames('fills').length - 1);
    assert.ok(first[1] > first[2] + 60 && first[1] > first[0] + 60, `first frame shows the video's green (${first})`);
    assert.ok(last[2] > last[1] + 60 && last[2] > last[0] + 60, `last frame shows the video's blue: it played (${last})`);
    await page.getByTestId('studio-history').click();
    await page.locator('.list-panel .row', { hasText: A }).first().click();
    await page.getByTestId('dock-tab-looks').click();
    await page.getByTestId('fill-color').click();
    await page.getByTestId('dock-tab-properties').click();
    await h.saved();
    await h.goto('shots');
    await page.getByTestId('shot-clip').first().click();
    await page.getByTestId('shot-editor').waitFor();
  });

  await h.step('A square custom size, another projection, 23.976 fps and a transparent full picture', async () => {
    await shotGroup('Output quality'); // (D527: the file's settings on the Export page; the frame rate first, as the screen time counts in its frames)
    await page.locator('label', { hasText: 'Frame rate' }).locator('select').selectOption('23.976');
    await shotGroup('Timing');
    await page.getByTestId('shot-seconds').fill('0.1'); await page.getByTestId('shot-seconds').press('Enter');
    await shotGroup('Camera');
    await page.locator('label', { hasText: 'Projection' }).locator('select').selectOption('naturalEarth');
    await shotGroup('Output quality');
    await page.locator('label', { hasText: /^(Size|Frame shape and size)/ }).locator('select').first().selectOption('custom'); // (present-101: width and height for a size of one's own)
    const w = page.getByRole('spinbutton', { name: 'Width', exact: true }), hgt = page.getByRole('spinbutton', { name: 'Height', exact: true });
    await w.fill('1000'); await w.press('Enter');
    await hgt.fill('1000'); await hgt.press('Enter');
    await page.getByTestId('export-transparent').check();
    await shotGroup('Export');
    if (!(await page.getByTestId('separate-passes').evaluate((d) => (d as HTMLDetailsElement).open))) await page.locator('[data-testid=separate-passes] > summary').click();
    for (const label of ['Background', 'Territory fills', 'Borders', 'Labels', 'Texts (the date, title, text boxes and callouts)']) await page.getByLabel(label, { exact: true }).uncheck();
    // Export into a folder of the user's choosing (typed here; "Choose…" opens the system folder picker).
    const custom = join(ROOT, '.tmp', 'workflows-chosen-export-folder');
    rmSync(custom, { recursive: true, force: true });
    await page.getByTestId('export-dir').fill(custom);
    await h.saved();
    const ex = await exportShot('export-full');
    assert.ok(ex.dir.startsWith(custom), `exported into the chosen folder (${ex.dir})`);
    assert.deepEqual(ex.manifest.resolution, [1000, 1000]);
    assert.equal(ex.manifest.fps, 23.976);
    const frames = ex.frames('all');
    assert.equal(frames.length, 2);
    const img = readPNG(frames[0]);
    assert.equal(img.width, 1000); assert.equal(img.height, 1000);
    assert.equal(pixel(img, 1, 1)[3], 0, 'transparent corner (outside the Natural Earth outline)');
    assert.ok(existsSync(join(ex.dir, 'manifest.json')));
  });

  await h.step('Framing a shot in Natural Earth: the map follows the pointer while dragged, and is laid out around the camera again at rest', async () => {
    // Natural Earth and Equal Earth give everything another shape for every middle meridian. While
    // the preview is dragged it keeps the meridian it had, so the picture only shifts (and is
    // carried along); at rest it is laid out around the camera again, as the exported frames are.
    await h.goto('shots'); // (framed on the Shots page, D527)
    const hook = <T,>(name: string, ...args: unknown[]) => page.evaluate(([n, a]) => (window as any).__mapmaker[n as string](...(a as unknown[])), [name, args]) as Promise<T>;
    const shotCamera = () => page.evaluate(() => JSON.parse((window as any).__mapmaker.store.world.all('sequence')[0].settings).camera[0].camera);
    const before = await shotCamera();
    assert.equal(before.projection, 'naturalEarth');
    assert.equal(await hook('heldMeridian'), null, 'nothing held at rest');
    // A place a little off the middle of the frame, and the pointer on it.
    const place: LL = [before.lon + 6, before.lat + 3];
    const start = await hook<[number, number]>('previewToPage', place[0], place[1]);
    let x = Math.round(start[0]), y = Math.round(start[1]);
    await page.mouse.move(x, y);
    await page.mouse.down();
    // While the meridian is held, a move of the pointer moves the place grabbed by exactly as
    // much. (When the pointer pauses for a moment, as it may on a busy computer, the map comes to
    // rest in between and is laid out afresh: such a move is not counted.)
    let last = { at: start, held: null as number | null, x, y };
    let exact = 0, carried = 0;
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      x -= 19; y += 7;
      await page.mouse.move(x, y);
      const st = await page.evaluate(async ([lon, lat]) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const m = (window as any).__mapmaker;
        return { at: m.previewToPage(lon, lat) as [number, number], held: m.heldMeridian() as number | null, parts: Object.values(m.store.renderer.lastParts) as string[] };
      }, place);
      const off = Math.hypot((st.at[0] - last.at[0]) - (x - last.x), (st.at[1] - last.at[1]) - (y - last.y));
      seen.push(`${i + 1}: held ${st.held}, ${off.toFixed(2)} px off, ${st.parts.join('/')}`);
      if (st.held !== null && (st.held === last.held || i === 0)) {
        assert.ok(off < 0.6, `while its meridian is held, the place grabbed moved ${off.toFixed(2)} px differently from the pointer (${seen.join('; ')})`);
        exact++;
        if (st.parts.length && st.parts.every((q) => q === 'moved')) carried++;
      }
      last = { at: st.at, held: st.held, x, y };
    }
    assert.ok(exact >= 6, `the preview kept its middle meridian in ${exact} of 12 moves (${seen.join('; ')})`);
    assert.ok(carried >= exact - 2, `the picture was carried along in ${carried} of those ${exact} moves (${seen.join('; ')})`);
    await page.mouse.up();
    await page.waitForTimeout(400);
    await h.saved();
    assert.equal(await hook('heldMeridian'), null, 'laid out around the camera again at rest');
    const after = await shotCamera();
    assert.ok(Math.abs(after.lon - before.lon) > 1, `the shot's camera moved (${before.lon} to ${after.lon})`);
    assert.ok(!('meridian' in after), 'no held meridian is stored with the shot');
    const rest = await hook<[number, number]>('previewToPage', place[0], place[1]);
    assert.ok(Math.hypot(rest[0] - x, rest[1] - y) < 40, `at rest the place is still near the pointer (${Math.hypot(rest[0] - x, rest[1] - y).toFixed(1)} px)`);
    if (process.env.VERBOSE) console.log(`\n    ${seen.join('\n    ')}`);
    await h.screenshot('natural-earth-framed');
  });

  await h.step('A flat map: a 10 km city plan with straight borders and a scale in metres or kilometres', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-flat').check();
    await page.getByTestId('new-map-name').fill('Old Town');
    await page.getByTestId('new-map-width').fill('10');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.get('map_space', (window as any).__mapmaker.store.spaceId)?.name === 'Old Town');
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.camera.projection), 'flat', 'seen in plan');
    assert.equal(await page.getByTestId('basemap-toggle').count(), 0, 'no Earth geography for a flat map');
    assert.match((await page.locator('.list-panel .row', { hasText: 'Old Town' }).textContent()) ?? '', /10 × 4 km/); // (D381: any rectangle)
    // A square with the precise shape tool: drawn, owned, straight.
    await h.newCountry('Guild Quarter');
    await h.chooseTool('polygon');
    const { cx, cy } = await h.centre();
    for (const [x, y] of [[cx - 80, cy - 60], [cx + 80, cy - 60], [cx + 80, cy + 60]]) await page.mouse.click(x, y);
    await page.mouse.dblclick(cx - 80, cy + 60);
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    const mid = await h.toLL([cx, cy]);
    const now = await page.getByTestId('current-date').inputValue();
    await h.waitOwner(mid, now, 'Guild Quarter');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastLabels.some((l: any) => l.text === 'Guild Quarter' && l.drawn), null, { timeout: 5000 });
    const scale = (await page.locator('.scalebar span').textContent()) ?? '';
    assert.match(scale, /^\d[\d,.]* (m|km)$/, `a scale in metres or kilometres (${scale})`);
    const kmShown = /km/.test(scale) ? Number(scale.replace(/[^\d.]/g, '')) : Number(scale.replace(/[^\d.]/g, '')) / 1000;
    assert.ok(kmShown > 0 && kmShown <= 10, `a sensible distance on a 10 km plan (${scale})`);
    await h.screenshot('flat-map');
    await h.chooseMap('Earth');
    assert.notEqual(await page.evaluate(() => (window as any).__mapmaker.store.camera.projection), 'flat', 'Earth is round again');
  });

  await h.step('Settings: how fast and how sharp the working view is drawn, kept on this computer', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByTestId('tool-select').click();
    const state = () => page.evaluate(() => {
      const s = (window as any).__mapmaker.store, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      return { v: s.viewSettings, carry: s.renderer.carry as boolean, tolerance: s.renderer.quality.tolerance as number, width: c.width, shown: Math.round(c.getBoundingClientRect().width), parts: Object.values(s.renderer.lastParts) as string[], labels: s.renderer.lastLabels.length as number, stored: localStorage.getItem('mapmaker.viewSettings') };
    });
    const before = await state();
    assert.ok(before.carry && before.v.resolution === 1 && before.width === before.shown, `balanced to begin with (${JSON.stringify(before.v)})`);
    await page.getByTestId('menu-edit').click(); await page.getByTestId('command-settings').click();
    await page.getByTestId('settings-dialog').waitFor();
    assert.match(await page.getByTestId('preset-current').innerText(), /Balanced/);
    await page.getByTestId('preset-fastest').click();
    assert.match(await page.getByTestId('preset-current').innerText(), /Fastest/);
    await page.getByTestId('setting-speed').check();
    await h.screenshot('settings');
    await page.getByTestId('settings-close').click();
    await page.getByTestId('draw-speed').waitFor();
    await page.waitForFunction(() => /\d+ ms/.test(document.querySelector('[data-testid=draw-speed]')?.textContent ?? ''));
    // (And the frames a second the screen is getting, D143.)
    await page.waitForFunction(() => /^\d+ frames a second \(longest wait \d+ ms\)$/.test(document.querySelector('[data-testid=frame-rate]')?.textContent ?? ''));
    const rate = Number(/^(\d+)/.exec(await page.getByTestId('frame-rate').innerText())![1]);
    assert.ok(rate >= 1 && rate <= 500, `a rate a screen can have (${rate} frames a second)`);
    const fast = await state();
    assert.equal(fast.width, Math.round(before.shown * 0.75), 'three quarters of the pixels, shown at the same size');
    assert.equal(fast.shown, before.shown);
    assert.ok(fast.tolerance > before.tolerance, 'simpler outlines');
    assert.match(fast.stored ?? '', /"names":"hide"/, 'kept in this browser, not in the project');
    // While the map moves its picture is moved along and the names are hidden; at rest it is drawn afresh, names and all.
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.waitForTimeout(250);
    const still = await state();
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 24, cy + 8);
    await page.mouse.move(cx + 48, cy + 16);
    const moving = await state();
    await page.mouse.up();
    assert.ok(moving.parts.length > 0 && moving.parts.every((p) => p === 'moved'), `the picture moves along with the map (${moving.parts.join(', ')})`);
    assert.equal(moving.labels, 0, 'names are hidden while the map moves');
    await page.waitForFunction((n) => (window as any).__mapmaker.store.renderer.lastLabels.length === n, still.labels, { timeout: 3000 });
    // One setting changed by hand; then back to how it was.
    await page.getByTestId('menu-edit').click(); await page.getByTestId('command-settings').click();
    await page.getByTestId('settings-fine').locator('summary').click(); // (D555: the detailed choices under Fine-tune)
    await page.getByTestId('setting-names').selectOption('hold');
    assert.match(await page.getByTestId('preset-current').innerText(), /your own choices/);
    await page.getByTestId('preset-balanced').click();
    await page.getByTestId('setting-speed').uncheck();
    await page.getByTestId('settings-close').click();
    const after = await state();
    assert.deepEqual(after.v, before.v);
    assert.equal(after.width, before.width);
    assert.equal(await page.getByTestId('draw-speed').count(), 0);
  });

  await h.step('What is shown: names, lakes and rivers hidden while working but kept in the presentation; small lakes left out by size', async () => {
    await page.getByTestId('studio-history').click();
    const look = () => page.evaluate(() => {
      const s = (window as any).__mapmaker.store, space = s.world.get('map_space', s.spaceId);
      return { labels: s.renderer.lastLabels.length as number, lakes: s.renderer.basemapPainter.lakeFilter as { show: boolean; minKm2: number }, settings: JSON.parse(space.settings).show ?? {} };
    });
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastLabels.length > 0);
    await page.getByTestId('menu-view').click(); await page.getByTestId('command-show').click();
    await page.getByTestId('show-dialog').waitFor();
    assert.ok(await page.getByTestId('show-working-names').isChecked() && await page.getByTestId('show-export-lakes').isChecked(), 'everything shown to begin with');
    assert.equal(await page.getByTestId('show-working-grain').count(), 0, 'the land\'s fine pattern is a simulated planet\'s (D352): not offered on the Earth');
    // Rivers (Natural Earth's) drawn to begin with; hidden while working.
    assert.ok(await page.getByTestId('show-working-rivers').isChecked());
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.basemapPainter.lastRivers > 100);
    await page.getByTestId('show-working-rivers').uncheck();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.basemapPainter.lastRivers === 0);
    await page.getByTestId('show-working-names').uncheck();
    await page.getByTestId('show-working-lakes').uncheck();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastLabels.length === 0);
    assert.equal((await look()).lakes.show, false, 'no lakes while working');
    assert.ok(await page.getByTestId('show-export-names').isChecked() && await page.getByTestId('show-export-lakes').isChecked(), 'still in exports');
    // The smallest lake: about a thousand square kilometres, from part way along the slider.
    const slider = page.getByTestId('lake-min');
    const sb = (await slider.boundingBox())!;
    await slider.click({ position: { x: sb.width * 0.6, y: sb.height / 2 } });
    await page.waitForFunction(() => /km² and larger/.test(document.querySelector('[data-testid=lake-min-text]')?.textContent ?? ''));
    const set = await look();
    assert.ok(set.settings.minLakeKm2 >= 300 && set.settings.minLakeKm2 <= 3000, `about 1,000 km² (${set.settings.minLakeKm2})`);
    assert.match(await page.getByTestId('show-dialog').innerText(), /\d[\d,]* of [\d,]+ lakes shown/);
    await h.screenshot('what-is-shown');
    await page.getByTestId('show-dialog').getByRole('button', { name: 'Close' }).last().click();
    // The presentation preview shows what exports show: lakes, of the size chosen.
    await h.goto('shots');
    await page.waitForFunction((min) => { const f = (window as any).__mapmaker.store.renderer.basemapPainter.lakeFilter; return f.show && f.minKm2 === min; }, set.settings.minLakeKm2);
    await page.getByTestId('studio-history').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.basemapPainter.lakeFilter.show === false);
    // Back as it was: one undo per change.
    for (let i = 0; i < 4; i++) await page.getByTestId('undo').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastLabels.length > 0);
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.basemapPainter.lastRivers > 100);
    const after = await look();
    assert.ok(after.lakes.show && after.lakes.minKm2 === 0 && after.settings.working?.names !== false && after.settings.working?.lakes !== false && after.settings.working?.rivers !== false && !after.settings.minLakeKm2, `names, lakes and rivers back (${JSON.stringify(after)})`);
  });

  await h.step('Locked countries: one locked from its menu keeps its land when drawn over and is given none; unlocked from its panel; all the others locked at once; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 2, rotation: 0, projection: 'equirectangular' }), P.a);
    await h.setDate('1450');
    const held = (await h.ownerAt(P.a, '1450'))!;
    assert.ok(held, 'someone holds the place');
    const other = [A, B, C].find((n) => n !== held)!;
    const ids = await page.evaluate(([h1, o1]) => { const w = (window as any).__mapmaker.store.world; const id = (n: string) => w.all('entity').find((e: any) => e.name === n).id; return [id(h1), id(o1)]; }, [held, other] as const);
    const lockedCount = () => page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').filter((e: any) => /"locked":true/.test(e.style)).length) as Promise<number>;
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    // Locked from its row's menu: marked in the list.
    await page.getByTestId(`entity-row-${held}`).click({ button: 'right' });
    await page.getByTestId('menu-lock').click();
    await page.getByTestId(`locked-${held}`).waitFor();
    // Drawn over for another country from 1450 on: its land stays as it was, and the message says so.
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ tool: 'lasso', paintValue: id, selection: null }), ids[1]);
    const at = await h.toPage(P.a);
    await h.drawLasso(blob(at[0], at[1], 60, 45));
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await page.getByText(`The land of ${held} was left as it was: it is locked.`).waitFor();
    await h.saved();
    assert.equal(await h.ownerAt(P.a, '1450'), held, 'the locked country keeps its land');
    // It is given no land: shown as locked, and not to be chosen, in the brush's list.
    // ((D578) It may be listed twice: under Last used and under All.)
    assert.deepEqual(await page.getByTestId('paint-owner').locator('option', { hasText: `${held} (locked)` }).evaluateAll((os) => [...new Set(os.map((o) => (o as HTMLOptionElement).disabled))]), [true]);
    // Unlocked from its panel.
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ tool: 'select', selection: { kind: 'entity', id } }), ids[0]);
    await page.getByTestId('thing-more').click(); // (D547: behind the panel's ☰)
    await page.getByTestId('entity-locked').uncheck();
    await page.getByTestId(`locked-${held}`).waitFor({ state: 'detached' });
    assert.equal(await lockedCount(), 0);
    // All the others locked at once from its menu (one step), and undone.
    await page.getByTestId(`entity-row-${held}`).click({ button: 'right' });
    await page.getByTestId('menu-lock-others').click();
    const total = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').filter((e: any) => e.type_id === 'polity' || e.type_id === 'faction').length) as number;
    await page.waitForFunction((n) => (window as any).__mapmaker.store.world.all('entity').filter((e: any) => /"locked":true/.test(e.style)).length === n, total - 1);
    await h.screenshot('locked-countries');
    await page.getByTestId('undo').click();
    await page.waitForFunction(() => !(window as any).__mapmaker.store.world.all('entity').some((e: any) => /"locked":true/.test(e.style)));
    // Back as it was: the unlock, the drawing and the lock undone.
    for (let i = 0; i < 3; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'every step of this one undone');
  });

  await h.step('Terrain: land coloured by height and the sea by depth, with relief; the satellite look, as photographed and by land cover; finer heights, photographs and made-up fine ground close in; relief over the countries; hidden while working but kept in the presentation; undone', async () => {
    await page.getByTestId('studio-history').click();
    // The whole world: the Himalaya, the plains of India, the Atlantic and the countries drawn over it.
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 20, lat: 20, zoom: 0.3, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1450');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const pixelAt = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, ll);
    /** The pixels of a square of the map around a place (its colours, for comparing two pictures). */
    const patch = (ll: LL, half: number) => page.evaluate(([lon, lat, n]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k) - n, Math.round((p[1] - r.top) * k) - n, 2 * n, 2 * n).data);
    }, [ll[0], ll[1], half] as const);
    const meanDiff = (a: number[], b: number[]) => { let d = 0; for (let i = 0; i < a.length; i++) if (i % 4 !== 3) d += Math.abs(a[i] - b[i]); return d / (a.length * 0.75); };
    /** How light a square of the map around a place is: red, green and blue added up, averaged. */
    const light = async (ll: LL) => { const px = await patch(ll, 6); let t = 0; for (let i = 0; i < px.length; i += 4) t += px[i] + px[i + 1] + px[i + 2]; return t / (px.length / 4); };
    // Places no country of this test covers: the Tibetan plateau and the West Siberian Plain; the
    // shallow North Sea and the deep Pacific off Japan.
    // (The plateau's north: the Duchy's border passes at some 33 degrees, within a small map's square of pixels.)
    const tibet: LL = [88, 35.6], siberia: LL = [75, 61], shelf: LL = [3, 55], deep: LL = [150, 30];
    for (const ll of [tibet, siberia, shelf, deep]) assert.equal(await h.ownerAt(ll, '1450'), null, `nobody holds ${ll}`);
    const lit = async () => (await light(tibet)) - (await light(siberia));
    assert.ok(Math.abs(await lit()) < 20, `without terrain the land is one colour (${await lit()})`);
    const show = async (fn: () => Promise<void>) => {
      await page.getByTestId('menu-view').click(); await page.getByTestId('command-show').click();
      await page.getByTestId('show-dialog').waitFor();
      await fn();
      await page.getByTestId('show-dialog').getByRole('button', { name: 'Close' }).last().click();
    };
    const terrain = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastTerrain) as Promise<{ colours: boolean; relief: boolean; overTerritories: boolean; seaLevel: number; cover: boolean; detail: string; nest: string; photo: string }>;
    await show(async () => {
      assert.equal(await page.getByTestId('show-working-terrain').count(), 0, 'no terrain row before there is terrain');
      await page.getByTestId('show-terrain-fold').getByTestId('terrain-on').check();
      await page.getByTestId('show-working-terrain').waitFor();
    });
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.colours, null, { timeout: 30000 });
    // The plateau, at 5,000 m, in the light colours of the heights; the plain in the green of the lowlands.
    let d = 0;
    for (let i = 0; i < 40 && (d = await lit()) < 80; i++) await page.waitForTimeout(100);
    assert.ok(d >= 80, `the Tibetan plateau lighter than the West Siberian Plain (${await pixelAt(tibet)} against ${await pixelAt(siberia)})`);
    assert.ok((await light(shelf)) > (await light(deep)) + 25, `the North Sea's shallows (${await pixelAt(shelf)}) lighter than the deep Pacific (${await pixelAt(deep)})`);
    await h.screenshot('terrain');
    // The richer relief (D359): an Earth map's terrain is turned on with it. Without it the mountains' picture is
    // another and level land the same; with it again, the picture before.
    // (The first of these high ranges no country of this test covers: where the countries drawn reach depends on the
    // map's size on the screen, which the layouts of D553 changed.)
    let range: LL = [84, 28.4];
    for (const ll of [[84, 28.4], [77, 35.5], [74.5, 36], [70.5, 35.8]] as LL[]) if ((await h.ownerAt(ll, '1450')) === null) { range = ll; break; }
    assert.equal(await h.ownerAt(range, '1450'), null, `nobody holds ${range}`);
    const richer = [await patch(range, 20), await patch(siberia, 20)];
    await show(async () => {
      assert.ok(await page.getByTestId('show-terrain-fold').getByTestId('terrain-rich').isChecked(), 'on for a new map of the Earth');
      await page.getByTestId('show-terrain-fold').getByTestId('terrain-rich').uncheck();
    });
    await page.waitForTimeout(400);
    const plainer = [await patch(range, 20), await patch(siberia, 20)];
    const changed = [meanDiff(richer[0], plainer[0]), meanDiff(richer[1], plainer[1])];
    assert.ok(changed[0] > 0.7, `the Himalaya drawn another way (${changed[0].toFixed(2)})`);
    assert.ok(changed[1] < 0.5 * changed[0], `the plain much as it was (${changed[1].toFixed(2)} against ${changed[0].toFixed(2)})`);
    await show(() => page.getByTestId('show-terrain-fold').getByTestId('terrain-rich').check());
    await page.waitForTimeout(400);
    assert.equal(meanDiff(richer[0], await patch(range, 20)), 0, 'and with it again: the picture before');
    // The satellite look (D100): the land's colours from its land cover, a desert sand and a rainforest green.
    // (Places nothing of this test covers: the Taklamakan desert and New Guinea's rainforest.)
    const sahara: LL = [83, 39], congo: LL = [140, -6.5];
    for (const ll of [sahara, congo]) assert.equal(await h.ownerAt(ll, '1450'), null, `nobody holds ${ll}`);
    await show(async () => { await page.getByTestId('show-terrain-fold').getByTestId('terrain-palette').selectOption('satellite'); });
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.cover, null, { timeout: 30000 });
    const mean = async (ll: LL) => { const px = await patch(ll, 2), c = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) for (let q = 0; q < 3; q++) c[q] += px[i + q] / (px.length / 4); return c; };
    let sand = await mean(sahara), forest = await mean(congo);
    for (let i = 0; i < 40 && !(sand[0] > sand[2] + 40 && forest[1] > forest[0] && forest[1] > forest[2]); i++) { await page.waitForTimeout(100); sand = await mean(sahara); forest = await mean(congo); }
    assert.ok(sand[0] > sand[2] + 40 && sand[0] > 150, `the desert at ${sahara} is sand (${sand.map(Math.round)})`);
    assert.ok(forest[1] > forest[0] && forest[1] > forest[2] && forest[1] < 120, `the rainforest at ${congo} is green (${forest.map(Math.round)})`);
    // The Earth as photographed (D138): the picture of the whole planet that ships with the app, credited on the map.
    assert.equal((await terrain()).photo, 'world');
    assert.match(await page.getByTestId('photo-credit').innerText(), /Sentinel-2 cloudless by EOX/);
    await h.screenshot('terrain-satellite');
    // Without the photographs: the land's colours by its cover (D100), a desert sand and a rainforest green still.
    const photographed = [await mean(sahara), await mean(congo)];
    await show(() => page.getByTestId('show-terrain-fold').getByTestId('terrain-photo').uncheck());
    await page.waitForFunction(() => !(window as any).__mapmaker.store.renderer.lastTerrain.photo);
    assert.equal(await page.getByTestId('photo-credit').count(), 0);
    await page.waitForTimeout(300);
    sand = await mean(sahara); forest = await mean(congo);
    assert.ok(sand[0] > sand[2] + 40 && sand[0] > 150, `by its cover the desert is sand (${sand.map(Math.round)})`);
    assert.ok(forest[1] > forest[0] && forest[1] > forest[2] && forest[1] < 120, `and the rainforest green (${forest.map(Math.round)})`);
    assert.ok(Math.max(...sand.map((v, q) => Math.abs(v - photographed[0][q]))) + Math.max(...forest.map((v, q) => Math.abs(v - photographed[1][q]))) > 6, `not the photograph's colours (${sand.map(Math.round)} and ${forest.map(Math.round)} against ${photographed.map((c) => c.map(Math.round))})`);
    await h.screenshot('terrain-satellite-cover');
    // Close in (D101): finer heights from Terrain Tiles kept on this computer (made here: ridges about
    // 8 km apart, which the bundled 10 km grid cannot hold), turned off again for the bundled heights.
    // (Zooms 6 to 9: the view below takes zoom 8 or 9, as the map is small or large: its heights about a screen pixel wide, D355.)
    const tiles = [6, 7, 8, 9].reduce((n, z) => n + writeTerrainTiles(h.projects, z, [5, 46, 15, 54], (lon) => 600 + 500 * Math.sin((2 * Math.PI * lon) / 0.11)), 0);
    assert.ok(tiles > 40);
    // (What the heights themselves show: nothing is made up below their own detail, D194.)
    const rugged = async () => { const px = await patch([10, 50], 30), l: number[] = []; for (let i = 0; i < px.length; i += 4) l.push(px[i] + px[i + 1] + px[i + 2]); const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); };
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 10, lat: 50, zoom: 6.5, rotation: 0, projection: 'equirectangular' }));
    // (First the region two zooms coarser, soon had; then the view's own zoom.)
    await page.waitForFunction(() => /^detail:[89]\//.test((window as any).__mapmaker.store.renderer.lastTerrain.detail), null, { timeout: 30000 });
    await page.waitForTimeout(300);
    const fine = await rugged();
    await h.screenshot('terrain-close-up');
    await show(() => page.getByTestId('show-terrain-fold').getByTestId('terrain-detail').uncheck());
    await page.waitForFunction(() => !(window as any).__mapmaker.store.renderer.lastTerrain.detail);
    await page.waitForTimeout(300);
    const coarse = await rugged();
    assert.ok(fine > 8 && fine > 2 * coarse, `the ridges show close in (spread of lightness ${fine.toFixed(1)}, and ${coarse.toFixed(1)} with the bundled heights)`);
    // With the bundled heights alone the ground close in is still the heights' own (D194), smooth between their
    // cells: no grain from one pixel to the next, and the same picture when the view comes back to it.
    const smoothPixels = await patch([10, 50], 30);
    const steps1: number[] = [];
    for (let i = 0; i + 4 < smoothPixels.length; i += 4) steps1.push(Math.abs(smoothPixels[i] + smoothPixels[i + 1] + smoothPixels[i + 2] - smoothPixels[i + 4] - smoothPixels[i + 5] - smoothPixels[i + 6]));
    steps1.sort((x, y) => x - y);
    assert.ok(steps1[Math.floor(steps1.length * 0.9)] <= 3, `smooth ground: no grain from pixel to pixel (nine in ten steps within ${steps1[Math.floor(steps1.length * 0.9)]} of 765)`);
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 10.2, lat: 50.1, zoom: 6.5, rotation: 0, projection: 'equirectangular' }));
    await page.waitForTimeout(300);
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 10, lat: 50, zoom: 6.5, rotation: 0, projection: 'equirectangular' }));
    await page.waitForTimeout(500);
    assert.ok(meanDiff(smoothPixels, await patch([10, 50], 30)) < 1.5, 'the same ground when the view comes back to it');
    await h.screenshot('terrain-smooth-ground');
    // Photographs close in (D138): picture tiles kept on this computer (made here: stripes half a degree wide,
    // magenta and green, which no photograph has), laid over the picture of the whole planet where they are.
    const photoTiles = [7, 8, 9].reduce((n, level) => n + writePhotoTiles(h.projects, level, [6, 47, 14, 53], (lon) => (Math.floor(lon / 0.5) % 2 ? [255, 0, 255] : [0, 255, 0])), 0);
    assert.ok(photoTiles > 100);
    await show(() => page.getByTestId('show-terrain-fold').getByTestId('terrain-photo').check());
    await page.waitForFunction(() => /^photo:/.test((window as any).__mapmaker.store.renderer.lastTerrain.photo), null, { timeout: 30000 });
    await page.waitForTimeout(300);
    const stripeA = await mean([10.25, 50]), stripeB = await mean([10.75, 50]);
    assert.ok(stripeA[1] > 180 && stripeA[0] < 90 && stripeA[2] < 90, `a green stripe of the tiles at 10.25 °E (${stripeA.map(Math.round)})`);
    assert.ok(stripeB[0] > 180 && stripeB[2] > 180 && stripeB[1] < 90, `a magenta one at 10.75 °E (${stripeB.map(Math.round)})`);
    await h.screenshot('terrain-photo-close-up');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 20, lat: 20, zoom: 0.3, rotation: 0, projection: 'equirectangular' }));
    // Relief over the countries: the shading of the sea floor shows through the country drawn over the Atlantic.
    const plain = await patch(P.a, 24);
    await show(() => page.getByTestId('show-terrain-fold').getByTestId('terrain-over-territories').check());
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.overTerritories);
    await page.waitForTimeout(300);
    const shaded = await patch(P.a, 24);
    assert.ok(meanDiff(plain, shaded) > 0.5, `relief over the country (mean change ${meanDiff(plain, shaded).toFixed(2)})`);
    await h.screenshot('terrain-relief-over-countries');
    // Hidden while working: gone from the working view, kept in the presentation (and exports). (D439: the working
    // view's terrain is the View button's choice, kept on this computer: no change to the map, no step to undo.)
    await show(() => page.getByTestId('show-working-terrain').uncheck());
    assert.equal(await page.getByTestId('view-button').getAttribute('data-view'), 'map');
    await page.waitForFunction(() => !(window as any).__mapmaker.store.renderer.lastTerrain.colours);
    await h.goto('shots');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.colours);
    await page.getByTestId('studio-history').click();
    assert.deepEqual(await terrain(), { colours: false, relief: false, overTerritories: false, seaLevel: 0, cover: false, detail: '', nest: '', photo: '' });
    // Undone, step by step, to no terrain.
    for (let i = 0; i < 8; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'each change was one step');
    assert.equal(await page.evaluate(() => JSON.parse((window as any).__mapmaker.store.world.get('map_space', (window as any).__mapmaker.store.spaceId).settings).terrain ?? null), null);
  });

  await h.step('Prepare the Earth\'s heights (D358): from the terrain\'s settings, the sizes first; an area prepared offline says what could not be had; our own overview, once made, drawn for zooms 6 and coarser (the browser reads its files); undone', async () => {
    const page = h.page;
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const show = async (fn: () => Promise<void>) => {
      await page.getByTestId('menu-view').click(); await page.getByTestId('command-show').click();
      await page.getByTestId('show-dialog').waitFor();
      await fn();
      await page.getByTestId('show-dialog').getByRole('button', { name: 'Close' }).last().click();
    };
    const prepare = async (fn: () => Promise<void>) => {
      await page.getByTestId('menu-file').click(); await page.getByTestId('command-prepare-heights').click();
      await page.getByTestId('prepare-dialog').waitFor();
      await fn();
      await page.getByTestId('prepare-dialog').getByRole('button', { name: 'Close' }).last().click();
    };
    // (About 1.7 km a pixel: zoom 6's heights.)
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 20, lat: 50, zoom: 4, rotation: 0, projection: 'equirectangular' }));
    // From the terrain's settings: a link to it, under the finer heights.
    await page.getByTestId('menu-view').click(); await page.getByTestId('command-show').click();
    await page.getByTestId('show-terrain-fold').getByTestId('terrain-on').check(); // (the map's quiet ☰ panel holds one too)
    await page.getByTestId('show-terrain-fold').getByTestId('terrain-prepare-link').first().click();
    await page.getByTestId('prepare-dialog').waitFor();
    const dialog = page.getByTestId('prepare-dialog');
    // (dialogs-86) The pieces in the hover only.
    assert.match(await page.getByTestId('prepare-world-size').getAttribute('title') ?? '', /16,384 pieces/);
    assert.doesNotMatch(await dialog.innerText(), /pieces/);
    await page.getByTestId('prepare-zoom').waitFor();
    const options = await page.locator('[data-testid=prepare-zoom] option').allInnerTexts();
    assert.equal(options.length, 6, options.join(' | '));
    assert.ok(options.every((o) => /km: (about [\d.]+ [MG]B|all here already)/.test(o)), options.join(' | '));
    // The coarsest, prepared with no connection (the tests' service fetches nothing): said, nothing broken.
    await page.getByTestId('prepare-zoom').selectOption('7');
    assert.match(await page.getByTestId('prepare-area-size').innerText(), /^About .* to download/);
    await page.getByTestId('prepare-area').click();
    await page.getByTestId('prepare-last').waitFor({ timeout: 30000 });
    // (D502, longwork-17) Nothing came: said plainly, with Try again under the button that started it.
    assert.match(await page.getByTestId('prepare-last').innerText(), /^Nothing was downloaded: (none of the [\d,]+ parts could be downloaded|[\d,]+ of the [\d,]+ parts could not be downloaded) \(no internet\?\)/);
    await page.getByTestId('prepare-again').waitFor();
    await h.screenshot('prepare-dialog');
    await dialog.getByRole('button', { name: 'Close' }).last().click();
    // Our own overview, as the whole Earth's preparing leaves it (here made by hand, ridges about 36 km apart, in
    // whole metres and packed as the service packs them): the views of zoom 6 drawn from it.
    const own = join(h.projects, '.terrain-tiles', 'own');
    const [ax, ay] = tileXY(-10, 68, 6).map(Math.floor), [bx, by] = tileXY(50, 30, 6).map(Math.floor);
    for (let x = ax; x <= bx; x++) for (let y = ay; y <= by; y++) {
      const hts = new Float32Array(TILE * TILE);
      for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) hts[j * TILE + i] = 600 + 500 * Math.sin((2 * Math.PI * tileLonLat(x + (i + 0.5) / TILE, y, 6)[0]) / 0.5);
      mkdirSync(join(own, '6', String(x)), { recursive: true });
      writeFileSync(join(own, '6', String(x), `${y}.png`), encodeTerrarium(hts, true));
    }
    writeFileSync(join(own, 'overview.json'), '{}');
    await prepare(async () => { await page.getByTestId('prepare-world-ready').waitFor(); });
    await page.waitForFunction(() => /^detail:o6\//.test((window as any).__mapmaker.store.renderer.lastTerrain.detail), null, { timeout: 30000 });
    await page.waitForTimeout(300);
    const rugged = async () => {
      const px = await page.evaluate(([lon, lat, n]) => {
        const p = (window as any).__mapmaker.lonLatToPage(lon, lat), c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
        const r = c.getBoundingClientRect(), k = c.width / r.width;
        return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k) - n, Math.round((p[1] - r.top) * k) - n, 2 * n, 2 * n).data);
      }, [27, 53, 30] as const); // (the plain of Belarus: level ground)
      const l: number[] = []; for (let i = 0; i < px.length; i += 4) l.push(px[i] + px[i + 1] + px[i + 2]);
      const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length);
    };
    const fine = await rugged();
    await h.screenshot('prepare-own-overview');
    await show(() => page.getByTestId('show-terrain-fold').getByTestId('terrain-detail').uncheck());
    await page.waitForFunction(() => !(window as any).__mapmaker.store.renderer.lastTerrain.detail);
    await page.waitForTimeout(300);
    const coarse = await rugged();
    assert.ok(fine > 8 && fine > 2 * coarse, `our own overview's ridges show (spread of lightness ${fine.toFixed(1)}, and ${coarse.toFixed(1)} with the bundled heights)`);
    // Gone again (the steps after draw the tiles' own), and the terrain undone.
    rmSync(own, { recursive: true, force: true });
    await prepare(async () => { await page.getByTestId('prepare-world').waitFor(); });
    for (let i = 0; i < 2; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'each change was one step');
  });

  await h.step('A poster (D360): File → Export a poster; the paper\'s pixels, a small picture first, the file written in pieces (a PNG with its print size, a PDF of the paper\'s size); stopped, nothing kept; a size in pixels as a zoomable picture (D375); no step in the history', async () => {
    const page = h.page;
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 10, lat: 46, zoom: 3.2, rotation: 0, projection: 'equirectangular' }));
    await page.getByTestId('menu-file').click(); await page.getByTestId('command-export').click(); await page.getByTestId('export-export-poster').click();
    const dialog = page.getByTestId('poster-dialog');
    await dialog.waitFor();
    await page.getByTestId('poster-paper').selectOption('a4');
    await page.getByTestId('poster-upright').check();
    // (D375) Pixels across typed: the sharpness worked out from them (A4 upright, 3,000 across: 362.9 dots an inch).
    await page.getByTestId('poster-paper-width').fill('3000');
    assert.match(await page.getByTestId('poster-size').textContent() ?? '', /^3,000 × 4,243 pixels .* at 362\.9 dots an inch/);
    assert.equal(await page.getByTestId('poster-dpi').inputValue(), '362.9');
    await page.getByTestId('poster-dpi').fill('150');
    await page.getByTestId('poster-format').selectOption('png');
    assert.match(await page.getByTestId('poster-size').textContent() ?? '', /^1,240 × 1,754 pixels \(2 million\), 210 mm × 297 mm/);
    // The small picture: drawn, the sheet's shape.
    await page.waitForFunction(() => { const c = document.querySelector('[data-testid=poster-preview]') as HTMLCanvasElement; return c.style.opacity === '1' && c.height > c.width; }, null, { timeout: 30000 });
    const spread = await page.evaluate(() => { const c = document.querySelector('[data-testid=poster-preview]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; const l: number[] = []; for (let i = 0; i < d.length; i += 4) l.push(d[i] + d[i + 1] + d[i + 2]); const m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length); });
    assert.ok(spread > 20, `a map in the small picture (spread ${spread.toFixed(1)})`);
    await h.screenshot('poster-dialog');
    // Made: a PNG of the paper's pixels, its print size 150 dots an inch, the credits in a text file beside it.
    await page.getByTestId('poster-export').click();
    await page.getByTestId('poster-result').waitFor({ timeout: 120000 });
    const file = (await page.getByTestId('poster-file').innerText()).trim();
    assert.match(file, /_A4_150dpi_[^\\/]*\.png$/);
    const png = readFileSync(file);
    assert.deepEqual([png.toString('latin1', 12, 16), png.readUInt32BE(16), png.readUInt32BE(20), png[25]], ['IHDR', 1240, 1754, 2]);
    const phys = png.indexOf('pHYs', 0, 'latin1');
    assert.ok(phys > 0 && png.readUInt32BE(phys + 4) === Math.round(150 / 0.0254), 'its print size');
    assert.ok(png.length > 200000, `a map, not an empty sheet (${png.length} bytes)`);
    assert.ok(existsSync(file.replace(/\.png$/, '_credits.txt')) && /Natural Earth/.test(readFileSync(file.replace(/\.png$/, '_credits.txt'), 'utf8')));
    // A PDF of exactly the paper's size, lying across.
    await page.getByTestId('poster-across').check();
    await page.getByTestId('poster-format').selectOption('pdf');
    await page.waitForFunction(() => { const c = document.querySelector('[data-testid=poster-preview]') as HTMLCanvasElement; return c.style.opacity === '1' && c.width > c.height; }, null, { timeout: 30000 });
    await page.getByTestId('poster-export').click();
    await page.waitForFunction(() => /\.pdf$/.test(document.querySelector('[data-testid=poster-file]')?.textContent ?? ''), null, { timeout: 120000 });
    const pdf = readFileSync((await page.getByTestId('poster-file').innerText()).trim()).toString('latin1');
    assert.ok(pdf.startsWith('%PDF-1.4') && pdf.includes('/MediaBox [0 0 841.89 595.28]') && pdf.includes('/Width 1754 /Height 1240') && pdf.trimEnd().endsWith('%%EOF'));
    // Stopped: nothing kept (an A0 sheet, stopped after its first piece).
    await page.getByTestId('poster-paper').selectOption('a0');
    await page.getByTestId('poster-dpi-300').click();
    await page.waitForFunction(() => (document.querySelector('[data-testid=poster-preview]') as HTMLCanvasElement).style.opacity === '1', null, { timeout: 30000 });
    const exports = file.replace(/[\\/][^\\/]*$/, '');
    const had = readdirSync(exports).length;
    await page.getByTestId('poster-export').click();
    await page.waitForFunction(() => /About \d+ % drawn/.test(document.querySelector('[data-testid=poster-progress]')?.textContent ?? ''), null, { timeout: 120000 });
    await page.getByTestId('poster-stop').click();
    await page.getByTestId('poster-error').waitFor({ timeout: 120000 });
    assert.equal(await page.getByTestId('poster-error').innerText(), 'Stopped: nothing was kept.');
    assert.equal(readdirSync(exports).length, had, 'no unfinished file left');
    // (D375) A size in pixels, the screen's shape, as a zoomable picture: a folder with a page, its Deep Zoom
    // description and its tiles at every scale down to one pixel.
    await page.getByTestId('poster-by-pixels').check();
    await page.getByTestId('poster-width').fill('3000');
    await page.getByTestId('poster-format').selectOption('tiles');
    await page.waitForFunction(() => (document.querySelector('[data-testid=poster-preview]') as HTMLCanvasElement).style.opacity === '1', null, { timeout: 30000 });
    const [zw, zh] = (/^([\d,]+) × ([\d,]+) pixels/.exec(await page.getByTestId('poster-size').textContent() ?? '') ?? []).slice(1).map((n) => Number(n.replace(/,/g, '')));
    const shape = await page.evaluate(() => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; return c.width / c.height; });
    assert.ok(zw === 3000 && Math.abs(zw / zh - shape) < 0.01, `the screen's shape (${zw} × ${zh}, the screen ${shape.toFixed(3)})`);
    assert.match(await page.getByTestId('poster-ground').textContent() ?? '', /A pixel shows about [\d.,]+ (m|km) of ground/);
    await page.getByTestId('poster-export').click();
    await page.getByTestId('poster-result').waitFor({ timeout: 300000 });
    const zfile = (await page.getByTestId('poster-file').innerText()).trim();
    assert.match(zfile, /_3000x\d+px_[^\\/]*[\\/][^\\/]+\.html$/);
    const zdir = join(zfile, '..'), levels = Math.ceil(Math.log2(Math.max(zw, zh))) + 1;
    assert.match(readFileSync(join(zdir, 'map.dzi'), 'utf8'), new RegExp(`<Size Width="${zw}" Height="${zh}"/>`));
    assert.equal(readdirSync(join(zdir, 'map_files')).length, levels);
    const ext = /Format="(\w+)"/.exec(readFileSync(join(zdir, 'map.dzi'), 'utf8'))![1];
    assert.equal(readdirSync(join(zdir, 'map_files', String(levels - 1))).length, Math.ceil(zw / 256) * Math.ceil(zh / 256));
    assert.ok(existsSync(join(zdir, 'map_files', '0', `0_0.${ext}`)));
    await page.getByTestId('poster-by-paper').check();
    await dialog.getByRole('button', { name: 'Close' }).last().click();
    assert.equal(await steps(), before, 'a poster is no change to the project');
  });

  await h.step('Sea level over time: 120 m lower, the North Sea is land, and territory ending at the coast covers it; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 3, lat: 54, zoom: 3, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1450');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const pixelAt = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, ll);
    const diff = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    // A country on the military control layer, whose territory ends at the coast, over the North Sea and the land around it.
    await page.locator('.list-panel .row', { hasText: 'Military control' }).locator('span.layer-name', { hasText: 'Military control' }).click();
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    assert.ok(await page.getByTestId('clip-to-land').isChecked(), 'territory on this layer ends at the coast');
    const seaPlaces: LL[] = [[3, 55.5], [2, 56.6], [4.5, 56.6], [3.5, 54.4]], landPlaces: LL[] = [[-1, 52.7], [-2, 54.6], [8, 52.4], [6.6, 52.8]];
    for (const ll of [...seaPlaces, ...landPlaces]) for (const layer of ['Political', 'Military control']) assert.equal(await h.ownerOnLayer(ll, '1450', layer), null, `nobody holds ${ll} on ${layer}`);
    const heads: Array<[string, number]> = [['start', before]];
    await h.setDate('1400');
    await h.newCountry('Dogger Folk');
    heads.push(['country', await steps()]);
    await h.chooseTool('polygon');
    const corners: LL[] = [[-3, 51], [9, 51], [9, 58], [-3, 58]];
    for (const ll of corners) { const q = await h.toPage(ll); await page.mouse.click(q[0], q[1]); }
    const end = await h.toPage(corners[3]);
    await page.mouse.dblclick(end[0] + 1, end[1] + 1);
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.setDate('1450');
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('entity').some((e: any) => e.name === 'Dogger Folk'));
    heads.push(['drawn', await steps()]);
    assert.equal(await h.ownerOnLayer(seaPlaces[0], '1450', 'Military control'), 'Dogger Folk');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    // Places away from the country's name.
    const named = await page.evaluate(() => ((window as any).__mapmaker.store.renderer.lastLabels as Array<{ box?: number[] }>).map((l) => l.box ?? []));
    const canvasBox = (await page.getByTestId('map-canvas').boundingBox())!;
    const clear = async (ll: LL) => { const [x, y] = await h.toPage(ll); return !named.some((b) => x - canvasBox.x > b[0] - 10 && x - canvasBox.x < b[2] + 10 && y - canvasBox.y > b[1] - 10 && y - canvasBox.y < b[3] + 10); };
    const pick = async (list: LL[]) => { for (const ll of list) if (await clear(ll)) return ll; throw new Error(`every place is under a name: ${list}`); };
    const sea = await pick(seaPlaces), land = await pick(landPlaces);
    // Today's sea: the territory stops at the coast, so the North Sea shows the sea.
    assert.ok(diff(await pixelAt(sea), await pixelAt(land)) > 20, `the North Sea (${await pixelAt(sea)}) is not the land held (${await pixelAt(land)})`);
    // The sea 120 m lower from the date viewed: the North Sea is land, held by the country.
    await page.getByTestId('studio-map').click(); // (the map's setting-up is Map Studio's, D235)
    await page.locator('[data-testid^="map-row-"].sel').click(); // (the map itself in Properties)
    await page.getByTestId('window-map-sea').click();
    await page.getByTestId('sea-add').click();
    await page.getByTestId('sea-metres-0').fill('-120');
    await page.getByTestId('sea-metres-0').press('Enter');
    await page.getByTestId('sea-level-now').getByText("120 m below today's").waitFor();
    await page.getByTestId('sea-level-dialog').getByRole('button', { name: 'Close' }).last().click();
    heads.push(['sea', await steps()]);
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.seaLevel === -120, null, { timeout: 30000 });
    let d = 255;
    for (let i = 0; i < 40 && (d = diff(await pixelAt(sea), await pixelAt(land))) > 12; i++) await page.waitForTimeout(100);
    assert.ok(d <= 12, `the North Sea, now land, is held like the land (${await pixelAt(sea)} against ${await pixelAt(land)})`);
    await h.screenshot('sea-level-lower');
    // Undone: the sea level, the drawing and the country.
    for (let i = 0; i < 4; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, `each change was one step (${JSON.stringify(heads)}, ${await page.evaluate(() => (window as any).__mapmaker.store.journal.undoLabel)})`);
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.seaLevel === 0);
    await page.getByTestId('studio-history').click();
  });

  await h.step('A generated planet: chosen with a picture of it, made from its seed, land and sea drawn, territory ending at its coast; undone', async () => {
    await page.getByTestId('studio-history').click();
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const was = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return { spaceId: s.spaceId as string, layerId: s.layerId as string }; });
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-planet').check();
    await page.getByTestId('new-map-name').fill('Seedworld');
    await page.getByTestId('planet-preset-ocean').click();
    await page.getByTestId('planet-preset-earthlike').click();
    await page.getByTestId('planet-seed').fill('7');
    // The picture follows the settings.
    await page.waitForFunction(() => document.querySelector('[data-testid=planet-preview]')?.getAttribute('data-planet') === 'earthlike:7');
    await h.screenshot('planet-dialog');
    await page.getByTestId('new-map-create').click();
    // (D4029) Until its land is made the map is plain sea, and says so in one line.
    await page.waitForFunction(() => /^Making the planet's land…/.test(document.querySelector('[data-testid=quick-note]')?.textContent ?? ''));
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.colours, null, { timeout: 60000 });
    assert.equal(await page.getByTestId('quick-note').count(), 0, 'made: nothing more to say');
    // An Earth-like planet takes the satellite look: its biomes worked out a moment after its heights (D100).
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.cover, null, { timeout: 30000 });
    // A place of land and a place of sea on the planet, read from its heights; they are drawn differently.
    const places = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, g = s.terrainOf(s.world.get('map_space', s.spaceId)).grid;
      const ll = (k: number): [number, number] => [-180 + ((k % g.width) + 0.5) * (360 / g.width), 90 - (Math.floor(k / g.width) + 0.5) * (180 / g.height)];
      const ok = (k: number, land: boolean) => { const j = Math.floor(k / g.width); if (j < g.height * 0.25 || j > g.height * 0.75) return false; for (const d of [-2, -1, 0, 1, 2]) for (const e of [-2, -1, 0, 1, 2]) { const v = g.data[k + d * g.width + e]; if (land ? v < 300 : v > -1500) return false; } return true; };
      let land = -1, sea = -1;
      for (let k = 0; k < g.data.length && (land < 0 || sea < 0); k += 97) { if (land < 0 && ok(k, true)) land = k; if (sea < 0 && ok(k, false)) sea = k; }
      return { land: ll(land), sea: ll(sea) };
    });
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 0.5, rotation: 0, projection: 'equirectangular' }), places.land);
    const pixelAt = (ll: [number, number]) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, ll);
    let landPx: number[] = [], seaPx: number[] = [];
    for (let i = 0; i < 30; i++) {
      landPx = await pixelAt(places.land); seaPx = await pixelAt(places.sea);
      if (Math.max(...landPx.map((v, k) => Math.abs(v - seaPx[k]))) > 25) break;
      await page.waitForTimeout(100);
    }
    assert.ok(Math.max(...landPx.map((v, k) => Math.abs(v - seaPx[k]))) > 25, `land (${landPx}) and sea (${seaPx}) look different`);
    // Territory ends at the planet's own coast, as on Earth.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); }); // (the layer drawn on, shown in Properties)
    assert.ok(await page.getByTestId('clip-to-land').isChecked(), 'territory ends at the coast');
    await h.screenshot('planet');
    // Undone: the planet is gone, and with it the map viewed: the first map is shown instead (not a blank page).
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Seedworld')), false, 'the planet is gone');
    await page.getByTestId('map-canvas').waitFor();
    assert.ok(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return !!s.world.get('map_space', s.spaceId); }), 'a map that exists is shown');
    await page.evaluate((w) => (window as any).__mapmaker.store.set({ spaceId: w.spaceId, layerId: w.layerId, selection: null }), was);
  });

  await h.step('The quick generator\'s drawing tools (D169): on a generated planet, land drawn as an outline in its sea; a river from it to the sea; desert painted on it; its colours from the climate models; undone', async () => {
    await page.getByTestId('studio-history').click();
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const was = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return { spaceId: s.spaceId as string, layerId: s.layerId as string }; });
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-planet').check();
    await page.getByTestId('new-map-name').fill('Drawn world');
    await page.getByTestId('planet-preset-earthlike').click();
    await page.getByTestId('planet-seed').fill('7');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.cover, null, { timeout: 60000 });
    // Open sea: deep water 8° all round a place in the middle latitudes.
    const sea = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, g = s.terrainOf(s.world.get('map_space', s.spaceId)).grid, W = g.width, H = g.height, r = Math.round((8 / 360) * W);
      for (let j = Math.round(H * 0.3); j < H * 0.7; j += 7) for (let i = r; i < W - r; i += 7) {
        let ok = true;
        for (let dj = -r; dj <= r && ok; dj += 3) for (let di = -r; di <= r && ok; di += 3) if (g.data[(j + dj) * W + i + di] * g.step > -500) ok = false;
        if (ok) return [-180 + ((i + 0.5) * 360) / W, 90 - ((j + 0.5) * 180) / H] as [number, number];
      }
      return null;
    });
    assert.ok(sea, 'open sea on the planet');
    const [lon0, lat0] = sea!;
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 2, rotation: 0, projection: 'equirectangular' }), sea!);
    const pixelAt = (ll: [number, number]) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, ll);
    const heightAt = (ll: [number, number]) => page.evaluate(([lon, lat]) => {
      const m = (window as any).__mapmaker, s = m.store, space = s.world.get('map_space', s.spaceId), g = s.terrainOf(space);
      return m.bench.heightAt(m.bench.sculpted(g.grid, g.key, JSON.parse(space.settings).sculpt ?? [], space.radius_m / 1000).grid, lon, lat) as number;
    }, ll);
    const stroke = async (lls: Array<[number, number]>) => {
      const pts: Array<[number, number]> = [];
      for (const ll of lls) pts.push(await h.toPage(ll));
      await page.mouse.move(pts[0][0], pts[0][1]);
      await page.mouse.down();
      for (const q of pts.slice(1)) await page.mouse.move(q[0], q[1], { steps: 4 });
      await page.mouse.up();
    };
    const seaPx = await pixelAt(sea!);
    // An outline drawn round the place: the sea inside it becomes land, rising inland.
    // (The terrain tools are Map Studio's, D235.)
    await page.getByTestId('studio-map').click();
    await page.getByTestId('tool-sculpt').click();
    await page.getByTestId('sculpt-brush').selectOption('coast-land');
    await page.getByTestId('sculpt-size').fill('150');
    await page.getByTestId('sculpt-strength').fill('600');
    await stroke(Array.from({ length: 17 }, (_, k) => [lon0 + 5 * Math.cos((2 * Math.PI * k) / 16), lat0 + 4 * Math.sin((2 * Math.PI * k) / 16)] as [number, number]));
    assert.ok((await heightAt(sea!)) > 300, `land where the sea was (${await heightAt(sea!)} m)`);
    assert.ok((await heightAt([lon0 + 7.5, lat0])) < 0, 'the sea beyond the outline');
    let px = seaPx;
    for (let i = 0; i < 40 && Math.max(...px.map((v, k) => Math.abs(v - seaPx[k]))) <= 25; i++) { await page.waitForTimeout(100); px = await pixelAt(sea!); }
    assert.ok(Math.max(...px.map((v, k) => Math.abs(v - seaPx[k]))) > 25, `drawn as land (${px} against the sea's ${seaPx})`);
    // A river from the middle of the new land east to the sea: its water alone, the ground left as it is (D226).
    await page.getByTestId('sculpt-brush-river').click();
    await page.getByTestId('river-follow').uncheck();
    for (const k of ['river-meander', 'river-tributaries']) { await page.getByTestId(k).fill('0'); await page.getByTestId(k).dispatchEvent('pointerup'); }
    const along = [0, 1.5, 3, 4.5].map((d) => [lon0 + d, lat0 + (d <= 3 ? d / 6 : 0.5 - (d - 3) / 7)] as [number, number]);
    const bedBefore = await Promise.all(along.map((q) => heightAt(q)));
    await stroke([[lon0, lat0], [lon0 + 3, lat0 + 0.5], [lon0 + 6.5, lat0]]);
    assert.deepEqual(await Promise.all(along.map((q) => heightAt(q))), bedBefore, 'the ground along the river as it was');
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).sculpt ?? []).filter((x: any) => x.tool === 'river').length; }), 1, 'the river made');
    // Desert painted over the land, as the satellite look shows it: sand.
    await page.getByTestId('sculpt-brush').selectOption('biome');
    await page.getByTestId('sculpt-biome').selectOption('desert');
    await page.getByTestId('sculpt-size').fill('200');
    const spot: [number, number] = [lon0 - 2, lat0 - 1];
    await stroke([[lon0 - 3.5, lat0 - 1], [lon0 - 0.5, lat0 - 1]]);
    let sand = await pixelAt(spot);
    for (let i = 0; i < 40 && !(sand[0] > sand[2] + 30); i++) { await page.waitForTimeout(100); sand = await pixelAt(spot); }
    assert.ok(sand[0] > sand[2] + 30, `desert painted (${sand})`);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ sculpt: { ...s.sculpt, river: { ...s.sculpt.river, follow: true, meander: 0.5, tributaries: 0.4 } } }); });
    await h.screenshot('planet-drawn');
    const strokes = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).sculpt.map((x: any) => `${x.tool}${x.biome ? `:${x.biome}` : ''}`); });
    assert.deepEqual(strokes, ['coast-land', 'river', 'biome:desert']);
    // The land's colours from the climate models (D169): the simulated planets' climate, water and biomes worked out on
    // this planet's own land and sea (the drawn island included), the painted desert still over them.
    const coverKey = () => page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, space = s.world.get('map_space', s.spaceId), g = s.terrainOf(space);
      return s.coverOf(space, m.bench.sculpted(g.grid, g.key, JSON.parse(space.settings).sculpt ?? [], space.radius_m / 1000))?.key ?? '';
    });
    assert.doesNotMatch(await coverKey(), /^quick-cover:/);
    await page.getByTestId('menu-view').click(); await page.getByTestId('command-show').click();
    await page.getByTestId('show-dialog').waitFor();
    await page.getByTestId('show-dialog').getByTestId('terrain-climate').check(); // (Map Studio's Properties hold one too)
    await page.getByTestId('show-dialog').getByRole('button', { name: 'Close' }).last().click();
    for (let i = 0; i < 300 && !/^quick-cover:/.test(await coverKey()); i++) await page.waitForTimeout(200);
    assert.match(await coverKey(), /^quick-cover:/, 'coloured by the climate models');
    sand = await pixelAt(spot);
    for (let i = 0; i < 40 && !(sand[0] > sand[2] + 30); i++) { await page.waitForTimeout(100); sand = await pixelAt(spot); }
    assert.ok(sand[0] > sand[2] + 30, `the painted desert over them (${sand})`);
    await page.evaluate(([lon, lat]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom: 0.7, rotation: 0, projection: 'equirectangular' }), sea!);
    await page.waitForTimeout(500);
    await h.screenshot('planet-climate-colours');
    // Undone: the colours, the strokes one by one, then the planet.
    for (let i = 0; i < 5; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'each stroke was one step');
    await page.getByTestId('tool-select').click();
    await page.evaluate((w) => (window as any).__mapmaker.store.set({ spaceId: w.spaceId, layerId: w.layerId, selection: null }), was);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Brush tips and mountain ranges (D218): a hard round tip raises a plateau, not a dome; the tip kept with the stroke; a range has a crest and valleys down its sides; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 12, lat: 24, zoom: 3, rotation: 0, projection: 'equirectangular' }));
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const heightAt = (ll: [number, number], sculpted = true) => page.evaluate(([lon, lat, withStrokes]) => {
      const m = (window as any).__mapmaker, s = m.store, space = s.world.get('map_space', s.spaceId), g = s.terrainOf(space);
      return m.bench.heightAt(m.bench.sculpted(g.grid, g.key, withStrokes ? JSON.parse(space.settings).sculpt ?? [] : [], space.radius_m / 1000).grid, lon, lat) as number;
    }, [ll[0], ll[1], sculpted] as const);
    const stroke = async (lls: Array<[number, number]>) => {
      const pts: Array<[number, number]> = [];
      for (const ll of lls) pts.push(await h.toPage(ll));
      await page.mouse.move(pts[0][0], pts[0][1]);
      await page.mouse.down();
      for (const q of pts.slice(1)) await page.mouse.move(q[0], q[1], { steps: 8 });
      await page.mouse.up();
    };
    // (The terrain tools are Map Studio's, D235.)
    await page.getByTestId('studio-map').click();
    await page.getByTestId('tool-sculpt').click();
    await page.getByTestId('sculpt-brush-raise').click();
    await page.getByTestId('sculpt-size').fill('150');
    await page.getByTestId('sculpt-strength').fill('1000');
    // The tip: a panel of tips to start from and every part of it; Hard round chosen.
    await page.getByTestId('sculpt-tip').click();
    await page.getByTestId('sculpt-tip-panel').waitFor();
    await page.getByTestId('sculpt-tip-preset-hard').click();
    assert.equal(await page.getByTestId('sculpt-tip-fade').inputValue(), '0.25');
    await h.screenshot('brush-tip');
    await page.getByTestId('sculpt-tip').click();
    assert.equal(await page.getByTestId('sculpt-tip-panel').count(), 0, 'closed again');
    await stroke([[9, 24], [12, 24], [15, 24]]);
    await h.saved();
    const kept = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).sculpt.at(-1); });
    assert.equal(kept.tool, 'raise');
    assert.equal(kept.tip?.hardness, 0.75, 'the tip kept with the stroke');
    // At six tenths of the way to its edge, a hard tip has its full strength (a soft one about four tenths).
    const rise = async (ll: [number, number]) => (await heightAt(ll)) - (await heightAt(ll, false));
    const middle = await rise([12, 24]), off = await rise([12, 24 + 0.6 * (150 / 111.2)]);
    assert.ok(middle > 900 && off > 0.85 * middle, `a plateau (${Math.round(middle)} m in the middle, ${Math.round(off)} m six tenths out)`);
    // A mountain range (soft tip): its crest near the stroke, valleys and ridges down its sides.
    await page.getByTestId('sculpt-brush-mountains').click();
    await page.getByTestId('sculpt-tip').click();
    await page.getByTestId('sculpt-tip-preset-soft').click();
    await page.getByTestId('sculpt-tip').click();
    await page.getByTestId('sculpt-size').fill('250');
    await page.getByTestId('sculpt-strength').fill('3000');
    await stroke([[4, 30], [10, 31], [16, 30]]);
    await h.saved();
    // (Across it in five places: a stroke has a seed of its own, and one place may be a pass between peaks.)
    const sections = await Promise.all([7, 8.5, 10, 11.5, 13].map((lon) => Promise.all(Array.from({ length: 9 }, (_, k) => rise([lon, 31 - 2 + k * 0.5 + (lon - 10) * (lon < 10 ? 1 / 6 : -1 / 6)])))));
    const tops = sections.map((a) => Math.max(...a)), near = sections.filter((a) => { const i = a.indexOf(Math.max(...a)); return i >= 2 && i <= 6; }).length;
    assert.ok(Math.max(...tops) > 1500 && near >= 3, `the crest near the stroke (${sections.map((a) => a.map(Math.round).join(' ')).join(' | ')})`);
    const flank = await Promise.all(Array.from({ length: 25 }, (_, k) => rise([7 + k * 0.25, 31 - 1.1])));
    let turns = 0;
    for (let k = 1; k < flank.length - 1; k++) if ((flank[k] - flank[k - 1]) * (flank[k + 1] - flank[k]) < 0) turns++;
    assert.ok(turns >= 4 && Math.max(...flank) - Math.min(...flank) > 150, `ridges and valleys along its side (${flank.map(Math.round).join(', ')})`);
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 10, lat: 30.5, zoom: 3.4, rotation: 0, projection: 'equirectangular' }));
    await page.waitForTimeout(800);
    await h.screenshot('mountain-range');
    for (let i = 0; i < 2; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'each stroke one step');
    await page.getByTestId('tool-select').click();
    await page.getByTestId('studio-history').click();
  });

  await h.step('Sculpting: land painted into the North Sea in the base world; a dated stroke floods England from a date only; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 2, lat: 54, zoom: 3, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1450');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const pixelAt = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, ll);
    const diff = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    const northSea: LL = [3, 55.5], england: LL = [-1, 52.7], germany: LL = [8, 52.4];
    for (const ll of [northSea, england, germany]) for (const layer of ['Political', 'Military control']) assert.equal(await h.ownerOnLayer(ll, '1450', layer), null, `nobody holds ${ll} on ${layer}`);
    const stroke = async (lls: LL[]) => {
      const pts: Array<[number, number]> = [];
      for (const ll of lls) pts.push(await h.toPage(ll));
      await page.mouse.move(pts[0][0], pts[0][1]);
      await page.mouse.down();
      for (const q of pts.slice(1)) await page.mouse.move(q[0], q[1], { steps: 6 });
      await page.mouse.up();
    };
    const waitColour = async (ll: LL, like: number[], what: string) => {
      let d = 255;
      for (let i = 0; i < 60 && (d = diff(await pixelAt(ll), like)) > 12; i++) await page.waitForTimeout(100);
      assert.ok(d <= 12, `${what} (${await pixelAt(ll)} against ${like})`);
    };
    // Land painted across the North Sea, in the base world: land at every date.
    // (The terrain tools are Map Studio's, D235.)
    await page.getByTestId('studio-map').click();
    await page.getByTestId('tool-sculpt').click();
    await page.getByTestId('sculpt-brush-land').click();
    await page.getByTestId('sculpt-size').fill('120');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastTerrain.colours, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const sea = await pixelAt(northSea), land = await pixelAt(germany);
    assert.ok(diff(sea, land) > 20, 'the North Sea is sea to begin with');
    await stroke([[1.5, 55.5], [3, 55.5], [4.5, 55.5]]);
    await waitColour(northSea, land, 'the North Sea is land now');
    // The sea painted over England from the date viewed on: sea then, land before.
    await page.getByTestId('sculpt-brush-sea').click();
    await page.getByTestId('sculpt-when').selectOption('dated');
    await stroke([[-2, 52.7], [-1, 52.7], [0, 52.7]]);
    await page.mouse.move(...(await h.toPage([12, 45]))); // (the brush's circle off the place looked at)
    await waitColour(england, sea, 'England is under the sea from 1450');
    await h.screenshot('sculpted');
    await h.setDate('1400');
    await waitColour(england, land, 'and land before');
    assert.equal(await page.evaluate(() => JSON.parse((window as any).__mapmaker.store.world.get('map_space', (window as any).__mapmaker.store.spaceId).settings).sculpt.length), 2);
    // Undone, stroke by stroke.
    for (let i = 0; i < 2; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'each stroke was one step');
    await h.setDate('1450');
    await waitColour(northSea, sea, 'the North Sea is sea again');
    await page.getByTestId('tool-select').click();
    await page.getByTestId('studio-history').click();
  });

  await h.step('Conditions: a radiation layer; a source placed with a click from the date viewed, there while it lasts and not before or after; a plume carried east; hidden while working but presented; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 70, lat: 56, zoom: 2, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1450');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const site: LL = [75, 61], plumeAt: LL = [60, 52], east: LL = [64.5, 52], west: LL = [55.5, 52];
    for (const ll of [site, plumeAt, east, west]) assert.equal(await h.ownerAt(ll, '1450'), null, `nobody holds ${ll}`);
    const pixelAt = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, ll);
    const diff = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    const fields = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastFields) as Promise<Array<{ layer: string; sources: number; drawn: number }>>;
    const plain = await pixelAt(site), plainEast = await pixelAt(east);
    // A field layer of radiation, from + Layer; the Conditions tool is then ready to place sources on it.
    await page.getByRole('button', { name: '+ Layer' }).click();
    await page.getByTestId('layer-kind-field').click();
    await page.getByTestId('new-layer-field-type').selectOption('radiation');
    await page.getByTestId('new-layer-name').fill('Fallout');
    await page.getByTestId('create-layer').click();
    await page.getByTestId('field-options').waitFor();
    // (D13009: a new condition's usual look is its outline and name; these steps prove its colours.)
    await page.getByTestId('field-shown-as').selectOption('colours');
    await page.getByTestId('field-shape').selectOption('circle');
    await page.getByTestId('field-radiusKm').fill('400');
    await page.getByTestId('field-intensity').fill('800');
    const at = await h.toPage(site);
    await page.mouse.click(at[0], at[1]);
    await h.saved();
    // Two days on: strong (red) where it was placed.
    await h.setDate('3 January 1450');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.some((f: any) => f.drawn === 1));
    let px = await pixelAt(site);
    for (let i = 0; i < 30 && !(px[0] > px[1] + 60); i++) { await page.waitForTimeout(100); px = await pixelAt(site); }
    assert.ok(px[0] > px[1] + 60 && diff(px, plain) > 60, `red where it struck (${px} against ${plain})`);
    await h.screenshot('conditions-radiation');
    // Not the day before; gone a year on.
    await h.setDate('1449');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.every((f: any) => f.drawn === 0));
    await h.setDate('1451');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.every((f: any) => f.drawn === 0));
    // A plume, carried east at 150 km a day: four days on it reaches 300 km east of where it began, not west.
    await h.setDate('1450');
    await page.getByTestId('field-shape').selectOption('plume');
    await page.getByTestId('field-radiusKm').fill('15');
    await page.getByTestId('field-windDeg').fill('90');
    await page.getByTestId('field-windKmPerDay').fill('150');
    const pa = await h.toPage(plumeAt);
    await page.mouse.click(pa[0], pa[1]);
    await h.saved();
    await h.setDate('5 January 1450');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.some((f: any) => f.drawn === 2));
    let ePx = await pixelAt(east);
    for (let i = 0; i < 30 && diff(ePx, plainEast) <= 25; i++) { await page.waitForTimeout(100); ePx = await pixelAt(east); }
    assert.ok(diff(ePx, plainEast) > 25, `the plume downwind (${ePx} against ${plainEast})`);
    assert.ok(diff(await pixelAt(west), plainEast) <= 12, `nothing upwind (${await pixelAt(west)})`);
    await h.screenshot('conditions-plume');
    // Hidden while working, still in the presentation (and exports).
    await page.getByTestId('menu-view').click(); await page.getByTestId('command-show').click();
    await page.getByTestId('show-dialog').waitFor();
    await page.getByTestId('show-working-fields').uncheck();
    await page.getByTestId('show-dialog').getByRole('button', { name: 'Close' }).last().click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.length === 0);
    await h.goto('shots');
    // (Run alone there is no shot yet to present it in: one is made, and taken back with the rest.)
    const shotMade = !(await page.evaluate(() => (window as any).__mapmaker.store.world.all('shot').length));
    if (shotMade) { await page.getByTestId('new-shot').click(); await h.saved(); }
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.length > 0);
    await page.getByTestId('studio-history').click();
    // Undone, step by step: the switch, the plume, the circle and the layer.
    assert.equal(await fields().then((f) => f.length), 0);
    for (let i = 0; i < (shotMade ? 5 : 4); i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'each change was one step');
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('layer').some((l: any) => l.kind === 'field')), false);
    await page.getByTestId('tool-select').click();
  });

  await h.step('Conditions spreading over the terrain: a fire in the West Siberian Plain advances day by day; undone', async () => {
    await page.getByTestId('studio-history').click();
    const site: LL = [75, 61];
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 3.5, rotation: 0, projection: 'equirectangular' }), site);
    await h.setDate('1450');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    assert.equal(await h.ownerAt(site, '1450'), null, 'nobody holds the place');
    const patch = () => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k) - 120, Math.round((p[1] - r.top) * k) - 120, 240, 240).data);
    }, site);
    const plain = await patch();
    const burnt = (px: number[]) => { let n = 0; for (let i = 0; i < px.length; i += 4) if (Math.max(Math.abs(px[i] - plain[i]), Math.abs(px[i + 1] - plain[i + 1]), Math.abs(px[i + 2] - plain[i + 2])) > 30) n++; return n; };
    await page.getByRole('button', { name: '+ Layer' }).click();
    await page.getByTestId('layer-kind-field').click();
    await page.getByTestId('new-layer-field-type').selectOption('fire');
    await page.getByTestId('create-layer').click();
    await page.getByTestId('field-options').waitFor();
    // (D13009: a new condition's usual look is its outline and name; these steps prove its colours.)
    await page.getByTestId('field-shown-as').selectOption('colours');
    assert.equal(await page.getByTestId('field-shape').inputValue(), 'spread', 'a fire spreads over the terrain to begin with');
    await page.getByTestId('field-radiusKm').fill('200');
    await page.getByTestId('field-timing').click();
    await page.getByTestId('field-grow').fill('8');
    await page.getByTestId('field-hold').fill('10');
    const at = await h.toPage(site);
    await page.mouse.click(at[0], at[1]);
    await h.saved();
    const on = async (date: string) => {
      await h.setDate(date);
      await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.some((f: any) => f.drawn > 0), null, { timeout: 30000 });
      await page.waitForTimeout(300);
      return burnt(await patch());
    };
    const early = await on('3 January 1450'), later = await on('7 January 1450');
    assert.ok(early > 50 && later > 1.5 * early, `the fire advances (${early} pixels burning on the 3rd, ${later} on the 7th)`);
    await h.screenshot('conditions-fire');
    for (let i = 0; i < 2; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'the fire and its layer, one step each');
    await page.getByTestId('tool-select').click();
  });

  // (A disaster as kept from before D13001 to D13005, when none had a ready-made look: planned with the look of then,
  // chosen as the tool chooses it. What the old drawing does is proven on such a one; what a new one does, with the tool.)
  const keptDisaster = (disaster: string, size: number, at: LL, look: Record<string, unknown>) => page.evaluate(({ disaster, size, at, look }) => {
    const m = (window as any).__mapmaker, s = m.store;
    s.execute((w: any) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster, size, windDeg: 60, at, t: s.time, seed: 41, look }));
    const th = (window as any).__disasterLooks.things(s.world).filter((x: any) => x.kind === disaster).at(-1);
    s.set({ selection: { kind: 'disaster', id: th.id }, multi: null });
    return th.id as string;
  }, { disaster, size, at, look });
  /** What the disasters' looks drew in a frame drawn now. */
  const looksDrawn = () => page.evaluate(async () => { (window as any).__mapmaker.store.notify(); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); return { ...(window as any).__disasterLooks.lastLooks }; }) as Promise<Record<string, number>>;
  const looksUntil = async (ok: (l: Record<string, number>) => boolean) => { let l = await looksDrawn(); for (let i = 0; i < 20 && !ok(l); i++) { await page.waitForTimeout(150); l = await looksDrawn(); } return l; };

  await h.step('Disasters: a meteor impact placed with one click as an event from the date viewed, its crater in the terrain and its blast, fires and dust; one undo takes it all back', async () => {
    await page.getByTestId('studio-history').click();
    const site: LL = [75, 61];
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 3, rotation: 0, projection: 'equirectangular' }), site);
    await h.setDate('1450');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const state = () => page.evaluate(() => {
      const s = (window as any).__mapmaker.store, space = s.world.get('map_space', s.spaceId);
      return { fields: s.world.all('layer').filter((l: any) => l.kind === 'field').map((l: any) => JSON.parse(l.style).field.type).sort(), craters: (JSON.parse(space.settings).sculpt ?? []).length, events: s.world.all('event').map((e: any) => e.name) };
    }) as Promise<{ fields: string[]; craters: number; events: string[] }>;
    const was = await state();
    const pixelAt = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, ll);
    // (Read beside the place, in the midst of the blast: at the place itself the tool shows its own mark.)
    const blast: LL = [site[0] + 4, site[1]];
    const plain = await pixelAt(blast);
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('meteor');
    await page.getByTestId('disaster-size').fill('2000');
    assert.match((await page.getByTestId('disaster-hint').textContent()) ?? '', /meteor impact \(2 km across\) as a new event from/);
    const at = await h.toPage(site);
    await page.mouse.click(at[0], at[1]);
    await h.saved();
    const now = await state();
    assert.ok(now.events.includes('Meteor impact (2 km across)'), 'an event named after it');
    assert.deepEqual(now.fields, ['damage', 'fire', 'shock', 'smoke', 'wave'], 'its blast, fires and dust, its shock waves (D366) and a tsunami not chosen, each on a layer of its kind');
    assert.equal(now.craters, was.craters + 1, 'its crater in the terrain');
    const journal = () => page.evaluate(() => (window as any).__mapmaker.store.journal) as Promise<{ undoLabel: string | null; redoLabel: string | null }>;
    assert.equal((await journal()).undoLabel, 'Meteor impact (2 km across)', 'one step, named after it');
    // The day after: its sign (a new one's look, D13004); then its conditions as colours, the ruined ground where it struck.
    await h.setDate('2 January 1450');
    assert.equal((await looksUntil((l) => l.symbols >= 1)).symbols, 1, 'its sign');
    await page.getByTestId('disaster-look-before').click();
    await h.saved();
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); });
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastFields.some((f: any) => f.drawn > 0));
    let px = await pixelAt(blast);
    for (let i = 0; i < 30 && Math.max(...px.map((v, k) => Math.abs(v - plain[k]))) <= 30; i++) { await page.waitForTimeout(100); px = await pixelAt(blast); }
    assert.ok(Math.max(...px.map((v, k) => Math.abs(v - plain[k]))) > 30, `the blast shows (${px} against ${plain})`);
    await h.screenshot('disaster-meteor');
    // One undo takes its other look back, one all of it.
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal((await state()).events.length, now.events.length, 'only its look taken back');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.deepEqual(await state(), was);
    assert.equal((await journal()).redoLabel, 'Meteor impact (2 km across)', 'undone in one step');
    assert.ok((await steps()) >= before);
    await page.getByTestId('tool-select').click();
  });

  await h.step('A disaster as one thing (D362, D363): placed with a look of its own, chosen at once; changed in Properties (size, wind, a condition hidden), a stage gone to, dragged by its mark to another place, chosen again by a click with Select, its event and back; removed and undone in one step each', async () => {
    await page.getByTestId('studio-history').click();
    const site: LL = [60, 55], site2: LL = [66, 58];
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0] + 3, lat: c[1] + 1, zoom: 3.4, rotation: 0, projection: 'equirectangular' }), site);
    await h.setDate('1450');
    const head = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await head();
    const thing = () => page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sel = s.selection;
      if (sel?.kind !== 'disaster') return null;
      const sources = s.world.all('feature').map((f: any) => JSON.parse(f.style || '{}')).filter((o: any) => o.disaster?.id === sel.id).sort((a: any, b: any) => a.disaster.part - b.disaster.part);
      const efs = s.world.all('effect').filter((e: any) => e.kind === 'shape').map((e: any) => JSON.parse(e.intent));
      const feats = s.world.all('feature').filter((f: any) => JSON.parse(f.style || '{}').disaster?.id === sel.id).map((f: any) => f.id);
      return { n: sources.length, tag: sources[0]?.disaster, shapes: sources.map((o: any) => o.source.shape), form: sources.map((o: any) => o.source.form), hidden: sources.map((o: any) => !!o.source.hidden), at: efs.find((i: any) => feats.includes(i.feature))?.parts[0] as LL | undefined };
    });
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('nuclear');
    await page.getByTestId('disaster-settings').click();
    assert.equal(await page.getByTestId('disaster-wind-kind').inputValue(), 'changing', 'fallout: a changing wind unless chosen');
    assert.equal(await page.getByTestId('disaster-ground').inputValue(), 'nature', 'each part where its nature puts it (D13005)');
    assert.equal(await page.getByTestId('disaster-place-look-symbol').getAttribute('aria-pressed'), 'true', 'a sign unless chosen (D13001)');
    await page.getByTestId('disaster-size').fill('500');
    const at = await h.toPage(site);
    await page.mouse.click(at[0], at[1]);
    await h.saved();
    // One thing, chosen at once: its panel in Properties.
    await page.getByTestId('disaster-panel').waitFor();
    let now = (await thing())!;
    assert.ok(now, 'chosen as a disaster');
    assert.deepEqual([now.n, now.tag.kind, now.tag.size, now.tag.look.wind, now.form], [12, 'nuclear', 500, 'changing', [...Array(10).fill(2), now.form[10], now.form[11]]], 'a strike in stages (D364): ten conditions (D365: its radiation in the air), and its streak of fallout and its haze (D13001)');
    assert.deepEqual([now.tag.look.appearance, now.hidden], ['symbol', Array(12).fill(true)], 'a sign: none of its conditions as colours');
    assert.equal((await looksUntil((l) => l.symbols >= 1)).symbols, 1, 'its sign on the map');
    assert.match((await page.getByTestId('disaster-where').textContent()) ?? '', /55\.00° N, 60\.00° E/);
    // Larger, a steady wind to the south (behind "More settings" where a look is named); its other look beside it, and back.
    await page.getByTestId('group-head-disaster:more').click();
    await page.getByTestId('disaster-sel-size').fill('2000');
    await page.getByTestId('disaster-sel-size').press('Enter');
    await page.getByTestId('disaster-sel-wind-kind').selectOption('steady');
    await page.getByTestId('disaster-look-realistic').click();
    await h.saved();
    now = (await thing())!;
    assert.deepEqual([now.tag.size, now.tag.look.wind, now.tag.look.appearance], [2000, 'steady', 'realistic']);
    assert.match((await page.getByTestId('disaster-panel').textContent()) ?? '', /Nuclear strike \(2 Mt\)/);
    await page.getByTestId('disaster-look-symbol').click();
    await h.saved();
    // A stage: the date viewed goes there (its fallout on the ground, off unless chosen, chosen here).
    await page.getByTestId('disaster-extra-fallout').check();
    await h.saved();
    assert.deepEqual((await thing())!.hidden.filter((x: boolean) => !x).length, 1, 'its fallout alone as a condition');
    const day0 = await page.evaluate(() => (window as any).__mapmaker.store.time.day as number);
    await page.getByTestId('disaster-sel-stage-0').click();
    await page.locator('.disaster-stage').filter({ hasText: /^Fallout on the ground goneafter/ }).click();
    assert.ok((await page.evaluate(() => (window as any).__mapmaker.store.time.day as number)) > day0 + 5, 'the date viewed is when its fallout is gone');
    await page.getByTestId('disaster-sel-stage-0').click();
    assert.match((await page.getByTestId('disaster-sel-age').textContent()) ?? '', /the strike's moment/);
    // Dragged by its mark to another place.
    const to = await h.toPage(site2);
    await page.mouse.move(at[0], at[1]); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(at[0] + ((to[0] - at[0]) * i) / 8, at[1] + ((to[1] - at[1]) * i) / 8);
    await page.mouse.up();
    await h.saved();
    now = (await thing())!;
    assert.ok(now.at && Math.abs(now.at[0] - site2[0]) < 0.3 && Math.abs(now.at[1] - site2[1]) < 0.3, `moved to where it was let go (${now.at})`);
    // With Select: a click elsewhere chooses the place; a click on it chooses the disaster again; its event and back.
    await page.getByTestId('tool-select').click();
    const away = await h.toPage([52, 50]);
    await page.mouse.click(away[0], away[1]);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.selection?.kind), 'point');
    // (With Select in hand the tool's options bar goes and the map moves up (flatcity-108): its mark found again.)
    const toSel = await h.toPage(site2);
    await page.mouse.click(toSel[0], toSel[1]);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.selection?.kind), 'disaster', 'chosen by a click on it');
    await page.getByTestId('disaster-sel-event').click();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.selection?.kind), 'event');
    await page.getByTestId('event-disaster').first().click();
    await page.getByTestId('disaster-panel').waitFor();
    await h.screenshot('disaster-one-thing');
    // Removed in one step: its conditions and its event; undone, all of it back.
    const counts = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return { tagged: s.world.all('feature').filter((f: any) => (f.style || '').includes('"disaster"')).length, events: s.world.all('event').length }; });
    const had = await counts();
    await page.getByTestId('disaster-sel-remove').click();
    await h.saved();
    assert.deepEqual(await counts(), { tagged: had.tagged - 12, events: had.events - 1 });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.deepEqual(await counts(), had);
    // Taken back step by step to where it began: the move, the fallout, the two looks, the wind, the size, the placing.
    for (let i = 0; i < 7; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.deepEqual(await counts(), { tagged: had.tagged - 12, events: had.events - 1 });
    assert.ok((await head()) >= before);
    // One kept from before, its conditions as colours: ten of them, one hidden and shown again.
    await keptDisaster('nuclear', 500, site, { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false });
    await page.getByTestId('disaster-panel').waitFor();
    now = (await thing())!;
    assert.deepEqual([now.n, now.form, now.tag.look.appearance], [10, Array(10).fill(2), undefined]);
    await page.getByTestId('disaster-sel-part-2').uncheck();
    await h.saved();
    assert.deepEqual((await thing())!.hidden, [false, false, true, false, false, false, false, false, false, true], 'one hidden');
    await page.getByTestId('disaster-sel-part-2').check();
    await h.saved();
    assert.deepEqual((await thing())!.hidden, [...Array(9).fill(false), true], 'shown again');
    await page.getByText('Fallout gone').click();
    assert.ok((await page.evaluate(() => (window as any).__mapmaker.store.time.day as number)) > day0 + 5, 'the date viewed is when its fallout is gone');
    await page.getByTestId('disaster-sel-stage-0').click();
    for (let i = 0; i < 3; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.deepEqual(await counts(), { tagged: had.tagged - 12, events: had.events - 1 });
    await page.getByTestId('tool-select').click();
  });

  await h.step('A nuclear strike in stages (D364): placed in the air, its flash, fireball, shock wave and cloud each drawn at its stage; burst on the ground, a crater; as map rings with a legend in the frame; undone', async () => {
    await page.getByTestId('studio-history').click();
    const site: LL = [62, 52];
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 7.5, rotation: 0, projection: 'equirectangular' }), site);
    await h.setDate('1450');
    const head = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await head();
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('nuclear');
    await page.getByTestId('disaster-yield-1000').click();
    assert.equal(await page.getByTestId('disaster-burst').inputValue(), 'air', 'in the air unless chosen');
    // The looks a new one can be placed with (D13001), its smoke and fallout only when chosen; realistic: its fireball playing.
    assert.equal(await page.getByTestId('disaster-place-look-symbol').getAttribute('aria-pressed'), 'true');
    assert.ok(!(await page.getByTestId('disaster-place-fallout').isChecked()), 'fallout only when chosen');
    await page.getByTestId('disaster-place-look-realistic').click();
    const at = await h.toPage(site);
    await page.mouse.click(at[0], at[1]);
    const l = await looksUntil((l) => l.realistic >= 1);
    assert.deepEqual([l.realistic, l.symbols], [1, 0], 'the strike seen from above, no sign');
    await h.saved();
    // (The strike, then the look new ones get, which the project keeps: D7007.)
    for (let i = 0; i < 2; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await head(), before);
    assert.equal(await page.getByTestId('disaster-place-look-symbol').getAttribute('aria-pressed'), 'true', 'a sign again');
    // One kept from before, drawn by its conditions.
    await keptDisaster('nuclear', 1000, site, { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false });
    await h.saved();
    await page.getByTestId('disaster-panel').waitFor();
    assert.equal(await page.getByTestId('disaster-sel-style').inputValue(), 'real');
    // Each stage drawn at its moment: the layer of its kind has a source in force and drawn.
    const drawnOf = (type: string) => page.evaluate(async (type) => {
      const s = (window as any).__mapmaker.store;
      s.notify();
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const layer = s.world.all('layer').find((l: any) => l.kind === 'field' && JSON.parse(l.style).field.type === type);
      return layer ? s.renderer.lastFields.find((f: any) => f.layer === layer.id)?.drawn ?? 0 : -1;
    }, type);
    for (const [stage, type] of [['Flash', 'flash'], ['Fireball', 'fireball'], ['Shock wave', 'shock'], ['Mushroom cloud', 'cloud']] as const) {
      await page.locator('.disaster-stage').filter({ hasText: new RegExp(`^${stage}after`) }).click();
      let n = await drawnOf(type);
      for (let i = 0; i < 20 && n < 1; i++) { await page.waitForTimeout(150); n = await drawnOf(type); }
      assert.ok(n >= 1, `${stage}: drawn at its stage (${n})`);
    }
    await h.screenshot('strike-cloud');
    // On the ground: a crater; as map rings: drawn with their legend.
    const craters = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).sculpt ?? []).filter((x: any) => x.tool === 'crater').length as number; });
    const had = await craters();
    await page.getByTestId('disaster-sel-burst').selectOption('ground');
    await h.saved();
    assert.equal(await craters(), had + 1, 'a crater');
    await page.getByTestId('disaster-sel-style').selectOption('rings');
    await h.saved();
    await page.getByTestId('disaster-sel-stage-0').click();
    const rings = async () => page.evaluate(async () => { const s = (window as any).__mapmaker.store; s.notify(); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); return s.renderer.lastRings as number; });
    let n = await rings();
    for (let i = 0; i < 20 && n < 1; i++) { await page.waitForTimeout(150); n = await rings(); }
    assert.equal(n, 1, 'its rings drawn');
    await h.screenshot('strike-rings');
    // Taken back step by step: the rings, the burst, the placing.
    for (let i = 0; i < 3; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await head(), before);
    assert.equal(await craters(), had);
    await page.getByTestId('tool-select').click();
  });

  await h.step('Radiation (D365): a nuclear accident placed like Chernobyl, its danger zones drawn with the warning sign, its contamination in tongues ten years on, its radiation in the air shown when chosen; undone', async () => {
    await page.getByTestId('studio-history').click();
    const site: LL = [64, 55];
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 4.3, rotation: 0, projection: 'equirectangular' }), site);
    await h.setDate('1450');
    const head = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await head();
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('accident');
    await page.getByTestId('disaster-release-5200').click();
    // (D13007: off unless chosen, as every other part of a ready-made look.)
    assert.ok(!(await page.getByTestId('disaster-zones').isChecked()), 'danger zones only when chosen');
    assert.ok(!(await page.getByTestId('disaster-air').isChecked()), 'the air only when chosen');
    const at = await h.toPage(site);
    // A new one, its danger zone chosen: its sign and the zone (D13004), ten years on too.
    await page.getByTestId('disaster-zones').check();
    await page.mouse.click(at[0], at[1]);
    await h.saved();
    const day0 = await page.evaluate(() => (window as any).__mapmaker.store.time.day as number);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setTime({ day: s.time.day + 3650, ms: s.time.ms }); });
    const l = await looksUntil((l) => l.symbols >= 1 && l.zones >= 1);
    assert.deepEqual([l.symbols, l.zones], [1, 1], 'its sign and its danger zone');
    await page.evaluate((day) => { const s = (window as any).__mapmaker.store; s.setTime({ day, ms: s.time.ms }); }, day0);
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await head(), before);
    // One placed with its conditions as colours.
    await page.getByTestId('disaster-place-look-conditions').click();
    await page.mouse.click(at[0], at[1]);
    await h.saved();
    await page.getByTestId('disaster-panel').waitFor();
    const frame = async () => page.evaluate(async () => { const s = (window as any).__mapmaker.store; s.notify(); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); const r = s.renderer; return { zones: r.lastZones as number, fields: r.lastFields as Array<{ layer: string; drawn: number }>, layers: s.world.all('layer').filter((l: any) => l.kind === 'field').map((l: any) => ({ id: l.id, type: JSON.parse(l.style).field.type })) }; });
    const drawn = (f: Awaited<ReturnType<typeof frame>>, type: string) => f.fields.find((x) => x.layer === f.layers.find((l: { id: string; type: string }) => l.type === type)?.id)?.drawn ?? 0;
    // Ten years on: its zones and its contamination.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setTime({ day: s.time.day + 3650, ms: s.time.ms }); });
    let f = await frame();
    for (let i = 0; i < 20 && (f.zones < 1 || drawn(f, 'radiation') < 1); i++) { await page.waitForTimeout(150); f = await frame(); }
    assert.equal(f.zones, 1, 'its danger zones');
    assert.ok(drawn(f, 'radiation') >= 3, `its three tongues of contamination (${drawn(f, 'radiation')})`);
    await h.screenshot('accident-ten-years');
    // Its radiation in the air, chosen, two days after.
    await page.getByTestId('disaster-sel-air').check();
    await h.saved();
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setTime({ day: s.time.day - 3648, ms: s.time.ms }); });
    f = await frame();
    for (let i = 0; i < 20 && drawn(f, 'airborne') < 1; i++) { await page.waitForTimeout(150); f = await frame(); }
    assert.ok(drawn(f, 'airborne') >= 1, 'its radiation in the air');
    await h.screenshot('accident-air');
    for (let i = 0; i < 2; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await head(), before);
    await page.getByTestId('disaster-place-look-symbol').click();
    await page.getByTestId('tool-select').click();
  });

  await h.step('Earthquakes and waves (D366): an earthquake placed with its fault running a chosen way and a tsunami; its shaking, its fault and aftershocks drawn; its tsunami at sea hours later; undone', async () => {
    await page.getByTestId('studio-history').click();
    const site: LL = [-30, 40];
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 2.4, rotation: 0, projection: 'equirectangular' }), site);
    await h.setDate('1450');
    const head = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await head();
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('earthquake');
    await page.getByTestId('disaster-size').fill('8.5');
    await page.getByTestId('disaster-fault').fill('30');
    await page.getByTestId('disaster-tsunami').check();
    const at = await h.toPage(site);
    // Its sign first (a new one's look, D13004); then its conditions as colours, which have the stages.
    await page.mouse.click(at[0], at[1]);
    await h.saved();
    assert.equal((await looksUntil((l) => l.symbols >= 1)).symbols, 1, 'its sign');
    await page.getByTestId('disaster-look-before').click();
    await h.saved();
    await page.getByTestId('disaster-panel').waitFor();
    const frame = async () => page.evaluate(async () => { const s = (window as any).__mapmaker.store; s.notify(); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); const r = s.renderer; return { faults: r.lastFaults as number, fields: r.lastFields as Array<{ layer: string; drawn: number }>, layers: s.world.all('layer').filter((l: any) => l.kind === 'field').map((l: any) => ({ id: l.id, type: JSON.parse(l.style).field.type })) }; });
    const drawn = (f: Awaited<ReturnType<typeof frame>>, type: string) => f.fields.find((x) => x.layer === f.layers.find((l: { id: string; type: string }) => l.type === type)?.id)?.drawn ?? 0;
    await page.locator('.disaster-stage').filter({ hasText: /^Shakingafter/ }).click();
    let f = await frame();
    for (let i = 0; i < 20 && (f.faults < 1 || drawn(f, 'shaking') < 1); i++) { await page.waitForTimeout(150); f = await frame(); }
    assert.equal(f.faults, 1, 'its fault');
    assert.ok(drawn(f, 'shaking') >= 1, 'its shaking');
    await page.locator('.disaster-stage').filter({ hasText: /^Tsunamiafter/ }).click();
    f = await frame();
    for (let i = 0; i < 20 && drawn(f, 'wave') < 1; i++) { await page.waitForTimeout(150); f = await frame(); }
    assert.ok(drawn(f, 'wave') >= 1, 'its tsunami');
    await h.screenshot('quake-tsunami');
    for (let i = 0; i < 2; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await head(), before);
    await page.getByTestId('tool-select').click();
  });

  await h.step('Looks of disasters (D13001 to D13006): a look changed for one strike, for all, one undo each; an attack brushed as one thing; one kept from before given the new look by its button; a drought kept to the land, by its conditions and by its sign', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 22, lat: 50, zoom: 5, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1450');
    const head = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await head();
    const things = () => page.evaluate(() => (window as any).__disasterLooks.things((window as any).__mapmaker.store.world).map((t: any) => ({ id: t.id, lon: t.at[0], n: t.set?.count ?? 1, look: t.look?.appearance ?? null, shown: t.parts.filter((q: any) => !q.source.hidden).length }))) as Promise<Array<{ id: string; lon: number; n: number; look: string | null; shown: number }>>;
    // (Those made here, the single ones from west to east, then the brushed.)
    const old = new Set((await things()).map((t) => t.id)), mine = async () => (await things()).filter((t) => !old.has(t.id)).sort((a, b) => a.n - b.n || a.lon - b.lon);
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('nuclear');
    for (const ll of [[18, 50], [22, 52], [26, 50]] as LL[]) { const p = await h.toPage(ll); await page.mouse.click(p[0], p[1]); await h.saved(); }
    // One: the last placed, chosen.
    await page.getByTestId('disaster-look-realistic').click();
    await h.saved();
    assert.deepEqual((await mine()).map((t) => t.look), ['symbol', 'symbol', 'realistic']);
    let l = await looksUntil((x) => x.realistic === 1 && x.symbols === 2);
    assert.deepEqual([l.realistic, l.symbols], [1, 2], 'drawn so');
    // All, in two presses; one undo for them all, one for the one.
    await page.getByTestId('disaster-scope-all').click();
    await page.getByTestId('disaster-look-rings').click();
    await h.saved();
    assert.deepEqual((await mine()).map((t) => t.look), ['rings', 'rings', 'rings']);
    await page.getByTestId('undo').click(); await h.saved();
    assert.deepEqual((await mine()).map((t) => t.look), ['symbol', 'symbol', 'realistic'], 'one undo for all');
    await page.getByTestId('undo').click(); await h.saved();
    assert.deepEqual((await mine()).map((t) => t.look), ['symbol', 'symbol', 'symbol']);
    // Two hundred brushed: one thing, chosen by a press on one of them, changed and removed as one.
    await page.getByTestId('disaster-place').selectOption('many');
    for (const [id, v] of [['disaster-count', '200'], ['disaster-brush-km', '120'], ['disaster-least', '20'], ['disaster-most', '1000'], ['disaster-over', '0']] as const) await page.getByTestId(id).fill(v);
    const a = await h.toPage([17, 47.5]), b = await h.toPage([27, 47.5]);
    await page.mouse.move(a[0], a[1]); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(a[0] + ((b[0] - a[0]) * i) / 8, a[1]);
    await page.mouse.up();
    await h.saved();
    assert.deepEqual((await mine()).map((t) => [t.n, t.look]), [[1, 'symbol'], [1, 'symbol'], [1, 'symbol'], [200, 'symbol']], 'one thing with one look');
    await page.getByTestId('disaster-panel').waitFor();
    await page.getByTestId('disaster-look-realistic').click();
    await h.saved();
    l = await looksUntil((x) => x.realistic >= 200);
    assert.deepEqual([l.realistic, l.symbols], [200, 3], 'the two hundred changed as one, the others as they were');
    await h.screenshot('looks-brushed');
    await page.getByTestId('disaster-sel-remove').click();
    await h.saved();
    assert.equal((await mine()).length, 3, 'removed as one');
    await page.getByTestId('disaster-place').selectOption('one');
    // One kept from before: as before, by nine of its conditions (its smoke and fallout among them), until its button is pressed; then a new one's look, none of them shown.
    await keptDisaster('nuclear', 300, [22, 48.5], { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false });
    await h.saved();
    assert.deepEqual((await mine()).filter((t) => t.look === null).map((t) => t.shown), [9], 'no look named, its conditions shown');
    assert.equal(await page.getByTestId('disaster-look-before').getAttribute('aria-pressed'), 'true', 'as before');
    await page.getByTestId('disaster-look-new').click();
    await h.saved();
    assert.deepEqual((await mine()).map((t) => [t.look, t.shown]), Array(4).fill(['symbol', 0]), 'the new look, its smoke and fallout off');
    // A drought over Valencia: the land coloured, the sea not, by its conditions; and its sign's tint likewise.
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 0.3, lat: 39.4, zoom: 6, rotation: 0, projection: 'equirectangular' }));
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('drought');
    await page.getByTestId('disaster-size').fill('300');
    await page.getByTestId('disaster-place-look-conditions').click();
    const LAND: LL[] = [[-1.4, 39.7], [-1.2, 38.9]], SEA: LL[] = [[0.6, 39.3], [0.8, 39.9]];
    const seen = (ll: LL) => page.evaluate(([lon, lat]) => { const p = (window as any).__mapmaker.lonLatToPage(lon, lat), c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width; return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3); }, ll);
    const all = async () => { const out: number[][] = []; for (const ll of [...LAND, ...SEA]) out.push(await seen(ll)); return out; };
    await h.setDate('1451');
    await page.waitForTimeout(800);
    const plain = await all(), off = (now: number[][]) => now.map((px, i) => Math.max(...px.map((v, k) => Math.abs(v - plain[i][k]))));
    await h.setDate('1450');
    const p = await h.toPage([-1, 39.4]);
    await page.mouse.click(p[0], p[1]);
    await h.saved();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.setDate('1451');
    let d = off(await all());
    for (let i = 0; i < 30 && Math.min(d[0], d[1]) < 12; i++) { await page.waitForTimeout(150); d = off(await all()); }
    assert.ok(Math.min(d[0], d[1]) >= 12, `the land coloured (${d})`);
    assert.ok(Math.max(d[2], d[3]) <= 3, `the sea as it was (${d})`);
    await h.screenshot('drought-on-land');
    await page.getByTestId('disaster-place-look-symbol').click();
    // All taken back.
    await page.getByTestId('tool-select').click();
    for (let i = 0; i < 12 && (await head()) !== before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await head(), before);
    assert.equal((await mine()).length, 0);
  });

  await h.step('Disasters as seen from above (D13007): every other kind placed with the Realistic look, by the tool\'s own row; what plays and what follows the days; a part switched off and a colour chosen, one undo each; a flood played; fires brushed as one thing', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 22, lat: 49, zoom: 5, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1450');
    const head = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await head();
    const things = () => page.evaluate(() => [...(window as any).__disasterLooks.things((window as any).__mapmaker.store.world)].map((t: any) => ({ id: t.id, kind: t.kind, n: t.set?.count ?? 1, look: t.look?.appearance ?? null, style: t.look?.style ?? null, shown: t.parts.filter((q: any) => !q.source.hidden).map((q: any) => q.source.dress ?? q.type).sort() }))) as Promise<Array<{ id: string; kind: string; n: number; look: string | null; style: any; shown: string[] }>>;
    const old = new Set((await things()).map((t) => t.id)), mine = async () => (await things()).filter((t) => !old.has(t.id)), of = async (kind: string) => (await mine()).find((t) => t.kind === kind)!;
    // One of each, on land, the look chosen once in the tool's row.
    await page.getByTestId('tool-disaster').click();
    const PLACES: Array<[string, LL, string[]]> = [
      ['earthquake', [18.2, 52], []], ['volcano', [20.6, 52], ['ash', 'crust', 'lava']], ['meteor', [23, 52], []], ['accident', [25.6, 52], []],
      ['flood', [18.2, 48], ['mud', 'water']], ['wildfire', [21, 48.5], ['burnt', 'fire']], ['drought', [25, 47.8], ['dry']],
    ];
    for (const [kind, ll] of PLACES) {
      await page.getByTestId('disaster-kind').selectOption(kind);
      await page.getByTestId('disaster-place-look-realistic').click();
      const p = await h.toPage(ll);
      await page.mouse.click(p[0], p[1]);
      await h.saved();
    }
    assert.deepEqual((await mine()).map((t) => [t.kind, t.look, t.shown]).sort(), PLACES.map(([k, , shown]) => [k, 'realistic', shown]).sort());
    // A strike keeps its own choice in the tool; a bombardment is not offered on a round map.
    const l = await looksUntil((x) => x.realistic >= 4);
    assert.ok(l.realistic >= 4, `drawn as seen from above (${l.realistic})`);
    await h.screenshot('looks-from-above');
    // The eruption chosen: its lava switched off (with the rock it cools to), its ash cloud in a colour of its own; one undo each.
    await page.getByTestId('tool-select').click();
    const v = await h.toPage([20.6, 52]);
    await page.mouse.click(v[0], v[1]);
    await page.getByTestId('disaster-panel').waitFor();
    if (!(await page.getByTestId('disaster-more-part-lava').count())) await page.getByTestId('disaster-look-more').click();
    await page.getByTestId('disaster-more-part-lava').click();
    await h.saved();
    assert.deepEqual((await of('volcano')).shown, ['ash']);
    assert.deepEqual((await of('volcano')).style, { parts: { lava: 0 } });
    await page.getByTestId('undo').click(); await h.saved();
    assert.deepEqual([(await of('volcano')).shown, (await of('volcano')).style], [['ash', 'crust', 'lava'], null]);
    // The flood chosen and played: its first days, its full extent, and the date viewed again.
    const f = await h.toPage([18.2, 48]);
    await page.mouse.click(f[0], f[1]);
    await page.waitForFunction((id) => (window as any).__mapmaker.store.selection?.id === id || document.querySelector('[data-testid=disaster-panel]')?.textContent?.includes('lood'), (await of('flood')).id);
    // (What was placed plays too, some seconds: the flood's own play is asked for when all stands still.)
    await page.waitForFunction(() => !(window as any).__disasterLooks.looksPlaying(), null, { timeout: 30000 });
    await page.getByTestId('disaster-look-play').click();
    assert.ok(await page.evaluate(() => (window as any).__disasterLooks.looksPlaying()), 'it plays');
    // Its Symbol tried by one press, and back by one undo.
    await page.getByTestId('disaster-look-symbol').click();
    await h.saved();
    assert.deepEqual([(await of('flood')).look, (await of('flood')).shown], ['symbol', ['flood']]);
    await page.getByTestId('undo').click(); await h.saved();
    assert.deepEqual([(await of('flood')).look, (await of('flood')).shown], ['realistic', ['mud', 'water']]);
    // Sixty fires brushed: one thing with the look, their edges and burnt land in the same places.
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('wildfire');
    await page.getByTestId('disaster-place').selectOption('many');
    for (const [id, x] of [['disaster-count', '60'], ['disaster-brush-km', '150'], ['disaster-least', '10'], ['disaster-most', '40'], ['disaster-over', '0']] as const) await page.getByTestId(id).fill(x);
    const a = await h.toPage([18, 45.9]), b = await h.toPage([25.5, 45.9]);
    await page.mouse.move(a[0], a[1]); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(a[0] + ((b[0] - a[0]) * i) / 8, a[1]);
    await page.mouse.up();
    await h.saved();
    const set = (await mine()).filter((t) => t.n > 1);
    assert.deepEqual(set.map((t) => [t.kind, t.n, t.look, t.shown]), [['wildfire', 60, 'realistic', ['burnt', 'fire']]]);
    await h.setDate('1451');
    await h.screenshot('looks-from-above-later');
    // All taken back; the tool as it was.
    await page.getByTestId('disaster-place').selectOption('one');
    await page.getByTestId('disaster-place-look-symbol').click();
    await page.getByTestId('tool-select').click();
    for (let i = 0; i < 14 && (await head()) !== before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await head(), before);
    assert.equal((await mine()).length, 0);
  });

  await h.step('Disasters, the rest of their looks (D13009, D13010): missiles by their row, one, the kept one by its button, all at once, one drawn by hand launched to end in a strike; a condition placed with the tool lives its first days, its panel, its name, a look of one\'s own saved and given; a strike taken out of an attack; a look changed while the globe is open, drawn there', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 21.5, lat: 45, zoom: 5, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1450');
    /** Run in the app with its store (s), commands (C) and the area's hooks (U, L). */
    const run = <T>(body: string) => page.evaluate(`(() => { const m = window.__mapmaker, s = m.store, C = m.bench.commands, U = window.__disasterUi, L = window.__disasterLooks; const at = (d) => { const ms = s.time.ms + Math.round(d * 86400000), k = Math.floor(ms / 86400000); return { day: s.time.day + k, ms: ms - k * 86400000 }; }; ${body} })()`) as Promise<T>;
    const head = () => run<number>('return s.journal.head');
    const before = await head();
    const count = () => run<number>('return U.conditionsOn(s.world, s.spaceId).length + U.missilesOn(s.world, s.spaceId).length + L.things(s.world).length');
    const had = await count(), old = new Set(await run<string[]>('return L.things(s.world).map((t) => t.id)'));
    const settle = async () => { await page.waitForFunction(() => !(window as any).__mapmaker.store.stepping); await h.saved(); };
    // ---- Missiles: two with a ready-made look, one kept from before the looks; seen mid-flight.
    await run(`s.execute((w) => C.missileSalvo(w, { spaceId: s.spaceId, name: 'Salvo', launch: at(0), arrive: at(0.02), flights: [{ from: [15, 43], to: [27, 47] }, { from: [16, 42], to: [28, 44] }], look: 'symbol' }));
      s.execute((w) => C.missileSalvo(w, { spaceId: s.spaceId, name: 'Kept', launch: at(0), arrive: at(0.02), flights: [{ from: [17, 48], to: [25, 41] }] }));
      s.setTime(at(0.012));`);
    const missiles = () => run<Array<string | null>>('return U.missilesOn(s.world, s.spaceId).map((x) => x.look)');
    assert.deepEqual(await missiles(), ['symbol', 'symbol', null]);
    await run('s.set({ selection: { kind: "feature", id: U.missilesOn(s.world, s.spaceId)[0].id }, multi: null })');
    await page.getByTestId('missile-looks').waitFor();
    await page.getByTestId('missile-look-realistic').click(); await settle();
    assert.deepEqual(await missiles(), ['realistic', 'symbol', null], 'this one alone');
    await page.getByTestId('missile-look-all-new').click(); await settle();
    assert.deepEqual(await missiles(), ['realistic', 'symbol', 'symbol'], 'the kept one by its button');
    await page.getByTestId('missile-scope-all').click();
    await page.getByTestId('missile-look-realistic').click(); await settle();
    assert.deepEqual(await missiles(), ['realistic', 'realistic', 'realistic'], 'all of the map at once');
    await h.screenshot('looks-missiles');
    await page.getByTestId('undo').click(); await settle();
    assert.deepEqual(await missiles(), ['realistic', 'symbol', 'symbol'], 'one undo');
    // ---- A missile drawn by hand (a line set to "A missile") has no flight and is never seen: its row says so and
    // launches it from the date viewed, to end in a strike; one undo brings the drawn line back (D13010).
    const drawnId = await run<string>(`const layer = s.execute((w) => C.createLayer(w, s.spaceId, 'By hand', 'line'));
      return s.execute((w) => C.createFeature(w, { layerId: layer, name: 'Drawn', parts: [[[14, 46], [20, 47], [26, 46]]], mode: { kind: 'change', t: at(0) }, style: { look: 'missile', missile: 'symbol' } }));`);
    await settle();
    assert.equal((await missiles()).length, 4);
    const strikesNow = () => run<number>('return L.things(s.world).filter((t) => t.kind === "nuclear").length');
    const struck = await strikesNow();
    await run(`s.set({ selection: { kind: "feature", id: ${JSON.stringify(drawnId)} }, multi: null })`);
    await page.getByTestId('missile-scope-one').click().catch(() => undefined);
    await page.getByTestId('missile-grounded').waitFor();
    await page.getByTestId('missile-launch-ends').selectOption('nuclear');
    await page.getByTestId('missile-launch-now').click(); await settle();
    assert.equal(await run<boolean>(`return !!s.world.get('feature', ${JSON.stringify(drawnId)})`), false, 'the drawn line gave way to its flight');
    assert.equal((await missiles()).length, 4, 'a missile for a missile');
    assert.equal(await strikesNow(), struck + 1, 'a strike where it lands');
    assert.equal(await page.getByTestId('missile-grounded').count(), 0, 'it flies now');
    await page.getByTestId('undo').click(); await settle();
    assert.equal(await run<boolean>(`return !!s.world.get('feature', ${JSON.stringify(drawnId)})`), true, 'one undo: the drawn line back');
    assert.equal(await strikesNow(), struck);
    await page.getByTestId('undo').click(); await settle();
    await page.getByTestId('undo').click(); await settle();
    assert.equal((await missiles()).length, 3);
    // ---- A condition placed with the Conditions tool: it lives its first days on the screen, not its name alone.
    await run(`const id = s.execute((w) => C.createFieldLayer(w, s.spaceId, '', 'radiation')); s.set({ fieldLayerId: id, fieldSource: {}, tool: 'field', selection: null, multi: null });`);
    await page.getByTestId('field-shown-as').waitFor();
    const c1 = await h.toPage([18.5, 45]), c2 = await h.toPage([24.5, 45]);
    await page.mouse.click(c1[0], c1[1]); await settle();
    await page.waitForFunction(() => (window as any).__disasterLooks.looksPlaying(), null, { timeout: 5000 });
    await page.mouse.click(c2[0], c2[1]); await settle();
    const conditions = () => run<Array<{ outline: boolean; label: boolean }>>('return U.conditionsOn(s.world, s.spaceId).map((c) => ({ outline: !!c.source.outline, label: !!c.source.label }))');
    assert.equal((await conditions()).length, 2);
    // Pressed on the map: its panel; its other look in one press, one undo; its outline and its name.
    await page.getByTestId('tool-select').click();
    await page.mouse.click(c1[0], c1[1]);
    await page.getByTestId('condition-panel').waitFor();
    const other = (await page.getByTestId('condition-look-outline').getAttribute('aria-pressed')) === 'true' ? 'colours' : 'outline';
    await page.getByTestId(`condition-look-${other}`).click(); await settle();
    assert.equal((await conditions())[0].outline, other === 'outline');
    await page.getByTestId('undo').click(); await settle();
    assert.equal((await conditions())[0].outline, other !== 'outline', 'one undo');
    await page.getByTestId('condition-look-outline').click(); await settle();
    await page.getByTestId('condition-name-shown').check(); await settle();
    assert.deepEqual((await conditions())[0], { outline: true, label: true });
    // A look of one's own saved from it, and given to the other with one press.
    await page.getByTestId('condition-look-colours').click(); await settle();
    await page.getByTestId('own-look-save').click();
    await page.locator('.modal input').last().fill('Fallout in colours'); await page.getByTestId('ask-ok').click(); await settle();
    assert.equal(await page.getByTestId('own-look').count(), 1);
    await page.getByTestId('condition-look-outline').click(); await settle();
    await page.mouse.click(c2[0], c2[1]);
    await page.waitForFunction(() => (window as any).__mapmaker.store.selection?.id === (window as any).__disasterUi.conditionsOn((window as any).__mapmaker.store.world, (window as any).__mapmaker.store.spaceId)[1].id);
    assert.equal((await conditions())[1].outline, true);
    await page.getByTestId('own-look').first().click(); await settle();
    assert.deepEqual(await conditions(), [{ outline: true, label: true }, { outline: false, label: true }], 'the look of one\'s own given to the other');
    await h.screenshot('looks-conditions-own');
    // ---- One strike taken out of a brushed attack with Alt+click: one of its own, chosen; the rest stay together.
    const set = await run<{ id: string; lon: number; lat: number }>(`s.execute((w) => C.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 3000, windDeg: 60, path: [[5, 50], [12, 52]], widthKm: 250, count: 30, spreadDays: 0, t: at(1), seed: 5, look: { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false, appearance: 'symbol' } }));
      const th = L.things(s.world).find((t) => t.set), st = L.strikes(th); s.set({ selection: null, multi: null }); s.setTime(at(3));
      s.setCamera({ lon: st.lon[4], lat: st.lat[4], zoom: 6, rotation: 0, projection: 'equirectangular' });
      return { id: th.id, lon: st.lon[4], lat: st.lat[4] };`);
    await settle();
    const strikes = async () => (await run<Array<{ id: string; n: number; look: string | null }>>('return L.things(s.world).filter((t) => t.kind === "nuclear").map((t) => ({ id: t.id, n: t.set?.count ?? 1, look: t.look?.appearance ?? null }))')).filter((t) => !old.has(t.id));
    assert.deepEqual((await strikes()).map((t) => t.n), [30]);
    const sp = await h.toPage([set.lon, set.lat]);
    await page.keyboard.down('Alt'); await page.mouse.click(sp[0], sp[1]); await page.keyboard.up('Alt'); await settle();
    assert.deepEqual((await strikes()).map((t) => t.n).sort((a, b) => a - b), [1, 29]);
    const taken = (await strikes()).find((t) => t.n === 1)!;
    assert.deepEqual(await run('return [s.selection?.kind, s.selection?.id]'), ['disaster', taken.id], 'the one taken out is chosen');
    // ---- The globe opened; the attack's look changed there: the globe's picture of the map is drawn again with it.
    await run('s.set({ selection: null, multi: null }); s.chooseView("globe");');
    const globe = () => page.evaluate(() => { const g = (window as any).__disasterGlobe; return { pictures: g.pictures as number, symbols: g.last.symbols as number, realistic: g.last.realistic as number }; });
    await page.waitForFunction(() => (window as any).__disasterGlobe.pictures > 0 && (window as any).__disasterGlobe.last.symbols >= 2, null, { timeout: 180000 });
    const g0 = await globe();
    assert.equal(g0.realistic, 0);
    await run(`s.execute((w) => C.setDisasterLooks(w, ${JSON.stringify((await strikes()).map((t) => t.id))}, { appearance: 'realistic' }))`);
    await page.waitForFunction((n) => (window as any).__disasterGlobe.pictures > n && (window as any).__disasterGlobe.last.realistic >= 2, g0.pictures, { timeout: 180000 });
    assert.ok((await globe()).symbols <= g0.symbols - 2, 'their signs are gone from the globe');
    await h.screenshot('looks-on-the-globe');
    await run('s.leaveGlobe()');
    // All taken back.
    await page.getByTestId('studio-history').click();
    for (let i = 0; i < 30 && (await head()) !== before; i++) { await page.getByTestId('undo').click(); await settle(); }
    assert.equal(await head(), before);
    assert.equal(await count(), had);
    await page.getByTestId('tool-select').click();
  });

  await h.step('Famous disasters (D367): Hiroshima chosen and placed where and when it happened, the date and the map taken there; undone', async () => {
    await page.getByTestId('studio-history').click();
    const head = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await head();
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-preset').selectOption('hiroshima');
    assert.equal(await page.getByTestId('disaster-kind').inputValue(), 'nuclear');
    assert.equal(await page.getByTestId('disaster-size').inputValue(), '15');
    await page.getByTestId('disaster-preset-place').click();
    await h.saved();
    const got = await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; return { sel: s.selection?.kind, year: m.bench.gregorian.toCivil(s.time).year, lon: s.camera.lon, lat: s.camera.lat }; });
    assert.deepEqual([got.sel, got.year], ['disaster', 1945]);
    assert.ok(Math.abs(got.lon - 132.46) < 0.01 && Math.abs(got.lat - 34.4) < 0.01, `the map taken there (${got.lon}, ${got.lat})`);
    await page.getByTestId('disaster-panel').waitFor();
    assert.match((await page.getByTestId('disaster-panel').textContent()) ?? '', /Nuclear strike \(15 kt\)/);
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await head(), before);
    await page.getByTestId('tool-select').click();
  });

  await h.step('A heatmap worked out from the battles; three thousand strikes drawn in a 4K export frame and in the working view; undone', async () => {
    await page.getByTestId('studio-history').click();
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    // The layer of battles (points) and a date when it has some.
    const found = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const layer = s.world.all('layer').find((l: any) => l.kind === 'point' && l.space_id === s.spaceId);
      if (!layer) return null;
      for (const y of [1450, 1500, 1600, 1700, 1800, 1850, 1900, 1950, 2000, 1400]) {
        const pts = s.engine.featuresAt(layer.id, m.bench.gregorian.fromCivil({ year: y }));
        if (pts.length) return { layer: layer.id as string, name: layer.name as string, year: y, n: pts.length as number, at: pts[0].parts[0] as LL };
      }
      return null;
    });
    assert.ok(found, 'a layer of points with points in it');
    await h.setDate(String(found.year));
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 2, rotation: 0, projection: 'equirectangular' }), found.at);
    // A patch of the map around the battle, 41 pixels square. (Not one pixel: the claim drawn there
    // earlier is striped over everything under it, and where its stripes fall depends on the layout.)
    const patchAt = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k) - 20, Math.round((p[1] - r.top) * k) - 20, 41, 41).data);
    }, ll);
    /** The share of the patch's pixels changed by more than 20 in a colour. */
    const changed = (a: number[], b: number[]) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 20) n++;
      return n / (a.length / 4);
    };
    await page.waitForTimeout(300);
    const plain = await patchAt(found.at);
    const before = await steps();
    await page.getByRole('button', { name: '+ Layer' }).click();
    await page.getByTestId('layer-kind-field').click();
    await page.getByTestId('new-layer-field-type').selectOption('heat');
    await page.getByTestId('new-layer-name').fill('Where the battles were');
    await page.getByTestId('create-layer').click();
    await page.getByTestId('field-from').selectOption(found.layer);
    await page.getByTestId('field-kernel').fill('500');
    await page.waitForFunction((from) => (window as any).__mapmaker.store.world.all('layer').some((l: any) => l.kind === 'field' && JSON.parse(l.style).field.from === from && JSON.parse(l.style).field.kernelKm === 500), found.layer);
    await page.waitForFunction((n) => (window as any).__mapmaker.store.renderer.lastFields.some((f: any) => f.sources === n && f.drawn >= n), found.n);
    let share = changed(await patchAt(found.at), plain);
    for (let i = 0; i < 30 && share < 0.3; i++) { await page.waitForTimeout(100); share = changed(await patchAt(found.at), plain); }
    assert.ok(share >= 0.3, `warm where the battles were (${Math.round(share * 100)}% of the pixels around the battle changed)`);
    await h.screenshot('heatmap-from-points');
    // Stress: three thousand strikes in one step, then a 4K export frame of the conditions alone, and the working view.
    const r = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const layer = s.execute((w: any) => B.commands.createFieldLayer(w, s.spaceId, 'Strikes', 'radiation'));
      let seed = 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const sources = Array.from({ length: 3000 }, (_, i) => ({ name: `Strike ${i}`, at: [-10 + 150 * rnd(), 20 + 45 * rnd()], source: { shape: 'circle', radiusKm: 10 + 40 * rnd(), noise: 0.4, seed: i + 1 } }));
      const t0 = performance.now();
      s.execute((w: any) => B.commands.addFieldSources(w, { layerId: layer, sources, mode: { kind: 'change', t: s.time } }));
      const added = performance.now() - t0;
      const start = { day: s.time.day + 1, ms: 0 };
      const shot = B.defaultShot(s.spaceId, { lon: 60, lat: 45, zoom: 1.6, rotation: 0, projection: 'equirectangular' }, start, { day: start.day + 1, ms: 0 }, 24, 1);
      const def = B.PASS_DEFS.find((d: any) => d.name === 'fields');
      const canvas = document.createElement('canvas');
      canvas.width = 3840; canvas.height = 2160;
      const ctx = canvas.getContext('2d')!;
      const renderer = new B.MapRenderer();
      renderer.quality = { ...B.EXPORT_QUALITY };
      const t1 = performance.now();
      B.renderFrame(ctx, renderer, s.world, s.engine, shot, 0, def, 3840, 2160, null, null);
      const frameMs = performance.now() - t1;
      const data = ctx.getImageData(0, 0, 3840, 2160).data;
      let coloured = 0;
      for (let i = 3; i < data.length; i += 4 * 16) if (data[i] > 20) coloured++;
      const drawn = renderer.lastFields.find((f: any) => f.layer === layer);
      // The working view, the day after.
      s.setTime(start);
      await new Promise((res) => setTimeout(res, 400));
      const t2 = performance.now();
      s.notify();
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const viewMs = performance.now() - t2;
      return { added, frameMs, coloured: coloured / (data.length / 64), sources: drawn?.sources, rects: drawn?.drawn, view: s.renderer.lastFields.find((f: any) => f.layer === layer)?.sources, viewMs };
    });
    console.log(`  3000 strikes: added in ${Math.round(r.added)} ms; a 4K frame of them in ${Math.round(r.frameMs)} ms (${(r.coloured * 100).toFixed(0)}% coloured); the working view in ${Math.round(r.viewMs)} ms`);
    assert.equal(r.sources, 3000, 'every strike in force');
    assert.ok(r.rects > 1500 && r.coloured > 0.02, `drawn: those in the frame's view (${r.rects} rectangles, ${(r.coloured * 100).toFixed(1)}% of the frame)`);
    assert.equal(r.view, 3000, 'and in the working view');
    assert.ok(r.frameMs < 60000, `a 4K frame in reasonable time (${Math.round(r.frameMs)} ms)`);
    await h.screenshot('strikes-3000');
    // Undone: the strikes, their layer, the heatmap's settings and its layer.
    for (let i = 0; i < 5; i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('layer').some((l: any) => l.kind === 'field')), false, 'no conditions left');
    assert.ok((await steps()) >= before);
    await page.getByTestId('tool-select').click();
  });

  await h.step('Routes: a line drawn as a campaign arrow, broad along its path, chevrons flowing along it as a shot plays and still while world-building; undone', async () => {
    await page.getByTestId('studio-history').click();
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const at: LL = [15, 46];
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 2.5, rotation: 0, projection: 'equirectangular' }), at);
    /** The pixels of the map in a column across the line (61 tall) at a place along it. */
    const column = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k) - 30, 1, 61).data);
    }, ll);
    const changedIn = (a: number[], b: number[]) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 40) n++; return n; };
    await page.waitForTimeout(300);
    const plain = await column([13, 46]), plainTail = await column([4, 46]);
    // A layer of lines and a straight line west to east from the date viewed (as the Lines tool makes them), in cyan.
    const made = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const layer = s.execute((w: any) => B.commands.createLayer(w, s.spaceId, 'Campaigns', 'line'));
      const id = s.execute((w: any) => B.commands.createFeature(w, { layerId: layer, name: 'Drive to the east', parts: [[[3, 46], [27, 46]]], mode: { kind: 'change', t: s.time }, style: { color: '#00e5ff' } }));
      return { layer: layer as string, id: id as string };
    });
    let asLine = 0;
    for (let i = 0; i < 30 && (asLine = changedIn(await column([13, 46]), plain)) < 1; i++) await page.waitForTimeout(100);
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'feature', id } }), made.id);
    await page.getByTestId('feature-panel').waitFor();
    // Drawn as a campaign arrow 40 wide, with chevrons flowing along it.
    await page.getByTestId('dock-tab-looks').click(); // (a feature's look in Looks, D537)
    await page.getByTestId('part-line').click(); // (D7001: one part at a time)
    await page.getByTestId('feature-look').selectOption('arrow');
    await page.getByTestId('feature-width').fill('40');
    await page.getByTestId('feature-width').press('Enter');
    await page.getByTestId('part-ends').click(); // (D7001: one part at a time)
    await page.getByTestId('feature-flow').selectOption('chevrons');
    await page.getByTestId('feature-flow-speed').fill('120');
    await page.getByTestId('feature-flow-speed').press('Enter');
    await page.getByTestId('dock-tab-properties').click();
    await page.waitForFunction((id) => { const st = JSON.parse((window as any).__mapmaker.store.world.get('feature', id).style); return st.look === 'arrow' && st.width === 40 && st.flow === 'chevrons' && st.flowSpeed === 120; }, made.id);
    let asArrow = 0;
    for (let i = 0; i < 30 && (asArrow = changedIn(await column([13, 46]), plain)) < 10; i++) await page.waitForTimeout(100);
    assert.ok(asLine >= 1 && asLine <= 6, `a line is thin (${asLine} pixels across)`);
    assert.ok(asArrow >= 10 && asArrow >= 3 * asLine, `the arrow is broad along its path (${asArrow} pixels across, the line ${asLine})`);
    // Narrower near its tail than near its head; its head beyond its body.
    const nearTail = changedIn(await column([4, 46]), plainTail);
    assert.ok(nearTail < asArrow, `narrowing to its tail (${nearTail} against ${asArrow})`);
    await h.screenshot('route-campaign-arrow');
    // Still while world-building: the same picture a moment later.
    const still = await column([13, 46]);
    await page.waitForTimeout(400);
    assert.equal(changedIn(await column([13, 46]), still), 0, 'nothing moves while world-building');
    // In a shot (still camera, one date): the chevrons move along between frames, nothing else does.
    const shotId = await page.evaluate((c) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: c[0], lat: c[1], zoom: 2.5, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 2);
      settings.overlays = [];
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Routes', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    }, at);
    await page.waitForTimeout(500);
    /** A band of the preview along the arrow's body, and a patch well away from it. */
    const band = () => page.evaluate(() => {
      const m = (window as any).__mapmaker, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      const a = m.previewToPage(8, 46), b = m.previewToPage(20, 46);
      const x0 = Math.round((a[0] - r.left) * k), x1 = Math.round((b[0] - r.left) * k), y = Math.round((a[1] - r.top) * k);
      const ctx = c.getContext('2d')!;
      return { along: Array.from(ctx.getImageData(x0, y - 3, x1 - x0, 7).data), away: Array.from(ctx.getImageData(x0, y - 120, x1 - x0, 20).data) };
    });
    const f0 = await band();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ shotFrame: 6, presentCamera: null }));
    let f6 = await band();
    for (let i = 0; i < 30 && changedIn(f6.along, f0.along) < 5; i++) { await page.waitForTimeout(100); f6 = await band(); }
    assert.ok(changedIn(f6.along, f0.along) >= 5, `the chevrons moved along the arrow between frames 1 and 7 (${changedIn(f6.along, f0.along)} pixels changed)`);
    assert.equal(changedIn(f6.away, f0.away), 0, 'nothing else moved');
    await h.screenshot('route-flowing');
    // Undone: the shot, the looks, the line and its layer (step by step, until the layer is gone).
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 15 && (await page.evaluate((l) => !!(window as any).__mapmaker.store.world.get('layer', l), made.layer)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((l) => !!(window as any).__mapmaker.store.world.get('layer', l), made.layer), false, 'the layer of lines is gone');
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('sequence').some((q: any) => q.name === 'Routes')), false, 'and the shot');
    assert.ok(shotId && (await steps()) >= 0 && before >= 0);
  });

  await h.step('Text boxes and callouts: a text shown from half a second to one and a half; a callout pointing at a place clicked on the preview, its dot there; dragged; undone', async () => {
    await page.getByTestId('studio-history').click();
    // A short shot of one date (no title, no date).
    const shotId = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: 15, lat: 46, zoom: 2, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 2);
      settings.overlays = [];
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Texts', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    });
    await page.getByTestId('shot-editor').waitFor();
    const shotNow = () => page.evaluate((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings), shotId) as Promise<any>;
    // A text box: written, shown from 0.5 s to 1.5 s, coming in and going over a quarter of a second.
    await shotGroup('Text');
    await page.getByTestId('add-text-box').click();
    await page.getByTestId('text-box').waitFor();
    await page.getByTestId('text-box-text').fill('The drive begins');
    await page.getByTestId('text-box-text').blur();
    for (const [id, v] of [['text-box-from', '0.5'], ['text-box-to', '1.5'], ['text-box-seconds', '0.25']]) { await page.getByTestId(id).fill(v); await page.getByTestId(id).press('Enter'); }
    await page.waitForFunction((id) => { const o = JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).overlays.find((x: any) => x.box); return !!o && o.text === 'The drive begins' && o.box.timing.from === 0.5 && o.box.timing.to === 1.5 && o.box.seconds === 0.25; }, shotId);
    const textId = (await shotNow()).overlays.find((o: any) => o.box).id as string;
    const drawnAt = async (frame: number) => {
      await page.evaluate((f) => (window as any).__mapmaker.store.set({ shotFrame: f, presentCamera: null }), frame);
      await page.waitForTimeout(200);
      return (await page.evaluate(() => (window as any).__mapmaker.previewOverlays())) as Array<{ id: string; x: number; y: number; w: number; h: number }>;
    };
    assert.ok(!(await drawnAt(6)).some((r) => r.id === textId), 'not shown a quarter of a second in');
    assert.ok((await drawnAt(24)).some((r) => r.id === textId), 'shown at one second');
    assert.ok(!(await drawnAt(40)).some((r) => r.id === textId), 'gone at 1.7 seconds');
    // A callout: its place chosen with a click on the preview, its line and dot drawn there.
    await drawnAt(24);
    await page.getByTestId('add-callout').click();
    await page.getByTestId('callout-hint').waitFor();
    const place: LL = [20, 43];
    const at = (await page.evaluate(([lon, lat]) => (window as any).__mapmaker.previewToPage(lon, lat), place)) as [number, number];
    await page.mouse.click(at[0], at[1]);
    await page.waitForFunction(([id, lon, lat]) => {
      const o = JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).overlays.find((x: any) => x.box?.anchor);
      return !!o && Math.abs(o.box.anchor[0] - lon) < 0.6 && Math.abs(o.box.anchor[1] - lat) < 0.6;
    }, [shotId, place[0], place[1]] as const);
    assert.equal(await page.getByTestId('callout-hint').count(), 0, 'the click chose the place');
    const calloutId = (await shotNow()).overlays.find((o: any) => o.box?.anchor).id as string;
    const pixelAtPage = (p: [number, number]) => page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data).slice(0, 3);
    }, p);
    let dot = await pixelAtPage(at);
    for (let i = 0; i < 20 && Math.max(...dot.map((v, k) => Math.abs(v - [244, 239, 230][k]))) > 45; i++) { await page.waitForTimeout(100); dot = await pixelAtPage(at); }
    assert.ok(Math.max(...dot.map((v, k) => Math.abs(v - [244, 239, 230][k]))) <= 45, `the callout's dot at its place (${dot})`);
    const boxes = await drawnAt(24);
    const box = boxes.find((r) => r.id === calloutId)!;
    assert.ok(box, 'the callout\'s box is drawn');
    // The pointer: pixels between the box and the place are the text's colour somewhere along the line. (Looked for a
    // couple of pixels either side: the thin line leaves the box at its corner, rounded, not at the corner's point.)
    const from = [Math.min(box.x + box.w, Math.max(box.x, at[0])), Math.min(box.y + box.h, Math.max(box.y, at[1]))];
    const litNear = (p: [number, number]) => page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 2, Math.round((y - r.top) * k) - 2, 5, 5).data;
      for (let i = 0; i < d.length; i += 4) if (Math.max(Math.abs(d[i] - 244), Math.abs(d[i + 1] - 239), Math.abs(d[i + 2] - 230)) <= 60) return true;
      return false;
    }, p);
    let lit = 0;
    for (let i = 2; i <= 8; i++) {
      const f = i / 10;
      if (await litNear([from[0] + (at[0] - from[0]) * f, from[1] + (at[1] - from[1]) * f])) lit++;
    }
    assert.ok(lit >= 4, `a line from the box to the place (${lit} of 7 points on it)`);
    await h.screenshot('text-box-callout');
    // The callout's box dragged on the preview (one step).
    const x0 = (await shotNow()).overlays.find((o: any) => o.id === calloutId).x as number;
    await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w / 2 + 60, box.y + box.h / 2 + 10, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(([id, cid, x]) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).overlays.find((o: any) => o.id === cid).x > x + 0.02, [shotId, calloutId, x0] as const);
    // Undone: the drag, the callout, the text and the shot.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 15 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false, 'the shot is gone');
  });

  await h.step('Looks: a shot in the Atlas look (its sea in the preview and an exported frame), darker edges, then Parchment; the world-building view keeps its colours; undone', async () => {
    await page.getByTestId('studio-history').click();
    const sea: LL = [-40, 50];
    const shotId = await page.evaluate((c) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: c[0], lat: c[1], zoom: 2, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 1);
      settings.overlays = [];
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Looks', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    }, sea);
    await page.getByTestId('shot-editor').waitFor();
    const pixelAtPage = (p: [number, number]) => page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data).slice(0, 3);
    }, p);
    const pixelOf = async (ll: LL) => pixelAtPage((await page.evaluate(([lon, lat]) => (window as any).__mapmaker.previewToPage(lon, lat), ll)) as [number, number]);
    // A place of open sea in the shot (the countries drawn earlier cover some of the ocean).
    await page.waitForTimeout(300);
    let probe: LL | null = null;
    for (let dx = 0; dx <= 12 && !probe; dx += 4) for (let dy = -8; dy <= 8 && !probe; dy += 4) for (const sx of [1, -1]) {
      const c: LL = [sea[0] + sx * dx, sea[1] + dy];
      if (Math.max(...(await pixelOf(c)).map((v, k) => Math.abs(v - [20, 50, 74][k]))) <= 14) { probe = c; break; }
    }
    assert.ok(probe, 'a place of open sea in the shot');
    const centre = () => pixelOf(probe!);
    /** A pixel near the frame's top left corner (inside it). */
    const corner = async () => {
      // (The frame is letterboxed in the canvas.)
      const rect = (await page.evaluate(() => (window as any).__mapmaker.previewFrame())) as { x: number; y: number; w: number; h: number };
      return pixelAtPage([rect.x + 8, rect.y + 8]);
    };
    const dist = (a: number[], b: number[]) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));
    await page.waitForTimeout(300);
    const classicSea = await centre();
    assert.ok(dist(classicSea, [20, 50, 74]) <= 14, `the classic sea first (${classicSea})`);
    // Atlas: a light blue sea in the preview.
    await shotGroup('Map look');
    await page.getByTestId('shot-look').selectOption('atlas');
    let atlas = await centre();
    for (let i = 0; i < 30 && dist(atlas, [168, 203, 224]) > 14; i++) { await page.waitForTimeout(100); atlas = await centre(); }
    assert.ok(dist(atlas, [168, 203, 224]) <= 14, `the Atlas sea (${atlas})`);
    // Darker edges: the corner darkens, the middle does not.
    const cornerBefore = await corner();
    await page.getByTestId('look-vignette').fill('1');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).look?.vignette === 1, shotId);
    let cornerAfter = await corner();
    for (let i = 0; i < 30 && cornerAfter.reduce((a, b) => a + b, 0) > cornerBefore.reduce((a, b) => a + b, 0) - 60; i++) { await page.waitForTimeout(100); cornerAfter = await corner(); }
    assert.ok(cornerAfter.reduce((a, b) => a + b, 0) < cornerBefore.reduce((a, b) => a + b, 0) - 60, `the corner darker (${cornerAfter} against ${cornerBefore})`);
    assert.ok(dist(await centre(), atlas) <= 8, 'the middle as it was');
    // An exported frame in the same look: the sea at the same place, darker at its corner.
    const at = (await page.evaluate(([lon, lat]) => (window as any).__mapmaker.exportPixel(lon, lat, 0, 0.25), probe!)) as [number, number];
    const exported = await page.evaluate(([id, x, y]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const shot = JSON.parse(s.world.get('sequence', id).settings);
      const canvas = document.createElement('canvas');
      canvas.width = 480; canvas.height = 270;
      const ctx = canvas.getContext('2d')!;
      const renderer = new B.MapRenderer();
      renderer.quality = { ...B.EXPORT_QUALITY };
      B.renderFrame(ctx, renderer, s.world, s.engine, shot, 0, B.PASS_DEFS.find((d: any) => d.name === 'all'), 480, 270, null, null);
      const px = (a: number, b: number) => Array.from(ctx.getImageData(Math.round(a), Math.round(b), 1, 1).data).slice(0, 3);
      // (Drawn without the basemap, territories are not trimmed at the coast: the sea is looked for in the middle of the frame.)
      let sea = 0, n = 0;
      for (let gx = 120; gx <= 360; gx += 12) for (let gy = 70; gy <= 200; gy += 10) { n++; const p = px(gx, gy); if (Math.max(Math.abs(p[0] - 168), Math.abs(p[1] - 203), Math.abs(p[2] - 224)) <= 14) sea++; }
      return { sea: sea / n, corner: px(3, 3), probe: px(x, y) };
    }, [shotId, at[0], at[1]] as const);
    assert.ok(exported.sea > 0.1, `the exported frame's sea in the Atlas blue (${Math.round(exported.sea * 100)}% of the middle)`);
    assert.ok(exported.corner.reduce((a, b) => a + b, 0) < 168 + 203 + 224 - 100, `its corner darker (${exported.corner})`);
    await h.screenshot('look-atlas');
    // Parchment: a warm, pale sea (sepia over it), with paper.
    await page.getByTestId('shot-look').selectOption('parchment');
    let warm = await centre();
    for (let i = 0; i < 30 && !(warm[0] > warm[2] + 15 && dist(warm, atlas) > 25); i++) { await page.waitForTimeout(100); warm = await centre(); }
    assert.ok(warm[0] > warm[2] + 15 && dist(warm, atlas) > 25, `a warm parchment sea (${warm})`);
    await h.screenshot('look-parchment');
    // The world-building view keeps its own colours.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    await page.evaluate((c) => (window as any).__mapmaker.store.setCamera({ lon: c[0], lat: c[1], zoom: 2, rotation: 0, projection: 'equirectangular' }), sea);
    await page.waitForTimeout(300);
    const worldSea = await page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
    }, probe!);
    assert.ok(dist(worldSea, [20, 50, 74]) <= 14, `the working view's sea unchanged (${worldSea})`);
    // Undone: the looks and the shot.
    for (let i = 0; i < 10 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false, 'the shot is gone');
  });

  await h.step('Transition looks (D137): Blitz chosen in the shot editor sets every part of it and its preview plays; a slider makes the look the shot\'s own; the glow takes the owner\'s colour; Overland minds the land (D142); an event\'s own look from its panel; undone', async () => {
    await page.getByTestId('studio-history').click();
    const shotId = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: 0, lat: 20, zoom: 1, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 1);
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Transition looks', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    });
    await page.getByTestId('shot-editor').waitFor();
    const tr = () => page.evaluate((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).transitions ?? null, shotId);
    // The clean look to start with, ten to choose from.
    await shotGroup('Transitions');
    assert.equal(await page.getByTestId('transition-look').inputValue(), 'clean');
    assert.deepEqual(await page.getByTestId('transition-look').locator('option').allInnerTexts(), ['Clean', 'Territory only', 'Soft tide', 'Ink', 'Campaign', 'Blitz', 'Overland', 'In their colours', 'Dissolve', 'Fade', 'Custom (your own)']);
    // Blitz: every part of it set at once.
    await page.getByTestId('transition-look').selectOption('blitz');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).transitions?.look === 'blitz', shotId);
    let t = await tr();
    assert.ok(t.roughness === 0.5 && t.wake === 0.7 && t.soft === 0.05 && t.easing === 'out' && t.front.show && t.front.glow === 26, `Blitz set (${JSON.stringify(t)})`);
    assert.match(await page.getByTestId('transition-look-note').innerText(), /hot white edge/);
    // Its preview plays: the sample at two moments differs.
    const preview = () => page.getByTestId('transition-preview').evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await page.getByTestId('transition-preview').scrollIntoViewIfNeeded();
    const a = await preview();
    let b = a;
    for (let i = 0; i < 30 && b === a; i++) { await page.waitForTimeout(100); b = await preview(); }
    assert.notEqual(a, b, 'the preview plays');
    const coloured = await page.getByTestId('transition-preview').evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let red = 0, blue = 0;
      // (The countries at the layer's opacity over the sea.)
      for (let i = 0; i < d.length; i += 16) { if (d[i] > 110 && d[i] > d[i + 2] + 50) red++; if (d[i + 2] > d[i] + 50) blue++; }
      return { red, blue };
    });
    assert.ok(coloured.red > 50, `the sample drawn (${JSON.stringify(coloured)})`);
    await h.screenshot('transition-look-blitz');
    // A slider: the look becomes the shot's own, the rest of Blitz kept.
    await page.getByTestId('transition-adjust').locator('summary').click();
    const soft = page.getByTestId('transition-soft');
    await soft.fill('40');
    await soft.evaluate((el: HTMLInputElement) => el.blur());
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).transitions?.soft === 0.4, shotId);
    t = await tr();
    assert.ok(t.look === 'custom' && t.wake === 0.7 && t.roughness === 0.5, `the shot's own look, the rest kept (${JSON.stringify(t)})`);
    assert.equal(await page.getByTestId('transition-look').inputValue(), 'custom');
    // The line and glow in the new owner's colour.
    await page.getByTestId('transition-front-colour').selectOption('auto');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).transitions?.front.color === 'auto', shotId);
    // Overland: fronts that mind the land (D142); its preview shows the sample's mountains and plays on.
    await page.getByTestId('transition-look').selectOption('overland');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).transitions?.look === 'overland', shotId);
    t = await tr();
    assert.ok(t.terrain === 0.8 && t.style === 'border', `Overland set (${JSON.stringify(t)})`);
    assert.match(await page.getByTestId('transition-look-note').innerText(), /minds the land/);
    const c0 = await preview();
    let c1 = c0;
    for (let i = 0; i < 30 && c1 === c0; i++) { await page.waitForTimeout(100); c1 = await preview(); }
    assert.notEqual(c0, c1, 'the preview plays in a look that minds the land');
    await h.screenshot('transition-look-overland');
    // How much, by its slider: the shot's own look again.
    const land = page.getByTestId('transition-terrain');
    await land.fill('30');
    await land.evaluate((el: HTMLInputElement) => el.blur());
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).transitions?.terrain === 0.3, shotId);
    assert.equal((await tr()).look, 'custom');
    // Choosing a look again sets every part of it.
    await page.getByTestId('transition-look').selectOption('clean');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).transitions?.look === 'clean', shotId);
    t = await tr();
    assert.ok(t.soft === 0 && t.wake === 0 && t.roughness === 0 && t.terrain === 0 && t.front.color === '#ffe9a6', `clean again (${JSON.stringify(t)})`);
    // An event's own look, from its panel.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    const ev = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store;
      // (D7003: one that changes borders; the others have no look.)
      const e = s.world.all('event').find((x: any) => x.id !== 'base' && x.type_id !== 'base' && s.world.all('effect').some((f: any) => f.event_id === x.id && f.space_id === s.spaceId && f.layer_id === s.layerId && s.engine.assignmentsOf(f.id).some((a: any) => (s.engine.latest(s.spaceId, f.layer_id, a.face, a.t, a)?.value ?? null) !== a.value)));
      s.set({ selection: { kind: 'event', id: e.id } });
      return e.id as string;
    });
    // (D518, D537) In History its look is in the Looks panel, opened from its panel.
    await h.goto('history');
    if (await page.getByTestId('dock-tab-properties').count()) await page.getByTestId('dock-tab-properties').first().click();
    { await page.getByTestId('dock-tab-properties').click(); await page.getByTestId('event-panel').waitFor(); const d = page.getByTestId('event-panel').getByTestId('open-looks'); if (await d.count()) await d.click(); } // (D538: no Design… while Looks is in view)
    const evLook = page.getByTestId('looks-panel').getByTestId('event-look');
    await evLook.selectOption('ink');
    await page.waitForFunction((id) => (window as any).__mapmaker.store.world.get('event', id).presentation.includes('"look":"ink"'), ev);
    assert.deepEqual(await evLook.locator('option').first().innerText(), 'As the whole project\'s');
    await evLook.selectOption('');
    await page.getByTestId('dock-tab-properties').click();
    await page.waitForFunction((id) => !(window as any).__mapmaker.store.world.get('event', id).presentation.includes('"look"'), ev);
    // Undone: the event's look, the shot's looks and the shot.
    for (let i = 0; i < 14 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false, 'the shot is gone');
    assert.ok(!(await page.evaluate((id) => (window as any).__mapmaker.store.world.get('event', id).presentation.includes('"look"'), ev)), 'the event as it was');
  });

  await h.step('Playing a shot: Play runs through its frames at its pace and stops at its end; Pause and the frame slider', async () => {
    await page.getByTestId('studio-history').click();
    const shotId = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: 10, lat: 48, zoom: 1, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 1.5);
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Playback', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    });
    await page.getByTestId('play').waitFor();
    const state = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return { frame: s.shotFrame as number, playing: s.playing as boolean }; });
    const t0 = Date.now();
    await page.getByTestId('play').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.shotFrame >= 6);
    assert.equal((await state()).playing, true, 'playing');
    await page.waitForFunction(() => !(window as any).__mapmaker.store.playing, undefined, { timeout: 15000 });
    const end = await state(), took = (Date.now() - t0) / 1000;
    assert.equal(end.frame, 35, 'stopped on its last frame');
    assert.ok(took >= 1.2 && took < 8, `at about its pace (${took.toFixed(1)} s for 1.5 s)`);
    assert.match((await page.getByTestId('frame-info').textContent()) ?? '', /Frame 36 \/ 36/);
    // Played again from the start, paused part way.
    await page.getByTestId('play').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.shotFrame >= 4 && (window as any).__mapmaker.store.shotFrame < 30);
    await page.getByTestId('play').click();
    const paused = await state();
    assert.equal(paused.playing, false);
    await page.waitForTimeout(300);
    assert.equal((await state()).frame, paused.frame, 'paused where it was');
    // The slider goes to a frame.
    await page.getByTestId('frame-slider').fill('12');
    assert.equal((await state()).frame, 12);
    // Undone.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 4 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
  });

  await h.step('TIFF sequences: a shot exported as ZIP-compressed TIFF files with straight alpha, read back at the preview size; undone', async () => {
    await page.getByTestId('studio-history').click();
    const shotId = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: 10, lat: 48, zoom: 2, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 0.25);
      settings.transparent = true;
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Tiff', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    });
    await page.getByTestId('shot-editor').waitFor();
    await shotGroup('Output quality');
    await page.getByTestId('export-format').selectOption('tiff-zip');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).format === 'tiff-zip', shotId);
    assert.match((await page.getByTestId('export-format-note').textContent()) ?? '', /ZIP/);
    await page.getByTestId('export-preview').click();
    await page.getByTestId('export-result').waitFor({ timeout: 300000 });
    const dir = ((await page.locator('[data-testid=export-result] .path').textContent()) ?? '').trim();
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    assert.match(manifest.alpha, /TIFF/);
    const files = readdirSync(join(dir, 'all')).sort();
    assert.equal(files.length, 6, `six frames (${files.join(', ')})`);
    assert.ok(files.every((f) => f.endsWith('.tif')), 'TIFF files');
    const { decodeTiff } = await import('../src/export/tiff.ts');
    const { inflateSync } = await import('node:zlib');
    const t = await decodeTiff(new Uint8Array(readFileSync(join(dir, 'all', files[0]))), async (d) => new Uint8Array(inflateSync(d)));
    assert.equal(t.compression, 8, 'ZIP');
    assert.deepEqual([t.width, t.height], [480, 270], 'a quarter of 1920 x 1080');
    let clear = 0, solid = 0;
    for (let i = 3; i < t.rgba.length; i += 4) { if (t.rgba[i] === 0) clear++; else if (t.rgba[i] === 255) solid++; }
    assert.ok(clear > 0 && solid > 0, `transparent and painted pixels both kept (${clear} clear, ${solid} solid)`);
    assert.match(readFileSync(join(dir, 'COMPOSITING_GUIDE.txt'), 'utf8'), /Alpha: straight \(the TIFF files say so\)/);
    // Undone: the format and the shot.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 5 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false);
  });

  await h.step('Looks of countries (D181, D185): effects added in a country\'s panel, a light sweep that changes the frame as time on screen passes, a change through history, a look kept and given to a second country, an export with motion blur; undone', async () => {
    await page.getByTestId('studio-looks').click();  // (D533: the whole Looks panel is the Looks page's; History shows the quick looks)
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    const lookOf = (name: string) => page.evaluate((n) => { const e = (window as any).__mapmaker.store.world.all('entity').find((x: any) => x.name === n); return JSON.parse(e.style || '{}').look ?? null; }, name);
    // A drop shadow and a light sweep from the country's panel.
    await page.getByTestId(`entity-row-${A}`).click();
    await page.getByTestId('part-effects').click();
    await page.getByTestId('add-effect-shadow').click();
    await h.saved();
    await page.getByTestId('add-effect-shine').click();
    await h.saved();
    assert.deepEqual((await lookOf(A)).effects.map((e: any) => e.kind), ['shadow', 'shine']);
    // The shadow's strength changing through history: from its value to another between two dates.
    await page.getByTestId('country-effect').last().getByTestId('country-effect-open').click();
    await page.getByTestId('country-effect').last().locator('details.effect-motion > summary').click();  // (D534: the effect on top listed first)
    await page.getByTestId('country-0-add-motion').click();
    await h.saved();
    await page.getByTestId('country-0-motion-to').fill('10');
    await page.getByTestId('country-0-motion-to').press('Enter');
    await h.saved();
    const motion = (await lookOf(A)).effects[0].motions[0];
    assert.deepEqual([motion.field, motion.from, motion.to], ['opacity', 0.95, 0.1], 'from 95 % (D7002) to 10 %');
    // Kept under a name, and given to another country from its panel.
    // (D7006: a look with a name, made in place in the part that is open.)
    await page.getByTestId('look-new').click();
    await page.getByTestId('look-new-name').fill('Shining');
    await page.getByTestId('look-new-name').press('Enter');
    await h.saved();
    await page.getByTestId(`entity-row-${B}`).click();
    await page.getByTestId('country-preset-use').selectOption({ label: 'Shining' });
    await h.saved();
    assert.deepEqual((await lookOf(B)).effects.map((e: any) => e.kind), ['shadow', 'shine'], 'the kept look given to the second country');
    // In a shot of one moment of history, the sweep crosses the countries as time on screen passes.
    const mid: LL = [(P.a[0] + P.b[0]) / 2, (P.a[1] + P.b[1]) / 2];
    const shotId = await page.evaluate((c) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: c[0], lat: c[1], zoom: 3, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 1);
      settings.overlays = [];
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Moving looks', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    }, mid);
    await page.getByTestId('shot-editor').waitFor();
    const picture = () => page.evaluate(() => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; return Array.from(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.filter((_, i) => i % 16 < 3)); });
    await page.getByTestId('frame-slider').fill('0');
    await page.waitForTimeout(1500);
    const p0 = await picture();
    await page.getByTestId('frame-slider').fill('19');
    // (Drawn when the frame has changed: looked at until it shows, for up to ten seconds. Every colour is compared:
    // light on a red country changes its green and blue more than its red.)
    let changed = 0;
    for (let i = 0; i < 20 && changed <= 200; i++) {
      await page.waitForTimeout(500);
      const p19 = await picture();
      changed = p0.filter((v, k) => Math.abs(v - p19[k]) > 24).length;
    }
    assert.ok(changed > 200, `the sweep changes the picture as time on screen passes (${changed} samples)`);
    // An export with motion blur: four pictures a frame.
    await shotGroup('Output quality');
    await page.getByTestId('export-motion-blur').selectOption('4');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).motionBlur?.samples === 4, shotId);
    await page.getByTestId('export-shutter').waitFor();
    const { frames, manifest } = await exportShot('export-preview');
    assert.ok(frames('all').length >= 24 && frames('all').length === manifest.frames[1] - manifest.frames[0] + 1, `every frame of the preview, each blurred (${frames('all').length})`);
    // Undone, all of it: the looks, the kept look and the shot.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 20 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual([await lookOf(A), await lookOf(B)], [null, null]);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('meta').filter((m: any) => m.key.startsWith('look:')).length), 0, 'no look kept');
  });

  await h.step('SVG frames: the frame shown saved as an SVG file; territories, borders, names and texts as shapes and text in their layers; drawn by the browser it is the exported frame; undone', async () => {
    await page.getByTestId('studio-history').click();
    const shotId = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: 10, lat: 48, zoom: 2.2, rotation: 8, projection: 'equirectangular' }, s.time, s.time, 24, 0.5);
      settings.width = 960; settings.height = 540; settings.labels = true;
      settings.overlays.push(B.newTextBox(settings, 'A frame for print'));
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Vector frame', settings));
      s.set({ shotId: id, shotFrame: 3, presentCamera: null, mode: 'present' });
      return id as string;
    });
    await page.getByTestId('shot-editor').waitFor();
    await shotGroup('Export');
    assert.match((await page.getByTestId('export-svg').textContent()) ?? '', /Save frame 4 as SVG/);
    await page.getByTestId('export-svg').click();
    await page.getByTestId('svg-result').waitFor({ timeout: 120000 });
    const file = ((await page.locator('[data-testid=svg-result] .path').textContent()) ?? '').trim();
    assert.match(file, /Vector_frame_frame000004\.svg$/);
    const svg = readFileSync(file, 'utf8');
    assert.match(svg, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]* width="960" height="540" viewBox="0 0 960 540">/);
    // Layers as drawing programs show them, bottom first: pictures of the sea and land, then shapes and text.
    const order = ['background', 'territories-1', 'borders-1', 'labels', 'texts'].map((id) => svg.indexOf(`<g id="${id}" inkscape:groupmode="layer"`));
    assert.ok(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1])), `the layers in order (${order})`);
    const names = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.all('entity').map((e: any) => e.name); }) as string[];
    const territories = [...svg.matchAll(/<path id="territory-[^"]+" inkscape:label="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(territories.length >= 2 && territories.every((n) => names.includes(n.replace(/&amp;/g, '&'))), `countries as named shapes (${territories.slice(0, 6).join(', ')})`);
    // Their names as text (a halo and the name itself).
    const labels = svg.slice(svg.indexOf('<g id="labels"'), svg.indexOf('<g id="texts"'));
    const written = [...labels.matchAll(/>([^<]+)<\/text>/g)].map((m) => m[1]);
    assert.ok(territories.some((n) => written.includes(n)), `names as text (${[...new Set(written)].slice(0, 6).join(', ')})`);
    assert.match(svg.slice(svg.indexOf('<g id="texts"')), />A frame for print<\/text>/);
    // The browser draws the file as the frame is exported.
    const apart = (text: string) => page.evaluate(async ([text, id]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const shot = JSON.parse(s.world.get('sequence', id).settings);
      const c = document.createElement('canvas'); c.width = 960; c.height = 540;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, 3, B.PASS_DEFS.find((d: any) => d.name === 'all'), 960, 540, s.basemap, null);
      const a = ctx.getImageData(0, 0, 960, 540).data;
      const img = new Image();
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' })); });
      ctx.clearRect(0, 0, 960, 540);
      ctx.drawImage(img, 0, 0);
      const b = ctx.getImageData(0, 0, 960, 540).data;
      let off = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) off++;
      return off / (a.length / 4);
    }, [text, shotId] as const);
    const cmp = await apart(svg);
    assert.ok(cmp < 0.02, `the SVG drawn is the frame (${(cmp * 100).toFixed(2)}% of pixels apart)`);
    // (D7010) Looks no shape says, a glow on a country and a border of its own, as a picture; the plain shapes stay, hidden.
    const looked = await page.evaluate(async (id) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench, shot = JSON.parse(s.world.get('sequence', id).settings), layer = s.world.all('layer').find((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && s.engine.partitionState(s.spaceId, l.id, s.time).size);
      const own = [...s.engine.partitionState(s.spaceId, layer.id, s.time).values()].find((x: any) => x.value).value, st = JSON.parse(s.world.get('entity', own).style || '{}');
      s.execute((w: any) => B.commands.updateEntity(w, own, { style: JSON.stringify({ ...st, look: { elevation: 0, opacity: 0.5, effects: [{ kind: 'outer-glow', on: true, color: '#33ff66', opacity: 1, blur: 24, spread: 30 }] }, border: { color: '#ff2266', opacity: 1, width: 7, dash: 'solid', set: 9 } }) }));
      return (await B.svgFrame({ world: s.world, engine: s.engine, shot, shotName: 'Vector frame', frame: 3 })).svg as string;
    }, shotId);
    for (const id of ['territories', 'borders']) assert.ok(looked.includes(`<g id="${id}-looks"`) && looked.includes(`<g style="display:none" id="${id}-1"`), `${id} with looks`);
    const cmpLooks = await apart(looked);
    assert.ok(cmpLooks < 0.02, `with looks too (${(cmpLooks * 100).toFixed(2)}% of pixels apart)`);
    await page.getByTestId('undo').click(); await h.saved();
    // Undone: the shot.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 5 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false);
  });

  await h.step('Videos: a shot exported as an MP4 (H.264) and a WebM (VP9) file; every frame there at the frame rate, the pictures of the PNG frames; a size beyond H.264 refused before it starts; undone', async () => {
    await page.getByTestId('studio-history').click();
    const shotId = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: 10, lat: 48, zoom: 2.2, rotation: 0, projection: 'equirectangular' }, B.gregorian.fromCivil({ year: 1450 }), B.gregorian.fromCivil({ year: 1950 }), 24, 1);
      settings.transparent = true;
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Timelapse', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    });
    await page.getByTestId('shot-editor').waitFor();
    // The PNG frames to compare with (opaque, as a video is).
    await page.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; const st = JSON.parse(s.world.get('sequence', id).settings); s.execute((w: any) => m.bench.commands.updateSequence(w, id, { settings: { ...st, transparent: false } })); }, shotId);
    const png = await exportShot('export-preview');
    const frames = png.frames('all');
    assert.equal(frames.length, 24);
    const ffprobe = (() => { try { execFileSync('ffprobe', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
    for (const fmt of ['mp4', 'webm'] as const) {
      await shotGroup('Output quality');
      await page.getByTestId('export-format').selectOption(fmt);
      await page.getByTestId('video-passes-note').waitFor();
      await page.getByTestId('export-video-quality').selectOption('best');
      await page.getByTestId('export-video-check').waitFor();
      const check = (await page.getByTestId('export-video-check').textContent()) ?? '';
      assert.equal(check, 'This computer can make this video.', 'present-53 (D529): only whether this computer can make it');
      await page.getByTestId('export-preview').click();
      await page.waitForFunction((ext) => (document.querySelector('[data-testid=export-video-file]')?.textContent ?? '').trim().endsWith(ext), `.${fmt}`, { timeout: 300000 });
      const file = ((await page.getByTestId('export-video-file').textContent()) ?? '').trim();
      assert.match(file, fmt === 'mp4' ? /Timelapse \(preview\)\.mp4$/ : /Timelapse \(preview\)\.webm$/);
      const bytes = readFileSync(file);
      const dir = join(file, '..');
      const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
      assert.equal(manifest.video.bytes, bytes.length);
      assert.equal(manifest.video.sha256, createHash('sha256').update(bytes).digest('hex'));
      assert.match(manifest.video.codec, fmt === 'mp4' ? /^avc1\./ : /^vp09\./);
      assert.deepEqual(manifest.resolution, [480, 270]);
      assert.equal(manifest.transparentBackground, false, 'a video has no transparency');
      assert.match(readFileSync(join(dir, 'README.txt'), 'utf8'), fmt === 'mp4' ? /480 x 270 at 24 fps, 24 frames \(1\.00 s\), H\.264 in MP4/ : /VP9 in WebM/);
      // The browser plays it: its size and length, and frames at the start, middle and end are the PNG frames.
      const pick = [0, 12, 23];
      const r = await page.evaluate(async ({ b64, refs, type, pick }) => {
        const toBlob = (t: string, kind: string) => new Blob([Uint8Array.from(atob(t), (c) => c.charCodeAt(0))], { type: kind });
        const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(toBlob(b64, type));
        await new Promise((ok, bad) => { v.onloadeddata = ok; v.onerror = () => bad(new Error(`the video does not play: ${v.error?.message}`)); });
        const c = new OffscreenCanvas(v.videoWidth, v.videoHeight), x = c.getContext('2d', { willReadFrequently: true })!;
        const diffs: Array<{ mean: number; far: number }> = [];
        for (const [k, f] of pick.entries()) {
          const shown = new Promise((ok) => { (v as any).requestVideoFrameCallback(() => ok(0)); setTimeout(ok, 1500); });
          v.currentTime = (f + 0.5) / 24;
          await new Promise((ok) => { v.onseeked = ok; });
          await shown;
          x.drawImage(v, 0, 0);
          const a = x.getImageData(0, 0, c.width, c.height).data;
          const img = await createImageBitmap(toBlob(refs[k], 'image/png'), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
          x.clearRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
          const b = x.getImageData(0, 0, c.width, c.height).data;
          let sum = 0, far = 0;
          for (let i = 0; i < a.length; i += 4) for (let q = 0; q < 3; q++) { const d = Math.abs(a[i + q] - b[i + q]); sum += d; if (d > 40) far++; }
          diffs.push({ mean: sum / (a.length * 0.75), far: far / (a.length * 0.75) });
        }
        return { width: v.videoWidth, height: v.videoHeight, duration: v.duration, diffs };
      }, { b64: bytes.toString('base64'), refs: pick.map((i) => readFileSync(frames[i]).toString('base64')), type: fmt === 'mp4' ? 'video/mp4' : 'video/webm', pick });
      assert.deepEqual([r.width, r.height], [480, 270]);
      assert.ok(Math.abs(r.duration - 1) < 1 / 24, `one second long (${r.duration})`);
      for (const [k, d] of r.diffs.entries()) assert.ok(d.mean < 4 && d.far < 0.02, `frame ${pick[k]} is the PNG frame, as closely as a video keeps it (${d.mean.toFixed(2)} levels on average, ${(d.far * 100).toFixed(2)}% far apart)`);
      // (Read by FFmpeg as well, where it is installed: every frame, at the frame rate.)
      if (ffprobe) {
        const p = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,nb_read_frames,r_frame_rate', '-of', 'json', file]).toString()).streams[0];
        assert.deepEqual([p.codec_name, Number(p.nb_read_frames), p.r_frame_rate], [fmt === 'mp4' ? 'h264' : 'vp9', 24, '24/1']);
      } else console.log('    (FFmpeg is not installed: the video was checked by the browser only)');
    }
    // Too large for H.264: refused before anything is written, with the way out.
    await shotGroup('Output quality');
    await page.getByTestId('export-format').selectOption('mp4');
    await page.evaluate((id) => { const m = (window as any).__mapmaker, s = m.store; const st = JSON.parse(s.world.get('sequence', id).settings); s.execute((w: any) => m.bench.commands.updateSequence(w, id, { settings: { ...st, width: 16384, height: 16384 } })); }, shotId);
    await page.waitForFunction(() => /H\.264 does not go up to 16384 x 16384/.test(document.querySelector('[data-testid=export-video-check]')?.textContent ?? ''));
    assert.equal(await page.getByTestId('export-full').isDisabled(), true);
    // Undone: the shot.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 12 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false);
  });

  await h.step('Each layer on its own: a shot exported as one pass per layer; each painted exactly where its layer holds land, clear elsewhere', async () => {
    await page.getByTestId('studio-history').click();
    const setup = await page.evaluate(([a, b, out]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      // (In their order, bottom first, as the passes are written.)
      const layers = s.world.all('layer').filter((l: any) => l.space_id === s.spaceId && l.kind === 'partition' && l.visible).sort((a: any, b: any) => a.sort_order - b.sort_order).map((l: any) => ({ id: l.id, name: l.name }));
      const t = B.gregorian.fromCivil({ year: 1760 });
      const owner = (id: string, p: number[]) => { const f = s.world.arrangement(s.spaceId).locate(B.lonLatToVec(p[0], p[1])); return s.engine.partitionState(s.spaceId, id, t).get(f)?.value ?? null; };
      // Framed on both countries: the closest zoom that still shows both well inside the frame.
      let cam = { lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 0, rotation: 0, projection: 'equirectangular' };
      for (let z = 4; z >= 0; z -= 0.25) {
        const v = B.makeView({ ...cam, zoom: z }, 960, 540);
        if ([a, b].every((p) => { const q = v.projection(p); return q && q[0] > 80 && q[0] < 880 && q[1] > 60 && q[1] < 480; })) { cam = { ...cam, zoom: z }; break; }
      }
      const styleOf = (id: string) => { try { return JSON.parse(s.world.get('layer', id).style || '{}') ?? {}; } catch { return {}; } };
      const clips = layers.map((l: any) => styleOf(l.id).clipToLand ?? null);
      const settings = B.defaultShot(s.spaceId, cam, t, t, 24, 0.25);
      settings.width = 960; settings.height = 540; settings.labels = false; settings.cities = false; settings.graticule = false;
      settings.overlays = [];
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Layers apart', settings));
      // (The test's places are out at sea: layers that end at the coast cover the sea for this, undone below.)
      for (const l of layers) if (styleOf(l.id).clipToLand !== false) s.execute((w: any) => B.commands.setLayerClipToLand(w, l.id, false));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      const v = B.makeView(cam, 960, 540);
      return { shotId: id, clips, layers: layers.map((l: any) => ({ ...l, held: [a, b, out].map((p) => !!owner(l.id, p)) })), px: [a, b, out].map((p) => v.projection(p)) };
    }, [P.a, P.b, P.out] as const) as { shotId: string; clips: Array<boolean | null>; layers: Array<{ id: string; name: string; held: boolean[] }>; px: Array<[number, number]> };
    assert.ok(setup.layers.length >= 2, `two territory layers or more (${setup.layers.map((l) => l.name).join(', ')})`);
    await page.getByTestId('shot-editor').waitFor();
    await shotGroup('Export');
    await page.getByTestId('pass-all').uncheck();
    if (!(await page.getByTestId('separate-passes').evaluate((d) => (d as HTMLDetailsElement).open))) await page.getByTestId('separate-passes').locator('summary').click();
    for (const l of setup.layers) await page.getByTestId(`pass-layer-${l.name}`).check();
    const r = await exportShot('export-full');
    assert.deepEqual(r.manifest.passes.map((p: any) => p.label), setup.layers.map((l) => `Layer: ${l.name}`), 'one pass per layer, bottom first');
    // (The most opaque pixel around each place: a layer drawn with stripes leaves gaps between them.)
    const inFrame = setup.px.map(([x, y]) => x >= 6 && y >= 6 && x < 954 && y < 534);
    assert.ok(inFrame[0] && inFrame[1], `both countries in the frame (${JSON.stringify(setup.px)})`);
    for (const l of setup.layers) {
      const img = readPNG(r.frames(`layer-${l.id}`)[0]);
      const alpha = setup.px.map(([x, y], k) => { if (!inFrame[k]) return null; let m = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) m = Math.max(m, pixel(img, x + dx, y + dy)[3]); return m; });
      assert.deepEqual(alpha.map((a, k) => (a === null ? null : a > 0)), l.held.map((h, k) => (inFrame[k] ? h : null)), `${l.name}: painted where it holds land (${alpha.join(', ')})`);
    }
    // Undone: the choice of passes, the layers covering the sea and the shot.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null }));
    for (let i = 0; i < 12 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), setup.shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), setup.shotId), false);
    const clips = await page.evaluate((ids) => ids.map((id) => JSON.parse((window as any).__mapmaker.store.world.get('layer', id).style || '{}')?.clipToLand ?? null), setup.layers.map((l) => l.id));
    assert.deepEqual(clips, setup.clips, 'each layer ends at the coast as before');
  });

  await h.step('A shot on the globe (D127): the projection chosen, the preview dragged to turn the planet, set turning on its own, exported as frames and as an SVG frame; undone', async () => {
    await page.getByTestId('studio-history').click();
    const shotId = await page.evaluate(([a]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, { lon: a[0], lat: a[1], zoom: 0.3, rotation: 0, projection: 'equirectangular' }, B.gregorian.fromCivil({ year: 1760 }), B.gregorian.fromCivil({ year: 1760 }), 24, 0.25);
      settings.transparent = false;
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Round', settings));
      s.set({ shotId: id, shotFrame: 0, presentCamera: null, mode: 'present' });
      return id as string;
    }, [P.a] as const);
    await page.getByTestId('shot-editor').waitFor();
    await shotGroup('Camera');
    await page.getByLabel('Projection').selectOption('globe');
    const cam = () => page.evaluate((id) => JSON.parse((window as any).__mapmaker.store.world.get('sequence', id).settings).camera[0].camera, shotId) as Promise<{ lon: number; lat: number; projection: string }>;
    assert.equal((await cam()).projection, 'globe');
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.renderer.lastGlobe);
    await h.screenshot('globe-shot');
    // Dragged to the left, the planet turns: the middle moves east.
    const before = await cam();
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(cx - i * 20, cy);
    await page.mouse.up();
    await page.waitForFunction(([id, lon]) => {
      const s = (window as any).__mapmaker.store, c = s.presentCamera ?? JSON.parse(s.world.get('sequence', id).settings).camera[0].camera;
      return ((c.lon - lon + 540) % 360) - 180 > 5;
    }, [shotId, before.lon] as const);
    // Turning on its own, 30 degrees a second as the Earth turns: a second in, the middle 30 degrees further west.
    await shotGroup('Camera');
    await page.getByTestId('globe-spin').fill('30');
    await page.getByTestId('globe-spin').press('Enter');
    const turned = await page.evaluate((id) => {
      const m = (window as any).__mapmaker, s = m.store, st = JSON.parse(s.world.get('sequence', id).settings);
      return { spin: st.spin, fps: st.fps, lon0: m.bench.cameraAt(st, 0).lon, lon1: m.bench.cameraAt(st, st.fps).lon };
    }, shotId);
    assert.equal(turned.spin, 30);
    assert.ok(Math.abs(((turned.lon0 - turned.lon1 - 30 + 540) % 360) - 180) < 1e-6, `a second in, 30 degrees further west (${turned.lon0} then ${turned.lon1})`);
    // Frames: the globe in the middle, space round it.
    const r = await exportShot('export-preview');
    const img = readPNG(r.frames('all')[0]);
    const mid = pixel(img, Math.floor(img.width / 2), Math.floor(img.height / 2)), corner = pixel(img, 2, 2);
    assert.equal(mid[3], 255, 'the globe in the middle');
    assert.ok(corner[3] === 255 && corner[0] + corner[1] + corner[2] < 80, `space round it (${corner})`);
    // An SVG frame: the globe as pictures, the date as text.
    await shotGroup('Export');
    await page.getByTestId('export-svg').click();
    await page.getByTestId('svg-result').waitFor({ timeout: 120000 });
    const svg = readFileSync(((await page.locator('[data-testid=svg-result] .path').textContent()) ?? '').trim(), 'utf8');
    assert.match(svg, /<g id="globe" inkscape:groupmode="layer"/);
    assert.ok(/<text/.test(svg) && svg.includes('1760'), 'the date as text');
    // Undone: the shot.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null, presentCamera: null }));
    for (let i = 0; i < 12 && (await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId)); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate((id) => !!(window as any).__mapmaker.store.world.get('sequence', id), shotId), false);
  });

  await h.step('A star map: the stars within 50 light-years in three dimensions; a star chosen and its panel; turned, zoomed and centred; star systems held by a country from a date; a lane between two stars; a shot of it exported; back to Earth', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-starmap').check();
    await page.getByTestId('new-map-stars').check();
    await page.getByTestId('new-map-stars-note').waitFor();
    await page.getByTestId('new-map-name').fill('Nearby stars');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId)?.kind === 'space'; });
    // The stars drawn: the Sun in the middle, Alpha Centauri somewhere around it.
    await page.waitForFunction(() => !!(window as any).__mapmaker.starToPage(71456));
    const hook = <T,>(name: string, ...args: unknown[]) => page.evaluate(([n, a]) => (window as any).__mapmaker[n as string](...(a as unknown[])), [name, args] as const) as Promise<T>;
    const sun = await hook<[number, number]>('starToPage', 0);
    let middle = await hook<[number, number]>('spaceMiddle');
    assert.ok(Math.hypot(sun[0] - middle[0], sun[1] - middle[1]) < 1, `the Sun in the middle (${sun} against ${middle})`);
    assert.match((await page.getByTestId('space-note').textContent()) ?? '', /\d{3} stars within 50 light-years/);
    const names = await page.evaluate(() => (window as any).__mapmaker.spaceNames() as string[]);
    assert.ok(names.includes('Sirius') && names.includes('Sun'), `named stars written (${names.slice(0, 8).join(', ')}…)`);
    // Planets of other stars (D118): counted on the map, found by name, listed in their star's panel.
    await page.waitForFunction(() => /\d+ with known planets/.test(document.querySelector('[data-testid=space-note]')?.textContent ?? ''));
    await page.getByTestId('search').fill('proxima b');
    await page.getByTestId('search-result').filter({ hasText: 'Proxima Centauri b' }).first().click();
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-name').textContent(), 'Proxima Centauri');
    assert.match((await page.getByTestId('star-planets').textContent()) ?? '', /Proxima Centauri b · round its star in 11\.2 days/);
    await (await h.quiet('space-home')).click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    // A click on a star: its panel.
    const acen = await hook<[number, number]>('starToPage', 71456);
    await page.mouse.click(acen[0], acen[1]);
    await page.getByTestId('star-panel').waitFor();
    assert.match((await page.getByTestId('star-name').textContent()) ?? '', /Rigil Kentaurus|Toliman/);
    assert.match((await page.getByTestId('star-distance').textContent()) ?? '', /^4\.3\d light-years$/);
    await h.screenshot('star-map');
    // Dragged: the view turns around the Sun (it stays in the middle; Alpha Centauri moves).
    // (The middle found again: the tool's options bar over the map comes and goes with the tool, flatcity-108.)
    middle = await hook<[number, number]>('spaceMiddle');
    await page.mouse.move(middle[0] + 150, middle[1] + 120);
    await page.mouse.down();
    await page.mouse.move(middle[0] + 250, middle[1] + 160, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const turned = await hook<[number, number]>('starToPage', 71456), sun2 = await hook<[number, number]>('starToPage', 0);
    assert.ok(Math.hypot(sun2[0] - middle[0], sun2[1] - middle[1]) < 1, 'the Sun still in the middle');
    assert.ok(Math.hypot(turned[0] - acen[0], turned[1] - acen[1]) > 3, `Alpha Centauri moved as the view turned (${acen} to ${turned})`);
    // Zoomed in: farther from the middle.
    const proxima0 = await hook<[number, number]>('starToPage', 70666);
    await page.mouse.move(middle[0], middle[1]);
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(200);
    const proxima1 = await hook<[number, number]>('starToPage', 70666);
    assert.ok(Math.hypot(proxima1[0] - middle[0], proxima1[1] - middle[1]) > 1.5 * Math.hypot(proxima0[0] - middle[0], proxima0[1] - middle[1]), 'zooming in spreads the stars out');
    // The view turned around the star chosen.
    await page.getByTestId('star-centre').click();
    await page.waitForTimeout(200);
    const centred = await hook<[number, number]>('starToPage', (await page.evaluate(() => (window as any).__mapmaker.store.selection.id)) as number);
    assert.ok(Math.hypot(centred[0] - middle[0], centred[1] - middle[1]) < 1, 'the chosen star in the middle');
    await (await h.quiet('space-home')).click();
    // Star systems held over time (D111): Alpha Centauri given to a new country from 2150, with the tool.
    await h.newCountry('Terran Union');
    const terra = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Terran Union').id as string);
    await h.setDate('2150');
    await page.getByTestId('tool-systems').click();
    await page.getByTestId('systems-owner').selectOption(terra);
    assert.match((await page.getByTestId('systems-hint').textContent()) ?? '', /held by Terran Union from/);
    await page.waitForTimeout(200);
    const acenNow = await hook<[number, number]>('starToPage', 71456);
    const ringBefore = await page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 14, Math.round((y - r.top) * k) - 14, 29, 29).data);
    }, acenNow);
    await page.mouse.click(acenNow[0], acenNow[1]);
    await page.waitForFunction(([id]) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).get(71456) === id; }, [terra] as const);
    await page.getByTestId('star-holder').waitFor();
    assert.match((await page.getByTestId('star-holder').textContent()) ?? '', /Terran Union/);
    // Its realm glows around it in the country's colour.
    const ringAfter = await page.evaluate(([x, y]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
      return Array.from(c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 14, Math.round((y - r.top) * k) - 14, 29, 29).data);
    }, acenNow);
    let tinted = 0;
    for (let i = 0; i < ringAfter.length; i += 4) if (Math.max(Math.abs(ringAfter[i] - ringBefore[i]), Math.abs(ringAfter[i + 1] - ringBefore[i + 1]), Math.abs(ringAfter[i + 2] - ringBefore[i + 2])) > 12) tinted++;
    assert.ok(tinted > 40, `the realm drawn around Alpha Centauri (${tinted} pixels changed)`);
    // Not before 2150.
    await h.setDate('2149');
    await page.waitForTimeout(150);
    assert.match((await page.getByTestId('star-holder').textContent()) ?? '', /Nobody/);
    await h.setDate('2150');
    // A box with Ctrl around the Sun: every star in it given at once (one undo step).
    const held0 = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).size as number; });
    const sunAt = await hook<[number, number]>('starToPage', 0);
    await page.keyboard.down('Control');
    await page.mouse.move(sunAt[0] - 40, sunAt[1] - 40);
    await page.mouse.down();
    await page.mouse.move(sunAt[0] + 40, sunAt[1] + 40, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up('Control');
    await page.waitForFunction((n) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).size > n + 2; }, held0);
    // Only the stars in the box (the Sun is a system of its own, not of every single star).
    const held1 = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).size as number; });
    assert.ok(held1 < held0 + 120, `the stars in the box, not all of them (${held1 - held0} given)`);
    await h.screenshot('star-map-realm');
    // A lane from the Sun to Alpha Centauri with the Lanes tool (D112): a star, then another.
    await page.getByTestId('tool-lanes').click();
    await page.getByTestId('lanes-owner').selectOption(terra);
    assert.match((await page.getByTestId('lanes-hint').textContent()) ?? '', /Click a star, then another/);
    const sunP = await hook<[number, number]>('starToPage', 0), acenP = await hook<[number, number]>('starToPage', 71456);
    await page.mouse.click(sunP[0], sunP[1]);
    await page.mouse.click(acenP[0], acenP[1]);
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.engine.lanesAt(s.spaceId, s.time).some((l: any) => l.a === 0 && l.b === 71456 && l.progress === 1); });
    await page.getByTestId('star-lane').first().waitFor();
    assert.match((await page.getByTestId('star-lane').first().textContent()) ?? '', /to Sun.*Terran Union/);
    await page.getByTestId('tool-select').click();
    // A shot of the star map, exported: a frame of stars (the Sun bright in its middle).
    const frame = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, s.camera, s.time, s.time, 24, 2);
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Stars', settings));
      const shot = JSON.parse(s.world.get('sequence', id).settings);
      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 360;
      const ctx = canvas.getContext('2d')!;
      B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, 0, B.PASS_DEFS.find((d: any) => d.name === 'all'), 640, 360, null, null);
      const d = ctx.getImageData(0, 0, 640, 360).data;
      let bright = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 450) bright++;
      const mid = Array.from(ctx.getImageData(320, 180, 1, 1).data).slice(0, 3);
      // The separate layers: the realms in the territory fills, the lane in the areas and lines. The
      // stars were given at the shot's first moment: their realm grows in over its first second or so.
      const painted = (pass: string, f: number) => {
        B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, f, B.PASS_DEFS.find((d: any) => d.name === pass), 640, 360, null, null);
        const px = ctx.getImageData(0, 0, 640, 360).data;
        let n = 0;
        for (let i = 3; i < px.length; i += 4) if (px[i] > 30) n++;
        return n;
      };
      const last = shot.frames - 1;
      return { id: id as string, bright, mid, growing: painted('fills', 6), realms: painted('fills', last), lanes: painted('features', last), labels: painted('labels', last) };
    });
    assert.ok(frame.bright > 200, `stars in the exported frame (${frame.bright} bright pixels)`);
    assert.ok(frame.realms > 200 && frame.lanes > 5 && frame.labels > 200, `realms, lanes and names in their own layers (${frame.realms}, ${frame.lanes}, ${frame.labels} pixels)`);
    assert.ok(frame.growing < frame.realms * 0.8, `the realm grows in (${frame.growing} pixels at a quarter of a second, ${frame.realms} at the end)`);
    assert.ok(frame.mid.reduce((a, b) => a + b, 0) > 600, `the Sun in its middle (${frame.mid})`);
    // Back to Earth; the shot and the star map undone.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.chooseMap('Earth');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId)?.kind === 'sphere'; });
    for (let i = 0; i < 10 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space'))); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space')), false, 'the star map undone');
    assert.ok(frame.id);
  });

  await h.step('Space views (D215): the view in three dimensions stays level whatever the chart was turned to; the right button moves the view, the middle button carries it forward and back (D231); ⌂ back to the start, level; a star found by name and the view brought to it; undone', async () => {
    const st = <T,>(f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`) as Promise<T>;
    const hook = <T,>(name: string, ...args: unknown[]) => page.evaluate(([n, a]) => (window as any).__mapmaker[n as string](...(a as unknown[])), [name, args] as const) as Promise<T>;
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-starmap').check();
    await page.getByTestId('new-map-stars').check();
    await page.getByTestId('new-map-name').fill('Level stars');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => !!(window as any).__mapmaker.starToPage(71456));
    // A turn left from the chart is not carried into three dimensions: Alpha Centauri stays where it was.
    const before = await hook<[number, number]>('starToPage', 71456);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, rotation: 40 }); });
    await page.waitForTimeout(150);
    const after = await hook<[number, number]>('starToPage', 71456);
    assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) < 1, `level (${before} then ${after})`);
    // The right button moves the view sideways; it does not turn it.
    const cam0 = await st<{ lon: number; lat: number; zoom: number }>('s.camera');
    const canvas = (await page.getByTestId('map-canvas').boundingBox())!;
    const dragWith = async (button: 'middle' | 'right', dx: number, dy: number) => {
      await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
      await page.mouse.down({ button });
      await page.mouse.move(canvas.x + canvas.width / 2 + dx, canvas.y + canvas.height / 2 + dy, { steps: 6 });
      await page.mouse.up({ button });
      return st<{ lon: number; lat: number; zoom: number; target?: number[] }>('s.camera');
    };
    const cam1 = await dragWith('right', 120, 40);
    assert.deepEqual([cam1.lon, cam1.lat], [cam0.lon, cam0.lat], 'not turned');
    assert.ok(cam1.target && Math.hypot(cam1.target[0], cam1.target[1], cam1.target[2]) > 1, `moved (${cam1.target})`);
    // The middle button (D231) carries the camera forward, dragged up, through the stars: along the way it looks,
    // neither turned nor zoomed; Alpha Centauri, ahead, comes nearer; dragged down as far, back where it was.
    const fwd = [-Math.cos((cam0.lat * Math.PI) / 180) * Math.cos((cam0.lon * Math.PI) / 180), -Math.cos((cam0.lat * Math.PI) / 180) * Math.sin((cam0.lon * Math.PI) / 180), -Math.sin((cam0.lat * Math.PI) / 180)];
    const off = async () => { await page.waitForTimeout(150); const a = await hook<[number, number]>('starToPage', 71456), m = await hook<[number, number]>('spaceMiddle'); return Math.hypot(a[0] - m[0], a[1] - m[1]); };
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, target: undefined }); });
    const cam1b = await st<{ target?: number[] }>('s.camera');
    const from = cam1b.target ?? [0, 0, 0];
    const size0 = await off();
    const cam2 = await dragWith('middle', 0, -60);
    const moved = cam2.target!.map((v, i) => v - from[i]), len = Math.hypot(...moved);
    assert.deepEqual([cam2.lon, cam2.lat, cam2.zoom], [cam0.lon, cam0.lat, cam0.zoom], 'not turned, not zoomed');
    assert.ok(len > 1 && moved.reduce((a, v, i) => a + v * fwd[i], 0) / len > 0.999, `forward (${moved})`);
    const size1 = await off();
    assert.ok(size1 > size0 * 1.05, `nearer: farther from the middle of the picture as it comes nearer (${size0.toFixed(1)} then ${size1.toFixed(1)})`);
    const cam3 = await dragWith('middle', 0, 60);
    assert.ok(cam3.target!.every((v, i) => Math.abs(v - from[i]) < 1e-6), 'back');
    // ⌂: back to the start, level, the whole map in view.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon: 33, lat: -12, zoom: 2.5 }); });
    await (await h.quiet('space-home')).click();
    const home = await st<{ lon: number; lat: number; zoom: number; rotation: number; target?: number[] }>('s.camera');
    assert.deepEqual([home.lon, home.lat, home.zoom, home.rotation, home.target ?? null], [-60, 28, 0, 0, null]);
    // A star found by its name: chosen, in the middle of the view, close enough to see its neighbours.
    await (await h.quiet('space-find')).fill('sirius');
    const first = page.getByTestId('space-find-result').first();
    assert.match((await first.textContent()) ?? '', /^Sirius/);
    await first.click();
    const sel = await st<{ kind: string; id: number }>('s.selection');
    assert.equal(sel.kind, 'star');
    await page.waitForTimeout(150);
    const at = await hook<[number, number]>('starToPage', sel.id), middle = await hook<[number, number]>('spaceMiddle');
    assert.ok(Math.hypot(at[0] - middle[0], at[1] - middle[1]) < 1, 'in the middle');
    assert.ok((await st<number>('s.camera.zoom')) >= 3, 'closer in');
    assert.equal(await page.getByTestId('star-name').textContent(), 'Sirius');
    await h.screenshot('star-found');
    // Back to Earth; the map undone.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.chooseMap('Earth');
    for (let i = 0; i < 6 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space'))); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space')), false);
  });

  await h.step('The solar system: the planets where they are on the date viewed, moving as the date changes; true or compressed distances; a planet\'s panel; side by side, no body on another, turned about its middle, a planet held and its holder over it; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-solar').check();
    await page.getByTestId('new-map-solar-note').waitFor();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; const m = s.world.get('map_space', s.spaceId); return m?.kind === 'space' && JSON.parse(m.settings).space.catalogue === 'solar'; });
    // A new solar system (D208): as photographed; its distances compressed (space-84, D540), here seen true to scale
    // (D540, mapstudio-131: a way to see it, kept on this computer).
    const made = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space; });
    assert.equal(made.scale, 'compressed');
    await (await h.quiet('solar-scale-true')).click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.seenSpace(s.world.get('map_space', s.spaceId)).scale === 'true'; });
    assert.equal(made.look.photo, true);
    assert.equal(made.row.sizes, 'poster');
    await h.setDate('1 January 2030');
    await page.waitForFunction(() => !!(window as any).__mapmaker.starToPage(3));
    const hook = <T,>(name: string, ...args: unknown[]) => page.evaluate(([n, a]) => (window as any).__mapmaker[n as string](...(a as unknown[])), [name, args] as const) as Promise<T>;
    const middle = await hook<[number, number]>('spaceMiddle');
    const sun = await hook<[number, number]>('starToPage', 0);
    assert.ok(Math.hypot(sun[0] - middle[0], sun[1] - middle[1]) < 1, 'the Sun in the middle');
    const names = await page.evaluate(() => (window as any).__mapmaker.spaceNames() as string[]);
    const named = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].filter((n) => names.includes(n));
    // (True to scale, D208, the inner planets crowd round the Sun from afar: their names make room for one another.)
    assert.ok(named.length >= 5 && names.includes('Jupiter') && names.includes('Neptune'), `the planets named (${names.join(', ')})`);
    assert.match((await page.getByTestId('space-note').textContent()) ?? '', /The Sun and the planets on 1 January 2030/);
    // Half a year on, the Earth is on the other side of the Sun; Neptune has hardly moved.
    const earth0 = await hook<[number, number]>('starToPage', 3), neptune0 = await hook<[number, number]>('starToPage', 8);
    await h.setDate('1 July 2030');
    await page.waitForTimeout(200);
    const earth1 = await hook<[number, number]>('starToPage', 3), neptune1 = await hook<[number, number]>('starToPage', 8);
    const side = (p: [number, number]) => [p[0] - middle[0], p[1] - middle[1]];
    const [a, b] = [side(earth0), side(earth1)];
    assert.ok(a[0] * b[0] + a[1] * b[1] < 0, `the Earth across the Sun after half a year (${earth0} to ${earth1})`);
    // (True to scale, half a year carries the Earth two au across and Neptune about half an au along its orbit.)
    assert.ok(Math.hypot(neptune1[0] - neptune0[0], neptune1[1] - neptune0[1]) < Math.hypot(earth1[0] - earth0[0], earth1[1] - earth0[1]) / 2.5, 'Neptune hardly moved');
    await h.screenshot('solar-system');
    // True to scale: the inner planets close in round the Sun; compressed, further out.
    const marsTrue = await hook<[number, number]>('starToPage', 4);
    // The Sun at its true size (D208): a small dot from afar, growing as it is closed in on.
    const sunFar = await hook<number>('starRadius', 0);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 12 }); });
    await page.waitForTimeout(1500);
    const sunNear = await hook<number>('starRadius', 0);
    assert.ok(sunNear > sunFar * 3, `the Sun grows as it is closed in on (${sunFar} to ${sunNear} pixels)`);
    await h.screenshot('solar-true-scale-close');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 0 }); });
    await page.waitForTimeout(300);
    await (await h.quiet('solar-scale-compressed')).click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.seenSpace(s.world.get('map_space', s.spaceId)).scale === 'compressed'; });
    await page.waitForTimeout(200);
    const marsCompressed = await hook<[number, number]>('starToPage', 4);
    assert.ok(Math.hypot(marsTrue[0] - middle[0], marsTrue[1] - middle[1]) < Math.hypot(marsCompressed[0] - middle[0], marsCompressed[1] - middle[1]) * 0.6, 'Mars nearer the Sun when true to scale');
    // Mars's panel: its distance from the Sun on the date viewed.
    const mars = await hook<[number, number]>('starToPage', 4);
    await page.mouse.click(mars[0], mars[1]);
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-name').textContent(), 'Mars');
    assert.match((await page.getByTestId('star-distance').textContent()) ?? '', /^1\.\d\d au \([\d,]+ million km\) on 1 July 2030$/);
    // The large moons (D117): not shown from afar; found by search, and round Jupiter close in.
    assert.ok(!(await page.evaluate(() => (window as any).__mapmaker.spaceNames() as string[])).includes('Io'), 'no moons from afar');
    await page.getByTestId('search').fill('ganymede');
    await page.getByTestId('search-result').filter({ hasText: 'Ganymede' }).first().click();
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-kind').textContent(), 'Moon of Jupiter');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 4.2 }); });
    await page.waitForFunction(() => ['Io', 'Europa', 'Callisto'].every((n) => ((window as any).__mapmaker.spaceNames() as string[]).includes(n)));
    await h.screenshot('jupiter-moons');
    // Side by side (D133): the Sun at the left, the planets in a row at even steps, the Moon below the Earth.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setCamera({ ...s.camera, zoom: 0, rotation: 0, target: undefined }); });
    // (D498, space-22: a way to see the map, kept on this computer: the map itself is not touched, and it is no step of Undo.)
    const stepBeforeRow = await page.evaluate(() => (window as any).__mapmaker.store.journal.undoLabel as string | null);
    await page.getByTestId('view-button').click();
    await page.getByTestId('view-row').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store, m = s.world.get('map_space', s.spaceId); return s.seenSpace(m).layout === 'side-by-side' && JSON.parse(m.settings).space.layout !== 'side-by-side'; });
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.journal.undoLabel as string | null), stepBeforeRow, 'Side by side is no step of Undo');
    await page.waitForTimeout(1500);
    assert.equal(await page.getByTestId('solar-scale').count(), 0, 'no choice of scale side by side');
    // As a poster at first (D208): the Sun's edge at the left, the planets in a row, the dwarf planets below.
    const poster = await Promise.all([0, 3, 4, 5, 8, 9, 101, 102].map((id) => hook<[number, number] | null>('starToPage', id)));
    assert.ok(poster.every((p) => p), 'all drawn, Ceres and Eris too');
    const [psun, pearth, pmars, pjup, pnep, pluto, ceres, eris] = poster as Array<[number, number]>;
    assert.ok(Math.abs(pearth[1] - pjup[1]) < 1 && Math.abs(pnep[1] - pjup[1]) < 1, 'the planets in a row');
    assert.ok(pluto[1] > pjup[1] + 15 && Math.abs(ceres[1] - pluto[1]) < 1 && Math.abs(eris[1] - pluto[1]) < 1, 'the dwarf planets in a row below');
    assert.ok(ceres[0] > pmars[0] && ceres[0] < pjup[0], 'Ceres between Mars and Jupiter');
    assert.ok(psun[0] < pearth[0] - (await hook<number>('starRadius', 0)) * 0.5, 'the Sun\'s disc off to the left');
    assert.ok((await hook<number>('starRadius', 0)) > (await hook<number>('starRadius', 5)) * 6, 'the Sun far larger than Jupiter');
    await h.screenshot('solar-poster');
    // (D5000) No body on another, Saturn with its rings; turned by a right-drag about the middle of the view, the row stays whole.
    const body = async (id: number) => { const p = await hook<[number, number]>('starToPage', id); return { x: p[0], y: p[1], r: (await hook<number>('starRadius', id)) ?? 0 }; };
    const inLine = () => Promise.all([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(body));
    type Body = Awaited<ReturnType<typeof body>>;
    const gapsOf = (bodies: Body[]) => { const wide = (i: number) => bodies[i].r * (i === 6 ? 2.3 : 1); return bodies.slice(1).map((b, i) => b.x - wide(i + 1) - bodies[i].x - wide(i)); };
    const posterGaps = gapsOf((await inLine()).slice(0, 9));
    assert.ok(posterGaps.every((g) => g > 2 && Math.abs(g - posterGaps[1]) < 1.5), `the same gap between every two (${posterGaps.map((g) => g.toFixed(1)).join(', ')})`);
    const canvas = (await page.getByTestId('map-canvas').boundingBox())!, mid = [canvas.x + canvas.width / 2, canvas.y + canvas.height / 2];
    const turned = () => page.evaluate(() => (window as any).__mapmaker.store.camera.rotation as number);
    await page.mouse.move(mid[0] + 300, mid[1] + 150);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(mid[0] - 100, mid[1] + 320, { steps: 12 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(200);
    assert.ok(Math.abs(await turned()) > 45, `turned by the drag (${await turned()})`);
    const upright = await Promise.all([1, 3, 5, 6, 8].map(body));
    for (const b of upright) assert.ok(b.x - b.r >= canvas.x && b.x + b.r <= canvas.x + canvas.width && b.y - b.r >= canvas.y && b.y + b.r <= canvas.y + canvas.height, `in view however it is turned (${JSON.stringify(b)})`);
    const cross = (upright[4].x - upright[0].x) * (mid[1] - upright[0].y) - (upright[4].y - upright[0].y) * (mid[0] - upright[0].x), long = Math.hypot(upright[4].x - upright[0].x, upright[4].y - upright[0].y);
    assert.ok(Math.abs(cross / long) < 1, `the row still through the middle of the view (${(cross / long).toFixed(2)} pixels off)`);
    await h.screenshot('solar-turned');
    // Mars brought to the middle, closed in on and turned: it stays where it is.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 0, rotation: 0, target: undefined }); });
    await page.waitForTimeout(200);
    const marsHome = await body(4);
    await page.mouse.dblclick(marsHome.x, marsHome.y);
    await page.waitForTimeout(300);
    const marsMid = await body(4);
    assert.ok(Math.hypot(marsMid.x - mid[0], marsMid.y - mid[1]) < 2 && Math.abs(marsMid.r / marsHome.r - 1) < 0.01, `Mars brought to the middle (${JSON.stringify([marsMid, mid])})`);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 3 }); });
    await page.waitForTimeout(300);
    const marsNear = await body(4);
    assert.ok(Math.hypot(marsNear.x - mid[0], marsNear.y - mid[1]) < 2 && Math.abs(marsNear.r / marsHome.r - 8) < 0.1, 'eight times as large, still in the middle');
    await page.mouse.move(mid[0] + 300, mid[1] + 150);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(mid[0] + 60, mid[1] + 330, { steps: 12 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(200);
    const marsTurned = await body(4);
    assert.ok(Math.abs(await turned()) > 20 && Math.hypot(marsTurned.x - marsNear.x, marsTurned.y - marsNear.y) < 1 && Math.abs(marsTurned.r / marsNear.r - 1) < 0.01, `Mars where it was, as large (${JSON.stringify([marsNear, marsTurned])})`);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setCamera({ ...s.camera, zoom: 0, rotation: 0, target: undefined }); });
    // As drawn to read well (D133): the Sun at the left, the planets in a row, the same gap between every two, the Moon below the Earth.
    await (await h.quiet('solar-row-open')).click();
    await page.getByTestId('solar-row-sizes').selectOption('styled');
    await page.getByTestId('solar-row-moons').selectOption('all');
    await page.locator('[data-testid=solar-row-dialog] .modal-actions button').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.row?.sizes === 'styled'; });
    await page.waitForTimeout(300);
    const gaps = gapsOf(await inLine());
    assert.ok(gaps.every((g) => g > 5 && Math.abs(g - gaps[0]) < 1.5), `the same gap between every two (${gaps.map((g) => g.toFixed(1)).join(', ')})`);
    const evenly = await body(3), itsMoon = await body(31);
    assert.ok(Math.abs(itsMoon.x - evenly.x) < 1 && itsMoon.y - itsMoon.r > evenly.y + evenly.r, 'the Moon below the Earth, clear of it');
    // No overlapping off (D5000): every body exactly at its place, a step on from the one before; on again, as it was.
    await (await h.quiet('solar-row-open')).click();
    assert.equal(await page.getByTestId('solar-row-apart').getAttribute('aria-pressed'), 'true');
    await page.getByTestId('solar-row-apart').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.row?.apart === false; });
    await page.waitForTimeout(300);
    const row = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 31].map((id) => hook<[number, number]>('starToPage', id)));
    await page.getByTestId('solar-row-apart').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.row?.apart === true; });
    await page.locator('[data-testid=solar-row-dialog] .modal-actions button').click();
    await page.waitForTimeout(300);
    assert.ok(Math.abs((await body(3)).x - evenly.x) < 1, 'on again: as it was');
    const step = row[2][0] - row[1][0];
    for (let i = 1; i <= 9; i++) {
      assert.ok(Math.abs(row[i][1] - row[0][1]) < 1, `body ${i} in the row`);
      assert.ok(Math.abs(row[i][0] - row[i - 1][0] - step) < 1, `body ${i} a step on (${row[i][0] - row[i - 1][0]} against ${step})`);
    }
    assert.ok(step > 40, `room between them (${step} pixels)`);
    assert.ok(Math.abs(row[10][0] - row[3][0]) < 1 && row[10][1] > row[3][1] + 15, 'the Moon below the Earth');
    assert.ok((await page.evaluate(() => (window as any).__mapmaker.spaceNames() as string[])).includes('Io'), 'moons named side by side');
    // Mars held from the date viewed: its holder's name over it, and since when.
    await h.newCountry('Martian Republic');
    const mars2 = await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Martian Republic').id as string);
    await page.getByTestId('tool-systems').click();
    await page.getByTestId('systems-owner').selectOption(mars2);
    // (Mars found again: the tool's options bar shows over the map with the tool in hand and moves it, flatcity-108.)
    const marsAt = await hook<[number, number]>('starToPage', 4);
    await page.mouse.click(marsAt[0], marsAt[1]);
    await page.waitForFunction(([id]) => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).get(4) === id; }, [mars2] as const);
    await page.getByTestId('tool-select').click();
    await page.waitForFunction(() => { const n = (window as any).__mapmaker.spaceNames() as string[]; return n.includes('MARTIAN REPUBLIC') && n.includes('since 2030'); });
    await h.screenshot('solar-side-by-side');
    // Side by side as chosen (D192): sizes and distances true to each other, only the Moon and Titan.
    await (await h.quiet('solar-row-open')).click();
    await page.getByTestId('solar-row-sizes').selectOption('true');
    await page.getByTestId('solar-row-spacing').selectOption('true');
    await page.getByTestId('solar-row-moons').selectOption('chosen');
    await page.getByTestId('solar-row-moon-Moon').check();
    await page.getByTestId('solar-row-moon-Titan').check();
    await page.locator('[data-testid=solar-row-dialog] .modal-actions button').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; const r = JSON.parse(s.world.get('map_space', s.spaceId).settings).space.row; return r?.chosen?.length === 2; });
    await page.waitForTimeout(300);
    const spaced = await Promise.all([0, 6, 8].map((id) => hook<[number, number]>('starToPage', id)));
    const ratio = (spaced[2][0] - spaced[0][0]) / (spaced[1][0] - spaced[0][0]);
    assert.ok(Math.abs(ratio - 30.07 / 9.537) < 0.08, `Neptune three times as far as Saturn (${ratio.toFixed(2)})`);
    const shownNames = await page.evaluate(() => (window as any).__mapmaker.spaceNames() as string[]);
    assert.ok(shownNames.includes('Titan') && !shownNames.includes('Io'), `only the moons chosen: ${shownNames.filter((n) => ['Io', 'Titan', 'Moon'].includes(n)).join(', ')}`);
    const clear = (bodies: Body[], when: string) => gapsOf(bodies).forEach((g, i) => assert.ok(g > 0, `${when}: bodies ${i} and ${i + 1} apart (${g.toFixed(1)})`));
    clear(await inLine(), 'true sizes and distances');
    // How large and how far apart (D216, D5000): every body twice as large; then, closed in on, the spacing fitted (the
    // row from the Sun to Pluto across the screen, the sizes kept) and the sizes (as large as fit without touching).
    const jupiter0 = (await body(5)).r;
    await (await h.quiet('solar-row-open')).click();
    await page.getByTestId('solar-row-size').fill(String(Math.round(Math.log10(2) * 100)));
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return Math.abs(JSON.parse(s.world.get('map_space', s.spaceId).settings).space.row.scale - 2) < 0.01; });
    await page.waitForTimeout(200);
    assert.ok(Math.abs((await body(5)).r / jupiter0 - 2) < 0.05, 'twice as large');
    clear(await inLine(), 'twice as large');
    assert.ok(await page.getByTestId('solar-row-gap-fit').isDisabled(), 'seen whole, the row fits');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 0.5 }); });
    await page.waitForTimeout(200);
    const jupiter1 = (await body(5)).r;
    assert.ok(jupiter1 / jupiter0 > 2.5, 'closed in on, larger still');
    await page.getByTestId('solar-row-gap-fit').click();
    await page.waitForTimeout(300);
    clear(await inLine(), 'the spacing fitted');
    const box = (await page.getByTestId('map-canvas').boundingBox())!;
    const sunB = await body(0), plutoB = await body(9);
    assert.ok(sunB.x - sunB.r >= box.x - 1 && plutoB.x + plutoB.r <= box.x + box.width + 1, `the row on the screen (${sunB.x - sunB.r} to ${plutoB.x + plutoB.r} in ${box.x} to ${box.x + box.width})`);
    assert.ok((plutoB.x + plutoB.r) - (sunB.x - sunB.r) > box.width * 0.85, 'across the screen');
    assert.ok(Math.abs((await body(5)).r / jupiter1 - 1) < 0.05, 'the sizes kept');
    await page.getByTestId('solar-row-size-fit').click();
    await page.waitForTimeout(300);
    const inRow = await inLine();
    clear(inRow, 'the sizes fitted');
    assert.ok(inRow[0].x - inRow[0].r >= box.x && inRow[9].x + inRow[9].r <= box.x + box.width && inRow[9].x + inRow[9].r - inRow[0].x + inRow[0].r > box.width * 0.85, 'the whole row across the screen');
    await h.screenshot('solar-row-fitted');
    await page.locator('[data-testid=solar-row-dialog] .modal-actions button').click();
    // The planets as photographed (D191): chosen in the look, credited.
    await (await h.quiet('space-look')).click();
    await page.getByTestId('sky-photo').check();
    await page.getByTestId('sky-photo-credit').waitFor();
    assert.match((await page.getByTestId('sky-photo-credit').textContent()) ?? '', /Solar System Scope.*CC BY 4\.0/);
    await page.locator('[data-testid=sky-look-dialog] .close').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look.photo === true; });
    await page.waitForTimeout(1500);
    await h.screenshot('solar-photographic');
    // The looks by kind (D217): basic, charts, photographic; through a telescope, the Sun a blazing point of light.
    await (await h.quiet('space-look')).click();
    for (const k of ['basic', 'chart', 'photo']) await page.getByTestId(`sky-kind-${k}`).waitFor();
    assert.equal(await page.getByTestId('sky-kind-photo').getByTestId('sky-preset-photo-telescope').count(), 1);
    assert.equal(await page.getByTestId('sky-kind-chart').getByTestId('sky-preset-chart-antique').count(), 1);
    const sunDisc = (await hook<number>('starRadius', 0)) ?? 0;
    await page.getByTestId('sky-preset-photo-telescope').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look.sunAsStar === true; });
    assert.ok(await page.getByTestId('sky-sunAsStar').isChecked());
    await page.locator('[data-testid=sky-look-dialog] .close').click();
    await page.waitForTimeout(400);
    const sunStar = (await hook<number>('starRadius', 0)) ?? 0;
    assert.ok(sunStar > 0 && sunStar < sunDisc * 0.6, `the Sun a point of light (${sunStar.toFixed(1)} against ${sunDisc.toFixed(1)})`);
    await h.screenshot('solar-telescope');
    // Back to the orbits.
    await page.getByTestId('view-button').click();
    await page.getByTestId('view-orbits').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.seenSpace(s.world.get('map_space', s.spaceId)).layout !== 'side-by-side'; });
    await (await h.quiet('solar-scale')).waitFor();
    // Undone; back to Earth.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.chooseMap('Earth');
    for (let i = 0; i < 24 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space'))); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space')), false);
  });

  await h.step('An invented star map: stars of one\'s own from a seed, made again from the next seed; found by search; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-starmap').check();
    await page.getByTestId('new-map-invented').check();
    await page.getByTestId('new-map-invented-note').waitFor();
    await page.getByTestId('new-map-invented-count').fill('150');
    await page.getByTestId('new-map-invented-seed').fill('5');
    await page.getByTestId('new-map-name').fill('The Reach');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => /150 invented stars within 50 light-years/.test(document.querySelector('[data-testid=space-note]')?.textContent ?? '') && (document.querySelector('[data-testid=space-note]') as HTMLElement | null)?.dataset.seed === '5');
    await page.waitForFunction(() => !!(window as any).__mapmaker.starToPage(1));
    const first = (await page.evaluate(() => (window as any).__mapmaker.starToPage(1))) as [number, number];
    // Found by its name in the search box, chosen, the view turned round it.
    const name = (await page.evaluate(() => (window as any).__mapmaker.spaceNames().find((n: string) => n !== 'Sun' && n !== 'Sol' && !/^KX-/.test(n)))) as string;
    await page.getByTestId('search').fill(name);
    await page.getByTestId('search-result').filter({ hasText: name }).first().click();
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-name').textContent(), name);
    await h.screenshot('invented-stars');
    // (D495) No button on History's map makes the stars again: that is Map Studio's.
    assert.equal(await page.getByTestId('invented-again').count(), 0, 'no remaking on History');
    // Other stars from the next seed, in Map Studio (the whole map in view first, as it was at first).
    await page.getByTestId('studio-map').click();
    await (await h.quiet('space-home')).click();
    await page.waitForTimeout(200);
    const before = (await page.evaluate(() => (window as any).__mapmaker.starToPage(1))) as [number, number];
    assert.ok(first, 'the first star drawn on History');
    await page.getByTestId('invented-again').click();
    await page.waitForFunction(() => (document.querySelector('[data-testid=space-note]') as HTMLElement | null)?.dataset.seed === '6');
    await (await h.quiet('space-home')).click();
    await page.waitForTimeout(200);
    const other = (await page.evaluate(() => (window as any).__mapmaker.starToPage(1))) as [number, number];
    assert.ok(Math.hypot(other[0] - before[0], other[1] - before[1]) > 2, 'other stars');
    // Undone; back to Earth.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.chooseMap('Earth');
    for (let i = 0; i < 6 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space'))); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space')), false);
  });

  await h.step('The Milky Way: the whole galaxy in three dimensions, its arms and places; rendered until it looks like a photograph, kept, and seen flat as the map; back to three dimensions and to the render; its own look; drawn flat without the graphics card (D434); the Orion Nebula found and its panel; star systems held in a box by a country; a frame of it; another galaxy of one\'s own; undone', async () => {
    // (Without a graphics card, as on the Windows build machine, a view of the galaxy still being drawn holds the page
    // for half a minute or more at a time, and every click and wait waits on it: in this step they wait up to five
    // minutes, D436.)
    page.setDefaultTimeout(300000);
    // (D3015: the Milky Way of new maps has the new look: here a small one, made by the same code in half a minute.)
    await page.evaluate(() => (window as any).__mapmaker.setLook6('tiny'));
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-milkyway').check();
    await page.getByTestId('new-map-galaxy-note').getByTestId('help-q').hover();
    assert.match((await page.getByTestId('help-pop').innerText()) ?? '', /33 famous places/);
    await page.mouse.move(0, 0); // (its words close when the mouse leaves the ?)
    await page.getByTestId('new-map-galaxy-systems').fill('400');
    await page.getByTestId('new-map-create').click();
    // (Made in Map Studio, D235; drawn on in History. Without a graphics card the galaxy's first frames there hold the
    // page for half a minute or more, and the click waits on them.)
    await page.getByTestId('studio-history').click({ timeout: 300000 });
    // (Waited for by the clock, not by frames: without a graphics card the browser's first frames of the galaxy are slow.)
    const slow = { timeout: 180000, polling: 500 };
    // (So after the view moves it is left to rest, all its samples taken, before its buttons are used: the new view's
    // drawing begun first, unless it already has been, then done. Without a graphics card on Windows, a click on a view
    // still being drawn waited more than half a minute, D436.)
    const rested = async () => {
      await page.waitForFunction(() => !(window as any).__mapmaker.galaxyVolume()?.drawn?.done, undefined, { timeout: 10000, polling: 200 }).catch(() => undefined);
      await page.waitForFunction(() => !!(window as any).__mapmaker.galaxyVolume()?.drawn?.done, undefined, { timeout: 600000, polling: 1000 });
    };
    await page.waitForFunction(() => /The Milky Way · 400 star systems and 33 places · rings every 10,000 light-years/.test(document.querySelector('[data-testid=space-note]')?.textContent ?? ''), undefined, slow);
    // The galaxy in three dimensions (D434): drawn by the graphics card, a sample more each frame while the view rests.
    await page.waitForFunction(() => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= 6, undefined, slow);
    // (Without a graphics card the first frames at full size take half a minute, and a click then waits on them: so
    // the view is left to rest, all its samples taken, before it is looked at and its buttons used.)
    await page.waitForFunction(() => !!(window as any).__mapmaker.galaxyVolume()?.drawn?.done, undefined, { timeout: 600000, polling: 1000 });
    await page.waitForFunction(() => !!(window as any).__mapmaker.starToPage(1), undefined, slow);
    const where = () => page.evaluate(() => [(window as any).__mapmaker.starToPage(1), (window as any).__mapmaker.starToPage(0)]) as Promise<Array<[number, number]>>;
    const colours = async () => {
      const [m, s] = await where();
      return page.evaluate(([mx, my, sx, sy]) => {
        const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
        // (The mean colour of a small square, clear of the place's own mark.)
        const at = (px: number, py: number) => { const d = c.getContext('2d')!.getImageData(Math.round((px - r.left) * k) - 4, Math.round((py - r.top) * k) - 4, 9, 9).data; const o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { o[0] += d[i]; o[1] += d[i + 1]; o[2] += d[i + 2]; } return o.map((v) => v / 81); };
        // (Round the middle: a fifth of the way from the middle to the Sun; the sky: a corner below the buttons.)
        return { middle: at(mx + 10, my + 10), bulge: at(mx + (sx - mx) * 0.2, my + (sy - my) * 0.2), sky: at(r.right - 14, r.top + 60) };
      }, [m[0], m[1], s[0], s[1]]);
    };
    // (D495) Rendered, seen flat or in three dimensions, in Map Studio: on History the map shows only its picture, its
    // choices behind the ☰, and nothing there renders it again.
    assert.equal(await page.getByTestId('galaxy-render').count(), 0, 'no Render… on History');
    await page.getByTestId('studio-map').click();
    await rested();
    const working = await colours();
    assert.ok(working.middle[0] > 200 && working.bulge[0] > working.bulge[2] * 1.1 && working.sky[0] + working.sky[1] + working.sky[2] < 60, `a bright middle, yellow round it, dark sky (${JSON.stringify(working)})`);
    await h.screenshot('milky-way');
    // Rendered from this view (as large as the view, quickly): kept with the project and shown flat as the map.
    await page.getByTestId('galaxy-render').click();
    await page.getByTestId('galaxy-render-panel').waitFor();
    await page.getByTestId('galaxy-render-size').selectOption('1');
    await page.getByTestId('galaxy-render-quality').selectOption('48');
    await page.getByTestId('galaxy-render-start').click();
    await page.getByTestId('galaxy-rendering').waitFor({ timeout: 180000 });
    await page.waitForFunction(() => !(window as any).__mapmaker.galaxyRenderJob() && (window as any).__mapmaker.galaxyVolume()?.picture, undefined, { timeout: 1800000, polling: 1000 });
    const kept = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.render; });
    assert.ok(kept.file && kept.width > 100 && kept.samples === 48 && kept.shape === 'milkyway|2' && kept.lens === 15, `kept with the map (${JSON.stringify(kept)})`);
    await page.waitForTimeout(300);
    const rendered = await colours();
    for (const part of ['middle', 'bulge'] as const) for (let c = 0; c < 3; c++) assert.ok(Math.abs(rendered[part][c] - working[part][c]) < 60, `rendered, the same galaxy at ${part} (${JSON.stringify(rendered)} against ${JSON.stringify(working)})`);
    await h.screenshot('milky-way-render');
    // Back to three dimensions, and to the render again.
    await (await h.quiet('galaxy-to-3d')).click();
    await page.waitForFunction(() => !(window as any).__mapmaker.galaxyVolume()?.picture, undefined, slow);
    await (await h.quiet('galaxy-to-picture')).click();
    await page.waitForFunction(() => (window as any).__mapmaker.galaxyVolume()?.picture, undefined, slow);
    // Its own look: the atlas's symbols explained; the lines as rings; the galaxy dustier, which the render does not show until rendered again; undone.
    await (await h.quiet('space-look')).click();
    await page.getByTestId('galaxy-look-dialog').waitFor();
    await page.getByTestId('galaxy-legend').waitFor();
    await page.getByTestId('galaxy-look-galaxyGrid').selectOption('rings');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look?.galaxyGrid === 'rings'; }, undefined, slow);
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setGalaxyAppearance(w, s.spaceId, { dust: 2 })); });
    await page.getByTestId('galaxy-look-stale').waitFor({ timeout: 60000 });
    await page.getByTestId('undo').click();
    await page.getByTestId('undo').click();
    await page.getByTestId('galaxy-look-stale').waitFor({ state: 'detached', timeout: 60000 });
    // (Each undo goes to the project in turn: the lines are as at first once the second is done.)
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look?.galaxyGrid ?? 'atlas') === 'atlas'; }, undefined, slow);
    await page.getByTestId('galaxy-look-close').click();
    // Without the graphics card's galaxy in three dimensions: its picture from above, which comes with the software (D3015).
    await (await h.quiet('galaxy-to-3d')).click();
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.setGalaxyVolume(false); m.store.setCamera({ ...m.store.camera, zoom: m.store.camera.zoom + 0.0001 }); });
    await page.waitForFunction(() => (window as any).__mapmaker.galaxyPicture()?.size === 4096, undefined, slow);
    await page.waitForTimeout(250);
    const flat = await colours();
    assert.ok(flat.middle[0] > 200 && flat.bulge[0] > flat.bulge[2] * 1.15 && flat.sky[0] + flat.sky[1] + flat.sky[2] < 60, `drawn flat: a bright middle, yellow round it, dark sky (${JSON.stringify(flat)})`);
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.setGalaxyVolume(true); m.store.setCamera({ ...m.store.camera, zoom: 0 }); });
    // (The galaxy in three dimensions set up again: its first frames as slow, so it too is left to rest first.)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.waitForFunction(() => !!(window as any).__mapmaker.galaxyVolume()?.drawn?.done, undefined, { timeout: 600000, polling: 1000 });
    // (Drawn on in History again.)
    await page.getByTestId('studio-history').click();
    await rested();
    // A place found by search: its kind and distances.
    await page.getByTestId('search').fill('orion nebula');
    await page.getByTestId('search-result').filter({ hasText: 'Orion Nebula' }).first().click();
    await page.getByTestId('star-panel').waitFor();
    assert.equal(await page.getByTestId('star-kind').textContent(), 'Nebula');
    assert.match((await page.getByTestId('star-distance').textContent()) ?? '', /1,344 light-years/);
    // Star systems given to a country with the Star systems tool and a box. (The view at the nebula left to rest first,
    // and the whole map's view again after ⌂.)
    await rested();
    await (await h.quiet('space-home')).click({ timeout: 300000 });
    await rested();
    const empire = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.execute((w: any) => (window as any).__mapmaker.bench.commands.createEntity(w, { type_id: 'polity', name: 'Galactic Empire', color: '#c0392b' })); });
    await page.getByTestId('tool-systems').click({ timeout: 300000 });
    await page.getByTestId('systems-owner').selectOption(empire, { timeout: 300000 });
    const sun = (await page.evaluate(() => (window as any).__mapmaker.starToPage(0))) as [number, number];
    await page.keyboard.down('Control');
    await page.mouse.move(sun[0] - 70, sun[1] - 70);
    await page.mouse.down();
    await page.mouse.move(sun[0] + 70, sun[1] + 70, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up('Control');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).size >= 3; });
    const held = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.engine.systemsAt(s.spaceId, s.time).size as number; });
    assert.ok(held < 433 / 2, `the systems in the box, not all of them (${held} of 433)`);
    await page.getByTestId('tool-select').click();
    await h.screenshot('milky-way-realm');
    // A frame of it: the glow and the realm in their layers.
    const frame = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, s.camera, s.time, s.time, 24, 2);
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Galaxy', settings));
      const shot = JSON.parse(s.world.get('sequence', id).settings);
      const c = document.createElement('canvas'); c.width = 640; c.height = 360;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      const painted = (pass: string) => {
        B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, shot.frames - 1, B.PASS_DEFS.find((d: any) => d.name === pass), 640, 360, null, null);
        const px = ctx.getImageData(0, 0, 640, 360).data;
        let n = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 30 && px[i] + px[i + 1] + px[i + 2] > 120) n++;
        return n;
      };
      return { all: painted('all'), realms: painted('fills') };
    });
    assert.ok(frame.all > 3000 && frame.realms > 50, `the galaxy and its realm in the frame (${frame.all}, ${frame.realms})`);
    await rested();
    // A galaxy of one's own: two arms (D3029: it has the new look too: a small one again).
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').check();
    await page.getByTestId('new-map-galaxy-arms').fill('2');
    await page.getByTestId('new-map-galaxy-seed').fill('3');
    // (Today's kind of galaxy, made at once: the Galaxy Studio is the other way, D489.)
    await page.getByRole('button', { name: 'Make one now' }).click();
    // (Made in Map Studio, D235, and made again there from the next seed: its button is Map Studio's alone, D495.)
    await page.waitForFunction(() => /A galaxy of your own · 600 star systems/.test(document.querySelector('[data-testid=space-note]')?.textContent ?? ''), undefined, slow);
    await page.getByTestId('studio-map').click(); // (dialogs-139: made from History's window, the map stays in History)
    await rested();
    await page.getByTestId('galaxy-again').click({ timeout: 300000 });
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.seed === 4; }, undefined, slow);
    await rested();
    await h.screenshot('galaxy-own');
    await page.evaluate(() => (window as any).__mapmaker.setLook6('shipped'));
    // Undone; back to Earth.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.chooseMap('Earth', { timeout: 300000 });
    for (let i = 0; i < 14 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space'))); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space')), false);
    page.setDefaultTimeout(30000);
  });

  await h.step('How the stars look (D130, D131, D132): presets from their pictures, any part changed, a look by chance; the map as a flat chart, moved and turned; realms as territories, a front where two at war meet; stars twinkling in a shot, an SVG frame of it; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-starmap').check();
    await page.getByTestId('new-map-stars').check();
    await page.getByTestId('new-map-name').fill('Looks');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    await page.waitForFunction(() => !!(window as any).__mapmaker.starToPage(71456));
    const hook = <T,>(name: string, ...args: unknown[]) => page.evaluate(([n, a]) => (window as any).__mapmaker[n as string](...(a as unknown[])), [name, args] as const) as Promise<T>;
    const look = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look ?? null; });
    // Two realms side by side from 2300: the Sun's and Alpha Centauri's (blue and green).
    await h.setDate('2300');
    await h.newCountry('Solar Compact');
    await h.newCountry('Centauri Free State');
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, C = m.bench.commands, mode = { kind: 'change', t: s.time };
      const id = (n: string) => s.world.all('entity').find((e: any) => e.name === n).id;
      s.execute((w: any) => C.updateEntity(w, id('Solar Compact'), { color: '#3a7bd5' }));
      s.execute((w: any) => C.updateEntity(w, id('Centauri Free State'), { color: '#2bb673' }));
      s.execute((w: any) => C.holdStars(w, { spaceId: s.spaceId, stars: [0], entity: id('Solar Compact'), mode, label: 'the Sun' }));
      s.execute((w: any) => C.holdStars(w, { spaceId: s.spaceId, stars: [71456, 71453, 70666], entity: id('Centauri Free State'), mode, label: 'Alpha Centauri' }));
      s.set({ selection: null });
    });
    // As a flat chart (D131), with the button on the map: the Sun in the middle, Alpha Centauri (3.1 light-years
    // toward the galactic centre, 3.0 the other way along the plane) to the right and as far down.
    // (D498, space-22: the chart is a way to see the map, kept on this computer; the map itself stays as it was.)
    await (await h.quiet('quiet-view-chart')).click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store, m = s.world.get('map_space', s.spaceId); return s.seenSpace(m).look?.chart === true && !JSON.parse(m.settings).space.look?.chart; });
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: 1, rotation: 0, target: undefined }); });
    await page.waitForTimeout(200);
    const middle = await hook<[number, number]>('spaceMiddle'), sun = await hook<[number, number]>('starToPage', 0), acen = await hook<[number, number]>('starToPage', 71456);
    assert.ok(Math.hypot(sun[0] - middle[0], sun[1] - middle[1]) < 1, 'the Sun in the middle');
    const dx = acen[0] - sun[0], dy = acen[1] - sun[1];
    assert.ok(dx > 20 && dy > 20 && Math.abs(dx / dy - 3.093 / 3.015) < 0.03, `Alpha Centauri right and down, as far each way (${dx}, ${dy})`);
    // The realms meet between the two (nearer the Sun: three stars reach out from Alpha Centauri): their border
    // there, in the two colours mixed. Looked for along the line between them, and a little to each side.
    const along = () => page.evaluate(([a, b]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
      const img = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, out: number[] = [];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      for (let t = 0.15; t <= 0.85; t += 0.25 / len) for (let o = -4; o <= 4; o++) {
        const x = Math.round((a[0] + (b[0] - a[0]) * t + nx * o - r.left) * k), y = Math.round((a[1] + (b[1] - a[1]) * t + ny * o - r.top) * k), i = (y * c.width + x) * 4;
        out.push(img[i], img[i + 1], img[i + 2], 255);
      }
      return out;
    }, [sun, acen] as const);
    const fronts = (px: number[]) => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 190 && px[i] - px[i + 1] > 80 && px[i + 2] < 120) n++; return n; };
    const peace = await along();
    assert.equal(fronts(peace), 0, 'no front in peace');
    let mixed = 0;
    for (let i = 0; i < peace.length; i += 4) if (peace[i + 1] > peace[i] + 40 && peace[i + 2] > peace[i] + 40 && peace[i + 1] > 100) mixed++;
    assert.ok(mixed > 8, `their border between them (${mixed} pixels)`);
    // At war (from the realm's panel): the border between them a front.
    await page.locator('.list-panel .row', { hasText: 'Solar Compact' }).first().click();
    await page.getByTestId('entity-panel').waitFor();
    await page.getByTestId('relation-new').click();
    await page.getByTestId('relation-kind').selectOption({ label: 'at war with' });
    await page.getByTestId('relation-other').selectOption({ label: 'Centauri Free State' });
    await page.getByTestId('relation-add').click();
    await page.getByTestId('relation-row').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.waitForTimeout(250);
    const war = fronts(await along());
    assert.ok(war > 8, `a front where they meet (${war} pixels)`);
    // The realms' names written over them.
    const names = await page.evaluate(() => (window as any).__mapmaker.spaceNames() as string[]);
    assert.ok(names.includes('Sun'), 'star names still written');
    await h.screenshot('stars-chart-front');
    // Moved with a drag (on a chart a drag moves it); turned with a right-drag round its middle.
    await page.mouse.move(middle[0] + 120, middle[1] + 90);
    await page.mouse.down();
    await page.mouse.move(middle[0] + 160, middle[1] + 70, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    const sun2 = await hook<[number, number]>('starToPage', 0);
    assert.ok(Math.abs(sun2[0] - sun[0] - 40) < 1.5 && Math.abs(sun2[1] - sun[1] + 20) < 1.5, `moved with the pointer (${sun} to ${sun2})`);
    await page.mouse.move(middle[0] + 200, middle[1]);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(middle[0], middle[1] + 200, { steps: 8 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(150);
    const rot = await page.evaluate(() => (window as any).__mapmaker.store.camera.rotation as number);
    assert.ok(Math.abs(rot - 90) < 2, `turned a quarter of the way round (${rot})`);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, rotation: 0, target: undefined }); });
    // How the stars look: the presets, each shown as a small picture of stars.
    await (await h.quiet('space-look')).click();
    await page.getByTestId('sky-look-dialog').waitFor();
    assert.ok((await page.locator('[data-testid^=sky-preset-]').count()) >= 15);
    const patch = (at: [number, number], r: number) => page.evaluate(([x, y, r]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, b = c.getBoundingClientRect(), k = c.width / b.width;
      const w = Math.round(2 * r * k);
      return Array.from(c.getContext('2d')!.getImageData(Math.round((x - b.left - r) * k), Math.round((y - b.top - r) * k), w, w).data);
    }, [at[0], at[1], r] as const);
    const before = await patch(sun, 30);
    await page.getByTestId('sky-preset-neon').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look?.preset === 'neon'; });
    let l = await look();
    assert.equal(l.colours, 'vivid');
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.seenSpace(s.world.get('map_space', s.spaceId)).look.chart as boolean; }), true, 'a look\'s preset keeps it seen as a chart');
    assert.match((await page.getByTestId('undo').getAttribute('title')) ?? '', /Stars: Neon/);
    await page.waitForTimeout(150);
    const after = await patch(sun, 30);
    let changed = 0;
    for (let i = 0; i < after.length; i += 4) if (Math.abs(after[i] - before[i]) + Math.abs(after[i + 1] - before[i + 1]) + Math.abs(after[i + 2] - before[i + 2]) > 40) changed++;
    assert.ok(changed > 200, `drawn in the new look (${changed} pixels)`);
    // Any part of it: the stars' shape and spikes.
    await page.getByTestId('sky-shape').selectOption('diamond');
    await page.getByTestId('sky-spikes').selectOption('4');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; const l = JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look; return l.shape === 'diamond' && l.spikes === 4; });
    // Stars twinkling, as far as they can (the slider to its end).
    await page.getByTestId('sky-twinkle').focus();
    await page.keyboard.press('End');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look.twinkle === 1; });
    // (D545, space-21: the map's own way is folded in the drawer.)
    await page.getByTestId('sky-seen').evaluate((d) => { (d as HTMLDetailsElement).open = true; });
    await page.getByTestId('sky-3d').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.look.chart === false; });
    await h.screenshot('stars-look-dialog');
    await page.getByTestId('sky-close').click();
    // A shot of a still moment: its frames differ only by the stars' twinkling; an SVG frame of it, the realms' borders as lines.
    const shotOut = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const settings = B.defaultShot(s.spaceId, s.camera, s.time, s.time, 24, 2);
      const id = s.execute((w: any) => B.commands.createSequence(w, 'Twinkling', settings));
      const shot = JSON.parse(s.world.get('sequence', id).settings);
      const frame = (f: number) => {
        const canvas = document.createElement('canvas');
        canvas.width = 640; canvas.height = 360;
        const ctx = canvas.getContext('2d')!;
        B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, f, B.PASS_DEFS.find((d: any) => d.name === 'all'), 640, 360, null, null);
        return ctx.getImageData(0, 0, 640, 360).data;
      };
      const a = frame(0), b = frame(9), c = frame(0);
      let differ = 0, same = true;
      for (let i = 0; i < a.length; i += 4) { if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) differ++; if (a[i] !== c[i]) same = false; }
      const svg = await B.svgFrame({ world: s.world, engine: s.engine, shot, shotName: 'Twinkling', frame: 0, scale: 0.5 });
      return { differ, same, paths: (svg.svg.match(/<path/g) ?? []).length, skipped: svg.skipped };
    });
    assert.ok(shotOut.differ > 30, `stars twinkle from frame to frame (${shotOut.differ} pixels)`);
    assert.ok(shotOut.same, 'the same frame drawn twice is the same picture');
    assert.ok(shotOut.paths > 0, `an SVG frame with its lines (${shotOut.paths} paths, skipped: ${shotOut.skipped.join(', ')})`);
    // Undone; back to Earth.
    await h.chooseMap('Earth');
    for (let i = 0; i < 30 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space'))); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.kind === 'space')), false);
  });

  await h.step('The Earth through geological time (D134): made from the New map dialog; Pangaea 250 million years ago, its moment named; dates as how long ago; the seas of the last ice age lower, more land; a frame of it exported; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-paleo').check();
    assert.match((await page.getByTestId('new-map-paleo-note').textContent()) ?? '', /540 million years ago to today/);
    await page.getByTestId('new-map-create').click();
    // (D4031) Its small picture in the list of maps comes (once its row is in sight).
    await page.locator('[data-testid^="map-row-"].sel').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => (document.querySelector('[data-testid^="map-row-"].sel canvas') as HTMLCanvasElement | null)?.dataset.drawn !== undefined, null, { timeout: 60_000 });
    await page.getByTestId('studio-history').click(); // (made in Map Studio, D235; drawn on in History)
    // At Pangaea, its moment named; the timeline over all of deep time.
    await page.waitForFunction(() => /250 million years ago · Permo-Triassic Boundary/.test(document.querySelector('[data-testid=paleo-note]')?.textContent ?? ''));
    assert.equal(await page.getByTestId('current-date').inputValue(), '250 million years ago');
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.store.timeline.start < -5e8), 'the timeline reaches 540 million years back');
    // Land and sea as they were: the cells PALEOMAP has highest and deepest then, drawn as land and as sea.
    const colours = (when: string) => page.evaluate((when) => {
      const m = (window as any).__mapmaker, s = m.store;
      const t = m.bench.gregorian.parse(when).instant, g = s.terrainOf(s.world.get('map_space', s.spaceId), t).grid;
      let hi = 0, lo = 0;
      for (let k = 0; k < g.data.length; k++) { if (g.data[k] > g.data[hi]) hi = k; if (g.data[k] < g.data[lo]) lo = k; }
      const ll = (k: number) => [-180 + ((k % g.width) + 0.5) * (360 / g.width), 90 - (Math.floor(k / g.width) + 0.5) * (180 / g.height)];
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width, ctx = c.getContext('2d')!;
      const px = (lonlat: number[]) => { const p = m.lonLatToPage(lonlat[0], lonlat[1]); return p ? Array.from(ctx.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data) : null; };
      return { land: px(ll(hi)), sea: px(ll(lo)) };
    }, when);
    const pangaea = await colours('250 Ma');
    assert.ok(pangaea.sea && pangaea.sea[2] > pangaea.sea[0] + 20, `the deepest sea drawn blue (${pangaea.sea})`);
    assert.ok(pangaea.land && pangaea.land[0] + pangaea.land[1] > pangaea.sea![0] + pangaea.sea![1] + 60, `the highest land drawn as land (${pangaea.land})`);
    await h.screenshot('paleo-pangaea');
    // Dates read and written as how long ago; the seas of the last ice age: lower, so more of the map is land.
    const seaShare = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let sea = 0;
      for (let i = 0; i < d.length; i += 16) if (d[i + 2] > d[i] + 25 && d[i + 2] >= d[i + 1]) sea++;
      return sea / (d.length / 16);
    });
    await h.setDate('2000');
    await page.waitForFunction(() => /Holocene/.test(document.querySelector('[data-testid=paleo-note]')?.textContent ?? ''));
    await page.waitForTimeout(300);
    const today = await seaShare();
    await h.setDate('21 ka');
    await page.waitForFunction(() => /21,000 years ago · Pleistocene, the Last Glacial Maximum · the sea 130 m lower than today/.test(document.querySelector('[data-testid=paleo-note]')?.textContent ?? ''));
    assert.equal(await page.getByTestId('current-date').inputValue(), '21,000 years ago');
    await page.waitForTimeout(300);
    const iceAge = await seaShare();
    assert.ok(iceAge < today - 0.004, `less sea 21,000 years ago (${(iceAge * 100).toFixed(1)}% of the picture against ${(today * 100).toFixed(1)}%)`);
    await h.screenshot('paleo-ice-age');
    // Frames of shots, as exported: each drawn at its own moment (today's Earth, the Cretaceous, Pangaea differ).
    const frames = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const ground = await B.terrainFor(s.world, s.spaceId);
      const draw = (when: string) => {
        const t = B.gregorian.parse(when).instant;
        const shot = B.defaultShot(s.spaceId, { lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' }, t, t, 24, 1);
        const canvas = document.createElement('canvas');
        canvas.width = 640; canvas.height = 320;
        const ctx = canvas.getContext('2d')!;
        B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, 0, B.PASS_DEFS.find((d: any) => d.name === 'all'), 640, 320, null, ground);
        return Array.from(ctx.getImageData(0, 0, 640, 320).data);
      };
      const sea = (d: number[]) => { let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i] + 25 && d[i + 2] >= d[i + 1]) n++; return n / (d.length / 4); };
      const differ = (a: number[], b: number[]) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n / (a.length / 4); };
      const now = draw('2000'), cretaceous = draw('100 Ma'), pangaea = draw('250 Ma');
      return { sea: [sea(now), sea(cretaceous), sea(pangaea)], d1: differ(now, cretaceous), d2: differ(cretaceous, pangaea) };
    });
    assert.ok(frames.sea.every((x) => x > 0.45 && x < 0.85), `mostly sea at every moment (${frames.sea.map((x) => x.toFixed(2))})`);
    assert.ok(frames.d1 > 0.05 && frames.d2 > 0.05, `each moment its own Earth (${frames.d1.toFixed(3)}, ${frames.d2.toFixed(3)} of the picture differs)`);
    // Undone; back to Earth.
    await h.chooseMap('Earth');
    for (let i = 0; i < 8 && (await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => JSON.parse(m.settings).paleo))); i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => JSON.parse(m.settings).paleo)), false);
    await h.setDate('1900');
  });

  await h.step('Playing history: the date moves on at the speed chosen, pauses where it is, Space plays and pauses, going round at the end; the date shown stays still as it changes', async () => {
    await page.getByTestId('studio-history').click();
    const year = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.time.day / 365.2425 + 1970; }) as Promise<number>;
    const was = await page.evaluate(() => (window as any).__mapmaker.store.time);
    await h.setDate('1 January 1800');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: 100 }, speedChosen: true }); }); // (D537: the speeds sit in the Play ▾ menu)
    await page.getByTestId('history-play').click();
    await page.waitForTimeout(600);
    const a = await year();
    await page.waitForTimeout(400);
    const b = await year();
    assert.ok(a > 1820 && b > a + 15, `history plays on at 100 years a second (${a.toFixed(1)}, then ${b.toFixed(1)})`);
    await page.getByTestId('history-play').click();
    const c = await year();
    await page.waitForTimeout(300);
    assert.equal(await year(), c, 'paused where it was');
    // Space plays and pauses (not while typing).
    await page.locator('body').press('Space');
    await page.waitForTimeout(300);
    assert.ok((await year()) > c + 10, 'Space plays');
    await page.locator('body').press('Space');
    const d = await year();
    await page.waitForTimeout(250);
    assert.equal(await year(), d, 'and pauses');
    // Going round: from near the end of the timeline back to its beginning.
    const span = await page.evaluate(() => (window as any).__mapmaker.store.timeline) as { start: number; end: number };
    await page.evaluate((y) => { const s = (window as any).__mapmaker.store; s.setTime({ day: Math.round((y - 1970) * 365.2425), ms: 0 }); }, span.end - 5);
    { const more = page.getByTestId('history-play-more'); if (await more.isVisible()) await more.click(); await page.getByTestId('history-loop').click(); } // (D537: in the Time bar behind Play's ▾)
    await page.getByTestId('history-play').click();
    await page.waitForFunction((st) => { const s = (window as any).__mapmaker.store; const y = s.time.day / 365.2425 + 1970; return y < st + 60; }, span.start, { timeout: 5000 });
    await page.getByTestId('history-play').click();
    { const more = page.getByTestId('history-play-more'); if (await more.isVisible()) await more.click(); await page.getByTestId('history-loop').click(); } // (D537: in the Time bar behind Play's ▾)
    // The date shown stays still as it changes: the day's and the year's digits keep their places
    // (a short month and a long one, a one-digit day and a two-digit one), and while playing no time of day.
    const placed = async (date: string) => {
      await page.evaluate((d) => { const s = (window as any).__mapmaker.store, B = (window as any).__mapmaker.bench; s.setTime(B.gregorian.parse(d).instant); }, date);
      await page.getByTestId('steady-date').waitFor();
      return page.evaluate(() => {
        const r = (sel: string) => document.querySelector(`[data-testid=steady-date] ${sel} .sd-text`)!.getBoundingClientRect();
        return { dayRight: r('.sd-day').right, yearRight: r('.sd-year').right, year: document.querySelector('[data-testid=steady-date] .sd-year .sd-text')!.textContent };
      });
    };
    await page.getByTestId('history-play').click(); // (D539: written steady only while playing)
    const p1 = await placed('1 May 1833'), p2 = await placed('28 September 1866');
    await page.getByTestId('history-play').click();
    assert.ok(Math.abs(p1.dayRight - p2.dayRight) < 0.5 && Math.abs(p1.yearRight - p2.yearRight) < 0.5, `the day and the year stay where they are (${JSON.stringify([p1, p2])})`);
    await page.evaluate(() => (window as any).__mapmaker.store.setTime({ day: -40000, ms: 3_600_000 * 5 }));
    await page.getByTestId('history-play').click();
    await page.waitForTimeout(200);
    assert.equal(await page.locator('[data-testid=steady-date] .sd-time').count(), 0, 'no time of day while playing');
    await page.getByTestId('history-play').click();
    // Leaving world-building stops it.
    await page.getByTestId('history-play').click();
    await h.goto('shots');
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.historyPlay.on), false);
    await page.getByTestId('studio-history').click();
    await page.evaluate((t) => (window as any).__mapmaker.store.setTime(t), was);
  });

  await h.step('Importing borders: two GeoJSON maps of their years; their dates from the names; the first the starting map, the second the changes at its date; countries going on by name; a shot of the whole history in one click; undone', async () => {
    await page.getByTestId('studio-history').click();
    const box = (w: number, so: number, e: number, n: number) => [[w, so], [e, so], [e, n], [w, n], [w, so]];
    const map = (features: Array<[string, number[][]]>) => JSON.stringify({ type: 'FeatureCollection', features: features.map(([name, ring]) => ({ type: 'Feature', properties: { NAME: name, POP: 1 }, geometry: { type: 'Polygon', coordinates: [ring] } })) });
    await page.getByTestId('countries-more').click();
    await page.getByTestId('open-import-borders').click();
    await page.getByTestId('import-borders').waitFor();
    await page.getByTestId('import-borders-files').setInputFiles([
      { name: 'isles_1750.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(map([['Kingdom of Wester', box(-150, -50, -140, -40)], ['Easter Isles', box(-140, -50, -130, -40)]])) },
      { name: 'isles_1720.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(map([['Kingdom of Wester', box(-150, -50, -145, -40)], ['Easter Isles', box(-145, -50, -130, -40)]])) },
    ]);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid=import-borders-file]').length === 2);
    // Sorted by their years (from the names), the first the starting map; names from NAME.
    const rows = await page.getByTestId('import-borders-file').allTextContents();
    assert.match(rows[0], /isles_1720\.geojson.*the starting map/);
    assert.match(rows[1], /isles_1750\.geojson/);
    assert.equal(await page.getByTestId('import-borders-name').inputValue(), 'NAME');
    assert.match((await page.getByTestId('import-borders-summary').textContent()) ?? '', /isles_1720\.geojson: 2 countries/);
    await page.getByTestId('import-borders-go').click();
    await page.getByTestId('import-borders').waitFor({ state: 'detached', timeout: 60000 });
    const owners = (lon: number, lat: number, years: number[]) => page.evaluate(([lon, lat, years]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const f = s.world.arrangement(s.spaceId).locate(B.lonLatToVec(lon, lat));
      return (years as number[]).map((y) => { const v = s.engine.partitionState(s.spaceId, s.layerId, B.gregorian.fromCivil({ year: y })).get(f)?.value; return v ? s.world.get('entity', v).name : null; });
    }, [lon, lat, years] as const) as Promise<Array<string | null>>;
    assert.deepEqual(await owners(-142, -45, [1600, 1760]), ['Easter Isles', 'Kingdom of Wester'], 'Wester takes the middle from 1750');
    assert.deepEqual(await owners(-148, -45, [1600, 1760]), ['Kingdom of Wester', 'Kingdom of Wester']);
    assert.deepEqual(await owners(-135, -45, [1600, 1760]), ['Easter Isles', 'Easter Isles']);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').filter((e: any) => e.name === 'Kingdom of Wester').length), 1, 'one country going on');
    await h.screenshot('import-borders');
    // A shot of the whole history in one click: from the first change to the last (a little either side), at an
    // even pace, the year counting up, every change animated; then taken away again.
    await h.goto('shots');
    await page.getByTestId('new-shot-history').click();
    await page.getByTestId('shot-editor').waitFor();
    const whole = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store;
      const row = s.world.get('sequence', s.shotId), st = JSON.parse(row.settings);
      const times = s.engine.changeInstants().filter((t: any) => Number.isFinite(t.day));
      return { name: row.name, from: st.time[0].at[0], to: st.time[st.time.length - 1].at[0], ease: [...new Set(st.time.map((k: any) => k.ease))], mode: st.transitions.mode, frames: st.frames, fps: st.fps, precision: st.overlays.find((o: any) => o.kind === 'date').datePrecision, first: times[0].day, last: times[times.length - 1].day, frame: s.shotFrame, standing: st.standing };
    });
    assert.equal(whole.name, 'Whole history');
    assert.equal(whole.frame, whole.frames - 1, 'opens on its last frame, where the countries stand (D522)');
    assert.ok(whole.from < whole.first && whole.first - whole.from <= Math.max(30, (whole.last - whole.first) * 0.02) + 1, 'from just before the first change');
    assert.ok(whole.to > whole.last && whole.to - whole.last <= Math.max(30, (whole.last - whole.first) * 0.02) + 1, 'to just after the last');
    assert.deepEqual([whole.ease, whole.mode, whole.precision, whole.fps], [['linear'], 'all', 'year', 24]);
    const years = (whole.to - whole.from) / 365.2425;
    // (D9008) The dates as long as ever; the film stands at its ends on top of them, as much as is wanting: a second at
    // least before the first change and after the last.
    const before = Math.round(24 * whole.standing.before), after = Math.round(24 * whole.standing.after), dates = whole.frames - before - after;
    assert.equal(dates, Math.max(2, Math.round(24 * Math.max(10, Math.min(120, years / 8)))), `a second for every eight years (${years.toFixed(0)} years in ${whole.frames} frames, ${before} and ${after} of them standing)`);
    const frameOf = (day: number) => before + ((day - whole.from) / (whole.to - whole.from)) * (dates - 1);
    assert.ok(frameOf(whole.first) >= 23 && whole.frames - frameOf(whole.last) >= 24, `the first change at frame ${frameOf(whole.first).toFixed(1)}, the last at ${frameOf(whole.last).toFixed(1)} of ${whole.frames}`);
    await page.getByTestId('undo').click();
    await h.saved();
    await page.getByTestId('studio-history').click();
    // Undone: one step for each map.
    for (let i = 0; i < 2; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').some((e: any) => e.name === 'Kingdom of Wester')), false);
  });

  await h.step('Importing a dataset that dates each shape: its from and to properties found, the history at once (a country splitting, another only for a while), one undo step', async () => {
    await page.getByTestId('studio-history').click();
    const box = (w: number, so: number, e: number, n: number) => [[w, so], [e, so], [e, n], [w, n], [w, so]];
    const shapes: Array<[string, string, string, number[][]]> = [
      ['Old Wester', '1886-01-01', '1918-11-11', box(-150, -60, -130, -52)],
      ['Old Wester', '1918-11-12', '', box(-150, -60, -140, -52)],
      ['New Easter', '1918-11-12', '', box(-140, -60, -130, -52)],
      ['Brief Norther', '1950', '1990', box(-150, -50, -130, -46)],
    ];
    const text = JSON.stringify({ type: 'FeatureCollection', features: shapes.map(([name, from, to, ring]) => ({ type: 'Feature', properties: { CNTRY_NAME: name, GWSDATE: from, GWEDATE: to }, geometry: { type: 'Polygon', coordinates: [ring] } })) });
    await page.getByTestId('countries-more').click();
    await page.getByTestId('open-import-borders').click();
    await page.getByTestId('import-borders').waitFor();
    await page.getByTestId('import-borders-files').setInputFiles([{ name: 'cshapes-like.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(text) }]);
    await page.getByTestId('import-borders-dated').waitFor();
    assert.equal(await page.getByTestId('import-borders-dated').isChecked(), true, 'its dates found and used');
    assert.equal(await page.getByTestId('import-borders-from').inputValue(), 'GWSDATE');
    assert.equal(await page.getByTestId('import-borders-to').inputValue(), 'GWEDATE');
    assert.match((await page.getByTestId('import-borders-summary').textContent()) ?? '', /4 dated shapes of 3 countries, from 1 January 1886/);
    await page.getByTestId('import-borders-go').click();
    await page.getByTestId('import-borders').waitFor({ state: 'detached', timeout: 60000 });
    const owners = (lon: number, lat: number, years: number[]) => page.evaluate(([lon, lat, years]) => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const f = s.world.arrangement(s.spaceId).locate(B.lonLatToVec(lon, lat));
      return (years as number[]).map((y) => { const v = s.engine.partitionState(s.spaceId, s.layerId, B.gregorian.fromCivil({ year: y })).get(f)?.value; return v ? s.world.get('entity', v).name : null; });
    }, [lon, lat, years] as const) as Promise<Array<string | null>>;
    assert.deepEqual(await owners(-135, -56, [1800, 1910, 1930]), ['Old Wester', 'Old Wester', 'New Easter'], 'split in 1918; the earliest shapes the starting map');
    assert.deepEqual(await owners(-145, -56, [1800, 2020]), ['Old Wester', 'Old Wester']);
    assert.deepEqual(await owners(-140, -48, [1940, 1960, 1991]), [null, 'Brief Norther', null], 'there from 1950 to the end of 1990');
    // One undo step for the whole dataset.
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('entity').some((e: any) => e.name === 'Old Wester' || e.name === 'New Easter')), false);
  });

  await h.step('The planetary engine (D152): a stage run in workers from the interface returns a picture; the same bytes from one worker as from three; made once, then reused; a change it does not read reuses it, one it reads does not', async () => {
    const r = await page.evaluate(async () => {
      const P = (window as any).__mapmaker.bench.planet;
      const earth = P.definitionFromPreset('earthlike');
      const first = await P.preview(earth, { level: 5, width: 256, height: 128 });
      const again = await P.preview(earth, { level: 5, width: 256, height: 128 });
      const plates = { ...earth, tectonics: { ...earth.tectonics, plates: 20 } };
      const samePicture = await P.preview(plates, { level: 5, width: 256, height: 128 });
      const tilted = await P.preview({ ...earth, body: { ...earth.body, tiltDeg: 60 } }, { level: 5, width: 256, height: 128 });
      const one = await P.preview(earth, { level: 5, width: 256, height: 128, workers: 1 });
      const three = await P.preview(earth, { level: 5, width: 256, height: 128, workers: 3 });
      return { first, again, samePicture, tilted, one, three };
    });
    assert.equal(r.first.cached, false);
    assert.ok(Math.abs(r.first.equator - 416) < 5, `the equator's yearly sunlight (${r.first.equator})`);
    assert.ok(Math.abs(r.first.pole - 173) < 5, `the pole's (${r.first.pole})`);
    assert.ok(Math.abs(r.first.min - r.first.pole) < 2 && Math.abs(r.first.max - 416) < 3, 'least at the poles, most at the equator');
    assert.equal(r.again.cached, true, 'made once, then reused');
    assert.equal(r.samePicture.cached, true, 'the number of plates does not change the sunlight');
    assert.equal(r.tilted.cached, false, 'the tilt does');
    assert.ok(r.tilted.pole > r.first.pole + 50, 'more tilt, more sunlight at the poles over the year');
    assert.equal(r.one.workers, 1);
    assert.equal(r.three.workers, 3);
    assert.equal(r.one.hash, r.first.hash, 'one worker gives the same bytes');
    assert.equal(r.three.hash, r.first.hash, 'three workers give the same bytes');
  });

  await h.step('Plate tectonics (D153): a planet\'s history run in a worker from the interface; its heights now and 100 million years ago, its plates; the same from one worker as from two', async () => {
    const r = await page.evaluate(async () => {
      const P = (window as any).__mapmaker.bench.planet;
      const o = { level: 4, width: 192, height: 96, durationMyr: 100, frameEveryMyr: 50 };
      const now = await P.preview('earthlike', { ...o, layer: 'elevation' });
      const then = await P.preview('earthlike', { ...o, layer: 'elevation', frame: 0 });
      const plates = await P.preview('earthlike', { ...o, layer: 'plates' });
      const crust = await P.preview('earthlike', { ...o, layer: 'crust' });
      const one = await P.preview('earthlike', { ...o, layer: 'elevation', workers: 1 });
      return { now, then, plates, crust, one };
    });
    assert.ok(r.now.min < -3000 && r.now.max > 500, `deep sea and land (${r.now.min} to ${r.now.max} m)`);
    assert.notEqual(r.then.hash, r.now.hash, 'the planet 100 million years ago is not the planet now');
    assert.equal(r.plates.cached, false);
    // (Plates split and new ones form as the history goes on, D154.)
    assert.ok(r.plates.min >= 0 && r.plates.max < 250 && Number.isInteger(r.plates.max), `plates by number (${r.plates.min}..${r.plates.max})`);
    assert.ok(r.crust.min >= 1 && r.crust.max <= 3, `oceanic, continental and arc crust (${r.crust.min}..${r.crust.max})`);
    assert.equal(r.one.hash, r.now.hash, 'the same history in another worker');
  });

  await h.step('The Planet Studio (D156): a simulated planet from the New map dialog, worked out by itself from the moment it opens and seen from space (D257), its sea from its water and its land unchanged by what the climate reads (D258); a preset explained; a slider moved and what follows; its history simulated in workers, its relief and plates through time; used for a map whose land and sea follow the history on its timeline; undone', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByRole('button', { name: '+ Map' }).click();
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-sim').check();
    assert.match((await page.getByTestId('new-map-sim-note').textContent()) ?? '', /Pick a starting world/);
    await page.getByTestId('new-map-name').fill('Testa Prime');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('planet-studio').waitFor();
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    // A planet always on screen (D257): worked out by itself from the moment the studio opens, seen from space; what
    // the picture waits for is said over it, and there is no button to press for it.
    await page.getByTestId('studio-status').waitFor();
    assert.match(await text('studio-status'), /^Working out the planet…/);
    assert.equal(await page.getByTestId('studio-layer').inputValue(), 'satellite');
    assert.equal(await page.getByTestId('studio-simulate').count(), 0, 'nothing to press');
    // (A new planet's seed is drawn at random: one seed here, so that the test is of the same planet every time.)
    // (D541, planets-34: the seed is in step 3.)
    await page.getByTestId('studio-step-interior').click();
    await page.getByTestId('studio-seed').fill('7');
    // A preset, explained; what follows from it.
    // (planets-44, D913: the kinds in the "Start from ▾" menu.)
    await page.getByTestId('studio-start-from').click();
    await page.getByTestId('studio-preset-young-volcanic').click();
    assert.match(await text('studio-explain'), /billion years old/);
    assert.match(await text('studio-readout-year'), /^365\.\d days$/);
    assert.match(await text('studio-readout-interior'), /moving plates/);
    // Farther from the star: less sunlight, colder; the slider says why.
    const degrees = async () => Number((await text('studio-readout-temperature')).match(/^(-?[\d,]+) °C/)![1].replace(',', ''));
    const warm = await degrees();
    await page.getByTestId('studio-step-star').click();
    await page.getByTestId('studio-control-distance').fill('700');
    assert.match(await text('studio-explain'), /Farther from the star, less light/);
    assert.ok(await degrees() < warm - 10, `colder farther out (${await degrees()} °C from ${warm})`);
    assert.match(await text('studio-readout-year'), /days$/);
    assert.ok(await page.getByTestId('studio-orbit').isVisible(), 'the orbit over the habitable zone');
    await page.getByTestId('studio-control-distance').fill('630');
    // A value the physics works out, set by hand (D164): the year, with Kepler's beside it; then given back.
    const kepler = await text('studio-readout-year');
    await page.getByTestId('studio-override-year-on').check();
    await page.getByTestId('studio-override-year-value').fill('400');
    assert.match(await text('studio-readout-year'), /^400\.0 days \(set by hand; Kepler's law gives [\d,]+\.\d\)$/);
    assert.match(await text('studio-override-year-natural'), /^the physics gives [\d,]+\.\d days$/);
    assert.match(await text('studio-override-year'), /my own value/);
    await page.getByTestId('studio-override-year-on').uncheck();
    assert.equal(await text('studio-readout-year'), kepler);
    // (D4025) A second star: close by (the planet round both, in a shorter year), far off (the year as before), taken away.
    assert.equal(await page.getByTestId('studio-star2').count(), 0);
    const alone = await text('studio-readout-star');
    await page.getByTestId('studio-add-star').click();
    assert.match(await text('studio-readout-star'), /^A yellow star like the Sun and an orange star, together [\d.]+ × the Sun's light$/);
    assert.ok(parseFloat(await text('studio-readout-year')) < parseFloat(kepler) * 0.9, await text('studio-readout-year'));
    await page.getByTestId('studio-control-star2Where').selectOption('companion');
    assert.equal(await text('studio-readout-year'), kepler);
    assert.equal(await text('studio-value-star2Distance'), '100');
    await page.getByTestId('studio-star2-remove').click();
    assert.deepEqual([await text('studio-readout-year'), await text('studio-readout-star'), await page.getByTestId('studio-star2').count()], [kepler, alone, 0]);
    // A shorter history, for the test: 200 million years.
    await page.getByTestId('studio-step-history').click();
    await page.getByTestId('studio-control-span').fill('408');
    assert.equal(await text('studio-value-span'), '200');
    // Simulated in workers, by itself (D257): half a second after the last change to what the land is made from, the
    // history is made again (the run for the settings before dropped); the planet seen from space when it is done.
    const drawn = (prefix: string) => page.waitForFunction((p) => ((document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '').startsWith(p), prefix, { timeout: 180_000 });
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    // (Nothing waited for any more, and the planet seen from space drawn anew since `was`.)
    const settled = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 240_000 });
    await page.getByTestId('studio-status').waitFor();
    assert.match(await text('studio-status'), /^Working out the (planet|new land)…/);
    await settled('');
    // (A new planet is of the second calculation, D258: its history reads no climate, so there is none to give it.)
    assert.equal(await page.getByTestId('studio-rerun-climate').count(), 0);
    assert.equal(await page.getByTestId('studio-simulate').count(), 0, 'still nothing to press');
    // Where the sea stands: from the planet's water, an amount, over the land as it is.
    assert.match(await text('studio-readout-sea'), /^\d+ % of the surface under 1\.72 km of water \(the Earth's: 2\.62 km\)$/);
    assert.match(await text('studio-when'), /^Today/);
    assert.match(await text('studio-legend'), /^Today's land seen from space/);
    // Seen from space: the sea in blues over most of this planet, the land in its own colours, lit by its relief.
    const seen = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let sea = 0, all = 0;
      const land = new Set<string>();
      for (let k = 0; k < d.length; k += 4 * 7) { all++; if (d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15) sea++; else land.add(`${d[k] >> 3},${d[k + 1] >> 3},${d[k + 2] >> 3}`); }
      return { sea: sea / all, land: land.size };
    });
    assert.ok(seen.sea > 0.5 && seen.sea < 0.95, `the sea in blue over most of it (${seen.sea.toFixed(2)})`);
    assert.ok(seen.land > 30, `the land in many colours (${seen.land})`);
    await h.screenshot('planet-studio-space');
    // Where the picture has land and where sea, as a string to compare.
    const landOf = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      // (Open sea 0, land 1; ice 2, on land or on the sea, D260: it comes and goes with the climate, not with the land.)
      let s = '';
      for (let k = 0; k < d.length; k += 4 * 53) s += d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15 ? '0' : d[k] > 190 && d[k + 1] > 200 && d[k + 2] > 200 ? '2' : '1';
      return s;
    });
    // (Places that are open sea in one picture and land in the other.)
    const differ = (a: string, b: string) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && a[i] !== '2' && b[i] !== '2') n++; return n / a.length; };
    const first = await drawnNow(), land0 = await landOf();
    // A setting only the climate reads (the cloud cover): the picture drawn again on the same land, no history made.
    await page.getByTestId('studio-step-air').click();
    await page.getByTestId('studio-control-clouds').fill('800');
    await page.waitForFunction((was) => { const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? ''; return d.startsWith('satellite:') && d !== was; }, first, { timeout: 120_000 });
    assert.equal(await page.getByTestId('studio-progress').count(), 0, 'no history made for the clouds');
    assert.equal(await page.getByTestId('studio-status').count(), 0);
    assert.ok(differ(land0, await landOf()) < 0.02, `the same land and sea under another climate (${differ(land0, await landOf()).toFixed(3)})`);
    await page.getByTestId('studio-control-clouds').fill('500');
    await page.waitForFunction((was) => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn === was, first, { timeout: 120_000 });
    // (D4027) The air's other gases beside carbon dioxide: nitrogen the rest, never more than the whole air, no history made for them.
    const gas = async (id: string, v: string) => { await page.getByTestId(`studio-value-${id}`).click(); await page.getByTestId(`studio-type-${id}`).fill(v); await page.getByTestId(`studio-type-${id}`).press('Enter'); };
    assert.deepEqual([await text('studio-value-co2'), await text('studio-air-rest')], ['10,000 parts in a million', 'The rest, 77 %, is nitrogen.']);
    await gas('co2', '970000');
    assert.equal(await text('studio-value-co2'), '781,198 parts in a million', 'as much as there is room for');
    assert.match(await text('studio-air-rest'), /^These gases fill the whole air/);
    await gas('co2', '10000'); await gas('o2', '0'); await gas('ch4', '1000');
    assert.deepEqual([await text('studio-value-o2'), await text('studio-value-ch4'), await text('studio-air-rest')], ['0 parts in a million', '1,000 parts in a million', 'The rest, 98 %, is nitrogen.']);
    assert.equal(await page.getByTestId('studio-progress').count(), 0, 'no history made for the gases');
    await gas('ch4', '1.9'); await gas('o2', '209500');
    await page.waitForFunction((was) => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn === was, first, { timeout: 120_000 });
    // A setting the land is made from (the plates): the land made again by itself, said over the picture meanwhile.
    await page.getByTestId('studio-step-interior').click();
    await page.getByTestId('studio-control-plates').fill('650');
    assert.equal(await text('studio-value-plates'), '20');
    await page.getByTestId('studio-status').waitFor();
    assert.match(await text('studio-status'), /^Working out the new land….*the picture is of the land before the change/);
    await settled(first);
    assert.ok(differ(land0, await landOf()) > 0.1, `other land and sea (${differ(land0, await landOf()).toFixed(3)})`);
    // Back as it was: the history made before is still at hand, and its picture.
    await page.getByTestId('studio-control-plates').fill('500');
    assert.equal(await text('studio-value-plates'), '16');
    await page.waitForFunction((was) => !document.querySelector('[data-testid=studio-status]') && (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn === was, first, { timeout: 240_000 });
    assert.ok(differ(land0, await landOf()) < 0.001, 'the land as it was');
    // The settings the land is made from carry a mark; the others none (D258).
    assert.equal(await page.locator('label:has([data-testid=studio-control-plates]) .studio-land').count(), 1);
    await page.getByTestId('studio-step-air').click();
    assert.equal(await page.locator('label:has([data-testid=studio-control-clouds]) .studio-land').count(), 0);
    assert.equal(await page.locator('label:has([data-testid=studio-control-water]) .studio-land').count(), 0);
    assert.equal(await page.getByTestId('studio-control-ocean').count(), 0, 'no share of sea to set: it follows from the water');
    // More water (D258): the same land under a higher sea, with no history made; what stands out of it stood out before.
    const share = async () => Number((await text('studio-readout-sea')).match(/^(\d+) %/)?.[1] ?? NaN);
    const share0 = await share();
    // (D295: an Earth-like planet's land is low, as the Earth's: a little more water drowns much of it, and 2.3 times
    // the Earth's water, as this step gave it before, all of it.)
    await page.getByTestId('studio-control-water').fill('630');
    assert.equal(await text('studio-value-water'), '1.15');
    await page.waitForFunction((was) => { const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? ''; return d.startsWith('satellite:') && d !== was; }, first, { timeout: 120_000 });
    assert.equal(await page.getByTestId('studio-progress').count(), 0, 'no history made for the water');
    assert.equal(await page.getByTestId('studio-status').count(), 0);
    await page.waitForFunction((was) => Number((document.querySelector('[data-testid=studio-readout-sea]')?.textContent ?? '').match(/^(\d+) %/)?.[1] ?? NaN) > was, share0);
    const flooded = await landOf();
    let drowned = 0, risen = 0;
    for (let i = 0; i < land0.length; i++) { if (land0[i] === '1' && flooded[i] === '0') drowned++; if (land0[i] === '0' && flooded[i] === '1') risen++; }
    assert.ok(drowned > 20, `land drowned (${drowned} places)`);
    // (Told by the picture's colours: along a shore a pixel or two changes colour with the land's cover, as the
    // climate under more sea is another. The land itself under more water is checked cell by cell in the unit tests.)
    assert.ok(risen <= land0.length * 0.005 && risen < drowned / 10, `nothing risen from the sea (${risen} places of ${land0.length}, ${drowned} drowned)`);
    assert.match(await text('studio-water-note'), /^The sea covers \d+ % of the surface\.$/);
    // No water at all: a dry world, all of it land with its relief (and, the plates no longer moving, other land).
    await page.getByTestId('studio-control-water').fill('0');
    assert.equal(await text('studio-value-water'), '0.00');
    await page.getByTestId('studio-status').waitFor();
    await settled(await drawnNow());
    assert.equal(await text('studio-readout-sea'), 'none: all land');
    assert.match(await text('studio-readout-interior'), /a single rigid lid/);
    const dry = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let sea = 0, all = 0;
      const land = new Set<string>();
      for (let k = 0; k < d.length; k += 4 * 7) { all++; if (d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15) sea++; else land.add(`${d[k] >> 3},${d[k + 1] >> 3},${d[k + 2] >> 3}`); }
      return { sea: sea / all, land: land.size };
    });
    assert.ok(dry.sea < 0.02, `no sea (${dry.sea.toFixed(3)})`);
    assert.ok(dry.land > 8, `its relief in the shading (${dry.land} tones)`);
    await h.screenshot('planet-studio-dry');
    // The water it had: the history made before is at hand, and its picture.
    await page.getByTestId('studio-control-water').fill('523');
    assert.equal(await text('studio-value-water'), '0.66');
    await page.waitForFunction((was) => !document.querySelector('[data-testid=studio-status]') && (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn === was, first, { timeout: 240_000 });
    // The other layers at every step: the relief of today, then the plates, then the plates 200 million years ago.
    await page.getByTestId('studio-layer').selectOption('elevation');
    await drawn('elevation:');
    assert.match(await text('studio-when'), /^Today/);
    assert.match(await text('studio-legend'), /Height above the sea/);
    await h.screenshot('planet-studio-relief');
    await page.getByTestId('studio-layer').selectOption('plates');
    await drawn('plates:');
    await page.getByTestId('studio-frame').fill('0');
    await drawn('plates:0:');
    // With the sea's level then, from the ocean's water (D159).
    assert.match(await text('studio-when'), /^200 million years ago · sea (as today|[\d,]+ m (higher|lower))/);
    const colours = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      const seen = new Set<string>();
      for (let k = 0; k < d.length; k += 4 * 97) seen.add(`${d[k]},${d[k + 1]},${d[k + 2]}`);
      return seen.size;
    });
    assert.ok(colours >= 6, `plates in their colours (${colours})`);
    // That moment's own climate and life (D167): its biomes and its land seen from space, worked out from the climate
    // it had over its own land and sea; a layer kept for today alone says so. Then back to today. (What the layers
    // are made from is told in the Explore step; the layers themselves are chosen at any step.)
    await page.getByTestId('studio-step-explore').click();
    await page.getByTestId('studio-layer').selectOption('biome');
    await drawn('biome:0:');
    assert.match(await text('studio-legend'), /^200 million years ago: Biomes: [a-z ,]+…( · click a place to ask why)?$/);
    assert.match(await text('studio-past-note'), /that moment's own/);
    await page.getByTestId('studio-layer').selectOption('satellite');
    await drawn('satellite:0:');
    assert.match(await text('studio-legend'), /^The land 200 million years ago seen from space: its biomes/);
    await h.screenshot('planet-studio-past-biomes');
    await page.getByTestId('studio-layer').selectOption('koppen');
    await drawn('koppen:');
    // (D258: every layer of the climate, the water and the life at that moment; the crust's age for the present alone.)
    assert.match(await text('studio-legend'), /^200 million years ago: Köppen-Geiger climates/);
    await page.getByTestId('studio-layer').selectOption('crustAge');
    await drawn('crustAge:');
    assert.match(await text('studio-legend'), /^Today's \(this layer is worked out for the present alone\): Red young, blue old/);
    await page.getByTestId('studio-frame').fill('8');
    assert.match(await text('studio-when'), /^Today/);
    // Today's climate over today's land and sea (D157): the year's mean, and the first and seventh months.
    await page.getByTestId('studio-layer').selectOption('temperature');
    await drawn('temperature:-1:');
    assert.match(await text('studio-legend'), /^Temperature at the surface: -?\d+ °C to \d+ °C/);
    await page.getByTestId('studio-layer').selectOption('temperatureMonth');
    await page.getByTestId('studio-month').selectOption('6');
    await drawn('temperatureMonth:6:');
    // Rain over the year (D158).
    await page.getByTestId('studio-layer').selectOption('precipitation');
    await drawn('precipitation:');
    assert.match(await text('studio-legend'), /Rain and snow over the year: \d+ to [\d,]+ mm/);
    // Today's water: lakes, rivers, wetlands and ice (D159); and the sea's level shown with each moment.
    await page.getByTestId('studio-layer').selectOption('water');
    await drawn('water:');
    assert.match(await text('studio-legend'), /salt lakes/);
    // Today's biomes (D160): Köppen's climates, the biomes, the land seen from space; plants after a red dwarf's light.
    await page.getByTestId('studio-layer').selectOption('koppen');
    await drawn('koppen:');
    assert.match(await text('studio-legend'), /Köppen-Geiger climates: .*Af/);
    await page.getByTestId('studio-layer').selectOption('satellite');
    await drawn('satellite:-1:');
    assert.match(await text('studio-legend'), /^Today's land seen from space/);
    const green = await page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn);
    await page.getByTestId('studio-step-life').click();
    await page.getByTestId('studio-control-vegetation').selectOption('red-dwarf');
    await page.waitForFunction((was) => { const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? ''; return d.startsWith('satellite:') && d !== was; }, green, { timeout: 60_000 });
    assert.match(await text('studio-legend'), /a red dwarf: dark red/);
    await page.getByTestId('studio-control-vegetation').selectOption('earth');
    await page.getByTestId('studio-step-explore').click();
    // Why is this here? (D161): a place clicked, explained.
    const box = (await page.getByTestId('studio-canvas').boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.getByTestId('studio-card').waitFor({ timeout: 60_000 });
    assert.match(await text('studio-card'), /The ground[\s\S]*Plates[\s\S]*Climate/);
    await h.screenshot('planet-studio-why');
    // Edits with their geological explanation, gathered and then worked out together (D163): volcanic islands from a
    // hotspot placed at a point 100 million years ago and a crater 30 million years ago wait in a list with what
    // follows; nothing runs until the one re-run, which goes on from the history's checkpoint before the earlier of
    // them; the crust they made shown as edited; before and after side by side.
    await page.getByTestId('studio-step-edit').click();
    await page.mouse.click(box.x + box.width * 0.62, box.y + box.height * 0.6);
    await page.waitForFunction(() => /Place: /.test(document.querySelector('[data-testid=studio-edit-place]')?.textContent ?? ''));
    await page.getByTestId('studio-edit-kind').selectOption('hotspot');
    await page.getByTestId('studio-edit-when').fill('100');
    await page.getByTestId('studio-edit-add').click();
    const placed = await text('studio-edit-place');
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.waitForFunction((was) => (document.querySelector('[data-testid=studio-edit-place]')?.textContent ?? '') !== was, placed);
    await page.getByTestId('studio-edit-kind').selectOption('crater');
    await page.getByTestId('studio-edit-when').fill('30');
    await page.getByTestId('studio-edit-add').click();
    assert.equal(await page.getByTestId('studio-pending-edit').count(), 2);
    assert.match(await text('studio-pending'), /Volcanoes grow where the plate passes over the plume[\s\S]*A basin with a raised rim/);
    // The crater is made on the crust clicked on today's map, where its plate had it 30 million years ago (D164).
    if (await page.getByTestId('studio-edit-moved').count()) assert.match(await text('studio-edit-moved'), /^ Made where the crust clicked on the map of today was 30 million years ago: [\d.]+° [NS], [\d.]+° [EW], [\d,]+ km from there/);
    // Each with its consequences estimated in numbers from the history shown (D164).
    assert.equal(await page.getByTestId('studio-estimate').count(), 2);
    assert.match(await text('studio-pending'), /The plate there moves[\s\S]*Volcanic rockabout [\d,.]+( million)? km³[\s\S]*A basinabout [\d,]+ km across and [\d,]+ m deep at first/);
    assert.match(await text('studio-status'), /2 edits are waiting/);
    assert.equal(await page.getByTestId('studio-progress').count(), 0, 'nothing is worked out before the re-run');
    assert.match(await text('studio-rerun'), /\(2 edits\)/);
    await page.getByTestId('studio-rerun').click();
    await page.waitForFunction(() => !document.querySelector('[data-testid=studio-progress]') && !document.querySelector('[data-testid=studio-stale]'), null, { timeout: 180_000 });
    const resumedAt = Number((await text('studio-resumed')).match(/went on from (\d+) million years ago/)?.[1]);
    assert.ok(resumedAt >= 100 && resumedAt < 150, `went on from the checkpoint before the hotspot (${resumedAt} Ma)`);
    assert.equal(await page.getByTestId('studio-pending').count(), 0);
    // What the edits made, measured against the history before them (D164).
    await page.getByTestId('studio-consequences').waitFor({ timeout: 180_000 });
    assert.equal(await page.getByTestId('studio-consequence').count(), 2);
    assert.match(await text('studio-consequences'), /Highest ground within [\d,]+ km( of [\d.]+° [NS], [\d.]+° [EW])?-?[\d,]+ m → -?[\d,]+ m/);
    assert.match(await text('studio-consequences'), /\(estimated\)/);
    assert.match(await text('studio-consequences-planet'), /Land today[\d.]+ → [\d.]+ % of the surface[\s\S]*Crust the edits made, today[\d,.]+( million)? km²/);
    await page.getByTestId('studio-step-explore').click();
    await page.getByTestId('studio-layer').selectOption('provenance');
    await drawn('provenance:');
    const edited = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let k = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] === 240 && d[i + 1] === 150 && d[i + 2] === 40) k++;
      return k;
    });
    assert.ok(edited > 0, `the crust the edit made, in orange (${edited} pixels)`);
    await page.getByTestId('studio-compare').check();
    await page.waitForFunction(() => ((document.querySelector('[data-testid=studio-canvas-before]') as HTMLCanvasElement)?.dataset.drawn ?? '').startsWith('provenance:'), null, { timeout: 60_000 });
    await h.screenshot('planet-studio-edit');
    await page.getByTestId('studio-compare').uncheck();
    // Used for a map: its land and sea follow the history on its timeline.
    const seaShare = (await share()) / 100;
    await page.getByTestId('studio-use').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 180_000 });
    await page.waitForFunction(() => { const n = document.querySelector('[data-testid=sim-note]'); return n?.textContent === 'Today' && /^(Testa Prime, simulated|$)/.test(n.getAttribute('title') ?? ''); });
    // (D4031) Its small picture in the list of maps comes (once its row is in sight), however long its history took to make.
    await page.locator('[data-testid^="map-row-"].sel').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => (document.querySelector('[data-testid^="map-row-"].sel canvas') as HTMLCanvasElement | null)?.dataset.drawn !== undefined, null, { timeout: 60_000 });
    const r = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, space = s.world.get('map_space', s.spaceId);
      const now = s.terrainOf(space, m.bench.gregorian.parse('2000').instant), then = s.terrainOf(space, m.bench.gregorian.parse('150 Ma').instant);
      let differ = 0;
      for (let k = 0; k < now.grid.data.length; k += 13) if (now.grid.data[k] !== then.grid.data[k]) differ++;
      // The land's share by area (each row of the grid by its latitude's width: counted cell by cell, land near the
      // poles counts several times over, and a planet with a polar continent read 0.34 for 0.27; D306).
      let land = 0, all = 0;
      const gw = now.grid.width, gh = now.grid.height;
      for (let j = 0; j < gh; j++) { const w = Math.cos((0.5 - (j + 0.5) / gh) * Math.PI); for (let i = 0; i < gw; i++) { all += w; if (now.grid.data[j * gw + i] > 0) land += w; } }
      return { name: space.name, radius: space.radius_m, keys: [now.key, then.key], differ, land: land / all, start: s.timeline.start };
    });
    assert.equal(r.name, 'Testa Prime');
    assert.equal(r.radius, 6371000);
    assert.notEqual(r.keys[0], r.keys[1], 'another moment, other land and sea');
    assert.ok(r.differ > 100, 'the planet 150 million years ago differs');
    assert.ok(Math.abs(r.land - (1 - seaShare)) < 0.04, `the sea where the planet's water puts it (${r.land.toFixed(2)} land; the studio's sea ${seaShare.toFixed(2)})`);
    assert.ok(r.start < -1.9e8, 'the timeline reaches back over the history');
    // Its land seen from space through its history (D167): today's biomes; 150 million years ago, that moment's own
    // (made when an earlier moment is first shown); 140 million years ago, the pictures either side blended.
    const covers = () => {
      const m = (window as any).__mapmaker, s = m.store, space = s.world.get('map_space', s.spaceId);
      const at = (when: string) => s.coverOf(space, s.terrainOf(space, m.bench.gregorian.parse(when).instant))?.key ?? null;
      return [at('2000'), at('150 Ma'), at('140 Ma')] as Array<string | null>;
    };
    // (Until the pictures either side of 140 million years ago are both made, the nearer stands in.)
    await page.waitForFunction(`(${covers.toString()})().every((k) => k !== null) && /:0\\.\\d+$/.test((${covers.toString()})()[2])`, null, { timeout: 180_000 });
    const keys = await page.evaluate(`(${covers.toString()})()`) as string[];
    assert.equal(new Set(keys).size, 3, `three covers: ${keys.join(', ')}`);
    assert.match(keys[2], /:0\.\d+$/, 'blended between two pictures');
    await h.screenshot('planet-studio-map');
    // Opened again, its settings are the map's.
    await page.getByTestId('studio-map').click(); // (the map's setting-up is Map Studio's, D235)
    await page.locator('[data-testid^="map-row-"].sel').click(); // (the map itself in Properties)
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    await page.getByTestId('studio-step-air').click();
    assert.equal(await text('studio-value-water'), '0.66');
    await page.getByTestId('studio-close').click();
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Testa Prime')), false);
    await page.getByTestId('studio-history').click();
  });


  await h.step('A planet of the first calculation in the Planet Studio (D258): kept as it was made; its sea a share of the surface, marked as making new land; its history keeping its climate until re-run with another; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    // A map of a planet as planets were first made (none can be made so in the interface any more): put in the
    // project as a map of one made then is.
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.definitionFromPreset('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Old Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    const settled = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 240_000 });
    // (Its presets as they were, D268: by their names, none of the kinds only the second calculation makes.)
    await page.getByTestId('studio-start-from').click();
    await page.getByTestId('studio-kinds').waitFor();
    assert.equal(await page.getByTestId('studio-preset-lava').count() + await page.getByTestId('studio-preset-ice-age').count(), 0);
    assert.equal(await text('studio-preset-inactive'), 'Geologically inactive');
    await page.getByTestId('studio-start-from').click();
    // Worked out by itself, as every planet is (D257), by the calculation it was made with.
    await settled('');
    assert.equal(await page.getByTestId('studio-readout-sea').count(), 0, 'no sea worked out from water');
    // Its sea is a share of the surface, and one of the settings its land is made from; no amount of water.
    await page.getByTestId('studio-step-air').click();
    assert.equal(await text('studio-value-ocean'), '71 %');
    assert.equal(await page.locator('label:has([data-testid=studio-control-ocean]) .studio-land').count(), 1);
    assert.equal(await page.getByTestId('studio-control-water').count(), 0);
    await page.getByTestId('studio-step-history').click();
    assert.equal(await page.getByTestId('studio-control-quality').inputValue(), 'preview');
    // Its history keeps the climate it was made with (D161): more carbon dioxide redraws today's climate on the same
    // land, and the history is made again with it only when asked.
    assert.equal(await page.getByTestId('studio-climate-note').count(), 0);
    const first = await drawnNow();
    await page.getByTestId('studio-step-air').click();
    await page.getByTestId('studio-control-co2').fill('700');
    await page.waitForFunction((was) => { const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? ''; return d.startsWith('satellite:') && d !== was; }, first, { timeout: 120_000 });
    assert.equal(await page.getByTestId('studio-progress').count(), 0);
    assert.match(await text('studio-climate-note'), /the history's erosion and ice still follow those it was simulated with/);
    const warm = await drawnNow();
    await page.getByTestId('studio-rerun-climate').click();
    await settled(warm);
    assert.equal(await page.getByTestId('studio-climate-note').count(), 0);
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    // (The map itself is of the first calculation still: its planet as it was stored.)
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).sim.definition.engine ?? null; }), null);
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Old Prime')), false);
    await page.getByTestId('studio-history').click();
  });
  await h.step('Hot worlds in the Planet Studio (D259): a planet moved towards its star on the same land; its seas boiled away and said why, kept by hand and given back; scorched, then molten; too strong a greenhouse; the temperatures\' colours beyond 50 °C; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    // A planet of the second calculation with a seed of its own, put in the project as a map and opened in the studio.
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Hot Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    const redrawn = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 240_000 });
    // What the picture shows: the share of it in the sea's blues, and its mean colour.
    const seen = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let blue = 0, r = 0, g = 0, b = 0, n = 0;
      for (let k = 0; k < d.length; k += 4 * 37) { n++; r += d[k]; g += d[k + 1]; b += d[k + 2]; if (d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15) blue++; }
      return { sea: blue / n, r: r / n, g: g / n, b: b / n };
    });
    const degrees = async () => Number((await text('studio-readout-temperature')).match(/^(-?[\d,]+) °C/)![1].replace(',', ''));
    await redrawn('');
    const earth = await seen(), first = await drawnNow();
    // (Open sea: the polar seas are under ice for most of the year, D260.)
    assert.ok(earth.sea > 0.4 && earth.sea < 0.9, `mostly open sea (${earth.sea.toFixed(2)})`);
    assert.equal(await page.getByTestId('studio-fate').count(), 0, 'nothing to say of the water: seas, as given');
    assert.match(await text('studio-readout-sea'), /^\d+ % of the surface under/);
    assert.match(await page.getByTestId('studio-readout-zone').getAttribute('title') ?? '', /the planet is in it$/);
    // (D263) Why it looks like this: the chain from its star to its surface, each link its cause and what follows
    // (the last links once the climate is worked out for the settings shown).
    const why = async (key: string) => { await page.getByTestId('studio-why-surface').waitFor({ timeout: 120_000 }); return text(`studio-why-${key}`); };
    assert.equal(await why('light'), 'A G2 star 1.00 × as bright as the Sun, 1.00 AU awaySunlight 1.00 × the Earth\'s (1,361 W/m²)');
    assert.match(await why('water'), /^2\.6\d km of water \(1\.00 × the Earth's\) filling the land's hollowsSeas on \d+ % of the surface, \d+ % of them under ice$/);
    assert.match(await why('warmth'), /its air holds in 3\d °C of warmth1\d °C on average$/);
    assert.match(await why('surface'), /Open sea \d+ %, .*forest \d+ %/);
    assert.deepEqual(await page.locator('[data-testid=studio-why] li').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))), ['studio-why-light', 'studio-why-air', 'studio-why-water', 'studio-why-warmth', 'studio-why-rain', 'studio-why-surface']);
    // Moved towards its star (0.9 AU): more sunlight than seas can stand. No history is made: the same land, now
    // all of it dry; said under the picture with the numbers that decided.
    await page.getByTestId('studio-step-star').click();
    // (D265) The tipping points along the distance, banded under its slider and said in words: from the rules at once
    // (the air lost, the seas boiled away), then where the seas freeze over, found from the climate in the background.
    assert.match(await text('studio-marks-text-distance'), /^no air inside 0\.24 AU · seas boil away inside 0\.9\d AU/);
    await page.waitForFunction(() => /^no air inside 0\.24 AU · seas boil away inside 0\.9\d AU · seas freeze over beyond 1\.0\d AU$/.test(document.querySelector('[data-testid=studio-marks-text-distance]')?.textContent ?? ''), undefined, { timeout: 240_000 });
    assert.deepEqual(await page.locator('[data-testid=studio-marks-distance] .studio-zone').evaluateAll((els) => els.map((e) => e.className.replace('studio-zone ', '')).sort()), ['air', 'cold', 'hot']);
    assert.match(await text('studio-marks-text-starMass'), /^seas boil away above 1\.0\d Suns · no air above 1\.\d\d Suns$/);
    assert.match(await text('studio-readout-seas'), /^from 0\.9\d AU \(inside it they boil away\) to 1\.0\d AU \(beyond it they freeze over\), with this air and water\.$/);
    // (The bands are where the slider's own places put them: the boiling's band ends left of the thumb at 1 AU.)
    const bandEnd = await page.locator('[data-testid=studio-marks-distance] .studio-zone.hot').evaluate((e) => parseFloat((e as HTMLElement).style.width));
    assert.ok(bandEnd > 55 && bandEnd < 63, `the boiling's band to ${bandEnd} % of the slider`);
    await page.getByTestId('studio-control-distance').fill('612');
    assert.equal(await text('studio-value-distance'), '0.897');
    await redrawn(first);
    assert.equal(await page.getByTestId('studio-progress').count(), 0, 'no history made');
    const fate = await text('studio-fate');
    assert.match(fate, /^Sunlight boiled the seas\. With seas the planet would take in (\d+) W\/m² of its star's light; a planet with seas can shed no more than (\d+) W\/m² as heat \(a runaway greenhouse\)\. The water was lost to space/);
    // (More taken in than seas can stand: the limit near the 282 W/m² known for the Earth's air, D266.)
    const [, takes, sheds] = fate.match(/take in (\d+) W.*no more than (\d+) W/)!.map(Number);
    assert.ok(takes > sheds && sheds > 265 && sheds < 282, `${takes} against ${sheds} W/m²`);
    assert.match(await text('studio-readout-sea'), /^none: boiled away \(as seas the water would cover \d+ % of the surface\)$/);
    assert.match(await page.getByTestId('studio-readout-zone').getAttribute('title') ?? '', /the planet is too close$/);
    assert.match(await text('studio-readout-interior'), /moving plates/, 'the land is still the one its plates made');
    assert.match(await why('water'), /^With seas it would take in \d+ W\/m²; a planet with seas can shed no more than 27\dThe seas boiled away and the water was lost to space$/);
    assert.equal(await why('rain'), 'No water to fallNo rain or snow');
    assert.match(await why('surface'), /Bare rock everywhere$/);
    // (D264) What changed: the setting moved, with the planet's figures before and after; and where the surface is
    // of another kind, marked over the picture (here nearly everywhere: sea, forest and ice all gone to rock).
    await page.getByTestId('studio-changed').waitFor({ timeout: 120_000 });
    assert.equal(await text('studio-changed-what'), 'Distance: 1.000 AU → 0.897 AU');
    const moved = await page.locator('[data-testid=studio-changed] li').allTextContents();
    assert.ok(moved.some((l) => /^Temperature 1\d °C → -?\d+ °C$/.test(l)) && moved.some((l) => /^Open sea \d+ % → none$/.test(l)) && moved.some((l) => /^Forest \d+ % → none$/.test(l)) && moved.some((l) => /^Bare rock (none|\d+ %) → 100 %$/.test(l)), moved.join(' | '));
    assert.equal(await page.getByTestId('studio-where-canvas').isVisible(), false);
    await page.getByTestId('studio-changed-where').check();
    await page.waitForFunction(() => Number((document.querySelector('[data-testid=studio-where-canvas]') as HTMLCanvasElement)?.dataset.marked ?? 0) > 100_000, undefined, { timeout: 60_000 });
    assert.match((await page.locator('[data-testid=studio-changed] .check').textContent()) ?? '', /Mark on the picture where the surface changed \((9\d|100) % of the planet\)$/);
    assert.equal(await page.getByTestId('studio-where-canvas').isVisible(), true);
    const marks = await page.evaluate(() => { const c = document.querySelector('[data-testid=studio-where-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data; return [d[0], d[1], d[2], d[3]]; });
    assert.ok(marks[0] > 250 && Math.abs(marks[1] - 214) <= 3 && marks[2] < 16 && marks[3] === 150, `marked in the middle of the picture (${marks})`);
    await h.screenshot('planet-what-changed');
    await page.getByTestId('studio-changed-where').uncheck();
    assert.equal(await page.getByTestId('studio-where-canvas').isVisible(), false);
    const boiled = await seen(), dry = await drawnNow();
    assert.ok(boiled.sea < 0.005, `no sea in the picture (${boiled.sea.toFixed(3)})`);
    assert.ok(await degrees() < 40, `a dry planet's temperature (${await degrees()} °C)`);
    await h.screenshot('planet-seas-boiled-away');
    // Kept by hand, for fiction: the seas back where they stood, and said to be kept; given back to the physics.
    await page.getByTestId('studio-keep-water').check();
    await redrawn(dry);
    assert.match(await text('studio-fate'), /^The seas are kept by hand\. By the physics they would have boiled away\. With seas the planet would take in \d+ W\/m²/);
    // (All of them open in that heat: as much blue as before and the polar seas' ice besides.)
    const keptSeas = (await seen()).sea;
    assert.ok(keptSeas > earth.sea - 0.03 && keptSeas < 0.9, `the seas where they stood (${keptSeas.toFixed(2)})`);
    assert.match(await text('studio-readout-sea'), /^\d+ % of the surface under/);
    const kept = await drawnNow();
    await page.getByTestId('studio-keep-water').uncheck();
    await redrawn(kept);
    assert.match(await text('studio-fate'), /^Sunlight boiled the seas/);
    assert.ok((await seen()).sea < 0.005);
    // Closer (0.3 AU): scorched rock, dark, at some two hundred degrees.
    const before = await drawnNow();
    await page.getByTestId('studio-control-distance').fill('436');
    assert.equal(await text('studio-value-distance'), '0.300');
    await redrawn(before);
    const scorched = await seen();
    assert.ok(scorched.sea < 0.005 && scorched.r < boiled.r - 15 && scorched.r > scorched.b, `darker, baked rock (${scorched.r.toFixed(0)}, ${scorched.g.toFixed(0)}, ${scorched.b.toFixed(0)} from ${boiled.r.toFixed(0)}, ${boiled.g.toFixed(0)}, ${boiled.b.toFixed(0)})`);
    assert.ok(await degrees() > 150 && await degrees() < 260, `${await degrees()} °C`);
    await h.screenshot('planet-scorched');
    // Its temperatures in colour: the legend says how the scale goes on past 50 °C.
    await page.getByTestId('studio-layer').selectOption('temperature');
    await page.waitForFunction(() => ((document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '').startsWith('temperature:'), undefined, { timeout: 120_000 });
    assert.match(await text('studio-legend'), /^Temperature at the surface: -?[\d,]+ °C to \d+ °C \(over 50 °C: dark red → purple → pink → white at 3,000 °C\)/);
    const hot = await seen();
    assert.ok(hot.r > 120 && hot.b > 80 && hot.g < 90, `purples, not the reds of a warm Earth (${hot.r.toFixed(0)}, ${hot.g.toFixed(0)}, ${hot.b.toFixed(0)})`);
    await page.getByTestId('studio-layer').selectOption('satellite');
    await page.waitForFunction(() => ((document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '').startsWith('satellite:'), undefined, { timeout: 120_000 });
    // Closer still (0.03 AU): rock that melts, glowing; a place clicked says why.
    const cool = await drawnNow();
    await page.getByTestId('studio-control-distance').fill('65');
    assert.equal(await text('studio-value-distance'), '0.030');
    await redrawn(cool);
    // (This close its air is lost too, D261, and its days, hotter than its year's mean, decide its glow: D262.)
    const molten = await seen();
    assert.ok(molten.r > 170 && molten.r > molten.b + 40 && molten.g > 60, `glowing (${molten.r.toFixed(0)}, ${molten.g.toFixed(0)}, ${molten.b.toFixed(0)})`);
    assert.match(await text('studio-air-fate'), /^The planet cannot hold its air: it has leaked away to space\./);
    assert.ok(await degrees() > 700, `${await degrees()} °C`);
    const box = (await page.getByTestId('studio-canvas').boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.getByTestId('studio-card').waitFor();
    assert.match(await text('studio-card'), /m above the planet's lowest ground/);
    assert.match(await text('studio-card'), /Molten rock: its days reach [\d,]+ °C, and basalt melts at about 1,100 °C\./);
    await h.screenshot('planet-molten');
    await page.locator('[data-testid=studio-card] .close').click();
    // Back at the Earth's distance: the seas as they were, nothing to say of them.
    const lava = await drawnNow();
    await page.getByTestId('studio-control-distance').fill('630');
    assert.equal(await text('studio-value-distance'), '1.003');
    await redrawn(lava);
    assert.equal(await page.getByTestId('studio-fate').count(), 0);
    assert.ok(Math.abs((await seen()).sea - earth.sea) < 0.01, 'the seas as they were');
    const back = await drawnNow();
    // Too strong a greenhouse (carbon dioxide at 4 % of the air): the seas gone though the sunlight is the Earth's.
    await page.getByTestId('studio-step-air').click();
    await page.getByTestId('studio-control-co2').fill('769');
    assert.match(await text('studio-value-co2'), /^40,1\d\d parts in a million$/);
    await redrawn(back);
    const strong = await text('studio-fate');
    assert.match(strong, /^Greenhouse heat boiled the seas\. This air holds so much heat in already that a planet with seas under it can shed no more than (\d+) W\/m² as heat; with seas this one would take in (\d+) W\/m² of its star's light \(a runaway greenhouse\)\./);
    const [, most, taken] = strong.match(/no more than (\d+) W.*take in (\d+) W/)!.map(Number);
    assert.ok(taken > most && most < 230 && taken < 250, `${taken} against ${most} W/m²`);
    assert.ok((await seen()).sea < 0.005);
    // Left without applying; the map undone.
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Hot Prime')), false);
    await page.getByTestId('studio-history').click();
  });
  await h.step('Cold worlds in the Planet Studio (D260): a planet moved away from its star on the same land; its seas frozen over from pole to pole, drawn as ice and said why; the temperature the model\'s own; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Cold Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    const redrawn = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 240_000 });
    const seen = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let blue = 0, white = 0, n = 0;
      for (let k = 0; k < d.length; k += 4 * 37) { n++; if (d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15) blue++; if (d[k] > 190 && d[k + 1] > 200 && d[k + 2] > 200) white++; }
      return { sea: blue / n, ice: white / n };
    });
    // The temperature read from the model the pictures are made with, once it is worked out for the settings shown.
    const modelled = async () => {
      await page.waitForFunction(() => /over the year/.test(document.querySelector('[data-testid=studio-readout-temperature]')?.textContent ?? ''), undefined, { timeout: 120_000 });
      return Number((await text('studio-readout-temperature')).match(/^(-?[\d,]+) °C on average over the year; its air (warms it by [\d,]+ °C|hardly warms it)$/)![1].replace(',', ''));
    };
    await redrawn('');
    const earth = await seen(), first = await drawnNow(), mild = await modelled();
    // (D295: with its low land and shallow seas beside it, a little under half the picture is the deep sea's blue.)
    assert.ok(earth.sea > 0.4 && earth.ice < 0.25, `open seas, ice at the poles (${earth.sea.toFixed(2)} sea, ${earth.ice.toFixed(2)} ice)`);
    assert.ok(mild > 5 && mild < 25, `${mild} °C`);
    assert.equal(await page.getByTestId('studio-fate').count(), 0);
    // Moved away from its star (1.25 AU): no history made; frozen over from pole to pole, the ice drawn where the
    // sea was, and said why under the picture. The sea is still there, and its share what it was.
    const share = (await text('studio-readout-sea')).match(/^(\d+) % of the surface/)![1];
    await page.getByTestId('studio-step-star').click();
    await page.getByTestId('studio-control-distance').fill('665');
    assert.equal(await text('studio-value-distance'), '1.247');
    await redrawn(first);
    assert.equal(await page.getByTestId('studio-progress').count(), 0, 'no history made');
    await page.getByTestId('studio-fate').waitFor();
    assert.match(await text('studio-fate'), /^Too cold for open seas: they are frozen over\. The planet takes in \d+ W\/m² of its star's light; its ice sends back most of the rest \(albedo 0\.[5-8]\d\), which keeps it frozen: -\d+ °C on average\. The seas are still there under the ice/);
    assert.equal(await page.getByTestId('studio-keep-water').count(), 0, 'nothing removed, nothing to keep');
    assert.match(await text('studio-readout-sea'), new RegExp(`^${share} % of the surface under .*; all of it frozen over$`));
    await page.getByTestId('studio-why-surface').waitFor({ timeout: 120_000 });
    assert.match(await text('studio-why-water'), /Seas on \d+ % of the surface, all of them frozen over$/);
    assert.match(await text('studio-why-warmth'), /it sends back [56]\d % of its light: ice and cloud/);
    // No open sea drawn; the land under ice but where too little snow falls to lie (bare rock, D272: 5 % of this
    // planet's surface), and the ice shaded on its slopes.
    assert.match(await text('studio-why-surface'), /Ice (9\d|100) %/);
    const frozen = await seen();
    // (Counted in the picture's pixels, which draw the polar lands several times too wide: this planet's bare rock
    // lies round its poles, 5 % of its surface and 18 % of the picture; D306.)
    assert.ok(frozen.sea < 0.01 && frozen.ice > 0.75, `ice from pole to pole (${frozen.sea.toFixed(3)} sea, ${frozen.ice.toFixed(2)} ice)`);
    assert.ok(await modelled() < -35, `${await modelled()} °C`);
    await h.screenshot('planet-frozen-over');
    // Back where it was: open seas again.
    const cold = await drawnNow();
    await page.getByTestId('studio-control-distance').fill('630');
    await redrawn(cold);
    assert.equal(await page.getByTestId('studio-fate').count(), 0);
    assert.ok(Math.abs((await seen()).sea - earth.sea) < 0.02, 'open seas again');
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Cold Prime')), false);
    await page.getByTestId('studio-history').click();
  });
  await h.step('Thin air and no air in the Planet Studio (D261): with no air the seas gone into vapour and said why, its days and nights (D262), kept by hand and given back; far from the star, frozen where they stand; between, ice caps; a planet too small to hold its air, the air kept by hand; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Bare Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    const redrawn = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 240_000 });
    const seen = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let blue = 0, white = 0, n = 0;
      for (let k = 0; k < d.length; k += 4 * 37) { n++; if (d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15) blue++; if (d[k] > 190 && d[k + 1] > 200 && d[k + 2] > 200) white++; }
      return { sea: blue / n, ice: white / n };
    });
    await redrawn('');
    const earth = await seen(), first = await drawnNow();
    assert.ok(earth.sea > 0.4, `open seas (${earth.sea.toFixed(2)})`);
    assert.equal(await page.getByTestId('studio-fate').count() + await page.getByTestId('studio-air-fate').count(), 0);
    // No air at all (the pressure's slider at its lowest place): no history made; water cannot be liquid, and at
    // the Earth's distance its ice does not last either: the seas gone into vapour, the planet bare rock.
    await page.getByTestId('studio-step-air').click();
    await page.getByTestId('studio-control-pressure').fill('0');
    assert.equal(await text('studio-air-note'), 'No air.');
    await redrawn(first);
    assert.equal(await page.getByTestId('studio-progress').count(), 0, 'no history made');
    assert.match(await text('studio-fate'), /^Too little air for liquid water: the seas are gone\. Under less than 0\.006 bar of air water is ice or vapour, never liquid, and where the sun is high ice does not last here \(at the equator its year would be at -\d+ °C; ice lasts below -153 °C\)\. The water went into vapour; some was lost to space\./);
    assert.equal(await text('studio-readout-sea'), 'none: gone into vapour for want of air');
    assert.equal(await text('studio-readout-winds'), 'None (no air)');
    assert.equal(await text('studio-why-air'), 'Given no airNo air: nothing to hold heat or carry it');
    // (D262) With no air the ground follows the sun: its days and its nights, read from the model; a place says so.
    await page.waitForFunction(() => /its days reach/.test(document.querySelector('[data-testid=studio-readout-temperature]')?.textContent ?? ''), undefined, { timeout: 60_000 });
    const days = (await text('studio-readout-temperature')).match(/^-?\d+ °C on average over the year; its air hardly warms it; at the equator its days reach (-?\d+) °C and its nights fall to (-?\d+) °C$/)!;
    assert.ok(Number(days[1]) > 50 && Number(days[2]) < -100, `hot days and bitter nights (${days[1]} and ${days[2]} °C)`);
    const spot = (await page.getByTestId('studio-canvas').boundingBox())!;
    await page.mouse.click(spot.x + spot.width * 0.5, spot.y + spot.height * 0.5);
    await page.getByTestId('studio-card').waitFor();
    assert.match(await text('studio-card'), /With so little air over it the ground follows the sun: its days reach about \d+ °C and its nights fall to about -\d+ °C/);
    await page.locator('[data-testid=studio-card] .close').click();
    const bare = await seen(), airless = await drawnNow();
    assert.ok(bare.sea < 0.005 && bare.ice < 0.005, `bare rock (${bare.sea.toFixed(3)} sea, ${bare.ice.toFixed(3)} ice)`);
    await h.screenshot('planet-no-air');
    // The seas kept by hand, and given back.
    await page.getByTestId('studio-keep-water').check();
    await redrawn(airless);
    assert.match(await text('studio-fate'), /^The seas are kept by hand\. By the physics there would be none\. Under less than 0\.006 bar of air water is ice or vapour, never liquid\./);
    assert.ok((await seen()).sea + (await seen()).ice > 0.5, 'seas again, open or under ice');
    const kept = await drawnNow();
    await page.getByTestId('studio-keep-water').uncheck();
    await redrawn(kept);
    assert.ok((await seen()).sea < 0.005);
    // Far from the star (5.2 AU): ice lasts even at the equator, so the seas stand frozen where they were; the land
    // is bare rock, with no snow on it.
    const near = await drawnNow();
    await page.getByTestId('studio-step-star').click();
    await page.getByTestId('studio-control-distance').fill('895');
    assert.equal(await text('studio-value-distance'), '5.207');
    await redrawn(near);
    assert.match(await text('studio-fate'), /^Too little air for liquid water: the seas stand frozen\. Under less than 0\.006 bar of air water is ice or vapour, never liquid\. Here ice lasts even where the sun is highest \(at the equator its year is at -\d+ °C; ice lasts below -153 °C\), so the seas are ice where they stood/);
    assert.match(await text('studio-readout-sea'), /^\d+ % of the surface, frozen where it stands \(too little air for liquid water\)$/);
    const icy = await seen(), frozen = await drawnNow();
    assert.ok(icy.sea < 0.005 && icy.ice > 0.5 && icy.ice < 0.85, `the seas under ice, the land bare (${icy.ice.toFixed(2)} ice)`);
    await h.screenshot('planet-icy-no-air');
    // Between (3.6 AU): too warm at the equator for ice to last, not at the poles: ice caps.
    await page.getByTestId('studio-control-distance').fill('836');
    assert.equal(await text('studio-value-distance'), '3.609');
    await redrawn(frozen);
    await page.waitForFunction(() => /ice caps over/.test(document.querySelector('[data-testid=studio-fate]')?.textContent ?? ''), undefined, { timeout: 60_000 });
    assert.match(await text('studio-fate'), /^Too little air for liquid water: the seas are gone\..* and the rest froze out where it is coldest: ice caps over \d+(\.\d)? % of the surface\./);
    assert.match(await text('studio-readout-sea'), /^none: gone into vapour for want of air; ice caps on \d+(\.\d)? % of the surface$/);
    const capped = await seen(), caps = await drawnNow();
    assert.ok(capped.sea < 0.005 && capped.ice > 0.03 && capped.ice < 0.6, `ice caps (${capped.ice.toFixed(2)})`);
    await h.screenshot('planet-ice-caps');
    // Back at the Earth's distance with about the Earth's air: seas again.
    await page.getByTestId('studio-control-distance').fill('630');
    await page.getByTestId('studio-step-air').click();
    await page.getByTestId('studio-control-pressure').fill('668');
    assert.equal(await text('studio-value-pressure'), '1.02');
    assert.equal(await page.getByTestId('studio-air-note').count(), 0);
    await redrawn(caps);
    assert.equal(await page.getByTestId('studio-fate').count() + await page.getByTestId('studio-air-fate').count(), 0);
    assert.ok((await seen()).sea > 0.4, 'open seas again');
    // (D265) The air's tipping points: too little for liquid water, too much for seas; and along the carbon dioxide,
    // where the seas boil away and (found from the climate) where they freeze over.
    assert.match(await text('studio-marks-text-pressure'), /^no liquid water below 0\.006 bar · seas boil away above \d+\.\d bar$/);
    await page.waitForFunction(() => /^seas freeze over below 0\.\d+ % · seas boil away above 1\.\d %$/.test(document.querySelector('[data-testid=studio-marks-text-co2]')?.textContent ?? ''), undefined, { timeout: 300_000 });
    // A planet too small to hold its air (about the Moon's size): the land made again (its size is of what the land
    // is made from); its air leaked away, said with the line that decided, and with it its seas.
    const full = await drawnNow();
    await page.getByTestId('studio-step-planet').click();
    assert.match(await text('studio-marks-text-radius'), /^no air below 3,6\d0 km$/);
    await page.getByTestId('studio-control-radius').fill('49');
    assert.equal(await text('studio-value-radius'), '1,740');
    await redrawn(full);
    const lost = await text('studio-air-fate');
    assert.match(lost, /^The planet cannot hold its air: it has leaked away to space\. For the light it gets, a planet needs an escape speed of 5\.5 km\/s to hold air; this one has (\d\.\d) km\/s\. \(One line parts the worlds with air from those without across the Solar System/);
    assert.ok(Number(lost.match(/this one has (\d\.\d) km/)![1]) < 5.5);
    assert.match(await text('studio-fate'), /^Too little air for liquid water: the seas are gone\. Under less than 0\.006 bar of air water is ice or vapour, never liquid, and where the sun is high/);
    await page.getByTestId('studio-step-air').click();
    assert.equal(await text('studio-air-note'), 'Lost to space.');
    const small = await drawnNow();
    assert.ok((await seen()).sea < 0.005);
    // Its air kept by hand: said so, and its seas there again (open or frozen, as its climate has them).
    await page.getByTestId('studio-keep-air').check();
    await redrawn(small);
    assert.match(await text('studio-air-fate'), /^The air is kept by hand\. By the physics it would have leaked away to space\./);
    assert.equal(await page.getByTestId('studio-air-note').count(), 0);
    assert.match(await text('studio-readout-sea'), /^\d+ % of the surface under/);
    assert.ok((await seen()).sea + (await seen()).ice > 0.3, 'seas again');
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Bare Prime')), false);
    await page.getByTestId('studio-history').click();
  });
  await h.step('Every slider earns its place (D267): a clear sky makes an Earth a hothouse with its seas; the water\'s slider says where the last land goes under; no plants leaves bare ground, said in the chain and in what changed; little water, a cold dry world that keeps its small seas; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Slider Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    const redrawn = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 240_000 });
    const back = (to: string) => page.waitForFunction((w) => !document.querySelector('[data-testid=studio-status]') && (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn === w, to, { timeout: 240_000 });
    const seen = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let blue = 0, white = 0, green = 0, n = 0;
      for (let k = 0; k < d.length; k += 4 * 37) {
        n++;
        if (d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15) blue++;
        else if (d[k] > 190 && d[k + 1] > 200 && d[k + 2] > 200) white++;
        // (Plants' green as the Earth's land is photographed from space, D273: above the red, the blue not above it.)
        else if (d[k + 1] > d[k] + 6 && d[k + 1] >= d[k + 2]) green++;
      }
      return { sea: blue / n, ice: white / n, green: green / n };
    });
    const why = async (key: string) => { await page.getByTestId('studio-why-surface').waitFor({ timeout: 240_000 }); return text(`studio-why-${key}`); };
    const meanC = async () => Number((await text('studio-readout-temperature')).match(/^(-?\d+) °C on average/)?.[1] ?? NaN);
    await redrawn('');
    const first = await drawnNow(), earth = await seen();
    assert.ok(earth.sea > 0.4 && earth.green > 0.03, `an Earth: seas and green land (${JSON.stringify(earth)})`);
    assert.match(await why('surface'), /Plants where it is warm and wet enough/);
    const earthC = await meanC();
    assert.ok(earthC > 8 && earthC < 22, `${earthC} °C`);
    // The water's slider says where along it the planet becomes another kind of world: no land left above so much.
    await page.getByTestId('studio-step-air').click();
    assert.match(await text('studio-marks-text-water'), /^no land above \d+\.\d km$/);
    assert.equal(await page.locator('[data-testid=studio-marks-water] .studio-zone.sea').count(), 1);
    // (An Earth where it is keeps its seas under any sky: the cloud cover has no mark.)
    assert.equal(await page.getByTestId('studio-marks-text-clouds').count(), 0);
    // A clear sky: more light taken in, but more heat let out too; a hothouse with its seas, not a planet boiled dry.
    await page.getByTestId('studio-control-clouds').fill('0');
    assert.equal(await text('studio-value-clouds'), '0 %');
    await redrawn(first);
    assert.equal(await page.getByTestId('studio-fate').count(), 0, 'its seas stand');
    assert.ok((await seen()).sea > 0.4);
    await page.waitForFunction((was) => Number((document.querySelector('[data-testid=studio-readout-temperature]')?.textContent ?? '').match(/^(-?\d+) °C on average/)?.[1] ?? NaN) > was + 20, earthC, { timeout: 240_000 });
    assert.ok((await meanC()) < 70, `${await meanC()} °C under a clear sky`);
    await page.getByTestId('studio-changed').waitFor({ timeout: 240_000 });
    assert.equal(await text('studio-changed-what'), 'Cloud cover: 0.50 → 0.00');
    await page.getByTestId('studio-control-clouds').fill('500');
    await back(first);
    // No plants: the land they covered is bare ground and desert, in the picture, the chain and what changed.
    await page.getByTestId('studio-step-life').click();
    await page.getByTestId('studio-control-vegetation').selectOption('none');
    await redrawn(first);
    const bare = await seen();
    assert.ok(bare.green < 0.005 && Math.abs(bare.sea - earth.sea) < 0.02, `no green, the same seas (${JSON.stringify(bare)})`);
    await page.waitForFunction(() => /no life given/.test(document.querySelector('[data-testid=studio-why-surface]')?.textContent ?? ''), undefined, { timeout: 240_000 });
    const surface = await why('surface');
    assert.match(surface, /Warmth and rain enough for plants, but no life given/);
    assert.ok(/bare rock \d+ %/i.test(surface) && !/forest|grass/i.test(surface), surface);
    await page.waitForFunction(() => /^Plants: green → none$/.test(document.querySelector('[data-testid=studio-changed-what]')?.textContent ?? ''), undefined, { timeout: 240_000 });
    assert.match(await text('studio-changed'), /Forest \d+ % → none[\s\S]*Bare rock (none|\d+ %) → \d+ %/);
    await page.getByTestId('studio-control-vegetation').selectOption('earth');
    await back(first);
    // Little water (a tenth of a kilometre, were it spread evenly): small seas, a colder and far drier world, its
    // cold land mostly bare; not a ball of ice.
    await page.getByTestId('studio-step-air').click();
    await page.getByTestId('studio-control-water').fill('200');
    assert.equal(await text('studio-value-water'), '0.04');
    await redrawn(first);
    assert.equal(await page.getByTestId('studio-fate').count(), 0);
    const little = await seen();
    assert.ok(little.sea > 0.01 && little.sea < 0.3 && little.ice < 0.6, `small open seas, no ball of ice (${JSON.stringify(little)})`);
    await page.waitForFunction((was) => Number((document.querySelector('[data-testid=studio-readout-temperature]')?.textContent ?? '').match(/^(-?\d+) °C on average/)?.[1] ?? NaN) < was - 8, earthC, { timeout: 240_000 });
    assert.ok((await meanC()) > -30, `${await meanC()} °C with little water`);
    await page.waitForFunction(() => /desert \d+ %/i.test(document.querySelector('[data-testid=studio-why-surface]')?.textContent ?? ''), undefined, { timeout: 240_000 });
    assert.match(await text('studio-changed-what'), /^Water: 2\.61 km → 0\.10 km$/);
    await h.screenshot('planet-studio-little-water');
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Slider Prime')), false);
    await page.getByTestId('studio-history').click();
  });

  await h.step('A preset for each kind of world (D268): offered in order by what each gives; a scorched world, its seas boiled away; an airless one, dark grey rock following the sun; a lava world, one face molten; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Kinds Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    const drawnNow = () => page.evaluate(() => (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '');
    const redrawn = (was: string) => page.waitForFunction((w) => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:') && d !== w;
    }, was, { timeout: 300_000 });
    // (The picture's colours: how much of it is sea, how much glows as molten rock, how grey its land is.)
    const seen = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let blue = 0, glow = 0, grey = 0, n = 0;
      for (let k = 0; k < d.length; k += 4 * 37) {
        n++;
        if (d[k + 2] > d[k] + 30 && d[k + 2] > d[k + 1] + 15) blue++;
        else if (d[k] > 170 && d[k] > d[k + 2] + 70) glow++;
        else if (Math.abs(d[k] - d[k + 2]) < 10 && d[k] < 150) grey++;
      }
      return { sea: blue / n, glow: glow / n, grey: grey / n };
    });
    const surface = async (re: RegExp) => { await page.waitForFunction((src) => new RegExp(src, 'i').test(document.querySelector('[data-testid=studio-why-surface]')?.textContent ?? ''), re.source, { timeout: 300_000 }); return text('studio-why-surface'); };
    await redrawn('');
    // The kinds of world, in order, each called by what it gives.
    // (planets-44, D913: in the "Start from ▾" menu, each with a small picture and its note.)
    const kindOf = async (id: string) => { if (!(await page.getByTestId('studio-kinds').count())) await page.getByTestId('studio-start-from').click(); await page.getByTestId(`studio-preset-${id}`).click(); };
    await page.getByTestId('studio-start-from').click();
    assert.equal(await page.locator('[data-testid=studio-kinds] img').count(), 15);
    assert.deepEqual(await page.locator('[data-testid^="studio-preset-"]').allTextContents(), [
      'Earth-like', 'Ice age', 'Snowball', 'Hot desert', 'Ocean world', 'Locked to its star', 'Venus-like', 'Scorched world', 'Lava world', 'Mars-like', 'Airless world',
      'Ancient supercontinent', 'Young volcanic world', 'Highly tectonic', 'High-gravity super-Earth',
    ]);
    // A scorched world: said what to expect, then worked out by itself; its seas boiled away, all of it scorched rock.
    let was = await drawnNow();
    await kindOf('scorched');
    assert.match(await text('studio-explain'), /five times the sunlight/);
    await redrawn(was);
    assert.match(await text('studio-fate'), /^Sunlight boiled the seas/);
    assert.match(await surface(/scorched rock everywhere/), /over 100 °C/);
    assert.ok((await seen()).sea < 0.005, 'no sea');
    await h.screenshot('planet-studio-scorched-world');
    // An airless world: nothing holds air; dark grey rock whose days and nights are far apart.
    was = await drawnNow();
    await kindOf('airless');
    assert.match(await text('studio-explain'), /like the Moon/);
    await redrawn(was);
    await surface(/bare rock everywhere/);
    await page.waitForFunction(() => /its days reach/.test(document.querySelector('[data-testid=studio-readout-temperature]')?.textContent ?? ''), undefined, { timeout: 120_000 });
    const days = (await text('studio-readout-temperature')).match(/at the equator its days reach (-?\d+) °C and its nights fall to (-?\d+) °C$/)!;
    assert.ok(Number(days[1]) > 90 && Number(days[2]) < -150, `${days[1]} °C by day, ${days[2]} °C by night`);
    const moon = await seen();
    assert.ok(moon.grey > 0.9 && moon.sea < 0.005, `grey rock all over (${JSON.stringify(moon)})`);
    await h.screenshot('planet-studio-airless-world');
    // A lava world: one face molten under a star that never sets, the other dark.
    was = await drawnNow();
    await kindOf('lava');
    assert.match(await text('studio-explain'), /stopped its turning/);
    await redrawn(was);
    assert.match(await surface(/molten rock \d+ %/), /bare rock \d+ %/i);
    // What changed is said against the planet before the preset was chosen (the airless world), all of it: the
    // settings that keep the land and those it is made from, and what moved.
    await page.waitForFunction(() => /Molten rock none → \d+ %/.test(document.querySelector('[data-testid=studio-changed]')?.textContent ?? ''), undefined, { timeout: 300_000 });
    assert.match(await text('studio-changed-what'), /Distance: 1\.000 AU → 0\.030 AU.*Radius: 1,737 km → 6,371 km.*Plates: 2 → 12/);
    assert.match(await text('studio-changed'), /Temperature -6\d °C → 6\d\d °C[\s\S]*Bare rock 100 % → \d+ %/);
    const lava = await seen();
    assert.ok(lava.glow > 0.2 && lava.glow < 0.7 && lava.grey > 0.2, `one face glowing, the other dark (${JSON.stringify(lava)})`);
    await h.screenshot('planet-studio-lava-world');
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Kinds Prime')), false);
    await page.getByTestId('studio-history').click();
  });

  await h.step('A planet\'s data kept with the project (D269): worked out once and kept in the project\'s folder; the app closed and opened again, the planet read back as it was with nothing worked out; a place\'s figures by month; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const made = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 6);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Kept Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
      return { id, project: s.projectId as string };
    });
    await h.saved();
    // The planet as its map has it: its definition as stored, worked out for the map (its history and all that follows).
    const planet = () => page.evaluate((id) => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = JSON.parse(s.world.get('map_space', id).settings).sim.definition;
      return { ready: !!s.simFor(def), ...m.bench.planet.foundation(def), runs: m.bench.planet.runs() as Record<string, number> };
    }, made.id);
    const digest = () => page.evaluate((id) => {
      const m = (window as any).__mapmaker;
      return m.bench.planet.digest(JSON.parse(m.store.world.get('map_space', id).settings).sim.definition) as Promise<{ heights: string; colour: string; temperature: string }>;
    }, made.id);
    await page.waitForFunction((id) => {
      const m = (window as any).__mapmaker, s = m.store, def = JSON.parse(s.world.get('map_space', id).settings).sim.definition;
      return !!s.simFor(def) && m.bench.planet.foundation(def).from !== null;
    }, made.id, { timeout: 300_000 });
    const first = await planet();
    assert.equal(first.from, 'made', 'worked out now');
    assert.match(first.key, /^[0-9a-f]{32}$/);
    assert.ok((first.runs.tectonics ?? 0) >= 1 && (first.runs.biomes ?? 0) >= 1, JSON.stringify(first.runs));
    const before = await digest();
    // Kept in the project's folder, under the key of the planet's definition: a planet file of some megabytes.
    const kept = async () => page.evaluate(async ({ project, key }) => {
      const r = await fetch(`/api/projects/${encodeURIComponent(project)}/foundations/${key}`);
      if (r.status !== 200) return { status: r.status, bytes: 0, magic: '' };
      const b = new Uint8Array(await r.arrayBuffer());
      return { status: r.status, bytes: b.length, magic: String.fromCharCode(b[0], b[1], b[2], b[3]) };
    }, { project: made.project, key: first.key });
    // (Written in the background once the planet is worked out.)
    let file = await kept();
    for (let i = 0; i < 240 && file.status !== 200; i++) { await page.waitForTimeout(500); file = await kept(); }
    assert.equal(file.status, 200, 'kept');
    assert.equal(file.magic, 'MMS1');
    assert.ok(file.bytes > 500_000 && file.bytes < 40 * 2 ** 20, `${(file.bytes / 2 ** 20).toFixed(1)} MB kept`);
    // (No other planet's is there.)
    assert.equal(await page.evaluate(async (project) => (await fetch(`/api/projects/${encodeURIComponent(project)}/foundations/${'0'.repeat(32)}`)).status, made.project), 204);
    // The app closed and opened again: the planet is read from its file. Nothing of it is worked out again (no
    // history, no climate, no water, no biomes), and it is the same planet bit for bit.
    await page.reload();
    await page.locator('.project-row').first().dblclick();
    await page.getByTestId('home-continue').click(); // (D683: a project opens on its home)
    await page.getByTestId('map-canvas').waitFor();
    await page.evaluate((id) => {
      const s = (window as any).__mapmaker.store;
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    }, made.id);
    await page.waitForFunction((id) => {
      const m = (window as any).__mapmaker, s = m.store, def = JSON.parse(s.world.get('map_space', id).settings).sim.definition;
      return !!s.simFor(def) && m.bench.planet.foundation(def).from !== null;
    }, made.id, { timeout: 300_000 });
    const again = await planet();
    assert.equal(again.from, 'kept', 'read from the project');
    assert.equal(again.key, first.key);
    for (const stage of ['tectonics', 'insolation', 'temperature', 'climate', 'water', 'biomes']) assert.equal(again.runs[stage] ?? 0, 0, `${stage} not worked out again (${JSON.stringify(again.runs)})`);
    assert.deepEqual(await digest(), before, 'the same planet, bit for bit');
    assert.equal(((await planet()).runs.tectonics ?? 0) + ((await planet()).runs.climate ?? 0), 0);
    // In the Studio: said so; and a place's card gives what is kept there, month by month.
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    await page.waitForFunction(() => {
      const d = (document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement)?.dataset.drawn ?? '';
      return !document.querySelector('[data-testid=studio-status]') && !document.querySelector('[data-testid=studio-progress]') && d.startsWith('satellite:');
    }, undefined, { timeout: 300_000 });
    await page.getByTestId('studio-step-explore').click();
    assert.match(await text('studio-kept-note'), /^Kept with the project\.\s+What is worked out for a planet at every point .* is kept in the project's folder/);
    const box = (await page.getByTestId('studio-canvas').boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.getByTestId('studio-card').waitFor({ timeout: 120_000 });
    const card = await text('studio-card');
    assert.match(await page.getByTestId('studio-months').getAttribute('title') ?? '', /By month \(twelfths of its year, from the northern midwinter\): (-?\d+, ){11}-?\d+ °C; rain and snow ([\d,]+, ){11}[\d,]+ mm\./);
    assert.match(card, /Winds: (from the [a-z-]+ at \d+\.\d m\/s|calm) in the northern midwinter, (from the [a-z-]+ at \d+\.\d m\/s|calm) in its midsummer\./);
    assert.equal(((await planet()).runs.tectonics ?? 0), 0, 'the Studio too shows the planet read');
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Kept Prime')), false);
    await page.getByTestId('studio-history').click();
  });

  await h.step('The map uses the foundation (D271): a new planet\'s map seen as from space, green land and blue sea; a frozen planet\'s sea drawn as ice; rivers where it rains, none on a world with no rain; no water on a world with no sea; undone', async () => {
    // (The map's picture: how much of it is the sea's blue, ice's white, plants' green.)
    const seen = () => page.evaluate(() => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let blue = 0, white = 0, green = 0, n = 0;
      for (let k = 0; k < d.length; k += 4 * 53) {
        n++;
        if (d[k + 2] > d[k] + 25 && d[k + 2] > d[k + 1] + 10) blue++;
        else if (d[k] > 185 && d[k + 1] > 195 && d[k + 2] > 200) white++;
        // (Plants' green as the Earth's land is photographed from space, D273: above the red, the blue not above it.)
        else if (d[k + 1] > d[k] + 5 && d[k + 1] >= d[k + 2]) green++;
      }
      return { sea: blue / n, ice: white / n, green: green / n };
    });
    const make = (name: string, preset: string) => page.evaluate(({ name, preset }) => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition(preset, 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, name, def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
      return id as string;
    }, { name, preset });
    const defOf = (id: string) => `JSON.parse(window.__mapmaker.store.world.get('map_space', ${JSON.stringify(id)}).settings)`;
    // (The same of a frame of an export of the map in view: the whole planet, with what an export works out for it.
    // A planet has no map of the Earth under it.)
    const exported = () => page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const shot = B.defaultShot(s.spaceId, { lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 0.5);
      shot.width = 640; shot.height = 320; shot.overlays = []; shot.graticule = false;
      const c = document.createElement('canvas'); c.width = 640; c.height = 320;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, 0, B.PASS_DEFS.find((d: any) => d.name === 'all'), 640, 320, null, await B.terrainFor(s.world, s.spaceId, shot));
      const d = ctx.getImageData(0, 0, 640, 320).data;
      let blue = 0, white = 0, green = 0, n = 0;
      for (let k = 0; k < d.length; k += 4 * 7) {
        n++;
        // (Open sea is dark: the pale line round the map's edge is not it.)
        if (d[k + 2] > d[k] + 25 && d[k + 2] > d[k + 1] + 10 && d[k] < 110) blue++;
        else if (d[k] > 185 && d[k + 1] > 195 && d[k + 2] > 200) white++;
        // (Plants' green as the Earth's land is photographed from space, D273: above the red, the blue not above it.)
        else if (d[k + 1] > d[k] + 5 && d[k + 1] >= d[k + 2]) green++;
      }
      return { sea: blue / n, ice: white / n, green: green / n };
    });
    // (Drawn with its cover: the planet's history made, its land seen from space at hand, and the picture settled.)
    const drawn = async (id: string, ok: (p: { sea: number; ice: number; green: number }) => boolean) => {
      await page.waitForFunction((id) => {
        const m = (window as any).__mapmaker, s = m.store, def = JSON.parse(s.world.get('map_space', id).settings).sim.definition;
        return !!s.simFor(def) && !!s.simCoverAt(def, 0);
      }, id, { timeout: 300_000 });
      let p = await seen();
      for (let i = 0; i < 120 && !ok(p); i++) { await page.waitForTimeout(500); p = await seen(); }
      return p;
    };
    // An Earth: seen as from space by default (its land by what covers it), green land, blue sea, ice at its poles.
    const earthId = await make('Map Prime', 'earthlike');
    await h.saved();
    assert.equal(await page.evaluate(`${defOf(earthId)}.terrain.palette`), 'satellite');
    const earth = await drawn(earthId, (p) => p.sea > 0.3 && p.green > 0.02);
    assert.ok(earth.sea > 0.3 && earth.green > 0.02 && earth.ice < 0.3, `an Earth's map: ${JSON.stringify(earth)}`);
    await h.screenshot('planet-map-earth');
    const earthOut = await exported();
    assert.ok(earthOut.sea > 0.3 && earthOut.green > 0.02 && earthOut.ice < 0.3, `an Earth exported: ${JSON.stringify(earthOut)}`);
    // Its rivers follow the water that runs off its land.
    const earthRivers = await page.evaluate(`window.__mapmaker.bench.planet.rivers(${defOf(earthId)}.sim.definition)`) as { rivers: number; runoff: number };
    assert.ok(earthRivers.rivers > 5 && earthRivers.runoff > 20, JSON.stringify(earthRivers));
    // A frozen planet: its sea is still sea (blue under no territory would be the sea's colour), drawn as ice.
    const ballId = await make('Ice Prime', 'frozen');
    await h.saved();
    // (Its ice in the picture's pixels: the rest is bare rock where too little snow falls to lie, which on this
    // planet lies round the poles, where the picture draws land several times too wide; D306.)
    const ball = await drawn(ballId, (p) => p.ice > 0.5);
    assert.ok(ball.ice > 0.5 && ball.sea < 0.005, `a frozen planet's map: ice over its sea, no open water (${JSON.stringify(ball)})`);
    // (Snow falls on it, and no month thaws its ground: nothing runs, so no rivers.)
    const ballRivers = await page.evaluate(`window.__mapmaker.bench.planet.rivers(${defOf(ballId)}.sim.definition)`) as { rivers: number; runoff: number };
    assert.deepEqual(ballRivers, { rivers: 0, runoff: 0 });
    await h.screenshot('planet-map-frozen');
    const ballOut = await exported();
    assert.ok(ballOut.ice > 0.6 && ballOut.sea < 0.005, `a frozen planet exported: ice over its sea (${JSON.stringify(ballOut)})`);
    // A scorched planet: nothing rains, so no rivers; and no sea.
    const dryId = await make('Dry Prime', 'scorched');
    await h.saved();
    const dry = await drawn(dryId, (p) => p.sea < 0.01 && p.ice < 0.01);
    assert.ok(dry.sea < 0.01 && dry.ice < 0.01 && dry.green < 0.01, `a scorched planet's map: ${JSON.stringify(dry)}`);
    const dryRivers = await page.evaluate(`window.__mapmaker.bench.planet.rivers(${defOf(dryId)}.sim.definition)`) as { rivers: number; runoff: number };
    assert.deepEqual(dryRivers, { rivers: 0, runoff: 0 });
    await h.screenshot('planet-map-scorched');
    // A planet with no air and no water: its lowest plains lie at the level its heights are against, and are no
    // shore: no water anywhere on its map, on screen or exported (they were drawn half as sea).
    const bareId = await make('Bare Map Prime', 'airless');
    await h.saved();
    const bare = await drawn(bareId, (p) => p.sea < 0.005 && p.ice < 0.01);
    assert.ok(bare.sea < 0.005 && bare.ice < 0.01 && bare.green < 0.01, `an airless planet's map: ${JSON.stringify(bare)}`);
    const bareOut = await exported();
    assert.ok(bareOut.sea < 0.005 && bareOut.ice < 0.01, `an airless planet exported: ${JSON.stringify(bareOut)}`);
    // (Nothing of its picture is bluer than it is red: bare grey rock.)
    const bluish = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(Math.round(c.width * 0.3), Math.round(c.height * 0.35), Math.round(c.width * 0.4), Math.round(c.height * 0.3)).data;
      let n = 0, blue = 0;
      for (let k = 0; k < d.length; k += 4 * 11) { n++; if (d[k + 2] > d[k] + 12) blue++; }
      return blue / n;
    });
    assert.ok(bluish < 0.01, `${(bluish * 100).toFixed(1)}% of the middle of an airless planet's map is bluish`);
    await h.screenshot('planet-map-airless');
    for (let i = 0; i < 4; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => /^(Map|Ice|Dry|Bare Map) Prime$/.test(m.name))), false);
  });

  await h.step('The test of this computer for detailed planet maps (D272): from the Help menu, in its quick form; what it timed, the pictures of a region at two zooms, the results to copy; nothing kept', async () => {
    const maps = await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').length);
    await page.evaluate(() => { (window as any).__mapmakerDetailQuick = true; });
    await page.getByTestId('menu-help').click();
    await page.getByTestId('command-detail-test').click();
    await page.getByTestId('detail-test-dialog').waitFor();
    await page.getByTestId('detail-test-start').click();
    await page.getByTestId('detail-test-running').waitFor();
    await page.getByTestId('detail-test-results').waitFor({ timeout: 300_000 });
    // What it timed, with this computer's processor and workers.
    const text = await page.getByTestId('detail-test-text').inputValue();
    assert.match(text, /^Map Maker: test of this computer for detailed planet maps/);
    assert.match(text, /\d+ threads/);
    assert.match(text, /A new planet's land, climate and surface: [\d.]+ s/);
    assert.match(text, /Estimated, the whole planet at about 4\.9 km: /);
    assert.match(await page.getByTestId('detail-test-whole').textContent() ?? '', /estimated from the tiles/);
    // The pictures: a region at two zooms, drawn (not blank: the land's colours and its relief differ across them).
    const pics = page.getByTestId('detail-test-picture');
    assert.equal(await pics.count(), 2);
    const spread = await page.evaluate(async () => Promise.all([...document.querySelectorAll('[data-testid=detail-test-picture]')].map(async (el) => {
      const img = el as HTMLImageElement;
      await img.decode();
      const c = document.createElement('canvas'); c.width = 80; c.height = 50;
      const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0, 80, 50);
      const d = ctx.getImageData(0, 0, 80, 50).data;
      let lo = 255, hi = 0;
      for (let k = 0; k < d.length; k += 4) { const v = (d[k] + d[k + 1] + d[k + 2]) / 3; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      return hi - lo;
    })));
    for (const s of spread) assert.ok(s > 40, `a picture with something in it (${s})`);
    await h.screenshot('detail-test');
    // Nothing kept: the project has the maps it had.
    await page.getByTestId('detail-test-dialog').getByRole('button', { name: 'Close' }).first().click(); // (D556: a Close at the bottom too before the test starts)
    await page.getByTestId('detail-test-dialog').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').length), maps);
    await page.evaluate(() => { delete (window as any).__mapmakerDetailQuick; });
  });

  await h.step('Plates and volcanoes in the Planet Studio (D274): today\'s plate boundaries and volcanoes drawn over the picture from the planet\'s history, said in words; not offered at an earlier moment; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Plate Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    // Offered once the planet's history is made (by itself), and off at first.
    await page.waitForFunction(() => (document.querySelector('[data-testid=studio-plates]') as HTMLInputElement | null)?.disabled === false, undefined, { timeout: 240_000 });
    const overlay = page.getByTestId('studio-plates-canvas');
    assert.equal(await overlay.isVisible(), false);
    await page.getByTestId('studio-plates').check();
    await page.waitForFunction(() => Number((document.querySelector('[data-testid=studio-plates-canvas]') as HTMLCanvasElement | null)?.dataset.lines ?? 0) > 0, undefined, { timeout: 120_000 });
    // Drawn over the picture: the ridges' red, the trenches' blue, the hotspots' orange; most of the picture left clear.
    const drawn = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-plates-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let red = 0, blue = 0, orange = 0, clear = 0;
      for (let k = 0; k < d.length; k += 4) {
        if (d[k + 3] < 20) { clear++; continue; }
        if (d[k] > 200 && d[k + 1] < 110 && d[k + 2] < 90) red++;
        else if (d[k + 2] > 200 && d[k] < 160 && d[k + 1] > 170) blue++;
        else if (d[k] > 220 && d[k + 1] > 120 && d[k + 1] < 190 && d[k + 2] < 110) orange++;
      }
      return { lines: Number(c.dataset.lines), points: Number(c.dataset.points), red, blue, orange, clear: clear / (d.length / 4) };
    });
    assert.ok(drawn.lines > 10 && drawn.points > 50 && drawn.red > 150 && drawn.blue > 150 && drawn.orange > 10 && drawn.clear > 0.8, JSON.stringify(drawn));
    assert.match((await page.getByTestId('studio-plates-legend').getAttribute('title')) ?? '', /^Today's plates: [\d,]+ km of spreading ridges, [\d,]+ km of trenches, [\d,]+ km of transform faults.*; [\d,]+ volcanoes along the arcs; \d+ hotspots? \(\d+ active\) and the [\d,]+ volcanoes they built, carried with their plates; \d+ lesser hotspots and the [\d,]+ seamounts and small islands they built on the sea floor\./);
    await page.waitForFunction(() => ((document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '').startsWith('satellite:'), undefined, { timeout: 240_000 });
    await h.screenshot('studio-plates');
    // At an earlier moment of the history: today's plates alone, so not offered, and not drawn.
    await page.getByTestId('studio-frame').fill('0');
    await page.waitForFunction(() => (document.querySelector('[data-testid=studio-plates]') as HTMLInputElement).disabled);
    assert.equal(await overlay.isVisible(), false);
    assert.equal(await page.getByTestId('studio-plates-legend').count(), 0);
    const last = await page.evaluate(() => (document.querySelector('[data-testid=studio-frame]') as HTMLInputElement).max);
    await page.getByTestId('studio-frame').fill(last);
    await page.waitForFunction(() => Number((document.querySelector('[data-testid=studio-plates-canvas]') as HTMLCanvasElement | null)?.dataset.lines ?? 0) > 0, undefined, { timeout: 120_000 });
    assert.equal(await overlay.isVisible(), true);
    await page.getByTestId('studio-plates').uncheck();
    assert.equal(await overlay.isVisible(), false);
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Plate Prime')), false);
    await page.getByTestId('studio-history').click();
  });

  await h.step('The rock at the surface in the Planet Studio (D275): a layer of its own, in a geological map\'s colours, said in words; today\'s alone at an earlier moment; undone', async () => {
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Rock Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
    });
    await h.saved();
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('open-planet-studio').click();
    await page.getByTestId('planet-studio').waitFor();
    await page.waitForFunction(() => (document.querySelector('[data-testid=studio-plates]') as HTMLInputElement | null)?.disabled === false, undefined, { timeout: 240_000 });
    await page.getByTestId('studio-layer').selectOption('rock');
    await page.waitForFunction(() => ((document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement).dataset.drawn ?? '').startsWith('rock:'), undefined, { timeout: 240_000 });
    assert.match(await text('studio-legend'), /^Rock at the surface: [a-z ,()]+… \(from what each place's crust has been through\)( · click a place to ask why)?$/);
    // In a geological map's colours: the shields' pink, the limestone's blue, the sea floor's dark blue among them.
    const colours = await page.evaluate(() => {
      const c = document.querySelector('[data-testid=studio-canvas]') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      const seen = new Set<string>();
      for (let k = 0; k < d.length; k += 4 * 3) seen.add(`${d[k]},${d[k + 1]},${d[k + 2]}`);
      return [...seen];
    });
    for (const want of ['70,96,130', '120,176,222', '214,210,160']) assert.ok(colours.includes(want), `${want} among ${colours.length} colours`);
    await h.screenshot('studio-rock');
    // At an earlier moment: today's rock, and said so.
    await page.getByTestId('studio-frame').fill('0');
    await page.waitForFunction(() => /^Today's \(this layer is worked out for the present alone\): Rock at the surface/.test(document.querySelector('[data-testid=studio-legend]')?.textContent ?? ''), undefined, { timeout: 120_000 });
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Rock Prime')), false);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Today\'s land in detail (D277, D279, D282, D285): a planet map\'s relief at about 5 km made from its button (quickly, for the test) with its progress; today\'s map drawn from it (4,096 × 2,048, as the Earth\'s) and coloured by its ground at 5 km once that is made, its lakes flat in today\'s heights, close up its own close-ups in the ground\'s colours; kept with the project; made finer (High, about 2.5 km) with the time left, the map then drawn from it and its ground at 2.5 km, its close-ups finer, kept apart; an earlier moment from the history; undone', async () => {
    const id = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const def = m.bench.planet.newDefinition('earthlike', 4);
      def.simulation.spanMyr = 100;
      const id = s.execute((w: any) => m.bench.commands.createSimPlanet(w, 'Relief Prime', def));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null });
      // (Few steps of the erosion: made in a minute or two rather than minutes.)
      m.bench.relief.quick(2);
      return id as string;
    });
    await h.saved();
    const grid = () => page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time); return g ? { w: g.grid.width, h: g.grid.height, relief: g.key.includes(':relief:') } : null; });
    // Its history made, the map drawn from it; the button to make the land in detail offered.
    await page.getByTestId('relief-make').waitFor({ timeout: 300_000 });
    assert.deepEqual(await grid(), { w: 1024, h: 512, relief: false });
    await page.getByTestId('relief-make').click();
    // How far along while it is made; then today's land in detail.
    await page.waitForFunction(() => /^Making the land in detail… \d+%/.test(document.querySelector('[data-testid=relief-note]')?.textContent ?? ''), undefined, { timeout: 60_000 });
    await page.waitForFunction(() => (document.querySelector('[data-testid=relief-note]')?.textContent ?? '').startsWith('Today\'s land in detail'), undefined, { timeout: 900_000 });
    assert.deepEqual(await grid(), { w: 4096, h: 2048, relief: true });
    // (D279) Its ground made by itself a moment later: today's colours its ground's at 4,096 × 2,048.
    const colours = () => page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return c ? { w: c.width, h: c.height, ground: String(c.key).startsWith('ground:'), lit: !!c.trueLight } : null; });
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:'); }, undefined, { timeout: 600_000 });
    // (D290) And lit by its true slopes, as ground seen from space.
    assert.deepEqual(await colours(), { w: 4096, h: 2048, ground: true, lit: true });
    // (D352) With the land's fine pattern from space laid on (learned from the Earth's photograph): on most of the land,
    // nowhere on the sea; the picture without it kept too, and shown where "What is shown" says so.
    const grain = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), fine = s.coverOf(sp, g), plain = s.coverOf(sp, g, false);
      let land = 0, differ = 0, sea = 0;
      for (let k = 0; k < g.grid.data.length; k += 3) {
        const d = fine.pixels[4 * k] !== plain.pixels[4 * k] || fine.pixels[4 * k + 1] !== plain.pixels[4 * k + 1] || fine.pixels[4 * k + 2] !== plain.pixels[4 * k + 2];
        if (g.grid.data[k] > 0) { land++; if (d) differ++; } else if (d) sea++;
      }
      return { keys: [String(fine.key).endsWith(':grain'), String(plain.key).endsWith(':grain')], most: differ > 0.6 * land, sea };
    });
    assert.deepEqual(grain, { keys: [true, false], most: true, sea: 0 });
    await page.getByTestId('menu-view').click(); await page.getByTestId('command-show').click();
    await page.getByTestId('show-dialog').waitFor();
    assert.ok(await page.getByTestId('show-working-grain').isChecked() && await page.getByTestId('show-export-grain').isChecked(), 'the fine pattern shown to begin with');
    await page.getByTestId('show-working-grain').uncheck();
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).show?.working?.grain; }), false);
    await page.getByTestId('show-working-grain').check();
    await page.getByTestId('show-dialog').getByRole('button', { name: 'Close' }).last().click();
    assert.equal(await page.getByTestId('relief-ready').textContent(), 'Today\'s land in detail (about 5 km)');
    // (D346) The note takes the mouse, so its pop-up text shows: the element under its middle is the note itself.
    assert.ok(await page.getByTestId('relief-ready').evaluate((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el && (el.getAttribute('title') ?? '').startsWith('Today'); }), 'the note under the mouse');
    // (D285) High offered from the first: Standard or High; and, once Standard's is there, to make it finer.
    assert.match(await page.getByTestId('relief-finer').textContent() ?? '', /^Make it finer \(High, about 2\.5 km, (under a minute|about (a minute|\d+ minutes))\)$/);
    // (D282) Its lakes laid into today's heights by its ground: the map's ground at their water's flat surface.
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId); return String(s.terrainOf(sp, s.time).key).endsWith(':lakes'); }), true);
    await h.screenshot('planet-relief-whole');
    // (D338) Its lakes on its map in every look, not from space alone: their shapes worked out with its water, drawn
    // on the plain map as water, left out when "What is shown" hides them (offered for this planet, with its rivers
    // and the smallest lake shown); both changes undone.
    const lake = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, def = JSON.parse(s.world.get('map_space', s.spaceId).settings).sim.definition;
      let L: any = null;
      for (let i = 0; i < 240 && !(L = s.lakesOf(def)); i++) await new Promise((ok) => setTimeout(ok, 500));
      if (!L) return null;
      let big = 0;
      for (let i = 1; i < L.areaKm2.length; i++) if (L.areaKm2[i] > L.areaKm2[big]) big = i;
      // A place well on its greatest lake's water: the middle of the widest stretch of it along nine latitudes.
      const rings: number[] = [];
      let lo = 90, hi = -90;
      for (let k = 0; k < L.lake.length; k++) if (L.lake[k] === big) { rings.push(k); for (let i = L.start[k]; i < L.start[k + 1]; i++) { lo = Math.min(lo, L.lat[i]); hi = Math.max(hi, L.lat[i]); } }
      let lon = 0, lat = 0, wide = -1;
      for (let q = 1; q <= 9; q++) {
        const at = lo + ((hi - lo) * q) / 10, xs: number[] = [];
        for (const k of rings) for (let i = L.start[k], e = L.start[k + 1]; i < e; i++) {
          const j = i + 1 < e ? i + 1 : L.start[k], a = L.lat[i], b = L.lat[j];
          if ((a > at) !== (b > at)) xs.push(L.lon[i] + ((L.lon[j] - L.lon[i]) * (at - a)) / (b - a));
        }
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) { const w = (xs[i + 1] - xs[i]) * Math.cos((at * Math.PI) / 180); if (w > wide) { wide = w; lon = (xs[i] + xs[i + 1]) / 2; lat = at; } }
      }
      return { lakes: L.areaKm2.length as number, km2: Math.round(L.areaKm2[big]), lon, lat, wideKm: Math.round(wide * 111.2) };
    });
    assert.ok(lake && lake.lakes >= 3 && lake.wideKm >= 40 && lake.wideKm < 3000, `the planet's lakes, and its greatest: ${JSON.stringify(lake)}`);
    await page.evaluate(([lon, lat]) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, lon, lat, zoom: 3.4 }); }, [lake.lon, lake.lat]);
    const drawnLakes = () => page.evaluate(() => (window as any).__mapmaker.store.renderer.lastPlanetLakes as { leastKm2: number; shown: number } | null);
    const middle = async () => {
      await page.waitForTimeout(800);
      const { cx, cy } = await h.centre();
      return page.evaluate(([x, y]) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; const r = c.getBoundingClientRect(), k = c.width / r.width; const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 2, Math.round((y - r.top) * k) - 2, 5, 5).data; const m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let q = 0; q < 3; q++) m[q] += d[i + q] / (d.length / 4); return m.map(Math.round); }, [cx, cy]);
    };
    // The plain map (no terrain drawn): the lake's water where its land's colour was.
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, null)); });
    await page.waitForFunction(() => ((window as any).__mapmaker.store.renderer.lastPlanetLakes?.shown ?? 0) > 0, undefined, { timeout: 30_000 });
    const near = await drawnLakes();
    assert.ok(near && near.shown >= 1 && near.shown <= lake.lakes && near.leastKm2 <= lake.km2, `lakes drawn close up: ${JSON.stringify(near)} of ${JSON.stringify(lake)}`);
    const water = await middle();
    await h.screenshot('planet-lakes-plain');
    // (Seen whole, only the lakes large enough to make out.)
    const before = await page.evaluate(() => { const s = (window as any).__mapmaker.store, c = { ...s.camera }; s.setCamera({ ...c, zoom: 0 }); return c; });
    await page.waitForFunction((n) => { const l = (window as any).__mapmaker.store.renderer.lastPlanetLakes; return !!l && l.shown < n; }, near.shown, { timeout: 30_000 }).catch(() => null);
    const far = await drawnLakes();
    assert.ok(far && far.leastKm2 > near.leastKm2 && far.shown <= near.shown, `lakes drawn from afar: ${JSON.stringify(far)}; close up: ${JSON.stringify(near)}`);
    await page.evaluate((c) => { (window as any).__mapmaker.store.setCamera(c); }, before);
    // An exported picture shows them as the map does: the same frame with lakes hidden in exports is another
    // picture, and with them back the first again.
    const still = () => page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const shot = { ...B.defaultShot(s.spaceId, { ...s.camera }, s.time, s.time, 24, 1 / 24), width: 640, height: 360, transparent: false };
      const r = await B.runExport({ projectId: s.projectId, world: s.world, engine: s.engine, shot, shotName: 'Lakes still', passNames: ['all'], scale: 1 });
      return JSON.stringify(r.checksums);
    });
    const withLakes = await still();
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldShow(w, s.spaceId, { export: { lakes: false } })); });
    const without = await still();
    await page.getByTestId('undo').click(); await h.saved();
    assert.ok(withLakes.length > 10 && withLakes !== without && withLakes === await still(), `an exported picture of the plain map with its lakes (${withLakes}), without (${without})`);
    // Hidden by "What is shown": the land's colour there; the rows for this planet's lakes and rivers, and how many
    // lakes the smallest size shown leaves.
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldShow(w, s.spaceId, { working: { lakes: false } })); });
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastPlanetLakes === null, undefined, { timeout: 30_000 });
    const dry = await middle();
    assert.ok(water[2] > water[0] + 10 && Math.max(...water.map((v, q) => Math.abs(v - dry[q]))) > 15, `the lake's water on the plain map (${water}) and with lakes hidden (${dry})`);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: 'show' }));
    const shownDialog = page.getByTestId('show-dialog').last();
    await shownDialog.waitFor();
    assert.ok(!(await shownDialog.getByTestId('show-working-lakes').isChecked()) && await shownDialog.getByTestId('show-export-lakes').isChecked() && await shownDialog.getByTestId('show-working-rivers').isChecked(), 'this planet\'s lakes and rivers in "What is shown"');
    assert.match(await shownDialog.innerText(), new RegExp(`${lake.lakes.toLocaleString()} of ${lake.lakes.toLocaleString()} lakes shown`));
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: null }));
    for (let q = 0; q < 2; q++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.deepEqual(await page.evaluate(() => { const s = (window as any).__mapmaker.store, st = JSON.parse(s.world.get('map_space', s.spaceId).settings); return [st.terrain?.palette, st.show?.working?.lakes ?? true]; }), ['satellite', true]);
    // Close up over its highest ground: the relief's own close-ups, cells of about 5 km.
    await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, g = s.terrainOf(s.world.get('map_space', s.spaceId), s.time).grid;
      // (Within 60° of the equator: nearer a pole the same zoom shows the ground several times closer from east to
      // west, and a close-up is made where this step expects the relief's own cells. The planet of D306 has its
      // highest ground at 77° north.)
      let best = Math.floor(g.height / 2) * g.width;
      for (let k = Math.floor(g.height / 6) * g.width; k < Math.floor((5 * g.height) / 6) * g.width; k++) if (g.data[k] > g.data[best]) best = k;
      const lon = -180 + ((best % g.width) + 0.5) * (360 / g.width), lat = 90 - (Math.floor(best / g.width) + 0.5) * (180 / g.height);
      s.setCamera({ ...s.camera, lon, lat, zoom: 3.6 });
    });
    await page.waitForFunction(() => { const d = (window as any).__mapmaker.bench.relief.lastDetail(); return !!d && d.key.startsWith('relief:') && d.coloured; }, undefined, { timeout: 60_000 });
    const close = await page.evaluate(() => (window as any).__mapmaker.bench.relief.lastDetail());
    assert.ok(close.dLat < 0.06 && close.width > 50 && close.height > 30 && close.coloured, JSON.stringify(close));
    await h.screenshot('planet-relief-close');
    // (D337) A close-up's own colours are its ground's as seen from space: in a look that colours the land by its
    // height (the atlas', a desert's) the close-up is coloured by its height too. The same land differs between
    // those two looks (it was the same dark ground in both).
    const landIn = async (palette: string) => {
      await page.evaluate((palette) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setWorldTerrain(w, s.spaceId, { palette })); }, palette);
      await page.waitForTimeout(800);
      const { cx, cy } = await h.centre();
      return page.evaluate(([x, y]) => { const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement; const r = c.getBoundingClientRect(), k = c.width / r.width; const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 10, Math.round((y - r.top) * k) - 10, 21, 21).data; const m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let q = 0; q < 3; q++) m[q] += d[i + q] / (d.length / 4); return m.map(Math.round); }, [cx, cy]);
    };
    const inDesert = await landIn('desert'), inAtlas = await landIn('atlas');
    assert.ok(Math.max(...inAtlas.map((v, q) => Math.abs(v - inDesert[q]))) > 15, `the close-up in the atlas' colours (${inAtlas}) and in a desert's (${inDesert})`);
    await h.screenshot('planet-relief-close-atlas');
    // (Both changes of look undone: the look as it was, and nothing more to undo than before.)
    for (let q = 0; q < 2; q++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).terrain.palette; }), 'satellite');
    // Kept with the project (written a moment after it is made).
    const kept = await page.evaluate(async (id) => {
      const m = (window as any).__mapmaker, def = JSON.parse(m.store.world.get('map_space', id).settings).sim.definition;
      for (let i = 0; i < 120; i++) { const r = await m.bench.relief.kept(def); if (r) return { N: r.N, base: r.base?.width }; await new Promise((ok) => setTimeout(ok, 500)); }
      return null;
    }, id);
    assert.deepEqual(kept, { N: 2048, base: 4096 });
    // (D308) A relief kept by the version before stays in use, as it was made: this planet's file, put under another
    // planet's key of the version before (which has none of today's), is read back as that planet's relief.
    const older = await page.evaluate(async (id) => {
      const m = (window as any).__mapmaker, B = m.bench, def = JSON.parse(m.store.world.get('map_space', id).settings).sim.definition;
      const other = B.planet.newDefinition('earthlike', 5);
      other.simulation.spanMyr = 100;
      const api = `/api/projects/${encodeURIComponent(m.store.projectId)}/reliefs/`, mine = B.relief.keysKept(def), theirs = B.relief.keysKept(other);
      const none = await B.relief.kept(other);
      const bytes = await (await fetch(api + mine[0])).arrayBuffer();
      await fetch(api + theirs[1], { method: 'PUT', body: new Blob([bytes]) });
      const r = await B.relief.kept(other);
      return { keys: [mine.length, new Set([...mine, ...theirs]).size], none: !!none, N: r?.N ?? 0 };
    }, id);
    assert.deepEqual(older, { keys: [9, 18], none: false, N: 2048 });
    // (D285) Made finer: High's relief at about 2.5 km of the same planet, how far along and the time left, the coarser
    // drawn meanwhile; then today's map drawn from it, coloured by its ground at 2.5 km (its own key), its close-ups
    // finer; kept apart from Standard's, with the heights its water is worked out from.
    const coverKey = () => page.evaluate(() => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return c ? String(c.key) : null; });
    const standardGround = await coverKey();
    await page.getByTestId('relief-finer').click();
    await page.waitForFunction(() => /Making it finer \(High\)… \d+%/.test(document.querySelector('[data-testid=relief-note]')?.textContent ?? ''), undefined, { timeout: 60_000 });
    assert.equal(await page.getByTestId('relief-ready').getAttribute('data-quality'), 'standard');
    await page.waitForFunction(() => /\d+%, (less than a minute|under a minute|about (a minute|\d+ min(utes)?|\d+ s)) left/.test(document.querySelector('[data-testid=relief-note]')?.textContent ?? ''), undefined, { timeout: 600_000 });
    await page.waitForFunction(() => document.querySelector('[data-testid=relief-ready]')?.getAttribute('data-quality') === 'high', undefined, { timeout: 1_500_000 });
    assert.deepEqual(await grid(), { w: 4096, h: 2048, relief: true });
    await page.waitForFunction((was) => { const s = (window as any).__mapmaker.store, sp = s.world.get('map_space', s.spaceId), g = s.terrainOf(sp, s.time), c = g ? s.coverOf(sp, g) : null; return !!c && String(c.key).startsWith('ground:') && String(c.key) !== was; }, standardGround, { timeout: 900_000 });
    assert.equal(await page.getByTestId('relief-ready').textContent(), 'Today\'s land in detail (High, about 2.5 km)');
    assert.equal(await page.getByTestId('relief-finer').count(), 0);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: s.camera.zoom + 0.6 }); });
    await page.waitForFunction(() => { const d = (window as any).__mapmaker.bench.relief.lastDetail(); return !!d && d.key.startsWith('relief:') && d.coloured && d.dLat < 0.03; }, undefined, { timeout: 120_000 });
    await h.screenshot('planet-relief-high-close');
    // (D288) Closer in than its relief: a close-up of the region in view, made once the map rests, with how far along;
    // in its ground's colours, the map drawn from it; its tiles kept on this computer (D287).
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: s.camera.zoom + 2 }); });
    await page.waitForFunction(() => /Making a close-up \(about [\d.]+ (km|m)(, Extreme)?\)… \d+%/.test(document.querySelector('[data-testid=relief-note]')?.textContent ?? ''), undefined, { timeout: 120_000 });
    await page.waitForFunction(() => { const c = (window as any).__mapmaker.bench.relief.lastCloseUp(); return !!c && c.level >= 5 && c.coloured; }, undefined, { timeout: 900_000 });
    const cu = await page.evaluate(() => (window as any).__mapmaker.bench.relief.lastCloseUp());
    assert.ok(cu.width > 100 && cu.height > 50, JSON.stringify(cu));
    await page.waitForFunction((k) => (window as any).__mapmaker.store.renderer.lastTerrain.detail === k, cu.key, { timeout: 30_000 });
    assert.equal(await page.getByTestId('closeup-making').count(), 0);
    await h.screenshot('planet-closeup');
    const keptTiles = await page.evaluate(async () => { for (let i = 0; i < 120; i++) { const u = await (await fetch('/api/closeups')).json(); if (u.tiles > 10) return u.tiles; await new Promise((ok) => setTimeout(ok, 500)); } return 0; });
    assert.ok(keptTiles > 10, `${keptTiles} close-up tiles kept`);
    // (D433) Zoomed out two notches, at once and while the map rests: always drawn from close-ups, never the relief's
    // cells alone (the blobs of before): what was sharp over the pictures made with it of more around it.
    const zoomedOut = await page.evaluate(async () => {
      const s = (window as any).__mapmaker.store, seen = new Set<string>();
      s.setCamera({ ...s.camera, zoom: s.camera.zoom - 0.5 });
      for (const t0 = performance.now(); performance.now() - t0 < 4000;) {
        await new Promise((ok) => requestAnimationFrame(ok));
        seen.add(String(s.renderer.lastTerrain.detail).split(':')[0]);
      }
      s.setCamera({ ...s.camera, zoom: s.camera.zoom + 0.5 });
      return [...seen];
    });
    assert.deepEqual(zoomedOut, ['closeup']);
    // (D288) An export close in waits for its own frame's close-up: moved on (the map not yet at rest) and exported at
    // once, the frame's close-up is made for it.
    const exported = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      s.setCamera({ ...s.camera, lon: s.camera.lon + 1.5 });
      const shot = { ...B.defaultShot(s.spaceId, { ...s.camera }, s.time, s.time, 24, 1 / 24), width: 640, height: 360, transparent: false };
      const r = await B.runExport({ projectId: s.projectId, world: s.world, engine: s.engine, shot, shotName: 'Close-up still', passNames: ['all'], scale: 1 });
      return { frames: r.frames ?? null, closeUp: B.relief.lastCloseUp(), lon: s.camera.lon };
    });
    const west = Number(exported.closeUp.key.split(':').pop().split(',')[0]);
    assert.ok(exported.closeUp.level >= 5 && exported.closeUp.coloured && exported.closeUp.key !== cu.key && west < exported.lon, JSON.stringify(exported));
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, zoom: s.camera.zoom - 2 }); });
    const keptHigh = await page.evaluate(async (id) => {
      const m = (window as any).__mapmaker, def = JSON.parse(m.store.world.get('map_space', id).settings).sim.definition;
      for (let i = 0; i < 480; i++) { const r = await m.bench.relief.kept(def, 'high'); if (r) return { N: r.N, base: r.base?.width, water: r.waterBase?.length }; await new Promise((ok) => setTimeout(ok, 500)); }
      return null;
    }, id);
    assert.deepEqual(keptHigh, { N: 4096, base: 4096, water: 6 * 512 * 512 });
    // At an earlier moment of its history: that moment's own heights, as before.
    const was = await page.evaluate(() => { const s = (window as any).__mapmaker.store, t = s.time; s.setTime({ day: t.day - Math.round(50e6 * 365.2425), ms: 0 }); return t; });
    assert.deepEqual(await grid(), { w: 1024, h: 512, relief: false });
    assert.equal((await colours())?.ground ?? false, false);
    await page.evaluate((t) => (window as any).__mapmaker.store.setTime(t), was);
    assert.deepEqual(await grid(), { w: 4096, h: 2048, relief: true });
    // (D290) And lit by its true slopes, as ground seen from space.
    assert.deepEqual(await colours(), { w: 4096, h: 2048, ground: true, lit: true });
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.bench.relief.quick(null); m.store.setCamera({ ...m.store.camera, lon: 0, lat: 0, zoom: 0 }); });
    // The choices of the fine pattern above are steps to undo before the map's own.
    for (let i = 0; i < 3 && await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Relief Prime')); i++) await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').some((m: any) => m.name === 'Relief Prime')), false);
  });

  await h.step('The studios: each page its own panels; panels dock, float, close and open again, resize; Save and Reset workspace (D196, D234)', async () => {
    const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    // The layout as it reads: rows (a|b) and columns (a/b) of groups [x,y]; floating windows after +.
    const sig = () => page.evaluate(() => {
      const r = (n: any): string => (n.kind === 'stack' ? `[${n.panels.join(',')}]` : `(${n.children.map(r).join(n.dir === 'row' ? ' | ' : ' / ')})`);
      const l = (window as any).__mapmaker.store.dockNow();
      return r(l.root) + l.floats.map((f: any) => ` + {${f.panels.join(',')}}`).join('');
    });
    // (D674) The five lists; the others open into the same group from its ≡ menu. (D677) History's timeline under the map alone.
    const LISTS = '[story,cast,maps,shots,notes]';
    const FIRST = `([tools] | ${LISTS} | ([viewer] / [timebar]) | [properties,looks])`; // (D537: Looks a tab beside Properties)
    /** A tab carried by the pointer to a point (the drop mark shown on the way), let go there. */
    const carry = async (panel: string, to: { x: number; y: number }, ctrl = false) => {
      const t = await box(`[data-testid="dock-tab-${panel}"]`);
      await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
      await page.mouse.down();
      await page.mouse.move(t.x + t.width / 2 + 12, t.y + t.height / 2 + 12, { steps: 3 });
      if (ctrl) await page.keyboard.down('Control');
      await page.mouse.move(to.x, to.y, { steps: 8 });
      const marked = await page.getByTestId('dock-drop-mark').count();
      await page.mouse.up();
      if (ctrl) await page.keyboard.up('Control');
      return marked;
    };
    // History, as it is at first: the tool strip, the lists as tabs of one group, the map, Properties; under the map its
    // timeline, the time bar (D244) made tall (D677): 30 % of the window's height, 334 at most.
    await page.getByTestId('studio-history').click();
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    assert.equal(await store('s.pageNow()'), 'history');
    assert.equal(await sig(), FIRST);
    const under = Math.round((await box('[data-testid="dock-stack-timebar"]')).height);
    assert.equal(under, await page.evaluate(() => Math.max(150, Math.min(334, Math.round(window.innerHeight * 0.3)))));
    await page.getByTestId('history-time').waitFor();
    assert.equal(await page.locator('.timeline').count(), 0, 'no timeline: organising events is the Timeline studio\'s work');
    assert.equal(Math.round((await box('[data-testid="dock-stack-properties-looks"]')).width), 310);
    // One list at a time, by its tab.
    assert.equal(await page.locator('.list-panel').count(), 1, 'only the list in front is drawn');
    await page.getByTestId('dock-tab-story').click();
    await page.locator('.list-panel[data-list="story"]').waitFor();
    assert.equal(await page.locator('.list-panel').count(), 1);
    await page.getByTestId('dock-tab-cast').click();
    await page.locator('.list-panel[data-list="cast"]').waitFor();
    await h.screenshot('studio-history');
    // Timeline: the timeline over the whole page, the small map in its own corner (D685); the five lists folded at the
    // left; no column at the right until something is chosen; no tools to draw with (the map only chooses).
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    assert.equal(await store('s.pageNow()'), 'timeline');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    const small = await box('.tl-corner'), room = await box('[data-testid="dock-stack-timeline"]');
    assert.ok(small.height <= 160 && small.width <= 300, 'the map very small, in the corner (D656)');
    assert.ok(room.width > page.viewportSize()!.width - 60, `the timeline takes the room: ${room.width}`);
    assert.equal(await page.locator('.dock-stack.aside').count(), 0, 'no column beside it until something is chosen');
    assert.equal(await page.getByTestId('tool-strip').count(), 0);
    assert.equal(await page.getByTestId('options-bar').count(), 0);
    assert.equal(await store('s.tool'), 'select');
    // Map Studio: the maps in front; the map's own settings in Properties.
    await page.getByTestId('studio-map').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('map-setup').waitFor();
    assert.equal(await page.locator('.list-panel [data-testid="open-calendar"]').count(), 0);
    if (await page.getByTestId('map-setup').getByTestId('open-calendar').count()) {
      await page.getByTestId('map-setup').getByTestId('open-calendar').click();
      await page.locator('.modal').waitFor();
      await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: null }));
    }
    await h.screenshot('studio-map');
    // Looks: tools of its own to design by hand (D251), not History's; a tool taken in History comes back on returning there.
    await page.getByTestId('studio-history').click();
    await h.chooseTool('lasso');
    await page.getByTestId('studio-looks').click();
    assert.equal(await store('s.tool'), 'select');
    await page.getByTestId('tool-shape').waitFor();
    assert.equal(await page.getByTestId('tool-lasso').count(), 0);
    await page.getByTestId('studio-history').click();
    assert.equal(await store('s.tool'), 'lasso');
    await page.getByTestId('tool-select').click();
    // The story line is a view of the Timeline page (D10000), not of Presentation; that has two pages, Shots and Export, each its own layout.
    await page.getByTestId('studio-present').click();
    assert.equal(await page.getByTestId('present-page-charts').count(), 0);
    await h.goto('charts');
    assert.equal(await store('s.studioNow()'), 'timeline');
    assert.equal(await store('s.pageNow()'), 'charts');
    await page.locator('[data-testid^="dock-stack-story-line"]').first().waitFor();
    // (The Timeline opens on the one of its views last seen.)
    await h.goto('timeline');
    assert.equal(await store('s.pageNow()'), 'timeline');
    await h.goto('export');
    assert.equal(await store('s.mode'), 'present');
    assert.equal(await store('s.pageNow()'), 'export');
    await page.locator('[data-testid="dock-stack-export"]').waitFor();
    await page.getByTestId('studio-history').click();
    await page.getByTestId('studio-present').click();
    assert.equal(await store('s.pageNow()'), 'export', 'Presentation opens on the page of it last used');
    await h.goto('shots');
    assert.equal(await store('s.pageNow()'), 'shots');
    await page.getByTestId('studio-history').click();
    assert.equal(await store('s.mode'), 'world');
    // Docking. A tab dropped on another group's tabs joins them, in front.
    const canvas0 = await box('[data-testid="map-canvas"]');
    const lists = await box(`[data-testid="dock-stack-story-cast-maps-shots-notes"] .dock-tabs`);
    assert.equal(await carry('properties', { x: lists.x + lists.width - 30, y: lists.y + lists.height / 2 }), 1, 'the drop is marked on the way');
    assert.equal(await sig(), `([tools] | [story,cast,maps,shots,notes,properties] | ([viewer] / [timebar]) | [looks])`);
    await page.locator('.properties-panel').waitFor();
    assert.equal(await page.getByTestId('dock-tab-properties').getAttribute('aria-selected'), 'true');
    // (Waited for, not read at once: the layout settles when the browser next lays it out.)
    await page.waitForFunction(() => document.querySelector('[data-testid="dock-stack-looks"]')!.getBoundingClientRect().height > 500, null, { timeout: 5000 }).catch(() => {});
    assert.ok((await box('[data-testid="dock-stack-looks"]')).height > 500, 'the Looks panel takes the whole column it shared');
    void canvas0;
    // Dropped at the bottom edge of the map: a group of its own under the map.
    const map = await box('.viewer-panel');
    await carry('properties', { x: map.x + map.width / 2, y: map.y + map.height - 15 });
    assert.equal(await sig(), `([tools] | ${LISTS} | ([viewer] / [properties] / [timebar]) | [looks])`);
    await h.screenshot('dock-under-map');
    // Held with Ctrl, it floats where it is let go; a floating window is moved by its title row and resized by its corner.
    await carry('properties', { x: map.x + 300, y: map.y + 120 }, true);
    assert.equal(await sig(), `([tools] | ${LISTS} | ([viewer] / [timebar]) | [looks]) + {properties}`);
    const f0 = await box('[data-testid="dock-float-properties"]');
    await page.mouse.move(f0.x + f0.width - 40, f0.y + 10);
    await page.mouse.down();
    await page.mouse.move(f0.x + f0.width - 140, f0.y + 70, { steps: 5 });
    await page.mouse.up();
    const f1 = await box('[data-testid="dock-float-properties"]');
    assert.deepEqual([Math.round(f1.x - f0.x), Math.round(f1.y - f0.y)], [-100, 60]);
    const corner = await box('[data-testid="dock-float-properties"] .dock-float-corner');
    await page.mouse.move(corner.x + 6, corner.y + 6);
    await page.mouse.down();
    await page.mouse.move(corner.x + 66, corner.y + 46, { steps: 5 });
    await page.mouse.up();
    const f2 = await box('[data-testid="dock-float-properties"]');
    assert.deepEqual([Math.round(f2.width - f1.width), Math.round(f2.height - f1.height)], [60, 40]);
    await page.getByTestId('dock-tab-cast').click();
    await page.getByTestId(`entity-row-${A}`).click();
    await page.getByTestId('dock-float-properties').getByTestId('entity-panel').waitFor();
    await h.screenshot('dock-floating');
    // Closed by its ×, and opened again from the Window menu: back on its side of the map, as at first.
    await page.getByTestId('dock-close-properties').click();
    assert.equal(await page.locator('.properties-panel').count(), 0);
    await page.getByTestId('menu-window').click();
    assert.equal(await page.getByTestId('command-panel-properties').getAttribute('aria-checked'), 'false');
    assert.equal(await page.getByTestId('command-panel-shot').count(), 0, 'only the panels this page can hold');
    await page.getByTestId('command-panel-properties').click();
    await page.locator('.properties-panel').waitFor();
    assert.equal(await sig(), FIRST);
    // Chosen in the Window menu, a panel behind another tab comes to the front; in front, it closes.
    await page.getByTestId('menu-window').click();
    assert.equal(await page.getByTestId('command-panel-shots').getAttribute('aria-checked'), 'true');
    await page.getByTestId('command-panel-shots').click();
    await page.getByTestId('dock-tab-shots').and(page.locator('[aria-selected="true"]')).waitFor();
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-panel-shots').click();
    assert.equal(await sig(), `([tools] | [story,cast,maps,notes] | ([viewer] / [timebar]) | [properties,looks])`, 'Shots closed');
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-panel-shots').click();
    assert.equal(await sig(), FIRST, 'back with the lists it was with');
    // The map cannot be closed: it has no ×.
    assert.equal(await page.getByTestId('dock-close-viewer').count(), 0);
    // The edge between two groups resizes them as it is dragged; the map gives or takes the room.
    const edge = await box('.dock-stack.viewer-stack');
    const props0 = await box('[data-testid="dock-stack-properties-looks"]');
    await page.mouse.move(props0.x - 2, props0.y + 200);
    await page.mouse.down();
    await page.mouse.move(props0.x - 62, props0.y + 200, { steps: 4 });
    await page.mouse.up();
    assert.equal(Math.round((await box('[data-testid="dock-stack-properties-looks"]')).width), 370, 'Properties 60 wider');
    assert.equal(Math.round((await box('.dock-stack.viewer-stack')).width), Math.round(edge.width) - 60);
    // Save workspace keeps the page's layout; Reset workspace returns to it; Original layout to the first one.
    await page.getByTestId('layout-menu').click(); await page.getByTestId('save-workspace').click();
    await page.getByTestId('dock-close-timebar').click();
    assert.equal(await page.locator('.timebar').count(), 0);
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.locator('.timebar').waitFor();
    assert.equal(Math.round((await box('[data-testid="dock-stack-properties-looks"]')).width), 370, 'as saved');
    // Kept on this computer: the layout worked in and the one saved, page by page.
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('mapmaker.docks')!));
    assert.ok(kept.history.saved && kept.history.live && kept.timeline.live, 'both kept');
    assert.equal(kept.map.saved, null, 'Map Studio has none saved');
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    assert.equal(Math.round((await box('[data-testid="dock-stack-properties-looks"]')).width), 310, 'the first layout');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('mapmaker.docks')!).history.saved), null);
    // The status bar says what the tool in hand does (looks-96: in full the first few times, then its name and a ?).
    await page.evaluate(() => localStorage.removeItem('mapmaker.toolHintSeen'));
    await h.chooseTool('lasso');
    assert.match((await page.getByTestId('status-hint').textContent())!, /^Territory brush \(B\)/);
    await page.getByTestId('tool-select').click();
    await h.screenshot('studio-history-first');
    // (Every list open at once again for the steps after this one.)
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Map Studio (D235): New map opens its gallery of every kind of map; the map made there; the ground\'s tools and the map\'s setting-up are Map Studio\'s', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const tools = () => page.locator('[data-testid="tool-strip"] [data-testid^="tool-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')).filter((t) => !t!.startsWith('tool-stack') && t !== 'tool-names'));
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const earth = await store('s.spaceId') as string;
    // History draws history: no terrain tool; Map Studio makes the ground: Select and the terrain, nothing else.
    assert.ok(!(await tools()).includes('tool-sculpt') && (await tools()).includes('tool-lasso'));
    await page.getByTestId('studio-map').click();
    assert.deepEqual(await tools(), ['tool-select', 'tool-sculpt']);
    await page.getByTestId('studio-history').click();
    // Map › New map… in Map Studio: its gallery in front, the kinds of map by family (dialogs-139: from another page, a window).
    await page.getByTestId('studio-map').click();
    await page.getByTestId('menu-map').click();
    await page.getByTestId('command-new-map').click();
    await page.getByTestId('map-gallery').waitFor();
    assert.equal(await store('s.pageNow()'), 'map');
    // (D530, flatcity-85) The gallery is a large window over the map.
    assert.equal(await store('s.dialog'), 'new-world');
    assert.deepEqual(await page.locator('.map-gallery-section h4').allTextContents(), ['Planets', 'Flat', 'Space']);
    // (The user's layout, D354: families that open into choices of their own; planets in beta, said where the mouse rests.)
    assert.deepEqual(await page.locator('.map-gallery-section > .map-cards .map-card-name').allTextContents(),
      ['Earth', 'Create a new planet\u00a0›', 'Earth through time', 'Flat map', 'Our solar system', 'Custom solar system', 'Star map\u00a0›', 'Galaxies\u00a0›']);
    // (D8069) One kind of flat map, its sizes beside it.
    assert.deepEqual(await page.locator('.flat-sizes b').allTextContents(), ['Village', 'Town', 'City', 'Region']);
    assert.match((await page.getByTestId('beta-newplanet').getAttribute('title'))!, /^In beta/);
    // (mapstudio-80) The kind of map made last is chosen at first.
    const last = await page.evaluate(() => localStorage.getItem('mapmaker.lastMapKind'));
    assert.equal(await page.getByTestId(`new-map-${last ?? 'round'}`).isChecked(), true, 'the kind made last chosen at first');
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-round').check();
    // A card chosen shows its own settings.
    await page.getByTestId('new-map-city').check();
    assert.equal(await page.getByTestId('new-map-width').inputValue(), '20');
    await page.getByTestId('new-map-region').check();
    assert.equal(await page.getByTestId('new-map-width').inputValue(), '500');
    await page.getByTestId('new-map-flat').check();
    await page.getByTestId('new-map-width').waitFor();
    await page.getByTestId('new-map-newplanet').check();
    assert.deepEqual(await page.getByTestId('new-map-group-newplanet').locator('.map-card-name').allTextContents(), ['Blank map', 'Generated map', 'Historically and scientifically generated']);
    await page.getByTestId('new-map-galaxies').check();
    assert.deepEqual(await page.getByTestId('new-map-group-galaxies').locator('.map-card-name').allTextContents(), ['The Milky Way', 'Custom galaxy']);
    assert.equal(await page.getByTestId('new-map-group-newplanet').count(), 0, 'one family open at a time');
    await page.getByTestId('new-map-starmap').check();
    assert.deepEqual(await page.getByTestId('new-map-group-starmap').locator('.map-card-name').allTextContents(), ['Star map with borders', 'The stars around the Sun', 'Custom star map']);
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-planet').check();
    await page.getByTestId('planet-seed').waitFor();
    assert.equal(await page.getByTestId('new-map-width').count(), 0);
    await page.getByTestId('new-map-solar').check();
    await page.getByTestId('new-map-solar-note').waitFor();
    await h.screenshot('map-gallery');
    // A blank world made: it is the map viewed, in front where the gallery was.
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-round').check();
    await page.getByTestId('new-map-name').fill('Gallery world');
    await page.getByTestId('new-map-radius').fill('1200');
    await page.getByTestId('new-map-create').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId)?.name === 'Gallery world'; });
    assert.equal(await page.getByTestId('dock-tab-viewer').getAttribute('aria-selected'), 'true');
    assert.equal(Math.round(await store(`s.world.get('map_space', s.spaceId).radius_m`) as number / 1000), 1200);
    await page.getByTestId('map-canvas').waitFor();
    // The map's setting-up in Properties here, a link to it elsewhere.
    await page.getByTestId('map-row-Gallery world').click();
    await page.getByTestId('map-setup').waitFor();
    await page.getByTestId('studio-history').click();
    assert.equal(await page.getByTestId('map-setup').count(), 0);
    await page.getByTestId('map-setup-in-studio').waitFor();
    // Undone: gone, the Earth viewed again.
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await store(`s.world.all('map_space').some((m) => m.name === 'Gallery world')`), false);
    await h.chooseMap('Earth');
    assert.equal(await store('s.spaceId'), earth);
  });

  await h.step('The Looks panel (D236): a country\'s colour, fill, look, borders and label there, not in Properties; Design and Ctrl+D bring it to the front; a person\'s marker, a layer\'s and an event\'s looks', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const heads = (sel: string) => page.locator(`${sel} .prop-head`).allTextContents().then((t) => t.map((x) => x.replace(/^[▾▸]/, '').trim()));
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('tool-select').click();
    // A country: what it is in Properties, how it is drawn in the Looks panel.
    await page.getByTestId(`entity-row-${A}`).click();
    // (D537: Properties and Looks two tabs of one group.)
    await page.getByTestId('dock-tab-properties').click();
    await page.getByTestId('entity-panel').waitFor();
    assert.ok(!(await heads('.properties-panel')).some((t) => /fill|look|label/i.test(t)), 'no looks in Properties');
    assert.equal(await page.getByTestId('entity-panel').getByTestId('country-fill').count(), 0);
    await page.getByTestId('dock-tab-looks').click();
    await page.getByTestId('looks-entity').waitFor();
    // (D7001: in History its colour, fill and name, and the way to the Looks studio.)
    assert.equal(await page.getByTestId('looks-panel').getByTestId('look-strip').count(), 0);
    await page.getByTestId('looks-entity').getByTestId('country-fill').waitFor();
    await h.screenshot('looks-panel-country');
    // Its colour changed there (one undo).
    const colour = () => store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).color`);
    const before = await colour();
    await page.getByTestId('entity-color').fill('#2266aa');
    await h.saved();
    assert.equal(await colour(), '#2266aa');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await colour(), before);
    // As at first, the Looks panel lies under Properties. Behind it as a tab, Design brings it to the front, and so does Ctrl+D.
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, l = s.dockNow(); s.setDock(m.dock.dockPanel(l, 'looks', m.dock.holderOf(l, 'properties').id, 'center')); });
    await page.getByTestId('dock-tab-properties').click();
    assert.equal(await page.locator('.looks-panel').count(), 0, 'behind Properties');
    await page.getByTestId('entity-panel').getByTestId('open-looks').click();
    await page.locator('.looks-panel').waitFor();
    await page.getByTestId('dock-tab-properties').click();
    await page.locator('.viewer-panel').hover();
    await page.keyboard.press('Control+d');
    await page.locator('.looks-panel').waitFor();
    // (Every list open at once again, Looks under Properties, for the rest.)
    await page.evaluate(() => (window as any).__mapmaker.allLists());
    // A person: the marker.
    const person = await store(`s.world.all('entity').find((e) => e.type_id === 'character')?.name ?? null`) as string | null;
    if (person) {
      await page.evaluate((n) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'entity', id: s.world.all('entity').find((e: any) => e.name === n).id } }); }, person);
      await page.keyboard.press('Control+d');
      await page.getByTestId('looks-entity').waitFor();
      await page.getByTestId('looks-panel').getByTestId('character-icon').first().waitFor();
    }
    // A layer: its fill, look and borders.
    await page.locator('[data-testid="layer-row"]', { hasText: 'Political' }).locator('span').first().click();
    { await page.getByTestId('dock-tab-properties').click(); await page.getByTestId('layer-panel').waitFor(); const d = page.getByTestId('layer-panel').getByTestId('open-looks'); if (await d.count()) await d.click(); } // (D538: no Design… while Looks is in view)
    await page.getByTestId('looks-panel').getByTestId('part-fill').click(); // (D7001: the part open is kept from one thing to the next)
    await page.getByTestId('looks-layer').getByTestId('layer-fill').waitFor();
    // An event: its changes as they animate.
    // (D7003: one that changes borders; the others have no look.)
    const ev = `event-row-${await store(`s.world.all('event').find((x) => x.type_id !== 'base' && x.id !== 'base' && s.world.all('effect').some((f) => f.event_id === x.id && f.space_id === s.spaceId && f.layer_id === s.layerId && s.engine.assignmentsOf(f.id).some((a) => (s.engine.latest(s.spaceId, f.layer_id, a.face, a.t, a)?.value ?? null) !== a.value))).name`) as string}`;
    await page.locator('.list-panel').getByTestId(ev).first().click();
    { await page.getByTestId('dock-tab-properties').click(); await page.getByTestId('event-panel').waitFor(); const d = page.getByTestId('event-panel').getByTestId('open-looks'); if (await d.count()) await d.click(); } // (D538: no Design… while Looks is in view)
    await page.getByTestId('looks-panel').getByTestId('event-look').waitFor();
    // Nothing chosen: what the panel is for.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    assert.match((await page.getByTestId('looks-panel').textContent())!, /Choose something on the map or in the lists to design it/);
    // In a studio without the Looks panel (Map Studio), Design opens the Looks studio.
    await page.getByTestId(`entity-row-${A}`).click();
    await page.getByTestId('studio-map').click();
    await page.keyboard.press('Control+d');
    assert.equal(await store('s.pageNow()'), 'looks');
    await page.getByTestId('looks-entity').waitFor();
    await h.screenshot('looks-studio');
    await page.getByTestId('studio-history').click();
    // (Every list open at once again for the steps after this one.)
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Groups\' looks (D237): a group chosen by its row; its colour, effects and label settings laid over its members\' as an adjustment layer, each member\'s own winning; one member changed alone; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('tool-select').click();
    await h.setDate('1650');
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const before = await steps();
    const styleOf = (n: string) => page.evaluate((x) => JSON.parse((window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === x).style || '{}'), n);
    for (const n of [A, B]) { const st = await styleOf(n); assert.ok(!st.fill && !st.look, `${n}: no fill or look of its own to begin with`); }
    // Chosen by its row in the Countries list: what it holds in Properties, its looks in the Looks panel.
    await page.getByTestId('entity-group-Main powers').click();
    assert.equal(await store('s.selection.kind'), 'group');
    await page.getByTestId('dock-tab-properties').click();
    await page.getByTestId(`group-member-${A}`).waitFor();
    await page.getByTestId(`group-member-${B}`).waitFor();
    await page.getByTestId('dock-tab-looks').click(); // (D537: Looks a tab beside Properties)
    await page.getByTestId('looks-group').waitFor();
    // Its members drawn in its colour: of seven small patches about a place of each, two of them clear of the claim hatched
    // over it, the clearest (its label, cities and areas drawn over it aside) mostly of that colour.
    const share = (ll: LL, kind: 'magenta' | 'green') => page.evaluate(([lon, lat, kd]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width, R = Math.round(10 * k), D = 36;
      let best = 0;
      for (const [ox, oy] of [[0, 0], [0, D], [0, -D], [D, 0], [-D, 0], [0, 3 * D], [-3 * D, 0]]) {
        const d = c.getContext('2d')!.getImageData(Math.round((p[0] + ox - r.left) * k) - R, Math.round((p[1] + oy - r.top) * k) - R, 2 * R + 1, 2 * R + 1).data;
        let n = 0, m = 0;
        for (let i = 0; i < d.length; i += 4) {
          n++;
          if (kd === 'magenta' ? d[i] > 150 && d[i + 1] < 100 && d[i + 2] > 120 : d[i + 1] > 120 && d[i] < 90 && d[i + 2] < 120) m++;
        }
        best = Math.max(best, Math.round((100 * m) / n));
      }
      return best;
    }, [ll[0], ll[1], kind] as const);
    const settle = async (ll: LL, kind: 'magenta' | 'green') => { let v = await share(ll, kind); for (let i = 0; i < 30 && v < 80; i++) { await page.waitForTimeout(100); v = await share(ll, kind); } return v; };
    await page.getByTestId('group-color').fill('#ff00cc');
    await h.saved();
    await page.getByTestId('group-color-members').check();
    await h.saved();
    let v = await settle(P.a, 'magenta');
    assert.ok(v >= 80, `${A} in the group's colour (${v}% of the clearest patch about it)`);
    v = await settle(P.b, 'magenta');
    assert.ok(v >= 80, `${B} too (${v}%)`);
    // One member changed alone: a colour chosen in its Looks wins; the other keeps the group's.
    await page.getByTestId('dock-tab-properties').click();
    await page.getByTestId(`group-member-${B}`).click();
    await page.getByTestId('dock-tab-looks').click();
    await page.getByTestId('looks-group-note').waitFor();
    await page.getByTestId('entity-color').fill('#00cc44');
    await h.saved();
    v = await settle(P.b, 'green');
    assert.ok(v >= 80, `${B} in its own colour (${v}%)`);
    v = await share(P.a, 'magenta');
    assert.ok(v >= 80, `${A} still in the group's (${v}%)`);
    // And given back the group's (its own kept for when it leaves the group).
    await page.getByTestId('entity-group-color').click();
    await h.saved();
    v = await settle(P.b, 'magenta');
    assert.ok(v >= 80, `${B} in the group's colour again (${v}%)`);
    assert.equal(await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(B)}).color`), '#00cc44');
    // The group's effects at the same time as a member's own: a stroke for the group, a drop shadow for one of them alone.
    await page.getByTestId('studio-looks').click();  // (D533: groups' effects and labels are designed on the Looks page)
    await page.getByTestId('looks-open-group').click();
    await page.getByTestId('looks-group').waitFor();
    await page.getByTestId('part-effects').click();
    await page.getByTestId('add-effect-stroke').click();
    await h.saved();
    await page.evaluate((n) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'entity', id: s.world.all('entity').find((e: any) => e.name === n).id }, multi: null }); }, A); // (no Properties on the Looks page, D533)
    await page.getByTestId('add-effect-shadow').click();
    await h.saved();
    const looks = () => page.evaluate(([a, b]) => { const s = (window as any).__mapmaker.store, id = (n: string) => s.world.all('entity').find((e: any) => e.name === n).id; return JSON.stringify([s.renderer.lastLooks[id(a)] ?? [], s.renderer.lastLooks[id(b)] ?? []]); }, [A, B]);
    for (let i = 0; i < 30 && (await looks()) !== JSON.stringify([['shadow', 'stroke'], ['stroke']]); i++) await page.waitForTimeout(100);
    assert.equal(await looks(), JSON.stringify([['shadow', 'stroke'], ['stroke']]), 'its own shadow and the group\'s stroke; the other, the group\'s stroke');
    // Label settings for every member: capitals; a member's own setting wins.
    const labels = () => page.evaluate(([a, b]) => { const s = (window as any).__mapmaker.store, id = (n: string) => s.world.all('entity').find((e: any) => e.name === n).id; return JSON.stringify([a, b].map((n) => s.renderer.lastLabels.find((l: any) => l.entityId === id(n))?.text ?? null)); }, [A, B]);
    await page.getByTestId('looks-open-group').click();
    await page.getByTestId('part-label').click();
    await page.getByTestId('group-label-uppercase').check();
    await h.saved();
    const caps = JSON.stringify([A.toUpperCase(), B.toUpperCase()]);
    for (let i = 0; i < 30 && (await labels()) !== caps; i++) await page.waitForTimeout(100);
    assert.equal(await labels(), caps, 'both labelled in capitals');
    await page.evaluate((n) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'entity', id: s.world.all('entity').find((e: any) => e.name === n).id }, multi: null }); }, A); // (no Properties on the Looks page, D533)
    await page.getByTestId('country-label-uppercase').uncheck();
    await h.saved();
    // (The Looks page goes to the country chosen: both in view again.)
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.2, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const mixed = JSON.stringify([A, B.toUpperCase()]);
    for (let i = 0; i < 30 && (await labels()) !== mixed; i++) await page.waitForTimeout(100);
    assert.equal(await labels(), mixed, 'its own setting wins; the other keeps the group\'s');
    await h.screenshot('group-looks');
    // Undone, step by step: as before.
    for (let i = 0; i < 20 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await store(`s.world.all('entity_group').find((g) => g.name === 'Main powers').style`), '{}');
    for (let i = 0; i < 30 && (await looks()) !== '[[],[]]'; i++) await page.waitForTimeout(100);
    assert.equal(await looks(), '[[],[]]');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
  });

  await h.step('The Effects panel (D238): every effect in folders, found by name; dragged onto a country on the map, into the Looks panel of a group, onto a layer\'s and an event\'s rows; pressed for what is chosen; refused where it does not belong; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('tool-select').click();
    await h.setDate('1650');
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const before = await steps();
    // Opened from the Window menu (it is a tab of the lists at first); here laid under the Looks panel, as anyone may.
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-panel-effects').click();
    await page.getByTestId('effects-panel').waitFor();
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, l = s.dockNow(); s.setDock(m.dock.dockPanel(l, 'effects', m.dock.holderOf(l, 'looks').id, 'bottom', 300)); });
    await page.getByTestId('effects-panel').waitFor();
    for (const f of ['countries', 'borders', 'labels', 'transitions', 'saved']) await page.getByTestId(`effects-folder-${f}`).waitFor();
    assert.equal(await page.getByTestId('effects-folder-graphics').count(), 0, 'graphics only for shots');
    assert.match((await page.getByTestId('effects-folder-saved').textContent())!, /Your looks for countries/);
    // Found by name: only the folders with such effects.
    await page.getByTestId('effects-filter').fill('glow');
    assert.deepEqual(await page.locator('.effects-folder').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))), ['effects-folder-countries', 'effects-folder-borders']);
    await page.getByTestId('effects-filter').press('Escape');
    assert.equal(await page.locator('.effects-folder').count(), 5, 'the five folders, graphics only for shots');
    await h.screenshot('effects-panel');
    // Dragged: the effect's name follows the pointer, saying what it would be given to; let go there, given (one step).
    const drag = async (id: string, find: string, to: { x: number; y: number }) => {
      await page.getByTestId('effects-filter').fill(find);
      const it = await box(`[data-testid="effect-${id}"]`);
      await page.mouse.move(it.x + it.width / 2, it.y + it.height / 2);
      await page.mouse.down();
      await page.mouse.move(it.x + it.width / 2 + 12, it.y + it.height / 2 + 8, { steps: 3 });
      await page.mouse.move(to.x, to.y, { steps: 12 });
      const ghost = (await page.getByTestId('effect-ghost').textContent()) ?? '';
      const hover = await store('s.effectHover');
      await page.mouse.up();
      await page.getByTestId('effects-filter').fill('');
      return { ghost, hover };
    };
    const idOf = (n: string) => store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(n)}).id`) as Promise<string>;
    const lookKinds = (n: string) => page.evaluate((x) => (JSON.parse((window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === x).style || '{}').look?.effects ?? []).map((e: any) => e.kind), n);
    // Onto a country on the map: that country alone, lit while it is over it.
    const [pax, pay] = await h.toPage(P.a), [pbx] = await h.toPage(P.b), ax = pax + 0.3 * (pbx - pax), ay = pay + 12; // (beside its city: a city takes effects too since D7002)
    const d1 = await drag('countries:shadow', 'drop shadow', { x: ax, y: ay });
    assert.equal(d1.ghost, `Drop shadow → ${A}`);
    assert.equal(d1.hover, await idOf(A), 'the country under it lit');
    await h.saved();
    assert.deepEqual(await lookKinds(A), ['shadow']);
    assert.deepEqual(await lookKinds(B), [], 'only the country it was let go on');
    assert.equal(await store('s.effectHover'), null);
    // Into the Looks panel: what is chosen there, here a group (all of its members, with their own).
    await page.getByTestId('entity-group-Main powers').click();
    await page.getByTestId('looks-group').waitFor();
    const lp = await box('[data-testid="looks-panel"]');
    const d2 = await drag('countries:stroke', 'outline', { x: lp.x + lp.width / 2, y: lp.y + 40 });
    assert.equal(d2.ghost, 'Outline → the group “Main powers”');
    await h.saved();
    assert.deepEqual(await store(`JSON.parse(s.world.all('entity_group').find((g) => g.name === 'Main powers').style).look.effects.map((e) => e.kind)`), ['stroke']);
    const looks = () => page.evaluate(([a, b]) => { const s = (window as any).__mapmaker.store, id = (n: string) => s.world.all('entity').find((e: any) => e.name === n).id; return JSON.stringify([s.renderer.lastLooks[id(a)] ?? [], s.renderer.lastLooks[id(b)] ?? []]); }, [A, B]);
    for (let i = 0; i < 30 && (await looks()) !== JSON.stringify([['shadow', 'stroke'], ['stroke']]); i++) await page.waitForTimeout(100);
    assert.equal(await looks(), JSON.stringify([['shadow', 'stroke'], ['stroke']]), 'drawn: the shadow given to one, the group\'s stroke on both');
    // Onto a layer's row: its borders between countries dashed.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null })); // (D7001: a border's effects are listed with nothing chosen, or a layer)
    const layerRow = page.locator('[data-testid="layer-row"]', { hasText: 'Political' }).first();
    const layerId = ((await layerRow.getAttribute('data-drop')) ?? '').replace('layer:', '');
    await layerRow.scrollIntoViewIfNeeded();
    const lr = (await layerRow.boundingBox())!;
    const d3 = await drag('borders:dashed', 'dashed', { x: lr.x + lr.width / 2, y: lr.y + lr.height / 2 });
    assert.equal(d3.ghost, 'Dashed → the layer “Political”');
    await h.saved();
    assert.equal(await store(`JSON.parse(s.world.get('layer', ${JSON.stringify(layerId)}).style).borders.between.dash`), 'dashed');
    // Onto an event's row: its changes animate in that look.
    const evRow = page.locator('.list-panel [data-testid^="event-row-"]').first();
    const evName = ((await evRow.getAttribute('data-testid')) ?? '').replace('event-row-', '');
    await evRow.scrollIntoViewIfNeeded();
    const er = (await evRow.boundingBox())!;
    const d4 = await drag('transitions:blitz', 'blitz', { x: er.x + er.width / 2, y: er.y + er.height / 2 });
    assert.equal(d4.ghost, `Blitz → the event “${evName}”`);
    await h.saved();
    assert.equal(await store(`JSON.parse(s.world.all('event').find((e) => e.name === ${JSON.stringify(evName)}).presentation || '{}').look`), 'blitz');
    // With a country chosen, no border's or label's effects; with nothing chosen, all of them.
    await page.getByTestId(`entity-row-${A}`).click();
    await page.getByTestId('effects-filter').fill('italic');
    assert.equal(await page.locator('[data-testid^="effect-borders:"], [data-testid^="effect-labels:"]').count(), 0, 'only what works on what is chosen (D7001)');
    await page.getByTestId('effects-filter').fill('');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.getByTestId('effects-filter').fill('italic');
    await page.getByTestId('effect-labels:italic').waitFor();
    // Where it does not belong, nothing is given, and it says what it is for.
    const head = await steps();
    await page.getByTestId('effects-filter').fill('news');
    assert.equal(await page.locator('[data-testid^="effect-graphics:"]').count(), 0, 'a shot\'s graphics offered in Presentation alone (D533)');
    assert.equal(await steps(), head, 'nothing given');
    // Let go where no country is: given to nothing, and it says so.
    const spot = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect();
      for (let fy = 0.15; fy < 0.85; fy += 0.05) for (let fx = 0.15; fx < 0.9; fx += 0.05) {
        const x = r.left + fx * r.width, y = r.top + fy * r.height, ll = m.pageToLonLat(x, y);
        if (ll && !s.engine.valueAtPoint(s.spaceId, s.layerId, m.bench.lonLatToVec(ll[0], ll[1]), s.time)) return [x, y] as [number, number];
      }
      return null;
    });
    assert.ok(spot, 'a place held by no one in view');
    const d6 = await drag('countries:bevel', 'raised edge', { x: spot![0], y: spot![1] });
    assert.deepEqual([d6.ghost, d6.hover], ['Raised edge', null]);
    await page.locator('.toast', { hasText: 'over a country' }).waitFor();
    assert.equal(await steps(), head, 'nothing given');
    await h.screenshot('effects-given');
    // Undone, step by step.
    for (let i = 0; i < 20 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await lookKinds(A), []);
    // The Looks studio has it from the Window menu (D7001).
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    assert.equal(await page.getByTestId('effects-panel').count(), 0);
    await page.getByTestId('menu-window').click(); await page.getByTestId('command-panel-effects').click();
    await page.getByTestId('effects-panel').waitFor();
    await page.getByTestId('studio-history').click();
    // (Every list open at once again for the steps after this one.)
    await page.evaluate(() => (window as any).__mapmaker.allLists());
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
  });

  await h.step('Looks in Presentation (D239): the Looks and Effects panels beside the shot; a country chosen in its preview; a change for this shot only, drawn in it and not on the map worked on; back to everywhere\'s; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('tool-select').click();
    await h.setDate('1650');
    await page.evaluate(([a, b]) => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }); }, [P.a, P.b]);
    const before = await steps();
    const colourOf = (n: string) => store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(n)}).color`) as Promise<string>;
    const own = await colourOf(A);
    // A shot of 1650 over the two countries: the Looks and Effects panels beside it.
    await h.goto('shots');
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    // (A new shot carries on from the last one's end, unless an event is chosen: this one of 1650.)
    await shotGroup('Timing');
    await page.getByTestId('shot-from').fill('1 January 1650'); await page.getByTestId('shot-from').press('Enter');
    await page.getByTestId('shot-to').fill('1 January 1651'); await page.getByTestId('shot-to').press('Enter');
    await page.waitForTimeout(400);
    // Clicked in the preview: the country there is chosen, its looks in the Looks panel (folded until then, D527);
    // changes go everywhere at first.
    const qa = (await h.hook<[number, number]>('previewToPage', P.a[0], P.a[1]))!;
    await page.mouse.click(qa[0], qa[1]);
    assert.equal(await store('s.world.get("entity", s.selection.id).name'), A);
    await page.getByTestId('looks-entity').waitFor();
    assert.match((await page.getByTestId('looks-scope-everywhere').getAttribute('class'))!, /\bon\b/);
    // This shot only: its colour changed in the shot alone.
    await page.getByTestId('looks-scope-shot').click();
    await page.getByTestId('part-fill').click(); // (D7001: one part at a time)
    await page.getByTestId('entity-color').fill('#00cc44');
    await h.saved();
    const shotId = await store('s.shotId') as string;
    const restyle = () => store(`JSON.parse(s.world.get('sequence', ${JSON.stringify(shotId)}).settings).restyle ?? {}`) as Promise<{ entity?: Record<string, { color?: string }> }>;
    const aId = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    assert.equal((await restyle()).entity?.[aId]?.color, '#00cc44', 'kept with the shot');
    assert.equal(await colourOf(A), own, 'the project\'s colour as it was');
    // Drawn so in the preview: the clearest of five small patches about the place mostly green.
    const greenAbout = (x: number, y: number) => page.evaluate(([px, py]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width, R = Math.round(8 * k), D = 30;
      let best = 0;
      for (const [ox, oy] of [[0, 0], [0, D], [0, -D], [D, 0], [-D, 0]]) {
        const d = c.getContext('2d')!.getImageData(Math.round((px + ox - r.left) * k) - R, Math.round((py + oy - r.top) * k) - R, 2 * R + 1, 2 * R + 1).data;
        let n = 0, m = 0;
        for (let i = 0; i < d.length; i += 4) { n++; if (d[i + 1] > 120 && d[i] < 90 && d[i + 2] < 120) m++; }
        best = Math.max(best, Math.round((100 * m) / n));
      }
      return best;
    }, [x, y] as const);
    let g = await greenAbout(qa[0], qa[1]);
    for (let i = 0; i < 30 && g < 80; i++) { await page.waitForTimeout(100); g = await greenAbout(qa[0], qa[1]); }
    assert.ok(g >= 80, `the shot shows it in the colour given it (${g}%)`);
    await page.getByTestId('looks-shot-own').waitFor();
    await h.screenshot('looks-this-shot');
    // The map worked on, in History, keeps the project's colour.
    await page.getByTestId('studio-history').click();
    await page.waitForTimeout(400);
    const qw = await h.toPage(P.a);
    assert.ok((await greenAbout(qw[0], qw[1])) < 20, 'not on the map worked on');
    // Back in the shot: back to everywhere's looks for it.
    await h.goto('shots');
    await page.getByTestId('looks-scope-shot').click();
    await page.getByTestId('looks-shot-clear').click();
    await h.saved();
    assert.equal((await restyle()).entity?.[aId], undefined, 'the shot\'s own looks for it gone');
    assert.equal(await page.getByTestId('looks-shot-own').count(), 0);
    // Everywhere again: a change goes to the project, and so to every shot.
    await page.getByTestId('looks-scope-everywhere').click();
    await page.getByTestId('entity-color').fill('#00cc44');
    await h.saved();
    assert.equal(await colourOf(A), '#00cc44');
    assert.deepEqual(await restyle(), {});
    // Undone, step by step.
    for (let i = 0; i < 20 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await colourOf(A), own);
    await page.getByTestId('studio-history').click();
    // (Every list open at once again for the steps after this one.)
    await page.evaluate(() => (window as any).__mapmaker.allLists());
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, looksScope: 'everywhere' }));
  });

  await h.step('Keys in a shot (D240): a setting of looks keyed at frames, a track of the shot; drawn between its keys; a key moved, held, removed; a number of an effect keyed; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('tool-select').click();
    await h.setDate('1650');
    await page.evaluate(([a, b]) => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }); }, [P.a, P.b]);
    const before = await steps();
    const colourOf = (n: string) => store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(n)}).color`) as Promise<string>;
    const own = await colourOf(A);
    const aId = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    await h.goto('shots');
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    // (A new shot carries on from the last one's end, unless an event is chosen: this one of 1650.)
    await shotGroup('Timing');
    await page.getByTestId('shot-from').fill('1 January 1650'); await page.getByTestId('shot-from').press('Enter');
    await page.getByTestId('shot-to').fill('1 January 1651'); await page.getByTestId('shot-to').press('Enter');
    await page.waitForTimeout(400);
    const shotId = await store('s.shotId') as string;
    const last = (await store(`JSON.parse(s.world.get('sequence', s.shotId).settings).frames`) as number) - 1;
    const keys = () => store(`(JSON.parse(s.world.get('sequence', ${JSON.stringify(shotId)}).settings).keys ?? []).map((t) => ({ label: t.label, keys: t.keys }))`) as Promise<Array<{ label: string; keys: Array<{ frame: number; value: string | number; ease: string }> }>>;
    const qa = (await h.hook<[number, number]>('previewToPage', P.a[0], P.a[1]))!;
    await page.mouse.click(qa[0], qa[1]);
    await page.getByTestId('looks-entity').waitFor();
    await page.getByTestId('part-fill').click(); // (D7001: one part at a time)
    assert.equal(await page.getByTestId('entity-color-key').count(), 0, 'no keys for changes that go everywhere');
    await page.getByTestId('looks-scope-shot').click();
    // Frame 1: the colour keyed (◇ pressed), then changed in its field: the key takes the new value.
    assert.equal(await store('s.shotFrame'), 0);
    await page.getByTestId('entity-color-key').click();
    await h.saved();
    await page.getByTestId('shot-keys').waitFor();
    assert.equal(await page.getByTestId('key-diamond').count(), 1);
    await page.getByTestId('entity-color').fill('#cc0000');
    await h.saved();
    assert.deepEqual((await keys())[0].keys, [{ frame: 0, value: '#cc0000', ease: 'linear' }]);
    assert.match((await page.getByTestId('entity-color-key').getAttribute('class'))!, /\bhere\b/);
    // The last frame, chosen along the track: changed there, a second key.
    const lane = page.getByTestId('key-lane').first();
    await lane.scrollIntoViewIfNeeded(); // (D527: the clips only as tall as they need; the keys' tracks scrolled to)
    const lb = (await lane.boundingBox())!;
    await page.mouse.click(lb.x + lb.width - 1, lb.y + lb.height / 2);
    await page.waitForFunction((f) => (window as any).__mapmaker.store.shotFrame === f, last);
    await page.waitForTimeout(300);
    assert.doesNotMatch((await page.getByTestId('entity-color-key').getAttribute('class'))!, /\bhere\b/, 'keyed, no key at this frame');
    await page.getByTestId('entity-color').fill('#00cc44');
    await h.saved();
    assert.deepEqual((await keys())[0].keys.map((k) => [k.frame, k.value]), [[0, '#cc0000'], [last, '#00cc44']]);
    assert.equal(await colourOf(A), own, 'the project\'s colour as it was');
    assert.equal(await page.getByTestId('key-diamond').count(), 2);
    assert.match((await page.getByTestId('key-track').getAttribute('data-name'))!, new RegExp(`${A} · Colour`));
    // Drawn so: green at the last frame, red at the first, between the two halfway.
    const share = (x: number, y: number, want: 'red' | 'green') => page.evaluate(([px, py, w]) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width, R = Math.round(8 * k), D = 30;
      let best = 0;
      for (const [ox, oy] of [[0, 0], [0, D], [0, -D], [D, 0], [-D, 0]]) {
        const d = c.getContext('2d')!.getImageData(Math.round(((px as number) + ox - r.left) * k) - R, Math.round(((py as number) + oy - r.top) * k) - R, 2 * R + 1, 2 * R + 1).data;
        let n = 0, m = 0;
        for (let i = 0; i < d.length; i += 4) { n++; if (w === 'green' ? d[i + 1] > 120 && d[i] < 90 && d[i + 2] < 120 : d[i] > 120 && d[i + 1] < 90 && d[i + 2] < 90) m++; }
        best = Math.max(best, Math.round((100 * m) / n));
      }
      return best;
    }, [x, y, want] as const);
    const shows = async (want: 'red' | 'green') => { let v = await share(qa[0], qa[1], want); for (let i = 0; i < 30 && v < 80; i++) { await page.waitForTimeout(100); v = await share(qa[0], qa[1], want); } return v; };
    assert.ok((await shows('green')) >= 80, 'green at the last frame');
    await h.screenshot('keys-in-shot');
    await page.mouse.click(lb.x + 1, lb.y + lb.height / 2);
    await page.waitForFunction(() => (window as any).__mapmaker.store.shotFrame === 0);
    assert.ok((await shows('red')) >= 80, 'red at the first');
    const mid = Math.round(last / 2);
    await page.evaluate((f) => (window as any).__mapmaker.store.set({ shotFrame: f }), mid);
    const halfway = await store(`s.lookWorld.get('entity', ${JSON.stringify(aId)}).color`) as string;
    const ch = (h0: string, i: number) => parseInt(h0.slice(i, i + 2), 16);
    assert.ok(Math.abs(ch(halfway, 1) - 0xcc * (1 - mid / last)) <= 2 && Math.abs(ch(halfway, 3) - 0xcc * (mid / last)) <= 2, `mixed between its keys (${halfway})`);
    // The last key dragged to the middle of the shot.
    const diamonds = page.getByTestId('key-diamond');
    const db = (await diamonds.nth(1).boundingBox())!;
    await page.mouse.move(db.x + db.width / 2, db.y + db.height / 2);
    await page.mouse.down();
    await page.mouse.move(lb.x + lb.width * 0.75, lb.y + lb.height / 2, { steps: 6 });
    await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2, { steps: 6 });
    await page.mouse.up();
    await h.saved();
    const moved = (await keys())[0].keys;
    assert.equal(moved.length, 2);
    assert.ok(Math.abs(moved[1].frame - last / 2) <= 2, `moved to the middle (${moved[1].frame})`);
    // The first key held until the next: halfway to it, still red.
    await diamonds.first().click({ button: 'right' });
    await page.getByTestId('key-ease-hold').click();
    await h.saved();
    assert.equal((await keys())[0].keys[0].ease, 'hold');
    await page.evaluate((f) => (window as any).__mapmaker.store.set({ shotFrame: f }), Math.round(moved[1].frame / 2));
    assert.equal(await store(`s.lookWorld.get('entity', ${JSON.stringify(aId)}).color`), '#cc0000');
    // A key chosen and Delete: gone.
    await diamonds.nth(1).click();
    await page.keyboard.press('Delete');
    await h.saved();
    assert.equal((await keys())[0].keys.length, 1);
    // A number of an effect keyed: a drop shadow given in this shot, its distance keyed, a second track.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ shotFrame: 0 }));
    await page.getByTestId('part-effects').click();
    await page.getByTestId('add-effect-shadow').click();
    await h.saved();
    await page.getByTestId('country-shadow-distance-key').click();
    await h.saved();
    assert.equal(await page.getByTestId('key-track').count(), 2);
    assert.match((await keys())[1].label, /Look · Drop shadow · Distance/);
    // Stopped animating: the colour's track gone with its key.
    await page.getByTestId('key-track-remove').first().click();
    await h.saved();
    assert.equal(await page.getByTestId('key-track').count(), 1);
    // Undone, step by step.
    for (let i = 0; i < 30 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await colourOf(A), own);
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, looksScope: 'everywhere' }));
  });

  await h.step('The Timeline studio\'s own panels (D241): groups made, renamed, hidden and deleted; a type; a branch made and left; a statistic; elsewhere the dialogs; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    // In History, Event types… opens its dialog (no Types panel there).
    await page.evaluate(() => (window as any).__mapmaker.allLists());
    await page.getByTestId('events-more').click(); await page.getByTestId('open-event-types').click();
    await page.getByTestId('event-types-dialog').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: null }));
    // The Timeline studio: the five lists folded at the left (D685), opened by a click; the Story in front.
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.locator('[data-testid^="dock-folded-"]').first().click();
    await page.getByTestId('story-panel').waitFor();
    // A chapter made (chosen: its page in Properties), renamed there, hidden from the timeline and shown again, then deleted (its events stay).
    await page.getByTestId('gp-new-create').click();
    await page.getByTestId('ask-input').fill('Campaigns');
    await page.getByTestId('ask-input').press('Enter');
    await h.saved();
    await page.getByTestId('gp-row-Campaigns').waitFor();
    await page.getByTestId('chapter-panel').getByTestId('chapter-name').click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Wars');
    await page.keyboard.press('Enter');
    await h.saved();
    await page.getByTestId('gp-row-Wars').waitFor();
    const gid = await store(`s.world.all('event_group').find((g) => g.name === 'Wars').id`) as string;
    await page.getByTestId('gp-row-Wars').hover();
    await page.getByTestId('gp-show-Wars').click();
    assert.ok(!((await store('s.eventFilter')) as string[]).includes(gid), 'hidden from the timeline and the lists');
    await page.getByTestId('gp-show-Wars').click();
    assert.equal(await store('s.eventFilter'), null);
    await page.getByTestId('chapter-panel').getByTestId('chapter-delete').click();
    await h.saved();
    assert.equal(await page.getByTestId('gp-row-Wars').count(), 0);
    await h.screenshot('timeline-studio-groups');
    // A type, in the Types panel (opened beside the five lists from the Window menu).
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-panel-types').click();
    await page.getByTestId('types-panel').waitFor();
    await page.getByTestId('types-panel').getByTestId('new-type-name').fill('Siege');
    await page.getByTestId('types-panel').getByTestId('new-type-create').click();
    await h.saved();
    await page.getByTestId('type-row-Siege').waitFor();
    // Event types… here brings the panel to the front, no dialog.
    await page.getByTestId('dock-tab-story').click();
    await page.evaluate(() => (window as any).__mapmaker.store.panelOrDialog('types', 'event-types'));
    await page.getByTestId('types-panel').waitFor();
    assert.equal(await page.getByTestId('event-types-dialog').count(), 0);
    // A branch made from the date viewed: viewed at once; the main timeline viewed again.
    // (D501, timeline-74) Branches opens into the group from its ≡ menu (or the ⑂ button, the Window menu).
    await page.getByTestId('dock-menu-types').click();
    await page.getByTestId('dock-menu-open-branches').click();
    await page.getByTestId('branches-panel').getByTestId('new-branch-open').click(); // (D523, timeline-122)
    await page.getByTestId('branches-panel').getByTestId('new-branch-name').fill('What if');
    await page.getByTestId('branches-panel').getByTestId('new-branch-make').click();
    await h.saved();
    const bid = await store(`s.world.all('branch').find((b) => b.name === 'What if').id`) as string;
    assert.equal(await store('s.branch'), bid);
    await page.getByTestId('branches-panel').locator('[data-testid^="branch-view-"]').first().click();
    assert.notEqual(await store('s.branch'), bid);
    // A statistic of the map, saved.
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-panel-statistics').click();
    await page.getByTestId('statistics-panel').getByTestId('statistic-add').click();
    const n = await page.getByTestId('statistics-panel').locator('[data-testid^="statistic-name-"]').count();
    await page.getByTestId(`statistic-name-${n - 1}`).fill('Army');
    await page.getByTestId('statistics-panel').getByTestId('statistics-save').click();
    await h.saved();
    assert.ok(((await store(`JSON.parse(s.world.get('map_space', s.spaceId).settings || '{}').statistics ?? []`)) as Array<{ name: string }>).some((x) => x.name === 'Army'), 'kept with the map');
    // Undone, step by step.
    for (let i = 0; i < 20 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await store(`s.world.all('branch').filter((b) => b.name === 'What if').length`), 0);
    await page.getByTestId('dock-tab-story').click();
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The timeline as a list (D242, D688): a list read from a file, planned under its chapter; a name and dates changed in place; its columns; two events moved together; the list written as a file; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('timeline-as-list').click();
    await page.getByTestId('timeline-list').waitFor();
    const line = (name: string) => page.getByTestId(`line-${name}`), cell = (name: string, col: string) => line(name).locator(`[data-col="${col}"]`);
    const column = async (id: string) => { await page.getByTestId('list-columns').click(); await page.getByTestId(`list-column-${id}`).click(); };
    const evOf = (name: string) => store(`(() => { const e = s.world.all('event').find((x) => x.name === ${JSON.stringify(name)}); return e ? { start: e.start_day, end: e.end_day, id: e.id } : null; })()`) as Promise<{ start: number; end: number | null; id: string } | null>;
    const day = (text: string) => page.evaluate((t) => (window as any).__mapmaker.bench.gregorian.parse(t).instant.day, text) as Promise<number>;
    // A list of two events read from a CSV file: planned (nothing drawn), the first under a group made for it.
    await page.getByTestId('timeline-import-file').setInputFiles({ name: 'story.csv', mimeType: 'text/csv', buffer: Buffer.from('Name,Starts,Ends,Type,Groups\nSiege of Sel,1350,1351,,Campaigns\nTreaty of Sel,1 June 1356,24 June 1356,,\n') });
    await h.saved();
    // (Looked for by name: only these have lines.)
    await page.getByTestId('timeline-find').fill('of Sel');
    await line('Siege of Sel').waitFor();
    await page.getByTestId('list-chapter-Campaigns').waitFor();
    assert.match((await line('Treaty of Sel').textContent())!, /to draw/, 'planned: nothing drawn yet');
    assert.match((await line('Treaty of Sel').textContent())!, /1 – 24 Jun 1356.*3 weeks/, 'when, and how long');
    assert.equal((await evOf('Treaty of Sel'))!.end, await day('24 June 1356'));
    // A name changed in place, then its start.
    await cell('Treaty of Sel', 'name').dblclick();
    await page.getByTestId('list-edit-name').fill('Peace of Sel');
    await page.getByTestId('list-edit-name').press('Enter');
    await h.saved();
    // (In a column of its own, one of those chosen by hand.)
    await column('start'); await column('changes');
    await cell('Peace of Sel', 'start').dblclick();
    await page.getByTestId('list-edit-start').fill('2 June 1356');
    await page.getByTestId('list-edit-start').press('Enter');
    await h.saved();
    assert.equal((await evOf('Peace of Sel'))!.start, await day('2 June 1356'));
    assert.equal((await evOf('Peace of Sel'))!.end, await day('24 June 1356'), 'its end stays');
    // Both dates written in one: and as they were.
    await cell('Peace of Sel', 'when').dblclick();
    await page.getByTestId('list-edit-when').fill('5 to 9 June 1356');
    await page.getByTestId('list-edit-when').press('Enter');
    await h.saved();
    assert.deepEqual([(await evOf('Peace of Sel'))!.start, (await evOf('Peace of Sel'))!.end], [await day('5 June 1356'), await day('9 June 1356')]);
    await page.getByTestId('undo').click(); await h.saved();
    assert.equal((await evOf('Peace of Sel'))!.start, await day('2 June 1356'));
    await h.screenshot('timeline-list');
    // Sorted by its name's column, and by date again.
    const order = () => page.locator('.tl-line:not(.head) .tl-line-word').allInnerTexts();
    assert.deepEqual((await order()).filter((n) => / of Sel$/.test(n)).length, 2);
    await page.getByTestId('list-sort-lasts').click();
    assert.match(await page.getByTestId('list-sorted').innerText(), /^sorted by lasts/);
    await page.getByTestId('list-sort-when').click();
    assert.match(await page.getByTestId('list-sorted').innerText(), /^sorted by date/);
    await column('start');
    // The two chosen (a click, then Ctrl+click) and moved ten years later together, each keeping its length.
    await cell('Siege of Sel', 'changes').click();
    await cell('Peace of Sel', 'changes').click({ modifiers: ['Control'] });
    assert.equal(((await store('s.chosen("event")')) as string[]).length, 2);
    await line('Peace of Sel').click({ button: 'right', position: { x: 60, y: 12 } });
    await page.getByTestId('menu-move-events').click();
    await page.getByTestId('move-n').fill('10');
    await page.getByTestId('move-apply').click();
    await page.getByTestId('move-events').waitFor({ state: 'detached' });
    await h.saved();
    await column('changes');
    assert.equal((await evOf('Siege of Sel'))!.start, await day('1360'));
    assert.equal((await evOf('Siege of Sel'))!.end, await day('1361'));
    assert.equal((await evOf('Peace of Sel'))!.end, await day('24 June 1366'));
    // The list written as a CSV file: read back, it holds them.
    await page.evaluate(() => { const w = window as any; w.__urlOf = URL.createObjectURL; URL.createObjectURL = (b: Blob) => { w.__lastBlob = b; return w.__urlOf(b); }; });
    await page.getByTestId('timeline-more').click();
    await page.getByTestId('timeline-export').click();
    const csv = await page.evaluate(async () => { const w = window as any; URL.createObjectURL = w.__urlOf; return (await w.__lastBlob.text()) as string; });
    assert.match(csv, /^Name,Starts,Ends,Type,Chapters\n/);
    assert.match(csv, /\nPeace of Sel,2 June 1366,24 June 1366,/);
    assert.match(csv, /\nSiege of Sel,1360,1361,[^,]*,Campaigns\n/);
    // Undone, step by step.
    for (let i = 0; i < 20 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await evOf('Siege of Sel'), null);
    assert.equal(await line('Siege of Sel').count(), 0);
    await page.getByTestId('timeline-find').fill('');
    await page.getByTestId('timeline-as-story').click();
    await page.getByTestId('timeline-list').waitFor({ state: 'detached' });
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Planned events (D243): a new event by a double-click on empty time, planned and dashed; a shot made of it; Draw in History records into it; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('timeline').waitFor();
    // A double-click on empty time, under the tracks: a new event there, planned (nothing recorded into it here).
    const tb = (await page.getByTestId('timeline').boundingBox())!;
    await page.mouse.dblclick(tb.x + tb.width / 2, tb.y + tb.height - 69 - 18);
    // (D518, timeline-19) Named right where the double-click was; Enter keeps it.
    await page.getByTestId('timeline-new-name').waitFor();
    const at = await store('s.time.day') as number;
    await page.getByTestId('timeline-new-name').fill('Siege of Sel');
    await page.getByTestId('timeline-new-name').press('Enter');
    await h.saved();
    const id = await store(`s.world.all('event').find((e) => e.name === 'Siege of Sel').id`) as string;
    assert.equal(await store(`s.world.get('event', ${JSON.stringify(id)}).start_day`), at, 'at the date double-clicked');
    assert.equal(await store('s.recordEventId'), null, 'no recording in the Timeline studio');
    await page.getByTestId('event-planned').waitFor();
    assert.equal(await page.getByTestId('record-event').count(), 0, 'no drawing here: Draw in History instead');
    await h.screenshot('planned-event');
    // Make a shot of it: Presentation, a shot named for it over its time. (D520, history-84: inside In presentations, folded.)
    const presentHead = page.getByTestId('group-head-event:presentations-folded');
    if ((await presentHead.getAttribute('aria-expanded')) !== 'true') await presentHead.click();
    await page.getByTestId('make-shot').click();
    await h.saved();
    assert.equal(await store('s.pageNow()'), 'shots');
    const shot = await store(`(() => { const r = s.world.get('sequence', s.shotId); const st = JSON.parse(r.settings); return { name: r.name, from: st.time[0].at[0] }; })()`) as { name: string; from: number };
    assert.deepEqual(shot, { name: 'Siege of Sel', from: at });
    // Back in the Timeline studio, Draw in History: History in front, recording into it.
    await page.getByTestId('studio-timeline').click();
    await page.evaluate((e) => (window as any).__mapmaker.store.set({ selection: { kind: 'event', id: e } }), id);
    await page.getByTestId('draw-in-history').click();
    assert.equal(await store('s.pageNow()'), 'history');
    assert.equal(await store('s.recordEventId'), id);
    assert.notEqual(await store('s.tool'), 'select', 'a drawing tool in hand');
    await page.getByTestId('recording').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ recordEventId: null, tool: 'select' }));
    // Undone, step by step.
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await store(`s.world.all('event').filter((e) => e.name === 'Siege of Sel').length`), 0);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('History\'s time bar (D244), folded to one line (D677): one line of time under the map; the event drawn into chosen there; the date moved along its strip, zoomed and fitted; history played without the timeline; Open Timeline; the timeline opened from the Window menu over it; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    // As at first: under the map, as wide as it; folded to its one line and strip here (the timeline it is at first: the
    // step of D677); no Timeline panel.
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    await page.getByTestId('timebar').waitFor();
    await page.getByTestId('ht-fold').click();
    await page.getByTestId('timebar-strip').waitFor();
    assert.equal(await page.locator('.timeline').count(), 0);
    const bar = (await page.getByTestId('dock-stack-timebar').boundingBox())!, map = (await page.locator('.viewer-panel').boundingBox())!;
    assert.ok(bar.y >= map.y + map.height - 1 && Math.abs(bar.width - map.width) < 2 && Math.round(bar.height) === 84, 'under the map, as wide as it');
    await h.screenshot('history-time-bar');
    // A new event from the bar: recorded into at once (History draws), the bar saying so.
    await page.getByTestId('timebar-new-event').click();
    await page.getByTestId('event-name').fill('Treaty of Sel');
    await page.getByTestId('event-create').click();
    await h.saved();
    const id = await store(`s.world.all('event').find((e) => e.name === 'Treaty of Sel').id`) as string;
    assert.equal(await store('s.recordEventId'), id);
    assert.equal(await page.getByTestId('timebar-record').inputValue(), id);
    await page.locator('.tb-record.on').waitFor();
    // The strip: the changes near the date (yellow ticks), the event recorded into; seen whole by a double-click.
    const strip = page.getByTestId('timebar-strip');
    assert.equal(await strip.getAttribute('data-event'), id);
    await strip.dblclick();
    const fitted = await store('JSON.stringify(s.timeline)') as string;
    assert.equal(await store('(s.fitTimeline(), JSON.stringify(s.timeline))'), fitted, 'the whole history');
    /** The colour of the strip's pixel (it is drawn at one pixel to a pixel here). */
    const pixel = (x: number, y: number) => page.evaluate(([px, py]) => {
      const el = document.querySelector('[data-testid="timebar-strip"]') as HTMLCanvasElement;
      return [...el.getContext('2d')!.getImageData(Math.round(px), Math.round(py), 1, 1).data.slice(0, 3)];
    }, [x, y]);
    const yellow = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="timebar-strip"]') as HTMLCanvasElement;
      const d = el.getContext('2d')!.getImageData(0, 12, el.width, 1).data;
      let n = 0;
      // (D539: softer, the yellow over the strip at 60 % or, with a country chosen, 30 %.)
      for (let i = 0; i < d.length; i += 4) if (d[i] > d[i + 2] + 40 && d[i + 1] > d[i + 2] + 25) n++;
      return n;
    });
    // (Those not under the event's own bar.)
    if (await store(`s.changeTimes().some((t) => Math.abs(t.day - s.world.get('event', ${JSON.stringify(id)}).start_day) / 365.2425 > (s.timeline.end - s.timeline.start) * 0.02)`)) assert.ok(yellow > 0, 'the changes as ticks');
    // Recording into none, from the bar; then into the event again: from its start, the date being outside it.
    await page.getByTestId('timebar-record').selectOption('');
    assert.equal(await store('s.recordEventId'), null);
    assert.equal(await page.getByTestId('recording').count(), 0);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.waitForFunction(() => document.querySelector('[data-testid="timebar-strip"]')!.getAttribute('data-event') === '');
    const start = await store(`s.world.get('event', ${JSON.stringify(id)}).start_day`) as number;
    await page.evaluate((d) => { const s = (window as any).__mapmaker.store; s.setTime({ day: d - 4000, ms: 0 }); }, start);
    await page.getByTestId('timebar-record').selectOption(id);
    assert.equal(await store('s.recordEventId'), id);
    assert.equal(await store('s.time.day'), start, 'to its start');
    assert.notEqual(await store('s.tool'), 'select', 'a drawing tool in hand');
    assert.equal(await page.getByTestId('timebar-record').inputValue(), id); // (D537, history-44: in History the Time bar says it, no banner beside)
    // The wheel zooms about the pointer; a click moves the date there (Alt: not drawn to a change nearby).
    const sb = (await strip.boundingBox())!;
    const span = async () => (await store('s.timeline.end - s.timeline.start')) as number;
    const s0 = await span();
    await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await page.mouse.wheel(0, -100);
    await page.waitForFunction((v) => { const t = (window as any).__mapmaker.store.timeline; return t.end - t.start < v; }, s0);
    const s1 = await span();
    // (D504: zoomed by how far the wheel moved, a notch e^(-100/450).)
    assert.ok(Math.abs(s1 / s0 - Math.exp(-100 / 450)) < 1e-6, `zoomed in: ${s1 / s0}`);
    await page.keyboard.down('Alt');
    await page.mouse.click(sb.x + sb.width * 0.25, sb.y + sb.height / 2);
    const d1 = await store('s.time.day') as number;
    await page.mouse.click(sb.x + sb.width * 0.75, sb.y + sb.height / 2);
    const d2 = await store('s.time.day') as number;
    await page.keyboard.up('Alt');
    const want = 0.5 * s1 * 365.2425;
    assert.ok(Math.abs(d2 - d1 - want) <= Math.max(2, want * 0.01), `half the strip apart: ${d2 - d1} days, not ${want}`);
    // The date drawn as a white line where it was clicked (D692; the pointer gone, so as not to show the date under it).
    await page.mouse.move(sb.x + sb.width / 2, sb.y - 200);
    await page.waitForTimeout(100);
    const cols = await Promise.all([-2, -1, 0, 1].map((k) => pixel(sb.width * 0.75 + k, 2)));
    assert.ok(cols.some((c) => c.every((v) => v > 240)), `the date's line: ${JSON.stringify(cols)}`);
    // History plays from the bar, the timeline closed (the app plays it, not the timeline).
    const speed = await store('s.historyPlay.yearsPerSecond') as number;
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: 1 }, speedChosen: true }); }); // (D537: the speeds sit in the Play ▾ menu)
    const t0 = await store('s.time.day') as number;
    await page.getByTestId('history-play').click();
    await page.waitForFunction((d) => (window as any).__mapmaker.store.time.day > d + 30, t0, { timeout: 10_000 });
    await page.getByTestId('history-play').click();
    assert.equal(await store('s.historyPlay.on'), false);
    // Open Timeline: the Timeline studio.
    await page.getByTestId('open-timeline').click();
    assert.equal(await store('s.pageNow()'), 'timeline');
    await page.getByTestId('studio-history').click();
    // The full timeline opened from the Window menu: under the map, a tab beside the time bar, made tall for it (D677).
    await page.getByTestId('menu-window').click();
    assert.equal(await page.getByTestId('command-panel-timeline').getAttribute('aria-checked'), 'false');
    await page.getByTestId('command-panel-timeline').click();
    await page.locator('.timeline').waitFor();
    const tl = (await page.getByTestId('dock-stack-timebar-timeline').boundingBox())!;
    assert.ok(tl.y >= map.y && tl.height >= 150, 'in the time bar\'s place');
    assert.equal(await page.locator('.dock-float').count(), 0, 'not floating');
    await h.screenshot('history-time-bar-and-timeline');
    await page.getByTestId('dock-close-timeline').click();
    // Undone, step by step.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ recordEventId: null, tool: 'select', selection: null }));
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await store(`s.world.all('event').filter((e) => e.name === 'Treaty of Sel').length`), 0);
    await page.evaluate((v) => { const s = (window as any).__mapmaker.store; s.set({ historyPlay: { ...s.historyPlay, yearsPerSecond: v } }); }, speed);
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('History\'s timeline under the map (D677): a new event named where it is wanted; a country\'s land gained as a sign, pointed at, chosen and dragged to another date; folded and opened; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    await page.getByTestId('history-time').waitFor();
    const before = await steps();
    // Two years far from everything else, typed; a double-click in the lanes of events names one there (under the line that
    // says what was last, D692).
    await page.getByTestId('ht-span').fill('2700 \u2013 2701');
    await page.keyboard.press('Enter');
    const time = (await page.locator('.ht-time').boundingBox())!, lanes = (await page.getByTestId('ht-events').boundingBox())!;
    await page.mouse.dblclick(time.x + time.width / 4, lanes.y + 44);
    await page.keyboard.type('The islands taken');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => (window as any).__mapmaker.store.world.all('event').some((e: any) => e.name === 'The islands taken'));
    const id = await store(`s.world.all('event').find((e) => e.name === 'The islands taken').id`) as string, start = await store(`s.world.get('event', '${id}').start_day`) as number;
    // Land a country of its own takes in it: a row with a sign at that date.
    await page.evaluate((ev) => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands;
      const c = s.execute((w: any) => cmd.createEntity(w, { type_id: 'polity', name: 'Isle of Ten' }));
      s.execute((w: any) => cmd.paintTerritory(w, s.engine, { spaceId: s.spaceId, layerId: s.layerId, ring: [[-150, -50], [-140, -50], [-140, -40], [-150, -40]].map(([lon, lat]) => m.bench.lonLatToVec(lon, lat)), value: c, snap: 0, mode: { kind: 'new', eventId: ev } }));
      s.set({ timeRows: 'all', selection: null, multi: null });
    }, id);
    // (A row further down is reached with the wheel over the rows' names: only those in view are in the page.)
    const row = page.getByTestId('ht-row-Isle of Ten'), names = (await page.getByTestId('ht-rows').boundingBox())!;
    await page.mouse.move(names.x + 60, names.y + 20);
    for (let i = 0; i < 40 && !(await row.count()); i++) { await page.mouse.wheel(0, 28); await page.waitForTimeout(60); }
    await row.scrollIntoViewIfNeeded();
    const at = async () => { const b = (await row.boundingBox())!; return { x: time.x + time.width / 4, y: b.y + 14 }; };
    let p = await at();
    await page.mouse.move(p.x, p.y);
    await page.getByTestId('ht-card').waitFor();
    assert.match(await page.getByTestId('ht-card').innerText(), /The islands taken[\s\S]*km²/);
    await page.getByTestId('lit-over').waitFor();
    await page.mouse.click(p.x, p.y);
    await page.waitForFunction((ev) => (window as any).__mapmaker.store.selection?.id === ev, id);
    assert.equal(await store('s.time.day'), start, 'the date goes there');
    await h.screenshot('history-timeline');
    p = await at();
    await page.keyboard.down('Alt');
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + time.width / 4, p.y, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up('Alt');
    await h.saved();
    const moved = (await store(`s.world.get('event', '${id}').start_day`) as number) - start;
    assert.ok(Math.abs(moved - 182) < 4, `its event moved half a year on: ${moved} days`);
    // Folded to one line and strip, and opened again.
    await page.getByTestId('ht-fold').click();
    await page.getByTestId('timebar-strip').waitFor();
    await page.getByTestId('ht-fold').click();
    await page.getByTestId('history-time').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ timeRows: 'view', selection: null, recordEventId: null }));
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The pages of things (D678): what a country gained and lost, with its small maps; an event before and after; a place asked what happened here; the way back; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    const before = await steps();
    // An island country in the open sea, and a second that takes its eastern half ten years later.
    const made = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, day = (y: number) => ({ day: m.bench.gregorian.fromCivil({ year: y }).day, ms: 0 });
      const box = (a: number, b: number) => [[a, -50], [b, -50], [b, -40], [a, -40]].map(([lon, lat]) => m.bench.lonLatToVec(lon, lat));
      const country = (name: string) => s.execute((w: any) => cmd.createEntity(w, { type_id: 'polity', name }));
      const event = (name: string, y: number) => s.execute((w: any) => cmd.createEvent(w, { name, type_id: 'generic', start: day(y) }));
      const land = (ring: any, value: string, eventId: string) => s.execute((w: any) => cmd.paintTerritory(w, s.engine, { spaceId: s.spaceId, layerId: s.layerId, ring, value, snap: 0, mode: { kind: 'new', eventId } }));
      const a = country('Westmark'), b = country('Eastmark'), first = event('Westmark founded', 2710), second = event('The east taken', 2720);
      land(box(-150, -140), a, first); land(box(-145, -140), b, second);
      s.setTime(day(2715)); s.setCamera({ ...s.camera, lon: -145, lat: -45, zoom: 4 });
      s.set({ selection: { kind: 'entity', id: a }, multi: null });
      return { a, b, first, second, y2715: day(2715).day, y2720: day(2720).day };
    });
    const chosen = (kind: string, id: string) => page.waitForFunction(([kind, id]) => { const x = (window as any).__mapmaker.store.selection; return x?.kind === kind && x.id === id; }, [kind, id]);
    // Its page: when it holds land, the gain and the loss, a small map for each of its moments.
    await page.getByTestId('entity-line').getByText('holds land from 2710').waitFor();
    const changes = page.getByTestId('entity-change');
    assert.equal(await changes.count(), 2);
    assert.match(await changes.nth(0).innerText(), /Westmark founded[\s\S]*\+/);
    assert.match(await changes.nth(1).innerText(), /The east taken[\s\S]*\u2212/);
    assert.equal(await page.getByTestId('key-map').count(), 2);
    await h.screenshot('page-country');
    // A change clicked: its event's page, at its date, with the way back to the country; from there to who took it.
    await changes.nth(1).click();
    await chosen('event', made.second);
    assert.equal(await store('s.time.day'), made.y2720);
    await page.getByTestId('event-before-after').waitFor();
    assert.deepEqual((await page.getByTestId('land-changed-who').allInnerTexts()).map((x) => x.split('\n')[0]).sort(), ['Eastmark', 'Westmark']);
    assert.match(await page.getByTestId('prop-back').innerText(), /Westmark/);
    await page.getByTestId('land-changed-who').filter({ hasText: 'Eastmark' }).click();
    await chosen('entity', made.b);
    await page.keyboard.press('Alt+ArrowLeft');
    await chosen('event', made.second);
    await page.keyboard.press('Alt+ArrowLeft');
    await chosen('entity', made.a);
    assert.equal(await store('s.time.day'), made.y2715, 'back at the date it was left');
    await page.keyboard.press('Alt+ArrowRight');
    await chosen('event', made.second);
    // A place of the eastern half, from the map's menu: who held it, and by which events.
    await page.keyboard.press('Escape');
    const map = (await page.getByTestId('map-canvas').boundingBox())!, at = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.camera; });
    assert.ok(Math.abs(at.lon + 145) < 1);
    await page.mouse.click(map.x + map.width / 2 + 25, map.y + map.height / 2, { button: 'right' });
    await page.getByTestId('map-menu-here').click();
    await page.getByTestId('point-panel').waitFor();
    assert.deepEqual((await page.getByTestId('held-row').allInnerTexts()).map((x) => x.split('\n')[0]).filter((x) => /mark$/.test(x)), ['Westmark', 'Eastmark']);
    await page.getByTestId('held-row-event').filter({ hasText: 'The east taken' }).click();
    await chosen('event', made.second);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Status marks and names that link (D679): said on a page and for several at once, shown on the rows, nothing to draw; a name offered after an @, a link under the text, listed on the page of the thing named; undone', async () => {
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    const before = await steps();
    const made = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, day = (y: number) => ({ day: m.bench.gregorian.fromCivil({ year: y }).day, ms: 0 });
      const land = s.execute((w: any) => cmd.createEntity(w, { type_id: 'polity', name: 'Quillmark' }));
      const event = (name: string, y: number) => s.execute((w: any) => cmd.createEvent(w, { name, type_id: 'generic', start: day(y) }));
      const made = { land, one: event('A quorum meets', 2811), two: event('The last quorum', 2812) };
      s.set({ selection: { kind: 'event', id: made.one }, multi: null });
      return made;
    });
    const chosen = (kind: string, id: string) => page.waitForFunction(([kind, id]) => { const x = (window as any).__mapmaker.store.selection; return x?.kind === kind && x.id === id; }, [kind, id]);
    const said = () => page.evaluate((ids) => ids.map((id) => (window as any).__mapmaker.store.world.get('meta', `status:event:${id}`)?.value ?? null), [made.one, made.two]);
    // Said on its page, taken back with the same click.
    await page.getByTestId('event-panel').waitFor();
    await page.getByTestId('status-button').click(); await page.getByTestId('status-say-done').click();
    assert.match((await said())[0] ?? '', /done/);
    await page.getByTestId('status-button').click(); await page.getByTestId('status-say-done').click();
    assert.deepEqual(await said(), [null, null]);
    // Two at once from their menu in the Story, one step; the marks on the rows; then nothing to draw, with no mark.
    await page.evaluate(() => (window as any).__mapmaker.store.openList('story'));
    await page.getByTestId('list-filter-events').fill('quorum');
    await page.evaluate((ids) => (window as any).__mapmaker.store.set({ selection: { kind: 'event', id: ids[1] }, multi: { kind: 'event', ids } }), [made.one, made.two]);
    await h.saved();
    const at = await steps(), row = page.getByTestId('event-row-The last quorum');
    await row.click({ button: 'right' }); await page.getByTestId('menu-status').click(); await page.getByTestId('status-say-check').click();
    await row.getByTestId('status-check').waitFor();
    await page.getByTestId('event-row-A quorum meets').getByTestId('status-check').waitFor();
    await h.saved();
    assert.equal(await steps(), at + 1);
    await h.screenshot('status-marks');
    await row.click();
    await page.getByTestId('status-button').click(); await page.getByTestId('status-say-none').click();
    assert.equal(await row.locator('.status-mark').count(), 0);
    assert.equal(await row.locator('.event-mark.undrawn').count(), 0, 'nothing to draw is not unfinished');
    // A name after an @, chosen with Enter; the text holds the plain name, the link stands under it.
    const text = page.getByTestId('event-panel-desc');
    await text.click(); await page.keyboard.type('Crowned at last in @quill');
    await page.getByTestId('name-offered').filter({ hasText: 'Quillmark' }).waitFor();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => (document.querySelector('[data-testid="event-panel-desc"]') as HTMLTextAreaElement)?.value === 'Crowned at last in Quillmark');
    await page.keyboard.press('Tab');
    await page.getByTestId('named-Quillmark').click();
    await chosen('entity', made.land);
    // There: what names it, the sentence with it; a click goes back to the event.
    await page.getByTestId('named-in-The last quorum').getByText('Crowned at last in').waitFor();
    await page.getByTestId('named-in-The last quorum').click();
    await chosen('event', made.two);
    await page.getByTestId('list-filter-events').fill('');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The diary (D680): when a thing was made and last changed, on its page, true again after Undo; its steps; the whole project by day in a window, one sort of work at a time, a click going there', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const id = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, day = (y: number) => ({ day: m.bench.gregorian.fromCivil({ year: y }).day, ms: 0 });
      const id = s.execute((w: any) => cmd.createEvent(w, { name: 'A diary is kept', type_id: 'generic', start: day(2813) }));
      s.set({ selection: { kind: 'event', id }, multi: null });
      return id as string;
    });
    // Made just now; changed: said at once; and with Undo as before.
    const times = page.getByTestId('event-panel').getByTestId('its-times');
    await times.filter({ hasText: /^made today/ }).waitFor();
    await page.getByTestId('event-panel-desc').fill('Kept by itself.'); await page.keyboard.press('Tab');
    await times.filter({ hasText: /^changed today/ }).waitFor();
    await page.getByTestId('undo').click(); await times.filter({ hasText: /^made today/ }).waitFor();
    await page.getByTestId('redo').click(); await times.filter({ hasText: /^changed today/ }).waitFor();
    // Its own steps, opened on its page.
    const panel = page.getByTestId('event-panel'), open = () => panel.getByTestId('group-head-thing:diary').click();
    await open(); await panel.getByTestId('diary-line').first().getByText(/Create event.*Change the notes/).waitFor(); await open();
    // The whole project's, from the File menu: the day, the event's line; only looks: not there; a click on it chooses it.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    await page.getByTestId('menu-file').click(); await page.getByTestId('command-diary').click();
    const diary = page.getByTestId('diary'), line = diary.getByTestId('diary-line').filter({ hasText: 'A diary is kept' });
    await diary.getByText('Today', { exact: true }).waitFor(); await line.waitFor();
    await h.screenshot('diary');
    await diary.getByTestId('diary-kind-l').click(); await line.waitFor({ state: 'detached' });
    // (Among events alone, those made one after another are one line, "Made 3 events": the names past the first few at a click.)
    await diary.getByTestId('diary-kind-e').click(); await diary.getByTestId('diary-line').first().waitFor({ state: 'attached' }).catch(() => undefined);
    if (await diary.getByTestId('diary-made-more').count()) await diary.getByTestId('diary-made-more').first().click();
    await diary.locator('.diary-line, .diary-line button.link', { hasText: 'A diary is kept' }).last().click();
    await diary.waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(() => (window as any).__mapmaker.store.selection), { kind: 'event', id });
    await page.evaluate((id) => { const m = (window as any).__mapmaker; m.store.execute((w: any) => m.bench.commands.deleteEvents(w, [id])); m.store.set({ selection: null }); return m.store.flush(); }, id);
  });

  await h.step('Find (D681): one box for everything in a window of its own; narrowed by a date; kept as a list; what was found gone through; a word of a text; a loose end left as it is; the two arrows; undone', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, Y = (y: number) => m.bench.gregorian.fromCivil({ year: y, month: 1, day: 1 });
      const ids = s.execute((w: any) => cmd.importEvents(w, [2850, 2853, 2857].map((y, i) => ({ name: `Comet ${'ABC'[i]}`, start: Y(y) }))));
      s.execute((w: any) => cmd.updateEvent(w, ids[0], { type_id: 'war' }));
      s.execute((w: any) => cmd.updateEvent(w, ids[1], { description: 'A long tail. Seen from Samos all summer.' }));
      return ids as string[];
    });
    const find = page.getByTestId('find'), found = page.getByTestId('search-result'), said = page.getByTestId('find-count');
    const chosen = () => page.evaluate(() => (window as any).__mapmaker.store.selection?.id as string | undefined);
    await page.keyboard.press('Control+k'); await find.waitFor();
    await page.keyboard.type('comet'); await said.filter({ hasText: '3 found' }).waitFor();
    // From one year to another; then kept in the project, by a name of its own.
    await page.getByTestId('find-by-when').click(); await page.getByTestId('find-when-text').fill('2852 – 2860'); await page.keyboard.press('Enter');
    await said.filter({ hasText: '2 found' }).waitFor();
    await page.getByTestId('find-keep').click(); await page.getByTestId('find-list-name').fill('Comets'); await page.keyboard.press('Enter');
    await page.getByTestId('find-list-Comets').filter({ hasText: '2' }).waitFor();
    // The first gone to, and the date with it; the next with the key, from the bar at the top.
    await page.keyboard.press('Enter'); await find.waitFor({ state: 'detached' });
    assert.equal(await chosen(), ids[1]);
    assert.equal(await page.getByTestId('current-date').inputValue(), '1 January 2853');
    assert.equal(await page.getByTestId('find-at').textContent(), '1 of 2');
    await page.keyboard.press('F3'); assert.equal(await chosen(), ids[2]);
    await page.getByTestId('find-done').click(); await page.getByTestId('find-at').waitFor({ state: 'detached' });
    // The two arrows, as a web browser's.
    await page.getByTestId('way-back').click(); assert.equal(await chosen(), ids[1]);
    await page.getByTestId('way-on').click(); assert.equal(await chosen(), ids[2]);
    // A word of a text, in its sentence.
    await page.getByTestId('search').fill('samos'); await found.filter({ hasText: 'Seen from Samos all summer.' }).waitFor();
    await h.screenshot('find');
    // A war with nothing drawn is a loose end, till it is left as it is.
    await page.getByTestId('search-clear').click(); await page.getByTestId('find-loose-land').click();
    const war = found.filter({ hasText: 'Comet A' }); await war.waitFor();
    await war.click({ button: 'right' }); await page.getByTestId('find-leave').click(); await war.waitFor({ state: 'detached' });
    // The list away again, and the events.
    await page.getByTestId('find-list-Comets').click({ button: 'right' }); await page.getByTestId('find-list-delete').click();
    await page.getByTestId('find-list-Comets').waitFor({ state: 'detached' });
    await page.keyboard.press('Escape'); await find.waitFor({ state: 'detached' });
    await page.evaluate((ids) => { const m = (window as any).__mapmaker; m.store.execute((w: any) => m.bench.commands.deleteEvents(w, ids)); m.store.set({ selection: null }); return m.store.flush(); }, ids);
  });

  await h.step('Saved views (D682): the place, the date and the layers kept under a name; back to them from another room; renamed; found; a shot of one; deleted and brought back', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const state = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return { page: s.pageNow(), day: s.time.day, lon: s.camera.lon, zoom: s.camera.zoom, layers: s.world.rows('layer').filter((l: any) => l.space_id === s.spaceId).map((l: any) => `${l.id}:${l.visible}`).sort().join() }; });
    const put = (day: number, lon: number, zoom: number) => page.evaluate(([day, lon, zoom]) => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.setTime({ day, ms: 0 }); s.setCamera({ ...s.camera, lon, zoom }); }, [day, lon, zoom]);
    await put(320_000, 23.5, 3.25);
    const was = await state();
    await page.evaluate(() => (window as any).__mapmaker.store.openList('maps'));
    await page.getByTestId('save-view').click(); await page.getByTestId('ask-input').fill('The Aegean'); await page.getByTestId('ask-ok').click();
    const row = page.getByTestId('view-row-The Aegean'); await row.waitFor();
    // Elsewhere: another room, date and place, a layer hidden.
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, l = s.world.rows('layer').find((x: any) => x.space_id === s.spaceId && x.visible); s.execute((w: any) => m.bench.commands.updateLayer(w, l.id, { visible: 0 })); });
    await put(300_000, -60, 1); await page.getByTestId('studio-timeline').click(); await page.waitForFunction(() => (window as any).__mapmaker.store.pageNow() === 'timeline');
    // Back from the View menu.
    await page.getByTestId('menu-view').click(); await page.getByTestId('saved-view-The Aegean').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.pageNow() === 'history');
    await page.waitForFunction((zoom) => Math.abs((window as any).__mapmaker.store.camera.zoom - zoom) < 0.01, was.zoom);
    const now = await state();
    assert.deepEqual([now.page, now.day, now.lon, now.layers], ['history', was.day, was.lon, was.layers]);
    // Renamed in its row; found by its name; a shot of it.
    await page.evaluate(() => (window as any).__mapmaker.store.openList('maps'));
    await row.dblclick(); await page.getByTestId('shot-rename').fill('Aegean Sea'); await page.keyboard.press('Enter');
    await page.keyboard.press('Control+k'); await page.getByTestId('find').waitFor(); await page.keyboard.type('aegean sea');
    await page.locator('[data-testid="search-result"][data-kind="view"]').waitFor(); await page.keyboard.press('Escape'); await page.getByTestId('find').waitFor({ state: 'detached' });
    const named = page.getByTestId('view-row-Aegean Sea');
    await named.click({ button: 'right' }); await page.getByTestId('view-shot').click();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return s.mode === 'present' && s.world.get('sequence', s.shotId)?.name === 'Aegean Sea'; });
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, id = s.shotId; s.setPage('history'); s.set({ shotId: null }); s.execute((w: any) => m.bench.commands.deleteSequence(w, id)); s.openList('maps'); });
    await h.screenshot('saved-views');
    // Deleted, brought back, and away again.
    await named.click({ button: 'right' }); await page.getByTestId('view-delete').click(); await named.waitFor({ state: 'detached' });
    await page.keyboard.press('Control+z'); await named.waitFor();
    await named.click({ button: 'right' }); await page.getByTestId('view-delete').click(); await named.waitFor({ state: 'detached' });
  });

  await h.step("The project's home (D683): it opens over the room left; Continue goes on there, recording; a chapter's card, a loose end, the story to read; a new chapter there; the choice in Settings", async () => {
    const state = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return { home: s.home, page: s.pageNow(), day: s.time.day, into: s.recordEventId, chapter: s.chapter, chosen: s.selection?.id ?? null }; });
    // Left on the Timeline, recording into an event of a chapter.
    const { id, event, chapter, name } = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, c = m.bench.commands, w = s.world;
      const chapter = s.execute((x: any) => c.createEventGroup(x, 'Told at home')), g = m.bench.gregorian;
      const event = s.execute((x: any) => c.createEvent(x, { name: 'The bridge is built', type_id: 'general', start: g.fromCivil({ year: 1431 }), description: 'Stone, with nine arches.' }));
      s.execute((x: any) => c.addEventsToGroup(x, [event], chapter));
      s.setPage('timeline'); s.set({ chapter: null, selection: { kind: 'event', id: event } }); s.setTime(g.fromCivil({ year: 1431 })); s.set({ recordEventId: event });
      return { id: s.projectId as string, event, chapter, name: w.get('event_group', chapter).name as string };
    });
    const left = await state();
    await page.evaluate(async (id) => { const s = (window as any).__mapmaker.store; await s.flush(); s.closeProject(); await s.switchProject(id); }, id);
    await page.getByTestId('project-home').waitFor();
    assert.deepEqual([(await state()).home, (await state()).into], ['project', null]);
    assert.match(await page.getByTestId('home-left').innerText(), /today \d\d:\d\d[\s\S]*Timeline[\s\S]*1431[\s\S]*The bridge is built[\s\S]*Recording into/);
    await h.screenshot('project-home');
    // The map's keys do nothing there; Continue goes on as it was.
    await page.keyboard.press('Delete'); await page.keyboard.press('Escape');
    await page.getByTestId('home-continue').click(); await page.getByTestId('project-home').waitFor({ state: 'detached' });
    assert.deepEqual(await state(), { ...left, home: null });
    // The story read, one chapter of it; Escape goes back, an event of it goes to the map.
    await page.keyboard.press('Alt+0'); await page.getByTestId('home-read').click(); await page.getByTestId(`read-${name}`).click();
    await page.getByTestId('read-event-The bridge is built').getByText('Stone, with nine arches.').waitFor();
    await h.screenshot('story-read');
    await page.keyboard.press('Escape'); await page.getByTestId('project-home').waitFor();
    // Into a chapter by its card; back by the arrow; a new chapter made there stays there, and Undo takes it away.
    await page.getByTestId(`home-chapter-${name}`).click(); await page.waitForFunction((c) => { const s = (window as any).__mapmaker.store; return !s.home && s.chapter === c; }, chapter);
    await page.getByTestId('chapter-leave').click(); await page.getByTestId('studio-home').click();
    await page.getByTestId('home-new-chapter').click(); await page.getByTestId('ask-input').fill('Made at home'); await page.getByTestId('ask-ok').click();
    await page.getByTestId('home-chapter-Made at home').waitFor(); await page.keyboard.press('Control+z'); await page.getByTestId('home-chapter-Made at home').waitFor({ state: 'detached' });
    await page.getByTestId('home-loose-land').click(); await page.getByTestId('find').waitFor(); await page.keyboard.press('Escape'); await page.getByTestId('find').waitFor({ state: 'detached' });
    assert.equal((await state()).home, 'project');
    // By the choice in Settings a project opens where it was left.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: 'settings' }));
    await page.getByTestId('setting-opens-on').selectOption('left'); await page.keyboard.press('Escape');
    await page.getByTestId('studio-history').click();
    await page.evaluate(async (id) => { const s = (window as any).__mapmaker.store; await s.flush(); s.closeProject(); await s.switchProject(id); }, id);
    await page.getByTestId('map-canvas').waitFor(); assert.deepEqual([(await state()).home, (await state()).page], [null, 'history']);
    await page.evaluate(({ event, chapter }) => { localStorage.removeItem('mapmaker.opensOn'); const m = (window as any).__mapmaker, s = m.store; s.set({ recordEventId: null, selection: null }); s.execute((x: any) => m.bench.commands.deleteEvent(x, event)); s.execute((x: any) => m.bench.commands.deleteEventGroup(x, chapter)); }, { event, chapter });
  });

  await h.step('Several events at once on the timeline (D245): chosen by Ctrl+click and a Ctrl box; dragged together; stretched by their span on the ruler; Move everything after; a shot of them; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('timeline').waitFor();
    // Three raids a year long, three years apart, in a group of their own, after all the history there is (so that
    // moving everything after the first moves only them); the timeline showing 2495 to 2515.
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, g = m.bench.gregorian, Y = (y: number) => g.fromCivil({ year: y, month: 1, day: 1 });
      return s.execute((wd: unknown) => m.bench.commands.importEvents(wd, [2500, 2503, 2507].map((y, i) => ({ name: `Raid ${'ABC'[i]}`, start: Y(y), end: Y(y + 1), groups: ['Raids'] }))));
    }) as string[];
    await h.saved();
    const [A, B, C] = ids;
    await page.evaluate(() => (window as any).__mapmaker.store.set({ timeline: { start: 2495, end: 2515 }, timelineSnap: true, timelineRipple: false }));
    const canvas = (await page.getByTestId('timeline').boundingBox())!;
    type Bar = { ids: string[]; x0: number; x1: number };
    const laid = () => page.evaluate(() => { const l = (window as any).__mapmaker.store.timelineLaid; return { tracks: l.tracks, top: l.top, span: l.span }; }) as Promise<{ tracks: Array<{ id: string; y: number; line: number; bars: Bar[] }>; top: number; span: [number, number] | null }>;
    /** Where an event's bar is, on the page: its middle, its ends. */
    const barOf = async (id: string) => {
      const l = await laid();
      for (const t of l.tracks) for (const b of t.bars) if (b.ids.length === 1 && b.ids[0] === id) {
        // (On its chapter's line, D685.)
        const y = canvas.y + l.top + t.y + t.line;
        return { x: canvas.x + (b.x0 + b.x1) / 2, x0: canvas.x + b.x0, x1: canvas.x + b.x1, y };
      }
      throw new Error(`no bar for ${id}`);
    };
    const dates = (id: string) => store(`(() => { const e = s.world.get('event', ${JSON.stringify(id)}); return [e.start_day, e.end_day]; })()`) as Promise<[number, number]>;
    const chosen = async () => ((await store(`s.chosen('event')`)) as string[]).slice().sort();
    const daysPerPx = (20 * 365.2425) / canvas.width;
    const drag = async (from: { x: number; y: number }, dx: number) => {
      await page.keyboard.down('Alt');
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + dx / 2, from.y, { steps: 4 });
      await page.mouse.move(from.x + dx, from.y, { steps: 4 });
      await page.mouse.up();
      await page.keyboard.up('Alt');
      await h.saved();
    };
    // A click chooses one; Ctrl+click adds another.
    const a0 = await dates(A), b0 = await dates(B), c0 = await dates(C);
    const pa = await barOf(A), pb = await barOf(B);
    await page.mouse.click(pa.x, pa.y);
    await page.keyboard.down('Control');
    await page.mouse.click(pb.x, pb.y);
    await page.keyboard.up('Control');
    assert.deepEqual(await chosen(), [A, B].sort());
    // One of them dragged: both moved by as much, to the day, in one undo step; the third stays.
    await drag(pa, 60);
    const a1 = await dates(A), b1 = await dates(B);
    const moved = a1[0] - a0[0];
    assert.ok(Math.abs(moved - 60 * daysPerPx) <= 3 * daysPerPx, `moved by sixty pixels of time: ${moved} days, ${60 * daysPerPx} expected`);
    assert.deepEqual([a1[1] - a0[1], b1[0] - b0[0], b1[1] - b0[1]], [moved, moved, moved], 'the other chosen with it, each keeping its length');
    assert.deepEqual(await dates(C), c0);
    assert.match(await store('s.journal.undoLabel') as string, /^Move 2 events/);
    await page.getByTestId('undo').click();
    await h.saved();
    assert.deepEqual([await dates(A), await dates(B)], [a0, b0], 'one undo step');
    // A box dragged over empty time (no key needed, D376) takes in all three; their span shows on the ruler.
    const pc = await barOf(C);
    await page.mouse.move(pa.x0 - 20, pa.y - 8);
    await page.mouse.down();
    await page.mouse.move(pc.x1 + 20, pa.y + 8, { steps: 6 });
    await page.mouse.up();
    assert.deepEqual(await chosen(), [A, B, C].sort());
    await page.waitForFunction(() => !!(window as any).__mapmaker.store.timelineLaid?.span);
    const span = (await laid()).span!;
    assert.ok(span && Math.abs(canvas.x + span[0] - pa.x0) < 2 && Math.abs(canvas.x + span[1] - pc.x1) < 2, `the span from the first start to the last end: ${span}`);
    await h.screenshot('timeline-several-chosen');
    // Its end on the ruler dragged as far again: the three stretched about the first start, twice as long and as far apart.
    const width = span[1] - span[0];
    const ruler = (await page.getByTestId('timeline-ruler').boundingBox())!;
    await drag({ x: canvas.x + span[1], y: ruler.y + ruler.height / 2 }, width);
    const a2 = await dates(A), b2 = await dates(B), c2 = await dates(C);
    const near = (got: number, want: number, what: string) => assert.ok(Math.abs(got - want) <= 4 * daysPerPx + 2, `${what}: ${got} days, ${want} expected`);
    assert.equal(a2[0], a0[0], 'the first start stays');
    near(c2[1] - a0[0], 2 * (c0[1] - a0[0]), 'the last end twice as far');
    near(b2[0] - a0[0], 2 * (b0[0] - a0[0]), 'the second start twice as far');
    near(a2[1] - a2[0], 2 * (a0[1] - a0[0]), 'each twice as long');
    assert.match(await store('s.journal.undoLabel') as string, /^Stretch 3 events/);
    await page.getByTestId('undo').click();
    await h.saved();
    assert.deepEqual([await dates(A), await dates(B), await dates(C)], [a0, b0, c0], 'one undo step');
    // Move everything after: the first alone dragged, the two after it go with it.
    await page.mouse.click(pa.x, pa.y);
    assert.deepEqual(await chosen(), [A]);
    // (D575, timeline-49) A button where the bar is wide, always in its ☰.
    const ripple = async () => { if (await page.getByTestId('timeline-ripple').isVisible()) await page.getByTestId('timeline-ripple').click(); else { await page.getByTestId('timeline-more').click(); await page.getByTestId('timeline-ripple-menu').click(); } };
    await ripple();
    assert.equal(await page.getByTestId('timeline-ripple').getAttribute('aria-pressed'), 'true');
    await drag(pa, 40);
    const d = (await dates(A))[0] - a0[0];
    assert.ok(d > 0);
    assert.deepEqual([(await dates(B))[0] - b0[0], (await dates(C))[0] - c0[0], (await dates(C))[1] - c0[1]], [d, d, d], 'those after it by as much');
    assert.match(await store('s.journal.undoLabel') as string, /^Move "Raid A", and the 2 events after it$/);
    await page.getByTestId('undo').click();
    await h.saved();
    assert.deepEqual([await dates(A), await dates(B), await dates(C)], [a0, b0, c0], 'one undo step');
    await ripple();
    assert.equal(await store('s.timelineRipple'), false);
    // Right-click on one of several chosen: their menu, with a shot of them all.
    await page.evaluate((list) => (window as any).__mapmaker.store.set({ multi: { kind: 'event', ids: list }, selection: { kind: 'event', id: list[2] } }), ids);
    await page.mouse.click(pb.x, pb.y, { button: 'right' });
    await page.getByTestId('menu-shot-of-events').click();
    await h.saved();
    assert.equal(await store('s.pageNow()'), 'shots');
    const shot = await store(`(() => { const r = s.world.get('sequence', s.shotId); const st = JSON.parse(r.settings); return { name: r.name, from: st.time[0].at[0] }; })()`) as { name: string; from: number };
    assert.deepEqual(shot, { name: 'Raid A to Raid C', from: a0[0] });
    // Undone, step by step.
    await page.getByTestId('studio-timeline').click();
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await store(`s.world.all('event').filter((e) => e.name.startsWith('Raid ')).length`), 0);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The map\'s calendar in the Timeline studio (D246): a tab among its own panels; a calendar of its own used there and the dates written in it; changes discarded; the Gregorian again; in Map Studio its dialog; undone', async () => {
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const dateIs = async (v: string) => {
      await page.waitForFunction((x) => (document.querySelector('[data-testid=current-date]') as HTMLInputElement).value === x, v, { timeout: 5000 }).catch(() => undefined);
      assert.equal(await page.getByTestId('current-date').inputValue(), v);
    };
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    const keep = await page.evaluate(() => (window as any).__mapmaker.store.time);
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await h.setDate('1 January 1100');
    // A tab among the studio's own panels (D501: opened from a date box's calendar, its tab closed at first).
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-panel-calendar').click();
    const panel = page.getByTestId('calendar-panel');
    await panel.waitFor();
    assert.match(await panel.innerText(), /Calendar of “Earth”: Gregorian/);
    // A calendar of its own from a template, used there: the panel stays, the dates are written in it.
    await panel.getByTestId('calendar-template').selectOption('world');
    assert.match(await panel.getByTestId('calendar-preview').innerText(), /^The date viewed: 6 Turning 100 AF/);
    await panel.getByTestId('calendar-use').click();
    await h.saved();
    await dateIs('6 Turning 100 AF');
    assert.match(await panel.innerText(), /Calendar of “Earth”: Calendar of the Founding/);
    assert.equal(await panel.getByTestId('calendar-use').isDisabled(), true, 'nothing changed since');
    await h.screenshot('timeline-calendar-panel');
    // A change, discarded.
    await panel.getByTestId('calendar-name').fill('The long count');
    await panel.getByTestId('calendar-discard').click();
    assert.equal(await panel.getByTestId('calendar-name').inputValue(), 'Calendar of the Founding');
    // The Gregorian again, from the panel.
    await panel.getByTestId('calendar-use-gregorian').click();
    await h.saved();
    await dateIs('1 January 1100');
    assert.match(await panel.innerText(), /Calendar of “Earth”: Gregorian/);
    // In Map Studio, where the map is set up, its dialog as before.
    await page.getByTestId('studio-map').click();
    await page.locator('[data-testid^="map-row-"].sel').click();
    await page.getByTestId('window-map-calendar').click();
    await page.getByTestId('calendar-dialog').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: null }));
    // Undone, step by step.
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await page.evaluate((t) => (window as any).__mapmaker.store.setTime(t), keep);
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The list as an outline (D247, D688): each event under the longer one holding it; folded and opened; the arrow keys; renamed in place; looked through; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    // A war holding a campaign holding a battle, and a treaty after them, in a group of their own.
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, g = m.bench.gregorian, Y = (y: number, mo = 1, d = 1) => g.fromCivil({ year: y, month: mo, day: d });
      return s.execute((wd: unknown) => m.bench.commands.importEvents(wd, [
        { name: 'War of the Fords', start: Y(1337), end: Y(1356), groups: ['Fords chapter'] },
        { name: 'Siege of Sel', start: Y(1350), end: Y(1351), groups: ['Fords chapter'] },
        { name: 'The northern campaign', start: Y(1340), end: Y(1345), groups: ['Fords chapter'] },
        { name: 'Battle of the Fords', start: Y(1342, 8, 3), end: Y(1342, 8, 5), groups: ['Fords chapter'] },
        { name: 'Treaty of the Fords', start: Y(1357), end: null, groups: ['Fords chapter'] },
      ]));
    });
    await h.saved();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('timeline-as-list').click();
    const ol = page.getByTestId('timeline-list');
    await ol.waitFor();
    // (One chosen from elsewhere is brought into sight; its chapter's lines with it.)
    for (const name of ['Treaty of the Fords', 'War of the Fords']) await page.evaluate((n) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'event', id: s.world.all('event').find((e: { name: string }) => e.name === n).id }, multi: null }); }, name);
    await page.getByTestId('line-War of the Fords').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    const rows = () => ol.locator('.tl-line:not(.head)').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-depth')}:${e.querySelector('.tl-line-word')?.textContent ?? ''}`));
    // (Its own events only, by name: other chapters may hold events of like names.)
    const mine = new Set(['War of the Fords', 'The northern campaign', 'Battle of the Fords', 'Siege of Sel', 'Siege of Sel castle', 'Treaty of the Fords']);
    const wars = async () => (await rows()).filter((r) => mine.has(r.slice(r.indexOf(':') + 1)));
    assert.deepEqual(await wars(), ['0:War of the Fords', '1:The northern campaign', '2:Battle of the Fords', '1:Siege of Sel', '0:Treaty of the Fords']);
    await page.getByTestId('list-chapter-Fords chapter').waitFor();
    await h.screenshot('timeline-outline');
    // Folded: what it holds is hidden, and counted.
    await page.getByTestId('list-fold-War of the Fords').click();
    assert.deepEqual(await wars(), ['0:War of the Fords', '0:Treaty of the Fords']);
    assert.equal(await page.getByTestId('list-held-War of the Fords').innerText(), '3 within');
    // A row chosen: the event selected, the date at its start; the arrow keys go along and open.
    await page.getByTestId('line-Treaty of the Fords').click({ position: { x: 120, y: 12 } });
    const id = (name: string) => store(`s.world.all('event').find((e) => e.name === ${JSON.stringify(name)}).id`);
    assert.deepEqual(await store('s.selection'), { kind: 'event', id: await id('Treaty of the Fords') });
    assert.equal(await store('s.time.day'), await store(`s.world.get('event', s.selection.id).start_day`));
    await page.keyboard.press('ArrowUp');
    assert.deepEqual(await store('s.selection'), { kind: 'event', id: await id('War of the Fords') });
    await page.keyboard.press('ArrowRight');
    assert.deepEqual(await wars(), ['0:War of the Fords', '1:The northern campaign', '2:Battle of the Fords', '1:Siege of Sel', '0:Treaty of the Fords'], 'opened');
    await page.keyboard.press('ArrowRight');
    assert.deepEqual(await store('s.selection'), { kind: 'event', id: await id('The northern campaign') }, 'into it');
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await wars(), ['0:War of the Fords', '1:The northern campaign', '1:Siege of Sel', '0:Treaty of the Fords'], 'the campaign folded');
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await store('s.selection'), { kind: 'event', id: await id('War of the Fords') }, 'up to what holds it');
    // Ctrl+click chooses another as well.
    await page.keyboard.down('Control');
    await page.getByTestId('line-Treaty of the Fords').click({ position: { x: 120, y: 12 } });
    await page.keyboard.up('Control');
    assert.equal(((await store(`s.chosen('event')`)) as string[]).length, 2);
    // Renamed in place, one undo step.
    await page.getByTestId('line-Siege of Sel').locator('[data-col="name"]').dblclick();
    await page.getByTestId('list-edit-name').fill('Siege of Sel castle');
    await page.getByTestId('list-edit-name').press('Enter');
    await h.saved();
    await page.getByTestId('line-Siege of Sel castle').waitFor();
    // Filtered: the battle, with what holds it, opened.
    await page.getByTestId('timeline-find').fill('Battle');
    assert.deepEqual(await wars(), ['0:War of the Fords', '1:The northern campaign', '2:Battle of the Fords']);
    await page.getByTestId('timeline-find').press('Escape');
    // Fold all, open all.
    await page.getByTestId('timeline-more').click(); await page.getByTestId('list-fold-events').click();
    assert.deepEqual(await wars(), ['0:War of the Fords', '0:Treaty of the Fords']);
    await page.getByTestId('timeline-more').click(); await page.getByTestId('list-open-all').click();
    assert.equal((await wars()).length, 5);
    // Undone, step by step.
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await store(`s.world.all('event').filter((e) => /Fords|Siege of Sel/.test(e.name)).length`), 0);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    await page.getByTestId('timeline-as-story').click();
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The Looks studio as drawn (D248, D7001): the thing designed and one of its parts at a time; the part kept from one country to the next; a country\'s own border and coast; the layer\'s parts', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    // One panel at the right (D7001); no timeline.
    const panel = page.getByTestId('looks-panel');
    await panel.waitFor();
    assert.equal(await page.locator('.timeline').count() + await page.getByTestId('parts-panel').count() + await page.getByTestId('effects-panel').count(), 0);
    const strip = () => page.getByTestId('look-strip').getByRole('tab').allInnerTexts();
    // A country chosen: its parts in the strip, one of them open.
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string, idB = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(B)}).id`) as string;
    const choose = (id: string) => page.evaluate((x) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id: x }, multi: null }), id);
    await choose(idA);
    assert.deepEqual((await strip()).map((t) => t.trim()), ['Fill', 'Border', 'Effects', 'Name', 'Drawings']);
    await page.getByTestId('part-label').click();
    await panel.getByTestId('label-text').waitFor();
    assert.equal(await panel.getByTestId('entity-color').count(), 0, 'one part at a time');
    // Another country chosen keeps the part open.
    await page.getByTestId('part-border').click();
    await choose(idB);
    await panel.getByTestId('border-part').waitFor();
    // Its own border and coast; the special one with one neighbour kept apart (one undo step each).
    await choose(idA);
    const before = await page.evaluate(() => (window as any).__mapmaker.store.journal.head) as number;
    await page.getByTestId('which-all').click(); await page.getByTestId('own-border-ready-dashed').click(); await h.saved();
    await page.getByTestId('which-coast').click(); await page.getByTestId('own-coast-ready-double').click(); await h.saved();
    assert.deepEqual(await store(`(() => { const x = JSON.parse(s.world.get('entity', ${JSON.stringify(idA)}).style); return [x.border.dash, x.coast.double > 0]; })()`), ['dashed', true]);
    await page.getByTestId('pair-border-other').selectOption(idB); await page.getByTestId('pair-ready-dotted').click(); await h.saved();
    assert.equal(await store(`JSON.parse(s.world.get('layer', s.layerId).style).borders.pairs[0].style.dash`), 'dotted');
    await h.screenshot('looks-studio-parts');
    for (let i = 0; i < 6 && (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    // The layer: its parts.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'layer', id: s.layerId } }); });
    assert.deepEqual((await strip()).map((t) => t.trim()), ['Fill', 'Borders', 'Coasts', 'Effects', 'Drawings']);
    await page.getByTestId('part-fill').click();
    await panel.getByTestId('layer-fill').waitFor();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The Looks studio\'s stage (D249): the thing designed alone, the other countries muted; framed far, middle and near; on the map again', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await h.setDate('1650');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('stage-bar').waitFor();
    // Nothing chosen: nothing to show alone or to frame.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, stageAlone: false }));
    assert.equal(await page.getByTestId('stage-alone').count(), 0, 'nothing chosen, nothing to show alone');
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id }, multi: null }), idA);
    assert.match(await page.getByTestId('stage-bar').innerText(), new RegExp(A));
    // Framed: middle, all of it filling the view; far, smaller; near, closer still.
    await page.getByTestId('stage-middle').click();
    const zMiddle = await store('s.camera.zoom') as number;
    await page.getByTestId('stage-far').click();
    const zFar = await store('s.camera.zoom') as number;
    await page.getByTestId('stage-near').click();
    const zNear = await store('s.camera.zoom') as number;
    assert.ok(zFar < zMiddle && zMiddle < zNear, `far ${zFar}, middle ${zMiddle}, near ${zNear}`);
    await page.getByTestId('stage-middle').click();
    // Alone: the neighbour muted, the country itself as it is. (Both in view, as in D237; of a patch about each place,
    // its main colour, so that a name or a border drawn over a part of it does not count.)
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const mainColour = (ll: LL) => page.evaluate(([lon, lat]) => {
      const p = (window as any).__mapmaker.lonLatToPage(lon, lat);
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width, R = Math.round(10 * k);
      const d = c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k) - R, Math.round((p[1] - r.top) * k) - R, 2 * R + 1, 2 * R + 1).data;
      const n = new Map<string, number>();
      for (let i = 0; i < d.length; i += 4) { const key = `${d[i] >> 3},${d[i + 1] >> 3},${d[i + 2] >> 3}`; n.set(key, (n.get(key) ?? 0) + 1); }
      const [key] = [...n].sort((x, y) => y[1] - x[1])[0];
      return key.split(',').map((v) => Number(v) * 8 + 4);
    }, ll);
    const diff = (x: number[], y: number[]) => Math.max(...x.map((v, i) => Math.abs(v - y[i])));
    // (Drawn on the next frame: waited for until it holds, or a few seconds.)
    const until = async (ok: () => Promise<boolean>) => { for (let i = 0; i < 40 && !(await ok()); i++) await page.waitForTimeout(100); };
    await page.waitForTimeout(400);
    const a0 = await mainColour(P.a), b0 = await mainColour(P.b);
    assert.ok(diff(a0, b0) > 20, `the two countries apart to begin with (${a0} against ${b0})`);
    await page.getByTestId('stage-alone').click();
    assert.equal(await page.getByTestId('stage-alone').getAttribute('aria-pressed'), 'true');
    await until(async () => diff(await mainColour(P.b), b0) > 20);
    const a1 = await mainColour(P.a), b1 = await mainColour(P.b);
    assert.ok(diff(a0, a1) <= 8, `the country designed as it was (${a0} against ${a1})`);
    assert.ok(diff(b0, b1) > 20, `its neighbour muted (${b0} against ${b1})`);
    assert.equal(await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(B)}).color === '#3a4652'`), false, 'nothing stored changed');
    await h.screenshot('looks-stage-alone');
    // On the map again: as before.
    await page.getByTestId('stage-on-map').click();
    await until(async () => diff(await mainColour(P.b), b0) <= 8);
    assert.ok(diff(await mainColour(P.b), b0) <= 8, 'the neighbour as it was');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Border changes on the stage (D7003): one press on the whole map\'s part; an example played again and again on a plain background; its parts, pressed on the stage; a look and a setting for the whole project; one event in its own; Escape back to the map; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await store('s.journal.head')) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null, designAll: null }));
    await page.getByTestId('studio-looks').click();
    const before = await steps();
    await page.getByTestId('look-strip').getByTestId('part-changes').click();
    const stage = page.getByTestId('change-stage'), pic = () => page.getByTestId('change-stage-canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await stage.waitFor();
    const a = await pic();
    let b = a;
    for (let i = 0; i < 40 && b === a; i++) { await page.waitForTimeout(100); b = await pic(); }
    assert.notEqual(a, b, 'the example plays');
    // Held where it is by the slider; the land behind pressed on the stage opens its part.
    await page.getByTestId('loop-play').click();
    await page.getByTestId('loop-slider').fill(String(Number(await page.getByTestId('loop-slider').getAttribute('max')) / 2));
    const r = (await stage.boundingBox())!;
    await page.mouse.move(r.x + r.width * 0.2, r.y + r.height / 2);
    await page.waitForFunction(() => document.querySelector('[data-testid=stage-tag]')?.textContent === 'Land behind');
    await page.mouse.down(); await page.mouse.up();
    assert.equal(await store('s.lookPart'), 'behind');
    // A look for the whole project, and a setting of its own.
    await page.getByTestId('change-look-campaign').click();
    await page.getByTestId('look-strip').getByTestId('part-front').click();
    await page.getByTestId('change-front-dash').selectOption('dashed');
    assert.deepEqual(JSON.parse(await store(`s.world.get('meta', 'change_look').value`) as string), { look: 'campaign', set: { front: { dash: 'dashed' } } });
    await page.getByTestId('change-back').click();
    assert.deepEqual(JSON.parse(await store(`s.world.get('meta', 'change_look').value`) as string), { look: 'campaign', set: {} });
    // One event: as the whole project's, then in a look of its own; on the map; Escape leaves the stage.
    const ev = (await borderChanges('Stage', 1)).ev[0];
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'event', id } }), ev);
    assert.equal(await page.getByTestId('event-look').inputValue(), '');
    await page.getByTestId('change-look-ink').click();
    assert.equal(await store(`JSON.parse(s.world.get('event', ${JSON.stringify(ev)}).presentation).look`), 'ink');
    await h.screenshot('border-changes-stage');
    await page.locator('.viewer-panel').hover();
    await page.keyboard.press('Escape');
    await stage.waitFor({ state: 'detached' });
    await page.getByTestId('loop-bar').waitFor();
    // (On the map each moment is drawn as another picture: it once stood still there while its time ran.)
    await page.getByTestId('loop-play').click();
    const drawnAt = async (share: number) => { await page.getByTestId('loop-slider').fill(String(Number((Number(await page.getByTestId('loop-slider').getAttribute('max')) * share).toFixed(6)))); await page.waitForTimeout(300); return await store('s.renderer.mediaSeconds') as number; };
    assert.ok((await drawnAt(0.7)) - (await drawnAt(0.3)) > 0.1, 'the change moves on the map');
    // An event that changes no border says so.
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; const id = s.execute((w: any) => m.bench.commands.createEvent(w, { name: 'A death', start: s.time })); s.set({ selection: { kind: 'event', id } }); });
    await page.getByTestId('event-no-change').waitFor();
    assert.equal(await page.getByTestId('look-strip').count() + await page.getByTestId('loop-bar').count(), 0);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, designAll: null }));
    while ((await steps()) > before) { const n = await steps(); await page.getByTestId('undo').click(); for (let i = 0; i < 50 && (await steps()) === n; i++) await page.waitForTimeout(50); await h.saved(); }
    assert.equal(await store(`s.world.get('meta', 'change_look') ?? null`), null);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Many at once (D7005): all cities from one pressed on the map, dragged and undone; Ctrl and a press, a Shift box; one with its own size, "they differ", made alike; countries by the filter, a border for all with it; a city and a country; deleted and undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await store('s.journal.head') as number;
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, mode = { kind: 'correct', t: { day: -Infinity, ms: 0 } };
      const make = (type_id: string, name: string) => s.execute((w: any) => cmd.createEntity(w, { type_id, name })) as string;
      const towns = [0, 1, 2, 3].map((i) => { const id = make('settlement', `Manytown ${i}`); s.execute((w: any) => cmd.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon: -150 + i * 4, lat: -40, mode })); return id; });
      const lands = [0, 1].map((i) => make('polity', `Manyland ${i}`));
      s.set({ selection: null, multi: null, designAll: null });
      return { towns, lands };
    });
    await page.getByTestId('studio-looks').click();
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ stageAlone: false, lookPart: 'dot' }); s.setCamera({ ...s.camera, lon: -144, lat: -40, zoom: 4.5, rotation: 0, projection: 'equirectangular' }); });
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastCities.filter((c: any) => c.name.startsWith('Manytown')).length === 4);
    const at = (i: number) => page.evaluate((lon) => (window as any).__mapmaker.lonLatToPage(lon, -40) as [number, number], -150 + i * 4);
    const press = async (i: number, key?: 'Control') => { const [x, y] = await at(i); if (key) await page.keyboard.down(key); await page.mouse.click(x, y); if (key) await page.keyboard.up(key); };
    const chosen = () => store('s.multi ? [...s.multi.ids].sort() : s.selection ? [s.selection.id] : []') as Promise<string[]>;
    const looks = () => store('JSON.stringify(s.world.all("entity").map((e) => [e.id, e.color, e.style]).sort())') as Promise<string>;
    const label = () => store('s.undoNow().undoLabel') as Promise<string>;
    const style = (id: string) => store(`JSON.parse(s.world.get('entity', '${id}').style || '{}')`) as Promise<any>;
    const n = await store('s.world.all("entity").filter((e) => e.type_id === "settlement").length') as number;
    // All cities from the one pressed; its dot's size changed on each, in one step; undone whole.
    await press(0);
    assert.deepEqual(await chosen(), [ids.towns[0]]);
    const was = await looks();
    await page.getByTestId('look-change').selectOption({ label: `All ${n} cities` });
    assert.equal(await page.getByTestId('looks-multi-count').innerText(), `${n} cities`);
    await page.getByTestId('city-own-dot-size-slide').focus();
    await page.keyboard.press('ArrowRight');
    // (The slider's change is taken on the next frame.)
    for (let i = 0; i < 40 && (await label()) !== `${n} cities: Dot size`; i++) await page.waitForTimeout(50);
    assert.equal(await label(), `${n} cities: Dot size`);
    for (const id of ids.towns) assert.ok((await style(id)).cityLook.dotScale > 1, 'each of them larger');
    await page.keyboard.press('Control+z');
    for (let i = 0; i < 60 && (await looks()) !== was; i++) await page.waitForTimeout(50);
    assert.equal(await looks(), was, 'as it was before');
    // Escape: back to the one. Ctrl and a press adds and takes out; Shift and a drag takes those in the box.
    await page.keyboard.press('Escape');
    assert.deepEqual(await chosen(), [ids.towns[0]]);
    await press(1, 'Control'); await press(2, 'Control');
    assert.deepEqual(await chosen(), ids.towns.slice(0, 3).sort());
    await press(1, 'Control');
    assert.deepEqual(await chosen(), [ids.towns[0], ids.towns[2]].sort());
    const [x0, y0] = await at(1), [x1] = await at(3);
    await page.keyboard.down('Shift');
    await page.mouse.move(x0 - 15, y0 - 25); await page.mouse.down(); await page.mouse.move(x1 + 15, y0 + 25, { steps: 4 }); await page.mouse.up();
    await page.keyboard.up('Shift');
    assert.deepEqual(await chosen(), ids.towns.slice(1).sort(), 'the cities in the box');
    // One with a size of its own: said; a colour leaves it alone; pressed, all have the first one's.
    await page.evaluate((id) => { const m = (window as any).__mapmaker; m.store.execute((w: any) => m.bench.commands.setCityLook(w, id, { dotSize: 2 })); }, ids.towns[2]);
    assert.equal(await page.getByTestId('they-differ').count(), 1);
    await page.locator('.lk-body input[type=color]').first().fill('#12ab34');
    assert.equal((await style(ids.towns[2])).cityLook.dotSize, 2, 'its own size kept');
    assert.equal(await store(`s.world.get('entity', '${ids.towns[3]}').color`), '#12ab34');
    await page.getByTestId('they-differ').click();
    const sizes = await Promise.all(ids.towns.slice(1).map(async (id) => ((await style(id)).cityLook?.dotScale ?? (await style(id)).cityLook?.dotSize ?? 1)));
    assert.equal(new Set(sizes).size, 1, `one size (${sizes})`);
    await h.screenshot('looks-many-cities');
    // Countries by the filter and Ctrl+A; a border for both, then found again as a set.
    await page.getByTestId('list-filter-countries').fill('Manyland');
    assert.equal(await page.getByTestId('choose-listed-countries').innerText(), 'Choose all 2');
    await page.getByTestId('list-filter-countries').press('Control+a');
    assert.deepEqual(await chosen(), [...ids.lands].sort());
    await page.getByTestId('part-border').first().click();
    await page.getByTestId('own-border-ready-dashed').click();
    for (const id of ids.lands) assert.equal((await style(id)).border.dash, 'dashed');
    await page.keyboard.press('Escape');
    await page.getByTestId('look-change').selectOption({ label: 'All 2 with this border' });
    assert.deepEqual(await chosen(), [...ids.lands].sort());
    // A city with them: the parts they share, and one kind of them taken.
    await page.evaluate(([a, b, c]) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id: a }, multi: { kind: 'entity', ids: [a, b, c] } }), [ids.lands[0], ids.lands[1], ids.towns[0]]);
    assert.equal(await page.getByTestId('looks-multi-count').innerText(), '2 countries, 1 city');
    assert.equal(await page.getByTestId('look-strip').locator('button').count(), 3); // (D7008: their names too)
    await page.getByTestId('look-change').selectOption({ label: 'Only the 2 countries' });
    assert.deepEqual(await chosen(), [...ids.lands].sort());
    // Deleted together, one step; brought back.
    await page.locator('.stage-name').first().click();
    await page.keyboard.press('Delete');
    assert.equal(await store(`!!s.world.get('entity', '${ids.lands[0]}') || !!s.world.get('entity', '${ids.lands[1]}')`), false);
    await page.keyboard.press('Control+z');
    await page.waitForFunction((id) => !!(window as any).__mapmaker.store.world.get('entity', id), ids.lands[0]);
    assert.equal(await store(`!!s.world.get('entity', '${ids.lands[0]}') && !!s.world.get('entity', '${ids.lands[1]}')`), true);
    await page.getByTestId('list-filter-countries').fill('');
    for (let i = 0; i < 100 && (await store('s.journal.head') as number) > before; i++) { await page.evaluate(() => (window as any).__mapmaker.store.undo()); await page.waitForTimeout(40); }
    assert.equal(await store('s.journal.head'), before, 'all undone');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    await page.getByTestId('studio-history').click();
  });

  await h.step('Looks with names for everything (D7006): a border kept as a look, given by its picture, by a drag from the Library and by Give it to…; the look itself changed, one keeping its own; only the part that is worn; its own page and the Library; an old saved look; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await store('s.journal.head') as number;
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, mode = { kind: 'correct', t: { day: -Infinity, ms: 0 } };
      const make = (type_id: string, name: string) => s.execute((w: any) => cmd.createEntity(w, { type_id, name })) as string;
      const towns = [0, 1, 2, 3].map((i) => { const id = make('settlement', `Looktown ${i}`); s.execute((w: any) => cmd.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon: -150 + i * 4, lat: -40, mode })); return id; });
      const lands = [0, 1, 2].map((i) => make('polity', `Lookland ${i}`));
      s.execute((w: any) => cmd.saveLookPreset(w, 'Old glow', { elevation: 0, opacity: 1, effects: [{ kind: 'outer-glow' }] }));
      s.set({ selection: { kind: 'entity', id: lands[0] }, multi: null, designAll: null });
      return { towns, lands };
    });
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    const style = (id: string) => store(`JSON.parse(s.world.get('entity', '${id}').style || '{}')`) as Promise<any>;
    const steps = async () => { await h.saved(); return await store('s.journal.head') as number; }; // (counted once it is saved)
    const choose = async (id: string, part: string) => { await page.evaluate(([x, p]) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id: x }, multi: null, designAll: null, lookPart: p, lookBorder: 'all' }), [id, part]); };
    const make = async (name: string) => { await page.getByTestId('look-new').click(); await page.getByTestId('look-new-name').fill(name); await page.getByTestId('look-new-name').press('Enter'); await page.getByTestId(`look-yours-${name}`).waitFor(); };
    const [A, B, C] = ids.lands;
    // Made in place: it holds the border only, and what wears it looks as it did.
    await choose(A, 'border');
    await page.getByTestId('own-border-ready-dashed').click();
    await page.getByTestId('own-border-color').fill('#c02020');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('entity', id).style).border?.color === '#c02020', A);
    const was = (await style(A)).border;
    await make('Frontier');
    const look = (await style(A)).wears.border as string;
    assert.deepEqual([(await style(A)).border, Object.keys((await style(A)).wears)], [was, ['border']]);
    // Given by its picture, and by a drag from the Library onto a row of the list.
    await choose(B, 'border');
    await page.getByTestId('look-yours-Frontier').click();
    assert.equal((await style(B)).border.color, '#c02020');
    await page.getByTestId('dock-tab-library').click();
    const mid = async (id: string) => { const b = (await page.getByTestId(id).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as [number, number]; };
    await page.mouse.move(...await mid('library-look-Frontier')); await page.mouse.down();
    await page.mouse.move(...await mid('dock-tab-cast'), { steps: 6 });
    await page.getByTestId('list-filter-cast').waitFor();
    await page.getByTestId('entity-row-Lookland 2').scrollIntoViewIfNeeded();
    await page.mouse.move(...await mid('entity-row-Lookland 2'), { steps: 6 }); await page.mouse.up();
    await page.waitForFunction(([id, l]) => JSON.parse((window as any).__mapmaker.store.world.get('entity', id).style || '{}').wears?.border === l, [C, look]);
    // One wider by itself; the look itself in another colour, one step: all follow, the width stays.
    await choose(B, 'border');
    await page.getByTestId('own-border-width').fill('6'); await page.getByTestId('own-border-width').press('Enter');
    await page.getByTestId('look-changed').waitFor();
    await choose(A, 'border');
    await page.getByTestId('look-change').selectOption('look');
    const n = await steps();
    await page.getByTestId('own-border-color').fill('#20a040');
    await page.waitForFunction((id) => JSON.parse((window as any).__mapmaker.store.world.get('entity', id).style).border?.color === '#20a040', C);
    assert.equal(await steps(), n + 1, 'one step');
    assert.deepEqual([(await style(A)).border.color, (await style(B)).border.color, (await style(B)).border.width], ['#20a040', '#20a040', 6]);
    await choose(B, 'border');
    assert.equal(await page.getByTestId('look-change').inputValue(), 'this', 'another thing: it alone again');
    await page.getByTestId('look-again').click();
    assert.equal((await style(B)).border.width, (await style(A)).border.width);
    // The old saved look: there from the start; given, its effects are worn beside the border.
    await choose(C, 'effects');
    await page.getByTestId('look-yours-Old glow').click();
    assert.deepEqual([(await style(C)).look.effects[0].kind, (await style(C)).wears.border, Object.keys((await style(C)).wears).sort()], ['outer-glow', look, ['border', 'effects']]);
    // Cities: one kept as a look, given to others by pressing them on the map; pressed again, as before; a box; Escape.
    await choose(ids.towns[0], 'dot');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ stageAlone: false }); s.setCamera({ ...s.camera, lon: -144, lat: -40, zoom: 4.5, rotation: 0, projection: 'equirectangular' }); });
    await page.getByTestId('city-own-dot-ring').click();
    await make('Seat');
    await page.waitForFunction(() => (window as any).__mapmaker.store.renderer.lastCities.filter((c: any) => c.name.startsWith('Looktown')).length === 4);
    await page.getByTestId('look-yours-Seat').click({ button: 'right' });
    await page.getByTestId('look-give').click();
    const at = (i: number) => page.evaluate((lon) => (window as any).__mapmaker.lonLatToPage(lon, -40) as [number, number], -150 + i * 4);
    await page.mouse.click(...await at(1));
    assert.equal((await style(ids.towns[1])).cityLook.dot, 'ring');
    await page.mouse.click(...await at(1));
    assert.deepEqual(await style(ids.towns[1]), {}, 'as it was');
    const [x0, y0] = await at(1), [x1, y1] = await at(3);
    await page.keyboard.down('Shift'); await page.mouse.move(x0 - 20, y0 - 20); await page.mouse.down(); await page.mouse.move(x1 + 20, y1 + 20, { steps: 5 }); await page.mouse.up(); await page.keyboard.up('Shift');
    for (const id of ids.towns) assert.equal((await style(id)).cityLook?.dot, 'ring');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByTestId('hand-bar').count(), 0);
    assert.equal(await store('s.selection.id'), ids.towns[0], 'only put down');
    // Its own page from the Library: who wears it; one taken off; deleted, the others look the same.
    await page.getByTestId('dock-tab-library').click();
    await page.getByTestId('library-look-Seat').click();
    assert.equal(await page.getByTestId('look-used-entity').count(), 4);
    await h.screenshot('looks-named-page');
    await page.getByTestId('look-used-off').first().click();
    assert.deepEqual(await style(ids.towns[0]), {});
    await page.getByTestId('look-dots').click(); await page.getByTestId('look-delete').click();
    assert.deepEqual(await style(ids.towns[2]), { cityLook: { dot: 'ring' } }, 'the same, and no look');
    for (let i = 0; i < 100 && (await steps()) > before; i++) { await page.evaluate(() => (window as any).__mapmaker.store.undo()); await page.waitForTimeout(40); }
    assert.equal(await steps(), before, 'all undone');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null, designAll: null }));
    await page.getByTestId('studio-history').click();
  });

  await h.step('Names in a style of their own (D7008): a city\'s, a person\'s, an area\'s and a line\'s pressed on the map and changed; a country and a city together; a look given to a layer\'s names; all cities and all people from the Library; sizes that say what they are; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await store('s.journal.head') as number;
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, mode = { kind: 'correct', t: { day: -Infinity, ms: 0 } };
      const place = (type_id: string, name: string, lon: number, lat: number) => { const id = s.execute((w: any) => cmd.createEntity(w, { type_id, name })) as string; s.execute((w: any) => cmd.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon, lat, mode })); if (type_id === 'settlement') s.execute((w: any) => cmd.setCityAlwaysShown(w, id, true)); return id; };
      const towns = [0, 1].map((i) => place('settlement', `Nametown ${i}`, -150 + i * 5, -40)), person = place('character', 'Namely', -140, -40);
      const layer = (kind: string, name: string) => s.execute((w: any) => cmd.createLayer(w, s.spaceId, name, kind)) as string;
      const draw = (layerId: string, name: string, part: Array<[number, number]>) => s.execute((w: any) => cmd.createFeature(w, { layerId, name, parts: [part], mode, style: { showName: true } })) as string;
      const areas = layer('area', 'Name seas'), lines = layer('line', 'Name roads'), box = (x: number, y: number): Array<[number, number]> => [[x, y], [x + 4, y], [x + 4, y + 3], [x, y + 3]];
      const seas = [0, 1].map((i) => draw(areas, `Namesea ${i}`, box(-152 + i * 8, -47))), road = draw(lines, 'Nameroad', [[-152, -36], [-138, -36]]);
      s.set({ selection: null, multi: null, designAll: null });
      return { towns, person, areas, seas, road };
    });
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ stageAlone: false, lookPart: 'fill' }); s.setCamera({ ...s.camera, lon: -145, lat: -41, zoom: 4.6, rotation: 0, projection: 'equirectangular' }); });
    const style = (id: string, table = 'entity') => store(`JSON.parse(s.world.get('${table}', '${id}').style || '{}')`) as Promise<any>;
    const nameOf = async (id: string) => { await page.waitForFunction((x) => (window as any).__mapmaker.store.renderer.lastNames.some((n: any) => n.id === x), id); return store(`s.renderer.lastNames.find((n) => n.id === '${id}')`) as Promise<{ x: number; y: number; w: number; h: number }>; };
    const press = async (id: string, key?: 'Control') => { const n = await nameOf(id), r = (await page.getByTestId('map-canvas').boundingBox())!; await page.mouse.move(r.x + n.x - 6, r.y + n.y); if (key) await page.keyboard.down(key); await page.mouse.click(r.x + n.x, r.y + n.y); if (key) await page.keyboard.up(key); };
    const opened = () => store('[s.selection?.id, s.lookPart]');
    // A city's name: pressed, its page; three settings, and the map has them.
    const plain = await nameOf(ids.towns[0]);
    await press(ids.towns[0]);
    assert.deepEqual(await opened(), [ids.towns[0], 'name']);
    await page.getByTestId('letters-spaced').click(); await page.getByTestId('letters-italic').click();
    await page.getByTestId('name-label-color').fill('#3355aa');
    assert.deepEqual((await style(ids.towns[0])).label, { letterSpacing: 0.35, italic: true, color: '#3355aa' });
    await page.waitForFunction(([id, w]) => (window as any).__mapmaker.store.renderer.lastNames.find((n: any) => n.id === id)?.w > (w as number) * 1.2, [ids.towns[0], plain.w] as const);
    // Its dot pressed: Dot.
    const dot = await page.evaluate(() => (window as any).__mapmaker.lonLatToPage(-150, -40) as [number, number]);
    await page.mouse.click(dot[0], dot[1]);
    assert.deepEqual([await opened(), await page.locator('.lk-body').getAttribute('data-part')], [[ids.towns[0], 'dot'], 'dot']);
    // A person's, a line's; a text of its own; hidden and shown.
    await press(ids.person); assert.deepEqual(await opened(), [ids.person, 'name']);
    await page.getByTestId('label-text').fill('The Traveller'); await page.getByTestId('label-text').press('Enter');
    assert.equal((await style(ids.person)).label.text, 'The Traveller');
    await press(ids.road); assert.deepEqual(await opened(), [ids.road, 'name']);
    await page.getByTestId('feature-show-name').uncheck(); assert.equal((await style(ids.road, 'feature')).showName, false);
    await page.getByTestId('feature-show-name').check();
    // Two names together, of two kinds: one setting goes to both.
    await press(ids.person); await press(ids.towns[1], 'Control');
    assert.equal(await page.getByTestId('looks-multi-count').innerText(), '1 city, 1 person');
    await page.getByTestId('letters-bold').click();
    assert.deepEqual([(await style(ids.person)).label, (await style(ids.towns[1])).label], [{ text: 'The Traveller', weight: 800 }, { weight: 800 }]);
    // A look made of a sea's name, given to its layer: the other sea has it, and one drawn later.
    await press(ids.seas[0]);
    await page.getByTestId('letters-no-outline').click(); await page.getByTestId('feature-label-color').fill('#2a5fa8');
    await page.getByTestId('look-new').click(); await page.getByTestId('look-new-name').fill('Seas'); await page.getByTestId('look-new-name').press('Enter');
    await page.getByTestId('look-yours-Seas').waitFor();
    await page.getByTestId('label-all-link').click();
    assert.equal(await store('s.selection.id'), ids.areas);
    await page.getByTestId('look-yours-Seas').click();
    assert.equal((await style(ids.areas, 'layer')).label.color, '#2a5fa8');
    await press(ids.seas[1]);
    assert.equal(await page.getByTestId('feature-label-color').inputValue(), '#2a5fa8', 'its layer\'s');
    assert.equal((await style(ids.seas[1], 'feature')).label, undefined, 'nothing of its own');
    await h.screenshot('looks-names');
    // All cities, all people: a strip of their own.
    await page.getByTestId('dock-tab-library').click();
    await libraryTop();
    await page.locator('.library-row', { hasText: /^People/ }).first().click();
    assert.deepEqual([await store('s.designAll'), await page.getByTestId('look-strip').locator('button').allInnerTexts()], ['people', ['Marker', 'Name']]);
    await page.locator('.library-row', { hasText: /^Cities/ }).first().click();
    assert.deepEqual(await page.getByTestId('look-strip').locator('button').allInnerTexts(), ['Dot', 'Effects', 'Name']);
    assert.equal(await store(`(() => { const b = document.querySelector('.lk-body').parentElement; return b.scrollHeight <= b.clientHeight + 1; })()`), true, 'nothing to scroll');
    // A size is what it says, for all cities and for one.
    const size = async (n: string) => { await page.getByTestId(n).fill('200'); await page.getByTestId(n).press('Enter'); };
    await size('cities-label-size');
    await page.waitForFunction(([id, h0]) => (window as any).__mapmaker.store.renderer.lastNames.find((n: any) => n.id === id)?.h > (h0 as number) * 1.6, [ids.towns[1], plain.h] as const);
    const all = (await nameOf(ids.towns[0])).h;
    await press(ids.towns[0]);
    assert.equal(await page.getByTestId('name-label-size').inputValue(), '200', 'as all cities');
    await size('name-label-size'); await page.waitForTimeout(200);
    assert.equal((await nameOf(ids.towns[0])).h, all, 'the same size');
    for (let i = 0; i < 100 && (await store('s.journal.head') as number) > before; i++) { await page.evaluate(() => (window as any).__mapmaker.store.undo()); await page.waitForTimeout(40); }
    assert.equal(await store('s.journal.head'), before, 'all undone');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null, designAll: null }));
    await page.getByTestId('studio-history').click();
  });

  await h.step('Looks of border changes with names (D7004): one made on the page, worn by the whole project and five events, given three ways; changed for all, one keeping its own; as the look again; where it is used; the Library; a shot; deleted; undone, redone, opened again', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await store('s.journal.head')) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    // Two countries, and five years in which one takes land of the other; a sixth event that changes nothing.
    const made = await borderChanges('Looks', 5);
    const { ev } = made, choose = async (id: string) => { await page.evaluate((x) => (window as any).__mapmaker.store.set({ selection: { kind: 'event', id: x }, multi: null }), id); await page.getByTestId('event-look').waitFor(); };
    const of = async (id: string) => JSON.parse(await store(`s.world.get('event', ${JSON.stringify(id)}).presentation`) as string);
    const part = (id: string) => page.getByTestId('look-strip').getByTestId(`part-${id}`).click();
    const row = (name: string) => page.getByTestId(`library-look-${name}`);
    // The Library is the first of the lists; from it, the whole map's border changes; a front line and a rough edge set; kept under a name.
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('dock-tab-library').first().click();
    await libraryTop();
    await page.getByTestId('library-changes').click();
    await part('front'); await page.getByTestId('change-front-dash').selectOption('dotted');
    await part('edge'); await page.getByTestId('change-roughness').fill('60'); await page.keyboard.press('Enter');
    await page.getByTestId('change-new').click();
    await page.keyboard.type('Dropped'); await page.keyboard.press('Escape');
    assert.equal(await store(`s.world.all('meta').filter((r) => r.key.startsWith('look:')).length`), 0, 'Escape makes none');
    await page.getByTestId('change-new').click();
    await page.getByTestId('change-new-name').fill('Slow advance'); await page.keyboard.press('Enter');
    await row('Slow advance').waitFor();
    const id = (await store(`s.world.all('meta').find((r) => r.key.startsWith('look:')).key.slice(5)`)) as string, card = page.getByTestId(`change-look-${id}`), project = async () => JSON.parse(await store(`s.world.get('meta', 'change_look').value`) as string);
    assert.deepEqual(await project(), { look: 'clean', set: { roughness: 0.6, front: { dash: 'dotted' } }, wears: id });
    assert.equal(await card.getAttribute('aria-pressed'), 'true');
    // Given: by its picture, by the list in the head, and dragged from the Library onto the row of an event (its list comes forward under the pointer).
    await choose(ev[0]); await card.click();
    await choose(ev[1]); await page.getByTestId('event-look').selectOption(`look:${id}`);
    for (const i of [2, 3, 4]) {
      await page.getByTestId('dock-tab-library').first().click();
      const from = (await row('Slow advance').boundingBox())!;
      await page.mouse.move(from.x + 60, from.y + 16); await page.mouse.down(); await page.mouse.move(from.x + 80, from.y + 30, { steps: 3 });
      // (D674: held over the Story's tab, the list with the events comes forward.)
      const t = (await page.getByTestId('dock-tab-story').boundingBox())!; await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 4 });
      const to = page.getByTestId(`event-row-Looks change ${i}`).first(); await to.waitFor(); await to.scrollIntoViewIfNeeded();
      const r = (await to.boundingBox())!; await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 }); await page.mouse.up();
    }
    assert.deepEqual(await Promise.all(ev.map(async (e) => (await of(e)).wears)), ev.map(() => id), 'all five wear it');
    for (const e of ev) assert.deepEqual(await of(e), { ...(await of(e)), look: 'clean', lookSet: { roughness: 0.6, front: { dash: 'dotted' } }, wears: id });
    // One that changes no border takes none, and it is said why.
    const nothing = page.getByTestId('event-row-Looks nothing').first(); await nothing.scrollIntoViewIfNeeded();
    await choose(ev[0]);
    const c = (await card.boundingBox())!, n = (await nothing.boundingBox())!;
    await page.mouse.move(c.x + 20, c.y + 20); await page.mouse.down(); await page.mouse.move(c.x - 30, c.y + 30, { steps: 3 }); await page.mouse.move(n.x + n.width / 2, n.y + n.height / 2, { steps: 4 }); await page.mouse.up();
    await page.getByText('This event changes no border of this map.').first().waitFor();
    assert.ok(!(await of(made.none)).wears);
    // Changed for all from one of them, while it plays: one step. One has its own way in one thing, and keeps it.
    await page.getByTestId('look-change').selectOption('all');
    await h.saved(); const at = await steps();
    await part('front'); await page.getByTestId('change-front-width').fill('6'); await page.keyboard.press('Enter'); await h.saved();
    assert.equal(await steps(), at + 1);
    for (const e of ev) assert.equal((await of(e)).lookSet.front.width, 6);
    assert.equal((await project()).set.front.width, 6);
    await choose(ev[1]);
    assert.equal(await page.getByTestId('look-change').inputValue(), 'this', 'another event chosen: it alone again');
    await page.getByTestId('change-front-glow').fill('30'); await page.keyboard.press('Enter');
    await page.getByTestId('look-changed').waitFor();
    // From the Library: the look itself; who wears it; to one of them by a press.
    await page.getByTestId('dock-tab-library').first().click(); await row('Slow advance').click();
    await page.getByTestId('look-used').waitFor();
    assert.equal(await page.getByTestId('look-used-event').count(), 5);
    await page.getByTestId('change-front-width').fill('4'); await page.keyboard.press('Enter');
    await h.screenshot('looks-with-names');
    assert.deepEqual([(await of(ev[0])).lookSet.front, (await of(ev[1])).lookSet.front], [{ dash: 'dotted', width: 4 }, { dash: 'dotted', width: 4, glow: 30 }]);
    // On the map with nothing chosen: a real change, named; the next one by the arrow.
    await page.evaluate(() => (window as any).__mapmaker.store.setTime({ day: Math.round((1800.5 - 1970) * 365.2425), ms: 0 }));
    await page.getByTestId('stage-on-map').click();
    await page.getByTestId('stage-plays').getByText('Looks change 1').waitFor();
    await page.getByTestId('stage-date-on').click(); await page.getByTestId('stage-plays').getByText('Looks change 2').waitFor();
    await page.getByTestId('stage-date-back').click(); await page.getByTestId('stage-plays').getByText('Looks change 1').waitFor();
    await page.getByTestId('stage-alone').click();
    await page.getByTestId('look-used-event').nth(1).click();
    assert.equal(await page.getByTestId('looks-name').innerText(), 'Looks change 1');
    await page.getByTestId('look-again').click();
    assert.deepEqual((await of(ev[1])).lookSet.front, { dash: 'dotted', width: 4 });
    // Taken off one; a copy; its name; the look deleted: what wore it looks the same.
    await row('Slow advance').click();
    await page.getByTestId('look-used-event').nth(4).locator('xpath=..').getByTestId('look-used-off').click();
    assert.equal((await of(ev[4])).look, undefined);
    await page.getByTestId('look-dots').click(); await page.getByTestId('look-copy-new').click(); await row('Slow advance 2').waitFor();
    await page.getByTestId('look-dots').click(); await page.getByTestId('look-rename').click(); await page.getByTestId('look-name-input').fill('Raid'); await page.keyboard.press('Enter'); await row('Raid').waitFor();
    await page.getByTestId('library-search').fill('slow'); await row('Raid').waitFor({ state: 'detached' }); await page.getByTestId('library-search').fill('');
    // (A shot wears one by the list of its Transitions.)
    const shot = await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, B = m.bench; const id = s.execute((w: any) => B.commands.createSequence(w, 'Looks shot', { ...B.defaultShot(s.spaceId, { lon: 10, lat: 48, zoom: 1, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 1) })); s.set({ shotId: id, shotFrame: 0, mode: 'present' }); return id as string; });
    await page.getByTestId('shot-editor').waitFor(); await shotGroup('Transitions');
    await page.getByTestId('transition-look').selectOption({ label: 'Slow advance' });
    const worn = async () => JSON.parse(await store(`s.world.get('sequence', ${JSON.stringify(shot)}).settings`) as string).transitions;
    assert.deepEqual([(await worn()).wears, (await worn()).front.width, (await worn()).front.dash, (await worn()).roughness], [id, 4, 'dotted', 0.6]);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ mode: 'world', shotId: null })); await page.getByTestId('studio-looks').click();
    const values = async () => { const strip = (o: any) => { const { wears: _w, ...x } = o; return x; }; return [strip(await project()), strip(await worn()), ...(await Promise.all(ev.map(async (e) => strip(await of(e)))))]; }, same = await values();
    await row('Slow advance').click({ button: 'right' }); await page.getByTestId('look-delete').click(); await row('Slow advance').waitFor({ state: 'detached' });
    assert.deepEqual(await values(), same); assert.equal((await of(ev[0])).wears, undefined);
    await page.getByTestId('undo').click(); await row('Slow advance').waitFor(); assert.equal((await of(ev[0])).wears, id);
    await page.getByTestId('redo').click(); await row('Slow advance').waitFor({ state: 'detached' });
    await page.getByTestId('undo').click(); await row('Slow advance').waitFor(); await h.saved();
    // Opened again: the same.
    await page.evaluate(async () => { const s = (window as any).__mapmaker.store; await s.openProject(s.projectId); });
    await page.waitForFunction((x) => !!(window as any).__mapmaker.store.world?.get('meta', `look:${x}`), id);
    assert.deepEqual(await values(), same); assert.equal((await of(ev[0])).wears, id);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, designAll: null }));
    while ((await steps()) > before) { const k = await steps(); await page.getByTestId('undo').click(); for (let i = 0; i < 50 && (await steps()) === k; i++) await page.waitForTimeout(50); await h.saved(); }
    assert.equal(await store(`s.world.all('meta').filter((r) => r.key.startsWith('look:') || r.key === 'change_look').length`), 0);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Nuclear strikes on the stage (D7007): one press in the Library, an example played again and again; its three looks and their parts, pressed on the stage; what every new strike gets, placed with the tool; one alone and on the map; a look with a name, changed for all; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await store('s.journal.head')) as number;
    /** The look of each strike of the map, by its place from west to east. */
    const looks = () => page.evaluate(() => { const s = (window as any).__mapmaker.store, seen = new Map<string, string>(); const find = (o: any, id: string) => { if (!o || typeof o !== 'object') return; if (o.appearance) { seen.set(id, `${o.appearance} ${o.style?.sign ?? ''}${o.style?.disc === false ? ' bare' : ''}${o.wears ? ' worn' : ''}`); return; } for (const v of Object.values(o)) find(v, (o as any).id ?? id); }; for (const f of s.world.all('feature')) if (f.id > '') find(typeof f.style === 'string' ? JSON.parse(f.style) : f.style, f.id); return [...seen.values()]; });
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null, designAll: null }));
    const before = await steps(), others = (await looks()).length;
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('dock-tab-library').first().click();
    await libraryTop();
    await page.getByTestId('library-strikes').click();
    const stage = page.getByTestId('strike-stage'), pic = () => stage.locator('canvas').first().evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await stage.waitFor();
    const a = await pic();
    let b = a;
    for (let i = 0; i < 40 && b === a; i++) { await page.waitForTimeout(100); b = await pic(); }
    assert.notEqual(a, b, 'the example plays');
    // Held where it is: the cloud pressed on the stage opens its part.
    await page.getByTestId('loop-play').click();
    await page.getByTestId('strike-look-realistic').click();
    await page.getByTestId('loop-slider').fill('8');
    const r = (await stage.boundingBox())!;
    await page.mouse.move(r.x + r.width / 2 + 4, r.y + r.height / 2);
    await page.waitForFunction(() => document.querySelector('[data-testid=stage-tag]')?.textContent === 'Cloud');
    await page.mouse.down(); await page.mouse.up();
    assert.equal(await store('s.lookPart'), 'cloud');
    await page.getByTestId('strike-look-rings').click();
    await page.getByTestId('part-rings').waitFor();
    // What every new strike gets: a symbol with another sign, kept under a name.
    await page.getByTestId('strike-look-symbol').click();
    await page.getByTestId('part-sign').click();
    await page.getByTestId('strike-sign-burst').click();
    await page.getByTestId('strike-new').click();
    await page.getByTestId('strike-new-name').fill('First strike');
    await page.keyboard.press('Enter');
    await page.getByTestId('library-look-First strike').waitFor();
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 60, lat: 52, zoom: 5, rotation: 0, projection: 'equirectangular' }));
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('nuclear');
    const sites: LL[] = [[58, 52], [62, 52]];
    for (const site of sites) { const at = await h.toPage(site); await page.mouse.click(at[0], at[1]); await h.saved(); }
    assert.deepEqual((await looks()).filter((l) => l.endsWith('worn')), ['symbol burst worn', 'symbol burst worn']);
    // One pressed on the map: alone, then on the map; its look changed for both that wear it.
    await page.getByTestId('tool-select').click();
    await page.getByTestId('studio-looks').click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null, designAll: null }));
    await stage.waitFor({ state: 'detached' });
    const at = await h.toPage(sites[1]!);
    await page.mouse.click(at[0], at[1]);
    await stage.waitFor();
    assert.equal(await page.getByTestId('strike-look').locator('option:checked').textContent(), 'First strike');
    await h.screenshot('strike-stage');
    await page.getByTestId('look-change').selectOption('all');
    await page.getByTestId('part-sign').click();
    await page.getByTestId('strike-disc').click();
    assert.deepEqual((await looks()).filter((l) => l.endsWith('worn')), ['symbol burst bare worn', 'symbol burst bare worn']);
    await page.getByTestId('stage-on-map').click();
    await stage.waitFor({ state: 'detached' });
    await page.getByTestId('loop-bar').waitFor();
    // An attack brushed, played on the map and held at its end: a strike of it is pressed where it has fallen, though the date viewed is its first moment.
    await page.getByTestId('studio-history').click();
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-place').selectOption('many');
    for (const [id, v] of [['disaster-count', '12'], ['disaster-brush-km', '100'], ['disaster-least', '1000'], ['disaster-most', '1000'], ['disaster-over', '6']] as const) await page.getByTestId(id).fill(v);
    await page.getByTestId('disaster-over-unit').selectOption('hours');
    const [p0, p1] = [await h.toPage([57, 50]), await h.toPage([63, 50])], was = await steps();
    await page.mouse.move(p0[0], p0[1]); await page.mouse.down(); await page.mouse.move(p1[0], p1[1], { steps: 12 }); await page.mouse.up(); await h.saved();
    assert.equal(await steps(), was + 1, 'the attack brushed');
    const attack = await store('s.selection.id') as string;
    await page.getByTestId('disaster-place').selectOption('one');
    // And an earthquake: its sign pressed on the Looks page opens its look.
    await page.getByTestId('disaster-kind').selectOption('earthquake');
    const quake = await h.toPage([60, 55]); await page.mouse.click(quake[0], quake[1]); await h.saved();
    const shake = await store('s.selection.id') as string;
    await page.getByTestId('disaster-kind').selectOption('nuclear');
    await page.getByTestId('tool-select').click();
    await page.getByTestId('studio-looks').click();
    await page.evaluate((id) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'disaster', id }, multi: null, designAll: null, changeOnMap: true }); }, attack);
    await page.getByTestId('loop-bar').waitFor();
    await page.getByTestId('loop-play').click();
    const slider = page.getByTestId('loop-slider'), step = Number(await slider.getAttribute('step')), most = Number(await slider.getAttribute('max'));
    await slider.fill(String(Number((Math.floor(most / step) * step).toFixed(6))));
    const tag = () => page.evaluate(() => document.querySelector('.look-hover-tag')?.textContent ?? '');
    let met = false;
    for (let y = p0[1] - 110; y < p0[1] + 110 && !met; y += 12) for (let x = p0[0] - 60; x < p1[0] + 60 && !met; x += 12) { await page.mouse.move(x, y); met = /12 × nuclear/.test(await tag()); }
    assert.ok(met, 'a strike of the attack is there to press');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null, designAll: null }));
    const q = await h.toPage([60, 55]); await page.mouse.click(q[0], q[1]);
    await page.getByTestId('looks-disaster').waitFor();
    assert.equal(await store('s.selection.id'), shake);
    // From the globe view too: it gives way to the stage, and is back after it.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: null }); s.chooseView('globe'); });
    await stage.waitFor({ state: 'detached' });
    await libraryTop();
    await page.getByTestId('library-strikes').click();
    await stage.waitFor();
    await page.getByTestId('look-back').click();
    assert.equal(await store('s.globeShown()'), true);
    await page.evaluate(() => (window as any).__mapmaker.store.leaveGlobe());
    while ((await steps()) > before) { const n = await steps(); await page.getByTestId('undo').click(); for (let i = 0; i < 50 && (await steps()) === n; i++) await page.waitForTimeout(50); await h.saved(); }
    assert.equal((await looks()).length, others);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Groups for everything, and the Library whole (D7009): a city, a person, a sea and a road chosen together and grouped; more dragged onto the group; a group in a group; its page, its note, all in it chosen and changed at once; found by a note; a look put in it and given to what is in it; opened again as it was; taken away; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await store('s.journal.head')) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    const ids = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, cmd = m.bench.commands, mode = { kind: 'correct', t: { day: -Infinity, ms: 0 } };
      const place = (type_id: string, name: string, lon: number, lat: number) => { const id = s.execute((w: any) => cmd.createEntity(w, { type_id, name })) as string; s.execute((w: any) => cmd.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon, lat, mode })); return id; };
      const layer = (kind: string, name: string) => s.execute((w: any) => cmd.createLayer(w, s.spaceId, name, kind)) as string;
      const draw = (layerId: string, name: string, part: Array<[number, number]>) => s.execute((w: any) => cmd.createFeature(w, { layerId, name, parts: [part], mode })) as string;
      const out = { towns: [0, 1].map((i) => place('settlement', `Grouptown ${i}`, -150 + i * 5, -40)), person: place('character', 'Groupman', -140, -40), sea: draw(layer('area', 'Group seas'), 'Groupsea', [[-152, -47], [-148, -47], [-148, -44], [-152, -44]]), road: draw(layer('line', 'Group roads'), 'Grouproad', [[-152, -36], [-138, -36]]) };
      s.set({ selection: null, multi: null, designAll: null });
      return out;
    });
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    // The Library stands in front.
    const row = (name: string) => page.getByTestId(`library-${name}`), find = (text: string) => page.getByTestId('library-search').fill(text);
    await row('rows').waitFor();
    await find('group');
    for (const [i, n] of ['Grouptown 0', 'Groupman', 'Groupsea', 'Grouproad'].entries()) await row(`thing-${n}`).click(i ? { modifiers: ['Control'] } : {});
    assert.equal(await page.getByTestId('looks-multi-count').textContent(), '1 line, 1 area, 1 city, 1 person');
    const named = async (name: string) => { await page.getByTestId('ask-input').fill(name); await page.getByTestId('ask-input').press('Enter'); };
    let at = await steps();
    await row('thing-Groupsea').click({ button: 'right' }); await page.getByTestId('menu-new-group').click(); await named('Southern things');
    await find(''); await page.getByTestId('library-by-groups').click(); await row('group-Southern things').waitFor();
    assert.equal(await steps(), at + 1, 'one step');
    const group = (name: string) => store(`[...s.world.all('entity_group')].find((g) => g.name === ${JSON.stringify(name)})`) as Promise<any>;
    const mine = await group('Southern things'), held = () => store(`[...s.world.all('entity'), ...s.world.all('feature')].filter((x) => x.group_id === '${mine.id}').map((x) => x.name).sort()`);
    assert.deepEqual(await held(), ['Groupman', 'Grouproad', 'Groupsea', 'Grouptown 0']);
    // The other town in a group of its own, that group dragged into the first; folded with it.
    await find('Grouptown 1'); await row('thing-Grouptown 1').click({ button: 'right' }); await page.getByTestId('menu-new-group').click(); await named('War in the south'); await find('');
    const drag = async (from: string, to: string) => {
      const a = (await row(from).boundingBox())!, b = (await row(to).boundingBox())!;
      await page.mouse.move(a.x + 110, a.y + 16); await page.mouse.down(); await page.mouse.move(a.x + 120, a.y + 22, { steps: 3 }); await page.mouse.move(b.x + 110, b.y + 16, { steps: 6 }); await page.mouse.up(); await h.saved();
    };
    await row('group-War in the south').waitFor(); at = await steps();
    await drag('group-War in the south', 'group-Southern things');
    assert.equal((await group('War in the south')).parent_id, mine.id); assert.equal(await steps(), at + 1);
    await page.getByTestId('library-fold-Southern things').click(); await row('group-War in the south').waitFor({ state: 'detached' });
    await page.getByTestId('library-fold-Southern things').click(); await row('group-War in the south').waitFor();
    // Its page: a note, what is in it; everything chosen, one colour for all, one step.
    await row('group-Southern things').click();
    await page.getByTestId('looks-group-note-box').fill('claimed, not held'); await page.getByTestId('library-search').click(); await h.saved();
    assert.equal((await group('Southern things')).notes, 'claimed, not held');
    assert.deepEqual((await page.getByTestId('looks-group-in').locator('button').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')), ['All 5', 'Cities 2', 'People 1', 'Areas 1', 'Lines 1']);
    await h.screenshot('library-group-page');
    await page.getByTestId('group-in-All').click();
    assert.equal(await page.getByTestId('looks-multi-count').textContent(), '2 cities, 1 person, 1 area, 1 line');
    at = await steps();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ lookPart: 'colour' }));
    await page.getByTestId('looks-panel').locator('input[type=color]').first().fill('#aa3355'); await h.saved();
    assert.equal(await steps(), at + 1, 'one change, one step');
    const colours = () => store(`[${JSON.stringify([...ids.towns, ids.person])}.map((id) => s.world.get('entity', id)).map((e) => JSON.parse(e.style || '{}').city?.color ?? e.color), ${JSON.stringify([ids.sea, ids.road])}.map((id) => JSON.parse(s.world.get('feature', id).style || '{}').color)].flat()`);
    assert.deepEqual(await colours(), Array(5).fill('#aa3355'));
    // Found by its note, the same in every order.
    for (const by of ['kinds', 'groups']) { await page.getByTestId(`library-by-${by}`).click(); await find('claimed held'); await row('group-Southern things').waitFor(); assert.equal(await page.locator('.library-row.press').count(), 1); await find(''); }
    // A look of a city's, dropped on the group: two words; put in it, then given to the two cities in it.
    await find('Grouptown 0'); await row('thing-Grouptown 0').click(); await page.getByTestId('look-menu').click(); await page.getByTestId('look-new-all').click(); await page.keyboard.type('Port'); await page.keyboard.press('Enter'); await h.saved(); await find('');
    await row('look-Port').scrollIntoViewIfNeeded();
    await drag('look-Port', 'group-Southern things'); assert.match(await page.getByTestId('look-to-group').innerText(), /Give it to the 2 cities in it/);
    await page.getByTestId('look-into-group').click(); await h.saved();
    const port = () => store(`[...s.world.all('meta')].filter((m) => m.key.startsWith('look:')).map((m) => JSON.parse(m.value)).find((l) => l.name === 'Port')`) as Promise<any>;
    assert.equal((await port()).group, mine.id);
    // Opened again: all as it was.
    await page.evaluate(async () => { const s = (window as any).__mapmaker.store; await s.openProject(s.projectId); });
    await page.waitForFunction((id) => !!(window as any).__mapmaker.store.world?.get('entity_group', id), mine.id);
    assert.deepEqual([((await held()) as string[]).length, (await group('War in the south')).parent_id, (await group('Southern things')).notes, (await port()).group], [4, mine.id, 'claimed, not held', mine.id]);
    // Taken away: what was in it stays, the group in it one up.
    await page.getByTestId('studio-looks').click(); await page.getByTestId('dock-tab-library').first().click();
    await row('group-Southern things').click({ button: 'right' }); await page.getByTestId('menu-delete-group').click(); await row('group-Southern things').waitFor({ state: 'detached' });
    assert.deepEqual([(await group('War in the south')).parent_id, await store(`!!s.world.get('entity', '${ids.towns[0]}')`), (await port()).group ?? ''], ['', true, '']);
    await page.getByTestId('undo').click(); await row('group-Southern things').waitFor(); assert.equal((await group('War in the south')).parent_id, mine.id);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null, designAll: null }));
    while ((await steps()) > before) { const n = await steps(); await page.getByTestId('undo').click(); for (let i = 0; i < 50 && (await steps()) === n; i++) await page.waitForTimeout(50); await h.saved(); }
    await page.getByTestId('studio-history').click();
  });

  await h.step('A design saved as an effect (D250): a country\'s stack of effects saved from the Looks studio, under Saved by you; given to another country; renamed and forgotten; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('menu-window').click(); await page.getByTestId('command-panel-effects').click(); // (D7001: from the Window menu)
    const idOf = (name: string) => store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(name)}).id`) as Promise<string>;
    const idA = await idOf(A), idB = await idOf(B);
    const looks = () => store(`[${JSON.stringify(idA)}, ${JSON.stringify(idB)}].map((id) => JSON.parse(s.world.get('entity', id).style || '{}').look ?? null)`);
    const looks0 = await looks();
    const choose = (id: string) => page.evaluate((x) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id: x }, multi: null }), id);
    await choose(idA);
    // (D7006: kept in the Looks panel's Effects, as a look with a name; the Effects window lists it under Saved by you.)
    await page.getByTestId('part-effects').click();
    await page.getByTestId('effect-countries:shadow').or(page.getByTestId('add-effect-shadow').last()).first().click();
    await h.saved();
    await page.getByTestId('look-new').first().click();
    await page.getByTestId('look-new-name').fill('Testa shadow');
    await page.getByTestId('look-new-name').press('Enter');
    await h.saved();
    const kept = `s.world.all('meta').filter((m) => m.key.startsWith('look:')).map((m) => [m.key.slice(5), JSON.parse(m.value).name])`;
    const pid = (await store(kept) as Array<[string, string]>).find(([, name]) => name === 'Testa shadow')![0];
    if (await store(`s.collapsed.includes('fx:saved')`)) await page.getByTestId('effects-folder-head-saved').click();
    const saved = page.getByTestId(`effect-named:${pid}`);
    await saved.waitFor();
    await h.screenshot('looks-saved-effect');
    // Given to another country: its own look takes the stack.
    await choose(idB);
    await saved.click();
    await h.saved();
    assert.deepEqual(await store(`JSON.parse(s.world.get('entity', ${JSON.stringify(idB)}).style).look.effects.map((e) => e.kind)`), ['shadow']);
    // Renamed and deleted, by its right-click menu: what wears it looks the same.
    await saved.click({ button: 'right' });
    await page.getByTestId('saved-rename').click();
    await page.getByTestId('ask-input').fill('Raised shadow');
    await page.getByTestId('ask-ok').click();
    await h.saved();
    assert.match(await saved.innerText(), /Raised shadow/);
    await saved.click({ button: 'right' });
    await page.getByTestId('saved-forget').click();
    await h.saved();
    assert.equal(await saved.count(), 0);
    assert.deepEqual(await store(`JSON.parse(s.world.get('entity', ${JSON.stringify(idB)}).style).look.effects.map((e) => e.kind)`), ['shadow'], 'as it was');
    // Undone, step by step.
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await looks(), looks0, 'both countries\' looks as they were');
    assert.equal((await store(kept) as Array<[string, string]>).some(([, name]) => name === 'Testa shadow' || name === 'Raised shadow'), false, 'nothing kept');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Drawings by hand (D251): the Looks studio\'s tools; a rectangle across a border drawn on one country\'s design and cut by it; its looks; an ellipse into it; chosen on the map; + Drawing; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await h.setDate('1650');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('menu-window').click(); await page.getByTestId('command-panel-parts').click(); // (D7001: from the Window menu; here laid under Looks)
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, l = s.dockNow(); s.setDock(m.dock.dockPanel(l, 'parts', m.dock.holderOf(l, 'looks').id, 'bottom', 300)); });
    const before = await steps();
    // The Looks studio's own tools: Select and Shapes, not History's.
    await page.getByTestId('tool-shape').waitFor();
    assert.equal(await page.getByTestId('tool-lasso').count(), 0);
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    await page.getByTestId('tool-select').click();
    // A click on the map with Select: the country there designed. (On its land a third of the way to its neighbour, beside
    // its name and away from its cities: a click on a city chooses the city.)
    const pa = await h.toPage(P.a), pb = await h.toPage(P.b);
    const onA: [number, number] = [pa[0] + 0.3 * (pb[0] - pa[0]), pa[1] + 12];
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.mouse.click(onA[0], onA[1]);
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    assert.deepEqual(await store('s.selection'), { kind: 'entity', id: idA });
    await page.getByTestId('looks-entity').waitFor();
    // The main colour of a patch about a point of the page (a border drawn over part of it aside): a third of the way
    // from one place to the other, on the first country's land beside its name, and three quarters of the way, on its
    // neighbour's.
    const qa: [number, number] = [pa[0] + 0.3 * (pb[0] - pa[0]), pa[1] + 12], qb: [number, number] = [pa[0] + 0.75 * (pb[0] - pa[0]), pa[1] + 12];
    const mainColour = (q: [number, number]) => page.evaluate((p) => {
      const c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = c.getBoundingClientRect(), k = c.width / r.width, R = Math.round(8 * k);
      const d = c.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k) - R, Math.round((p[1] - r.top) * k) - R, 2 * R + 1, 2 * R + 1).data;
      const n = new Map<string, number>();
      for (let i = 0; i < d.length; i += 4) { const key = `${d[i] >> 3},${d[i + 1] >> 3},${d[i + 2] >> 3}`; n.set(key, (n.get(key) ?? 0) + 1); }
      const [key] = [...n].sort((x, y) => y[1] - x[1])[0];
      return key.split(',').map((v) => Number(v) * 8 + 4);
    }, q);
    const diff = (x: number[], y: number[]) => Math.max(...x.map((v, i) => Math.abs(v - y[i])));
    const until = async (ok: () => Promise<boolean>) => { for (let i = 0; i < 40 && !(await ok()); i++) await page.waitForTimeout(100); };
    // (Measured with the pointer off the map: a country under it is lit, D535; and once still.)
    await page.mouse.move(5, 300);
    // (Nor a part of its design lit from the Parts panel, D533.)
    const unlit = () => page.evaluate(() => (window as any).__mapmaker.store.set({ partLit: null, fxPreview: null }));
    await unlit();
    let a0 = await mainColour(qa);
    // (Still for a second and a half: the countries are drawn over the land a moment after the view moves; measured
    // sooner, the land's own colour was taken for the country's.)
    for (let k = 0, still = 0; k < 60 && still < 6; k++) { await page.waitForTimeout(250); const n = await mainColour(qa); if (diff(n, a0) <= 8) still++; else { still = 0; a0 = n; } }
    const b0 = await mainColour(qb);
    // Shapes: a rectangle filled green, dragged from beyond one place to beyond the other, over the border between them.
    await page.getByTestId('tool-shape').click();
    await page.getByTestId('draw-options').waitFor();
    assert.match(await page.getByTestId('draw-into').innerText(), /Into a new drawing of/);
    await page.getByTestId('draw-fill-on').check();
    await page.getByTestId('draw-fill-color').fill('#00ff00');
    await page.mouse.move(pa[0] - 30, pa[1] - 30);
    await page.mouse.down();
    await page.mouse.move((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, { steps: 4 });
    await page.mouse.move(pb[0] + 30, pb[1] + 30, { steps: 4 });
    await page.mouse.up();
    await h.saved();
    const drawings = () => store(`JSON.parse(s.world.get('entity', ${JSON.stringify(idA)}).style || '{}').drawings ?? []`) as Promise<Array<{ id: string; name: string; fill: string | null; opacity: number; shapes: Array<{ anchors: Array<{ o?: unknown }> }> }>>;
    let list = await drawings();
    assert.equal(list.length, 1);
    assert.equal(list[0].fill, '#00ff00');
    assert.equal(list[0].shapes[0].anchors.length, 4, 'a rectangle: four corners');
    assert.equal(await store('s.drawingId'), list[0].id, 'the new drawing chosen');
    // (One undo step: undone once, no drawing; done again.)
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal((await drawings()).length, 0);
    await page.getByTestId('redo').click();
    await h.saved();
    assert.equal((await drawings()).length, 1);
    // Drawn on the country's land, and cut by its border: its neighbour as it was.
    await until(async () => diff(await mainColour(qa), a0) > 20);
    const a1 = await mainColour(qa), b1 = await mainColour(qb);
    assert.ok(a1[1] > a1[0] + 30 && a1[1] > a1[2] + 30, `green on ${A} (${a1})`);
    assert.ok(diff(b1, b0) <= 8, `${B} as it was (${b0} against ${b1})`);
    await h.screenshot('looks-drawing-rectangle');
    // A part of the country's design, between its border and its fill; its own looks in the Looks panel.
    { const names = await page.getByTestId('parts-panel').locator('.parts-list').first().locator('.part-name').allInnerTexts(); // (D533 to D535: the parts by their names, what is set beside)
      assert.ok(['Colour and fill', 'Border', 'Label', 'Drawing 1'].every((n) => names.includes(n)), `the drawing among the parts (${names})`); }
    await page.getByTestId('looks-drawing').waitFor();
    assert.match(await page.getByTestId('looks-drawing').innerText(), new RegExp(`the borders of ${A} cut it`));
    await page.getByTestId('drawing-name').fill('Hatching');
    await page.getByTestId('drawing-name').press('Enter');
    await h.saved();
    await page.getByTestId('drawing-opacity').fill('40');
    await page.getByTestId('drawing-opacity').press('Enter');
    await h.saved();
    list = await drawings();
    assert.equal(list[0].name, 'Hatching');
    assert.equal(list[0].opacity, 0.4);
    // (Paler: the land beneath shows through; D533's highlight of the country chosen may be as green as the drawing.)
    await until(async () => diff(await mainColour(qa), a1) > 20);
    assert.ok(diff(await mainColour(qa), a1) > 20, `less of the drawing's green at 40% (${await mainColour(qa)} against ${a1})`);
    assert.match(await page.getByTestId('parts-row-drawing:' + list[0].id).innerText(), /^Hatching\s+on the land/); // (D535: its name, what is set under it)
    // An ellipse into the same drawing: curves, four anchors with handles.
    await page.getByTestId('shape-ellipse').click();
    await page.mouse.move(pa[0] - 20, pa[1] - 12);
    await page.mouse.down();
    await page.mouse.move(pa[0] + 20, pa[1] + 12, { steps: 4 });
    await page.mouse.up();
    await h.saved();
    list = await drawings();
    assert.equal(list.length, 1);
    assert.equal(list[0].shapes.length, 2);
    assert.ok(list[0].shapes[1].anchors.every((a) => !!a.o), 'an ellipse: smooth anchors');
    // Chosen on the map with Select: on the drawing, the drawing; beside it on the country's land, the country.
    await page.getByTestId('tool-select').click();
    await page.getByTestId('drawing-owner').click();
    await page.getByTestId('looks-entity').waitFor();
    assert.equal(await store('s.drawingId'), null);
    await page.mouse.click(onA[0], onA[1]);
    assert.equal(await store('s.drawingId'), list[0].id);
    await page.getByTestId('looks-drawing').waitFor();
    // + Drawing: another, empty, chosen, the Shapes tool in hand; taken away again.
    await page.getByTestId('drawing-owner').click(); // (D7001: the list of its drawings)
    await page.getByTestId('parts-add-drawing').click();
    await h.saved();
    assert.equal((await drawings()).length, 2);
    assert.equal(await store('s.tool'), 'shape');
    assert.match(await page.getByTestId('drawing-name').inputValue(), /Drawing 1/);
    // Delete takes away the drawing chosen, not the country designed.
    await page.keyboard.press('Delete');
    await h.saved();
    assert.equal((await drawings()).length, 1);
    assert.ok(await store(`!!s.world.get('entity', ${JSON.stringify(idA)})`), 'the country still there');
    assert.equal(await store('s.drawingId'), null);
    // Undone, step by step: no drawings, the country as it was.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await drawings(), []);
    await page.getByTestId('tool-select').click(); // (as it was measured: chosen with Select, lit so)
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id } }), idA);
    await page.mouse.move(5, 300);
    await unlit();
    await until(async () => diff(await mainColour(qa), a0) <= 8);
    assert.ok(diff(await mainColour(qa), a0) <= 8, `${A} as it was (${await mainColour(qa)} against ${a0})`);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The pen on a country\'s design (D252): corners and a curve left open, a shape closed on its first point, a point taken back, a double-click; a point moved with Select, a corner again with Alt; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await h.setDate('1650');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id }, multi: null }), idA);
    const before = await steps();
    const pa = await h.toPage(P.a), pb = await h.toPage(P.b);
    // (On the first country's land, beside its name.)
    const q = (dx: number, dy: number): [number, number] => [pa[0] + 0.3 * (pb[0] - pa[0]) + dx, pa[1] + 12 + dy];
    const shapes = () => store(`(JSON.parse(s.world.get('entity', ${JSON.stringify(idA)}).style || '{}').drawings ?? []).flatMap((d) => d.shapes)`) as Promise<Array<{ closed: boolean; anchors: Array<{ p: [number, number]; i?: unknown; o?: unknown }> }>>;
    // The pen, by its key in the Looks studio.
    await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => undefined);
    await page.keyboard.press('p');
    assert.equal(await store('s.tool'), 'draw-pen');
    assert.match((await page.getByTestId('status-hint').textContent())!, /^Pen \(P\)/);
    // Three corners and a curve pulled out of the fourth, then Enter: a line, left open.
    for (const [dx, dy] of [[-60, -40], [-20, -60], [20, -40]]) { const c = q(dx, dy); await page.mouse.click(c[0], c[1]); }
    const c4 = q(60, -60);
    await page.mouse.move(c4[0], c4[1]);
    await page.mouse.down();
    await page.mouse.move(c4[0] + 20, c4[1] + 10, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.press('Enter');
    await h.saved();
    let all = await shapes();
    assert.equal(all.length, 1);
    assert.equal(all[0].closed, false, 'left open');
    assert.equal(all[0].anchors.length, 4);
    assert.ok(all[0].anchors[3].o && all[0].anchors[3].i && !all[0].anchors[0].o, 'three corners and a smooth point');
    // Closed by a click on its first point, into the same drawing.
    for (const [dx, dy] of [[-60, 30], [0, 60], [60, 30], [-60, 30]]) { const c = q(dx, dy); await page.mouse.click(c[0], c[1]); }
    await h.saved();
    all = await shapes();
    assert.equal(all.length, 2);
    assert.equal(all[1].closed, true);
    assert.equal(all[1].anchors.length, 3);
    // A point taken back with Backspace, then a double-click finishing it open.
    const e1 = q(-80, 90), e2 = q(-40, 100), e3 = q(0, 90), e4 = q(40, 100);
    await page.mouse.click(e1[0], e1[1]);
    await page.mouse.click(e2[0], e2[1]);
    await page.keyboard.press('Backspace');
    await page.mouse.click(e3[0], e3[1]);
    await page.mouse.dblclick(e4[0], e4[1]);
    await h.saved();
    all = await shapes();
    assert.equal(all.length, 3);
    assert.equal(all[2].closed, false);
    assert.equal(all[2].anchors.length, 3, 'the point taken back, and the double-click\'s second press, not kept');
    // (One undo step each: the last undone alone, and done again.)
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal((await shapes()).length, 2);
    await page.getByTestId('redo').click();
    await h.saved();
    assert.equal((await shapes()).length, 3);
    await h.screenshot('looks-pen-paths');
    // With Select, a point of the drawing chosen dragged along; Alt and a click on the smooth point: a corner.
    await page.keyboard.press('v');
    assert.equal(await store('s.tool'), 'select');
    const c1 = q(-60, -40), lon0 = all[0].anchors[0].p[0];
    await page.mouse.move(c1[0], c1[1]);
    await page.mouse.down();
    await page.mouse.move(c1[0] + 30, c1[1], { steps: 4 });
    await page.mouse.up();
    await h.saved();
    all = await shapes();
    assert.ok(all[0].anchors[0].p[0] > lon0, 'moved east');
    assert.equal(await store('s.selection.id'), idA, 'the country still designed');
    await page.keyboard.down('Alt');
    await page.mouse.click(c4[0], c4[1]);
    await page.keyboard.up('Alt');
    await h.saved();
    all = await shapes();
    assert.ok(!all[0].anchors[3].o && !all[0].anchors[3].i, 'a corner again');
    // Undone, step by step.
    for (let i = 0; i < 10 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await shapes(), []);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Text on a country\'s design (D253): words written with the Text tool in a size and font, in the fill\'s colour; their words, size and turn changed in the Looks panel; moved with Select and written again by a double-click; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await h.setDate('1650');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id }, multi: null }), idA);
    const before = await steps();
    const pa = await h.toPage(P.a), pb = await h.toPage(P.b);
    // (On the first country's land, beside its name.)
    const c: [number, number] = [pa[0] + 0.3 * (pb[0] - pa[0]), pa[1] + 60];
    const texts = () => store(`(JSON.parse(s.world.get('entity', ${JSON.stringify(idA)}).style || '{}').drawings ?? []).flatMap((d) => d.shapes).filter((x) => x.kind === 'text')`) as Promise<Array<{ text: string; size: number; font: string; angle: number; at: [number, number] }>>;
    // How many pixels of a box about a point of the page are white, or nearly (laid on with the layer's opacity).
    const white = (q: [number, number]) => page.evaluate((p) => {
      const cv = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = cv.getBoundingClientRect(), k = cv.width / r.width;
      const d = cv.getContext('2d')!.getImageData(Math.round((p[0] - r.left) * k) - 60 * k, Math.round((p[1] - r.top) * k) - 25 * k, 120 * k, 50 * k).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] > 170 && d[i + 2] > 170) n++;
      return n;
    }, q);
    const w0 = await white(c);
    // The Text tool by its key; white words, 48 pixels high, in Georgia.
    await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => undefined);
    await page.keyboard.press('t');
    assert.equal(await store('s.tool'), 'draw-text');
    await page.getByTestId('draw-fill-on').check();
    await page.getByTestId('draw-fill-color').fill('#ffffff');
    await page.getByTestId('text-size').fill('48');
    await page.getByTestId('text-size').press('Enter');
    await page.getByTestId('text-font').selectOption('Georgia');
    await page.mouse.click(c[0], c[1]);
    await page.getByTestId('type-on-map').fill('Aldmere'); // (typed where it goes)
    await page.getByTestId('type-on-map').press('Enter');
    await h.saved();
    let all = await texts();
    assert.equal(all.length, 1);
    assert.equal(all[0].text, 'Aldmere');
    assert.equal(all[0].size, 48);
    assert.equal(all[0].font, 'Georgia');
    // (One undo step: undone once, no text; done again.)
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal((await texts()).length, 0);
    await page.getByTestId('redo').click();
    await h.saved();
    for (let i = 0; i < 30 && (await white(c)) < w0 + 40; i++) await page.waitForTimeout(100);
    assert.ok((await white(c)) >= w0 + 40, `its white words drawn there (${w0} white pixels before, ${await white(c)} now)`);
    await h.screenshot('looks-text');
    // In the Looks panel: its words, size and turn.
    await page.getByTestId('drawing-text-0-words').fill('Aldmere Realm');
    await page.getByTestId('drawing-text-0-words').press('Enter');
    await h.saved();
    await page.getByTestId('drawing-text-0-size').fill('60');
    await page.getByTestId('drawing-text-0-size').press('Enter');
    await h.saved();
    await page.getByTestId('drawing-text-0-angle').fill('-15');
    await page.getByTestId('drawing-text-0-angle').press('Enter');
    await h.saved();
    all = await texts();
    assert.deepEqual([all[0].text, all[0].size, all[0].angle], ['Aldmere Realm', 60, -15]);
    // With Select: dragged along, then written again by a double-click.
    await page.getByTestId('tool-select').click();
    assert.equal(await store('s.tool'), 'select');
    const lon0 = all[0].at[0];
    await page.mouse.move(c[0], c[1]);
    await page.mouse.down();
    await page.mouse.move(c[0] + 40, c[1] + 20, { steps: 4 });
    await page.mouse.up();
    await h.saved();
    all = await texts();
    assert.ok(all[0].at[0] > lon0, 'moved east');
    await page.mouse.dblclick(c[0] + 40, c[1] + 20);
    assert.equal(await page.getByTestId('ask-input').inputValue(), 'Aldmere Realm');
    await page.getByTestId('ask-input').fill('Aldmere');
    await page.getByTestId('ask-ok').click();
    await h.saved();
    assert.equal((await texts())[0].text, 'Aldmere');
    // Undone, step by step.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await texts(), []);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, drawNew: { stroke: { color: '#2b1d12', width: 2 }, fill: null } }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('A pattern that follows the country (D254): a small yellow square made a pattern, repeated over the country\'s land and not its neighbour\'s; not drawn into; laid on the land again; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await h.setDate('1650');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('menu-window').click(); await page.getByTestId('command-panel-parts').click(); // (D7001: from the Window menu; here laid under Looks)
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store, l = s.dockNow(); s.setDock(m.dock.dockPanel(l, 'parts', m.dock.holderOf(l, 'looks').id, 'bottom', 300)); });
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id }, multi: null }), idA);
    const before = await steps();
    const pa = await h.toPage(P.a), pb = await h.toPage(P.b);
    // A patch of the first country's land beside its name, and one of its neighbour's.
    const qa: [number, number] = [pa[0] + 0.3 * (pb[0] - pa[0]), pa[1] + 80], qb: [number, number] = [pa[0] + 0.75 * (pb[0] - pa[0]), pa[1] + 80];
    const yellow = (q: [number, number]) => page.evaluate((p) => {
      const cv = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = cv.getBoundingClientRect(), k = cv.width / r.width;
      const d = cv.getContext('2d')!.getImageData(Math.round((p[0] - r.left - 60) * k), Math.round((p[1] - r.top - 40) * k), Math.round(120 * k), Math.round(80 * k)).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] > 135 && d[i + 2] < 90) n++;
      return n;
    }, q);
    const drawings = () => store(`JSON.parse(s.world.get('entity', ${JSON.stringify(idA)}).style || '{}').drawings ?? []`) as Promise<Array<{ mode: string; tile: [number, number] | null; shapes: unknown[] }>>;
    const until = async (ok: () => Promise<boolean>) => { for (let i = 0; i < 40 && !(await ok()); i++) await page.waitForTimeout(100); };
    // A small yellow square, filled, no line.
    await page.getByTestId('tool-shape').click();
    await page.getByTestId('shape-rectangle').click();
    if (await page.getByTestId('draw-stroke-on').isChecked()) await page.getByTestId('draw-stroke-on').uncheck();
    await page.getByTestId('draw-fill-on').check();
    await page.getByTestId('draw-fill-color').fill('#ffcc00');
    await page.mouse.move(qa[0] - 6, qa[1] - 6);
    await page.mouse.down();
    await page.mouse.move(qa[0] + 6, qa[1] + 6, { steps: 3 });
    await page.mouse.up();
    await h.saved();
    await until(async () => (await yellow(qa)) > 0);
    const one = await yellow(qa);
    assert.ok(one > 0, 'the square drawn');
    // A pattern that follows the country: over all of its land, none of its neighbour's.
    await page.getByTestId('drawing-mode').selectOption('pattern');
    await h.saved();
    let list = await drawings();
    assert.equal(list[0].mode, 'pattern');
    assert.ok(list[0].tile && list[0].tile[0] > 12 && list[0].tile[0] < 80, `a tile about the square (${list[0].tile})`);
    await until(async () => (await yellow(qa)) > 4 * one);
    const many = await yellow(qa);
    assert.ok(many > 4 * one, `repeated over the land (${one} yellow pixels, then ${many})`);
    assert.equal(await yellow(qb), 0, 'none on its neighbour');
    assert.match(await page.getByTestId('parts-panel').innerText(), /Drawing 1\s+repeated over it/);
    await h.screenshot('looks-pattern');
    // Not drawn into while a pattern.
    const away = [qa[0] + 30, qa[1] - 30];
    await page.mouse.move(away[0], away[1]);
    await page.mouse.down();
    await page.mouse.move(away[0] + 15, away[1] + 15, { steps: 3 });
    await page.mouse.up();
    await h.saved();
    list = await drawings();
    assert.equal(list.length, 1);
    assert.equal(list[0].shapes.length, 1, 'nothing drawn into the pattern');
    // Laid on the land again: one square, at the middle of the country.
    await page.getByTestId('drawing-mode').selectOption('land');
    await h.saved();
    list = await drawings();
    assert.equal(list[0].mode, 'land');
    assert.equal(list[0].tile, null);
    await until(async () => (await yellow(qa)) < many / 4);
    assert.ok((await yellow(qa)) < many / 4, 'no longer repeated');
    // Undone, step by step.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await drawings(), []);
    await page.getByTestId('tool-select').click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, drawNew: { stroke: { color: '#2b1d12', width: 2 }, fill: null } }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Effects on a drawing (D255): a drop shadow added in its Looks, cast from it on the country\'s land; an outer glow by a double-click in the Effects panel; one taken away; a border effect refused; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await h.setDate('1650');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.getByTestId('menu-window').click(); await page.getByTestId('command-panel-effects').click(); // (D7001: from the Window menu)
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id }, multi: null }), idA);
    const before = await steps();
    const pa = await h.toPage(P.a), pb = await h.toPage(P.b);
    const qa: [number, number] = [pa[0] + 0.3 * (pb[0] - pa[0]), pa[1] + 80];
    // How dark a small patch about a point of the page is (the sum of its colour, on average).
    const light = (q: [number, number]) => page.evaluate((p) => {
      const cv = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = cv.getBoundingClientRect(), k = cv.width / r.width;
      const d = cv.getContext('2d')!.getImageData(Math.round((p[0] - r.left - 2) * k), Math.round((p[1] - r.top - 2) * k), Math.round(4 * k), Math.round(4 * k)).data;
      let n = 0, sum = 0;
      for (let i = 0; i < d.length; i += 4) { sum += d[i] + d[i + 1] + d[i + 2]; n++; }
      return sum / n;
    }, q);
    const effects = () => store(`(JSON.parse(s.world.get('entity', ${JSON.stringify(idA)}).style || '{}').drawings ?? [])[0]?.effects.map((e) => e.kind) ?? []`) as Promise<string[]>;
    const until = async (ok: () => Promise<boolean>) => { for (let i = 0; i < 40 && !(await ok()); i++) await page.waitForTimeout(100); };
    // A white square, filled, no line; below it, beside it, the country's own colour.
    await page.getByTestId('tool-shape').click();
    await page.getByTestId('shape-rectangle').click();
    if (await page.getByTestId('draw-stroke-on').isChecked()) await page.getByTestId('draw-stroke-on').uncheck();
    await page.getByTestId('draw-fill-on').check();
    await page.getByTestId('draw-fill-color').fill('#ffffff');
    const below: [number, number] = [qa[0] + 4, qa[1] + 22];
    const l0 = await light(below);
    await page.mouse.move(qa[0] - 12, qa[1] - 12);
    await page.mouse.down();
    await page.mouse.move(qa[0] + 12, qa[1] + 12, { steps: 3 });
    await page.mouse.up();
    await h.saved();
    // A drop shadow, from its Looks: far below and sharp, black.
    await page.getByTestId('drawing-add-shadow').click();
    await h.saved();
    await page.getByTestId('drawing-effect-0-distance').fill('40');
    await page.getByTestId('drawing-effect-0-distance').press('Enter');
    await h.saved();
    await page.getByTestId('drawing-effect-0-blur').fill('0');
    await page.getByTestId('drawing-effect-0-blur').press('Enter');
    await h.saved();
    await page.getByTestId('drawing-effect-0-angle').fill('90');
    await page.getByTestId('drawing-effect-0-angle').press('Enter');
    await h.saved();
    assert.deepEqual(await effects(), ['shadow']);
    await until(async () => (await light(below)) < l0 - 40);
    assert.ok((await light(below)) < l0 - 40, `its shadow below it, on the country's land (${l0} then ${await light(below)})`);
    await h.screenshot('looks-drawing-shadow');
    // An outer glow pressed in the Effects panel (to the drawing chosen); the shadow taken away.
    assert.match(await page.getByTestId('effects-panel').innerText(), /the drawing “Drawing 1”/);
    await page.getByTestId('effect-countries:outer-glow').click();
    await h.saved();
    assert.deepEqual(await effects(), ['shadow', 'outer-glow']);
    await page.getByTestId('drawing-effect-0-remove').click();
    await h.saved();
    assert.deepEqual(await effects(), ['outer-glow']);
    // A border's effect is not for a drawing: not listed (D7001).
    assert.equal(await page.locator('[data-testid^="effect-borders:"]').count(), 0);
    // Undone, step by step.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await effects(), []);
    await page.getByTestId('tool-select').click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, drawNew: { stroke: { color: '#2b1d12', width: 2 }, fill: null } }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The brush on a country\'s design (D256): B; a wavy stroke painted by hand, smoothed into a few curved points, in the line\'s colour and width; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await h.setDate('1650');
    await page.getByTestId('studio-looks').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    await page.evaluate(([a, b]) => (window as any).__mapmaker.store.setCamera({ lon: (a[0] + b[0]) / 2, lat: (a[1] + b[1]) / 2, zoom: 1.5, rotation: 0, projection: 'equirectangular' }), [P.a, P.b]);
    const idA = await store(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`) as string;
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id }, multi: null }), idA);
    const before = await steps();
    const pa = await h.toPage(P.a), pb = await h.toPage(P.b);
    const qa: [number, number] = [pa[0] + 0.3 * (pb[0] - pa[0]), pa[1] + 80];
    const shapes = () => store(`(JSON.parse(s.world.get('entity', ${JSON.stringify(idA)}).style || '{}').drawings ?? []).flatMap((d) => d.shapes)`) as Promise<Array<{ closed: boolean; anchors: Array<{ o?: unknown }> }>>;
    // The brush by its key; a thick white line.
    await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => undefined);
    await page.keyboard.press('b');
    assert.equal(await store('s.tool'), 'draw-brush');
    if (!(await page.getByTestId('draw-stroke-on').isChecked())) await page.getByTestId('draw-stroke-on').check();
    await page.getByTestId('draw-stroke-width').fill('12');
    await page.getByTestId('draw-stroke-width').press('Enter');
    await page.getByTestId('draw-stroke-color').fill('#ffffff');
    // A wavy stroke, painted.
    await page.mouse.move(qa[0] - 60, qa[1]);
    await page.mouse.down();
    for (let x = -60; x <= 60; x += 4) await page.mouse.move(qa[0] + x, qa[1] + 14 * Math.sin(x / 12));
    await page.mouse.up();
    await h.saved();
    const all = await shapes();
    assert.equal(all.length, 1);
    assert.equal(all[0].closed, false, 'a line');
    assert.ok(all[0].anchors.length >= 4 && all[0].anchors.length < 20, `smoothed into a few points (${all[0].anchors.length})`);
    assert.ok(all[0].anchors.slice(1, -1).every((a) => !!a.o), 'curved through them');
    const white = await page.evaluate((p) => {
      const cv = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement;
      const r = cv.getBoundingClientRect(), k = cv.width / r.width;
      const d = cv.getContext('2d')!.getImageData(Math.round((p[0] - r.left - 60) * k), Math.round((p[1] - r.top - 20) * k), Math.round(120 * k), Math.round(40 * k)).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] > 170 && d[i + 2] > 170) n++;
      return n;
    }, qa);
    assert.ok(white > 200, `the stroke painted in white (${white} pixels)`);
    await h.screenshot('looks-brush');
    // Undone.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.deepEqual(await shapes(), []);
    await page.getByTestId('tool-select').click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, drawNew: { stroke: { color: '#2b1d12', width: 2 }, fill: null } }));
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The menu bar: every command in a menu with its shortcut; the keyboard runs the same commands (D197)', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    await page.getByTestId('studio-history').click();
    // Each menu opens under its name; with one open, the next opens as the pointer passes over it.
    const seen: string[] = [];
    await page.getByTestId('menu-file').click();
    for (const m of ['file', 'edit', 'view', 'map', 'history', 'window', 'help']) {
      await page.getByTestId(`menu-${m}`).hover();
      await page.waitForFunction((id) => (window as any).__mapmaker.store.menu?.bar === id, m);
      const ids = await page.locator('[data-testid="context-menu"] button').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!));
      assert.ok(ids.length >= 2, `${m}: ${ids.join(', ')}`);
      seen.push(...ids);
    }
    // (D530: What the map shows… in the Map menu too, among the map's setting-up; every other command in one menu.)
    assert.equal(new Set(seen).size, seen.length - (seen.filter((id) => id === 'command-show').length - 1), 'no command is in two menus');
    for (const id of ['command-versions', 'command-undo', 'command-show', 'command-new-map', 'command-new-event', 'command-studio-timeline', 'command-panel-timeline', 'command-save-workspace', 'command-shortcuts']) assert.ok(seen.includes(id), id);
    await h.screenshot('menu-help');
    await page.keyboard.press('Escape');
    assert.equal(await store('s.menu'), null);
    // A menu shows the shortcut and whether the command can be used now.
    await page.getByTestId('menu-edit').click();
    assert.match((await page.getByTestId('command-undo').textContent())!, /Undo.*Ctrl\+Z/);
    assert.equal(await page.getByTestId('command-merge').isDisabled(), true, 'nothing chosen to merge');
    await page.getByTestId('menu-edit').click();
    assert.equal(await store('s.menu'), null, 'a second click closes it');
    // A ticked command: the timeline closed from the Window menu and opened again there.
    await page.getByTestId('menu-window').click();
    assert.equal(await page.getByTestId('command-panel-timeline').getAttribute('aria-checked'), 'true');
    await page.getByTestId('command-panel-timeline').click();
    assert.equal(await page.locator('.timeline').count(), 0);
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-panel-timeline').click();
    await page.locator('.timeline').waitFor();
    // Guides (D206): today's country borders, and today's states and provinces, over the working map.
    await page.getByTestId('menu-view').click();
    assert.equal(await page.getByTestId('command-guide-states').isDisabled(), false);
    await page.getByTestId('command-guide-states').click();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.guideStates), true);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="map-canvas"]').length > 0);
    await page.waitForTimeout(1500);
    await h.screenshot('guides-states');
    await page.getByTestId('menu-view').click();
    assert.equal(await page.getByTestId('command-guide-states').getAttribute('aria-checked'), 'true');
    await page.getByTestId('command-guide-states').click();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.guideStates), false);
    // The keyboard: studios, the next and the previous change, a new event.
    // (D504: a right-click on a country, with Select, chooses it and opens its menu: closed, and the choice as it was.)
    const sel0 = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return { selection: s.selection, multi: s.multi }; });
    await page.locator('.viewer-panel').click({ position: { x: 5, y: 5 }, button: 'right' }).catch(() => undefined);
    if (await page.getByTestId('context-menu').count()) {
      await page.keyboard.press('Escape');
      await page.getByTestId('context-menu').waitFor({ state: 'detached' });
      await page.evaluate((v) => (window as any).__mapmaker.store.set(v), sel0);
    }
    await page.keyboard.press('Alt+3');
    assert.equal(await store('s.pageNow()'), 'timeline');
    await page.keyboard.press('Alt+2');
    assert.equal(await store('s.pageNow()'), 'history');
    const changes = await store('s.engine.changeInstants().length') as number;
    if (changes >= 2) {
      const t0 = await store('JSON.stringify(s.time)');
      await page.keyboard.press('.');
      const t1 = await store('JSON.stringify(s.time)');
      await page.keyboard.press(',');
      await page.keyboard.press(',');
      const t2 = await store('JSON.stringify(s.time)');
      assert.ok(t0 !== t1 || t1 !== t2, 'the date steps from change to change');
    }
    // History plays as slowly as real time, and a day a second is among the speeds (it is the first chosen in a new session).
    // (D537) The speeds sit in the Play ▾ menu, all of them under "Other speeds…".
    const folded = await page.getByTestId('history-play-more').isVisible();
    if (folded) await page.getByTestId('history-play-more').click();
    if (folded && await page.getByTestId('history-speed-more').count()) await page.getByTestId('history-speed-more').click();
    const speeds = folded ? await page.locator('[data-testid="context-menu"] [role^="menuitem"]').allTextContents() : await page.getByTestId('history-speed').locator('option').allTextContents();
    assert.ok(folded ? speeds[0].includes('Real time') : speeds.some((x) => x.includes('Real time')), speeds.join(' | '));
    assert.ok(speeds.some((x) => x.includes('1 day a second')));
    if (folded) await page.keyboard.press('Escape');
    await page.keyboard.press('Control+e');
    assert.equal(await store('s.dialog'), 'new-event');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ dialog: null }));
    // Help: the list of shortcuts, read from the commands.
    await page.getByTestId('menu-help').click();
    await page.getByTestId('command-shortcuts').click();
    const list = (await page.getByTestId('shortcuts-dialog').textContent())!;
    // (D552) Grouped by what they are for; a studio named once ("Map Studio"), a tool with where it works.
    for (const k of ['Ctrl+Z', 'Alt+3', 'Space', 'Map Studio', 'New event']) assert.ok(list.includes(k), k);
    await h.screenshot('shortcuts');
    await page.getByTestId('shortcuts-dialog').getByRole('button', { name: 'Close' }).last().click();
  });

  await h.step('The tool strip down the left edge, a key for each tool, and the options bar that keeps its height (D198, D234)', async () => {
    const tool = () => page.evaluate(() => (window as any).__mapmaker.store.tool);
    const box = async (sel: string) => (await page.locator(sel).boundingBox())!;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('tool-select').click();
    // The strip is a narrow column at the far left (a panel too: its grip moves it); its tools are icons named for those who cannot see them.
    const strip = await box('[data-testid="tool-strip"]');
    assert.ok(strip.x === 0 && strip.width <= 48 && strip.height > 300, JSON.stringify(strip));
    assert.equal(await page.getByTestId('dock-tab-tools').locator('svg').count(), 1); // (its grip: drawn, D664)
    await h.chooseTool('lasso');
    await page.getByTestId('tool-select').click();
    assert.equal(await page.getByTestId('tool-lasso').getAttribute('aria-label'), 'Territory brush');
    assert.match((await page.getByTestId('tool-lasso').getAttribute('title'))!, /^Territory brush \(B\)/);
    assert.equal(await page.getByTestId('tool-lasso').locator('svg').count(), 1);
    // A key takes a tool in hand; the bar above names it and holds its options.
    const map0 = await box('.viewer-panel');
    await page.locator('.viewer-panel').hover();
    await page.keyboard.press('b');
    assert.equal(await tool(), 'lasso');
    assert.equal(await page.getByTestId('tool-name').textContent(), 'Territory brush');
    await page.getByTestId('options-bar').getByTestId('paint-owner').waitFor();
    await page.keyboard.press('p');
    assert.equal(await tool(), 'pen');
    // Stacked (D205): the territory brush, the border pen and the precise shape take one place, the one last used
    // showing; resting the pointer on it slides out the three.
    assert.equal(await page.getByTestId('tool-stack-territory').getByTestId('tool-pen').count(), 1, 'the pen shows now');
    assert.equal(await page.getByTestId('tool-lasso').count(), 0, 'the brush is under it');
    await page.getByTestId('tool-stack-more-territory').click();
    await page.getByTestId('tool-flyout-territory').waitFor();
    assert.deepEqual((await page.getByTestId('tool-flyout-territory').locator('.tool-flyout-name').allTextContents()), ['Territory brush', 'Precise shape', 'Border pen']);
    await h.screenshot('tool-stack');
    await page.getByTestId('tool-polygon').click();
    assert.equal(await tool(), 'polygon');
    await page.getByTestId('tool-flyout-territory').waitFor({ state: 'detached' });
    assert.equal(await page.getByTestId('tool-stack-territory').getByTestId('tool-polygon').count(), 1, 'the precise shape shows now');
    await page.locator('.viewer-panel').hover();
    await page.keyboard.press('e');
    assert.equal(await tool(), 'erase');
    // Whichever tool, the map keeps its size and place.
    assert.deepEqual(await box('.viewer-panel'), map0);
    await h.screenshot('tool-strip');
    // The ground's tools are Map Studio's (D235): in History, T takes nothing in hand.
    await page.keyboard.press('t');
    assert.equal(await tool(), 'erase', 'no terrain tool in History');
    // A tool with many options (Map Studio's river brush, in a narrow window): its second line lies over the top of the
    // map, and the lists' tabs move down below it, never covered; its words of explanation keep to one line, whole on
    // hovering.
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: 1100, height: size.height });
    await page.getByTestId('studio-map').click();
    const mapT = await box('.viewer-panel');
    await page.keyboard.press('t');
    assert.equal(await tool(), 'sculpt');
    await page.getByTestId('sculpt-brush-river').click();
    // (The panels move down once the bar's new height has been measured, a moment after its options change: measured
    // when that has happened, or after a few seconds.)
    let bar = await box('[data-testid="options-bar"] .tool-options'), tabs = await box('[data-testid="dock-tab-maps"]');
    for (let i = 0; i < 30 && !(bar.height > 50 && tabs.y >= bar.y + bar.height - 1.5); i++) {
      await page.waitForTimeout(100);
      bar = await box('[data-testid="options-bar"] .tool-options');
      tabs = await box('[data-testid="dock-tab-maps"]');
    }
    assert.ok(bar.height > 50, `the options take a second line (${bar.height})`);
    assert.ok(tabs.y >= bar.y + bar.height - 1.5, `the lists' tabs start below the options (${tabs.y} against ${bar.y + bar.height})`);
    const map1 = await box('.viewer-panel');
    assert.deepEqual([map1.y, map1.height], [mapT.y, mapT.height], 'the map where it was, as high');
    // (mapstudio-19, D530: the brush's explanation in its hover hint, no line of its own.)
    assert.match((await page.locator('[data-testid="options-bar"] .sculpt-brushes').getAttribute('title')) ?? '', /Draw a river/, 'the explanation whole in its tooltip');
    await h.screenshot('tool-options-two-lines');
    await page.setViewportSize(size);
    // Back in History, its own tool in hand again (each studio keeps its own).
    await page.getByTestId('studio-history').click();
    assert.equal(await tool(), 'erase');
    // A star map has its own tools, and a key of a tool it has not does nothing.
    await page.keyboard.press('v');
    assert.equal(await tool(), 'select');
    // Typing in a field is typing, not choosing tools.
    await page.getByTestId('search').click();
    await page.keyboard.type('bp');
    assert.equal(await tool(), 'select');
    await page.getByTestId('search').fill('');
    await page.keyboard.press('Escape');
    // The list of shortcuts names the tools' keys.
    await page.getByTestId('menu-help').click();
    await page.getByTestId('command-shortcuts').click();
    assert.ok((await page.getByTestId('shortcuts-dialog').textContent())!.includes('Tools: History'));
    await page.getByTestId('shortcuts-dialog').getByRole('button', { name: 'Close' }).last().click();
  });

  await h.step('The lists, each a panel of its own: tabs of one group at first, one at a time; each with its own filter by name (D199, D234)', async () => {
    const heads = () => page.locator('.list-panel .section-head > span:first-child').evaluateAll((els) => els.map((e) => e.getAttribute('title') ?? e.textContent)); // (D530: Maps and Layers named by their tabs alone)
    const rows = (kind: string) => page.locator(`.list-panel [data-testid^="${kind}-row-"]`);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    // Every list open at once, each in a group of its own (as the steps before this one had them).
    assert.deepEqual(await heads(), ['Maps', 'Layers', 'Countries', 'People', 'Cities and others', 'Areas, lines and points']);
    // As at first (D674): five lists, tabs of one group, one at a time; the Cast is who and what is in the story, in parts that fold.
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    assert.deepEqual(await page.locator('[data-testid^="dock-stack-story"] .dock-tab-name').allTextContents(), ['Story', 'Cast', 'Maps', 'Shots', 'Notes']);
    await page.getByTestId('dock-tab-cast').click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ castBy: 'name' })); // (D684: by the date viewed at first where no country is in a group)
    assert.deepEqual(await page.locator('[data-testid^="list-fold-cast:"] .cut').allTextContents(), ['Countries', 'People', 'Cities and others', 'Areas, lines and points']);
    await page.getByTestId(`entity-row-${A}`).waitFor();
    await page.getByTestId('list-fold-cast:countries').click();
    assert.equal(await page.getByTestId(`entity-row-${A}`).count(), 0, 'folded');
    await page.getByTestId('list-fold-cast:countries').click();
    // The Maps list has the layers of the map viewed under it. (D501) A part can be a panel of its own: one click in the group's ≡ menu.
    await page.getByTestId('dock-tab-maps').click();
    assert.ok(await page.getByTestId('layer-row').count() >= 1);
    assert.equal(await page.locator('[data-testid^="list-filter-"]').count(), 0, 'no filter where there is no list of names');
    await h.screenshot('list-layers');
    await page.getByTestId('dock-menu-maps').click();
    await page.getByTestId('dock-menu-open-places').click();
    assert.deepEqual(await heads(), ['People', 'Cities and others']);
    await page.getByTestId('dock-menu-places').click();
    await page.getByTestId('dock-menu-open-countries').click();
    assert.deepEqual(await heads(), ['Countries']);
    // The filter: the names that hold every word typed, whatever the case; Esc clears it.
    await page.getByTestId('dock-tab-countries').click();
    const all = await rows('entity').count();
    await page.getByTestId('list-filter-countries').fill('testa KING');
    // (By their names: a row says how much land it holds as well, D675.)
    assert.deepEqual(await rows('entity').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.replace('entity-row-', ''))), [A]);
    await h.screenshot('list-filter');
    await page.getByTestId('list-filter-countries').press('Escape');
    assert.equal(await rows('entity').count(), all);
    // Each list its own filter, kept while the list is behind another tab.
    await page.getByTestId('dock-tab-story').click();
    await page.evaluate(() => (window as any).__mapmaker.store.set({ storyBy: 'date' }));
    const events = await rows('event').count();
    assert.ok(events >= 2, `events listed (${events})`);
    const first = (await rows('event').first().getAttribute('data-testid'))!.replace('event-row-', '');
    await page.getByTestId('list-filter-events').fill(first);
    assert.ok(await rows('event').count() < events || events === 1);
    await page.getByTestId(`event-row-${first}`).waitFor();
    await page.getByTestId('dock-tab-countries').click();
    assert.equal(await page.getByTestId('list-filter-countries').inputValue(), '', 'the countries\' own filter');
    await page.getByTestId('dock-tab-story').click();
    assert.equal(await page.getByTestId('list-filter-events').inputValue(), first);
    await page.getByTestId('list-filter-events').fill('');
    // Two lists side by side: the Story's tab dropped at the foot of the group, a group of its own under the others.
    const group = await page.locator('.list-panel').boundingBox();
    const tab = (await page.getByTestId('dock-tab-story').boundingBox())!;
    await page.mouse.move(tab.x + tab.width / 2, tab.y + tab.height / 2);
    await page.mouse.down();
    await page.mouse.move(tab.x + 30, tab.y + 40, { steps: 3 });
    await page.mouse.move(group!.x + group!.width / 2, group!.y + group!.height - 12, { steps: 8 });
    await page.mouse.up();
    await page.getByTestId('dock-tab-countries').click();
    assert.deepEqual(await page.locator('.list-panel').evaluateAll((els) => els.map((e) => e.getAttribute('data-list'))), ['countries', 'story']);
    await h.screenshot('lists-side-by-side');
    // (All lists again for the steps after this one.)
    await page.evaluate(() => { (window as any).__mapmaker.store.set({ castBy: null }); (window as any).__mapmaker.allLists(); });
  });

  await h.step('Properties in groups that fold and stay folded; a layer in Properties (D200)', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.getByTestId('tool-select').click();
    // A country: its properties in named groups.
    await page.getByTestId(`entity-row-${A}`).click();
    const groups = () => page.locator('.properties-panel .prop-head').allTextContents().then((t) => t.map((x) => x.replace(/^[▾▸]/, '').trim()));
    assert.deepEqual((await groups()).map((g) => g.replace(/ \(\d+\)$/, '')).filter((g) => g !== 'Named in' && g !== 'Shots it is seen in' /* (D678, D679: only where a text or a name has it, or a shot shows it) */), ['Territory', 'Its events', 'Where its land came from', 'Where its land went', 'Others in its events', 'Notes and pictures', 'Relationships', 'Names over time', 'Diary'] /* (D537, history-53: the main group straight under its name; D678, D680) */);
    await page.getByTestId('relations').waitFor();
    // Folded, a group stays folded for the next country too, and after loading the project again.
    await page.getByTestId('group-head-entity:relations').click();
    assert.equal(await page.getByTestId('relations').count(), 0);
    assert.equal(await page.getByTestId('group-head-entity:relations').getAttribute('aria-expanded'), 'false');
    await page.getByTestId(`entity-row-${B}`).click();
    await page.getByTestId('entity-panel').getByText(B).first().waitFor();
    assert.equal(await page.getByTestId('relations').count(), 0, 'still folded for another country');
    await h.screenshot('properties-groups');
    await page.getByTestId('group-head-entity:relations').click();
    await page.getByTestId('relations').waitFor();
    // An event's too.
    const ev = (await page.locator('.list-panel [data-testid^="event-row-"]').first().getAttribute('data-testid'))!;
    await page.getByTestId(ev).click();
    // (D520, history-84: on History "In presentations" comes folded, after the description.)
    assert.equal((await groups())[0], 'Event');
    assert.ok((await groups()).includes('In presentations'));
    assert.ok((await groups()).includes('Changes'));
    // A layer: clicking its name shows it in Properties, with what used to lie in the list under it.
    await page.locator('[data-testid="layer-row"]', { hasText: 'Political' }).locator('span').first().click();
    await page.getByTestId('layer-panel').waitFor();
    assert.deepEqual(await groups(), ['Layer', 'Coast']);
    assert.equal(await page.locator('.list-panel [data-testid="layer-fill"]').count(), 0, 'no longer in the list');
    await page.getByTestId('dock-tab-looks').click(); // (D537: Looks a tab beside Properties)
    await page.getByTestId('part-fill').click(); // (D7001: one part at a time, the one last used first)
    assert.equal(await page.getByTestId('looks-layer').getByTestId('layer-fill-solid').getAttribute('aria-pressed'), 'true', 'its looks in the Looks panel (D236)');
    await page.getByTestId('dock-tab-properties').click();
    assert.equal(await page.getByTestId('layer-name').inputValue(), 'Political');
    // Its name and whether it is shown are changed there (one undo each).
    await page.getByTestId('layer-visible').uncheck();
    await h.saved();
    assert.equal(await page.locator('[data-testid="layer-row"]', { hasText: 'Political' }).locator('input[type=checkbox]').isChecked(), false);
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await page.getByTestId('layer-visible').isChecked(), true);
    // Beside a value, a button puts it back to its default (D207): greyed while it is there already.
    await page.getByTestId('dock-tab-looks').click();
    await page.getByTestId('part-borders').click(); // (D7001: one part at a time)
    const width = page.getByTestId('layer-border-width'), widthReset = page.getByTestId('layer-border-width-reset');
    const before = await width.inputValue();
    await width.fill('3.5');
    await width.press('Enter');
    await h.saved();
    assert.equal(await widthReset.isDisabled(), false);
    await widthReset.click();
    await h.saved();
    assert.equal(await width.inputValue(), '1.4', 'the political layer\'s own border width');
    assert.equal(await widthReset.isDisabled(), true);
    await width.fill(before);
    await width.press('Enter');
    await h.saved();
    // A step of the arrow keys takes effect at once, while the box is still being typed in (D228).
    await width.focus();
    await width.press('ArrowUp');
    await h.saved();
    assert.ok(Number(await width.inputValue()) > Number(before), 'a step up');
    assert.equal(await widthReset.isDisabled(), false, 'saved without leaving the box');
    assert.ok(await width.evaluate((e) => e === document.activeElement), 'still in the box');
    await widthReset.click();
    await h.saved();
    // Pressed and dragged up, the number rises a step for every 4 pixels; down, it falls; it takes effect as it moves.
    const wb = (await width.boundingBox())!;
    await page.mouse.move(wb.x + 12, wb.y + wb.height / 2);
    await page.mouse.down();
    await page.mouse.move(wb.x + 12, wb.y + wb.height / 2 - 20, { steps: 5 });
    assert.equal(await width.inputValue(), '2.5', 'five steps of 0.25 up from 1.4 (the first to 1.5, as the box\'s arrows)');
    await page.waitForFunction(() => !(document.querySelector('[data-testid="layer-border-width-reset"]') as HTMLButtonElement).disabled);
    await page.mouse.move(wb.x + 12, wb.y + wb.height / 2 + 8, { steps: 5 });
    await page.mouse.up();
    await h.saved();
    assert.equal(await width.inputValue(), '1', 'two steps down from 1.4');
    assert.equal(await page.evaluate(() => document.body.classList.contains('number-scrubbing')), false);
    // Pressed without moving: the cursor is in the box to type, its number chosen.
    await width.click();
    assert.ok(await width.evaluate((e) => e === document.activeElement));
    await page.keyboard.type(before);
    assert.equal(await width.inputValue(), before, 'what was typed took the place of the number');
    await width.press('Enter');
    await h.saved();
    // While it is being typed in, a drag up still moves the number; the whole drag is one step to undo (D483).
    assert.ok(await width.evaluate((e) => e === document.activeElement), 'in the box');
    await page.mouse.move(wb.x + 12, wb.y + wb.height / 2);
    await page.mouse.down();
    await page.mouse.move(wb.x + 12, wb.y + wb.height / 2 - 12, { steps: 4 });
    await page.mouse.up();
    await h.saved();
    assert.equal(await width.inputValue(), String(scrubValue(Number(before), 3, { step: 0.25, min: 0 })), 'three steps up, in the box being typed in');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await width.inputValue(), before, 'one undo takes the whole drag back');
    // An arrow key held: a step for every repeat, the whole hold one step to undo (D483).
    await width.focus();
    for (let i = 0; i < 4; i++) await page.keyboard.down('ArrowUp');
    await page.keyboard.up('ArrowUp');
    await h.saved();
    assert.equal(await width.inputValue(), String(scrubValue(Number(before), 4, { step: 0.25, min: 0 })), 'four steps up');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await width.inputValue(), before, 'one undo takes the whole hold back');
    await h.screenshot('properties-layer');
    // The whole row chooses it (not only its name); a second click lets it go again.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.locator('[data-testid="layer-row"]', { hasText: 'Political' }).click({ position: { x: 200, y: 8 } });
    await page.locator('[data-testid="layer-row"].sel', { hasText: 'Political' }).waitFor();
    await page.locator('[data-testid="layer-row"]', { hasText: 'Political' }).click({ position: { x: 200, y: 8 } });
    await page.getByTestId('dock-tab-properties').click();
    await page.getByTestId('map-panel').waitFor();
    assert.equal(await page.locator('[data-testid="layer-row"].sel').count(), 0, 'no layer chosen');
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.get('layer', s.layerId)?.name; }), 'Political', 'still the layer drawn on (marked so only with a drawing tool, D538)');
    // A layer of points has only its name and whether it is shown.
    await page.locator('[data-testid="layer-row"]', { hasText: 'Battles' }).locator('span').first().click();
    assert.deepEqual(await groups(), ['Layer']);
    // Nothing selected (the map's row clicked): the map itself (D202); its setting-up is Map Studio's, a link leads there (D235).
    await page.getByTestId('map-row-Earth').click();
    await page.getByTestId('map-panel').waitFor();
    // (D482: the map's links, D441, are a group of their own; this list was left without it when they came.)
    // (D547, history-17: on History the map's groups wait folded under "About this map"; Getting started is one line once there is a country.)
    assert.deepEqual(await groups(), ['Border moves', 'About this map', 'Diary']); // (D9003 on: how this map's borders move)
    assert.equal(await page.getByTestId('map-setup').count(), 0);
    await page.getByTestId('map-setup-in-studio').click();
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.pageNow()), 'map');
    await page.getByTestId('map-row-Earth').click();
    await page.getByTestId('map-setup').waitFor();
    // (D547: the speed of the working view in Edit › Settings only; links further down in Map Studio, D548.)
    assert.deepEqual((await groups()).map((g) => g.replace(/:.*/, '')), ['This map', 'What the map shows', 'Sea level over time', 'Calendar', 'Diary']); // (no links while the project has one map, D547)
    await page.getByTestId('studio-history').click();
    // The map's settings in place (D209): folded at first; opened, the window's contents, without its frame.
    assert.equal(await page.getByTestId('settings-dialog-inline').count(), 0);
    // (D547, dialogs-24: the speed of the working view is in Edit › Settings only; "What is shown" opened in place
    // instead, under "About this map" on History, history-17.)
    await page.getByTestId('group-head-map:about').click();
    await page.getByTestId('group-head-map:show').click();
    await page.locator('[data-testid="group-map:show"] .prop-body > *').first().waitFor();
    assert.equal(await page.locator('.modal').count(), 0, 'not a window over the map');
    await h.screenshot('properties-map-speed');
    await page.getByTestId('group-head-map:show').click();
    assert.equal(await page.locator('[data-testid="group-map:show"] .prop-body').count(), 0);
    await page.getByTestId('group-head-map:about').click();
    assert.equal(await page.locator('.list-panel [data-testid="open-calendar"]').count(), 0);
    assert.equal(await page.getByTestId('map-panel').getByTestId('open-calendar').count(), 0, 'the calendar is set up in Map Studio');
    await h.screenshot('properties-map');
    await page.getByTestId('tool-select').click();
  });

  await h.step('The timeline: a row for each chapter, folded and opened; found, snapped, zoomed; an event dragged to another date (D201, D685)', async () => {
    const st = <T,>(f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`) as Promise<T>;
    await page.getByTestId('studio-timeline').click();
    await h.chooseMap('Earth');
    // (Nothing chosen: the page has the window's width, and the bar all its parts.)
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    await page.getByTestId('timeline-fit').click();
    // The head: play, the date viewed, where one is in the story, finding, zoom, a new event, and the rarer choices.
    // (D520, timeline-37: Compare is not on the Timeline page.)
    for (const id of ['history-play', 'current-date', 'timeline-path', 'timeline-fit', 'timeline-find', 'timeline-zoom-in', 'timeline-zoom-out', 'timeline-new', 'timeline-more'])
      assert.equal(await page.getByTestId('timeline-head').getByTestId(id).count(), 1, id);
    // Two events put in a chapter of their own: a row for it, the rest on "Other events".
    const names = await st<string[]>(`s.world.all('event').filter((e) => s.engine.lists(e) && !e.id.startsWith('evt_base')).sort((a, b) => a.start_day - b.start_day).map((e) => e.name)`);
    assert.ok(names.length >= 4, `events to lay out (${names.length})`);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ eventFilter: null }));
    const rows = page.getByTestId('timeline-tracks').locator('.tl-name'), before = await rows.count();
    // (D685) "+ Chapter" stands under the last row's name.
    await page.getByTestId('tl-new-chapter').click();
    await page.getByTestId('ask-input').fill('Track test');
    await page.getByTestId('ask-input').press('Enter');
    await h.saved();
    for (const n of names.slice(0, 2)) {
      await page.evaluate((n) => { const s = (window as any).__mapmaker.store; s.set({ selection: { kind: 'event', id: s.world.all('event').find((e: any) => e.name === n).id }, multi: null }); }, n);
      await page.getByTestId('event-group-add').click();
      await page.getByTestId('event-group-Track test').check();
      await h.saved();
    }
    await page.getByTestId('timeline-fit').click();
    const head = page.getByTestId('track-Track test');
    await head.waitFor();
    assert.match((await head.textContent())!, /Track test\s*2 events/);
    assert.ok(await rows.count() >= before, 'a row more, or as many (the two were the only ones of theirs)');
    type Bar = { ids: string[]; x0: number; x1: number };
    const laid = () => st<{ tracks: Array<{ id: string; y: number; height: number; line: number; look: string; folded: boolean; bars: Bar[] }>; top: number }>('(() => { const l = s.timelineLaid; return { tracks: l.tracks, top: l.top }; })()');
    const onTrack = (t: { bars: Bar[] }) => t.bars.reduce((n, b) => n + b.ids.length, 0);
    const gid = await st<string>(`s.world.all('event_group').find((g) => g.name === 'Track test').id`);
    let mine = (await laid()).tracks.find((t) => t.id === gid)!;
    assert.equal(onTrack(mine), 2, 'its two events lie on it');
    await h.screenshot('timeline-tracks');
    // Folded by its arrow (D524): its line alone, with its marks; opened again.
    await page.getByTestId('track-fold-Track test').click();
    mine = (await laid()).tracks.find((t) => t.id === gid)!;
    assert.ok(mine.folded && mine.height <= 30 && mine.bars.length === 2, JSON.stringify(mine));
    assert.equal(await head.getAttribute('aria-expanded'), 'false');
    await page.getByTestId('track-fold-Track test').click();
    mine = (await laid()).tracks.find((t) => t.id === gid)!;
    assert.equal(mine.folded, false);
    // Under the events: the strip of every change and branches, folded at first in the Timeline studio (D518), opened and folded again.
    assert.equal(await page.getByTestId('track-other').getAttribute('aria-expanded'), 'false');
    await page.getByTestId('track-other').click();
    assert.equal(await page.getByTestId('track-other').getAttribute('aria-expanded'), 'true');
    await h.screenshot('timeline-other-open');
    await page.getByTestId('track-other').click();
    assert.equal(await page.getByTestId('track-other').getAttribute('aria-expanded'), 'false');
    await page.getByTestId('track-other').click();
    // Zoom by the buttons (nothing chosen: the bar has the page's width), and back to the whole history.
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null, multi: null }));
    await page.getByTestId('timeline-fit').click();
    const span = () => st<number>('s.timeline.end - s.timeline.start');
    const whole = await span();
    await page.getByTestId('timeline-zoom-in').click();
    assert.ok(Math.abs((await span()) / whole - 1 / 1.6) < 0.01);
    await page.getByTestId('timeline-zoom-out').click();
    await page.getByTestId('timeline-zoom-out').click();
    assert.ok((await span()) > whole * 1.5);
    await page.getByTestId('timeline-fit').click();
    assert.ok(Math.abs((await span()) / whole - 1) < 0.01);
    // Finding and snapping are kept as they are set.
    await page.getByTestId('timeline-find').fill(names[0].slice(0, 5));
    assert.equal(await st<string>('s.timelineFind'), names[0].slice(0, 5));
    await page.getByTestId('timeline-find').press('Escape');
    assert.equal(await st<string>('s.timelineFind'), '');
    await page.getByTestId('timeline-more').click();
    assert.equal(await page.getByTestId('timeline-snap-menu').getAttribute('aria-checked'), 'true');
    await page.keyboard.press('Escape');
    // A click on an event's bar chooses it; dragged (Alt: without snapping), it moves to another date; undone, it is back.
    const canvas = (await page.getByTestId('timeline').boundingBox())!;
    const l = await laid();
    mine = l.tracks.find((t) => t.id === gid)!;
    const bar = mine.bars[0], id = bar.ids[0];
    const at: [number, number] = [canvas.x + bar.x0, canvas.y + l.top + mine.y + mine.line];
    await page.mouse.click(at[0], at[1]);
    assert.deepEqual(await st('s.selection'), { kind: 'event', id });
    // (The right column opens for it: the years step along where it would have covered the event's card, and with fewer
    // events in view the rows above may grow.)
    await page.getByTestId('event-panel').waitFor();
    await page.waitForTimeout(400);
    const now = await laid(), here = now.tracks.find((t) => t.id === gid)!;
    at[0] = canvas.x + here.bars[0].x0;
    at[1] = canvas.y + now.top + here.y + here.line;
    const startOf = () => st<number>(`s.world.get('event', ${JSON.stringify(id)}).start_day`);
    const day0 = await startOf();
    const yearsPerPx = whole / canvas.width;
    await page.keyboard.down('Alt');
    await page.mouse.move(at[0], at[1]);
    await page.mouse.down();
    await page.mouse.move(at[0] + 30, at[1], { steps: 5 });
    await page.mouse.move(at[0] + 60, at[1], { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up('Alt');
    await h.saved();
    const moved = ((await startOf()) - day0) / 365.2425;
    assert.ok(Math.abs(moved - 60 * yearsPerPx) <= Math.max(2 * yearsPerPx, 0.01), `moved by sixty pixels of time (${moved} years, ${60 * yearsPerPx} expected)`);
    await h.screenshot('timeline-event-dragged');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await startOf(), day0);
    // Right-click (D209): on a bar, the event's own menu; on empty time, a new event there.
    let l2 = await laid();
    mine = l2.tracks.find((t) => t.id === gid)!;
    const b2 = mine.bars[0];
    await page.mouse.click(canvas.x + b2.x0, canvas.y + l2.top + mine.y + mine.line, { button: 'right' });
    await page.getByTestId('context-menu').waitFor();
    assert.ok((await page.getByTestId('context-menu').textContent())!.includes('Go to its start'));
    await page.keyboard.press('Escape');
    await page.mouse.click(canvas.x + 4, canvas.y + l2.top + mine.y + mine.height - 3, { button: 'right' });
    await page.getByTestId('timeline-new-event').click();
    // (D686) Its boxes there; Esc leaves it.
    await page.getByTestId('timeline-new-name').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByTestId('event-boxes').count(), 0);
    // An event of another track dragged up or down onto the group's track joins the group. (All in view again, by the key:
    // the right column has narrowed the years, and the bar over them.)
    await page.keyboard.press('Home');
    await page.waitForTimeout(400);
    l2 = await laid();
    const other = l2.tracks.find((t) => t.id === '__ungrouped' && !t.folded && t.bars.some((b) => b.ids.length === 1))!;
    const ob = other.bars.find((b) => b.ids.length === 1)!;
    mine = l2.tracks.find((t) => t.id === gid)!;
    const from: [number, number] = [canvas.x + ob.x0, canvas.y + l2.top + other.y + other.line];
    await page.mouse.move(from[0], from[1]);
    await page.mouse.down();
    await page.mouse.move(from[0], canvas.y + l2.top + mine.y + mine.height / 2, { steps: 8 });
    await page.mouse.up();
    await h.saved();
    assert.ok((await st<string[]>(`s.world.all('event_group_member').filter((m) => m.group_id === ${JSON.stringify(gid)}).map((m) => m.event_id)`)).includes(ob.ids[0]), 'it joined the group');
    assert.equal(onTrack((await laid()).tracks.find((t) => t.id === gid)!), 3, 'now in its row');
    // A track's head: right-click to move it up or down among the tracks.
    const order = async () => (await laid()).tracks.map((t) => t.id).filter((id) => id !== '__ungrouped');
    if ((await order()).length > 1) {
      const o0 = await order();
      await page.getByTestId('track-Track test').click({ button: 'right' });
      const up = !(await page.getByTestId('track-move-up').isDisabled());
      await page.getByTestId(up ? 'track-move-up' : 'track-move-down').click();
      await h.saved();
      let o = await order();
      for (let i = 0; i < 20 && JSON.stringify(o) === JSON.stringify(o0); i++) { await page.waitForTimeout(100); o = await order(); }
      assert.notDeepEqual(o, o0, `moved ${up ? 'up' : 'down'}`);
      assert.equal(o.indexOf(gid), o0.indexOf(gid) + (up ? -1 : 1), 'one place along');
    }
    await h.screenshot('timeline-menus');
    // (The group made for this step is taken away again: one undo for each of what was done.)
    for (let i = 0; i < 12 && (await st<number>(`s.world.all('event_group').filter((g) => g.name === 'Track test').length`)) > 0; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await st<number>(`s.world.all('event_group').filter((g) => g.name === 'Track test').length`), 0);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Adding is typing (D686): an event written in one line with its date and a new chapter; the next one goes there too; several lines pasted; one changed where it stands; undone', async () => {
    const store = (f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const event = (name: string) => page.evaluate((name) => { const m = (window as any).__mapmaker, w = m.store.world, e = w.all('event').find((x: any) => x.name === name); if (!e) return null; const said = (d: number) => { const c = m.bench.gregorian.toCivil({ day: d, ms: 0 }); return [c.year, c.month, c.day].join('-'); }; return [said(e.start_day), e.end_day === null ? null : said(e.end_day), e.precision, w.all('event_group_member').filter((x: any) => x.event_id === e.id).map((x: any) => w.get('event_group', x.group_id).name).join()]; }, name);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('timeline').waitFor();
    // Written in the line under the rows (with no event yet, in the box that starts the story): what it was taken to mean
    // stands beside it, and Enter adds it, its new chapter with it.
    await page.locator('[data-testid="add-line"], [data-testid="start-line"]').click();
    await page.keyboard.type('The bridge falls, 2 May 2831 in The river war');
    assert.match((await page.getByTestId('add-said').innerText()).replace(/\s+/g, ' '), /^The bridge falls 2 May 2831 The river war new/);
    await page.keyboard.press('Enter');
    await h.saved();
    assert.deepEqual(await event('The bridge falls'), ['2831-5-2', null, 'day', 'The river war']);
    // (One step: undone at once, and done again.)
    const oneStep = async (was: number, what: string) => { const now = await steps(); await page.getByTestId('undo').click(); await h.saved(); assert.equal(await steps(), was, `${what}: one step`); await page.getByTestId('redo').click(); await h.saved(); assert.equal(await steps(), now); };
    await oneStep(before, 'the event and its chapter');
    await page.getByTestId('add-line').click();
    assert.equal(await page.getByTestId('add-line').inputValue(), '', 'the line waits for the next one');
    // The next one goes there too; a day without its year is in the year just written.
    await page.keyboard.type('The long march, 10 May to 3 June');
    await page.keyboard.press('Enter');
    await h.saved();
    assert.deepEqual(await event('The long march'), ['2831-5-10', '2831-6-3', 'day', 'The river war']);
    // Several lines pasted (a spreadsheet's columns) are several events, in one step.
    let at = await steps();
    await page.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'Name\tFrom\tTo\nThe parley\t2832\t\nThe march home\t1 June 2832\t9 June 2832'); document.querySelector('[data-testid=add-line]')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
    await h.saved();
    assert.deepEqual([await event('The parley'), await event('The march home')], [['2832-1-1', null, 'year', 'The river war'], ['2832-6-1', '2832-6-9', 'day', 'The river war']]);
    await oneStep(at, 'the lines pasted');
    // F2: its boxes where it stands; the name and the date changed are one step.
    const id = await store(`s.world.all('event').find((e) => e.name === 'The parley').id`) as string;
    await page.keyboard.press('Escape');
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'event', id }, multi: null }), id);
    await page.keyboard.press('F2');
    at = await steps();
    await page.getByTestId('timeline-new-name').fill('The truce');
    await page.keyboard.press('Tab');
    await page.keyboard.type('4 March 2832');
    await h.screenshot('timeline-event-in-place');
    await page.keyboard.press('Enter');
    await h.saved();
    assert.deepEqual(await event('The truce'), ['2832-3-4', null, 'day', 'The river war']);
    await oneStep(at, 'the name and the date');
    // Undone, the chapter with them.
    for (let i = 0; i < 4; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await store(`s.world.all('event_group').some((g) => g.name === 'The river war')`), false);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.getByTestId('studio-history').click();
  });

  await h.step('The story written like an outline (D689): lines one after another with Enter, parts with Tab, moved with the keys; events with no date yet, waiting in a strip under the story, one dragged onto its date, one given its date in its line; undone', async () => {
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const event = (name: string) => page.evaluate((name) => { const m = (window as any).__mapmaker, w = m.store.world, e = w.all('event').find((x: any) => x.name === name), c = e && e.start_day < 1e12 ? m.bench.gregorian.toCivil({ day: e.start_day, ms: 0 }) : null; return e ? { date: c && `${c.year}-${c.month}-${c.day}`, chapter: w.all('event_group_member').filter((x: any) => x.event_id === e.id).map((x: any) => w.get('event_group', x.group_id).name).join() } : null; }, name);
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    // A chapter to write in, made with its first event.
    await page.locator('[data-testid="add-line"], [data-testid="start-line"]').click();
    await page.keyboard.type('The river rises, 2 May 2831 in The flood years');
    await page.keyboard.press('Enter');
    await h.saved();
    await page.getByTestId('timeline-as-list').click();
    await page.getByTestId('line-The river rises').waitFor();
    // The lines of that chapter, each at its depth.
    const lines = () => page.evaluate(() => { const all = [...document.querySelectorAll<HTMLElement>('.tl-lines .tl-line')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top), at = all.findIndex((l) => l.classList.contains('head') && l.textContent!.includes('The flood years')), next = all.findIndex((l, i) => i > at && l.classList.contains('head')); return all.slice(at + 1, next < 0 ? undefined : next).filter((l) => !l.classList.contains('add') && !l.classList.contains('new')).map((l) => `${l.dataset.depth}:${l.querySelector('.tl-line-word')?.textContent}`); });
    // Enter: a line under the one chosen; each Enter after it makes the event and opens the next line.
    await page.getByTestId('line-The river rises').locator('[data-col="name"]').click();
    await page.keyboard.press('Enter');
    await page.getByTestId('list-write').waitFor();
    for (const name of ['The dykes break', 'The low town', 'The harbour']) { await page.keyboard.type(name); await page.keyboard.press('Enter'); await h.saved(); }
    assert.deepEqual(await lines(), ['0:The river rises', '0:The dykes break', '0:The low town', '0:The harbour']);
    assert.deepEqual(await event('The low town'), { date: null, chapter: 'The flood years' }, 'no date written: none yet');
    // Tab in the empty line: what comes is part of the one above; one with its date has it.
    await page.keyboard.press('Tab');
    await page.keyboard.type('The ships are lost, 9 June 2831');
    assert.match(await page.getByTestId('list-write-said').innerText(), /9 June 2831/);
    await page.keyboard.press('Enter'); await h.saved();
    await page.keyboard.press('Escape');
    assert.deepEqual(await event('The ships are lost'), { date: '2831-6-9', chapter: 'The flood years' });
    assert.ok((await lines()).includes('1:The ships are lost'), 'part of the harbour');
    // Chosen, and put with the keys: into the one above, out again, past the one before it.
    await page.getByTestId('line-The low town').locator('[data-col="name"]').click();
    await page.keyboard.press('Tab'); await h.saved();
    assert.deepEqual((await lines()).slice(1, 3), ['0:The dykes break', '1:The low town']);
    await page.keyboard.press('Shift+Tab'); await h.saved();
    assert.deepEqual((await lines()).slice(1, 3), ['0:The dykes break', '0:The low town']);
    await page.keyboard.press('Alt+ArrowUp'); await h.saved();
    assert.deepEqual((await lines()).slice(1, 3), ['0:The low town', '0:The dykes break']);
    // Ctrl+Enter: its date, typed in its line.
    await page.keyboard.press('Control+Enter');
    await page.getByTestId('list-edit-when').fill('1 June 2831');
    await page.getByTestId('list-edit-when').press('Enter'); await h.saved();
    assert.equal((await event('The low town'))!.date, '2831-6-1');
    await h.screenshot('timeline-written-outline');
    // As the story: those with no date wait in a strip under it; one dragged up onto the years has the date there.
    await page.getByTestId('timeline-as-story').click();
    await page.getByTestId('timeline-tray').waitFor();
    const chip = (await page.getByTestId('tl-chip-The dykes break').boundingBox())!, rows = (await page.getByTestId('timeline').boundingBox())!;
    await page.mouse.move(chip.x + 20, chip.y + 10); await page.mouse.down();
    await page.mouse.move(rows.x + rows.width / 3, rows.y + 40, { steps: 6 });
    await h.screenshot('timeline-strip-no-date');
    await page.mouse.up(); await h.saved();
    assert.ok((await event('The dykes break'))!.date, 'dragged onto a date');
    assert.equal((await event('The dykes break'))!.chapter, 'The flood years', 'in its own chapter still');
    assert.equal(await page.getByTestId('tl-chip-The dykes break').count(), 0);
    // Undone, the chapter with them.
    for (let i = 0; i < 16 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await event('The harbour'), null);
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.store.set({ selection: null, multi: null }); });
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The List by type, narrowed, and several changed at once (D690): three events given a type and a status together, the lines under their types with totals, only some of them with new ones made to fit, kept as a list; who takes part typed in its cell; undone', async () => {
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const event = (name: string) => page.evaluate((name) => { const w = (window as any).__mapmaker.store.world, e = w.all('event').find((x: any) => x.name === name); return e ? { type: w.get('event_type', e.type_id).name, status: w.get('meta', `status:event:${e.id}`)?.value ?? null, chapter: w.all('event_group_member').filter((x: any) => x.event_id === e.id).map((x: any) => w.get('event_group', x.group_id).name).join() } : null; }, name);
    const lines = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.tl-lines .tl-line:not(.head):not(.add):not(.new)')].map((l) => l.dataset.testid!.slice(5)));
    const name = (n: string) => page.getByTestId(`line-${n}`).locator('[data-col="name"]');
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    for (const one of ['The first alarm, 2 May 2831 in The long alarm', 'The bells, 4 May 2831 in The long alarm', 'The gates shut, 9 May 2831 in The long alarm', 'The watch stands down, 1 June 2831 in The long alarm']) {
      await page.locator('[data-testid="add-line"], [data-testid="start-line"]').click();
      await page.keyboard.type(one); await page.keyboard.press('Enter'); await h.saved();
      await page.keyboard.press('Escape');
    }
    await page.getByTestId('timeline-as-list').click();
    // Three of them chosen: the right column changes all three, a step each.
    await name('The first alarm').click(); await name('The gates shut').click({ modifiers: ['Shift'] });
    assert.match(await page.getByTestId('many-chosen').innerText(), /3 events/);
    const was = await steps();
    await page.getByTestId('many-type').selectOption({ label: 'War' }); await h.saved();
    await page.getByTestId('many-status-check').click(); await h.saved();
    assert.equal(await steps(), was + 2, 'a step for the type, a step for the status');
    assert.deepEqual(await event('The bells'), { type: 'War', status: 'check', chapter: 'The long alarm' });
    await h.screenshot('timeline-list-many');
    // Under their types, each with its total.
    await page.getByTestId('list-grouped').click(); await page.getByTestId('list-group-type').click();
    assert.match(await page.getByTestId('list-chapter-War').innerText(), /War\s+2831[\s\S]*of \d+ drawn/);
    // Only those to check: a new one written among them is to check as well, and of its heading's type.
    await page.getByTestId('list-filter').click(); await page.getByTestId('list-ask-status').click(); await page.getByTestId('find-status-To check').click();
    assert.deepEqual(await lines(), ['The first alarm', 'The bells', 'The gates shut']);
    await name('The bells').click(); await page.keyboard.press('Enter');
    await page.getByTestId('list-write').fill('The runners, 6 May 2831'); await page.keyboard.press('Enter'); await h.saved(); await page.keyboard.press('Escape');
    assert.deepEqual(await event('The runners'), { type: 'War', status: 'check', chapter: 'The long alarm' });
    assert.match(await page.getByTestId('list-asked-count').innerText(), /^4 of /);
    // Kept as a list in one click, its name typed over; there again from the same link.
    await page.getByTestId('list-asked-keep').click();
    await page.getByTestId('list-asked-name').fill('Look at these'); await page.getByTestId('list-asked-name').press('Enter'); await h.saved();
    await h.screenshot('timeline-list-narrowed');
    await page.getByTestId('list-asked-all').click();
    assert.ok((await lines()).includes('The watch stands down'), 'everything again');
    await page.getByTestId('list-filter').click(); await page.getByTestId('list-ask-list-Look at these').click();
    assert.equal((await lines()).length, 4);
    await page.getByTestId('list-asked-all').click();
    // Who takes part, typed in its cell.
    await page.getByTestId('list-columns').click(); await page.getByTestId('list-column-who').click();
    if (await page.locator('.context-menu').count()) await page.keyboard.press('Escape');
    await page.getByTestId('line-The bells').locator('[data-col="who"]').dblclick();
    await page.getByTestId('list-edit-who').getByRole('textbox').fill('The bell ringers'); await page.keyboard.press('Enter'); await h.saved();
    await page.keyboard.press('Escape');
    assert.match(await page.getByTestId('line-The bells').locator('[data-col="who"]').innerText(), /The bell ringers/);
    // As it was: the columns, by chapter, and every step undone.
    await page.getByTestId('list-columns').click(); await page.getByTestId('list-column-who').click();
    if (await page.locator('.context-menu').count()) await page.keyboard.press('Escape');
    await page.getByTestId('list-grouped').click(); await page.getByTestId('list-group-chapter').click();
    for (let i = 0; i < 24 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await event('The bells'), null);
    await page.getByTestId('timeline-as-story').click();
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.store.set({ selection: null, multi: null }); });
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('Periods (D687): a stretch of time drawn along the top, named and coloured; on History\'s timeline and beside the date too; its end pulled, its page, deleted and undone', async () => {
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const kept = () => page.evaluate(() => { const m = (window as any).__mapmaker; return m.store.world.all('meta').filter((r: any) => r.key.startsWith('period:')).map((r: any) => { const p = JSON.parse(r.value), said = ([d]: number[]) => { const c = m.bench.gregorian.toCivil({ day: d, ms: 0 }); return `${c.year}-${c.month}-${c.day}`; }; return [p.name, said(p.start), said(p.end), p.color, p.ends ?? 'none', p.behind ?? 'none']; }); });
    /** Where a year lies along a timeline's top, on the window. */
    const place = (testId: string, year: number) => page.evaluate(([testId, year]) => { const s = (window as any).__mapmaker.store, r = document.querySelector(`[data-testid="${testId}"]`)!.getBoundingClientRect(), { start, end } = s.timeline; return [r.x + (((year as number) - start) / (end - start)) * r.width, r.y + 10]; }, [testId, year] as const) as Promise<[number, number]>;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('timeline-periods').waitFor();
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.set({ selection: null, multi: null, timeline: { start: 2826, end: 2846 } }); });
    // Drawn from one year to another; the box beside it names it, and gives it lines at its ends and a colour behind the events.
    const draw = async (from: number, to: number) => { const a = await place('timeline-periods', from), b = await place('timeline-periods', to); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 8 }); await page.mouse.up(); };
    await draw(2830, 2840);
    await page.getByTestId('period-box').waitFor();
    await page.keyboard.type('World War 3');
    await page.getByTestId('period-ends-dashed').click();
    await page.getByTestId('period-behind-light').click();
    await h.screenshot('period-box');
    await page.keyboard.press('Enter');
    await h.saved();
    assert.deepEqual(await kept(), [['World War 3', '2830-1-1', '2840-1-1', '#e5484d', 'dashed', 'light']]);
    await page.getByTestId('undo').click(); await h.saved();
    assert.deepEqual([await kept(), await steps()], [[], before], 'drawn, named and coloured in one step');
    await page.getByTestId('redo').click(); await h.saved();
    assert.equal((await kept()).length, 1);
    // Its end pulled by two years.
    await draw(2840, 2842);
    await h.saved();
    assert.equal((await kept())[0][2], '2842-1-1');
    // Beside the date while the date is in it; a click there opens its page.
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.store.setTime(m.bench.gregorian.fromCivil({ year: 2835, month: 6, day: 1 })); });
    assert.equal((await page.getByTestId('period-here').first().innerText()).trim(), 'World War 3');
    await h.screenshot('periods-timeline');
    await page.getByTestId('period-here').first().click();
    await page.getByTestId('period-panel').waitFor();
    // On History's timeline as well.
    await page.getByTestId('studio-history').click();
    await page.getByTestId('menu-window').click();
    await page.getByTestId('command-original-layout').click();
    await page.getByTestId('history-time').waitFor();
    await page.evaluate(() => { (window as any).__mapmaker.store.set({ timeline: { start: 2826, end: 2846 } }); });
    await page.getByTestId('ht-periods').waitFor();
    await h.screenshot('periods-history');
    // Deleted by its menu there; undone, all of it.
    await page.mouse.click(...(await place('ht-periods', 2834)), { button: 'right' });
    await page.getByTestId('period-delete').click();
    await h.saved();
    assert.deepEqual(await kept(), []);
    for (let i = 0; i < 3; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await page.getByTestId('ht-periods').count(), 0, 'no period: no line for them');
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('The story line (D691, D10000) on the Timeline page: as a line and as rows, a row for each chapter under the user\'s own periods; an event dragged into another row; fixed, all of it smaller and larger as one sheet; in the list under the Story; saved as a drawing; undone', async () => {
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const chapter = (name: string) => page.evaluate((name) => { const w = (window as any).__mapmaker.store.world, e = w.all('event').find((x: any) => x.name === name); return w.all('event_group_member').filter((x: any) => x.event_id === e.id).map((x: any) => w.get('event_group', x.group_id).name).join(', ') as string; }, name);
    /** Where an event, or the middle of a chapter's row, stands on the chart, on the window. */
    const at = (what: string) => page.evaluate((what) => {
      const s = (window as any).__mapmaker.store, w = s.world, l = s.storyLaid, r = document.querySelector('[data-testid="story-line"]')!.getBoundingClientRect();
      const e = w.all('event').find((x: any) => x.name === what), g = w.all('event_group').find((x: any) => x.name === what);
      const stop = e && l.stops.find((x: any) => x.id === e.id), row = g && l.lines.find((x: any) => x.id === g.id);
      return stop ? [r.left + stop.x0 - l.ox, r.top + stop.y - l.oy] : [r.left + r.width * 0.7, r.top + (row.top + row.bottom) / 2 - l.oy];
    }, what) as Promise<[number, number]>;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const before = await steps();
    await page.getByTestId('studio-timeline').click();
    await page.getByTestId('layout-menu').click(); await page.getByTestId('reset-workspace').click();
    for (const one of ['The dam breaks, 3 March 2861 in The flood', 'The long rain, 2861 to 2864 in The flood', 'The new harbour, 7 May 2866 in The rebuilding', 'The bridge opens, 1 June 2869 in The rebuilding']) {
      await page.locator('[data-testid="add-line"], [data-testid="start-line"]').click();
      await page.keyboard.type(one); await page.keyboard.press('Enter'); await h.saved();
      await page.keyboard.press('Escape');
    }
    await page.evaluate(() => { const m = (window as any).__mapmaker, g = m.bench.gregorian, day = (y: number) => g.fromCivil({ year: y, month: 1, day: 1 }); m.store.set({ selection: null, multi: null, timeline: { start: 2858, end: 2872 } }); m.store.setTime(day(2861)); });
    const px = (year: number) => page.evaluate((year) => { const s = (window as any).__mapmaker.store, r = document.querySelector('[data-testid="timeline-periods"]')!.getBoundingClientRect(), { start, end } = s.timeline; return [r.x + ((year - start) / (end - start)) * r.width, r.y + 10]; }, year) as Promise<[number, number]>;
    const from = await px(2861), to = await px(2865);
    await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 8 }); await page.mouse.up();
    await page.getByTestId('period-box').waitFor();
    await page.keyboard.type('The wet years'); await page.keyboard.press('Enter'); await h.saved();
    // The page's third view: the story as a line at first, then a timeline ready made, the periods over it.
    await page.getByTestId('timeline-as-line').click();
    await page.getByTestId('story-line').waitFor();
    assert.equal(await page.getByTestId('sl-years').count(), 0, 'a story line has no years over it');
    await page.getByTestId('chart-which').click(); await page.getByTestId('chart-ready').click(); await page.getByTestId('chart-ready-timeline').click(); await h.saved();
    await page.getByTestId('sl-years').waitFor();
    await page.getByTestId('sl-row-name-The flood').waitFor(); await page.getByTestId('sl-row-name-The rebuilding').waitFor();
    assert.match(await page.getByTestId('sl-section-The wet years').textContent() ?? '', /The wet years/);
    assert.match(await page.getByTestId('sl-stop-The new harbour').textContent() ?? '', /The new harbour\s*7 May 2866/);
    // One undo turns it into a story line and back again; the switch does the same.
    await page.getByTestId('sd-kind-story').click(); await h.saved();
    assert.equal(await page.getByTestId('sl-years').count(), 0);
    await page.getByTestId('undo').click(); await h.saved();
    await page.getByTestId('sl-years').waitFor();
    // Closer in, the right button moves along it and leaves no menu behind; a right click opens one.
    const room = (await page.getByTestId('story-line').boundingBox())!, stands = () => page.evaluate(() => (window as any).__mapmaker.store.storyLaid.ox as number);
    await page.mouse.move(room.x + 600, room.y + room.height - 40);
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(80); }
    const from0 = await stands(), menus = page.locator('.context-menu');
    await page.mouse.move(room.x + 700, room.y + room.height - 40); await page.mouse.down({ button: 'right' }); await page.mouse.move(room.x + 600, room.y + room.height - 40, { steps: 5 }); await page.mouse.up({ button: 'right' });
    assert.ok(Math.abs((await stands()) - from0 - 100) < 2, 'moved along with the hand');
    assert.equal(await menus.count(), 0, 'no menu after moving');
    await page.mouse.click(room.x + 600, room.y + room.height - 40, { button: 'right' });
    await menus.first().waitFor(); await page.keyboard.press('Escape');
    await page.evaluate(() => { const s = (window as any).__mapmaker.store, to = s.storyLaid.whole(false); s.set({ story: { step: to.step, scale: to.scale } }); window.dispatchEvent(new Event('mapmaker:story-home')); });
    await page.waitForTimeout(200);
    // An event taken into another row is of that chapter; its date stays, dragged straight down.
    const [x, y] = await at('The dam breaks'), [, down] = await at('The rebuilding');
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 12, { steps: 3 }); await page.mouse.move(x, down, { steps: 6 }); await page.mouse.up(); await h.saved();
    assert.equal(await chapter('The dam breaks'), 'The rebuilding');
    await h.screenshot('charts-timeline');
    // Fixed: zoomed out, every event stays where it is on the sheet, none gathered, and all of it is seen smaller; adapting again, as before.
    await page.getByTestId('story-seen-fixed').click();
    const sheet = () => page.evaluate(() => { const l = (window as any).__mapmaker.store.storyLaid; return { scale: l.scale as number, stops: JSON.stringify(l.stops.map((x: any) => [x.id, x.kind, x.x0, x.y])) }; });
    const near = await sheet();
    await page.mouse.move(room.x + 600, room.y + 200);
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(80); }
    const far = await sheet();
    assert.ok(far.scale < near.scale * 0.6, `smaller: ${near.scale} to ${far.scale}`);
    assert.equal(far.stops, near.stops, 'nothing moved on the sheet');
    await page.getByTestId('story-seen-adapts').click();
    // In the list under the Story; saved as a drawing.
    await page.evaluate(() => (window as any).__mapmaker.store.openList('story'));
    assert.match(await page.getByTestId('chart-row-Timeline').innerText(), /Timeline by chapter/);
    await page.getByTestId('sd-export').click(); await page.getByTestId('sd-export-svg').click();
    await page.locator('.toast', { hasText: 'Timeline.svg' }).waitFor({ timeout: 30000 });
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await page.getByTestId('timeline-as-story').click();
    await page.getByTestId('studio-history').click();
    await page.evaluate(() => (window as any).__mapmaker.allLists());
  });

  await h.step('An event renames a country: from the event\'s start it is called so; one undo (D204)', async () => {
    const st = <T,>(f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`) as Promise<T>;
    await page.getByTestId('studio-timeline').click();
    await h.chooseMap('Earth');
    const ev = await st<{ id: string; name: string; day: number }>(`(() => { const e = s.world.all('event').filter((e) => s.engine.lists(e) && !e.id.startsWith('evt_base')).sort((a, b) => a.start_day - b.start_day)[0]; return { id: e.id, name: e.name, day: e.start_day }; })()`);
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'event', id }, multi: null }), ev.id);
    const testa = await st<string>(`s.world.all('entity').find((e) => e.name === ${JSON.stringify(A)}).id`);
    // (D518, timeline-87) On the Timeline page an event's Changes come folded.
    const changesHead = page.getByTestId('group-head-event:changes-tl');
    if ((await changesHead.count()) && (await changesHead.getAttribute('aria-expanded')) !== 'true') await changesHead.click();
    await page.getByTestId('event-add-rename').click(); // (D548: the form opens from "+ Renaming")
    await page.getByTestId('rename-event-who').selectOption({ label: A });
    assert.equal(await page.getByTestId('rename-event-name').inputValue(), A, 'starts from its name then');
    await page.getByTestId('rename-event-name').fill('Testan Empire');
    await page.getByTestId('rename-event-add').click();
    await h.saved();
    const at = (d: number) => st<string>(`s.engine.nameAt(${JSON.stringify(testa)}, { day: ${d}, ms: 0 })`);
    assert.equal(await at(ev.day + 1), 'Testan Empire', 'called so from the event on');
    assert.notEqual(await at(ev.day - 1), 'Testan Empire', 'not before it');
    assert.match((await page.getByTestId('event-panel').textContent())!, /Kingdom of Testa is called Testan Empire/, 'one of the event\'s changes');
    await h.screenshot('rename-in-event');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.notEqual(await at(ev.day + 1), 'Testan Empire');
    await page.getByTestId('studio-history').click();
  });

  await h.step('Present: the shot\'s settings in tabs; the shots as clips one after another under the preview (D212)', async () => {
    const st = <T,>(f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`) as Promise<T>;
    await h.goto('shots');
    const before = await st<number>(`s.world.all('sequence').length`);
    await page.getByTestId('new-shot').click();
    await h.saved();
    await page.getByTestId('new-shot').click();
    await h.saved();
    await page.getByTestId('shot-editor').waitFor();
    const titles = async () => (await page.locator('.shot-panel > details.settings-group > summary').allTextContents()).map((t) => t.trim());
    // (D527) In the order of the work; the name above the tabs; the file's settings last (and on the Export page).
    const every = ['Timing', 'Camera', 'Map look', 'Transitions', 'Text', 'Current events box', 'Sound', 'Output quality', 'Export'];
    await page.getByTestId('shot-tab-all').click();
    assert.deepEqual(await titles(), every, 'All: every group');
    const tabs: Record<string, string[]> = { camera: ['Timing', 'Camera'], look: ['Map look', 'Transitions'], graphics: ['Text', 'Current events box'], sound: ['Sound'] };
    for (const [id, groups] of Object.entries(tabs)) {
      await page.getByTestId(`shot-tab-${id}`).click();
      assert.equal(await page.getByTestId(`shot-tab-${id}`).getAttribute('aria-selected'), 'true');
      assert.deepEqual(await titles(), groups, id);
    }
    await page.getByTestId('shot-tab-look').click();
    await h.screenshot('shot-tab-look');
    await page.getByTestId('shot-tab-all').click();
    assert.deepEqual(await titles(), every);
    // The Export page: no tabs, only what exporting needs.
    await h.goto('export');
    assert.equal(await page.getByTestId('shot-tabs').count(), 0);
    assert.deepEqual(await titles(), ['Output quality', 'Export']);
    await h.goto('shots');
    // The shots as clips: the one chosen is the last made; a click on another chooses it; on the one chosen, a click goes to that frame.
    const clips = page.getByTestId('shot-clip');
    assert.equal(await clips.count(), before + 2);
    const ids = await clips.evaluateAll((els) => els.map((e) => e.getAttribute('data-shot')));
    assert.equal(await st<string>('s.shotId'), ids[ids.length - 1]);
    await clips.nth(ids.length - 2).click();
    assert.equal(await st<string>('s.shotId'), ids[ids.length - 2]);
    assert.match((await clips.nth(ids.length - 2).getAttribute('class')) ?? '', /\bon\b/);
    const box = (await clips.nth(ids.length - 2).boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2);
    const frames = await st<number>(`JSON.parse(s.world.get('sequence', s.shotId).settings).frames`);
    const f = await st<number>('s.shotFrame');
    assert.ok(Math.abs(f - 0.75 * (frames - 1)) <= 1.5, `frame ${f} of ${frames}`);
    assert.equal(await page.getByTestId('frame-slider').inputValue(), String(f), 'the slider shows it too');
    await h.screenshot('shot-clips');
    // (The two shots taken away again.)
    for (let i = 0; i < 2; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await st<number>(`s.world.all('sequence').length`), before);
    await page.getByTestId('studio-history').click();
  });

  await h.step('Cities as maps online show them (D219): seen whole only the capitals and the largest, more as the map is closed in on; larger and bolder for bigger ones; their look changed, all shown again; undone', async () => {
    const st = <T,>(f: string) => page.evaluate(`(() => { const s = window.__mapmaker.store; return ${f}; })()`) as Promise<T>;
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    // Every one of today's cities of Turkey (any share of its people).
    // (D530, mapstudio-93) In the History menu now.
    await page.getByTestId('menu-history').click();
    await page.getByTestId('command-add-cities').click();
    await page.getByTestId('add-cities').waitFor();
    await page.getByTestId('cities-scope-chosen').check();
    await page.getByTestId('cities-country-search').fill('Turkey');
    await page.getByTestId('cities-country-Turkey').check();
    await page.getByTestId('add-cities-filter-share').fill('0');
    await page.getByTestId('add-cities-filter-share').dispatchEvent('pointerup');
    await page.waitForFunction(() => /^\s*(\d{2,})/.test(document.querySelector('[data-testid=cities-count]')?.textContent ?? ''));
    await page.getByTestId('add-cities-go').click();
    await page.getByTestId('add-cities').waitFor({ state: 'detached', timeout: 30000 });
    await h.saved();
    type City = { name: string; size?: number; weight?: number; named: boolean };
    const shown = async (lon: number, lat: number, zoom: number) => {
      await page.evaluate(([lon, lat, zoom]) => (window as any).__mapmaker.store.setCamera({ lon, lat, zoom, rotation: 0, projection: 'mercator' }), [lon, lat, zoom] as const);
      await page.waitForTimeout(700);
      return (await page.evaluate(() => (window as any).__mapmaker.store.renderer.lastCities.filter((c: any) => c.lon > 25 && c.lon < 45 && c.lat > 35 && c.lat < 43))) as City[];
    };
    // Seen whole, no cities at all (D229); a little closer, the capital and the largest; closer still, more.
    assert.equal((await shown(35, 39, 0.6)).length, 0, 'seen whole, no cities');
    const far = await shown(35, 39, 1.4), near = await shown(35, 39, 3.2);
    const farNames = far.map((c) => c.name);
    assert.ok(farNames.includes('Ankara') && farNames.includes('Istanbul'), `seen far out, the capital and the largest (${farNames.join(', ')})`);
    assert.ok(near.length >= far.length + 10, `more as the map is closed in on (${far.length} then ${near.length})`);
    const ankara = near.find((c) => c.name === 'Ankara')!, small = [...near].sort((a, b) => (a.size ?? 0) - (b.size ?? 0))[0];
    assert.ok((ankara.size ?? 0) > (small.size ?? 0) && (ankara.weight ?? 0) > (small.weight ?? 0), `larger and bolder for the capital (${ankara.size}/${ankara.weight} against ${small.name} ${small.size}/${small.weight})`);
    await h.screenshot('cities-close');
    await shown(35, 39, 1.4);
    await h.screenshot('cities-far');
    // Their look: every city whatever the scale, names a third larger; back as maps online.
    await page.getByTestId('menu-history').click();
    await page.getByTestId('command-label-style').click();
    await page.getByTestId('city-style').scrollIntoViewIfNeeded();
    await h.screenshot('city-style');
    await page.getByTestId('city-fade').uncheck();
    await h.saved();
    const all = await shown(35, 39, 0.6);
    assert.ok(all.length >= near.length, `all of them seen whole (${all.length})`);
    assert.equal(await st<boolean>(`JSON.parse(s.world.get('meta', 'city_style').value).fade`), false);
    await page.getByTestId('city-dot-style').selectOption('square');
    await h.saved();
    await page.getByTestId('city-style-reset').click();
    await h.saved();
    assert.equal(await st<boolean>(`JSON.parse(s.world.get('meta', 'city_style').value).fade`), true, 'as maps online again');
    await page.getByTestId('label-style-dialog').getByRole('button', { name: 'Done' }).click();
    // (Undone: the look, then the cities.)
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 0, lat: 20, zoom: 0, rotation: 0, projection: 'equirectangular' }));
  });

  await h.step('Rivers drawn as guidance (D220): with the pen and the brush, their water shown above the sea, tributaries from the heights; chosen, a point moved, settings changed, taken away; undone', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    // (D530: the Terrain tool turns the Terrain view on: on before the first picture, so that the river is all that changes.)
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.chooseView('terrain'); s.setCamera({ lon: 37, lat: 37.8, zoom: 3.4, rotation: 0, projection: 'equirectangular' }); });
    await page.waitForTimeout(400);
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    type Stamp = { id: string; tool: string; path: Array<[number, number]>; river?: { drawn: string; tributaries: number; follow: boolean }; rev?: number };
    const rivers = async () => (await page.evaluate(() => { const s = (window as any).__mapmaker.store; return (JSON.parse(s.world.get('map_space', s.spaceId).settings).sculpt ?? []).filter((x: any) => x.tool === 'river'); })) as Stamp[];
    type Shape = { id: string; course: Array<[number, number]>; widths: number[]; branches: Array<{ line: Array<[number, number]> }> };
    const shapes = async () => (await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, space = s.world.get('map_space', s.spaceId), g = s.terrainOf(space);
      return m.bench.sculpted(g.grid, g.key, JSON.parse(space.settings).sculpt ?? [], space.radius_m / 1000).rivers;
    })) as Shape[];
    // The map as it is before any river, close in and from far away (D226: a river adds its water and changes nothing else).
    const cam0 = await page.evaluate(() => ({ ...(window as any).__mapmaker.store.camera }));
    const views = [cam0, { ...cam0, zoom: cam0.zoom - 1.5 }, { ...cam0, zoom: cam0.zoom - 3 }];
    const picture = async (slot: string) => {
      await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
      for (let v = 0; v < views.length; v++) {
        await page.evaluate((c) => (window as any).__mapmaker.store.setCamera(c), views[v]);
        await page.waitForTimeout(900);
        await page.evaluate(([name, k]) => { const c = document.querySelector('canvas.map-canvas') as HTMLCanvasElement; ((window as any).__riverShots ??= {})[`${name}${k}`] = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; }, [slot, v] as const);
      }
      await page.evaluate((c) => (window as any).__mapmaker.store.setCamera(c), cam0);
      await page.waitForTimeout(400);
    };
    await picture('before');
    // (The terrain tools are Map Studio's, D235; the pictures before and after are both taken in History, the map the same size.)
    await page.getByTestId('studio-map').click();
    await page.getByTestId('tool-sculpt').click();
    await page.getByTestId('sculpt-brush-river').click();
    assert.equal(await page.getByTestId('sculpt-size').count() + await page.getByTestId('sculpt-strength').count(), 0, 'a river has no valley to size or cut');
    // With the pen: its points clicked from its source in the highlands to its mouth in the Mediterranean; Enter makes it.
    await page.getByTestId('river-draw-pen').click();
    const penPts: Array<[number, number]> = [[39.0, 39.3], [37.5, 38.3], [36.4, 37.4], [35.4, 36.9], [35.2, 36.3]];
    for (const ll of penPts) { const q = await h.toPage(ll); await page.mouse.click(q[0], q[1]); }
    assert.equal((await page.getByTestId('river-draft-count').textContent())?.trim(), '5 points');
    await page.keyboard.press('Enter');
    await h.saved();
    let all = await rivers();
    assert.equal(all.length, 1);
    assert.equal(all[0].path.length, 5, 'kept as its five points');
    assert.equal(all[0].river?.drawn, 'pen');
    await page.getByTestId('river-panel').waitFor();
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 30000 });
    // Worked out: from its source to the coast, with tributaries; its water drawn on the land, above the sea.
    let made = (await shapes()).find((r) => r.id === all[0].id)!;
    assert.ok(made.course.length > 20 && made.branches.length >= 1, `a course and tributaries (${made.course.length} points, ${made.branches.length} tributaries)`);
    const mouth = made.course[made.course.length - 1];
    assert.ok(mouth[1] > 36.2 && mouth[1] < 37.2, `its mouth at the coast (${mouth})`);
    const mid = made.course[Math.floor(made.course.length / 2)];
    const ground = await page.evaluate(([lon, lat]) => { const m = (window as any).__mapmaker, s = m.store, g = s.terrainOf(s.world.get('map_space', s.spaceId)); return m.bench.heightAt(g.grid, lon, lat); }, mid);
    assert.ok(ground > 200, `its middle well above the sea (${Math.round(ground)} m)`);
    await page.waitForTimeout(500);
    const q = await h.toPage(mid);
    const water = await page.evaluate(([x, y]) => {
      const c = document.querySelector('canvas.map-canvas') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
      const d = c.getContext('2d')!.getImageData(Math.round((x - r.left) * k) - 5, Math.round((y - r.top) * k) - 5, 11, 11).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i] + 25 && d[i + 2] > d[i + 1]) n++;
      return n;
    }, q);
    assert.ok(water >= 3, `its water drawn there (${water} pixels)`);
    await h.screenshot('river-pen');
    // Nothing of the map changed but its water (D226): at each zoom, every pixel that differs from the map before is
    // bluer than it was (the river and its tributaries); no darker squares, no coast or relief changed.
    await h.chooseTool('select');
    await page.getByTestId('studio-history').click();
    await picture('after');
    const diffs = await page.evaluate((n) => {
      const shots = (window as any).__riverShots, out: Array<{ water: number; other: number }> = [];
      for (let v = 0; v < n; v++) {
        const a = shots[`before${v}`] as Uint8ClampedArray, b = shots[`after${v}`] as Uint8ClampedArray;
        let water = 0, other = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) <= 18) continue;
          if (b[i + 2] - b[i] > a[i + 2] - a[i] + 4) water++; else other++;
        }
        out.push({ water, other });
      }
      return out;
    }, views.length);
    for (const [v, d] of diffs.entries()) assert.ok(d.water > 15 && d.other <= 12, `view ${v}: its water drawn (${d.water} pixels) and nothing else changed (${d.other})`);
    await page.getByTestId('studio-map').click();
    await page.getByTestId('tool-sculpt').click();
    // With the brush: a stroke kept as the points where it turns.
    await page.getByTestId('river-draw-brush').click();
    const strokeLL: Array<[number, number]> = [[42.5, 39.6], [41.6, 39.0], [40.8, 38.9], [40.0, 38.2]];
    const pts: Array<[number, number]> = [];
    for (const ll of strokeLL) pts.push(await h.toPage(ll));
    await page.mouse.move(pts[0][0], pts[0][1]);
    await page.mouse.down();
    for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1], { steps: 12 });
    await page.mouse.up();
    await h.saved();
    all = await rivers();
    assert.equal(all.length, 2);
    const brushed = all[1];
    assert.ok(brushed.path.length >= 2 && brushed.path.length <= 12, `kept as the points where it turns (${brushed.path.length})`);
    assert.equal(brushed.river?.drawn, 'brush');
    // Chosen (the one just drawn): a point dragged to a new place, and the river worked out again.
    const p1 = await h.toPage(brushed.path[1]);
    await page.mouse.move(p1[0], p1[1]);
    await page.mouse.down();
    await page.mouse.move(p1[0] + 30, p1[1] + 25, { steps: 6 });
    await page.mouse.up();
    await h.saved();
    const moved = (await rivers())[1];
    assert.notDeepEqual(moved.path[1], brushed.path[1], 'its point moved');
    assert.equal(moved.rev, 1, 'changed once');
    // Its settings in Properties: many tributaries, not along the valleys.
    const fewer = (await shapes()).find((r) => r.id === moved.id)!.branches.length;
    await page.getByTestId('river-sel-tributaries').fill('1');
    await page.getByTestId('river-sel-tributaries').dispatchEvent('pointerup');
    await h.saved();
    const more = (await shapes()).find((r) => r.id === moved.id)!.branches.length;
    assert.ok(more > fewer, `more tributaries (${fewer}, then ${more})`);
    await page.getByTestId('river-sel-follow').uncheck();
    await h.saved();
    assert.equal((await rivers())[1].river?.follow, false);
    // The first river chosen with Select, by its water; Delete takes it away; undone.
    await h.chooseTool('select');
    made = (await shapes()).find((r) => r.id === all[0].id)!;
    const on = await h.toPage(made.course[Math.floor(made.course.length * 0.3)]);
    await page.mouse.click(on[0], on[1]);
    assert.deepEqual(await page.evaluate(() => (window as any).__mapmaker.store.selection), { kind: 'river', id: all[0].id, spaceId: await page.evaluate(() => (window as any).__mapmaker.store.spaceId) });
    await page.keyboard.press('Delete');
    await h.saved();
    assert.equal((await rivers()).length, 1, 'taken away');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal((await rivers()).length, 2, 'back');
    // Back as before.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal((await rivers()).length, 0);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 0, lat: 20, zoom: 0, rotation: 0, projection: 'equirectangular' }));
    await page.getByTestId('studio-history').click();
  });

  await h.step('Borders at the coast (D221): along the coastline by default, as drawn over the sea, or none; a country whose land carries on over the sea; undone', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    // (The plain map: an even sea to compare colours on. The Terrain tool of an earlier step leaves the Terrain view on, D530.)
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; s.chooseView('map'); s.setCamera({ lon: -8.6, lat: 39.5, zoom: 4.4, rotation: 0, projection: 'equirectangular' }); });
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    // A layer of its own (ending at the coast, as a new layer does), and a country drawn round Portugal, out over the Atlantic.
    await page.getByRole('button', { name: '+ Layer' }).click();
    await page.getByTestId('new-layer-name').fill('Coasts');
    await page.getByTestId('new-layer-name').press('Enter');
    await page.waitForFunction((n) => { const s = (window as any).__mapmaker.store; return s.world.get('layer', s.layerId)?.name === n; }, 'Coasts'); // (the layer drawn on; '· drawing here' only with a drawing tool, D538)
    await h.newCountry('Lusitania');
    await h.chooseTool('lasso');
    await page.getByTestId('paint-owner').selectOption({ label: 'Lusitania' });
    const ring: LL[] = [[-11, 42.1], [-6.7, 42.1], [-6.7, 36.9], [-11, 36.9]];
    const pts: Array<[number, number]> = [];
    for (const ll of ring) { const q = await h.toPage(ll); pts.push(q); }
    const dense: Array<[number, number]> = [];
    for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; for (let k = 0; k < 6; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / 6, a[1] + ((b[1] - a[1]) * k) / 6]); }
    await h.drawLasso(dense);
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await page.getByTestId('confirm-edit').waitFor({ state: 'detached' });
    await h.saved();
    const ids = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return { layer: s.layerId as string, country: s.world.all('entity').find((e: any) => e.name === 'Lusitania').id as string }; });
    // The same in SVG frames: drawn by the browser, the file is the frame exported. Along the coast, the coastline as a line
    // kept to the country; as drawn, its edges against nobody whole; its land carrying on over the sea, its colour there too.
    const svgOf = async () => page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const shot = B.defaultShot(s.spaceId, { lon: -8.6, lat: 39.5, zoom: 4.4, rotation: 0, projection: 'equirectangular' }, s.time, s.time, 24, 0.5);
      shot.width = 640; shot.height = 480;
      const { svg } = await B.svgFrame({ world: s.world, engine: s.engine, shot, shotName: 'Coasts', frame: 0 });
      const c = document.createElement('canvas'); c.width = 640; c.height = 480;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      B.renderFrame(ctx, new B.MapRenderer(), s.world, s.engine, shot, 0, B.PASS_DEFS.find((d: any) => d.name === 'all'), 640, 480, s.basemap, await B.terrainFor(s.world, s.spaceId, shot));
      const a = ctx.getImageData(0, 0, 640, 480).data;
      const img = new Image();
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
      ctx.clearRect(0, 0, 640, 480);
      ctx.drawImage(img, 0, 0);
      const b = ctx.getImageData(0, 0, 640, 480).data;
      let off = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) off++;
      return { svg: svg as string, off: off / (a.length / 4) };
    });
    const alongSvg = await svgOf();
    // (The layer's place among the frame's layers.)
    const n = Number(/<g id="borders-(\d+)" inkscape:groupmode="layer" inkscape:label="Borders: Coasts"/.exec(alongSvg.svg)?.[1]);
    assert.ok(alongSvg.svg.includes(`<g mask="url(#coast-where-${n})">\n<path id="coast-border-${n}"`), `the coast line in the SVG, kept to the country (layer ${n})`);
    assert.ok(alongSvg.off < 0.02, `the SVG drawn is the frame (${(alongSvg.off * 100).toFixed(2)}% of pixels apart)`);
    await page.evaluate(([layer, country]) => {
      const m = (window as any).__mapmaker, s = m.store;
      s.execute((w: any) => m.bench.commands.setLayerCoastBorder(w, layer, 'drawn'));
      s.execute((w: any) => m.bench.commands.setEntityOverSea(w, country, true));
    }, [ids.layer, ids.country] as const);
    await h.saved();
    const drawnSvg = await svgOf();
    assert.ok(!new RegExp(`coast-border-${n}[-"]`).test(drawnSvg.svg) && drawnSvg.svg.includes(`<path id="border-bw${n}-${ids.country}"`), 'as drawn: its edges whole, no coast line');
    assert.ok(new RegExp(`<g mask="url\\(#sea-only\\)">\\n<path id="territory-${ids.country}-sea"`).test(drawnSvg.svg), 'its colour over the sea');
    assert.ok(drawnSvg.off < 0.02, `the SVG drawn is the frame (${(drawnSvg.off * 100).toFixed(2)}% of pixels apart)`);
    for (let i = 0; i < 2; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    // Its edges against nobody in magenta, to be seen.
    await page.evaluate((layer) => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setLayerBorders(w, layer, { between: null, pairs: [], coast: { color: '#ff00ff', opacity: 1, width: 3, dash: 'solid', dashScale: 1, double: 0, casing: 0, casingColor: '#ffffff', ticks: 0, tickLength: 6, sketch: 0, soft: 0, glow: 0, glowColor: '#ffe9a6', march: 0 } })); }, ids.layer);
    await h.saved();
    const rectOf = async (nw: LL, se: LL) => { const a = await h.toPage(nw), b = await h.toPage(se); return [a[0], a[1], b[0], b[1]] as const; };
    const count = async (rect: readonly [number, number, number, number]) => {
      await page.waitForTimeout(500);
      return page.evaluate(([x0, y0, x1, y1]) => {
        const c = document.querySelector('canvas.map-canvas') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width;
        const d = c.getContext('2d')!.getImageData(Math.round((x0 - r.left) * k), Math.round((y0 - r.top) * k), Math.max(1, Math.round((x1 - x0) * k)), Math.max(1, Math.round((y1 - y0) * k))).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 2] > 190 && d[i + 1] < 90) n++;
        return n;
      }, rect);
    };
    // Along Portugal's west coast, and out at sea west of it (within the outline drawn).
    const coastBox = await rectOf([-10.2, 41.2], [-8.6, 38.6]), seaBox = await rectOf([-11.6, 41.2], [-10.4, 38.6]);
    // Along the coast (as at first): the coastline drawn as its border, none out at sea.
    const alongCoast = await count(coastBox);
    assert.ok(alongCoast > 20, `its border along the coast (${alongCoast} pixels)`);
    assert.equal(await count(seaBox), 0, 'none out at sea');
    await h.screenshot('coast-borders');
    // With the terrain sculpted somewhere (D227: the terrain then has its say on coasts): still the coastline as its
    // border, and no line anywhere inland, however steep the ground (steep slopes were drawn as coast).
    const inland = await rectOf([-8.2, 40.4], [-7.5, 38.4]), all = await rectOf([-10.2, 42.0], [-7.0, 37.0]);
    assert.ok((await count(inland)) < 5, 'no border inland');
    const lineBefore = await count(all);
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.addTerrainStamp(w, s.spaceId, { tool: 'raise', path: [[20, 50]], radiusKm: 100, strength: 300, seed: 1, from: null })); });
    await h.saved();
    // (Once the Earth's heights are in and the map drawn with them.)
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return !!s.terrainOf(s.world.get('map_space', s.spaceId)); }, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    const sculptedCoast = await count(coastBox), sculptedInland = await count(inland);
    assert.ok(sculptedCoast > 20, `its border along the coast still (${sculptedCoast} pixels)`);
    assert.ok(sculptedInland < 5, `no border inland with the terrain sculpted (${sculptedInland} pixels)`);
    // (Low ground beside the coast, the Tagus plain here, was drawn as coast all over once the terrain was sculpted.)
    const lineAfter = await count(all);
    assert.ok(Math.abs(lineAfter - lineBefore) <= 0.06 * lineBefore + 6, `the same line as before the terrain was sculpted (${lineAfter} pixels against ${lineBefore})`);
    assert.equal(await count(seaBox), 0, 'none out at sea');
    await h.screenshot('coast-borders-sculpted');
    await page.getByTestId('undo').click();
    await h.saved();
    // None at the coast.
    await page.evaluate((layer) => (window as any).__mapmaker.store.set({ selection: { kind: 'layer', id: layer } }), ids.layer);
    await page.getByTestId('coast-border').selectOption('none');
    await h.saved();
    assert.ok((await count(coastBox)) < 5, 'no border along the coast');
    // As drawn: its border out over the sea too, though its colours end at the coast.
    await page.getByTestId('coast-border').selectOption('drawn');
    await h.saved();
    assert.ok((await count(seaBox)) > 10, 'its border over the sea, where drawn');
    await page.getByTestId('coast-border').selectOption('coast');
    await h.saved();
    // A country whose land carries on over the sea (switched in the drawing tools): its colour out at sea, its border where drawn.
    const sea = async () => { const q = await h.toPage([-10.4, 39.5]), o = await h.toPage([-12.3, 39.5]); return page.evaluate(([a, b]) => {
      const c = document.querySelector('canvas.map-canvas') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width, g = c.getContext('2d')!;
      const px = (p: number[]) => Array.from(g.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data).slice(0, 3);
      const x = px(a), y = px(b);
      return Math.max(...x.map((v, i) => Math.abs(v - y[i])));
    }, [q, o]); };
    assert.ok((await sea()) < 12, 'the sea inside its outline is sea');
    await page.getByTestId('paint-wraps-coast').uncheck();
    await h.saved();
    await page.waitForTimeout(400);
    assert.ok((await sea()) > 25, 'its colour over the sea');
    assert.ok((await count(seaBox)) > 10, 'its border where drawn');
    await page.evaluate((id) => (window as any).__mapmaker.store.set({ selection: { kind: 'entity', id } }), ids.country);
    assert.equal(await page.getByTestId('country-over-sea').isChecked(), true, 'the same setting in its panel');
    await h.screenshot('over-sea');
    // Undone, back as before.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await h.chooseTool('select');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
  });

  await h.step('Advance and buffer zone (D222): a buffer zone either side of a border to nobody; an advance taking the neighbour\'s land within the distance of their border, by travel through the land, in an event spreading from the border; undone', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 26, lat: 48.5, zoom: 4.2, rotation: 0, projection: 'equirectangular' }));
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    // A layer of its own, and two countries side by side on the plain north of the Black Sea, their border along 25° east
    // (from ten years before the date viewed: a change in an event at the very moment a correction is made gives way to it).
    await page.getByRole('button', { name: '+ Layer' }).click();
    await page.getByTestId('new-layer-name').fill('Marches');
    await page.getByTestId('new-layer-name').press('Enter');
    await page.waitForFunction((n) => { const s = (window as any).__mapmaker.store; return s.world.get('layer', s.layerId)?.name === n; }, 'Marches'); // (the layer drawn on; '· drawing here' only with a drawing tool, D538)
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store;
      const box = (x0: number, y0: number, x1: number, y1: number) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
      s.execute((w: any, e: any) => m.bench.commands.addCountries(w, e, { spaceId: s.spaceId, layerId: s.layerId, countries: [{ name: 'Westmark', polygons: [box(20, 47, 25, 50)], color: '#3d7dd8' }, { name: 'Ostland', polygons: [box(25, 47, 31, 50)], color: '#d8823d' }], mode: { kind: 'change', t: { day: s.time.day - 3650, ms: 0 } } }));
    });
    await h.saved();
    // Who holds a place at the date viewed (or so many days later), on this layer.
    const owner = (lon: number, lat: number, later = 0) => page.evaluate(([x, y, days]) => {
      const m = (window as any).__mapmaker, s = m.store, arr = s.world.arrangement(s.spaceId);
      const t = { day: s.time.day + days, ms: s.time.ms };
      const id = m.bench.commands.ownerReader(arr, s.engine.partitionState(s.spaceId, s.layerId, t))(arr.locate(m.bench.lonLatToVec(x, y)));
      return id ? s.world.get('entity', id).name as string : null;
    }, [lon, lat, later] as const);
    assert.deepEqual([await owner(24, 48.5), await owner(26, 48.5)], ['Westmark', 'Ostland']);
    // The tool, its options: the land not minded (as the crow flies over it), so that the distances are the map's own.
    await page.getByTestId('tool-select').click();
    await page.locator('.viewer-panel').hover();
    await page.keyboard.press('m');
    assert.equal(await page.getByTestId('tool-name').textContent(), 'Advance and buffer zone', 'its key, M');
    if (await page.getByTestId('reach-mind').count()) await page.getByTestId('reach-mind').fill('0');
    const kmPerDeg = 6371.0088 * Math.PI / 180 * Math.cos((48.5 * Math.PI) / 180);
    // A buffer zone 100 km either side of the border, to nobody: a click beside the border.
    await page.getByTestId('reach-mode').selectOption('buffer');
    await page.getByTestId('reach-owner').selectOption('');
    await page.getByTestId('reach-km').fill('100');
    const near = await h.toPage([25.04, 48.5]);
    await page.mouse.click(near[0], near[1]);
    await page.getByTestId('reach-what').waitFor();
    assert.match((await page.getByTestId('reach-what').textContent()) ?? '', /A buffer zone 100 km either side of the border of (Westmark and Ostland|Ostland and Westmark), to nobody/);
    await h.screenshot('buffer-zone');
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await page.getByTestId('confirm-edit').waitFor({ state: 'detached' });
    await h.saved();
    const d100 = 100 / kmPerDeg;
    assert.deepEqual([await owner(25 - d100 / 2, 48.5), await owner(25 + d100 / 2, 48.5)], [null, null], 'nobody\'s land either side');
    assert.deepEqual([await owner(25 - 1.6 * d100, 48.5), await owner(25 + 1.6 * d100, 48.5)], ['Westmark', 'Ostland'], 'beyond it, theirs');
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await owner(25.3, 48.5), 'Ostland', 'the zone undone');
    // An advance: Westmark advances 200 km into Ostland, in an event spreading from the border.
    await page.getByTestId('reach-mode').selectOption('advance');
    await page.getByTestId('reach-owner').selectOption({ label: 'Westmark' });
    await page.getByTestId('reach-km').fill('200');
    const inside = await h.toPage([28.5, 48.5]);
    await page.mouse.click(inside[0], inside[1]);
    await page.getByTestId('reach-what').waitFor();
    assert.match((await page.getByTestId('reach-what').textContent()) ?? '', /Westmark advances 200 km into Ostland from the border they share/);
    await h.screenshot('advance');
    await page.getByTestId('choice-new').click();
    await page.getByTestId('event-target').selectOption('new-event');
    assert.equal(await page.getByTestId('new-event-name').inputValue(), 'Westmark advances into Ostland');
    await page.getByTestId('confirm-edit').click();
    await page.getByTestId('confirm-edit').waitFor({ state: 'detached' });
    await h.saved();
    // (Once the event is over: the change spreads from the border while it lasts.)
    const ev = await page.evaluate(() => { const s = (window as any).__mapmaker.store, e = s.lastPaintEvent ? s.world.get('event', s.lastPaintEvent) : null; return e ? { name: e.name as string, days: e.end_day === null ? 0 : (e.end_day as number) - s.time.day + 1 } : null; });
    assert.equal(ev?.name, 'Westmark advances into Ostland', 'the event made (D539: the country stays chosen)');
    const d200 = 200 / kmPerDeg, after = Math.max(1, ev!.days);
    assert.equal(await owner(25 + d200 / 2, 48.5, after), 'Westmark', 'half the distance in: taken');
    assert.equal(await owner(25 + d200 * 1.3, 48.5, after), 'Ostland', 'beyond the distance: still Ostland\'s');
    assert.equal(await owner(22, 48.5, after), 'Westmark');
    // Undone, back as before.
    for (let i = 0; i < 12 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await h.chooseTool('select');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
  });

  await h.step('Zones of control (D223): a country\'s land divided among its cities by travel through it, the zones drawn while the dialog asks; a city left out; every place to one of the cities; undone', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 25.5, lat: 48.5, zoom: 4.2, rotation: 0, projection: 'equirectangular' }));
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    // A layer of its own; a country on the plain north of the Black Sea and three cities on its land (from ten years before).
    await page.getByRole('button', { name: '+ Layer' }).click();
    await page.getByTestId('new-layer-name').fill('Domains');
    await page.getByTestId('new-layer-name').press('Enter');
    await page.waitForFunction((n) => { const s = (window as any).__mapmaker.store; return s.world.get('layer', s.layerId)?.name === n; }, 'Domains'); // (the layer drawn on; '· drawing here' only with a drawing tool, D538)
    await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, C = m.bench.commands, t = { day: s.time.day - 3650, ms: 0 };
      s.execute((w: any, e: any) => C.addCountries(w, e, { spaceId: s.spaceId, layerId: s.layerId, countries: [{ name: 'Midland', polygons: [[[[20, 47], [31, 47], [31, 50], [20, 50], [20, 47]]]], color: '#6aa84f' }], mode: { kind: 'change', t } }));
      for (const [name, lon, lat] of [['Westburg', 22, 49], ['Ostburg', 29, 49], ['Mittel', 25.5, 48]] as const) {
        const id = s.execute((w: any) => C.createEntity(w, { type_id: 'settlement', name }));
        s.execute((w: any) => C.placeCharacter(w, { spaceId: s.spaceId, entity: id, lon, lat, mode: { kind: 'change', t } }));
      }
    });
    await h.saved();
    const owner = (lon: number, lat: number) => page.evaluate(([x, y]) => {
      const m = (window as any).__mapmaker, s = m.store, arr = s.world.arrangement(s.spaceId);
      const id = m.bench.commands.ownerReader(arr, s.engine.partitionState(s.spaceId, s.layerId, s.time))(arr.locate(m.bench.lonLatToVec(x, y)));
      return id ? s.world.get('entity', id).name as string : null;
    }, [lon, lat] as const);
    // The tool's third use: a click on the country opens the dialog, its three cities chosen, the zones on the map.
    await page.getByTestId('tool-select').click();
    await page.locator('.viewer-panel').hover();
    await page.keyboard.press('m');
    await page.getByTestId('reach-mode').selectOption('zones');
    if (await page.getByTestId('reach-mind').count()) await page.getByTestId('reach-mind').fill('0');
    const at = await h.toPage([25.5, 49.6]);
    await page.mouse.click(at[0], at[1]);
    await page.getByTestId('zones').waitFor();
    const cities = page.getByTestId('zone-city');
    assert.deepEqual((await cities.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).dataset.name))).sort(), ['Mittel', 'Ostburg', 'Westburg']);
    assert.equal(await cities.evaluateAll((els) => els.filter((e) => (e as HTMLInputElement).checked).length), 3, 'all three chosen');
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.store.zonesDraft?.zones?.length === 3), 'three zones worked out');
    await h.screenshot('zones-of-control');
    // Mittel left out: two zones, and none kept by the country.
    await page.locator('[data-testid="zone-city"][data-name="Mittel"]').uncheck();
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.store.zonesDraft?.zones?.length === 2), 'two zones now');
    assert.equal(await page.getByTestId('zones-keep').inputValue(), '', 'nothing kept by the country: Mittel was its zone to keep');
    await page.getByTestId('when-change').click();
    await page.getByTestId('confirm-zones').click();
    await page.getByTestId('zones').waitFor({ state: 'detached' });
    await h.saved();
    assert.deepEqual([await owner(21, 48.5), await owner(30, 48.5)], ['Westburg', 'Ostburg'], 'each end to the city in it');
    // Every place of Midland's land to one of the two; none left to Midland, none to nobody.
    const held = new Set<string | null>();
    for (let x = 20.4; x < 31; x += 0.8) for (let y = 47.3; y < 50; y += 0.6) held.add(await owner(x, y));
    assert.deepEqual([...held].sort(), ['Ostburg', 'Westburg']);
    // Undone, back as before.
    for (let i = 0; i < 14 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    await h.chooseTool('select');
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
  });

  await h.step('Curves (D232): the precise shape and the border pen draw as Photoshop\'s pen: corners clicked, a curve dragged, a point added on the line keeping its shape, points and handles moved, Alt for a corner, closed by a click on the first point; the pen\'s curves kept in its draft; undone', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: -40, lat: 20, zoom: 2, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1700');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    await h.newCountry('Curvia');
    type A = { p: [number, number]; i?: [number, number] | null; o?: [number, number] | null };
    const anchors = () => page.evaluate(() => (window as any).__mapmaker.shapeAnchors()) as Promise<A[]>;
    await h.chooseTool('polygon');
    const { cx, cy } = await h.centre();
    const P = [[cx - 120, cy - 80], [cx + 80, cy - 80], [cx + 120, cy + 60]] as const;
    for (const [x, y] of P) await page.mouse.click(x, y);
    // Pressed and dragged: a smooth point, its handles either side.
    await page.mouse.move(cx - 100, cy + 90); await page.mouse.down(); await page.mouse.move(cx - 40, cy + 90, { steps: 6 }); await page.mouse.up();
    let a = await anchors();
    assert.equal(a.length, 4);
    assert.ok(!a[0].o && !a[1].i && !a[2].o, 'clicked: corners');
    assert.ok(a[3].o && a[3].i, 'dragged: handles');
    assert.ok(Math.abs(a[3].o![0] + a[3].i![0] - 2 * a[3].p[0]) < 1e-6 && Math.abs(a[3].o![1] + a[3].i![1] - 2 * a[3].p[1]) < 1e-6, 'in line, either side');
    // A click on the line between the first two adds a point there; the line stays where it was.
    await page.mouse.click(cx - 20, cy - 80);
    a = await anchors();
    assert.equal(a.length, 5);
    const added = await h.toPage(a[1].p);
    assert.ok(Math.abs(added[0] - (cx - 20)) < 2 && Math.abs(added[1] - (cy - 80)) < 2, `on the line (${added})`);
    // Dragged, the point moves; a handle dragged turns the other with it; Alt-clicked, a corner again.
    await page.mouse.move(added[0], added[1]); await page.mouse.down(); await page.mouse.move(added[0], added[1] - 40, { steps: 5 }); await page.mouse.up();
    a = await anchors();
    assert.equal(a.length, 5, 'moved, not added');
    const movedTo = await h.toPage(a[1].p);
    assert.ok(Math.abs(movedTo[1] - (cy - 120)) < 2, 'moved up');
    const knob = await h.toPage(a[4].o!);
    await page.mouse.move(knob[0], knob[1]); await page.mouse.down(); await page.mouse.move(knob[0], knob[1] + 40, { steps: 5 }); await page.mouse.up();
    a = await anchors();
    const turned = await h.toPage(a[4].i!), at4 = await h.toPage(a[4].p);
    assert.ok(turned[1] < at4[1] - 10, 'the other handle turned with it');
    await h.screenshot('curves-shape');
    const corner = await h.toPage(a[4].p);
    await page.keyboard.down('Alt'); await page.mouse.click(corner[0], corner[1]); await page.keyboard.up('Alt');
    a = await anchors();
    assert.ok(!a[4].i && !a[4].o, 'a corner again');
    // A click on the first point closes it: the usual question, then the land.
    const first = await h.toPage(a[0].p);
    await page.mouse.click(first[0], first[1]);
    await page.getByTestId('choice-correct').click();
    await page.getByTestId('confirm-edit').click();
    await h.saved();
    assert.equal((await anchors()).length, 0, 'finished');
    assert.equal(await h.ownerAt(await h.toLL([cx, cy]), '1700'), 'Curvia');
    // The border pen in curves: the draft keeps its anchors and handles, and the line they make.
    await h.chooseTool('pen');
    // (Curves are the pen's way at first; an earlier step chose freehand.)
    await page.getByTestId('pen-mode').selectOption('curves');
    await page.getByTestId('paint-owner').selectOption({ label: 'Curvia' });
    const Q = [[cx + 160, cy - 60], [cx + 300, cy - 60], [cx + 300, cy + 80]] as const;
    for (const [x, y] of Q) await page.mouse.click(x, y);
    await page.mouse.move(cx + 170, cy + 80); await page.mouse.down(); await page.mouse.move(cx + 130, cy + 80, { steps: 6 }); await page.mouse.up();
    const draft = () => page.evaluate(() => { const d = (window as any).__mapmaker.store.draft; return { curve: d.curve as A[], points: d.points.length as number }; });
    let dr = await draft();
    assert.equal(dr.curve.length, 4);
    assert.ok(dr.points > 10, `the curve laid out as points (${dr.points})`);
    await page.keyboard.press('Backspace');
    assert.equal((await draft()).curve.length, 3, 'Backspace: the last point taken back');
    await page.keyboard.press('Control+y');
    dr = await draft();
    assert.equal(dr.curve.length, 4, 'put back');
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-correct').waitFor();
    await page.keyboard.press('Enter');
    await page.getByTestId('choice-correct').waitFor({ state: 'detached' });
    await h.saved();
    assert.equal(await h.ownerAt(await h.toLL([cx + 240, cy + 10]), '1700'), 'Curvia', 'the border drawn in curves painted the land');
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.drafts.length), 0);
    // Undone.
    await h.chooseTool('select');
    for (let i = 0; i < 8 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
  });

  await h.step('Many disasters with a brush (D233): seventy thousand nuclear strikes scattered along a stroke over Europe, of yields from 100 kt to 5 Mt, over six hours; none at first, all after; drawn in the working view and a 4K frame; kept small; undone in one step', async () => {
    await page.getByTestId('studio-history').click();
    await h.chooseMap('Earth');
    await page.evaluate(() => (window as any).__mapmaker.store.setCamera({ lon: 15, lat: 50, zoom: 2.2, rotation: 0, projection: 'equirectangular' }));
    await h.setDate('1990');
    const steps = async () => (await page.evaluate(() => (window as any).__mapmaker.store.journal.head)) as number;
    const before = await steps();
    await page.getByTestId('tool-disaster').click();
    await page.getByTestId('disaster-kind').selectOption('nuclear');
    await page.getByTestId('disaster-place').selectOption('many');
    for (const [id, v] of [['disaster-count', '70000'], ['disaster-brush-km', '250'], ['disaster-least', '100'], ['disaster-most', '5000'], ['disaster-over', '6']] as const) await page.getByTestId(id).fill(v);
    await page.getByTestId('disaster-over-unit').selectOption('hours');
    assert.match((await page.getByTestId('disaster-hint').textContent()) ?? '', /70,000 nuclear strikes scattered within 250 km of the stroke, one by one over 6 hours/);
    // A stroke from Paris to Moscow.
    const a = await h.toPage([2.3, 48.9]), b = await h.toPage([37.6, 55.8]);
    const t0 = Date.now();
    await page.mouse.move(a[0], a[1]); await page.mouse.down();
    for (let i = 1; i <= 20; i++) await page.mouse.move(a[0] + ((b[0] - a[0]) * i) / 20, a[1] + ((b[1] - a[1]) * i) / 20);
    await page.mouse.up();
    await h.saved();
    const placed = Date.now() - t0;
    const made = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store;
      return { events: s.world.all('event').map((e: any) => e.name), features: s.world.all('feature').filter((f: any) => f.style.includes('"scatter"')).map((f: any) => f.style.length) };
    });
    assert.ok(made.events.includes('70,000 × nuclear strike (100 kt to 5 Mt)'), made.events.join(', '));
    assert.equal(made.features.length, 3, 'one source for each condition');
    assert.ok(made.features.every((n: number) => n < 4000), `kept small (${made.features.join(', ')} characters)`);
    // None just before; after six hours, all seventy thousand; drawn in the working view.
    const shown = async (iso: string) => {
      await h.setDate(iso);
      await page.waitForTimeout(300);
      const t1 = Date.now();
      const r = await page.evaluate(async () => {
        const s = (window as any).__mapmaker.store;
        s.notify();
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        return s.renderer.lastFields.map((f: any) => ({ sources: f.sources, drawn: f.drawn }));
      }) as Array<{ sources: number; drawn: number }>;
      return { ms: Date.now() - t1, total: r.reduce((n, f) => n + f.sources, 0), drawn: r.reduce((n, f) => n + f.drawn, 0) };
    };
    // As one attack with its signs (D13002): in such a throng every sign a point of light, none of its conditions as colours.
    const lit = async () => page.evaluate(([a, b]) => {
      const m = (window as any).__mapmaker, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, r = c.getBoundingClientRect(), k = c.width / r.width, ctx = c.getContext('2d')!, out: number[] = [];
      for (let i = 0; i <= 200; i++) { const p = m.lonLatToPage(a[0] + ((b[0] - a[0]) * i) / 200, a[1] + ((b[1] - a[1]) * i) / 200), d = ctx.getImageData(Math.round((p[0] - r.left) * k), Math.round((p[1] - r.top) * k), 1, 1).data; out.push(d[0]); }
      return out;
    }, [[2.3, 48.9], [37.6, 55.8]]) as Promise<number[]>;
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await h.setDate('31 December 1989');
    assert.equal((await looksUntil((l) => l.strikes === 0)).strikes, 0, 'none before');
    const dark = await lit();
    // (More than two days on: they do not play over as they fell.)
    await h.setDate('10 January 1990');
    const l = await looksUntil((l) => l.points >= 70000);
    const light = await lit(), brighter = light.filter((v, i) => v > dark[i] + 60).length;
    console.log(`  their signs: ${l.symbols} and ${l.points} points of light for ${l.strikes} strikes in ${Math.round(l.ms)} ms; ${brighter} of ${light.length} places along the stroke lit`);
    assert.deepEqual([l.strikes, l.symbols, l.points], [70000, 0, 70000], 'all after, each a point of light');
    assert.ok(brighter > 0.8 * light.length, `the stroke lit (${brighter} of ${light.length})`);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.renderer.lastFields.reduce((n: number, f: any) => n + f.drawn, 0)), 0, 'no conditions as colours under the signs');
    // One undo takes them all back. Then the same attack as kept from before D13001: its conditions as colours, drawn as then.
    await page.getByTestId('undo').click();
    await h.saved();
    assert.equal(await steps(), before, 'placed in one step');
    await h.setDate('1990');
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 5000, windDeg: 60, path: [[2.3, 48.9], [37.6, 55.8]], widthKm: 250, count: 70000, spreadDays: 0.25, t: s.time, seed: 7, look: { wind: 'changing', ground: 'all' } })); });
    await h.saved();
    const kept = await page.evaluate(() => (window as any).__mapmaker.store.world.all('feature').filter((f: any) => f.style.includes('"scatter"')).map((f: any) => f.style)) as string[];
    assert.ok(kept.length === 3 && kept.every((s) => s.length < 4000 && !s.includes('"disaster"')), 'as kept from before: three sources, no look named');
    const later = await shown('2 January 1990');
    console.log(`  70,000 strikes: placed in ${placed} ms; the working view the day after in ${later.ms} ms (${later.total} sources in force, ${later.drawn} drawn)`);
    // (Drawn as some of them, each standing for several: at most so many of each scatter in the working view.)
    assert.ok(later.total > 3000 && later.total <= 3 * 6000, `drawn as some thousands standing for them all (${later.total})`);
    assert.ok(later.drawn > 1000, 'drawn');
    assert.ok(later.ms < 15000, `the working view in reasonable time (${later.ms} ms)`);
    await h.screenshot('disasters-70000');
    const r = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const start = { day: s.time.day, ms: 0 };
      const shot = B.defaultShot(s.spaceId, { lon: 20, lat: 52, zoom: 2.2, rotation: 0, projection: 'equirectangular' }, start, { day: start.day + 1, ms: 0 }, 24, 1);
      const def = B.PASS_DEFS.find((d: any) => d.name === 'fields');
      const canvas = document.createElement('canvas');
      canvas.width = 3840; canvas.height = 2160;
      const ctx = canvas.getContext('2d')!;
      const renderer = new B.MapRenderer();
      renderer.quality = { ...B.EXPORT_QUALITY };
      const t1 = performance.now();
      B.renderFrame(ctx, renderer, s.world, s.engine, shot, 0, def, 3840, 2160, null, null);
      const frameMs = performance.now() - t1;
      const data = ctx.getImageData(0, 0, 3840, 2160).data;
      let coloured = 0;
      for (let i = 3; i < data.length; i += 4 * 16) if (data[i] > 20) coloured++;
      return { frameMs, coloured: coloured / (data.length / 64) };
    });
    console.log(`  a 4K frame of them in ${Math.round(r.frameMs)} ms (${(r.coloured * 100).toFixed(0)}% coloured)`);
    assert.ok(r.coloured > 0.02, 'coloured where they fell');
    assert.ok(r.frameMs < 60000, `a 4K frame in reasonable time (${Math.round(r.frameMs)} ms)`);
    // Half way through the six hours, about half of them.
    const mid = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const layer = s.world.all('layer').find((l: any) => l.kind === 'field' && JSON.parse(l.style).field.type === 'damage');
      const ev = s.world.all('event').find((e: any) => e.name.startsWith('70,000'));
      const at = (h: number) => B.activeSources(s.world, s.engine, layer.id, { day: ev.start_day, ms: (ev.start_ms ?? 0) + h * 3600000 }, B.compare).length;
      return [at(-1), at(3), at(7)];
    });
    assert.equal(mid[0], 0, 'none before');
    assert.ok(mid[1] > 28000 && mid[1] < 42000, `about half after three hours (${mid[1]})`);
    assert.equal(mid[2], 70000, 'all after six');
    // One undo takes them all back.
    await page.getByTestId('tool-select').click();
    for (let i = 0; i < 4 && (await steps()) > before; i++) { await page.getByTestId('undo').click(); await h.saved(); }
    assert.equal(await steps(), before);
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.world.all('feature').filter((f: any) => f.style.includes('"scatter"')).length), 0);
  });

  await h.step('History Health lists the overlap, nothing else; no browser errors', async () => {
    await page.getByTestId('studio-history').click();
    await page.getByTestId('health').click();
    await page.locator('.modal').waitFor();
    await h.screenshot('history-health');
    const kinds = await page.evaluate(() => (window as any).__mapmaker.store.engine.conflicts.map((c: any) => c.kind));
    assert.ok(!kinds.includes('broken'), `no broken references (${kinds.join(', ')})`);
    await page.locator('.modal-actions').getByRole('button', { name: 'Close' }).click();
  });

  await h.step('Links between maps (D441): a flat map said to be a city on a planet map, the city new by its name; taken in hand to place there; its map opened from the city; a map made for the city; unlinked, undone', async () => {
    const st = <T>(fn: () => T) => page.evaluate(fn);
    const was = await st(() => { const s = (window as any).__mapmaker.store; return { spaceId: s.spaceId as string, maps: s.world.all('map_space').length as number }; });
    await page.getByTestId('studio-map').click();
    await st(() => (window as any).__mapmaker.store.openGallery());
    await page.getByTestId('new-map-city').check();
    await page.getByTestId('new-map-name').fill('Linkton');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-link').waitFor();
    assert.equal(await page.getByTestId('map-crumb').count(), 0, 'a map stands alone until linked');
    // "This map is…": a city, on the first planet map, by the map's own name; new, so it is added to the lists.
    await page.getByTestId('map-link').click();
    await page.getByTestId('link-dialog').waitFor();
    assert.equal(await page.getByTestId('link-kind').inputValue(), 'city');
    assert.equal(await page.getByTestId('link-name').inputValue(), '', 'nothing made up (D530, dialogs-41)');
    await page.getByTestId('link-name').fill('Linkton');
    assert.match(await page.getByTestId('link-note').textContent() ?? '', /is new: it is added to your People and cities list/); // (D595: the list's name)
    const on = (await page.getByTestId('link-on').locator('option:checked').textContent()) ?? '';
    await page.getByTestId('link-ok').click();
    await page.getByTestId('map-link-now').waitFor();
    assert.equal(await page.getByTestId('map-link-now').textContent(), `This map is Linkton, a city on ${on}.`);
    assert.match(await page.getByTestId('map-crumb').textContent() ?? '', new RegExp(`^Linkton, a city on ${on.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    await h.saved();
    assert.match(await st(() => (window as any).__mapmaker.store.journal.undoLabel as string), /^Link "Linkton" as "Linkton", a city new on/);
    const city = await st(() => (window as any).__mapmaker.store.world.all('entity').find((e: any) => e.name === 'Linkton' && e.type_id === 'settlement')?.id as string);
    assert.ok(city, 'the city is in the project\'s lists at once');
    // The Maps list: the linked map under the map it is on.
    if (await page.getByTestId('dock-tab-maps').count()) await page.getByTestId('dock-tab-maps').first().click(); // (D530: on a flat map, Layers in front)
    assert.equal(await page.getByTestId('map-row-Linkton').getAttribute('data-depth'), '1');
    // Not on that map yet: "Place it" opens the wider map in History with the city in hand.
    await page.getByTestId('map-link-place').click();
    await page.waitForFunction(() => (window as any).__mapmaker.store.tool === 'place');
    assert.deepEqual(await st(() => { const s = (window as any).__mapmaker.store; return [s.world.get('map_space', s.spaceId).name, s.pageNow(), s.placeValue]; }), [on, 'history', city]);
    // From the city's side: its Properties name its map and open it; a second map is made for it, linked from the start.
    await st(() => { const s = (window as any).__mapmaker.store; s.set({ tool: 'select', selection: { kind: 'entity', id: s.world.all('entity').find((e: any) => e.name === 'Linkton' && e.type_id === 'settlement').id } }); });
    await page.getByTestId('thing-map-open-Linkton').waitFor();
    await page.getByTestId('thing-map-create').click();
    await page.getByTestId('link-create-dialog').waitFor();
    assert.equal(await page.getByTestId('link-create-name').inputValue(), 'Linkton');
    assert.equal(await page.getByTestId('link-create-size').inputValue(), 'city');
    await page.getByTestId('link-create-name').fill('Linkton of old');
    await page.getByTestId('link-create-ok').click();
    await page.getByTestId('map-link-now').waitFor();
    assert.deepEqual(await st(() => { const s = (window as any).__mapmaker.store; return [s.world.get('map_space', s.spaceId).name, s.pageNow(), s.world.get('map_space', s.spaceId).kind]; }), ['Linkton of old', 'map', 'plane']);
    assert.equal(await page.getByTestId('map-link-now').textContent(), `This map is Linkton, a city on ${on}.`);
    await h.screenshot('links-between-maps');
    // The crumb opens the wider map at the city.
    await page.getByTestId('map-crumb').click();
    await page.waitForFunction((id) => { const s = (window as any).__mapmaker.store; return s.selection?.kind === 'entity' && s.selection.id === id; }, city);
    assert.equal(await st(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId).name as string; }), on);
    // Unlink takes the link away and nothing else; undo brings it back.
    await st(() => { const s = (window as any).__mapmaker.store; s.openMap(s.world.all('map_space').find((m: any) => m.name === 'Linkton').id); s.set({ selection: null }); });
    await page.getByTestId('map-link-unlink').click();
    await page.getByTestId('map-link').waitFor();
    assert.equal(await page.getByTestId('map-crumb').count(), 0);
    assert.ok(await st(() => (window as any).__mapmaker.store.world.all('entity').some((e: any) => e.name === 'Linkton' && e.type_id === 'settlement')), 'the city stays');
    await page.getByTestId('undo').click();
    await page.getByTestId('map-crumb').waitFor();
    assert.equal(await st(() => (window as any).__mapmaker.store.world.all('map_space').length as number), was.maps + 2);
    // (Back on the map the steps before worked on.)
    await st(() => { const s = (window as any).__mapmaker.store; s.set({ tool: 'select' }); });
    await page.evaluate((id) => (window as any).__mapmaker.store.openMap(id), was.spaceId);
    await page.getByTestId('studio-history').click();
  });

  await h.step('The projects page (D372): the project\'s picture taken as it closes; duplicated, renamed, its information and location; deleted to Recently deleted, restored, deleted for good', async () => {
    await page.getByTestId('menu-file').click();
    await page.getByRole('menuitem', { name: 'Open or start a project…' }).click();
    const tile = page.locator('.project-row', { hasText: 'Workflows Test' });
    await tile.waitFor();
    // (D440) A popup over the open project, which stays open behind it and is marked; Escape closes it, nothing changed.
    assert.match(await page.getByTestId('projects-popup').getAttribute('class') ?? '', /\bover\b/);
    assert.equal(await page.getByTestId('map-canvas').count(), 1, 'the project still open behind the popup');
    assert.equal(await tile.getByTestId('pp-open-now').count(), 1, 'the open project marked');
    await page.keyboard.press('Escape');
    await page.getByTestId('projects-popup').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => (window as any).__mapmaker.store.projectId), 'Workflows Test');
    await page.getByTestId('menu-file').click();
    await page.getByRole('menuitem', { name: 'Open or start a project…' }).click();
    await tile.waitFor();
    // The open project's folder is in use: not deleted from here (renamed it is, D555).
    await tile.click({ button: 'right' });
    assert.equal(await page.getByTestId('pm-rename').isDisabled(), false, 'renamed too: closed and opened again (D555)');
    assert.equal(await page.getByTestId('pm-delete').isDisabled(), true);
    await page.keyboard.press('Escape');
    // The picture: the working view, kept in the project's folder (fetched again once taken).
    await page.waitForFunction(() => [...document.querySelectorAll('.project-row img')].some((i) => (i as HTMLImageElement).naturalWidth === 640), null, { timeout: 30000 });
    // A picture of one's own (D373): any picture file, cut to the tile's shape; then the map's own again.
    const picture = () => page.evaluate(async () => { const i = document.querySelector('.project-row img') as HTMLImageElement; return [i.naturalWidth, i.naturalHeight]; });
    await tile.click({ button: 'right' });
    await page.getByTestId('pm-thumbnail').click();
    await page.getByTestId('pp-thumbnail-file').setInputFiles(join(ROOT, 'data/solar-textures/2k_mars.jpg'));
    await page.waitForFunction(() => (document.querySelector('.project-row img') as HTMLImageElement | null)?.naturalWidth === 1280, null, { timeout: 15000 });
    assert.deepEqual(await picture(), [1280, 720], 'the 2:1 picture cut to 16:9');
    await tile.click({ button: 'right' });
    await page.getByTestId('pm-thumbnail-map').click();
    await page.waitForFunction(() => (document.querySelector('.project-row img') as HTMLImageElement | null)?.naturalWidth === 640, null, { timeout: 15000 });
    // Right click: Duplicate.
    await tile.click({ button: 'right' });
    await page.getByTestId('pm-duplicate').click();
    const copy = page.locator('.project-row', { hasText: 'Workflows Test copy' });
    await copy.waitFor();
    // F2 renames the chosen one in place.
    await copy.click();
    await page.keyboard.press('F2');
    await page.getByTestId('pp-rename').fill('Workflows Spare');
    await page.keyboard.press('Enter');
    const spare = page.locator('.project-row', { hasText: 'Workflows Spare' });
    await spare.waitFor();
    assert.equal(await page.locator('.project-row', { hasText: 'Workflows Test copy' }).count(), 0);
    // Its information: what is in it and where it is.
    await spare.click();
    await page.getByTestId('pp-info-toggle').click();
    await page.getByTestId('pp-info').getByText('Events').waitFor();
    assert.match(await page.getByTestId('pp-path').textContent() ?? '', /Workflows Spare\.mapmaker$/);
    await h.screenshot('projects-page');
    await page.getByTestId('pp-info-toggle').click();
    // Delete asks first, then the project waits in Recently deleted; restored; deleted again and for good.
    await page.keyboard.press('Delete');
    await page.getByTestId('pp-delete-ok').click();
    await spare.waitFor({ state: 'detached' });
    await page.getByTestId('pp-view-deleted').click();
    await page.getByTestId('restore-Workflows Spare').click();
    await page.getByTestId('pp-view-home').click();
    await spare.waitFor();
    await spare.click({ button: 'right' });
    await page.getByTestId('pm-delete').click();
    await page.getByTestId('pp-delete-ok').click();
    await page.getByTestId('pp-view-deleted').click();
    await page.getByTestId('purge-Workflows Spare').click();
    await page.getByTestId('pp-purge-ok').click();
    await page.getByTestId('deleted-Workflows Spare').waitFor({ state: 'detached' });
    assert.deepEqual(await page.evaluate(async () => (await (await fetch('/api/deleted')).json()).length), 0);
    // The project itself is as it was: a double click goes back to it (the popup only closes).
    await page.getByTestId('pp-view-home').click();
    await tile.dblclick();
    await page.getByTestId('projects-popup').waitFor({ state: 'detached' });
    await page.getByTestId('map-canvas').waitFor();
    // File › Close project: the popup alone, as at the start; the project opened from it again.
    await page.getByTestId('menu-file').click();
    await page.getByRole('menuitem', { name: 'Close project' }).click();
    await tile.waitFor();
    assert.doesNotMatch(await page.getByTestId('projects-popup').getAttribute('class') ?? '', /\bover\b/);
    assert.equal(await page.getByTestId('map-canvas').count(), 0);
    assert.equal(await tile.getByTestId('pp-open-now').count(), 0);
    await tile.dblclick();
    await page.getByTestId('home-continue').click();
    await page.getByTestId('map-canvas').waitFor();
  });
  await h.finish();
} catch (e) {
  await h.finish(e);
}
