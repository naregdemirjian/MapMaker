// Starts of plain land for a new flat map (D635).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { thingsOf, flatOf } from '../src/domain/flat.ts';
import { heightsOf } from '../src/domain/flat-ground.ts';
import { createFlatStart, FLAT_STARTS, type StartId } from '../src/domain/flat-starts.ts';

const make = (start: StartId, seed: number, w = 6000, h = 4000) => {
  const world = new World(); cmd.seedProject(world, 'Starts');
  const r = createFlatStart(world, { name: 'Land', width: w, height: h }, start, seed);
  return { world, r, id: r.result };
};
const seaShare = (world: World, id: string) => { const hs = heightsOf(world, id)!, sea = flatOf(world.get('map_space', id))!.ground!.sea; let n = 0; for (const v of hs.h) if (v < sea) n++; return n / hs.h.length; };

test('every start makes ground; the same seed the same land, another seed another', () => {
  for (const s of FLAT_STARTS.filter((x) => x.id !== 'blank')) {
    const a = make(s.id, 5), b = make(s.id, 5), c = make(s.id, 6);
    const ha = heightsOf(a.world, a.id)!, hb = heightsOf(b.world, b.id)!, hc = heightsOf(c.world, c.id)!;
    assert.ok(ha.max - ha.min > 5, `${s.id} has relief`);
    assert.deepEqual(Array.from(ha.h.slice(0, 500)), Array.from(hb.h.slice(0, 500)), `${s.id} same seed`);
    // (The whole map: an island's top rows are open sea of one depth, whatever the seed, D8020.)
    assert.ok(ha.h.some((v, i) => v !== hc.h[i]), `${s.id} other seed`);
  }
});

test('island has sea round it and land in the middle; coast has sea along an edge; landscape and valley have none', () => {
  const isl = make('island', 3), hs = heightsOf(isl.world, isl.id)!;
  assert.ok(hs.h[0] < 0 && hs.h[hs.h.length - 1] < 0 && hs.h[Math.floor(hs.rows / 2) * hs.cols + Math.floor(hs.cols / 2)] > 0);
  for (const seed of [1, 2, 3, 4]) { const c = make('coast', seed); const share = seaShare(c.world, c.id); assert.ok(share > 0.1 && share < 0.6, `coast ${seed}: ${share}`); }
  for (const k of ['landscape', 'valley'] as const) { const m = make(k, 2); assert.ok(seaShare(m.world, m.id) < 0.01, k); }
});

test('open ground: a river crosses it from the high side to the far edge, woods stand clear of it, nothing built', () => {
  for (const seed of [1, 2, 3]) {
    const { world, id } = make('open', seed);
    const things = thingsOf(world, id), rivers = things.filter((t) => t.kind === 'river'), areas = things.filter((t) => t.kind === 'area');
    assert.equal(rivers.length, 1, 'one river');
    const g = rivers[0].geom, w = 6000;
    assert.ok(g[0] < -w * 0.2, 'rises on the high side');
    assert.ok(g[g.length - 2] > w * 0.35, `runs to the far side (${g[g.length - 2]})`);
    assert.ok(areas.length >= 2, `${areas.length} woods`);
    assert.equal(things.filter((t) => t.kind !== 'river' && t.kind !== 'area').length, 0, 'no buildings, roads, names');
  }
});

test('one undo takes the whole start back', () => {
  const { world, r, id } = make('open', 4);
  assert.ok(world.get('map_space', id));
  world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(world.get('map_space', id), undefined);
  assert.equal(world.all('flat_tile').length + world.all('flat_thing').length, 0);
});
