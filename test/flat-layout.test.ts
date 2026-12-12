// A layout of main roads for a whole city (D394).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, thingsOf, type Thing } from '../src/domain/flat.ts';
import { applyRecipe, heightsOf, heightAt } from '../src/domain/flat-ground.ts';
import { pointInRing, lineLength, nearestOnLine } from '../src/domain/flat-things.ts';
import { kindsOf, packOf } from '../src/domain/flat-kinds.ts';
import { LAYOUTS, layoutLines, layoutGround, layoutDefaults, layoutThings, layOut, ringCentre, outsideRing, myLayouts, saveLayout, deleteLayout, type LayoutAsk, type LayoutId, type LayoutMade } from '../src/domain/flat-layout.ts';

const project = (width = 20000, height = 20000, ground = false) => { const w = new World(); cmd.seedProject(w, 'Layouts'); const id = createFlatPlan(w, { name: 'City', width, height, ground }).result; return { w, id }; };
const square = (r: number, cx = 0, cy = 0) => [cx - r, cy - r, cx + r, cy - r, cx + r, cy + r, cx - r, cy + r];
const ask = (id: LayoutId, long: number, more: Partial<LayoutAsk> = {}): LayoutAsk => ({ id, numbers: layoutDefaults(id, long), main: 'road', wide: 'main', cover: 'park', steep: 0, seed: 1, ...more });
const km = (m: LayoutMade, wide?: boolean) => m.roads.filter((r) => wide === undefined || r.wide === wide).reduce((s, r) => s + lineLength(r.line), 0) / 1000;
const roadsOf = (w: World, id: string) => thingsOf(w, id).filter((t) => t.kind === 'road');

test('each layout lays roads inside the outline only, and the same asking gives the same roads', () => {
  const { w, id } = project();
  const outline = square(8000), place = { outline, centre: ringCentre(outline) }, g = layoutGround(w, id);
  assert.deepEqual(place.centre, [0, 0]);
  for (const L of LAYOUTS) {
    const made = layoutLines(g, place, ask(L.id, 16000));
    if (L.id === 'shore') { assert.equal(made.roads.length, 0); assert.match(made.note, /No sea, lake or river/); continue; }
    assert.ok(made.roads.length >= 8, `${L.id} lays roads`);
    for (const r of made.roads) for (let i = 0; i < r.line.length; i += 2) assert.ok(Math.abs(r.line[i]) <= 8001 && Math.abs(r.line[i + 1]) <= 8001, `${L.id} stays inside`);
    assert.deepEqual(layoutLines(g, place, ask(L.id, 16000)), made);
    assert.ok(made.roads.some((r) => r.wide) || L.id === 'sectors', `${L.id} has wide roads`);
  }
  // Drawn by lot where there is a lot: another seed, other old roads; a ruler grid has none.
  assert.notDeepEqual(layoutLines(g, place, ask('grown', 16000, { seed: 2 })), layoutLines(g, place, ask('grown', 16000)));
  assert.deepEqual(layoutLines(g, place, ask('sectors', 16000, { seed: 2 })), layoutLines(g, place, ask('sectors', 16000)));
});

test('a grid has its main roads as far apart as asked, straight from edge to edge; numbers start from real cities and fit a small outline', () => {
  const { w, id } = project();
  const outline = square(8100), g = layoutGround(w, id);
  assert.equal(layoutDefaults('grid', 16000).apart, 1600);
  assert.equal(layoutDefaults('grid', 50000).apart, 1600);
  assert.equal(layoutDefaults('grid', 4000).apart, 400);
  assert.equal(layoutDefaults('sectors', 16000).apart, 1900);
  const made = layoutLines(g, { outline, centre: [0, 0] }, ask('grid', 16000, { numbers: { apart: 1600, turn: 0, wideEvery: 4, across: 0, bends: 0 } }));
  const flat = made.roads.filter((r) => r.line.length === 4 && Math.abs(r.line[1] - r.line[3]) < 0.01);
  const ys = flat.map((r) => r.line[1]).sort((a, b) => a - b);
  assert.equal(ys.length, 11);
  for (let i = 1; i < ys.length; i++) assert.ok(Math.abs(ys[i] - ys[i - 1] - 1600) < 0.01);
  for (const r of flat) assert.ok(Math.abs(Math.abs(r.line[0]) - 8100) < 1 && Math.abs(Math.abs(r.line[2]) - 8100) < 1);
  assert.equal(made.roads.filter((r) => r.wide).length, 4);
  // As things: lines of the two kinds, bridging water, straight where they are; nothing else.
  const things = layoutThings(made, { main: 'street', wide: 'main', cover: 'park' });
  assert.ok(things.every((t) => t.kind === 'road' && t.props!.bridges === true && t.props!.straight === true));
  assert.deepEqual([...new Set(things.map((t) => t.props!.cls))].sort(), ['main', 'street']);
  // Turned, the grid is the same grid turned.
  const turned = layoutLines(g, { outline, centre: [0, 0] }, ask('grid', 16000, { numbers: { apart: 1600, turn: 30, wideEvery: 0, across: 0, bends: 0 } }));
  const a = turned.roads[0].line, ang = (Math.atan2(a[3] - a[1], a[2] - a[0]) * 180) / Math.PI;
  assert.ok([30, -150, 120, -60].some((x) => Math.abs(ang - x) < 0.01), String(ang));
  // A distance far too small for the outline does not flood the map with lines.
  const tiny = layoutLines(g, { outline, centre: [0, 0] }, ask('grid', 16000, { numbers: { apart: 1, turn: 0, wideEvery: 0, across: 0, bends: 0 } }));
  assert.ok(tiny.roads.length <= 320, String(tiny.roads.length));
});

