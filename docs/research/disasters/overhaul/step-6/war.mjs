// Step 6, second half (D13010): the test through everything, the second part: thousands, by hand. With the Disasters
// tool's brush: an attack of 1,000 (scene a), one of 5,000 (b), and a mixed war (c: 600 strikes, missiles drawn, fires,
// floods, a drought, earthquakes), each on dates of its own; photographed in each look through its hours and the months
// after, in the terrain view, the map view and on the globe; frame times printed; a film's frames of the war made twice.
//   OUT_DIR=<folder> node war.mjs <port> [scenes: a,b,c]
import { writeFileSync } from 'node:fs';
import { open, OUT } from '../lib.mjs';
const [port, which = 'a,b,c'] = process.argv.slice(2), scenes = which.split(',');
const a = await open(port), { p } = a, Y = 1000;
const settle = async (ms = 500) => { await p.waitForTimeout(50); await p.waitForFunction(() => !window.__mapmaker.store.stepping, null, { timeout: 120000 }); await p.waitForTimeout(ms); };
const toPage = (ll) => p.evaluate(([lon, lat]) => window.__mapmaker.lonLatToPage(lon, lat), ll);
const hold = (sec) => p.evaluate(async (sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notifyLive(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, sec);
const things = () => a.run((m, s) => window.__disasterLooks.things(s.world).map((t) => ({ id: t.id, kind: t.kind, n: t.set?.count ?? 1, look: t.look?.appearance ?? null })));
/** One stroke of the brush through places, as a hand draws it. */
const stroke = async (path) => {
  const q = []; for (const ll of path) q.push(await toPage(ll));
  await p.mouse.move(q[0][0], q[0][1]); await p.mouse.down();
  for (let i = 1; i < q.length; i++) for (let k = 1; k <= 6; k++) await p.mouse.move(q[i - 1][0] + ((q[i][0] - q[i - 1][0]) * k) / 6, q[i - 1][1] + ((q[i][1] - q[i - 1][1]) * k) / 6);
  await p.mouse.up(); await settle(1200);
};
/** The brush set: a kind, how many, how wide, the sizes, over how long, the look of the tool's row. */
const brush = async (kind, count, km, least, most, over, unit, look) => {
  await p.getByTestId('tool-disaster').click(); await p.getByTestId('disaster-kind').selectOption(kind);
  await p.getByTestId('disaster-place').selectOption('many');
  for (const [id, v] of [['disaster-count', count], ['disaster-brush-km', km], ['disaster-least', least], ['disaster-most', most], ['disaster-over', over]]) await p.getByTestId(id).fill(String(v));
  await p.getByTestId('disaster-over-unit').selectOption(unit);
  await p.getByTestId(`disaster-place-look-${look}`).click();
};
const VIEWS = { world: [20, 42, 30000], europe: [22, 52, 5200], close: [13, 51.5, 900] };
const note = {};
const shots = async (tag, day, moments, views, terrain = true) => {
  await a.terrain(terrain);
  for (const [name, days, sec] of moments) for (const v of views) {
    await hold(sec); await a.view(...VIEWS[v], day + days, 5000); await hold(sec);
    const f = await a.frame(); note[`${tag}-${name}-${v}${terrain ? '' : '-map'}`] = { ms: f.ms, looks: await a.run(() => ({ ms: Math.round(window.__disasterLooks.lastLooks.ms), card: Math.round(window.__disasterLooks.lastLooks.card) })) };
    await a.shoot(`war-${tag}-${name}-${v}${terrain ? '' : '-map'}`);
  }
};
const giveAll = (look) => a.run((m, s, look) => { const U = window.__disasterUi; s.execute((w) => m.bench.commands.setDisasterLooks(w, window.__disasterLooks.things(w).map((t) => t.id), { appearance: look })); const ms = U.missilesOn(s.world, s.spaceId); if (ms.length) s.execute((w) => U.setMissileLooks(w, ms.map((x) => x.id), { missile: look === 'realistic' ? 'realistic' : 'symbol' })); }, look);
/** The attack pressed on the map and given a look by its row. */
const byRow = async (ll, look) => {
  await p.getByTestId('tool-select').click(); await a.run((m, s) => s.set({ selection: null, multi: null }));
  const q = await toPage(ll); await p.mouse.click(q[0], q[1]); await settle();
  if (!(await p.getByTestId('disaster-panel').count())) return false;
  await p.getByTestId(`disaster-look-${look}`).click(); await settle(1200);
  await a.run((m, s) => s.set({ selection: null, multi: null }));
  return true;
};
await a.terrain(true);
const MOM = [['during', 0.12, 3], ['day', 1, 1e9], ['month', 30, 1e9]];

for (const [tag, count, path, view] of [['a', 1000, [[-2, 52], [8, 50], [20, 52], [37, 55.5], [58, 56]], 'europe'], ['b', 5000, [[-120, 40], [-80, 40], [-3, 51], [30, 53], [80, 55], [118, 36], [138, 36]], 'world']]) {
  if (!scenes.includes(tag)) continue;
  const day = Y * (tag === 'a' ? 1 : 2);
  await a.view(...VIEWS[view], day, 4000);
  await brush('nuclear', count, tag === 'a' ? 350 : 500, 100, 1000, 6, 'hours', 'symbol');
  const t0 = Date.now(); await stroke(path); note[`${tag}-brushed-ms`] = Date.now() - t0;
  const th = (await things()).filter((t) => t.n === count);
  console.log(th.length === 1 ? 'ok  ' : 'FAIL', `an attack of ${count} brushed by hand, one thing`, JSON.stringify(th));
  // (One of its strikes, to press it by.)
  const one = await a.run((m, s, n) => { const t = window.__disasterLooks.things(s.world).find((x) => x.set?.count === n), st = window.__disasterLooks.strikes(t); return [st.lon[0], st.lat[0]]; }, count);
  await p.getByTestId('tool-select').click();
  await shots(`${tag}-symbol`, day, MOM, tag === 'a' ? ['europe', 'close'] : ['world', 'europe', 'close']);
  await a.view(one[0], one[1], 600, day + 1, 4000);
  console.log((await byRow(one, 'realistic')) ? 'ok  ' : 'FAIL', 'pressed on the map and given the Realistic look by its row', JSON.stringify((await things()).filter((t) => t.n === count)));
  await shots(`${tag}-realistic`, day, MOM, tag === 'a' ? ['europe', 'close'] : ['world', 'europe', 'close']);
  await shots(`${tag}-realistic`, day, MOM.slice(0, 2), [view], false);
  if (tag === 'a') {
    await a.run((m, s) => s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true)));
    await hold(3); await a.globe(22, 52, 5200, day + 0.12, 6000); await a.globe(22, 52, 5200, day + 0.12, 18000); await a.shootArea('war-a-realistic-during-globe');
    await hold(1e9); await a.globe(22, 52, 5200, day + 1, 16000); await a.shootArea('war-a-realistic-day-globe');
    await a.run((m, s) => s.leaveGlobe()); await a.terrain(true);
  }
  await hold(null);
}

