// Kinds of your own (D392): the fixed lists are starter kinds; the user changes, copies, makes, joins and deletes kinds,
// kept in the project. A map without kinds of its own is as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, updateThing, thingsOf, thingById } from '../src/domain/flat.ts';
import { ROAD_CLASSES, COVERS, BUILDING_CLASSES, NAME_KINDS, Kinds, kindsOf, useKinds, kindsEpoch, roadClass, coverOf, buildingClass, nameKind, addKind, changeKind, deleteKind, restoreKind, joinKind, resetKind, sizeForMap } from '../src/domain/flat-kinds.ts';
import { bboxOf } from '../src/domain/flat-things.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Kinds'); const id = createFlatPlan(w, { name: 'Town', width: 6000, height: 4000, ground: false }).result; return { w, id }; };

test('with nothing made, the kinds are the lists as they always were, in their order, and an unknown id is the old fallback', () => {
  const { w } = project();
  const k = useKinds(w);
  assert.deepEqual(k.listed('road'), ROAD_CLASSES);
  assert.deepEqual(k.listed('area'), COVERS);
  assert.deepEqual(k.listed('building'), BUILDING_CLASSES);
  assert.deepEqual(k.listed('name'), NAME_KINDS);
  assert.equal(w.rows('flat_kind').length, 0);
  assert.equal(roadClass('nothing').id, 'road');
  assert.equal(coverOf(undefined).id, 'wood');
  assert.equal(buildingClass('zzz').id, 'house');
  assert.equal(nameKind(null).id, 'place');
  assert.equal(roadClass('main').width, 12);
  assert.ok(new Kinds().get('road', 'main').main, 'the main road is drawn as one');
});

test('a kind of your own: made as a copy, changed, and every thing of it follows; one thing may differ', () => {
  const { w, id } = project();
  const mag = addKind(w, 'road', '  Maglev   line ', { from: 'rail' }).result;
  useKinds(w);
  assert.equal(roadClass(mag).name, 'Maglev line');
  assert.equal(roadClass(mag).style, 'rail', 'a copy of the railway');
  assert.equal(kindsOf(w).listed('road').length, ROAD_CLASSES.length + 1);
  assert.equal(kindsOf(w).listed('road').at(-1)!.id, mag, 'after the app\'s own');
  assert.throws(() => addKind(w, 'road', '   '), /name/);
  const [a, b] = addThings(w, id, [{ kind: 'road', geom: [0, 0, 500, 0], props: { cls: mag } }, { kind: 'road', geom: [0, 100, 500, 100], props: { cls: mag, width: 40 } }]).result;
  const box0 = bboxOf(thingById(w, a)!);
  const before = kindsEpoch;
  const ch = changeKind(w, 'road', mag, { width: 25, fill: '#ff00aa', own: true });
  useKinds(w);
  assert.ok(kindsEpoch > before);
  assert.equal(roadClass(thingById(w, a)!.props.cls).width, 25);
  assert.equal(roadClass(mag).fill, '#ff00aa');
  assert.equal(Number(thingById(w, b)!.props.width), 40, 'its own width wins');
  assert.ok(bboxOf(thingById(w, a)!)[3] - box0[3] > 20, 'the wider line has a wider box');
  w.applyDiffs(invertDiffs(ch.diffs)); useKinds(w);
  assert.equal(roadClass(mag).width, 3, 'undone');
  // Rename; names may repeat.
  changeKind(w, 'road', mag, { name: 'Street' }); useKinds(w);
  assert.equal(roadClass(mag).name, 'Street');
  assert.throws(() => changeKind(w, 'road', mag, { name: '  ' }), /name/);
});

test('a starter kind is changed, and set back as it came; lines and names made before follow their kind', () => {
  const { w, id } = project();
  // (Before D392 every road carried the width of its kind, and a name the size of its kind on its map.)
  const [r1, r2] = addThings(w, id, [{ kind: 'road', geom: [0, 0, 300, 0], props: { cls: 'street', width: 6 } }, { kind: 'road', geom: [0, 50, 300, 50], props: { cls: 'street', width: 9 } }]).result;
  const [n1, n2] = addThings(w, id, [{ kind: 'name', name: 'Lowtown', geom: [0, 0], props: { nk: 'town', size: sizeForMap(72, 6000) } }, { kind: 'name', name: 'Hightown', geom: [0, 90], props: { nk: 'town', size: 55 } }]).result;
  changeKind(w, 'road', 'street', { width: 14 }); useKinds(w);
  assert.equal(thingById(w, r1)!.props.width, undefined, 'the street that had its kind\'s width follows');
  assert.equal(roadClass('street').width, 14);
  assert.equal(thingById(w, r2)!.props.width, 9, 'the one set otherwise stays');
  changeKind(w, 'name', 'town', { size: 100 }); useKinds(w);
  assert.equal(thingById(w, n1)!.props.size, sizeForMap(100, 6000));
  assert.equal(thingById(w, n2)!.props.size, 55);
  const e = kindsOf(w).entry('road', 'street');
  assert.ok(e.starter && e.changed);
  assert.equal(kindsOf(w).listed('road').findIndex((k) => k.id === 'street'), 2, 'in its old place in the list');
  resetKind(w, 'road', 'street'); useKinds(w);
  assert.equal(roadClass('street').width, 6);
  assert.throws(() => resetKind(w, 'road', 'nothing'));
});