test('rings and spokes: as many roads out as asked, rings round the centre, the outer one wide, a half ring', () => {
  const { w, id } = project();
  const outline = square(9000), g = layoutGround(w, id), n = { spokes: 6, more: 0, rings: 2, apart: 2000, half: 0, turn: 0, bends: 0 };
  const made = layoutLines(g, { outline, centre: [1000, -500] }, ask('rings', 18000, { numbers: n }));
  assert.equal(made.roads.length, 8);
  const rings = made.roads.filter((r) => Math.hypot(r.line[0] - r.line[r.line.length - 2], r.line[1] - r.line[r.line.length - 1]) < 1);
  assert.equal(rings.length, 2);
  const radii = rings.map((r) => Math.round(Math.hypot(r.line[0] - 1000, r.line[1] + 500))).sort((a, b) => a - b);
  assert.deepEqual(radii, [2000, 4480]);
  assert.deepEqual(rings.map((r) => r.wide).sort(), [false, true]);
  const half = layoutLines(g, { outline, centre: [1000, -500] }, ask('rings', 18000, { numbers: { ...n, half: 1 } }));
  const outer = half.roads.find((r) => r.wide)!;
  assert.ok(Math.abs(lineLength(outer.line) - Math.PI * 4480) < 60, String(lineLength(outer.line)));
  assert.equal(layoutLines(g, { outline, centre: [1000, -500] }, ask('rings', 18000, { numbers: { ...n, more: 1 } })).roads.length, 14);
});

test('fitted to the ground: roads stop at the sea and at a lake, cross a river, and main roads keep off steep ground', () => {
  const { w, id } = project(24000, 15000, true);
  applyRecipe(w, id, 'coast-south', 3, 120);
  const hs = heightsOf(w, id)!, sea = 0;
  addThings(w, id, [{ kind: 'lake', geom: square(900, -4000, 2000) }, { kind: 'river', props: { source: 30, mouth: 60 }, geom: [3000, 7000, 3200, 2000, 3000, -3000] }]);
  const outline = square(7000, 0, 0).map((v, i) => (i % 2 ? v * 0.95 : v * 1.5)), place = { outline, centre: ringCentre(outline) }, g = layoutGround(w, id);
  assert.equal(g.lakes.length, 1);
  assert.equal(g.rivers.length, 1);
  for (const L of LAYOUTS) {
    const made = layoutLines(g, place, ask(L.id, 21000));
    assert.ok(made.roads.length > 5, `${L.id} lays roads on a coast`);
    for (const r of made.roads) for (let i = 0; i < r.line.length; i += 2) {
      const x = r.line[i], y = r.line[i + 1];
      assert.ok(heightAt(hs, x, y) >= sea - 1.5, `${L.id}: not in the sea (${heightAt(hs, x, y)})`);
      assert.ok(!(Math.abs(x + 4000) < 880 && Math.abs(y - 2000) < 880), `${L.id}: not in the lake`);
    }
    for (const gr of made.greens) assert.ok(!pointInRing(g.rivers[0].ring, (gr[0] + gr[4]) / 2, (gr[1] + gr[5]) / 2));
  }
  // The river is crossed, not stopped at: a grid road runs on over it.
  const grid = layoutLines(g, place, ask('grid', 21000));
  assert.ok(grid.roads.some((r) => Math.min(r.line[0], r.line[r.line.length - 2]) < 2500 && Math.max(r.line[0], r.line[r.line.length - 2]) > 3700 && Math.abs(r.line[1] - r.line[r.line.length - 1]) < 1));
  // The shore layout follows the water: its first road lies a set way inland along the coast.
  const shore = layoutLines(g, place, ask('shore', 21000));
  assert.ok(shore.roads.some((r) => r.wide));
  // Steep ground: with a limit there are fewer main roads; the wide ones go on.
  const m = project(24000, 15000, true);
  applyRecipe(m.w, m.id, 'mountains', 5, 1500);
  const gm = layoutGround(m.w, m.id), anywhere = layoutLines(gm, place, ask('grid', 21000)), kept = layoutLines(gm, place, ask('grid', 21000, { steep: 6 }));
  assert.ok(km(kept, false) < km(anywhere, false) * 0.9, `${km(kept, false)} < ${km(anywhere, false)}`);
  assert.ok(Math.abs(km(kept, true) - km(anywhere, true)) < 0.01);
});

