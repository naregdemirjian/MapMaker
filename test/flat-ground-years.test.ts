// The ground by year (D426): land raised or dug from a year on; the years before keep theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, useYear } from '../src/domain/flat.ts';
import { applyRecipe, heightsOf, heightAt, sculptGround, groundYears, groundYearGone, hasGroundTiles } from '../src/domain/flat-ground.ts';
import { flatGltf } from '../src/domain/flat-3d.ts';

function town() {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  // (A command changes the world as it runs: `run` is only for reading.)
  const run = <T,>(r: T) => r;
  return { w, sp, run };
}
const at = (w: World, sp: string, year: number | null, x: number, y: number) => heightAt(heightsOf(w, sp, year)!, x, y);

test('a stroke made in a year changes the ground from that year on, and one undo takes it back', () => {
  const { w, sp, run } = town();
  run(applyRecipe(w, sp, 'hills', 4, 60));
  const tiles = w.rows('flat_tile').length, before = at(w, sp, null, 500, 500), far = at(w, sp, null, -1500, -1000);
  assert.equal(groundYears(w, sp).length, 0);

  // A hill raised from 1900 on.
  useYear(1900);
  const r = run(sculptGround(w, sp, { brush: 'raise', points: [[500, 500]], radius: 200, strength: 30, from: 1900 }));
  assert.equal(r.label, 'Raise the ground from 1900');
  assert.ok(Math.abs(at(w, sp, 1900, 500, 500) - (before + 30)) < 0.5, 'raised in 1900');
  assert.ok(Math.abs(at(w, sp, 2000, 500, 500) - (before + 30)) < 0.5, 'and after');
  assert.equal(at(w, sp, 1899, 500, 500), before, 'not before');
  assert.equal(at(w, sp, null, 500, 500), before, 'the map\'s own ground is as it was');
  assert.equal(at(w, sp, 1900, -1500, -1000), far, 'the ground away from the stroke is the same');
  assert.equal(heightsOf(w, sp)!.year, 1900, 'with no year asked, the year shown');
  assert.notEqual(heightsOf(w, sp, 1850)!.key, heightsOf(w, sp, 1950)!.key, 'the heights\' key tells the years apart');
  assert.equal(heightsOf(w, sp, 1901)!.key, heightsOf(w, sp, 1950)!.key, 'and is the same where nothing changed between');
  const ys = groundYears(w, sp);
  assert.deepEqual(ys.map((y) => y.year), [1900]);
  assert.ok(ys[0].area > 50_000 && ys[0].area < 200_000 && ys[0].up > 29 && ys[0].down === 0, JSON.stringify(ys[0]));

  // The 3D file takes the ground of its year.
  const y3 = (year: number) => JSON.parse(flatGltf(w, sp, year).text).accessors.reduce((m: number, a: { max?: number[] }) => Math.max(m, a.max?.[1] ?? -Infinity), -Infinity);
  assert.ok(y3(1950) > y3(1850) - 1e-6);

  // One undo: every row as before.
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(w.rows('flat_tile').length, tiles);
  assert.equal(at(w, sp, 1950, 500, 500), before);
  assert.equal(groundYears(w, sp).length, 0);
  useYear(null);
});

