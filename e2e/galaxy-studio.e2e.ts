// The Galaxy Studio (D384 on; plan D383, docs/research/galaxy-studio/PLAN.md). Run after building:
//   node --disable-warning=ExperimentalWarning e2e/galaxy-studio.e2e.ts
// First, today's galaxies drawn by the graphics card at three views, against the pictures kept when the studio began
// (D384: the same within half a level in 255 on average; their numbers are checked in Node, test/galaxy-legacy.test.ts).
// GALAXY_FINGERPRINTS=write keeps new pictures (only with a decision entry saying why). Then the studio, clicked through
// at the user's window size (1,916 × 1,118) with small pictures of each screen in e2e/output/galaxy-studio.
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
}

main().then(() => h.finish(), (e) => h.finish(e));