test('laid on the map in one step that undoes whole; ends join roads that are there; a part can take the place of what was there', () => {
  const { w, id } = project();
  // A road of the user's along the east edge of the outline to come, a little outside it.
  const [own] = addThings(w, id, [{ kind: 'road', props: { cls: 'main', straight: true }, geom: [8140, -9000, 8140, 9000] }]).result;
  const outline = square(8100), place = { outline, centre: [0, 0] as [number, number] };
  const r = layOut(w, id, place, ask('grid', 16000, { numbers: { apart: 1600, turn: 0, wideEvery: 0, across: 0, bends: 0 } }));
  assert.equal(r.result.roads, 22);
  assert.equal(roadsOf(w, id).length, 23);
  assert.ok(roadsOf(w, id).some((t) => t.id === own));
  // The grid's east ends stopped 40 m short of that road: they are joined to it.
  const flat = roadsOf(w, id).filter((t) => t.id !== own && Math.abs(t.geom[1] - t.geom[3]) < 0.01);
  assert.equal(flat.length, 11);
  for (const t of flat) assert.equal(Math.max(t.geom[0], t.geom[2]), 8140);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.deepEqual(roadsOf(w, id).map((t) => t.id), [own]);
  w.applyDiffs(r.diffs);
  assert.equal(roadsOf(w, id).length, 23);
  // A part given another layout, in place of the roads there: what lay inside the part is gone, the rest stays.
  const part = square(2400, 4000, 4000), before = roadsOf(w, id);
  const p = layOut(w, id, { outline: part, centre: [4000, 4000] }, ask('rings', 4800, { numbers: { spokes: 6, more: 0, rings: 1, apart: 1200, half: 0, turn: 0, bends: 0 } }), { replace: true });
  assert.ok(p.result.roads >= 7);
  const laid = new Set(p.result.ids);
  for (const t of roadsOf(w, id)) {
    if (laid.has(t.id)) continue;
    for (let i = 0; i + 2 < t.geom.length; i += 2) { const mx = (t.geom[i] + t.geom[i + 2]) / 2, my = (t.geom[i + 1] + t.geom[i + 3]) / 2; assert.ok(!(Math.abs(mx - 4000) < 2390 && Math.abs(my - 4000) < 2390), `an old road still runs inside the part: ${t.geom}`); }
  }
  // (The road outside the part is untouched; the grid roads that crossed it are cut in two.)
  assert.ok(roadsOf(w, id).some((t) => t.id === own));
  assert.ok(roadsOf(w, id).length > before.length);
  w.applyDiffs(invertDiffs(p.diffs));
  assert.deepEqual(roadsOf(w, id).map((t: Thing) => t.id).sort(), before.map((t) => t.id).sort());
  // The parts of a line outside a ring.
  assert.deepEqual(outsideRing([-10, 0, 10, 0], square(5), 1).map((l) => l.map((v) => Math.round(v))), [[-10, 0, -5, 0], [5, 0, 10, 0]]);
  assert.equal(nearestOnLine([8140, -9000, 8140, 9000], 8100, 0).d, 40);
  // Nothing fits: nothing is laid, and the reason is said.
  const none = layOut(w, id, { outline: square(8000), centre: [0, 0] }, ask('shore', 16000));
  assert.equal(none.diffs.length, 0);
  assert.match(none.result.note, /No sea, lake or river/);
});

test('a layout of your own is kept under a name, in the project, beside the kinds', () => {
  const { w, id } = project();
  void id;
  const a = ask('rings', 16000, { main: 'street', steep: 9, seed: 4 });
  const first = saveLayout(w, '  My  capital ', a).result;
  assert.deepEqual(myLayouts(w).map((m) => [m.id, m.name, m.ask.id, m.ask.main, m.ask.steep, m.ask.seed, m.ask.numbers.spokes]), [[first, 'My capital', 'rings', 'street', 9, 4, 8]]);
  // The same name again writes over it; another name is another layout.
  assert.equal(saveLayout(w, 'my capital', { ...a, numbers: { ...a.numbers, spokes: 12 } }).result, first);
  saveLayout(w, 'Harbour town', ask('shore', 8000));
  assert.deepEqual(myLayouts(w).map((m) => [m.name, m.ask.numbers.spokes ?? m.ask.numbers.follow]), [['My capital', 12], ['Harbour town', 5]]);
  assert.throws(() => saveLayout(w, '   ', a), /name/);
  // The kinds are as they were: a layout is not a kind of line.
  assert.equal(kindsOf(w).listed('road').length, 10);
  assert.equal(packOf(w, 'Mine').kinds.length, 0);
  const d = deleteLayout(w, first);
  assert.deepEqual(myLayouts(w).map((m) => m.name), ['Harbour town']);
  w.applyDiffs(invertDiffs(d.diffs));
  assert.equal(myLayouts(w).length, 2);
});
