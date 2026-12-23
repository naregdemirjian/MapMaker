// Helpers to photograph the interface (the review D485; its building, D486, D494): a server and a browser of their own.
// Any agent of the review may import these to take further pictures: each run its own port and projects folder.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '..', '..');
export const SHOTS = process.env.UITOUR ?? join(ROOT, '.tmp', 'ui-shots');
export const VIEWPORT = { width: 1916, height: 1118 };
export const LAPTOP = { width: 1440, height: 900 };

/** Start the app's server on a port of its own, with a projects folder of its own. */
export async function startServer(port, name) {
  const projects = join(ROOT, '.tmp', `uitour-${name}`);
  rmSync(projects, { recursive: true, force: true });
  mkdirSync(projects, { recursive: true });
  const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(ROOT, 'dist', 'server.mjs'), '--port', String(port), '--projects', projects, '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const base = await new Promise((res, rej) => {
    let out = '';
    const t = setTimeout(() => rej(new Error(`server did not start: ${out}`)), 60000);
    server.stdout.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) { clearTimeout(t); res(m[1]); } });
    server.stderr.on('data', (d) => { out += d; });
    server.on('exit', () => rej(new Error(out)));
  });
  return { base, stop: () => { server.kill(); rmSync(projects, { recursive: true, force: true }); } };
}

export async function launch() { return chromium.launch(); }

export async function newPage(browser, viewport = VIEWPORT) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  return page;
}

export const wait = (page, ms) => page.waitForTimeout(ms);

