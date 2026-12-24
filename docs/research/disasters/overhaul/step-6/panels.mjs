// Step 6 (D13009): the panels pressed as a user presses them: a condition placed with the Conditions tool (its panel,
// its two looks, its name, a look of one's own saved and given, two chosen together), a missile's row, a disaster's
// "My looks", and one strike taken out of a brushed attack with Alt+click. Prints what it found; pictures in OUT_DIR.
//   OUT_DIR=<folder> node panels.mjs <port>
import { open, defaultLook } from '../lib.mjs';
const a = await open(process.argv[2]), { p } = a, OUT = process.env.OUT_DIR ?? 'overhaul-out';
const say = (what, ok, more = '') => console.log(ok ? 'ok  ' : 'FAIL', what, more);
const settle = async (ms = 500) => { await p.waitForTimeout(50); await p.waitForFunction(() => !window.__mapmaker.store.stepping); await p.waitForTimeout(ms); };
await a.terrain(true);
await a.view(21.5, 45, 1500, 3, 3000);
const b = await a.canvas.boundingBox(), mid = [b.x + b.width / 2, b.y + b.height / 2];

// ---- A condition, placed with the tool.
await a.run((m, s) => { const id = s.execute((w) => m.bench.commands.createFieldLayer(w, s.spaceId, '', 'radiation')); s.set({ fieldLayerId: id, fieldSource: {}, tool: 'field', selection: null, multi: null }); });
await p.waitForTimeout(400);
await p.screenshot({ path: `${OUT}/tool-conditions.png`, clip: { x: b.x, y: Math.max(0, b.y - 130), width: 1700, height: 170 } });
say('the tool offers how a new one is shown', await p.getByTestId('field-shown-as').count() === 1, await p.getByTestId('field-shown-as').inputValue());
await p.mouse.click(mid[0] - 250, mid[1]); await settle();
await p.mouse.click(mid[0] + 250, mid[1]); await settle();
const placed = await a.run((m, s) => window.__disasterUi.conditionsOn(s.world, s.spaceId).map((c) => ({ id: c.id, outline: c.source.outline ?? null })));
say('two conditions placed', placed.length === 2, JSON.stringify(placed));
await a.run((m, s) => s.set({ tool: 'select', selection: null, multi: null })); await p.waitForTimeout(300);
await p.mouse.click(mid[0] - 250, mid[1]); await settle();
say('pressed on the map: its panel', await p.getByTestId('condition-panel').count() === 1, await a.run((m, s) => JSON.stringify(s.selection)));
await p.getByTestId('condition-panel').screenshot({ path: `${OUT}/panel-condition.png` });
const lookOf = (i) => a.run((m, s, i) => { const c = window.__disasterUi.conditionsOn(s.world, s.spaceId)[i].source; return { outline: c.outline ?? null, label: !!c.label }; }, i);
const other = (await p.getByTestId('condition-look-outline').getAttribute('aria-pressed')) === 'true' ? 'colours' : 'outline';
await p.getByTestId(`condition-look-${other}`).click(); await settle();
say(`its other look (${other}) in one press`, (!!(await lookOf(0)).outline) === (other === 'outline'), JSON.stringify(await lookOf(0)));
await a.run((m, s) => { s.undo(); }); await settle();
say('one undo', (!!(await lookOf(0)).outline) !== (other === 'outline'));
await p.getByTestId('condition-look-outline').click(); await settle();
await p.getByTestId('condition-name-shown').check(); await settle();
say('outline and its name on the map', (await lookOf(0)).label && !!(await lookOf(0)).outline);
await a.shoot('condition-outline-named');
await p.getByTestId('own-look-save').click(); await p.waitForTimeout(300);
await p.locator('.modal input').last().fill('Quiet zone'); await p.getByTestId('ask-ok').click(); await settle();
say('a look of one\'s own saved', await p.getByTestId('own-look').count() === 1);
await p.mouse.click(mid[0] + 250, mid[1]); await settle();
await p.getByTestId('own-look').first().click(); await settle();
say('given to the other', (await lookOf(1)).label && !!(await lookOf(1)).outline, JSON.stringify(await lookOf(1)));
await p.getByTestId('condition-panel').screenshot({ path: `${OUT}/panel-condition-own.png` });
await p.keyboard.down('Control'); await p.mouse.click(mid[0] - 250, mid[1]); await p.keyboard.up('Control'); await settle();
say('Ctrl+click: two chosen together', await a.run((m, s) => s.multi?.ids.length) === 2);
await p.getByTestId('condition-scope-chosen').click(); await p.waitForTimeout(150);
await p.getByTestId('condition-look-colours').click(); await settle();
say('both changed at once', !(await lookOf(0)).outline && !(await lookOf(1)).outline);
await a.run((m, s) => { s.undo(); }); await settle();
say('and one undo brings both back', !!(await lookOf(0)).outline && !!(await lookOf(1)).outline);
await a.shoot('conditions-two-outlined');

