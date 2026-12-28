// Step L2's checks in the app: maps made larger and smaller by the user's own controls, everything on them compared by
// program, and pictures.
//   node l2.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> steps|far|town|region|uses|kinds
// `steps`: a town and a house on a hilltop on a 6 × 4 km map: a side dragged, each side in turn, smaller, past the
// first size and back; after each the height under every thing and every thing itself, Undo and Redo. `far`: the same with
// ten times the first size. `town`: the same map grown to 60 × 40 km, the width first and then the height, from afar and near. `region`: a 500 × 350 km region grown to 900 × 630. `uses`: on a grown
// map a brush over the old edge, a remembered fill changed, a guide, a linked map, the sheet, a layered drawing and picture.
// `kinds`: new ground as sea; and a map without the record of how its land was made (as every map kept from before).
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, what] = process.argv.slice(2);
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000), f = (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }; server.stdout.on('data', f); server.stderr.on('data', f); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(20000);
let faults = 0;
page.on('pageerror', (e) => { faults++; console.log('PAGE ERROR', e.message.slice(0, 300)); });
const id = (t) => page.getByTestId(t), saved = () => page.evaluate(() => window.__mapmaker.store.queue);
const settle = async () => { for (let k = 0; k < 300; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 700); };
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);
const pageAt = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const away = async () => { for (let k = 0; k < 12; k++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); } };
const jpeg = async (name) => { await settle(); await away(); const p = join(out, `${name}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 395_000 || q <= 40) break; q -= 8; } console.log(`   picture ${name}.jpg (${Math.round(statSync(p).size / 1024)} KB)`); };
const off = async () => { const c = await id('map-canvas').boundingBox(); await page.mouse.move(c.x + 14, c.y + 14); };
const drag = async (pts) => { const px = []; for (const p of pts) px.push(await pageAt(...p)); await page.mouse.move(...px[0]); await page.mouse.down(); for (const p of px.slice(1)) await page.mouse.move(...p, { steps: 10 }); await page.mouse.up(); await wait(page, 400); };
const step = (st) => page.evaluate((st) => { const s = window.__mapmaker.store; s.set({ tool: 'build', flatTool: { ...s.flatTool, step: st } }); }, st);
const map = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, f = m.bench.flat.flatOf(s.world.get('map_space', s.spaceId)), g = f.ground; return { w: f.width, h: f.height, at: f.at ?? [0, 0], cell: g.cell, finer: g.finer ?? [], frame: m.bench.flat.frameOf(f) }; });
/** Everything on the map as it is, and the height under each thing. */
const all = () => page.evaluate(() => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, hs = F.heightsOf(s.world, s.spaceId), things = [], under = [], [w, q, e, n_] = F.frameOf(F.flatOf(s.world.get('map_space', s.spaceId)));
  // (Outside the frame no height is read: null there.)
  const high = (x, y) => (x > w && x < e && y > q && y < n_ ? F.heightAt(hs, x, y) : null);
  for (const t of F.thingsIn(s.world, s.spaceId, [-1e7, -1e7, 1e7, 1e7])) { let x = 0, y = 0; for (let i = 0; i < t.geom.length; i += 2) { x += t.geom[i]; y += t.geom[i + 1]; } const n = t.geom.length / 2; things.push(`${t.id}|${t.kind}|${t.name}|${JSON.stringify(t.props)}|${t.geom.join(',')}`); under.push(high(x / n, y / n)); }
  const by = things.map((_, i) => i).sort((a, b) => (things[a] < things[b] ? -1 : 1));
  let h = 0; for (const i of by) for (let k = 0; k < things[i].length; k++) h = (h * 31 + things[i].charCodeAt(k)) | 0;
  return { n: things.length, sum: h, under: by.map((i) => under[i]) };
});
/** The same things on the same ground? The largest difference of a height, metres. */
const same = (a, b) => (a.n === b.n && a.sum === b.sum ? Math.max(0, ...a.under.map((v, i) => (v === null || b.under[i] === null ? 0 : Math.abs(v - b.under[i])))) : NaN);
/** A key pressed, and the map's frame another than it was (Undo and Redo ask the app's service). */
const pressed = async (key) => { const f = JSON.stringify((await map()).frame); await page.keyboard.press(key); for (let k = 0; k < 60 && JSON.stringify((await map()).frame) === f; k++) await wait(page, 100); await saved(); await wait(page, 150); };
async function newMap(size, name, w, h, ground) {
  await id(`new-map-${size}`).waitFor({ timeout: 60000 }); await id(`new-map-${size}`).check(); await wait(page, 150);
  await id('new-map-name').fill(name); await id('new-map-width').fill(String(w)); await id('new-map-height').fill(String(h)); await id('flat-start-landscape').click();
  await id('new-map-create').click(); await page.waitForFunction((n) => { const s = window.__mapmaker.store; return s.world?.get('map_space', s.spaceId)?.name === n; }, name); await wait(page, 1200);
  // The same land each time: the Ground tool's own "Make the ground", its variant given.
  await step('ground'); await page.evaluate((g) => { const s = window.__mapmaker.store; s.set({ flatTool: { ...s.flatTool, ground: { ...s.flatTool.ground, mode: 'make', reliefSet: true, ...g } } }); }, ground);
  await wait(page, 200); await id('ground-make').click(); await saved(); await wait(page, 1500);
}
/** A size typed, with what stays put: both numbers and Enter, one change; `apart`: Enter after each, two changes. How many it was. */
async function type(w, h, keep = [0, 0], apart = false) {
  await id(`flat-keep-${keep[0]}-${keep[1]}`).click();
  const other = []; for (const [t, v] of [['flat-width', w], ['flat-height', h]]) if (Number(await id(t).inputValue()) !== v) other.push([t, v]);
  let steps = 0;
  for (const [k, [t, v]] of other.entries()) {
    await id(t).click(); await page.keyboard.press('Control+a'); await page.keyboard.type(String(v), { delay: 40 });
    if (!apart && k < other.length - 1) continue;
    const f = JSON.stringify((await map()).frame); await page.keyboard.press('Enter');
    for (let n = 0; n < 250 && JSON.stringify((await map()).frame) === f; n++) await wait(page, 100);
    await saved(); await wait(page, 200); steps++;
  }
  return steps;
}
/** The Town tool: a city painted about the middle and built. */
async function town(pts) {
  await id('build-town').click(); await wait(page, 400);
  await drag(pts); await wait(page, 600);
  await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Sketching|Building/.test(e.textContent); });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 60000 }); await saved(); await wait(page, 500);
}
/** A house on the highest hilltop within a box. */
const house = (box) => page.evaluate((b) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, hs = F.heightsOf(s.world, s.spaceId);
  let best = [0, 0, -1e9]; for (let x = b[0]; x <= b[2]; x += 10) for (let y = b[1]; y <= b[3]; y += 10) { const h = F.heightAt(hs, x, y); if (h > best[2]) best = [x, y, h]; }
  const [x, y] = best; s.execute((w) => F.addThings(w, s.spaceId, [{ kind: 'building', name: 'The house on the hill', props: { height: 9 }, geom: [x - 12, y - 8, x + 12, y - 8, x + 12, y + 8, x - 12, y + 8] }], 'A house')); return best;
}, box);
const CITY = [[-700, -250], [500, -300], [600, 200], [-650, 250], [-600, 550], [500, 520]];

try {
  await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker);
  await id('project-new').click(); await id('project-name').fill(`L2 ${what}`); await id('project-create').click();
  if (what === 'steps' || what === 'far') {
    await newMap('town', 'A town and a hill', 6, 4, { recipe: 'mountains', seed: 7, relief: 160 });
    await see(0, 100, 2.6); await settle(); await town(CITY);
    const top = await house([-2500, -1700, 2500, 1700]); await saved(); await page.keyboard.press('v');
    let was = await all(); const first = was, m0 = await map();
    console.log(`${was.n} things; the house stands ${top[2].toFixed(1)} m up, at ${top[0]}, ${top[1]}`);
    await see(top[0], top[1], 0.7); await off(); await jpeg('1-the-house-on-its-hill');
    const tell = async (name, steps = 1) => {
      const now = await all(), m1 = await map(), d = same(was, now);
      for (let k = 0; k < steps; k++) await pressed('Control+z');
      const back = await all(), m2 = await map(), b = same(was, back);
      for (let k = 0; k < steps; k++) await pressed('Control+y');
      const again = same(was, await all()), m3 = await map();
      console.log(`${name}: ${m1.w / 1000} × ${m1.h / 1000} km, cells ${m1.cell} m${m1.finer.length ? ` (kept finer: ${m1.finer})` : ''}; every thing the same, ground under them within ${d.toExponential(1)} m; ${steps === 1 ? 'one Undo' : 'two numbers, two Undos'}: ${JSON.stringify(m2.frame) === JSON.stringify(before.frame) ? 'the size before' : 'NOT THE SIZE BEFORE'}, ${b.toExponential(1)} m; Redo ${JSON.stringify(m3.frame) === JSON.stringify(m1.frame) ? 'the same' : 'NOT THE SAME'}, ${again.toExponential(1)} m`);
      if (!(d < 0.002 && b < 0.002 && again < 0.002)) { faults++; console.log('   FAULT'); }
      before = m3;
    };
    let before = m0;
    await see(0, 0, 5.4); await settle();
    // By the handles: the right side pulled out, then the lower left corner pushed in.
    await id('flat-size-on-map').click(); await wait(page, 300);
    let p = await pageAt(before.frame[2], 0); await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move(p[0] + 90, p[1], { steps: 6 }); await jpeg('2-a-side-dragged'); await page.mouse.up(); await wait(page, 600); await saved(); await tell('the right side dragged out');
    p = await pageAt(before.frame[0], before.frame[1]); await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move(p[0] + 70, p[1] - 60, { steps: 6 }); await page.mouse.up(); await wait(page, 600); await saved(); await tell('a corner dragged in');
    await id('flat-size-on-map').click(); await wait(page, 200);
    for (const [name, w, h, keep] of [['grown at the left', 8, 4, [1, 0]], ['grown at the top', 8, 5.5, [0, -1]], ['grown at the bottom', 8, 7, [0, 1]], ['grown at the right', 9.5, 7, [-1, 0]], ['smaller, a part of the town outside', 2, 1, [0, 0]], ['past the first size', 25, 18, [0, 0]], ['brought back', 6, 4, [0, 0]]].filter(() => what === 'steps').concat(what === 'far' ? [['ten times the first size', 60, 40, [0, 0]], ['brought back', 6, 4, [0, 0]]] : [])) {
      await tell(name, await type(w, h, keep));
      if (/smaller/.test(name)) { console.log('   said:', (await id('flat-outside').innerText()).replace(/\s+/g, ' ')); await see(0, 0, 3); await jpeg('3-smaller-nothing-deleted'); }
    }
    console.log('against the very first:', same(first, await all()).toExponential(1), 'm');
    await see(top[0], top[1], 0.7); await off(); await jpeg(what === 'far' ? '5-the-house-after-ten-times-the-size-and-back' : '4-the-house-after-nine-changes');
  } else if (what === 'town' || what === 'region') {
    const region = what === 'region', [w0, h0, w1, h1] = region ? [500, 350, 900, 630] : [6, 4, 60, 40], k = region ? 500000 / 6000 : 1;
    await newMap(region ? 'region' : 'town', region ? 'A region' : 'A town', w0, h0, region ? { recipe: 'coast-west', seed: 11, relief: 900 } : { recipe: 'mountains', seed: 7, relief: 160 });
    if (!region) { await see(0, 100, 2.6); await settle(); await town(CITY); await house([-2500, -1700, 2500, 1700]); await saved(); }
    await page.keyboard.press('v');
    await see(0, 0, 5.4 * k); await off(); await jpeg(`${what}-0-before`);
    if (!region) { await see(-100, 100, 1.6); await jpeg(`${what}-0c-the-town-near-before`); }
    await page.evaluate(() => { window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); });
    console.log('changes:', await type(w1, h1, [0, 0], !region)); await wait(page, 3500);
    console.log('grown:', JSON.stringify(await map()), 'the longest stand still:', await page.evaluate(() => Math.max(0, ...window.__long)), 'ms');
    await see(0, 0, (w1 * 1000) / 1130); await off(); await jpeg(`${what}-1-from-afar`);
    if (!region) { await see(0, 0, 5.4); await jpeg(`${what}-1b-the-old-map-as-before`); await see(-100, 100, 1.6); await jpeg(`${what}-1c-the-town-near`); }
    await see(region ? 200000 : 2400, region ? 100000 : 1500, region ? 330 : 14); await jpeg(`${what}-2-nearer`);
    await see(region ? 250000 : 3000, region ? 60000 : 300, region ? 60 : 2.2); await jpeg(`${what}-3-at-the-old-edge`);
  } else if (what === 'kinds') {
    await newMap('town', 'Out to sea', 6, 4, { recipe: 'mountains', seed: 7, relief: 160 }); await page.keyboard.press('v');
    await id('flat-new-sea').click(); await type(14, 10); await wait(page, 1500); console.log('as sea:', JSON.stringify(await map()));
    await see(0, 0, 14000 / 1130); await off(); await jpeg('kinds-1-new-ground-as-sea');
    await page.evaluate(() => window.__mapmaker.store.openGallery()); await wait(page, 400);
    await newMap('region', 'No record', 60, 42, { recipe: 'valley', seed: 5, relief: 700 }); await page.keyboard.press('v');
    await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, { maker: _, ...ground } = F.flatOf(s.world.get('map_space', s.spaceId)).ground; s.execute((w) => F.setFlat(w, s.spaceId, { ground }, 'No record')); }); await saved();
    await see(0, 0, 120000 / 1130); await off(); await jpeg('kinds-2-without-a-record-before');
    await id('flat-new-same').click(); await type(120, 84); await wait(page, 1500); console.log('without a record:', JSON.stringify(await map()));
    await see(0, 0, 120000 / 1130); await off(); await jpeg('kinds-3-without-a-record-after');
  } else {
    await newMap('town', 'Grown', 6, 4, { recipe: 'mountains', seed: 7, relief: 160 });
    // Before it grows: a remembered fill, a guide, a map linked to this one.
    await see(0, 0, 3); await settle(); await step('fill'); await wait(page, 300); await id('fill-template-courts').click(); await wait(page, 150);
    await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ flatFill: { space: s.spaceId, outline: [-900, -500, 300, -520, 340, 420, -880, 460], inset: 0 } }); });
    await id('fill-made').waitFor(); await id('fill-keep').click(); await saved(); await wait(page, 300);
    const mine = await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, me = s.spaceId; s.execute((w) => F.setFlat(w, me, { guides: [{ id: 'guide_1', kind: 'line', a: [-2500, 900], b: [2800, 1100] }] }, 'A guide')); return me; });
    const other = await page.evaluate((me) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; const o = s.execute((w) => F.createFlatPlan(w, { name: 'The land round it', width: 200000, height: 140000, ground: true })); s.execute((w) => m.bench.links.linkMap(w, { spaceId: me, on: o, link: { kind: 'part' } })); s.execute((w) => m.bench.links.placeMap(w, me, { x: 20000, y: -10000 })); return o; }, mine).catch((e) => { faults++; console.log('LINK FAULT', e.message.slice(0, 200)); return null; });
    const placed = () => page.evaluate(([me]) => { const m = window.__mapmaker, s = m.store; try { return JSON.stringify(m.bench.links.placeOf(s.world, s.world.get('map_space', me))); } catch (e) { return String(e.message); } }, [mine]);
    console.log('its place on the other map:', (await placed())?.slice(0, 300));
    await type(60, 40); await wait(page, 3500); console.log('grown:', JSON.stringify(await map())); console.log('its place on the other map:', (await placed())?.slice(0, 300));
    // The remembered fill again, by its own button.
    const n = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store; return m.bench.flat.thingCount(s.world, s.spaceId); }), n0 = await n();
    await step('fill'); await see(-300, 0, 2.4); await settle(); await page.mouse.click(...(await pageAt(-300, 0))); await wait(page, 600);
    console.log('the fill in hand:', (await id('fill-old').innerText().catch(() => 'NOT FOUND')).replace(/\s+/g, ' ').slice(0, 160));
    await id('fill-old-change').click().catch(() => { faults++; console.log('NO CHANGE BUTTON'); }); await wait(page, 400); await id('fill-template-rows').click(); await wait(page, 800); await id('fill-keep').click(); await saved(); await wait(page, 700); const n1 = await n(); console.log(`things ${n0} before, ${n1} after the fill is row houses`); if (n1 === n0) { faults++; console.log('   THE FILL DID NOT CHANGE'); }
    await jpeg('uses-1-a-remembered-fill-changed-and-a-guide');
    // A brush across the old edge.
    await step('ground'); await id('ground-mode-brush').click(); await see(3000, 0, 3); await settle(); await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ flatTool: { ...s.flatTool, ground: { ...s.flatTool.ground, brush: 'raise', radius: 260, strength: 40, sizedFor: '' } } }); });
    const line = () => page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat, hs = F.heightsOf(s.world, s.spaceId), o = []; for (let x = 2200; x <= 3800; x += 10) o.push(F.heightAt(hs, x, -600)); return o; }), l0 = await line();
    await drag([[2300, -600], [3000, -600], [3700, -600]]); await saved(); await wait(page, 900);
    const l1 = await line(), up = l1.map((v, i) => v - l0[i]); let jump = 0; for (let i = 1; i < up.length; i++) jump = Math.max(jump, Math.abs(up[i] - up[i - 1])); console.log(`the brush over the old edge raised by ${Math.min(...up.slice(15, -15)).toFixed(1)} to ${Math.max(...up).toFixed(1)} m; from one place to the next, 10 m on, by at most ${jump.toFixed(2)} m`);
    await jpeg('uses-2-a-brush-over-the-old-edge');
    // The sheet, and the map sent as a layered drawing and as a layered picture.
    await page.evaluate(() => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; s.execute((w) => F.setFlat(w, s.spaceId, { sheet: { ...F.flatOf(w.get('map_space', s.spaceId)).sheet, on: true } }, 'The sheet')); }); await page.keyboard.press('v'); await see(0, 0, 60); await off(); await jpeg('uses-3-the-sheet');
    for (const to of ['drawing', 'photoshop']) { await page.evaluate(() => window.__mapmaker.store.set({ dialog: 'flat-send' })); await id(`send-${to}`).click(); await wait(page, 200); await id('send-go').click(); await id('send-done').waitFor({ timeout: 90000 }); console.log(to, (await id('send-done').innerText()).replace(/\s+/g, ' ').slice(0, 260)); await page.evaluate(() => window.__mapmaker.store.set({ dialog: null })); await wait(page, 300); }
    // The other map, with this one's place on it.
    if (other) { await page.evaluate((o) => { const s = window.__mapmaker.store; s.openMap(o); s.jumpTo('map'); }, other); await wait(page, 1500); await jpeg('uses-4-its-place-on-the-linked-map'); }
  }
} catch (e) { faults++; console.log('STOPPED', String(e.stack ?? e).slice(0, 900)); await page.screenshot({ path: join(out, `stopped-${what}.png`) }).catch(() => {}); }
finally { console.log(faults ? `${faults} FAULTS` : 'no faults'); await browser.close(); server.kill(); process.exitCode = faults ? 1 : 0; }
