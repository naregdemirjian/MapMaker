// (D7009) Anything chosen with anything: a sea beside two cities and a country, one change to them all.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import type { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { changeStyles } from '../src/domain/look-commands.ts';
import { changeName, nameShown, showNames } from '../src/domain/name-looks.ts';
import { bearerOf, giveWorn } from '../src/domain/thing-looks.ts';
import { givenEffect } from '../src/render-engine/effects-catalogue.ts';
import { choiceOf, chosenThings, manyOf, toggled, type Chosen } from '../src/ui/choose-things.ts';
import { carried, differ, kindsOf, madeAlike, manyWords, readMany, sharedPaths, type Many } from '../src/ui/look-carry.ts';
import { sharedTabs } from '../src/ui/looks-parts.ts';

const e = null as unknown as Engine;
function made(): World {
  const w = new World(), row = (table: 'entity' | 'layer' | 'feature', after: Record<string, unknown>) => w.applyDiffs([{ table, before: null, after: after as never }]);
  row('layer', { id: 'land', space_id: 's', kind: 'partition', name: 'Countries', sort_order: 0, visible: 1, style: '{}', export_pass: 'x' });
  row('layer', { id: 'seas', space_id: 's', kind: 'area', name: 'Seas', sort_order: 1, visible: 1, style: '{"color":"#101010"}', export_pass: 'x' });
  row('layer', { id: 'roads', space_id: 's', kind: 'line', name: 'Roads', sort_order: 1, visible: 1, style: '{"showName":false}', export_pass: 'x' });
  const ent = (id: string, type_id: string, color: string) => row('entity', { id, type_id, name: id, color, group_id: '', sort_order: 0, style: '{}', notes: '' });
  ent('k', 'polity', '#aa1111'); ent('c', 'settlement', '#22bb22'); ent('p', 'character', '#3333cc');
  const f = (id: string, layer_id: string, style: object) => row('feature', { id, layer_id, entity_id: '', name: id, style: JSON.stringify(style), notes: '', group_id: '', created_seq: 0 });
  f('sea', 'seas', { width: 3 }); f('road', 'roads', {});
  return w;
}
const ALL = ['k', 'c', 'p', 'sea', 'road'];
const from = (first: string): Many => ({ table: ['sea', 'road'].includes(first) ? 'feature' : 'entity', ids: [first, ...ALL.filter((x) => x !== first)], layerId: 'land' });
const styleIn = (w: World, id: string) => JSON.parse((w.get('entity', id) ?? w.get('feature', id))!.style);
const colourOf = (w: World, id: string) => w.get('entity', id)?.color ?? styleIn(w, id).color;

test('A choice of both kinds of rows: added, taken out, put back to one kind', () => {
  const none: Chosen = { selection: null, multi: null, also: null };
  const two = choiceOf([{ on: 'entity', id: 'c' }, { on: 'entity', id: 'k' }]), three = toggled(two, { on: 'feature', id: 'sea' });
  assert.deepEqual([three.selection, three.multi, three.also], [{ kind: 'feature', id: 'sea' }, null, { kind: 'entity', ids: ['c', 'k'] }]);
  assert.deepEqual(chosenThings(three).map((t) => t.id), ['sea', 'c', 'k']);
  assert.deepEqual(manyOf({ ...three, layerId: 'land' }, made())!.ids, ['sea', 'c', 'k']);
  const four = toggled(three, { on: 'entity', id: 'p' });
  assert.deepEqual([four.selection, four.multi!.ids, four.also!.ids], [{ kind: 'entity', id: 'p' }, ['c', 'k', 'p'], ['sea']]);
  // (The one shown taken out: another is; the last of the other kind out: as any choice of one kind.)
  const back = toggled(four, { on: 'feature', id: 'sea' });
  assert.deepEqual([back.selection, back.multi!.ids, back.also], [{ kind: 'entity', id: 'p' }, ['c', 'k', 'p'], null]);
  assert.equal(toggled(four, { on: 'entity', id: 'p' }).selection!.id, 'sea');
  assert.equal(manyOf({ ...toggled(none, { on: 'entity', id: 'c' }), layerId: '' }, made()), null);
});

test('What they are in words, and the parts they share', () => {
  const w = made(), kinds = kindsOf(w, from('c'));
  assert.equal(manyWords(kinds.slice(0, 1).concat(kinds[3])), '1 city, 1 area');
  assert.deepEqual(sharedTabs(kinds as string[]).map((t) => t.name), ['Colour', 'Effects', 'Name']);
});

