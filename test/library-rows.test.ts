// (D7004, D7009) The Library's rows: the parts of the whole map's look, then everything by the user's groups, by kind or
// by the looks worn; what folds and how it is at first; a search the same in every order; only those in view drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MANY, ROW, answers, groupFold, libraryRows, seen, wornBy, type LibraryKind, type LibraryOrder, type LibraryRow, type LibrarySource, type LibraryThing } from '../src/ui/library-rows.ts';

const thing = (name: string, kind = 'country', more: Partial<LibraryThing> = {}): LibraryThing => ({ on: kind === 'line' ? 'feature' : kind === 'strike' ? 'disaster' : 'entity', id: `i${name}`, name, kind, ...more });
const look = (name: string, kind = 'country', more = {}) => ({ id: `l${name}`, name, kind, ...more });
const kind = (id: string, name: string, looks: ReturnType<typeof look>[], things: LibraryThing[]): LibraryKind => ({ id, name, words: (n) => `${n} ${name.toLowerCase()}`, looks, things });
const yuan = thing('Yuan'), horde = thing('Golden Horde', 'country', { note: 'a khanate' }), tibet = thing('Tibet'), dadu = thing('Dadu', 'city', { also: ['Khanbaliq'] }), road = thing('Silk Road', 'line');
const frontier = look('Frontier', 'country', { group: 'g1', note: 'claimed, not held' }), faint = look('Faint');
const source = (more: Partial<LibrarySource> = {}): LibrarySource => ({
  whole: [{ id: 'name', name: 'Names', note: '' }],
  kinds: [kind('country', 'Countries', [faint, frontier], [horde, tibet, yuan]), kind('city', 'Cities', [], [dadu]), kind('line', 'Lines', [], [road]), kind('change', 'Border changes', [], [])],
  groups: [], grouped: new Set(), worn: (t) => ({ looks: t === yuan ? ['lFaint'] : [], byHand: t === tibet }), ...more,
});
const groups = { groups: [{ id: 'g1', name: 'Khanates', note: '', depth: 0, things: [yuan, dadu], looks: [frontier] }, { id: 'g2', name: 'War', note: 'of the khans', depth: 1, things: [road], looks: [] }, { id: 'g3', name: 'Later', note: '', depth: 0, things: [], looks: [] }], grouped: new Set([yuan.id, dadu.id, road.id]) };
const shown = (src: LibrarySource, by: LibraryOrder, search = '', folded: string[] = []) => libraryRows(src, by, search, (key, first) => folded.includes(key) !== first).rows.map((r) => `${'depth' in r ? '  '.repeat(r.depth) : ''}${r.row}:${r.name}${'count' in r && r.count !== undefined ? ` ${r.count}` : ''}`);

