// Working in a year (D422): what is drawn is built that year; what is deleted is gone that year, not erased.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, addThings, thingsIn, updateThing, standsIn, type Thing, type NewThing } from '../src/domain/flat.ts';
import { builtIn, goneFrom, stoodIn } from '../src/domain/flat-years.ts';

const sq = (x: number, y: number, s: number) => [x - s, y - s, x + s, y - s, x + s, y + s, x - s, y + s];
function town(): { w: World; sp: string; all: () => Thing[] } {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 2000, height: 2000, ground: false }).result;
  return { w, sp, all: () => thingsIn(w, sp, [-1000, -1000, 1000, 1000]) };
}

test('working in a year: new things are built that year; a deleted thing is gone from it, one made that year is erased', () => {
  const { w, sp, all } = town();
  const things: NewThing[] = [
    { kind: 'building', props: { cls: 'house' }, geom: sq(0, 0, 5) },
    { kind: 'building', props: { cls: 'house', built: 1700 }, geom: sq(30, 0, 5) },
    { kind: 'road', props: { cls: 'street', straight: true }, geom: [-50, 20, 50, 20] },
  ];
  const made = builtIn(things, 1850);
  assert.deepEqual(made.map((t) => t.props!.built), [1850, 1700, 1850], 'a year of its own is kept');
  assert.equal(things[0].props!.built, undefined, 'the things given are not changed');
  const [a, b, road] = addThings(w, sp, made).result;
  const [old, packed] = [addThings(w, sp, [{ kind: 'building', name: 'The old hall', props: { cls: 'hall' }, geom: sq(60, 0, 8) }]).result[0],
    addThings(w, sp, [{ kind: 'building', props: { cls: 'house', built: 1600 }, geom: sq(90, 0, 5) }], 'Packed', { packed: true }).result[0]];
  const by = (id: string) => all().find((t) => t.id === id);
  // In 1900: the old hall and the house of 1700 are gone from 1900; a house in a packed square too.
  const r = goneFrom(w, sp, [old, b, packed], 1900);
  assert.deepEqual(r.result, { gone: 3, erased: 0 });
  assert.equal(r.label, 'Gone from 1900: 3 things');
  assert.equal(all().length, 5, 'nothing is erased');
  for (const id of [old, b, packed]) { assert.equal(by(id)!.props.gone, 1900); assert.ok(standsIn(by(id)!, 1899) && !standsIn(by(id)!, 1900)); }
  assert.equal(by(b)!.props.built, 1700);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.ok(all().every((t) => t.props.gone === undefined), 'one undo');
  // In 1850: what was made in 1850 is erased; the hall, of no year, is gone from 1850.
  const s = goneFrom(w, sp, [a, road, old], 1850);
  assert.deepEqual(s.result, { gone: 1, erased: 2 });
  assert.equal(s.label, 'Gone from 1850: The old hall (2 made that year erased)');
  assert.equal(all().length, 3);
  assert.equal(by(a), undefined);
  assert.equal(by(old)!.props.gone, 1850);
  w.applyDiffs(invertDiffs(s.diffs));
  assert.equal(all().length, 5);
  assert.equal(by(old)!.props.gone, undefined);
  // Only things made that year: an ordinary delete. Locked things stay. One already gone before is left as it is.
  assert.equal(goneFrom(w, sp, [a], 1850).label, 'Delete a thing');
  updateThing(w, old, { props: { locked: true } });
  assert.throws(() => goneFrom(w, sp, [old], 1900), /locked/);
  assert.deepEqual(goneFrom(w, sp, [old, b], 1900).result, { gone: 1, erased: 0 });
  assert.deepEqual(goneFrom(w, sp, [b], 1950).result, { gone: 0, erased: 0 });
  assert.equal(by(b)!.props.gone, 1900);
});

test('what a fill kept in a year replaces: the buildings and whole lines inside its outline that stand then', () => {
  const { w, sp } = town();
  const [inside, outside, later, gone, locked, lane, through] = addThings(w, sp, [
    { kind: 'building', props: { cls: 'house' }, geom: sq(0, 0, 5) },
    { kind: 'building', props: { cls: 'house' }, geom: sq(200, 0, 5) },
    { kind: 'building', props: { cls: 'house', built: 1950 }, geom: sq(20, 20, 5) },
    { kind: 'building', props: { cls: 'house', gone: 1800 }, geom: sq(-20, 20, 5) },
    { kind: 'building', props: { cls: 'house', locked: true }, geom: sq(-20, -20, 5) },
    { kind: 'road', props: { cls: 'path', straight: true }, geom: [-30, -40, 30, -40] },
    { kind: 'road', props: { cls: 'street', straight: true }, geom: [-300, 0, 300, 0] },
  ]).result;
  const block = [-50, -50, 50, -50, 50, 50, -50, 50];
  assert.deepEqual(stoodIn(w, sp, block, 1900).sort(), [inside, lane].sort());
  assert.ok(stoodIn(w, sp, block, 1960).includes(later));
  assert.ok(stoodIn(w, sp, block, 1700).includes(gone));
  assert.ok(![outside, locked, through].some((id) => stoodIn(w, sp, block, 1900).includes(id)));
  assert.deepEqual(stoodIn(w, sp, block, 1900, (t) => t.kind !== 'road'), [inside]);
});
