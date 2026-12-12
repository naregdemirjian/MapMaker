// Any height, any level, a year built and gone (D393).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, flatOf, setFlat, addThings, updateThing, thingById, addLevel, changeLevel, deleteLevel, standsIn, hasYears, GROUND_LEVEL } from '../src/domain/flat.ts';
import { useKinds, addKind, changeKind, levelOf, heightOf } from '../src/domain/flat-kinds.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Levels'); const id = createFlatPlan(w, { name: 'City', width: 6000, height: 4000, ground: false }).result; return { w, id }; };
const F = (w: World, id: string) => flatOf(w.get('map_space', id))!;
const box = (x: number, y: number, s = 20) => [x, y, x + s, y, x + s, y + s, x, y + s];

test('a map has the ground only until levels are made; a new level comes to the front; deleted, its things lie on the ground', () => {
  const { w, id } = project();
  assert.deepEqual(F(w, id).levels, []);
  assert.equal(F(w, id).front, GROUND_LEVEL);
  assert.equal(F(w, id).others, 'faint');
  const [a] = addThings(w, id, [{ kind: 'building', geom: box(0, 0), props: { cls: 'house' } }]).result;
  assert.equal(levelOf(F(w, id), thingById(w, a)!), 'ground');
  const metro = addLevel(w, id, ' Underground ', -30).result;
  const deck = addLevel(w, id, 'Deck at 300 m', 300).result;
  assert.deepEqual(F(w, id).levels.map((l) => [l.name, l.z]), [['Underground', -30], ['Deck at 300 m', 300]]);
  assert.equal(F(w, id).front, deck);
  assert.throws(() => addLevel(w, id, '  '), /name/);
  changeLevel(w, id, deck, { name: 'Sky deck', z: 450 });
  assert.deepEqual(F(w, id).levels[1], { id: deck, name: 'Sky deck', z: 450 });
  setFlat(w, id, { front: metro, others: 'hidden' });
  assert.equal(F(w, id).front, metro);
  assert.equal(F(w, id).others, 'hidden');
  // A thing's own level; a kind's level; neither: the ground.
  updateThing(w, a, { props: { lvl: deck } });
  assert.equal(levelOf(F(w, id), thingById(w, a)!), deck);
  const tube = addKind(w, 'road', 'Tube', { from: 'rail', settings: { level: metro } }).result;
  useKinds(w);
  const [line, lake] = addThings(w, id, [{ kind: 'road', geom: [0, 0, 500, 0], props: { cls: tube } }, { kind: 'lake', geom: box(100, 100, 80), props: { level: 3 } }]).result;
  assert.equal(levelOf(F(w, id), thingById(w, line)!), metro, 'its kind\'s level');
  assert.equal(levelOf(F(w, id), thingById(w, lake)!), 'ground', 'a lake\'s water level is not a level of the map');
  changeKind(w, 'road', tube, { level: undefined }); useKinds(w);
  assert.equal(levelOf(F(w, id), thingById(w, line)!), 'ground');
  // Deleted: nothing of the thing is touched, it lies on the ground; undone, it is back on its level.
  const del = deleteLevel(w, id, deck);
  assert.equal(levelOf(F(w, id), thingById(w, a)!), 'ground');
  assert.equal(thingById(w, a)!.props.lvl, deck);
  w.applyDiffs(invertDiffs(del.diffs));
  assert.equal(levelOf(F(w, id), thingById(w, a)!), deck);
  deleteLevel(w, id, metro);
  assert.equal(F(w, id).front, GROUND_LEVEL, 'the level in front deleted: the ground is in front');
});

test('any height: a thing\'s own, its kind\'s, or three metres a floor; no limit', () => {
  const { w, id } = project();
  const spire = addKind(w, 'building', 'Spire', { from: 'tower', settings: { height: 2000, floors: 400 } }).result;
  useKinds(w);
  const [a, b, c, d] = addThings(w, id, [
    { kind: 'building', geom: box(0, 0), props: { cls: spire } }, { kind: 'building', geom: box(50, 0), props: { cls: spire, height: 12345.5 } },
    { kind: 'building', geom: box(100, 0), props: { cls: 'house', floors: 4 } }, { kind: 'building', geom: box(150, 0), props: { cls: 'house' } },
  ]).result;
  assert.equal(heightOf(thingById(w, a)!), 2000);
  assert.equal(heightOf(thingById(w, b)!), 12345.5);
  assert.equal(heightOf(thingById(w, c)!), 12);
  assert.equal(heightOf(thingById(w, d)!), null, 'not said');
  updateThing(w, b, { props: { height: -40 } });
  assert.equal(heightOf(thingById(w, b)!), -40, 'below the ground too');
});

test('a year built and a year gone: standing from the one until the other; a map knows whether it has years', () => {
  const { w, id } = project();
  assert.equal(standsIn({ props: {} }, 1500), true);
  assert.equal(standsIn({ props: { built: 1800 } }, 1799), false);
  assert.equal(standsIn({ props: { built: 1800 } }, 1800), true);
  assert.equal(standsIn({ props: { built: 1800, gone: 1944 } }, 1943), true);
  assert.equal(standsIn({ props: { built: 1800, gone: 1944 } }, 1944), false);
  assert.equal(standsIn({ props: { gone: -200 } }, -201), true);
  assert.equal(standsIn({ props: { built: 1800 } }, null), true, 'no year asked: everything');
  const [a] = addThings(w, id, [{ kind: 'building', geom: box(0, 0), props: { cls: 'house' } }]).result;
  assert.equal(hasYears(w, id), false);
  updateThing(w, a, { props: { built: 1850 } });
  assert.equal(hasYears(w, id), true);
  updateThing(w, a, { props: { built: undefined } });
  assert.equal(hasYears(w, id), false);
  // Things kept by the square kilometre carry years too, and their square says so.
  const ids = addThings(w, id, [{ kind: 'building', geom: box(500, 500), props: { cls: 'house' } }, { kind: 'building', geom: box(540, 500), props: { cls: 'house' } }], undefined, { packed: true }).result;
  assert.equal(hasYears(w, id), false);
  updateThing(w, ids[1], { props: { gone: 1666 } });
  assert.equal(hasYears(w, id), true);
  assert.equal(thingById(w, ids[1])!.props.gone, 1666);
  assert.equal(standsIn(thingById(w, ids[0])!, 1700), true);
  assert.equal(standsIn(thingById(w, ids[1])!, 1700), false);
});
