// Names from your lists (D412): lists kept in the library; many things named in one step, no name twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, eachThing, thingById, type NewThing, type Thing } from '../src/domain/flat.ts';
import { lockThings } from '../src/domain/flat-stamps.ts';
import { packOf, packFrom, importPack } from '../src/domain/flat-kinds.ts';
import { namesFromText, nameLists, saveNameList, deleteNameList, moreLike, namesFor, namesInUse, nameThings, insideOf } from '../src/domain/flat-names.ts';

const box = (cx: number, cy: number, w: number, d: number) => [cx - w / 2, cy - d / 2, cx + w / 2, cy - d / 2, cx + w / 2, cy + d / 2, cx - w / 2, cy + d / 2];
const all = (w: World, id: string) => { const list: Thing[] = []; eachThing(w, id, (t) => list.push(t)); return list; };
function town(packed = false) {
  const w = new World(); cmd.seedProject(w, 'Names');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  // Six streets, each longer than the one before; a park, a lake, three houses.
  const streets: NewThing[] = [];
  for (let i = 0; i < 6; i++) streets.push({ kind: 'road', props: { cls: 'street' }, geom: [-500, i * 100, -400 + i * 150, i * 100] });
  const sIds = addThings(w, id, streets, 'Streets', { packed }).result;
  const rest = addThings(w, id, [
    { kind: 'area', props: { cover: 'park' }, geom: box(600, 500, 400, 300) },
    { kind: 'lake', props: {}, geom: box(-700, -500, 200, 100) },
    { kind: 'building', props: { cls: 'house' }, geom: box(0, -300, 12, 10) },
    { kind: 'building', props: { cls: 'house' }, geom: box(40, -300, 12, 10) },
    { kind: 'road', props: { cls: 'street' }, geom: [900, -900, 1500, -900], name: 'High Street' },
  ], 'The rest').result;
  return { w, id, sIds, rest };
}

test('a list of names: one to a line, each once; kept in the library, written over by its name, in a pack', () => {
  assert.deepEqual(namesFromText(' Mill Lane \n\nmill lane\nChurch   Street\r\nOak Road'), ['Mill Lane', 'Church Street', 'Oak Road']);
  const { w } = town();
  assert.throws(() => saveNameList(w, '', ['A']), /needs a name/);
  assert.throws(() => saveNameList(w, 'Streets', ['  ']), /no names/);
  const a = saveNameList(w, 'Streets', ['Mill Lane', 'Church Street']).result;
  assert.equal(saveNameList(w, 'streets', ['Mill Lane', 'Church Street', 'Oak Road']).result, a, 'the same name: written over');
  const b = saveNameList(w, 'Parks', ['Linden Garden']).result;
  assert.deepEqual(nameLists(w).map((l) => [l.name, l.names.length]), [['Streets', 3], ['Parks', 1]]);
  // Out as a pack and into another project.
  const pack = packFrom(JSON.parse(JSON.stringify(packOf(w, 'Mine'))))!;
  assert.equal(pack.saved?.filter((x) => x.block === 'names').length, 2);
  const w2 = new World(); cmd.seedProject(w2, 'Other');
  importPack(w2, pack);
  assert.deepEqual(nameLists(w2).find((l) => l.name === 'Streets')?.names, ['Mill Lane', 'Church Street', 'Oak Road']);
  deleteNameList(w, b);
  assert.deepEqual(nameLists(w).map((l) => l.name), ['Streets']);
});

test('many things named in one step: the biggest first, no name twice, none that is on the map; one undo', () => {
  for (const packed of [false, true]) {
    const { w, id, sIds } = town(packed);
    const list = ['First Street', 'High Street', 'Second Street', 'Third Street', 'first street', 'Fourth Street'];
    const before = all(w, id).length;
    const r = nameThings(w, id, sIds, list);
    // (High Street is on the map already: left out. Four names for six streets: two stay without.)
    assert.deepEqual(r.result, { named: 4, left: 2, shown: 0 });
    const streets = all(w, id).filter((t) => t.kind === 'road' && t.name !== 'High Street').sort((a, b) => b.geom[2] - a.geom[2]);
    assert.deepEqual(streets.map((t) => t.name), ['First Street', 'Second Street', 'Third Street', 'Fourth Street', '', ''], 'the longest takes the first name');
    assert.equal(all(w, id).length, before);
    // Again with the same list: only the two without a name are asked, and no name is free.
    assert.throws(() => nameThings(w, id, streets.map((t) => t.id), list), /on the map already/);
    // "Also those with a name": their own names count as free again; by lot they are spread otherwise.
    const again = nameThings(w, id, streets.map((t) => t.id), list, { again: true, lot: true, seed: 3 });
    assert.equal(again.result.named, 4);
    const names = all(w, id).filter((t) => t.kind === 'road').map((t) => t.name).filter(Boolean);
    assert.equal(new Set(names.map((n) => n.toLowerCase())).size, names.length, 'no name twice');
    assert.equal(names.length, 5);
    w.applyDiffs(invertDiffs(again.diffs)); w.applyDiffs(invertDiffs(r.diffs));
    assert.equal(all(w, id).filter((t) => t.name).length, 1, 'undone: only High Street has a name');
  }
});

