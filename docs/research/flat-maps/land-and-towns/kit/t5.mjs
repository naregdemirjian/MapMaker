// Step T5 in the app: a small city painted and built, then changed by hand as a user does it (mouse and keyboard):
//   node t5.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> [what,...]
// what: avenue, park, own, gone (a street and houses taken away), keep, larger (the built city painted larger); seams (alone: a road drawn round a part before
// anything is built). Each has its pictures: before, marked, after.
// NOT RIGHT where something is not as it should be.
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, what = 'avenue,park,own,gone'] = process.argv.slice(2), on = (w) => what.split(',').includes(w);
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(15000);
page.on('console', (m) => { if (m.type() === 'error') console.log('   the page says:', m.text().slice(0, 300)); });
const id = (t) => page.getByTestId(t), t0 = Date.now(), say = (w, ok = true) => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${ok ? '' : 'NOT RIGHT: '}${w}`);
const flush = () => page.evaluate(() => window.__mapmaker.store.flush());
const settle = async () => { for (let k = 0; k < 200; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 300); };
const see = async (x, y, mpp) => { await page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]); await settle(); };
const at = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const away = async () => { for (let k = 0; k < 12; k++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); } };
const jpeg = async (name) => { await settle(); const p = join(out, `${name}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 395_000 || q <= 40) break; q -= 8; } console.log(`        picture ${name}.jpg (${Math.round(statSync(p).size / 1024)} KB)`); };
const stroke = async (pts) => { const px = []; for (const [x, y] of pts) px.push(await at(x, y)); await page.mouse.move(...px[0], { steps: 3 }); await page.mouse.down(); for (const p of px.slice(1)) await page.mouse.move(...p, { steps: 10 }); await page.mouse.up(); await wait(page, 200); };
const tool = (step, o = {}) => page.evaluate(([step, o]) => { const s = window.__mapmaker.store; s.set({ tool: 'build', selection: null, flatMany: [], flatTool: { ...s.flatTool, step, ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...s.flatTool[k], ...v }])) } }); }, [step, o]);
/** Points clicked with the pen in hand, then Enter. */
const draw = async (pts) => { for (const [x, y] of pts) { const p = await at(x, y); await page.mouse.move(...p, { steps: 3 }); await page.mouse.click(...p); await wait(page, 260); } await page.keyboard.press('Enter'); await flush(); await wait(page, 500); };
/** All things of the map, as they are, for a comparison. */
const all = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, l = []; F.eachThing(s.world, s.spaceId, (t) => { l.push(JSON.stringify([t.kind, t.name, t.props, t.geom])); }); return l; });
const told = async () => (await page.locator('.toast, .result-line, [data-testid=result]').allInnerTexts().catch(() => [])).join(' | ').replace(/\s+/g, ' ').slice(0, 260);
const refit = async (name) => {
  await id('chosen-bar-refit').or(id('refit')).first().waitFor({ timeout: 4000 }).catch(() => {});
  const where = (await id('chosen-bar-refit').count()) ? 'chosen-bar-refit' : 'refit', a = await all(), chip = await id(where).count();
  say(`${name}: the button "${chip ? await id(where).first().innerText() : 'is not there'}"`, chip > 0);
  await jpeg(`${name}-2-marked`);
  const s0 = Date.now(); await id(where).first().click(); await page.waitForFunction(() => !document.querySelector('[data-testid=refit], [data-testid=chosen-bar-refit]'), null, { timeout: 30000 }); const ms = Date.now() - s0; await flush();
  const b = await all(), A = new Set(a), B = new Set(b), went = a.filter((x) => !B.has(x)), came = b.filter((x) => !A.has(x));
  say(`${name}: refitted in ${ms} ms: ${went.length} things went, ${came.length} came, ${a.length - went.length} the very same. Said: ${await told()}`);
  await away();
};

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill('T5'); await id('project-create').click();
  await id('new-map-city').waitFor({ timeout: 60000 }); await id('new-map-city').check(); await wait(page, 200);
  await id('new-map-name').fill('City'); await id('new-map-width').fill('8'); await id('new-map-height').fill('5'); await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1500);
  await see(0, 0, 3.2);
  await tool('town', { town: { size: { city: 150, part: 90, clear: 40 } } }); await wait(page, 300);
  await stroke([[-900, -100], [900, 100]]); await id('town-hand-part').click(); await stroke([[700, 60], [1000, 150]]); await id('flat-type-here').waitFor(); await page.keyboard.type('Row houses', { delay: 20 }); await page.keyboard.press('Enter'); await wait(page, 300);
  await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Sketching|Building/.test(e.textContent); }, null, { timeout: 30000 });
  if (on('seams')) {
    // A main road drawn round the part by hand, a few metres off its border, not quite closed.
    const [ax, ay, bx, by] = [700, 60, 1000, 150], R = 280, a = Math.atan2(by - ay, bx - ax), round = [];
    for (let k = 0; k <= 6; k++) round.push([bx + R * Math.cos(a - Math.PI / 2 + (k * Math.PI) / 6), by + R * Math.sin(a - Math.PI / 2 + (k * Math.PI) / 6)]);
    for (let k = 0; k <= 6; k++) round.push([ax + R * Math.cos(a + Math.PI / 2 + (k * Math.PI) / 6), ay + R * Math.sin(a + Math.PI / 2 + (k * Math.PI) / 6)]);
    round.push([round[13][0] + 0.88 * (round[0][0] - round[13][0]), round[13][1] + 0.88 * (round[0][1] - round[13][1])]);
    await see(750, 60, 1.25); await tool('roads', { roads: { mode: 'road', cls: 'main', width: 14, straight: false } }); await wait(page, 200); await draw(round); await tool('town', { town: { hand: 'part', part: 'p1' } }); await wait(page, 600);
  }
  await page.keyboard.press('Enter'); await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 60000 }); await flush(); await away();
  say(`built: ${(await all()).length} things`);
  if (on('seams')) {
    const of = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; let n = 0; F.eachThing(s.world, s.spaceId, (t) => { if (t.kind === 'building' && t.props.fill?.endsWith('.p1')) n++; }); return n; });
    const n = await of(); say(`the part with a road drawn round it has ${n} houses`, n > 500); await jpeg('seams-1-road-round-a-part');
    await id('town-build-part').click(); await wait(page, 1500); await flush(); say(`built again alone: ${await of()} houses; said ${await told()}`, (await of()) > 500); await away();
    await id('town-hand-city').click(); await id('town-part-rest').click(); await id('town-mains').selectOption('grown'); await wait(page, 400); await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return !e || !/Sketching|Building|Laying/.test(e.textContent); }, null, { timeout: 60000 }); await wait(page, 300);
    await page.keyboard.press('Enter'); await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 120000 }); await flush(); await away(); await see(0, 0, 1.75); await jpeg('seams-2-main-roads');
  }
  if (on('avenue')) {
    await page.keyboard.press('v'); await see(-150, 0, 1.15); await jpeg('avenue-1-before');
    await tool('roads', { roads: { mode: 'road', cls: 'main', width: 14, straight: false } }); await wait(page, 200);
    await draw([[-830, -420], [-450, -120], [100, 40], [520, 380]]);
    await refit('avenue'); await page.keyboard.press('v'); await jpeg('avenue-3-after');
  }
  if (on('park')) {
    await page.keyboard.press('v'); await see(250, -250, 0.8); await jpeg('park-1-before');
    await tool('land', { land: { cover: 'park' } }); await wait(page, 200);
    await draw([[120, -360], [360, -380], [400, -170], [150, -140]]);
    await refit('park'); await page.keyboard.press('v'); await jpeg('park-3-after');
  }
  if (on('own')) {
    await page.keyboard.press('v'); await see(-560, 200, 0.4); await jpeg('own-1-before');
    await tool('buildings', { buildings: { mode: 'draw', cls: 'church' } }); await wait(page, 200);
    await draw([[-590, 180], [-535, 185], [-538, 212], [-593, 207]]);
    await refit('own'); await page.keyboard.press('v'); await jpeg('own-3-after');
  }
  if (on('gone')) {
    await page.keyboard.press('v'); await see(-600, -150, 0.6);
    const s = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, l = []; F.eachThing(s.world, s.spaceId, (t) => { if (t.kind === 'road' && String(t.props.pk).startsWith('s:') && t.geom.length === 4) l.push(t); }); const d = (t) => Math.hypot((t.geom[0] + t.geom[2]) / 2 + 600, (t.geom[1] + t.geom[3]) / 2 + 150); return l.sort((a, b) => d(a) - d(b))[0]; });
    await jpeg('gone-1-before');
    await page.mouse.click(...(await at((s.geom[0] + s.geom[2]) / 2, (s.geom[1] + s.geom[3]) / 2))); await wait(page, 300); await page.keyboard.press('Delete'); await flush(); await wait(page, 400);
    await refit('gone'); await jpeg('gone-3-after');
    const h = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, l = []; F.eachThing(s.world, s.spaceId, (t) => { if (t.kind === 'building' && t.props.fill) l.push([t.id, t.geom]); }); const d = ([, g]) => Math.hypot(g[0] + 620, g[1] + 260); return l.sort((a, b) => d(a) - d(b)).slice(0, 2).map((x) => x[1]); });
    for (const g of h) { let x = 0, y = 0; for (let i = 0; i < g.length; i += 2) { x += (2 * g[i]) / g.length; y += (2 * g[i + 1]) / g.length; } await page.mouse.click(...(await at(x, y))); await wait(page, 250); await page.keyboard.press('Delete'); await wait(page, 250); }
    await flush(); await tool('town', { town: { part: 'rest' } }); await wait(page, 500);
    say(`the panel says: "${await id('town-gone').innerText().catch(() => '')}"; the button for the blocks: ${await id('town-refit').count()}`, /taken away by hand/.test(await id('town-gone').innerText().catch(() => '')));
    await jpeg('gone-4-panel');
    await id('town-build-part').click(); await wait(page, 1500); await flush(); say(`built again: "${await id('town-gone').innerText().catch(() => '')}"`); await jpeg('gone-5-built-again');
    await id('town-bring-back').click(); await wait(page, 1500); await flush(); say(`brought back: the line is ${(await id('town-gone').count()) ? 'still there' : 'gone'}; said ${await told()}`, !(await id('town-gone').count())); await jpeg('gone-6-back');
  }
  if (on('larger')) {
    // The built city painted larger with its own brush, built, and once more in quarters: every old street and house stands as it stood.
    const things = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, l = []; F.eachThing(s.world, s.spaceId, (t) => { if (t.kind === 'road' || t.kind === 'building') l.push(JSON.stringify([t.kind, t.props.fill, t.geom])); }); return l; });
    const ready = async () => { await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return !e || !/Sketching|Building|Laying/.test(e.textContent); }, null, { timeout: 60000 }); await wait(page, 500); };
    const go = async (name, view, line) => {
      const was = await things(); await page.keyboard.press('v'); await see(...view); await jpeg(`${name}-1-before`);
      await tool('town', { town: { hand: 'city', part: 'rest', size: { city: 330, part: 90, clear: 40 } } }); await wait(page, 200); await stroke(line); await ready(); await jpeg(`${name}-2-sketch`);
      say(`${name}: the panel says "${(await id('town-part-rest').innerText()).replace(/\s+/g, ' ')}", its button "${await id('town-build').innerText()}"`);
      const s0 = Date.now(); await page.keyboard.press('Enter'); await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 120000 }); await flush(); const ms = Date.now() - s0; await away();
      const now = await things(), B = new Set(now), left = was.filter((x) => B.has(x)).length;
      say(`${name}: ${left.toLocaleString('en')} of ${was.length.toLocaleString('en')} old streets and houses the very same, ${now.length.toLocaleString('en')} now, ${ms} ms${left < was.length ? `; not: ${was.filter((x) => !B.has(x)).slice(0, 6).map((x) => { const [k, f, g] = JSON.parse(x); return `${k} of ${f.split('.')[1]} at ${Math.round(g[0])}, ${Math.round(g[1])}`; }).join('; ')}` : ''}`, left === was.length);
      await page.keyboard.press('v'); await jpeg(`${name}-3-after`);
    };
    await go('larger', [1000, 60, 1.6], [[1050, 80], [1750, -260]]);
    await tool('town', { town: { hand: 'city', part: 'rest' } }); await id('town-mains').selectOption('grid'); await ready(); await page.keyboard.press('Enter'); await ready(); await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 120000 }); await flush(); await away();
    await go('larger-quarters', [-700, 100, 1.9], [[-1100, 60], [-1700, 420]]);
  }
  if (on('keep')) {
    // A part kept as it is while the rest is built another way, with other main roads, then in quarters; a quarter kept; the part made the user's own.
    const ready = async () => { await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return !e || !/Sketching|Building|Laying/.test(e.textContent); }, null, { timeout: 60000 }); await wait(page, 200); };
    const built = async () => { await ready(); await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 120000 }); await flush(); await wait(page, 300); await away(); };
    const menu = async (w) => { await id('town-menu').click(); await wait(page, 150); await jpegOnce('keep-1-menu', w === 'town-keep'); await id(w).click(); await wait(page, 300); };
    let shot = false; const jpegOnce = async (n, yes) => { if (yes && !shot) { shot = true; await jpeg(n); } };
    const geoms = (test) => page.evaluate((test) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, l = [], ok = new Function('t', `return ${test}`); F.eachThing(s.world, s.spaceId, (t) => { if (ok(t)) l.push(JSON.stringify([t.kind, t.geom])); }); return l; }, test);
    const still = async (name, was) => { const now = new Set(await geoms('true')), lost = was.filter((x) => !now.has(x)); say(`${name}: ${was.length - lost.length} of ${was.length} streets and houses of what is kept stand as they stood`, !lost.length); };
    await see(250, 20, 1.25); await tool('town', { town: { part: 'p1', hand: 'part' } }); await wait(page, 300); await jpeg('keep-0-before');
    const mine = await geoms("t.props.fill && t.props.fill.endsWith('.p1')");
    await menu('town-keep'); say(`the panel says: "${await id('town-kept').innerText().catch(() => '')}"`, (await id('town-kept').count()) > 0);
    await id('town-part-rest').click(); await id('town-way').selectOption('slabs'); await id('town-mains').selectOption('crossing'); await ready(); await page.keyboard.press('Enter'); await built();
    await still('the rest another way, other main roads', mine); await jpeg('keep-2-rest-otherwise');
    await id('town-mains').selectOption('rings'); await ready(); await page.keyboard.press('Enter'); await built(); await still('in quarters, rings and spokes', mine); await jpeg('keep-3-rings');
    // A quarter.
    await id('town-hand-quarter').click(); await page.mouse.click(...(await at(-520, -60))); await wait(page, 400);
    const q = await page.evaluate(() => window.__mapmaker.store.flatTool.town.quarter), there = await geoms(`t.props.q === '${q}'`);
    await id('town-quarter-keep').click(); await wait(page, 300); say(`the quarter: "${(await id('town-quarter').innerText()).replace(/\s+/g, ' ')}", ${there.length} things; "${await id('town-quarter-kept').innerText().catch(() => '')}"`, there.length > 5 && (await id('town-quarter-kept').count()) > 0); await jpeg('keep-4-quarter');
    await id('town-menu').click(); await id('town-build-all').click(); await wait(page, 500); await built(); await still('the whole city again', [...mine, ...there]);
    await id('town-hand-city').click(); await id('town-part-rest').click(); await id('town-mains').selectOption('grid'); await id('town-way').selectOption('lots'); await ready(); await page.keyboard.press('Enter'); await built(); await still('main roads crossing, the rest houses with gardens', [...mine, ...there]); await jpeg('keep-5-both');
    // The user's own.
    await id('town-part-p1').click(); await menu('town-yours'); await flush(); const plain = await geoms("!t.props.fill && !t.props.q && !t.props.pk");
    say(`made theirs: ${plain.length} plain things of ${mine.length}; in the list: ${await id('town-part-p1').count()}; said ${await told()}`, plain.length === mine.length && !(await id('town-part-p1').count())); await away();
    await id('town-way').selectOption('courts'); await ready(); await page.keyboard.press('Enter'); await built(); await still('built again round what is theirs', [...mine, ...there]); await jpeg('keep-6-yours');
  }
} catch (e) { console.log('FAILED', String(e.stack ?? e).slice(0, 1500)); await page.screenshot({ path: join(resolve(out), 'failed.png') }).catch(() => {}); process.exitCode = 1; }
finally { await browser.close(); server.kill(); }