test('by kind, before anything is unfolded: the whole map, then the kinds there are, the things folded', () => {
  assert.deepEqual(shown(source(), 'kinds'), ['head:The whole map', 'whole:Names', 'head:Countries 3', 'look:Faint', 'look:Frontier', '  head:3 countries', 'head:Cities 1', 'head:Lines 1']);
  assert.deepEqual(shown(source(), 'kinds', '', ['lib:whole', 'lib:city', 'lib:country']), ['head:The whole map', 'head:Countries 3', 'look:Faint', 'look:Frontier', '  head:3 countries', '    thing:Golden Horde', '    thing:Tibet', '    thing:Yuan', 'head:Cities 1', '  thing:Dadu', 'head:Lines 1']);
});
test('by looks: each with who wears it, what is set by hand, what is as the whole map', () => {
  assert.deepEqual(shown(source(), 'looks', '', ['lib:whole', 'lib:worn:lFaint', 'lib:hand:country']).slice(1), ['head:Countries 3', 'look:Faint', '    thing:Yuan', 'look:Frontier', '  head:Set by hand 1', '    thing:Tibet', '  head:As the whole map 1', 'head:Cities 1', '  head:As the whole map 1', 'head:Lines 1', '  head:As the whole map 1']);
});
test('by groups: folded until opened (D7010); a group in another under it, moved in; what is in none last', () => {
  assert.deepEqual(shown(source(groups), 'groups', '', ['lib:whole', 'lib:loose']).slice(1), ['group:Khanates 4', 'group:Later 0', 'head:In no group 3']);
  assert.deepEqual(shown(source(groups), 'groups', '', ['lib:whole', groupFold('g1')]).slice(1), ['group:Khanates 4', '  look:Frontier', '  thing:Yuan', '  thing:Dadu', '  group:War 1', 'group:Later 0', 'head:In no group 3', '  look:Faint', '  thing:Golden Horde', '  thing:Tibet']);
  assert.deepEqual(shown(source(groups), 'groups', '', ['lib:whole', 'lib:loose', groupFold('g1'), groupFold('g2')]).slice(5, 7), ['  group:War 1', '    thing:Silk Road']);
});
test('(D7010) a row knows the group whose list it stands in, a folded one what it hides, a heading what is under it', () => {
  const at = (folds: string[]) => libraryRows(source(groups), 'groups', '', (key, first) => ['lib:whole', ...folds].includes(key) !== first).rows.slice(1);
  const into = (rows: LibraryRow[]) => rows.map((r) => ('into' in r ? r.into : '-')), names = (list?: LibraryThing[]) => list?.map((t) => t.name).join() ?? '-', away = (rows: LibraryRow[]) => rows.map((r) => names(r.row === 'group' ? r.away : r.row === 'head' ? r.all : undefined));
  assert.deepEqual(into(at([groupFold('g1'), groupFold('g2')])), ['-', 'g1', 'g1', 'g1', '-', 'g2', '-', '', '', '', '']);
  assert.deepEqual(away(at(['lib:loose'])), ['Yuan,Dadu,Silk Road', '-', 'Golden Horde,Tibet']);
  assert.deepEqual(away(at([]).filter((r) => r.row === 'head')), ['Golden Horde,Tibet'], 'open or folded');
  assert.deepEqual(at([])[1], { row: 'group', id: 'g3', name: 'Later', depth: 0, open: false, count: 0, note: '' }, 'nothing in it: nothing to fold');
});
test('a group with much in it shows it under its kinds', () => {
  const many = Array.from({ length: MANY }, (_, i) => thing(`C${i}`, 'city')), rows = shown(source({ groups: [{ id: 'g', name: 'Many', note: '', depth: 0, things: [yuan, ...many], looks: [] }], grouped: new Set([yuan.id, ...many.map((t) => t.id)]) }), 'groups', '', ['lib:whole', groupFold('g'), 'lib:g:country', 'lib:loose']);
  assert.deepEqual(shown(source({ kinds: [kind('country', 'Countries', Array.from({ length: MANY + 1 }, (_, i) => look(`L${i}`)), [yuan])], groups: groups.groups.slice(2) }), 'groups', '', ['lib:whole']).slice(1), ['group:Later 0', `head:In no group ${MANY + 2}`, `  head:Looks ${MANY + 1}`, '  thing:Yuan']);
  assert.deepEqual(rows.slice(1), [`group:Many ${MANY + 1}`, '  head:Countries 1', '    thing:Yuan', `  head:Cities ${MANY}`, 'head:In no group 5']);
});
test('a search finds names, former names and notes, the same in every order', () => {
  const src = source(groups), kha = shown(src, 'groups', 'KHAN');
  assert.deepEqual(kha, ['head:Groups 2', 'group:Khanates 4', 'group:War 1', 'head:Countries 1', 'thing:Golden Horde', 'head:Cities 1', 'thing:Dadu']);
  for (const by of ['kinds', 'looks'] as const) assert.deepEqual(shown(src, by, 'KHAN'), kha);
  assert.deepEqual(libraryRows(src, 'kinds', 'khan', () => false).found.map((t) => t.name), ['Golden Horde', 'Dadu']);
  assert.deepEqual(shown(src, 'looks', 'held claimed'), ['head:Looks 1', 'look:Frontier']);
  assert.deepEqual(shown(src, 'kinds', 'xyz'), ['words:Nothing is called that.']);
  assert.deepEqual([answers('', 'a'), answers('a b', 'xa', undefined, 'b'), answers('a c', 'ab')], [true, true, false]);
});
test('who wears a look, in words', () => {
  assert.deepEqual([[], ['event'], ['event', 'event', 'shot'], ['event', 'project']].map((x) => wornBy(x.map((on) => ({ on })), 'change', 'changes')), ['not used', '1 change', '2 changes, 1 shot', '1 change, the whole map']);
  assert.deepEqual([['event', 'project'], ['project'], ['shot', 'project']].map((x) => wornBy(x.map((on) => ({ on })), 'change', 'changes', true)), ['1 change', 'whole map', '1 shot']);
});
test('only the rows in view are drawn, however many there are', () => {
  assert.deepEqual(seen(500, 0, 10 * ROW), [0, 14]);
  assert.deepEqual(seen(500, 100 * ROW, 10 * ROW), [96, 114]);
  assert.deepEqual(seen(5, 0, 600), [0, 5]);
});
