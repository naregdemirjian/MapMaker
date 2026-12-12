// Find (D411): asked by rule; what is found changed together; questions kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, thingById, thingCount, eachThing, changeLayer, flatOf, type NewThing, type Thing } from '../src/domain/flat.ts';
import { changeThings, lockThings } from '../src/domain/flat-stamps.ts';
import { fillTemplate, fillArea, fillOnMap, fillsOf, fillThings } from '../src/domain/flat-fill.ts';
import { findThings, questionFrom, ruleCount, keptQuestions, keepQuestion, dropQuestion, type Question } from '../src/domain/flat-find.ts';

const box = (cx: number, cy: number, w: number, d: number) => [cx - w / 2, cy - d / 2, cx + w / 2, cy - d / 2, cx + w / 2, cy + d / 2, cx - w / 2, cy + d / 2];
const all = (w: World, id: string) => { const list: Thing[] = []; eachThing(w, id, (t) => list.push(t)); return list; };
function town() {
  const w = new World(); cmd.seedProject(w, 'Find');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  const things: NewThing[] = [
    { kind: 'road', props: { cls: 'rail' }, geom: [-1000, 0, 1000, 0] },
    { kind: 'road', props: { cls: 'street' }, geom: [-1000, 200, 1000, 200] },
    { kind: 'road', props: { cls: 'lane' }, geom: [0, 200, 0, 260] },
    { kind: 'area', props: { cover: 'park' }, geom: box(600, 500, 400, 300), name: 'Old Park' },
    { kind: 'lake', props: {}, geom: box(-700, -500, 200, 100) },
  ];
  // Forty houses along the street, every fourth a hall of 30 m; ten by the railway; three in the park.
  for (let i = 0; i < 40; i++) things.push({ kind: 'building', props: i % 4 === 0 ? { cls: 'hall', height: 30, built: 1900 + i } : { cls: 'house', built: 1950 + i }, geom: box(-780 + i * 40, 230, i % 4 === 0 ? 30 : 12, 20) });
  for (let i = 0; i < 10; i++) things.push({ kind: 'building', props: { cls: 'house' }, geom: box(-400 + i * 80, 25, 14, 14) });
  for (let i = 0; i < 3; i++) things.push({ kind: 'building', props: { cls: 'house', floors: 2 }, geom: box(500 + i * 90, 500, 10, 10), name: `Pavilion ${i + 1}` });
  addThings(w, id, things, 'A town');
  return { w, id };
}
const n = (w: World, id: string, q: Question) => findThings(w, id, q).length;

test('asked by rule: sort, kind, size, height, year, inside, near, locked, name; every rule given must hold', () => {
  const { w, id } = town();
  assert.equal(n(w, id, { what: 'any' }), thingCount(w, id));
  assert.deepEqual([n(w, id, { what: 'building' }), n(w, id, { what: 'road' }), n(w, id, { what: 'area' }), n(w, id, { what: 'lake' }), n(w, id, { what: 'river' })], [53, 3, 1, 1, 0]);
  assert.deepEqual([n(w, id, { what: 'building', kind: 'hall' }), n(w, id, { what: 'building', kind: 'house' }), n(w, id, { what: 'road', kind: 'rail' }), n(w, id, { what: 'area', kind: 'park' }), n(w, id, { what: 'area', kind: 'sand' })], [10, 43, 1, 1, 0]);
  // Size: a building's ground, a line's length; what has no size is not found by it.
  assert.deepEqual([n(w, id, { what: 'building', sizeMin: 500 }), n(w, id, { what: 'building', sizeMax: 150 }), n(w, id, { what: 'road', sizeMin: 100 }), n(w, id, { what: 'road', sizeMax: 100 }), n(w, id, { what: 'any', sizeMin: 19000 })], [10, 3, 2, 1, 2]);
  // Height: its own, its kind's, or three metres a floor.
  assert.deepEqual([n(w, id, { what: 'building', highMin: 25 }), n(w, id, { what: 'building', highMin: 6, highMax: 6 })], [10, 3]);
  // Years: built before, built from; what has no year is not found by them.
  assert.deepEqual([n(w, id, { what: 'building', builtBefore: 1920 }), n(w, id, { what: 'building', builtFrom: 1980 }), n(w, id, { what: 'any', builtFrom: 1900, builtBefore: 1950 })], [5, 8, 10]);
  // Inside an outline; within so far of a kind (not of itself).
  assert.equal(n(w, id, { what: 'building', inside: [box(600, 500, 400, 300)] }), 3);
  assert.deepEqual([n(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } }), n(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 10 } }), n(w, id, { what: 'road', near: { what: 'road', within: 5 } }), n(w, id, { what: 'building', near: { what: 'area', kind: 'park', within: 1 } })], [10, 0, 2, 3]);
  // Name; locked; several rules together.
  assert.deepEqual([n(w, id, { what: 'any', name: 'pavilion' }), n(w, id, { what: 'any', name: 'OLD' })], [3, 1]);
  lockThings(w, findThings(w, id, { what: 'building', kind: 'hall' }), true);
  assert.deepEqual([n(w, id, { what: 'building', locked: true }), n(w, id, { what: 'any', locked: false }), n(w, id, { what: 'building', kind: 'hall', highMin: 25, builtBefore: 1920, locked: true, near: { what: 'road', kind: 'street', within: 40 } })], [10, thingCount(w, id) - 10, 5]);
  // What is on a hidden layer is not found.
  const f = flatOf(w.get('map_space', id))!, roads = f.layers.find((l) => l.group === 'roads')!;
  changeLayer(w, id, roads.id, { hidden: true });
  assert.deepEqual([n(w, id, { what: 'road' }), n(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } })], [0, 0]);
});

