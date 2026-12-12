// Repeat (D397): a stamp placed again and again along a line, in an area, round a ring, on things chosen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, thingCount, thingsOf } from '../src/domain/flat.ts';
import { isPackedId } from '../src/domain/flat-chunks.ts';
import type { Stamp } from '../src/domain/flat-stamps.ts';
import { repeatPlacements, repeatGround, repeatThings, repeatOnMap, stampRoom, REPEAT_DEFAULTS, type RepeatAsk } from '../src/domain/flat-repeat.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Repeat'); const id = createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: false }).result; return { w, id }; };
const tree: Stamp = { things: [{ kind: 'symbol', props: { sym: 'marker', size: 8 }, geom: [0, 0] }], w: 8, h: 8 };
const house: Stamp = { things: [{ kind: 'building', props: { cls: 'house' }, geom: [-5, -4, 5, -4, 5, 4, -5, 4] }], w: 10, h: 8 };
// (A lone symbol's box is a point: its room is half its size.)
assert.equal(stampRoom(tree), 4);
assert.equal(stampRoom(house), 4);
const ask = (o: Partial<RepeatAsk>): RepeatAsk => ({ ...REPEAT_DEFAULTS, ...o });

test('along a line: fitted evenly to its length, to the side, on both sides, turned with it', () => {
  // 100 m east: every 30 m asked is every 33.3 m, with both ends.
  const a = repeatPlacements({ line: [0, 0, 100, 0] }, ask({ where: 'line', spacing: 30 }), [4]).list;
  assert.deepEqual(a.map((p) => [p.x, p.y, p.turn]), [[0, 0, 0], [33.33, 0, 0], [66.67, 0, 0], [100, 0, 0]]);
  // 10 m to the side (the left of the way it runs: north), and on both sides: the far side faces the line.
  const b = repeatPlacements({ line: [0, 0, 100, 0] }, ask({ where: 'line', spacing: 50, side: 10, both: true }), [4]).list;
  assert.deepEqual(b.map((p) => [p.x, p.y, p.turn]), [[0, 10, 0], [0, -10, 180], [50, 10, 0], [50, -10, 180], [100, 10, 0], [100, -10, 180]]);
  // Round a corner: a line that runs north turns them a quarter to the left (270° clockwise).
  const c = repeatPlacements({ line: [0, 0, 100, 0, 100, 100] }, ask({ where: 'line', spacing: 50 }), [4]).list;
  assert.deepEqual(c.map((p) => [p.x, p.y, p.turn]), [[0, 0, 0], [50, 0, 0], [100, 0, 0], [100, 50, 270], [100, 100, 270]]);
  assert.equal(repeatPlacements({ line: [0, 0, 100, 0, 100, 100] }, ask({ where: 'line', spacing: 50, follow: false }), [4]).list.every((p) => p.turn === 0), true);
});

test('in an area: rows, turned rows, strays by lot; the same seed the same, another seed another', () => {
  const sq = [0, 0, 100, 0, 100, 100, 0, 100];
  const a = repeatPlacements({ area: sq }, ask({ where: 'area', spacing: 20 }), [4]).list;
  assert.equal(a.length, 25);
  assert.deepEqual([a[0].x, a[0].y, a[24].x, a[24].y], [10, 10, 90, 90]);
  assert.equal(repeatPlacements({ area: sq }, ask({ where: 'area', spacing: 20, rows: 50 }), [4]).list.length, 10);
  // Turned rows stay inside the outline; an L-shaped area leaves its notch empty.
  const t = repeatPlacements({ area: sq }, ask({ where: 'area', spacing: 20, angle: 30 }), [4]).list;
  assert.ok(t.length >= 20 && t.length <= 30 && t.every((p) => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100 && p.turn === 30));
  const L = repeatPlacements({ area: [0, 0, 100, 0, 100, 40, 40, 40, 40, 100, 0, 100] }, ask({ where: 'area', spacing: 20 }), [4]).list;
  assert.equal(L.length, 16);
  assert.ok(!L.some((p) => p.x > 40 && p.y > 40));
  // By lot.
  const s1 = repeatPlacements({ area: sq }, ask({ where: 'area', spacing: 20, scatter: 100, turnBy: 180, sizeBy: 30, seed: 4 }), [4, 4]).list;
  const s2 = repeatPlacements({ area: sq }, ask({ where: 'area', spacing: 20, scatter: 100, turnBy: 180, sizeBy: 30, seed: 4 }), [4, 4]).list;
  const s3 = repeatPlacements({ area: sq }, ask({ where: 'area', spacing: 20, scatter: 100, turnBy: 180, sizeBy: 30, seed: 5 }), [4, 4]).list;
  assert.deepEqual(s1, s2);
  assert.notDeepEqual(s1, s3);
  assert.ok(s1.every((p) => p.scale >= 0.7 && p.scale <= 1.3) && new Set(s1.map((p) => p.which)).size === 2 && new Set(s1.map((p) => p.turn)).size > 10);
  assert.ok(s1.some((p, i) => Math.abs(p.x - a[Math.min(i, 24)].x) > 2));
});

