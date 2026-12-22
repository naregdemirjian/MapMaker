// (D7010) What is meant, marked on the map while it is chosen: several things, all in a group, all that wear a look; away
// with the pointer in the Looks panel and from the first change of their looks on, back with the next choice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import type { AppStore } from '../src/ui/store.ts';
import * as cmd from '../src/domain/commands.ts';
import { moveToGroup, newGroup } from '../src/domain/group-commands.ts';
import { chosenMarks } from '../src/ui/look-marks.ts';

function made(): { w: World; s: AppStore; group: string } {
  const w = new World(), row = (table: 'entity' | 'layer' | 'feature', after: Record<string, unknown>) => w.applyDiffs([{ table, before: null, after: after as never }]);
  row('layer', { id: 'land', space_id: 's', kind: 'partition', name: 'Countries', sort_order: 0, visible: 1, style: '{}', export_pass: 'x' });
  row('layer', { id: 'roads', space_id: 's', kind: 'line', name: 'Roads', sort_order: 1, visible: 1, style: '{}', export_pass: 'x' });
  for (const [id, type_id] of [['k', 'polity'], ['q', 'polity'], ['c', 'settlement']]) row('entity', { id, type_id, name: id, color: '#aa1111', group_id: '', sort_order: 0, style: '{}', notes: '' });
  row('feature', { id: 'road', layer_id: 'roads', entity_id: '', name: 'road', style: '{}', notes: '', group_id: '', created_seq: 0 });
  const group = newGroup(w, 'Mine', [{ on: 'entity', id: 'k' }, { on: 'feature', id: 'road' }]).result;
  const s = { world: w, page: 'looks', pageNow(this: { page: string }) { return this.page; }, selection: null, multi: null, also: null, designAll: null, stageAlone: false, fxPreview: null, marksOff: null } as unknown as AppStore;
  return { w, s, group };
}
const two = { selection: { kind: 'entity', id: 'k' }, multi: { kind: 'entity', ids: ['k', 'c'] }, also: { kind: 'feature', ids: ['road'] } } as Partial<AppStore>;
const said = (s: AppStore) => { const m = chosenMarks(s); return m && [[...m.ids].sort().join(), m.on]; };

test('several chosen together are marked; one alone is not, nor anything off the Looks page', () => {
  const { s } = made();
  assert.equal(said(Object.assign(s, { selection: { kind: 'entity', id: 'k' } })), null);
  assert.deepEqual(said(Object.assign(s, two)), ['c,k,road', true]);
  assert.equal(said(Object.assign(s, { page: 'history' })), null);
});
test('everything in a group that is open is marked, and what is put in it', () => {
  const { w, s, group } = made();
  Object.assign(s, { selection: { kind: 'group', id: group }, multi: null, also: null });
  assert.deepEqual(said(s), ['k,road', true]);
  moveToGroup(w, [{ on: 'entity', id: 'c' }], group);
  assert.deepEqual(said(s), ['c,k,road', true]);
});
test('from the first change of their looks on they are away; what is no look, or taken back, leaves them; another choice brings them back', () => {
  const { w, s, group } = made();
  Object.assign(s, two);
  assert.deepEqual(said(s), ['c,k,road', true]);
  cmd.updateEntity(w, 'k', { name: 'Khanate' });
  moveToGroup(w, [{ on: 'entity', id: 'c' }], group);
  assert.equal(said(s)![1], true, 'a name and a group are no looks');
  const done = cmd.setEntityColor(w, 'c', '#22bb22');
  assert.equal(said(s)![1], false);
  w.applyDiffs(invertDiffs(done.diffs));
  assert.equal(said(s)![1], true, 'as they were when they were chosen');
  cmd.setEntityColor(w, 'c', '#22bb22');
  Object.assign(s, { multi: { kind: 'entity', ids: ['k', 'c', 'q'] } });
  assert.deepEqual(said(s), ['c,k,q,road', true]);
  Object.assign(s, two);
  assert.equal(said(s)![1], true, 'chosen again: as they are now');
});
test('alone on the stage, with an effect tried on them, none is marked', () => {
  const { s } = made();
  Object.assign(s, two, { stageAlone: true });
  assert.equal(said(s)![1], false);
  Object.assign(s, { stageAlone: false, fxPreview: { ids: ['k'] } });
  assert.equal(said(s)![1], false);
});
