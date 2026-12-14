// Years spread between outlines (D423): the town's edge drawn at dates; everything inside gets its year from them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, addThings, thingsIn, standsIn, type Thing, type NewThing } from '../src/domain/flat.ts';
import { yearAt, spreadOf, spreadOnMap, SPREAD_ASK } from '../src/domain/flat-spread.ts';

const sq = (x: number, y: number, s: number) => [x - s, y - s, x + s, y - s, x + s, y + s, x - s, y + s];
const outlines = [{ year: 1900, ring: sq(0, 0, 500) }, { year: 1700, ring: sq(0, 0, 100) }, { year: 1800, ring: sq(0, 0, 300) }];

test('a year from outlines: the first outline\'s date inside it, spread from edge to edge between two, none outside', () => {
  assert.equal(yearAt(outlines, 0, 0), 1700);
  assert.equal(yearAt(outlines, 90, -90), 1700);
  assert.equal(yearAt(outlines, 200, 0), 1750, 'half way between the edges of 1700 and 1800');
  assert.equal(yearAt(outlines, 101, 0), 1701, 'just outside the edge of 1700: the year after');
  assert.equal(yearAt(outlines, 299, 0), 1800);
  assert.equal(yearAt(outlines, 350, 0), 1825);
  assert.equal(yearAt(outlines, 0, -499), 1900);
  assert.equal(yearAt(outlines, 501, 0), null);
  // One outline alone is a number: everything inside gets it.
  assert.equal(yearAt([outlines[2]], 250, 250), 1800);
  // Two old villages inside a later edge: each grows from its own edge.
  const two = [{ year: 1600, ring: sq(-300, 0, 50) }, { year: 1600, ring: sq(300, 0, 50) }, { year: 1900, ring: sq(0, 0, 600) }];
  assert.equal(yearAt(two, 300, 10), 1600);
  assert.equal(yearAt(two, -300, 60), yearAt(two, 300, 60));
  assert.ok(yearAt(two, 0, 0)! > yearAt(two, 200, 0)!);
});

test('years spread over a town: buildings by their middle, a line from its first part, an area from its last; hand years kept; one undo', () => {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 2000, height: 2000, ground: false }).result;
  const things: NewThing[] = [
    { kind: 'building', props: { cls: 'house' }, geom: sq(0, 0, 5) },
    { kind: 'building', props: { cls: 'house' }, geom: sq(200, 0, 5) },
    { kind: 'building', props: { cls: 'house', built: 1650 }, geom: sq(400, 0, 5) },
    { kind: 'building', props: { cls: 'house', locked: true }, geom: sq(0, 400, 5) },
    { kind: 'building', props: { cls: 'house' }, geom: sq(700, 0, 5) },
    { kind: 'building', props: { cls: 'house', gone: 1720 }, geom: sq(0, 200, 5) },
    { kind: 'road', props: { cls: 'street', straight: true }, geom: [50, 50, 800, 50] },
    { kind: 'area', props: { cover: 'park' }, geom: [150, -250, 250, -250, 250, -150, 150, -150] },
    { kind: 'area', props: { cover: 'forest' }, geom: [300, 300, 900, 300, 900, 900, 300, 900] },
    { kind: 'lake', props: {}, geom: sq(-200, -200, 30) },
  ];
  const ids = addThings(w, sp, things, 'A town').result;
  const packed = addThings(w, sp, [{ kind: 'building', props: { cls: 'house' }, geom: sq(-350, 0, 5) }], 'One of a great city', { packed: true }).result[0];
  const by = (id: string) => thingsIn(w, sp, [-1000, -1000, 1000, 1000]).find((t) => t.id === id) as Thing;
  const made = spreadOf(w, sp, outlines);
  assert.equal(made.inside, 8, 'the house outside, the forest that reaches outside and the lake are left alone');
  assert.equal(made.kept, 2, 'a year typed by hand; one gone before it would be built');
  assert.equal(made.locked, 1);
  assert.equal(made.gives.length, 5);
  assert.deepEqual([made.from, made.to], [1700, 1825]);
  assert.deepEqual(made.by, [{ year: 1700, n: 3 }, { year: 1800, n: 5 }, { year: 1900, n: 6 }]);
  const r = spreadOnMap(w, made);
  assert.equal(r.label, 'Years: 5 things given a year (1700 to 1825)');
  assert.equal(by(ids[0]).props.built, 1700);
  assert.equal(by(ids[1]).props.built, 1750);
  assert.equal(by(ids[2]).props.built, 1650);
  assert.equal(by(ids[3]).props.built, undefined);
  assert.equal(by(ids[4]).props.built, undefined);
  assert.equal(by(ids[5]).props.built, undefined);
  assert.equal(by(ids[6]).props.built, 1700, 'the street is there from the date its first part is');
  assert.equal(by(ids[7]).props.built, 1781, 'the park from the date its last corner is');
  assert.equal(by(ids[8]).props.built, undefined);
  assert.equal(by(ids[9]).props.built, undefined);
  assert.equal(by(packed).props.built, 1825);
  assert.ok(!standsIn(by(ids[1]), 1749) && standsIn(by(ids[1]), 1750));
  // Again with the same outlines: nothing to do. With another date: its own marks are changed, hand years not.
  assert.equal(spreadOf(w, sp, outlines).gives.length, 0);
  assert.throws(() => spreadOnMap(w, spreadOf(w, sp, outlines)), /Nothing inside/);
  const later = spreadOf(w, sp, [{ year: 1500, ring: sq(0, 0, 500) }]);
  assert.equal(later.gives.length, 6, 'the house gone in 1720 can stand from 1500');
  assert.equal(later.kept, 1);
  assert.equal(spreadOf(w, sp, [{ year: 1500, ring: sq(0, 0, 500) }], { ...SPREAD_ASK, keepHand: false }).gives.length, 7, 'the year typed by hand too');
  assert.equal(spreadOf(w, sp, outlines, { ...SPREAD_ASK, lines: false, areas: false }).inside, 6);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.ok(thingsIn(w, sp, [-1000, -1000, 1000, 1000]).every((t) => t.props.spr === undefined && (t.props.built === undefined || t.props.built === 1650)), 'one undo');
});
