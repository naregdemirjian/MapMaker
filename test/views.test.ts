// (D682) Saved views: a place on a map, a date, a room and its layers kept in the project under a name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { find } from '../src/domain/find.ts';
import { showLayers } from '../src/domain/map-ops.ts';
import { touchedBy } from '../src/domain/diary.ts';
import { keepView, removeView, savedView, savedViews, type SavedView } from '../src/domain/views.ts';
import { gregorian } from '../src/core-time/index.ts';
import { invertDiffs, type RowDiff } from '../src/world-model/schema.ts';

const day = (year: number) => gregorian.fromCivil({ year, month: 12, day: 6 });
function made() {
  const w = new World(), space = cmd.seedProject(w, 'Kiev').result.spaceId;
  const view = (id: string, name: string, at: number, more: Partial<SavedView> = {}): SavedView => ({ id, name, made: at, space, t: day(1240), branch: 'main', camera: { projection: 'equirectangular', lon: 30.5, lat: 50.4, zoom: 3, rotation: 0 }, size: [1250, 678], page: 'history', ...more });
  return { w, space, view };
}

test('A view is kept as it was looked at, the last saved first; it is renamed and saved anew in place', () => {
  const { w, view } = made();
  const layers = Object.fromEntries(w.rows('layer').map((l) => [l.id, false]));
  assert.equal(keepView(w, view('a', ' Kiev falls ', 1, { layers, seen: 'terrain', years: [1200, 1300], chosen: { kind: 'event', id: 'x' }, globe: { pos: [1, 2, 3] } })).label, 'Save the view “Kiev falls”');
  keepView(w, view('b', 'Mohi', 2, { shot: 's', frame: 12, chapter: 'c' }));
  assert.deepEqual(savedViews(w).map((v) => v.name), ['Mohi', 'Kiev falls']);
  const a = savedView(w, 'a')!;
  assert.deepEqual([a.t, a.camera.lon, a.size, a.seen, a.years, a.chosen, a.layers, a.globe, a.shot], [day(1240), 30.5, [1250, 678], 'terrain', [1200, 1300], { kind: 'event', id: 'x' }, layers, { pos: [1, 2, 3] }, undefined]);
  assert.deepEqual([savedView(w, 'b')!.shot, savedView(w, 'b')!.frame, savedView(w, 'b')!.chapter], ['s', 12, 'c']);
  // (The same list again while nothing of it changed.)
  assert.equal(savedViews(w), savedViews(w));
  assert.equal(keepView(w, { ...a, name: 'The fall of Kiev' }).label, 'Rename the view “Kiev falls” to “The fall of Kiev”');
  assert.equal(keepView(w, { ...savedView(w, 'a')!, page: 'timeline' }).label, 'Save the view “The fall of Kiev” anew');
  assert.deepEqual(savedViews(w).map((v) => [v.name, v.page]), [['Mohi', 'history'], ['The fall of Kiev', 'timeline']]);
  assert.throws(() => keepView(w, view('c', '  ', 3)), /needs a name/);
  assert.equal(removeView(w, 'a').label, 'Delete the view “The fall of Kiev”');
  assert.deepEqual(savedViews(w).map((v) => v.id), ['b']);
  assert.throws(() => removeView(w, 'a'), /no longer there/);
});

test('Undo takes a view back; one whose map is gone is not offered; what makes no sense is left out', () => {
  const { w, view } = made();
  const undo = (d: readonly RowDiff[]) => w.applyDiffs(invertDiffs([...d]));
  const one = keepView(w, view('a', 'Kiev', 1));
  undo(one.diffs); assert.equal(savedViews(w).length, 0);
  keepView(w, view('a', 'Kiev', 1)); const gone = removeView(w, 'a'); undo(gone.diffs); assert.equal(savedViews(w)[0].name, 'Kiev');
  keepView(w, view('b', 'Elsewhere', 2, { space: 'no such map' }));
  assert.deepEqual(savedViews(w).map((v) => v.id), ['a']);
  cmd.run(w, 'x', (tx) => { tx.insert('meta', { key: 'view:bad', value: '{"name":"Bad"}' }); tx.insert('meta', { key: 'view:worse', value: 'nonsense' }); });
  assert.deepEqual(savedViews(w).map((v) => v.id), ['a']);
});

test('Layers are shown and hidden as in a view in one step; the diary counts a saved view as work on maps; Find finds it', () => {
  const { w, space, view } = made();
  const layer = w.rows('layer').find((l) => l.space_id === space)!, r = showLayers(w, { [layer.id]: !layer.visible }, 'Show the layers as in “Kiev”');
  assert.equal(r.label, 'Show the layers as in “Kiev”'); assert.equal(!!w.get('layer', layer.id)!.visible, !layer.visible);
  const kept = keepView(w, view('a', 'Kiev falls', 1)), t = touchedBy(kept.diffs, (table, id) => w.get(table, id));
  assert.deepEqual([t.touches.length, t.works], [0, 'm']);
  const on = { world: w, engine: new Engine(w), events: [], land: null };
  assert.deepEqual(find(on, { words: 'kiev f' }).map((f) => [f.kind, f.as, f.name]), [['view', 'view', 'Kiev falls']]);
  assert.deepEqual(find(on, { kind: 'view' }).map((f) => f.id), ['a']);
  assert.equal(find(on, { kind: 'view', status: 'unsaid' }).length, 0);
  assert.equal(find({ ...on, when: { from: day(1230), to: day(1250) } }, { kind: 'view', when: '1230 to 1250' }).length, 1);
  assert.equal(find({ ...on, when: { from: day(1250), to: day(1260) } }, { kind: 'view', when: '1250 to 1260' }).length, 0);
});
