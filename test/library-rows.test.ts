// (D7004) The Library's rows: the parts of the whole map's look and the looks of each kind under their headings, a
// search, and only those in view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROW, libraryRows, seen, wornBy } from '../src/ui/library-rows.ts';

const look = (name: string) => ({ id: `i${name}`, name, kind: 'change', value: null, used: 0 });
const whole = [{ id: 'name', name: 'Names', note: '3' }, { id: 'changes', name: 'Border changes', note: '7' }];
const kind = (names: string[]) => ({ id: 'change', name: 'Border changes', looks: names.map(look), worn: () => '7 changes', none: 'None yet.' });
const names = (r: ReturnType<typeof libraryRows>) => r.map((x) => `${x.row}:${x.name}`);

test('the rows of the Library, all and searched', () => {
  assert.deepEqual(names(libraryRows(whole, [kind(['Slow advance', 'Raid'])], '')), ['head:The whole map', 'whole:Names', 'whole:Border changes', 'head:Border changes', 'look:Slow advance', 'look:Raid']);
  assert.deepEqual(names(libraryRows(whole, [kind([])], '')).slice(-2), ['head:Border changes', 'words:None yet.']);
  assert.deepEqual(names(libraryRows(whole, [kind(['Slow advance', 'Raid'])], 'adv SLOW')), ['head:Border changes', 'look:Slow advance']);
  assert.deepEqual(names(libraryRows(whole, [kind(['Raid'])], 'xyz')), ['words:Nothing is called that.']);
  assert.deepEqual([[], ['event'], ['event', 'event', 'shot'], ['event', 'project']].map((x) => wornBy(x.map((on) => ({ on })), 'change', 'changes')), ['not used', '1 change', '2 changes, 1 shot', '1 change, the whole map']);
  assert.deepEqual([['event', 'project'], ['project'], ['shot', 'project']].map((x) => wornBy(x.map((on) => ({ on })), 'change', 'changes', true)), ['1 change', 'whole map', '1 shot']);
});
test('only the rows in view are drawn, however many there are', () => {
  assert.deepEqual(seen(500, 0, 10 * ROW), [0, 14]);
  assert.deepEqual(seen(500, 100 * ROW, 10 * ROW), [96, 114]);
  assert.deepEqual(seen(5, 0, 600), [0, 5]);
});
