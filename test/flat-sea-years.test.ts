// The sea by year (D424): from a year of the user's on the sea stands at a level of theirs; the shore follows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, flatOf, flatIn, seaIn, seaFrom, seaYearMoved, useYear, setFlat } from '../src/domain/flat.ts';
import { applyRecipe, heightsOf, heightAt, planX, planY } from '../src/domain/flat-ground.ts';
import { waterIndex, isWaterAt } from '../src/domain/flat-things.ts';
import { sideView } from '../src/domain/flat-side.ts';

test('the sea by year: a level from a year on; before the first the map\'s own; set, changed and taken away', () => {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Coast', width: 2000, height: 2000 }).result;
  const f = () => flatOf(w.get('map_space', sp))!;
  const before = JSON.stringify(f());
  assert.ok(!('seas' in f().ground!), 'a map with no years says nothing of them');
  seaFrom(w, sp, 2000, 25);
  const r = seaFrom(w, sp, 1900, 10);
  assert.equal(r.label, 'The sea from 1900: 10 m');
  assert.deepEqual(f().ground!.seas, [{ year: 1900, sea: 10 }, { year: 2000, sea: 25 }]);
  assert.equal(f().ground!.sea, 0, 'the map\'s own level is as it was');
  const g = f().ground!;
  assert.deepEqual([seaIn(g, null), seaIn(g, 1850), seaIn(g, 1900), seaIn(g, 1999), seaIn(g, 2000), seaIn(g, 3000)], [0, 0, 10, 10, 25, 25]);
  assert.equal(flatIn(f(), 1950).ground!.sea, 10);
  const same = f();
  assert.equal(flatIn(same, 1850), same, 'the same settings where the sea is the map\'s own');
  // The map's own level changed: the years keep theirs.
  setFlat(w, sp, { ground: { sea: -3 } });
  assert.deepEqual([seaIn(f().ground!, 1850), seaIn(f().ground!, 1950)], [-3, 10]);
  setFlat(w, sp, { ground: { sea: 0 } });
  // A year's level changed, undone, taken away.
  const c = seaFrom(w, sp, 1900, 12);
  assert.deepEqual(f().ground!.seas, [{ year: 1900, sea: 12 }, { year: 2000, sea: 25 }]);
  w.applyDiffs(invertDiffs(c.diffs));
  assert.equal(seaIn(f().ground!, 1950), 10, 'one undo');
  assert.equal(seaFrom(w, sp, 1900, null).label, 'The sea\'s level from 1900 taken away');
  assert.deepEqual(f().ground!.seas, [{ year: 2000, sea: 25 }]);
  seaFrom(w, sp, 2000, null);
  assert.equal(JSON.stringify(f()), before, 'with the last year gone the map is as it was');
});

test('the sea by year: what works on the map takes the sea of the year shown', () => {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Coast', width: 2000, height: 2000 }).result;
  applyRecipe(w, sp, 'coast-south', 3, 60);
  const hs = heightsOf(w, sp)!;
  // A place between 2 and 8 m above the sea.
  let at: [number, number] | null = null;
  for (let r = 0; r < hs.rows && !at; r += 3) for (let c = 0; c < hs.cols && !at; c += 3) { const x = planX(hs, c), y = planY(hs, r), h = heightAt(hs, x, y); if (h > 2 && h < 8) at = [x, y]; }
  assert.ok(at, 'the coast has low ground');
  seaFrom(w, sp, 1900, 10);
  try {
    useYear(null);
    assert.equal(isWaterAt(waterIndex(w, sp), at![0], at![1]), false);
    useYear(1850);
    assert.equal(isWaterAt(waterIndex(w, sp), at![0], at![1]), false);
    assert.equal(sideView(w, sp, [at![0] - 50, at![1], at![0] + 50, at![1]], 20).sea, 0);
    useYear(1950);
    assert.equal(isWaterAt(waterIndex(w, sp), at![0], at![1]), true, 'under the sea of 1950');
    assert.equal(sideView(w, sp, [at![0] - 50, at![1], at![0] + 50, at![1]], 20).sea, 10);
  } finally { useYear(null); }
});

test('(D619) the sea\'s table: a year moved to another with its level, in one step; onto a year that has one, it takes its place', () => {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Coast', width: 2000, height: 2000 }).result;
  const f = () => flatOf(w.get('map_space', sp))!;
  seaFrom(w, sp, 1900, 10);
  seaFrom(w, sp, 2000, 25);
  const r = seaYearMoved(w, sp, 1900, 1850);
  assert.equal(r.label, 'The sea\'s level of 1900 moved to 1850');
  assert.deepEqual(f().ground!.seas, [{ year: 1850, sea: 10 }, { year: 2000, sea: 25 }]);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.deepEqual(f().ground!.seas, [{ year: 1900, sea: 10 }, { year: 2000, sea: 25 }], 'one undo');
  seaYearMoved(w, sp, 1900, 2000);
  assert.deepEqual(f().ground!.seas, [{ year: 2000, sea: 10 }]);
  assert.throws(() => seaYearMoved(w, sp, 1777, 1800), /Nothing to move/);
});
