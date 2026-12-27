// The Galaxy Studio (D489 on; plan D488, docs/research/galaxy-studio/PLAN.md). Run after building:
//   node --disable-warning=ExperimentalWarning e2e/galaxy-studio.e2e.ts
// First, today's galaxies drawn by the graphics card at three views, against the pictures kept when the studio began (renewed
// at step 9c, D916: older galaxies drawn as look 5)
// (D489: the same within half a level in 255 on average; their numbers are checked in Node, test/galaxy-legacy.test.ts).
// GALAXY_FINGERPRINTS=write keeps new pictures (only with a decision entry saying why). Then the studio, clicked through
// at the user's window size (1,916 × 1,118) with small pictures of each screen in e2e/output/galaxy-studio; then (D490,
// GALAXY_STUDIO_ONLY=keys) its undo, the map's keys kept out of both studios, Escape, the work kept on closing and the
// note after it, Use and Apply (never below a kept map's highest held star system). Then (D491) GALAXY_STUDIO_ONLY=agree:
// the quick picture against the 3D from four views (the plan's measure: ring means within 3 levels in 255, blue over red
// within 0.03); GALAXY_STUDIO_ONLY=drag: a dial dragged (the quick picture follows, timed; the 3D takes over after), the
// 3D at low detail as on a graphics card, and the map's Brightness changed without its light gathered again. Then
// (D900) GALAXY_STUDIO_ONLY=slices: the computer test's galaxy part (every slice within its time, the memory held);
// the card lost on purpose, as a reset would, in the studio, on the map and during a render (the render goes on from
// the tiles made and matches one made whole). The drag step times the first touch after the 3D began at rest. Then
// (D902) GALAXY_STUDIO_ONLY=ride: a galaxy made in the studio, realms held on it, its arms and winding changed on the kept
// map: Apply's line from the result, every held system on the map after, no realm apart, all eight arms drawn. Since
// step 4b (D904) a galaxy made in the studio now, drawn with look 2 (its star clouds), joins the stills (its pictures
// kept with GALAXY_FINGERPRINTS=add, which writes only those missing) and the quick picture's agreement with the 3D.
// Since step 5a (D905) a galaxy made in the studio then, drawn with look 3 (the dust its clouds place, colours from star
// ages), joins them too (look 2's kept as one made at step 4b). Since step 5b (D906) one made now, drawn with look 4 (look 3
// through a Hubble-like camera: stars in front, the sky's level and grain; one exposure for every view; the dust's clumps
// never repeating), joins the stills, the agreement of the quick picture with the 3D and the face-on picture's check.
// Then (D909, step 6a) GALAXY_STUDIO_ONLY=final: the one final path: a picture in tiles against the same drawn whole,
// close in (close maps in use), from above and tilted; a poster (PNG) and a zoomable picture written in pieces and read
// back against the render; the poster window on a galaxy map (tiny pictures, `setTinyFinals`); the studio beside a big
// picture: its 3D waits, its quick picture follows a dial dragged, the big picture's pixels as beside the studio at
// rest; the map's 3D waiting, said at its foot. GALAXY_FINAL_FROM=files starts at the files, =sharing at the studio.
// Then (D910, step 6b) GALAXY_STUDIO_ONLY=shots: a galaxy map's shots through the one final path: a frame in pieces against
// the same frame drawn whole; a shot of three frames exported with its layers (the whole, the background, the texts):
// the galaxy drawn once, the background and the texts stacked giving back the whole, the galaxy the same pixels in both;
// see-through, the galaxy's two forms; at full size, an SVG frame whose picture of the galaxy is the frame's, opened
// again by the browser as the frame; "Draft (as today)": nothing through the final path, a frame as today's still.
// GALAXY_SHOTS_FROM=export starts at the export, =draft at the draft.
// Then (D911, step 6d) GALAXY_STUDIO_ONLY=resume: Stop and Resume: a render held (its tiles kept, the card let go),
// resumed from the studio's header, against the same made whole; a poster held and resumed against it made at once,
// giving the map its photograph; Presentation's tabs and layers on a map of space.
// Then (D913, step 7b) GALAXY_STUDIO_ONLY=starts; (D914, step 8a) GALAXY_STUDIO_ONLY=smooth: the round and lens-shaped starts;
// (D917, step 11a) GALAXY_STUDIO_ONLY=rings: the Rings page.
// (D920, step 14a) GALAXY_STUDIO_ONLY=around: the faint starts, the dials round the galaxy, the Little galaxies card.
// (D921, step 16a) GALAXY_STUDIO_ONLY=brush: the brushes painted on the picture, kept, the same at every size.
// (D3027) GALAXY_STUDIO_ONLY=topics: the bar of topics, what the kind moved.
// (D3031) GALAXY_STUDIO_ONLY=moving: a map's galaxy moved with the mouse, a picture taken in the middle of it beside the finished one of the same camera.
// (D922, step 17b) GALAXY_STUDIO_ONLY=film: a film of a galaxy beyond nature reached in counted moves from the New map
// page; a tiny film round it, held by the header's Stop and resumed, saved; one exposure, no flicker; and through it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import { Harness, ROOT, encodePng, decodePNG, compositeOver } from './harness.ts';
import { makeSpaceView } from '../src/space/space-view.ts';
import { galaxyModel, galaxyCatalogue, heldMoves, type GalaxySettings, type HeldStar } from '../src/space/galaxy.ts';
import { armNames, newDesign, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { galaxyShapeKey } from '../src/space/galaxy-look.ts';

process.env.MAPMAKER_E2E_VIEWPORT ??= '1916x1118';
// (D911: GALAXY_PORT for a second run beside another; its folders its own, D3011.)
const h = new Harness(process.env.GALAXY_PORT ? `galaxy-studio-${process.env.GALAXY_PORT}` : 'galaxy-studio', Number(process.env.GALAXY_PORT ?? 4431));
const REF = join(ROOT, 'e2e', 'reference', 'galaxy-stills');
const WRITE = process.env.GALAXY_FINGERPRINTS === 'write', ADD = process.env.GALAXY_FINGERPRINTS === 'add';
const ONLY = process.env.GALAXY_STUDIO_ONLY;
// (D3014) With look 6 (as the software is, D3029): a draft is a finished picture with one ray, and one no larger than a map is drawn in one go, so what is to be stopped half way is larger.
const LOOK6 = process.env.GALAXY_LOOK6 !== 'off';
// (D911) Several steps at once: GALAXY_STUDIO_ONLY=face,ride.
const ONLY_LIST = ONLY?.split(',');
const only = (k: string): boolean => !ONLY_LIST || ONLY_LIST.includes(k);

const GALAXIES: Array<[string, Record<string, unknown>]> = [
  ['milkyway', { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }],
  ['own-default', { kind: 'invented', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }],
  ['own-two-arms', { kind: 'invented', seed: 3, systems: 600, arms: 2, pitch: 14, radiusLy: 50000, bar: false }],
];
/** A galaxy made in the studio at step 4b (D904): look 2, its star clouds. */
const SIX = { kind: 'invented', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true } as const;
const NEW = newDesign(SIX, 1);
const LOOK2: [string, Record<string, unknown>] = ['studio-new', { ...SIX, v: 2, design: { ...NEW, gen: { ...NEW.gen, look: 2 } } }];
/** One made at step 5a (D905): look 3, the dust its clouds place, colours from star ages. */
const LOOK3: [string, Record<string, unknown>] = ['studio-5a', { ...SIX, v: 2, design: { ...NEW, gen: { ...NEW.gen, look: 3 } } }];
/**
 * One made at step 5b (D906): look 4, look 3 through a Hubble-like camera, one exposure for every view. From step 9a
 * (D915) drawn as look 5, with the new way of drawing arms (decision 1, D908: looks follow the app): its stills renewed
 * with that decision entry.
 */
const LOOK4: [string, Record<string, unknown>] = ['studio-5b', { ...SIX, v: 2, design: { ...NEW, gen: { ...NEW.gen, look: 4 } } }];
const VIEWS: Array<[string, Record<string, unknown>]> = [
  ['above', { lon: -60, lat: 89.9, zoom: 0, rotation: 0, projection: 'equirectangular' }],
  ['tilted', { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' }],
  ['side', { lon: -60, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' }],
];
const W = 240, H = 150;

async function main(): Promise<void> {
  await h.open();
  const { page } = h;
  // (D3029: as the software is, each galaxy drawn by the look its number says, but those of the new look small ones, so that the steps take minutes and not hours without a
  // graphics card. GALAXY_LOOK6=on: whole ones; =off: the new look off, as it was tested before it was in the software.)
  await page.evaluate((v) => (window as any).__mapmaker.setLook6(v === 'on' ? 'shipped' : v === 'off' ? false : 'tiny'), process.env.GALAXY_LOOK6 ?? '');

  // (D916, step 9c: today's galaxies and the studio's made at steps 4b and 5a drawn as look 5 on their own shapes, decision 1:
  // their 15 pictures renewed with that decision entry; look 4's 3 as at step 9a.)
  if (only('stills')) await h.step('today\'s galaxies drawn by the graphics card as kept: three galaxies, three views (D489; renewed D915, D916)', async () => {
    mkdirSync(REF, { recursive: true });
    const report: string[] = [];
    for (const [gname, g] of [...GALAXIES, LOOK2, LOOK3, LOOK4]) for (const [vname, cam] of VIEWS) {
      const rgb = await h.hook<number[] | null>('galaxyStill', g, cam, W, H, 12);
      assert.ok(rgb, 'the test browser draws the galaxy in three dimensions');
      const now = Uint8Array.from(rgb), file = join(REF, `${gname}-${vname}.rgb.z`);
      writeFileSync(join(h.out, `still-${gname}-${vname}.png`), encodePng(W, H, now));
      if (WRITE || (ADD && !existsSync(file))) { writeFileSync(file, deflateSync(now)); report.push(`${gname} ${vname}: kept`); continue; }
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
  // (D3027: the bar of topics; the button that makes the map stands on the Map page.)
  const topic = async (t: string) => { await page.getByTestId(`gs-topic-${t}`).click(); await page.getByTestId(`gs-panel-${t}`).waitFor(); };
  const finish = async () => { await topic('map'); await page.getByTestId('gs-finish').click(); };
  const sharp = () => page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-done') === '1', undefined, { timeout: 900000, polling: 1000 });
  const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
  const maps = () => page.evaluate(() => (window as any).__mapmaker.store.world.all('map_space').length as number);
  /** (D3029) A map of a galaxy from before the studio, its six numbers alone, as an older project has it, opened. (Make one now makes today's, all its dials free.) */
  const keptSix = async (name: string, six: Partial<GalaxySettings> = {}) => {
    await page.evaluate(([n, g]) => {
      const m = (window as any).__mapmaker, s = m.store, id = s.execute((w: any) => m.bench.commands.createSpaceMap(w, n, 'galaxy', undefined, g));
      s.set({ spaceId: id, layerId: s.world.all('layer').find((l: any) => l.space_id === id)?.id ?? '', selection: null, tool: 'select' }); s.setCamera(s.spaceHome()); s.openPanel('viewer');
    }, [name, { ...SIX, ...six }] as const);
    await page.getByTestId('galaxy-edit').waitFor({ timeout: 300000 });
  };

  if (only('studio')) await h.step('the Galaxy Studio from the New map page: Beta ?, its layout at 1,916 × 1,118, today\'s settings, the views, the whole screen; closed, nothing made (D489)', async () => {
    // (A new project: its first map is chosen on the New map page.)
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Galaxies');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    // (Chosen from the keyboard: since the overhaul the card's Beta badge sits over its middle, where a click opens its note.)
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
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
    // The layout (the plan, section 2): a header of 48 px, the bar of topics 138 px wide, the topic's page 350, what it is 270, the picture between (D3027).
    const head = await page.locator('.gs-head').boundingBox(), bar = await page.locator('.gs-topics').boundingBox(), left = await page.locator('.gs-page').boundingBox(), right = await page.locator('.gs-right').boundingBox(), pic = await box('gs-picture');
    assert.equal(Math.round(head!.height), 48);
    assert.equal(Math.round(bar!.width), 138);
    assert.equal(Math.round(left!.width), 350);
    assert.equal(Math.round(right!.width), 270);
    assert.ok(pic.width > 1100 && pic.height > 900, `the picture ${Math.round(pic.width)} × ${Math.round(pic.height)}`);
    console.log(`  (the picture: ${Math.round(pic.width)} × ${Math.round(pic.height)} px)`);
    // (D913) A new galaxy opens on its starting points.
    assert.deepEqual(await page.locator('.gs-topic').allTextContents(), ['Start', 'Variations', 'Whole', 'Middle', 'Arms', 'New stars', 'Side view', 'Around it', 'Rings', 'Paint', 'Map']);
    await page.getByTestId('gs-panel-start').waitFor();
    await topic('whole');
    const t0 = Date.now();
    await sharp();
    console.log(`  (sharp in ${((Date.now() - t0) / 1000).toFixed(0)} s without a graphics card)`);
    await h.screenshot('studio-whole');
    // Today's settings change the galaxy: no bar, larger; four arms to two, more open.
    await topic('middle');
    await page.getByTestId('gs-bar-none').click();
    assert.equal(await page.getByTestId('gs-value-bar').textContent(), 'none');
    await topic('whole');
    await page.getByTestId('gs-control-size').fill('800');
    assert.match((await page.getByTestId('gs-value-size').textContent())!, /light-years across/);
    await topic('arms');
    await page.getByTestId('gs-control-arms').fill('2');
    await page.getByTestId('gs-control-winding').fill('24');
    assert.equal(await page.getByTestId('gs-value-arms').textContent(), '2');
    assert.match((await page.getByTestId('gs-value-winding').textContent())!, /^24° · open/);
    assert.match((await page.getByTestId('gs-what').textContent())!, /^A spiral \(Scd\) with 2 arms, about [\d,]+ light-years across\.$/);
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
    await topic('map');
    assert.equal(await page.getByTestId('gs-finish').textContent(), 'Use this galaxy for a new map');
    await page.getByTestId('gs-control-systems').fill('1200');
    assert.equal(await page.getByTestId('gs-value-systems').textContent(), '1,200');
    // Closed by ×: nothing made (the work kept on closing, and Use, come in step 1b).
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    assert.equal(await maps(), before, 'no map made');
  });

  if (only('studio')) await h.step('the Galaxy Studio from a galaxy map and from its properties: the map\'s own settings, arms, winding and pattern number fixed on a kept map (D489)', async () => {
    // (D3029: one made at once now is today's galaxy, its arms, winding and pattern free on a kept map too.)
    await page.getByTestId('new-map-galaxy-arms').fill('3');
    await page.getByTestId('new-map-galaxy-seed').fill('5');
    await page.getByRole('button', { name: 'Make one now' }).click();
    await page.getByTestId('galaxy-edit').click({ timeout: 300000 });
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('arms');
    assert.equal(await page.getByTestId('gs-value-arms').textContent(), '3');
    assert.equal(await page.getByTestId('gs-control-seed').inputValue(), '5');
    for (const k of ['arms', 'winding', 'seed']) assert.equal(await page.getByTestId(`gs-control-${k}`).isDisabled(), false, `${k} free on a map made at once`);
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    await keptSix('An older galaxy', { arms: 3, seed: 5 });
    await page.getByTestId('galaxy-edit').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('map');
    assert.equal(await page.getByTestId('gs-finish').textContent(), 'Apply to this map');
    await topic('arms');
    assert.equal(await page.getByTestId('gs-value-arms').textContent(), '3');
    assert.equal(await page.getByTestId('gs-control-seed').inputValue(), '5');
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

  if (only('topics')) await h.step('the bar of topics (D3027): every page whole without scrolling, nothing under the picture; Kind of galaxy says which pages it moved, their yellow dots, Put those back in one step', async () => {
    page.setDefaultTimeout(300000);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Topics');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    for (const t of ['start', 'variations', 'whole', 'middle', 'arms', 'stars', 'side', 'around', 'rings', 'paint', 'map']) {
      await topic(t);
      const m = await page.evaluate(() => { const e = document.querySelector('.gs-page')!; return { tall: e.scrollHeight - e.clientHeight, wide: e.scrollWidth - e.clientWidth }; });
      assert.ok(m.tall <= 0 && m.wide <= 0, `${t}: nothing to scroll (${m.tall}, ${m.wide} px over)`);
    }
    const pic = await box('gs-picture');
    assert.ok(pic.y + pic.height > 1118 - 16, 'nothing under the picture');
    // The kind moved: what it moved said under it, the moved pages dotted, the ones it left alone not.
    const value = async (t: string, k: string) => { await topic(t); return Number(await page.getByTestId(`gs-control-${k}`).inputValue()); };
    const was = { middle: await value('middle', 'middle'), winding: await value('arms', 'winding'), birth: await value('stars', 'birth') };
    await topic('whole');
    assert.equal(await page.getByTestId('gs-moved').count(), 0);
    const kind = await page.getByTestId('gs-control-kind').inputValue();
    await page.getByTestId('gs-control-kind').fill('6');
    const said = (await page.getByTestId('gs-moved').textContent())!;
    console.log(`  (${said})`);
    for (const w of ['Middle', 'Arms', 'New stars']) assert.ok(said.includes(w), `${w} in "${said}"`);
    for (const t of ['middle', 'arms', 'stars']) await page.getByTestId(`gs-dot-${t}`).waitFor();
    for (const t of ['start', 'variations', 'side', 'rings', 'paint', 'map']) assert.equal(await page.getByTestId(`gs-dot-${t}`).count(), 0, `${t}: no dot`);
    await sharp();
    await h.screenshot('topics-kind-moved-others');
    // A page opened loses its dot; the line stays under the kind.
    assert.notEqual(await value('middle', 'middle'), was.middle, 'the middle follows the kind');
    assert.equal(await page.getByTestId('gs-dot-middle').count(), 0);
    await topic('whole');
    await page.getByTestId('gs-dot-arms').waitFor();
    // Put those back: held at the values they had, the kind as moved; one step of Undo.
    await page.getByTestId('gs-put-back').click();
    assert.equal(await page.locator('.gs-dot').count(), 0, 'no dots left');
    assert.equal(await page.getByTestId('gs-moved').count(), 0);
    assert.deepEqual({ middle: await value('middle', 'middle'), winding: await value('arms', 'winding'), birth: await value('stars', 'birth') }, was, 'the values they had');
    assert.equal(await page.getByTestId('gs-dial-birth').getAttribute('data-hand'), '1', 'held, as set by hand');
    assert.equal(await value('whole', 'kind'), 6, 'the kind stays');
    await page.getByTestId('gs-undo').click();
    assert.notEqual(await value('middle', 'middle'), was.middle, 'one Undo: they follow the kind again');
    await page.getByTestId('gs-undo').click();
    assert.equal(await value('whole', 'kind'), Number(kind));
    assert.equal(await value('middle', 'middle'), was.middle);
    // Another galaxy taken after the kind was moved: no dots of the one before.
    await topic('whole');
    await page.getByTestId('gs-control-kind').fill('6');
    await topic('start');
    await page.getByTestId('gs-dot-middle').waitFor();
    await page.getByTestId('gs-start-m101').click();
    assert.equal(await page.locator('.gs-dot').count(), 0, 'a new start: no dots');
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
  });

  if (only('keys')) await h.step('both studios keep the map\'s keys out; the Galaxy Studio\'s undo, Escape, work kept on closing, the note, Apply never below a held system, Use (D490)', async () => {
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
    await keptSix('The Aurin Reach');
    const holder = await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, c = (window as any).__mapmaker.bench.commands;
      const id = s.execute((w: any) => c.createEntity(w, { type_id: 'polity', name: 'Veyra', color: '#c04040' }));
      s.execute((w: any) => c.holdStars(w, { spaceId: s.spaceId, stars: [1340, 1341], entity: id, mode: { kind: 'change', t: s.time } }));
      s.set({ selection: { kind: 'entity', id } });
      return id as string;
    });
    // (Until the last of them is in the Undo list: on a busy computer it joins late, and looked like a key's doing.)
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return !s.saving && /^Give 2 stars/.test(s.journal.undoLabel ?? ''); }).catch(() => undefined);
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
    await topic('middle');
    await page.getByTestId('gs-bar-none').click();
    await topic('whole');
    await page.getByTestId('gs-control-size').fill('800');
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /^Undo: Size: 100,000 light-years → /);
    await page.locator('.gs-right').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    assert.match((await page.getByTestId('gs-value-size').textContent())!, /^100,000 light-years/);
    await topic('middle');
    assert.equal(await page.getByTestId('gs-value-bar').textContent(), 'none');
    await page.keyboard.press('Control+y');
    // (Undo and Redo show the page of what they changed.)
    await page.getByTestId('gs-panel-whole').waitFor();
    assert.doesNotMatch((await page.getByTestId('gs-value-size').textContent())!, /^100,000 light-years/);
    await page.getByTestId('gs-undo').click();
    await page.getByTestId('gs-redo').click();
    await topic('map');
    assert.match((await page.getByTestId('gs-finish-line').textContent())!, /One holder holds 2 star systems .*they move out with the galaxy's size/);
    // Never below the highest held star system, saying why.
    await page.getByTestId('gs-control-systems').fill('100');
    assert.equal(await page.getByTestId('gs-value-systems').textContent(), '342');
    assert.match((await page.getByTestId('gs-least').textContent())!, /At least 342 on this map: star system number 342 \(.+\) is held or on a lane/);
    await topic('whole');
    await sharp();
    await h.screenshot('1b-studio-changed');
    // Escape: its inner things first (the whole screen closes, the studio stays), then the studio itself, as × does,
    // its work kept (D497; before, D490: never the studio).
    await page.getByTestId('gs-whole-screen').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.gs.whole').count(), 0, 'Escape left the whole screen');
    assert.equal(await page.getByTestId('galaxy-studio').count(), 1, 'the studio still open after the first Escape');
    await page.keyboard.press('Escape');
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    assert.equal(await page.getByTestId('kept-note-text').textContent(), 'Your galaxy changes are kept, not on the map yet');
    assert.equal(await journal(), steps0, 'the project still untouched');
    assert.equal((await settings()).bar, true, 'the map unchanged');
    // Escape again, the studio closed: nothing more goes (the note stays, no window opens).
    await page.keyboard.press('Escape');
    assert.equal(await page.getByTestId('kept-note').count(), 1);
    await page.getByTestId('kept-note-back').click();
    await page.getByTestId('galaxy-studio').waitFor();

    // × keeps the work: the note on the map; the map as it was.
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    assert.equal(await page.getByTestId('kept-note-text').textContent(), 'Your galaxy changes are kept, not on the map yet');
    assert.equal((await settings()).bar, true, 'the map unchanged');
    await page.waitForTimeout(20000);
    await h.screenshot('1b-note-after-closing');
    // Back to the studio: where it left off, its undo with it.
    await page.getByTestId('kept-note-back').click();
    await page.getByTestId('galaxy-studio').waitFor();
    assert.match((await page.getByTestId('gs-resumed').textContent())!, /Where you left off \(3 changes not applied\)/);
    await topic('middle');
    assert.equal(await page.getByTestId('gs-value-bar').textContent(), 'none');
    assert.equal(await page.getByTestId('gs-undo').isDisabled(), false, 'the undo kept with the draft');
    await page.getByTestId('gs-close').click();
    // Apply now, from the note: one step on the map, which Ctrl+Z takes back (the studio closed, the map's keys work again).
    await page.getByTestId('kept-note-apply').click();
    await page.getByTestId('kept-note').waitFor({ state: 'detached' });
    // (D901: the step a moment after, once its face-on picture is kept.)
    await page.waitForFunction((n) => (window as any).__mapmaker.store.journal.head === n + 1, steps0);
    const applied = await settings();
    assert.equal(applied.bar, false);
    assert.equal(applied.systems, 342);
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
    await topic('map');
    assert.equal(await page.getByTestId('gs-finish').isDisabled(), true, 'nothing to apply');
    await topic('middle');
    await page.getByTestId('gs-bar-bar').click();
    await page.getByTestId('gs-name').fill('The Aurin Spiral');
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    assert.equal((await settings()).bar, true);
    assert.equal(await page.evaluate(() => { const s = (window as any).__mapmaker.store; return s.world.get('map_space', s.spaceId).name; }), 'The Aurin Spiral');
    assert.equal(await page.getByTestId('kept-note').count(), 0);

    // A new galaxy: × keeps its design; the New map page says so; Use it for a new map makes one.
    await page.evaluate(() => (window as any).__mapmaker.store.openGallery());
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('arms');
    await page.getByTestId('gs-control-arms').fill('2');
    await page.getByTestId('gs-close').click();
    assert.equal(await page.getByTestId('kept-note-text').textContent(), 'Your galaxy design is kept, not made into a map yet');
    await page.getByTestId('new-map-galaxy-kept').waitFor();
    const maps1 = await maps();
    await page.getByTestId('kept-note-apply').click();
    await page.waitForFunction((n) => (window as any).__mapmaker.store.world.all('map_space').length === n + 1, maps1);
    assert.equal((await settings()).arms, 2);

    // The Planet Studio: the same guard (Ctrl+Z no longer removes the map made before); Escape closes it as × does,
    // its work kept (D497).
    await page.evaluate(() => (window as any).__mapmaker.store.openGallery());
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-newplanet').check();
    await page.getByTestId('new-map-sim').check();
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('planet-studio').waitFor();
    const maps2 = await maps(), steps2 = await journal();
    await page.locator('.studio-head h2').click();
    for (const key of ['Control+z', 'Control+z', 'Delete', 'Control+e', 'Alt+3', ' ']) await page.keyboard.press(key);
    assert.equal(await maps(), maps2, 'Ctrl+Z in the Planet Studio no longer removes a map');
    assert.equal(await journal(), steps2);
    assert.equal(await page.getByTestId('planet-studio').count(), 1, 'the studio stays open');
    await page.getByTestId('studio-start-from').click();
    await page.getByTestId('studio-preset-ocean').click();
    await page.keyboard.press('Escape');
    await page.getByTestId('planet-studio').waitFor({ state: 'detached' });
    assert.equal(await maps(), maps2, 'Escape made no map');
    assert.equal(await page.getByTestId('kept-note-text').textContent(), 'Your planet design is kept, not made into a map yet');
    await page.getByTestId('kept-note-back').click();
    await page.getByTestId('planet-studio').waitFor();
    await page.getByTestId('studio-resumed').waitFor();
    await page.getByTestId('studio-close').click();
    await page.getByTestId('kept-note-hide').click();
    assert.equal(await page.getByTestId('kept-note').count(), 0);
  });

  if (only('agree')) await h.step('the quick picture and the 3D agree from four views: ring means within 3 levels in 255, blue over red within 0.03 (D491); today\'s look, look 2 (D904), look 3 (D905) and look 4 (D906)', async () => {
    for (const [gname, gs] of [GALAXIES[1], LOOK2, LOOK3, LOOK4]) {
      // A barred spiral, the studio's four views (from above, tilted, from the side, close in), 626 × 506 (half the
      // studio's picture), the 3D with 24 samples (a minute or so each without a graphics card).
      const g = gs as unknown as GalaxySettings, m = galaxyModel(g);
      const AW = 626, AH = 506;
      // (Close in, both seen from the same place, today's galaxy's home: a studio galaxy's home lies elsewhere round the
      // middle, and from it the middle's edge comes into the picture, where the quick picture's middle differs from the
      // 3D's by up to 4.7 levels, looks alike: a fault of its own, D904.)
      const views: Array<[string, Record<string, unknown>]> = [
        ['above', { lon: -60, lat: 89.9, zoom: 0, rotation: 0, projection: 'equirectangular' }],
        ['tilted', { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' }],
        ['side', { lon: -60, lat: 0.5, zoom: 0, rotation: 0, projection: 'equirectangular' }],
        ['close', { lon: -60, lat: 35, zoom: 2.6, rotation: 0, projection: 'equirectangular', target: galaxyModel(GALAXIES[1][1] as unknown as GalaxySettings).home }],
      ];
      const rows: Uint8Array[] = [], lines: string[] = [];
      for (const [name, cam] of views) {
        const q = await h.hook<number[] | null>('galaxyQuick', g, cam, AW, AH);
        const sharp = await h.hook<number[] | null>('galaxyStill', g, cam, AW, AH, 24);
        assert.ok(q && sharp, 'both drawn');
        // Rings round the galaxy's middle as the picture shows it (off the picture close in), a twentieth of its height wide.
        const c = makeSpaceView(cam as never, AW, AH, m.radiusLy).project([0, 0, 0]) ?? [AW / 2, AH / 2, 1];
        const step = Math.min(AW, AH) / 20, sums = new Map<number, [number, number, number]>();
        let br: [number, number, number, number] = [0, 0, 0, 0];
        for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
          const i = (y * AW + x) * 3, ring = Math.floor(Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1]) / step);
          const lq = 0.2126 * q![i] + 0.7152 * q![i + 1] + 0.0722 * q![i + 2], ls = 0.2126 * sharp![i] + 0.7152 * sharp![i + 1] + 0.0722 * sharp![i + 2];
          const r = sums.get(ring) ?? [0, 0, 0];
          r[0] += lq; r[1] += ls; r[2]++;
          sums.set(ring, r);
          if (ls > 8) br = [br[0] + q![i], br[1] + q![i + 2], br[2] + sharp![i], br[3] + sharp![i + 2]];
        }
        let worst = 0;
        for (const [, r] of sums) if (r[2] >= 50) worst = Math.max(worst, Math.abs(r[0] - r[1]) / r[2]);
        const bq = br[1] / br[0], bs = br[3] / br[2];
        lines.push(`${gname} ${name}: worst ring ${worst.toFixed(1)} levels, blue over red ${bq.toFixed(3)} against ${bs.toFixed(3)}`);
        assert.ok(worst <= 3, `${gname} ${name}: a ring ${worst.toFixed(1)} levels apart (at most 3)`);
        assert.ok(Math.abs(bq - bs) <= 0.03, `${gname} ${name}: blue over red ${bq.toFixed(3)} against ${bs.toFixed(3)} (within 0.03)`);
        // (A sheet: the quick picture, then the 3D.)
        const row = new Uint8Array(AH * (AW * 2 + 8) * 3).fill(40);
        for (let y = 0; y < AH; y++) {
          row.set(q!.slice(y * AW * 3, (y + 1) * AW * 3), y * (AW * 2 + 8) * 3);
          row.set(sharp!.slice(y * AW * 3, (y + 1) * AW * 3), (y * (AW * 2 + 8) + AW + 8) * 3);
        }
        rows.push(row);
      }
      const sheet = new Uint8Array(rows.reduce((n, r) => n + r.length, 0));
      rows.reduce((at, r) => { sheet.set(r, at); return at + r.length; }, 0);
      writeFileSync(join(h.out, gname === 'studio-new' ? 'quick-against-3d-look2.png' : gname === 'studio-5a' ? 'quick-against-3d-look3.png' : gname === 'studio-5b' ? 'quick-against-3d-look4.png' : 'quick-against-3d.png'), encodePng(AW * 2 + 8, AH * rows.length, sheet));
      console.log(lines.join('; '));
    }
  });

  if (only('drag')) await h.step('a dial dragged: the quick picture follows, then the 3D takes over; the 3D at low detail as on a graphics card; the map\'s brightness keeps the light gathered (D491)', async () => {
    page.setDefaultTimeout(600000);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Dragged');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Veil of Aurin');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('arms');
    await page.getByTestId('gs-control-seed').fill('7');
    const status = () => page.getByTestId('gs-status');
    await page.waitForFunction(() => /Sharpening/.test(document.querySelector('[data-testid=gs-status]')?.textContent ?? ''), undefined, { polling: 200 });
    // The Winding dial dragged open in steps: each step answered by a new picture, timed until two frames are drawn.
    const pixels = () => page.evaluate(() => { const c = document.querySelector('[data-testid=gs-canvas]') as HTMLCanvasElement; return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.reduce((a, v, i) => (i % 97 === 0 ? (a * 31 + v) >>> 0 : a), 7); });
    const frames = () => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const dial = (await page.getByTestId('gs-control-winding').boundingBox())!;
    const at = Number(await page.getByTestId('gs-control-winding').inputValue());
    let x = dial.x + 8 + ((dial.width - 16) * (at - 4)) / 36;
    const y = dial.y + dial.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    const times: number[] = [], answered: number[] = [];
    let changed = 0, last = await pixels();
    for (let i = 0; i < 12; i++) {
      const t = Date.now();
      x += 12;
      await page.mouse.move(x, y);
      await frames();
      times.push(Date.now() - t);
      // (D3020: look 6's soft picture is of this very step, or the step is not answered)
      if (LOOK6) { await page.waitForFunction(() => (window as any).__mapmaker.look6State()?.answered, undefined, { polling: 'raf' }); answered.push(Date.now() - t); await frames(); }
      const now = await pixels();
      if (now !== last) changed++;
      last = now;
      if (i === 8) {
        assert.equal(await status().textContent(), 'Quick picture');
        await h.screenshot('drag-mid');
      }
    }
    await page.mouse.up();
    const sorted = [...times].sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)];
    console.log(`  (each step answered in ${times.join(', ')} ms; the middle one ${median} ms, without a graphics card)`);
    if (LOOK6) { const a = [...answered].sort((p, q) => p - q); console.log(`  (look 6: answered by its soft picture in ${answered.join(', ')} ms)`); assert.ok(a[6] < 1000, `a soft picture of the step within 1 s (the middle one ${a[6]} ms)`); }
    assert.ok(changed >= 10, `a new picture for each step (${changed} of 12)`);
    assert.ok(median < 1000, `the picture follows the dial (the middle step ${median} ms)`);
    // (D900) The first step was taken while the 3D was being drawn at rest: it waits for one slice at most, not a whole
    // sample (2.7 s here before slices), and so does the one after the screenshot's pause.
    assert.ok(times[0] < 500, `the first touch after rest answered in ${times[0]} ms (under 0.5 s)`);
    assert.ok(Math.max(...times) < 500, `every step answered within 0.5 s (the longest ${Math.max(...times)} ms)`);
    const live = (await page.evaluate(() => (window as any).__mapmaker.galaxySlices()))?.times as number[] ?? [];
    const ls = [...live].sort((a, b) => a - b);
    console.log(`  (the slices as seen while dragging and sharpening: ${ls.length}, the middle ${Math.round(ls[Math.floor(ls.length / 2)] ?? 0)} ms, the longest ${Math.round(ls[ls.length - 1] ?? 0)} ms, a frame's wait included)`);
    // Let go: the quick picture at full size, then the 3D after one cross-fade.
    await page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-quick') === '0' && /Sharpening|Finished/.test(document.querySelector('[data-testid=gs-status]')?.textContent ?? ''), undefined, { polling: 200 });
    await h.screenshot('drag-3d-taken-over');
    // The 3D at low detail, as on a graphics card: it follows too (slowly here, without one).
    await page.evaluate(() => (window as any).__mapmaker.setDesignDraft('low'));
    await page.getByTestId('gs-control-arms').fill('3');
    await page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-quick') === '1', undefined, { polling: 100 });
    await page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-quick') === '0', undefined, { polling: 200 });
    await h.screenshot('low-3d-taken-over');
    await page.evaluate(() => (window as any).__mapmaker.setDesignDraft(null));
    // The map: its Brightness changed while its 3D gathers light; the light gathered is kept.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    await page.getByTestId('space-look').waitFor({ state: 'attached' }); // (behind the map's ☰ in Map Studio, D495)
    const drawn = () => page.evaluate(() => (window as any).__mapmaker.galaxyVolume()?.drawn as { samples: number } | null);
    await page.waitForFunction(() => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= 8, undefined, { polling: 500 });
    const before = (await drawn())!.samples;
    await (await h.quiet('space-look')).click();
    await page.getByTestId('galaxy-look-dialog').waitFor();
    await page.getByTestId('galaxy-look-exposure').focus();
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
    await page.getByTestId('galaxy-look-close').click();
    await page.waitForFunction((n) => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= n, before, { polling: 200 });
    const after = (await drawn())!.samples;
    console.log(`  (the map's 3D: ${before} samples before the brightness changed, ${after} after)`);
    assert.ok(after >= before, 'the light gathered is kept');
    await h.screenshot('map-brighter');
  });

  if (only('slices')) await h.step('drawn in slices: the computer test\'s galaxy part, every slice within its time; the card lost in the studio, on the map and during a render, and back (D900)', async () => {
    page.setDefaultTimeout(600000);
    // (No map drawing a galaxy meanwhile: the card holds one galaxy's maps at a time, and the render below draws another.)
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    // The computer test's galaxy part, at the studio's size.
    const r = await page.evaluate(() => (window as any).__mapmaker.galaxyCardTest(false));
    assert.ok(r.ok, `the test ran (${r.why ?? ''})`);
    const t = r.times;
    const all = [...t.maps, ...t.firstSample, ...t.sample, ...t.smallSample, ...t.render] as number[];
    console.log(`  (left of the drawing programs' first use ${(t.firstUse / 1000).toFixed(2)} s; a new kind of part ${r.newPart.toFixed(2)} s; a new shape ${r.newShape.toFixed(2)} s: maps in ${t.maps.length} slices, the 3D's first pass over them ${(t.firstPass / 1000).toFixed(2)} s; a sample at ${t.width} x ${t.height} ${r.sample.toFixed(2)} s in ${t.sample.length} slices, the first in ${t.firstSample.length}; sharp about ${r.sharp.toFixed(0)} s; slices: ${r.slices.count}, the middle ${r.slices.middle.toFixed(0)} ms, the longest ${r.slices.most.toFixed(0)} ms; memory ${t.memory.held} of ${t.memory.asked} MB)`);
    // (Slices near their aim of 40 ms, 99 in 100 within the plan's 100 ms. Without a graphics card, the software card
    // prepares its reading of new maps the first time the 3D reads them, longer after a long session: up to 1 s a slice
    // in the first sample (D900; three warm-ups did not move it), reported.)
    const sorted = [...all].sort((x, y) => x - y), rest = [...t.maps, ...t.sample, ...t.smallSample, ...t.render] as number[];
    const over = rest.filter((ms) => ms > 100), first = (t.firstSample as number[]).filter((ms) => ms > 100);
    console.log(`  (over 100 ms: ${over.length} of ${rest.length} slices${over.length ? ` (${over.map((ms) => Math.round(ms)).join(', ')})` : ''}; in the first sample over new maps ${first.length} of ${t.firstSample.length}${first.length ? ` (${first.map((ms) => Math.round(ms)).join(', ')})` : ''})`);
    assert.ok(sorted[Math.floor(sorted.length / 2)] <= 50, `the middle slice near its aim (${sorted[Math.floor(sorted.length / 2)].toFixed(0)} ms)`);
    assert.ok(over.length <= rest.length / 100, `99 slices in 100 within 100 ms (${over.length} of ${rest.length} over)`);
    assert.equal(t.memory.held, t.memory.asked, 'the memory a studio beside a big picture holds');
    // A render: the card lost after its first tile, and the render gone on with once it is back.
    const g = GALAXIES[1][1], cam = { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' };
    const rr = await page.evaluate(([gg, cc]) => (window as any).__mapmaker.galaxyRenderResume(gg, cc, 384, 256, 4), [g, cam] as const);
    console.log(`  (a render of ${rr.tiles} tiles: the card lost after tile ${rr.lostAt}; ${rr.first} made before, ${rr.second} after; against the render made whole: at most ${rr.most}, on average ${rr.mean.toFixed(3)} levels)`);
    assert.ok(rr.kept && rr.first >= 1 && rr.first + rr.second === rr.tiles, 'the tiles made before the card was lost are kept, the rest made after');
    assert.ok(rr.mean <= 0.05, `the render gone on with is the render made whole (on average ${rr.mean} levels apart)`);
    // The studio: the card lost while its 3D sharpens; the picture stays, and it is rebuilt by itself.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Reset');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Card Reset');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.waitForFunction(() => /Sharpening/.test(document.querySelector('[data-testid=gs-status]')?.textContent ?? ''), undefined, { polling: 200 });
    const lit = () => page.evaluate(() => { const c = document.querySelector('[data-testid=gs-canvas]') as HTMLCanvasElement; const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n / (d.length / 4); });
    const before = await lit();
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.loseGalaxyCard()), 'the card lost');
    const meanwhile = await lit();
    console.log(`  (the studio's picture lit: ${(before * 100).toFixed(1)} % before the card was lost, ${(meanwhile * 100).toFixed(1)} % just after)`);
    assert.ok(meanwhile > before * 0.8, 'the picture stays while the card is away');
    await h.screenshot('reset-meanwhile');
    await page.waitForFunction(() => (window as any).__mapmaker.galaxyVolume()?.ok === true, undefined, { polling: 200 });
    await page.waitForFunction(() => /Sharpening|Finished/.test(document.querySelector('[data-testid=gs-status]')?.textContent ?? '') && document.querySelector('[data-testid=gs-status]')?.getAttribute('data-quick') === '0', undefined, { polling: 200 });
    const after = await lit();
    console.log(`  (the studio rebuilt by itself: ${(after * 100).toFixed(1)} % lit)`);
    assert.ok(after > before * 0.8, 'the 3D drawn again');
    await h.screenshot('reset-rebuilt');
    // The map: its 3D lost and drawn again.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    await page.waitForFunction(() => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= 2, undefined, { polling: 500 });
    assert.ok(await page.evaluate(() => (window as any).__mapmaker.loseGalaxyCard()), 'the card lost on the map');
    await page.waitForFunction(() => { const v = (window as any).__mapmaker.galaxyVolume(); return v?.ok === true && (v.drawn?.samples ?? 0) >= 2; }, undefined, { polling: 500 });
    await h.screenshot('reset-map');
  });

  if (only('face')) await h.step('its own record: a new galaxy from the studio kept with its design and its arms named from its names seed; an older one brought in keeps today\'s names; the face-on picture for computers without 3D against the 3D from above, today\'s look, looks 2, 3 and 4, and laid on the plane with 3D off (D901, D904 to D906)', async () => {
    page.setDefaultTimeout(300000);
    // The face-on picture against the 3D from the same place (straight down, 512 px, the 3D with 16 samples): ring
    // means within 3 levels in 255 and blue over red within 0.03 (the quick picture's marks, D491).
    const F = 512;
    // (No map open: a 3D view of another galaxy drawn meanwhile would take the card's maps from the render, D900.)
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    for (const [gname, gs] of [GALAXIES[1], LOOK2, LOOK3, LOOK4]) {
      const g = gs as unknown as GalaxySettings;
      const c = await h.hook<{ face: number[]; sharp: number[]; extent: number; ms: number } | null>('galaxyFaceCheck', g, F, 16);
      assert.ok(c, 'the face-on picture drawn');
      const sums = new Map<number, [number, number, number]>();
      let br: [number, number, number, number] = [0, 0, 0, 0];
      for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
        const i = (y * F + x) * 3, ring = Math.floor(Math.hypot(x + 0.5 - F / 2, y + 0.5 - F / 2) / (F / 40));
        const lf = 0.2126 * c.face[i] + 0.7152 * c.face[i + 1] + 0.0722 * c.face[i + 2], ls = 0.2126 * c.sharp[i] + 0.7152 * c.sharp[i + 1] + 0.0722 * c.sharp[i + 2];
        const r = sums.get(ring) ?? [0, 0, 0];
        r[0] += lf; r[1] += ls; r[2]++;
        sums.set(ring, r);
        if (ls > 8) br = [br[0] + c.face[i], br[1] + c.face[i + 2], br[2] + c.sharp[i], br[3] + c.sharp[i + 2]];
      }
      let worst = 0;
      for (const [, r] of sums) if (r[2] >= 50) worst = Math.max(worst, Math.abs(r[0] - r[1]) / r[2]);
      const bf = br[1] / br[0], bs = br[3] / br[2];
      const sheet = new Uint8Array(F * (F * 2 + 8) * 3).fill(40);
      for (let y = 0; y < F; y++) { sheet.set(c.face.slice(y * F * 3, (y + 1) * F * 3), y * (F * 2 + 8) * 3); sheet.set(c.sharp.slice(y * F * 3, (y + 1) * F * 3), (y * (F * 2 + 8) + F + 8) * 3); }
      writeFileSync(join(h.out, gname === 'studio-new' ? 'face-against-3d-look2.png' : gname === 'studio-5a' ? 'face-against-3d-look3.png' : gname === 'studio-5b' ? 'face-against-3d-look4.png' : 'face-against-3d.png'), encodePng(F * 2 + 8, F, sheet));
      console.log(`${gname}: face against 3D from above: worst ring ${worst.toFixed(1)} levels, blue over red ${bf.toFixed(3)} against ${bs.toFixed(3)}; face ${c.ms.toFixed(0)} ms at ${F} px`);
      assert.ok(worst <= 3, `${gname}: a ring ${worst.toFixed(1)} levels apart (at most 3)`);
      assert.ok(Math.abs(bf - bs) <= 0.03, `${gname}: blue over red ${bf.toFixed(3)} against ${bs.toFixed(3)} (within 0.03)`);
    }

    // A new galaxy from the studio, its pattern number 5: Use keeps its record, its arms' names and its face-on picture.
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Faces');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Veil of Aurin');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('arms');
    await page.getByTestId('gs-control-seed').fill('5');
    const t0 = Date.now();
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    const used = Date.now() - t0;
    type Rec = { kept: { v?: number; design?: GalaxyDesign; arms: number; seed: number } & Record<string, unknown>; arms: string[] };
    const rec = (await h.hook<Rec | null>('galaxyRecord'))!;
    assert.equal(rec.kept.v, 2, 'its own record');
    const d = rec.kept.design!;
    assert.deepEqual(d.gen, { look: 6, shape: 1, systems: 1, names: 2 }, 'today\'s generators (D902; look 4, D906; look 5, D915; look 6, D3029)');
    assert.equal(d.seeds.look, 5);
    assert.deepEqual(rec.arms, armNames(d, rec.kept.arms), 'the arms named from the names seed');
    // (D3020, D3029: a new galaxy's map opens at once; the picture follows when its galaxy is made, kept beside the galaxy: no step of Undo)
    const faceKept = () => page.evaluate(() => { const s = (window as any).__mapmaker.store, o = JSON.parse(s.world.get('map_space', s.spaceId).settings).space; return o.face ?? o.galaxy.design.face ?? null; }) as Promise<GalaxyDesign['face'] | null>;
    if (LOOK6) await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; return !!JSON.parse(s.world.get('map_space', s.spaceId).settings).space.face; }, undefined, { polling: 500 });
    const face = await faceKept();
    assert.ok(face && face.size === 2048 && face.shape === galaxyShapeKey(rec.kept as never), 'its face-on picture kept, of its shape');
    console.log(`Use: ${used} ms (the face-on picture ${LOOK6 ? `${((Date.now() - t0) / 1000).toFixed(0)} s after, its galaxy made` : 'made first'}); arms: ${rec.arms.join(', ')}`);
    const sharpMap = (n: number) => page.waitForFunction((k) => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= k, n, { polling: 500 });
    await sharpMap(12);
    await h.screenshot('face-1-new-galaxy-arm-names');
    // From above: the 3D, then with 3D off its face-on picture on the plane.
    const camera = await page.evaluate(() => (window as any).__mapmaker.store.camera);
    await page.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, lat: 89.9, zoom: 0.4, rotation: 0 }), camera);
    await sharpMap(12);
    await h.screenshot('face-2-above-3d');
    await page.evaluate(() => (window as any).__mapmaker.setGalaxyVolume(false));
    await page.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, lat: 89.9, zoom: 0.4, rotation: 0.001 }), camera);
    await page.waitForFunction(() => { const p = (window as any).__mapmaker.galaxyPicture(); return p && p.size === 2048 && p.baked; }, undefined, { polling: 300 });
    await page.evaluate((cam) => (window as any).__mapmaker.store.setCamera({ ...cam, lat: 89.9, zoom: 0.4, rotation: 0 }), camera);
    await h.screenshot('face-3-above-without-3d');
    await page.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), camera);
    await h.screenshot('face-4-tilted-without-3d');
    await page.evaluate(() => (window as any).__mapmaker.setGalaxyVolume(true));
    // (D3029) Another galaxy, by the button on the map: it gets a picture from above of its own too.
    if (LOOK6) {
      await page.getByTestId('galaxy-again').click();
      await page.waitForFunction((was) => { const s = (window as any).__mapmaker.store, f = JSON.parse(s.world.get('map_space', s.spaceId).settings).space.face; return f && f.shape !== was; }, face.shape, { polling: 500 });
      const next = (await h.hook<Rec | null>('galaxyRecord'))!, own = (await faceKept())!;
      assert.ok(own.size === 2048 && own.shape === galaxyShapeKey(next.kept as never) && own.file !== face.file, 'another galaxy, another picture');
    }

    // An older galaxy (its six numbers alone) brought into the studio and applied: its record, its arm names and its look as they were, a face.
    await keptSix('The Old Spiral');
    const old = (await h.hook<Rec | null>('galaxyRecord'))!;
    assert.equal(old.kept.v, undefined, 'from before the studio');
    await page.getByTestId('galaxy-edit').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('middle');
    await page.getByTestId('gs-bar-none').click();
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    const brought = (await h.hook<Rec | null>('galaxyRecord'))!;
    assert.equal(brought.kept.v, 2);
    assert.equal(brought.kept.design!.gen.names, 0, 'today\'s arm names kept');
    assert.equal(brought.kept.design!.gen.look, 1, 'today\'s look kept (D904)');
    assert.deepEqual(brought.arms, old.arms, 'the same arm names');
    assert.ok(brought.kept.design!.face, 'a face-on picture');
  });

  if (only('ride')) await h.step('star systems ride the galaxy: on a kept map made in the studio the arms, winding and pattern open; Apply says what moves; realms twist and stay whole; all 8 arms drawn (D902)', async () => {
    page.setDefaultTimeout(300000);
    const settings = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy; }) as Promise<GalaxySettings>;
    const sharpMap = (n: number) => page.waitForFunction((k) => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= k, n, { polling: 500 });
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Realms');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Riding Spiral');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('arms');
    await page.getByTestId('gs-control-seed').fill('5');
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    const made = await settings();
    // Three realms of the 24 systems nearest an arm system far out, as the map gives them.
    const cat = galaxyCatalogue(made), list = cat.stars.filter((x) => x.id >= 1000), taken = new Set<number>(), realms: number[][] = [];
    for (const c of list.filter((x) => Math.hypot(x.x, x.y) > 0.45 * made.radiusLy)) {
      if (realms.length === 3) break;
      if (taken.has(c.id) || realms.some((r) => r.some((id) => Math.hypot(cat.byId.get(id)!.x - c.x, cat.byId.get(id)!.y - c.y) < 0.4 * made.radiusLy))) continue;
      const r = list.filter((x) => !taken.has(x.id)).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, 24).map((x) => x.id);
      r.forEach((id) => taken.add(id));
      realms.push(r);
    }
    const ids = await page.evaluate((rs) => {
      const s = (window as any).__mapmaker.store, c = (window as any).__mapmaker.bench.commands, colours = ['#d84a3a', '#3a8fd8', '#e0b040'];
      return rs.map((stars: number[], k: number) => { const id = s.execute((w: any) => c.createEntity(w, { type_id: 'polity', name: ['Veyra', 'Ostrel', 'Caddan'][k], color: colours[k] })); s.execute((w: any) => c.holdStars(w, { spaceId: s.spaceId, stars, entity: id, mode: { kind: 'change', t: s.time } })); return id as string; });
    }, realms);
    const held: HeldStar[] = realms.flatMap((r, k) => r.map((id) => ({ id, realm: ids[k] })));
    const camera = await page.evaluate(() => (window as any).__mapmaker.store.camera);
    const above = { ...camera, lat: 89.9, zoom: 0.25, rotation: 0 };
    await page.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), above);
    await sharpMap(8);
    await h.screenshot('ride-1-realms-before');
    // The studio: the arms, the winding and the pattern open on this kept map; Apply's line from the result.
    await page.getByTestId('galaxy-edit').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('arms');
    assert.equal(await page.getByTestId('gs-fixed').count(), 0, 'nothing fixed: its star systems ride it');
    for (const id of ['gs-control-arms', 'gs-control-winding', 'gs-control-seed']) assert.equal(await page.getByTestId(id).isDisabled(), false, `${id} open`);
    await page.getByTestId('gs-control-winding').fill('24');
    await page.getByTestId('gs-control-arms').fill('8');
    await topic('map');
    const line = (await page.getByTestId('gs-finish-line').textContent())!;
    console.log(`  Apply's line: ${line}`);
    assert.match(line, /^3 holders hold 72 star systems \(held at some time or on a lane\): they ride the galaxy, half of them moving less than about [\d,]+ light-years, and every realm stays whole\. One step/);
    await sharp();
    await h.screenshot('ride-2-studio-eight-arms');
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    const after = await settings();
    assert.equal(after.arms, 8);
    assert.equal(after.pitch, 24);
    const moves = heldMoves(made, after, held), catAfter = galaxyCatalogue(after);
    assert.ok(held.every((x) => catAfter.byId.has(x.id)), 'every held system still on the map');
    assert.equal(moves.apart, 0, 'no realm comes apart');
    console.log(`  held moved: half less than ${Math.round(moves.moved[moves.moved.length >> 1])} ly, at most ${Math.round(moves.moved[moves.moved.length - 1])} ly; apart ${moves.apart}`);
    // All eight arms drawn: each starts at the bar's ends' radius, inside the galaxy, and reaches out as far.
    const m = galaxyModel(after) as GalaxyModelWithRide;
    assert.equal(m.arms.length, 8);
    assert.ok(m.ride.arms.every((r) => r.r0 < r.r1 && r.r1 > 0.9 * after.radiusLy && r.r0 < 0.3 * after.radiusLy), 'every arm from the middle out');
    await page.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), above);
    await sharpMap(8);
    await h.screenshot('ride-3-realms-after');
    // (D3029) Its project closed: its tile shows the galaxy as it was on the map (a galaxy's project had no picture).
    await page.evaluate(() => (window as any).__mapmaker.store.closeProject());
    await page.waitForFunction(() => ((document.querySelector('.pp-thumb img') as HTMLImageElement | null)?.naturalWidth ?? 0) === 640, undefined, { polling: 300, timeout: 60000 });
    await h.screenshot('ride-4-the-project');
  });

  if (only('final')) await h.step('one final path (D909): the pieces match the whole close in; a poster and a zoomable picture written and read back; the poster window on a galaxy map; the studio and a big picture sharing the card', async () => {
    page.setDefaultTimeout(900000);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    const MW = LOOK6 ? { ...GALAXIES[0][1], layout: 2 } : GALAXIES[0][1];
    // The pieces match the whole: the Milky Way close in (its close maps in use), drawn as one tile and in tiles of 128.
    // (GALAXY_FINAL_FROM=files starts at the files, =sharing at the studio beside a big picture.)
    const from = process.env.GALAXY_FINAL_FROM ?? '';
    if (!from) for (const [name, cam] of [
      ['from above', { lon: -60, lat: 89.9, zoom: 4.6, rotation: 0, projection: 'equirectangular', target: [-12000, 9000, 0] }],
      ['tilted', { lon: -60, lat: 35, zoom: 4.2, rotation: 0, projection: 'equirectangular', target: [-12000, 9000, 0] }],
    ] as const) {
      const r = await h.hook<{ mean: number; most: number; joins: number; away: number; wholeS: number; tiledS: number; rgb: number[] }>('galaxyTilesAgainstWhole', MW, cam, 640, 384, { samples: 4, tile: 128, pixels: true });
      console.log(`  (${name}: tiles against the whole on average ${r.mean.toFixed(3)} levels, at most ${r.most}; within 3 px of the joins ${r.joins.toFixed(3)}, away ${r.away.toFixed(3)}; ${r.wholeS.toFixed(0)} s whole, ${r.tiledS.toFixed(0)} s in tiles)`);
      writeFileSync(join(h.out, `final-tiles-${name.replace(' ', '-')}.png`), encodePng(640, 384, Uint8Array.from(r.rgb)));
      assert.ok(r.most <= 1 && r.mean <= 0.02, `${name}: the pieces are the whole within a level (on average ${r.mean.toFixed(3)}, at most ${r.most})`);
      assert.ok(r.joins <= r.away + 0.02, `${name}: no seam (${r.joins.toFixed(3)} at the joins, ${r.away.toFixed(3)} away)`);
    }
    // A poster and a zoomable picture, written in pieces and read back: the same pixels as the render.
    if (from !== 'sharing') {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Posters');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-milkyway').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-canvas').waitFor();
    const camT = { lon: -60, lat: 40, zoom: 0.6, rotation: 0, projection: 'equirectangular' };
    const png = await h.hook<{ file: string; pieces: number; seconds: number; width: number; height: number; rgb: string }>('galaxyPosterTest', MW, camT, [1200, 700], 1000, 'png', { samples: 2, pieceSize: 512 });
    const back = decodePNG(readFileSync(png.file)), want = Buffer.from(png.rgb, 'base64');
    assert.deepEqual([back.width, back.height], [png.width, png.height]);
    let sum = 0, most = 0, off = 0;
    for (let i = 0; i < png.width * png.height; i++) for (let k = 0; k < 3; k++) { const d = Math.abs(back.data[i * 4 + k] - want[i * 3 + k]); sum += d; most = Math.max(most, d); if (d) off++; }
    console.log(`  (a PNG of ${png.width} x ${png.height} in ${png.pieces} pieces, ${png.seconds.toFixed(0)} s: against the render on average ${(sum / (png.width * png.height * 3)).toFixed(4)} levels, at most ${most}, ${off} values of ${png.width * png.height * 3} apart)`);
    // (Within a level: a tile may read a close map of another extent on the same grid of texels, its rounding apart.)
    assert.ok(most <= 1 && sum / (png.width * png.height * 3) <= 0.01, `the file opens again with the render's pixels (at most ${most} apart)`);
    const zoom = await h.hook<{ file: string; pieces: number; width: number; height: number; rgb: string }>('galaxyPosterTest', MW, camT, [1200, 700], 1000, 'tiles', { samples: 2, pieceSize: 512 });
    const dir = join(dirname(zoom.file), 'map_files'), levels = Math.ceil(Math.log2(Math.max(zoom.width, zoom.height))) + 1;
    assert.ok(existsSync(zoom.file) && existsSync(dir), `a page and its tiles (${zoom.file})`);
    const top = join(dir, String(levels - 1)), wantZ = Buffer.from(zoom.rgb, 'base64');
    let zs = 0, zn = 0;
    for (const [col, row] of [[0, 0], [1, 1], [3, 2]]) {
      const f = ['webp', 'jpg'].map((e) => join(top, `${col}_${row}.${e}`)).find((x) => existsSync(x));
      assert.ok(f, `tile ${col}_${row} of the top level`);
      const t = await h.hook<{ width: number; height: number; rgb: string }>('decodeTile', readFileSync(f!).toString('base64'));
      const got = Buffer.from(t.rgb, 'base64');
      for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) for (let k = 0; k < 3; k++) { zs += Math.abs(got[(y * t.width + x) * 3 + k] - wantZ[((row * 256 + y) * zoom.width + col * 256 + x) * 3 + k]); zn++; }
    }
    for (let l = 0; l < levels; l++) assert.ok(existsSync(join(dir, String(l))), `level ${l}`);
    console.log(`  (a zoomable picture of ${zoom.width} x ${zoom.height} in ${zoom.pieces} pieces, ${levels} levels: its tiles against the render on average ${(zs / zn).toFixed(2)} levels, as compressed)`);
    assert.ok(zs / zn <= 2, 'the zoomable picture\'s tiles are the render\'s, as compressed');
    // The poster window on the galaxy map: the quality, the light-years a pixel, the sheet's small picture, made.
    await page.evaluate(() => (window as any).__mapmaker.setTinyFinals({ samples: 1, smallSamples: 2, map: 1024 }));
    await page.getByTestId('menu-file').click(); await page.getByTestId('command-export').click(); await page.getByTestId('export-export-poster').click();
    await page.getByTestId('poster-dialog').waitFor();
    await page.getByTestId('poster-quality').waitFor();
    await page.getByTestId('poster-by-pixels').check();
    await page.getByTestId('poster-width').fill('1000');
    await page.getByTestId('poster-format').selectOption('png');
    await page.waitForFunction(() => { const c = document.querySelector('[data-testid=poster-preview]') as HTMLCanvasElement; if (c.style.opacity !== '1') return false; const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 90) n++; return n > 200; }, null, { timeout: LOOK6 ? 300000 : 60000 });
    await page.getByTestId('poster-details').locator('summary').click();
    assert.match(await page.getByTestId('poster-ground').textContent() ?? '', /^A pixel spans about [\d,.]+ light-years at the middle\.$/);
    await h.screenshot('final-poster-dialog');
    await page.getByTestId('poster-export').click();
    await page.getByTestId('poster-result').waitFor({ timeout: 600000 });
    const made = (await page.getByTestId('poster-file').innerText()).trim();
    const madeBack = decodePNG(readFileSync(made));
    assert.equal(madeBack.width, 1000);
    await h.screenshot('final-poster-made');
    await page.getByTestId('poster-close').click();
    await page.evaluate(() => (window as any).__mapmaker.setTinyFinals(null));
    }
    // The studio and a big picture sharing the card: a render of another galaxy begun, a dial dragged meanwhile; the
    // studio's 3D waits, its quick picture follows; the render's pixels as when made with the studio at rest.
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Sharing');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Shared Card');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await topic('arms');
    await page.waitForFunction(() => /Sharpening/.test(document.querySelector('[data-testid=gs-status]')?.textContent ?? ''), undefined, { polling: 200 });
    const camS = { lon: -60, lat: 30, zoom: 0.4, rotation: 0, projection: 'equirectangular' };
    const run = async (drag: boolean) => {
      assert.ok(await page.evaluate(([g, c]) => (window as any).__mapmaker.galaxyFinalStart(g, c, 384, 256, 3), [MW, camS] as const));
      await page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-held') === '1', undefined, { polling: 100, timeout: 10000 });
      // (Both runs look at the studio's picture alike; only one moves the dial.)
      const steps: number[] = [];
      let changed = 0;
      // (A small piece of the picture looked at, a step every tenth of a second or so: the test's own looking would
      // otherwise take the page's time from the render.)
      const pixels = () => page.evaluate(() => { const c = document.querySelector('[data-testid=gs-canvas]') as HTMLCanvasElement; return c.getContext('2d')!.getImageData((c.width >> 1) - 48, (c.height >> 1) - 48, 96, 96).data.reduce((a, v) => (a * 31 + v) >>> 0, 7); });
      const frames = () => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      const dial = (await page.getByTestId('gs-control-winding').boundingBox())!, y = dial.y + dial.height / 2;
      let x = dial.x + 20, dir = 1, last = await pixels();
      if (drag) { await page.mouse.move(x, y); await page.mouse.down(); }
      const spent0 = await page.evaluate(() => (window as any).__mapmaker.galaxyHeldSpent()) as number;
      while (await page.evaluate(() => (window as any).__mapmaker.galaxyFinalBusy())) {
        const t = Date.now();
        if (drag) { x += 10 * dir; if (x > dial.x + dial.width - 20 || x < dial.x + 20) dir = -dir; await page.mouse.move(x, y); }
        await frames();
        await page.waitForTimeout(80);
        steps.push(Date.now() - t);
        const now = await pixels(); if (now !== last) changed++; last = now;
        if (drag && steps.length === 6) await h.screenshot('final-sharing-studio-held');
      }
      if (drag) await page.mouse.up();
      const spent = ((await page.evaluate(() => (window as any).__mapmaker.galaxyHeldSpent()) as number) - spent0) / 1000;
      const r = await page.evaluate(() => (window as any).__mapmaker.galaxyFinalDone()) as { seconds: number; rgba: string };
      return { ...r, steps, changed, spent };
    };
    const atRest = await run(false), dragged = await run(true);
    const a = Buffer.from(atRest.rgba, 'base64'), b = Buffer.from(dragged.rgba, 'base64');
    let ds = 0, dm = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); ds += d; dm = Math.max(dm, d); }
    const sorted = [...dragged.steps].sort((x, y) => x - y);
    console.log(`  (a render of 384 x 256 at 3 samples: ${atRest.seconds.toFixed(1)} s beside the studio at rest, ${dragged.seconds.toFixed(1)} s while a dial was dragged (${(100 * (dragged.seconds / atRest.seconds - 1)).toFixed(0)} % longer); the quick picture's own time ${dragged.spent.toFixed(1)} s (${(100 * dragged.spent / dragged.seconds).toFixed(1)} % of the render's); ${dragged.steps.length} steps, the quick picture new after ${dragged.changed}, the middle step ${sorted[sorted.length >> 1]} ms; the two renders on average ${(ds / a.length).toFixed(3)} levels apart, at most ${dm})`);
    assert.ok(dm <= 1 && ds / a.length <= 0.01, 'the render beside a dragged dial is the render beside the studio at rest');
    assert.ok(dragged.changed >= 3, `the quick picture follows the dial while the render is made (new ${dragged.changed} times)`);
    // (The plan's rule: the flat picture follows only if it costs under 10 % of the big picture's time: its own time,
    // its draft maps included. The dial's own work on the page, its words and settings, comes on top: reported.)
    assert.ok(dragged.spent <= dragged.seconds * 0.1, `the quick picture takes at most a tenth of the render's time (${(100 * dragged.spent / dragged.seconds).toFixed(1)} %)`);
    await page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-held') === '0', undefined, { polling: 200 });
    await page.waitForFunction(() => /Sharpening|Finished/.test(document.querySelector('[data-testid=gs-status]')?.textContent ?? '') && document.querySelector('[data-testid=gs-status]')?.getAttribute('data-quick') === '0', undefined, { polling: 200 });
    await h.screenshot('final-sharing-studio-after');
    // The map's 3D view waits too, saying so, while a big picture is made.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    await page.waitForFunction(() => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= 2, undefined, { polling: 500 });
    await page.evaluate(([g, c]) => (window as any).__mapmaker.galaxyFinalStart(g, c, 256, 160, 2), [MW, camS] as const);
    // (look 6's map is finished by now and asks for no more frames; in use the render's or the poster's job tells it, four
    // times a second: the render may wait first till the map's own small picture gives the galaxy back)
    const told = Date.now(); if (LOOK6) await page.evaluate(() => { const w = window as any; w.__told = setInterval(() => w.__mapmaker.store.notify(), 250); });
    await page.getByTestId('galaxy-held').waitFor({ timeout: 10000 });
    if (LOOK6) { console.log(`  (the map says that it waits ${Date.now() - told} ms after the render was asked for)`); await page.evaluate(() => clearInterval((window as any).__told)); }
    assert.equal(await page.getByTestId('galaxy-held').textContent(), 'A render is being made · the 3D view waits');
    assert.ok(((await page.evaluate(() => (window as any).__mapmaker.galaxyVolume()?.drawn?.samples)) ?? 0) >= 2, 'the map keeps its picture meanwhile');
    await h.screenshot('final-map-waits');
    await page.evaluate(() => (window as any).__mapmaker.galaxyFinalDone());
    if (LOOK6) await page.evaluate(() => (window as any).__mapmaker.store.notify());
    await page.getByTestId('galaxy-held').waitFor({ state: 'detached' });
  });

  if (only('shots')) await h.step('shots through the one final path (D910): a frame in pieces as drawn whole; the galaxy drawn once for every frame and layer, the layers lining up with the whole; the files and an SVG frame opened again; "Draft (as today)" as before', async () => {
    page.setDefaultTimeout(900000);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    const MW = LOOK6 ? { ...GALAXIES[0][1], layout: 2 } : GALAXIES[0][1];
    // A frame in pieces against the same frame drawn whole: the frames' grid of 256 px, a shot's view tilted.
    const camF = { lon: -60, lat: 30, zoom: 0.4, rotation: 0, projection: 'equirectangular' };
    // (GALAXY_SHOTS_FROM=export starts at the export, =draft at the draft.)
    if (!process.env.GALAXY_SHOTS_FROM) {
    const t = await h.hook<{ mean: number; most: number; joins: number; away: number }>('galaxyTilesAgainstWhole', MW, camF, 640, 360, { samples: 4, tile: 256 });
    console.log(`  (a frame of 640 x 360 in tiles of 256 against the whole: on average ${t.mean.toFixed(3)} levels, at most ${t.most}; at the joins ${t.joins.toFixed(3)}, away ${t.away.toFixed(3)})`);
    assert.ok(t.most <= 1 && t.mean <= 0.02 && t.joins <= t.away + 0.02, 'a frame\'s pieces are the whole');
    }
    // A Milky Way map and a shot of it: its marks off (no star systems, names or grid), its date on, three frames.
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Shots');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-milkyway').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-create').click();
    await page.getByTestId('map-canvas').waitFor();
    await page.evaluate(() => {
      const s = (window as any).__mapmaker.store, c = (window as any).__mapmaker.bench.commands;
      const sp = s.world.get('map_space', s.spaceId), o = JSON.parse(sp.settings);
      s.execute((w: any) => c.setSkyLook(w, sp.id, { ...(o.space?.look ?? {}), galaxySystems: 'none' }, 'No star systems'));
    });
    // (On a map of space the Shots and Export tabs are not over the preview: the shot's own Export… goes there.)
    await h.goto('shots');
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    const setShot = (patch: Record<string, unknown>) => page.evaluate((p) => {
      const s = (window as any).__mapmaker.store, c = (window as any).__mapmaker.bench.commands;
      const row = s.world.all('sequence')[0], st = JSON.parse(row.settings);
      const frames = (p.frames as number | undefined) ?? st.frames;
      const k = <K extends { frame: number }>(a: K[]) => a.map((x, i) => ({ ...x, frame: i === a.length - 1 ? frames - 1 : x.frame }));
      s.execute((w: any) => c.updateSequence(w, row.id, { settings: { ...st, ...p, time: k(st.time), camera: k(st.camera), overlays: st.overlays.map((x: any) => ({ ...x, inFrame: 0, outFrame: frames - 1 })) } }));
      return s.flush();
    }, patch);
    await setShot({ frames: 3, labels: false, graticule: false });
    await page.getByTestId('go-export').click();
    // The galaxy's choice, Good at first, and the note told once.
    await page.getByTestId('export-galaxy').waitFor();
    assert.equal(await page.getByTestId('export-galaxy').inputValue(), 'good');
    assert.deepEqual(await page.getByTestId('export-galaxy').locator('option').allTextContents(), ['Draft (as today)', 'Quick', 'Good', 'Best']);
    assert.equal(await page.getByTestId('export-galaxy-note').getAttribute('data-help'), 'full');
    await h.screenshot('shots-export-page');
    await page.locator('[data-testid=separate-passes] > summary').click();
    for (const p of ['background', 'overlays']) await page.getByTestId(`pass-${p}`).check();
    await page.evaluate(() => (window as any).__mapmaker.setTinyFinals({ samples: 2, smallSamples: 4, map: 1024 }));
    const exportNow = async (button: 'export-preview' | 'export-full'): Promise<string> => {
      await page.evaluate(() => (window as any).__mapmaker.store.flush());
      const before = await page.getByTestId('export-result').count() ? await page.getByTestId('export-result').innerText() : '';
      await page.getByTestId(button).click();
      await page.waitForFunction((b) => { const e = document.querySelector('[data-testid=export-result]'); return !!e && (e as HTMLElement).innerText !== b && !!e.querySelector('.path')?.textContent; }, before, { timeout: 3600000, polling: 500 });
      const dir = ((await page.locator('[data-testid=export-result] .path').textContent()) ?? '').trim();
      assert.ok(existsSync(dir), `export folder ${dir}`);
      return dir;
    };
    const drawn = () => page.evaluate(() => (window as any).__mapmaker.galaxyPicturesDrawn() as number);
    const frameOf = (dir: string, pass: string, f: number) => decodePNG(readFileSync(join(dir, pass, readdirSync(join(dir, pass)).filter((x) => x.endsWith('.png')).sort()[f])));
    // Three frames, three layers (the whole, the background, the texts): the galaxy drawn once.
    let n0 = await drawn();
    if (process.env.GALAXY_SHOTS_FROM !== 'draft') {
    const dir = await exportNow('export-preview');
    const once = (await drawn()) - n0;
    const all = [0, 1, 2].map((f) => frameOf(dir, 'all', f)), back = [0, 1, 2].map((f) => frameOf(dir, 'background', f)), texts = [0, 1, 2].map((f) => frameOf(dir, 'overlays', f));
    const W4 = all[0].width, H4 = all[0].height;
    assert.equal(once, 1, `the galaxy drawn once for three frames and two layers (${once})`);
    assert.ok(Buffer.compare(Buffer.from(back[0].data), Buffer.from(back[2].data)) === 0, 'the background the same in every frame');
    // The layers stacked as a video editor stacks them give back the whole.
    // (The places' symbols, Sagittarius A* and the clusters, have no layer of their own on a map of space, as before: the
    // whole differs from the stack only under them. Everywhere else the galaxy is the same pixels.)
    let sum = 0, most = 0, lit = 0, apart = 0;
    const mask = new Uint8Array(W4 * H4 * 3);
    for (let f = 0; f < 3; f++) {
      const st = compositeOver([back[f], texts[f]], W4 * H4);
      for (let i = 0; i < W4 * H4; i++) {
        let d = 0;
        for (let k = 0; k < 3; k++) { const e = Math.abs(st[i * 4 + k] - all[f].data[i * 4 + k]); sum += e; d = Math.max(d, e); if (back[f].data[i * 4 + k] > 40) lit++; }
        most = Math.max(most, d);
        if (d > 1) { apart++; if (f === 0) mask[i * 3] = mask[i * 3 + 1] = mask[i * 3 + 2] = 255; }
      }
    }
    console.log(`  (preview ${W4} x ${H4}: the background and the texts stacked against the whole, on average ${(sum / (3 * W4 * H4 * 3)).toFixed(4)} levels; ${(100 * apart / (3 * W4 * H4)).toFixed(3)} % of pixels more than a level apart, at most ${most.toFixed(0)}: the places' symbols; ${lit} lit values)`);
    writeFileSync(join(h.out, 'shots-layers-apart.png'), encodePng(W4, H4, mask));
    assert.ok(lit > 1000, 'the galaxy is in the frames');
    assert.ok(apart / (3 * W4 * H4) < 0.005, `the layers stacked give back the whole but for the places' symbols (${apart} pixels apart)`);
    writeFileSync(join(h.out, 'shots-layers-all.png'), encodePng(W4, H4, rgbOf(all[0])));
    writeFileSync(join(h.out, 'shots-layers-background.png'), encodePng(W4, H4, rgbOf(back[0])));
    // A see-through frame: the galaxy's light as its opacity in the whole, on the sky in the background.
    await page.getByTestId('export-transparent').check();
    n0 = await drawn();
    const dirT = await exportNow('export-preview');
    assert.equal((await drawn()) - n0, 2, 'two forms of the galaxy: see-through and on the sky');
    const allT = frameOf(dirT, 'all', 0);
    let clear = 0, solid = 0;
    for (let i = 0; i < W4 * H4; i++) { if (allT.data[i * 4 + 3] === 0) clear++; else if (allT.data[i * 4 + 3] === 255) solid++; }
    assert.ok(clear > W4 * H4 * 0.05, `the whole is see-through round the galaxy (${clear} clear pixels, ${solid} solid)`);
    await page.getByTestId('export-transparent').uncheck();
    // The whole shot at full size; an SVG frame opened again: the galaxy as a picture of its own, the same as the frame's.
    n0 = await drawn();
    const dirF = await exportNow('export-full');
    const allF = frameOf(dirF, 'all', 0), backF = frameOf(dirF, 'background', 0), WF = allF.width, HF = allF.height;
    await page.getByTestId('frame-slider').fill('0').catch(() => undefined);
    await page.getByTestId('export-svg').click();
    await page.getByTestId('svg-result').waitFor({ timeout: 3600000 });
    const svgFile = ((await page.locator('[data-testid=svg-result] .path').textContent()) ?? '').trim();
    const svg = readFileSync(svgFile, 'utf8');
    assert.match(svg, /<g id="galaxy" inkscape:groupmode="layer" inkscape:label="The galaxy \(a picture\)">\s*<image /);
    const galaxyHref = /<g id="galaxy"[^>]*>\s*<image [^>]*xlink:href="data:image\/png;base64,([^"]+)"/.exec(svg)?.[1];
    assert.ok(galaxyHref, 'the galaxy\'s picture in the SVG');
    const gpic = decodePNG(Buffer.from(galaxyHref!, 'base64'));
    let gm = 0, gs = 0;
    for (let i = 0; i < WF * HF; i++) for (let k = 0; k < 3; k++) { const d = Math.abs(gpic.data[i * 4 + k] - backF.data[i * 4 + k]); gm = Math.max(gm, d); gs += d; }
    console.log(`  (full size ${WF} x ${HF}, the galaxy drawn ${(await drawn()) - n0} times for the export and the SVG; the SVG's picture of the galaxy against the background frame: on average ${(gs / (WF * HF * 3)).toFixed(4)}, at most ${gm})`);
    assert.ok(gm <= 1, 'the SVG\'s galaxy is the frame\'s');
    // The SVG drawn by the browser, as a drawing program opens it, against the whole frame (the date drawn as text).
    const opened = await page.evaluate(async (text) => {
      const img = new Image(); img.src = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
      await img.decode();
      const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight), x = c.getContext('2d')!;
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let bin = ''; for (let i = 0; i < d.length; i += 0x8000) bin += String.fromCharCode(...d.subarray(i, i + 0x8000));
      return { w: c.width, h: c.height, b64: btoa(bin) };
    }, svg);
    assert.deepEqual([opened.w, opened.h], [WF, HF]);
    const op = Buffer.from(opened.b64, 'base64');
    let os = 0, within = 0;
    for (let i = 0; i < WF * HF; i++) { let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(op[i * 4 + k] - allF.data[i * 4 + k])); os += d; if (d <= 2) within++; }
    console.log(`  (the SVG opened again against the whole frame: on average ${(os / (WF * HF)).toFixed(3)} levels, ${(100 * within / (WF * HF)).toFixed(2)} % of pixels within 2)`);
    assert.ok(within / (WF * HF) >= 0.99, 'the SVG opened again is the frame');
    writeFileSync(join(h.out, 'shots-svg-opened.png'), encodePng(WF, HF, rgbOf({ data: op, width: WF, height: HF })));
    }
    // "Draft (as today)": each frame's quick picture, as before: nothing through the final path, the pixels of a still.
    await page.getByTestId('export-galaxy').selectOption('draft');
    await page.getByTestId('pass-background').uncheck(); await page.getByTestId('pass-overlays').uncheck();
    await setShot({ frames: 2 });
    n0 = await drawn();
    const dirD = await exportNow('export-preview');
    assert.equal((await drawn()) - n0, LOOK6 ? 1 : 0, 'a draft draws nothing through the final path');
    if (!LOOK6) {
    const draft = frameOf(dirD, 'all', 0);
    const cam = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.all('sequence')[0].settings).camera[0].camera; });
    const still = await h.hook<number[]>('galaxyStill', MW, cam, draft.width, draft.height, 32);
    const sky = await page.evaluate(() => { const s = (window as any).__mapmaker.store; const o = JSON.parse(s.world.get('map_space', s.spaceId).settings); return o.space?.look?.background ?? '#04070d'; });
    const sk = [1, 3, 5].map((j) => parseInt(sky.slice(j, j + 2), 16));
    // (Above the date; the places' symbols, drawn over the galaxy, apart.)
    let dsum = 0, dfar = 0, dn = 0;
    for (let y = 0; y < Math.round(draft.height * 0.8); y++) for (let x = 0; x < draft.width; x++) {
      const i = y * draft.width + x;
      let d = 0;
      for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(draft.data[i * 4 + k] - (255 - ((255 - sk[k]) * (255 - still[i * 3 + k])) / 255)));
      dsum += d; dn++; if (d > 2) dfar++;
    }
    console.log(`  (a draft frame against today's still of 32 samples laid on the sky: on average ${(dsum / dn).toFixed(3)} levels, ${(100 * dfar / dn).toFixed(3)} % of pixels more than 2 apart: the places' symbols)`);
    assert.ok(dfar / dn < 0.005 && dsum / dn < 0.5, 'a draft frame is today\'s');
    }
    await page.getByTestId('export-galaxy').selectOption('good');
    await page.evaluate(() => (window as any).__mapmaker.setTinyFinals(null));
    await h.screenshot('shots-export-done');
  });

  if (only('resume')) await h.step('Stop and Resume (D911): a render held keeps its tiles and the 3D goes on; Resume makes the same picture as one made whole; the studio\'s header says how far; a poster held and resumed is the poster made at once, and gives the map its photograph; on a map of space Presentation has its Shots and Export tabs and offers realms, lanes and names', async () => {
    page.setDefaultTimeout(600000);
    const job = () => page.evaluate(() => (window as any).__mapmaker.galaxyRenderJob()) as Promise<{ progress: number; paused: boolean; finalBusy: boolean } | null>;
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Resume');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Far Spiral');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    await page.evaluate(() => (window as any).__mapmaker.setTinyFinals({ samples: 2, smallSamples: 2, map: 1024 }));
    const camera = await page.evaluate(() => (window as any).__mapmaker.store.camera);
    // A render of 768 x 448 in tiles of 128 (24 tiles), held after its first tiles by the status bar's Stop.
    const [rw, rh] = LOOK6 ? [2400, 1400] : [768, 448];
    assert.equal(await h.hook('galaxyRenderBegin', rw, rh, 128), true);
    await page.waitForFunction(() => ((window as any).__mapmaker.galaxyRenderJob()?.progress ?? 0) > 0.15, undefined, { polling: 100 });
    await page.getByTestId('jobs-stop').click();
    await page.waitForFunction(() => (window as any).__mapmaker.galaxyRenderJob()?.paused === true && !(window as any).__mapmaker.galaxyRenderJob()?.finalBusy, undefined, { polling: 100 });
    const held = (await job())!;
    console.log(`  (held at ${(held.progress * 100).toFixed(0)} %: the card let go, the 3D goes on)`);
    await page.getByTestId('galaxy-render-held').waitFor();
    assert.match(await page.getByTestId('jobs-how').textContent() ?? '', /^stopped at \d+ %$/);
    // (The map's 3D goes on meanwhile: it sharpens.)
    const sharpMap = (n: number) => page.waitForFunction((k) => ((window as any).__mapmaker.galaxyVolume()?.drawn?.samples ?? 0) >= k, n, { polling: 500 });
    await sharpMap(4);
    assert.equal((await job())!.progress, held.progress, 'nothing drawn while held');
    await h.screenshot('resume-1-render-stopped');
    // The studio open meanwhile: its header says how far, with Resume; resumed there, the render goes on behind it.
    await page.getByTestId('galaxy-edit').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-big').waitFor();
    assert.equal(await page.getByTestId('gs-big').getAttribute('data-paused'), '1');
    assert.match(await page.getByTestId('gs-big-how').textContent() ?? '', /^stopped at \d+ %$/);
    await h.screenshot('resume-2-studio-label-stopped');
    await page.getByTestId('gs-big-resume').click();
    await page.waitForFunction(() => document.querySelector('[data-testid=gs-big]')?.getAttribute('data-paused') === '0', undefined, { polling: 100 });
    await page.waitForFunction((p) => ((window as any).__mapmaker.galaxyRenderJob()?.progress ?? 1) > p, held.progress, { polling: 200 });
    await h.screenshot('resume-3-studio-label-going-on');
    await page.getByTestId('gs-close').click();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached' });
    await page.waitForFunction(() => !(window as any).__mapmaker.galaxyRenderJob(), undefined, { polling: 500 });
    // (Against the same made at once in the same tiles: what holding changes; the tiles against one whole are 6a's measure.)
    const cmp = await h.hook<{ mean: number; most: number; off: number }>('galaxyRenderAgainstWhole', camera, rw, rh, 48, 128);
    console.log(`  (the render held and resumed against the same made at once: on average ${cmp.mean.toFixed(4)} levels, at most ${cmp.most}, ${cmp.off} values apart)`);
    assert.ok(cmp.most <= 1 && cmp.mean <= 0.01, `held and resumed, the same picture (at most ${cmp.most} apart)`);
    // A poster made at once, then the same held and resumed, with "Also give the map this photograph".
    await page.evaluate(() => (window as any).__mapmaker.store.setGalaxyMode((window as any).__mapmaker.store.spaceId, '3d'));
    await page.evaluate((cam) => (window as any).__mapmaker.store.setCamera(cam), camera);
    await page.getByTestId('menu-file').click(); await page.getByTestId('command-export').click(); await page.getByTestId('export-export-poster').click();
    await page.getByTestId('poster-dialog').waitFor();
    await page.getByTestId('poster-by-pixels').check();
    await page.getByTestId('poster-width').fill(LOOK6 ? '2400' : '1100');
    await page.getByTestId('poster-format').selectOption('png');
    if (await page.getByTestId('poster-photo').isChecked()) await page.getByTestId('poster-photo').uncheck();
    await page.waitForFunction(() => (document.querySelector('[data-testid=poster-preview]') as HTMLCanvasElement)?.style.opacity === '1', undefined, { polling: 200 });
    await page.getByTestId('poster-export').click();
    await page.getByTestId('poster-result').waitFor();
    const first = decodePNG(readFileSync((await page.getByTestId('poster-file').innerText()).trim()));
    await page.getByTestId('poster-photo').check();
    await h.screenshot('resume-4-poster-window-photograph');
    await page.getByTestId('poster-export').click();
    await page.waitForFunction(() => Number(document.querySelector('[data-testid=poster-progress]')?.getAttribute('data-share') ?? 0) > 0.2, undefined, { polling: 100 });
    await page.getByTestId('poster-stop').click();
    await page.getByTestId('poster-resume').waitFor();
    await page.waitForFunction(() => !(window as any).__mapmaker.galaxyVolume()?.finalBusy, undefined, { polling: 100 });
    const shareHeld = Number(await page.getByTestId('poster-progress').getAttribute('data-share'));
    await sharpMap(4);
    assert.equal(Number(await page.getByTestId('poster-progress').getAttribute('data-share')), shareHeld, 'nothing drawn while held');
    await h.screenshot('resume-5-poster-stopped');
    await page.getByTestId('poster-resume').click();
    await page.getByTestId('poster-result').waitFor();
    await page.getByTestId('poster-photo-given').waitFor();
    const second = decodePNG(readFileSync((await page.getByTestId('poster-file').innerText()).trim()));
    assert.deepEqual([second.width, second.height], [first.width, first.height]);
    let ps = 0, pm = 0;
    for (let i = 0; i < first.data.length; i++) { if ((i & 3) === 3) continue; const d = Math.abs(first.data[i] - second.data[i]); ps += d; pm = Math.max(pm, d); }
    console.log(`  (a poster of ${first.width} x ${first.height} held at ${(shareHeld * 100).toFixed(0)} % and resumed, against it made at once: on average ${(ps / (first.data.length * 0.75)).toFixed(4)} levels, at most ${pm})`);
    assert.ok(pm <= 1, `the poster held and resumed is the poster made at once (at most ${pm} apart)`);
    const render = await page.evaluate(() => { const s = (window as any).__mapmaker.store; const o = JSON.parse(s.world.get('map_space', s.spaceId).settings); return { r: o.space?.galaxy?.render ?? null, picture: !!s.galaxyPicture() }; });
    console.log(`  (the map's photograph: ${render.r?.width} x ${render.r?.height}, shown: ${render.picture})`);
    assert.deepEqual([render.r?.width, render.r?.height], [first.width, first.height]);
    assert.equal(render.picture, true);
    await h.screenshot('resume-6-poster-done-photograph');
    await page.getByTestId('poster-close').click();
    await page.waitForTimeout(1500);
    await h.screenshot('resume-7-map-shows-photograph');
    await page.evaluate(() => (window as any).__mapmaker.setTinyFinals(null));
    // Presentation on this map: the Shots and Export tabs over the preview; its export offers realms, lanes and names.
    await h.goto('shots');
    await page.getByTestId('new-shot').click();
    await page.getByTestId('shot-editor').waitFor();
    await page.getByTestId('present-pages').waitFor();
    await page.getByTestId('present-page-export').click();
    await page.getByTestId('separate-passes').locator('summary').click();
    for (const id of ['pass-background', 'pass-fills', 'pass-features', 'pass-labels', 'pass-overlays']) await page.getByTestId(id).waitFor();
    assert.deepEqual((await page.getByTestId('separate-passes').locator('label').allInnerTexts()).map((t) => t.trim()), ['Background', 'Realms', 'Lanes', 'Names', 'Texts (the date, title, text boxes and callouts)']);
    await h.screenshot('resume-8-presentation-space-tabs-layers');
  });

  if (only('starts')) await h.step('starting points, variations, Before, My galaxies and this project\'s galaxies; star birth set by the kind (D913)', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const thumbsReady = (sel: string, n: number) => page.waitForFunction(([q, k]) => document.querySelectorAll(`${q} canvas[data-ready="1"]`).length >= (k as number), [sel, n] as const, { polling: 300, ...(LOOK6 ? { timeout: 1500000 } : {}) });
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); localStorage.removeItem('mapmaker.myGalaxies'); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Starts');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The First Wheel');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    // A new galaxy opens on its starting points: six spirals, Fleecy (D915) and the Sombrero, then three smooth ones (D914),
    // three lively ones (D918), two seen from the side (D919; among the spirals, D3027) and the Square spiral beyond real
    // galaxies (D915), each a small picture; nothing to compare yet.
    await page.getByTestId('gs-panel-start').waitFor();
    assert.equal(await page.locator('[data-testid^=gs-start-pic-]').count(), 20);
    await thumbsReady('[data-testid=gs-starts-spirals]', 8);
    assert.equal(await page.getByTestId('gs-variations').count(), 0, 'the variations on a page of their own');
    assert.equal(await page.getByTestId('gs-before').count(), 0, 'no Before before the first change');
    assert.ok((await box('gs-picture')).height > 900, 'the picture keeps its height down to the foot of the window');
    await sharp();
    await h.screenshot('starts-1-start-page');
    // Pointing at a start shows it big, saying so; moving away, your galaxy again.
    await page.getByTestId('gs-start-m51').hover();
    await page.getByTestId('gs-shown').waitFor();
    assert.match(await text('gs-shown'), /^Preview: Two bold arms, like M51/);
    await page.waitForFunction(() => document.querySelector('[data-testid=gs-status]')?.getAttribute('data-quick') === '1' || document.querySelector('[data-testid=gs-status]')?.getAttribute('data-done') === '1');
    await h.screenshot('starts-2-preview-m51');
    await page.mouse.move(700, 1110);
    await page.getByTestId('gs-shown').waitFor({ state: 'detached' });
    // A dial set by hand, then a start: it replaces it and offers it back; Undo names the start.
    await topic('arms');
    await page.getByTestId('gs-control-arms').fill('6');
    await topic('start');
    await page.getByTestId('gs-start-m81').click();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Starting point: Big middle/);
    assert.match(await text('gs-bring'), /Bring back your own changes: Arms/);
    assert.match(await text('gs-what'), /^A spiral \(Sab\)/);
    await page.getByTestId('gs-bring-back').click();
    await topic('arms');
    assert.equal(await text('gs-value-arms'), '6', 'your arms brought back');
    await page.keyboard.press('Control+z');
    // (Undo shows the page of what it took back: Start.)
    await page.getByTestId('gs-panel-start').waitFor();
    await topic('arms');
    assert.equal(await text('gs-value-arms'), '2', 'undone: the start\'s two arms');
    // Star birth follows the kind (the fault of D912): at Sab less than at the default kind, unless set by hand.
    await topic('stars');
    assert.equal(await page.getByTestId('gs-dial-birth').getAttribute('data-hand'), '0');
    assert.match(await text('gs-line-birth'), /set by the kind/);
    assert.equal(await text('gs-value-birth'), 'little');
    // Six variations on their page, each with its word; How different; six others.
    await topic('variations');
    await thumbsReady('[data-testid=gs-variations]', 6);
    const words = await page.getByTestId('gs-variation').allTextContents();
    assert.equal(words.length, 6);
    assert.equal(new Set(words).size, 6, `six words: ${words.join('; ')}`);
    console.log(`  (variations: ${words.join('; ')})`);
    await page.getByTestId('gs-how-lot').click();
    const lot = await page.getByTestId('gs-variation').allTextContents();
    assert.ok(lot.filter((w) => w.includes(',')).length >= 3, `a lot moves two dials: ${lot.join('; ')}`);
    await page.getByTestId('gs-how-some').click();
    await page.getByTestId('gs-vary-again').click();
    await thumbsReady('[data-testid=gs-variations]', 6);
    await sharp();
    await h.screenshot('starts-3-big-middle-variations');
    // A variation taken; Undo names it.
    const first = (await page.getByTestId('gs-variation').first().textContent())!;
    await page.getByTestId('gs-variation').first().click();
    assert.ok((await page.getByTestId('gs-undo').getAttribute('title'))!.startsWith(`Undo: Variation: ${first}`));
    // Before, held (and B held): the picture before the last change, saying so.
    const b = await box('gs-before');
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.getByTestId('gs-shown').waitFor();
    assert.equal(await text('gs-shown'), 'Before your last change');
    await sharp();
    await h.screenshot('starts-4-before-held');
    await page.mouse.up();
    await page.getByTestId('gs-shown').waitFor({ state: 'detached' });
    await page.locator('.gs-right').click({ position: { x: 5, y: 5 } });
    await page.keyboard.down('b');
    await page.getByTestId('gs-shown').waitFor();
    await page.keyboard.up('b');
    await page.getByTestId('gs-shown').waitFor({ state: 'detached' });
    await page.getByTestId('gs-before-menu').click();
    await page.getByTestId('gs-before-opened').click();
    assert.match((await page.getByTestId('gs-before').getAttribute('title'))!, /when the studio opened/);
    // A start keeps a locked dial, and says so.
    await topic('arms');
    const arms = await text('gs-value-arms');
    await page.getByTestId('gs-dial-arms').hover();
    await page.getByTestId('gs-lock-arms').click();
    for (const id of ['m101', 'm51', 'milky-way']) {
      await topic('start');
      assert.match(await text('gs-panel-start'), /but the locked dial/);
      await page.getByTestId(`gs-start-${id}`).click();
      await topic('arms');
      assert.equal(await text('gs-value-arms'), arms, 'the locked arms kept');
    }
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Undo: Starting point/);
    // (D3027) *Surprise me* is gone from the studio.
    assert.equal(await page.getByTestId('galaxy-studio').getByText(/surprise/i).count(), 0);
    await sharp();
    await h.screenshot('starts-5-locked-arms');
    // My galaxies: kept on this computer, offered in every project.
    await topic('start');
    await page.getByTestId('gs-name').fill('The First Wheel');
    await page.getByTestId('gs-own').click();
    await page.getByTestId('gs-keep-mine').click();
    assert.equal(await page.getByTestId('gs-mine-item').count(), 1);
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('mapmaker.myGalaxies') ?? '[]'));
    assert.equal(kept.length, 1);
    assert.equal(kept[0].name, 'The First Wheel');
    assert.equal(kept[0].g.design.map.pins, undefined, 'no held star systems kept with it');
    // Used for a map; a second galaxy offers it twice: as one of this project's galaxies, and in My galaxies.
    const keyOf = () => page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.design.dials; });
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const firstDials = await keyOf();
    await page.getByTestId('studio-map').click();
    await page.getByTestId('menu-map').click();
    await page.getByTestId('command-new-map').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Second Wheel');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-panel-start').waitFor();
    await page.getByTestId('gs-own').click();
    assert.equal(await page.getByTestId('gs-ours-item').count(), 1);
    assert.equal(await page.getByTestId('gs-mine-item').count(), 1);
    await thumbsReady('[data-testid=gs-ours]', 1);
    await page.getByTestId('gs-ours-item').click();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Starting point: The First Wheel/);
    await sharp();
    await h.screenshot('starts-6-this-projects-galaxy');
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const second = await keyOf();
    for (const k of ['kind', 'bar', 'size', 'winding', 'middle']) assert.equal(second[k], firstDials[k], `${k} as the first galaxy's`);
  });

  if (only('arms')) await h.step('the new way of drawing arms (D915): the Fleecy and Square spiral starts; Tidy or fleecy, Branching, Arm shape and Corners per turn; kept with the map', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const away = async () => { await page.mouse.move(700, 1110); if (await page.getByTestId('gs-shown').count()) await page.getByTestId('gs-shown').waitFor({ state: 'detached' }); };
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Arms');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Square One');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-panel-start').waitFor();
    // Fleecy among the spirals, like NGC 4414; the Square spiral beyond real galaxies.
    await page.getByTestId('gs-start-pic-fleecy').waitFor();
    await page.getByTestId('gs-starts-beyond').getByTestId('gs-start-pic-square').waitFor();
    await page.getByTestId('gs-start-fleecy').click();
    await away();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Starting point: Fleecy/);
    assert.match((await page.getByTestId('gs-twin').textContent())!, /NGC 4414/);
    await topic('arms');
    assert.match(await text('gs-value-fleece'), /very fleecy, many pieces/);
    await sharp();
    await h.screenshot('arms-1-fleecy-like-ngc4414');
    // The Square spiral: angular arms, four corners a turn, not seen in nature.
    await topic('start');
    await page.getByTestId('gs-start-square').click();
    await away();
    assert.match(await text('gs-common'), /Not seen in nature/);
    // (D916: no real twin beside a galaxy past nature; before, M51.)
    assert.equal(await page.getByTestId('gs-twin').count(), 0);
    assert.match(await text('gs-twin-none'), /No real galaxy is like yours: arm shape goes past nature/);
    await topic('arms');
    assert.match(await text('gs-value-fleece'), /tidy, long arms/);
    assert.match(await text('gs-value-angular'), /straight between corners/);
    assert.match(await text('gs-value-corners'), /^4 · square/);
    await sharp();
    await h.screenshot('arms-2-square-spiral-odd-shapes');
    // Six corners, branching arms: each a step of the studio's undo.
    await page.getByTestId('gs-control-corners').fill('6');
    assert.match(await text('gs-value-corners'), /^6 · six-sided/);
    await page.getByTestId('gs-control-branch').fill('1');
    assert.match(await text('gs-value-branch'), /much branching/);
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Branching/);
    await sharp();
    await h.screenshot('arms-3-six-sided-branching');
    // Used for a map: the arm pattern's shape kept with it; its star systems ride the angular arms.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const g = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy; });
    const arms = g.design.parts.find((p: { type: string }) => p.type === 'arms').values;
    assert.ok(arms.angular === 1 && arms.corners === 6 && arms.branch === 1 && arms.fleece === 0, `kept: ${JSON.stringify(arms)}`);
    assert.equal(g.design.gen.look, 6, 'made with today\'s look');
  });

  if (only('smooth')) await h.step('round and lens-shaped galaxies (D914): the smooth starts and the Sombrero; the kind before the spirals; Roundness and the middle\'s light', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const thumbsReady = (sel: string, n: number) => page.waitForFunction(([q, k]) => document.querySelectorAll(`${q} canvas[data-ready="1"]`).length >= (k as number), [sel, n] as const, { polling: 300, ...(LOOK6 ? { timeout: 1500000 } : {}) });
    // (The pointer moved off the starts, so that no preview shows in the pictures.)
    const away = async () => { await page.mouse.move(700, 1110); if (await page.getByTestId('gs-shown').count()) await page.getByTestId('gs-shown').waitFor({ state: 'detached' }); };
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Smooth');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Round One');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-panel-start').waitFor();
    // The smooth group's three pictures, and the Sombrero among the spirals.
    await thumbsReady('[data-testid=gs-starts-smooth]', 3);
    await page.getByTestId('gs-start-pic-sombrero').waitFor();
    await sharp();
    await h.screenshot('smooth-1-start-step-ten-starts');
    // Smooth and round: a smooth galaxy (E), like IC 2006; no arms; the middle's light set by the kind.
    await page.getByTestId('gs-start-smooth').click();
    await away();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Starting point: Smooth and round/);
    assert.match(await text('gs-common'), /^Common: most smooth galaxies look like this/);
    assert.match(await text('gs-what'), /^A smooth galaxy \(E\)/);
    assert.match((await page.getByTestId('gs-twin').textContent())!, /IC 2006/);
    await topic('whole');
    assert.match(await text('gs-value-kind'), /^E · smooth and round/);
    await topic('middle');
    assert.match(await text('gs-value-sersic'), /peaked · Sérsic 4/);
    assert.match(await text('gs-line-sersic'), /set by the kind/);
    assert.match(await text('gs-value-round'), /^E1 · round/);
    await sharp();
    await h.screenshot('smooth-2-smooth-and-round');
    await topic('arms');
    await page.getByTestId('gs-armless').waitFor();
    // The Sombrero: from the side, its huge, peaked middle set by hand; like M104.
    await topic('start');
    await page.getByTestId('gs-start-sombrero').click();
    assert.match((await page.getByTestId('gs-twin').textContent())!, /M104/);
    assert.doesNotMatch(await text('gs-common'), /Not seen in nature/, 'M104 is real');
    assert.equal(await page.locator('.gs-viewbar button.on').textContent(), 'From the side');
    await away();
    await sharp();
    await h.screenshot('smooth-3-sombrero-from-the-side');
    // Lens-shaped, like NGC 5866; then back to a spiral start: a spiral again.
    await page.getByTestId('gs-start-lens').click();
    assert.match(await text('gs-what'), /^A lens-shaped galaxy \(S0\)/);
    await away();
    await sharp();
    await h.screenshot('smooth-4-lens-shaped');
    await page.getByTestId('gs-start-giant').click();
    assert.match((await page.getByTestId('gs-twin').textContent())!, /NGC 1132/);
    await away();
    await sharp();
    await h.screenshot('smooth-5-giant');
    await page.getByTestId('gs-start-m51').click();
    assert.match(await text('gs-what'), /^A spiral \(Sbc\)/);
    // Used for a map: kept with its kind and middle.
    await page.getByTestId('gs-start-smooth').click();
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const d = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.design.dials; });
    assert.ok(d && d.kind === -5 && d.sersic === 4 && d.round === 1, `kept: ${JSON.stringify(d)}`);
  });

  if (only('rings')) await h.step('rings (D917): the Rings page and its cards: an inner ring where the bar gathers gas, then an outer and a nuclear one; Where, Its light and its star birth; taken away and brought back; kept with the map', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const undoTitle = async () => (await page.getByTestId('gs-undo').getAttribute('title')) ?? '';
    const away = async () => { await page.mouse.move(700, 1110); if (await page.getByTestId('gs-shown').count()) await page.getByTestId('gs-shown').waitFor({ state: 'detached' }); };
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Rings');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Ringed One');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-panel-start').waitFor();
    await page.getByTestId('gs-start-ngc1300').click();
    await away();
    // The Rings page: Add a ring, with a picture of the galaxy with the ring it would get.
    await topic('rings');
    await page.getByTestId('gs-add-ring-pic').waitFor();
    assert.equal(await page.getByTestId('gs-ring-card').count(), 0);
    assert.match(await text('gs-rings-note'), /round the bar/);
    await page.getByTestId('gs-add-ring').click();
    await away();
    assert.match(await undoTitle(), /Ring added: inner ring/);
    assert.equal(await page.getByTestId('gs-ring-card').count(), 1);
    assert.match(await text('gs-value-ringWhere'), /^Inner ring · round the bar/);
    assert.match(await text('gs-what'), /\(SB\(r\)bc\)/);
    assert.match(await text('gs-ring-open'), /Inner ring round the bar/);
    await sharp();
    await h.screenshot('rings-1-inner-ring-round-the-bar');
    // Then an outer ring and a nuclear one, each placed to suit the galaxy; its card the one open.
    await page.getByTestId('gs-add-ring').click();
    assert.match(await undoTitle(), /Ring added: outer ring/);
    assert.match(await text('gs-value-ringWhere'), /^Outer ring · far out/);
    await page.getByTestId('gs-add-ring').click();
    await away();
    assert.match(await undoTitle(), /Ring added: nuclear ring/);
    assert.equal(await page.getByTestId('gs-ring-card').count(), 3);
    assert.equal(await page.locator('[data-testid=gs-ring-card].on').count(), 1, 'only the card being edited is open');
    assert.match(await text('gs-what'), /\(\(R\)SB\(r\)bc\)/);
    await sharp();
    await h.screenshot('rings-2-three-rings');
    // The open card's dials: Its light, then its star birth.
    await page.getByTestId('gs-control-ringLight').fill('850');
    assert.match(await text('gs-value-ringLight'), /very bright/);
    assert.match(await undoTitle(), /Nuclear ring: Its light: as usual → very bright/);
    await page.getByTestId('gs-control-ringBirth').fill('0');
    assert.match(await text('gs-value-ringBirth'), /old stars only/);
    // Where: the nuclear ring moved out round the bar (a second inner ring), then back.
    await page.getByTestId('gs-control-ringWhere').fill('1');
    assert.match(await undoTitle(), /Ring: nuclear ring → inner ring/);
    await page.getByTestId('gs-undo').click();
    assert.match(await text('gs-value-ringWhere'), /^Nuclear ring/);
    // Taken away, and brought back by Undo.
    await page.getByTestId('gs-ring-remove').first().click();
    assert.equal(await page.getByTestId('gs-ring-card').count(), 2);
    assert.match(await undoTitle(), /Ring taken away: inner ring/);
    await page.getByTestId('gs-undo').click();
    assert.equal(await page.getByTestId('gs-ring-card').count(), 3);
    await away();
    await sharp();
    await h.screenshot('rings-3-bright-nuclear-ring-old-stars');
    // Used for a map: its rings kept with it, its star systems as without them.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const g = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy; });
    const rings = g.design.parts.filter((p: { type: string }) => p.type === 'ring').map((p: { values: Record<string, number> }) => p.values);
    assert.deepEqual(rings.map((v: Record<string, number>) => v.where), [1, 2, 0], `kept: ${JSON.stringify(rings)}`);
    assert.ok(rings[2].light > 2.5 && rings[2].birth === 0.1, `the nuclear ring's light and star birth: ${JSON.stringify(rings[2])}`);
    const noRings = { ...g, design: { ...g.design, parts: g.design.parts.filter((p: { type: string }) => p.type !== 'ring') } };
    assert.deepEqual(galaxyCatalogue(g).stars.map((x) => [x.id, x.x, x.y]), galaxyCatalogue(noRings).stars.map((x) => [x.id, x.x, x.y]), 'the rings move no star system');
  });
  if (only('lively')) await h.step('ragged galaxies and starbursts (D918): the lively starts beside their twins; the kind past Sd; Where stars are born and Lopsided; kept with the map', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const thumbsReady = (sel: string, n: number) => page.waitForFunction(([q, k]) => document.querySelectorAll(`${q} canvas[data-ready="1"]`).length >= (k as number), [sel, n] as const, { polling: 300, ...(LOOK6 ? { timeout: 1500000 } : {}) });
    const away = async () => { await page.mouse.move(700, 1110); if (await page.getByTestId('gs-shown').count()) await page.getByTestId('gs-shown').waitFor({ state: 'detached' }); };
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Lively');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Ragged One');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-panel-start').waitFor();
    // The lively group's three pictures.
    await thumbsReady('[data-testid=gs-starts-lively]', 3);
    await page.getByTestId('gs-starts-lively').scrollIntoViewIfNeeded();
    await sharp();
    await h.screenshot('lively-1-start-step-lively-group');
    // The ragged dwarf: like NGC 4449, a barred ragged galaxy (IBm), its new stars scattered, lopsided.
    await page.getByTestId('gs-start-ragged').click();
    await away();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Starting point: Ragged dwarf/);
    assert.match(await text('gs-what'), /^A barred ragged galaxy \(IBm\)/);
    assert.match(await text('gs-common'), /^Common: most ragged galaxies look like this/);
    assert.match((await page.getByTestId('gs-twin').textContent())!, /NGC 4449/);
    assert.doesNotMatch(await text('gs-right'), /later step/, 'ragged galaxies are here now');
    // (No arm to vary in a galaxy without arms.)
    await topic('variations');
    const words = await page.locator('[data-testid=gs-variation] span').allTextContents();
    assert.ok(words.length >= 5 && words.every((w) => !/more arms|fewer arms|longer arms|shorter arms|wound/.test(w)), words.join('; '));
    await topic('whole');
    assert.match(await text('gs-value-kind'), /^Im · ragged, no arms/);
    assert.match(await text('gs-value-lop'), /lopsided, its bar off centre/);
    await sharp();
    await h.screenshot('lively-2-ragged-dwarf-whole');
    await topic('stars');
    assert.match(await text('gs-value-where'), /scattered everywhere/);
    assert.match(await text('gs-line-where'), /set by the kind/);
    // Where stars are born moved by hand to the middle: a starburst; undo names it.
    await page.getByTestId('gs-control-where').fill('0.04');
    assert.match(await text('gs-value-where'), /crowded in the middle/);
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Where stars are born/);
    assert.match(await text('gs-what'), / a starburst/);
    await page.getByTestId('gs-undo').click();
    assert.match(await text('gs-value-where'), /scattered everywhere/);
    await topic('arms');
    await page.getByTestId('gs-armless').waitFor();
    // The starburst, like M82 (tilted: edge on its dust hides the burst); the blue compact dwarf, like I Zwicky 18.
    await topic('start');
    await page.getByTestId('gs-start-starburst').click();
    assert.match((await page.getByTestId('gs-twin').textContent())!, /M82/);
    assert.match(await text('gs-what'), / a starburst/);
    await page.getByTestId('gs-view-tilted').click();
    await away();
    await sharp();
    await h.screenshot('lively-3-starburst-tilted');
    await page.getByTestId('gs-start-bcd').click();
    assert.match((await page.getByTestId('gs-twin').textContent())!, /I Zwicky 18/);
    assert.match(await text('gs-what'), /^A blue compact dwarf/);
    await page.getByTestId('gs-view-tilted').click();
    await away();
    await sharp();
    await h.screenshot('lively-4-blue-compact-dwarf');
    // Used for a map: kept with its kind, where its new stars are born and how lopsided.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const d = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.design.dials; });
    assert.ok(d && d.kind === 10 && d.where === 0.06 && d.lop === 0.2, `kept: ${JSON.stringify(d)}`);
  });

  if (only('side')) await h.step('the side view (D919): the starts seen from the side beside their twins; From the side\'s five dials; the Sombrero 6° above its plane; kept with the map, its star systems riding the bent edges', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const thumbsReady = (sel: string, n: number) => page.waitForFunction(([q, k]) => document.querySelectorAll(`${q} canvas[data-ready="1"]`).length >= (k as number), [sel, n] as const, { polling: 300, ...(LOOK6 ? { timeout: 1500000 } : {}) });
    const away = async () => { await page.mouse.move(700, 1110); if (await page.getByTestId('gs-shown').count()) await page.getByTestId('gs-shown').waitFor({ state: 'detached' }); };
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Side');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Bent One');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-panel-start').waitFor();
    // The two seen from the side, among the spirals: each picture from the side.
    await thumbsReady('[data-testid=gs-starts-spirals]', 10);
    await sharp();
    await h.screenshot('side-1-start-step-from-the-side');
    // Peanut middle, bent edges: like NGC 4013.
    await page.getByTestId('gs-start-ngc4013').click();
    await away();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Starting point: Peanut middle, bent edges/);
    assert.match((await page.getByTestId('gs-twin').textContent())!, /NGC 4013/);
    // (All five on the Side view page, nothing folded away.)
    await topic('side');
    assert.equal(await page.locator('.gs-page .gs-dial').count(), 5);
    assert.match(await text('gs-value-boxy'), /a peanut/);
    assert.match(await text('gs-value-warp'), /^4\.0° · bent/);
    assert.match(await text('gs-value-thick'), /^25 % of the old stars/);
    assert.match(await text('gs-value-flare'), /even to the edge/);
    assert.match(await text('gs-value-lifted'), /threads/);
    await page.getByTestId('gs-view-side').click();
    await away();
    await sharp();
    await h.screenshot('side-2-peanut-bent-edges-from-the-side');
    // Bent edges by hand, past nature: undo names it, What it is says so; undone.
    await page.getByTestId('gs-control-warp').fill('12');
    assert.match(await text('gs-value-warp'), /bent past nature/);
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Bent edges/);
    assert.match(await text('gs-common'), /Not seen in nature/);
    await page.getByTestId('gs-undo').click();
    assert.match(await text('gs-value-warp'), /^4\.0°/);
    // The flare and the dust above the plane by hand.
    await page.getByTestId('gs-control-flare').fill('2.5');
    assert.match(await text('gs-value-flare'), /2\.5 × as thick at the edge/);
    await page.getByTestId('gs-control-lifted').fill('1');
    assert.match(await text('gs-value-lifted'), /thick with threads/);
    // Dusty, from the side: like NGC 891 (a start puts the side dials back as its picture shows them).
    await topic('start');
    await page.getByTestId('gs-start-ngc891').click();
    await away();
    assert.match((await page.getByTestId('gs-twin').textContent())!, /NGC 891/);
    await page.getByTestId('gs-view-side').click();
    await away();
    await sharp();
    await h.screenshot('side-3-dusty-from-the-side');
    // The Sombrero's picture 6° above its plane, as M104 is seen.
    await page.getByTestId('gs-start-sombrero').hover();
    await page.getByTestId('gs-shown').waitFor();
    await page.getByTestId('gs-start-ngc4013').click();
    await away();
    // Used for a map: kept with its side dials; its outer star systems lifted with the bent edges.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const kept = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.design.dials; });
    assert.ok(kept && kept.boxy === 1 && kept.warp === 4 && kept.thick === 0.25, `kept: ${JSON.stringify(kept)}`);
  });
  if (only('around')) await h.step('round the galaxy (D920): the faint starts beside their twins; How faint, the faint glow round it, its size, the star clusters; the Little galaxies card; kept with the map', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    const thumbsReady = (sel: string, n: number) => page.waitForFunction(([q, k]) => document.querySelectorAll(`${q} canvas[data-ready="1"]`).length >= (k as number), [sel, n] as const, { polling: 300, ...(LOOK6 ? { timeout: 1500000 } : {}) });
    const away = async () => { await page.mouse.move(700, 1110); if (await page.getByTestId('gs-shown').count()) await page.getByTestId('gs-shown').waitFor({ state: 'detached' }); };
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Faint');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Ghost');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    await page.getByTestId('gs-panel-start').waitFor();
    // The faint group: three pictures.
    await thumbsReady('[data-testid=gs-starts-faint]', 3);
    await page.getByTestId('gs-starts-faint').scrollIntoViewIfNeeded();
    await sharp();
    await h.screenshot('around-1-start-step-faint');
    // Faint and wide: like NGC 1052-DF2, its photograph and credit.
    await page.getByTestId('gs-start-df2').click();
    await away();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Starting point: Faint and wide/);
    assert.match(await text('gs-twin'), /NGC 1052-DF2/);
    assert.match(await text('gs-credit'), /van Dokkum/);
    // The ghostly giant: like Malin 1, no photograph to show.
    await page.getByTestId('gs-start-malin1').click();
    await away();
    assert.match(await text('gs-twin'), /Malin 1/);
    assert.equal(await page.locator('[data-testid=gs-twin] img').count(), 0);
    await topic('whole');
    assert.match(await text('gs-value-faint'), /^25\.0 · very faint/);
    assert.match((await page.getByTestId('gs-value-faint').getAttribute('title'))!, /^25\.0 · very faint · 21 × fainter than most/);
    await topic('around');
    assert.equal(await page.locator('.gs-page .gs-dial').count(), 3);
    assert.match(await text('gs-value-halo'), /hardly seen/);
    assert.match(await text('gs-value-clusters'), /^none/);
    // The glow round it by hand: undo names it.
    await page.getByTestId('gs-control-halo').fill('3');
    assert.match(await text('gs-value-halo'), /^3\.0 × · bright/);
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Faint glow round it/);
    await page.getByTestId('gs-dial-haloSize').scrollIntoViewIfNeeded();
    await sharp();
    await h.screenshot('around-2-ghostly-giant-glow-round-it');
    // Little galaxies: added below them, worked out by the galaxy's size; how many by hand.
    await page.getByTestId('gs-add-little').click();
    await page.getByTestId('gs-little-card').waitFor();
    assert.match(await text('gs-little-count'), /15 round it/);
    await page.getByTestId('gs-control-littleCount').fill('8');
    assert.match(await text('gs-little-count'), /8 round it/);
    assert.equal(await page.getByTestId('gs-add-little').count(), 0, 'added once a galaxy');
    assert.equal(await page.getByTestId('gs-shown').count(), 0, 'no preview left on the picture (D3027)');
    await page.getByTestId('gs-view-whole').click();
    await sharp();
    await h.screenshot('around-3-little-galaxies-card');
    // Taken away and brought back.
    await page.getByTestId('gs-little-remove').click();
    assert.equal(await page.getByTestId('gs-little-card').count(), 0);
    await page.getByTestId('gs-undo').click();
    await page.getByTestId('gs-little-card').waitFor();
    // Used for a map: kept with its dials round it and its card.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const kept = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy.design; });
    assert.ok(kept && kept.dials.faint === 25 && kept.dials.halo === 3 && kept.parts.some((p: { type: string; values?: { count?: number } }) => p.type === 'little' && p.values?.count === 8), `kept: ${JSON.stringify(kept.dials)}`);
  });

  if (only('brush')) await h.step('the brushes (D921): Your own touches painted on the picture (two arms of star birth with lanes of dust on a lens-shaped galaxy, a tint), each one step of Undo; the strokes stay when the galaxy changes, kept with the map, the same at every size', async () => {
    page.setDefaultTimeout(300000);
    const text = async (id: string) => (await page.getByTestId(id).textContent()) ?? '';
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Painted');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check();
    await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space');
    await page.getByTestId('new-map-name').fill('The Painted Spiral');
    await page.getByTestId('new-map-galaxy-studio').click();
    await page.getByTestId('galaxy-studio').waitFor();
    // (A lens-shaped galaxy, without arms of its own: the arms painted on it are its only ones.)
    await page.getByTestId('gs-start-lens').click();
    await page.getByTestId('gs-view-above').click();
    // The Paint page: painting at once; what it paints, the brush's size; Tint's colours only for Tint.
    await topic('paint');
    await page.getByTestId('gs-touch-card').waitFor();
    assert.equal(await page.getByTestId('gs-canvas').getAttribute('data-painting'), '1');
    assert.match(await text('gs-touch-count'), /Nothing painted yet/);
    assert.equal(await page.getByTestId('gs-paints').locator('button').count(), 6);
    assert.equal(await page.getByTestId('gs-tints').count(), 0);
    assert.match(await text('gs-value-brushSize'), /^2,000 light-years across/);
    const box = (await page.getByTestId('gs-canvas').boundingBox())!, cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    /** A stroke along part of a spiral round the middle (px from it, at its start and end), as a hand would paint it. */
    const paint = async (r0: number, r1: number, a0: number, a1: number) => {
      const at = (f: number): [number, number] => { const r = r0 + (r1 - r0) * f, a = a0 + (a1 - a0) * f; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
      await page.mouse.move(...at(0));
      await page.mouse.down();
      for (let i = 1; i <= 40; i++) await page.mouse.move(...at(i / 40));
      await page.mouse.up();
    };
    const size = async (ly: number) => { await page.getByTestId('gs-control-brushSize').fill(String(Math.round(1000 * Math.log(ly / 10) / Math.log(20000 / 10)))); };
    // Two arms of star birth, a lane of dust along the inner edge of each, a tint over part of one.
    await page.getByTestId('gs-paints-birth').click();
    await size(3000);
    assert.match(await text('gs-value-brushSize'), /^3,000 light-years across/);
    await paint(60, 330, 0, 3.4);
    await page.getByTestId('gs-touch-count').filter({ hasText: '1 stroke' }).waitFor();
    assert.match((await page.getByTestId('gs-undo').getAttribute('title'))!, /Painted star birth, 3,000 light-years across/);
    await paint(60, 330, Math.PI, Math.PI + 3.4);
    await page.getByTestId('gs-paints-dust').click();
    await size(1000);
    await paint(52, 310, 0.1, 3.4);
    await paint(52, 310, Math.PI + 0.1, Math.PI + 3.4);
    await page.getByTestId('gs-paints-tint').click();
    await page.getByTestId('gs-tints').waitFor();
    await page.getByTestId('gs-tint-pink').click();
    await size(8000);
    await paint(140, 300, Math.PI + 1.4, Math.PI + 3.0);
    await page.getByTestId('gs-touch-count').filter({ hasText: '5 strokes' }).waitFor();
    assert.match(await text('gs-touch-count'), /5 strokes painted/);
    await page.mouse.move(cx + 40, cy - 60);
    await sharp();
    await h.screenshot('brush-1-painted-from-above');
    // Done: dragging turns the galaxy again; Escape too stops painting.
    await page.getByTestId('gs-paint').click();
    assert.equal(await page.getByTestId('gs-canvas').getAttribute('data-painting'), '0');
    await page.getByTestId('gs-paint').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByTestId('gs-canvas').getAttribute('data-painting'), '0');
    assert.equal(await page.getByTestId('galaxy-studio').count(), 1, 'Escape stopped painting, the studio open');
    // The galaxy changed (a new winding): the strokes stay as painted.
    // (The newest galaxy draft: earlier steps leave their own projects' drafts.)
    const draft = () => page.evaluate(() => { let best: { at: number; t: string } | null = null; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/^mapmaker\.draft\..*\.galaxy\./.test(k)) { const d = JSON.parse(localStorage.getItem(k)!); if (!best || (d.savedAt ?? 0) > best.at) best = { at: d.savedAt ?? 0, t: JSON.stringify(d.work?.design?.touches ?? null) }; } } return best?.t ?? null; });
    const before = await draft();
    assert.ok(before && JSON.parse(before).length === 5, `the draft keeps 5 strokes: ${before?.slice(0, 80)}`);
    await topic('whole');
    await page.getByTestId('gs-control-size').fill(String(Math.round(1000 * Math.log(70000 / 1000) / Math.log(500000 / 1000))));
    await page.getByTestId('gs-view-tilted').click();
    await sharp();
    await h.screenshot('brush-2-larger-strokes-stay');
    assert.equal(await draft(), before, 'a new size leaves every stroke as painted');
    // Undo: the size, then the tint; Redo brings it back.
    await page.getByTestId('gs-undo').click();
    await page.getByTestId('gs-undo').click();
    await page.getByTestId('gs-panel-paint').waitFor();
    assert.match(await text('gs-touch-count'), /4 strokes/);
    await page.getByTestId('gs-redo').click();
    assert.match(await text('gs-touch-count'), /5 strokes/);
    // Kept with the map.
    await finish();
    await page.getByTestId('galaxy-studio').waitFor({ state: 'detached', timeout: 600000 });
    const kept = await page.evaluate(() => { const s = (window as any).__mapmaker.store; return JSON.parse(s.world.get('map_space', s.spaceId).settings).space.galaxy; });
    assert.deepEqual(kept.design.touches.map((t: { what: string }) => t.what), ['birth', 'birth', 'dust', 'dust', 'tint']);
    // The same at every size: the picture at twice the size, halved, as the picture at once; the strokes far more than the difference.
    const cam = { lon: -60, lat: 89.9, zoom: 0, rotation: 0, projection: 'equirectangular' };
    // (D3023: with look 6 on, the small pictures of a galaxy made for them.)
    const still = (g: unknown, w: number, hh: number) => h.hook<number[]>(LOOK6 ? 'galaxySmall' : 'galaxyStill', g, cam, w, hh, 16);
    // (D3025: with all their stars, as a user sees them: a tiny galaxy has a fiftieth of them, so what is painted as star birth hardly shows there. The map
    // closed first, or its own galaxy would be made whole too.)
    const look6 = (v: string | boolean) => page.evaluate((x) => { const m = (window as any).__mapmaker; if (m.store.world) m.store.closeProject(); m.setLook6(x); }, v);
    if (LOOK6) await look6(true);
    const W2 = 320, H2 = 200, small = await still(kept, W2, H2), big = await still(kept, W2 * 2, H2 * 2);
    const bare = await still({ ...kept, design: { ...kept.design, touches: undefined } }, W2, H2);
    if (LOOK6) await look6(process.env.GALAXY_LOOK6 === 'on' ? 'shipped' : 'tiny');
    // (In blocks of 8 pixels (16 in the big one), so that the pictures' own grain, which differs with the size, averages
    // out; where the strokes change the picture by more than 4 levels.)
    const K = 8, BW = W2 / K, BH = H2 / K, mean = (img: number[], w: number, k: number, bx: number, by: number, c: number) => { let t = 0; for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) t += img[((by * k + y) * w + bx * k + x) * 3 + c]; return t / (k * k); };
    let dSize = 0, dStrokes = 0, blocks = 0;
    for (let by = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++) {
      let st = 0, sz = 0;
      for (let c = 0; c < 3; c++) { const a = mean(small, W2, K, bx, by, c); st += Math.abs(a - mean(bare, W2, K, bx, by, c)) / 3; sz += Math.abs(a - mean(big, W2 * 2, K * 2, bx, by, c)) / 3; }
      if (st > 4) { blocks++; dStrokes += st; dSize += sz; }
    }
    dSize /= Math.max(1, blocks); dStrokes /= Math.max(1, blocks);
    console.log(`  (where the strokes are, ${blocks} blocks of 8 pixels: the picture at twice the size, halved, against the picture at once ${dSize.toFixed(2)} levels in 255 on average; with and without the strokes ${dStrokes.toFixed(2)})`);
    writeFileSync(join(h.out, 'brush-3-small.png'), encodePng(W2, H2, Uint8Array.from(small)));
    writeFileSync(join(h.out, 'brush-3-big.png'), encodePng(W2 * 2, H2 * 2, Uint8Array.from(big)));
    writeFileSync(join(h.out, 'brush-3-bare.png'), encodePng(W2, H2, Uint8Array.from(bare)));
    assert.ok(blocks >= 20 && dStrokes > 10, `the strokes are seen (${blocks} blocks, ${dStrokes.toFixed(2)})`);
    assert.ok(dSize < dStrokes / 4, `the same at every size (${dSize.toFixed(2)} against ${dStrokes.toFixed(2)})`);
  });
  // (D3031) What moves is a picture of its own in every frame with a graphics card, the last one as a net in space without: both asked for by hand here (setLook6's second number).
  if (only('moving') && LOOK6) await h.step('a map\'s galaxy moved with the mouse (D3031), turned, turned down to its side, drawn nearer and back: a picture taken in the middle of it beside the finished one of the very same camera: solid, everything in its place, nothing dark where the galaxy is, no border; let go, no jump; at rest the same picture, to the byte, however it was moved', async () => {
    page.setDefaultTimeout(600000); const was = page.viewportSize()!; await page.setViewportSize({ width: 1180, height: 800 });
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click(); await page.getByTestId('project-name').fill('Moving'); await page.getByTestId('project-create').click(); await page.getByTestId('map-gallery').waitFor();
    await page.getByTestId('new-map-galaxies').check(); await page.getByTestId('new-map-galaxy').focus(); await page.keyboard.press('Space'); await page.getByTestId('new-map-create').click(); await page.getByTestId('map-canvas').waitFor();
    const size = process.env.GALAXY_LOOK6 === 'on' ? 'shipped' : 'tiny', way = (q?: number) => page.evaluate(([v, q]) => (window as any).__mapmaker.setLook6(v, q), [size, q] as const);
    const done = () => page.waitForFunction(() => !!(window as any).__mapmaker.galaxyVolume()?.drawn?.done, undefined, { polling: 100, timeout: 900000 }), b = (await page.getByTestId('map-canvas').boundingBox())!, at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const camera = async (c: Record<string, number>) => { await page.evaluate((c) => { const s = (window as any).__mapmaker.store; s.setCamera({ ...s.camera, ...c }); }, c); await page.waitForTimeout(300); await done(); };
    type Got = { w: number; h: number; rgb: Uint8Array; samples: number; cam: string };
    /** The map as it stands on the screen: at once, or as soon as the camera, once it has moved from `from`, is the same for two frames. */
    const seen = async (from?: string): Promise<Got> => {
      const g = await page.evaluate((from) => new Promise<{ w: number; h: number; rgb: string; samples: number; cam: string }>((then) => {
        const m = (window as any).__mapmaker, c = document.querySelector('[data-testid=map-canvas]') as HTMLCanvasElement, cam = () => JSON.stringify(m.store.camera); let last = '', same = 0;
        const look = () => {
          const now = cam(); same = now === last ? same + 1 : 0; last = now; if (from !== undefined && (now === from || same < 2)) { requestAnimationFrame(look); return; }
          const k = new OffscreenCanvas(c.width, c.height), t = k.getContext('2d')!; t.drawImage(c, 0, 0); const d = t.getImageData(0, 0, k.width, k.height).data, o = new Uint8Array(k.width * k.height * 3); for (let i = 0, q = 0; i < d.length; i += 4) { o[q++] = d[i]; o[q++] = d[i + 1]; o[q++] = d[i + 2]; }
          let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); then({ w: k.width, h: k.height, rgb: btoa(s), samples: m.galaxyVolume()?.drawn?.samples ?? -1, cam: now });
        }; look();
      }), from); return { ...g, rgb: Uint8Array.from(Buffer.from(g.rgb, 'base64')) };
    };
    /** How a picture lies to the finished one: how much lighter or darker its blocks of 8 pixels are, on average (of 255); how many of the blocks with something in them are dark (of 1,000); how far (pixels) its parts lie from their places. */
    const beside = (a: Got, t: Got): { light: number; dark: number; off: number[] } => {
      const n = 8, bw = Math.floor(a.w / n), bh = Math.floor(a.h / n), grey = (g: Got, x: number, y: number): number => { const i = 3 * (y * g.w + x); return (g.rgb[i] + g.rgb[i + 1] + g.rgb[i + 2]) / 3; }, mean = (g: Got, i: number, j: number): number => { let v = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) v += grey(g, i * n + x, j * n + y); return v / (n * n); };
      let light = 0, dark = 0, lit = 0; for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const p = mean(a, i, j), q = mean(t, i, j); light += Math.abs(p - q); if (q > 24) { lit++; if (p < 0.35 * q) dark++; } }
      // (each of 5 by 3 parts of the middle, laid so many pixels to every side: where it is most like the finished one; the nearest place that is as good, for along a disc seen from the side one is as good as the next)
      const off: number[] = [], pw = Math.floor(a.w / 7), ph = Math.floor(a.h / 5); for (let v = 1; v < 4; v++) for (let u = 1; u < 6; u++) {
        let sum = 0; const all: Array<[number, number]> = [], cost = (dx: number, dy: number): number => { let s = 0; for (let y = v * ph; y < (v + 1) * ph; y += 3) for (let x = u * pw; x < (u + 1) * pw; x += 3) s += Math.abs(grey(a, x + dx, y + dy) - grey(t, x, y)); return s; }; for (let y = v * ph; y < (v + 1) * ph; y += 3) for (let x = u * pw; x < (u + 1) * pw; x += 3) sum += grey(t, x, y); if (sum / ((pw * ph) / 9) < 30) continue;
        for (let dy = -12; dy <= 12; dy += 2) for (let dx = -12; dx <= 12; dx += 2) all.push([cost(dx, dy), Math.hypot(dx, dy)]); const best = Math.min(...all.map(([c]) => c)); off.push(Math.min(...all.filter(([c]) => c <= 1.05 * best).map(([, far]) => far)));
      }
      return { light: light / (bw * bh), dark: (1000 * dark) / Math.max(lit, 1), off: off.sort((x, y) => x - y) };
    };
    const MOVES: Array<{ name: string; cam: Record<string, number>; way: Array<[number, number]>; wheel?: number }> = [
      { name: 'turned', cam: { lon: -60, lat: 50, zoom: 0 }, way: Array.from({ length: 24 }, (_, i) => [7 * i, i]) }, { name: 'down to its side', cam: { lon: -60, lat: 38, zoom: 0 }, way: Array.from({ length: 24 }, (_, i) => [2 * i, -4 * i]) },
      { name: 'drawn back', cam: { lon: -60, lat: 50, zoom: 1.6 }, way: Array.from({ length: 14 }, () => [0, 0]), wheel: 120 },
    ];
    // (without its far sky, which is dimmed while the view turns: the galaxy alone is compared)
    await page.evaluate(() => { const m = (window as any).__mapmaker, s = m.store; s.execute((w: any) => m.bench.commands.setGalaxyAppearance(w, s.spaceId, { background: 0 })); });
    const LIMITS = { whole: { light: 2, dark: 4, off: 2 }, net: { light: 5, dark: 12, off: 8 } }, rest = new Map<string, Got>();
    for (const [kind, q] of [['whole', -8], ['net', 3]] as const) {
      await way(q); await done();
      for (const m of MOVES) {
        await camera(m.cam); const from = await page.evaluate(() => JSON.stringify((window as any).__mapmaker.store.camera)); await page.mouse.move(at.x, at.y); if (!m.wheel) await page.mouse.down();
        for (const [x, y] of m.way) { if (m.wheel) await page.mouse.wheel(0, m.wheel); else await page.mouse.move(at.x + x, at.y + y); await page.waitForTimeout(8); } const got = await seen(from); if (!m.wheel) await page.mouse.up();
        await page.waitForTimeout(300); await done(); await page.waitForTimeout(200); const true_ = await seen(), d = beside(got, true_), name = `moving-${kind}-${m.name.replaceAll(' ', '-')}`; writeFileSync(join(h.out, `${name}-seen.png`), encodePng(got.w, got.h, got.rgb)); writeFileSync(join(h.out, `${name}-true.png`), encodePng(got.w, got.h, true_.rgb));
        console.log(`  (${kind}, ${m.name}: ${d.light.toFixed(1)} of 255 lighter or darker, ${d.dark.toFixed(1)} of 1,000 lit places dark, its parts ${d.off.map((v) => v.toFixed(0)).join(' ')} px off)`);
        assert.equal(got.cam, true_.cam, 'the same camera'); assert.equal(got.samples, 0, 'a moving view\'s picture'); assert.ok(true_.samples > 0, 'the finished one'); const l = LIMITS[kind];
        assert.ok(d.light <= l.light && d.dark <= l.dark && d.off[d.off.length >> 1] <= l.off, `${kind}, ${m.name}: solid, in its place, no border`);
        const key = `${m.name} ${true_.cam}`, had = rest.get(key); if (had) assert.ok(Buffer.from(had.rgb).equals(Buffer.from(true_.rgb)), `${m.name}: at rest the same picture to the byte, drawn either way before`); rest.set(key, true_);
      }
    }
    assert.equal(rest.size, MOVES.length, 'the same cameras both times'); await way(); await page.setViewportSize(was);
  });
  if (only('film')) await h.step('simple films (D922): a galaxy beyond nature filmed in counted moves from the New map page; a tiny film round it, held and resumed from the studio\'s header, saved; one exposure and no flicker; then through it', async () => {
    page.setDefaultTimeout(900000);
    await page.evaluate(() => { const s = (window as any).__mapmaker.store; if (s.world) s.closeProject(); });
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Films');
    await page.getByTestId('project-create').click();
    await page.getByTestId('map-gallery').waitFor();
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.setTinyFinals({ samples: 2, smallSamples: 2, map: 1024 }); m.setTinyFilms({ width: 160, height: 90, fps: 3 }); m.watchGalaxyFilm([0, 7, 14]); });
    // (The plan's reach, section 6: every move counted from the New map page; within 7 of it.)
    let moves = 0;
    const move = async (id: string, how: 'click' | 'check' | 'space' = 'click') => {
      moves++;
      if (how === 'check') await page.getByTestId(id).check();
      else if (how === 'space') { await page.getByTestId(id).focus(); await page.keyboard.press('Space'); }
      else await page.getByTestId(id).click();
    };
    await move('new-map-galaxies', 'check');
    await move('new-map-galaxy', 'space');
    await move('new-map-galaxy-studio');
    await page.getByTestId('galaxy-studio').waitFor();
    await move('gs-start-square');
    await move('gs-topic-map');
    await move('gs-film');
    await page.getByTestId('gs-film-sheet').waitFor();
    // (The sheet's choices, kept on this computer: the shortest film for the test.)
    await page.getByTestId('gs-film-move').selectOption('round');
    await page.getByTestId('gs-film-length').selectOption('5');
    assert.match(await page.getByTestId('gs-film-line').innerText(), /From the view shown, once round\. 15 frames, each a full picture/);
    await h.screenshot('film-1-sheet');
    const t0 = Date.now();
    await move('gs-film-make');
    console.log(`  (a film of the Square spiral, a galaxy beyond nature, begun in ${moves} moves from the New map page)`);
    assert.ok(moves <= 7, `within 7 moves (${moves})`);
    await page.getByTestId('gs-big').waitFor();
    assert.match(await page.getByTestId('gs-big').innerText(), /Film of /);
    // Held by the header's Stop after a few frames: the card let go, nothing drawn meanwhile; Resume carries on.
    await page.waitForFunction(() => (window as any).__mapmaker.galaxyFilmState().done > 4, undefined, { polling: 100 });
    await page.getByTestId('gs-big-stop').click();
    await page.waitForFunction(() => (window as any).__mapmaker.galaxyFilmState().paused && !(window as any).__mapmaker.galaxyVolume()?.finalBusy, undefined, { polling: 100 });
    const held = (await page.evaluate(() => (window as any).__mapmaker.galaxyFilmState())).done as number;
    assert.match(await page.getByTestId('gs-big-how').textContent() ?? '', /^stopped at \d+ %$/);
    await page.waitForTimeout(2000);
    assert.equal((await page.evaluate(() => (window as any).__mapmaker.galaxyFilmState())).done, held, 'nothing drawn while held');
    await h.screenshot('film-2-held');
    await page.getByTestId('gs-big-resume').click();
    await page.waitForFunction(() => !(window as any).__mapmaker.galaxyFilmState().running, undefined, { polling: 200 });
    const st = await page.evaluate(() => (window as any).__mapmaker.galaxyFilmState()) as { done: number; frames: number; note: string };
    const w = await page.evaluate(() => (window as any).__mapmaker.galaxyFilmWatched()) as { frames: Record<number, string>; means: number[]; exposure: number };
    const steps = w.means.slice(1).map((m, i) => Math.abs(m - w.means[i]));
    console.log(`  (15 frames of 160 x 90 at tiny detail in ${((Date.now() - t0) / 1000).toFixed(0)} s here, held at frame ${held.toFixed(1)}; ${st.note}; each frame's mean level ${w.means.map((m) => m.toFixed(1)).join(' ')}: at most ${Math.max(...steps).toFixed(2)} from frame to frame)`);
    assert.equal(st.done, 15);
    assert.match(st.note, /^Saved: 5 seconds, 160 × 90/);
    assert.ok(Math.max(...steps) < 1, 'no flicker: the frames\' levels change smoothly');
    assert.ok(w.exposure > 0);
    for (const k of [0, 7, 14]) writeFileSync(join(h.out, `film-3-frame-${k}.png`), Buffer.from(w.frames[k].split(',')[1], 'base64'));
    // (The film in the project's exports, an MP4 whose box says so.)
    const dir = join(h.projects, 'Films.mapmaker', 'exports');
    const film = readdirSync(dir, { recursive: true }).map(String).find((f) => f.endsWith('film.mp4'));
    assert.ok(film, 'the film saved in the exports');
    assert.equal(readFileSync(join(dir, film!)).subarray(4, 8).toString('latin1'), 'ftyp');
    // Through it: the camera low over the disc, past the middle.
    await page.evaluate(() => (window as any).__mapmaker.watchGalaxyFilm([0, 14]));
    await page.getByTestId('gs-film').click();
    await page.getByTestId('gs-film-move').selectOption('through');
    await page.getByTestId('gs-film-make').click();
    await page.waitForFunction(() => (window as any).__mapmaker.galaxyFilmState().running, undefined, { polling: 100 });
    await page.waitForFunction(() => !(window as any).__mapmaker.galaxyFilmState().running, undefined, { polling: 200 });
    const w2 = await page.evaluate(() => (window as any).__mapmaker.galaxyFilmWatched()) as { frames: Record<number, string>; means: number[] };
    assert.equal(w2.means.length, 15);
    for (const k of [0, 14]) writeFileSync(join(h.out, `film-4-through-${k}.png`), Buffer.from(w2.frames[k].split(',')[1], 'base64'));
    await page.evaluate(() => { const m = (window as any).__mapmaker; m.setTinyFinals(null); m.setTinyFilms(null); m.watchGalaxyFilm(null); });
    await page.getByTestId('gs-close').click();
  });
}
/** A picture's red, green and blue. */
const rgbOf = (img: { data: Uint8Array; width: number; height: number }): Uint8Array => { const n = img.width * img.height, o = new Uint8Array(n * 3); for (let i = 0; i < n; i++) { o[i * 3] = img.data[i * 4]; o[i * 3 + 1] = img.data[i * 4 + 1]; o[i * 3 + 2] = img.data[i * 4 + 2]; } return o; };
type GalaxyModelWithRide = ReturnType<typeof galaxyModel> & { ride: { arms: Array<{ r0: number; r1: number }> } };

main().then(() => h.finish(), (e) => h.finish(e));