test('deleted: gone from the list, its things as they were; joined: its things are the other kind\'s; both undone', () => {
  const { w, id } = project();
  const pink = addKind(w, 'building', 'Pink tower', { from: 'tower', settings: { colour: '#ff66cc' } }).result;
  const [t] = addThings(w, id, [{ kind: 'building', geom: [0, 0, 20, 0, 20, 20, 0, 20], props: { cls: pink } }]).result;
  const del = deleteKind(w, 'building', pink); useKinds(w);
  assert.ok(!kindsOf(w).listed('building').some((k) => k.id === pink));
  assert.equal(buildingClass(thingById(w, t)!.props.cls).colour, '#ff66cc', 'the tower keeps its settings');
  assert.ok(kindsOf(w).listed('building', pink).some((k) => k.id === pink), 'and its own kind is still offered for it');
  w.applyDiffs(invertDiffs(del.diffs)); useKinds(w);
  assert.ok(kindsOf(w).listed('building').some((k) => k.id === pink));
  deleteKind(w, 'building', pink); restoreKind(w, 'building', pink); useKinds(w);
  assert.ok(kindsOf(w).listed('building').some((k) => k.id === pink));
  // Joined into the app's Tower: nothing of the thing is rewritten.
  const rowBefore = JSON.stringify(thingsOf(w, id));
  joinKind(w, 'building', pink, 'tower'); useKinds(w);
  assert.equal(JSON.stringify(thingsOf(w, id)), rowBefore);
  assert.equal(buildingClass(pink).id, 'tower');
  assert.equal(buildingClass(pink).colour, undefined);
  assert.ok(!kindsOf(w).listed('building').some((k) => k.id === pink));
  assert.throws(() => joinKind(w, 'building', 'tower', pink), /itself/);
  assert.throws(() => joinKind(w, 'building', 'tower', 'tower'), /itself/);
  // A starter can be deleted too (and one kind always stays).
  deleteKind(w, 'building', 'barn'); useKinds(w);
  assert.ok(!kindsOf(w).listed('building').some((k) => k.id === 'barn'));
  assert.equal(buildingClass('barn').name, 'Barn or shed');
  // One thing's kind changed in the settings follows the new kind's width.
  const [r] = addThings(w, id, [{ kind: 'road', geom: [0, 0, 100, 0], props: { cls: 'road', width: 8 } }]).result;
  updateThing(w, r, { props: { cls: 'main', width: undefined } });
  assert.equal(thingById(w, r)!.props.width, undefined);
});

test('kinds are kept with the project and read back the same', () => {
  const { w } = project();
  const reef = addKind(w, 'area', 'Reef', { from: 'sand', settings: { fill: '#22aacc', own: true, pattern: 'dots', spacing: 5 } }).result;
  changeKind(w, 'name', 'town', { caps: false });
  const w2 = World.fromSnapshot(w.snapshot());
  const k = kindsOf(w2);
  assert.equal(k.get('area', reef).name, 'Reef');
  assert.equal(k.get('area', reef).fill, '#22aacc');
  assert.equal(k.get('area', reef).own, true);
  assert.equal(k.get('name', 'town').caps, false);
  assert.equal(k.get('name', 'town').size, 72, 'what was not changed is the starter\'s');
  useKinds(null);
  assert.equal(nameKind('town').caps, true, 'no project: the starter kinds');
});

test('the library goes out as a pack and into another project: new kinds added, known ones brought up to date, one undo', async () => {
  const { packOf, packFrom, importPack } = await import('../src/domain/flat-kinds.ts');
  const { w } = project();
  const mag = addKind(w, 'road', 'Maglev', { from: 'rail', settings: { width: 14, fill: '#e0218a', own: true, level: 'lv_x' } }).result;
  const dome = addKind(w, 'building', 'Dome', { from: 'hall', settings: { colour: '#7b4fd6', height: 90 } }).result;
  const gone = addKind(w, 'area', 'Mistake').result;
  deleteKind(w, 'area', gone);
  changeKind(w, 'road', 'street', { width: 9 });
  const pack = packOf(w, '  My  world ');
  assert.equal(pack.name, 'My world');
  assert.deepEqual(pack.kinds.map((k) => `${k.block}/${k.name}`).sort(), ['building/Dome', 'road/Maglev', 'road/Street']);
  assert.equal(pack.kinds.find((k) => k.id === mag)!.settings.level, undefined, 'a level belongs to a map, not to the library');
  // Through a file and back.
  const read = packFrom(JSON.parse(JSON.stringify(pack)))!;
  assert.deepEqual(read, pack);
  assert.equal(packFrom({ kind: 'something else', kinds: [] }), null);
  assert.equal(packFrom(null), null);
  assert.equal(packFrom({ kind: 'mapmaker-pack', kinds: [{ block: 'road', id: 'bad id!', name: 'x', settings: {} }, { block: 'nothing', id: 'a', name: 'x', settings: {} }] })!.kinds.length, 0);
  // Into another project.
  const other = new World(); cmd.seedProject(other, 'Other');
  const r = importPack(other, read);
  assert.deepEqual(r.result, { added: 2, changed: 1 });
  const k = kindsOf(other);
  assert.equal(k.get('road', mag).name, 'Maglev');
  assert.equal(k.get('road', mag).fill, '#e0218a');
  assert.equal(k.get('road', mag).style, 'rail');
  assert.equal(k.get('building', dome).height, 90);
  assert.equal(k.get('road', 'street').width, 9);
  assert.ok(k.entry('road', 'street').changed);
  // Brought in again after a change at home: brought up to date, not doubled.
  changeKind(w, 'road', mag, { width: 20 });
  const again = importPack(other, packOf(w, 'My world'));
  assert.deepEqual(again.result, { added: 0, changed: 3 });
  assert.equal(kindsOf(other).get('road', mag).width, 20);
  assert.equal(kindsOf(other).listed('road').filter((x) => x.name === 'Maglev').length, 1);
  other.applyDiffs(invertDiffs(again.diffs)); other.applyDiffs(invertDiffs(r.diffs));
  assert.equal(other.rows('flat_kind').length, 0, 'undone: as it was');
});
