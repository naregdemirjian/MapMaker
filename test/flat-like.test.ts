// "Like there" (D408): a place measured is a recipe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings } from '../src/domain/flat.ts';
import { FILL_TEMPLATES, fillTemplate, fillArea, type Recipe } from '../src/domain/flat-fill.ts';
import { likePlace, likeThere } from '../src/domain/flat-like.ts';

const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y1 === undefined ? y0 : y0, x1, y1, x0, y1];
const box = (cx: number, cy: number, w: number, d: number) => [cx - w / 2, cy - d / 2, cx + w / 2, cy - d / 2, cx + w / 2, cy + d / 2, cx - w / 2, cy + d / 2];
const within = (a: number, b: number, part: number, least = 0) => Math.abs(a - b) <= Math.max(least, Math.abs(b) * part);

test('each template, filled and measured back, gives its own numbers; filled like it, the place comes out alike', () => {
  const out = rect(-600, -450, 600, 450);
  for (const t of FILL_TEMPLATES) {
    const r = t.recipe, made = fillArea(out, r, 1);
    // (Measured over another recipe: nothing of the answer is in the question.)
    const base = t.id === 'rows' ? fillTemplate('lots').recipe : fillTemplate('rows').recipe;
    const like = likePlace(made.streets.map((s) => ({ geom: s.geom, cls: String(s.props!.cls) })), made.buildings.map((b) => ({ geom: b.geom, cls: String(b.props!.cls) })), out, base), m = like.recipe;
    assert.deepEqual(like.missing, [], t.id);
    assert.deepEqual([m.streets, m.buildings, m.street, m.kind], [true, true, r.street, r.kind], t.id);
    assert.ok(within(m.short, r.short, 0.08) && within(m.long, r.long, 0.08), `${t.id}: blocks ${m.short} × ${m.long} for ${r.short} × ${r.long}`);
    assert.ok(within(m.fronts, r.fronts, 0.1, 1.5), `${t.id}: fronts ${m.fronts} for ${r.fronts}`);
    assert.ok(within(m.width, r.width, 0.16) && within(m.depth, r.depth, 0.16), `${t.id}: houses ${m.width} × ${m.depth} for ${r.width} × ${r.depth}`);
    const wall = (s: string) => s === 'row' || s === 'court';
    assert.ok(m.stand === r.stand || (wall(m.stand) && wall(r.stand)), `${t.id}: stand ${m.stand} for ${r.stand}`);
    assert.ok(within(m.bent ?? 0, r.bent ?? 0, 0, 10), `${t.id}: bent ${m.bent} for ${r.bent}`);
    assert.ok(within(m.closes ?? 0, r.closes ?? 0, 0, 10), `${t.id}: dead ends ${m.closes} for ${r.closes}`);
    assert.ok(within(m.askew ?? 0, r.askew ?? 0, 0, 3), `${t.id}: off square ${m.askew} for ${r.askew}`);
    assert.ok(within(m.open, r.open, 0, 5), `${t.id}: open ${m.open} for ${r.open}`);
    assert.equal(m.ends, r.ends, `${t.id}: short ends`);
    if (r.stand === 'lot') assert.ok(within(m.gap, r.gap, 0, 1), `${t.id}: gap ${m.gap} for ${r.gap}`);
    if (r.stand === 'free') assert.ok(within(m.cover ?? 0, r.cover ?? 0, 0, 3), `${t.id}: built on ${m.cover} for ${r.cover}`);
    // What the eye sees: as many buildings, as much ground built on.
    const again = fillArea(out, m, 1);
    assert.ok(within(again.buildings.length, made.buildings.length, 0.15), `${t.id}: ${again.buildings.length} buildings for ${made.buildings.length}`);
    assert.ok(Math.abs(again.covered / again.area - made.covered / made.area) < 0.03, `${t.id}: built on ${(again.covered / again.area * 100).toFixed(1)} % for ${(made.covered / made.area * 100).toFixed(1)} %`);
  }
  assert.equal(likePlace(fillArea(out, fillTemplate('rows').recipe, 1).streets.map((s) => ({ geom: s.geom, cls: 'street' })), [], out, fillTemplate('lots').recipe).recipe.row, 0);
  assert.equal(fillTemplate('rows').recipe.row, 9);
});