/** As the panel changes a colour: a city's dot is drawn in it from then on. */
const colourIn = (x: World, id: string) => { const r = cmd.setEntityColor(x, id, '#123456'); return id === 'c' ? { ...r, diffs: [...r.diffs, ...cmd.setCityLook(x, id, { colored: true }).diffs] } : r; };
for (const first of ['c', 'k', 'sea', 'road']) test(`One change goes to all, begun on ${first}: colour, an effect, a letter setting, the name hidden and shown; undone`, () => {
  const w = made(), m = from(first), feature = m.table === 'feature', dump = () => JSON.stringify([...w.all('entity'), ...w.all('feature')].sort((a, b) => (a.id < b.id ? -1 : 1))), before = dump();
  const undo: Array<ReturnType<typeof carried>['diffs']> = [], go = (fn: (x: World) => cmd.CommandResult<any>, name: string) => { const r = carried(w, e, fn, m, { name }); undo.unshift(r.diffs); return r; };
  const r = go((x) => (feature ? cmd.updateFeature(x, first, { style: { color: '#123456' } as never }) : colourIn(x, first)), 'Colour');
  assert.equal(r.label, `${manyWords(kindsOf(w, m))}: Colour`);
  for (const id of ALL) assert.equal(colourOf(w, id), '#123456', id);
  if (first !== 'c') assert.equal(styleIn(w, 'c').cityLook.colored, true, 'a city in its colour shows it');
  assert.equal(styleIn(w, 'sea').width, 3, 'the rest of each stays');
  assert.ok(!differ(readMany(w, m), feature ? ['style', 'color'] : ['color']));

  go((x) => (first === 'k' ? changeStyles(x, { table: 'entity', ids: ['k'] }, 'Outer glow', (s) => ({ ...s, look: givenEffect(null, 'outer-glow', '#123456') })) : giveWorn(x, bearerOf(x, { kind: m.table, id: first })!, 'outer-glow', 'Outer glow')), 'Outer glow');
  const fx = (id: string) => (['sea', 'road'].includes(id) ? styleIn(w, id).effects : styleIn(w, id).look?.effects) ?? [];
  for (const id of ALL) assert.deepEqual(fx(id).map((f: any) => f.kind), ['outer-glow'], id);

  go((x) => changeName(x, { table: m.table, ids: [first] }, 'Colour', (l) => ({ ...l, color: '#fedcba' })), 'Letters');
  for (const id of ALL) assert.equal(styleIn(w, id).label.color, '#fedcba', id);
  assert.ok(!differ(readMany(w, m), ['style', 'label', 'color']));

  const shown = (id: string) => nameShown(w, { table: ['sea', 'road'].includes(id) ? 'feature' : 'entity', ids: [id] });
  go((x) => showNames(x, { table: m.table, ids: [first] }, true), 'Name');
  go((x) => showNames(x, { table: m.table, ids: [first] }, false), 'Name');
  for (const id of ALL) assert.equal(shown(id), false, `${id}: hidden`);
  go((x) => showNames(x, { table: m.table, ids: [first] }, true), 'Name');
  for (const id of ALL) assert.equal(shown(id), true, `${id}: shown`);

  for (const d of undo) w.applyDiffs(invertDiffs(d));
  assert.equal(dump(), before);
});

for (const first of ['c', 'sea']) test(`They differ, and are made alike, as ${first} has it: a part whole and one setting`, () => {
  const w = made(), m = from(first);
  if (first === 'sea') cmd.updateFeature(w, 'sea', { style: { color: '#0000ff' } as never }); else cmd.setEntityColor(w, 'c', '#0000ff');
  if (first === 'c') changeStyles(w, { table: 'entity', ids: ['c'] }, '', (s) => ({ ...s, cityLook: { colored: true } }) as never);
  giveWorn(w, bearerOf(w, { kind: m.table, id: first })!, 'shadow', 'Drop shadow');
  changeName(w, { table: m.table, ids: [first] }, '', (l) => ({ ...l, italic: true }) as never);
  for (const part of ['colour', 'effects', 'name']) {
    const paths = sharedPaths(m.table, part);
    assert.ok(paths.some((p) => differ(readMany(w, m), p)), `${part}: they differ`);
    madeAlike(w, m, paths, part);
    // (Letters: of a country, a city and a sea what is not said is not the same; what the first says is.)
    const now = part === 'name' ? [['style', 'label', 'italic'], ['style', 'label', 'hidden']] : paths;
    assert.ok(!now.some((p) => differ(readMany(w, m), p)), `${part}: alike`);
  }
  assert.equal(colourOf(w, first === 'c' ? 'sea' : 'c'), '#0000ff');
  assert.equal(styleIn(w, 'road').effects[0].kind, 'shadow');
  assert.equal(styleIn(w, 'p').look.effects[0].kind, 'shadow');
  assert.equal(styleIn(w, 'road').label.italic, true);
});

test('Things of both tables deleted together: one step, and undone', () => {
  const w = made(), before = [w.all('entity').length, w.all('feature').length], r = cmd.deleteThings(w, ['c'], ['sea', 'road']);
  assert.deepEqual([w.all('entity').length, w.all('feature').length], [2, 0]);
  assert.equal(r.label, 'Delete 3 items');
  w.applyDiffs(invertDiffs(r.diffs));
  assert.deepEqual([w.all('entity').length, w.all('feature').length], before);
});
