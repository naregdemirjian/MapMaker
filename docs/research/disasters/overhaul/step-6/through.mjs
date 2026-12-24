// Step 6, second half (D13010): the test through everything, the first part: on one Earth map, by hand through the
// interface (the tools pressed, the map clicked), one of every kind, every condition the Conditions tool places, three
// missiles drawn; then each one's look changed by its row, and all of a kind at once. Prints what it found.
//   OUT_DIR=<folder> node through.mjs <port>
import { open, OUT } from '../lib.mjs';
const a = await open(process.argv[2]), { p } = a;
const say = (what, ok, more = '') => console.log(ok ? 'ok  ' : 'FAIL', what, more);
const settle = async (ms = 400) => { await p.waitForTimeout(50); await p.waitForFunction(() => !window.__mapmaker.store.stepping); await p.waitForTimeout(ms); };
const toPage = (ll) => p.evaluate(([lon, lat]) => window.__mapmaker.lonLatToPage(lon, lat), ll);
const click = async (ll, o) => { const q = await toPage(ll); await p.mouse.click(q[0], q[1], o); await settle(); };
const still = () => p.waitForFunction(() => !window.__disasterLooks.looksPlaying(), null, { timeout: 60000 });
const hold = (sec) => p.evaluate(async (sec) => { window.__disasterLooks.holdLooksAt(sec); window.__mapmaker.store.notifyLive(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, sec);
const things = () => a.run((m, s) => window.__disasterLooks.things(s.world).map((t) => ({ id: t.id, kind: t.kind, look: t.look?.appearance ?? null, at: t.at })));
const VIEW = [14, 47, 3200];
await a.terrain(true);
await a.view(...VIEW, 0, 5000);

// ---- One of every kind, with the Disasters tool: its kind chosen, the map clicked.
const KINDS = [['nuclear', [2.35, 48.86]], ['volcano', [14.43, 40.82]], ['earthquake', [22.4, 39.6]], ['meteor', [10, 52.5]], ['flood', [19.3, 47]], ['wildfire', [-4, 40]], ['drought', [30.5, 49]], ['accident', [28, 53.5]]];
await p.getByTestId('tool-disaster').click(); await p.getByTestId('disaster-kind').waitFor();
for (const [kind, at] of KINDS) { await p.getByTestId('disaster-kind').selectOption(kind); await click(at); }
let th = await things();
say('one of every kind placed by a click, each in its Symbol', th.length === 8 && th.every((t) => t.look === 'symbol'), JSON.stringify(th.map((t) => [t.kind, t.look])));
await p.waitForTimeout(1500); await a.shoot('through-01-placed-playing');
await still(); await a.shoot('through-02-placed');

// ---- Every condition the Conditions tool places: a layer of its kind by "+ Layer", the map clicked.
// (The Layers list is not open at this map size: the window "+ Layer" opens is opened as that button does; the long
// test presses the button itself.)
const TYPES = [['radiation', [16, 52.3]], ['fire', [20.5, 52.3]], ['smoke', [24.5, 51]], ['flood', [22.3, 44.4]], ['damage', [26.2, 44.5]], ['drought', [1, 44.5]], ['heat', [5.8, 45.5]], ['custom', [-1, 47.6]]];
await p.getByTestId('tool-select').click();
for (const [type, at] of TYPES) {
  try {
    await a.run((m, s) => s.set({ dialog: 'new-layer' })); await p.getByTestId('new-layer-dialog').waitFor();
    await p.getByTestId('layer-kind-field').click();
    await p.getByTestId('new-layer-field-type').selectOption(type);
    await p.getByTestId('new-layer-name').fill(`C ${type}`);
    await p.getByTestId('create-layer').click();
    await p.getByTestId('field-options').waitFor({ timeout: 8000 });
    await click(at);
    if (type === 'radiation') { await p.waitForTimeout(2500); await a.shoot('through-03-condition-just-placed'); }
  } catch (e) { say(`a ${type} condition placed`, false, String(e).slice(0, 160)); await p.keyboard.press('Escape'); }
}
const cond = () => a.run((m, s) => window.__disasterUi.conditionsOn(s.world, s.spaceId).map((c) => ({ id: c.id, type: c.type, outline: !!c.source.outline, label: !!c.source.label })));
let cs = await cond();
say('every kind of condition placed with the tool, each as an outline with its name', cs.length === TYPES.length && cs.every((c) => c.outline && c.label), JSON.stringify(cs.map((c) => [c.type, c.outline, c.label])));
await still(); await a.view(...VIEW, 3, 4000); await a.shoot('through-04-conditions-day-3');

// ---- Three missiles drawn by hand: a layer of lines, the kind "A missile", a stroke each.
await a.view(...VIEW, 0, 2500);
await p.getByTestId('tool-select').click();
await a.run((m, s) => s.set({ dialog: 'new-layer' })); await p.getByTestId('new-layer-dialog').waitFor();
await p.getByTestId('layer-kind-line').click(); await p.getByTestId('new-layer-name').fill('Missiles'); await p.getByTestId('create-layer').click();
await p.getByTestId('feature-options').waitFor();
await p.getByTestId('feature-line-kind').selectOption('missile');
for (const [i, [from, to]] of [[[33, 41.5], [12, 50]], [[34, 43], [20, 50.5]], [[-6, 53.5], [9, 45]]].entries()) {
  const q0 = await toPage(from), q1 = await toPage(to);
  await p.mouse.move(q0[0], q0[1]); await p.mouse.down();
  for (let k = 1; k <= 10; k++) await p.mouse.move(q0[0] + ((q1[0] - q0[0]) * k) / 10, q0[1] + ((q1[1] - q0[1]) * k) / 10, { steps: 2 });
  await p.mouse.up();
  await p.getByTestId('feature-prompt').waitFor(); await p.getByTestId('feature-name').fill(`Missile ${i + 1}`); await p.keyboard.press('Enter'); await settle(700);
}
const ms = () => a.run((m, s) => window.__disasterUi.missilesOn(s.world, s.spaceId).map((x) => x.look));
say('three missiles drawn by hand', (await ms()).length === 3, JSON.stringify(await ms()));
await p.waitForTimeout(1200); await a.shoot('through-05-missiles-drawn');
const flight = await a.run((m, s) => { const id = window.__disasterUi.missilesOn(s.world, s.spaceId)[0].id, h = s.engine.featureHistory(id); return h.map((x) => [x.t.day - s.t0.day, x.t.ms - s.t0.ms, !!x.parts]); });
console.log('a drawn missile\'s history (days, ms after the start)', JSON.stringify(flight));
say('a missile drawn has the row of looks', await p.getByTestId('missile-looks').count() === 1);
if (await p.getByTestId('missile-looks').count()) {
  await p.getByTestId('missile-scope-all').click(); await p.getByTestId('missile-look-realistic').click(); await settle();
  say('all three Realistic by the row', (await ms()).every((x) => x === 'realistic'), JSON.stringify(await ms()));
  await p.waitForTimeout(600); await a.shoot('through-06-missiles-realistic');
}

// ---- Each one's look changed by its row: pressed on the map, Realistic pressed.
await p.getByTestId('tool-select').click(); await still();
for (const [kind, at] of KINDS) {
  await a.run((m, s) => s.set({ selection: null, multi: null }));
  await click(at);
  const ok = await p.getByTestId('disaster-panel').count() === 1;
  if (!ok) { say(`${kind}: pressed on the map, its panel`, false); continue; }
  await p.getByTestId('disaster-look-realistic').click(); await settle(600);
}
th = await things();
say('each one given the Realistic look by its row', th.every((t) => t.look === 'realistic'), JSON.stringify(th.map((t) => [t.kind, t.look])));
await a.run((m, s) => s.set({ selection: null, multi: null }));
for (const [name, days, sec] of [['plays', 0, 4], ['day-3', 3, 1e9], ['day-40', 40, 1e9], ['day-300', 300, 1e9]]) { await hold(sec); await a.view(...VIEW, days, 4500); await hold(sec); await a.shoot(`through-07-realistic-${name}`); }
await hold(null);
// The strike as rings; the conditions in their colours, all at once.
await a.view(...VIEW, 0, 2500); await still();
await click(KINDS[0][1]);
if (await p.getByTestId('disaster-panel').count()) { await p.getByTestId('disaster-look-rings').click(); await settle(); }
say('the strike as rings', (await things()).find((t) => t.kind === 'nuclear')?.look === 'rings');
await click(TYPES[0][1]);
if (await p.getByTestId('condition-panel').count()) {
  await p.getByTestId('condition-look-colours').click(); await settle();
  cs = await cond();
  say('the radiation in its colours by its row', cs.filter((c) => c.type === 'radiation').every((c) => !c.outline), JSON.stringify(cs.map((c) => [c.type, c.outline])));
} else say('a condition pressed on the map: its panel', false);
await a.run((m, s) => s.set({ selection: null, multi: null }));
await hold(1e9); await a.view(...VIEW, 3, 4500); await a.shoot('through-08-rings-and-colours-day-3');
// The same in the map view and on the globe.
await a.terrain(false); await a.view(...VIEW, 3, 4500); await a.shoot('through-09-map-view-day-3');
await a.run((m, s) => s.execute((w) => m.bench.commands.setExportTerrain(w, s.spaceId, true)));
await a.globe(14, 47, 3000, 3, 6000); await a.globe(14, 47, 3000, 3, 16000); await a.shootArea('through-10-globe-day-3');
// All of a kind: two more quakes, then every quake Symbol again by one press.
await a.run((m, s) => s.leaveGlobe()); await a.terrain(true); await hold(null); await a.view(...VIEW, 0, 3000);
await p.getByTestId('tool-disaster').click(); await p.getByTestId('disaster-kind').selectOption('earthquake');
await click([27, 38.5]); await click([15.8, 38.2]);
await p.getByTestId('tool-select').click(); await still();
await click(KINDS[2][1]);
if (await p.getByTestId('disaster-panel').count()) { await p.getByTestId('disaster-scope-all').click(); await p.waitForTimeout(150); await p.getByTestId('disaster-look-realistic').click(); await settle(800); }
th = await things();
say('all three earthquakes changed at once', th.filter((t) => t.kind === 'earthquake').length === 3 && th.filter((t) => t.kind === 'earthquake').every((t) => t.look === 'realistic'), JSON.stringify(th.filter((t) => t.kind === 'earthquake').map((t) => t.look)));
await a.run((m, s) => s.undo()); await settle(800);
th = await things();
say('and one undo', th.filter((t) => t.kind === 'earthquake' && t.look === 'realistic').length === 1, JSON.stringify(th.filter((t) => t.kind === 'earthquake').map((t) => t.look)));
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 6));
await a.b.close();