test('round a ring and on things chosen', () => {
  const r = repeatPlacements({ centre: [100, 100] }, ask({ where: 'ring', count: 4, radius: 50 }), [4]).list;
  assert.deepEqual(r.map((p) => [p.x, p.y, p.turn]), [[100, 150, 0], [150, 100, 90], [100, 50, 180], [50, 100, 270]]);
  const c = repeatPlacements({ at: [5, 5, 60, 70] }, ask({ where: 'chosen' }), [4]).list;
  assert.deepEqual(c.map((p) => [p.x, p.y]), [[5, 5], [60, 70]]);
  assert.deepEqual(repeatPlacements({}, ask({ where: 'ring' }), [4]).list, []);
  assert.deepEqual(repeatPlacements({ centre: [0, 0] }, ask({ where: 'ring' }), []).list, []);
});

test('kept off water and off what is built; put on the map in one step, a great many by the square', () => {
  const { w, id } = project();
  const lake = [195, -50, 305, -50, 305, 50, 195, 50];
  addThings(w, id, [
    { kind: 'lake', geom: lake },
    { kind: 'road', props: { cls: 'road', straight: true }, geom: [500, -200, 500, 200] },
    { kind: 'building', props: { cls: 'house' }, geom: [700, -10, 720, -10, 720, 10, 700, 10] },
  ]);
  const line = { line: [0, 0, 1000, 0] };
  const all = repeatPlacements(line, ask({ where: 'line', spacing: 10, offWater: false }), [stampRoom(tree)]).list;
  assert.equal(all.length, 101);
  const g = repeatGround(w, id, [0, -10, 1000, 10], { water: true, built: true });
  const dry = repeatPlacements(line, ask({ where: 'line', spacing: 10, offWater: true }), [stampRoom(tree)], g).list;
  assert.equal(dry.length, 101 - 11);
  assert.ok(!dry.some((p) => p.x >= 200 && p.x <= 300));
  // Off what is built: the road (8 m wide) and the room of the tree (4 m) clear 8 m either side of it; the building.
  const clear = repeatPlacements(line, ask({ where: 'line', spacing: 10, offWater: true, offBuilt: true }), [stampRoom(tree)], g).list;
  assert.ok(!clear.some((p) => (p.x > 492 && p.x < 508) || (p.x > 696 && p.x < 724)));
  assert.ok(clear.some((p) => p.x === 490) && clear.some((p) => p.x === 510) && clear.some((p) => p.x === 690) && clear.some((p) => p.x === 730));
  assert.equal(clear.length, 90 - 1 - 3);
  // (On things chosen it goes where they are, water or not.)
  assert.equal(repeatPlacements({ at: [250, 0, 500, 0] }, ask({ where: 'chosen', offWater: true, offBuilt: true }), [stampRoom(tree)], g).list.length, 2);
  // On the map.
  const n = thingsOf(w, id).length;
  const r = repeatOnMap(w, id, [tree], clear, { name: 'Tree' });
  assert.equal(r.label, 'Repeat Tree 86 times');
  assert.equal(thingsOf(w, id).length, n + 86);
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, id).length, n);
  assert.throws(() => repeatOnMap(w, id, [tree], []), /Nothing is placed/);
  // Ten thousand houses across the map: kept by the square kilometre, in one step.
  const field = repeatPlacements({ area: [-3000, -2000, -1000, -2000, -1000, -1000, -3000, -1000] }, ask({ where: 'area', spacing: 20, rows: 10 }), [stampRoom(house)]).list;
  assert.equal(field.length, 10000);
  assert.equal(repeatThings([house], field).length, 10000);
  const before = thingCount(w, id);
  const t0 = performance.now();
  const big = repeatOnMap(w, id, [house], field, { name: 'House' });
  assert.ok(performance.now() - t0 < 4000);
  assert.equal(thingCount(w, id), before + 10000);
  assert.ok(big.result.every(isPackedId));
  w.applyDiffs(invertDiffs(big.diffs));
  assert.equal(thingCount(w, id), before);
});