test('a place made by hand: two lanes, cottages of my own kind along them; a field of barns; nothing', () => {
  const base = fillTemplate('rows').recipe;
  // Three lanes 44 m apart, 300 m long; cottages 9 × 6 m, 5 m between them, 5 m back from the lane's middle, on both sides.
  const lanes = [-44, 0, 44].map((y) => ({ geom: [-150, y, 150, y], cls: 'lane' })), cottages: Array<{ geom: number[]; cls: string }> = [];
  for (const y of [-44, 0, 44]) for (const side of [-1, 1]) for (let x = -140; x <= 140; x += 14) {
    if (x === 0 && y === 0) continue;
    cottages.push({ geom: box(x, y + side * 8, 9, 6), cls: cottages.length % 5 ? 'cottage' : 'house' });
  }
  const like = likePlace(lanes, cottages, rect(-160, -70, 160, 70), base), m = like.recipe;
  assert.deepEqual([like.streets, like.buildings], [3, cottages.length]);
  assert.deepEqual([m.short, m.long, m.street, m.kind, m.stand, m.fronts, m.width, m.depth, m.gap, m.bent, m.closes, m.askew], [44, 320, 'lane', 'cottage', 'lot', 10, 9, 6, 5, undefined, undefined, undefined]);
  assert.ok(m.open <= 2 && m.unequal === 1);
  assert.deepEqual(like.missing, []);
  // Filled like it: lanes 44 m apart, cottages along them, about as many to the hectare.
  const made = fillArea(rect(-300, -220, 300, 220), m, 1), perHa = (n: number, a: number) => n / (a / 10000);
  assert.ok(made.buildings.every((b) => b.props!.cls === 'cottage') && made.streets.every((s) => s.props!.cls === 'lane'));
  assert.ok(within(perHa(made.buildings.length, made.area), perHa(cottages.length, 320 * 132), 0.25), `${perHa(made.buildings.length, made.area).toFixed(1)} a hectare for ${perHa(cottages.length, 320 * 132).toFixed(1)}`);
  // One street only: the blocks are as big as the place, and it says so.
  const one = likePlace([lanes[1]], cottages.filter((c) => Math.abs(c.geom[1]) < 20), rect(-160, -30, 160, 30), base);
  assert.deepEqual([one.recipe.short, one.recipe.long, one.recipe.stand, one.recipe.width], [60, 320, 'lot', 9]);
  assert.match(one.missing.join(), /one street only/);
  // No streets: barns free in a field. The streets and the fronts stay as they were.
  const barns = [[-60, -30], [10, 25], [70, -40], [-20, 60], [90, 50]].map(([x, y], k) => ({ geom: box(x, y, k % 2 ? 30 : 12, k % 2 ? 12 : 30), cls: 'barn' }));
  const field = likePlace([], barns, rect(-120, -80, 120, 80), base), f = field.recipe;
  assert.deepEqual([f.streets, f.buildings, f.stand, f.kind, f.width, f.depth, f.cover, f.fronts, f.short], [false, true, 'free', 'barn', 30, 12, Math.round((5 * 360 / (240 * 160)) * 100), base.fronts, base.short]);
  assert.match(field.missing.join(), /streets \(none here\)/);
  // Nothing there: no buildings, no streets; the recipe's numbers are as they were.
  const none = likePlace([], [], rect(0, 0, 100, 100), base);
  assert.deepEqual([none.streets, none.buildings, none.recipe.width, none.recipe.buildings, none.recipe.streets], [0, 0, base.width, false, false]);
});

test('on the map: ways are measured, not railways, walls or hedges; what is hidden is left out', () => {
  const w = new World(); cmd.seedProject(w, 'Like');
  const id = createFlatPlan(w, { name: 'Village', width: 2000, height: 2000 }).result;
  const things = [
    { kind: 'road' as const, props: { cls: 'lane', straight: true }, geom: [-150, 0, 150, 0] },
    { kind: 'road' as const, props: { cls: 'lane', straight: true }, geom: [-150, 50, 150, 50] },
    { kind: 'road' as const, props: { cls: 'rail', straight: true }, geom: [-150, 25, 150, 25] },
    { kind: 'road' as const, props: { cls: 'hedge', straight: true }, geom: [-150, 12, 150, 12] },
    ...[-100, -60, -20, 20, 60, 100].flatMap((x) => [{ kind: 'building' as const, props: { cls: 'hut' }, geom: box(x, 9, 10, 8) }, { kind: 'building' as const, props: { cls: 'hut' }, geom: box(x, 41, 10, 8) }]),
  ];
  addThings(w, id, things, 'A village by hand');
  const base: Recipe = fillTemplate('rows').recipe, like = likeThere(w, id, rect(-150, -10, 150, 60), base);
  assert.deepEqual([like.streets, like.buildings, like.recipe.short, like.recipe.street, like.recipe.kind, like.recipe.stand, like.recipe.width, like.recipe.depth, like.recipe.gap, like.recipe.fronts], [2, 12, 50, 'lane', 'hut', 'lot', 10, 8, 30, 10]);
  assert.deepEqual([likeThere(w, id, rect(-150, -10, 150, 60), base, (t) => t.kind !== 'building').buildings, likeThere(w, id, rect(500, 500, 600, 600), base).streets], [0, 0]);
});
