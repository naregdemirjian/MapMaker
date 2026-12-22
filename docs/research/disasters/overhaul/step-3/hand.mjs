// Step 3, part B (D13004): the looks of the other kinds worked by hand in the test browser: one placed with the tool,
// pressed on the map, its look changed in its panel, for one, for all of its kind and for some; the clicks counted.
//   OUT_DIR=<folder> node hand.mjs <port>
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), p = a.p;
const out = process.env.OUT_DIR ?? 'overhaul-out';
const page = async (name) => { await p.screenshot({ path: `${out}/${name}.png` }); console.log('shot', name); };
const panel = async (name) => { await p.getByTestId('disaster-panel').screenshot({ path: `${out}/${name}.png` }); console.log('shot', name); };
const things = () => a.run((m, s) => window.__disasterLooks.things(s.world).map((t) => ({ kind: t.kind, look: t.look?.appearance ?? null, style: t.look?.style ?? null, extras: t.look?.extras ?? null, shown: t.parts.filter((q) => !q.source.hidden).map((q) => q.type + (q.source.outline ? ':outline' : '')) })));
const say = async (what) => console.log(what, JSON.stringify(await things()));
let clicks = 0; const click = async (loc) => { await loc.click(); clicks++; await p.waitForTimeout(350); };
const box = await p.locator('canvas').first().boundingBox();
const mid = [box.x + box.width / 2, box.y + box.height / 2];
await a.terrain(true);
await p.evaluate(() => { window.__disasterLooks.holdLooksAt(1e9); });
await a.view(-4, 40, 900, 0, 3000);
// With the tool: the kind chosen, a click on the map.
await a.run((m, s) => s.set({ tool: 'disaster' })); await p.waitForTimeout(500);
for (const kind of ['earthquake', 'wildfire', 'drought', 'accident', 'flood', 'volcano', 'meteor']) {
  await p.getByTestId('disaster-kind').selectOption(kind); await p.waitForTimeout(300);
  if (kind === 'earthquake') await p.getByTestId('disaster-options').screenshot({ path: `${out}/hand-0-tool.png` });
  const i = ['earthquake', 'wildfire', 'drought', 'accident', 'flood', 'volcano', 'meteor'].indexOf(kind);
  await p.mouse.click(mid[0] + (i - 3) * 190, mid[1] + (i % 2 ? 120 : -120)); await p.waitForTimeout(700);
}
await say('placed with the tool');
await a.view(-4, 40, 900, 30, 6000); await page('hand-1-placed');
// Pressed on the map: the wildfire's sign; its panel.
await a.run((m, s) => s.set({ tool: 'select' })); await p.waitForTimeout(300);
clicks = 0;
await p.mouse.click(mid[0] + (1 - 3) * 190, mid[1] + 120); clicks++; await p.waitForTimeout(600);
console.log('pressed', await a.run((m, s) => { const sel = s.selection; return sel?.kind === 'disaster' ? window.__disasterLooks.things(s.world).find((t) => t.id === sel.id)?.kind : JSON.stringify(sel); }));
await panel('hand-2-panel-wildfire');
await click(p.getByTestId('disaster-sign-dot')); console.log('clicks: another sign for one', clicks); await say('sign dot');
await click(p.getByTestId('disaster-look-before')); await say('conditions'); await page('hand-3-conditions'); await panel('hand-3-panel-conditions');
await click(p.getByTestId('disaster-look-symbol')); await say('symbol again');
await p.getByTestId('disaster-sign-area').uncheck(); await p.waitForTimeout(300); await say('area off');
for (let i = 0; i < 4; i++) { await a.run((m, s) => { s.undo(); }); await p.waitForTimeout(500); }
await say('four undos');
// All of a kind: three more wildfires, then "All" and a colour.
for (let i = 0; i < 3; i++) await a.run((m, s, { i, look }) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'wildfire', size: 40 + 30 * i, windDeg: 60, at: [-7 + 2.5 * i, 42.5], t: s.t0, seed: 50 + i, look })); }, { i, look: { ...defaultLook('wildfire'), appearance: 'symbol' } });
clicks = 1;
await click(p.getByTestId('disaster-scope-all')); await click(p.getByTestId('disaster-sign-target')); console.log('clicks: another sign for all of a kind', clicks); await say('all wildfires: target');
await a.view(-4, 40, 900, 30, 5000); await page('hand-4-all'); await panel('hand-4-panel-all');
await a.run((m, s) => { s.undo(); }); await p.waitForTimeout(300); await say('one undo');
// Kept from before: a drought placed without a look; its panel's one button.
await a.run((m, s, look) => { s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'drought', size: 300, windDeg: 60, at: [2, 37.5], t: s.t0, seed: 9, look })); const t = window.__disasterLooks.things(s.world).at(-1); s.set({ tool: 'select', selection: { kind: 'disaster', id: t.id } }); }, defaultLook('drought'));
await p.waitForTimeout(600); await panel('hand-5-panel-kept'); await a.view(-4, 40, 900, 300, 5000); await page('hand-5-kept');
await click(p.getByTestId('disaster-look-new')); await say('kept one given its sign'); await a.view(-4, 40, 900, 300, 5000); await page('hand-6-kept-new');
// The accident's panel (its danger zone as an extra); the earthquake's.
for (const kind of ['accident', 'earthquake', 'flood']) { await a.run((m, s, kind) => { const t = window.__disasterLooks.things(s.world).find((x) => x.kind === kind); s.set({ selection: { kind: 'disaster', id: t.id } }); }, kind); await p.waitForTimeout(500); await panel(`hand-7-panel-${kind}`); }
console.log([...new Set(a.errs)].join('\n').slice(0, 1500));
await a.b.close();
