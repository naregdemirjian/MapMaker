// Step T7 in the app: a whole city from a template, by a script of the user's actions.
//   node t7.mjs <app folder (holds dist/)> <projects folder> <port> <out folder> <job> [job …]
// Jobs (each a map of its own; several scripts may run beside each other, each with its own port and folders):
//   panel                                       the list, a drag, a proposal, another one, Esc, Undo
//   city:<template>:<land>:<map km>:<km across>[:x,y]   from the first click to built, its actions counted; pictures
//   ask:<template>:<land>:<map km>:<km across>[:x,y]    the same up to the proposal
//   rolls:<template>:<land>:<map km>:<km across>[:x,y]  three rolls of it
//   change                                      a proposal changed before Build and after it; all else stays
//   own:<template>:<land>:<map km>:<km across>:<other land>   a city changed and kept as a template on one map, laid out on another at half its size and built
// Each line says what was done and what stands; NOT RIGHT where something is not as it should be.
import { launch, newPage, wait, VIEWPORT } from '../../../../../scripts/ui-shots/lib.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [app, projects, port, out, ...jobs] = process.argv.slice(2);
mkdirSync(projects, { recursive: true }); mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(resolve(app), 'dist', 'server.mjs'), '--port', port, '--projects', resolve(projects), '--tile-source', 'none', '--photo-source', 'none'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = await new Promise((ok, no) => { let o = ''; const t = setTimeout(() => no(new Error(`no start: ${o}`)), 30000); server.stdout.on('data', (d) => { o += d; const m = /running at (http:\/\/\S+)/.exec(o); if (m) { clearTimeout(t); ok(m[1]); } }); server.stderr.on('data', (d) => { o += d; }); server.on('exit', () => no(new Error(o))); });
const browser = await launch(), page = await newPage(browser, VIEWPORT);
page.setDefaultTimeout(20000);
page.on('console', (m) => { if (m.type() === 'error') console.log('   the page says:', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('   the page fails:', String(e.stack ?? e).slice(0, 600)));
const id = (t) => page.getByTestId(t), T0 = Date.now(), say = (what, ok = true) => console.log(`${((Date.now() - T0) / 1000).toFixed(0).padStart(4)} s  ${ok ? '' : 'NOT RIGHT: '}${what}`);
const settle = async () => { for (let k = 0; k < 200; k++) { await wait(page, 60); if (!(await page.evaluate(() => window.__mapmaker.store.renderer?.flatPainter?.lastCity?.pending))) break; } await wait(page, 500); };
const see = (x, y, mpp) => page.evaluate(([x, y, mpp]) => {
  const m = window.__mapmaker, s = m.store, F = m.bench.flat, R = F.radiusOf(s.world.get('map_space', s.spaceId));
  const at = (px, py) => m.lonLatToPage(...F.lonLatOfPlan(px, py, R)), a = at(0, 0), b = at(1000, 0), now = 1000 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [lon, lat] = F.lonLatOfPlan(x, y, R), c = s.camera;
  s.setCamera({ ...c, lon, lat, zoom: c.zoom + Math.log2(now / mpp) }); s.notify();
}, [x, y, mpp]);
const pageAt = (x, y) => page.evaluate(([px, py]) => { const m = window.__mapmaker, s = m.store, F = m.bench.flat; return m.lonLatToPage(...F.lonLatOfPlan(px, py, F.radiusOf(s.world.get('map_space', s.spaceId)))); }, [x, y]);
const jpeg = async (name) => { const p = join(out, `${name}.jpg`); let q = 82; for (;;) { await page.screenshot({ path: p, type: 'jpeg', quality: q }); if (statSync(p).size < 390_000 || q <= 40) break; q -= 8; } console.log(`   picture ${name}.jpg (${Math.round(statSync(p).size / 1024)} KB)`); };
const away = async () => { for (let k = 0; k < 12; k++) { const x = id('toast-close').first(); if (!(await x.count())) break; await x.click().catch(() => {}); await wait(page, 120); } };
const saved = () => page.evaluate(() => window.__mapmaker.store.flush());
/** The cities of the map as they are asked for: the rows as they are kept (the fields in one order, to compare them). */
const plans = () => page.evaluate(() => { const s = window.__mapmaker.store, even = (v) => (Array.isArray(v) ? v.map(even) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, even(v[k])])) : v); return even( s.world.rows('flat_tile').filter((r) => r.space_id === `${s.spaceId}#town`).map((r) => ({ id: r.id.slice(r.id.lastIndexOf('#') + 1), ...JSON.parse(r.data) }))); });
const things = () => page.evaluate(() => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat, n = { building: 0, road: 0 }; F.eachThing(s.world, s.spaceId, (t) => { n[t.kind] = (n[t.kind] ?? 0) + 1; }); return n; });
/** Of a plan: its parts with some ground in the sea (more than the strip along the shore), and whether its harbour is at the water. */
const inSea = (plan) => page.evaluate((plan) => {
  const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat, hs = F.heightsOf(s.world, s.spaceId), sea = F.flatOf(s.world.get('map_space', s.spaceId)).ground.sea ?? 0, isIn = (rings, x, y) => { let on = false; for (const g of rings) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i + 1] > y !== g[j + 1] > y && x < ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]) on = !on; return on; };
  const of = (rings) => { let a = 0, n = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const g of rings) for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); y0 = Math.min(y0, g[i + 1]); y1 = Math.max(y1, g[i + 1]); } for (let i = 0; i < 90; i++) for (let j = 0; j < 90; j++) { const x = x0 + ((i + 0.5) / 90) * (x1 - x0), y = y0 + ((j + 0.5) / 90) * (y1 - y0); if (!isIn(rings, x, y) || !isIn(plan.rings, x, y)) continue; n++; if (F.heightAt(hs, x, y) < sea) a++; } return n ? Math.round((1000 * a) / n) / 10 : 0; };
  return { city: of(plan.rings), parts: Object.fromEntries(plan.parts.map((p) => [p.name, of(p.rings)]).filter(([, v]) => v > 5)) };
}, plan);
const LAND = { hills: ['hills', 420], 'coast-east': ['coast-east', 420], 'coast-west': ['coast-west', 420], 'coast-south': ['coast-south', 420], 'coast-north': ['coast-north', 420], island: ['island', 420], valley: ['valley', 420], mountains: ['mountains', 900] };
let maps = 0;
/** A map of its own with so much land on it; the Town tool is not touched. */
async function map(land, km, name) {
  const [kind, river] = land.split('+');
  if (!maps++) { await page.goto(base); await page.waitForFunction(() => !!window.__mapmaker); await id('project-new').click(); await id('project-name').fill('T7'); await id('project-create').click(); }
  else { await page.evaluate(() => { const s = window.__mapmaker.store; s.set({ tool: 'select' }); s.openGallery(); }); await wait(page, 600); }
  await id('new-map-city').waitFor({ timeout: 60000 }); await id('new-map-city').check(); await wait(page, 200);
  await id('new-map-name').fill(name); await id('new-map-width').fill(String(km)); await id('new-map-height').fill(String(0.75 * km));
  await id('new-map-create').click(); await id('map-canvas').waitFor(); await wait(page, 1200);
  await page.evaluate(([recipe, relief, m, river]) => {
    const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat, sp = s.spaceId;
    if (!F.flatOf(s.world.get('map_space', sp)).ground) s.execute((w) => F.setFlat(w, sp, { ground: {}, look: 'topographic' }));
    s.execute((w) => F.applyRecipe(w, sp, recipe, 7, relief));
    if (river) s.execute((w) => F.addThings(w, sp, [{ kind: 'river', props: { source: m / 900, mouth: m / 200 }, geom: [-0.5, 0.18, -0.36, 0.1, -0.24, 0.12, -0.1, 0.02, 0.02, 0.03, 0.14, -0.07, 0.3, -0.05, 0.5, -0.16].map((v) => v * m) }], 'River'));
  }, [LAND[kind][0], Math.min(LAND[kind][1], km * 10), km * 1000, !!river]);
  await page.evaluate(() => { const s = window.__mapmaker.store; s.setCamera(s.homeCamera()); s.notify(); });
  await wait(page, 1500); await away(); await settle(); await saved();
}
let acts = 0;
const act = async (f) => { acts++; await f(); await wait(page, 120); };
/** The proposal is on the map (its plan stands and nothing is being read). */
const proposed = async (n = 1) => { await page.waitForFunction((n) => { const s = window.__mapmaker.store; return s.world.rows('flat_tile').filter((r) => r.space_id === `${s.spaceId}#town`).length >= n && !!document.querySelector('[data-testid=town-propose-another]:not(:disabled)'); }, n, { timeout: 30000 }); await wait(page, 150); };
const sketched = async () => { const t = Date.now(); await page.waitForFunction(() => { const e = document.querySelector('[data-testid=town-sketch]'); return e && !/Laying|Sketching/.test(e.textContent); }, null, { timeout: 200000 }); return ((Date.now() - t) / 1000).toFixed(1); };
/** Put a template on the map by hand: a drag of half its width, or a click. */
async function byHand(t, x, y, across) {
  const a = await pageAt(x, y);
  await act(() => id('build-town').click());
  await act(() => id('town-template').click());
  if (!(await id(`town-template-${t}`).getAttribute('class')).includes(' on')) await act(() => id(`town-template-${t}`).click());
  if (!across) { await act(() => page.mouse.click(a[0], a[1])); return; }
  const b = await pageAt(x + across / 2, y);
  await act(async () => { await page.mouse.move(a[0], a[1], { steps: 3 }); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 14 }); await page.mouse.up(); });
}
/** Every building and road as it stands: what it is and where, and the place it begins at. */
const stands = () => page.evaluate(() => { const s = window.__mapmaker.store, F = window.__mapmaker.bench.flat, out = []; F.eachThing(s.world, s.spaceId, (t) => { out.push([`${t.id}|${t.kind}|${JSON.stringify(t.geom)}|${JSON.stringify(t.props)}`, t.geom[0], t.geom[1]]); }); return out; });
const within = (rings, x, y) => { let on = false; for (const g of rings) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) if (g[i + 1] > y !== g[j + 1] > y && x < ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i]) on = !on; return on; };
const built = async () => { await page.waitForFunction(() => !document.querySelector('[data-testid=town-progress]') && !/Building|Sketching|Laying/.test(document.querySelector('[data-testid=town-sketch]')?.textContent ?? '') && (/All built|Build again/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? '')), null, { timeout: 300000 }); await wait(page, 400); };
const menu = async (what) => { await id('town-menu').click(); await id(what).click(); await wait(page, 300); };
const name = async (testId, text) => { await id(testId).fill(text); await page.keyboard.press('Enter'); await wait(page, 300); };
const told = () => page.evaluate(() => { const l = window.__mapmaker.store.messages ?? []; return (l[l.length - 1]?.text ?? l[0]?.text ?? '').slice(0, 200); });
const KEYS = { round: 'city-round-a-centre', port: 'port-city', grid: 'city-on-a-grid', centres: 'city-of-several-centres', river: 'city-along-a-river', village: 'village', 'port-town': 'port-town', 'hill-town': 'hill-town' };