test('what has a name, what is locked and names themselves are left; names written on the map for areas and buildings', () => {
  const { w, id, sIds, rest } = town();
  lockThings(w, [sIds[0]], true);
  const label = addThings(w, id, [{ kind: 'name', name: 'Old Town', props: { nk: 'town' }, geom: [0, 0] }], 'A name').result[0];
  const r = nameThings(w, id, [...sIds, ...rest, label], ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'], { show: 'town' });
  // Five streets not locked, a park, a lake, two houses: nine; High Street keeps its name; the label is no thing to name.
  assert.deepEqual(r.result, { named: 9, left: 0, shown: 4 });
  assert.equal(thingById(w, sIds[0])?.name, '');
  assert.equal(thingById(w, rest[4])?.name, 'High Street');
  assert.equal(thingById(w, label)?.name, 'Old Town');
  const park = thingById(w, rest[0])!, written = all(w, id).filter((t) => t.kind === 'name' && t.name === park.name);
  assert.equal(written.length, 1);
  assert.deepEqual(written[0].geom, [600, 500], 'the name lies in the middle of the park');
  assert.equal(written[0].props.nk, 'town');
  assert.throws(() => nameThings(w, id, [], ['A']), /Choose what to name/);
  assert.throws(() => nameThings(w, id, [rest[4]], ['Z']), /Nothing chosen can be named/);
  // A place inside an outline that bends round its own middle.
  const u = [0, 0, 100, 0, 100, 100, 80, 100, 80, 20, 20, 20, 20, 100, 0, 100];
  const [x, y] = insideOf(u);
  assert.ok((x < 20 || x > 80 || y < 20) && x >= 0 && x <= 100 && y >= 0 && y <= 100, `inside the U: ${x}, ${y}`);
});

test('more like these: only from the parts of the names given; fewer when they allow no more', () => {
  const streets = ['Mill Lane', 'Church Street', 'Oak Road', 'High Street'];
  const more = moreLike(streets, 50, new Set(['mill street']), 2);
  // Four own parts × three kinds of street = 12, less the four given and the one taken.
  assert.equal(more.length, 7);
  for (const n of more) {
    const i = n.lastIndexOf(' ');
    assert.ok(['Mill', 'Church', 'Oak', 'High'].includes(n.slice(0, i)) && ['Lane', 'Street', 'Road'].includes(n.slice(i + 1)), n);
    assert.ok(!streets.includes(n) && n !== 'Mill Street');
  }
  // The part that repeats stands in front: found by counting.
  const rues = moreLike(['Rue de la Paix', 'Rue des Lilas', 'Avenue du Parc'], 9, new Set(), 1);
  assert.deepEqual([...rues].sort(), ['Avenue de la Paix', 'Avenue des Lilas', 'Rue du Parc']);
  // Single words: new words from the samples' own runs of letters, of their lengths, none of them a sample.
  const towns = ['Ashford', 'Milton', 'Burford', 'Stanton', 'Marston', 'Wexley', 'Hartley'];
  const made = moreLike(towns, 5, new Set(), 4);
  assert.ok(made.length >= 1);
  for (const n of made) { assert.ok(!towns.includes(n) && n.length >= 6 && n.length <= 8 && /^[A-Z][a-z]+$/.test(n), n); }
  assert.deepEqual(moreLike(['Solo'], 5, new Set()), []);
  // In naming: the list first, then more like it, when asked.
  assert.deepEqual(namesFor(streets, 3, new Set(['oak road'])), ['Mill Lane', 'Church Street', 'High Street']);
  assert.equal(namesFor(streets, 9, new Set()).length, 4);
  const nine = namesFor(streets, 9, new Set(), { more: true });
  assert.equal(nine.length, 9);
  assert.equal(new Set(nine).size, 9);
  const { w, id } = town();
  assert.deepEqual([...namesInUse(w, id)], ['high street']);
});
