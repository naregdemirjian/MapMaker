// City-size flat maps (D391): things made in great numbers are kept by the square kilometre, and are still things.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ProjectRegistry } from '../src/server/projects.ts';
import { ProjectDb } from '../src/server/db.ts';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, SCHEMA_VERSION } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, flatOf, addThings, updateThing, removeThings, thingsOf, thingsIn, eachThing, thingCount, thingById, addLayer, deleteLayer, type NewThing } from '../src/domain/flat.ts';
import { chunksOf, headOf, isPackedId, packedCounts, chunkFar, chunkThings } from '../src/domain/flat-chunks.ts';

const city = (w: World) => createFlatPlan(w, { name: 'Great City', width: 6000, height: 4000, ground: false }).result;
const house = (x: number, y: number, cls = 'house', extra: Record<string, unknown> = {}): NewThing =>
  ({ kind: 'building', geom: [x, y, x + 9.5, y, x + 9.5, y + 7.25, x, y + 7.25], props: { cls, ...extra } });
/** A block of houses 20 m apart, from (x0, y0). */
const houses = (x0: number, y0: number, nx: number, ny: number): NewThing[] => {
  const out: NewThing[] = [];
  for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) out.push(house(x0 + a * 20, y0 + b * 20, (a + b) % 5 ? 'house' : 'shop'));
  return out;
};
const project = () => { const w = new World(); cmd.seedProject(w, 'City'); return { w, id: city(w) }; };

test('things kept by the square kilometre: one row a square, every thing with its own id, found again exactly', () => {
  const { w, id } = project();
  const made = houses(-1500, -900, 150, 90);
  const ids = addThings(w, id, made, undefined, { packed: true }).result;
  assert.equal(ids.length, 13_500);
  assert.equal(new Set(ids).size, ids.length, 'every id its own');
  assert.ok(ids.every(isPackedId));
  assert.equal(thingsOf(w, id).length, 0, 'none as rows');
  const squares = chunksOf(w, id);
  assert.equal(squares.length, 4 * 2, '3 km by 1.8 km from (-1500, -900): four squares across, two up');
  assert.equal(squares.reduce((n, r) => n + headOf(r).n, 0), 13_500);
  assert.equal(thingCount(w, id), 13_500);
  // A thing read back is the thing given, to the centimetre.
  for (const k of [0, 1, 4711, 13_499]) {
    const t = thingById(w, ids[k])!;
    assert.equal(t.kind, 'building');
    assert.equal(t.props.cls, made[k].props!.cls);
    assert.equal(t.geom.length, 8);
    t.geom.forEach((v, n) => assert.ok(Math.abs(v - made[k].geom[n]) < 0.006, `${v} against ${made[k].geom[n]}`));
    assert.equal(t.layer, flatOf(w.get('map_space', id))!.layers.find((l) => l.group === 'buildings')!.id);
  }
  // The squares' heads count the sorts, so nothing has to be read to know what a map holds.
  const c = packedCounts(w, id);
  assert.equal(c.total, 13_500);
  assert.equal((c.sorts['building/house'] ?? 0) + (c.sorts['building/shop'] ?? 0), 13_500);
  // A box of the plan gets the things of its squares only.
  const near = thingsIn(w, id, [-1400, -800, -1300, -700]);
  assert.ok(near.length > 0 && near.length < 13_500 / 2, `${near.length} things near`);
  assert.ok(near.some((t) => t.id === ids[0]));
  let n = 0; eachThing(w, id, () => { n++; }); assert.equal(n, 13_500);
});

test('one house among thousands is changed, moved and deleted alone, and each step can be undone', () => {
  const { w, id } = project();
  const ids = addThings(w, id, houses(0, 0, 60, 40), undefined, { packed: true }).result;
  addThings(w, id, [{ kind: 'road', geom: [-500, -50, 1500, -50], props: { cls: 'main' } }]);
  const rows = thingsOf(w, id).length;
  const mine = ids[777], other = ids[778];
  const before = { mine: structuredClone(thingById(w, mine)!), other: structuredClone(thingById(w, other)!) };

  const ch = updateThing(w, mine, { name: 'The Blue House', props: { ...before.mine.props, cls: 'hall', floors: 43 } });
  assert.equal(thingById(w, mine)!.name, 'The Blue House');
  assert.equal(thingById(w, mine)!.props.floors, 43);
  assert.deepEqual(thingById(w, other), before.other, 'its neighbour as it was');
  assert.equal(ch.diffs.length, 1, 'one square written');
  w.applyDiffs(invertDiffs(ch.diffs));
  assert.deepEqual(thingById(w, mine), before.mine, 'undone');

  // Moved into another square: the id stays good for finding it? No: a thing's id says where it is kept, so a
  // thing moved across a square's edge stays in its square (its box may reach over the edge).
  const g = before.mine.geom.map((v, k) => (k % 2 ? v : v + 1200));
  updateThing(w, mine, { geom: g });
  assert.ok(Math.abs(thingById(w, mine)!.geom[0] - g[0]) < 0.006);
  assert.ok(thingsIn(w, id, [g[0] - 5, g[1] - 5, g[0] + 5, g[1] + 5]).some((t) => t.id === mine), 'found where it now stands');

  const del = removeThings(w, [mine, ids[5]]);
  assert.equal(thingById(w, mine), undefined);
  assert.equal(thingCount(w, id), 2400 - 2 + rows);
  assert.deepEqual(thingById(w, other), before.other);
  w.applyDiffs(invertDiffs(del.diffs));
  assert.equal(thingCount(w, id), 2400 + rows);
  assert.ok(thingById(w, mine));
  // A new thing never takes the id of one deleted before.
  removeThings(w, [ids[2399]]);
  const again = addThings(w, id, [house(1190, 790)], undefined, { packed: true }).result[0];
  assert.ok(!ids.includes(again), again);
  assert.throws(() => addThings(w, id, [{ kind: 'name', name: 'X', geom: [0, 0] }], undefined, { packed: true }), /square kilometre/);
});