try {
  for (const job of jobs) {
    const [what, t, land, kms, wide, where] = job.split(':'), km = Number(kms), across = 1000 * Number(wide || 0), [x, y] = (where ?? '0,0').split(',').map((v) => Number(v) * 1000);
    if (what === 'panel') {
      await map('hills+river', 60, 'Hills'); await id('build-town').click(); await wait(page, 300); await jpeg('0-the-tool');
      await id('town-template').click(); const a = await pageAt(-3000, 6000), b = await pageAt(9000, 6000); await page.mouse.move(a[0], a[1], { steps: 4 }); await wait(page, 400); await jpeg('1-the-list');
      await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 12 }); await wait(page, 200); await jpeg('2-a-drag'); await page.mouse.up(); await proposed();
      const one = (await plans())[0]; await away(); await jpeg('3-the-proposal'); await sketched(); await wait(page, 600); await jpeg('4-its-sketch');
      say(`proposed: "${one.name}", ${one.parts.length} parts: ${one.parts.map((p) => p.name).join(', ')}`);
      await id('town-propose-another').click(); await wait(page, 400); await proposed(); const two = (await plans())[0]; say(`another one: ${two.parts.length} parts; the same plan: ${JSON.stringify(one) === JSON.stringify(two)}`, JSON.stringify(one) !== JSON.stringify(two));
      await page.keyboard.press('Control+z'); await wait(page, 500); say(`Undo: the one before is back: ${JSON.stringify((await plans())[0]) === JSON.stringify(one)}; still a proposal: ${await id('town-proposal').count() > 0}`, JSON.stringify((await plans())[0]) === JSON.stringify(one) && await id('town-proposal').count() > 0);
      await page.keyboard.press('Escape'); await wait(page, 500); say(`Esc: cities on the map ${(await plans()).length}, the list is back: ${await id('town-templates').count() > 0}`, !(await plans()).length && await id('town-templates').count() > 0);
      await page.keyboard.press('Control+z'); await wait(page, 500); say(`Undo: ${(await plans()).length} city, in hand again: ${await id('town-proposal').count() > 0}`, (await plans()).length === 1 && await id('town-proposal').count() > 0);
      await page.keyboard.press('Control+z'); await wait(page, 500); say(`Undo: ${(await plans()).length} cities`, !(await plans()).length);
    } else if (what === 'city' || what === 'ask') {
      await map(land, km, `${KEYS[t]}`); acts = 0;
      const t0 = Date.now(); await byHand(t, x, y, across); await proposed(); const seen = (Date.now() - t0) / 1000, plan = (await plans())[0]; await away(); await wait(page, 500);
      const wet = await inSea(plan); say(`${KEYS[t]} on ${land}: proposed after ${acts} actions, ${seen.toFixed(1)} s; ${plan.parts.length} parts: ${plan.parts.map((p) => p.name).join(', ')}; in the sea ${wet.city} % ${JSON.stringify(wet.parts)}; it says: ${await told()}`);
      await page.mouse.move(400, 1080); await jpeg(`${KEYS[t]}-${land.split('+')[0]}-1-proposed`); const s = await sketched(); say(`its main roads or streets sketched after ${s} s more: ${await id('town-sketch').innerText()} ${await id('town-guess').count() ? await id('town-guess').innerText() : ''}`); await wait(page, 500); await jpeg(`${KEYS[t]}-${land.split('+')[0]}-2-sketch`);
      if (what === 'city') {
        const t1 = Date.now(); await act(() => page.keyboard.press('Enter')); await wait(page, 500);
        await page.waitForFunction(() => !document.querySelector('[data-testid=town-progress]') && /All built/.test(document.querySelector('[data-testid=town-build]')?.textContent ?? ''), null, { timeout: 900000 });
        const n = await things(); say(`built: ${acts} actions in all, ${((Date.now() - t1) / 1000).toFixed(1)} s from Enter; ${n.building.toLocaleString('en')} buildings, ${n.road.toLocaleString('en')} streets`); await saved(); await away();
        await page.keyboard.press('v'); await wait(page, 300); await settle(); await wait(page, 900); await jpeg(`${KEYS[t]}-${land.split('+')[0]}-3-built`);
        const c = plan.centre, big = Math.max(...plan.rings[0].filter((_, i) => i % 2 === 0)) - Math.min(...plan.rings[0].filter((_, i) => i % 2 === 0)) > 5000;
        await see(c[0], c[1], big ? 6 : 1.6); await settle(); await wait(page, 1200); await jpeg(`${KEYS[t]}-${land.split('+')[0]}-4-middle`);
        await see(c[0] + (big ? 300 : 60), c[1], big ? 1.2 : 0.5); await settle(); await wait(page, 1200); await jpeg(`${KEYS[t]}-${land.split('+')[0]}-5-close`);
      }
    } else if (what === 'rolls') {
      await map(land, km, `${KEYS[t]} rolls`); await byHand(t, x, y, across); await proposed(); const all = [];
      for (let k = 1; k <= 3; k++) { if (k > 1) { await id('town-propose-another').click(); await wait(page, 400); await proposed(); } await away(); await wait(page, 700); all.push(JSON.stringify((await plans())[0])); await jpeg(`${KEYS[t]}-${land.split('+')[0]}-roll-${k}`); }
      say(`three rolls of ${KEYS[t]}: ${new Set(all).size} different plans`, new Set(all).size === 3);
    } else if (what === 'change') {
      // Before Build: a part renamed, one taken away, one painted. After it: one part another way.
      await map('hills', 16, 'Changed'); await byHand('round', 0, 0, 7000); await proposed(); await away();
      const P0 = (await plans())[0], big = P0.parts.filter((p) => p.name !== 'Downtown').sort((a, b) => b.rings[0].length - a.rings[0].length), [one, two] = big, same = (a, b, but) => { const bad = a.parts.filter((p) => !but.includes(p.id) && JSON.stringify(p) !== JSON.stringify(b.parts.find((x) => x.id === p.id))).map((p) => p.name); for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== 'parts' && JSON.stringify(a[k]) !== JSON.stringify(b[k])) bad.push(`${k}: ${JSON.stringify(a[k])?.slice(0, 160)} > ${JSON.stringify(b[k])?.slice(0, 160)}`); return { ok: !bad.length, bad }; };
      await id(`town-part-${one.id}`).click(); await name('town-name', 'Riverside'); let P = (await plans())[0], q = same(P0, P, [one.id]); say(`before Build: "${one.name}" renamed: "${P.parts.find((p) => p.id === one.id).name}", its way the same: ${P.parts.find((p) => p.id === one.id).way === one.way}; all else the same: ${q.ok} ${q.bad.join(' | ')}`, q.ok && P.parts.find((p) => p.id === one.id).name === 'Riverside');
      await id(`town-part-${two.id}`).click(); await menu('town-part-out'); P = (await plans())[0]; q = same(P0, P, [one.id, two.id]); say(`"${two.name}" taken away: ${P.parts.length} parts of ${P0.parts.length}; all else the same: ${q.ok} ${q.bad.join(' | ')}`, q.ok && P.parts.length === P0.parts.length - 1);
      await id('town-hand-part').click(); await wait(page, 200); const b = [Math.min(...P0.rings[0].filter((_, i) => !(i % 2))), Math.max(...P0.rings[0].filter((_, i) => !(i % 2)))], a0 = await pageAt(P0.centre[0] - 0.1 * (b[1] - b[0]), P0.centre[1] - 0.28 * (b[1] - b[0])), a1 = await pageAt(P0.centre[0] + 0.12 * (b[1] - b[0]), P0.centre[1] - 0.28 * (b[1] - b[0]));
      const before = await plans(); await page.mouse.move(a0[0], a0[1]); await page.mouse.down(); await page.mouse.move(a1[0], a1[1], { steps: 12 }); await page.mouse.up(); await wait(page, 300); await name('town-name', 'New gardens'); await wait(page, 300); P = (await plans())[0]; const fresh = P.parts.filter((p) => !before[0].parts.some((x) => x.id === p.id)); q = same(before[0], P, []); q.bad = q.bad.filter((x) => !x.startsWith('rings')); say(`a part painted: ${P.parts.length} parts; the ones before the same: ${!q.bad.length} ${q.bad.join(', ')}; the city's ground grows by what lies past its edge: ${JSON.stringify(P.rings) !== JSON.stringify(before[0].rings)}`, fresh.length === 1 && !q.bad.length);
      await jpeg('change-1-before-build'); await id('town-part-rest').click(); await page.mouse.move(700, 1060);
      const t1 = Date.now(); await page.keyboard.press('Enter'); await wait(page, 600); await built(); const all = await stands(); say(`built in ${((Date.now() - t1) / 1000).toFixed(1)} s: ${all.length.toLocaleString('en')} things`); await away(); await jpeg('change-2-built');
      const P1 = (await plans())[0], down = P1.parts.find((p) => p.name === 'Downtown'); await id(`town-part-${down.id}`).click(); await id('town-way').selectOption('courts'); await wait(page, 400); await page.keyboard.press('Enter'); await wait(page, 600); await built();
      const now = await stands(), had = new Set(now.map((x) => x[0])), gone = all.filter((x) => !had.has(x[0])), far = gone.filter((x) => !within(down.rings, x[1], x[2])), was = new Set(all.map((x) => x[0])), more = now.filter((x) => !was.has(x[0]) && !within(down.rings, x[1], x[2]));
      const off = (x, y) => { let d = Infinity; for (const g of down.rings) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) { const ax = g[j], ay = g[j + 1], dx = g[i] - ax, dy = g[i + 1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(ax + t * dx - x, ay + t * dy - y)); } return d; };
      say(`Downtown built as blocks: ${gone.length.toLocaleString('en')} things of ${all.length.toLocaleString('en')} changed; outside it ${far.length} gone, ${more.length} new, all within ${Math.ceil(Math.max(0, ...[...far, ...more].map((x) => off(x[1], x[2]))))} m of its edge`, !!gone.length); await away(); await jpeg('change-3-one-part-another-way');
    } else if (what === 'own') {
      const other = where || 'coast-east'; await map(land, km, 'First'); await byHand(t, 0, 0, across); await proposed(); await away();
      const P0 = (await plans())[0], dock = P0.parts.find((p) => p.name === 'Harbour') ?? P0.parts[0], inner = P0.parts.find((p) => p.name === 'Inner city') ?? P0.parts[1];
      await id(`town-part-${dock.id}`).click(); await name('town-name', 'Old docks'); await id(`town-part-${inner.id}`).click(); await id('town-way').selectOption('lanes'); await wait(page, 300);
      await id('town-menu').click(); await wait(page, 200); await jpeg('own-1-in-the-menu'); await id('town-save-template').click(); await wait(page, 300); await page.locator('.modal input').fill('My port'); await jpeg('own-2-its-name'); await id('ask-ok').click(); await wait(page, 600);
      say(`kept; it says: ${await told()}`); await saved(); await away(); await jpeg('own-3-the-city-kept');
      await map(other, km, 'Second'); await id('build-town').click(); if (!(await id('town-templates').count())) await id('town-template').click(); await wait(page, 300);
      const mine = page.locator('[data-testid^=town-template-own-]'); say(`in the list on another map: ${await mine.count()}, "${(await mine.first().innerText()).replace(/\n/g, ', ')}"`, await mine.count() === 1); await mine.first().click(); await id('town-wide').fill(String(across / 2000)); await page.keyboard.press('Enter'); await wait(page, 200);
      const a = await pageAt(0, 0); await page.mouse.move(a[0], a[1], { steps: 4 }); await wait(page, 300); await jpeg('own-4-in-the-list'); await page.mouse.click(a[0], a[1]); await proposed(); const Q = (await plans())[0], wet = await inSea(Q); await away(); await page.mouse.move(400, 1080);
      const wide = (g) => Math.max(...g.filter((_, i) => !(i % 2))) - Math.min(...g.filter((_, i) => !(i % 2))), tall = (g) => Math.max(...g.filter((_, i) => i % 2)) - Math.min(...g.filter((_, i) => i % 2));
      say(`on ${other} at half its size: ${(wide(Q.rings[0]) / 1000).toFixed(1)} × ${(tall(Q.rings[0]) / 1000).toFixed(1)} km (before ${(wide(P0.rings[0]) / 1000).toFixed(1)} × ${(tall(P0.rings[0]) / 1000).toFixed(1)}); ${Q.parts.length} parts of ${P0.parts.length}: ${Q.parts.map((p) => `${p.name} (${p.way})`).join(', ')}; in the sea ${wet.city} % ${JSON.stringify(wet.parts)}; it says: ${await told()}`, Q.parts.some((p) => p.name === 'Old docks'));
      await sketched(); await wait(page, 500); await jpeg('own-5-on-the-other-map'); await page.keyboard.press('Enter'); await wait(page, 600); await built(); await away(); const n = await things(); say(`built: ${n.building.toLocaleString('en')} buildings`); await page.keyboard.press('v'); await wait(page, 300); await settle(); await wait(page, 900); await jpeg('own-6-built');
    } else say(`what is "${job}"?`, false);
  }
} catch (e) { console.log(String(e?.stack ?? e).slice(0, 1500)); await page.screenshot({ path: join(out, 'where-it-stopped.png') }).catch(() => {}); process.exitCode = 1; }
await browser.close(); server.kill();
