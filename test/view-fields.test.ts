// How a map is seen is no step of Undo (D498): the flat map's Close-up, Heights and Tilted are kept with the map, apart
// from the project's steps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectRegistry } from '../src/server/projects.ts';
import { World } from '../src/world-model/world.ts';
import { viewOf, carryView, sameButView, onlyView, splitView } from '../src/world-model/view-fields.ts';
import { createFlatPlan, setFlat, setFlatView, flatOf } from '../src/domain/flat.ts';
import * as cmd from '../src/domain/commands.ts';

test('the view parts of a map\'s settings: read, carried, told apart (D498)', () => {
  const a = JSON.stringify({ widthKm: 5, flat: { width: 5000, heights: false, tilt: false, look: 'plain' } });
  const b = JSON.stringify({ widthKm: 5, flat: { width: 5000, heights: true, tilt: false, look: 'plain' } });
  const c = JSON.stringify({ flat: { look: 'plain', tilt: false, heights: false, width: 5000 }, widthKm: 5 });
  assert.notEqual(viewOf(a), viewOf(b));
  assert.equal(viewOf(a), viewOf(c));
  assert.ok(onlyView(a, b), 'only the heights differ');
  assert.ok(sameButView(a, c), 'another order is the same settings');
  assert.ok(!onlyView(a, c), 'no view changed');
  assert.equal(carryView(b, a), b, 'the view of b on the settings of a');
  assert.equal(carryView(a, a), a, 'nothing to carry: the same text');
  const d = JSON.stringify({ widthKm: 9, flat: { width: 9000, heights: false, tilt: false, look: 'old' } });
  assert.ok(!sameButView(a, d));
  assert.equal(viewOf(carryView(b, d)), viewOf(b));
  assert.ok(sameButView(carryView(b, d), d));
  // A map of another kind has no such view: nothing is taken from it.
  const planet = JSON.stringify({ terrain: 'earth' });
  assert.equal(carryView(planet, planet), planet);
  assert.equal(viewOf(carryView(planet, a)), viewOf(planet));
});

test('a command\'s changes split into the view and the step (D498)', () => {
  const row = (settings: object, name = 'City') => ({ id: 'sp1', name, settings: JSON.stringify(settings) });
  const s0 = { flat: { width: 5000, heights: false, tilt: false } };
  // Nothing of the view: untouched.
  const plain = [{ table: 'map_space', before: row(s0), after: row(s0, 'Town') }, { table: 'entity', before: null, after: { id: 'e1' } }];
  assert.deepEqual(splitView(plain), plain.map((diff) => ({ diff, view: false })));
  // The view alone: no step.
  const tick = [{ table: 'map_space', before: row(s0), after: row({ flat: { width: 5000, heights: true, tilt: false } }) }];
  assert.deepEqual(splitView(tick), [{ diff: tick[0], view: true }]);
  // Both at once (heights given and shown): the view in its turn, then the rest from there.
  const both = [{ table: 'entity', before: null, after: { id: 'e1' } }, { table: 'map_space', before: row(s0), after: row({ flat: { width: 7000, heights: true, tilt: false } }) }];
  const parts = splitView(both);
  assert.deepEqual(parts.map((p) => p.view), [false, true, false]);
  assert.deepEqual(JSON.parse((parts[1].diff.after as { settings: string }).settings), { flat: { width: 5000, heights: true, tilt: false } });
  assert.deepEqual(parts[2].diff.before, parts[1].diff.after);
  assert.deepEqual(parts[2].diff.after, both[1].after);
  // A map made and its view set in the same command: the view after the map is there.
  const made = [{ table: 'map_space', before: null, after: row(s0) }, { table: 'map_space', before: row(s0), after: row({ flat: { width: 5000, heights: false, tilt: true } }) }];
  assert.deepEqual(splitView(made).map((p) => p.view), [false, true]);
});

test('in a project: a view tick is no step, and Undo and Redo leave the view as it is (D498)', () => {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-view-'));
  try {
    const reg = new ProjectRegistry(root);
    const db = reg.get(reg.create('Views').id);
    const w = World.fromSnapshot(db.snapshot());
    const run = <T>(r: cmd.CommandResult<T>): T => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const id = run(createFlatPlan(w, { name: 'City', width: 4000, height: 3000 }));
    const flat = () => flatOf(World.fromSnapshot(db.snapshot()).get('map_space', id))!;
    run(setFlat(w, id, { look: 'old' }, 'The old look'));
    const head = db.journalState();
    assert.equal(head.undoLabel, 'The old look');
    // A tick: written, no step, the same head.
    run(setFlatView(w, id, { heights: true }, 'Show the heights'));
    assert.equal(flat().heights, true);
    assert.deepEqual(db.journalState(), head, 'no step was made');
    // Undo takes back the look, not the tick; what it gives back to the app has the heights still shown.
    const back = db.undo()!;
    assert.equal(back.label, 'The old look');
    w.applyDiffs(back.diffs);
    assert.equal(flat().look, 'topographic');
    assert.equal(flat().heights, true, 'the view stays');
    assert.equal(flatOf(w.get('map_space', id))!.heights, true, 'in the app too');
    // A tick after an undo leaves Redo.
    run(setFlatView(w, id, { tilt: true }, 'Tilt the map'));
    assert.equal(db.journalState().canRedo, true);
    const again = db.redo()!;
    w.applyDiffs(again.diffs);
    assert.equal(flat().look, 'old');
    assert.equal(flat().tilt, true);
    assert.equal(flat().heights, true);
    assert.equal(JSON.stringify(w.get('map_space', id)), JSON.stringify(World.fromSnapshot(db.snapshot()).get('map_space', id)), 'the app and the file agree');
    // A step that also changes a view: the view is kept, the rest is the step.
    run(setFlat(w, id, { look: 'plain', heights: false }, 'Plain, heights hidden'));
    assert.equal(db.journalState().undoLabel, 'Plain, heights hidden');
    w.applyDiffs(db.undo()!.diffs);
    assert.equal(flat().look, 'old');
    assert.equal(flat().heights, false, 'the view set by the step stays set');
    assert.equal(JSON.stringify(w.get('map_space', id)), JSON.stringify(World.fromSnapshot(db.snapshot()).get('map_space', id)));
    // A project just built opens with nothing to undo.
    assert.equal(db.journalState().canUndo, true);
    assert.equal(db.settleHistory().canUndo, false);
    assert.equal(db.journalState().canRedo, false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