test('years lie on each other: a later year keeps its own change when an earlier one is changed or taken away', () => {
  const { w, sp, run } = town();
  run(applyRecipe(w, sp, 'hills', 4, 60));
  const a0 = at(w, sp, null, 500, 500), b0 = at(w, sp, null, 560, 500);
  useYear(1800); run(sculptGround(w, sp, { brush: 'raise', points: [[500, 500]], radius: 200, strength: 20, from: 1800 }));
  useYear(1900); run(sculptGround(w, sp, { brush: 'lower', points: [[560, 500]], radius: 200, strength: 8, from: 1900 }));
  const a1800 = at(w, sp, 1800, 500, 500), a1900 = at(w, sp, 1900, 500, 500);
  assert.ok(a1800 > a0 + 19 && a1900 < a1800 - 5 && a1900 > a0 + 5, `${a0} ${a1800} ${a1900}`);
  assert.equal(at(w, sp, 1850, 500, 500), a1800);

  // Back in 1800, more is raised: 1900 rises by as much (its own digging stays).
  useYear(1800); run(sculptGround(w, sp, { brush: 'raise', points: [[500, 500]], radius: 200, strength: 10, from: 1800 }));
  assert.ok(Math.abs(at(w, sp, 1800, 500, 500) - (a1800 + 10)) < 0.05);
  assert.ok(Math.abs(at(w, sp, 1900, 500, 500) - (a1900 + 10)) < 0.05);
  assert.equal(at(w, sp, 1700, 500, 500), a0);

  // With no year of work, the same change in every year.
  useYear(1900); run(sculptGround(w, sp, { brush: 'raise', points: [[500, 500]], radius: 200, strength: 5 }));
  assert.ok(Math.abs(at(w, sp, null, 500, 500) - (a0 + 5)) < 0.05);
  assert.ok(Math.abs(at(w, sp, 1800, 500, 500) - (a1800 + 15)) < 0.05);
  assert.ok(Math.abs(at(w, sp, 1900, 500, 500) - (a1900 + 15)) < 0.05);

  // A terrace cut in a year: that year's ground stands on the step (as the brush leaves it on a map with no years).
  useYear(1900); run(sculptGround(w, sp, { brush: 'terrace', points: [[500, 500]], radius: 60, strength: 1, interval: 5, from: 1900 }));
  const v = at(w, sp, 1900, 500, 500);
  assert.ok(Math.abs(v - Math.round(v / 5) * 5) < 0.1, String(v));
  assert.ok(Math.abs(at(w, sp, 1800, 500, 500) - (a1800 + 15)) < 0.05, 'and 1800 is not touched by it');

  // 1800 taken away: before 1900 the ground is the map's own again; 1900 keeps its digging only.
  assert.deepEqual(groundYears(w, sp).map((y) => y.year), [1800, 1900]);
  const gone = run(groundYearGone(w, sp, 1800));
  assert.equal(gone.label, 'The ground\'s changes from 1800 taken away');
  assert.deepEqual(groundYears(w, sp).map((y) => y.year), [1900]);
  assert.ok(Math.abs(at(w, sp, 1850, 500, 500) - (a0 + 5)) < 0.05);
  assert.ok(at(w, sp, 1900, 560, 500) < b0 + 5 - 3, 'the digging of 1900 is still there');
  w.applyDiffs(invertDiffs(gone.diffs));
  assert.ok(Math.abs(at(w, sp, 1850, 500, 500) - (a1800 + 15)) < 0.05, 'and the taking away undone');
  assert.throws(() => groundYearGone(w, sp, 1700), /no changes from 1700/);

  // The whole ground made anew from a year; and the even ground asked for while years exist keeps the rows.
  useYear(2000); run(applyRecipe(w, sp, 'island', 2, 80, 2000));
  assert.notEqual(at(w, sp, 2000, -1500, -1000), at(w, sp, 1999, -1500, -1000));
  assert.ok(hasGroundTiles(w, sp));
  useYear(null);
});

test('a map with no year in its ground is kept exactly as before', () => {
  const { w, sp, run } = town();
  run(applyRecipe(w, sp, 'valley', 7, 120));
  run(sculptGround(w, sp, { brush: 'raise', points: [[0, 0]], radius: 300, strength: 12 }));
  assert.ok(w.rows('flat_tile').every((t) => t.space_id === sp), 'only the map\'s own tiles');
  useYear(1950);
  const a = heightsOf(w, sp)!, key = a.key;
  useYear(null);
  assert.equal(heightsOf(w, sp)!.key, key, 'the same heights with and without a year');
  assert.ok(!key.includes(','), key);
  run(applyRecipe(w, sp, 'even', 1, 1));
  assert.equal(w.rows('flat_tile').length, 0, 'the even ground still clears the tiles');
  assert.ok(!hasGroundTiles(w, sp));
});