// ---- A missile's row.
await a.run((m, s) => {
  const at = (days) => { const ms = s.t0.ms + Math.round(days * 86400000), d = Math.floor(ms / 86400000); return { day: s.t0.day + 3 + d, ms: ms - d * 86400000 }; };
  s.execute((w) => m.bench.commands.missileSalvo(w, { spaceId: s.spaceId, name: 'Salvo', launch: at(0), arrive: at(0.02), flights: [{ from: [15, 43], to: [27, 47] }, { from: [16, 42], to: [28, 44] }, { from: [15, 47], to: [26, 43] }], color: '#ff5a3c', look: 'symbol' }));
  s.execute((w) => m.bench.commands.missileSalvo(w, { spaceId: s.spaceId, name: 'Kept', launch: at(0), arrive: at(0.02), flights: [{ from: [17, 48], to: [25, 41] }] }));
});
await a.view(21.5, 45, 1500, 3.012, 2500);
const ms = () => a.run((m, s) => window.__disasterUi.missilesOn(s.world, s.spaceId).map((x) => x.look));
await a.run((m, s) => s.set({ selection: { kind: 'feature', id: window.__disasterUi.missilesOn(s.world, s.spaceId)[0].id }, multi: null })); await p.waitForTimeout(500);
say('a missile chosen: its row', await p.getByTestId('missile-looks').count() === 1, JSON.stringify(await ms()));
await a.shoot('missiles-symbol');
await p.getByTestId('feature-panel').screenshot({ path: `${OUT}/panel-missile.png` });
await p.getByTestId('missile-look-realistic').click(); await settle();
say('Realistic for this one', JSON.stringify(await ms()) === JSON.stringify(['realistic', 'symbol', 'symbol', null]), JSON.stringify(await ms()));
await p.getByTestId('missile-look-all-new').click(); await settle();
say('the one button for the kept one', (await ms())[3] === 'symbol');
await p.getByTestId('missile-scope-all').click(); await p.waitForTimeout(150);
await p.getByTestId('missile-look-realistic').click(); await settle();
say('all of the map at once', (await ms()).every((x) => x === 'realistic'), JSON.stringify(await ms()));
await a.shoot('missiles-realistic');
await a.run((m, s) => { s.undo(); }); await settle();
say('one undo', JSON.stringify(await ms()) === JSON.stringify(['realistic', 'symbol', 'symbol', 'symbol']));

