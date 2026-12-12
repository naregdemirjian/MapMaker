// The close-up (D416): what a kind says lies beside and on its lines, worked out the same every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, flatOf, setFlat, addThings, thingsOf, CLOSE_VERSION } from '../src/domain/flat.ts';
import { kindsOf, changeKind, addKind, type RoadClass } from '../src/domain/flat-kinds.ts';
import { closeUpOf, laneLines, closePlaces, closeSpots, roofOf, roofOfKind, edgeSpots } from '../src/domain/flat-close.ts';

test('a kind says what its close-up is: pavements and lanes for roads only, trees and lamps for any line', () => {
  const w = new World();
  cmd.seedProject(w, 'P');
  const k = (id: string) => kindsOf(w).get('road', id);
  assert.deepEqual(closeUpOf(k('main')), { pave: 4, lanes: 4, trees: 0, lamps: 0 });
  assert.deepEqual(closeUpOf(k('road')), { pave: 3, lanes: 2, trees: 0, lamps: 0 });
  assert.deepEqual(closeUpOf(k('street')), { pave: 2, lanes: 0, trees: 0, lamps: 0 });
  for (const id of ['lane', 'track', 'path', 'rail', 'wall', 'hedge', 'trees']) assert.equal(closeUpOf(k(id)), null, id);
  // Changed once in the kind; none is a choice; one lane marks nothing; a path may have trees but no pavement.
  changeKind(w, 'road', 'street', { treesEvery: 9, lampsEvery: 30 } as Partial<RoadClass>);
  assert.deepEqual(closeUpOf(k('street')), { pave: 2, lanes: 0, trees: 9, lamps: 30 });
  changeKind(w, 'road', 'road', { pave: 0, lanes: 1 } as Partial<RoadClass>);
  assert.equal(closeUpOf(k('road')), null);
  changeKind(w, 'road', 'path', { pave: 3, lanes: 2, treesEvery: 12 } as Partial<RoadClass>);
  assert.deepEqual(closeUpOf(k('path')), { pave: 0, lanes: 0, trees: 12, lamps: 0 });
  // A kind of the user's own carries what it was copied from, and its own numbers.
  const mine = addKind(w, 'road', 'Avenue', { from: 'main' }).result;
  changeKind(w, 'road', mine, { pave: 6, lanes: 6, treesEvery: 8 } as Partial<RoadClass>);
  assert.deepEqual(closeUpOf(k(mine)), { pave: 6, lanes: 6, trees: 8, lamps: 0 });
});

test('lane lines, trees and lamps lie where the numbers say, the same every time', () => {
  assert.deepEqual(laneLines(8, 2), [{ off: 0, dashed: true }]);
  assert.deepEqual(laneLines(12, 4), [{ off: -3, dashed: true }, { off: 0, dashed: false }, { off: 3, dashed: true }]);
  assert.deepEqual(laneLines(9, 3), [{ off: -1.5, dashed: true }, { off: 1.5, dashed: true }]);
  assert.deepEqual(laneLines(8, 1), []);
  const cu = { pave: 3, lanes: 2, trees: 10, lamps: 25 };
  assert.deepEqual(closePlaces(8, cu), { treeOff: 5.5, treeR: 1.8, lampOff: 4.6 });
  assert.deepEqual(closePlaces(3, { pave: 0, lanes: 0, trees: 10, lamps: 0 }), { treeOff: 3.5, treeR: 2, lampOff: 2.3 });
  const s = closeSpots([0, 0, 100, 0], 8, cu);
  assert.equal(s.trees.length, 40);
  for (let i = 0; i < 10; i++) assert.deepEqual(s.trees.slice(i * 4, i * 4 + 4), [5 + i * 10, 5.5, 5 + i * 10, -5.5]);
  assert.deepEqual(s.lamps, [12.5, 4.6, 37.5, -4.6, 62.5, 4.6, 87.5, -4.6]);
  assert.deepEqual(closeSpots([0, 0, 100, 0], 8, cu), s);
  // Round a corner the count goes on along the line; no trees, no lamps: nothing.
  const bent = closeSpots([0, 0, 50, 0, 50, 50], 8, { pave: 0, lanes: 0, trees: 20, lamps: 0 });
  assert.deepEqual(bent.trees, [10, 6, 10, -6, 30, 6, 30, -6, 50, 6, 50, -6, 44, 20, 56, 20, 44, 40, 56, 40]);
  assert.deepEqual(closeSpots([0, 0, 100, 0], 8, { pave: 3, lanes: 2, trees: 0, lamps: 0 }), { trees: [], lamps: [] });
  assert.deepEqual(closeSpots([5, 5], 8, cu), { trees: [], lamps: [] });
});

test('a new map shows the close-up; a kept one does not until it is ticked; the tick is one step', () => {
  const w = new World();
  cmd.seedProject(w, 'P');
  const id = createFlatPlan(w, { name: 'Town', width: 2000, height: 2000 }).result;
  assert.equal(flatOf(w.get('map_space', id))!.close, CLOSE_VERSION);
  // A map kept before the close-up: its settings do not say, so none; and a number that is no version is none.
  const sp = w.get('map_space', id)!, settings = JSON.parse(sp.settings);
  delete settings.flat.close;
  assert.equal(flatOf({ ...sp, settings: JSON.stringify(settings) })!.close, 0);
  settings.flat.close = -3;
  assert.equal(flatOf({ ...sp, settings: JSON.stringify(settings) })!.close, 0);
  const off = setFlat(w, id, { close: 0 }, 'Hide the close-up');
  assert.equal(flatOf(w.get('map_space', id))!.close, 0);
  w.applyDiffs(invertDiffs(off.diffs));
  assert.equal(flatOf(w.get('map_space', id))!.close, CLOSE_VERSION);
  // Nothing is added to the map by it: a street is one thing whatever its kind's close-up says.
  addThings(w, id, [{ kind: 'road', props: { cls: 'main' }, geom: [0, 0, 500, 0] }], 'A street');
  changeKind(w, 'road', 'main', { treesEvery: 8, lampsEvery: 30 } as Partial<RoadClass>);
  assert.equal(thingsOf(w, id).length, 1);
});

