// Groups for everything (D7009): a sea, a road, a strike, a look with a name and another group in a group; each change
// one step that undoes; a group's look going down to the groups in it; a file of the format before opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { World } from '../src/world-model/world.ts';
import { invertDiffs, SCHEMA_VERSION } from '../src/world-model/schema.ts';
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { ProjectDb } from '../src/server/db.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import * as cmd from '../src/domain/commands.ts';
import { groupLooked, groupLookOf, groupStyle, lookedEntity } from '../src/domain/group-looks.ts';
import { groupOf, moveToGroup, newGroup, setGroupNote, type GroupThing } from '../src/domain/group-commands.ts';
import { groupTitle, groupTree, groupWithin, heldBy, heldWithin } from '../src/domain/groups.ts';
import { copyNamedLook, lookNamed, makeLook, renameLook, setLookNote } from '../src/domain/looks-store.ts';
import { PART_LOOKS } from '../src/domain/part-looks.ts';
import { disasterThings } from '../src/domain/disaster-things.ts';
import { firstEffect } from '../src/render-engine/country-look.ts';
import { holdsField, keptBy } from '../src/ui/stage.ts';

const snap = (w: World) => JSON.stringify(['entity', 'feature', 'entity_group', 'meta'].map((t) => [...w.rows(t as 'entity')].map((r) => JSON.stringify(r)).sort()));
function made() {
  const w = new World();
  cmd.seedProject(w, 'Groups');
  const spaceId = w.all('map_space')[0].id, layer = (kind: 'area' | 'line') => cmd.createLayer(w, spaceId, kind, kind).result, t = gregorian.fromCivil({ year: 1300 });
  const ent = (type_id: string, name: string) => cmd.createEntity(w, { type_id, name }).result;
  const yuan = ent('polity', 'Yuan'), horde = ent('polity', 'Golden Horde'), dadu = ent('settlement', 'Dadu'), kublai = ent('character', 'Kublai');
  const sea = cmd.createFeature(w, { layerId: layer('area'), name: 'Caspian Sea', parts: [[[50, 37], [54, 37], [54, 46], [48, 46]]], mode: { kind: 'correct', t: NEG_INF } }).result;
  const road = cmd.createFeature(w, { layerId: layer('line'), name: 'Silk Road', parts: [[[40, 40], [80, 40]]], mode: { kind: 'correct', t: NEG_INF } }).result;
  cmd.addDisaster(w, { spaceId, disaster: 'nuclear', size: 1000, at: [60, 45], t, seed: 3 });
  const strike = [...disasterThings(w).keys()][0];
  const look = makeLook(w, PART_LOOKS.country, 'Contested frontier', { parts: { fill: { opacity: 0.4 } } }).result;
  return { w, yuan, horde, dadu, kublai, sea, road, strike, look };
}
/** One step: done, taken back exactly, done again. */
function step<T>(w: World, make: () => cmd.CommandResult<T>): T {
  const before = snap(w), r = make(), after = snap(w);
  assert.notEqual(after, before);
  w.applyDiffs(invertDiffs(r.diffs)); assert.equal(snap(w), before, 'undone to what was');
  w.applyDiffs(r.diffs); assert.equal(snap(w), after, 'and done again');
  return r.result;
}

test('anything goes into a group in one step, is found in it, and comes out again', () => {
  const p = made(), { w } = p;
  const g = step(w, () => newGroup(w, '  Khanates ', [{ on: 'entity', id: p.yuan }, { on: 'entity', id: p.horde }]));
  assert.equal(w.get('entity_group', g)!.name, 'Khanates');
  const more: GroupThing[] = [{ on: 'entity', id: p.dadu }, { on: 'feature', id: p.sea }, { on: 'feature', id: p.road }, { on: 'disaster', id: p.strike }, { on: 'look', id: p.look }];
  step(w, () => moveToGroup(w, more, g));
  assert.deepEqual(heldBy(w, g), { entities: [p.yuan, p.horde, p.dadu], features: [p.sea, p.road], strikes: [p.strike], looks: [p.look] });
  for (const t of more) assert.equal(groupOf(w, t), g);
  // A strike is one thing: all its conditions are there.
  assert.ok(disasterThings(w).get(p.strike)!.parts.length > 1 && disasterThings(w).get(p.strike)!.parts.every((x) => w.get('feature', x.featureId)!.group_id === g));
  step(w, () => moveToGroup(w, [more[1], more[3], more[4]], ''));
  assert.deepEqual(heldBy(w, g), { entities: [p.yuan, p.horde, p.dadu], features: [p.road], strikes: [], looks: [] });
  assert.throws(() => newGroup(w, ' '), /name/);
  assert.throws(() => moveToGroup(w, more, 'gone'), /no longer exists/);
});

