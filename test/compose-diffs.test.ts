// A drag of a number saved as one step (D483): the changes of a gesture made one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeDiffs, invertDiffs, type RowDiff, type LayerRow } from '../src/world-model/schema.ts';
import { World } from '../src/world-model/world.ts';

const layer = (width: number, name = 'Political'): LayerRow => ({ id: 'L1', space_id: 'S1', kind: 'partition', name, sort_order: 0, visible: 1, style: JSON.stringify({ borderWidth: width }), export_pass: 'political' });
const step = (a: number, b: number): RowDiff => ({ table: 'layer', before: layer(a), after: layer(b) });

test('the steps of a drag become one change: the row as it was before the first, as it is after the last', () => {
  const one = composeDiffs([step(1, 1.25), step(1.25, 1.5), step(1.5, 1.75)]);
  assert.deepEqual(one, [step(1, 1.75)]);
  // Undone, it is the row as it was before the drag.
  assert.deepEqual(invertDiffs(one), [step(1.75, 1)]);
});

test('a row back where it began is left out; rows stay in the order they were first changed', () => {
  assert.deepEqual(composeDiffs([step(1, 1.25), step(1.25, 1)]), []);
  const other = (a: string, b: string): RowDiff => ({ table: 'entity_group', before: { id: 'G1', name: a, color: '#000', sort_order: 0, created_seq: 1, style: '{}', parent_id: '', notes: '' }, after: { id: 'G1', name: b, color: '#000', sort_order: 0, created_seq: 1, style: '{}', parent_id: '', notes: '' } });
  const both = composeDiffs([step(1, 2), other('a', 'b'), step(2, 3), other('b', 'c')]);
  assert.deepEqual(both.map((d) => d.table), ['layer', 'entity_group']);
  assert.deepEqual(both, [step(1, 3), other('a', 'c')]);
});

test('where a row is made or taken away along the way, the changes are kept as they came', () => {
  const made: RowDiff = { table: 'layer', before: null, after: layer(1) };
  const gone: RowDiff = { table: 'layer', before: layer(1.5), after: null };
  const list = [made, step(1, 1.5), gone];
  assert.deepEqual(composeDiffs(list), list);
});

test('applied to a world, the one change leaves it as the steps did; undone, as before them', () => {
  const steps = [step(1, 1.25), step(1.25, 1.5), step(1.5, 2)];
  const a = new World(), b = new World();
  a.applyDiffs([{ table: 'layer', before: null, after: layer(1) }]);
  b.applyDiffs([{ table: 'layer', before: null, after: layer(1) }]);
  for (const d of steps) a.applyDiffs([d]);
  const one = composeDiffs(steps);
  b.applyDiffs(one);
  assert.deepEqual(b.get('layer', 'L1'), a.get('layer', 'L1'));
  b.applyDiffs(invertDiffs(one));
  assert.deepEqual(JSON.parse(b.get('layer', 'L1')!.style).borderWidth, 1);
});
