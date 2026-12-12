// Make real (D418): the close-up of a street or an area becomes things of the map, in one step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, setFlat, addThings, thingsOf, updateThing, type Thing } from '../src/domain/flat.ts';
import { changeKind, useKinds, type RoadClass, type Cover } from '../src/domain/flat-kinds.ts';
import { makeReal, canMakeReal, closeAsThings, realWords, REAL_MOST } from '../src/domain/flat-real.ts';

function town(): { w: World; sp: string } {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 2000, height: 2000 }).result;
  return { w, sp };
}
const byId = (w: World, sp: string, id: string): Thing => { useKinds(w); return thingsOf(w, sp).find((t) => t.id === id)!; };

test('a street made real: its trees and lamps are things, its pavement an area; none stands on a road that crosses', () => {
  const { w, sp } = town();
  changeKind(w, 'road', 'street', { treesEvery: 10, lampsEvery: 30 } as Partial<RoadClass>);
  const [street, cross] = addThings(w, sp, [
    { kind: 'road', props: { cls: 'street', straight: true, built: 1900 }, geom: [0, 0, 100, 0] },
    { kind: 'road', props: { cls: 'road', straight: true }, geom: [45, -60, 45, 60] },
  ]).result;
  assert.ok(canMakeReal(byId(w, sp, street), 2));
  assert.ok(canMakeReal(byId(w, sp, cross), 2), 'a road has a pavement to make real');
  assert.ok(!canMakeReal(byId(w, sp, street), 0), 'not on a map that does not show the close-up');
  const before = thingsOf(w, sp).length;
  const r = makeReal(w, sp, [street]);
  // Trees every 10 m from 5 m at both sides (20), without the two at the crossing; lamps at 15, 45, 75: the one at 45 not.
  assert.equal(r.result.trees, 18); assert.equal(r.result.lamps, 2); assert.equal(r.result.paves, 1); assert.equal(r.result.hedges, 0);
  assert.equal(r.label, 'Make real: 18 trees, 2 lamps, 1 pavement');
  const now = thingsOf(w, sp);
  assert.equal(now.length, before + 21);
  const trees = now.filter((t) => t.kind === 'symbol' && t.props.plan === 'crown'), lamps = now.filter((t) => t.kind === 'symbol' && t.props.plan === 'post');
  assert.equal(trees.length, 18); assert.equal(lamps.length, 2);
  // (A street of 6 m with a pavement of 2 m: a tree in the pavement's middle, 4 m from the street's.)
  assert.ok(trees.every((t) => Math.abs(Math.abs(t.geom[1]) - 4) < 1e-9 && t.props.size === 2.6 && t.props.sym === 'tree' && t.props.built === 1900));
  assert.ok(!trees.some((t) => t.geom[0] === 45));
  const pave = now.find((t) => t.kind === 'area')!;
  assert.equal(pave.props.cover, 'yard'); assert.equal(pave.props.built, 1900);
  const ys = pave.geom.filter((_, i) => i % 2 === 1);
  assert.equal(Math.min(...ys), -5); assert.equal(Math.max(...ys), 5);
  // The street is marked, and is not made real twice; the other road still follows its kind.
  assert.equal(byId(w, sp, street).props.real, true);
  assert.ok(!canMakeReal(byId(w, sp, street), 2));
  assert.throws(() => makeReal(w, sp, [street]), /Nothing chosen has a close-up to make real/);
  assert.equal(byId(w, sp, cross).props.real, undefined);
  // One step: undone, the map is as it was.
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, sp).length, before);
  assert.equal(byId(w, sp, street).props.real, undefined);
});

test('an area made real: its hedge a line inside its edge, its trees things; locked things and too many are refused', () => {
  const { w, sp } = town();
  changeKind(w, 'area', 'park', { hedge: 2, edgeTrees: 10 } as Partial<Cover>);
  const [park] = addThings(w, sp, [{ kind: 'area', props: { cover: 'park', level: 'deck' }, geom: [0, 0, 40, 0, 40, 40, 0, 40] }]).result;
  // A map whose close-up is the first version shows streets only: the park's is not there to make real.
  assert.ok(!canMakeReal(byId(w, sp, park), 1)); assert.ok(canMakeReal(byId(w, sp, park), 2));
  const made = closeAsThings(w, sp, [byId(w, sp, park)], 2);
  assert.equal(realWords(made), '16 trees, 1 hedge');
  const r = makeReal(w, sp, [park]);
  const hedge = thingsOf(w, sp).find((t) => t.kind === 'road')!;
  assert.equal(hedge.props.cls, 'hedge'); assert.equal(hedge.props.width, 2); assert.equal(hedge.props.level, 'deck');
  assert.deepEqual(hedge.geom, [1, 1, 39, 1, 39, 39, 1, 39, 1, 1]);
  const trees = thingsOf(w, sp).filter((t) => t.kind === 'symbol');
  assert.equal(trees.length, 16);
  assert.ok(trees.every((t) => t.geom[0] >= 4 && t.geom[0] <= 36 && t.geom[1] >= 4 && t.geom[1] <= 36 && t.props.size === 4));
  assert.equal(r.result.ids.length, 1);

  // Locked: left as it is. Too many at once: refused, and nothing is changed.
  changeKind(w, 'road', 'street', { treesEvery: 1, pave: 0 } as Partial<RoadClass>);
  const [a, b] = addThings(w, sp, [
    { kind: 'road', props: { cls: 'street', straight: true, locked: true }, geom: [0, 200, 100, 200] },
    { kind: 'road', props: { cls: 'street', straight: true }, geom: [0, 300, 0.5 * REAL_MOST + 100, 300] },
  ]).result;
  assert.throws(() => makeReal(w, sp, [a]), /Nothing chosen has a close-up to make real/);
  const n = thingsOf(w, sp).length;
  assert.throws(() => makeReal(w, sp, [b]), /at most 20,000/);
  assert.equal(thingsOf(w, sp).length, n); assert.equal(byId(w, sp, b).props.real, undefined);
  // On a map that does not show the close-up there is none to make real.
  updateThing(w, a, { props: { locked: undefined } });
  setFlat(w, sp, { close: 0 });
  assert.throws(() => makeReal(w, sp, [a]), /Nothing chosen has a close-up to make real/);
});
