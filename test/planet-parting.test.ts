// A welded continent parts in two along one fresh line (the foundation plan's phase 1, D301): on the second
// calculation's worlds with water a group of welded plates breaks as one plate would, cutting through the plates the
// line crosses, its two parts still welded within; the laws before stay for every other world, whose histories are
// what they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { stateFrom, groupOf, type TectonicParams, type TectonicState } from '../src/planet/tectonics/state.ts';
import { partInTwo, partByContinents, plateStats } from '../src/planet/tectonics/reorganise.ts';
import { runHistory } from '../src/planet/tectonics/history.ts';
import { weldOf, WELD } from '../src/planet/tectonics/shape.ts';
import { inlandWater } from '../src/planet/tectonics/erode.ts';
import { CRUST } from '../src/planet/tectonics/plates.ts';

const R = 6371, W = 50 / R;
const params = (over: Partial<TectonicParams> = {}): TectonicParams => ({
  level: 4, seed: 3, radiusKm: R, gravity: 9.8, plates: 6, vigor: 1, continentalFraction: 0.3, oceanFraction: 0.7, regime: 'mobile-lid', ...over,
});
/** Continental crust's volume (sr·km) and area (sr) over the plates given. */
const continents = (st: TectonicState, ids: Iterable<number>) => {
  let v = 0, a = 0;
  for (const id of ids) { const p = st.plates[id]; for (let r = 0; r < st.mesh.n; r++) if (p.member[r] && p.kind[r] === CRUST.continental) { v += st.mesh.area[r] * p.thickness[r]; a += st.mesh.area[r]; } }
  return { v, a };
};

test('the laws of welding and parting: the new ones for the second calculation\'s worlds with water, the laws before for every other', () => {
  const before = weldOf({}), now = weldOf({ seaDepthKm: 2.7 });
  assert.equal(now, WELD);
  assert.deepEqual({ fresh: before.fresh, chance: before.chance, front: before.front, stretch: before.stretch, margins: before.margins }, { fresh: 0, chance: 0.5, front: 0.003, stretch: 24, margins: 0 });
  assert.ok(now.fresh === 1 && now.chance < before.chance && now.front > before.front && now.stretch > before.stretch && now.margins > 0);
  assert.ok(now.replate > 0 && before.replate === 0, 'each continent to its own plate: the new laws only (D306)');
  assert.equal(weldOf({ seaDepthKm: 0 }), before, 'a world with no water keeps the laws before');
});

test('a welded continent parts in two along a fresh line: plates on the line are cut, each part stays welded and holds its share, the parts move apart, no crust is lost', () => {
  // Six plates in sectors of longitude; a belt of continent across four of them, welded into one group.
  const sector = (x: number, y: number) => Math.min(5, Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 6));
  const st = stateFrom(params({ seaDepthKm: 2.7 }), (c, x, y, z) => {
    const s = sector(x, y);
    return { plate: s, ...(s < 4 && Math.abs(z) < 0.55 ? { kind: CRUST.continental, thickness: 35, age: 1500 } : { kind: CRUST.oceanic, thickness: 7, age: 60 }) };
  }, Array.from({ length: 6 }, () => [0, 0, W] as [number, number, number]));
  st.time = 300;
  for (const id of [1, 2, 3]) st.group[id] = 0;
  for (const id of [0, 1, 2, 3]) st.weldTime[id] = 50;
  const members = st.plates.slice(0, 4), before = continents(st, [0, 1, 2, 3]);
  assert.equal(partInTwo(st, members, plateStats(st)), true);
  // The group's plates now: the four and what was cut from them.
  const parts = st.plates.filter((p) => p.id < 4 || p.id >= 6), groupsNow = new Map<number, number[]>();
  for (const p of parts) groupsNow.set(groupOf(st, p.id), [...(groupsNow.get(groupOf(st, p.id)) ?? []), p.id]);
  assert.equal(groupsNow.size, 2, 'two parts');
  assert.ok(st.plates.length > 6, `plates on the line are cut (${st.plates.length - 6} new)`);
  const after = continents(st, parts.map((p) => p.id));
  assert.ok(Math.abs(after.v - before.v) < 1e-9 * before.v && Math.abs(after.a - before.a) < 1e-9 * before.a, 'the continents\' crust is all there');
  const shares = [...groupsNow.values()].map((ids) => continents(st, ids).a / before.a);
  assert.ok(Math.min(...shares) > 0.5 * WELD.least && Math.min(...shares) <= 0.5 + 1e-9, `each part holds continents (${shares.map((s) => s.toFixed(2)).join(', ')})`);
  // Each part turns as one; the two turn differently (they move apart).
  const turns = [...groupsNow.values()].map((ids) => { for (const id of ids) assert.deepEqual(Array.from(st.plates[id].omega), Array.from(st.plates[ids[0]].omega)); return Array.from(st.plates[ids[0]].omega); });
  assert.ok(Math.hypot(turns[0][0] - turns[1][0], turns[0][1] - turns[1][1], turns[0][2] - turns[1][2]) * R > 20, 'the parts move apart');
  // Their welds count as made anew; the plates that were not of the group are as they were.
  for (const p of parts) if (groupsNow.get(groupOf(st, p.id))!.length > 1) assert.equal(st.weldTime[p.id], st.time);
  assert.ok(groupOf(st, 4) === 4 && groupOf(st, 5) === 5 && st.weldTime[4] === Infinity);
  // Every cell of the world is still on one plate that holds it.
  for (let c = 0; c < st.mesh.n; c++) assert.equal(st.plates[st.owner[c]].member[st.ref[c]], 1);
});

