// End-to-end test of the desktop app (Electron): it starts its own data service, shows the
// interface in its own window, keeps projects on disk, closes cleanly and reopens them.
//
//   node scripts/build.mjs && node --disable-warning=ExperimentalWarning e2e/desktop.e2e.ts
//   (on Linux without a screen: xvfb-run -a node ... e2e/desktop.e2e.ts)
import { _electron as electron, type ElectronApplication, type Page } from 'playwright';
import { mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { capture } from './harness.ts';

// The path of the Electron program (the 'electron' package exports it when required from Node).
const electronPath = createRequire(import.meta.url)('electron') as unknown as string;

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'e2e', 'output', 'desktop');
const PROJECTS = join(ROOT, '.tmp', 'desktop-projects');
// (The app's own data, as the window's size kept between runs: of this test alone, or a run would find what the last one left.)
const DATA = join(ROOT, '.tmp', 'desktop-data');
const ARGS = [...(process.platform === 'linux' ? ['--no-sandbox'] : []), `--user-data-dir=${DATA}`, ROOT];
rmSync(PROJECTS, { recursive: true, force: true });
rmSync(DATA, { recursive: true, force: true });
rmSync(OUT, { recursive: true, force: true });
mkdirSync(PROJECTS, { recursive: true });
mkdirSync(OUT, { recursive: true });