// ---- A disaster's "My looks".
const things = () => a.run((m, s) => window.__disasterLooks.things(s.world).map((t) => ({ id: t.id, kind: t.kind, look: t.look?.appearance ?? null, wears: t.look?.wears ?? null, set: t.set?.count ?? 0 })));
const quakes = await a.run((m, s, look) => {
  const day = { day: s.t0.day + 1, ms: s.t0.ms };
  for (const lon of [19, 24]) s.execute((w) => m.bench.commands.addDisaster(w, { spaceId: s.spaceId, disaster: 'earthquake', size: 7, at: [lon, 45], t: day, look }));
  const ids = window.__disasterLooks.things(s.world).filter((t) => t.kind === 'earthquake').map((t) => t.id);
  s.set({ selection: { kind: 'disaster', id: ids[0] }, multi: null });
  return ids;
}, { ...defaultLook('earthquake'), appearance: 'symbol' });
await a.view(21.5, 45, 1500, 3, 2500);
say('a disaster\'s panel has the row of its own looks', await p.getByTestId('own-looks').count() === 1);
await p.getByTestId('disaster-look-realistic').click(); await settle(1500);
await p.getByTestId('own-look-save').click(); await p.waitForTimeout(300);
await p.locator('.modal input').last().fill('Great quake'); await p.getByTestId('ask-ok').click(); await settle();
const of = (list, id) => list.find((t) => t.id === id);
const t1 = await things();
say('saved, and what it was saved from wears it', await p.getByTestId('own-look').count() === 1 && !!of(t1, quakes[0]).wears && !of(t1, quakes[1]).wears, JSON.stringify(t1));
await a.run((m, s, id) => s.set({ selection: { kind: 'disaster', id }, multi: null }), quakes[1]); await p.waitForTimeout(400);
await p.getByTestId('own-look').first().click(); await settle(1500);
const t2 = await things();
say('given to another with one press', of(t2, quakes[1]).look === 'realistic' && of(t2, quakes[1]).wears === of(t2, quakes[0]).wears, JSON.stringify(of(t2, quakes[1])));
await p.getByTestId('disaster-panel').screenshot({ path: `${OUT}/panel-disaster-own.png` });

// ---- One strike taken out of a brushed attack.
const set = await a.run((m, s, look) => {
  s.execute((w) => m.bench.commands.addDisasterScatter(w, { spaceId: s.spaceId, disaster: 'nuclear', least: 100, most: 3000, windDeg: 60, path: [[5, 50], [12, 52]], widthKm: 250, count: 30, spreadDays: 0, t: { day: s.t0.day + 1, ms: s.t0.ms }, seed: 5, look }));
  const th = window.__disasterLooks.things(s.world).find((t) => t.set), st = window.__disasterLooks.strikes(th);
  s.set({ selection: null, multi: null });
  return { id: th.id, lon: st.lon[4], lat: st.lat[4] };
}, { ...defaultLook('nuclear'), appearance: 'symbol' });
await a.view(set.lon, set.lat, 900, 3, 3000);
await a.shoot('takeout-before');
await p.keyboard.down('Alt'); await p.mouse.click(mid[0], mid[1]); await p.keyboard.up('Alt'); await settle(1200);
const t3 = await things(), sel = await a.run((m, s) => s.selection);
say('Alt+click: one of its own, chosen; the rest together', t3.find((t) => t.id === set.id)?.set === 29 && sel?.kind === 'disaster' && sel.id !== set.id && t3.find((t) => t.id === sel.id)?.set === 0, JSON.stringify({ sel, set: t3.find((t) => t.id === set.id) }));
await a.shoot('takeout-after');
await p.getByTestId('disaster-panel').screenshot({ path: `${OUT}/panel-taken-out.png` });
await p.getByTestId('disaster-look-realistic').click(); await settle(2500);
await a.run(() => window.__disasterLooks.holdLooksAt(1e9)); await p.waitForTimeout(800);
await a.shoot('takeout-own-look');
await a.run(() => window.__disasterLooks.holdLooksAt(null));
await a.run((m, s) => { s.undo(); }); await settle(); await a.run((m, s) => { s.undo(); }); await settle();
say('undo: whole again', (await things()).find((t) => t.id === set.id)?.set === 30);
if (a.errs.length) console.log('ERRORS', [...new Set(a.errs)].slice(0, 5));
await a.b.close();