test('made by a fill or by hand; changed together in one step: kind, height, years; the locked stay; a fill lets go of what was changed', () => {
  const { w, id } = town();
  const out = [1200, -900, 1700, -900, 1700, -600, 1200, -600], r = fillTemplate('rows').recipe, made = fillArea(out, r, 1);
  fillOnMap(w, id, made, 'row houses', undefined, { template: 'rows', outline: out, inset: 0, recipe: r, seed: 1 });
  const fill = fillsOf(w, id)[0], filled = made.streets.length + made.buildings.length;
  assert.deepEqual([n(w, id, { what: 'any', made: 'fill' }), n(w, id, { what: 'any', made: fill.id }), n(w, id, { what: 'any', made: 'hand' }), n(w, id, { what: 'building', made: 'hand' }), n(w, id, { what: 'any', made: 'fl_nothing' })], [filled, filled, 58, 53, 0]);
  // The houses by the railway become halls of 12 m built in 1875: one step.
  const ids = findThings(w, id, { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } });
  const step = changeThings(w, ids, { cls: 'hall', height: 12, built: 1875 });
  assert.deepEqual([step.result, step.label], [10, 'Change 10 things']);
  assert.deepEqual([n(w, id, { what: 'building', kind: 'hall' }), n(w, id, { what: 'building', highMin: 12, highMax: 12 }), n(w, id, { what: 'building', builtBefore: 1880 })], [20, 10, 10]);
  w.applyDiffs(invertDiffs(step.diffs));
  assert.deepEqual([n(w, id, { what: 'building', kind: 'hall' }), n(w, id, { what: 'building', builtBefore: 1880 })], [10, 0]);
  // A setting taken away; what is locked stays as it is; all locked: said so.
  const halls = findThings(w, id, { what: 'building', kind: 'hall' });
  lockThings(w, halls.slice(0, 4), true);
  assert.equal(changeThings(w, halls, { height: null, built: null }).result, 6);
  assert.deepEqual([n(w, id, { what: 'building', highMin: 25 }), n(w, id, { what: 'building', kind: 'hall', builtBefore: 2100 })], [4, 4]);
  assert.throws(() => changeThings(w, halls.slice(0, 4), { height: 5 }), /locked/);
  // Packed things (a fill's) change too; changed by hand, the fill no longer counts them its own.
  const some = fillThings(w, id, fill).filter((t) => t.kind === 'building').slice(0, 25).map((t) => t.id);
  changeThings(w, some, { cls: 'hall' });
  assert.deepEqual([n(w, id, { what: 'building', made: fill.id }), fillThings(w, id, fill).length, n(w, id, { what: 'building', kind: 'hall', inside: [out] })], [made.buildings.length - 25, filled - 25, 25]);
  assert.ok(all(w, id).filter((t) => t.kind === 'building' && t.props.cls === 'hall').every((t) => !('fill' in t.props)));
  assert.equal(thingById(w, some[0])?.props.cls, 'hall');
});

test('a question kept: under a name, on its map, its count following the map; written over, let go; checked when read', () => {
  const { w, id } = town();
  const q: Question = { what: 'building', near: { what: 'road', kind: 'rail', within: 30 } };
  const kept = keepQuestion(w, id, '  Houses by   the rail ', q);
  assert.equal(kept.label, 'Keep the question Houses by the rail');
  assert.deepEqual(keptQuestions(w, id).map((k) => [k.name, k.q, findThings(w, id, k.q).length]), [['Houses by the rail', q, 10]]);
  // The map changes: the count follows.
  addThings(w, id, [{ kind: 'building', props: { cls: 'house' }, geom: box(900, -20, 10, 10) }]);
  assert.equal(findThings(w, id, keptQuestions(w, id)[0].q).length, 11);
  // A second; the same name again writes over; one let go; undo brings it back.
  keepQuestion(w, id, 'Tall', { what: 'building', highMin: 25 });
  keepQuestion(w, id, 'houses BY the rail', { ...q, near: { ...q.near!, within: 10 } });
  assert.deepEqual(keptQuestions(w, id).map((k) => [k.name, findThings(w, id, k.q).length]), [['houses BY the rail', 0], ['Tall', 10]]);
  const gone = dropQuestion(w, id, keptQuestions(w, id)[1].id);
  assert.equal(keptQuestions(w, id).length, 1);
  w.applyDiffs(invertDiffs(gone.diffs));
  assert.equal(keptQuestions(w, id).length, 2);
  assert.throws(() => keepQuestion(w, id, '  ', q), /name/);
  assert.throws(() => dropQuestion(w, id, 'nothing'), /not kept/);
  // Kept questions are neither ground nor fills; another map has none.
  assert.equal(fillsOf(w, id).length, 0);
  const other = createFlatPlan(w, { name: 'Other', width: 1000, height: 1000 }).result;
  assert.equal(keptQuestions(w, other).length, 0);
  // Checked when read: what is no rule goes, numbers stay in range.
  assert.deepEqual(questionFrom({ what: 'dragon', kind: 'x', sizeMin: -5, steeper: 'a lot', inside: [[1, 2]], near: { what: 'any', within: 5 }, locked: 'yes', name: '  ' }), { what: 'any', sizeMin: 0 });
  assert.deepEqual(questionFrom({ what: 'road', kind: 'rail', near: { what: 'building', kind: 'hall', within: 12 }, locked: false, name: ' Mill ', made: 'hand' }), { what: 'road', kind: 'rail', near: { what: 'building', within: 12, kind: 'hall' }, made: 'hand', locked: false, name: 'Mill' });
  assert.deepEqual([ruleCount({ what: 'any' }), ruleCount({ what: 'building', kind: 'hall', highMin: 3 })], [0, 2]);
});
