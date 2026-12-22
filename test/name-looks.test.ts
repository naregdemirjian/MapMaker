// (D7008) The names of whatever has one: whose letters it is seen in, one way to change them, sizes that say what they
// are, looks with names worn by them, and what was set before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { changeName, nameOwn, nameSeen, nameShown, showNames, type NameAt } from '../src/domain/name-looks.ts';
import { PART_LOOKS, partOf, partSeen, partsFor, wornIn } from '../src/domain/part-looks.ts';
import { changeNamedLook, lookNamed, makeLook, wearLook, wearersOf, type Wearer } from '../src/domain/looks-store.ts';
import { setWorn, wornBy, wornFrom } from '../src/domain/thing-looks.ts';
import { firstEffect, type Effect } from '../src/render-engine/country-look.ts';

type Style = Record<string, any>;
function made(): World {
  const w = new World(), row = (table: 'entity' | 'entity_group' | 'layer' | 'feature', after: Record<string, unknown>) => w.applyDiffs([{ table, before: null, after: after as never }]);
  const ent = (id: string, type_id: string, style: Style = {}) => row('entity', { id, type_id, name: id, color: '#aa1111', group_id: '', sort_order: 0, style: JSON.stringify(style), notes: '' });
  ent('k', 'polity'); ent('c1', 'settlement'); ent('c2', 'settlement', { cityLook: { dotSize: 2, nameSize: 1.5 } }); ent('p', 'character');
  for (const k of ['area', 'line', 'point']) { row('layer', { id: `l-${k}`, space_id: 's', kind: k, name: k, sort_order: 1, visible: 1, style: '{}', export_pass: 'x' }); row('feature', { id: k, layer_id: `l-${k}`, entity_id: '', name: k, style: '{"showName":true}', notes: '', created_seq: 0 }); }
  return w;
}
const of = (table: 'entity' | 'feature' | 'layer', id: string): NameAt => ({ table, ids: [id] }), CITIES: NameAt = { table: 'cities', ids: [] }, PEOPLE: NameAt = { table: 'people', ids: [] };
const styleOf = (w: World, table: 'entity' | 'feature' | 'layer', id: string): Style => JSON.parse((w.get(table, id) as { style: string }).style);
const dump = (w: World) => JSON.stringify([w.all('entity'), w.all('feature'), w.all('layer'), w.all('meta')].map((l) => [...l].map((r) => JSON.stringify(r)).sort()));

test('each kind: what is not set is today\'s letters of it; set, shown, hidden, taken away, each step undone to the letter', () => {
  const want: Array<[NameAt, string, boolean]> = [[of('entity', 'c1'), 'Segoe UI', false], [of('entity', 'p'), 'Segoe UI', false], [of('feature', 'area'), 'Georgia', true], [of('feature', 'line'), 'Georgia', true], [of('feature', 'point'), 'Georgia', true], [of('layer', 'l-area'), 'Georgia', true], [CITIES, 'Segoe UI', false], [PEOPLE, 'Segoe UI', false]];
  for (const [t, font, italic] of want) {
    const w = made(), first = dump(w), seen = nameSeen(w, t), steps: any[] = [];
    if (t.table !== 'cities' && !(t.table === 'entity' && t.ids[0] === 'c1')) assert.equal(seen.font, font);
    assert.deepEqual([seen.italic, seen.sizeScale], [italic, 1]);
    const states = [first], step = (r: { diffs: any[] }) => { steps.push(r); states.push(dump(w)); };
    step(changeName(w, t, 'Name', (l) => ({ ...l, color: '#3355aa', letterSpacing: 0.3 })));
    assert.deepEqual([nameSeen(w, t).color, nameSeen(w, t).letterSpacing, nameSeen(w, t).font], ['#3355aa', 0.3, seen.font], t.table);
    if (t.table === 'layer' && t.ids[0] === 'l-area') assert.equal(nameSeen(w, of('feature', 'area')).color, '#3355aa', 'its layer\'s');
    if (t === CITIES) assert.equal(nameSeen(w, of('entity', 'c1')).color, '#3355aa');
    if (t === PEOPLE) assert.equal(nameSeen(w, of('entity', 'p')).color, '#3355aa');
    if (t.table !== 'layer') assert.equal(nameShown(w, t), true);
    step(showNames(w, t, false)); assert.equal(nameShown(w, t), false);
    step(showNames(w, t, true)); assert.equal(nameShown(w, t), true);
    step(changeName(w, t, 'Name', () => undefined, true));
    assert.deepEqual(nameOwn(w, t), {}); assert.deepEqual(nameSeen(w, t), seen);
    for (let i = steps.length - 1; i >= 0; i--) { assert.equal(dump(w), states[i + 1]); w.applyDiffs(invertDiffs(steps[i].diffs)); assert.equal(dump(w), states[i]); }
  }
});

test('one hidden with all of its kind can be shown alone', () => {
  const w = made();
  showNames(w, CITIES, false); showNames(w, PEOPLE, false);
  for (const id of ['c1', 'p']) { assert.equal(nameShown(w, of('entity', id)), false); showNames(w, of('entity', id), true); assert.equal(nameShown(w, of('entity', id)), true); }
  assert.equal(nameShown(w, of('entity', 'c2')), false);
});