const launch = async (): Promise<{ app: ElectronApplication; page: Page }> => {
  const app = await electron.launch({
    args: ARGS,
    env: { ...process.env, MAPMAKER_PROJECTS: PROJECTS, MAPMAKER_PORT: '4381' },
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  // (Each page laid out as at first, the lists as tabs of one group, whatever an earlier run left on this computer: the
  // window may be no taller than the screen, as on Windows, too short for every list in a group of its own.)
  await page.waitForFunction(() => !!(window as any).__mapmaker);
  await page.evaluate(() => { const m = (window as any).__mapmaker; for (const p of ['map', 'history', 'timeline', 'looks', 'shots', 'export']) m.store.setDock(m.dock.defaultDock(p), p); });
  return { app, page };
};

/** The app's window: its size, and whether it is maximised (D440). */
const windowNow = () => app.evaluate(({ BrowserWindow, screen }) => {
  const w = BrowserWindow.getAllWindows()[0], area = screen.getDisplayMatching(w.getBounds()).workAreaSize;
  return { size: w.getSize(), max: w.isMaximized(), area: [area.width, area.height] };
});


/** (D653) The lists: in a small window their column is folded to a strip at the side (D527); opened first where it is. */
async function openTab(page: Page, id: string): Promise<void> {
  const tab = page.getByTestId(`dock-tab-${id}`);
  if (!(await tab.count())) {
    const strip = page.locator('.dock-folded', { hasText: /Cast/ }).first();
    if (await strip.count()) await strip.click();
  }
  await tab.click();
}

let passed = 0;
const step = async (name: string, fn: () => Promise<void>) => {
  process.stdout.write(`• ${name} … `);
  const t0 = Date.now();
  // (A failed step closes the app: left open, it would keep the next test's app from starting.)
  try { await fn(); } catch (e) { await app.close().catch(() => undefined); throw e; }
  passed++;
  console.log(`ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
};

let { app, page } = await launch();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));

try {
  await step('The desktop app opens its window with the project list', async () => {
    assert.equal(await page.title(), 'Map Maker');
    await page.getByTestId('project-new').waitFor();
    const url = page.url();
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/, 'the interface is served by the app itself, on this computer only');
    const version = await page.evaluate(async () => (await (await fetch('/api/app')).json()).version);
    assert.match(version, /^\d+\.\d+\.\d+$/);
    // (D440) The window at the start is the projects popup's own size, not the whole screen; the popup fills it.
    const at = await windowNow();
    // (On a screen hardly larger than that window, as a Mac test machine's, it fills the screen and counts as maximised.)
    if (at.area[0] > 1300 && at.area[1] > 860) assert.equal(at.max, false, `not maximised at the start (${JSON.stringify(at)})`);
    assert.ok(at.size[0] <= 1200 && at.size[1] <= 780, `a small window at the start (${at.size})`);
    const box = await page.getByTestId('projects-page').boundingBox(), inner = await page.evaluate(() => [innerWidth, innerHeight]);
    assert.ok(box && Math.abs(box.width - inner[0]) < 2 && Math.abs(box.height - inner[1]) < 2, 'the popup fills the small window');
  });

  await step('Create a project; it is written to the projects folder; Earth is drawn; a layer can be added', async () => {
    await page.getByTestId('project-new').click();
    await page.getByTestId('project-name').fill('Desktop Test');
    await page.getByTestId('project-create').click();
    // (A new project has no map yet: its first is chosen in Map Studio's gallery, D235. Drawn on in History.)
    await page.getByTestId('new-map-earth').check();
    await page.getByTestId('new-map-create').click();
    // (mapstudio-20, D552) A new Earth opens in its Terrain view; these steps were written for the Map view.
    await page.waitForFunction(() => { const s = (window as any).__mapmaker.store; if (s.viewNow() === 'terrain') s.chooseView('map'); return s.viewNow() === 'map'; });
    await page.getByTestId('studio-history').click();
    await page.getByTestId('map-canvas').waitFor();
    assert.ok(existsSync(join(PROJECTS, 'Desktop Test.mapmaker', 'project.db')));
    // (D440) With a project open the window is full: maximised, or (where nothing maximises windows) the whole work area.
    await page.waitForTimeout(1200);
    const full = await windowNow();
    assert.ok(full.max || (full.size[0] >= full.area[0] - 8 && full.size[1] >= full.area[1] - 8), `the window made full once a project is open (${JSON.stringify(full)})`);
    await page.waitForFunction(() => (window as any).__mapmaker.store.basemap, null, { timeout: 20000 });
    await openTab(page, 'cast');
    await page.getByTestId('new-country').click();
    await page.getByTestId('new-entity-name').fill('Desktop Country');
    await page.getByTestId('new-entity-create').click();
    await page.getByTestId('entity-panel').waitFor();
    // Naming works in the desktop app (it has no browser prompt): a new layer.
    // (D501) Layers opens into the lists' group from its ≡ menu.
    // (D674) Or they stand under the maps, in the Maps list.
    await openTab(page, 'maps');
    await page.getByTestId('add-layers').click();
    await page.getByTestId('new-layer-name').fill('Religion');
    await page.getByTestId('new-layer-name').press('Enter');
    await page.locator('.list-panel .row', { hasText: 'Religion' }).waitFor();
    await capture(page, join(OUT, '01-desktop-window.png'));
  });

  // (D503, comfort-1, -2, -8) The interface size: the window zooms itself, its own buttons as tall as the top bar.
  await step('Ctrl+Plus, Ctrl+Minus and Ctrl+0 size the whole window, also while typing; kept on this computer', async () => {
    const zoom = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomFactor());
    // (D653, D503) 110 % only where the screen has room for the smallest layout at it (the Mac runners' screens are
    // 1,024 × 768: none there): else Ctrl+Plus stays at 100 % and Ctrl+Minus goes to 90 %.
    const room = await page.evaluate(() => screen.availWidth / 1.1 >= 1000 && screen.availHeight / 1.1 >= 640);
    await page.getByTestId('search').click();
    await page.keyboard.press('Control+=');
    await page.waitForTimeout(300);
    assert.ok(Math.abs(await zoom() - (room ? 1.1 : 1)) < 0.001, `${room ? 110 : 100} % (${await zoom()})`);
    assert.equal(await page.getByTestId('search').inputValue(), '', 'nothing typed into the box');
    await page.keyboard.press('Control+-');
    await page.waitForTimeout(300);
    assert.ok(Math.abs(await zoom() - (room ? 1 : 0.9)) < 0.001, `${room ? 100 : 90} % (${await zoom()})`);
    await page.keyboard.press('Control+=');
    await page.keyboard.press('Control+0');
    await page.waitForTimeout(300);
    assert.ok(Math.abs(await zoom() - 1) < 0.001, `Ctrl+0: 100 % (${await zoom()})`);
    assert.equal(await page.evaluate(() => localStorage.getItem('mapmaker.uiSize')), '1');
    await page.keyboard.press('Escape');
  });

  await step('The app makes videos itself: half a second of the map as MP4 (H.264) and as WebM (VP9), written to the exports and played back', async () => {
    const made = await page.evaluate(async () => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const out: Array<{ format: string; file: string; frames: number }> = [];
      for (const format of ['mp4', 'webm']) {
        const shot = { ...B.defaultShot(s.spaceId, { ...s.camera }, s.time, s.time, 24, 0.5), width: 640, height: 360, format, transparent: false };
        const r = await B.runExport({ projectId: s.projectId, world: s.world, engine: s.engine, shot, shotName: `Desktop ${format}`, passNames: ['all'], scale: 1 });
        out.push({ format, file: r.file, frames: r.frames });
      }
      return out;
    });
    for (const v of made) {
      assert.ok(v.file && existsSync(v.file), `${v.format} written (${v.file})`);
      assert.equal(v.frames, 12);
      const r = await page.evaluate(async ({ b64, type }) => {
        const el = document.createElement('video'); el.muted = true;
        el.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type }));
        await new Promise((ok, bad) => { el.onloadeddata = ok; el.onerror = () => bad(new Error(`the video does not play: ${el.error?.message}`)); });
        return { width: el.videoWidth, height: el.videoHeight, duration: el.duration };
      }, { b64: readFileSync(v.file).toString('base64'), type: v.format === 'mp4' ? 'video/mp4' : 'video/webm' });
      assert.deepEqual([r.width, r.height], [640, 360]);
      assert.ok(Math.abs(r.duration - 0.5) < 1 / 24, `half a second (${r.duration})`);
    }
  });

  await step('The app draws the globe (D127) on the graphics card: a frame of a globe shot, the planet in the middle and space round it', async () => {
    const r = await page.evaluate(() => {
      const m = (window as any).__mapmaker, s = m.store, B = m.bench;
      const shot = { ...B.defaultShot(s.spaceId, { lon: 10, lat: 30, zoom: 0, rotation: 0, projection: 'globe' }, s.time, s.time, 24, 0.5), width: 640, height: 360, transparent: false };
      const renderer = new B.MapRenderer();
      const c = new OffscreenCanvas(640, 360).getContext('2d') as OffscreenCanvasRenderingContext2D;
      B.renderFrame(c, renderer, s.world, s.engine, shot, 0, B.PASS_DEFS.find((d: any) => d.name === 'all'), 640, 360, s.basemap);
      const px = (x: number, y: number) => Array.from(c.getImageData(x, y, 1, 1).data);
      return { globe: renderer.lastGlobe, middle: px(320, 180), corner: px(3, 3) };
    });
    assert.ok(r.globe && r.globe.picture[0] > 100, `drawn as a globe, not the flat map that stands in without WebGL2 (${JSON.stringify(r.globe)})`);
    assert.equal(r.middle[3], 255, 'the planet in the middle');
    assert.ok(r.corner[3] === 255 && r.corner[0] + r.corner[1] + r.corner[2] < 80, `space round it (${r.corner})`);
  });

  await step('The planetary engine (D152) runs its stages in workers in the app: a picture of a planet\'s sunlight, the same from one worker as from two', async () => {
    const r = await page.evaluate(async () => {
      const P = (window as any).__mapmaker.bench.planet;
      const one = await P.preview('earthlike', { level: 4, width: 128, height: 64, workers: 1 });
      const two = await P.preview('earthlike', { level: 4, width: 128, height: 64, workers: 2 });
      return { one, two };
    });
    assert.equal(r.two.hash, r.one.hash, 'the same bytes');
    assert.ok(Math.abs(r.one.equator - 416) < 6 && Math.abs(r.one.pole - 173) < 6, `Earth's sunlight (${r.one.equator}, ${r.one.pole})`);
  });

  await step('Only one copy runs: starting it again brings the open window forward', async () => {
    const second = spawn(electronPath, ARGS, {
      env: { ...process.env, MAPMAKER_PROJECTS: PROJECTS, MAPMAKER_PORT: '4381' }, stdio: 'ignore',
    });
    const exited = await new Promise<boolean>((res) => { second.once('exit', () => res(true)); setTimeout(() => { second.kill(); res(false); }, 15000); });
    assert.ok(exited, 'the second copy quits by itself');
    assert.equal(app.windows().length, 1);
  });

  await step('Close the app, start it again: the project and its contents are still there', async () => {
    await app.close();
    ({ app, page } = await launch());
    page.on('pageerror', (e) => errors.push(e.message));
    const row = page.locator('.project-row', { hasText: 'Desktop Test' });
    await row.waitFor();
    await row.dblclick();
    await page.getByTestId('home-continue').click(); // (D683: a project opens on its home)
    await page.getByTestId('map-canvas').waitFor();
    await openTab(page, 'cast');
    await page.locator('.list-panel .row', { hasText: 'Desktop Country' }).waitFor();
    await capture(page, join(OUT, '02-reopened.png'));
  });

  await step('No errors in the interface', async () => {
    assert.deepEqual(errors, []);
  });
} finally {
  await app.close().catch(() => undefined);
}
console.log(`\n${passed} of 9 steps passed. Screenshots: ${OUT}`);
