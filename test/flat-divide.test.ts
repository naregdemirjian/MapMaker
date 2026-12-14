// Divide (D404): an area cut into lots, or cut along a line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, thingsOf, thingById, updateThing } from '../src/domain/flat.ts';
import { pointInRing, ringArea } from '../src/domain/flat-things.ts';
import { lotsOf, cutRing, divideOnMap, cutOnMap, type LotsAsk } from '../src/domain/flat-divide.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Divide'); const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000 }).result; return { w, id }; };
const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
const sum = (rings: number[][]) => rings.reduce((s, g) => s + ringArea(g), 0);
const ask: LotsAsk = { wide: 10, deep: 30, back: true, unequal: 1, ends: false, turn: null };

test('lots: two rows back to back fill a block; equal when asked, unequal by lot; the lots together are the area', () => {
  const out = rect(-100, -30, 100, 30), made = lotsOf(out, ask, 1);
  assert.equal(made.lots.length, 40);
  assert.ok(Math.abs(sum(made.lots) - 12000) < 1, 'the lots together are the block');
  for (const g of made.lots) assert.ok(Math.abs(ringArea(g) - 300) < 0.5);
  // The lines between: 19 across each row, and the one at the backs.
  assert.equal(made.lines.length, 39);
  assert.ok(made.lines.some((l) => Math.abs(Math.hypot(l[2] - l[0], l[3] - l[1]) - 200) < 0.1), 'the line at the backs runs the block\'s length');
  assert.equal(made.usual, 300);
  // Unequal: other widths, the same block; another seed, another draw; the same seed, the same.
  const un = lotsOf(out, { ...ask, unequal: 6 }, 1), sizes = un.lots.map(ringArea).sort((a, b) => a - b);
  assert.ok(Math.abs(sum(un.lots) - 12000) < 1);
  assert.ok(sizes[sizes.length - 1] / sizes[0] > 1.8);
  assert.deepEqual(lotsOf(out, { ...ask, unequal: 6 }, 1), un);
  assert.notDeepEqual(lotsOf(out, { ...ask, unequal: 6 }, 2).lots, un.lots);
});

test('lots: rows so deep leave the inside whole; lots across the short ends; turned; an odd outline stays inside itself', () => {
  const out = rect(-100, -50, 100, 50);
  const deep = lotsOf(out, { ...ask, back: false, deep: 25 }, 1);
  // 2 × 20 lots of 10 × 25, and the inside (200 × 50).
  assert.equal(deep.lots.length, 41);
  assert.ok(deep.lots.some((g) => Math.abs(ringArea(g) - 10000) < 1));
  assert.ok(Math.abs(sum(deep.lots) - 20000) < 1);
  const ends = lotsOf(out, { ...ask, back: true, deep: 25, ends: true }, 1);
  // The ends: 2 × 10 lots across the 100 m; the sides between them: 2 × 15 lots along the 150 m.
  assert.equal(ends.lots.length, 50);
  assert.ok(Math.abs(sum(ends.lots) - 20000) < 1);
  // Turned across: the rows run north and south.
  const across = lotsOf(out, { ...ask, turn: 0 }, 1);
  assert.equal(across.lots.length, 20);
  assert.ok(Math.abs(sum(across.lots) - 20000) < 1);
  // An odd outline: every lot's corners in or on it, and the lots together are the area.
  const odd = [-120, -40, 60, -70, 140, 10, 40, 80, -100, 50], made = lotsOf(odd, { ...ask, unequal: 3 }, 4);
  assert.ok(made.lots.length > 20);
  assert.ok(Math.abs(sum(made.lots) - ringArea(odd)) < 2);
  for (const l of made.lines) assert.ok(pointInRing(odd, (l[0] + l[2]) / 2, (l[1] + l[3]) / 2), 'the lines between lie inside');
  assert.deepEqual(lotsOf([0, 0, 1, 0, 1, 1], ask, 1), { lots: [], lines: [], usual: 0 });
});

test('cut along a line: across, bent, twice through, not through', () => {
  const sq = rect(0, 0, 100, 100);
  const two = cutRing(sq, [-10, 40, 110, 40]);
  assert.deepEqual(two.map(ringArea).sort((a, b) => a - b), [4000, 6000]);
  // A bent line: its corner is a corner of both parts.
  const bent = cutRing(sq, [50, -10, 50, 50, 110, 50]);
  assert.equal(bent.length, 2);
  assert.deepEqual(bent.map(ringArea).sort((a, b) => a - b), [2500, 7500]);
  for (const g of bent) assert.ok(g.some((_, i) => i % 2 === 0 && g[i] === 50 && g[i + 1] === 50));
  // A line that only enters, one that passes beside, one that ends inside: nothing is cut.
  assert.equal(cutRing(sq, [-10, 50, 50, 50]).length, 1);
  assert.equal(cutRing(sq, [-10, -10, 110, -10]).length, 1);
  assert.equal(cutRing(sq, [20, 20, 80, 80]).length, 1);
  // A line that begins inside and leaves, comes back in and out again: cut once, by its second passage.
  assert.equal(cutRing(sq, [50, 50, 50, 120, 80, 120, 80, -20]).length, 2);
  // Through a hollow shape twice: three parts; their sizes together are the shape.
  const u = [0, 0, 100, 0, 100, 100, 70, 100, 70, 30, 30, 30, 30, 100, 0, 100], parts = cutRing(u, [-10, 60, 110, 60]);
  assert.equal(parts.length, 3);
  assert.ok(Math.abs(sum(parts) - ringArea(u)) < 0.01);
  // Two lines' worth in one: a zigzag through a square three times makes four parts.
  const zig = cutRing(sq, [-10, 20, 110, 20, 110, 50, -10, 50, -10, 80, 110, 80]);
  assert.equal(zig.length, 4);
  assert.ok(Math.abs(sum(zig) - 10000) < 0.01);
});

