// The close-up (D416): what a kind says lies beside and on its lines, worked out the same every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, flatOf, setFlat, addThings, thingsOf, CLOSE_VERSION } from '../src/domain/flat.ts';
import { kindsOf, changeKind, addKind, type RoadClass } from '../src/domain/flat-kinds.ts';
import { closeUpOf, laneLines, closePlaces, closeSpots } from '../src/domain/flat-close.ts';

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