test('rows and squares live together: maps without squares are as before, a layer deleted takes its packed things', () => {
  const { w, id } = project();
  // (A map with rows only has no row in the new table at all.)
  const r = addThings(w, id, [house(0, 0), { kind: 'road', geom: [0, -20, 400, -20], props: { cls: 'street' } }]).result;
  assert.equal(w.snapshot().flat_chunk?.length ?? 0, 0);
  assert.ok(r.every((x) => !isPackedId(x)));
  assert.equal(thingCount(w, id), 2);
  const extra = addLayer(w, id, 'buildings', 'New quarter').result;
  const ids = addThings(w, id, houses(2000, 1000, 30, 10).map((t) => ({ ...t, layer: extra })), undefined, { packed: true }).result;
  addThings(w, id, houses(-2000, -1000, 10, 10), undefined, { packed: true });
  assert.equal(packedCounts(w, id).layers[extra], 300);
  assert.equal(thingById(w, ids[0])!.layer, extra);
  const del = deleteLayer(w, id, extra);
  assert.equal(thingCount(w, id), 2 + 100);
  assert.equal(packedCounts(w, id).layers[extra], undefined);
  w.applyDiffs(invertDiffs(del.diffs));
  assert.equal(thingCount(w, id), 2 + 400);
  // Far out a square gives its houses as specks (middle and true size) and its lines and areas as they are.
  addThings(w, id, [{ kind: 'road', geom: [-2000, -990, -1800, -990], props: { cls: 'street' } }], undefined, { packed: true });
  const sq = chunksOf(w, id).find((c) => headOf(c).sorts['road/street'])!;
  const far = chunkFar(sq);
  assert.equal(far.rest.length, 1);
  assert.equal(far.rest[0].kind, 'road');
  assert.equal(far.specks.reduce((n, s) => n + s.at.length / 4, 0), 100);
  const s0 = far.specks[0], t0 = chunkThings(sq).find((t) => t.kind === 'building')!;
  assert.ok(Math.abs(s0.at[2] * s0.at[3] - 9.5 * 7.25) < 0.5, 'a speck of the house\'s true area');
  assert.equal(s0.layer, t0.layer);
});

test('a project file from before is upgraded: the new table added, its content intact; a city is kept and read back', () => {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-city-'));
  try {
    const reg = new ProjectRegistry(root);
    const info = reg.create('Old Town');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const id = save(createFlatPlan(world, { name: 'Old Town', width: 3000, height: 2000, ground: false }));
    save(addThings(world, id, [house(10, 10), { kind: 'road', geom: [0, 0, 500, 0], props: { cls: 'main' } }]));
    const kept = JSON.stringify(thingsOf(world, id));
    reg.closeAll();
    const file = ProjectDb.databasePath(join(root, `${info.id}.mapmaker`));
    const raw = new DatabaseSync(file);
    raw.exec("DROP TABLE flat_chunk; UPDATE meta SET value = '10' WHERE key = 'schema_version'; PRAGMA wal_checkpoint(TRUNCATE);");
    raw.close();

    const reg2 = new ProjectRegistry(root);
    const db2 = reg2.get(info.id);
    const w2 = World.fromSnapshot(db2.snapshot());
    assert.equal(Object.fromEntries(db2.snapshot().meta!.map((m) => [m.key, m.value])).schema_version, String(SCHEMA_VERSION));
    assert.equal(JSON.stringify(thingsOf(w2, id)), kept, 'the things kept singly exactly as they were');
    const r = addThings(w2, id, houses(-1000, -500, 40, 30), undefined, { packed: true });
    db2.commit(r.label, r.diffs, db2.journalState().head);
    reg2.closeAll();

    // (Closed again before the folder goes: Windows does not delete a file that is open.)
    const reg3 = new ProjectRegistry(root);
    const w3 = World.fromSnapshot(reg3.get(info.id).snapshot());
    reg3.closeAll();
    assert.equal(thingCount(w3, id), 1202);
    assert.deepEqual(thingById(w3, r.result[1199]), thingById(w2, r.result[1199]));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