test('on the map: a block into lots of a cover, with lines; an area of the map into lots of its own cover; one undo', () => {
  const { w, id } = project();
  const before = thingsOf(w, id).length, made = lotsOf(rect(-100, -30, 100, 30), ask, 1);
  const r = divideOnMap(w, id, made, { areas: true, cover: 'garden', lines: true, line: 'hedge' });
  assert.equal(r.label, 'Divide into 40 lots');
  assert.equal(r.result.length, 79);
  const things = thingsOf(w, id);
  assert.equal(things.filter((t) => t.kind === 'area' && t.props.cover === 'garden').length, 40);
  assert.equal(things.filter((t) => t.kind === 'road' && t.props.cls === 'hedge').length, 39);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, id).length, before);
  assert.equal(divideOnMap(w, id, made, { areas: false, cover: 'garden', lines: true, line: 'wall' }).label, 'Divide with 39 lines');
  assert.throws(() => divideOnMap(w, id, made, { areas: false, cover: 'garden', lines: false, line: 'wall' }), /Nothing would be made/);
  // A field of the map, named: its lots are fields too, the field itself is gone; undo brings it back whole.
  const [field] = addThings(w, id, [{ kind: 'area', name: 'Long Acre', props: { cover: 'field' }, geom: rect(200, 200, 400, 300) }]).result;
  const n = thingsOf(w, id).length, d = divideOnMap(w, id, lotsOf(rect(200, 200, 400, 300), { ...ask, wide: 50 }, 1), { areas: true, cover: 'garden', lines: false, line: 'hedge', of: field });
  assert.equal(thingById(w, field), undefined);
  assert.equal(thingsOf(w, id).length, n - 1 + 8);
  assert.ok(d.result.every((x) => thingById(w, x)!.props.cover === 'field'));
  w.applyDiffs(invertDiffs(d.diffs));
  assert.equal(thingById(w, field)!.name, 'Long Acre');
  assert.equal(thingsOf(w, id).length, n);
  // A locked area is not divided.
  updateThing(w, field, { props: { locked: true } });
  assert.throws(() => divideOnMap(w, id, lotsOf(rect(200, 200, 400, 300), ask, 1), { areas: true, cover: 'garden', lines: false, line: 'hedge', of: field }), /locked/);
});

test('on the map: a line cuts every area it crosses from edge to edge, and no other; locked stays; one undo', () => {
  const { w, id } = project();
  const [park, wood, far, locked, lake] = addThings(w, id, [
    { kind: 'area', name: 'The Park', props: { cover: 'park' }, geom: rect(0, 0, 100, 100) },
    { kind: 'area', props: { cover: 'wood' }, geom: rect(150, 0, 250, 100) },
    { kind: 'area', props: { cover: 'wood' }, geom: rect(0, 300, 100, 400) },
    { kind: 'area', props: { cover: 'field', locked: true }, geom: rect(300, 0, 400, 100) },
    { kind: 'lake', props: {}, geom: rect(450, 0, 550, 100) },
  ]).result;
  const n = thingsOf(w, id).length, r = cutOnMap(w, id, [-20, 30, 600, 30]);
  assert.deepEqual(r.result, { cut: 2, parts: 4 });
  assert.equal(r.label, 'Cut 2 areas into 4');
  assert.equal(thingsOf(w, id).length, n + 2);
  // The greater part keeps the name; the new part is of the same cover, unnamed.
  assert.equal(thingById(w, park)!.name, 'The Park');
  assert.equal(ringArea(thingById(w, park)!.geom), 7000);
  const parks = thingsOf(w, id).filter((t) => t.props.cover === 'park');
  assert.deepEqual(parks.map((t) => [t.name, ringArea(t.geom)]).sort((a, b) => Number(a[1]) - Number(b[1])), [['', 3000], ['The Park', 7000]]);
  assert.equal(ringArea(thingById(w, wood)!.geom), 7000);
  assert.equal(ringArea(thingById(w, far)!.geom), 10000);
  assert.equal(ringArea(thingById(w, locked)!.geom), 10000);
  assert.equal(ringArea(thingById(w, lake)!.geom), 10000);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, id).length, n);
  assert.equal(ringArea(thingById(w, park)!.geom), 10000);
  // Only what may be cut; a line that crosses nothing says so.
  assert.deepEqual(cutOnMap(w, id, [-20, 30, 600, 30], (t) => t.id === wood).result, { cut: 1, parts: 2 });
  assert.throws(() => cutOnMap(w, id, [-20, -30, 600, -30]), /cuts nothing/);
});