test('(D7010) alone on the stage: a group keeps its strikes, a country none', () => {
  const p = made(), { w } = p, g = newGroup(w, 'War', [{ on: 'entity', id: p.yuan }, { on: 'disaster', id: p.strike }]).result;
  assert.equal(holdsField(w, keptBy(w, { kind: 'group', id: g })!), true);
  assert.equal(holdsField(w, keptBy(w, { kind: 'entity', id: p.yuan })!), false);
});
test('a strike given a condition later keeps its group', () => {
  const p = made(), { w } = p, g = newGroup(w, 'War', [{ on: 'disaster', id: p.strike }]).result, n = disasterThings(w).get(p.strike)!.parts.length;
  cmd.updateDisaster(w, p.strike, { look: { burst: 'high' } } as never);
  const now = disasterThings(w).get(p.strike)!;
  assert.ok(now.parts.length >= n && now.parts.every((x) => w.get('feature', x.featureId)!.group_id === g));
});

test('groups in groups: their order, never in themselves, and one taken away leaves what was in it one up', () => {
  const p = made(), { w } = p, a = newGroup(w, 'Khanates', [{ on: 'entity', id: p.yuan }]).result, b = newGroup(w, 'War of 1219', [{ on: 'feature', id: p.road }, { on: 'look', id: p.look }, { on: 'disaster', id: p.strike }]).result, c = newGroup(w, 'Siege', [{ on: 'entity', id: p.dadu }], b).result;
  step(w, () => moveToGroup(w, [{ on: 'group', id: b }], a));
  assert.deepEqual(groupTree(w).map((n) => `${n.depth} ${n.row.name}`), ['0 Khanates', '1 War of 1219', '2 Siege']);
  assert.equal(groupTitle(w, c), 'Khanates › War of 1219 › Siege');
  assert.equal(groupWithin(w, a).size, 3);
  assert.deepEqual(heldWithin(w, a), { entities: [p.yuan, p.dadu], features: [p.road], strikes: [p.strike], looks: [p.look] });
  assert.throws(() => moveToGroup(w, [{ on: 'group', id: a }], c), /is in "Khanates"/);
  assert.throws(() => moveToGroup(w, [{ on: 'group', id: a }], a), /in itself/);
  step(w, () => setGroupNote(w, b, 'Otrar first'));
  step(w, () => cmd.deleteEntityGroup(w, b));
  assert.deepEqual(groupTree(w).map((n) => `${n.depth} ${n.row.name}`), ['0 Khanates', '1 Siege']);
  assert.deepEqual(heldBy(w, a), { entities: [p.yuan], features: [p.road], strikes: [p.strike], looks: [p.look] });
  step(w, () => cmd.deleteEntityGroup(w, a));
  assert.deepEqual([w.get('entity', p.yuan)!.group_id, w.get('feature', p.road)!.group_id, lookNamed(w, p.look)!.group, groupTree(w)[0].depth], ['', '', undefined, 0]);
});

test('a file whose groups are in each other in a ring still opens, each by itself', () => {
  const { w } = made(), a = newGroup(w, 'A').result, b = newGroup(w, 'B', [], a).result;
  w.applyDiffs([{ table: 'entity_group', before: w.get('entity_group', a)!, after: { ...w.get('entity_group', a)!, parent_id: b } }]);
  assert.deepEqual(groupTree(w).map((n) => n.depth), [0, 0]);
  assert.equal(groupLooked(w, a)!.id, a);
});

test('a group\'s look goes down to the countries of the groups in it, the nearer winning setting by setting', () => {
  const p = made(), { w } = p, a = newGroup(w, 'Khanates', [{ on: 'entity', id: p.yuan }]).result, b = newGroup(w, 'West', [{ on: 'entity', id: p.horde }, { on: 'entity', id: p.dadu }], a).result;
  const plain = w.get('entity', p.horde)!;
  assert.equal(groupLooked(w, b), w.get('entity_group', b), 'no look above: the very row');
  assert.equal(lookedEntity(w, plain), plain, 'and the country as it is');
  const glow = firstEffect('outer-glow', 'country', '#c0564a'), shadow = firstEffect('shadow', 'country');
  cmd.setEntityGroupColor(w, a, '#112233');
  cmd.setGroupStyle(w, a, { colorMembers: true, label: { color: '#ffffff', italic: true }, look: { elevation: 4, opacity: 0.5, effects: [glow] } });
  assert.equal(lookedEntity(w, plain).color, '#112233');
  cmd.setGroupStyle(w, b, { label: { italic: false }, look: { elevation: 0, opacity: 0.8, effects: [shadow] } });
  const look = groupLookOf(w, w.get('entity', p.horde))!, label = groupStyle(groupLooked(w, b)).label!;
  assert.deepEqual([look.elevation, look.opacity, look.effects.map((e) => e.kind)], [4, 0.8, ['shadow', 'outer-glow']]);
  assert.deepEqual([label.italic, label.color], [false, '#ffffff']);
  cmd.setEntityGroupColor(w, b, '#445566'); cmd.setGroupStyle(w, b, { colorMembers: true });
  assert.equal(lookedEntity(w, w.get('entity', p.horde)!).color, '#445566');
  assert.equal(lookedEntity(w, w.get('entity', p.yuan)!).color, '#112233');
});