test('a size is what it says: worn by all cities and by one, both the same; one set before is kept until it is moved', () => {
  const w = made(), size = (t: NameAt) => nameSeen(w, t).sizeScale;
  cmd.setCityStyle(w, { nameSize: 2, dotSize: 1.5 });
  assert.deepEqual([size(CITIES), size(of('entity', 'c1')), size(of('entity', 'c2'))], [2, 2, 3], 'as it is drawn');
  assert.equal(styleOf(w, 'entity', 'c2').cityLook.nameSize, 1.5);
  const id = makeLook(w, PART_LOOKS.city, 'Large', { parts: { name: { sizeScale: 2 }, dot: { dotScale: 2 } } }).result;
  wearLook(w, id, [{ on: 'cities', id: '' }, { on: 'entity', id: 'c2' }]);
  assert.deepEqual([size(CITIES), size(of('entity', 'c1')), size(of('entity', 'c2'))], [2, 2, 2]);
  assert.deepEqual([cmd.cityStyle(w).dotSize, styleOf(w, 'entity', 'c2').cityLook], [2, { dotScale: 2 }]);
  // All cities' style changed otherwise: their letters stay.
  cmd.setCityStyle(w, { fade: false }); assert.equal(size(CITIES), 2);
  changeName(w, of('entity', 'c2'), 'Name', () => undefined, true);
  assert.equal(size(of('entity', 'c2')), 2, 'as all cities');
});

test('a look of cities made before D7008: its sizes are read as they are now', () => {
  const v = PART_LOOKS.city.clean({ parts: { dot: { dot: 'ring', dotSize: 1.5 }, name: { nameSize: 2 } } });
  assert.deepEqual(v!.parts, { dot: { dot: 'ring', dotScale: 1.5 }, name: { sizeScale: 2 } });
});

test('a look "Seas": the letters alone, on one name, others, a layer and all people; what is by hand stays', () => {
  const w = made(), F = (id: string): Wearer => ({ on: 'feature', id });
  changeName(w, of('feature', 'area'), 'Name', () => ({ text: 'Middle Sea', color: '#3355aa', letterSpacing: 0.3, haloWidth: 0 }));
  w.applyDiffs(['b', 'c'].map((id) => ({ table: 'feature', before: null, after: { ...w.get('feature', 'area')!, id, name: id, style: '{"showName":true,"label":{"text":"Mine"}}' } }) as never));
  const id = makeLook(w, PART_LOOKS.area, 'Seas', { parts: { name: partSeen(w, F('area'), 'name') } }, F('area')).result;
  assert.equal(JSON.stringify(lookNamed(w, id)!.value).includes('Middle'), false, 'no text in a look');
  wearLook(w, id, [F('b'), { on: 'layer', id: 'l-area' }]);
  assert.deepEqual(styleOf(w, 'feature', 'b').label, { text: 'Mine', color: '#3355aa', letterSpacing: 0.3, haloWidth: 0 });
  assert.ok(partsFor(w, { on: 'layer', id: 'l-area' }).includes('name'));
  assert.equal(nameSeen(w, of('feature', 'c')).color, '#3355aa', 'one drawn later has its layer\'s');
  changeName(w, of('feature', 'b'), 'Name', (l) => ({ ...l, color: '#ffffff' }));
  assert.deepEqual(wornIn(w, F('b'), 'name')!.changed, ['name/color']);
  changeNamedLook(w, id, PART_LOOKS.area.over(lookNamed<any>(w, id)!.value, { 'name/color': '#0000ff', 'name/italic': true }));
  assert.deepEqual([styleOf(w, 'feature', 'area').label.color, styleOf(w, 'feature', 'b').label.color, styleOf(w, 'feature', 'b').label.italic, nameSeen(w, of('feature', 'c')).color], ['#0000ff', '#ffffff', true, '#0000ff']);
  assert.equal(wearersOf(w, id).length, 3);
  // People: one, and all.
  const p = makeLook(w, PART_LOOKS.person, 'Khans', { parts: { name: { italic: true, sizeScale: 1.5 } } }).result, before = dump(w), r = wearLook(w, p, [{ on: 'people', id: '' }, { on: 'entity', id: 'p' }]);
  assert.deepEqual([nameSeen(w, PEOPLE).sizeScale, partOf(w, { on: 'people', id: '' }, 'name'), wornIn(w, { on: 'people', id: '' }, 'name')!.look.name], [1.5, { italic: true, sizeScale: 1.5 }, 'Khans']);
  w.applyDiffs(invertDiffs(r.diffs)); assert.equal(dump(w), before);
});

test('effects of a name: its own, else those of its layer or of all of its kind', () => {
  const w = made(), fx = [firstEffect('shadow', 'name')] as Effect[], one = (table: 'entity' | 'feature', id: string) => ({ where: 'name' as const, wearer: 'name' as const, table, ids: [id] });
  setWorn(w, { where: 'cityNames', wearer: 'name', ids: [] }, 'Shadow', () => fx);
  setWorn(w, { where: 'peopleNames', wearer: 'name', ids: [] }, 'Shadow', () => fx);
  setWorn(w, { where: 'name', wearer: 'name', table: 'layer', ids: ['l-line'] }, 'Shadow', () => fx);
  for (const b of [one('entity', 'c1'), one('entity', 'p'), one('feature', 'line')]) { assert.equal(wornBy(w, b), null); assert.equal(wornFrom(w, b).length, 1); }
  setWorn(w, one('entity', 'c1'), 'None', () => []);
  assert.deepEqual(wornBy(w, one('entity', 'c1')), []);
});