/** Run something, but give up after `ms` (logging why) instead of stopping the tour. */
export async function tryStep(label, fn, ms = 60000) {
  let timer;
  try {
    await Promise.race([fn(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timed out after ${ms} ms`)), ms); })]);
    return true;
  } catch (e) {
    console.log(`SKIPPED ${label}: ${String(e.message ?? e).split('\n')[0]}`);
    return false;
  } finally { clearTimeout(timer); }
}

/** The pictures taken, with what each shows (written to index.json in the setup's folder). */
export class Album {
  constructor(setup) {
    this.setup = setup;
    this.dir = join(SHOTS, setup);
    mkdirSync(this.dir, { recursive: true });
    this.file = join(this.dir, 'index.json');
    this.items = existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) : [];
    this.n = this.items.length;
  }
  name(slug) { this.n++; return `${String(this.n).padStart(3, '0')}-${slug.replace(/[^a-z0-9.-]+/gi, '_').slice(0, 80)}.jpg`; }
  async page(page, slug, what) {
    const f = this.name(slug);
    await page.screenshot({ path: join(this.dir, f), type: 'jpeg', quality: 82, timeout: 120000 });
    this.items.push({ file: f, what }); this.save();
    return f;
  }
  async element(loc, slug, what) {
    const f = this.name(slug);
    await loc.screenshot({ path: join(this.dir, f), type: 'jpeg', quality: 88, timeout: 15000 });
    this.items.push({ file: f, what }); this.save();
    return f;
  }
  save() { writeFileSync(this.file, JSON.stringify(this.items, null, 1)); }
}

/** Open an example project from the projects popup shown at the start. */
export async function openExample(page, base, id) {
  await page.goto(base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('pp-view-examples').click();
  await page.getByTestId(`example-${id}`).click();
  // (D683: a project with a story opens on its page; Continue goes on to the room it was left in.)
  const go = page.getByTestId('home-continue'), map = page.getByTestId('map-canvas').or(page.locator('.star-screen'));
  // (The home lies over the room left: that room's map is there too, but hidden, so only what is seen is waited for.)
  await go.or(map).filter({ visible: true }).first().waitFor({ timeout: 240000 });
  if (await go.isVisible()) await go.click();
  await map.first().waitFor({ timeout: 240000 });
  await wait(page, 4000);
}

const GROUP_OF = { round: 'newplanet', planet: 'newplanet', sim: 'newplanet', starworld: 'starmap', stars: 'starmap', invented: 'starmap', milkyway: 'galaxies', galaxy: 'galaxies' };

/** A new project with one map of a kind (`kind`: an id of the gallery, e.g. earth, solar, customsolar, city, starworld). */
export async function newProjectWithMap(page, base, project, kind, fill = {}) {
  await page.goto(base);
  await page.waitForFunction(() => !!window.__mapmaker);
  await page.getByTestId('project-new').click();
  await page.getByTestId('project-name').fill(project);
  await page.getByTestId('project-create').click();
  await page.getByTestId('new-map-earth').waitFor({ timeout: 60000 });
  const group = GROUP_OF[kind];
  if (group) { await page.getByTestId(`new-map-${group}`).check(); await wait(page, 300); }
  await page.getByTestId(`new-map-${kind}`).check();
  await wait(page, 300);
  for (const [id, v] of Object.entries(fill)) await page.getByTestId(id).fill(String(v));
  if (kind === 'starworld') { await page.getByTestId('create-world').click(); await page.getByTestId('tool-rail').waitFor({ timeout: 60000 }); }
  else await page.getByTestId('new-map-create').click();
  await wait(page, 6000);
}

/** Go to a page of the studios: map, history, timeline, looks, shots, export. */
export async function gotoPage(page, id) {
  if (id === 'shots' || id === 'export') {
    await page.getByTestId('studio-present').click();
    await wait(page, 600);
    const tab = page.getByTestId(`present-page-${id}`);
    if (await tab.count()) await tab.click();
  } else await page.getByTestId(`studio-${id}`).click();
  await wait(page, 2500);
}

/** Every panel of the page: each docked group, each of its tabs brought forward in turn, photographed. */
export async function shotPanels(page, album, where) {
  const holders = page.locator('.dock-root [data-dock-holder], .dock-area [data-float="1"]');
  const n = await holders.count();
  for (let i = 0; i < n; i++) {
    const h = holders.nth(i);
    const tabs = h.locator('[data-testid^="dock-tab-"]');
    const k = await tabs.count();
    const ids = [];
    for (let j = 0; j < k; j++) ids.push(((await tabs.nth(j).getAttribute('data-testid')) ?? '').replace('dock-tab-', ''));
    const active = ((await h.locator('.dock-tab.on').first().getAttribute('data-testid').catch(() => null)) ?? '').replace('dock-tab-', '');
    if (!k) { await tryStep(`${where} holder ${i}`, () => album.element(h, `${where}-panel-${i}`, `${where}: a panel group (no tabs)`), 20000); continue; }
    for (let j = 0; j < k; j++) {
      await tryStep(`${where} ${ids[j]}`, async () => {
        await tabs.nth(j).click();
        await wait(page, 700);
        await album.element(h, `${where}-${ids[j]}`, `${where}: the "${ids[j]}" panel (its group holds: ${ids.join(', ')}; "${active}" is in front when the page opens)`);
      }, 30000);
    }
    if (active) await h.locator(`[data-testid="dock-tab-${active}"]`).first().click().catch(() => {});
  }
}

/** Each menu of the menu bar opened. */
export async function shotMenus(page, album, where) {
  for (const id of ['file', 'edit', 'view', 'map', 'history', 'window', 'help']) {
    await tryStep(`menu ${id}`, async () => {
      await page.getByTestId(`menu-${id}`).click();
      await wait(page, 500);
      await album.page(page, `${where}-menu-${id}`, `${where}: the ${id} menu opened`);
      await page.keyboard.press('Escape');
      await wait(page, 300);
    }, 20000);
  }
  await tryStep('view button', async () => {
    await page.getByTestId('view-button').click();
    await wait(page, 500);
    await album.page(page, `${where}-view-button`, `${where}: the View button's menu opened`);
    await page.keyboard.press('Escape');
    await page.mouse.click(5, 700);
    await wait(page, 300);
  }, 20000);
}

/** A command of the menus run (a dialog, say), photographed, then closed with Escape. */
export async function shotCommand(page, album, where, menu, command, what) {
  return tryStep(`command ${command}`, async () => {
    await page.getByTestId(`menu-${menu}`).click();
    await wait(page, 400);
    const item = page.getByTestId(`command-${command}`);
    if (!(await item.count())) { await page.keyboard.press('Escape'); throw new Error('not in the menu here'); }
    if (await item.isDisabled()) { await page.keyboard.press('Escape'); throw new Error('disabled here'); }
    await item.click();
    await wait(page, 1500);
    await album.page(page, `${where}-${command}`, `${where}: ${what}`);
    await page.keyboard.press('Escape');
    await wait(page, 600);
    // (A dialog that does not close on Escape: its close or cancel button.)
    for (const sel of ['.modal .close', '.modal button:has-text("Close")', '.modal button:has-text("Cancel")', '.modal button:has-text("Done")']) {
      const b = page.locator(sel).first();
      if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); await wait(page, 400); }
    }
  }, 45000);
}