test('a look keeps its group and note through every change of it; a copy is beside it', () => {
  const p = made(), { w } = p, g = newGroup(w, 'Khanates', [{ on: 'look', id: p.look }]).result;
  step(w, () => setLookNote(w, p.look, 'claimed, not held'));
  renameLook(w, p.look, 'Frontier');
  assert.deepEqual([lookNamed(w, p.look)!.group, lookNamed(w, p.look)!.note], [g, 'claimed, not held']);
  assert.equal(lookNamed(w, copyNamedLook(w, p.look).result)!.group, g);
  step(w, () => setLookNote(w, p.look, ''));
  assert.ok(!('note' in lookNamed(w, p.look)!));
});

test('three hundred things moved at once', () => {
  const { w } = made(), ids = Array.from({ length: 300 }, (_, i) => cmd.createEntity(w, { type_id: 'settlement', name: `City ${i}` }).result), g = newGroup(w, 'Many').result, at = performance.now();
  moveToGroup(w, ids.map((id) => ({ on: 'entity', id })), g);
  assert.ok(performance.now() - at < 300); assert.equal(heldBy(w, g).entities.length, 300);
});

test('a file of format 17: its groups as they were, nothing in them changed, and its steps still undo', () => {
  const root = mkdtempSync(join(tmpdir(), 'mm-gr-'));
  try {
    const reg = new ProjectRegistry(root), info = reg.create('Kept'), db = reg.get(info.id), world = World.fromSnapshot(db.snapshot());
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const e = save(cmd.createEntity(world, { type_id: 'polity', name: 'Yuan' })), g = save(cmd.createEntityGroup(world, 'Khanates', [e]));
    const layer = save(cmd.createLayer(world, world.all('map_space')[0].id, 'Roads', 'line')), road = save(cmd.createFeature(world, { layerId: layer, name: 'Silk Road', parts: [[[40, 40], [80, 40]]], mode: { kind: 'correct', t: NEG_INF } }));
    save(cmd.setGroupStyle(world, g, { colorMembers: true }));
    reg.closeAll();
    const raw = new DatabaseSync(ProjectDb.databasePath(join(root, `${info.id}.mapmaker`)));
    raw.exec("ALTER TABLE feature DROP COLUMN group_id; ALTER TABLE entity_group DROP COLUMN parent_id; ALTER TABLE entity_group DROP COLUMN notes; UPDATE meta SET value = '17' WHERE key = 'schema_version'; PRAGMA wal_checkpoint(TRUNCATE);");
    raw.close();
    const reg2 = new ProjectRegistry(root), db2 = reg2.get(info.id), w = World.fromSnapshot(db2.snapshot());
    assert.equal(w.get('meta', 'schema_version')?.value ?? String(SCHEMA_VERSION), String(SCHEMA_VERSION));
    assert.deepEqual(w.get('entity_group', g), { ...world.get('entity_group', g)!, parent_id: '', notes: '' });
    assert.deepEqual([w.get('entity', e)!.group_id, w.get('feature', road)!.group_id, w.get('feature', road)!.name], [g, '', 'Silk Road']);
    db2.undo(); db2.undo(); db2.undo(); db2.redo(); db2.redo(); db2.redo();
    const again = World.fromSnapshot(db2.snapshot()), into = moveToGroup(again, [{ on: 'feature', id: road }], g);
    db2.commit(into.label, into.diffs, db2.journalState().head);
    reg2.closeAll();
    const reg3 = new ProjectRegistry(root), last = World.fromSnapshot(reg3.get(info.id).snapshot());
    assert.deepEqual(heldBy(last, g), { entities: [e], features: [road], strikes: [], looks: [] });
    reg3.closeAll();
  } finally { rmSync(root, { recursive: true, force: true }); }
});
