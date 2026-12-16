// The Galaxy Studio (D384 on; plan D383, docs/research/galaxy-studio/PLAN.md). Run after building:
//   node --disable-warning=ExperimentalWarning e2e/galaxy-studio.e2e.ts
// First, today's galaxies drawn by the graphics card at three views, against the pictures kept when the studio began
// (D384: the same within half a level in 255 on average; their numbers are checked in Node, test/galaxy-legacy.test.ts).
// GALAXY_FINGERPRINTS=write keeps new pictures (only with a decision entry saying why). Then the studio, clicked through
// at the user's window size (1,916 × 1,118) with small pictures of each screen in e2e/output/galaxy-studio; then (D385,
// GALAXY_STUDIO_ONLY=keys) its undo, the map's keys kept out of both studios, Escape, the work kept on closing and the
// note after it, Use and Apply (never below a kept map's highest held star system).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import { Harness, ROOT, encodePng } from './harness.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
const h = new Harness('galaxy-studio', 4431);
const REF = join(ROOT, 'e2e', 'reference', 'galaxy-stills');
const WRITE = process.env.GALAXY_FINGERPRINTS === 'write';
const ONLY = process.env.GALAXY_STUDIO_ONLY;

const GALAXIES: Array<[string, Record<string, unknown>]> = [
  ['milkyway', { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }],
  ['own-default', { kind: 'invented', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }],
  ['own-two-arms', { kind: 'invented', seed: 3, systems: 600, arms: 2, pitch: 14, radiusLy: 50000, bar: false }],
];
const VIEWS: Array<[string, Record<string, unknown>]> = [
  ['above', { lon: -60, lat: 89.9, zoom: 0, rotation: 0, projection: 'equirectangular' }],
  ['tilted', { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' }],
  ['side', { lon: -60, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' }],
];
const W = 240, H = 150;

async function main(): Promise<void> {
  await h.open();
  const { page } = h;

  if (!ONLY || ONLY === 'stills') await h.step('today\'s galaxies drawn by the graphics card as when the studio began: three galaxies, three views (D384)', async () => {
    mkdirSync(REF, { recursive: true });
    const report: string[] = [];
    for (const [gname, g] of GALAXIES) for (const [vname, cam] of VIEWS) {
      const rgb = await h.hook<number[] | null>('galaxyStill', g, cam, W, H, 12);
      assert.ok(rgb, 'the test browser draws the galaxy in three dimensions');
      const now = Uint8Array.from(rgb), file = join(REF, `${gname}-${vname}.rgb.z`);
      writeFileSync(join(h.out, `still-${gname}-${vname}.png`), encodePng(W, H, now));
      if (WRITE) { writeFileSync(file, deflateSync(now)); continue; }
      assert.ok(existsSync(file), `a kept picture of ${gname} ${vname}`);
      const kept = inflateSync(readFileSync(file));
      const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex').slice(0, 16);
      let sum = 0, most = 0;
      for (let i = 0; i < now.length; i++) { const d = Math.abs(now[i] - kept[i]); sum += d; most = Math.max(most, d); }
      const mean = sum / now.length;
      report.push(`${gname} ${vname}: ${hash(now) === hash(kept) ? 'identical' : `mean ${mean.toFixed(3)}, most ${most}`}`);
      assert.ok(mean <= 0.5, `${gname} from ${vname}: on average ${mean.toFixed(3)} levels from the kept picture (at most 0.5)`);
    }
    console.log(report.join('; '));
  });

  // (Waited for by the clock: without a graphics card the test browser sharpens a picture this size in minutes.)
  const sharp = () => page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-done') === '1', undefined, { timeout: 900000, polling: 1000 });
  const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
  const maps = () => page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').length as number);

  if (!ONLY || ONLY === 'studio') await h.step('the Galaxy Studio from the New map page: Beta ?, its layout at 1,916 × 1,118, today\'s settings, the views, the whole screen; closed, nothing made (D384)', async () => {
    // (A new project: its first map is chosen on the New map page.)
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Galaxies');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').check();
    assert.match((await page.getByTestId('beta-galaxy').getAttribute('title'))!, /Galaxy Studio is being built/);
    await page.getByTestId('new-map-galaxy-studio').waitFor();
    await page.getByTestId('new-map-galaxy-arms').waitFor();
    await h.screenshot('new-map-page');
    const before = await maps();
    await page.getByTestId('new-map-name').fill('The Veil of Aurin');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    assert.equal(await page.getByTestId('gs-name').inputValue(), 'The Veil of Aurin');
    assert.match((await page.getByTestId('gs-beta').getAttribute('title'))!, /In beta/);
    assert.equal(await page.getByTestId('gs-finish').textContent(), 'Use this galaxy for a new map');
    // The layout (the plan, section 2): a header of 48 px, the steps 340 px wide, what it is 300 px wide, the picture between.
    const head = await page.locator('.gs-head').boundingBox(), left = await page.locator('.gs-left').boundingBox(), right = await page.locator('.gs-right').boundingBox(), pic = await box('gs-picture');
    assert.equal(Math.round(head!.height), 48);
    assert.equal(Math.round(left!.width), 340);
    assert.equal(Math.round(right!.width), 300);
    assert.ok(pic.width > 1200 && pic.height > 900, `the picture ${Math.round(pic.width)} × ${Math.round(pic.height)}`);
    console.log(`  (the picture: ${Math.round(pic.width)} × ${Math.round(pic.height)} px)`);
    assert.deepEqual(await page.locator('.gs-steps button').allTextContents(), ['1Shape', '2Arms', '3Map']);
    const t0 = Date.now();
    await sharp();
    console.log(`  (sharp in ${((Date.now() - t0) / 1000).toFixed(0)} s without a graphics card)`);
    await h.screenshot('studio-shape');
    // Today's settings change the galaxy: no bar, larger; four arms to two, more open.
    await page.getByTestId('gs-bar-none').click();
    assert.equal(await page.getByTestId('gs-value-bar').textContent(), 'none');
    await page.getByTestId('gs-control-size').fill('800');
    assert.match((await page.getByTestId('gs-value-size').textContent())!, /light-years across/);
    await page.getByTestId('gs-step-arms').click();
    await page.getByTestId('gs-control-arms').fill('2');
    await page.getByTestId('gs-control-winding').fill('24');
    assert.equal(await page.getByTestId('gs-value-arms').textContent(), '2');
    assert.match((await page.getByTestId('gs-about').textContent())!, /2 arms, wound open \(24°\), without a bar/);
    await sharp();
    await h.screenshot('studio-arms');
    // The views: from the side; drag to turn (no view chosen then); the whole screen and back.
    await page.getByTestId('gs-view-side').click();
    await sharp();
    await h.screenshot('studio-side');
    const c = await box('gs-canvas');
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    await page.mouse.move(c.x + c.width / 2 + 80, c.y + c.height / 2 + 120, { steps: 4 });
    await page.mouse.up();
    assert.equal(await page.locator('.gs-viewbar button.on').count(), 0, 'turned by hand: no view chosen');
    await page.getByTestId('gs-view-tilted').click();
    await page.getByTestId('gs-whole-screen').click();
    const whole = await box('gs-picture');
    assert.ok(whole.width > 1900 && whole.height > 1060, `the whole screen ${whole.width} × ${whole.height}`);
    await sharp();
    await h.screenshot('studio-whole-screen');
    await page.getByTestId('gs-whole-screen').click();
    await page.getByTestId('gs-step-map').click();
    await page.getByTestId('gs-control-systems').fill('1200');
    assert.equal(await page.getByTestId('gs-value-systems').textContent(), '1,200');
    // Closed by ×: nothing made (the work kept on closing, and Use, come in step 1b).
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    assert.equal(await maps(), before, 'no map made');
  });

  if (!ONLY || ONLY === 'studio') await h.step('the Galaxy Studio from a galaxy map and from its properties: the map\'s own settings, arms, winding and pattern number fixed on a kept map (D384)', async () => {
    await page.getByTestId('new-map-galaxy-arms').fill('3');
    await page.getByTestId('new-map-galaxy-seed').fill('5');
    await page.getByRole('button', { name: 'Make one now' }).click();
    await page.getByTestId('galaxy-edit').click({ timeout: 300000 });
    await page.getByTestId('galaxy-studio').waitFor();
    assert.equal(await page.getByTestId('gs-finish').textContent(), 'Apply to this map');
    await page.getByTestId('gs-step-arms').click();
    assert.equal(await page.getByTestId('gs-value-arms').textContent(), '3');
    assert.equal(await page.getByTestId('gs-value-seed').textContent(), '5');
    assert.equal(await page.getByTestId('gs-control-arms').isDisabled(), true, 'arms fixed on a kept map');
    assert.equal(await page.getByTestId('gs-control-seed').isDisabled(), true, 'the pattern fixed on a kept map');
    await sharp();
    await h.screenshot('studio-kept-map');
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    // From its properties (nothing chosen).
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    const link = page.getByTestId('open-galaxy-studio');
    if (!(await link.isVisible())) await page.getByTestId('dock-tab-properties').first().click().catch(() => undefined);
    await link.click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-close').click();
    // The Milky Way has no Edit the galaxy… (Make a galaxy like this one… comes in step 9).
  });

  if (!ONLY || ONLY === 'keys') await h.step('both studios keep the map\'s keys out; the Galaxy Studio\'s undo, Escape, work kept on closing, the note, Apply never below a held system, Use (D385)', async () => {
    const settings = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy; });
    // (Without a graphics card the test browser draws the galaxy on its main thread: clicks wait for a frame.)
    page.setDefaultTimeout(300000);
    const journal = () => page.evaluate(() => (window as any).__mapmaker.store.journal.head as number);
    // A project with a galaxy map made at once, a country holding its star system 1340 (number 341), and the country chosen.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Keys');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').check();
    await page.getByTestId('new-map-name').fill('The Aurin Reach');
    await page.getByRole('button', { name: 'Make one now' }).click();
    await page.getByTestId('galaxy-edit').waitFor({ timeout: 300000 });
    const holder = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, c = (window as any).__mapmaker.bench.commands;
      const id = s.execute((w: any) => c.createEntity(w, { type_id: 'polity', name: 'Veyra', color: '#c04040' }));
      s.execute((w: any) => c.holdStars(w, { spaceId: s.spaceId, stars: [1340, 1341], entity: id, mode: { kind: 'change', t: s.time } }));
      s.set({ selection: { kind: 'entity', id } });
      return id as string;
    });
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return !s.saving && s.journal.head >= 3; }).catch(() => undefined);
    await page.waitForTimeout(1500);
    const maps0 = await maps(), steps0 = await journal();

    // The map's keys do nothing behind the studio (before: Ctrl+Z here undid the project behind it).
    await page.getByTestId('galaxy-edit').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.locator('.gs-right').click({ position: { x: 5, y: 5 } });
    for (const key of ['Control+z', 'Control+y', 'Delete', 'Control+e', 'Control+d', ' ', ',', '.', 'Alt+2', 'Alt+4', 'Control+Shift+z']) await page.keyboard.press(key);
    const after = await page.evaluate((hid) => { const s = (window as any).__mapmaker.store; return { dialog: s.dialog, entity: !!s.world.get('entity', hid), playing: s.historyPlay.on, studio: s.studioNow() }; }, holder);
    assert.equal(after.dialog, 'galaxy-studio', 'the studio stays open (no other dialog opened)');
    assert.ok(after.entity, 'Delete did not remove the chosen country');
    assert.equal(after.playing, false, 'Space did not play the history behind');
    assert.equal(await maps(), maps0, 'no map removed');
    assert.equal(await journal(), steps0, 'the project untouched');
    assert.equal(await page.getByTestId('gs-undo').isDisabled(), true);

    // The studio's own undo: each change a step; Ctrl+Z and Ctrl+Y act on the studio.
    await page.getByTestId('gs-bar-none').click();
    await page.getByTestId('gs-control-size').fill('800');
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /^Undo: Size: 100,000 light-years → /);
    await page.locator('.gs-right').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    assert.match((await page.getByTestId('gs-value-size').textContent())!, /^100,000 light-years/);
    assert.equal(await page.getByTestId('gs-value-bar').textContent(), 'none');
    await page.keyboard.press('Control+y');
    assert.doesNotMatch((await page.getByTestId('gs-value-size').textContent())!, /^100,000 light-years/);
    await page.getByTestId('gs-undo').click();
    await page.getByTestId('gs-redo').click();
    assert.match((await page.getByTestId('gs-finish-line').textContent())!, /One holder holds 2 star systems .*they move out with the galaxy's size/);
    // Never below the highest held star system, saying why.
    await page.getByTestId('gs-step-map').click();
    await page.getByTestId('gs-control-systems').fill('100');
    assert.equal(await page.getByTestId('gs-value-systems').textContent(), '342');
    assert.match((await page.getByTestId('gs-least').textContent())!, /At least 342 on this map: star system number 342 \(.+\) is held or on a lane/);
    await page.getByTestId('gs-step-shape').click();
    await sharp();
    await h.screenshot('1b-studio-shape-changed');
    // Escape: the whole screen closes, then nothing: never the studio.
    await page.getByTestId('gs-whole-screen').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.gs.whole').count(), 0, 'Escape left the whole screen');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByTestId('galaxy-studio').count(), 1, 'Escape never closes the studio');
    assert.equal(await journal(), steps0, 'the project still untouched');

    // × keeps the work: the note on the map; the map as it was.
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    assert.equal(await page.getByTestId('studio-note-text').textContent(), 'Your galaxy changes are kept, not on the map yet');
    assert.equal((await settings()).bar, true, 'the map unchanged');
    await page.waitForTimeout(20000);
    await h.screenshot('1b-note-after-closing');
    // Back to the studio: where it left off, its undo with it.
    await page.getByTestId('studio-note-back').click();
    await page.getByTestId('galaxy-studio').waitFor();
    assert.match((await page.getByTestId('gs-resumed').textContent())!, /Where you left off \(3 changes not applied\)/);
    assert.equal(await page.getByTestId('gs-value-bar').textContent(), 'none');
    assert.equal(await page.getByTestId('gs-undo').isDisabled(), false, 'the undo kept with the draft');
    await page.getByTestId('gs-close').click();
    // Apply now, from the note: one step on the map, which Ctrl+Z takes back (the studio closed, the map's keys work again).
    await page.getByTestId('studio-note-apply').click();
    await page.getByTestId('studio-note').waitFor({ state: 'detached' });
    const applied = await settings();
    assert.equal(applied.bar, false);
    assert.equal(applied.systems, 342);
    await page.waitForFunction((n) => (window as any).__mapmaker.store.journal.head === n + 1, steps0);
    await page.waitForTimeout(1000);
    assert.equal(await journal(), steps0 + 1, 'one step');
    await page.locator('body').click({ position: { x: 960, y: 600 } }).catch(() => undefined);
    await page.evaluate(() => (window as any).__mapmaker.store.set({ selection: null }));
    await page.keyboard.press('Control+z');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.bar === true; });
    await page.keyboard.press('Control+y');
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.bar === false; });
    // Apply from the studio itself, renamed in the same step.
    await page.getByTestId('galaxy-edit').click();
    await page.getByTestId('galaxy-studio').waitFor();
    assert.equal(await page.getByTestId('gs-resumed').count(), 0, 'nothing left from before');
    assert.equal(await page.getByTestId('gs-finish').isDisabled(), true, 'nothing to apply');
    await page.getByTestId('gs-bar-bar').click();
    await page.getByTestId('gs-name').fill('The Aurin Spiral');
    await page.getByTestId('gs-finish').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    assert.equal((await settings()).bar, true);
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId).name; }), 'The Aurin Spiral');
    assert.equal(await page.getByTestId('studio-note').count(), 0);

    // A new galaxy: × keeps its design; the New map page says so; Use it for a new map makes one.
    await page.evaluate(() => (window as any).__mapmaker.store.openGallery());
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').check();
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-step-arms').click();
    await page.getByTestId('gs-control-arms').fill('2');
    await page.getByTestId('gs-close').click();
    assert.equal(await page.getByTestId('studio-note-text').textContent(), 'Your galaxy design is kept, not made into a map yet');
    await page.getByTestId('new-map-galaxy-kept').waitFor();
    const maps1 = await maps();
    await page.getByTestId('studio-note-apply').click();
    await page.waitForFunction((n) => (window as any).__mapmaker.store.world.all('map_space').length === n + 1, maps1);
    assert.equal((await settings()).arms, 2);

    // The Planet Studio: the same guard (Ctrl+Z no longer removes the map made before), Escape, its work kept on ×.
    await page.evaluate(() => (window as any).__mapmaker.store.openGallery());
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-sim').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('planet-studio').waitFor();
    const maps2 = await maps(), steps2 = await journal();
    await page.locator('.studio-head h2').click();
    for (const key of ['Control+z', 'Control+z', 'Delete', 'Control+e', 'Alt+3', ' ', 'Escape']) await page.keyboard.press(key);
    assert.equal(await maps(), maps2, 'Ctrl+Z in the Planet Studio no longer removes a map');
    assert.equal(await journal(), steps2);
    assert.equal(await page.getByTestId('planet-studio').count(), 1, 'Escape never closes the studio');
    await page.getByTestId('studio-preset-ocean').click();
    await page.getByTestId('studio-close').click();
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    assert.equal(await page.getByTestId('studio-note-text').textContent(), 'Your planet design is kept, not made into a map yet');
    await page.getByTestId('studio-note-back').click();
    await page.getByTestId('planet-studio').waitFor();
    await page.getByTestId('studio-resumed').waitFor();
    await page.getByTestId('studio-close').click();
    await page.getByTestId('studio-note-hide').click();
    assert.equal(await page.getByTestId('studio-note').count(), 0);
  });
}

main().then(() => h.finish(), (e) => h.finish(e));