test('a welded group that holds two continents parts into a plate for each (D306): each with the ocean floor nearest it, plates between them cut, no crust lost, the two moving differently; one continent alone does not part', () => {
  // Six plates in sectors of longitude, all welded into one; a continent on sectors 0 and 1, another on 3 and 4.
  const sector = (x: number, y: number) => Math.min(5, Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 6));
  const make = (two: boolean) => {
    const st = stateFrom(params({ seaDepthKm: 2.7 }), (c, x, y, z) => {
      const s = sector(x, y);
      return { plate: s, ...((s < 2 || (two && (s === 3 || s === 4))) && Math.abs(z) < 0.5 ? { kind: CRUST.continental, thickness: 35, age: 1500 } : { kind: CRUST.oceanic, thickness: 7, age: 60 }) };
    }, Array.from({ length: 6 }, () => [0, 0, W] as [number, number, number]));
    st.time = 300;
    for (const id of [1, 2, 3, 4, 5]) st.group[id] = 0;
    for (const id of [0, 1, 2, 3, 4, 5]) st.weldTime[id] = 50;
    return st;
  };
  const one = make(false);
  assert.equal(partByContinents(one, one.plates.slice()), false, 'one continent: nothing to part');
  assert.equal(one.plates.length, 6);
  const st = make(true), all = () => st.plates.map((p) => p.id), before = continents(st, all());
  assert.equal(partByContinents(st, st.plates.slice()), true);
  const groupsNow = new Map<number, number[]>();
  for (const p of st.plates) groupsNow.set(groupOf(st, p.id), [...(groupsNow.get(groupOf(st, p.id)) ?? []), p.id]);
  assert.equal(groupsNow.size, 2, 'a plate for each continent');
  assert.ok(st.plates.length > 6, `the plates between the continents are cut (${st.plates.length - 6} new)`);
  const after = continents(st, all());
  assert.ok(Math.abs(after.v - before.v) < 1e-9 * before.v && Math.abs(after.a - before.a) < 1e-9 * before.a, 'the continents\' crust is all there');
  // Each part holds one whole continent (half of the continents' area), and ocean floor with it.
  for (const ids of groupsNow.values()) {
    assert.ok(Math.abs(continents(st, ids).a / before.a - 0.5) < 0.02, 'one whole continent each');
    let area = 0;
    for (const id of ids) for (let r = 0; r < st.mesh.n; r++) if (st.plates[id].member[r]) area += st.mesh.area[r];
    assert.ok(area > 0.4 * 4 * Math.PI && area < 0.6 * 4 * Math.PI, 'about half of the world goes with each');
  }
  // Each part turns as one; the two turn differently.
  const turns = [...groupsNow.values()].map((ids) => { for (const id of ids) assert.deepEqual(Array.from(st.plates[id].omega), Array.from(st.plates[ids[0]].omega)); return Array.from(st.plates[ids[0]].omega); });
  assert.ok(Math.hypot(turns[0][0] - turns[1][0], turns[0][1] - turns[1][1], turns[0][2] - turns[1][2]) > 0);
  // Their welds count as made anew; every cell of the world is still on one plate that holds it.
  for (const p of st.plates) assert.equal(st.weldTime[p.id], st.time);
  for (let c = 0; c < st.mesh.n; c++) assert.equal(st.plates[st.owner[c]].member[st.ref[c]], 1);
});

test('the water that runs off far from the sea (D301): a third of the coast\'s by 800 km; high ground far inland wetter than the plain beside it, as wet as a coast only at the greatest heights', () => {
  assert.ok(inlandWater(800, 0) > 0.3 && inlandWater(800, 0) < 0.4 && inlandWater(400, 0) > 0.55, 'the land dries half as fast as before');
  assert.ok(inlandWater(5000, 1) > 3 * inlandWater(5000, 0) && inlandWater(5000, 1) < 0.15, 'a plateau a kilometre up, far inland, stays dry');
  assert.ok(inlandWater(5000, 4) > 0.2 && inlandWater(5000, 4) < 0.35 && inlandWater(5000, 16) === 1);
});

test('worlds of the laws before are what they were: a history of the first calculation, pinned', () => {
  const h = runHistory(params({ level: 3, seed: 11, plates: 8 }), { durationMyr: 250, frameEveryMyr: 50 });
  const hash = createHash('sha256').update(Buffer.from(h.heights.buffer, h.heights.byteOffset, h.heights.byteLength)).update(Buffer.from(h.plates)).update(Buffer.from(h.kinds)).digest('hex').slice(0, 16);
  assert.equal(hash, '2bbf4b578317a3b7');
});