if (scenes.includes('c')) {
  const day = 3 * Y, V = VIEWS.europe;
  await a.view(...V, day, 4000);
  // Strikes over six hours; fires in the south-west; floods along the great rivers; earthquakes in the south-east; a drought.
  await brush('nuclear', 600, 300, 100, 1000, 6, 'hours', 'realistic'); await stroke([[-2, 52], [8, 50], [20, 52], [37, 55.5]]);
  await brush('wildfire', 40, 300, 10, 60, 5, 'days', 'realistic'); await stroke([[-7, 39], [-1, 42], [3, 44.5]]);
  await brush('flood', 12, 200, 2, 8, 3, 'days', 'realistic'); await stroke([[17, 47.5], [22, 45], [27, 44.5]]);
  await brush('earthquake', 10, 250, 5.5, 7.5, 2, 'days', 'realistic'); await stroke([[21, 39.5], [28, 39], [36, 38.5]]);
  await p.getByTestId('disaster-kind').selectOption('drought'); await p.getByTestId('disaster-place').selectOption('one');
  await p.getByTestId('disaster-place-look-realistic').click();
  const q = await toPage([33, 49]); await p.mouse.click(q[0], q[1]); await settle(1200);
  // Missiles drawn by hand towards the west.
  await p.getByTestId('tool-select').click();
  await a.run((m, s) => s.set({ dialog: 'new-layer' })); await p.getByTestId('new-layer-dialog').waitFor();
  await p.getByTestId('layer-kind-line').click(); await p.getByTestId('new-layer-name').fill('Missiles'); await p.getByTestId('create-layer').click();
  await p.getByTestId('feature-options').waitFor(); await p.getByTestId('feature-line-kind').selectOption('missile');
  for (const [i, [from, to]] of [[[44, 51.5], [13.4, 52.5]], [[45.5, 52], [2.3, 48.9]], [[40, 57], [-0.1, 51.5]], [[36, 54], [21, 52.2]], [[-4.8, 56], [30.3, 59.9]], [[7.6, 49.4], [37.6, 55.7]]].entries()) {
    const q0 = await toPage(from), q1 = await toPage(to);
    await p.mouse.move(q0[0], q0[1]); await p.mouse.down();
    for (let k = 1; k <= 10; k++) await p.mouse.move(q0[0] + ((q1[0] - q0[0]) * k) / 10, q0[1] + ((q1[1] - q0[1]) * k) / 10, { steps: 2 });
    await p.mouse.up(); await p.getByTestId('feature-prompt').waitFor(); await p.getByTestId('feature-name').fill(`Missile ${i + 1}`); await p.keyboard.press('Enter'); await settle(600);
  }
  // All six Realistic by their row, and launched by it: half an hour's flight, a strike where each lands.
  if (await p.getByTestId('missile-looks').count()) {
    await p.getByTestId('missile-scope-all').click(); await p.getByTestId('missile-look-realistic').click(); await settle();
    await p.getByTestId('missile-launch-ends').selectOption('nuclear'); await p.getByTestId('missile-launch-kt').fill('500'); await p.getByTestId('missile-launch-now').click(); await settle(900);
  }
  await p.getByTestId('tool-select').click(); await a.run((m, s) => s.set({ selection: null, multi: null }));
  console.log('the war', JSON.stringify((await things()).filter((t) => true).map((t) => [t.kind, t.n, t.look])), 'missiles', JSON.stringify(await a.run((m, s) => window.__disasterUi.missilesOn(s.world, s.spaceId).map((x) => x.look))));
  await p.waitForFunction(() => !window.__disasterLooks.looksPlaying(), null, { timeout: 120000 });
  const HOURS = [['first-minutes', 0.012, 3], ['hour-3', 0.125, 3], ['day-1', 1, 1e9], ['day-5', 5, 1e9], ['month-1', 30, 1e9], ['month-4', 120, 1e9], ['year-1', 400, 1e9]];
  await shots('c-realistic', day, HOURS, ['europe']);
  await shots('c-realistic', day, [HOURS[1], HOURS[3], HOURS[5]], ['close']);
  await shots('c-realistic', day, [HOURS[1], HOURS[4]], ['europe'], false);
  await a.run((m, s) => s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true)));
  await hold(3); await a.globe(22, 52, 5200, day + 0.125, 6000); await a.globe(22, 52, 5200, day + 0.125, 18000); await a.shootArea('war-c-realistic-hour-3-globe');
  await hold(1e9); await a.globe(22, 52, 5200, day + 30, 16000); await a.shootArea('war-c-realistic-month-1-globe');
  await a.run((m, s) => s.leaveGlobe()); await a.terrain(true);
  // A film of it: its first six hours and its four months, five frames each, made twice by fresh drawings.
  await hold(null); await a.view(...V, day, 4000);
  for (const [name, d1] of [['hours', 0.25], ['months', 120]]) {
    const out = await p.evaluate(async ({ day, d1 }) => {
      const m = window.__mapmaker, s = m.store, B = m.bench;
      const at = (days) => { const ms = s.t0.ms + Math.round(days * 86400000), d = Math.floor(ms / 86400000); return { day: s.t0.day + d, ms: ms - d * 86400000 }; };
      const shot = B.defaultShot(s.spaceId, s.camera, at(day), at(day + d1), 24, 12), def = B.PASS_DEFS.find((d) => d.name === 'all'), W = 1280, H = 720, ground = await B.terrainFor(s.world, s.spaceId, shot);
      const hash = async (c) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', c.getContext('2d').getImageData(0, 0, W, H).data))].map((b) => b.toString(16).padStart(2, '0')).join('');
      const frames = [8, 60, 130, 210, 287], ms = [], pics = [];
      const make = async (order, keep) => { const r = new B.MapRenderer(), res = {}; for (const f of order) { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = performance.now(); B.renderFrame(c.getContext('2d'), r, s.world, s.engine, shot, f, def, W, H, s.basemap, ground); ms.push(Math.round(performance.now() - t)); res[f] = await hash(c); if (keep) pics.push([f, c.toDataURL('image/jpeg', 0.9)]); } return res; };
      const one = await make(frames, true), two = await make([...frames].reverse(), false);
      return { same: frames.every((f) => one[f] === two[f]), ms, pics };
    }, { day, d1 });
    console.log(out.same ? 'ok  ' : 'FAIL', `the film of the war's ${name}: every frame the same made twice; frame ms`, JSON.stringify(out.ms));
    for (const [f, url] of out.pics) writeFileSync(`${OUT}war-film-${name}-${String(f).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
  // The same war in its Symbol.
  await giveAll('symbol');
  await shots('c-symbol', day, [HOURS[1], HOURS[2], HOURS[4]], ['europe']);
  await shots('c-symbol', day, [HOURS[1]], ['close']);
}
writeFileSync(`${OUT}war-${which.replace(/,/g, '')}.json`, JSON.stringify(note, null, 1));
console.log(JSON.stringify(note));
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 6));
await a.b.close();