test('the close-up of buildings and land (D417): roofs worked out from a footprint, trees round an edge', () => {
  const rect = [0, 0, 10, 0, 10, 6, 0, 6];
  // A ridge along the length: one line through the middle, a slope at either side (the northern one lit).
  const ridge = roofOf(rect, 'ridge')!;
  assert.deepEqual(ridge.lines, [0, 3, 10, 3]);
  assert.equal(ridge.light.length, 1); assert.equal(ridge.dark.length, 1);
  assert.ok(ridge.light[0].includes(6) && !ridge.dark[0].includes(6), 'the slope to the north is the lit one');
  // Across: the other way, whichever corner the outline starts at.
  assert.deepEqual(roofOf(rect, 'across')!.lines, [5, 0, 5, 6]);
  assert.deepEqual(roofOf([10, 0, 10, 6, 0, 6, 0, 0], 'ridge')!.lines.slice().sort((p, q) => p - q), [0, 3, 3, 10]);
  // Along the front: beside the outline's first side, however deep the house is behind it.
  assert.deepEqual(roofOf([0, 0, 6, 0, 6, 20, 0, 20], 'front')!.lines, [0, 10, 6, 10]);
  assert.deepEqual(roofOf([0, 0, 6, 0, 6, 20, 0, 20], 'ridge')!.lines, [3, 0, 3, 20]);
  // Hipped: the ridge shorter by half the width at either end, a line to each corner; a square comes to a point.
  const hip = roofOf(rect, 'hip')!;
  assert.deepEqual(hip.lines.slice(-4), [3, 3, 7, 3]);
  assert.equal(hip.lines.length, 20); assert.equal(hip.light.length + hip.dark.length, 4);
  assert.equal(roofOf([0, 0, 8, 0, 8, 8, 0, 8], 'hip')!.lines.length, 16, 'a pyramid has no ridge');
  // No ridge for a footprint of other than four corners; a flat roof's edge for any, inside the outline.
  const ell = [0, 0, 10, 0, 10, 4, 4, 4, 4, 10, 0, 10];
  assert.equal(roofOf(ell, 'ridge'), null); assert.equal(roofOf(ell, 'hip'), null);
  const flat = roofOf(ell, 'flat')!;
  assert.equal(flat.lines.length, 24); assert.equal(flat.light.length, 1, 'the roof inside its edge is drawn a little lighter');
  for (let i = 0; i < flat.lines.length; i += 2) assert.ok(flat.lines[i] > 0.5 && flat.lines[i] < 9.5 && flat.lines[i + 1] > 0.5 && flat.lines[i + 1] < 9.5);
  assert.deepEqual(flat.lines.slice(0, 2).map((v) => Math.round(v * 10) / 10), [0.7, 0.7]);
  assert.deepEqual(roofOf(ell.slice().reverse().flatMap((_, i, a) => (i % 2 ? [] : [a[i + 1], a[i]])), 'flat')!.lines.length, 24, 'turned the other way round too');
  assert.equal(roofOfKind('ridge'), 'ridge'); assert.equal(roofOfKind(''), null); assert.equal(roofOfKind('dome'), null);

  // Trees round an edge: every 10 m along a square of 40 m, 3 m inside it, whichever way the outline runs.
  const sq = [0, 0, 40, 0, 40, 40, 0, 40];
  const spots = edgeSpots(sq, 10, 3);
  assert.equal(spots.length, 32);
  assert.deepEqual(spots.slice(0, 4), [5, 3, 15, 3]);
  for (let i = 0; i < spots.length; i += 2) assert.ok(spots[i] >= 3 && spots[i] <= 37 && spots[i + 1] >= 3 && spots[i + 1] <= 37);
  const back = edgeSpots([0, 40, 40, 40, 40, 0, 0, 0], 10, 3);
  for (let i = 0; i < back.length; i += 2) assert.ok(back[i + 1] >= 3 && back[i + 1] <= 37);
  assert.deepEqual(edgeSpots(sq, 0, 3), []);

  // The kinds: a house has a ridge to start with and the user can take it away; land has neither until it is said.
  const w = new World(); cmd.seedProject(w, 'P');
  assert.equal(kindsOf(w).get('building', 'house').roof, 'front');
  assert.equal(kindsOf(w).get('building', 'warehouse').roof, 'flat');
  assert.equal(kindsOf(w).get('building', 'castle').roof, undefined);
  w.applyDiffs(changeKind(w, 'building', 'house', { roof: '' }).diffs);
  assert.equal(roofOfKind(kindsOf(w).get('building', 'house').roof), null);
  assert.equal(kindsOf(w).get('area', 'park').hedge, undefined);
  w.applyDiffs(changeKind(w, 'area', 'park', { hedge: 1.5, edgeTrees: 12 }).diffs);
  assert.equal(kindsOf(w).get('area', 'park').hedge, 1.5); assert.equal(kindsOf(w).get('area', 'park').edgeTrees, 12);
});
